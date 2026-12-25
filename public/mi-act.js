// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD (Daniel, 2026-12-14; como calendario y con filtros, 2026-12-21), dentro de la página /mi: el historial de TODO lo que le pasa a la persona, como la pestaña «Actividad» de Uber. Este archivo NO hace nada al cargarse: solo define window.MiActivity, y mi-app.js
// lo arma con lo que necesita (su estado, sus textos, el acceso a la API y el pintado), igual que mi-fin.js o mi-learn.js. Las rutas están en endActivityRoutes.js (/api/public/mi/activity*).
//   · Se ve como Lista · Mes · Semana (se acuerda la última en este aparato). Arriba, siete TIPOS con su color (Mis servicios, Aliados, Celebraciones, Frases, Actualizaciones, Mi perfil, App en el celular; Celebraciones y Frases nacen apagados) y dos botones: «Filtros» (la hoja de mi-actfilter.js: servicio, cuándo, estado y monto, buscar, «Mis filtros») y «Excel» (baja lo filtrado).
//   · Mes: la cuadrícula con puntitos de color y la tarjeta del día con «Abrir este día en el Calendario». Semana: siete renglones con lo de cada día y la misma tarjeta del día.
//   · «Por atender» (con su número) arriba y «Anteriores» abajo, agrupadas por día; 30 tarjetas y «Mostrar más». Cada tarjeta: ícono del servicio, categoría · hora, qué pasó, detalle, estado y un botón que lleva al servicio.
//   · Tocar una tarjeta abre su historia (solicitado → en revisión → resultado) y un botón «Ir a …». Solo la persona ve su actividad: los negocios no.
//   · El servidor manda CÓDIGOS y datos (kind, status, params); aquí se vuelven frases en el idioma de la pantalla. Las fechas llegan en UTC y se muestran en la hora del aparato. Nada de montos en los avisos.
//   · Descargar: se junta lo que ya trae el servidor, página por página, y se arma un CSV para Excel (con BOM y sin fórmulas ejecutables) aquí mismo.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Para ir a un servicio no toca el estado de mi-app.js: «hace clic» con las mismas acciones (data-act) que ya usan sus botones.
// Lo que mi-app.js llama: visible(), view(), enter(), badge() (el número de «Por atender»), click(act, el), modal(m) (la hoja de filtros), submit(), input(), change(), afterMe(), reset(). El Calendario usa openDay(), describeCal() y typeColor().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    fin: svg('<path d="M3 7a2 2 0 0 1 2-2h12v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14" r="1"/>'),
    inv: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    adv: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
    loan: svg('<circle cx="9" cy="9" r="5"/><path d="M14 7.5a5 5 0 1 1-3 8.5"/>'),
    opp: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    space: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.6c2.6.2 4.5 1.9 4.5 4.9"/>'),
    biz: svg('<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M5 11v9h14v-9"/>'),
    learn: svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),
    notes: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
    tips: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
    conn: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'),
    chk: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.2l2.6 1.6M9.5 3h5"/>'),
    mkt: svg('<path d="M5 9h14l-1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>'), // Mercadito (2026-12-22, pieza 1): la categoría ya está reservada; todavía no hay eventos (llegan con las publicaciones, pieza 2)
    trn: svg('<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4.5c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8V11"/><path d="M21 9v5"/>'),
    acct: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),
    dates: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
    note: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
    app: svg('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
    phr: svg('<path d="M7 7h4v4H9c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5zm7 0h4v4h-2c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5z"/>'),
    upd: svg('<path d="M12 19V6M6 11l6-6 6 6"/>'),
    all: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
    down: svg('<path d="M6 9l6 6 6-6"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    next: svg('<path d="m9 6 6 6-6 6"/>'),
    layers: svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
    cal: svg('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
    repeat: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
};
const FINAL = { adv_request: ['deducted', 'rejected', 'cancelled'], loan_request: ['paid', 'rejected', 'cancelled'], opp_interest: ['invested', 'declined', 'withdrawn'], inv_expense: ['invoiced', 'no_invoice'], inv_mail: ['stopped'], chk_punch: ['ok', 'voided'], chk_team_member: ['active', 'left', 'removed'], chk_team_invite: ['used', 'revoked', 'expired'], chk_tt: ['approved', 'rejected', 'cancelled'] };
const PAGE = 30; const DOWNLOAD_PAGES = 50; // hasta 5,000 tarjetas por descarga
const VIEWS = ['list', 'day', 'week', 'month', 'year']; // de lo más chico a lo más grande (2026-12-21: Día y Año)

const TXT = {
    es: {
        act_attn: 'Por atender', act_past: 'Anteriores', act_more: 'Mostrar más', act_loading_more: 'Cargando…', act_retry: 'Reintentar',
        act_err: 'No se pudo cargar tu actividad. Revisa tu conexión.', act_err_more: 'No se pudieron cargar más. Inténtalo otra vez.',
        act_empty: 'Todavía no hay actividad. Cuando uses la app, aquí verás lo que haces y lo que te pasa, por fecha.', act_empty_filter: 'No hay actividad con estos filtros.', act_empty_attn: 'Todo al día: no tienes nada por atender.', act_clear_filters: 'Quitar los filtros',
        act_download: 'Descargar a Excel', act_dl_busy: 'Preparando…', act_dl_done: 'Descarga lista.', act_dl_err: 'No se pudo preparar la descarga. Inténtalo otra vez.', act_dl_none: 'No hay nada que descargar con estos filtros.',
        act_csv_head: 'Fecha,Hora,Tipo,Servicio o categoría,Qué pasó,Detalle,Monto,Estado', act_csv_file: 'mi-actividad.csv',
        act_c_fin: 'Finanzas personales', act_c_mkt: 'Mercadito', act_c_inv: 'Facturas', act_c_adv: 'Adelantos', act_c_loan: 'Préstamos', act_c_opp: 'Inversiones', act_c_space: 'Plan Equipo', act_c_biz: 'Negocios', act_c_learn: 'Aprender', act_c_notes: 'Notas', act_c_cal: 'Calendario', act_c_tips: 'Consejos', act_c_conn: 'Conecta', act_c_acct: 'Mi perfil', act_c_dates: 'Celebración', act_c_note: 'Avisos', act_c_app: 'App en el celular', act_c_phr: 'Frase del día', act_c_upd: 'Actualizaciones',
        act_b_see: 'Ver', act_b_read: 'Leer', act_b_invoice: 'Pedir factura', act_b_space: 'Ver el espacio',
        act_go_fin: 'Ir a Finanzas personales', act_go_inv: 'Ir a Facturas', act_go_adv: 'Ir a Adelanto de quincena', act_go_loan: 'Ir a Préstamos', act_go_opp: 'Ir a Inversiones', act_go_space: 'Ir a Plan Equipo', act_go_biz: 'Ir a Servicios', act_go_learn: 'Ir a Aprender', act_go_notes: 'Ir a Notas', act_go_cal: 'Ir al Calendario', act_go_tips: 'Ir a Consejos', act_go_conn: 'Ir a Conecta', act_go_note: 'Ver mis avisos', act_go_acct: 'Ir a Cuenta',
        act_detail: 'Detalle', act_rec_n: '{n} veces', act_rec_since: 'desde {date}', act_rec_each: 'Cada vez ({n})', act_rec_more: 'y {n} más', act_rec_last: 'Última vez', act_rec_hint: 'Lo juntamos en un solo renglón porque se repite. Tú eliges cuáles en Mi perfil.', act_rec_change: 'Cambiar en Mi perfil', act_private: 'Solo tú ves tu actividad. Los negocios no la ven.', act_back: 'Volver', act_facts: 'Datos',
        act_step_result: 'Resultado', act_pending: 'Pendiente',
        act_step_inv_created: 'Lo registraste', act_step_inv_requested: 'Pediste la factura', act_step_inv_invoiced: 'Te llegó la factura', act_step_inv_problem: 'La factura tuvo un problema', act_step_inv_no_invoice: 'Lo marcaste «sin factura»',
        act_step_mail_created: 'Pediste la factura por correo', act_step_mail_sent: 'Se mandó el correo', act_step_mail_stopped: 'El pedido terminó',
        act_step_adv_requested: 'Lo solicitaste', act_step_adv_approved: 'Tu empresa lo aprobó', act_step_adv_rejected: 'Tu empresa no lo aprobó', act_step_adv_deducted: 'Se aplicó el descuento', act_step_adv_cancelled: 'Lo cancelaste',
        act_step_loan_requested: 'Lo solicitaste', act_step_loan_review: 'Pasó a revisión', act_step_loan_approved: 'Lo aprobaron', act_step_loan_rejected: 'No lo aprobaron', act_step_loan_deposited: 'Te lo depositaron', act_step_loan_paid: 'Lo terminaste de pagar', act_step_loan_cancelled: 'Lo cancelaste',
        act_step_opp_interest: 'Mostraste interés', act_step_opp_invited: 'Te invitaron a conversar', act_step_opp_invested: 'Se registró tu inversión', act_step_opp_declined: 'No estuvo disponible', act_step_opp_withdrawn: 'Retiraste tu interés',
        act_cur_inv_expense_to_request: 'Falta pedir la factura', act_cur_inv_expense_requested: 'Esperando la factura', act_cur_inv_expense_problem: 'Hay que revisar el problema',
        act_cur_inv_mail_active: 'Pedido en curso', act_cur_adv_request_requested: 'Tu empresa lo está revisando', act_cur_adv_request_approved: 'Esperando el descuento en tu quincena',
        act_cur_loan_request_requested: 'El aliado va a revisar tu solicitud', act_cur_loan_request_review: 'En revisión', act_cur_loan_request_approved: 'Esperando el depósito', act_cur_loan_request_deposited: 'Pagos en curso', act_cur_loan_request_current: 'Vas al corriente con tus pagos', act_cur_loan_request_late: 'Tienes un pago atrasado',
        act_cur_opp_interest_interest: 'Esperando respuesta', act_cur_opp_interest_invited: 'Te invitaron a conversar',
        act_st_inv_to_request: 'Por pedir', act_st_inv_requested: 'Pedida', act_st_inv_invoiced: 'Facturada', act_st_inv_problem: 'Con problema', act_st_inv_no_invoice: 'Sin factura',
        act_st_mail_active: 'En curso', act_mr_invoiced: 'Llegó la factura', act_mr_no_invoice: 'Sin factura', act_mr_problem: 'Con problema', act_mr_deadline: 'Venció el plazo', act_mr_consent_revoked: 'Quitaste el permiso', act_mr_cancelled: 'Cancelado', act_mr_send_failed: 'No se pudo mandar', act_mr_other: 'Terminó',
        act_st_adv_requested: 'En revisión', act_st_adv_approved: 'Aprobado por tu empresa', act_st_adv_deducted: 'Descuento aplicado', act_st_adv_rejected: 'Rechazado', act_st_adv_cancelled: 'Cancelado',
        act_st_loan_requested: 'Pedido', act_st_loan_review: 'En revisión', act_st_loan_approved: 'Aprobado', act_st_loan_deposited: 'Depositado', act_st_loan_current: 'Al corriente', act_st_loan_late: 'Con atraso', act_st_loan_paid: 'Pagado', act_st_loan_rejected: 'Rechazado', act_st_loan_cancelled: 'Cancelado',
        act_st_opp_interest: 'Interés enviado', act_st_opp_invited: 'Te invitaron a conversar', act_st_opp_invested: 'Inversión registrada', act_st_opp_declined: 'No disponible', act_st_opp_withdrawn: 'Interés retirado',
        act_st_note_unread: 'Sin leer', act_left_today: 'Vence hoy', act_left_one: 'Te queda 1 día', act_left_n: 'Te quedan {n} días', act_overdue: 'Plazo vencido',
        act_k_fin_expense: 'Gasto: {what}', act_k_fin_income: 'Ingreso: {what}', act_k_fin_goal: 'Creaste la meta «{name}»', act_k_inv_expense: 'Gasto con factura', act_k_inv_mail: 'Pediste la factura por correo', act_k_adv_request: 'Adelanto de quincena',
        act_k_loan_request: 'Préstamo con aliado', act_k_loan_request_with: 'Préstamo con {ally}', act_k_opp_interest: 'Te interesó «{offer}»', act_k_opp_interest_nameless: 'Te interesó una oferta',
        act_k_date_started: 'Fecha especial: {name}', act_go_dates: 'Ir a Novedades',
        act_k_inv_team_entity: 'Elegiste con qué razón social facturas en un equipo', act_k_inv_directory_suggest: 'Sugeriste un comercio para el directorio de QR', act_k_profile_about_exported: 'Descargaste tu «Sobre mí»', act_k_notes_shared_edited: 'Cambiaste una nota compartida', act_k_notes_shared_item: 'Marcaste un renglón de una nota compartida', act_k_spc_exported: 'Descargaste los datos de un Espacio', act_k_spc_data_erased: 'Borraste tus datos de Espacios',
        act_c_trn: 'Capacitación', act_go_trn: 'Ir a Capacitación',
        act_k_fin_movement_edited: 'Cambiaste un movimiento', act_k_fin_movement_deleted: 'Borraste un movimiento', act_k_fin_receipt_set: 'Guardaste el comprobante de un movimiento', act_k_fin_receipt_removed: 'Quitaste el comprobante de un movimiento',
        act_k_fin_budget_set: 'Cambiaste tus presupuestos', act_k_fin_goal_edited: 'Cambiaste la meta «{name}»', act_k_fin_goal_deleted: 'Borraste la meta «{name}»', act_k_fin_item_added: 'Anotaste una deuda, préstamo o inversión «{name}»', act_k_fin_item_edited: 'Cambiaste la deuda, préstamo o inversión «{name}»',
        act_k_fin_item_deleted: 'Borraste la deuda, préstamo o inversión «{name}»', act_k_fin_item_event_added: 'Anotaste un movimiento en la deuda, préstamo o inversión «{name}»', act_k_fin_item_event_removed: 'Quitaste un movimiento de la deuda, préstamo o inversión «{name}»',
        act_k_fin_consent: 'Aceptaste el aviso de Finanzas personales', act_k_fin_data_deleted: 'Borraste todos tus datos de Finanzas personales', act_k_fin_exported: 'Descargaste tus datos de Finanzas personales', act_k_inv_settings: 'Cambiaste tus ajustes de Facturas',
        act_k_inv_entity_archived: 'Archivaste una razón social', act_k_inv_entity_deleted: 'Borraste una razón social', act_k_inv_csf_removed: 'Quitaste una constancia fiscal', act_k_inv_expense_deleted: 'Borraste un gasto de Facturas', act_k_inv_pdf_set: 'Guardaste el PDF de un gasto',
        act_k_inv_pdf_removed: 'Quitaste el PDF de un gasto', act_k_inv_invoice_removed: 'Quitaste la factura de un gasto', act_k_inv_merchant_added: 'Agregaste el comercio «{name}»', act_k_inv_merchant_edited: 'Cambiaste un comercio', act_k_inv_merchant_deleted: 'Borraste un comercio',
        act_k_inv_mail_consent: 'Diste permiso para pedir facturas por correo', act_k_inv_mail_consent_off: 'Quitaste el permiso para pedir facturas por correo', act_k_inv_wa_consent: 'Diste permiso para pedir facturas por WhatsApp', act_k_inv_wa_consent_off: 'Quitaste el permiso para pedir facturas por WhatsApp',
        act_k_inv_wa_request: 'Pediste una factura por WhatsApp', act_k_inv_wa_cancel: 'Cancelaste el pedido de una factura por WhatsApp', act_k_inv_wa_manual: 'Empezaste a pedir una factura a mano por WhatsApp', act_k_inv_wa_manual_done: 'Marcaste lista una factura pedida a mano',
        act_k_inv_team_accept: 'Aceptaste una invitación de un equipo de Facturas', act_k_inv_team_leave: 'Saliste de un equipo de Facturas', act_k_inv_project_added: 'Creaste el proyecto «{name}»', act_k_inv_project_edited: 'Cambiaste un proyecto',
        act_k_inv_project_status: 'Cambiaste el estado de un proyecto', act_k_inv_project_deleted: 'Borraste un proyecto', act_k_inv_trip_added: 'Agregaste un viaje a un proyecto', act_k_inv_trip_edited: 'Cambiaste un viaje', act_k_inv_trip_deleted: 'Borraste un viaje',
        act_k_inv_reimbursement: 'Anotaste un reembolso', act_k_inv_trip_difference: 'Anotaste la diferencia de un viaje', act_k_inv_rule_added: 'Creaste una regla de facturas', act_k_inv_rule_edited: 'Cambiaste una regla de facturas', act_k_inv_rule_deleted: 'Borraste una regla de facturas',
        act_k_inv_window_added: 'Creaste un plazo para facturar', act_k_inv_window_edited: 'Cambiaste un plazo para facturar', act_k_inv_window_deleted: 'Borraste un plazo para facturar', act_k_inv_prefs: 'Cambiaste tus preferencias de Facturas',
        act_k_inv_qr_claim: 'Escaneaste el QR de un ticket para facturar', act_k_inv_portal_report: 'Reportaste un problema con un portal de facturas', act_k_inv_data_deleted: 'Borraste todos tus datos de Facturas', act_k_inv_exported: 'Descargaste tus datos de Facturas',
        act_k_notes_deleted: 'Borraste la nota «{name}»', act_k_notes_pin_changed: 'Fijaste o soltaste la nota «{name}»', act_k_notes_cat_added: 'Creaste la categoría «{name}» en Notas', act_k_notes_cat_edited: 'Cambiaste la categoría «{name}» de Notas',
        act_k_notes_cat_deleted: 'Borraste la categoría «{name}» de Notas', act_k_notes_shared: 'Compartiste una nota', act_k_notes_share_joined: 'Te uniste a una nota compartida', act_k_notes_invite_revoked: 'Anulaste una invitación a una nota',
        act_k_notes_share_changed: 'Cambiaste cómo compartes una nota', act_k_notes_share_stopped: 'Dejaste de compartir una nota', act_k_notes_shared_left: 'Saliste de una nota compartida', act_k_notes_muted: 'Cambiaste los avisos de una nota compartida',
        act_k_notes_data_deleted: 'Borraste todos tus datos de Notas', act_k_notes_exported: 'Descargaste tus datos de Notas', act_k_cal_deleted: 'Borraste el evento «{name}»', act_k_cal_data_deleted: 'Borraste todos tus datos del Calendario', act_k_cal_exported: 'Descargaste tus datos del Calendario',
        act_k_tips_data_deleted: 'Borraste todos tus datos de Consejos', act_k_tips_exported: 'Descargaste tus datos de Consejos', act_k_phrase_saved: 'Guardaste una frase', act_k_phrase_unsaved: 'Quitaste una frase guardada', act_k_phrases_data_deleted: 'Borraste todos tus datos de Frases',
        act_k_phrases_exported: 'Descargaste tus datos de Frases', act_k_conn_people_invited: 'Invitaste a una persona a Conecta', act_k_conn_people_invite_revoked: 'Anulaste una invitación de Conecta', act_k_conn_people_joined: 'Aceptaste una invitación de Conecta',
        act_k_conn_blocked: 'Bloqueaste una conversación de Conecta', act_k_conn_unblocked: 'Desbloqueaste una conversación de Conecta', act_k_conn_biz_linked: 'Ligaste un negocio en Conecta', act_k_conn_biz_unlinked: 'Quitaste un negocio de Conecta',
        act_k_conn_prefs_changed: 'Cambiaste tus avisos de Conecta', act_k_conn_exported: 'Descargaste tus datos de Conecta', act_k_chk_job_added: 'Agregaste un empleo en el Checador', act_k_chk_job_rejected: 'No aceptaste que un negocio te agregara', act_k_chk_job_removed: 'Quitaste un empleo del Checador', act_k_chkw_arrived: 'Marcaste tu llegada en Mis trabajos', act_k_chkw_left: 'Marcaste tu salida en Mis trabajos', act_k_chkw_link_off: 'Apagaste el enlace de una visita', act_k_chkw_visit_removed: 'Borraste una visita de Mis trabajos', act_k_chkw_client_removed: 'Quitaste un cliente de Mis trabajos', act_k_chkp_extra_added: 'Agregaste tiempo extra', act_k_chkp_extra_removed: 'Quitaste un tiempo extra', act_k_chkp_jornada_saved: 'Guardaste tu jornada del Checador', act_k_chkp_place_added: 'Agregaste el lugar «{name}» al Checador',
        act_k_chkp_place_edited: 'Cambiaste el lugar «{name}» del Checador', act_k_chkp_place_removed: 'Quitaste el lugar «{name}» del Checador', act_k_chkp_consent_off: 'Quitaste el aviso de ubicación del Checador personal', act_k_chkp_data_deleted: 'Borraste todos tus datos del Checador personal',
        act_k_chkp_exported: 'Descargaste tus datos del Checador personal', act_k_chkt_group_deleted: 'Borraste el grupo «{name}» del Checador', act_k_chkt_schedule_saved: 'Guardaste el horario del grupo «{group}»', act_k_chkt_place_added: 'Agregaste el lugar «{name}» al grupo «{group}»',
        act_k_chkt_place_edited: 'Cambiaste el lugar «{name}» del grupo «{group}»', act_k_chkt_place_removed: 'Quitaste el lugar «{name}» del grupo «{group}»', act_k_chkt_member_renamed: 'Cambiaste el nombre con que ves a «{name}» en el grupo «{group}»',
        act_k_chkt_consent: 'Aceptaste el aviso de ubicación del grupo «{group}»', act_k_chkt_csv: 'Descargaste el reporte del grupo «{group}»', act_k_chkt_data_deleted: 'Borraste todos tus datos de «Mi equipo» del Checador', act_k_chkt_exported: 'Descargaste tus datos de «Mi equipo» del Checador',
        act_k_trn_plan_added: 'Creaste el plan «{name}»', act_k_trn_plan_edited: 'Cambiaste el plan «{name}»', act_k_trn_plan_deleted: 'Borraste el plan «{name}»', act_k_trn_people_added: 'Invitaste personas al plan «{name}»', act_k_trn_assign_removed: 'Quitaste a una persona de un plan',
        act_k_trn_invite_accepted: 'Aceptaste una invitación a un plan de capacitación', act_k_trn_invite_declined: 'Rechazaste una invitación a un plan de capacitación', act_k_trn_invite_blocked: 'Bloqueaste a quien te invitó a un plan', act_k_trn_main_set: 'Elegiste tu objetivo de capacitación',
        act_k_trn_item_started: 'Empezaste una actividad de capacitación', act_k_trn_item_done: 'Terminaste una actividad de capacitación', act_k_trn_item_undone: 'Deshiciste una actividad de capacitación', act_k_trn_item_submitted: 'Entregaste una actividad de capacitación',
        act_k_trn_test_started: 'Empezaste una prueba de capacitación', act_k_trn_test_finished: 'Terminaste una prueba de capacitación', act_k_trn_graded: 'Calificaste la actividad de una persona', act_k_trn_returned: 'Devolviste la actividad de una persona',
        act_k_trn_signature_set: 'Guardaste tu firma de capacitación', act_k_trn_signature_removed: 'Quitaste tu firma de capacitación', act_k_trn_section_signed: 'Firmaste una sección de un plan', act_k_trn_cert_deleted: 'Borraste un certificado',
        act_k_trn_extcert_added: 'Agregaste un certificado externo', act_k_trn_extcert_edited: 'Cambiaste un certificado externo', act_k_trn_extcert_deleted: 'Borraste un certificado externo', act_k_trn_file_added: 'Agregaste un archivo a Capacitación',
        act_k_trn_file_removed: 'Quitaste un archivo de Capacitación', act_k_trn_biz_linked: 'Ligaste la capacitación de un negocio', act_k_trn_biz_unlinked: 'Quitaste la capacitación de un negocio', act_k_trn_biz_item_started: 'Empezaste una actividad de la capacitación de un negocio',
        act_k_trn_biz_item_done: 'Terminaste una actividad de la capacitación de un negocio', act_k_trn_biz_item_undone: 'Deshiciste una actividad de la capacitación de un negocio', act_k_trn_data_deleted: 'Borraste todos tus datos de Capacitación',
        act_k_trn_exported: 'Descargaste tus datos de Capacitación', act_k_legal_accepted: 'Aceptaste los términos y la privacidad de Umbral', act_k_notices_prefs: 'Cambiaste qué avisos quieres en la campana', act_k_profile_about_deleted: 'Borraste tu «Sobre mí»',
        act_k_service_trial: 'Empezaste tu prueba de «{name}»', act_k_service_request: 'Pediste contratar «{name}»', act_k_service_contact: 'Dejaste tu contacto para «{name}»', act_k_service_contact_removed: 'Quitaste tu contacto de «{name}»', act_k_service_proof: 'Mandaste tu comprobante de pago de «{name}»', act_k_service_soon_notify: 'Pediste que te avisemos cuando abra «{name}»', act_k_service_soon_unnotify: 'Quitaste el aviso de cuando abra «{name}»',
        act_k_class_added: 'Creaste la categoría «{name}» de tus negocios', act_k_class_edited: 'Cambiaste la categoría «{name}» de tus negocios', act_k_class_deleted: 'Borraste la categoría «{name}» de tus negocios', act_k_link_favorited: 'Marcaste un negocio como favorito',
        act_k_link_unfavorited: 'Quitaste un negocio de tus favoritos', act_k_link_classified: 'Pusiste un negocio en una categoría', act_k_dates_prefs: 'Cambiaste tus avisos de fechas especiales', act_k_dates_remind: 'Cambiaste el recordatorio de una fecha',
        act_k_date_added: 'Agregaste la fecha «{name}»', act_k_date_edited: 'Cambiaste la fecha «{name}»', act_k_date_deleted: 'Borraste la fecha «{name}»',
        act_svc_finance: 'Finanzas personales', act_svc_invoices: 'Facturas', act_svc_connect: 'Conecta', act_svc_gps: 'GPS', act_svc_invest: 'Inversiones', act_svc_loans: 'Préstamos', act_svc_spaces: 'Espacios',
        act_svc_notes: 'Notas', act_svc_calendar: 'Calendario', act_svc_tips: 'Consejos', act_svc_frases: 'Frases', act_svc_training: 'Capacitación', act_svc_checador: 'Checador', act_svc_mercadito: 'Mercadito', act_svc_library: 'Mi biblioteca', act_svc_analysis: 'Análisis', act_svc_storage: 'Espacio propio',
        act_go_mkt: 'Ir a Mercadito', act_k_mkt_item_added: 'Publicaste «{name}» en Mercadito', act_k_mkt_item_edited: 'Cambiaste tu publicación «{name}»', act_k_mkt_item_removed: 'Quitaste tu publicación «{name}»', act_k_mkt_shared: 'Creaste el enlace de «{name}» para mandarlo', act_k_mkt_share_off: 'Apagaste el enlace de «{name}»', act_k_mkt_data_deleted: 'Borraste todas tus publicaciones de Mercadito', act_k_mkt_exported: 'Descargaste tus datos de Mercadito',
        act_c_chk: 'Checador', act_go_chk: 'Ir al Checador', act_k_chk_in: 'Checaste tu entrada', act_k_chk_out: 'Checaste tu salida', act_k_chk_break_start: 'Empezaste tu descanso', act_k_chk_break_end: 'Terminaste tu descanso', act_k_chk_meal_break_start: 'Saliste a comer', act_k_chk_meal_break_end: 'Regresaste de comer',
        act_d_chk_p: 'Checador personal', act_d_chk_t: 'Grupo «{group}»', act_d_chk_b: '{business}', act_d_chk_place: 'En «{place}»', act_d_chk_outside: 'Fuera del lugar', act_st_chk_voided: 'Quitada', act_st_chk_fixed: 'Corregida por tu negocio',
        act_step_chk_punched: 'La checaste', act_step_chk_voided: 'La quitaste', act_k_chk_consent: 'Aceptaste el aviso de ubicación del Checador',
        act_k_chk_team_member: 'Te uniste al grupo «{group}»', act_k_chk_team_member_left: 'Saliste del grupo «{group}»', act_k_chk_team_member_removed: 'Te quitaron del grupo «{group}»', act_step_chk_joined: 'Te uniste al grupo', act_step_chk_left: 'Saliste del grupo', act_step_chk_removed: 'Te quitaron del grupo',
        act_k_chk_team_group_new: 'Creaste el grupo «{name}»', act_k_chk_team_group_edit: 'Cambiaste el grupo «{name}»', act_k_chk_team_invite: 'Invitaste a «{label}» al grupo «{group}»', act_k_chk_team_invite_nameless: 'Invitaste a alguien al grupo «{group}»',
        act_st_chk_team_invite_open: 'Esperando que acepte', act_st_chk_team_invite_used: 'Aceptada', act_st_chk_team_invite_revoked: 'Anulada', act_st_chk_team_invite_expired: 'Vencida', act_cur_chk_team_invite_open: 'Esperando a que la persona escriba su código',
        act_step_chk_invite_created: 'Creaste la invitación', act_step_chk_invite_used: 'La persona aceptó', act_step_chk_invite_revoked: 'La anulaste', act_k_chk_team_removed: 'Quitaste a «{label}» del grupo «{group}»', act_k_chk_team_removed_nameless: 'Quitaste a una persona del grupo «{group}»',
        act_k_chk_tt: 'Pediste «tiempo por tiempo»', act_st_chk_tt_pending: 'En espera', act_st_chk_tt_approved: 'Aprobada', act_st_chk_tt_rejected: 'Rechazada', act_st_chk_tt_cancelled: 'Cancelada', act_cur_chk_tt_pending: 'Tu negocio la va a revisar',
        act_step_chk_tt_asked: 'La pediste', act_step_chk_tt_approved: 'Tu negocio la aprobó', act_step_chk_tt_rejected: 'Tu negocio la rechazó', act_step_chk_tt_cancelled: 'La cancelaste',
        act_k_biz_linked: 'Ligaste tu cuenta con {name}', act_k_biz_linked_nameless: 'Ligaste un negocio a tu cuenta', act_k_biz_unlinked: 'Quitaste a {name} de tu cuenta', act_k_biz_unlinked_nameless: 'Quitaste un negocio de tu cuenta',
        act_d_biz_linked: 'Ya aparece en tu lista de negocios', act_d_biz_unlinked: 'El negocio conserva tus citas y tus datos', act_k_learn_seen: 'Viste «{title}»', act_d_learn_seen: 'Aprender',
        act_k_account_created: 'Creaste tu cuenta', act_k_pin_set: 'Elegiste tu PIN nuevo', act_k_pin_changed: 'Cambiaste tu PIN', act_d_pin_changed: 'Cerramos tus otros aparatos', act_k_pin_reset_code: 'Cambiaste tu PIN con un código', act_k_pin_reset_support: 'Soporte restableció tu PIN',
        act_d_pin_reset_support: 'Si no fuiste tú, cambia tu PIN y cierra tus otras sesiones.', act_k_sessions_closed: 'Cerraste tu sesión en otros aparatos', act_d_sessions_closed: 'Tu sesión aquí sigue abierta', act_d_sessions_n: 'Aparatos cerrados: {n}',
        act_k_photo_set: 'Cambiaste tu foto', act_k_photo_removed: 'Quitaste tu foto', act_k_photo_deleted: 'Borraste una foto guardada', act_k_lock_settings: 'Cambiaste el tiempo de inactividad', act_k_push_on: 'Activaste los avisos en un teléfono', act_k_push_off: 'Apagaste los avisos en un teléfono', act_k_push_prefs: 'Cambiaste las notificaciones del teléfono', act_d_lock_settings: 'Aviso: {idle} · Pedir el PIN: cada {again}', act_d_lock_off: 'no avisar', act_k_icon_set: 'Cambiaste el ícono de tu app', act_k_icon_removed: 'Quitaste el ícono propio de tu app', act_k_phone_verified: 'Verificaste tu celular',
        act_k_note_appt_confirmed: 'Tu cita fue confirmada', act_k_note_appt_cancelled: 'Tu cita fue cancelada', act_k_note_video: 'Video nuevo: «{title}»', act_k_note_offer: 'Oferta nueva: «{title}»', act_k_note_phrase: 'Frase del día', act_k_note_space: 'Aviso de Espacios',
        act_k_note_space_joined: 'Alguien entró a uno de tus espacios', act_k_note_space_left: 'Alguien salió de uno de tus espacios', act_k_note_space_removed: 'Te quitaron de un espacio', act_k_note_space_ownership: 'Ahora administras un espacio',
        act_k_note_space_payment_pending: 'Un pago espera tu confirmación', act_k_note_space_payment_confirmed: 'Confirmaron un pago tuyo', act_k_note_space_payment_rejected: 'Rechazaron un pago tuyo',
        act_k_space_generic: 'Movimiento en «{space}»', act_k_space_space_created: 'Creaste el espacio «{space}»', act_k_space_space_renamed: 'Cambiaste el nombre de «{space}»', act_k_space_space_renamed_to: 'Cambiaron el nombre de «{space}»',
        act_k_space_invite_created: 'Creaste una invitación para «{space}»', act_k_space_invite_cancelled: 'Cancelaste una invitación de «{space}»', act_k_space_member_joined_to: 'Entraste al espacio «{space}»', act_k_space_member_joined: 'Alguien entró a «{space}»',
        act_k_space_role_changed: 'Cambiaste un permiso en «{space}»', act_k_space_role_changed_to: 'Cambiaron tu permiso en «{space}»', act_k_space_member_removed: 'Quitaste a alguien de «{space}»', act_k_space_member_removed_to: 'Te quitaron del espacio «{space}»',
        act_k_space_ownership_transferred: 'Pasaste la propiedad de «{space}»', act_k_space_ownership_transferred_to: 'Ahora administras «{space}»', act_k_space_member_left: 'Saliste del espacio «{space}»', act_k_space_member_left_to: 'Alguien salió de «{space}»',
        act_k_space_space_archived: 'Archivaste el espacio «{space}»', act_k_space_space_restored: 'Recuperaste el espacio «{space}»',
        act_k_space_expense_added: 'Registraste un gasto en «{space}»', act_k_space_expense_edited: 'Editaste un gasto en «{space}»', act_k_space_expense_deleted: 'Borraste un gasto en «{space}»', act_k_space_expense_moved_out: 'Sacaste un gasto de «{space}»',
        act_k_space_payment_marked: 'Anotaste un pago en «{space}»', act_k_space_payment_marked_to: 'Anotaron un pago contigo en «{space}»', act_k_space_payment_confirmed: 'Confirmaste un pago en «{space}»', act_k_space_payment_confirmed_to: 'Confirmaron un pago tuyo en «{space}»',
        act_k_space_payment_rejected: 'Rechazaste un pago en «{space}»', act_k_space_payment_rejected_to: 'Rechazaron un pago tuyo en «{space}»', act_k_space_payment_cancelled: 'Cancelaste un pago en «{space}»', act_k_space_payment_cancelled_to: 'Cancelaron un pago contigo en «{space}»',
        act_k_space_goal_added: 'Creaste una meta en «{space}»', act_k_space_goal_edited: 'Editaste una meta en «{space}»', act_k_space_goal_deleted: 'Borraste una meta en «{space}»', act_k_space_goal_contribution: 'Aportaste a una meta en «{space}»', act_k_space_goal_contribution_removed: 'Quitaste un aporte en «{space}»',
        act_view_aria: 'Cómo ver tu actividad', act_v_list: 'Lista', act_v_month: 'Mes', act_v_week: 'Semana', act_period_aria: 'Cambiar de periodo', act_prev_month: 'Mes anterior', act_next_month: 'Mes siguiente', act_prev_week: 'Semana anterior', act_next_week: 'Semana siguiente', act_today: 'Hoy',
        act_grid_aria: 'Días del mes', act_week_aria: 'Los siete días de la semana', act_legend_aria: 'Colores de los tipos', act_day_n: '{n} cosas', act_day_n1: '1 cosa', act_day_n0: 'nada', act_day_empty: 'No hay actividad este día con estos filtros.', act_more_n: '+{n} más', act_open_cal: 'Abrir este día en el Calendario', act_range_trunc: 'Hay muchísima actividad en estas fechas y no cabe toda: usa los filtros para acortar.',
        act_v_day: 'Día', act_v_year: 'Año', act_prev_day: 'Día anterior', act_next_day: 'Día siguiente', act_prev_year: 'Año anterior', act_next_year: 'Año siguiente', act_week_n: 'Semana {n}', act_wk_col: 'Sem', act_day_aria: 'Lo de este día, por hora',
        act_oy_title: 'Este día en otros años', act_oy_first: 'Todavía no hay años anteriores. Cuando pase un año, aquí verás qué hiciste este mismo día.', act_oy_empty: 'En otros años no hubo nada este día.', act_oy_ago: 'hace {n} años', act_oy_ago1: 'hace 1 año', act_oy_ahead: 'dentro de {n} años', act_oy_ahead1: 'dentro de 1 año', act_oy_hint: 'Toca un año y te lleva a ese día.', act_oy_err: 'No se pudieron cargar los otros años.', act_oy_row: '{year}: {count}',
        act_year_aria: 'Los doce meses del año', act_ym_n: '{n} días con algo', act_ym_n1: '1 día con algo', act_ym_0: 'sin nada', act_year_empty: 'No hay actividad este año con estos filtros.', act_year_total: '{n} en {y}', act_year_note: 'En Año solo cuentan los tipos, los servicios y «Por atender». El buscador, el monto, «Sin leer» y «Terminado» no se aplican aquí.', act_year_dot: 'Cada puntito es un día con algo, del color del tipo que más hubo ese día.',
        act_cmp_btn: 'Comparar con otro año', act_cmp_with: 'Comparando con {y}', act_cmp_off: 'Quitar', act_cmp_pick: 'Elige el año con el que comparar', act_cmp_none: 'Todavía no hay otro año con qué comparar.', act_cmp_sum: '{y} · cosas', act_cmp_half: 'El año {y} todavía no termina, así que su número puede crecer.', act_cmp_row: '{month}: {a} en {y1}, {b} en {y2}', act_cmp_aria: 'Cosas por mes, un año contra el otro',
        act_k_phrase_daily: 'Frase del día', act_k_system_update: 'Umbral se actualizó: {title}', act_k_profile_basic: 'Cambiaste tu perfil', act_k_profile_about: 'Cambiaste «Sobre mí»', act_k_profile_invest: 'Cambiaste tu perfil de inversionista', act_k_profile_entity: 'Agregaste o cambiaste un RFC', act_k_app_installed: 'Instalaste la app en tu celular', act_k_app_renamed: 'Cambiaste el nombre de tu app',
        m_af_view: 'Cambia cómo ves tu actividad: una lista, un solo día con sus horas, una semana, un mes con puntitos de color o el año entero. La app recuerda la última que elegiste.', m_af_view_e: 'Pasas de Lista a Mes para ver en qué días hiciste más cosas.', m_af_prev: 'Muestra el periodo anterior: el día, la semana, el mes o el año, según la vista que tengas.', m_af_prev_e: 'Ver qué hiciste el mes pasado.', m_af_next: 'Muestra el periodo siguiente: el día, la semana, el mes o el año, según la vista que tengas.', m_af_next_e: 'Volver al mes de hoy.', m_af_today: 'Te regresa a hoy, en la misma vista.', m_af_today_e: 'Después de mirar meses atrás.',
        m_af_day: 'Marca ese día y abajo salen sus cosas, con la hora de cada una. Toca una para ver su detalle.', m_af_day_e: 'Tocas el 18 y ves lo que hiciste ese día.', m_af_opencal: 'Abre ese mismo día en el Calendario, con tus eventos y esta actividad juntos.', m_af_opencal_e: 'Quieres ver qué tenías agendado el día que pediste la factura.',
        m_af_cmp: 'Abre la lista de años para comparar este año con otro: arriba el total de cada uno y, mes por mes, una barra por año. Cuenta solo lo que tengas prendido en los botoncitos de colores.', m_af_cmp_e: 'Estás en 2027 y lo comparas con 2026 para ver en qué mes hiciste más.', m_af_cmpy: 'Compara el año que estás viendo con este año. Puedes cambiar a otro cuando quieras.', m_af_cmpy_e: 'Eliges 2026.', m_af_cmpoff: 'Quita la comparación y regresa a los doce meses del año.', m_af_cmpoff_e: 'Ya terminaste de comparar.',
        m_af_ym: 'Abre ese mes en la vista Mes, con sus días y lo que hiciste en cada uno.', m_af_ym_e: 'Tocas octubre y ves qué pasó cada día.', m_af_oy: 'Te lleva a este mismo día, pero de ese año.', m_af_oy_e: 'Tocas 2026 y ves lo que hiciste el año pasado ese día.',
        act_f_category: 'Categoría', act_f_account: 'Cuenta', act_f_date: 'Fecha', act_f_receipt: 'Con ticket', act_f_yes: 'Sí', act_f_no: 'No', act_f_purchased: 'Fecha de la compra', act_f_deadline: 'Fecha límite', act_f_no_limit: 'Sin límite', act_f_paydate: 'Fecha de pago', act_f_cost: 'Costo',
        act_k_notes_new: 'Creaste «{title}» en Notas', act_k_notes_edit: 'Cambiaste «{title}» en Notas', act_k_notes_new_nameless: 'Creaste una nota', act_k_notes_edit_nameless: 'Cambiaste una nota', act_nk_note: 'Nota', act_nk_list: 'Lista', act_nk_plan: 'Plan', act_nk_event: 'Evento', act_st_notes_doing: 'En proceso', act_st_notes_done: 'Terminado', act_st_notes_paused: 'En pausa',
        act_k_cal_new: 'Creaste el evento «{title}»', act_k_cal_edit: 'Cambiaste el evento «{title}»', act_k_tip_saved: 'Guardaste el consejo «{title}»', act_k_tip_useful: 'Marcaste «Me sirvió» en «{title}»',
        act_k_conn_thread: 'Tu conversación con «{name}»', act_k_conn_thread_nameless: 'Tu conversación con un negocio', act_d_conn_thread: 'Aquí se ve cuándo fue el último mensaje, nunca lo que dice.', act_k_conn_ack: 'Diste «Enterado» a un comunicado de «{name}»', act_k_conn_ack_nameless: 'Diste «Enterado» a un comunicado', act_f_nkind: 'Tipo', act_f_time: 'Hora',
        act_f_ally: 'Aliado', act_f_cuota: 'Cada pago', act_f_terms: 'Pagos', act_f_offer: 'Oferta', act_f_issuer: 'La ofrece', act_f_goal: 'Meta', act_f_saved: 'Ahorrado', act_f_space: 'Espacio', act_f_business: 'Negocio', act_f_service: 'Servicio', act_f_when: 'Cuándo',
    },
    en: {
        act_attn: 'To do', act_past: 'Earlier', act_more: 'Show more', act_loading_more: 'Loading…', act_retry: 'Try again',
        act_err: 'Could not load your activity. Check your connection.', act_err_more: 'Could not load more. Try again.',
        act_empty: 'No activity yet. When you use the app, you will see what you do and what happens to you here, by date.', act_empty_filter: 'No activity with these filters.', act_empty_attn: 'All caught up: nothing needs your attention.', act_clear_filters: 'Clear filters',
        act_download: 'Download to Excel', act_dl_busy: 'Preparing…', act_dl_done: 'Download ready.', act_dl_err: 'Could not prepare the download. Try again.', act_dl_none: 'There is nothing to download with these filters.',
        act_csv_head: 'Date,Time,Kind,Service or category,What happened,Details,Amount,Status', act_csv_file: 'my-activity.csv',
        act_c_fin: 'Personal finances', act_c_mkt: 'Mercadito', act_c_inv: 'Invoices', act_c_adv: 'Advances', act_c_loan: 'Loans', act_c_opp: 'Investments', act_c_space: 'Team Plan', act_c_biz: 'Businesses', act_c_learn: 'Learn', act_c_notes: 'Notes', act_c_cal: 'Calendar', act_c_tips: 'Tips', act_c_conn: 'Connect', act_c_acct: 'My profile', act_c_dates: 'Celebration', act_c_note: 'Notices', act_c_app: 'App on the phone', act_c_phr: 'Phrase of the day', act_c_upd: 'Updates',
        act_b_see: 'View', act_b_read: 'Read', act_b_invoice: 'Request invoice', act_b_space: 'View the space',
        act_go_fin: 'Go to Personal finances', act_go_inv: 'Go to Invoices', act_go_adv: 'Go to Payday advance', act_go_loan: 'Go to Loans', act_go_opp: 'Go to Investments', act_go_space: 'Go to Team Plan', act_go_biz: 'Go to Services', act_go_learn: 'Go to Learn', act_go_notes: 'Go to Notes', act_go_cal: 'Go to Calendar', act_go_tips: 'Go to Tips', act_go_conn: 'Go to Connect', act_go_note: 'See my notices', act_go_acct: 'Go to Account',
        act_detail: 'Details', act_rec_n: '{n} times', act_rec_since: 'since {date}', act_rec_each: 'Each time ({n})', act_rec_more: 'and {n} more', act_rec_last: 'Last time', act_rec_hint: 'We put it on a single line because it repeats. You choose which ones in My profile.', act_rec_change: 'Change in My profile', act_private: 'Only you see your activity. Businesses do not.', act_back: 'Back', act_facts: 'Information',
        act_step_result: 'Result', act_pending: 'Pending',
        act_step_inv_created: 'You saved it', act_step_inv_requested: 'You requested the invoice', act_step_inv_invoiced: 'The invoice arrived', act_step_inv_problem: 'The invoice had a problem', act_step_inv_no_invoice: 'You marked it «no invoice»',
        act_step_mail_created: 'You requested the invoice by email', act_step_mail_sent: 'The email was sent', act_step_mail_stopped: 'The request ended',
        act_step_adv_requested: 'You requested it', act_step_adv_approved: 'Your employer approved it', act_step_adv_rejected: 'Your employer did not approve it', act_step_adv_deducted: 'The deduction was applied', act_step_adv_cancelled: 'You cancelled it',
        act_step_loan_requested: 'You requested it', act_step_loan_review: 'It went to review', act_step_loan_approved: 'It was approved', act_step_loan_rejected: 'It was not approved', act_step_loan_deposited: 'It was deposited to you', act_step_loan_paid: 'You finished paying it', act_step_loan_cancelled: 'You cancelled it',
        act_step_opp_interest: 'You showed interest', act_step_opp_invited: 'You were invited to talk', act_step_opp_invested: 'Your investment was recorded', act_step_opp_declined: 'It was not available', act_step_opp_withdrawn: 'You withdrew your interest',
        act_cur_inv_expense_to_request: 'The invoice still needs to be requested', act_cur_inv_expense_requested: 'Waiting for the invoice', act_cur_inv_expense_problem: 'The problem needs a look',
        act_cur_inv_mail_active: 'Request in progress', act_cur_adv_request_requested: 'Your employer is reviewing it', act_cur_adv_request_approved: 'Waiting for the deduction on your pay',
        act_cur_loan_request_requested: 'The lender will review your request', act_cur_loan_request_review: 'Under review', act_cur_loan_request_approved: 'Waiting for the deposit', act_cur_loan_request_deposited: 'Payments in progress', act_cur_loan_request_current: 'You are up to date with your payments', act_cur_loan_request_late: 'You have a late payment',
        act_cur_opp_interest_interest: 'Waiting for a reply', act_cur_opp_interest_invited: 'You were invited to talk',
        act_st_inv_to_request: 'To request', act_st_inv_requested: 'Requested', act_st_inv_invoiced: 'Invoiced', act_st_inv_problem: 'Problem', act_st_inv_no_invoice: 'No invoice',
        act_st_mail_active: 'In progress', act_mr_invoiced: 'Invoice arrived', act_mr_no_invoice: 'No invoice', act_mr_problem: 'Problem', act_mr_deadline: 'Deadline passed', act_mr_consent_revoked: 'You removed permission', act_mr_cancelled: 'Cancelled', act_mr_send_failed: 'Could not be sent', act_mr_other: 'Ended',
        act_st_adv_requested: 'Under review', act_st_adv_approved: 'Approved by your employer', act_st_adv_deducted: 'Deduction applied', act_st_adv_rejected: 'Rejected', act_st_adv_cancelled: 'Cancelled',
        act_st_loan_requested: 'Requested', act_st_loan_review: 'Under review', act_st_loan_approved: 'Approved', act_st_loan_deposited: 'Deposited', act_st_loan_current: 'Up to date', act_st_loan_late: 'Late', act_st_loan_paid: 'Paid', act_st_loan_rejected: 'Rejected', act_st_loan_cancelled: 'Cancelled',
        act_st_opp_interest: 'Interest sent', act_st_opp_invited: 'You were invited to talk', act_st_opp_invested: 'Investment recorded', act_st_opp_declined: 'Not available', act_st_opp_withdrawn: 'Interest withdrawn',
        act_st_note_unread: 'Unread', act_left_today: 'Due today', act_left_one: '1 day left', act_left_n: '{n} days left', act_overdue: 'Deadline passed',
        act_k_fin_expense: 'Expense: {what}', act_k_fin_income: 'Income: {what}', act_k_fin_goal: 'You created the goal «{name}»', act_k_inv_expense: 'Expense with invoice', act_k_inv_mail: 'You requested the invoice by email', act_k_adv_request: 'Payday advance',
        act_k_loan_request: 'Loan with a lender', act_k_loan_request_with: 'Loan with {ally}', act_k_opp_interest: 'You were interested in «{offer}»', act_k_opp_interest_nameless: 'You were interested in an offer',
        act_k_date_started: 'Special date: {name}', act_go_dates: 'Go to News',
        act_k_inv_team_entity: 'You chose which tax profile you invoice with in a team', act_k_inv_directory_suggest: 'You suggested a merchant for the QR directory', act_k_profile_about_exported: 'You downloaded your «About me»', act_k_notes_shared_edited: 'You changed a shared note', act_k_notes_shared_item: 'You ticked a line of a shared note', act_k_spc_exported: 'You downloaded the data of a Space', act_k_spc_data_erased: 'You erased your Spaces data',
        act_c_trn: 'Training', act_go_trn: 'Go to Training',
        act_k_fin_movement_edited: 'You edited a transaction', act_k_fin_movement_deleted: 'You deleted a transaction', act_k_fin_receipt_set: 'You saved the receipt of a transaction', act_k_fin_receipt_removed: 'You removed the receipt of a transaction',
        act_k_fin_budget_set: 'You changed your budgets', act_k_fin_goal_edited: 'You changed the goal «{name}»', act_k_fin_goal_deleted: 'You deleted the goal «{name}»', act_k_fin_item_added: 'You added a debt, loan or investment «{name}»', act_k_fin_item_edited: 'You changed the debt, loan or investment «{name}»',
        act_k_fin_item_deleted: 'You deleted the debt, loan or investment «{name}»', act_k_fin_item_event_added: 'You added an entry to the debt, loan or investment «{name}»', act_k_fin_item_event_removed: 'You removed an entry from the debt, loan or investment «{name}»',
        act_k_fin_consent: 'You accepted the Personal finances notice', act_k_fin_data_deleted: 'You deleted all your Personal finances data', act_k_fin_exported: 'You downloaded your Personal finances data', act_k_inv_settings: 'You changed your Invoices settings',
        act_k_inv_entity_archived: 'You archived a tax profile', act_k_inv_entity_deleted: 'You deleted a tax profile', act_k_inv_csf_removed: 'You removed a tax certificate', act_k_inv_expense_deleted: 'You deleted an Invoices expense', act_k_inv_pdf_set: 'You saved the PDF of an expense',
        act_k_inv_pdf_removed: 'You removed the PDF of an expense', act_k_inv_invoice_removed: 'You removed the invoice of an expense', act_k_inv_merchant_added: 'You added the merchant «{name}»', act_k_inv_merchant_edited: 'You changed a merchant',
        act_k_inv_merchant_deleted: 'You deleted a merchant', act_k_inv_mail_consent: 'You allowed requesting invoices by email', act_k_inv_mail_consent_off: 'You removed the permission to request invoices by email', act_k_inv_wa_consent: 'You allowed requesting invoices by WhatsApp',
        act_k_inv_wa_consent_off: 'You removed the permission to request invoices by WhatsApp', act_k_inv_wa_request: 'You requested an invoice by WhatsApp', act_k_inv_wa_cancel: 'You cancelled a WhatsApp invoice request', act_k_inv_wa_manual: 'You started requesting an invoice by hand on WhatsApp',
        act_k_inv_wa_manual_done: 'You marked a hand-requested invoice as done', act_k_inv_team_accept: 'You accepted an Invoices team invitation', act_k_inv_team_leave: 'You left an Invoices team', act_k_inv_project_added: 'You created the project «{name}»',
        act_k_inv_project_edited: 'You changed a project', act_k_inv_project_status: 'You changed the status of a project', act_k_inv_project_deleted: 'You deleted a project', act_k_inv_trip_added: 'You added a trip to a project', act_k_inv_trip_edited: 'You changed a trip',
        act_k_inv_trip_deleted: 'You deleted a trip', act_k_inv_reimbursement: 'You noted a reimbursement', act_k_inv_trip_difference: 'You noted the difference of a trip', act_k_inv_rule_added: 'You created an invoice rule', act_k_inv_rule_edited: 'You changed an invoice rule',
        act_k_inv_rule_deleted: 'You deleted an invoice rule', act_k_inv_window_added: 'You created an invoicing window', act_k_inv_window_edited: 'You changed an invoicing window', act_k_inv_window_deleted: 'You deleted an invoicing window', act_k_inv_prefs: 'You changed your Invoices preferences',
        act_k_inv_qr_claim: 'You scanned a ticket QR to invoice', act_k_inv_portal_report: 'You reported a problem with an invoicing portal', act_k_inv_data_deleted: 'You deleted all your Invoices data', act_k_inv_exported: 'You downloaded your Invoices data',
        act_k_notes_deleted: 'You deleted the note «{name}»', act_k_notes_pin_changed: 'You pinned or unpinned the note «{name}»', act_k_notes_cat_added: 'You created the category «{name}» in Notes', act_k_notes_cat_edited: 'You changed the category «{name}» in Notes',
        act_k_notes_cat_deleted: 'You deleted the category «{name}» from Notes', act_k_notes_shared: 'You shared a note', act_k_notes_share_joined: 'You joined a shared note', act_k_notes_invite_revoked: 'You cancelled a note invitation', act_k_notes_share_changed: 'You changed how you share a note',
        act_k_notes_share_stopped: 'You stopped sharing a note', act_k_notes_shared_left: 'You left a shared note', act_k_notes_muted: 'You changed the alerts of a shared note', act_k_notes_data_deleted: 'You deleted all your Notes data', act_k_notes_exported: 'You downloaded your Notes data',
        act_k_cal_deleted: 'You deleted the event «{name}»', act_k_cal_data_deleted: 'You deleted all your Calendar data', act_k_cal_exported: 'You downloaded your Calendar data', act_k_tips_data_deleted: 'You deleted all your Tips data', act_k_tips_exported: 'You downloaded your Tips data',
        act_k_phrase_saved: 'You saved a phrase', act_k_phrase_unsaved: 'You removed a saved phrase', act_k_phrases_data_deleted: 'You deleted all your Phrases data', act_k_phrases_exported: 'You downloaded your Phrases data', act_k_conn_people_invited: 'You invited a person to Connect',
        act_k_conn_people_invite_revoked: 'You cancelled a Connect invitation', act_k_conn_people_joined: 'You accepted a Connect invitation', act_k_conn_blocked: 'You blocked a Connect conversation', act_k_conn_unblocked: 'You unblocked a Connect conversation',
        act_k_conn_biz_linked: 'You linked a business in Connect', act_k_conn_biz_unlinked: 'You removed a business from Connect', act_k_conn_prefs_changed: 'You changed your Connect alerts', act_k_conn_exported: 'You downloaded your Connect data',
        act_k_chk_job_added: 'You added a job in the Time clock', act_k_chk_job_removed: 'You removed a job from the Time clock', act_k_chk_job_rejected: 'You did not let a business add you', act_k_chkw_arrived: 'You marked your arrival in My jobs', act_k_chkw_left: 'You marked your leaving in My jobs', act_k_chkw_link_off: 'You turned off the link of a visit', act_k_chkw_visit_removed: 'You deleted a visit in My jobs', act_k_chkw_client_removed: 'You removed a client in My jobs', act_k_chkp_extra_added: 'You added overtime', act_k_chkp_extra_removed: 'You removed overtime', act_k_chkp_jornada_saved: 'You saved your Time clock workday', act_k_chkp_place_added: 'You added the place «{name}» to the Time clock', act_k_chkp_place_edited: 'You changed the place «{name}» of the Time clock', act_k_chkp_place_removed: 'You removed the place «{name}» from the Time clock',
        act_k_chkp_consent_off: 'You removed the location notice of the personal Time clock', act_k_chkp_data_deleted: 'You deleted all your personal Time clock data', act_k_chkp_exported: 'You downloaded your personal Time clock data', act_k_chkt_group_deleted: 'You deleted the Time clock group «{name}»',
        act_k_chkt_schedule_saved: 'You saved the schedule of the group «{group}»', act_k_chkt_place_added: 'You added the place «{name}» to the group «{group}»', act_k_chkt_place_edited: 'You changed the place «{name}» of the group «{group}»',
        act_k_chkt_place_removed: 'You removed the place «{name}» from the group «{group}»', act_k_chkt_member_renamed: 'You changed the name you see «{name}» by in the group «{group}»', act_k_chkt_consent: 'You accepted the location notice of the group «{group}»',
        act_k_chkt_csv: 'You downloaded the report of the group «{group}»', act_k_chkt_data_deleted: 'You deleted all your Time clock «My team» data', act_k_chkt_exported: 'You downloaded your Time clock «My team» data', act_k_trn_plan_added: 'You created the plan «{name}»',
        act_k_trn_plan_edited: 'You changed the plan «{name}»', act_k_trn_plan_deleted: 'You deleted the plan «{name}»', act_k_trn_people_added: 'You invited people to the plan «{name}»', act_k_trn_assign_removed: 'You removed a person from a plan',
        act_k_trn_invite_accepted: 'You accepted an invitation to a training plan', act_k_trn_invite_declined: 'You declined an invitation to a training plan', act_k_trn_invite_blocked: 'You blocked whoever invited you to a plan', act_k_trn_main_set: 'You chose your training goal',
        act_k_trn_item_started: 'You started a training activity', act_k_trn_item_done: 'You finished a training activity', act_k_trn_item_undone: 'You undid a training activity', act_k_trn_item_submitted: 'You handed in a training activity', act_k_trn_test_started: 'You started a training test',
        act_k_trn_test_finished: 'You finished a training test', act_k_trn_graded: 'You graded a person\'s activity', act_k_trn_returned: 'You sent back a person\'s activity', act_k_trn_signature_set: 'You saved your training signature', act_k_trn_signature_removed: 'You removed your training signature',
        act_k_trn_section_signed: 'You signed a section of a plan', act_k_trn_cert_deleted: 'You deleted a certificate', act_k_trn_extcert_added: 'You added an outside certificate', act_k_trn_extcert_edited: 'You changed an outside certificate', act_k_trn_extcert_deleted: 'You deleted an outside certificate',
        act_k_trn_file_added: 'You added a file to Training', act_k_trn_file_removed: 'You removed a file from Training', act_k_trn_biz_linked: 'You linked a business training', act_k_trn_biz_unlinked: 'You removed a business training', act_k_trn_biz_item_started: 'You started an activity of a business training',
        act_k_trn_biz_item_done: 'You finished an activity of a business training', act_k_trn_biz_item_undone: 'You undid an activity of a business training', act_k_trn_data_deleted: 'You deleted all your Training data', act_k_trn_exported: 'You downloaded your Training data',
        act_k_legal_accepted: 'You accepted the Umbral terms and privacy notice', act_k_notices_prefs: 'You changed which alerts you want in the bell', act_k_profile_about_deleted: 'You deleted your «About me»', act_k_service_trial: 'You started your trial of «{name}»',
        act_k_service_request: 'You asked to sign up for «{name}»', act_k_service_contact: 'You left your contact for «{name}»', act_k_service_contact_removed: 'You removed your contact from «{name}»', act_k_service_proof: 'You sent your payment proof for «{name}»', act_k_service_soon_notify: 'You asked to be told when «{name}» opens', act_k_service_soon_unnotify: 'You removed the alert for when «{name}» opens',
        act_k_class_added: 'You created the business category «{name}»', act_k_class_edited: 'You changed the business category «{name}»', act_k_class_deleted: 'You deleted the business category «{name}»', act_k_link_favorited: 'You marked a business as a favorite',
        act_k_link_unfavorited: 'You removed a business from your favorites', act_k_link_classified: 'You put a business in a category', act_k_dates_prefs: 'You changed your special date alerts', act_k_dates_remind: 'You changed the reminder of a date',
        act_k_date_added: 'You added the date «{name}»', act_k_date_edited: 'You changed the date «{name}»', act_k_date_deleted: 'You deleted the date «{name}»',
        act_svc_finance: 'Personal finances', act_svc_invoices: 'Invoices', act_svc_connect: 'Connect', act_svc_gps: 'GPS', act_svc_invest: 'Investments', act_svc_loans: 'Loans', act_svc_spaces: 'Spaces',
        act_svc_notes: 'Notes', act_svc_calendar: 'Calendar', act_svc_tips: 'Tips', act_svc_frases: 'Phrases', act_svc_training: 'Training', act_svc_checador: 'Time clock', act_svc_mercadito: 'Mercadito', act_svc_library: 'My library', act_svc_analysis: 'Analysis', act_svc_storage: 'Your own space',
        act_go_mkt: 'Go to Mercadito', act_k_mkt_item_added: 'You posted “{name}” in Mercadito', act_k_mkt_item_edited: 'You changed your post “{name}”', act_k_mkt_item_removed: 'You removed your post “{name}”', act_k_mkt_shared: 'You created the link to send “{name}”', act_k_mkt_share_off: 'You turned off the link of “{name}”', act_k_mkt_data_deleted: 'You deleted all your Mercadito posts', act_k_mkt_exported: 'You downloaded your Mercadito data',
        act_c_chk: 'Time clock', act_go_chk: 'Go to the Time clock', act_k_chk_in: 'You clocked in', act_k_chk_out: 'You clocked out', act_k_chk_break_start: 'You started your break', act_k_chk_break_end: 'You ended your break', act_k_chk_meal_break_start: 'You went to eat', act_k_chk_meal_break_end: 'You came back from eating',
        act_d_chk_p: 'Personal time clock', act_d_chk_t: 'Group «{group}»', act_d_chk_b: '{business}', act_d_chk_place: 'At «{place}»', act_d_chk_outside: 'Outside the place', act_st_chk_voided: 'Removed', act_st_chk_fixed: 'Corrected by your business',
        act_step_chk_punched: 'You clocked it', act_step_chk_voided: 'You removed it', act_k_chk_consent: 'You accepted the Time clock location notice',
        act_k_chk_team_member: 'You joined the group «{group}»', act_k_chk_team_member_left: 'You left the group «{group}»', act_k_chk_team_member_removed: 'You were removed from the group «{group}»', act_step_chk_joined: 'You joined the group', act_step_chk_left: 'You left the group', act_step_chk_removed: 'You were removed from the group',
        act_k_chk_team_group_new: 'You created the group «{name}»', act_k_chk_team_group_edit: 'You changed the group «{name}»', act_k_chk_team_invite: 'You invited «{label}» to the group «{group}»', act_k_chk_team_invite_nameless: 'You invited someone to the group «{group}»',
        act_st_chk_team_invite_open: 'Waiting for them to accept', act_st_chk_team_invite_used: 'Accepted', act_st_chk_team_invite_revoked: 'Cancelled', act_st_chk_team_invite_expired: 'Expired', act_cur_chk_team_invite_open: 'Waiting for the person to type their code',
        act_step_chk_invite_created: 'You created the invitation', act_step_chk_invite_used: 'The person accepted', act_step_chk_invite_revoked: 'You cancelled it', act_k_chk_team_removed: 'You removed «{label}» from the group «{group}»', act_k_chk_team_removed_nameless: 'You removed a person from the group «{group}»',
        act_k_chk_tt: 'You asked for «time for time»', act_st_chk_tt_pending: 'Waiting', act_st_chk_tt_approved: 'Approved', act_st_chk_tt_rejected: 'Rejected', act_st_chk_tt_cancelled: 'Cancelled', act_cur_chk_tt_pending: 'Your business will review it',
        act_step_chk_tt_asked: 'You asked for it', act_step_chk_tt_approved: 'Your business approved it', act_step_chk_tt_rejected: 'Your business rejected it', act_step_chk_tt_cancelled: 'You cancelled it',
        act_k_biz_linked: 'You linked your account with {name}', act_k_biz_linked_nameless: 'You linked a business to your account', act_k_biz_unlinked: 'You removed {name} from your account', act_k_biz_unlinked_nameless: 'You removed a business from your account',
        act_d_biz_linked: 'It now shows in your list of businesses', act_d_biz_unlinked: 'The business keeps your appointments and your data', act_k_learn_seen: 'You watched «{title}»', act_d_learn_seen: 'Learn',
        act_k_account_created: 'You created your account', act_k_pin_set: 'You chose your new PIN', act_k_pin_changed: 'You changed your PIN', act_d_pin_changed: 'We closed your other devices', act_k_pin_reset_code: 'You changed your PIN with a code', act_k_pin_reset_support: 'Support reset your PIN',
        act_d_pin_reset_support: 'If this was not you, change your PIN and close your other sessions.', act_k_sessions_closed: 'You closed your session on other devices', act_d_sessions_closed: 'Your session here is still open', act_d_sessions_n: 'Devices closed: {n}',
        act_k_photo_set: 'You changed your photo', act_k_photo_removed: 'You removed your photo', act_k_photo_deleted: 'You deleted a saved photo', act_k_lock_settings: 'You changed the inactivity time', act_k_push_on: 'You turned on notifications on a phone', act_k_push_off: 'You turned off notifications on a phone', act_k_push_prefs: 'You changed your phone notifications', act_d_lock_settings: 'Warning: {idle} · Ask for the PIN: every {again}', act_d_lock_off: 'do not warn', act_k_icon_set: 'You changed your app icon', act_k_icon_removed: 'You removed your own app icon', act_k_phone_verified: 'You verified your phone',
        act_k_note_appt_confirmed: 'Your appointment was confirmed', act_k_note_appt_cancelled: 'Your appointment was cancelled', act_k_note_video: 'New video: «{title}»', act_k_note_offer: 'New offer: «{title}»', act_k_note_phrase: 'Phrase of the day', act_k_note_space: 'Spaces notice',
        act_k_note_space_joined: 'Someone joined one of your spaces', act_k_note_space_left: 'Someone left one of your spaces', act_k_note_space_removed: 'You were removed from a space', act_k_note_space_ownership: 'You now manage a space',
        act_k_note_space_payment_pending: 'A payment is waiting for your confirmation', act_k_note_space_payment_confirmed: 'A payment of yours was confirmed', act_k_note_space_payment_rejected: 'A payment of yours was rejected',
        act_k_space_generic: 'Activity in «{space}»', act_k_space_space_created: 'You created the space «{space}»', act_k_space_space_renamed: 'You renamed «{space}»', act_k_space_space_renamed_to: '«{space}» was renamed',
        act_k_space_invite_created: 'You created an invitation for «{space}»', act_k_space_invite_cancelled: 'You cancelled an invitation to «{space}»', act_k_space_member_joined_to: 'You joined the space «{space}»', act_k_space_member_joined: 'Someone joined «{space}»',
        act_k_space_role_changed: 'You changed a permission in «{space}»', act_k_space_role_changed_to: 'Your permission in «{space}» was changed', act_k_space_member_removed: 'You removed someone from «{space}»', act_k_space_member_removed_to: 'You were removed from the space «{space}»',
        act_k_space_ownership_transferred: 'You handed over «{space}»', act_k_space_ownership_transferred_to: 'You now manage «{space}»', act_k_space_member_left: 'You left the space «{space}»', act_k_space_member_left_to: 'Someone left «{space}»',
        act_k_space_space_archived: 'You archived the space «{space}»', act_k_space_space_restored: 'You restored the space «{space}»',
        act_k_space_expense_added: 'You added an expense in «{space}»', act_k_space_expense_edited: 'You edited an expense in «{space}»', act_k_space_expense_deleted: 'You deleted an expense in «{space}»', act_k_space_expense_moved_out: 'You moved an expense out of «{space}»',
        act_k_space_payment_marked: 'You noted a payment in «{space}»', act_k_space_payment_marked_to: 'A payment with you was noted in «{space}»', act_k_space_payment_confirmed: 'You confirmed a payment in «{space}»', act_k_space_payment_confirmed_to: 'A payment of yours was confirmed in «{space}»',
        act_k_space_payment_rejected: 'You rejected a payment in «{space}»', act_k_space_payment_rejected_to: 'A payment of yours was rejected in «{space}»', act_k_space_payment_cancelled: 'You cancelled a payment in «{space}»', act_k_space_payment_cancelled_to: 'A payment with you was cancelled in «{space}»',
        act_k_space_goal_added: 'You created a goal in «{space}»', act_k_space_goal_edited: 'You edited a goal in «{space}»', act_k_space_goal_deleted: 'You deleted a goal in «{space}»', act_k_space_goal_contribution: 'You contributed to a goal in «{space}»', act_k_space_goal_contribution_removed: 'You removed a contribution in «{space}»',
        act_view_aria: 'How to see your activity', act_v_list: 'List', act_v_month: 'Month', act_v_week: 'Week', act_period_aria: 'Change period', act_prev_month: 'Previous month', act_next_month: 'Next month', act_prev_week: 'Previous week', act_next_week: 'Next week', act_today: 'Today',
        act_grid_aria: 'Days of the month', act_week_aria: 'The seven days of the week', act_legend_aria: 'Colors of the kinds', act_day_n: '{n} things', act_day_n1: '1 thing', act_day_n0: 'nothing', act_day_empty: 'There is no activity on this day with these filters.', act_more_n: '+{n} more', act_open_cal: 'Open this day in the Calendar', act_range_trunc: 'There is so much activity in these dates that it does not all fit: use the filters to shorten it.',
        act_v_day: 'Day', act_v_year: 'Year', act_prev_day: 'Previous day', act_next_day: 'Next day', act_prev_year: 'Previous year', act_next_year: 'Next year', act_week_n: 'Week {n}', act_wk_col: 'Wk', act_day_aria: 'What happened this day, by hour',
        act_oy_title: 'This day in other years', act_oy_first: 'There are no earlier years yet. When a year goes by, here you will see what you did on this same day.', act_oy_empty: 'There was nothing on this day in other years.', act_oy_ago: '{n} years ago', act_oy_ago1: '1 year ago', act_oy_ahead: 'in {n} years', act_oy_ahead1: 'in 1 year', act_oy_hint: 'Tap a year and it takes you to that day.', act_oy_err: 'Could not load the other years.', act_oy_row: '{year}: {count}',
        act_year_aria: 'The twelve months of the year', act_ym_n: '{n} days with something', act_ym_n1: '1 day with something', act_ym_0: 'nothing', act_year_empty: 'There is no activity this year with these filters.', act_year_total: '{n} in {y}', act_year_note: 'In Year only the kinds, the services and “Needs attention” count. Search, amount, “Unread” and “Finished” do not apply here.', act_year_dot: 'Each dot is a day with something, in the color of the kind there was most of that day.',
        act_cmp_btn: 'Compare with another year', act_cmp_with: 'Comparing with {y}', act_cmp_off: 'Remove', act_cmp_pick: 'Pick the year to compare with', act_cmp_none: 'There is no other year to compare with yet.', act_cmp_sum: '{y} · things', act_cmp_half: 'The year {y} is not over yet, so its number can still grow.', act_cmp_row: '{month}: {a} in {y1}, {b} in {y2}', act_cmp_aria: 'Things per month, one year against the other',
        act_k_phrase_daily: 'Phrase of the day', act_k_system_update: 'Umbral was updated: {title}', act_k_profile_basic: 'You changed your profile', act_k_profile_about: 'You changed “About me”', act_k_profile_invest: 'You changed your investor profile', act_k_profile_entity: 'You added or changed a tax entity', act_k_app_installed: 'You installed the app on your phone', act_k_app_renamed: 'You changed the name of your app',
        m_af_view: 'Changes how you see your activity: a list, a single day with its hours, a week, a month with colored dots or the whole year. The app remembers the last one you chose.', m_af_view_e: 'You go from List to Month to see on which days you did the most.', m_af_prev: 'Shows the previous period: the day, the week, the month or the year, depending on the view you have.', m_af_prev_e: 'See what you did last month.', m_af_next: 'Shows the next period: the day, the week, the month or the year, depending on the view you have.', m_af_next_e: 'Go back to this month.', m_af_today: 'Takes you back to today, in the same view.', m_af_today_e: 'After looking at months back.',
        m_af_day: 'Marks that day and shows its things below, with the time of each one. Tap one to see its details.', m_af_day_e: 'You tap the 18th and see what you did that day.', m_af_opencal: 'Opens that same day in the Calendar, with your events and this activity together.', m_af_opencal_e: 'You want to see what you had scheduled the day you requested the invoice.',
        m_af_cmp: 'Opens the list of years to compare this year with another: the total of each one on top and, month by month, one bar per year. It counts only what you have turned on in the colored buttons.', m_af_cmp_e: 'You are in 2027 and compare it with 2026 to see in which month you did more.', m_af_cmpy: 'Compares the year you are looking at with this year. You can switch to another one whenever you want.', m_af_cmpy_e: 'You pick 2026.', m_af_cmpoff: 'Removes the comparison and goes back to the twelve months of the year.', m_af_cmpoff_e: 'You are done comparing.',
        m_af_ym: 'Opens that month in the Month view, with its days and what you did on each one.', m_af_ym_e: 'You tap October and see what happened each day.', m_af_oy: 'Takes you to this same day, but in that year.', m_af_oy_e: 'You tap 2026 and see what you did that day last year.',
        act_f_category: 'Category', act_f_account: 'Account', act_f_date: 'Date', act_f_receipt: 'With receipt', act_f_yes: 'Yes', act_f_no: 'No', act_f_purchased: 'Purchase date', act_f_deadline: 'Deadline', act_f_no_limit: 'No limit', act_f_paydate: 'Pay date', act_f_cost: 'Cost',
        act_k_notes_new: 'You created «{title}» in Notes', act_k_notes_edit: 'You changed «{title}» in Notes', act_k_notes_new_nameless: 'You created a note', act_k_notes_edit_nameless: 'You changed a note', act_nk_note: 'Note', act_nk_list: 'List', act_nk_plan: 'Plan', act_nk_event: 'Event', act_st_notes_doing: 'In progress', act_st_notes_done: 'Done', act_st_notes_paused: 'Paused',
        act_k_cal_new: 'You created the event «{title}»', act_k_cal_edit: 'You changed the event «{title}»', act_k_tip_saved: 'You saved the tip «{title}»', act_k_tip_useful: 'You marked «It helped me» on «{title}»',
        act_k_conn_thread: 'Your conversation with «{name}»', act_k_conn_thread_nameless: 'Your conversation with a business', act_d_conn_thread: 'It shows when the last message was, never what it says.', act_k_conn_ack: 'You tapped «Noted» on an announcement from «{name}»', act_k_conn_ack_nameless: 'You tapped «Noted» on an announcement', act_f_nkind: 'Kind', act_f_time: 'Time',
        act_f_ally: 'Lender', act_f_cuota: 'Each payment', act_f_terms: 'Payments', act_f_offer: 'Offer', act_f_issuer: 'Offered by', act_f_goal: 'Goal', act_f_saved: 'Saved', act_f_space: 'Space', act_f_business: 'Business', act_f_service: 'Service', act_f_when: 'When',
    },
};

window.MiActivity = function MiActivity(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // Actividad como calendario y filtros (2026-12-21): los filtros, «Mis filtros» y la hoja viven en mi-actfilter.js, que comparte con el Calendario
    const F = window.MiActFilter(H, {
        text: (ev) => { const d = describe(ev); return [d.title, d.detail, d.chip ? d.chip.text : '', catText(ev.cat), ev.type ? T(`af_t_${ev.type}`) : ''].join(' '); },
        svcOn: (key) => svcActive(key),
        onChange: (ctx) => { if (ctx === 'cal') { const c = H.cal ? H.cal() : null; if (c && c.refilter) c.refilter(); } else refilter(); },
    });
    // Actividad recurrente (2026-12-22): la pantalla Mi perfil › «Actividad recurrente» vive en mi-actrec.js (la regla de qué se junta en un renglón); sin ese archivo todo sale una por una como antes
    const R = typeof window.MiActRec === 'function' ? window.MiActRec(H, { catText: (cat) => T(`act_c_${cat}`), icon: (key) => ICON[key] || '' }) : null;
    const fresh = () => ({ screen: 'list', view: 'list', viewLoaded: false, data: null, error: '', busy: false, more: false, moreError: '', sel: null, seq: 0, dl: false, badge: 0, badgeAt: 0, inflight: '', stale: false, scrollY: 0, ym: '', day: '', range: null, rseq: 0, jump: '', yr: '', yload: null, yseq: 0, ydata: {}, cmp: '', pick: false, same: null, sseq: 0 });
    let A = fresh();
    const visible = () => !!(S.token && S.me && !S.me.mustChange);
    const shown = () => !!document.querySelector('.mi-act'); // mi vista está en pantalla (así un dato que llega tarde no repinta otra pantalla)
    // El número de «Por atender» de la barra de abajo. Cada vez que la barra se pinta se vuelve a preguntar (como mucho cada 20 segundos), así un cambio en Cuenta › Notificaciones se nota sin recargar
    const badge = () => { if (!visible()) return 0; refreshBadge(false); return A.badge; };
    const tr = (key, fallback) => { const v = T(key); return v === key ? fallback : v; };
    function reset() { A = fresh(); F.reset(); if (R) R.reset(); }

    // ---- formato: las fechas llegan en UTC y se muestran en la hora del aparato ----
    const valid = (iso) => !!iso && !Number.isNaN(Date.parse(iso));
    const dayKey = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
    const monthShort = (iso) => new Date(iso).toLocaleDateString(H.locale(), { month: 'short' }).replace('.', '');
    const timeText = (iso) => (valid(iso) ? new Date(iso).toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }) : '');
    const fullDate = (iso) => (valid(iso) ? new Date(iso).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    const ymdText = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
    const hmText = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? new Date(2000, 0, 1, Number(m[1]), Number(m[2])).toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }) : ''; };
    const money = (cents, currency) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: currency || 'MXN' }).format((Number(cents) || 0) / 100); } catch { return `$${((Number(cents) || 0) / 100).toFixed(2)}`; } };
    const minText = (n) => { n = Number(n) || 0; if (n >= 1440 && n % 1440 === 0) return `${n / 1440} d`; if (n >= 60 && n % 60 === 0) return `${n / 60} h`; return `${n} min`; };
    const isoSec = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
    const sinceOf = (period) => { const n = new Date(); return isoSec(new Date(n.getFullYear(), n.getMonth() - (period === '3m' ? 2 : 0), 1)); }; // el inicio del mes, en la hora del aparato

    // ---- qué puede abrir la persona (lo dice /me): sin servicio, la tarjeta no ofrece botón ----
    function canGo(service) {
        const me = S.me || {}; const opp = me.opportunities || {};
        switch (service) {
            case 'fin': return !!(me.finance && me.finance.visible);
            case 'inv': return !!(me.invoices && me.invoices.visible);
            case 'space': return !!(me.spaces && me.spaces.visible);
            case 'opp': return !!opp.visible;
            case 'adv': return !!(opp.visible && opp.advance && opp.advance.visible);
            case 'loan': return !!(opp.visible && opp.loan && opp.loan.visible);
            case 'learn': return !!(me.learn && me.learn.visible);
            case 'notes': return !!(me.notes && me.notes.visible);
            case 'cal': return !!(me.calendar && me.calendar.visible);
            case 'tips': return !!(me.tips && me.tips.visible);
            case 'mkt': return !!(me.mkt && me.mkt.visible);
            case 'conn': return !!(me.connect && me.connect.visible);
            case 'trn': return !!(me.training && me.training.visible);
            case 'chk': return true; // «chk-open» ya revisa por su cuenta qué modos del Checador están abiertos (y no hace nada si ninguno)
            case 'biz': case 'acct': case 'note': return true;
            case 'dates': return !!(H.dates && H.dates());
            default: return false;
        }
    }
    // «Hace clic» con las mismas acciones (data-act) que ya usan los botones de mi-app.js: no toca su estado
    function press(act, data) {
        const rootEl = document.getElementById('mi-root');
        if (!rootEl) return;
        const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.act = act;
        for (const [k, v] of Object.entries(data || {})) b.dataset[k] = String(v);
        rootEl.appendChild(b); b.click(); b.remove();
    }
    // Un aviso (categoría «Avisos») lleva a la campana, que es donde se marcan como leídos; lo demás, al servicio de la tarjeta
    const svcOf = (ev) => (ev.cat === 'note' && ev.kind !== 'note_phrase' ? 'note' : (ev.target && ev.target.service) || ''); // (la frase del día es un aviso, pero lleva a Novedades, no a la campana)
    function go(target) {
        if (!target || !canGo(target.service)) return;
        A.stale = true; A.screen = 'list'; A.sel = null; // al volver de otro servicio la lista se pide de nuevo (lo que hizo allá cambia estados y avisos)
        const id = target.id;
        switch (target.service) {
            case 'fin': press('fin-open'); break;
            case 'inv': press('inv-open'); break;
            case 'space': press('sp-open'); if (id) press('sp-open-space', { id }); break;
            case 'opp': press('svc-open', { svc: 'opp' }); break;
            case 'adv': press('svc-open', { svc: 'opp' }); press('adv-section', { id: 'adv' }); break;
            case 'loan': press('svc-open', { svc: 'opp' }); press('ln-section', { id: 'loan' }); break;
            case 'learn': press('svc-open', { svc: 'learn' }); break;
            case 'notes': press('nt-open'); break;
            case 'cal': press('cal-open'); break;
            case 'tips': press('tp-open'); break;
            case 'mkt': press('mkt-open'); break;
            case 'conn': press('conn-open'); break;
            case 'chk': press('chk-open'); break;
            case 'trn': press('tr-open'); break;
            case 'biz': press('tab', { tab: 'services' }); break;
            case 'acct': press('tab', { tab: 'me' }); break;
            case 'dates': press('tab', { tab: 'news' }); break; // Novedades: solo se mira
            case 'note': press('bell'); break;
            default: break;
        }
        window.scrollTo(0, 0);
    }

    // ---- qué se dice de cada tarjeta ----
    const catText = (key) => T(`act_c_${key}`);
    const finLabel = (cat) => tr(`f_c_${cat}`, cat);
    const invLabel = (cat) => tr(`i_c_${cat}`, cat);
    function spaceTitle(ev, p) {
        const kind = ev.kind.slice(6); // «space_expense_added» → «expense_added»
        const base = `act_k_space_${kind}`;
        const key = !p.mine && p.aboutMe && T(`${base}_to`) !== `${base}_to` ? `${base}_to` : (T(base) !== base ? base : '');
        return key ? T(key, { space: p.spaceName }) : T('act_k_space_generic', { space: p.spaceName });
    }
    // → { title, detail, chip: { text, tone } | null, btn }
    function describe(ev) {
        const p = ev.params || {}; const st = ev.status || '';
        let title = ''; const bits = []; let chip = null; let btn = '';
        const amount = ev.amountCents != null ? money(ev.amountCents, p.currency) : '';
        switch (ev.kind) {
            case 'fin_expense': case 'fin_income': {
                const what = p.note || finLabel(p.category);
                title = T(ev.kind === 'fin_income' ? 'act_k_fin_income' : 'act_k_fin_expense', { what });
                bits.push(amount); if (p.note) bits.push(finLabel(p.category)); btn = T('act_b_see'); break;
            }
            case 'fin_goal': title = T('act_k_fin_goal', { name: p.name }); bits.push(amount); btn = T('act_b_see'); break;
            case 'inv_expense': {
                title = p.merchant || invLabel(p.category) || T('act_k_inv_expense');
                bits.push(amount);
                const open = st === 'to_request' || st === 'requested';
                if (open) bits.push(T(`act_st_inv_${st}`));
                if (st === 'problem') chip = { text: T('act_st_inv_problem'), tone: 'warn' };
                else if (open && ev.attn && p.daysLeft != null) chip = { text: p.daysLeft <= 0 ? T('act_left_today') : (p.daysLeft === 1 ? T('act_left_one') : T('act_left_n', { n: p.daysLeft })), tone: 'warn' };
                else if (open && p.daysLeft != null && p.daysLeft < 0) chip = { text: T('act_overdue'), tone: 'mute' };
                else if (!open) chip = { text: T(`act_st_inv_${st}`), tone: st === 'invoiced' ? 'ok' : 'mute' };
                btn = ev.attn && st === 'to_request' ? T('act_b_invoice') : T('act_b_see'); break;
            }
            case 'inv_mail': {
                title = T('act_k_inv_mail');
                chip = st === 'active' ? { text: T('act_st_mail_active'), tone: 'info' } : { text: tr(`act_mr_${p.reason}`, T('act_mr_other')), tone: p.reason === 'invoiced' ? 'ok' : 'mute' };
                btn = T('act_b_see'); break;
            }
            case 'adv_request': title = T('act_k_adv_request'); bits.push(amount); chip = { text: T(`act_st_adv_${st}`), tone: st === 'deducted' ? 'ok' : (st === 'requested' || st === 'approved' ? 'info' : 'mute') }; btn = T('act_b_see'); break;
            case 'loan_request': {
                title = p.allyName ? T('act_k_loan_request_with', { ally: p.allyName }) : T('act_k_loan_request');
                bits.push(amount); chip = { text: T(`act_st_loan_${st}`), tone: st === 'late' ? 'warn' : (['deposited', 'current', 'paid'].includes(st) ? 'ok' : (['rejected', 'cancelled'].includes(st) ? 'mute' : 'info')) }; btn = T('act_b_see'); break;
            }
            case 'opp_interest': {
                title = p.offerName ? T('act_k_opp_interest', { offer: p.offerName }) : T('act_k_opp_interest_nameless');
                bits.push(amount); if (p.issuerName) bits.push(p.issuerName);
                chip = { text: T(`act_st_opp_${st}`), tone: st === 'invited' ? 'warn' : (st === 'invested' ? 'ok' : (['declined', 'withdrawn'].includes(st) ? 'mute' : 'info')) }; btn = T('act_b_see'); break;
            }
            case 'biz_linked': title = p.name ? T('act_k_biz_linked', { name: p.name }) : T('act_k_biz_linked_nameless'); if (p.linkId) bits.push(T('act_d_biz_linked')); break;
            case 'biz_unlinked': title = p.name ? T('act_k_biz_unlinked', { name: p.name }) : T('act_k_biz_unlinked_nameless'); bits.push(T('act_d_biz_unlinked')); break;
            case 'date_started': { // la fecha especial que empezó (festiva o de SGN): el nombre en el idioma de la pantalla y los días que dura
                const en = H.lang && H.lang() === 'en';
                title = T('act_k_date_started', { name: (en ? p.nameEn || p.nameEs : p.nameEs || p.nameEn) || '' });
                const a = ymdText(p.start); const b = ymdText(p.end);
                bits.push(p.end && p.end !== p.start ? `${a} – ${b}` : a); break;
            }
            case 'learn_seen': title = T('act_k_learn_seen', { title: p.title }); bits.push(T('act_d_learn_seen')); break;
            case 'notes_item': { // Notas (2026-12-23): una tarjeta por nota, lista, plan o evento; el texto de la nota nunca sale aquí
                title = T(`act_k_notes_${p.made ? 'new' : 'edit'}${p.title ? '' : '_nameless'}`, { title: p.title });
                bits.push(tr(`act_nk_${p.nkind}`, ''));
                if (['doing', 'done', 'paused'].includes(st)) chip = { text: T(`act_st_notes_${st}`), tone: st === 'done' ? 'ok' : (st === 'paused' ? 'mute' : 'info') };
                btn = T('act_b_see'); break;
            }
            case 'cal_event': { // Calendario: el título y el día del evento (el evento mismo se ve en el Calendario)
                title = T(p.made ? 'act_k_cal_new' : 'act_k_cal_edit', { title: p.title });
                const a = ymdText(p.day); const b = p.endDay && p.endDay !== p.day ? ymdText(p.endDay) : '';
                bits.push(b ? `${a} – ${b}` : a); if (p.time) bits.push(hmText(p.time));
                btn = T('act_b_see'); break;
            }
            case 'tip_saved': case 'tip_useful': { // Consejos: el título en el idioma de la pantalla
                const en = H.lang && H.lang() === 'en';
                title = T(ev.kind === 'tip_saved' ? 'act_k_tip_saved' : 'act_k_tip_useful', { title: (en ? p.titleEn || p.titleEs : p.titleEs || p.titleEn) || '' });
                btn = T('act_b_see'); break;
            }
            case 'conn_thread': title = p.name ? T('act_k_conn_thread', { name: p.name }) : T('act_k_conn_thread_nameless'); bits.push(T('act_d_conn_thread')); btn = T('act_b_see'); break; // Conecta: solo CUÁNDO fue el último mensaje, nunca el texto
            case 'conn_ack': title = p.name ? T('act_k_conn_ack', { name: p.name }) : T('act_k_conn_ack_nameless'); btn = T('act_b_see'); break;
            case 'chk_punch': { // Checador (2026-12-22): entrada, salida o descanso; el modo (personal, grupo o negocio) y el lugar solo por su NOMBRE, nunca coordenadas
                title = T(`act_k_chk_${p.meal ? 'meal_' : ''}${p.pk}`);
                bits.push(p.mode === 't' ? T('act_d_chk_t', { group: p.group }) : p.mode === 'b' ? T('act_d_chk_b', { business: p.business }) : T('act_d_chk_p'));
                if (p.place) bits.push(T('act_d_chk_place', { place: p.place })); else if (p.outside) bits.push(T('act_d_chk_outside'));
                if (st === 'voided') chip = { text: T('act_st_chk_voided'), tone: 'mute' }; else if (p.fixed) chip = { text: T('act_st_chk_fixed'), tone: 'info' };
                btn = T('act_b_see'); break;
            }
            case 'chk_consent': title = T('act_k_chk_consent'); bits.push(p.mode === 'b' ? p.business : T('act_d_chk_p')); btn = T('act_b_see'); break;
            case 'chk_team_member': title = T(st === 'left' ? 'act_k_chk_team_member_left' : st === 'removed' ? 'act_k_chk_team_member_removed' : 'act_k_chk_team_member', { group: p.group }); btn = T('act_b_see'); break;
            case 'chk_team_group': title = T(p.made ? 'act_k_chk_team_group_new' : 'act_k_chk_team_group_edit', { name: p.name }); btn = T('act_b_see'); break;
            case 'chk_team_invite': {
                title = p.label ? T('act_k_chk_team_invite', { label: p.label, group: p.group }) : T('act_k_chk_team_invite_nameless', { group: p.group });
                chip = { text: T(`act_st_chk_team_invite_${st}`), tone: st === 'used' ? 'ok' : (st === 'open' ? 'info' : 'mute') }; btn = T('act_b_see'); break;
            }
            case 'chk_team_removed': title = p.label ? T('act_k_chk_team_removed', { label: p.label, group: p.group }) : T('act_k_chk_team_removed_nameless', { group: p.group }); btn = T('act_b_see'); break;
            case 'chk_tt': { // «Tiempo por tiempo» (tiempo libre a cambio de tiempo extra): solo el día y los minutos
                title = T('act_k_chk_tt'); bits.push(p.business); bits.push(ymdText(p.day)); bits.push(minText(p.minutes));
                chip = { text: T(`act_st_chk_tt_${st}`), tone: st === 'approved' ? 'ok' : (st === 'pending' ? 'info' : 'mute') }; btn = T('act_b_see'); break;
            }
            case 'phrase_daily': title = T('act_k_phrase_daily'); bits.push(H.lang && H.lang() === 'en' ? p.textEn || p.textEs : p.textEs || p.textEn); break; // la frase de ese día, en el idioma de la pantalla
            case 'system_update': title = T('act_k_system_update', { title: (H.lang && H.lang() === 'en' ? p.titleEn || p.titleEs : p.titleEs || p.titleEn) || '' }); break;
            case 'lock_settings': title = T('act_k_lock_settings'); bits.push(T('act_d_lock_settings', { idle: p.idle > 0 ? minText(p.idle) : T('act_d_lock_off'), again: minText(p.again) })); break;
            case 'sessions_closed': title = T('act_k_sessions_closed'); bits.push(p.n > 0 ? T('act_d_sessions_n', { n: p.n }) : T('act_d_sessions_closed')); break;
            case 'support_sent': case 'support_reply': case 'support_resolved': case 'support_reopened': case 'push_on': case 'push_off': case 'push_prefs': case 'account_created': case 'pin_set': case 'pin_changed': case 'pin_reset_code': case 'pin_reset_support': case 'photo_set': case 'photo_removed': case 'photo_deleted': case 'icon_set': case 'icon_removed': case 'phone_verified': case 'profile_basic': case 'profile_about': case 'profile_invest': case 'profile_entity': case 'app_installed': case 'app_renamed':
                title = T(`act_k_${ev.kind}`); if (T(`act_d_${ev.kind}`) !== `act_d_${ev.kind}`) bits.push(T(`act_d_${ev.kind}`)); break;
            case 'note_appt_confirmed': case 'note_appt_cancelled': {
                title = T(`act_k_${ev.kind}`);
                const when = [ymdText(p.date), hmText(p.time)].filter(Boolean).join(' · ');
                bits.push([p.businessName, p.serviceName].filter(Boolean).join(' · ')); bits.push(when); break;
            }
            case 'note_video': title = T('act_k_note_video', { title: p.title }); bits.push(p.businessName); break;
            case 'note_offer': title = T('act_k_note_offer', { title: p.title }); bits.push(p.businessName); break; // sin precio: los avisos nunca llevan cifras
            case 'note_phrase': title = T('act_k_note_phrase'); bits.push(H.lang && H.lang() === 'en' ? p.textEn || p.textEs : p.textEs || p.textEn); break; // la frase, en el idioma de la pantalla
            default:
                if (ev.kind.startsWith('space_')) { title = spaceTitle(ev, p); bits.push(amount); btn = T('act_b_space'); }
                else if (ev.kind.startsWith('note_space_')) title = tr(`act_k_${ev.kind}`, T('act_k_note_space'));
                else if (T(`act_k_${ev.kind}`) !== `act_k_${ev.kind}`) { // «Actividad completa» (2026-12-22): lo que hizo la persona y no vive en una tabla (editar, borrar, descargar…), con el nombre corto de lo suyo; sin nombre, la frase sale sin las comillas
                    title = T(`act_k_${ev.kind}`, { name: p.svc ? tr(`act_svc_${p.svc}`, p.svc) : (p.name || ''), group: p.group || '' }).replace(/\s*«\s*»/g, '');
                    btn = T('act_b_see');
                } else title = ev.kind;
        }
        if (ev.cat === 'note' && ev.kind !== 'note_phrase') { if (ev.attn) chip = { text: T('act_st_note_unread'), tone: 'warn' }; btn = ev.attn ? T('act_b_read') : T('act_b_see'); }
        return { title, detail: bits.filter(Boolean).join(' · '), chip, btn };
    }
    // La historia de la tarjeta: lo que ya pasó (con su hora), lo que está pasando y, si falta, el resultado
    function timeline(ev) {
        if (!ev.steps || !ev.steps.length) return null;
        const out = ev.steps.map((s) => ({ label: tr(`act_step_${s.code}`, s.code), at: s.at, state: 'done' }));
        if (!(FINAL[ev.kind] || []).includes(ev.status)) {
            const curKey = `act_cur_${ev.kind}_${ev.status}`;
            if (T(curKey) !== curKey) out.push({ label: T(curKey), at: '', state: 'cur' });
            out.push({ label: T('act_step_result'), at: '', state: 'pending' });
        }
        return out;
    }
    function facts(ev) {
        const p = ev.params || {}; const rows = [];
        const add = (label, value) => { if (value !== '' && value != null) rows.push([T(label), value]); };
        switch (ev.kind) {
            case 'fin_expense': case 'fin_income': add('act_f_category', finLabel(p.category)); add('act_f_account', tr(`f_acc_${p.account}`, p.account)); add('act_f_date', ymdText(p.date)); add('act_f_receipt', T(p.receipt ? 'act_f_yes' : 'act_f_no')); break;
            case 'fin_goal': add('act_f_goal', p.name); add('act_f_saved', money(p.savedCents)); break;
            case 'inv_expense': add('act_f_category', invLabel(p.category)); add('act_f_purchased', ymdText(p.purchasedOn)); add('act_f_deadline', p.deadline ? ymdText(p.deadline) : T('act_f_no_limit')); break;
            case 'adv_request': add('act_f_paydate', ymdText(p.payDate)); add('act_f_cost', money(p.costCents)); break;
            case 'loan_request': add('act_f_ally', p.allyName); add('act_f_cuota', money(p.cuotaCents)); add('act_f_terms', p.terms); break;
            case 'opp_interest': add('act_f_offer', p.offerName); add('act_f_issuer', p.issuerName); break;
            case 'notes_item': add('act_f_nkind', tr(`act_nk_${p.nkind}`, '')); break;
            case 'cal_event': add('act_f_date', p.endDay && p.endDay !== p.day ? `${ymdText(p.day)} – ${ymdText(p.endDay)}` : ymdText(p.day)); add('act_f_time', p.time ? hmText(p.time) : ''); break;
            case 'note_appt_confirmed': case 'note_appt_cancelled': add('act_f_business', p.businessName); add('act_f_service', p.serviceName); add('act_f_when', [ymdText(p.date), hmText(p.time)].filter(Boolean).join(' · ')); break;
            default: if (ev.kind.startsWith('space_')) add('act_f_space', p.spaceName);
        }
        return rows;
    }

    // ---- las fechas de Mes y Semana, en la hora del aparato ----
    const pad = (n) => String(n).padStart(2, '0');
    const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const ymdDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
    const addDay = (s, n) => { const d = ymdDate(s); d.setDate(d.getDate() + n); return ymd(d); };
    const monday = (s) => addDay(s, -((ymdDate(s).getDay() + 6) % 7)); // la semana empieza en lunes
    const addMonth = (ym, n) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
    const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
    const todayYmd = () => ymd(new Date());
    const longDay = (s) => { const d = ymdDate(s); return d ? cap(d.toLocaleDateString(H.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })) : ''; };
    const monthTitle = (ym) => cap(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString(H.locale(), { month: 'long', year: 'numeric' }));
    const wdShort = (s) => cap(ymdDate(s).toLocaleDateString(H.locale(), { weekday: 'short' }).replace('.', ''));
    const monShort2 = (s) => ymdDate(s).toLocaleDateString(H.locale(), { month: 'short' }).replace('.', '');
    const weekTitle = (from, withYear) => { const to = addDay(from, 6); const a = ymdDate(from); const b = ymdDate(to); const y = withYear || a.getFullYear() !== b.getFullYear() || b.getFullYear() !== new Date().getFullYear() ? ` ${b.getFullYear()}` : ''; return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${monShort2(to)}${y}` : `${a.getDate()} ${monShort2(from)} – ${b.getDate()} ${monShort2(to)}${y}`; };
    const dayOf = (iso) => ymd(new Date(iso));
    const narrowWd = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(H.locale(), { weekday: 'narrow' }));
    const cnt = (n) => (n === 0 ? T('act_day_n0') : n === 1 ? T('act_day_n1') : T('act_day_n', { n }));
    // El número de semana ISO (la semana empieza en lunes y la semana 1 es la que trae el primer jueves de enero: 2026 tiene 53). `s` = un día cualquiera de la semana
    function isoWeek(s) {
        const d = ymdDate(s); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7)); // el jueves de esa semana
        const jan4 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
        return 1 + Math.round(((t - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
    }
    const YEAR_MIN = 2000; const YEAR_MAX = 2100; // los mismos límites que el servidor
    const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
    const monthName = (y, m, short) => cap(new Date(Number(y), m - 1, 1).toLocaleDateString(H.locale(), { month: short ? 'short' : 'long' }).replace('.', ''));
    // Fija el día que se mira y, con él, el mes y el año (así las cinco vistas siempre hablan del mismo momento)
    function setDay(day) { A.day = day; A.ym = day.slice(0, 7); A.yr = day.slice(0, 4); }

    // qué servicios tiene la persona activos (para que la hoja de filtros no le enseñe servicios que no usa; los que ya tienen historial sí salen)
    function svcActive(key) {
        const m = S.me || {}; const o = m.opportunities || {};
        switch (key) {
            case 'fin': return !!(m.finance && m.finance.visible);
            case 'inv': return !!(m.invoices && m.invoices.visible);
            case 'space': return !!(m.spaces && m.spaces.visible);
            case 'loan': return !!((o.advance && o.advance.visible) || (o.loan && o.loan.visible));
            case 'opp': return !!o.visible;
            case 'notes': return !!(m.notes && m.notes.visible);
            case 'cal': return !!(m.calendar && m.calendar.visible);
            case 'tips': return !!(m.tips && m.tips.visible);
            case 'mkt': return !!(m.mkt && m.mkt.visible);
            case 'conn': return !!(m.connect && m.connect.visible);
            case 'chk': return !!((m.chkp && m.chkp.visible) || (m.chkt && m.chkt.on));
            case 'trn': return !!(m.training && m.training.visible);
            default: return false;
        }
    }
    const cal = () => (H.cal ? H.cal() : null);
    const calOn = () => { const c = cal(); return !!(c && c.visible && c.visible() && c.openDay); };

    // ---- datos ----
    const MAX_PAGES = 12; // lo más que se pide de golpe cuando hay que filtrar aquí (12 × 100 tarjetas)
    function query(extra) {
        const q = new URLSearchParams(F.params(F.get('act')));
        for (const [k, v] of Object.entries(extra || {})) q.set(k, String(v));
        return q.toString();
    }
    // El número de la barra de abajo se puede sacar de la lista solo si la lista trae TODO lo por atender (sin filtros que lo recorten)
    const badgeOk = (f) => f.types.includes('sv') && f.types.includes('al') && !f.svcs.length && !f.st && !f.q && !f.mo;
    async function load() {
        const f = F.get('act'); const client = F.clientOnly(f);
        const url = `/activity?${query({ limit: client ? 100 : PAGE })}`;
        if (A.busy && A.inflight === url) return; // la misma lista ya viene en camino (por ejemplo, pintar la pantalla y entrar a la pestaña piden lo mismo)
        const seq = ++A.seq; A.error = ''; A.moreError = ''; A.more = false; A.busy = true; A.inflight = url;
        try {
            const out = await H.api('GET', url);
            if (seq !== A.seq) return;
            const wr = F.whenRange(f); const inWhen = (e) => (!wr.since || e.at >= wr.since) && (!wr.until || e.at < wr.until); // «Por atender» viene sin importar las fechas: se recorta al periodo elegido
            const attn = (out.attn || []).filter((e) => inWhen(e) && F.keep(e, f)); let items = (out.items || []).filter((e) => F.keep(e, f)); let next = out.next || null;
            // lo que el servidor no sabe filtrar (texto, monto, sin leer, terminado) se filtra aquí: se piden más páginas hasta juntar una pantalla
            for (let pages = 1; client && next && items.length < PAGE && pages < MAX_PAGES; pages += 1) {
                const more2 = await H.api('GET', `/activity?${query({ limit: 100, before: next })}`);
                if (seq !== A.seq) return;
                items = items.concat((more2.items || []).filter((e) => F.keep(e, f))); next = more2.next || null;
            }
            A.data = { attn, attnTotal: client ? attn.length : (Number(out.attnTotal) || attn.length), items, next };
            if (badgeOk(f)) A.badge = Number(out.attnTotal) || 0; // sin filtros que recorten, ese número ya es el de la barra de abajo
        } catch (e) {
            if (seq !== A.seq) return;
            if (H.fail(e, true)) return;
            A.error = e && e.code === 'OFFLINE' ? T('offline') : T('act_err');
        }
        A.busy = false; A.inflight = '';
        if (shown()) H.render();
    }
    async function more() {
        const d = A.data; const f = F.get('act');
        if (!d || !d.next || A.more) return;
        const seq = A.seq; A.more = true; A.moreError = ''; H.render();
        try {
            const client = F.clientOnly(f); let next = d.next; let added = 0;
            for (let pages = 0; next && (pages === 0 || (client && added < PAGE && pages < MAX_PAGES)); pages += 1) {
                const out = await H.api('GET', `/activity?${query({ limit: client ? 100 : PAGE, before: next })}`);
                if (seq !== A.seq) return;
                const have = new Set(d.items.map((x) => x.key));
                const fresh2 = (out.items || []).filter((x) => !have.has(x.key) && F.keep(x, f));
                d.items = d.items.concat(fresh2); added += fresh2.length; next = out.next || null;
            }
            d.next = next;
        } catch (e) {
            if (seq !== A.seq) return;
            if (H.fail(e, true)) return;
            A.moreError = e && e.code === 'OFFLINE' ? T('offline') : T('act_err_more');
        }
        A.more = false;
        if (shown()) H.render();
    }
    // Mes y Semana: todo lo del periodo (con los mismos filtros), por páginas de 100; lo por atender viene aparte y se recorta a las fechas
    function viewRange() { if (A.view === 'day') return { from: A.day, to: A.day }; if (A.view === 'month') { const gs = monday(`${A.ym}-01`); return { from: gs, to: addDay(gs, 41) }; } const ws = monday(A.day); return { from: ws, to: addDay(ws, 6) }; }
    async function loadRange() {
        const f = F.get('act'); const r = viewRange(); const key = `${A.view}|${r.from}|${r.to}`; const seq = ++A.rseq;
        A.range = { key, loading: true, items: [], byDay: {}, truncated: false, failed: false };
        if (A.view === 'day') loadSame();
        const lo = isoSec(ymdDate(r.from)); const hi = isoSec(ymdDate(addDay(r.to, 1))); const base = F.params(f, { noWhen: true });
        let items = []; let before = ''; let truncated = false; let failed = '';
        try {
            for (let pages = 0; pages < MAX_PAGES; pages += 1) {
                const q = new URLSearchParams({ ...base, since: lo, until: hi, limit: '100', group: 'day', tz: tzName() || 'UTC' }); if (before) q.set('before', before); // Día, Semana y Mes juntan lo que se repite DENTRO de cada día
                const out = await H.api('GET', `/activity?${q.toString()}`);
                if (seq !== A.rseq) return;
                if (pages === 0) items = items.concat(out.attn || []);
                items = items.concat(out.items || []);
                before = out.next || '';
                if (!before || base.attn) break;
                if (pages === MAX_PAGES - 1) truncated = true;
            }
        } catch (e) {
            if (seq !== A.rseq) return;
            if (H.fail(e, true)) return;
            failed = e && e.code === 'OFFLINE' ? T('offline') : T('act_err');
        }
        const seen = new Set(); const byDay = {};
        items = items.filter((e) => { if (seen.has(e.key) || e.at < lo || e.at >= hi || !F.keep(e, f)) return false; seen.add(e.key); return true; }).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
        items.forEach((e) => { const k = dayOf(e.at); (byDay[k] = byDay[k] || []).push(e); });
        A.range = { key, loading: false, items, byDay, truncated, failed: !!failed, error: failed };
        if (shown()) H.render();
    }
    // ---- Año y «Este día en otros años»: el servidor solo manda CUENTAS (por día y por tipo), nunca la lista completa ----
    // Lo que se manda: los tipos, los servicios y «Por atender» del filtro puesto (el resto del filtro no se puede contar así) y la zona horaria del aparato, para que cada cosa caiga en SU día
    function countQuery(extra) {
        const q = new URLSearchParams(F.params(F.get('act'), { noWhen: true }));
        for (const [k, v] of Object.entries(extra)) q.set(k, String(v));
        const z = tzName(); if (z) q.set('tz', z);
        return q.toString();
    }
    async function fetchYear(y) {
        const k = String(y);
        if (A.ydata[k]) return A.ydata[k];
        const out = await H.api('GET', `/activity/year?${countQuery({ y: k })}`);
        const data = { days: out.days && typeof out.days === 'object' ? out.days : {}, total: Number(out.total) || 0, first: out.first == null ? null : Number(out.first), last: out.last == null ? null : Number(out.last) };
        A.ydata[k] = data; return data;
    }
    async function loadYear() {
        if (!/^\d{4}$/.test(A.yr || '')) setDay(A.day || todayYmd());
        const seq = ++A.yseq; const wanted = [A.yr].concat(A.cmp ? [A.cmp] : []);
        A.yload = { loading: true, failed: false, error: '' };
        let failed = '';
        try { await Promise.all(wanted.map(fetchYear)); } catch (e) {
            if (seq !== A.yseq) return;
            if (H.fail(e, true)) return;
            failed = e && e.code === 'OFFLINE' ? T('offline') : T('act_err');
        }
        if (seq !== A.yseq) return;
        A.yload = { loading: false, failed: !!failed, error: failed };
        if (shown()) H.render();
    }
    // «Este día en otros años» (solo en la vista Día): el mismo mes y día de cada otro año con actividad
    async function loadSame() {
        const day = A.day; const seq = ++A.sseq;
        A.same = { day, loading: true, failed: false, hasOther: false, years: [] };
        try {
            const out = await H.api('GET', `/activity/sameday?${countQuery({ d: day })}`);
            if (seq !== A.sseq) return;
            A.same = { day, loading: false, failed: false, hasOther: !!out.hasOther, years: Array.isArray(out.years) ? out.years : [] };
        } catch (e) {
            if (seq !== A.sseq) return;
            if (H.fail(e, true)) return;
            A.same = { day, loading: false, failed: true, hasOther: false, years: [] };
        }
        if (shown() && A.view === 'day') H.render();
    }
    // Año: sus cuentas se piden al servidor (solo cuántas cosas hubo cada día y de qué tipo); cada entrada a la vista las vuelve a pedir
    const refresh = () => { if (A.view === 'year') { A.ydata = {}; A.yload = null; return loadYear(); } return A.view === 'list' ? load() : loadRange(); };
    function refilter() { A.data = null; A.range = null; A.ydata = {}; A.yload = null; A.same = null; A.error = ''; A.busy = false; A.stale = false; A.seq += 1; A.yseq += 1; A.sseq += 1; H.render(); refresh(); } // cambió un filtro: todo se pide de nuevo
    const viewKey = () => `av.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`;
    function enter() {
        A.screen = 'list'; A.sel = null;
        if (!A.viewLoaded) { const v = H.store.get(viewKey(), ''); A.view = VIEWS.includes(v) ? v : 'list'; A.viewLoaded = true; }
        if (A.jump) { A.view = 'month'; setDay(A.jump); A.jump = ''; A.range = null; } // el Calendario mandó a un día
        if (A.view !== 'list' && !A.day) setDay(todayYmd());
        if (A.view !== 'list' && !A.yr) A.yr = A.day.slice(0, 4);
        refresh();
    }
    // Desde el Calendario: «Ver todo en Actividad» abre este día en la vista Mes
    function openDay(day) { if (!ymdDate(day)) return; A.jump = day; press('tab', { tab: 'act' }); }
    // El número de «Por atender» de la barra de abajo: una llamada barata (solo cuentas), cada 20 segundos como mucho
    async function refreshBadge(force) {
        if (!visible()) return;
        const now = Date.now();
        if (!force && now - A.badgeAt < 20000) return;
        A.badgeAt = now;
        try {
            const out = await H.api('GET', '/activity/summary');
            const n = Number(out.attn) || 0;
            const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
            if (n !== A.badge) { A.badge = n; if (!S.modal && !typing) H.render(); }
        } catch (e) { H.fail(e, true); }
    }
    // «Instalaste la app» (2026-12-21): la primera vez que la app abre YA instalada en el celular se anota (una sola vez; el aparato lo recuerda y el servidor tampoco lo repite)
    function reportInstalled() {
        const installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
        if (!installed || !visible()) return;
        const key = `ai.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`;
        if (H.store.get(key, '')) return;
        H.api('POST', '/activity/installed', {}).then(() => H.store.set(key, '1')).catch(() => { /* sin señal: se intenta la próxima vez */ });
    }
    const afterMe = () => { refreshBadge(true); reportInstalled(); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshBadge(false); });

    // ---- descargar: se pide lo mismo que se ve (con los mismos filtros), de 100 en 100, y se arma el CSV aquí ----
    const csvCell = (value) => { let s = String(value == null ? '' : value).replace(/\r\n?|\n/g, ' '); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
    // Con Día, Semana, Mes o Año a la vista, Excel baja lo de ESE periodo (con los mismos filtros); en Lista, lo que diga el filtro «Cuándo»
    function periodBounds() {
        if (A.view === 'list' || !A.day) return null;
        let from = A.day; let to = A.day;
        if (A.view === 'year') { from = `${A.yr}-01-01`; to = `${A.yr}-12-31`; }
        else if (A.view === 'month') { from = `${A.ym}-01`; const d = ymdDate(from); to = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
        else if (A.view === 'week') { from = monday(A.day); to = addDay(from, 6); }
        return { lo: isoSec(ymdDate(from)), hi: isoSec(ymdDate(addDay(to, 1))) };
    }
    async function download() {
        if (A.dl) return;
        A.dl = true; H.render();
        const f = F.get('act'); const bounds = periodBounds();
        try {
            let rows = []; let before = '';
            for (let i = 0; i < DOWNLOAD_PAGES; i += 1) {
                const out = await H.api('GET', `/activity?${query({ limit: 100, group: 'none', ...(before ? { before } : {}), ...(bounds ? { since: bounds.lo, until: bounds.hi } : {}) })}`);
                if (i === 0) rows = rows.concat(out.attn || []);
                rows = rows.concat(out.items || []);
                before = out.next || '';
                if (!before || f.st === 'attn') break;
            }
            rows = rows.filter((e) => F.keep(e, f) && (!bounds || (e.at >= bounds.lo && e.at < bounds.hi)));
            if (!rows.length) { H.toast(T('act_dl_none')); }
            else {
                const lines = [T('act_csv_head').split(',').map(csvCell).join(',')];
                for (const ev of rows) {
                    const d = describe(ev);
                    lines.push([ymd(new Date(ev.at)), timeText(ev.at), ev.type ? T(`af_t_${ev.type}`) : '', catText(ev.cat), d.title, d.detail, ev.amountCents != null ? (ev.amountCents / 100).toFixed(2) : '', d.chip ? d.chip.text : ''].map(csvCell).join(','));
                }
                const blob = new Blob([`﻿${lines.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob); a.download = T('act_csv_file');
                document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                H.toast(T('act_dl_done'));
            }
        } catch (e) { if (!H.fail(e, true)) H.toast(T('act_dl_err')); }
        A.dl = false;
        if (shown()) H.render();
    }

    // ---- piezas ----
    const typeColor = (t) => F.COLOR[t] || '#9aa5b3';
    const tileIcon = (ev) => (ev.type === 'sv' ? ICON[ev.cat] || F.ICON.sv : F.ICON[ev.type] || ICON[ev.cat] || '');
    const tile = (ev, small) => `<span class="mi-act-tile${small ? ' sm' : ''}" data-t="${esc(ev.type || 'sv')}">${tileIcon(ev)}</span>`;
    const chipHtml = (chip) => (chip ? `<em class="mi-act-st ${esc(chip.tone)}">${esc(chip.text)}</em>` : '');
    // Actividad recurrente (2026-12-22): lo que se repite sale en UN renglón con contador. `ev.rec` = { n, first, occ (las horas de cada vez, la más nueva primero), more }; la tarjeta está en la fecha de su ÚLTIMA vez
    const recChip = (ev) => (ev.rec ? `<span class="mi-act-rec"><i aria-hidden="true">${ICON.repeat}</i>${esc(T('act_rec_n', { n: ev.rec.n }))}</span>` : '');
    const shortDay = (iso) => (valid(iso) ? new Date(iso).toLocaleDateString(H.locale(), new Date(iso).getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    const recLine = (ev) => (ev.rec ? `<span class="mi-act-recl">${recChip(ev)}${ev.rec.first && dayKey(ev.rec.first) !== dayKey(ev.at) ? `<span>${esc(T('act_rec_since', { date: shortDay(ev.rec.first) }))}</span>` : ''}</span>` : '');
    function card(ev, showDate) {
        const d = describe(ev);
        const thisYear = new Date().getFullYear();
        const when = valid(ev.at) ? new Date(ev.at) : null;
        const dt = when && showDate
            ? `<div class="mi-act-dt" aria-hidden="true"><span>${esc(monthShort(ev.at))}</span><b>${esc(when.getDate())}</b>${when.getFullYear() !== thisYear ? `<small>${esc(when.getFullYear())}</small>` : ''}</div>`
            : '<div class="mi-act-dt blank" aria-hidden="true"></div>';
        const go2 = d.btn && canGo(svcOf(ev)) ? `<button type="button" class="mi-act-go" data-act="act-go" data-key="${esc(ev.key)}">${esc(d.btn)}</button>` : '';
        return `<div class="mi-act-ev">${dt}<div class="mi-act-card${ev.attn ? ' attn' : ''}"><button type="button" class="mi-act-main" data-act="act-open" data-key="${esc(ev.key)}">${tile(ev)}<span class="mi-act-txt"><small>${esc(catText(ev.cat))} · ${esc(timeText(ev.at))}<span class="mi-sr"> · ${esc(fullDate(ev.at))}</span></small><strong>${esc(d.title)}</strong>${d.detail || d.chip ? `<span class="mi-act-det">${esc(d.detail)}${d.detail && d.chip ? ' · ' : ''}${chipHtml(d.chip)}</span>` : ''}${recLine(ev)}</span></button>${go2}</div></div>`;
    }
    function cards(list) {
        let last = '';
        return list.map((ev) => { const k = valid(ev.at) ? dayKey(ev.at) : ''; const show = k !== last; last = k; return card(ev, show); }).join('');
    }
    const isDefaultFilter = (f) => F.activeCount(f) === 0 && f.types.length === 5 && ['sv', 'al', 'ac', 'pe', 'ap'].every((k) => f.types.includes(k));
    function listBody() {
        const d = A.data; const f = F.get('act');
        if (d === null && !A.error) return `<p class="mi-muted" role="status">${esc(T('loading'))}</p>`;
        if (A.error && !d) return `<p class="mi-err" role="alert">${esc(A.error)}</p><button type="button" class="mi-btn block" data-act="act-reload">${esc(T('act_retry'))}</button>`;
        const filtered = !isDefaultFilter(f);
        let html = A.error ? `<p class="mi-err" role="alert">${esc(A.error)}</p>` : '';
        if (d.attn.length) html += `<h2 class="mi-act-sec">${esc(T('act_attn'))} <span class="mi-act-cnt">${esc(d.attnTotal)}</span></h2>${cards(d.attn)}`;
        if (f.st !== 'attn' && d.items.length) html += `<h2 class="mi-act-sec">${esc(T('act_past'))}</h2>${cards(d.items)}`;
        if (!d.attn.length && !d.items.length) {
            html += `<p class="mi-empty">${esc(f.st === 'attn' ? T('act_empty_attn') : (filtered ? T('act_empty_filter') : T('act_empty')))}</p>`;
            if (filtered) html += `<button type="button" class="mi-btn ghost block" data-act="act-clear-filters">${esc(T('act_clear_filters'))}</button>`;
        }
        if (A.moreError) html += `<p class="mi-err" role="alert">${esc(A.moreError)}</p>`;
        if (d.next && f.st !== 'attn') html += `<button type="button" class="mi-btn ghost block mi-act-more" data-act="act-more" ${A.more ? 'disabled' : ''}>${esc(A.more ? T('act_loading_more') : T('act_more'))}</button>`;
        return html;
    }
    // ---- Mes y Semana ----
    const viewSel = () => `<div class="mi-act-seg five" role="group" aria-label="${esc(T('act_view_aria'))}">${VIEWS.map((v) => `<button type="button" class="${A.view === v ? 'on' : ''}" data-act="act-view" data-value="${v}" aria-pressed="${A.view === v ? 'true' : 'false'}"><span>${esc(T(`act_v_${v}`))}</span></button>`).join('')}</div>`;
    // La barra del periodo: Día (el día), Semana (con su número), Mes y Año, cada una con sus flechas y «Hoy»
    function periodBar() {
        const v = A.view; let title = '';
        if (v === 'month') title = esc(monthTitle(A.ym));
        else if (v === 'day') title = esc(longDay(A.day));
        else if (v === 'year') title = esc(A.yr);
        else { const ws = monday(A.day); title = `<span class="mi-act-wkn">${esc(T('act_week_n', { n: isoWeek(ws) }))}</span><small>${esc(weekTitle(ws, true))}</small>`; }
        return `<div class="mi-act-pbar" role="group" aria-label="${esc(T('act_period_aria'))}"><button type="button" class="mi-icon-btn" data-act="act-prev" aria-label="${esc(T(`act_prev_${v}`))}">${ICON.back}</button><h1${v === 'week' ? ' class="wk"' : ''}>${title}</h1><button type="button" class="mi-icon-btn" data-act="act-next" aria-label="${esc(T(`act_next_${v}`))}"><span class="mi-act-flip">${ICON.back}</span></button><button type="button" class="mi-btn small ghost" data-act="act-today">${esc(T('act_today'))}</button></div>`;
    }
    function dayCard(byDay) {
        const day = A.day; const list = byDay[day] || [];
        const rows = list.map((ev) => { const d = describe(ev); return `<button type="button" class="mi-act-drow" style="--c:${esc(typeColor(ev.type))}" data-act="act-open" data-key="${esc(ev.key)}"><i class="rb" aria-hidden="true"></i><span><b>${esc(d.title)}</b><small>${esc(catText(ev.cat))} · ${esc(timeText(ev.at))}${d.detail ? ` · ${esc(d.detail)}` : ''}</small>${recChip(ev)}</span></button>`; }).join('');
        const open = calOn() ? `<button type="button" class="mi-btn small ghost block" data-act="act-open-cal" data-day="${esc(day)}">${esc(T('act_open_cal'))}</button>` : '';
        return `<section class="mi-card mi-act-dcard" aria-live="polite"><div class="mi-act-dh"><h2>${esc(longDay(day))}</h2><span class="mi-act-pill">${esc(cnt(list.length))}</span></div>${rows || `<p class="mi-muted" style="margin:0">${esc(T('act_day_empty'))}</p>`}${open}</section>`;
    }
    function rangeState() {
        const r = A.range;
        if (!r || r.loading) return `<p class="mi-muted" role="status">${esc(T('loading'))}</p>`;
        if (r.failed) return `<p class="mi-err" role="alert">${esc(r.error || T('act_err'))}</p><button type="button" class="mi-btn block" data-act="act-reload">${esc(T('act_retry'))}</button>`;
        return '';
    }
    function monthBody() {
        const st = rangeState(); if (st) return st;
        const r = A.range; const today = todayYmd(); const gs = monday(`${A.ym}-01`); const f = F.get('act');
        const head = `<span class="mi-act-wn head" aria-hidden="true">${esc(T('act_wk_col'))}</span>${narrowWd().map((w) => `<span class="mi-act-wd" aria-hidden="true">${esc(w)}</span>`).join('')}`;
        let cells = '';
        for (let i = 0; i < 42; i += 1) {
            if (i % 7 === 0) cells += `<span class="mi-act-wn"><span class="mi-sr">${esc(T('act_week_n', { n: isoWeek(addDay(gs, i)) }))}</span><span aria-hidden="true">${isoWeek(addDay(gs, i))}</span></span>`;
            const d = addDay(gs, i); const list = r.byDay[d] || []; const n = list.length; const out = d.slice(0, 7) !== A.ym;
            const types = F.TYPES.filter((k) => list.some((e) => e.type === k)).slice(0, 3);
            const dots = types.map((k) => `<i style="--c:${esc(typeColor(k))}"></i>`).join('');
            cells += `<button type="button" class="mi-act-cell${out ? ' out' : ''}${d === today ? ' today' : ''}${d === A.day ? ' sel' : ''}" data-act="act-day" data-day="${d}" aria-pressed="${d === A.day ? 'true' : 'false'}"${d === today ? ' aria-current="date"' : ''} aria-label="${esc(`${longDay(d)}: ${cnt(n)}`)}"><b>${Number(d.slice(8, 10))}</b><span class="mi-act-dots" aria-hidden="true">${dots}</span>${n > 3 ? `<s aria-hidden="true">${n}</s>` : ''}</button>`;
        }
        const legend = `<div class="mi-act-lg" aria-label="${esc(T('act_legend_aria'))}">${F.TYPES.map((k) => `<span class="${f.types.includes(k) ? '' : 'off'}"><i style="--c:${esc(typeColor(k))}"></i>${esc(F.typeName(k))}</span>`).join('')}</div>`;
        return `<div class="mi-act-grid wk" role="group" aria-label="${esc(T('act_grid_aria'))}">${head}${cells}</div>${legend}${dayCard(r.byDay)}${r.truncated ? `<p class="mi-muted">${esc(T('act_range_trunc'))}</p>` : ''}`;
    }
    function weekBody() {
        const st = rangeState(); if (st) return st;
        const r = A.range; const today = todayYmd(); const ws = monday(A.day);
        const rows = Array.from({ length: 7 }, (_, i) => {
            const d = addDay(ws, i); const list = r.byDay[d] || [];
            const chips = list.slice(0, 2).map((ev) => `<span class="mi-act-wch" style="--c:${esc(typeColor(ev.type))}">${esc(describe(ev).title)}${ev.rec ? ` ×${esc(ev.rec.n)}` : ''}</span>`).join('') + (list.length > 2 ? `<span class="mi-act-wmore">${esc(T('act_more_n', { n: list.length - 2 }))}</span>` : '');
            return `<button type="button" class="mi-act-wr${d === A.day ? ' sel' : ''}${d === today ? ' today' : ''}" data-act="act-day" data-day="${d}" aria-pressed="${d === A.day ? 'true' : 'false'}" aria-label="${esc(`${longDay(d)}: ${cnt(list.length)}`)}"><span class="mi-act-wl"><small>${esc(wdShort(d))}</small><b>${Number(d.slice(8, 10))}</b></span><span class="mi-act-wc">${chips}</span></button>`;
        }).join('');
        return `<div class="mi-act-wk" role="group" aria-label="${esc(T('act_week_aria'))}">${rows}</div>${dayCard(r.byDay)}${r.truncated ? `<p class="mi-muted">${esc(T('act_range_trunc'))}</p>` : ''}`;
    }
    // ---- Día: lo de ese día en orden de hora (la más temprana arriba) y, abajo, «Este día en otros años» ----
    function agendaRow(ev) {
        const d = describe(ev);
        return `<div class="mi-act-agr" role="listitem" style="--c:${esc(typeColor(ev.type))}"><span class="mi-act-agh">${esc(timeText(ev.at))}</span><i class="mi-act-agd" aria-hidden="true"></i><button type="button" class="mi-act-agc" data-act="act-open" data-key="${esc(ev.key)}">${tile(ev, true)}<span class="mi-act-agt"><small>${esc(catText(ev.cat))}</small><b>${esc(d.title)}</b>${d.detail || d.chip ? `<em>${esc(d.detail)}${d.detail && d.chip ? ' · ' : ''}${chipHtml(d.chip)}</em>` : ''}${recChip(ev)}</span></button></div>`;
    }
    const yearsAgo = (n) => (n > 0 ? (n === 1 ? T('act_oy_ago1') : T('act_oy_ago', { n })) : (n === -1 ? T('act_oy_ahead1') : T('act_oy_ahead', { n: -n })));
    function sameBlock() {
        const s2 = A.same; const head = `<h2>${ICON.cal}<span>${esc(T('act_oy_title'))}</span></h2>`;
        let body;
        if (!s2 || s2.day !== A.day || s2.loading) body = `<p class="mi-muted" role="status">${esc(T('loading'))}</p>`;
        else if (s2.failed) body = `<p class="mi-muted">${esc(T('act_oy_err'))}</p>`;
        else if (!s2.hasOther) body = `<p class="mi-muted">${esc(T('act_oy_first'))}</p>`;
        else if (!s2.years.length) body = `<p class="mi-muted">${esc(T('act_oy_empty'))}</p>`;
        else {
            const here = Number(A.day.slice(0, 4));
            body = s2.years.map((row) => {
                const target = `${row.y}${A.day.slice(4)}`; const items = Array.isArray(row.items) ? row.items : [];
                const lines = items.map((ev) => `<span class="mi-act-oyl">${esc(describe(ev).title)}</span>`).join('') + (row.n > items.length ? `<span class="mi-act-oyl more">${esc(T('act_more_n', { n: row.n - items.length }))}</span>` : '');
                return `<button type="button" class="mi-act-oyr" data-act="act-oy" data-day="${esc(target)}" aria-label="${esc(T('act_oy_row', { year: row.y, count: cnt(row.n) }))}"><span class="mi-act-oyy"><b>${esc(row.y)}</b><small>${esc(yearsAgo(here - row.y))}</small></span><span class="mi-act-oyt"><b>${esc(cnt(row.n))}</b>${lines}</span><span class="mi-act-oyc" aria-hidden="true">${ICON.next}</span></button>`;
            }).join('') + `<p class="mi-muted mi-act-oyh">${esc(T('act_oy_hint'))}</p>`;
        }
        return `<section class="mi-act-oy" aria-live="polite">${head}${body}</section>`;
    }
    function dayBody() {
        const st = rangeState(); if (st) return st;
        const r = A.range; const list = (r.byDay[A.day] || []).slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : (a.key < b.key ? -1 : 1)));
        const open = calOn() ? `<button type="button" class="mi-btn small ghost block" data-act="act-open-cal" data-day="${esc(A.day)}">${esc(T('act_open_cal'))}</button>` : '';
        const ag = list.length ? `<div class="mi-act-ag" role="list" aria-label="${esc(T('act_day_aria'))}">${list.map(agendaRow).join('')}</div>` : `<p class="mi-muted mi-act-agempty" role="status">${esc(T('act_day_empty'))}</p>`;
        return `${ag}${sameBlock()}${open}${r.truncated ? `<p class="mi-muted">${esc(T('act_range_trunc'))}</p>` : ''}`;
    }

    // ---- Año: los doce meses chiquitos con un puntito por día con algo; comparar con otro año ----
    const sumSlot = (slot) => Object.values(slot || {}).reduce((t2, n) => t2 + n, 0);
    const dominant = (slot) => { let best = ''; let top = 0; for (const k of F.TYPES) if ((slot[k] || 0) > top) { top = slot[k]; best = k; } return best; };
    function monthTotals(data) {
        const out = Array(12).fill(0);
        for (const [d, slot] of Object.entries(data.days)) { const m = Number(d.slice(5, 7)); if (m >= 1 && m <= 12) out[m - 1] += sumSlot(slot); }
        return out;
    }
    // Los años con los que se puede comparar el que se mira: del primero al último año con actividad, el más cercano primero
    function cmpYears() {
        const d = A.ydata[A.yr]; if (!d || d.first == null || d.last == null || Number.isNaN(d.first) || Number.isNaN(d.last)) return [];
        const cur = Number(A.yr); const out = [];
        for (let y = d.first; y <= d.last; y += 1) if (y !== cur && y >= YEAR_MIN && y <= YEAR_MAX) out.push(y);
        return out.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur) || b - a).slice(0, 12).map(String);
    }
    function miniMonth(y, m, days, today) {
        const first = new Date(Number(y), m - 1, 1); const lead = (first.getDay() + 6) % 7; const n = new Date(Number(y), m, 0).getDate();
        let cells = '<i class="mi-act-yd e"></i>'.repeat(lead); let withSomething = 0;
        for (let dd = 1; dd <= n; dd += 1) {
            const key = `${y}-${pad(m)}-${pad(dd)}`; const t = days[key] ? dominant(days[key]) : '';
            if (t) withSomething += 1;
            cells += `<i class="mi-act-yd${t ? '' : ' z'}${key > today ? ' f' : ''}${key === today ? ' t' : ''}"${t ? ` style="--c:${esc(typeColor(t))}"` : ''}></i>`;
        }
        const name = monthName(y, m); const txt = withSomething === 0 ? T('act_ym_0') : withSomething === 1 ? T('act_ym_n1') : T('act_ym_n', { n: withSomething });
        const cur = `${y}-${pad(m)}` === today.slice(0, 7);
        return `<button type="button" class="mi-act-ym${cur ? ' cur' : ''}" data-act="act-ym" data-ym="${y}-${pad(m)}" aria-label="${esc(`${name} ${y}: ${txt}`)}"><b>${esc(name)}</b><span class="mi-act-ymd" aria-hidden="true">${cells}</span><small>${esc(txt)}</small></button>`;
    }
    function compareBody(a, b) {
        const ma = monthTotals(a); const mb = monthTotals(b); const max = Math.max(1, ...ma, ...mb); const ya = A.yr; const yb = A.cmp; const thisYear = String(new Date().getFullYear());
        const w = (n) => (n > 0 ? Math.max(2, Math.round((n / max) * 100)) : 0);
        const rows = ma.map((na, i) => {
            const nb = mb[i]; const mn = monthName(ya, i + 1, true);
            return `<div class="mi-act-cmr" role="listitem" aria-label="${esc(T('act_cmp_row', { month: monthName(ya, i + 1), a: na, y1: ya, b: nb, y2: yb }))}"><span class="m" aria-hidden="true">${esc(mn)}</span><span class="bars" aria-hidden="true"><i class="bar a" style="width:${w(na)}%"></i><i class="bar b" style="width:${w(nb)}%"></i></span><span class="n" aria-hidden="true"><b>${na}</b><s>${nb}</s></span></div>`;
        }).join('');
        const half = ya === thisYear || yb === thisYear ? `<p class="mi-muted mi-act-ynote">${esc(T('act_cmp_half', { y: thisYear }))}</p>` : '';
        return `<div class="mi-act-sum"><div class="a"><small>${esc(T('act_cmp_sum', { y: ya }))}</small><b>${a.total}</b></div><div class="b"><small>${esc(T('act_cmp_sum', { y: yb }))}</small><b>${b.total}</b></div></div><div class="mi-act-cmpl"><span><i class="sw a"></i>${esc(ya)}</span><span><i class="sw b"></i>${esc(yb)}</span></div>${half}<div class="mi-act-cm" role="list" aria-label="${esc(T('act_cmp_aria'))}">${rows}</div>`;
    }
    function yearBody() {
        const L = A.yload; const d = A.ydata[A.yr]; const wantCmp = A.cmp && A.ydata[A.cmp];
        if (!L || L.loading || (!d && !L.failed)) return `<p class="mi-muted" role="status">${esc(T('loading'))}</p>`;
        if (L.failed || !d) return `<p class="mi-err" role="alert">${esc(L.error || T('act_err'))}</p><button type="button" class="mi-btn block" data-act="act-reload">${esc(T('act_retry'))}</button>`;
        const f = F.get('act'); const years = cmpYears(); const today = todayYmd();
        const note = f.q || f.mo || f.st === 'unread' || f.st === 'done' ? `<p class="mi-muted mi-act-ynote">${esc(T('act_year_note'))}</p>` : '';
        const cmpBar = A.cmp
            ? `<div class="mi-act-cmpb"><button type="button" class="mi-actf-pill on" data-act="act-cmp" aria-expanded="${A.pick ? 'true' : 'false'}">${ICON.layers}<span>${esc(T('act_cmp_with', { y: A.cmp }))}</span><span class="mi-act-caret">${ICON.down}</span></button><button type="button" class="mi-actf-pill" data-act="act-cmp-off">${F.ICON.x}<span>${esc(T('act_cmp_off'))}</span></button></div>`
            : `<div class="mi-act-cmpb"><button type="button" class="mi-actf-pill" data-act="act-cmp" aria-expanded="${A.pick ? 'true' : 'false'}" ${years.length ? '' : 'disabled'}>${ICON.layers}<span>${esc(T('act_cmp_btn'))}</span><span class="mi-act-caret">${ICON.down}</span></button></div>${years.length ? '' : `<p class="mi-muted mi-act-ynote">${esc(T('act_cmp_none'))}</p>`}`;
        const picker = A.pick && years.length ? `<div class="mi-act-ypick" role="group" aria-label="${esc(T('act_cmp_pick'))}"><span class="mi-actf-h">${esc(T('act_cmp_pick'))}</span><div class="mi-act-opts">${years.map((y) => `<button type="button" class="mi-act-opt${y === A.cmp ? ' sel' : ''}" data-act="act-cmp-year" data-year="${esc(y)}" aria-pressed="${y === A.cmp ? 'true' : 'false'}">${esc(y)}</button>`).join('')}</div></div>` : '';
        if (wantCmp) return `${cmpBar}${picker}${note}${compareBody(d, wantCmp)}`;
        const grid = `<section class="mi-act-yr" role="group" aria-label="${esc(T('act_year_aria'))}">${Array.from({ length: 12 }, (_, i) => miniMonth(A.yr, i + 1, d.days, today)).join('')}</section>`;
        const legend = `<div class="mi-act-lg" aria-label="${esc(T('act_legend_aria'))}">${F.TYPES.map((k) => `<span class="${f.types.includes(k) ? '' : 'off'}"><i style="--c:${esc(typeColor(k))}"></i>${esc(F.typeName(k))}</span>`).join('')}</div>`;
        return `${cmpBar}${picker}${note}<p class="mi-act-ytot">${esc(cap(T('act_year_total', { n: cnt(d.total), y: A.yr })))}</p>${grid}${legend}<p class="mi-muted mi-act-ynote">${esc(T('act_year_dot'))}</p>${d.total === 0 ? `<p class="mi-muted">${esc(T('act_year_empty'))}</p>` : ''}`;
    }
    function listView() {
        if (A.stale && !A.busy) { A.stale = false; setTimeout(refresh, 0); }
        if (A.view === 'list') { if (A.data === null && !A.busy && !A.error) { A.busy = true; setTimeout(load, 0); } } // por si la pantalla se pinta antes de que alguien llame a enter()
        else if (A.view === 'year') { if (!A.day) setDay(todayYmd()); if (!A.yload) setTimeout(() => { if (!A.yload) loadYear(); }, 0); }
        else if (!A.range) { if (!A.day) setDay(todayYmd()); setTimeout(() => { if (!A.range) loadRange(); }, 0); }
        const body = A.view === 'list' ? listBody() : A.view === 'day' ? dayBody() : A.view === 'year' ? yearBody() : A.view === 'month' ? monthBody() : weekBody();
        return `<main class="mi-main mi-act">${viewSel()}${A.view === 'list' ? '' : periodBar()}${F.typeRow('act')}${F.toolsRow('act', true, A.dl)}${body}</main>`;
    }
    function detailView() {
        const ev = A.sel; const d = describe(ev);
        const tl = timeline(ev); const rows = facts(ev);
        const goBtn = canGo(svcOf(ev)) && T(`act_go_${svcOf(ev)}`) !== `act_go_${svcOf(ev)}` ? `<button type="button" class="mi-btn block" data-act="act-go" data-key="${esc(ev.key)}">${esc(T(`act_go_${svcOf(ev)}`))}</button>` : '';
        const tlHtml = tl ? `<ol class="mi-act-tl">${tl.map((s) => `<li class="mi-act-step ${esc(s.state)}"><i aria-hidden="true">${s.state === 'done' ? ICON.check : ''}</i><div><b>${esc(s.label)}</b><small>${esc(s.state === 'pending' ? T('act_pending') : (s.at ? `${fullDate(s.at)} · ${timeText(s.at)}` : ''))}</small></div></li>`).join('')}</ol>` : '';
        const occHtml = ev.rec ? `<section class="mi-card mi-act-facts mi-act-occ"><h2>${esc(T('act_rec_each', { n: ev.rec.n }))}</h2><ol>${ev.rec.occ.map((at) => `<li><b>${esc(fullDate(at))}</b><span>${esc(timeText(at))}</span></li>`).join('')}</ol>${ev.rec.more > 0 ? `<p class="mi-muted">${esc(T('act_rec_more', { n: ev.rec.more }))}</p>` : ''}<p class="mi-muted">${esc(T('act_rec_hint'))}</p><button type="button" class="mi-btn ghost block" data-act="act-rec-open">${esc(T('act_rec_change'))}</button></section>` : '';
        const factsHtml = rows.length ? `<section class="mi-card mi-act-facts"><h2>${esc(T('act_facts'))}</h2><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : '';
        return `<main class="mi-main mi-act mi-act-detail"><div class="mi-act-back"><button type="button" class="mi-act-backbtn" data-act="act-back" aria-label="${esc(T('act_back'))}">${ICON.back}</button><h1>${esc(T('act_detail'))}</h1></div>
            <div class="mi-act-hero">${tile(ev)}<div><small>${esc(catText(ev.cat))} · ${ev.rec ? `${esc(T('act_rec_last'))}: ` : ''}${esc(fullDate(ev.at))}, ${esc(timeText(ev.at))}</small><strong>${esc(d.title)}</strong>${ev.rec ? recLine(ev) : ''}${ev.amountCents != null ? `<span class="mi-act-amt">${esc(money(ev.amountCents, (ev.params || {}).currency))}</span>` : ''}${d.chip ? `<span class="mi-act-det">${chipHtml(d.chip)}</span>` : ''}${!ev.amountCents && d.detail ? `<span class="mi-act-det">${esc(d.detail)}</span>` : ''}</div></div>
            ${tlHtml}${occHtml}${factsHtml}${goBtn}<p class="mi-act-private">${esc(T('act_private'))}</p></main>`;
    }
    const view = () => (A.screen === 'detail' && A.sel ? detailView() : listView());

    // Lo que el Calendario necesita de aquí: cómo se dice cada fila de la capa «Actividad» (la misma frase que en esta pestaña, sin montos) y de dónde viene
    function describeCal(it) {
        const ev = { kind: it.evKind, cat: it.cat, type: it.type, svc: it.svc, params: it.params || {}, status: it.astatus || '', attn: !!it.attn, at: '', key: it.key };
        const d = describe(ev);
        return { title: d.title, detail: d.detail, chip: d.chip, src: catText(it.cat), typeName: it.type ? T(`af_t_${it.type}`) : '' };
    }

    // ---- acciones ----
    const findEv = (key) => { const d = A.data; const r = A.range; return (d ? (d.attn.find((x) => x.key === key) || d.items.find((x) => x.key === key)) : null) || (r && r.items ? r.items.find((x) => x.key === key) : null) || null; };
    function setView(v) {
        if (!VIEWS.includes(v) || A.view === v) return;
        A.view = v; H.store.set(viewKey(), v); A.range = null; A.same = null; A.yload = null; A.pick = false;
        if (v !== 'list') setDay(A.day || todayYmd());
        H.render(); refresh();
        const b = document.querySelector(`[data-act="act-view"][data-value="${v}"]`); if (b) b.focus();
    }
    function moveTo(day) { setDay(day); A.range = null; A.same = null; H.render(); loadRange(); }
    // Año: cambia de año (el día que se mira pasa a hoy si es este año, y si no al 1 de enero) y vuelve a pedir sus cuentas
    function goYear(n) {
        if (!(n >= YEAR_MIN && n <= YEAR_MAX)) return;
        setDay(n === new Date().getFullYear() ? todayYmd() : `${n}-01-01`);
        if (A.cmp === A.yr) A.cmp = ''; // no se compara un año contra sí mismo
        A.yload = null; A.pick = false; H.render(); loadYear();
    }
    function click(a, b) {
        const act = typeof a === 'string' ? a : (a && a.dataset ? a.dataset.act : '');
        const el = typeof a === 'string' ? b : a;
        const val = el && el.dataset ? el.dataset.value : '';
        if (F.click(act, el)) return;
        if (R && R.click(act, el)) return;
        switch (act) {
            case 'act-view': setView(val); break;
            case 'act-prev': case 'act-next': {
                const k = act === 'act-prev' ? -1 : 1;
                if (A.view === 'year') goYear(Number(A.yr) + k);
                else if (A.view === 'day') moveTo(addDay(A.day, k));
                else if (A.view === 'month') { const ym = addMonth(A.ym, k); moveTo(ym === todayYmd().slice(0, 7) ? todayYmd() : `${ym}-01`); } else moveTo(addDay(A.day, k * 7));
                break;
            }
            case 'act-today': if (A.view === 'year') goYear(new Date().getFullYear()); else moveTo(todayYmd()); break;
            case 'act-day': { const d = el.dataset.day; if (!ymdDate(d)) break; if (A.view === 'month' && d.slice(0, 7) !== A.ym) { moveTo(d); break; } setDay(d); H.render(); break; }
            case 'act-cmp': A.pick = !A.pick; H.render(); break;
            case 'act-cmp-year': { const y = el.dataset.year; if (!/^\d{4}$/.test(y || '') || y === A.yr) break; A.cmp = y; A.pick = false; A.yload = null; H.render(); loadYear(); break; }
            case 'act-cmp-off': A.cmp = ''; A.pick = false; H.render(); break;
            case 'act-ym': { // un mes de la vista Año: se abre en la vista Mes
                const ym = el.dataset.ym; if (!/^\d{4}-\d{2}$/.test(ym || '')) break;
                A.view = 'month'; H.store.set(viewKey(), 'month'); A.range = null; A.yload = null; A.pick = false; setDay(ym === todayYmd().slice(0, 7) ? todayYmd() : `${ym}-01`);
                H.render(); loadRange(); window.scrollTo(0, 0); break;
            }
            case 'act-oy': { const d = el.dataset.day; if (!ymdDate(d)) break; moveTo(d); window.scrollTo(0, 0); break; } // un año de «Este día en otros años»: ese mismo día en ese año
            case 'act-open-cal': { const c = cal(); if (c && c.openDay) c.openDay(el.dataset.day); break; }
            case 'act-clear-filters': F.set('act', {}); refilter(); break;
            case 'act-more': more(); break;
            case 'act-reload': A.data = null; A.range = null; A.error = ''; H.render(); refresh(); break;
            case 'act-open': { const ev = findEv(el.dataset.key); if (ev) { A.scrollY = window.scrollY; A.sel = ev; A.screen = 'detail'; H.render(); window.scrollTo(0, 0); } break; }
            case 'act-back': { A.screen = 'list'; A.sel = null; H.render(); window.scrollTo(0, A.scrollY || 0); break; }
            case 'act-go': { const ev = findEv(el.dataset.key) || A.sel; if (ev) go(ev.cat === 'note' ? { service: 'note' } : ev.target); break; }
            case 'act-download': download(); break;
            case 'act-rec-open': if (H.openMe) H.openMe('me-pf-rec'); break; // el detalle de una tarjeta juntada lleva a donde se elige qué se junta
            default: break;
        }
    }
    const submit = (form) => F.submit(form);
    const input = (event) => F.input(event);
    const change = (event) => (R && R.change(event)) || F.change(event);
    // Teclado: Tab no se sale de la hoja de filtros mientras está abierta
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab' || !S.modal || S.modal.type !== 'act-sheet') return;
        const sheet = document.querySelector('.mi-actf-sheet'); if (!sheet) return;
        const items = [...sheet.querySelectorAll('button:not([disabled]), input:not([disabled])')]; if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!sheet.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    return { visible, view, enter, badge, click, submit, input, change, afterMe, reset, rec: !!R, recView: () => (R ? R.view() : ''), recEnter: () => { if (R) R.enter(); }, modal: F.modal, openDay, describeCal, typeColor, filters: F };
};
})();
