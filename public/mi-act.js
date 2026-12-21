// ---------------------------------------------------------------------------
// «Mi cartera» · ACTIVIDAD (Daniel, 2026-12-14), dentro de la página /mi: el historial de TODO lo que le pasa a la persona, como la pestaña «Actividad» de Uber. Este archivo NO hace nada al cargarse: solo define window.MiActivity, y mi-app.js
// lo arma con lo que necesita (su estado, sus textos, el acceso a la API y el pintado), igual que mi-fin.js o mi-learn.js. Las rutas están en endActivityRoutes.js (/api/public/mi/activity*).
//   · Arriba dos filtros: «Categoría» (hoja con las categorías de los servicios que la persona tiene activos o que ya tienen historial, y cuántas tarjetas tiene cada una; una o varias) y «Opciones» (solo lo por atender, periodo: este mes / 3 meses / todo, y descargar).
//   · «Por atender» (con su número) arriba y «Anteriores» abajo, agrupadas por día; 30 tarjetas y «Mostrar más». Cada tarjeta: ícono del servicio, categoría · hora, qué pasó, detalle, estado y un botón que lleva al servicio.
//   · Tocar una tarjeta abre su historia (solicitado → en revisión → resultado) y un botón «Ir a …». Solo la persona ve su actividad: los negocios no.
//   · El servidor manda CÓDIGOS y datos (kind, status, params); aquí se vuelven frases en el idioma de la pantalla. Las fechas llegan en UTC y se muestran en la hora del aparato. Nada de montos en los avisos.
//   · Descargar: se junta lo que ya trae el servidor, página por página, y se arma un CSV para Excel (con BOM y sin fórmulas ejecutables) aquí mismo.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Para ir a un servicio no toca el estado de mi-app.js: «hace clic» con las mismas acciones (data-act) que ya usan sus botones.
// Lo que mi-app.js llama: visible(), view(), enter(), badge() (el número de «Por atender»), click(act, el), submit(), input(), change(), afterMe(), reset().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const CATS = ['fin', 'inv', 'adv', 'loan', 'opp', 'space', 'biz', 'learn', 'acct', 'note']; // «dates» (Fechas especiales) ya no está: eso es de Novedades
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
    acct: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),
    dates: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
    note: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
    all: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
    down: svg('<path d="M6 9l6 6 6-6"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
};
const FINAL = { adv_request: ['deducted', 'rejected', 'cancelled'], loan_request: ['paid', 'rejected', 'cancelled'], opp_interest: ['invested', 'declined', 'withdrawn'], inv_expense: ['invoiced', 'no_invoice'], inv_mail: ['stopped'] };
const PAGE = 30; const DOWNLOAD_PAGES = 50; // hasta 5,000 tarjetas por descarga

const TXT = {
    es: {
        act_cat: 'Categoría', act_opts: 'Opciones', act_attn: 'Por atender', act_past: 'Anteriores', act_more: 'Mostrar más', act_loading_more: 'Cargando…', act_retry: 'Reintentar',
        act_err: 'No se pudo cargar tu actividad. Revisa tu conexión.', act_err_more: 'No se pudieron cargar más. Inténtalo otra vez.',
        act_empty: 'Todavía no hay actividad. Cuando uses la app, aquí verás lo que haces y lo que te pasa, por fecha.', act_empty_filter: 'No hay actividad con estos filtros.', act_empty_attn: 'Todo al día: no tienes nada por atender.', act_clear_filters: 'Quitar los filtros',
        act_sheet_cat: 'Categoría', act_all: 'Todo', act_clear: 'Limpiar', act_close: 'Cerrar', act_see: 'Ver {n} resultados', act_see1: 'Ver 1 resultado', act_see0: 'Ver resultados',
        act_sheet_opts: 'Opciones', act_only_attn: 'Solo lo por atender', act_only_attn_hint: 'Lo que tiene plazo o está sin leer.', act_period: 'Periodo', act_p_month: 'Este mes', act_p_3m: '3 meses', act_p_all: 'Todo', act_done: 'Listo',
        act_download: 'Descargar a Excel', act_dl_busy: 'Preparando…', act_dl_done: 'Descarga lista.', act_dl_err: 'No se pudo preparar la descarga. Inténtalo otra vez.', act_dl_none: 'No hay nada que descargar con estos filtros.',
        act_csv_head: 'Fecha,Hora,Categoría,Qué pasó,Detalle,Monto,Estado', act_csv_file: 'mi-actividad.csv',
        act_c_fin: 'Finanzas', act_c_inv: 'Facturas', act_c_adv: 'Adelantos', act_c_loan: 'Préstamos', act_c_opp: 'Oportunidades', act_c_space: 'Espacios', act_c_biz: 'Negocios', act_c_learn: 'Aprender', act_c_acct: 'Mi cuenta', act_c_dates: 'Fechas especiales', act_c_note: 'Avisos',
        act_b_see: 'Ver', act_b_read: 'Leer', act_b_invoice: 'Pedir factura', act_b_space: 'Ver el espacio',
        act_go_fin: 'Ir a Finanzas', act_go_inv: 'Ir a Facturas', act_go_adv: 'Ir a Adelanto de quincena', act_go_loan: 'Ir a Préstamos', act_go_opp: 'Ir a Oportunidades', act_go_space: 'Ir a Espacios', act_go_biz: 'Ir a Servicios', act_go_learn: 'Ir a Aprender', act_go_note: 'Ver mis avisos', act_go_acct: 'Ir a Cuenta',
        act_detail: 'Detalle', act_private: 'Solo tú ves tu actividad. Los negocios no la ven.', act_back: 'Volver', act_facts: 'Datos',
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
        act_f_category: 'Categoría', act_f_account: 'Cuenta', act_f_date: 'Fecha', act_f_receipt: 'Con ticket', act_f_yes: 'Sí', act_f_no: 'No', act_f_purchased: 'Fecha de la compra', act_f_deadline: 'Fecha límite', act_f_no_limit: 'Sin límite', act_f_paydate: 'Fecha de pago', act_f_cost: 'Costo',
        act_f_ally: 'Aliado', act_f_cuota: 'Cada pago', act_f_terms: 'Pagos', act_f_offer: 'Oferta', act_f_issuer: 'La ofrece', act_f_goal: 'Meta', act_f_saved: 'Ahorrado', act_f_space: 'Espacio', act_f_business: 'Negocio', act_f_service: 'Servicio', act_f_when: 'Cuándo',
    },
    en: {
        act_cat: 'Category', act_opts: 'Options', act_attn: 'To do', act_past: 'Earlier', act_more: 'Show more', act_loading_more: 'Loading…', act_retry: 'Try again',
        act_err: 'Could not load your activity. Check your connection.', act_err_more: 'Could not load more. Try again.',
        act_empty: 'No activity yet. When you use the app, you will see what you do and what happens to you here, by date.', act_empty_filter: 'No activity with these filters.', act_empty_attn: 'All caught up: nothing needs your attention.', act_clear_filters: 'Clear filters',
        act_sheet_cat: 'Category', act_all: 'All', act_clear: 'Clear', act_close: 'Close', act_see: 'See {n} results', act_see1: 'See 1 result', act_see0: 'See results',
        act_sheet_opts: 'Options', act_only_attn: 'Only what needs attention', act_only_attn_hint: 'What has a deadline or is unread.', act_period: 'Period', act_p_month: 'This month', act_p_3m: '3 months', act_p_all: 'All', act_done: 'Done',
        act_download: 'Download to Excel', act_dl_busy: 'Preparing…', act_dl_done: 'Download ready.', act_dl_err: 'Could not prepare the download. Try again.', act_dl_none: 'There is nothing to download with these filters.',
        act_csv_head: 'Date,Time,Category,What happened,Details,Amount,Status', act_csv_file: 'my-activity.csv',
        act_c_fin: 'Finances', act_c_inv: 'Invoices', act_c_adv: 'Advances', act_c_loan: 'Loans', act_c_opp: 'Opportunities', act_c_space: 'Spaces', act_c_biz: 'Businesses', act_c_learn: 'Learn', act_c_acct: 'My account', act_c_dates: 'Special dates', act_c_note: 'Notices',
        act_b_see: 'View', act_b_read: 'Read', act_b_invoice: 'Request invoice', act_b_space: 'View the space',
        act_go_fin: 'Go to Finances', act_go_inv: 'Go to Invoices', act_go_adv: 'Go to Payday advance', act_go_loan: 'Go to Loans', act_go_opp: 'Go to Opportunities', act_go_space: 'Go to Spaces', act_go_biz: 'Go to Services', act_go_learn: 'Go to Learn', act_go_note: 'See my notices', act_go_acct: 'Go to Account',
        act_detail: 'Details', act_private: 'Only you see your activity. Businesses do not.', act_back: 'Back', act_facts: 'Information',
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
        act_f_category: 'Category', act_f_account: 'Account', act_f_date: 'Date', act_f_receipt: 'With receipt', act_f_yes: 'Yes', act_f_no: 'No', act_f_purchased: 'Purchase date', act_f_deadline: 'Deadline', act_f_no_limit: 'No limit', act_f_paydate: 'Pay date', act_f_cost: 'Cost',
        act_f_ally: 'Lender', act_f_cuota: 'Each payment', act_f_terms: 'Payments', act_f_offer: 'Offer', act_f_issuer: 'Offered by', act_f_goal: 'Goal', act_f_saved: 'Saved', act_f_space: 'Space', act_f_business: 'Business', act_f_service: 'Service', act_f_when: 'When',
    },
};

window.MiActivity = function MiActivity(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ screen: 'list', cats: [], onlyAttn: false, period: 'all', data: null, error: '', busy: false, more: false, moreError: '', sheet: null, draft: null, sum: null, sumSeq: 0, sel: null, seq: 0, dl: false, badge: 0, badgeAt: 0 });
    let A = fresh();
    const visible = () => !!(S.token && S.me && !S.me.mustChange);
    const shown = () => !!document.querySelector('.mi-act'); // mi vista está en pantalla (así un dato que llega tarde no repinta otra pantalla)
    // El número de «Por atender» de la barra de abajo. Cada vez que la barra se pinta se vuelve a preguntar (como mucho cada 20 segundos), así un cambio en Cuenta › Notificaciones se nota sin recargar
    const badge = () => { if (!visible()) return 0; refreshBadge(false); return A.badge; };
    const tr = (key, fallback) => { const v = T(key); return v === key ? fallback : v; };
    function reset() { A = fresh(); }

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
            case 'lock_settings': title = T('act_k_lock_settings'); bits.push(T('act_d_lock_settings', { idle: p.idle > 0 ? minText(p.idle) : T('act_d_lock_off'), again: minText(p.again) })); break;
            case 'sessions_closed': title = T('act_k_sessions_closed'); bits.push(p.n > 0 ? T('act_d_sessions_n', { n: p.n }) : T('act_d_sessions_closed')); break;
            case 'support_sent': case 'support_reply': case 'support_resolved': case 'support_reopened': case 'push_on': case 'push_off': case 'push_prefs': case 'account_created': case 'pin_set': case 'pin_changed': case 'pin_reset_code': case 'pin_reset_support': case 'photo_set': case 'photo_removed': case 'photo_deleted': case 'icon_set': case 'icon_removed': case 'phone_verified':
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
                else title = ev.kind;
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
            case 'note_appt_confirmed': case 'note_appt_cancelled': add('act_f_business', p.businessName); add('act_f_service', p.serviceName); add('act_f_when', [ymdText(p.date), hmText(p.time)].filter(Boolean).join(' · ')); break;
            default: if (ev.kind.startsWith('space_')) add('act_f_space', p.spaceName);
        }
        return rows;
    }

    // ---- datos ----
    function query(extra) {
        const q = new URLSearchParams();
        if (A.cats.length) q.set('cat', A.cats.join(','));
        if (A.period !== 'all') { q.set('period', A.period); q.set('since', sinceOf(A.period)); }
        if (A.onlyAttn) q.set('attn', '1');
        for (const [k, v] of Object.entries(extra || {})) q.set(k, String(v));
        return q.toString();
    }
    async function load() {
        const url = `/activity?${query({ limit: PAGE })}`;
        if (A.busy && A.inflight === url) return; // la misma lista ya viene en camino (por ejemplo, pintar la pantalla y entrar a la pestaña piden lo mismo)
        const seq = ++A.seq; A.error = ''; A.moreError = ''; A.more = false; A.busy = true; A.inflight = url;
        try {
            const out = await H.api('GET', url);
            if (seq !== A.seq) return;
            A.data = { attn: out.attn || [], attnTotal: Number(out.attnTotal) || 0, items: out.items || [], next: out.next || null };
            if (!A.cats.length) A.badge = A.data.attnTotal; // sin filtro de categoría, ese número ya es el de la barra de abajo
        } catch (e) {
            if (seq !== A.seq) return;
            if (H.fail(e, true)) return;
            A.error = e && e.code === 'OFFLINE' ? T('offline') : T('act_err');
        }
        A.busy = false; A.inflight = '';
        if (shown()) H.render();
    }
    async function more() {
        const d = A.data;
        if (!d || !d.next || A.more) return;
        const seq = A.seq; A.more = true; A.moreError = ''; H.render();
        try {
            const out = await H.api('GET', `/activity?${query({ limit: PAGE, before: d.next })}`);
            if (seq !== A.seq) return;
            const have = new Set(d.items.map((x) => x.key));
            d.items = d.items.concat((out.items || []).filter((x) => !have.has(x.key)));
            d.next = out.next || null;
        } catch (e) {
            if (seq !== A.seq) return;
            if (H.fail(e, true)) return;
            A.moreError = e && e.code === 'OFFLINE' ? T('offline') : T('act_err_more');
        }
        A.more = false;
        if (shown()) H.render();
    }
    function enter() { A.screen = 'list'; A.sheet = null; A.sel = null; load(); }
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
    const afterMe = () => { refreshBadge(true); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshBadge(false); });
    // Teclado: Escape cierra la hoja y Tab no se sale de ella; al abrir el foco entra a la hoja y al cerrar vuelve al botón que la abrió
    const focusSoon = (selector) => setTimeout(() => { const el = document.querySelector(selector); if (el) el.focus(); }, 30);
    function renderKeep() { // repinta sin perder el botón que tenía el foco (las hojas se pintan de nuevo en cada cambio)
        const a = document.activeElement; const act = a && a.dataset ? a.dataset.act : ''; const val = a && a.dataset ? a.dataset.value : '';
        H.render();
        if (act) { const el = document.querySelector(`[data-act="${act}"]${val ? `[data-value="${val}"]` : ''}`); if (el && el !== document.activeElement) el.focus(); }
    }
    function closeSheet() { const was = A.sheet; A.sheet = null; H.render(); focusSoon(was === 'opts' ? '[data-act="act-opts-open"]' : '[data-act="act-cat-open"]'); }
    document.addEventListener('keydown', (event) => {
        if (!A.sheet || !shown()) return;
        if (event.key === 'Escape') { closeSheet(); return; }
        if (event.key !== 'Tab') return;
        const items = [...document.querySelectorAll('.mi-act-sheet button:not([disabled])')];
        if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!document.querySelector('.mi-act-sheet').contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });

    // los números de la hoja de categorías (según el periodo que ya está puesto)
    async function loadSummary() {
        const seq = ++A.sumSeq;
        const q = new URLSearchParams();
        if (A.period !== 'all') { q.set('period', A.period); q.set('since', sinceOf(A.period)); }
        try {
            const out = await H.api('GET', `/activity/summary${q.toString() ? `?${q.toString()}` : ''}`);
            if (seq !== A.sumSeq) return;
            A.sum = out;
        } catch (e) { if (seq === A.sumSeq && H.fail(e, true)) return; }
        if (A.sheet === 'cat' && shown()) renderKeep();
    }
    const catCount = (key) => { const c = A.sum && A.sum.byCat && A.sum.byCat[key]; return c ? (A.onlyAttn ? c.attn : c.n + c.attn) : null; };
    // Qué categorías enseña la hoja (Daniel, 2026-12-14: «¿por qué me salen categorías si no las tengo activas?»): las de un servicio que la persona TIENE activo ahora, y las que ya tienen historial
    // (un servicio que ya canceló conserva su historial: debe seguir saliendo). «Mi cuenta» siempre. Mientras llega el resumen solo se ven las de servicios activos.
    const catOn = (key) => {
        const m = S.me || {}; const o = m.opportunities || {}; const links = Array.isArray(m.links) && m.links.length > 0;
        switch (key) {
            case 'fin': return !!(m.finance && m.finance.visible);
            case 'inv': return !!(m.invoices && m.invoices.visible);
            case 'adv': return !!(o.advance && o.advance.visible);
            case 'loan': return !!(o.loan && o.loan.visible);
            case 'opp': return !!o.visible;
            case 'space': return !!(m.spaces && m.spaces.visible);
            case 'learn': return !!(m.learn && m.learn.visible);
            case 'biz': return links;
            case 'note': return links || !!(m.spaces && m.spaces.visible) || !!(m.learn && m.learn.visible); // los avisos de la campana vienen de Espacios, citas y Aprender
            case 'acct': return true;
            default: return false;
        }
    };
    const catHas = (key) => !!(A.sum && A.sum.has && A.sum.has[key]);
    const shownCats = () => CATS.filter((key) => catOn(key) || catHas(key) || (A.draft && A.draft.cats.includes(key)));
    const resultsCount = () => {
        if (!A.sum || !A.sum.byCat) return null;
        const keys = A.draft && A.draft.cats.length ? A.draft.cats : CATS;
        return keys.reduce((s, k) => s + (catCount(k) || 0), 0);
    };

    // ---- descargar: se pide lo mismo que se ve (con los mismos filtros), de 100 en 100, y se arma el CSV aquí ----
    const csvCell = (value) => { let s = String(value == null ? '' : value).replace(/\r\n?|\n/g, ' '); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
    async function download() {
        if (A.dl) return;
        A.dl = true; H.render();
        try {
            let rows = []; let before = '';
            for (let i = 0; i < DOWNLOAD_PAGES; i += 1) {
                const out = await H.api('GET', `/activity?${query({ limit: 100, ...(before ? { before } : {}) })}`);
                if (i === 0) rows = rows.concat(out.attn || []);
                rows = rows.concat(out.items || []);
                before = out.next || '';
                if (!before || A.onlyAttn) break;
            }
            if (!rows.length) { H.toast(T('act_dl_none')); }
            else {
                const lines = [T('act_csv_head').split(',').map(csvCell).join(',')];
                for (const ev of rows) {
                    const d = describe(ev);
                    const day = new Date(ev.at); const ymd = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
                    lines.push([ymd, timeText(ev.at), catText(ev.cat), d.title, d.detail, ev.amountCents != null ? (ev.amountCents / 100).toFixed(2) : '', d.chip ? d.chip.text : ''].map(csvCell).join(','));
                }
                const blob = new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' });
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
    const tile = (cat, small) => `<span class="mi-act-tile${small ? ' sm' : ''}" data-c="${esc(cat)}">${ICON[cat] || ''}</span>`;
    const chipHtml = (chip) => (chip ? `<em class="mi-act-st ${esc(chip.tone)}">${esc(chip.text)}</em>` : '');
    function card(ev, showDate) {
        const d = describe(ev);
        const thisYear = new Date().getFullYear();
        const when = valid(ev.at) ? new Date(ev.at) : null;
        const dt = when && showDate
            ? `<div class="mi-act-dt" aria-hidden="true"><span>${esc(monthShort(ev.at))}</span><b>${esc(when.getDate())}</b>${when.getFullYear() !== thisYear ? `<small>${esc(when.getFullYear())}</small>` : ''}</div>`
            : '<div class="mi-act-dt blank" aria-hidden="true"></div>';
        const go2 = d.btn && canGo(svcOf(ev)) ? `<button type="button" class="mi-act-go" data-act="act-go" data-key="${esc(ev.key)}">${esc(d.btn)}</button>` : '';
        return `<div class="mi-act-ev">${dt}<div class="mi-act-card${ev.attn ? ' attn' : ''}"><button type="button" class="mi-act-main" data-act="act-open" data-key="${esc(ev.key)}">${tile(ev.cat)}<span class="mi-act-txt"><small>${esc(catText(ev.cat))} · ${esc(timeText(ev.at))}<span class="mi-sr"> · ${esc(fullDate(ev.at))}</span></small><strong>${esc(d.title)}</strong>${d.detail || d.chip ? `<span class="mi-act-det">${esc(d.detail)}${d.detail && d.chip ? ' · ' : ''}${chipHtml(d.chip)}</span>` : ''}</span></button>${go2}</div></div>`;
    }
    function cards(list) {
        let last = '';
        return list.map((ev) => { const k = valid(ev.at) ? dayKey(ev.at) : ''; const show = k !== last; last = k; return card(ev, show); }).join('');
    }
    function listBody() {
        const d = A.data;
        if (d === null && !A.error) return `<p class="mi-muted" role="status">${esc(T('loading'))}</p>`;
        if (A.error && !d) return `<p class="mi-err" role="alert">${esc(A.error)}</p><button type="button" class="mi-btn block" data-act="act-reload">${esc(T('act_retry'))}</button>`;
        const filtered = A.cats.length > 0 || A.onlyAttn || A.period !== 'all';
        let html = A.error ? `<p class="mi-err" role="alert">${esc(A.error)}</p>` : '';
        if (d.attn.length) html += `<h2 class="mi-act-sec">${esc(T('act_attn'))} <span class="mi-act-cnt">${esc(d.attnTotal)}</span></h2>${cards(d.attn)}`;
        if (!A.onlyAttn && d.items.length) html += `<h2 class="mi-act-sec">${esc(T('act_past'))}</h2>${cards(d.items)}`;
        if (!d.attn.length && !d.items.length) {
            html += `<p class="mi-empty">${esc(A.onlyAttn ? T('act_empty_attn') : (filtered ? T('act_empty_filter') : T('act_empty')))}</p>`;
            if (filtered) html += `<button type="button" class="mi-btn ghost block" data-act="act-clear-filters">${esc(T('act_clear_filters'))}</button>`;
        }
        if (A.moreError) html += `<p class="mi-err" role="alert">${esc(A.moreError)}</p>`;
        if (d.next && !A.onlyAttn) html += `<button type="button" class="mi-btn ghost block mi-act-more" data-act="act-more" ${A.more ? 'disabled' : ''}>${esc(A.more ? T('act_loading_more') : T('act_more'))}</button>`;
        return html;
    }
    function listView() {
        if (A.stale && !A.busy) { A.stale = false; setTimeout(load, 0); }
        if (A.data === null && !A.busy && !A.error) { A.busy = true; setTimeout(load, 0); } // por si la pantalla se pinta antes de que alguien llame a enter()
        const catOn = A.cats.length > 0; const optOn = A.onlyAttn || A.period !== 'all';
        const chips = `<div class="mi-act-chips"><button type="button" class="mi-act-chip${catOn ? ' on' : ''}" data-act="act-cat-open" aria-haspopup="dialog">${esc(T('act_cat'))}${catOn ? ` · ${esc(A.cats.length)}` : ''}<i>${ICON.down}</i></button><button type="button" class="mi-act-chip${optOn ? ' on' : ''}" data-act="act-opts-open" aria-haspopup="dialog">${esc(T('act_opts'))}<i>${ICON.down}</i></button></div>`;
        return `<main class="mi-main mi-act">${chips}${listBody()}</main>${sheetView()}`;
    }
    function detailView() {
        const ev = A.sel; const d = describe(ev);
        const tl = timeline(ev); const rows = facts(ev);
        const goBtn = canGo(svcOf(ev)) ? `<button type="button" class="mi-btn block" data-act="act-go" data-key="${esc(ev.key)}">${esc(T(`act_go_${svcOf(ev)}`))}</button>` : '';
        const tlHtml = tl ? `<ol class="mi-act-tl">${tl.map((s) => `<li class="mi-act-step ${esc(s.state)}"><i aria-hidden="true">${s.state === 'done' ? ICON.check : ''}</i><div><b>${esc(s.label)}</b><small>${esc(s.state === 'pending' ? T('act_pending') : (s.at ? `${fullDate(s.at)} · ${timeText(s.at)}` : ''))}</small></div></li>`).join('')}</ol>` : '';
        const factsHtml = rows.length ? `<section class="mi-card mi-act-facts"><h2>${esc(T('act_facts'))}</h2><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : '';
        return `<main class="mi-main mi-act mi-act-detail"><div class="mi-act-back"><button type="button" class="mi-act-backbtn" data-act="act-back" aria-label="${esc(T('act_back'))}">${ICON.back}</button><h1>${esc(T('act_detail'))}</h1></div>
            <div class="mi-act-hero">${tile(ev.cat)}<div><small>${esc(catText(ev.cat))} · ${esc(fullDate(ev.at))}, ${esc(timeText(ev.at))}</small><strong>${esc(d.title)}</strong>${ev.amountCents != null ? `<span class="mi-act-amt">${esc(money(ev.amountCents, (ev.params || {}).currency))}</span>` : ''}${d.chip ? `<span class="mi-act-det">${chipHtml(d.chip)}</span>` : ''}${!ev.amountCents && d.detail ? `<span class="mi-act-det">${esc(d.detail)}</span>` : ''}</div></div>
            ${tlHtml}${factsHtml}${goBtn}<p class="mi-act-private">${esc(T('act_private'))}</p></main>`;
    }
    function sheetView() {
        if (!A.sheet || !A.draft) return '';
        const shell = (title, inner) => `<div class="mi-modal-bg mi-act-bg" role="presentation"><button type="button" class="mi-act-scrim" data-act="act-sheet-close" aria-label="${esc(T('act_close'))}"></button><div class="mi-modal mi-act-sheet" role="dialog" aria-modal="true" aria-labelledby="mi-act-sheet-h"><div class="mi-act-grab" aria-hidden="true"></div><h2 id="mi-act-sheet-h">${esc(title)}</h2>${inner}</div></div>`;
        if (A.sheet === 'cat') {
            const sel = A.draft.cats;
            const item = (key) => {
                const n = catCount(key); const on = sel.includes(key);
                return `<button type="button" class="mi-act-cat${on ? ' sel' : ''}" data-act="act-cat-toggle" data-value="${esc(key)}" aria-pressed="${on ? 'true' : 'false'}">${tile(key, true)}<span class="mi-act-catname">${esc(catText(key))}</span>${n !== null ? `<small>${esc(n)}</small>` : ''}${on ? `<i class="mi-act-tick" aria-hidden="true">${ICON.check}</i>` : ''}</button>`;
            };
            const all = `<button type="button" class="mi-act-cat${sel.length ? '' : ' sel'}" data-act="act-cat-clear" aria-pressed="${sel.length ? 'false' : 'true'}">${tile('all', true)}<span class="mi-act-catname">${esc(T('act_all'))}</span>${sel.length ? '' : `<i class="mi-act-tick" aria-hidden="true">${ICON.check}</i>`}</button>`;
            const n = resultsCount();
            const label = n === null ? T('act_see0') : (n === 1 ? T('act_see1') : T('act_see', { n }));
            return shell(T('act_sheet_cat'), `<div class="mi-act-cats">${all}${shownCats().map(item).join('')}</div><div class="row"><button type="button" class="mi-btn ghost" data-act="act-cat-clear">${esc(T('act_clear'))}</button><button type="button" class="mi-btn" data-act="act-cat-apply">${esc(label)}</button></div>`);
        }
        const dr = A.draft;
        const period = (key) => `<button type="button" class="mi-act-opt${dr.period === key ? ' sel' : ''}" data-act="act-period" data-value="${key}" aria-pressed="${dr.period === key ? 'true' : 'false'}">${esc(T(`act_p_${key}`))}</button>`;
        return shell(T('act_sheet_opts'), `<button type="button" class="mi-act-switch" data-act="act-only-toggle" role="switch" aria-checked="${dr.only ? 'true' : 'false'}"><span><b>${esc(T('act_only_attn'))}</b><small>${esc(T('act_only_attn_hint'))}</small></span><i class="mi-act-sw${dr.only ? ' on' : ''}" aria-hidden="true"></i></button>
            <div class="mi-act-group"><b>${esc(T('act_period'))}</b><div class="mi-act-opts">${['month', '3m', 'all'].map(period).join('')}</div></div>
            <button type="button" class="mi-btn ghost block" data-act="act-download" ${A.dl ? 'disabled' : ''}>${esc(A.dl ? T('act_dl_busy') : T('act_download'))}</button>
            <button type="button" class="mi-btn block" data-act="act-opts-apply">${esc(T('act_done'))}</button>`);
    }
    const view = () => (A.screen === 'detail' && A.sel ? detailView() : listView());

    // ---- acciones ----
    const findEv = (key) => { const d = A.data; return d ? (d.attn.find((x) => x.key === key) || d.items.find((x) => x.key === key) || null) : null; };
    function click(a, b) {
        const act = typeof a === 'string' ? a : (a && a.dataset ? a.dataset.act : '');
        const el = typeof a === 'string' ? b : a;
        const val = el && el.dataset ? el.dataset.value : '';
        switch (act) {
            case 'act-cat-open': A.sheet = 'cat'; A.draft = { cats: [...A.cats], only: A.onlyAttn, period: A.period }; H.render(); loadSummary(); focusSoon('.mi-act-sheet .mi-act-cat'); break;
            case 'act-opts-open': A.sheet = 'opts'; A.draft = { cats: [...A.cats], only: A.onlyAttn, period: A.period }; H.render(); focusSoon('.mi-act-sheet .mi-act-switch'); break;
            case 'act-sheet-close': closeSheet(); break;
            case 'act-cat-toggle': if (A.draft) { A.draft.cats = A.draft.cats.includes(val) ? A.draft.cats.filter((c) => c !== val) : [...A.draft.cats, val]; renderKeep(); } break;
            case 'act-cat-clear': if (A.draft) { A.draft.cats = []; renderKeep(); } break;
            case 'act-cat-apply': { if (A.draft) { A.cats = CATS.filter((c) => A.draft.cats.includes(c)); } A.sheet = null; A.data = null; H.render(); load(); focusSoon('[data-act="act-cat-open"]'); break; }
            case 'act-only-toggle': if (A.draft) { A.draft.only = !A.draft.only; renderKeep(); } break;
            case 'act-period': if (A.draft && ['month', '3m', 'all'].includes(val)) { A.draft.period = val; renderKeep(); } break;
            case 'act-opts-apply': { if (A.draft) { A.onlyAttn = A.draft.only; A.period = A.draft.period; } A.sheet = null; A.data = null; A.sum = null; H.render(); load(); focusSoon('[data-act="act-opts-open"]'); break; }
            case 'act-clear-filters': A.cats = []; A.onlyAttn = false; A.period = 'all'; A.sum = null; A.data = null; H.render(); load(); break;
            case 'act-more': more(); break;
            case 'act-reload': A.data = null; A.error = ''; H.render(); load(); break;
            case 'act-open': { const ev = findEv(el.dataset.key); if (ev) { A.scrollY = window.scrollY; A.sel = ev; A.screen = 'detail'; H.render(); window.scrollTo(0, 0); } break; }
            case 'act-back': { A.screen = 'list'; A.sel = null; H.render(); window.scrollTo(0, A.scrollY || 0); break; }
            case 'act-go': { const ev = findEv(el.dataset.key) || A.sel; if (ev) go(ev.cat === 'note' ? { service: 'note' } : ev.target); break; }
            case 'act-download': { // lo que se descarga es lo que la persona dejó marcado en la hoja (también se aplica a la lista de atrás)
                if (A.draft && (A.draft.only !== A.onlyAttn || A.draft.period !== A.period)) { A.onlyAttn = A.draft.only; A.period = A.draft.period; A.sum = null; A.data = null; load(); }
                download(); break;
            }
            default: break;
        }
    }
    const submit = () => {};
    const input = () => false;
    const change = () => false;
    return { visible, view, enter, badge, click, submit, input, change, afterMe, reset };
};
})();
