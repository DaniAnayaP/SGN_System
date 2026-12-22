// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · «PROYECTOS, VIAJES Y EMPRESAS» (2026-12-22), dentro de la página /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiInvProj, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesProjRoutes.js (/api/public/mi/inv/projects*, /trips*, /report).
//   · Cada gasto es de un ÁMBITO (Personal · Mi negocio · Empresa donde trabajo). Un proyecto es de UNA empresa (o de Mi negocio); un viaje es de un proyecto.
//   · Reembolsos y viáticos: SGN SOLO LOS ANOTA. No paga, no reembolsa, no avisa a la empresa ni valida nada ante el SAT. Todo lo fiscal o laboral lleva [POR CONFIRMAR con contador].
//   · Se pide en vivo (sin copia en el aparato, salvo los nombres de proyectos y viajes para poder capturar sin internet). Todo texto del servidor o de la persona se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const NAME_MAX = 80; const NOTE_MAX = 300; const LINE_FILTERS = { invoiced: 'invoiced', open: 'open', problem: 'problem', no_invoice: 'no_invoice' };
const PERIODS = ['all', 'month', '3m', 'year'];
const ICONS = {
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    plane: '<path d="M2 16l20-8-8 14-3-6z"/><path d="M11 16l11-8"/>',
    store: '<path d="M4 9l1-5h14l1 5"/><path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 6 0 2.5 2.5 0 0 0 5 0"/><path d="M5 12v8h14v-8"/>',
    building: '<path d="M5 21V4h9v17"/><path d="M14 9h5v12"/><path d="M8 8h3M8 12h3M8 16h3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    badge: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="2.5"/><path d="M8 17c.8-2 2.2-3 4-3s3.2 1 4 3"/>',
    brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
    download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const ic = (n) => `<svg class="pj-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;

const TXT = {
    es: {
        pj_title: 'Mis proyectos', pj_back_to_pj: 'Proyecto', pj_back_to_trip: 'Viaje', pj_back_list: 'Mis proyectos', pj_back_inv: 'Facturas', pj_back_form: 'Capturar un gasto',
        pj_sc_all: 'Todo', pj_sc_personal: 'Personal', pj_sc_business: 'Mi negocio', pj_sc_company: 'Empresas', pj_sc_group: 'De quién son los gastos', pj_ent_group: 'Empresa', pj_ent_all: 'Todas',
        pj_rel_payroll: 'Nómina', pj_rel_consulting: 'Consultoría', pj_rel_none: 'Empresa',
        pj_blk_title: 'Mis proyectos', pj_blk_empty: 'Agrupa los gastos de un trabajo o viaje.', pj_blk_create: '＋ Crear proyecto', pj_blk_all: 'Ver todos mis proyectos ({n})',
        pj_t_cost: 'Costo del proyecto', pj_t_topay: 'Por pedir', pj_t_owed: 'Falta que te regresen', pj_t_reimb: 'Reembolso', pj_t_na: 'No aplica',
        pj_list_title: 'Mis proyectos', pj_tab_active: 'Activos ({n})', pj_tab_closed: 'Cerrados ({n})', pj_view: 'Ver:', pj_view_company: 'Por empresa', pj_view_all: 'Todos juntos',
        pj_n_projects_one: '1 proyecto', pj_n_projects: '{n} proyectos', pj_n_none: 'sin proyectos', pj_grp_empty: 'Aún no tiene proyectos: sus gastos se capturan sin proyecto.',
        pj_n_trips_one: '1 viaje', pj_n_trips: '{n} viajes', pj_n_exp_one: '1 gasto', pj_n_exp: '{n} gastos', pj_active: 'Activo', pj_closed: 'Cerrado', pj_pct_inv: '{n} % facturado',
        pj_empty_title: 'Aún no tienes proyectos.', pj_empty_body: 'Crea uno para ver juntos los gastos de un trabajo o de un viaje: cuánto llevas, qué falta facturar y qué te deben regresar.', pj_empty_create: '＋ Crear mi primer proyecto',
        pj_none_closed: 'No tienes proyectos cerrados.', pj_none_active: 'No tienes proyectos activos.', pj_one_company: 'Cada proyecto es de una sola empresa (o de Mi negocio).', pj_limit: 'Tienes {n} de {max} proyectos.',
        pj_new_btn: '＋ Nuevo proyecto', pj_new_title: 'Nuevo proyecto', pj_edit_title: 'Editar proyecto', pj_f_name: 'Nombre del proyecto', pj_f_scope: '¿De quién es?', pj_f_scope_hint: 'Lo personal no lleva proyecto.',
        pj_f_company: '¿De cuál empresa?', pj_f_company_hint: 'Un proyecto es de una sola empresa. Si no está, agrégala en «Mis RFC».', pj_f_biz: '¿De cuál RFC de tu negocio?', pj_f_start: 'Inicio', pj_f_end: 'Fin', pj_f_note: 'Nota (opcional)',
        pj_f_bill: 'Facturar los gastos de este proyecto a {entity}', pj_f_bill_hint: 'Se agrega a tus reglas como «Proyecto» y pasa por delante de viático, tarjeta y categoría.', pj_f_save: 'Guardar proyecto', pj_f_saving: 'Guardando…', pj_f_cancel: 'Cancelar',
        pj_f_ent_fixed: 'La empresa de un proyecto no se cambia: {entity}.', pj_no_ent_company: 'Aún no tienes una empresa donde trabajas. Agrégala en «Mis RFC» con el tipo «Empresa donde trabajo».', pj_no_ent_business: 'Aún no tienes un RFC de tu negocio. Agrégalo en «Mis RFC» con el tipo «Mi negocio».',
        pj_go_rfc: 'Ir a «Mis RFC»', pj_saved: 'Proyecto guardado.', pj_edited: 'Proyecto actualizado.', pj_deleted: 'Proyecto borrado.', pj_closed_ok: 'Proyecto cerrado.', pj_reopened_ok: 'Proyecto reabierto.',
        pj_d_since: 'desde {date}', pj_d_cost: 'Costo del proyecto', pj_d_cum: 'Acumulado desde que empezó · {n} gastos', pj_d_cum_one: 'Acumulado desde que empezó · 1 gasto', pj_d_per: 'Del periodo · {n} gastos', pj_d_per_one: 'Del periodo · 1 gasto',
        pj_per_all: 'Acumulado', pj_per_month: 'Este mes', pj_per_3m: '3 meses', pj_per_year: 'Año', pj_per_group: 'Periodo', pj_per_note: 'El periodo suma solo los gastos con fecha de compra dentro de él.', pj_tap_line: 'Toca una línea para ver esos gastos',
        pj_l_inv: 'Facturado', pj_l_open: 'Por pedir', pj_l_problem: 'Con problema', pj_l_nosum: 'Sin factura', pj_late_one: '1 vencido', pj_late: '{n} vencidos',
        pj_r_title: 'Del costo: lo que la empresa te regresa', pj_r_total: 'Reembolsos del proyecto', pj_r_paid: 'Reembolsado', pj_r_sent: 'Enviado a la empresa', pj_r_pending: 'Por reembolsar', pj_v_title: 'Viáticos', pj_v_balance: 'Saldo {amount}', pj_v_line: 'Recibiste {a} · gastaste {s}',
        pj_trips_title: 'Viajes ({n})', pj_trip_new: '＋ Nuevo viaje', pj_trip_kind_reimburse: 'Reembolso', pj_trip_kind_viatic: 'Viático', pj_no_trip: 'Sin viaje · {n}', pj_no_trip_one: 'Sin viaje · 1 gasto', pj_trips_none: 'Aún no hay viajes en este proyecto.',
        pj_trip_status_none: 'Sin reembolso', pj_st_pending: 'Por reembolsar', pj_st_sent: 'Enviado a la empresa', pj_st_partial: 'Reembolso parcial', pj_st_paid: 'Reembolsado', pj_st_mixed: 'Por reembolsar',
        pj_balance_neg: 'Saldo −{amount}', pj_balance_pos: 'Te sobran {amount}', pj_balance_zero: 'Saldo exacto',
        pj_download: 'Descargar reporte', pj_close: 'Cerrar proyecto', pj_reopen: 'Reabrir proyecto', pj_edit: 'Editar proyecto', pj_del: 'Borrar proyecto', pj_close_hint: 'Un proyecto cerrado ya no recibe gastos nuevos; los que tiene se pueden seguir editando.',
        pj_del_ask: '¿Borrar este proyecto? No tiene gastos. No se puede deshacer.', pj_del_yes: 'Borrar', pj_del_has: 'Este proyecto tiene gastos: no se borra, pero sí se puede cerrar.',
        pj_x_filter: 'Gastos: {what} ({n})', pj_x_more: 'Ver más gastos', pj_x_clear: 'Quitar el filtro', pj_x_none: 'No hay gastos así en este proyecto.',
        pj_tr_title: 'Viaje', pj_tr_new_title: 'Nuevo viaje', pj_tr_edit_title: 'Editar viaje', pj_tr_f_name: 'Nombre del viaje', pj_tr_f_start: 'Salida', pj_tr_f_end: 'Regreso', pj_tr_f_kind: '¿Cómo te lo paga la empresa?', pj_tr_f_kind_hint: 'Reembolso: pagas tú y la empresa te regresa. Viático: la empresa te da un anticipo para el viaje.',
        pj_tr_f_adv: 'Anticipo recibido', pj_tr_f_adv_on: 'Recibido el', pj_tr_f_adv_hint: 'Solo para viáticos. Déjalo vacío si no te dieron anticipo.', pj_tr_f_note: 'Nota (opcional)', pj_tr_save: 'Guardar viaje', pj_tr_saved: 'Viaje guardado.', pj_tr_edited: 'Viaje actualizado.', pj_tr_deleted: 'Viaje borrado: sus gastos se quedaron en el proyecto, sin viaje.',
        pj_tr_del: 'Borrar viaje', pj_tr_del_ask: '¿Borrar este viaje? Sus gastos NO se borran: se quedan en el proyecto, «sin viaje».', pj_tr_edit: 'Editar viaje',
        pj_adv_title: 'Anticipo del viaje', pj_adv_got: 'Recibido el {date}', pj_adv_got_nodate: 'Anticipo recibido', pj_adv_spent: 'Gastaste', pj_adv_mark: 'La rayita es tu anticipo ({amount})', pj_adv_none: 'Este viaje no tiene anticipo anotado. Edítalo para anotarlo.',
        pj_adv_neg: 'Gastaste más que tu anticipo. Si tu empresa te regresa la diferencia, anótala como reembolso. [POR CONFIRMAR con tu empresa]', pj_adv_pos: 'Te sobró dinero del anticipo. Qué hacer con lo que sobra depende de tu empresa. [POR CONFIRMAR con tu empresa]', pj_adv_zero: 'Tu anticipo quedó exacto.',
        pj_diff_note: 'Anotar la diferencia como reembolso', pj_diff_off: 'Quitar la nota de la diferencia', pj_diff_noted: 'La diferencia ({amount}) ya cuenta como reembolso de este viaje.',
        pj_inv_title: 'Facturas del viaje', pj_inv_with: 'Con factura', pj_inv_of: '{a} de {b}', pj_inv_missing: 'Faltan {n} por facturar (comprobar con factura).', pj_inv_all: 'Todos los gastos del viaje tienen factura.',
        pj_rb_title: 'Reembolso de este viaje', pj_rb_s0: 'Por reembolsar', pj_rb_s1: 'Enviado a la empresa', pj_rb_s2: 'Reembolsado', pj_rb_owed: 'Falta que te regresen {amount}', pj_rb_got: 'Te han regresado {a} de {b}', pj_rb_all: 'Te regresaron todo: {amount}',
        pj_rb_sent_btn: 'Ya lo envié a la empresa', pj_rb_paid_btn: 'Ya me lo regresaron', pj_rb_unsend_btn: 'Todavía no lo he enviado', pj_rb_note: 'SGN solo lo anota. No mueve dinero ni se comunica con tu empresa.',
        pj_rb_sheet: 'Ya me lo regresaron', pj_rb_amount: '¿Cuánto te regresaron?', pj_rb_on: '¿Cuándo?', pj_rb_hint: 'Si te regresaron menos, anota lo que sí: el resto queda como «Por reembolsar».', pj_rb_save: 'Guardar', pj_rb_done: 'Reembolso anotado.', pj_rb_undone: 'Anotado.',
        pj_tx_title: 'Gastos del viaje ({n})', pj_tx_none: 'Aún no hay gastos en este viaje.', pj_tx_more: 'Ver los {n} gastos', pj_tx_less: 'Ver menos', pj_tx_capture: 'Capturar un gasto de este viaje', pj_tx_download: 'Descargar reporte del viaje',
        pj_rep_title_p: 'Reporte del proyecto', pj_rep_title_t: 'Reporte del viaje', pj_rep_hint: 'Es el mismo archivo de «Mis datos de Facturas», pero solo con los gastos de este {what}.', pj_rep_what_p: 'proyecto', pj_rep_what_t: 'viaje',
        pj_rep_csv: 'Descargar gastos (Excel)', pj_rep_zip: 'Descargar con mis facturas (ZIP)', pj_rep_cols: 'Trae las mismas columnas de siempre y 5 más: Ámbito, Proyecto, Viaje, Cómo te lo pagan y Reembolso.', pj_rep_close: 'Cerrar',
        pj_f_scope_q: '¿De quién es este gasto?', pj_f_ent_q: '¿De cuál empresa?', pj_f_ent_biz: '¿De cuál RFC de tu negocio?', pj_f_proj: 'Proyecto', pj_f_proj_none: 'Sin proyecto', pj_f_proj_only: 'Solo salen los proyectos de esta empresa.', pj_f_trip: 'Viaje (opcional)', pj_f_trip_none: 'Sin viaje',
        pj_f_pay: '¿Cómo te lo paga la empresa?', pj_pay_reimburse: 'Reembolso', pj_pay_viatic: 'Viático', pj_pay_own: 'Es mío', pj_pay_hint_viatic: 'Viático: se descuenta del anticipo de este viaje.', pj_pay_hint_reimburse: 'Reembolso: pagas tú y la empresa te regresa.', pj_pay_hint_own: 'Es mío: no se le pide nada a la empresa.',
        pj_f_need_ent: 'Para este ámbito primero agrega un RFC del tipo que toca, en «Mis RFC».', pj_f_new_proj: '＋ Nuevo proyecto', pj_f_new_trip: '＋ Nuevo viaje', pj_f_closed_proj: '{name} (cerrado)', pj_f_no_ent_scope: 'Todavía no tienes RFC de este tipo.',
        pj_c_personal: 'Personal', pj_c_business: 'Mi negocio', pj_c_company: 'Empresa',
        pj_d_scope: 'Ámbito', pj_d_company: 'Empresa', pj_d_project: 'Proyecto', pj_d_trip: 'Viaje', pj_d_pay: 'Cómo te lo pagan', pj_d_reimb: 'Reembolso', pj_d_reimb_paid: 'Reembolsado: {a} de {b}', pj_d_reimb_on: ' el {date}',
        pj_x_sent_btn: 'Ya lo envié a la empresa', pj_x_paid_btn: 'Ya me lo regresaron', pj_x_unsend_btn: 'Todavía no lo he enviado', pj_x_undo_btn: 'Quitar «Reembolsado» (me equivoqué)',
        pj_ty_title: '¿Qué tipo de RFC es?', pj_ty_biz: 'Mi negocio', pj_ty_biz_d: 'Gastos de mi propio negocio. Puede llevar proyectos.', pj_ty_work: 'Empresa donde trabajo', pj_ty_work_d: 'Puedes dar de alta una o varias. Sus proyectos y viajes llevan reembolsos y viáticos.', pj_ty_other: 'Otro', pj_ty_other_d: 'Un familiar u otra persona. Sin proyectos.',
        pj_ty_none: 'Sin tipo', pj_ty_none_d: 'Todavía no le pones tipo: solo sirve para gastos personales.', pj_ty_rel: 'Cómo trabajas con ella', pj_ty_rel_hint: 'Nómina: trabajo ahí como empleado. Consultoría: les presto servicios como consultor.',
        pj_ty_label: 'Es una etiqueta para ordenar y filtrar tus gastos. SGN no calcula nada distinto por ella. Si algo cambia según la relación: [POR CONFIRMAR con contador].', pj_ty_need: 'Elige qué tipo de RFC es.', pj_ty_need_rel: 'Elige si es Nómina o Consultoría.',
        pj_ty_used: 'Se usa en: {p}', pj_ty_used_none: 'Aún sin gastos', pj_ty_projects_one: '1 proyecto', pj_ty_projects: '{n} proyectos', pj_ty_expenses_one: '1 gasto', pj_ty_expenses: '{n} gastos', pj_ty_no_projects: 'ningún proyecto', pj_ty_locked: 'Este RFC tiene proyectos: su tipo no se puede cambiar entre Mi negocio y Empresa.',
        pj_moved_toast: 'No se encontró el proyecto o el viaje: el gasto se guardó sin ellos.', pj_offline: 'Sin conexión. Para ver tus proyectos hace falta internet.', pj_load_err: 'No se pudieron cargar tus proyectos. Intenta de nuevo.', pj_gone: 'Este proyecto ya no está.', pj_gone_trip: 'Este viaje ya no está.',
        pj_e_pick_type: 'Elige qué tipo de RFC es.', pj_e_no_ent: 'Para este ámbito primero agrega un RFC del tipo que toca, en «Mis RFC».', pj_e_name: 'Escribe el nombre (hasta 80 letras).', pj_e_ent: 'Elige la empresa del proyecto.',
        i_e_PROJECT_NAME: 'El nombre del proyecto debe tener letras (hasta 80) y no ser un número de tarjeta.', i_e_PROJECT_DATE: 'Revisa las fechas del proyecto: el fin no puede ser antes del inicio.', i_e_PROJECT_NOTE: 'La nota del proyecto es muy larga (máximo 300 letras).', i_e_PROJECT_BILL: 'No se pudo guardar si se factura a la empresa.', i_e_PROJECT_FIELDS: 'Hay datos que no se pueden guardar.',
        i_e_PROJECT_EXISTS: 'Ya tienes un proyecto con ese nombre en esta empresa.', i_e_TOO_MANY_PROJECTS: 'Llegaste al máximo de proyectos ({max}). Borra o cierra alguno para agregar otro.', i_e_PROJECT_CLOSED: 'Ese proyecto está cerrado: reábrelo para agregarle gastos o viajes.', i_e_PROJECT_STATUS: 'Estado no válido.',
        i_e_TRIP_NAME: 'El nombre del viaje debe tener letras (hasta 80).', i_e_TRIP_DATE: 'Revisa las fechas del viaje: el regreso no puede ser antes de la salida.', i_e_TRIP_NOTE: 'La nota del viaje es muy larga (máximo 300 letras).', i_e_TRIP_EXISTS: 'Ya tienes un viaje con ese nombre en este proyecto.', i_e_TOO_MANY_TRIPS: 'Llegaste al máximo de viajes de este proyecto ({max}).',
        i_e_TRIP_KIND: 'Ese tipo de viaje no aplica aquí.', i_e_ADVANCE: 'Revisa el anticipo: un importe válido, solo en viáticos.', i_e_TRIP_FIELDS: 'Hay datos que no se pueden guardar.', i_e_REIMB_AMOUNT: 'Ese importe no es válido o es más de lo que falta por reembolsar.', i_e_REIMB_DATE: 'Esa fecha no es válida.', i_e_REIMB_ACTION: 'Esa acción no es válida.', i_e_REIMB_FIELDS: 'Hay datos que no se pueden guardar.',
        i_e_NOT_REIMBURSABLE: 'Ese gasto no es de reembolso.', i_e_HAS_PROJECTS: 'Este RFC tiene proyectos: no se puede borrar, ni cambiar entre Mi negocio y Empresa, ni marcar como Mi RFC.', i_e_SCOPE: 'Ese ámbito no es válido.', i_e_SCOPE_SELF: 'Mi RFC es siempre personal: no lleva tipo.',
        i_e_PAY_KIND: 'Reembolso y viático son solo de las empresas donde trabajas.', i_e_PROJECT: 'Ese proyecto no existe o no es de este ámbito.', i_e_TRIP: 'Ese viaje no existe o no es de ese proyecto.', i_e_ENTITY_SCOPE: 'Ese RFC no es del tipo que toca para este ámbito. Cámbialo en «Mis RFC».', i_e_RFC_SCOPE: 'Ese tipo de RFC no es válido.', i_e_WORK_REL: 'Elige si es Nómina o Consultoría.', i_e_REPORT_TARGET: 'No se pudo armar el reporte.',
        i_via_project: 'el proyecto', i_dv_project: 'El proyecto',
        m_inv_pj_scope: 'Cambia de quién son los gastos que ves: todo, personales, de tu negocio o de las empresas donde trabajas.', m_inv_pj_scope_e: 'Ver solo lo de tu empresa de Nómina.', m_inv_pj_ent: 'Muestra solo los gastos de una de tus empresas.', m_inv_pj_ent_e: 'Solo la empresa de Consultoría.',
        m_inv_pj_list: 'Abre la lista de todos tus proyectos.', m_inv_pj_list_e: 'Ver los proyectos que no salen entre los primeros.', m_inv_pj_open: 'Abre este proyecto: su costo, lo que falta facturar, sus viajes y sus reembolsos.', m_inv_pj_open_e: 'Ver cuánto va costando una apertura.',
        m_inv_pj_new: 'Crea un proyecto para juntar los gastos de un trabajo o de un viaje.', m_inv_pj_new_e: 'Un proyecto «Apertura de sucursal».', m_inv_pj_back: 'Regresa a la pantalla anterior.', m_inv_pj_back_e: 'Para volver a la lista de proyectos.',
        m_inv_pj_tab: 'Cambia entre proyectos activos y cerrados.', m_inv_pj_tab_e: 'Revisar los que ya terminaron.', m_inv_pj_group: 'Cambia cómo se ordena la lista: agrupada por empresa o toda junta.', m_inv_pj_group_e: 'Ver todos los proyectos sin separar por empresa.',
        m_inv_pj_scopesel: 'Elige si el gasto es personal, de tu negocio o de una empresa donde trabajas.', m_inv_pj_scopesel_e: 'Una gasolina de un viaje de trabajo es de la empresa.', m_inv_pj_entsel: 'Elige a cuál RFC se factura este gasto.', m_inv_pj_entsel_e: 'La empresa donde trabajas.',
        m_inv_pj_pay: 'Elige cómo te lo paga la empresa: reembolso, viático (se descuenta del anticipo) o es tuyo.', m_inv_pj_pay_e: 'Una comida del viaje que pagas con el anticipo.', m_inv_pj_period: 'Cambia el periodo que suma el costo del proyecto.', m_inv_pj_period_e: 'Ver solo lo de este mes.',
        m_inv_pj_line: 'Muestra abajo los gastos de esa línea del proyecto.', m_inv_pj_line_e: 'Ver los gastos con problema.', m_inv_pj_more: 'Muestra más gastos.', m_inv_pj_more_e: 'Cuando hay muchos.', m_inv_pj_clear: 'Quita el filtro de gastos.', m_inv_pj_clear_e: 'Volver a ver todo.',
        m_inv_pj_trip: 'Abre este viaje: su anticipo o su reembolso y sus gastos.', m_inv_pj_trip_e: 'Revisar el viaje a Monterrey.', m_inv_pj_trip_new: 'Crea un viaje dentro de este proyecto.', m_inv_pj_trip_new_e: 'Un viaje de trabajo a otra ciudad.',
        m_inv_pj_edit: 'Abre los datos para cambiarlos.', m_inv_pj_edit_e: 'Corregir una fecha.', m_inv_pj_cancel: 'Cierra sin guardar lo que escribiste.', m_inv_pj_cancel_e: 'Si te equivocaste.', m_inv_pj_save: 'Guarda lo que escribiste.', m_inv_pj_save_e: 'Dejar listo el proyecto.',
        m_inv_pj_close: 'Cierra el proyecto: ya no recibe gastos nuevos, pero se conserva todo.', m_inv_pj_close_e: 'Cuando el trabajo terminó.', m_inv_pj_reopen: 'Vuelve a abrir el proyecto para agregarle gastos.', m_inv_pj_reopen_e: 'Si faltó un gasto.',
        m_inv_pj_del: 'Borra el proyecto o el viaje. Un proyecto con gastos no se borra: se cierra. Los gastos de un viaje borrado se quedan en el proyecto.', m_inv_pj_del_e: 'Un proyecto que creaste por error.', m_inv_pj_del_do: 'Confirma el borrado. No se puede deshacer.', m_inv_pj_del_do_e: 'Un viaje que creaste por error.',
        m_inv_pj_exp: 'Abre este gasto para ver su detalle.', m_inv_pj_exp_e: 'Revisar un ticket del viaje.', m_inv_pj_capture: 'Captura un gasto nuevo con este proyecto y viaje ya elegidos.', m_inv_pj_capture_e: 'Compraste algo durante el viaje.',
        m_inv_pj_sent: 'Anota que ya enviaste lo del viaje a tu empresa. SGN no se lo envía: solo lo anota.', m_inv_pj_sent_e: 'Ya mandaste tu reporte de gastos.', m_inv_pj_paid: 'Anota cuánto te regresó tu empresa y cuándo. SGN no mueve dinero: solo lo anota.', m_inv_pj_paid_e: 'Te depositaron el reembolso.',
        m_inv_pj_unsend: 'Regresa a «Por reembolsar» lo que habías anotado como enviado.', m_inv_pj_unsend_e: 'Todavía no lo envías.', m_inv_pj_undo: 'Quita el «Reembolsado» de este gasto si lo anotaste por error.', m_inv_pj_undo_e: 'Te equivocaste de gasto.',
        m_inv_pj_reimb_save: 'Guarda lo que te regresaron. Si fue menos, el resto queda por reembolsar.', m_inv_pj_reimb_save_e: 'Te regresaron una parte.', m_inv_pj_diff: 'Anota la diferencia entre lo que gastaste y tu anticipo como un reembolso que falta. SGN solo lo anota.', m_inv_pj_diff_e: 'Gastaste más que tu anticipo.',
        m_inv_pj_report: 'Abre las opciones para descargar el reporte de este proyecto o viaje.', m_inv_pj_report_e: 'Entregar tus gastos a la empresa.', m_inv_pj_report_dl: 'Descarga el reporte: Excel con los gastos o ZIP con las facturas.', m_inv_pj_report_dl_e: 'Mandar tus comprobantes.', m_inv_pj_noop: 'Cierra esta ventana.', m_inv_pj_noop_e: 'Para volver.',
        m_inv_pj_type: 'Elige el tipo de RFC: tu negocio, una empresa donde trabajas u otro.', m_inv_pj_type_e: 'La empresa donde trabajas.', m_inv_pj_rel: 'Elige cómo trabajas con la empresa: Nómina (empleado) o Consultoría. Es solo una etiqueta.', m_inv_pj_rel_e: 'Prestas servicios como consultor.',
        m_inv_pj_new_in_form: 'Crea un proyecto o viaje nuevo y regresa a este gasto.', m_inv_pj_new_in_form_e: 'El proyecto todavía no existe.',
    },
    en: {
        pj_title: 'My projects', pj_back_to_pj: 'Project', pj_back_to_trip: 'Trip', pj_back_list: 'My projects', pj_back_inv: 'Invoices', pj_back_form: 'Log an expense',
        pj_sc_all: 'All', pj_sc_personal: 'Personal', pj_sc_business: 'My business', pj_sc_company: 'Companies', pj_sc_group: 'Whose expenses', pj_ent_group: 'Company', pj_ent_all: 'All',
        pj_rel_payroll: 'Payroll', pj_rel_consulting: 'Consulting', pj_rel_none: 'Company',
        pj_blk_title: 'My projects', pj_blk_empty: 'Group the expenses of a job or a trip.', pj_blk_create: '＋ Create project', pj_blk_all: 'See all my projects ({n})',
        pj_t_cost: 'Project cost', pj_t_topay: 'To request', pj_t_owed: 'Still owed to you', pj_t_reimb: 'Reimbursement', pj_t_na: 'Not applicable',
        pj_list_title: 'My projects', pj_tab_active: 'Active ({n})', pj_tab_closed: 'Closed ({n})', pj_view: 'View:', pj_view_company: 'By company', pj_view_all: 'All together',
        pj_n_projects_one: '1 project', pj_n_projects: '{n} projects', pj_n_none: 'no projects', pj_grp_empty: 'It has no projects yet: its expenses are logged without a project.',
        pj_n_trips_one: '1 trip', pj_n_trips: '{n} trips', pj_n_exp_one: '1 expense', pj_n_exp: '{n} expenses', pj_active: 'Active', pj_closed: 'Closed', pj_pct_inv: '{n}% invoiced',
        pj_empty_title: 'You have no projects yet.', pj_empty_body: 'Create one to see together the expenses of a job or a trip: how much you have spent, what is left to invoice and what you are owed.', pj_empty_create: '＋ Create my first project',
        pj_none_closed: 'You have no closed projects.', pj_none_active: 'You have no active projects.', pj_one_company: 'Each project belongs to a single company (or to My business).', pj_limit: 'You have {n} of {max} projects.',
        pj_new_btn: '＋ New project', pj_new_title: 'New project', pj_edit_title: 'Edit project', pj_f_name: 'Project name', pj_f_scope: 'Whose is it?', pj_f_scope_hint: 'Personal expenses do not have projects.',
        pj_f_company: 'Which company?', pj_f_company_hint: 'A project belongs to a single company. If it is not there, add it in “My RFCs”.', pj_f_biz: 'Which RFC of your business?', pj_f_start: 'Start', pj_f_end: 'End', pj_f_note: 'Note (optional)',
        pj_f_bill: 'Invoice this project’s expenses to {entity}', pj_f_bill_hint: 'It is added to your rules as “Project” and goes ahead of work expense, card and category.', pj_f_save: 'Save project', pj_f_saving: 'Saving…', pj_f_cancel: 'Cancel',
        pj_f_ent_fixed: 'The company of a project cannot be changed: {entity}.', pj_no_ent_company: 'You do not have a company where you work yet. Add it in “My RFCs” with the type “Company where I work”.', pj_no_ent_business: 'You do not have an RFC for your business yet. Add it in “My RFCs” with the type “My business”.',
        pj_go_rfc: 'Go to “My RFCs”', pj_saved: 'Project saved.', pj_edited: 'Project updated.', pj_deleted: 'Project deleted.', pj_closed_ok: 'Project closed.', pj_reopened_ok: 'Project reopened.',
        pj_d_since: 'since {date}', pj_d_cost: 'Project cost', pj_d_cum: 'Accumulated since it started · {n} expenses', pj_d_cum_one: 'Accumulated since it started · 1 expense', pj_d_per: 'Of the period · {n} expenses', pj_d_per_one: 'Of the period · 1 expense',
        pj_per_all: 'Accumulated', pj_per_month: 'This month', pj_per_3m: '3 months', pj_per_year: 'Year', pj_per_group: 'Period', pj_per_note: 'The period adds up only the expenses whose purchase date falls inside it.', pj_tap_line: 'Tap a line to see those expenses',
        pj_l_inv: 'Invoiced', pj_l_open: 'To request', pj_l_problem: 'With a problem', pj_l_nosum: 'No invoice', pj_late_one: '1 overdue', pj_late: '{n} overdue',
        pj_r_title: 'Of the cost: what the company pays you back', pj_r_total: 'Project reimbursements', pj_r_paid: 'Reimbursed', pj_r_sent: 'Sent to the company', pj_r_pending: 'To be reimbursed', pj_v_title: 'Work-expense advances', pj_v_balance: 'Balance {amount}', pj_v_line: 'You received {a} · you spent {s}',
        pj_trips_title: 'Trips ({n})', pj_trip_new: '＋ New trip', pj_trip_kind_reimburse: 'Reimbursement', pj_trip_kind_viatic: 'Advance', pj_no_trip: 'No trip · {n}', pj_no_trip_one: 'No trip · 1 expense', pj_trips_none: 'There are no trips in this project yet.',
        pj_trip_status_none: 'No reimbursement', pj_st_pending: 'To be reimbursed', pj_st_sent: 'Sent to the company', pj_st_partial: 'Partly reimbursed', pj_st_paid: 'Reimbursed', pj_st_mixed: 'To be reimbursed',
        pj_balance_neg: 'Balance −{amount}', pj_balance_pos: 'You have {amount} left', pj_balance_zero: 'Exact balance',
        pj_download: 'Download report', pj_close: 'Close project', pj_reopen: 'Reopen project', pj_edit: 'Edit project', pj_del: 'Delete project', pj_close_hint: 'A closed project no longer receives new expenses; the ones it has can still be edited.',
        pj_del_ask: 'Delete this project? It has no expenses. This cannot be undone.', pj_del_yes: 'Delete', pj_del_has: 'This project has expenses: it is not deleted, but it can be closed.',
        pj_x_filter: 'Expenses: {what} ({n})', pj_x_more: 'Show more expenses', pj_x_clear: 'Clear the filter', pj_x_none: 'There are no such expenses in this project.',
        pj_tr_title: 'Trip', pj_tr_new_title: 'New trip', pj_tr_edit_title: 'Edit trip', pj_tr_f_name: 'Trip name', pj_tr_f_start: 'Departure', pj_tr_f_end: 'Return', pj_tr_f_kind: 'How does the company pay you?', pj_tr_f_kind_hint: 'Reimbursement: you pay and the company pays you back. Advance: the company gives you money for the trip.',
        pj_tr_f_adv: 'Advance received', pj_tr_f_adv_on: 'Received on', pj_tr_f_adv_hint: 'Only for advances. Leave it empty if you got no advance.', pj_tr_f_note: 'Note (optional)', pj_tr_save: 'Save trip', pj_tr_saved: 'Trip saved.', pj_tr_edited: 'Trip updated.', pj_tr_deleted: 'Trip deleted: its expenses stayed in the project, without a trip.',
        pj_tr_del: 'Delete trip', pj_tr_del_ask: 'Delete this trip? Its expenses are NOT deleted: they stay in the project, “without a trip”.', pj_tr_edit: 'Edit trip',
        pj_adv_title: 'Trip advance', pj_adv_got: 'Received on {date}', pj_adv_got_nodate: 'Advance received', pj_adv_spent: 'You spent', pj_adv_mark: 'The tick is your advance ({amount})', pj_adv_none: 'This trip has no advance noted. Edit it to note it.',
        pj_adv_neg: 'You spent more than your advance. If your company pays you the difference, note it as a reimbursement. [TO CONFIRM with your company]', pj_adv_pos: 'You have money left from the advance. What to do with it depends on your company. [TO CONFIRM with your company]', pj_adv_zero: 'Your advance came out exact.',
        pj_diff_note: 'Note the difference as a reimbursement', pj_diff_off: 'Remove the difference note', pj_diff_noted: 'The difference ({amount}) now counts as a reimbursement of this trip.',
        pj_inv_title: 'Trip invoices', pj_inv_with: 'With invoice', pj_inv_of: '{a} of {b}', pj_inv_missing: '{n} still to invoice (to back them up with an invoice).', pj_inv_all: 'All the expenses of the trip have an invoice.',
        pj_rb_title: 'Reimbursement of this trip', pj_rb_s0: 'To be reimbursed', pj_rb_s1: 'Sent to the company', pj_rb_s2: 'Reimbursed', pj_rb_owed: '{amount} still owed to you', pj_rb_got: 'You have been paid back {a} of {b}', pj_rb_all: 'You were paid back everything: {amount}',
        pj_rb_sent_btn: 'I already sent it to the company', pj_rb_paid_btn: 'They already paid me back', pj_rb_unsend_btn: 'I have not sent it yet', pj_rb_note: 'SGN only notes it down. It does not move money or contact your company.',
        pj_rb_sheet: 'They already paid me back', pj_rb_amount: 'How much did they pay back?', pj_rb_on: 'When?', pj_rb_hint: 'If they paid back less, note what they did: the rest stays as “To be reimbursed”.', pj_rb_save: 'Save', pj_rb_done: 'Reimbursement noted.', pj_rb_undone: 'Noted.',
        pj_tx_title: 'Trip expenses ({n})', pj_tx_none: 'There are no expenses in this trip yet.', pj_tx_more: 'Show all {n} expenses', pj_tx_less: 'Show fewer', pj_tx_capture: 'Log an expense of this trip', pj_tx_download: 'Download trip report',
        pj_rep_title_p: 'Project report', pj_rep_title_t: 'Trip report', pj_rep_hint: 'It is the same file as “My Invoices data”, but only with the expenses of this {what}.', pj_rep_what_p: 'project', pj_rep_what_t: 'trip',
        pj_rep_csv: 'Download expenses (Excel)', pj_rep_zip: 'Download with my invoices (ZIP)', pj_rep_cols: 'It has the usual columns plus 5 more: Scope, Project, Trip, How you are paid and Reimbursement.', pj_rep_close: 'Close',
        pj_f_scope_q: 'Whose expense is this?', pj_f_ent_q: 'Which company?', pj_f_ent_biz: 'Which RFC of your business?', pj_f_proj: 'Project', pj_f_proj_none: 'No project', pj_f_proj_only: 'Only the projects of this company show up.', pj_f_trip: 'Trip (optional)', pj_f_trip_none: 'No trip',
        pj_f_pay: 'How does the company pay you?', pj_pay_reimburse: 'Reimbursement', pj_pay_viatic: 'Advance', pj_pay_own: 'It is mine', pj_pay_hint_viatic: 'Advance: it is subtracted from this trip’s advance.', pj_pay_hint_reimburse: 'Reimbursement: you pay and the company pays you back.', pj_pay_hint_own: 'It is mine: nothing is requested from the company.',
        pj_f_need_ent: 'For this scope, first add an RFC of the right type in “My RFCs”.', pj_f_new_proj: '＋ New project', pj_f_new_trip: '＋ New trip', pj_f_closed_proj: '{name} (closed)', pj_f_no_ent_scope: 'You do not have an RFC of this type yet.',
        pj_c_personal: 'Personal', pj_c_business: 'My business', pj_c_company: 'Company',
        pj_d_scope: 'Scope', pj_d_company: 'Company', pj_d_project: 'Project', pj_d_trip: 'Trip', pj_d_pay: 'How you are paid', pj_d_reimb: 'Reimbursement', pj_d_reimb_paid: 'Reimbursed: {a} of {b}', pj_d_reimb_on: ' on {date}',
        pj_x_sent_btn: 'I already sent it to the company', pj_x_paid_btn: 'They already paid me back', pj_x_unsend_btn: 'I have not sent it yet', pj_x_undo_btn: 'Remove “Reimbursed” (I made a mistake)',
        pj_ty_title: 'What type of RFC is it?', pj_ty_biz: 'My business', pj_ty_biz_d: 'Expenses of my own business. It can have projects.', pj_ty_work: 'Company where I work', pj_ty_work_d: 'You can add one or several. Their projects and trips carry reimbursements and advances.', pj_ty_other: 'Other', pj_ty_other_d: 'A relative or another person. No projects.',
        pj_ty_none: 'No type', pj_ty_none_d: 'You have not given it a type yet: it only works for personal expenses.', pj_ty_rel: 'How you work with it', pj_ty_rel_hint: 'Payroll: I work there as an employee. Consulting: I provide services to them as a consultant.',
        pj_ty_label: 'It is a label to sort and filter your expenses. SGN does not calculate anything differently because of it. If something changes depending on the relationship: [TO CONFIRM with an accountant].', pj_ty_need: 'Pick what type of RFC it is.', pj_ty_need_rel: 'Pick Payroll or Consulting.',
        pj_ty_used: 'Used in: {p}', pj_ty_used_none: 'No expenses yet', pj_ty_projects_one: '1 project', pj_ty_projects: '{n} projects', pj_ty_expenses_one: '1 expense', pj_ty_expenses: '{n} expenses', pj_ty_no_projects: 'no project', pj_ty_locked: 'This RFC has projects: its type cannot be changed between My business and Company.',
        pj_moved_toast: 'The project or the trip was not found: the expense was saved without them.', pj_offline: 'No connection. You need internet to see your projects.', pj_load_err: 'Your projects could not be loaded. Try again.', pj_gone: 'This project is no longer there.', pj_gone_trip: 'This trip is no longer there.',
        pj_e_pick_type: 'Pick what type of RFC it is.', pj_e_no_ent: 'For this scope, first add an RFC of the right type in “My RFCs”.', pj_e_name: 'Write the name (up to 80 letters).', pj_e_ent: 'Pick the company of the project.',
        i_e_PROJECT_NAME: 'The project name needs letters (up to 80) and cannot be a card number.', i_e_PROJECT_DATE: 'Check the project dates: the end cannot be before the start.', i_e_PROJECT_NOTE: 'The project note is too long (300 letters at most).', i_e_PROJECT_BILL: 'Whether to invoice the company could not be saved.', i_e_PROJECT_FIELDS: 'Some data cannot be saved.',
        i_e_PROJECT_EXISTS: 'You already have a project with that name in this company.', i_e_TOO_MANY_PROJECTS: 'You reached the maximum of projects ({max}). Delete or close one to add another.', i_e_PROJECT_CLOSED: 'That project is closed: reopen it to add expenses or trips.', i_e_PROJECT_STATUS: 'That status is not valid.',
        i_e_TRIP_NAME: 'The trip name needs letters (up to 80).', i_e_TRIP_DATE: 'Check the trip dates: the return cannot be before the departure.', i_e_TRIP_NOTE: 'The trip note is too long (300 letters at most).', i_e_TRIP_EXISTS: 'You already have a trip with that name in this project.', i_e_TOO_MANY_TRIPS: 'You reached the maximum of trips in this project ({max}).',
        i_e_TRIP_KIND: 'That kind of trip does not apply here.', i_e_ADVANCE: 'Check the advance: a valid amount, only for advances.', i_e_TRIP_FIELDS: 'Some data cannot be saved.', i_e_REIMB_AMOUNT: 'That amount is not valid or is more than what is left to reimburse.', i_e_REIMB_DATE: 'That date is not valid.', i_e_REIMB_ACTION: 'That action is not valid.', i_e_REIMB_FIELDS: 'Some data cannot be saved.',
        i_e_NOT_REIMBURSABLE: 'That expense is not a reimbursement.', i_e_HAS_PROJECTS: 'This RFC has projects: it cannot be deleted, changed between My business and Company, or marked as My RFC.', i_e_SCOPE: 'That scope is not valid.', i_e_SCOPE_SELF: 'My RFC is always personal: it has no type.',
        i_e_PAY_KIND: 'Reimbursement and advance are only for the companies where you work.', i_e_PROJECT: 'That project does not exist or is not of this scope.', i_e_TRIP: 'That trip does not exist or is not of that project.', i_e_ENTITY_SCOPE: 'That RFC is not the right type for this scope. Change it in “My RFCs”.', i_e_RFC_SCOPE: 'That RFC type is not valid.', i_e_WORK_REL: 'Pick Payroll or Consulting.', i_e_REPORT_TARGET: 'The report could not be built.',
        i_via_project: 'the project', i_dv_project: 'The project',
        m_inv_pj_scope: 'Changes whose expenses you see: all, personal, your business or the companies where you work.', m_inv_pj_scope_e: 'See only what belongs to your Payroll company.', m_inv_pj_ent: 'Shows only the expenses of one of your companies.', m_inv_pj_ent_e: 'Only the Consulting company.',
        m_inv_pj_list: 'Opens the list of all your projects.', m_inv_pj_list_e: 'See the projects that are not among the first ones.', m_inv_pj_open: 'Opens this project: its cost, what is left to invoice, its trips and its reimbursements.', m_inv_pj_open_e: 'See how much an opening is costing.',
        m_inv_pj_new: 'Creates a project to put together the expenses of a job or a trip.', m_inv_pj_new_e: 'A “Branch opening” project.', m_inv_pj_back: 'Goes back to the previous screen.', m_inv_pj_back_e: 'To return to the list of projects.',
        m_inv_pj_tab: 'Switches between active and closed projects.', m_inv_pj_tab_e: 'Review the ones that are finished.', m_inv_pj_group: 'Changes how the list is ordered: grouped by company or all together.', m_inv_pj_group_e: 'See all projects without splitting by company.',
        m_inv_pj_scopesel: 'Pick whether the expense is personal, from your business or from a company where you work.', m_inv_pj_scopesel_e: 'Gas of a work trip belongs to the company.', m_inv_pj_entsel: 'Pick which RFC this expense is invoiced to.', m_inv_pj_entsel_e: 'The company where you work.',
        m_inv_pj_pay: 'Pick how the company pays you: reimbursement, advance (subtracted from the advance) or it is yours.', m_inv_pj_pay_e: 'A trip meal you pay with the advance.', m_inv_pj_period: 'Changes the period that the project cost adds up.', m_inv_pj_period_e: 'See only this month.',
        m_inv_pj_line: 'Shows below the expenses of that line of the project.', m_inv_pj_line_e: 'See the expenses with a problem.', m_inv_pj_more: 'Shows more expenses.', m_inv_pj_more_e: 'When there are many.', m_inv_pj_clear: 'Clears the expense filter.', m_inv_pj_clear_e: 'See everything again.',
        m_inv_pj_trip: 'Opens this trip: its advance or reimbursement and its expenses.', m_inv_pj_trip_e: 'Review the trip to Monterrey.', m_inv_pj_trip_new: 'Creates a trip inside this project.', m_inv_pj_trip_new_e: 'A work trip to another city.',
        m_inv_pj_edit: 'Opens the data so you can change it.', m_inv_pj_edit_e: 'Fix a date.', m_inv_pj_cancel: 'Closes without saving what you wrote.', m_inv_pj_cancel_e: 'If you made a mistake.', m_inv_pj_save: 'Saves what you wrote.', m_inv_pj_save_e: 'Get the project ready.',
        m_inv_pj_close: 'Closes the project: it no longer receives new expenses, but everything is kept.', m_inv_pj_close_e: 'When the job is done.', m_inv_pj_reopen: 'Reopens the project so you can add expenses.', m_inv_pj_reopen_e: 'If an expense was missing.',
        m_inv_pj_del: 'Deletes the project or the trip. A project with expenses is not deleted: it is closed. The expenses of a deleted trip stay in the project.', m_inv_pj_del_e: 'A project you created by mistake.', m_inv_pj_del_do: 'Confirms the deletion. It cannot be undone.', m_inv_pj_del_do_e: 'A trip you created by mistake.',
        m_inv_pj_exp: 'Opens this expense to see its detail.', m_inv_pj_exp_e: 'Review a receipt from the trip.', m_inv_pj_capture: 'Logs a new expense with this project and trip already picked.', m_inv_pj_capture_e: 'You bought something during the trip.',
        m_inv_pj_sent: 'Notes that you already sent the trip to your company. SGN does not send it: it only notes it down.', m_inv_pj_sent_e: 'You sent your expense report.', m_inv_pj_paid: 'Notes how much your company paid you back and when. SGN does not move money: it only notes it down.', m_inv_pj_paid_e: 'They deposited your reimbursement.',
        m_inv_pj_unsend: 'Puts back in “To be reimbursed” what you had noted as sent.', m_inv_pj_unsend_e: 'You have not sent it yet.', m_inv_pj_undo: 'Removes “Reimbursed” from this expense if you noted it by mistake.', m_inv_pj_undo_e: 'You picked the wrong expense.',
        m_inv_pj_reimb_save: 'Saves what they paid you back. If it was less, the rest stays to be reimbursed.', m_inv_pj_reimb_save_e: 'They paid back a part.', m_inv_pj_diff: 'Notes the difference between what you spent and your advance as a reimbursement still owed. SGN only notes it down.', m_inv_pj_diff_e: 'You spent more than your advance.',
        m_inv_pj_report: 'Opens the options to download the report of this project or trip.', m_inv_pj_report_e: 'Hand your expenses to the company.', m_inv_pj_report_dl: 'Downloads the report: Excel with the expenses or ZIP with the invoices.', m_inv_pj_report_dl_e: 'Send your receipts.', m_inv_pj_noop: 'Closes this window.', m_inv_pj_noop_e: 'To go back.',
        m_inv_pj_type: 'Pick the RFC type: your business, a company where you work, or other.', m_inv_pj_type_e: 'The company where you work.', m_inv_pj_rel: 'Pick how you work with the company: Payroll (employee) or Consulting. It is only a label.', m_inv_pj_rel_e: 'You provide services as a consultant.',
        m_inv_pj_new_in_form: 'Creates a new project or trip and comes back to this expense.', m_inv_pj_new_in_form_e: 'The project does not exist yet.',
    },
};

window.MiInvProj = function MiInvProj(X) {
    const { H, I, T, esc } = X; const S = H.S;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const PAGES = ['pj', 'pjn', 'pjd', 'trd', 'trn'];
    // home = proyectos ACTIVOS con sus viajes (para el bloque de inicio y para el formulario del gasto); list = todos (la lista); detail / trip = lo abierto
    const P = { home: null, list: null, listErr: '', tab: 'active', group: 'company', detail: null, trip: null, form: null, tform: null, rform: null, rep: null, from: '', ret: '', seq: 0, offlineNames: null };
    const money = (c) => X.money(c);
    const cm = (cents) => {
        const v = Math.abs(cents) / 100; const sign = cents < 0 ? '−' : ''; const en = H.lang() === 'en';
        if (v >= 1e6) return `${sign}$${(v / 1e6).toFixed(2).replace(/\.?0+$/, '')}${en ? 'M' : ' M'}`;
        if (v >= 1e5) return `${sign}$${(v / 1e3).toFixed(1).replace(/\.0$/, '')}${en ? 'K' : ' mil'}`;
        return money(cents);
    };
    const owns = () => PAGES.includes(I.page);
    const typing = () => I.page === 'pjn' || I.page === 'trn' || !!P.rform;
    const failText = (e) => { if (e && e.code === 'OFFLINE') return T('pj_offline'); if (e && e.code === 'HAS_EXPENSES') return T('pj_del_has'); if (e && (e.code === 'TOO_MANY_PROJECTS' || e.code === 'TOO_MANY_TRIPS')) { const k = `i_e_${e.code}`; return T(k, { max: e.code === 'TOO_MANY_PROJECTS' ? ((I.status && I.status.limits && I.status.limits.projects) || 100) : ((I.status && I.status.limits && I.status.limits.tripsPerProject) || 60) }); } return X.err(e); };
    function reset() { P.home = null; P.list = null; P.listErr = ''; P.tab = 'active'; P.group = 'company'; P.detail = null; P.trip = null; P.form = null; P.tform = null; P.rform = null; P.rep = null; P.from = ''; P.ret = ''; P.seq += 1; }

    // ---- piezas chicas ----
    const chip = (icon, text, cls) => `<span class="pj-chip${cls ? ` ${cls}` : ''}">${ic(icon)}<span>${esc(text)}</span></span>`;
    const relChip = (rel) => chip(rel === 'consulting' ? 'brief' : 'badge', T(rel === 'consulting' ? 'pj_rel_consulting' : 'pj_rel_payroll'), 'rel');
    const entOf = (id) => X.entById(id);
    const companyChips = (ent) => (ent ? `${chip('building', ent.label || ent.alias || ent.name || '')}${relChip(ent.workRel)}` : '');
    const ownerChips = (p) => (p.scope === 'business' ? chip('store', T('pj_sc_business')) : companyChips(p.entity));
    const scopeChip = (e) => {
        if (e.scope === 'business') return chip('store', T('pj_c_business'));
        if (e.scope === 'company') { const ent = entOf(e.entityId); return ent ? `${chip('building', X.entLabel(ent))}${relChip(ent.workRel)}` : chip('building', T('pj_c_company')); }
        return chip('user', T('pj_c_personal'));
    };
    // las etiquetas de un renglón de la lista de gastos: el ámbito solo cuando se ven todos juntos; el proyecto y el viaje siempre
    const chips = (e) => {
        const parts = [];
        const quiet = e.scope === 'personal' && !relevant(); // quien solo usa Facturas para lo personal no ve etiquetas nuevas
        if (quiet) { /* nada */ } else if (!I.scope || I.scope === 'all') parts.push(scopeChip(e)); else if (I.scope === 'company' && !I.scopeEnt) parts.push(scopeChip(e));
        if (e.projectName) parts.push(chip('folder', e.projectName, 'pj'));
        if (e.tripName) parts.push(chip('plane', e.tripName, 'pj'));
        return parts.length ? `<span class="pj-tags">${parts.join('')}</span>` : '';
    };
    const bar = (parts, label) => { const tot = parts.reduce((a, [, v]) => a + v, 0); if (!tot) return ''; return `<div class="pj-bar" role="img" aria-label="${esc(label)}">${parts.filter(([, v]) => v > 0).map(([cls, v]) => `<i class="${cls}" style="flex:${v}"></i>`).join('')}</div>`; };
    const line = (cls, label, value, sub, extra) => `<div class="pj-line"><span><i class="pj-sw ${cls}" aria-hidden="true"></i>${esc(label)}${extra || ''}</span><b>${esc(value)}${sub ? `<em>${esc(sub)}</em>` : ''}</b></div>`;
    const lineBtn = (cls, label, value, sub, extra, val, on) => `<button type="button" class="pj-line pj-linebtn" data-act="inv-pj-line" data-value="${val}" aria-pressed="${on ? 'true' : 'false'}"><span><i class="pj-sw ${cls}" aria-hidden="true"></i>${esc(label)}${extra || ''}</span><b>${esc(value)}${sub ? `<em>${esc(sub)}</em>` : ''}</b></button>`;
    const nTxt = (n, one, many) => (n === 1 ? T(one) : T(many, { n }));
    const nExp = (n) => nTxt(n, 'pj_n_exp_one', 'pj_n_exp');
    const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
    const loadingPage = (top, err, retryAct) => `<main class="mi-main">${top}${err ? `<p class="mi-err" role="alert">${esc(err)}</p><button type="button" class="mi-btn block" data-act="${retryAct}">${esc(T('retry'))}</button>` : spin()}</main>`;
    const cap = (s) => String(s || '');

    // ---- datos (se piden en vivo) ----
    async function loadHome() {
        const out = await H.api('GET', '/inv/projects?status=active'); P.home = out; return out;
    }
    const hasEntities = (scope) => X.activeEntities().some((e) => (scope === 'company' ? e.scope === 'work' : scope === 'business' ? e.scope === 'business' : false));
    // ¿vale la pena mostrar el selector de ámbito? solo si hay algún RFC de negocio/empresa o algún proyecto
    const relevant = () => hasEntities('company') || hasEntities('business') || !!(P.home && P.home.all);
    const homeProjects = () => {
        const all = (P.home && P.home.projects) || [];
        return all.filter((p) => (!I.scope || I.scope === 'all' ? true : p.scope === I.scope) && (!I.scopeEnt || p.entityId === I.scopeEnt));
    };

    // ---- el inicio de Facturas: ámbito + empresas, y el bloque «Mis proyectos» ----
    function homeBar() {
        if (!relevant()) return '';
        const sc = ['all', 'personal', 'business', 'company'];
        const seg = `<div class="pj-seg4" role="group" aria-label="${esc(T('pj_sc_group'))}">${sc.map((v) => `<button type="button" data-act="inv-pj-scope" data-value="${v}" aria-pressed="${(I.scope || 'all') === v}">${esc(T(`pj_sc_${v}`))}</button>`).join('')}</div>`;
        let ents = '';
        if (I.scope === 'company') {
            const list = X.activeEntities().filter((e) => e.scope === 'work');
            if (list.length) ents = `<div class="pj-ents" role="group" aria-label="${esc(T('pj_ent_group'))}"><button type="button" data-act="inv-pj-ent" data-value="" aria-pressed="${!I.scopeEnt}"><b>${esc(T('pj_ent_all'))}</b></button>${list.map((e) => `<button type="button" data-act="inv-pj-ent" data-value="${esc(e.id)}" aria-pressed="${I.scopeEnt === e.id}"><b>${esc(X.entLabel(e))}</b><small>${ic(e.workRel === 'consulting' ? 'brief' : 'badge')}${esc(T(e.workRel === 'consulting' ? 'pj_rel_consulting' : 'pj_rel_payroll'))}</small></button>`).join('')}</div>`;
        }
        return `<div class="pj-homebar">${seg}${ents}</div>`;
    }
    const tile = (p) => {
        const t = p.totals;
        const owed = t.reimbOutstandingCents;
        return `<button type="button" class="pj-tile" data-act="inv-pj-open" data-id="${esc(p.id)}"><b class="pj-name">${esc(p.name)}</b><span class="pj-tags">${ownerChips(p)}</span>
            <span class="pj-kv"><small>${esc(T('pj_t_cost'))}</small><b>${esc(cm(t.costCents))}</b></span><span class="pj-kv"><small>${esc(T('pj_t_topay'))}</small><b>${esc(cm(t.ppCents))}</b></span>
            ${owed > 0 ? `<span class="pj-kv"><small>${esc(T('pj_t_owed'))}</small><b>${esc(cm(owed))}</b></span>` : `<span class="pj-kv"><small>${esc(T('pj_t_reimb'))}</small><b>${esc(T('pj_t_na'))}</b></span>`}</button>`;
    };
    function homeBlock() {
        if (I.scope === 'personal' || !relevant()) return ''; // quien solo usa Facturas para lo personal no ve nada nuevo
        if (!P.home) return '';
        const list = homeProjects(); const total = P.home.all || 0;
        if (!total) return `<section class="mi-card pj-block"><h2>${esc(T('pj_blk_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('pj_blk_empty'))}</p><button type="button" class="mi-btn small" data-act="inv-pj-new">${esc(T('pj_blk_create'))}</button></section>`;
        const shown = list.slice(0, 2);
        return `<section class="mi-card pj-block"><h2>${esc(T('pj_blk_title'))}</h2>${shown.length ? `<div class="pj-tiles">${shown.map(tile).join('')}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('pj_none_active'))}</p>`}
            <button type="button" class="pj-link" data-act="inv-pj-list">${esc(T('pj_blk_all', { n: total }))}</button></section>`;
    }

    // ---- la lista ----
    async function openList() {
        P.from = ''; I.page = 'pj'; I.backTo = ''; I.detail = null; I.form = null; I.up = null; P.detail = null; P.trip = null; P.form = null;
        H.render(); window.scrollTo(0, 0);
        await loadList();
    }
    async function loadList() {
        const seq = ++P.seq; P.listErr = '';
        if (X.offline()) { if (!P.list) P.listErr = T('pj_offline'); if (I.page === 'pj') H.render(); return; }
        try { const out = await H.api('GET', '/inv/projects?status=all'); if (seq !== P.seq) return; P.list = out; } catch (e) { if (seq !== P.seq) return; if (X.bad(e, true)) return; P.listErr = failText(e); }
        if (I.page === 'pj') H.render();
    }
    function projCard(p, grouped) {
        const t = p.totals; const owed = t.reimbOutstandingCents; const pct = t.pct || 0;
        const meta = [p.tripCount ? nTxt(p.tripCount, 'pj_n_trips_one', 'pj_n_trips') : '', t.n ? nExp(t.n) : ''].filter(Boolean).join(' · ');
        return `<button type="button" class="mi-card pj-card" data-act="inv-pj-open" data-id="${esc(p.id)}"><span class="pj-top"><b class="pj-name">${esc(p.name)}</b>${p.status === 'closed' ? `<span class="inv-pill muted">${esc(T('pj_closed'))}</span>` : `<span class="inv-pill invoiced">${ic('check')}${esc(T('pj_active'))}</span>`}</span>
            <span class="pj-tags">${grouped ? '' : ownerChips(p)}${meta ? `<span class="pj-meta">${esc(meta)}</span>` : ''}</span>
            <span class="pj-kv big"><small>${esc(T('pj_t_cost'))}</small><b>${esc(cm(t.costCents))}</b></span>
            <span class="pj-kv2"><span class="pj-kv"><small>${esc(T('pj_t_topay'))}</small><b>${esc(cm(t.ppCents))}</b></span>${owed > 0 ? `<span class="pj-kv"><small>${esc(T('pj_t_owed'))}</small><b>${esc(cm(owed))}</b></span>` : `<span class="pj-kv"><small>${esc(T('pj_t_reimb'))}</small><b>${esc(T('pj_t_na'))}</b></span>`}</span>
            ${t.costCents ? `${bar([['inv', t.invCents], ['rest', Math.max(0, t.costCents - t.invCents)]], T('pj_pct_inv', { n: pct }))}<span class="pj-pct"><b>${esc(T('pj_pct_inv', { n: pct }))}</b></span>` : ''}</button>`;
    }
    function listView() {
        const top = `${X.head('inv-main', T('pj_back_inv'))}<h1>${esc(T('pj_list_title'))}</h1>`;
        const L = P.list;
        if (!L) return loadingPage(top, P.listErr, 'inv-pj-list');
        const all = L.projects; const act = all.filter((p) => p.status === 'active'); const clo = all.filter((p) => p.status === 'closed');
        if (!all.length) return `<main class="mi-main">${top}<section class="mi-card pj-empty"><div class="pj-ghost" aria-hidden="true"><i></i><i></i></div><p style="margin:0"><b>${esc(T('pj_empty_title'))}</b> ${esc(T('pj_empty_body'))}</p><button type="button" class="mi-btn block" data-act="inv-pj-new">${esc(T('pj_empty_create'))}</button></section></main>`;
        const shown = P.tab === 'closed' ? clo : act;
        let body = '';
        if (!shown.length) body = `<p class="mi-muted" style="margin:0">${esc(T(P.tab === 'closed' ? 'pj_none_closed' : 'pj_none_active'))}</p>`;
        else if (P.group === 'all') body = shown.map((p) => projCard(p, false)).join('');
        else {
            const groups = new Map();
            shown.forEach((p) => { const k = p.scope === 'business' ? 'b' : `e${p.entityId}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
            // las empresas sin proyectos también salen (Nómina/Consultoría), para recordar que se pueden usar
            if (P.tab === 'active') X.activeEntities().filter((e) => e.scope === 'work' && !groups.has(`e${e.id}`)).forEach((e) => groups.set(`e${e.id}`, []));
            body = [...groups.entries()].map(([k, arr]) => {
                const ent = k === 'b' ? null : (arr[0] ? arr[0].entity : (() => { const e = entOf(Number(k.slice(1))); return e ? { label: X.entLabel(e), workRel: e.workRel } : null; })());
                const head = k === 'b' ? chip('store', T('pj_sc_business')) : companyChips(ent);
                return `<div class="pj-grp"><div class="pj-gl">${head}</div><span class="mi-muted">${esc(arr.length ? nTxt(arr.length, 'pj_n_projects_one', 'pj_n_projects') : T('pj_n_none'))}</span></div>${arr.length ? arr.map((p) => projCard(p, true)).join('') : `<p class="mi-muted" style="margin:0">${esc(T('pj_grp_empty'))}</p>`}`;
            }).join('');
        }
        const lim = L.max && L.all >= L.max ? `<p class="mi-note" role="status">${esc(T('pj_limit', { n: L.all, max: L.max }))}</p>` : '';
        return `<main class="mi-main">${top}${X.offline() ? `<p class="mi-note" role="status">${esc(T('pj_offline'))}</p>` : ''}
            <div class="pj-seg4 s2" role="group" aria-label="${esc(T('pj_list_title'))}"><button type="button" data-act="inv-pj-tab" data-value="active" aria-pressed="${P.tab === 'active'}">${esc(T('pj_tab_active', { n: act.length }))}</button><button type="button" data-act="inv-pj-tab" data-value="closed" aria-pressed="${P.tab === 'closed'}">${esc(T('pj_tab_closed', { n: clo.length }))}</button></div>
            <div class="pj-view"><span class="mi-muted">${esc(T('pj_view'))}</span><div class="pj-seg4 s2 sm" role="group"><button type="button" data-act="inv-pj-group" data-value="company" aria-pressed="${P.group === 'company'}">${esc(T('pj_view_company'))}</button><button type="button" data-act="inv-pj-group" data-value="all" aria-pressed="${P.group === 'all'}">${esc(T('pj_view_all'))}</button></div></div>
            ${body}${lim}<p class="mi-muted" style="margin:0">${esc(T('pj_one_company'))}</p><button type="button" class="mi-btn block fin-add" data-act="inv-pj-new">${esc(T('pj_new_btn'))}</button></main>`;
    }

    // ---- nuevo proyecto / editar ----
    const blankProject = (preset) => ({ id: null, name: '', scope: (preset && preset.scope) || (hasEntities('company') || !hasEntities('business') ? 'company' : 'business'), entityId: (preset && preset.entityId) || 0, startOn: '', endOn: '', note: '', billTo: true, error: '', busy: false, fixedEntity: false });
    function entForScope(scope) { return X.activeEntities().filter((e) => (scope === 'company' ? e.scope === 'work' : e.scope === 'business')); }
    function openNew(preset, ret) {
        const f = blankProject(preset); const list = entForScope(f.scope);
        if (!f.entityId || !list.some((e) => e.id === f.entityId)) f.entityId = list.length ? list[0].id : 0;
        P.form = f; P.ret = ret || ''; I.page = 'pjn'; H.render(); window.scrollTo(0, 0);
    }
    function openEdit() {
        const d = P.detail && P.detail.data; if (!d) return;
        const p = d.project;
        P.form = { id: p.id, name: p.name, scope: p.scope, entityId: p.entityId, startOn: p.startOn, endOn: p.endOn, note: p.note, billTo: p.billTo, error: '', busy: false, fixedEntity: true, orig: { name: p.name, startOn: p.startOn, endOn: p.endOn, note: p.note, billTo: p.billTo } };
        P.ret = ''; I.page = 'pjn'; H.render(); window.scrollTo(0, 0);
    }
    function projectFormView() {
        const f = P.form; const edit = !!f.id; const list = entForScope(f.scope);
        const backAct = P.ret === 'form' ? 'inv-pj-form-back' : (edit ? 'inv-pj-back' : (P.list || !P.home ? 'inv-pj-list' : 'inv-main'));
        const top = `${X.head(backAct, T(P.ret === 'form' ? 'pj_back_form' : (edit ? 'pj_back_to_pj' : 'pj_back_list')))}<h1>${esc(T(edit ? 'pj_edit_title' : 'pj_new_title'))}</h1>`;
        const ent = list.find((e) => e.id === f.entityId) || entOf(f.entityId);
        const scopeSel = edit ? '' : `<div class="mi-field"><label id="pj-f-scope-l">${esc(T('pj_f_scope'))}</label><div class="pj-opts" role="group" aria-labelledby="pj-f-scope-l"><button type="button" data-act="inv-pj-pscope" data-value="business" aria-pressed="${f.scope === 'business'}">${ic('store')}${esc(T('pj_sc_business'))}</button><button type="button" data-act="inv-pj-pscope" data-value="company" aria-pressed="${f.scope === 'company'}">${ic('building')}${esc(T('pj_sc_company'))}</button></div><span class="mi-muted">${esc(T('pj_f_scope_hint'))}</span></div>`;
        let entSel;
        if (edit) entSel = `<p class="mi-muted" style="margin:0">${esc(T('pj_f_ent_fixed', { entity: ent ? X.entLabel(ent) : '' }))}</p>`;
        else if (!list.length) entSel = `<p class="inv-check" role="status">${esc(T(f.scope === 'company' ? 'pj_no_ent_company' : 'pj_no_ent_business'))}</p><button type="button" class="mi-btn small ghost" data-act="inv-ents">${esc(T('pj_go_rfc'))}</button>`;
        else entSel = `<div class="mi-field"><label id="pj-f-ent-l">${esc(T(f.scope === 'company' ? 'pj_f_company' : 'pj_f_biz'))}</label><div class="pj-radios" role="radiogroup" aria-labelledby="pj-f-ent-l">${list.map((e) => `<label class="pj-radio"><input type="radio" name="pj-ent" data-iff="pj.p.entityId" value="${esc(e.id)}" ${e.id === f.entityId ? 'checked' : ''}><span><b>${esc(X.entLabel(e))}</b><small>${esc(e.rfc || '')}</small></span>${f.scope === 'company' ? relChip(e.workRel) : ''}</label>`).join('')}</div><span class="mi-muted">${esc(T('pj_f_company_hint'))}</span></div>`;
        return `<main class="mi-main">${top}<form class="mi-card" id="mi-inv-pj-form" novalidate>
            <div class="mi-field"><label for="mi-inv-pj-name">${esc(T('pj_f_name'))}</label><input id="mi-inv-pj-name" type="text" data-iff="pj.p.name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(f.name)}"></div>
            ${scopeSel}${entSel}
            <div class="pj-two"><div class="mi-field"><label for="mi-inv-pj-start">${esc(T('pj_f_start'))}</label><input id="mi-inv-pj-start" type="date" data-iff="pj.p.startOn" value="${esc(f.startOn)}"></div><div class="mi-field"><label for="mi-inv-pj-end">${esc(T('pj_f_end'))}</label><input id="mi-inv-pj-end" type="date" data-iff="pj.p.endOn" value="${esc(f.endOn)}"></div></div>
            <div class="mi-field"><label for="mi-inv-pj-note">${esc(T('pj_f_note'))}</label><input id="mi-inv-pj-note" type="text" data-iff="pj.p.note" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"></div>
            <div class="mi-field inv-check"><label for="mi-inv-pj-bill"><input id="mi-inv-pj-bill" type="checkbox" data-iff="pj.p.billTo" ${f.billTo ? 'checked' : ''}> ${esc(T('pj_f_bill', { entity: ent ? X.entLabel(ent) : '…' }))}</label><span class="mi-muted">${esc(T('pj_f_bill_hint'))}</span></div>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'pj_f_saving' : 'pj_f_save'))}</button><button type="button" class="mi-btn ghost block" data-act="${edit ? 'inv-pj-back' : (P.ret === 'form' ? 'inv-pj-form-back' : 'inv-pj-cancel')}">${esc(T('pj_f_cancel'))}</button></form></main>`;
    }
    async function submitProject() {
        const f = P.form; if (!f || f.busy) return;
        if (!f.name.trim()) { f.error = T('pj_e_name'); H.render(); return; }
        if (!f.id && !f.entityId) { f.error = T('pj_e_ent'); H.render(); return; }
        if (X.offline()) { f.error = T('pj_offline'); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        try {
            if (f.id) {
                const body = {}; Object.keys(f.orig).forEach((k) => { const v = k === 'name' ? f.name.trim() : f[k]; if (v !== f.orig[k]) body[k] = v; });
                if (Object.keys(body).length) await H.api('PUT', `/inv/projects/${encodeURIComponent(f.id)}`, body);
                P.form = null; H.toast(T('pj_edited')); await openProject(f.id, true);
            } else {
                const out = await H.api('POST', '/inv/projects', { name: f.name.trim(), entityId: f.entityId, startOn: f.startOn, endOn: f.endOn, note: f.note.trim(), billTo: !!f.billTo });
                P.form = null; H.toast(T('pj_saved')); P.list = null; loadHome().catch(() => null);
                if (P.ret === 'form' && I.form) { const pj = out.project; I.form.projectId = pj.id; I.form.tripId = null; I.form.entityId = f.billTo ? pj.entityId : I.form.entityId; I.form.scope = pj.scope; P.ret = ''; I.page = 'add'; H.render(); window.scrollTo(0, 0); return; }
                await openProject(out.project.id, false);
            }
        } catch (e) { if (X.bad(e, true)) return; f.busy = false; f.error = failText(e); H.render(); }
    }

    // ---- el detalle de un proyecto ----
    async function openProject(id, keep) {
        const prev = P.detail && P.detail.id === Number(id) ? P.detail : null;
        P.detail = { id: Number(id), data: keep && prev ? prev.data : null, period: keep && prev ? prev.period : 'all', line: keep && prev ? prev.line : '', exp: null, noTrip: null, loading: true, error: '' };
        P.trip = null; I.page = 'pjd'; I.backTo = ''; I.detail = null; I.up = null; I.form = null; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        await loadProject();
    }
    async function loadProject() {
        const d = P.detail; if (!d) return;
        if (X.offline()) { d.loading = false; if (!d.data) d.error = T('pj_offline'); if (I.page === 'pjd') H.render(); return; }
        try {
            const out = await H.api('GET', `/inv/projects/${encodeURIComponent(d.id)}?period=${d.period}`);
            const noTrip = out.noTrip.n ? await H.api('GET', `/inv/expenses?project=${d.id}&trip=none&limit=6`) : null;
            const exp = d.line ? await H.api('GET', `/inv/expenses?project=${d.id}&filter=${LINE_FILTERS[d.line]}&limit=20`) : null;
            if (P.detail !== d) return;
            d.data = out; d.noTrip = noTrip; d.exp = exp; d.loading = false; d.error = '';
        } catch (e) { if (P.detail !== d) return; if (X.bad(e, true)) return; d.loading = false; d.error = e.status === 404 ? T('pj_gone') : failText(e); }
        if (I.page === 'pjd' && !S.modal) H.render();
    }
    const dateLine = (a, b) => (a && b ? `${X.dayLabel(a)} – ${X.dayLabel(b)}` : a ? X.dayLabel(a) : '');
    function projectView() {
        const d = P.detail; const back = X.head(P.from === 'list' ? 'inv-pj-list' : 'inv-main', T(P.from === 'list' ? 'pj_back_list' : 'pj_back_inv'));
        if (!d || d.loading || !d.data) return loadingPage(back, d && d.error, 'inv-pj-retry');
        const { project: p, totals: t, trips, noTrip } = d.data; const closed = p.status === 'closed';
        const per = PERIODS.map((v) => `<button type="button" data-act="inv-pj-period" data-value="${v}" aria-pressed="${d.period === v}">${esc(T(`pj_per_${v}`))}</button>`).join('');
        const lateTxt = t.lateN ? `<span class="pj-st bad">${ic('warn')}${esc(t.lateN === 1 ? T('pj_late_one') : T('pj_late', { n: t.lateN }))}</span>` : '';
        const cost = `<section class="mi-card"><h2>${esc(T('pj_d_cost'))}</h2><div class="pj-hero"><small>${esc(d.period === 'all' ? (t.n === 1 ? T('pj_d_cum_one') : T('pj_d_cum', { n: t.n })) : (t.n === 1 ? T('pj_d_per_one') : T('pj_d_per', { n: t.n })))}</small><div class="pj-big">${esc(money(t.costCents))}</div></div>
            <div class="pj-seg4 s4" role="group" aria-label="${esc(T('pj_per_group'))}">${per}</div><p class="mi-muted" style="margin:0">${esc(T('pj_per_note'))}</p>
            ${t.costCents ? bar([['inv', t.invCents], ['pp', t.ppCents], ['other', t.probCents + t.sfCents]], `${T('pj_l_inv')} ${money(t.invCents)}, ${T('pj_l_open')} ${money(t.ppCents)}`) : ''}
            <p class="mi-muted" style="margin:0">${esc(T('pj_tap_line'))}</p>
            ${lineBtn('inv', T('pj_l_inv'), money(t.invCents), nExp(t.invN), '', 'invoiced', d.line === 'invoiced')}${lineBtn('pp', T('pj_l_open'), money(t.ppCents), nExp(t.ppN), lateTxt, 'open', d.line === 'open')}
            ${lineBtn('other', T('pj_l_problem'), money(t.probCents), nExp(t.probN), t.probN ? `<span class="pj-st warn">${ic('warn')}</span>` : '', 'problem', d.line === 'problem')}${lineBtn('other', T('pj_l_nosum'), money(t.sfCents), nExp(t.sfN), '', 'no_invoice', d.line === 'no_invoice')}</section>`;
        const rTot = t.reimbPaidCents + t.reimbSentCents + t.reimbPendingCents;
        const bal = t.advanceCents - t.viaticSpentCents;
        const reimb = (rTot > 0 || t.advanceCents > 0 || t.viaticN > 0) ? `<section class="mi-card"><h2>${esc(T('pj_r_title'))}</h2>${rTot > 0 ? `<div class="pj-line"><span>${esc(T('pj_r_total'))}</span><b>${esc(money(rTot))}</b></div>${bar([['inv', t.reimbPaidCents], ['sent', t.reimbSentCents], ['rest', t.reimbPendingCents]], `${T('pj_r_paid')} ${money(t.reimbPaidCents)}, ${T('pj_r_sent')} ${money(t.reimbSentCents)}, ${T('pj_r_pending')} ${money(t.reimbPendingCents)}`)}${line('inv', T('pj_r_paid'), money(t.reimbPaidCents))}${line('sent', T('pj_r_sent'), money(t.reimbSentCents))}${line('rest', T('pj_r_pending'), money(t.reimbPendingCents))}` : ''}
            ${t.advanceCents > 0 || t.viaticN > 0 ? `${rTot > 0 ? '<hr class="pj-hr">' : ''}<div class="pj-line"><span>${esc(T('pj_v_title'))}</span><b class="${bal < 0 ? 'neg' : ''}">${esc(bal < 0 ? T('pj_balance_neg', { amount: money(-bal) }) : bal > 0 ? T('pj_balance_pos', { amount: money(bal) }) : T('pj_balance_zero'))}</b></div><p class="mi-muted" style="margin:0">${esc(T('pj_v_line', { a: money(t.advanceCents), s: money(t.viaticSpentCents) }))}</p>` : ''}</section>` : '';
        const kindTxt = (tr) => T(tr.payKind === 'viatic' ? 'pj_trip_kind_viatic' : 'pj_trip_kind_reimburse');
        const tripStatus = (tr) => { const tt = tr.totals; if (tr.payKind === 'viatic' && !tt.reimbN) { const b = tt.advanceCents - tt.viaticSpentCents; return tt.advanceCents || tt.viaticN ? `<span class="inv-pill ${b < 0 ? 'overdue' : 'muted'}">${esc(b < 0 ? T('pj_balance_neg', { amount: money(-b) }) : b > 0 ? T('pj_balance_pos', { amount: money(b) }) : T('pj_balance_zero'))}</span>` : ''; } if (!tt.reimbN) return ''; const out = tt.reimbOutstandingCents; return `<span class="inv-pill ${out === 0 ? 'invoiced' : tt.reimbSentCents > 0 && tt.reimbPendingCents === 0 ? 'requested' : 'to_request'}">${esc(out === 0 ? T('pj_st_paid') : tt.reimbPaidCents > 0 ? T('pj_st_partial') : tt.reimbPendingCents === 0 ? T('pj_st_sent') : T('pj_st_pending'))}</span>`; };
        const tripRow = (tr) => `<article class="fin-mov"><button type="button" class="inv-rowbtn" data-act="inv-pj-trip" data-id="${esc(tr.id)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(tr.name)}</b><span>${esc([dateLine(tr.startOn, tr.endOn), kindTxt(tr), nExp(tr.totals.n)].filter(Boolean).join(' · '))}</span></span><span class="inv-right"><span class="fin-amt">${esc(money(tr.payKind === 'viatic' ? tr.totals.viaticSpentCents : tr.totals.costCents))}</span>${tripStatus(tr)}</span></span></button></article>`;
        const tripsCard = p.scope === 'business' ? '' : `<section class="mi-card"><h2>${esc(T('pj_trips_title', { n: trips.length }))}</h2>${trips.length ? trips.map(tripRow).join('') : `<p class="mi-muted" style="margin:0">${esc(T('pj_trips_none'))}</p>`}${closed ? '' : `<button type="button" class="mi-btn small ghost" data-act="inv-pj-trip-new">${esc(T('pj_trip_new'))}</button>`}</section>`;
        const noTripCard = d.noTrip && d.noTrip.expenses.length ? `<section class="mi-card"><h2>${esc(noTrip.n === 1 ? T('pj_no_trip_one') : T('pj_no_trip', { n: noTrip.n }))}</h2>${d.noTrip.expenses.map((e) => X.rowHtml(e, 'inv-pj-exp')).join('')}</section>` : '';
        const filt = d.line ? `<section class="mi-card" id="mi-inv-pj-x"><h2>${esc(T('pj_x_filter', { what: T({ invoiced: 'pj_l_inv', open: 'pj_l_open', problem: 'pj_l_problem', no_invoice: 'pj_l_nosum' }[d.line]), n: d.exp ? d.exp.total : 0 }))}</h2>${d.exp ? (d.exp.expenses.length ? d.exp.expenses.map((e) => X.rowHtml(e, 'inv-pj-exp')).join('') + (d.exp.expenses.length < d.exp.total ? `<button type="button" class="mi-btn small ghost" data-act="inv-pj-more">${esc(T('pj_x_more'))}</button>` : '') : `<p class="mi-muted" style="margin:0">${esc(T('pj_x_none'))}</p>`) : spin()}<button type="button" class="mi-btn small ghost" data-act="inv-pj-clear">${esc(T('pj_x_clear'))}</button></section>` : '';
        const canDel = t.n === 0 && !trips.length && !noTrip.n;
        return `<main class="mi-main">${back}<h1 class="pj-h1">${esc(p.name)}</h1>
            <div class="pj-tags">${ownerChips(p)}<span class="inv-pill ${closed ? 'muted' : 'invoiced'}">${esc(T(closed ? 'pj_closed' : 'pj_active'))}</span>${p.startOn ? `<span class="pj-meta">${esc(T('pj_d_since', { date: X.dayLabel(p.startOn) }))}</span>` : ''}</div>${p.note ? `<p class="mi-muted" style="margin:0">${esc(p.note)}</p>` : ''}
            ${cost}${reimb}${tripsCard}${noTripCard}${filt}
            <section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="inv-pj-report" data-value="project">${ic('download')}${esc(T('pj_download'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-pj-edit">${esc(T('pj_edit'))}</button>
            <button type="button" class="mi-btn ghost block" data-act="${closed ? 'inv-pj-reopen' : 'inv-pj-close'}">${esc(T(closed ? 'pj_reopen' : 'pj_close'))}</button>${closed ? '' : `<p class="mi-muted" style="margin:0">${esc(T('pj_close_hint'))}</p>`}
            ${canDel ? `<button type="button" class="mi-btn danger block" data-act="inv-pj-del-ask">${esc(T('pj_del'))}</button>` : ''}</section></main>`;
    }
    async function setStatus(status) {
        const d = P.detail; if (!d) return;
        try { await H.api('POST', `/inv/projects/${encodeURIComponent(d.id)}/status`, { status }); H.toast(T(status === 'closed' ? 'pj_closed_ok' : 'pj_reopened_ok')); P.list = null; loadHome().catch(() => null); await loadProject(); } catch (e) { if (!X.bad(e)) H.toast(failText(e)); }
    }
    async function deleteProject() {
        const d = P.detail; S.modal = null; if (!d) { H.render(); return; }
        try { await H.api('DELETE', `/inv/projects/${encodeURIComponent(d.id)}`); H.toast(T('pj_deleted')); P.list = null; P.detail = null; await loadHome().catch(() => null); if (P.from === 'list') { await openList(); } else { I.page = 'main'; H.render(); window.scrollTo(0, 0); X.reload(true); } } catch (e) { if (!X.bad(e)) H.toast(failText(e)); H.render(); }
    }

    // ---- viajes ----
    const blankTrip = (project) => ({ id: null, projectId: project.id, scope: project.scope, name: '', startOn: '', endOn: '', payKind: 'reimburse', advance: '', advanceOn: '', note: '', error: '', busy: false });
    function openTripNew(ret) {
        const fromForm = ret === 'form' && I.form && I.form.projectId ? ((P.home && P.home.projects) || []).find((x) => x.id === I.form.projectId) : null;
        const project = fromForm || (P.detail && P.detail.data ? P.detail.data.project : null);
        if (!project) return;
        P.tform = blankTrip(project); P.ret = ret || ''; I.page = 'trn'; H.render(); window.scrollTo(0, 0);
    }
    function openTripEdit() {
        const t = P.trip && P.trip.data; if (!t) return; const tr = t.trip;
        P.tform = { id: tr.id, projectId: tr.projectId, scope: t.project.scope, name: tr.name, startOn: tr.startOn, endOn: tr.endOn, payKind: tr.payKind, advance: tr.advanceCents ? X.centsText(tr.advanceCents) : '', advanceOn: tr.advanceOn, note: tr.note, error: '', busy: false };
        P.ret = ''; I.page = 'trn'; H.render(); window.scrollTo(0, 0);
    }
    function tripFormView() {
        const f = P.tform; const edit = !!f.id;
        const backAct = P.ret === 'form' ? 'inv-pj-form-back' : (edit ? 'inv-pj-trip-back' : 'inv-pj-back');
        const top = `${X.head(backAct, T(P.ret === 'form' ? 'pj_back_form' : (edit ? 'pj_back_to_trip' : 'pj_back_to_pj')))}<h1>${esc(T(edit ? 'pj_tr_edit_title' : 'pj_tr_new_title'))}</h1>`;
        const kinds = ['reimburse', 'viatic'];
        return `<main class="mi-main">${top}<form class="mi-card" id="mi-inv-tr-form" novalidate>
            <div class="mi-field"><label for="mi-inv-tr-name">${esc(T('pj_tr_f_name'))}</label><input id="mi-inv-tr-name" type="text" data-iff="pj.t.name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(f.name)}"></div>
            <div class="pj-two"><div class="mi-field"><label for="mi-inv-tr-start">${esc(T('pj_tr_f_start'))}</label><input id="mi-inv-tr-start" type="date" data-iff="pj.t.startOn" value="${esc(f.startOn)}"></div><div class="mi-field"><label for="mi-inv-tr-end">${esc(T('pj_tr_f_end'))}</label><input id="mi-inv-tr-end" type="date" data-iff="pj.t.endOn" value="${esc(f.endOn)}"></div></div>
            <div class="mi-field"><label id="pj-tr-kind-l">${esc(T('pj_tr_f_kind'))}</label><div class="pj-opts" role="group" aria-labelledby="pj-tr-kind-l">${kinds.map((k) => `<button type="button" data-act="inv-pj-tkind" data-value="${k}" aria-pressed="${f.payKind === k}">${esc(T(`pj_trip_kind_${k}`))}</button>`).join('')}</div><span class="mi-muted">${esc(T('pj_tr_f_kind_hint'))}</span></div>
            ${f.payKind === 'viatic' ? `<div class="pj-two"><div class="mi-field"><label for="mi-inv-tr-adv">${esc(T('pj_tr_f_adv'))}</label><input id="mi-inv-tr-adv" class="fin-big" type="text" inputmode="decimal" data-iff="pj.t.advance" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.advance)}"></div><div class="mi-field"><label for="mi-inv-tr-advon">${esc(T('pj_tr_f_adv_on'))}</label><input id="mi-inv-tr-advon" type="date" data-iff="pj.t.advanceOn" value="${esc(f.advanceOn)}"></div></div><span class="mi-muted">${esc(T('pj_tr_f_adv_hint'))}</span>` : ''}
            <div class="mi-field"><label for="mi-inv-tr-note">${esc(T('pj_tr_f_note'))}</label><input id="mi-inv-tr-note" type="text" data-iff="pj.t.note" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"></div>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'pj_f_saving' : 'pj_tr_save'))}</button><button type="button" class="mi-btn ghost block" data-act="${backAct}">${esc(T('pj_f_cancel'))}</button></form></main>`;
    }
    async function submitTrip() {
        const f = P.tform; if (!f || f.busy) return;
        if (!f.name.trim()) { f.error = T('pj_e_name'); H.render(); return; }
        if (f.payKind === 'viatic' && f.advance.trim() && X.parseAmount(f.advance) === null) { f.error = T('i_e_ADVANCE'); H.render(); return; }
        if (X.offline()) { f.error = T('pj_offline'); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        const body = { name: f.name.trim(), startOn: f.startOn, endOn: f.endOn, payKind: f.payKind, advance: f.payKind === 'viatic' && f.advance.trim() ? X.normAmount(f.advance) : '', advanceOn: f.payKind === 'viatic' && f.advance.trim() ? f.advanceOn : '', note: f.note.trim() };
        try {
            if (f.id) { await H.api('PUT', `/inv/trips/${encodeURIComponent(f.id)}`, body); P.tform = null; H.toast(T('pj_tr_edited')); await openTrip(f.id); }
            else {
                const out = await H.api('POST', `/inv/projects/${encodeURIComponent(f.projectId)}/trips`, body); P.tform = null; H.toast(T('pj_tr_saved')); loadHome().catch(() => null);
                if (P.ret === 'form' && I.form) { I.form.projectId = f.projectId; I.form.tripId = out.trip.id; if (!I.form.payTouched) I.form.payKind = out.trip.payKind; P.ret = ''; I.page = 'add'; H.render(); window.scrollTo(0, 0); return; }
                await openTrip(out.trip.id);
            }
        } catch (e) { if (X.bad(e, true)) return; f.busy = false; f.error = failText(e); H.render(); }
    }
    async function openTrip(id) {
        P.trip = { id: Number(id), data: null, all: false, loading: true, error: '' }; I.page = 'trd'; I.backTo = ''; I.detail = null; I.form = null; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        await loadTrip();
    }
    async function loadTrip() {
        const t = P.trip; if (!t) return;
        if (X.offline()) { t.loading = false; if (!t.data) t.error = T('pj_offline'); if (I.page === 'trd') H.render(); return; }
        try { const out = await H.api('GET', `/inv/trips/${encodeURIComponent(t.id)}`); if (P.trip !== t) return; t.data = out; t.loading = false; t.error = ''; } catch (e) { if (P.trip !== t) return; if (X.bad(e, true)) return; t.loading = false; t.error = e.status === 404 ? T('pj_gone_trip') : failText(e); }
        if (I.page === 'trd' && !S.modal) H.render();
    }
    function tripView() {
        const t = P.trip; const back = X.head('inv-pj-back', T('pj_back_to_pj'));
        if (!t || t.loading || !t.data) return loadingPage(back, t && t.error, 'inv-pj-retry');
        const { trip: tr, project, totals: tt, expenses, step, overCents, report } = t.data; const closed = project.status === 'closed'; const viatic = tr.payKind === 'viatic';
        const head = `<h1 class="pj-h1">${esc(tr.name)}</h1><div class="pj-tags">${chip('plane', [dateLine(tr.startOn, tr.endOn) || project.name].join(''))}<span class="inv-pill muted">${esc(T(viatic ? 'pj_trip_kind_viatic' : 'pj_trip_kind_reimburse'))}</span></div>${tr.note ? `<p class="mi-muted" style="margin:0">${esc(tr.note)}</p>` : ''}`;
        // anticipo de un viático: lo recibido, lo gastado y el saldo (con calma: un saldo negativo no es una falta)
        let adv = '';
        if (viatic) {
            const spent = tt.viaticSpentCents; const a = tr.advanceCents; const bal = a - spent; const max = Math.max(a, spent, 1);
            const pctAdv = Math.round((a / max) * 100);
            adv = `<section class="mi-card"><h2>${esc(T('pj_adv_title'))}</h2>${a > 0 ? `<div class="pj-line"><span>${esc(tr.advanceOn ? T('pj_adv_got', { date: X.dayLabel(tr.advanceOn) }) : T('pj_adv_got_nodate'))}</span><b>${esc(money(a))}</b></div>` : `<p class="mi-muted" style="margin:0">${esc(T('pj_adv_none'))}</p>`}
                <div class="pj-hero"><small>${esc(T('pj_adv_spent'))}</small><div class="pj-big">${esc(money(spent))}</div></div>
                ${a > 0 ? `<div class="pj-track" role="img" aria-label="${esc(`${T('pj_adv_spent')} ${money(spent)} · ${T('pj_adv_title')} ${money(a)}`)}"><i class="fill${spent > a ? ' over' : ''}" style="width:${Math.min(100, Math.round((spent / max) * 100))}%"></i><b class="tick" style="left:${pctAdv}%"></b></div><p class="mi-muted" style="margin:0">${esc(T('pj_adv_mark', { amount: money(a) }))}</p>` : ''}
                ${a > 0 || spent > 0 ? `<div class="pj-note">${ic('info')}<span><b>${esc(bal < 0 ? T('pj_balance_neg', { amount: money(-bal) }) : bal > 0 ? T('pj_balance_pos', { amount: money(bal) }) : T('pj_balance_zero'))}.</b> ${esc(bal < 0 ? T('pj_adv_neg') : bal > 0 ? T('pj_adv_pos') : T('pj_adv_zero'))}</span></div>` : ''}
                ${overCents > 0 && tr.diffCents === 0 && !closed ? `<button type="button" class="mi-btn ghost block" data-act="inv-pj-diff" data-value="on">${esc(T('pj_diff_note'))}</button>` : ''}
                ${tr.diffCents > 0 ? `<p class="mi-muted" style="margin:0">${esc(T('pj_diff_noted', { amount: money(tr.diffCents) }))}</p>${tr.diffPaidCents === 0 ? `<button type="button" class="mi-btn small ghost" data-act="inv-pj-diff" data-value="off">${esc(T('pj_diff_off'))}</button>` : ''}` : ''}</section>`;
        }
        // reembolso: tres pasos; SGN solo lo anota
        let rb = '';
        if (tt.reimbN > 0) {
            const idx = step === 'paid' ? 2 : (step === 'sent' || step === 'partial') ? 1 : 0; const total = tt.reimbPaidCents + tt.reimbSentCents + tt.reimbPendingCents; const out = tt.reimbOutstandingCents;
            const stepper = `<ol class="pj-stepper">${[0, 1, 2].map((k) => `<li class="${k < idx ? 'done' : ''}${k === idx ? ' now' : ''}" ${k === idx ? 'aria-current="step"' : ''}><span class="dot">${k < idx || (k === idx && idx === 2) ? ic('check') : ''}</span>${esc(T(`pj_rb_s${k}`))}</li>`).join('')}</ol>`;
            const sentOn = step === 'sent' || step === 'partial';
            rb = `<section class="mi-card"><h2>${esc(T('pj_rb_title'))}</h2>${stepper}<div class="pj-line"><span>${esc(out === 0 ? T('pj_rb_all', { amount: money(total) }) : tt.reimbPaidCents > 0 ? T('pj_rb_got', { a: money(tt.reimbPaidCents), b: money(total) }) : T('pj_rb_owed', { amount: money(out) }))}</span><b>${esc(money(total))}</b></div>
                <p class="mi-muted" style="margin:0">${esc(nExp(tt.reimbN))} · ${esc(T('pj_inv_of', { a: tt.invN, b: tt.n }))} ${esc(T('pj_inv_with').toLowerCase())}</p>
                ${out > 0 ? `${step === 'pending' || step === 'mixed' ? `<button type="button" class="mi-btn block" data-act="inv-pj-reimb-sent" data-kind="trip">${esc(T('pj_rb_sent_btn'))}</button>` : ''}<button type="button" class="mi-btn ${step === 'pending' || step === 'mixed' ? 'ghost' : ''} block" data-act="inv-pj-reimb-paid" data-kind="trip">${esc(T('pj_rb_paid_btn'))}</button>${sentOn || step === 'mixed' ? `<button type="button" class="mi-btn ghost block" data-act="inv-pj-reimb-unsend" data-kind="trip">${esc(T('pj_rb_unsend_btn'))}</button>` : ''}` : ''}
                <p class="inv-cs-from" style="margin:0">${ic('lock')} ${esc(T('pj_rb_note'))}</p></section>`;
        }
        const invCard = `<section class="mi-card"><h2>${esc(T('pj_inv_title'))}</h2><div class="pj-line"><span>${esc(T('pj_inv_with'))}</span><b>${esc(T('pj_inv_of', { a: report.invoiced, b: report.total }))}</b></div>${report.total ? bar([['inv', report.invoiced], ['rest', report.total - report.invoiced]], T('pj_inv_of', { a: report.invoiced, b: report.total })) : ''}<p class="mi-muted" style="margin:0">${esc(report.total && report.invoiced < report.total ? T('pj_inv_missing', { n: report.total - report.invoiced }) : report.total ? T('pj_inv_all') : T('pj_tx_none'))}</p></section>`;
        const list = t.all ? expenses : expenses.slice(0, 5);
        const txs = `<section class="mi-card"><h2>${esc(T('pj_tx_title', { n: t.data.expensesTotal }))}</h2>${list.length ? list.map((e) => X.rowHtml(e, 'inv-pj-exp')).join('') : `<p class="mi-muted" style="margin:0">${esc(T('pj_tx_none'))}</p>`}${expenses.length > 5 ? `<button type="button" class="pj-link" data-act="inv-pj-trip-all">${esc(T(t.all ? 'pj_tx_less' : 'pj_tx_more', { n: t.data.expensesTotal }))}</button>` : ''}</section>`;
        return `<main class="mi-main">${back}${head}${adv}${rb}${invCard}${txs}
            ${closed ? '' : `<button type="button" class="mi-btn block fin-add" data-act="inv-pj-trip-capture">${esc(T('pj_tx_capture'))}</button>`}
            <section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="inv-pj-report" data-value="trip">${ic('download')}${esc(T('pj_tx_download'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-pj-trip-edit">${esc(T('pj_tr_edit'))}</button><button type="button" class="mi-btn danger block" data-act="inv-pj-trip-del-ask">${esc(T('pj_tr_del'))}</button></section></main>`;
    }
    async function deleteTrip() {
        const t = P.trip; S.modal = null; if (!t) { H.render(); return; }
        try { await H.api('DELETE', `/inv/trips/${encodeURIComponent(t.id)}`); H.toast(T('pj_tr_deleted')); P.trip = null; loadHome().catch(() => null); await openProject(t.data ? t.data.project.id : (P.detail && P.detail.id), true); } catch (e) { if (!X.bad(e)) H.toast(failText(e)); H.render(); }
    }

    // ---- reembolso (SGN solo lo anota) ----
    // kind = 'trip' (el viaje abierto) o 'expense' (un gasto: data-id)
    async function reimburse(kind, id, body) {
        const path = kind === 'trip' ? `/inv/trips/${encodeURIComponent(id)}/reimbursement` : `/inv/expenses/${encodeURIComponent(id)}/reimbursement`;
        const out = await H.api('POST', path, body);
        if (kind === 'trip') { if (P.trip && P.trip.id === Number(id)) { P.trip.data = out; } } else if (X.afterExpenseChange) X.afterExpenseChange();
        loadHome().catch(() => null);
        return out;
    }
    async function quickReimb(kind, id, action) {
        try { await reimburse(kind, id, { action }); H.toast(T('pj_rb_undone')); } catch (e) { if (!X.bad(e)) H.toast(failText(e)); }
        H.render();
    }
    function openPaidSheet(kind, id) {
        let out = 0;
        if (kind === 'trip' && P.trip && P.trip.data) out = P.trip.data.totals.reimbOutstandingCents;
        else if (kind === 'expense' && I.detail && I.detail.expense) { const e = I.detail.expense; out = Math.max(0, e.amountCents - (e.reimbCents || 0)); }
        P.rform = { kind, id: Number(id), amount: out ? X.centsText(out) : '', on: X.localDate(), error: '', busy: false, max: out };
        S.modal = { type: 'inv-pj-reimb' }; H.render();
    }
    async function submitReimb() {
        const f = P.rform; if (!f || f.busy) return;
        const cents = X.parseAmount(f.amount);
        if (f.amount.trim() && (cents === null || cents <= 0 || cents > f.max)) { f.error = T('i_e_REIMB_AMOUNT'); H.render(); return; }
        if (!X.validDate(f.on)) { f.error = T('i_e_REIMB_DATE'); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        try { await reimburse(f.kind, f.id, { action: 'paid', ...(f.amount.trim() ? { amount: X.normAmount(f.amount) } : {}), on: f.on }); P.rform = null; S.modal = null; H.toast(T('pj_rb_done')); } catch (e) { if (X.bad(e, true)) return; f.busy = false; f.error = failText(e); }
        H.render();
    }

    // ---- reporte para entregar ----
    function openReport(what) { P.rep = { what }; S.modal = { type: 'inv-pj-report' }; H.render(); }
    async function downloadReport(format) {
        const r = P.rep; if (!r) return; S.modal = null; H.render();
        const id = r.what === 'trip' ? (P.trip && P.trip.id) : (P.detail && P.detail.id); if (!id) return;
        const en = H.lang() === 'en';
        await X.download(`/inv/report?${r.what === 'trip' ? 'trip' : 'project'}=${encodeURIComponent(id)}&format=${format}&lang=${H.lang()}`, `${en ? 'report' : 'reporte'}-${r.what === 'trip' ? (en ? 'trip' : 'viaje') : (en ? 'project' : 'proyecto')}-${id}.${format === 'zip' ? 'zip' : 'csv'}`);
    }

    // ---- modales ----
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, doAct, doLabel) => shell(`<h2>${esc(title)}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${doAct}">${esc(doLabel)}</button></div>`);
        if (m.type === 'inv-pj-del') return ask(T('pj_del_ask'), 'inv-pj-del-do', T('pj_del_yes'));
        if (m.type === 'inv-pj-trip-del') return ask(T('pj_tr_del_ask'), 'inv-pj-trip-del-do', T('pj_del_yes'));
        if (m.type === 'inv-pj-report') {
            const r = P.rep || { what: 'project' };
            return shell(`<h2>${esc(T(r.what === 'trip' ? 'pj_rep_title_t' : 'pj_rep_title_p'))}</h2><p class="mi-muted" style="margin:0">${esc(T('pj_rep_hint', { what: T(r.what === 'trip' ? 'pj_rep_what_t' : 'pj_rep_what_p') }))}</p>
                <button type="button" class="mi-btn block" data-act="inv-pj-report-dl" data-value="csv">${ic('download')}${esc(T('pj_rep_csv'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-pj-report-dl" data-value="zip">${ic('download')}${esc(T('pj_rep_zip'))}</button>
                <p class="mi-muted" style="margin:0">${esc(T('pj_rep_cols'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('pj_rep_close'))}</button></div>`);
        }
        if (m.type === 'inv-pj-reimb') {
            const f = P.rform; if (!f) return '';
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-inv-reimb-form" role="dialog" aria-modal="true" novalidate><h2>${esc(T('pj_rb_sheet'))}</h2>
                <div class="mi-field"><label for="mi-inv-reimb-amount">${esc(T('pj_rb_amount'))}</label><input id="mi-inv-reimb-amount" class="fin-big" type="text" inputmode="decimal" data-iff="pj.r.amount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.amount)}"></div>
                <div class="mi-field"><label for="mi-inv-reimb-on">${esc(T('pj_rb_on'))}</label><input id="mi-inv-reimb-on" type="date" data-iff="pj.r.on" max="${esc(X.dayShift(1))}" value="${esc(f.on)}"></div>
                <p class="mi-muted" style="margin:0">${esc(T('pj_rb_hint'))}</p><p class="inv-cs-from" style="margin:0">${ic('lock')} ${esc(T('pj_rb_note'))}</p>
                ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" ${f.busy ? 'disabled' : ''}>${esc(T('pj_rb_save'))}</button></div></form></div>`;
        }
        return '';
    }

    // ---- el formulario de un gasto: ámbito, empresa, proyecto, viaje y cómo te lo paga la empresa ----
    const entsFor = (scope) => X.activeEntities().filter((e) => (scope === 'company' ? e.scope === 'work' : scope === 'business' ? e.scope === 'business' : e.scope !== 'work' && e.scope !== 'business'));
    const projectsFor = (f) => {
        const list = ((P.home && P.home.projects) || []).filter((p) => p.scope === f.scope && p.status === 'active' && (!f.entityId || p.entityId === f.entityId));
        if (f.projectId && !list.some((p) => p.id === f.projectId)) { const cur = ((P.home && P.home.projects) || []).find((p) => p.id === f.projectId); list.unshift(cur || { id: f.projectId, name: f.projectName || '…', trips: [], status: 'closed' }); }
        return list;
    };
    const tripsFor = (f) => { const p = ((P.home && P.home.projects) || []).find((x) => x.id === f.projectId); const list = (p && p.trips) || []; return f.tripId && !list.some((t) => t.id === f.tripId) ? [{ id: f.tripId, name: f.tripName || '…', payKind: 'reimburse' }, ...list] : list; };
    function formScope(f, dis) {
        const sc = ['personal', 'business', 'company'];
        const icon = { personal: 'user', business: 'store', company: 'building' };
        return `<div class="mi-field"><label id="pj-fs-l">${esc(T('pj_f_scope_q'))}</label><div class="pj-opts" role="group" aria-labelledby="pj-fs-l">${sc.map((v) => `<button type="button" data-act="inv-pj-fscope" data-value="${v}" aria-pressed="${f.scope === v}" ${dis}>${ic(icon[v])}${esc(T(`pj_sc_${v}`))}</button>`).join('')}</div>${f.scope !== 'personal' && !entsFor(f.scope).length ? `<span class="inv-check" role="status">${esc(T('pj_f_no_ent_scope'))} <button type="button" class="pj-link inline" data-act="inv-ents">${esc(T('pj_go_rfc'))}</button></span>` : ''}</div>`;
    }
    function formProject(f, dis) {
        if (f.scope === 'personal') return '';
        const projs = projectsFor(f); const trips = f.projectId ? tripsFor(f) : [];
        const closedLocked = dis ? 'disabled' : '';
        const projSel = `<div class="mi-field"><label for="mi-inv-f-project">${esc(T('pj_f_proj'))}</label><select id="mi-inv-f-project" data-iff="projectId" ${closedLocked}><option value="">${esc(T('pj_f_proj_none'))}</option>${projs.map((p) => `<option value="${esc(p.id)}" ${p.id === f.projectId ? 'selected' : ''}>${esc(p.status === 'closed' ? T('pj_f_closed_proj', { name: p.name }) : p.name)}</option>`).join('')}</select><span class="mi-muted">${esc(T('pj_f_proj_only'))}</span>${f.id ? '' : `<button type="button" class="pj-link inline" data-act="inv-pj-fnew-proj">${esc(T('pj_f_new_proj'))}</button>`}</div>`;
        const tripSel = f.projectId && f.scope === 'company' ? `<div class="mi-field"><label for="mi-inv-f-trip">${esc(T('pj_f_trip'))}</label><select id="mi-inv-f-trip" data-iff="tripId" ${closedLocked}><option value="">${esc(T('pj_f_trip_none'))}</option>${trips.map((t) => `<option value="${esc(t.id)}" ${t.id === f.tripId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>${f.id ? '' : `<button type="button" class="pj-link inline" data-act="inv-pj-fnew-trip">${esc(T('pj_f_new_trip'))}</button>`}</div>` : '';
        return projSel + tripSel;
    }
    function formPay(f, dis, viaticBox) {
        if (f.scope !== 'company') return viaticBox;
        const opts = ['reimburse', 'viatic', 'own'];
        return `<div class="mi-field"><label id="pj-fp-l">${esc(T('pj_f_pay'))}</label><div class="pj-opts" role="group" aria-labelledby="pj-fp-l">${opts.map((v) => `<button type="button" data-act="inv-pj-fpay" data-value="${v}" aria-pressed="${f.payKind === v}" ${dis}>${esc(T(`pj_pay_${v}`))}</button>`).join('')}</div><span class="mi-muted">${esc(T(`pj_pay_hint_${f.payKind}`))}</span></div>`;
    }
    // el estado que el formulario necesita al empezar (un gasto nuevo o uno que se edita)
    const formInit = (e, preset) => {
        const src = e || preset || {};
        return { scope: src.scope || ((preset && preset.scope) || 'personal'), projectId: src.projectId || null, tripId: src.tripId || null, projectName: src.projectName || '', tripName: src.tripName || '', payKind: src.payKind || 'own', payTouched: !!e };
    };
    function onScope(f, scope) {
        if (f.scope === scope) return;
        f.scope = scope; f.projectId = null; f.tripId = null; f.payKind = 'own'; f.payTouched = false; f.pick = null; f.entityTouched = false;
        const list = entsFor(scope); const keep = list.find((e) => e.id === X.lastEntity());
        f.entityId = keep ? keep.id : (list.find((e) => e.isSelf) || list[0] || { id: 0 }).id;
    }
    function onProject(f, id) {
        f.projectId = Number(id) || null; f.tripId = null; f.pick = null;
        const p = ((P.home && P.home.projects) || []).find((x) => x.id === f.projectId);
        if (p) { f.projectName = p.name; if (p.billTo && entsFor(f.scope).some((e) => e.id === p.entityId)) f.entityId = p.entityId; f.entityTouched = false; }
    }
    function onTrip(f, id) {
        f.tripId = Number(id) || null;
        const t = tripsFor(f).find((x) => x.id === f.tripId);
        if (t) { f.tripName = t.name; if (!f.payTouched && f.scope === 'company') f.payKind = t.payKind; }
    }
    const formBody = (f) => ({ scope: f.scope, ...(f.projectId ? { projectId: f.projectId } : {}), ...(f.tripId ? { tripId: f.tripId } : {}), ...(f.scope === 'company' ? { payKind: f.payKind } : {}) });
    // la edición: solo lo que cambió (null = quitar proyecto o viaje)
    function formDiff(f, body) {
        const o = f.orig || {};
        if (f.scope !== (o.scope || 'personal')) body.scope = f.scope;
        if ((f.projectId || 0) !== (o.projectId || 0)) body.projectId = f.projectId || null;
        if ((f.tripId || 0) !== (o.tripId || 0)) body.tripId = f.tripId || null;
        if (f.scope === 'company' && f.payKind !== (o.payKind || 'own')) body.payKind = f.payKind;
        if (f.scope !== 'company' && (o.payKind || 'own') !== 'own' && f.scope !== (o.scope || 'personal')) body.payKind = 'own';
        if (f.scope === 'company') delete body.viatic; // el servidor lo saca del «Cómo te lo paga la empresa»
        return body;
    }
    const formCheck = (f) => (f.scope !== 'personal' && !entsFor(f.scope).length ? 'pj_e_no_ent' : '');
    const queueFields = (f) => ({ ...(f.scope && f.scope !== 'personal' ? { scope: f.scope } : {}), ...(f.projectId ? { projectId: f.projectId } : {}), ...(f.tripId ? { tripId: f.tripId } : {}), ...(f.scope === 'company' && f.payKind !== 'own' ? { payKind: f.payKind } : {}) });

    // ---- el detalle de un gasto ----
    function detailRows(e, kv) {
        const ent = entOf(e.entityId); let rows = '';
        rows += kv(T('pj_d_scope'), T(`pj_c_${e.scope || 'personal'}`));
        if (e.scope === 'company' && ent) rows += kv(T('pj_d_company'), `${X.entLabel(ent)} · ${T(ent.workRel === 'consulting' ? 'pj_rel_consulting' : 'pj_rel_payroll')}`);
        if (e.projectName) rows += kv(T('pj_d_project'), e.projectName);
        if (e.tripName) rows += kv(T('pj_d_trip'), e.tripName);
        if (e.scope === 'company') rows += kv(T('pj_d_pay'), T(`pj_pay_${e.payKind || 'own'}`));
        if (e.payKind === 'reimburse') {
            const st = e.reimbStatus || 'pending';
            rows += kv(T('pj_d_reimb'), st === 'paid' ? `${T('pj_st_paid')}${e.reimbOn ? T('pj_d_reimb_on', { date: X.dayLabel(e.reimbOn) }) : ''}` : e.reimbCents > 0 ? `${T('pj_d_reimb_paid', { a: money(e.reimbCents), b: money(e.amountCents) })}${e.reimbOn ? T('pj_d_reimb_on', { date: X.dayLabel(e.reimbOn) }) : ''}` : T(st === 'sent' ? 'pj_st_sent' : 'pj_st_pending'));
        }
        return rows;
    }
    function detailActions(e) {
        if (e.payKind !== 'reimburse') return '';
        const st = e.reimbStatus || 'pending'; const owed = e.amountCents - (e.reimbCents || 0); const b = (act, key, cls) => `<button type="button" class="mi-btn ${cls || ''} block" data-act="${act}" data-kind="expense" data-id="${esc(e.id)}">${esc(T(key))}</button>`;
        let html = '';
        if (owed > 0) { if (st === 'pending') html += b('inv-pj-reimb-sent', 'pj_x_sent_btn'); html += b('inv-pj-reimb-paid', 'pj_x_paid_btn', st === 'pending' ? 'ghost' : ''); if (st === 'sent') html += b('inv-pj-reimb-unsend', 'pj_x_unsend_btn', 'ghost'); }
        else html += b('inv-pj-reimb-unsend', 'pj_x_undo_btn', 'ghost');
        return `<section class="mi-card"><h2>${esc(T('pj_d_reimb'))}</h2>${html}<p class="inv-cs-from" style="margin:0">${ic('lock')} ${esc(T('pj_rb_note'))}</p></section>`;
    }

    // ---- Mis RFC: el tipo de cada RFC (Mi negocio · Empresa donde trabajo · Otro) ----
    const scopeNow = (f) => (f.self ? 'personal' : f.scope || '');
    function typePicker(f) {
        if (f.self) return '';
        const radios = [['business', 'store', 'pj_ty_biz'], ['work', 'building', 'pj_ty_work'], ['other', 'user', 'pj_ty_other']];
        const picks = radios.map(([v, icon, k]) => `<label class="pj-radio"><input type="radio" name="pj-ty" data-iff="pj.e.scope" value="${v}" ${f.scope === v ? 'checked' : ''}><span><b>${ic(icon)}${esc(T(k))}</b><small>${esc(T(`${k}_d`))}</small></span></label>`).join('');
        const rel = f.scope === 'work' ? `<div class="mi-field"><label id="pj-rel-l">${esc(T('pj_ty_rel'))}</label><div class="pj-opts" role="group" aria-labelledby="pj-rel-l">${['payroll', 'consulting'].map((v) => `<button type="button" data-act="inv-pj-rel" data-value="${v}" aria-pressed="${f.workRel === v}">${ic(v === 'consulting' ? 'brief' : 'badge')}${esc(T(`pj_rel_${v}`))}</button>`).join('')}</div><span class="mi-muted">${esc(T('pj_ty_rel_hint'))}</span><p class="pj-note" style="margin:0">${ic('info')}<span>${esc(T('pj_ty_label'))}</span></p></div>` : '';
        return `<fieldset class="pj-fs"><legend>${esc(T('pj_ty_title'))}</legend><div class="pj-radios">${picks}</div>${f.locked ? `<p class="inv-check" role="status">${esc(T('pj_ty_locked'))}</p>` : ''}</fieldset>${rel}`;
    }
    const entInit = (e) => ({ scope: e && !e.isSelf ? (e.scope || '') : '', workRel: e ? (e.workRel || '') : '', locked: !!(e && e.projectCount) });
    function entCheck(f) { if (f.self) return ''; if (!f.id && !f.scope) return 'pj_ty_need'; if (f.scope === 'work' && !f.workRel) return 'pj_ty_need_rel'; return ''; }
    function entBody(f, orig) {
        if (f.self || !f.scope) return {};
        if (f.id && orig && orig.scope === f.scope && (orig.workRel || '') === (f.workRel || '')) return {};
        return { scope: f.scope, ...(f.scope === 'work' ? { workRel: f.workRel } : {}) };
    }
    function entTag(e) {
        if (e.isSelf) return `<span class="pj-tags">${chip('user', T('pj_c_personal'))}</span>`;
        const t = e.scope === 'business' ? chip('store', T('pj_c_business')) : e.scope === 'work' ? `${chip('building', T('pj_c_company'))}${relChip(e.workRel)}` : e.scope === 'other' ? chip('user', T('pj_ty_other')) : chip('info', T('pj_ty_none'));
        const used = e.scope === 'business' || e.scope === 'work' ? `<span class="pj-used">${esc(T('pj_ty_used', { p: e.projectCount ? nTxt(e.projectCount, 'pj_ty_projects_one', 'pj_ty_projects') : T('pj_ty_no_projects'), g: e.expenseCount ? nTxt(e.expenseCount, 'pj_ty_expenses_one', 'pj_ty_expenses') : T('pj_ty_used_none') }))}</span>` : '';
        return `<span class="pj-tags">${t}</span>${used}`;
    }

    // ---- lo que mi-inv.js le pasa a esta pantalla ----
    function view() {
        if (I.page === 'pjn' && P.form) return projectFormView();
        if (I.page === 'trn' && P.tform) return tripFormView();
        if (I.page === 'trd') return tripView();
        if (I.page === 'pjd') return projectView();
        return listView();
    }
    async function reopen(where) {
        if (where === 'trd' && P.trip) { I.page = 'trd'; H.render(); window.scrollTo(0, 0); await loadTrip(); return; }
        if (P.detail) { I.page = 'pjd'; H.render(); window.scrollTo(0, 0); await loadProject(); return; }
        I.page = 'main'; H.render();
    }
    async function click(act, el) {
        const v = el.dataset.value; const id = el.dataset.id;
        switch (act) {
            case 'inv-pj-scope': I.scope = ['all', 'personal', 'business', 'company'].includes(v) ? v : 'all'; I.scopeEnt = 0; H.render(); await X.reload(true); break;
            case 'inv-pj-ent': I.scopeEnt = Number(v) || 0; H.render(); await X.reload(true); break;
            case 'inv-pj-list': await openList(); break;
            case 'inv-pj-tab': P.tab = v === 'closed' ? 'closed' : 'active'; H.render(); break;
            case 'inv-pj-group': P.group = v === 'all' ? 'all' : 'company'; H.render(); break;
            case 'inv-pj-open': P.from = I.page === 'pj' ? 'list' : ''; await openProject(id); break;
            case 'inv-pj-retry': if (I.page === 'trd') { P.trip.error = ''; P.trip.loading = true; H.render(); await loadTrip(); } else if (P.detail) { P.detail.error = ''; P.detail.loading = true; H.render(); await loadProject(); } break;
            case 'inv-pj-back': if (I.page === 'trn') { I.page = P.detail ? 'pjd' : 'main'; P.tform = null; H.render(); } else if (I.page === 'trd' || I.page === 'pjn') { I.page = P.detail ? 'pjd' : 'main'; P.form = null; H.render(); if (P.detail) loadProject(); } else { I.page = P.from === 'list' ? 'pj' : 'main'; P.detail = null; H.render(); if (I.page === 'pj') loadList(); else X.reload(true); } window.scrollTo(0, 0); break;
            case 'inv-pj-new': P.from = I.page === 'pj' ? 'list' : ''; openNew(null, ''); break;
            case 'inv-pj-cancel': P.form = null; I.page = P.list || !P.home ? 'pj' : 'main'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-pj-pscope': if (P.form && !P.form.id) { P.form.scope = v === 'business' ? 'business' : 'company'; const l = entForScope(P.form.scope); P.form.entityId = l.length ? l[0].id : 0; H.render(); } break;
            case 'inv-pj-edit': openEdit(); break;
            case 'inv-pj-period': if (P.detail && PERIODS.includes(v)) { P.detail.period = v; await loadProject(); } break;
            case 'inv-pj-line': if (P.detail) { P.detail.line = P.detail.line === v ? '' : v; P.detail.exp = null; H.render(); await loadProject(); const x = document.getElementById('mi-inv-pj-x'); if (x) x.scrollIntoView({ block: 'nearest' }); } break;
            case 'inv-pj-clear': if (P.detail) { P.detail.line = ''; P.detail.exp = null; H.render(); } break;
            case 'inv-pj-more': { const d = P.detail; if (d && d.exp) { const out = await H.api('GET', `/inv/expenses?project=${d.id}&filter=${LINE_FILTERS[d.line]}&limit=20&offset=${d.exp.expenses.length}`).catch(() => null); if (out && P.detail === d) { d.exp = { ...out, expenses: d.exp.expenses.concat(out.expenses) }; H.render(); } } break; }
            case 'inv-pj-close': await setStatus('closed'); break;
            case 'inv-pj-reopen': await setStatus('active'); break;
            case 'inv-pj-del-ask': S.modal = { type: 'inv-pj-del' }; H.render(); break;
            case 'inv-pj-del-do': await deleteProject(); break;
            case 'inv-pj-trip': await openTrip(id); break;
            case 'inv-pj-trip-new': openTripNew(''); break;
            case 'inv-pj-trip-back': if (P.trip) { I.page = 'trd'; P.tform = null; H.render(); window.scrollTo(0, 0); } break;
            case 'inv-pj-trip-edit': openTripEdit(); break;
            case 'inv-pj-tkind': if (P.tform) { P.tform.payKind = v === 'viatic' ? 'viatic' : 'reimburse'; H.render(); } break;
            case 'inv-pj-trip-all': if (P.trip) { P.trip.all = !P.trip.all; H.render(); } break;
            case 'inv-pj-trip-del-ask': S.modal = { type: 'inv-pj-trip-del' }; H.render(); break;
            case 'inv-pj-trip-del-do': await deleteTrip(); break;
            case 'inv-pj-trip-capture': { const t = P.trip && P.trip.data; if (t) { I.backTo = 'trd'; X.startForm(null, { scope: t.project.scope, entityId: t.project.entityId, projectId: t.project.id, projectName: t.project.name, tripId: t.trip.id, tripName: t.trip.name, payKind: t.trip.payKind === 'viatic' ? 'viatic' : 'reimburse', payTouched: false }); } break; }
            case 'inv-pj-exp': I.backTo = I.page === 'trd' ? 'trd' : 'pjd'; await X.openDetail(id, I.backTo); break;
            case 'inv-pj-diff': if (P.trip) { try { const out = await H.api('POST', `/inv/trips/${encodeURIComponent(P.trip.id)}/difference`, { on: v === 'on' }); P.trip.data = out; loadHome().catch(() => null); H.toast(T('pj_rb_undone')); } catch (e) { if (!X.bad(e)) H.toast(failText(e)); } H.render(); } break;
            case 'inv-pj-reimb-sent': await quickReimb(el.dataset.kind, el.dataset.kind === 'trip' ? (P.trip && P.trip.id) : id, 'sent'); break;
            case 'inv-pj-reimb-unsend': await quickReimb(el.dataset.kind, el.dataset.kind === 'trip' ? (P.trip && P.trip.id) : id, 'pending'); break;
            case 'inv-pj-reimb-paid': openPaidSheet(el.dataset.kind, el.dataset.kind === 'trip' ? (P.trip && P.trip.id) : id); break;
            case 'inv-pj-report': openReport(v === 'trip' ? 'trip' : 'project'); break;
            case 'inv-pj-report-dl': await downloadReport(v === 'zip' ? 'zip' : 'csv'); break;
            case 'inv-pj-fscope': { const f = I.form; if (f) { onScope(f, v); H.render(); X.pick(); } break; }
            case 'inv-pj-fpay': { const f = I.form; if (f) { f.payKind = v; f.payTouched = true; H.render(); X.pick(); } break; }
            case 'inv-pj-fnew-proj': { const f = I.form; if (f) { P.from = ''; openNew({ scope: f.scope, entityId: f.entityId }, 'form'); } break; }
            case 'inv-pj-fnew-trip': { if (I.form && I.form.projectId) openTripNew('form'); break; }
            case 'inv-pj-form-back': P.form = null; P.tform = null; P.ret = ''; I.page = I.form ? 'add' : 'main'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-pj-rel': { const f = I.entForm; if (f) { f.workRel = v === 'consulting' ? 'consulting' : 'payroll'; H.render(); } break; }
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-pj-form') submitProject();
        else if (form.id === 'mi-inv-tr-form') submitTrip();
        else if (form.id === 'mi-inv-reimb-form') submitReimb();
        else return false;
        return true;
    }
    // al escribir solo se guarda lo escrito (sin repintar, así no se pierde el cursor)
    function input(el) {
        const ff = el.dataset && el.dataset.iff; if (!ff || !ff.startsWith('pj.')) return false;
        const [, form, field] = ff.split('.');
        const f = form === 'p' ? P.form : form === 't' ? P.tform : form === 'r' ? P.rform : form === 'e' ? I.entForm : null; if (!f) return true;
        if (form === 'e') { if (field === 'scope') { f.scope = el.value; if (el.value !== 'work') f.workRel = ''; } return true; }
        if (field === 'billTo') { f.billTo = !!el.checked; return true; }
        if (field === 'entityId') { f.entityId = Number(el.value) || 0; return true; }
        if (field === 'amount' || field === 'advance') { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); f[field] = el.value; return true; }
        if (field in f) f[field] = el.value;
        return true;
    }
    function change(event) {
        const el = event.target; if (!input(el)) return false;
        const ff = el.dataset.iff;
        if (ff === 'pj.e.scope') H.render(); // al elegir «Empresa donde trabajo» sale «Cómo trabajas con ella»
        if (ff === 'pj.p.entityId' || ff === 'pj.p.billTo') H.render();
        return true;
    }
    // un cambio en el formulario del gasto (select de proyecto o de viaje): lo atiende mi-inv.js con estas
    return { owns, typing, view, modal, click, submit, input, change, reset, reopen, openList, openProject, loadHome, homeBar, homeBlock, chips, relevant,
        formInit, formScope, formProject, formPay, formBody, formDiff, formCheck, queueFields, onScope, onProject, onTrip, entsFor,
        detailRows, detailActions, typePicker, entInit, entCheck, entBody, entTag, home: () => P.home, fromCache: (list) => { P.home = { projects: list.map((p) => ({ ...p, status: 'active', billTo: false })), all: list.length, offline: true }; }, cacheList: () => ((P.home && P.home.projects) || []).filter((p) => p.status === 'active').map((p) => ({ id: p.id, name: p.name, scope: p.scope, entityId: p.entityId, trips: (p.trips || []).map((t) => ({ id: t.id, name: t.name, payKind: t.payKind })) })) };
};
})();
