// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, pieza 1 (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiInv, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endInvoicesRoutes.js (/api/public/mi/inv/*) y los datos son SOLO de la persona.
//   · Razones sociales (varios RFC): RFC, nombre, código postal fiscal, régimen y uso de la factura. Sin «Verificada»: se muestra «Sin constancia».
//   · Gastos: comercio, folio, total, categoría, forma de pago, fecha y fecha límite (por omisión, el fin del mes de la compra, la calcula el servidor). Estados: Falta pedirla → Pedida → Facturada, Con problema, Vencida, Sin factura.
//   · Subir la factura a mano: el XML (y el PDF si se quiere); el servidor compara RFC, código postal, régimen y total. Si no coincide, queda «Con problema» con las razones y NO se archiva nada.
//   · Sin internet SOLO la captura de gastos (sin archivos): se guarda en este aparato con un id que genera el aparato y se manda sola al volver la conexión; el servidor no duplica si se repite el id.
//   · SGN no emite facturas, no las valida ante el SAT y no da asesoría fiscal. Todo texto de la persona se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const CATEGORIES = ['food', 'transport', 'fuel', 'health', 'education', 'home', 'services', 'clothes', 'fun', 'work', 'other'];
const PAY = ['cash', 'debit', 'credit', 'transfer', 'other'];
const FILTERS = ['all', 'open', 'overdue', 'invoiced', 'problem', 'no_invoice'];
const STATES = ['to_request', 'requested', 'invoiced', 'problem', 'overdue', 'no_invoice'];
const REGIMES_PERSON = ['605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '621', '622', '625', '626', '629', '630'];
const REGIMES_COMPANY = ['601', '603', '610', '620', '622', '623', '624', '626', '628', '629', '630'];
const USES = ['G01', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05', 'I06', 'I07', 'I08', 'D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'S01'];
const NOTE_MAX = 120; const MERCHANT_MAX = 80; const FOLIO_MAX = 40; const NAME_MAX = 150; const ALIAS_MAX = 30; const EMAIL_MAX = 100;
const XML_MAX = 1024 * 1024; const PDF_MAX = 3 * 1024 * 1024; const MAX_CENTS = 9999999999; const PAGE = 50;
const VALIDATION = ['UID', 'ENTITY', 'MERCHANT', 'FOLIO', 'AMOUNT', 'CATEGORY', 'PAY', 'DATE', 'DEADLINE', 'NOTE', 'CARD_NUMBER', 'DUPLICATE', 'ENTITY_ARCHIVED', 'TOO_MANY_MONTH', 'TOO_MANY_TOTAL'];

const TXT = {
    es: {
        i_title: 'Facturas', i_tile_sub: 'Tus gastos, tus razones sociales y tus facturas', i_home: 'Inicio', i_loading_err: 'No se pudo cargar Facturas. Revisa tu conexión e intenta de nuevo.',
        i_scope: 'Aquí llevas la cuenta de lo que te falta pedir y de lo que ya te facturaron. SGN no emite facturas, no las valida ante el SAT y no da asesoría fiscal.', i_legal: '[POR CONFIRMAR con abogado] Aquí irá el aviso de privacidad de Facturas.',
        i_offline: 'Sin conexión. Los gastos que captures se guardan en este aparato y se envían solos al volver la señal. Para subir una factura (XML o PDF) hace falta internet.',
        i_s_to_request: 'Falta pedirla', i_s_requested: 'Pedida', i_s_invoiced: 'Facturada', i_s_problem: 'Con problema', i_s_overdue: 'Vencida', i_s_no_invoice: 'Sin factura',
        i_f_all: 'Todos', i_f_open: 'Por pedir', i_f_overdue: 'Vencidos', i_f_invoiced: 'Facturados', i_f_problem: 'Con problema', i_f_no_invoice: 'Sin factura', i_filter_label: 'Filtrar gastos',
        i_days_left: 'Quedan {n} días', i_days_one: 'Queda 1 día', i_days_zero: 'Vence hoy', i_days_over: 'Venció hace {n} días', i_days_over_one: 'Venció ayer',
        i_list_title: 'Mis gastos', i_sum_title: 'Resumen', i_sum_pending: 'Por facturar', i_sum_open: 'Por pedir', i_sum_overdue: 'Vencidos', i_sum_problem: 'Con problema', i_sum_invoiced: 'Facturados', i_sum_pending_amount: 'Por facturar: {amount}', i_soon_title: 'Vencen pronto',
        i_empty: 'Aún no has capturado gastos. Anota cada ticket para no olvidar pedir su factura a tiempo.', i_empty_filter: 'No hay gastos con este filtro.', i_more: 'Ver más', i_add_expense: '＋ Capturar un gasto',
        i_noent_title: 'Primero registra tu razón social', i_noent_body: 'Es el nombre y el RFC con los que te van a facturar. Puedes registrar varias (por ejemplo, tú y tu negocio).', i_noent_archived: 'Todas tus razones sociales están archivadas. Reactiva una para capturar gastos.', i_add_entity: 'Agregar mi razón social',
        i_ents_btn: 'Mis razones sociales', i_ents_title: 'Mis razones sociales', i_ent_new: 'Nueva razón social', i_ent_edit_title: 'Editar razón social', i_ent_limit: 'Tienes {n} de {max} razones sociales activas.', i_ent_limit_full: 'Llegaste al máximo de razones sociales activas ({max}). Archiva una para agregar otra.',
        i_ent_rfc: 'RFC', i_ent_rfc_hint: '12 caracteres para persona moral y 13 para persona física. No se puede cambiar después.', i_ent_name: 'Nombre o razón social (como aparece en tu constancia)', i_ent_zip: 'Código postal fiscal', i_ent_regime: 'Régimen fiscal', i_ent_regime_pick: 'Elige tu régimen',
        i_ent_regime_note: 'Revisa tu constancia de situación fiscal: el nombre de cada régimen está por confirmar. [POR CONFIRMAR con contador]', i_ent_use: 'Uso de la factura', i_ent_alias: 'Apodo (opcional)', i_ent_email: 'Correo para recibirla (opcional)',
        i_ent_nocert: 'Sin constancia', i_ent_nocert_hint: 'Todavía no se compara con tu constancia de situación fiscal: revisa que tus datos sean los de ella.', i_ent_archived: 'Archivada', i_ent_count: '{n} gastos', i_ent_count_one: '1 gasto',
        i_ent_save: 'Guardar razón social', i_ent_saved: 'Razón social guardada.', i_ent_edit: 'Editar', i_ent_archive: 'Archivar', i_ent_unarchive: 'Reactivar', i_ent_archived_ok: 'Razón social archivada.', i_ent_unarchived_ok: 'Razón social reactivada.',
        i_ent_delete: 'Borrar', i_ent_delete_ask: '¿Borrar esta razón social? Solo se puede si no tiene gastos; si tiene, archívala.', i_ent_deleted: 'Razón social borrada.', i_ent_kind_person: 'Persona física', i_ent_kind_company: 'Persona moral',
        i_exp_new: 'Capturar un gasto', i_exp_edit: 'Editar el gasto', i_exp_entity: 'Razón social con la que pedirás la factura', i_exp_merchant: 'Comercio', i_exp_folio: 'Folio o número del ticket (opcional)', i_exp_folio_hint: 'Sirve para avisarte si ya habías capturado este ticket.',
        i_exp_amount: 'Total pagado', i_exp_cat: 'Categoría', i_exp_pay: 'Forma de pago', i_exp_date: 'Fecha de la compra', i_exp_deadline: 'Fecha límite para pedirla (opcional)', i_exp_deadline_hint: 'Si la dejas vacía, es el último día del mes de la compra.', i_exp_note: 'Nota (opcional)', i_exp_note_hint: 'Sin números de tarjeta.',
        i_save: 'Guardar', i_saving: 'Guardando…', i_saved: 'Gasto guardado.', i_saved_offline: 'Sin conexión: el gasto quedó guardado en este aparato y se enviará solo.', i_edited: 'Cambios guardados.', i_deleted: 'Gasto borrado.', i_locked_hint: 'Este gasto ya tiene su factura: solo puedes cambiar la nota.', i_entity_locked_hint: 'La razón social queda fija una vez que pediste la factura.',
        i_dup_title: 'Parece que ya lo capturaste', i_dup_text: 'Ya hay un gasto de «{merchant}» con ese folio (compra del {date}). Si es otro ticket, cambia el folio.', i_dup_open: 'Ver ese gasto',
        i_c_food: 'Comida', i_c_transport: 'Transporte', i_c_fuel: 'Gasolina', i_c_health: 'Salud', i_c_education: 'Educación', i_c_home: 'Hogar', i_c_services: 'Servicios', i_c_clothes: 'Ropa', i_c_fun: 'Diversión', i_c_work: 'Trabajo', i_c_other: 'Otro',
        i_p_cash: 'Efectivo', i_p_debit: 'Tarjeta de débito', i_p_credit: 'Tarjeta de crédito', i_p_transfer: 'Transferencia', i_p_other: 'Otra',
        i_d_back: 'Atrás', i_d_total: 'Total', i_d_date: 'Compra', i_d_entity: 'Razón social', i_d_folio: 'Folio', i_d_cat: 'Categoría', i_d_pay: 'Forma de pago', i_d_note: 'Nota', i_d_deadline: 'Pídela antes del', i_d_requested: 'Pedida el', i_d_invoiced: 'Facturada el', i_d_issuer: 'Emisor', i_d_uuid: 'UUID',
        i_d_events: 'Historial', i_ev_created: 'Gasto capturado', i_ev_edited: 'Gasto editado', i_ev_requested: 'Marcada como pedida', i_ev_unrequested: 'Se deshizo «ya la pedí»', i_ev_no_invoice: 'Marcada «sin factura»', i_ev_reopened: 'Gasto reabierto', i_ev_problem: 'La factura no coincidió', i_ev_invoiced: 'Factura recibida y revisada',
        i_ev_pdf_added: 'PDF agregado', i_ev_pdf_removed: 'PDF quitado', i_ev_invoice_removed: 'Factura quitada',
        i_a_request: 'Ya la pedí', i_a_unrequest: 'Deshacer «ya la pedí»', i_a_no_invoice: 'No me dan factura', i_a_reopen: 'Volver a abrir', i_a_upload: 'Subir mi factura', i_a_upload_again: 'Subir otra factura', i_a_edit: 'Editar', i_a_delete: 'Borrar gasto',
        i_a_dl_xml: 'Descargar el XML', i_a_dl_pdf: 'Descargar el PDF', i_a_add_pdf: 'Agregar el PDF', i_a_rm_pdf: 'Quitar el PDF', i_a_rm_invoice: 'Quitar la factura', i_rm_ask: '¿Quitar la factura? Se borran el XML y el PDF y el gasto vuelve a «Falta pedirla».', i_del_ask: '¿Borrar este gasto y todo lo que tiene guardado? No se puede deshacer.',
        i_status_done: 'Listo.', i_pdf_done: 'PDF guardado.', i_pdf_removed: 'PDF quitado.', i_invoice_removed: 'Factura quitada.', i_dl_done: 'Descarga lista.',
        i_up_title: 'Subir mi factura', i_up_hint: 'Elige el archivo XML que te dio el comercio (obligatorio) y, si quieres, el PDF. La app revisa que el RFC, el código postal, el régimen y el total coincidan con tu gasto antes de guardarla. No se valida ante el SAT.',
        i_up_xml: 'Archivo XML', i_up_pdf: 'Archivo PDF (opcional)', i_up_pick: 'Elegir archivo', i_up_change: 'Cambiar', i_up_remove: 'Quitar', i_up_none: 'Ningún archivo', i_up_go: 'Revisar y guardar', i_up_busy: 'Revisando…', i_up_cancel: 'Cancelar', i_up_ok: 'Factura guardada: todo coincide.',
        i_up_need_xml: 'Elige el archivo XML de tu factura.', i_up_xml_big: 'El XML pesa más de 1 MB: no parece una factura.', i_up_pdf_big: 'El PDF pesa más de 3 MB.', i_up_read: 'No se pudo leer el archivo.', i_up_offline: 'Sin internet no se puede subir una factura. Intenta cuando tengas conexión.',
        i_prob_title: 'La factura no coincide con tu gasto', i_prob_hint: 'No se guardó ningún archivo. Pide al comercio que la corrija y vuelve a subirla.',
        i_pr_VERSION: 'El XML no es una factura versión 4.0.', i_pr_NO_STAMP: 'El XML no trae el timbre fiscal (UUID) de una factura timbrada.', i_pr_TYPE: 'No es una factura de ingreso (tipo «I»).', i_pr_RECEIVER_RFC: 'El RFC del receptor no es el de tu razón social ({rfc}).',
        i_pr_RECEIVER_ZIP: 'El código postal del receptor no es el de tu razón social ({zip}).', i_pr_RECEIVER_REGIME: 'El régimen del receptor no es el de tu razón social ({regime}).', i_pr_TOTAL: 'El total del XML no coincide con lo que pagaste ({total}).', i_pr_CURRENCY: 'La moneda del XML no es pesos mexicanos (MXN).',
        i_pr_UUID_USED: 'Ese UUID ya está en otra de tus facturas.', i_pr_other: 'El XML no coincide con tu gasto.',
        i_data_title: 'Mis datos de Facturas', i_data_hint: 'Tus datos de Facturas son solo tuyos. Puedes descargarlos o borrarlos cuando quieras.', i_data_yo: 'Guardaste {n} registros de Facturas (razones sociales, gastos y archivos). Son tuyos aunque el servicio no esté disponible: puedes descargarlos o borrarlos cuando quieras.',
        i_dl_csv: 'Descargar mis gastos (Excel)', i_dl_zip: 'Descargar todo con mis facturas (ZIP)', i_del_data: 'Borrar mis datos de Facturas',
        i_del_data_ask: 'Se borrarán TODAS tus razones sociales, gastos, facturas y archivos guardados. Tu cuenta y tus demás servicios se quedan. Esto no se puede deshacer. Escribe tu PIN para confirmar.', i_del_data_btn: 'Borrar mis datos', i_del_data_done: 'Tus datos de Facturas se borraron.',
        i_pending: 'Pendiente de enviar ({n})', i_pending_hint: 'Están guardados en este aparato y se mandan solos al volver la conexión.', i_pending_tag: 'Pendiente de enviar', i_pending_discard: 'Descartar pendientes', i_pending_ask: '¿Descartar los gastos que no se han enviado? No se podrán recuperar.',
        i_failed_title: 'No se pudieron guardar ({n})', i_failed_hint: 'El servidor no los aceptó. Revisa los datos y vuelve a capturarlos.', i_failed_discard: 'Quitar', i_sync_done: 'Gastos pendientes que ya se enviaron: {n}.', i_sync_blocked: 'Los pendientes no se pueden enviar ahora: {why}',
        i_logout_title: 'Capturas sin enviar: {n}', i_logout_body: 'Si cierras sesión se pierden: al salir, lo que esté guardado sin enviar en este aparato (Facturas y Finanzas) se borra. Puedes cancelar, esperar a tener internet para que se envíen y salir después.', i_logout_cancel: 'Cancelar, seguir aquí', i_logout_yes: 'Cerrar sesión y perderlos',
        i_e_RFC: 'El RFC no es válido: revisa las letras, la fecha y la homoclave.', i_e_RFC_GENERIC: 'Ese es un RFC genérico: usa el RFC propio de la persona o del negocio.', i_e_RFC_LOCKED: 'El RFC no se puede cambiar. Crea otra razón social.', i_e_NAME: 'Escribe el nombre o la razón social (hasta 150 letras, sin números de tarjeta).',
        i_e_ZIP: 'El código postal fiscal debe tener 5 números.', i_e_REGIME: 'Elige un régimen fiscal que corresponda a tu tipo de RFC.', i_e_USE: 'Elige un uso de la factura de la lista.', i_e_ALIAS: 'El apodo puede tener hasta 30 letras.', i_e_EMAIL: 'El correo no parece válido.',
        i_e_RFC_TAKEN: 'Ya tienes una razón social con ese RFC (puede estar archivada).', i_e_TOO_MANY_ENTITIES: 'Llegaste al máximo de razones sociales activas. Archiva una para agregar otra.', i_e_HAS_EXPENSES: 'Esta razón social tiene gastos: no se puede borrar, pero sí archivar.',
        i_e_ENTITY: 'Elige una de tus razones sociales.', i_e_ENTITY_ARCHIVED: 'Esa razón social está archivada. Reactívala o elige otra.', i_e_ENTITY_LOCKED: 'La razón social queda fija una vez que pediste la factura.', i_e_UID: 'Algo falló al guardar. Intenta de nuevo.',
        i_e_MERCHANT: 'Escribe el comercio (hasta 80 letras, sin números de tarjeta).', i_e_FOLIO: 'El folio solo puede llevar letras, números y - _ / . (hasta 40).', i_e_AMOUNT: 'Escribe el total pagado, mayor que cero (por ejemplo 116.00 o 116,00).', i_e_CATEGORY: 'Elige una categoría.', i_e_PAY: 'Elige la forma de pago.',
        i_e_DATE: 'La fecha de compra no es válida: no puede ser futura ni de hace más de 2 años.', i_e_DEADLINE: 'La fecha límite no es válida: no puede ser anterior a la compra ni pasar de 400 días.', i_e_NOTE: 'La nota puede tener hasta 120 letras.', i_e_CARD_NUMBER: 'Quita los números largos: la app nunca guarda números de tarjeta ni de cuenta.',
        i_e_TOO_MANY_TOTAL: 'Llegaste al máximo de gastos guardados.', i_e_TOO_MANY_MONTH: 'Llegaste al máximo de gastos de ese mes.', i_e_DUPLICATE: 'Ya capturaste un gasto con ese comercio y ese folio.', i_e_LOCKED_INVOICED: 'Este gasto ya tiene su factura: solo puedes cambiar la nota.',
        i_e_STATE: 'Ese cambio ya no aplica al estado actual del gasto.', i_e_ACTION: 'Esa acción no existe.', i_e_NOTHING: 'No hay nada que cambiar.', i_e_ALREADY_INVOICED: 'Este gasto ya tiene su factura. Quítala primero si quieres subir otra.', i_e_NOT_INVOICED: 'Primero sube la factura (XML) de este gasto.',
        i_e_NO_FILE: 'Ese archivo no existe.', i_e_STORAGE_FULL: 'Se llenó tu espacio de archivos. Quita facturas viejas (descárgalas antes).', i_e_NOT_FOUND: 'No se encontró (quizá ya se borró).', i_e_TZ: 'La zona horaria no es válida.', i_e_PIN: 'Escribe tu PIN de 4 a 6 números.',
        i_e_XML_EMPTY: 'El archivo XML está vacío.', i_e_XML_TOO_BIG: 'El XML pesa más de 1 MB: no parece una factura.', i_e_XML_BAD: 'El archivo no es un XML válido.', i_e_XML_DTD: 'El XML trae definiciones no permitidas y no se aceptó.', i_e_XML_ENTITY: 'El XML trae referencias no permitidas y no se aceptó.',
        i_e_XML_LIMIT: 'El XML es demasiado complejo y no se aceptó.', i_e_XML_NOT_CFDI: 'Ese XML no es una factura (CFDI).', i_e_PDF_BAD: 'El archivo no es un PDF válido.', i_e_PDF_TOO_BIG: 'El PDF pesa más de 3 MB.', i_e_INV_OFF: 'Facturas no está disponible por ahora.', i_e_INVOICE_PROBLEM: 'La factura no coincide con tu gasto.',
    },
    en: {
        i_title: 'Invoices', i_tile_sub: 'Your expenses, tax profiles and invoices', i_home: 'Home', i_loading_err: 'Invoices could not be loaded. Check your connection and try again.',
        i_scope: 'Here you keep track of what you still have to request and what has already been invoiced. SGN does not issue invoices, does not validate them with the tax authority (SAT) and does not give tax advice.', i_legal: '[TO BE CONFIRMED with a lawyer] The Invoices privacy notice will go here.',
        i_offline: 'No connection. Expenses you enter are saved on this device and sent automatically when the signal returns. Uploading an invoice (XML or PDF) needs internet.',
        i_s_to_request: 'To request', i_s_requested: 'Requested', i_s_invoiced: 'Invoiced', i_s_problem: 'Problem', i_s_overdue: 'Overdue', i_s_no_invoice: 'No invoice',
        i_f_all: 'All', i_f_open: 'To request', i_f_overdue: 'Overdue', i_f_invoiced: 'Invoiced', i_f_problem: 'Problem', i_f_no_invoice: 'No invoice', i_filter_label: 'Filter expenses',
        i_days_left: '{n} days left', i_days_one: '1 day left', i_days_zero: 'Due today', i_days_over: 'Overdue by {n} days', i_days_over_one: 'Overdue since yesterday',
        i_list_title: 'My expenses', i_sum_title: 'Summary', i_sum_pending: 'Still to invoice', i_sum_open: 'To request', i_sum_overdue: 'Overdue', i_sum_problem: 'Problem', i_sum_invoiced: 'Invoiced', i_sum_pending_amount: 'Still to invoice: {amount}', i_soon_title: 'Due soon',
        i_empty: 'You have not entered any expenses yet. Note each receipt so you do not forget to request its invoice in time.', i_empty_filter: 'There are no expenses with this filter.', i_more: 'See more', i_add_expense: '＋ Enter an expense',
        i_noent_title: 'First register your tax profile', i_noent_body: 'It is the name and tax ID (RFC) the invoices will be issued to. You can register several (for example, you and your business).', i_noent_archived: 'All your tax profiles are archived. Reactivate one to enter expenses.', i_add_entity: 'Add my tax profile',
        i_ents_btn: 'My tax profiles', i_ents_title: 'My tax profiles', i_ent_new: 'New tax profile', i_ent_edit_title: 'Edit tax profile', i_ent_limit: 'You have {n} of {max} active tax profiles.', i_ent_limit_full: 'You reached the maximum of active tax profiles ({max}). Archive one to add another.',
        i_ent_rfc: 'RFC (tax ID)', i_ent_rfc_hint: '12 characters for a company and 13 for an individual. It cannot be changed later.', i_ent_name: 'Name or legal name (as it appears on your tax certificate)', i_ent_zip: 'Tax postal code', i_ent_regime: 'Tax regime', i_ent_regime_pick: 'Choose your regime',
        i_ent_regime_note: 'Check your tax situation certificate: the name of each regime is still to be confirmed. [TO BE CONFIRMED with an accountant]', i_ent_use: 'Invoice use', i_ent_alias: 'Nickname (optional)', i_ent_email: 'Email to receive it (optional)',
        i_ent_nocert: 'No certificate', i_ent_nocert_hint: 'It is not compared with your tax situation certificate yet: check that your data matches it.', i_ent_archived: 'Archived', i_ent_count: '{n} expenses', i_ent_count_one: '1 expense',
        i_ent_save: 'Save tax profile', i_ent_saved: 'Tax profile saved.', i_ent_edit: 'Edit', i_ent_archive: 'Archive', i_ent_unarchive: 'Reactivate', i_ent_archived_ok: 'Tax profile archived.', i_ent_unarchived_ok: 'Tax profile reactivated.',
        i_ent_delete: 'Delete', i_ent_delete_ask: 'Delete this tax profile? It can only be deleted if it has no expenses; otherwise archive it.', i_ent_deleted: 'Tax profile deleted.', i_ent_kind_person: 'Individual', i_ent_kind_company: 'Company',
        i_exp_new: 'Enter an expense', i_exp_edit: 'Edit the expense', i_exp_entity: 'Tax profile you will request the invoice with', i_exp_merchant: 'Merchant', i_exp_folio: 'Receipt number (optional)', i_exp_folio_hint: 'It warns you if you had already entered this receipt.',
        i_exp_amount: 'Total paid', i_exp_cat: 'Category', i_exp_pay: 'Payment method', i_exp_date: 'Purchase date', i_exp_deadline: 'Deadline to request it (optional)', i_exp_deadline_hint: 'If left empty, it is the last day of the purchase month.', i_exp_note: 'Note (optional)', i_exp_note_hint: 'No card numbers.',
        i_save: 'Save', i_saving: 'Saving…', i_saved: 'Expense saved.', i_saved_offline: 'No connection: the expense is saved on this device and will be sent automatically.', i_edited: 'Changes saved.', i_deleted: 'Expense deleted.', i_locked_hint: 'This expense already has its invoice: you can only change the note.', i_entity_locked_hint: 'The tax profile is fixed once you requested the invoice.',
        i_dup_title: 'It looks like you already entered it', i_dup_text: 'There is already an expense from “{merchant}” with that receipt number (purchase of {date}). If it is another receipt, change the number.', i_dup_open: 'See that expense',
        i_c_food: 'Food', i_c_transport: 'Transport', i_c_fuel: 'Fuel', i_c_health: 'Health', i_c_education: 'Education', i_c_home: 'Home', i_c_services: 'Services', i_c_clothes: 'Clothes', i_c_fun: 'Fun', i_c_work: 'Work', i_c_other: 'Other',
        i_p_cash: 'Cash', i_p_debit: 'Debit card', i_p_credit: 'Credit card', i_p_transfer: 'Transfer', i_p_other: 'Other',
        i_d_back: 'Back', i_d_total: 'Total', i_d_date: 'Purchase', i_d_entity: 'Tax profile', i_d_folio: 'Receipt no.', i_d_cat: 'Category', i_d_pay: 'Payment method', i_d_note: 'Note', i_d_deadline: 'Request it before', i_d_requested: 'Requested on', i_d_invoiced: 'Invoiced on', i_d_issuer: 'Issuer', i_d_uuid: 'UUID',
        i_d_events: 'History', i_ev_created: 'Expense entered', i_ev_edited: 'Expense edited', i_ev_requested: 'Marked as requested', i_ev_unrequested: '“Requested” was undone', i_ev_no_invoice: 'Marked “no invoice”', i_ev_reopened: 'Expense reopened', i_ev_problem: 'The invoice did not match', i_ev_invoiced: 'Invoice received and checked',
        i_ev_pdf_added: 'PDF added', i_ev_pdf_removed: 'PDF removed', i_ev_invoice_removed: 'Invoice removed',
        i_a_request: 'I already requested it', i_a_unrequest: 'Undo “I requested it”', i_a_no_invoice: 'They will not invoice me', i_a_reopen: 'Reopen', i_a_upload: 'Upload my invoice', i_a_upload_again: 'Upload another invoice', i_a_edit: 'Edit', i_a_delete: 'Delete expense',
        i_a_dl_xml: 'Download the XML', i_a_dl_pdf: 'Download the PDF', i_a_add_pdf: 'Add the PDF', i_a_rm_pdf: 'Remove the PDF', i_a_rm_invoice: 'Remove the invoice', i_rm_ask: 'Remove the invoice? The XML and the PDF are deleted and the expense goes back to “To request”.', i_del_ask: 'Delete this expense and everything saved with it? This cannot be undone.',
        i_status_done: 'Done.', i_pdf_done: 'PDF saved.', i_pdf_removed: 'PDF removed.', i_invoice_removed: 'Invoice removed.', i_dl_done: 'Download ready.',
        i_up_title: 'Upload my invoice', i_up_hint: 'Choose the XML file the merchant gave you (required) and, if you want, the PDF. The app checks that the RFC, postal code, regime and total match your expense before saving it. It is not validated with the SAT.',
        i_up_xml: 'XML file', i_up_pdf: 'PDF file (optional)', i_up_pick: 'Choose file', i_up_change: 'Change', i_up_remove: 'Remove', i_up_none: 'No file', i_up_go: 'Check and save', i_up_busy: 'Checking…', i_up_cancel: 'Cancel', i_up_ok: 'Invoice saved: everything matches.',
        i_up_need_xml: 'Choose the XML file of your invoice.', i_up_xml_big: 'The XML is larger than 1 MB: it does not look like an invoice.', i_up_pdf_big: 'The PDF is larger than 3 MB.', i_up_read: 'The file could not be read.', i_up_offline: 'An invoice cannot be uploaded without internet. Try when you are connected.',
        i_prob_title: 'The invoice does not match your expense', i_prob_hint: 'No file was saved. Ask the merchant to correct it and upload it again.',
        i_pr_VERSION: 'The XML is not a version 4.0 invoice.', i_pr_NO_STAMP: 'The XML has no tax stamp (UUID) of a stamped invoice.', i_pr_TYPE: 'It is not an income invoice (type “I”).', i_pr_RECEIVER_RFC: 'The receiver’s RFC is not the one of your tax profile ({rfc}).',
        i_pr_RECEIVER_ZIP: 'The receiver’s postal code is not the one of your tax profile ({zip}).', i_pr_RECEIVER_REGIME: 'The receiver’s regime is not the one of your tax profile ({regime}).', i_pr_TOTAL: 'The XML total does not match what you paid ({total}).', i_pr_CURRENCY: 'The XML currency is not Mexican pesos (MXN).',
        i_pr_UUID_USED: 'That UUID is already on another of your invoices.', i_pr_other: 'The XML does not match your expense.',
        i_data_title: 'My Invoices data', i_data_hint: 'Only you can see your Invoices data. You can download or delete it whenever you want.', i_data_yo: 'You saved {n} Invoices records (tax profiles, expenses and files). They are yours even if the service is not available: you can download or delete them whenever you want.',
        i_dl_csv: 'Download my expenses (Excel)', i_dl_zip: 'Download everything with my invoices (ZIP)', i_del_data: 'Delete my Invoices data',
        i_del_data_ask: 'ALL your tax profiles, expenses, invoices and saved files will be deleted. Your account and your other services stay. This cannot be undone. Enter your PIN to confirm.', i_del_data_btn: 'Delete my data', i_del_data_done: 'Your Invoices data was deleted.',
        i_pending: 'Waiting to be sent ({n})', i_pending_hint: 'They are saved on this device and sent automatically when the connection returns.', i_pending_tag: 'Waiting to be sent', i_pending_discard: 'Discard pending', i_pending_ask: 'Discard the expenses that have not been sent? They cannot be recovered.',
        i_failed_title: 'Could not be saved ({n})', i_failed_hint: 'The server did not accept them. Check the data and enter them again.', i_failed_discard: 'Remove', i_sync_done: 'Pending expenses that were sent: {n}.', i_sync_blocked: 'Pending items cannot be sent right now: {why}',
        i_logout_title: 'Not sent yet: {n}', i_logout_body: 'If you log out they are lost: when you leave, anything saved but not sent on this device (Invoices and Finances) is deleted. You can cancel, wait for internet so they are sent, and log out later.', i_logout_cancel: 'Cancel, stay here', i_logout_yes: 'Log out and lose them',
        i_e_RFC: 'The RFC is not valid: check the letters, the date and the last three characters.', i_e_RFC_GENERIC: 'That is a generic RFC: use the own RFC of the person or business.', i_e_RFC_LOCKED: 'The RFC cannot be changed. Create another tax profile.', i_e_NAME: 'Enter the name or legal name (up to 150 letters, no card numbers).',
        i_e_ZIP: 'The tax postal code must have 5 digits.', i_e_REGIME: 'Choose a tax regime that matches your type of RFC.', i_e_USE: 'Choose an invoice use from the list.', i_e_ALIAS: 'The nickname can have up to 30 letters.', i_e_EMAIL: 'The email does not look valid.',
        i_e_RFC_TAKEN: 'You already have a tax profile with that RFC (it may be archived).', i_e_TOO_MANY_ENTITIES: 'You reached the maximum of active tax profiles. Archive one to add another.', i_e_HAS_EXPENSES: 'This tax profile has expenses: it cannot be deleted, but it can be archived.',
        i_e_ENTITY: 'Choose one of your tax profiles.', i_e_ENTITY_ARCHIVED: 'That tax profile is archived. Reactivate it or choose another.', i_e_ENTITY_LOCKED: 'The tax profile is fixed once you requested the invoice.', i_e_UID: 'Something went wrong while saving. Please try again.',
        i_e_MERCHANT: 'Enter the merchant (up to 80 letters, no card numbers).', i_e_FOLIO: 'The receipt number can only have letters, numbers and - _ / . (up to 40).', i_e_AMOUNT: 'Enter the total paid, greater than zero (for example 116.00 or 116,00).', i_e_CATEGORY: 'Choose a category.', i_e_PAY: 'Choose the payment method.',
        i_e_DATE: 'The purchase date is not valid: it cannot be in the future or more than 2 years ago.', i_e_DEADLINE: 'The deadline is not valid: it cannot be before the purchase or more than 400 days after.', i_e_NOTE: 'The note can have up to 120 letters.', i_e_CARD_NUMBER: 'Remove the long numbers: the app never keeps card or account numbers.',
        i_e_TOO_MANY_TOTAL: 'You reached the maximum number of saved expenses.', i_e_TOO_MANY_MONTH: 'You reached the maximum number of expenses for that month.', i_e_DUPLICATE: 'You already entered an expense with that merchant and receipt number.', i_e_LOCKED_INVOICED: 'This expense already has its invoice: you can only change the note.',
        i_e_STATE: 'That change no longer applies to the current state of the expense.', i_e_ACTION: 'That action does not exist.', i_e_NOTHING: 'There is nothing to change.', i_e_ALREADY_INVOICED: 'This expense already has its invoice. Remove it first if you want to upload another.', i_e_NOT_INVOICED: 'First upload the invoice (XML) of this expense.',
        i_e_NO_FILE: 'That file does not exist.', i_e_STORAGE_FULL: 'Your file space is full. Remove old invoices (download them first).', i_e_NOT_FOUND: 'Not found (it may have been deleted).', i_e_TZ: 'The time zone is not valid.', i_e_PIN: 'Enter your 4 to 6 digit PIN.',
        i_e_XML_EMPTY: 'The XML file is empty.', i_e_XML_TOO_BIG: 'The XML is larger than 1 MB: it does not look like an invoice.', i_e_XML_BAD: 'The file is not a valid XML.', i_e_XML_DTD: 'The XML has definitions that are not allowed and was not accepted.', i_e_XML_ENTITY: 'The XML has references that are not allowed and was not accepted.',
        i_e_XML_LIMIT: 'The XML is too complex and was not accepted.', i_e_XML_NOT_CFDI: 'That XML is not an invoice (CFDI).', i_e_PDF_BAD: 'The file is not a valid PDF.', i_e_PDF_TOO_BIG: 'The PDF is larger than 3 MB.', i_e_INV_OFF: 'Invoices is not available right now.', i_e_INVOICE_PROBLEM: 'The invoice does not match your expense.',
    },
};
// Nombres del catálogo del SAT (régimen fiscal y uso de la factura). [POR CONFIRMAR con contador] la lista de regímenes que aplica a cada tipo de RFC.
const CATALOG = {
    es: {
        '601': 'General de Ley Personas Morales', '603': 'Personas Morales con Fines no Lucrativos', '605': 'Sueldos y Salarios e Ingresos Asimilados a Salarios', '606': 'Arrendamiento', '607': 'Enajenación o Adquisición de Bienes', '608': 'Demás ingresos',
        '610': 'Residentes en el Extranjero sin Establecimiento Permanente en México', '611': 'Ingresos por Dividendos (socios y accionistas)', '612': 'Personas Físicas con Actividades Empresariales y Profesionales', '614': 'Ingresos por intereses', '615': 'Ingresos por obtención de premios',
        '616': 'Sin obligaciones fiscales', '620': 'Sociedades Cooperativas de Producción que optan por diferir sus ingresos', '621': 'Incorporación Fiscal', '622': 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', '623': 'Opcional para Grupos de Sociedades', '624': 'Coordinados',
        '625': 'Actividades Empresariales con ingresos a través de Plataformas Tecnológicas', '626': 'Régimen Simplificado de Confianza', '628': 'Hidrocarburos', '629': 'Regímenes Fiscales Preferentes y Empresas Multinacionales', '630': 'Enajenación de acciones en bolsa de valores',
        G01: 'Adquisición de mercancías', G03: 'Gastos en general', I01: 'Construcciones', I02: 'Mobiliario y equipo de oficina', I03: 'Equipo de transporte', I04: 'Equipo de cómputo y accesorios', I05: 'Dados, troqueles, moldes, matrices y herramental', I06: 'Comunicaciones telefónicas', I07: 'Comunicaciones satelitales',
        I08: 'Otra maquinaria y equipo', D01: 'Honorarios médicos, dentales y gastos hospitalarios', D02: 'Gastos médicos por incapacidad o discapacidad', D03: 'Gastos funerales', D04: 'Donativos', D05: 'Intereses reales por créditos hipotecarios', D06: 'Aportaciones voluntarias al SAR',
        D07: 'Primas por seguros de gastos médicos', D08: 'Gastos de transportación escolar obligatoria', D09: 'Depósitos en cuentas para el ahorro y planes de pensiones', D10: 'Pagos por servicios educativos (colegiaturas)', S01: 'Sin efectos fiscales',
    },
    en: {
        '601': 'General regime for companies', '603': 'Non-profit companies', '605': 'Salaries and wages', '606': 'Leasing', '607': 'Sale or acquisition of goods', '608': 'Other income', '610': 'Foreign residents without a permanent establishment in Mexico', '611': 'Dividend income',
        '612': 'Individuals with business and professional activities', '614': 'Interest income', '615': 'Prize income', '616': 'No tax obligations', '620': 'Production cooperatives deferring income', '621': 'Fiscal incorporation', '622': 'Agriculture, livestock, forestry and fishing', '623': 'Optional for groups of companies',
        '624': 'Coordinated', '625': 'Business activities through technology platforms', '626': 'Simplified trust regime', '628': 'Hydrocarbons', '629': 'Preferential tax regimes and multinational companies', '630': 'Sale of shares on the stock exchange',
        G01: 'Purchase of goods', G03: 'General expenses', I01: 'Construction', I02: 'Office furniture and equipment', I03: 'Transport equipment', I04: 'Computer equipment', I05: 'Dies, molds and tooling', I06: 'Telephone communications', I07: 'Satellite communications', I08: 'Other machinery and equipment',
        D01: 'Medical, dental and hospital fees', D02: 'Medical expenses for disability', D03: 'Funeral expenses', D04: 'Donations', D05: 'Real interest on mortgage loans', D06: 'Voluntary retirement contributions', D07: 'Medical expense insurance premiums', D08: 'Mandatory school transport', D09: 'Savings and pension plan deposits',
        D10: 'Educational services (tuition)', S01: 'No tax effects',
    },
};
const RECEIPT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="24" height="24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>';

// ---- reglas de captura que el servidor vuelve a revisar (aquí solo ayudan a avisar antes) ----
// COMA DECIMAL: «12,50» vale 12.50 (UNA coma, 1 o 2 dígitos al final y sin punto). «1,250» sigue siendo mil doscientos cincuenta; «1.250,50» se rechaza. Igual que endFinance.js parseAmount.
function parseAmount(raw) {
    let text = String(raw == null ? '' : raw).replace(/[\s$]/g, '');
    if (/^\d{1,10},\d{1,2}$/.test(text)) text = text.replace(',', '.');
    else text = text.replace(/,(?=\d{3}(\D|$))/g, '');
    const m = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text);
    if (!m) return null;
    const cents = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return cents > 0 && cents <= MAX_CENTS ? cents : null;
}
const centsText = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
const normAmount = (raw) => { const cents = parseAmount(raw); return cents === null ? String(raw == null ? '' : raw).replace(/[\s$]/g, '') : centsText(cents); };
const looksLikeCard = (text) => /\d{13,}/.test(String(text || '').replace(/(\d)[ -](?=\d)/g, '$1'));
const pad2 = (n) => String(n).padStart(2, '0');
const localDate = (d) => { const x = d || new Date(); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
const dayShift = (days) => { const x = new Date(); x.setDate(x.getDate() + days); return localDate(x); };
const validDate = (text) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};
const newUid = () => {
    try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch { /* sigue con el azar de abajo */ }
    const bytes = new Uint8Array(16); (window.crypto || { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};
const rfcKind = (rfc) => (rfc.length === 12 ? 'company' : 'person');

window.MiInv = function MiInv(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const I = {
        status: null, loading: false, error: '', page: 'main', filter: 'all', summary: null, list: null, entities: null, entForm: null, entFrom: 'ents', form: null, detail: null, up: null,
        queue: { items: [], failed: [] }, syncing: false, syncBlocked: '', seq: 0, lastEntity: 0,
    };
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const qKey = () => `invq.${phoneKey()}`;
    const cKey = () => `inv.cache.${phoneKey()}`;
    const visible = () => !!(S.me && S.me.invoices && S.me.invoices.visible);
    const offline = () => navigator.onLine === false;
    // el texto de un error: primero el de Facturas (i_e_CODIGO) y si no hay, el general de la página
    const err = (e) => { const k = `i_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    // Si el servidor dice que Facturas ya no está (interruptor cerrado), se vuelve a Inicio y se vuelve a leer /me para que el mosaico desaparezca; la sesión vencida la atiende la página; lo demás se avisa aquí
    function bad(e, quiet) {
        if (e && e.code === 'INV_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; I.page = 'main'; I.form = null; I.entForm = null; I.detail = null; I.up = null; I.seq += 1; H.reloadMe(); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }

    // Repintar tras leer datos en segundo plano: no mientras la persona escribe en un formulario (se perdería el cursor); lo escrito ya está en el estado, así que al cerrar el formulario todo se ve al día
    const repaint = () => { if (S.view === 'inv' && !S.modal && I.page !== 'add' && I.page !== 'ent') H.render(); };

    // ---- formato ----
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: 'MXN' }).format(cents / 100); } catch { return `$${centsText(Math.abs(cents))}`; } };
    const dayLabel = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const stamp = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
    const catName = (key) => T(`i_c_${key}`);
    const payName = (key) => T(`i_p_${key}`);
    const catalogName = (code) => (CATALOG[H.lang()] && CATALOG[H.lang()][code]) || CATALOG.es[code] || '';
    const entById = (id) => (I.entities || []).find((e) => e.id === id) || null;
    const entLabel = (e) => e.alias || e.name;
    const activeEntities = () => (I.entities || []).filter((e) => !e.archived);
    const daysText = (e) => {
        if (e.daysLeft == null) return '';
        const n = e.daysLeft;
        if (n < 0) return T(n === -1 ? 'i_days_over_one' : 'i_days_over', { n: -n });
        return n === 0 ? T('i_days_zero') : n === 1 ? T('i_days_one') : T('i_days_left', { n });
    };
    const pill = (state) => (STATES.includes(state) ? `<span class="inv-pill ${state}">${esc(T(`i_s_${state}`))}</span>` : '');
    const sizeOk = (file, max) => file.size <= max;

    // ---- la cola de capturas sin internet (en este aparato; sin archivos) ----
    // lo guardado en el aparato se vuelve a revisar al leerlo: lo que no tenga la forma de un gasto se descarta (así un dato dañado no rompe la pantalla)
    const okItem = (it) => !!it && typeof it === 'object' && typeof it.uid === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(it.uid) && Number.isInteger(it.entityId) && it.entityId > 0 && typeof it.merchant === 'string' && typeof it.folio === 'string' && typeof it.amount === 'string'
        && CATEGORIES.includes(it.category) && PAY.includes(it.payMethod) && typeof it.purchasedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.purchasedOn) && typeof it.deadlineOn === 'string' && typeof it.note === 'string';
    function loadQueue() {
        try {
            const q = JSON.parse(H.store.get(qKey(), '') || '{}');
            I.queue = { items: Array.isArray(q.items) ? q.items.filter(okItem) : [], failed: Array.isArray(q.failed) ? q.failed.filter((it) => okItem(it) && typeof it.code === 'string') : [] };
        } catch { I.queue = { items: [], failed: [] }; }
    }
    const saveQueue = () => { if (!phoneKey()) return; if (!I.queue.items.length && !I.queue.failed.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(I.queue)); };
    // para poder capturar sin internet se recuerdan SOLO los nombres de las razones sociales (sin RFC) y la zona horaria
    function cacheNow() { try { H.store.set(cKey(), JSON.stringify({ entities: activeEntities().map((e) => ({ id: e.id, label: entLabel(e) })) })); } catch { /* sin caché */ } }
    function cached() { try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); return c && Array.isArray(c.entities) ? c : null; } catch { return null; } }

    // ---- datos ----
    async function syncTz(st) {
        let tz = '';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* sin zona: se usa la que ya tiene guardada */ }
        if (!tz || tz === st.tz) return;
        try { const out = await H.api('PUT', '/inv/settings', { tz }); st.tz = tz; st.today = out.today; } catch (e) { if (e.code === 'UNAUTHENTICATED' || e.code === 'INV_OFF' || e.code === 'MUST_CHANGE_PIN') throw e; }
    }
    async function loadAll(seq) {
        const [summary, ents, list] = await Promise.all([H.api('GET', '/inv/summary'), H.api('GET', '/inv/entities'), H.api('GET', `/inv/expenses?filter=${I.filter}&limit=${PAGE}&offset=0`)]);
        if (seq !== undefined && seq !== I.seq) return;
        I.summary = summary; I.entities = ents.entities; I.list = list;
        I.status.limits = { ...(I.status.limits || {}), maxEntities: ents.maxEntities, entities: ents.active };
        cacheNow();
    }
    async function refresh() {
        const seq = ++I.seq;
        I.loading = true; I.error = '';
        try {
            let st;
            try { st = await H.api('GET', '/inv/status'); } catch (e) {
                const c = cached();
                if (e.code === 'OFFLINE' && c) { I.status = { offlineCache: true, limits: {}, catalogs: {} }; I.entities = c.entities.map((x) => ({ id: x.id, alias: x.label, name: x.label, archived: false, rfc: '', expenseCount: 0 })); return; }
                throw e;
            }
            if (seq !== I.seq) return;
            await syncTz(st);
            I.status = st;
            await loadAll(seq);
        } catch (e) {
            if (seq !== I.seq) return;
            if (!bad(e, true)) I.error = e.code === 'OFFLINE' ? T('i_loading_err') : err(e);
        } finally { if (seq === I.seq) { I.loading = false; repaint(); } }
    }
    async function reloadData(quiet) {
        if (!I.status || I.status.offlineCache) return;
        try { await loadAll(); } catch (e) { if (!bad(e, true) && !quiet) H.toast(err(e)); }
        repaint();
    }
    function open() {
        S.view = 'inv'; I.page = 'main'; I.filter = 'all'; I.form = null; I.entForm = null; I.detail = null; I.up = null; I.error = '';
        loadQueue();
        H.render(); window.scrollTo(0, 0);
        refresh().then(() => sync());
    }

    // ---- cola: enviar lo guardado sin internet (el servidor no duplica si el id se repite) ----
    async function sync() {
        if (I.syncing || !visible() || !I.queue.items.length || offline()) return;
        I.syncing = true; I.syncBlocked = ''; let sent = 0;
        try {
            while (I.queue.items.length) {
                const it = I.queue.items[0];
                try {
                    await H.api('POST', '/inv/expenses', { uid: it.uid, entityId: it.entityId, merchant: it.merchant, folio: it.folio, amount: it.amount, category: it.category, payMethod: it.payMethod, purchasedOn: it.purchasedOn, ...(it.deadlineOn ? { deadlineOn: it.deadlineOn } : {}), note: it.note });
                    I.queue.items.shift(); sent += 1; saveQueue();
                } catch (e) {
                    if (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN') { bad(e, true); break; }
                    if (e.code === 'INV_OFF') { bad(e, true); break; }
                    if (e.code === 'OFFLINE') break;
                    if (e.code === 'RATE_LIMIT') { setTimeout(sync, 30000); break; }
                    if ((e.status === 400 || e.status === 409) && VALIDATION.includes(e.code)) { I.queue.failed.push({ ...it, code: e.code }); I.queue.items.shift(); saveQueue(); continue; }
                    I.syncBlocked = e.code || 'ERROR'; break; // otro error del servidor: se conservan y se reintenta después
                }
            }
        } finally { I.syncing = false; }
        if (sent) { H.toast(T('i_sync_done', { n: sent })); if (S.view === 'inv') await reloadData(true); }
        else repaint();
    }
    function afterMe() { if (visible()) { loadQueue(); if (I.queue.items.length) sync(); } }
    function reset() { I.status = null; I.summary = null; I.list = null; I.entities = null; I.form = null; I.entForm = null; I.detail = null; I.up = null; I.page = 'main'; I.filter = 'all'; I.queue = { items: [], failed: [] }; I.error = ''; I.seq += 1; }
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`invq.${k}`); H.store.del(`inv.cache.${k}`); } }
    // Cuántos gastos guardados sin internet siguen sin enviarse (se lee del aparato: sirve aunque Facturas no se haya abierto en esta sesión). Cerrar sesión los borra, así que antes se avisa.
    function pendingCount() { loadQueue(); return I.queue.items.length; }
    // «Mis datos de Facturas» en «Yo»: solo si la persona tiene datos guardados (conteo > 0), aunque el servicio no esté disponible. Descargar y borrar siempre funcionan mientras haya sesión.
    function dataCard() {
        const inv = S.me && S.me.invoices;
        if (!inv || !inv.hasData) return '';
        return `<section class="mi-card" id="mi-inv-mydata"><h2>${esc(T('i_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(inv.visible ? T('i_data_hint') : T('i_data_yo', { n: inv.dataCount }))}</p>
            <button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="csv">${esc(T('i_dl_csv'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="zip">${esc(T('i_dl_zip'))}</button>
            <button type="button" class="mi-btn danger block" data-act="inv-data-ask">${esc(T('i_del_data'))}</button></section>`;
    }

    // ---- piezas de pantalla ----
    const logo = `<span class="mi-svc-logo fin-logo" style="--svc:#6B4FA0;--svc-ink:#ffffff" aria-hidden="true">${RECEIPT}</span>`;
    function tile() {
        return `<article class="mi-svc inv-tile">${logo}<div class="mi-svc-body"><strong>${esc(T('i_title'))}</strong><small>${esc(T('i_tile_sub'))}</small></div><div class="mi-svc-actions"><button type="button" class="mi-btn small" data-act="inv-open">${esc(T('open'))}</button></div></article>`;
    }
    const head = (backAct, backLabel) => `<div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="${backAct}">‹ ${esc(backLabel)}</button></div>`;
    const kv = (label, value) => (value ? `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>` : '');
    function pendingBox() {
        const n = I.queue.items.length; const f = I.queue.failed; let html = '';
        if (n) html += `<section class="mi-card fin-pending"><h3>${esc(T('i_pending', { n }))}</h3><p class="mi-muted" style="margin:0">${esc(T('i_pending_hint'))}</p>${I.syncBlocked ? `<p class="mi-muted" style="margin:0">${esc(T('i_sync_blocked', { why: err({ code: I.syncBlocked }) }))}</p>` : ''}<button type="button" class="mi-btn small ghost" data-act="inv-queue-discard">${esc(T('i_pending_discard'))}</button></section>`;
        if (f.length) html += `<section class="mi-card fin-failed"><h3>${esc(T('i_failed_title', { n: f.length }))}</h3><p class="mi-muted" style="margin:0">${esc(T('i_failed_hint'))}</p>${f.map((it, i) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(it.merchant)} · ${esc(it.amount)}</b><span>${esc(err({ code: it.code }))}</span></div><button type="button" class="mi-btn small ghost" data-act="inv-failed-discard" data-id="${i}">${esc(T('i_failed_discard'))}</button></div>`).join('')}</section>`;
        return html;
    }
    function expenseRow(e) {
        const ent = entById(e.entityId);
        const sub = [dayLabel(e.purchasedOn), ent ? entLabel(ent) : '', daysText(e)].filter(Boolean).join(' · ');
        return `<article class="fin-mov"><button type="button" class="inv-rowbtn" data-act="inv-detail" data-id="${esc(e.id)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(e.merchant)}</b><span>${esc(sub)}</span></span><span class="inv-right"><span class="fin-amt">${esc(money(e.amountCents))}</span>${pill(e.state)}</span></span></button></article>`;
    }
    function queuedRow(it) {
        const ent = entById(it.entityId);
        return `<article class="fin-mov pend"><div class="fin-row"><div class="fin-row-body"><b>${esc(it.merchant)}</b><span>${esc(dayLabel(it.purchasedOn))}${ent ? ` · ${esc(entLabel(ent))}` : ''} · ${esc(T('i_pending_tag'))}</span></div><span class="fin-amt">${esc(money(parseAmount(it.amount) || 0))}</span></div></article>`;
    }
    function summaryCard() {
        const s = I.summary; if (!s) return '';
        const c = s.counts;
        const stat = (label, n) => `<div><span>${esc(label)}</span><b>${esc(n)}</b></div>`;
        const soon = s.soon && s.soon.length ? `<h3>${esc(T('i_soon_title'))}</h3>${s.soon.map(expenseRow).join('')}` : '';
        return `<section class="mi-card"><h2>${esc(T('i_sum_title'))}</h2>${s.pendingCents ? `<p class="inv-big">${esc(T('i_sum_pending_amount', { amount: money(s.pendingCents) }))}</p>` : ''}
            <div class="inv-stat">${stat(T('i_sum_open'), c.to_request + c.requested)}${stat(T('i_sum_overdue'), c.overdue)}${stat(T('i_sum_problem'), c.problem)}${stat(T('i_sum_invoiced'), c.invoiced)}</div>${soon}</section>`;
    }
    function dataSection() {
        return `<section class="mi-card"><h3>${esc(T('i_data_title'))}</h3><p class="mi-muted" style="margin:0">${esc(T('i_data_hint'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="csv">${esc(T('i_dl_csv'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="zip">${esc(T('i_dl_zip'))}</button>
            <button type="button" class="mi-btn danger block" data-act="inv-data-ask">${esc(T('i_del_data'))}</button><p class="mi-note">${esc(T('i_legal'))}</p></section>`;
    }
    function mainView() {
        const st = I.status;
        const top = `${head('inv-home', T('i_home'))}<h1>${esc(T('i_title'))}</h1>`;
        if (!st) return `<main class="mi-main">${top}${I.error ? `<p class="mi-err" role="alert">${esc(I.error)}</p><button type="button" class="mi-btn block" data-act="inv-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const off = offline() || st.offlineCache ? `<p class="mi-note" role="status">${esc(T('i_offline'))}</p>` : '';
        const addBtn = activeEntities().length ? `<button type="button" class="mi-btn block fin-add" data-act="inv-add">${esc(T('i_add_expense'))}</button>` : '';
        if (st.offlineCache) {
            const rows = I.queue.items.map(queuedRow).join('');
            return `<main class="mi-main">${top}${off}${pendingBox()}${rows ? `<section class="mi-card">${rows}</section>` : ''}${addBtn}</main>`;
        }
        const noEnt = !(I.entities || []).length; const allArchived = !noEnt && !activeEntities().length;
        const entCard = noEnt || allArchived ? `<section class="mi-card"><h2>${esc(T('i_noent_title'))}</h2><p style="margin:0">${esc(T(noEnt ? 'i_noent_body' : 'i_noent_archived'))}</p><button type="button" class="mi-btn block" data-act="${noEnt ? 'inv-ent-new-first' : 'inv-ents'}">${esc(T(noEnt ? 'i_add_entity' : 'i_ents_btn'))}</button></section>` : '';
        const chips = `<div class="inv-chips" role="group" aria-label="${esc(T('i_filter_label'))}">${FILTERS.map((f) => `<button type="button" data-act="inv-filter" data-value="${f}" aria-pressed="${I.filter === f}">${esc(T(`i_f_${f}`))}</button>`).join('')}</div>`;
        const queued = I.queue.items.map(queuedRow).join('');
        const list = I.list
            ? (I.list.expenses.length || queued ? I.list.expenses.map(expenseRow).join('') + (I.list.expenses.length < I.list.total ? `<button type="button" class="mi-btn small ghost" data-act="inv-more">${esc(T('i_more'))}</button>` : '') : `<p class="mi-muted" style="margin:0">${esc(T(I.filter === 'all' ? 'i_empty' : 'i_empty_filter'))}</p>`)
            : `<p class="mi-muted" style="margin:0">${esc(T('loading'))}</p>`;
        return `<main class="mi-main">${top}<p class="mi-muted" style="margin:0">${esc(T('i_scope'))}</p>${off}${pendingBox()}${entCard}${noEnt ? '' : summaryCard()}
            ${noEnt ? '' : `<section class="mi-card"><h2>${esc(T('i_list_title'))}</h2>${chips}${I.error ? `<p class="mi-err" role="alert">${esc(I.error)}</p>` : ''}${queued}${list}</section>`}
            ${noEnt ? '' : `<button type="button" class="mi-btn ghost block" data-act="inv-ents">${esc(T('i_ents_btn'))}</button>`}${addBtn}${dataSection()}</main>`;
    }

    // ---- razones sociales ----
    function entitiesView() {
        const list = I.entities || []; const lim = (I.status && I.status.limits) || {}; const full = lim.maxEntities && activeEntities().length >= lim.maxEntities;
        const rows = list.map((e) => `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(entLabel(e))}</b><span>${esc(e.rfc)} · ${esc(T(e.kind === 'company' ? 'i_ent_kind_company' : 'i_ent_kind_person'))}</span>${e.alias ? `<span>${esc(e.name)}</span>` : ''}<span>${esc(e.expenseCount === 1 ? T('i_ent_count_one') : T('i_ent_count', { n: e.expenseCount }))}</span></div>
            <span class="inv-right"><span class="inv-pill muted" title="${esc(T('i_ent_nocert_hint'))}">${esc(T('i_ent_nocert'))}</span>${e.archived ? `<span class="inv-pill no_invoice">${esc(T('i_ent_archived'))}</span>` : ''}</span></div>
            <div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="inv-ent-edit" data-id="${esc(e.id)}">${esc(T('i_ent_edit'))}</button><button type="button" class="mi-btn small ghost" data-act="inv-ent-archive" data-id="${esc(e.id)}" data-value="${e.archived ? '0' : '1'}">${esc(T(e.archived ? 'i_ent_unarchive' : 'i_ent_archive'))}</button>${e.expenseCount === 0 ? `<button type="button" class="mi-btn small danger" data-act="inv-ent-del-ask" data-id="${esc(e.id)}">${esc(T('i_ent_delete'))}</button>` : ''}</div></article>`).join('');
        return `<main class="mi-main">${head('inv-ents-back', T('i_title'))}<h1>${esc(T('i_ents_title'))}</h1>
            <section class="mi-card">${lim.maxEntities ? `<p class="mi-muted" style="margin:0">${esc(T(full ? 'i_ent_limit_full' : 'i_ent_limit', { n: activeEntities().length, max: lim.maxEntities }))}</p>` : ''}${rows || `<p class="mi-muted" style="margin:0">${esc(T('i_noent_body'))}</p>`}</section>
            ${full ? '' : `<button type="button" class="mi-btn block" data-act="inv-ent-new">${esc(T('i_ent_new'))}</button>`}</main>`;
    }
    const blankEntity = () => ({ id: null, rfc: '', name: '', zip: '', regime: '', cfdiUse: 'G03', alias: '', email: '', error: '', busy: false });
    function entityFormView() {
        const f = I.entForm; const kind = rfcKind(f.rfc); const regimes = kind === 'company' ? REGIMES_COMPANY : REGIMES_PERSON;
        const opt = (code, current) => `<option value="${esc(code)}" ${code === current ? 'selected' : ''}>${esc(`${code} · ${catalogName(code)}`)}</option>`;
        return `<main class="mi-main">${head('inv-ent-cancel', T('i_ents_btn'))}<h1>${esc(T(f.id ? 'i_ent_edit_title' : 'i_ent_new'))}</h1>
            <form class="mi-card" id="mi-inv-ent-form" novalidate>
                <div class="mi-field"><label for="mi-inv-f-rfc">${esc(T('i_ent_rfc'))}</label><input id="mi-inv-f-rfc" type="text" data-iff="rfc" maxlength="13" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(f.rfc)}" ${f.id ? 'disabled' : ''}><span class="mi-muted">${esc(T('i_ent_rfc_hint'))}</span></div>
                <div class="mi-field"><label for="mi-inv-f-name">${esc(T('i_ent_name'))}</label><input id="mi-inv-f-name" type="text" data-iff="name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(f.name)}"></div>
                <div class="mi-field"><label for="mi-inv-f-zip">${esc(T('i_ent_zip'))}</label><input id="mi-inv-f-zip" type="text" inputmode="numeric" data-iff="zip" maxlength="5" autocomplete="off" value="${esc(f.zip)}"></div>
                <div class="mi-field"><label for="mi-inv-f-regime">${esc(T('i_ent_regime'))}</label><select id="mi-inv-f-regime" data-iff="regime"><option value="">${esc(T('i_ent_regime_pick'))}</option>${regimes.map((c) => opt(c, f.regime)).join('')}</select><span class="mi-muted">${esc(T('i_ent_regime_note'))}</span></div>
                <div class="mi-field"><label for="mi-inv-f-use">${esc(T('i_ent_use'))}</label><select id="mi-inv-f-use" data-iff="cfdiUse">${USES.map((c) => opt(c, f.cfdiUse)).join('')}</select></div>
                <div class="mi-field"><label for="mi-inv-f-alias">${esc(T('i_ent_alias'))}</label><input id="mi-inv-f-alias" type="text" data-iff="alias" maxlength="${ALIAS_MAX}" autocomplete="off" value="${esc(f.alias)}"></div>
                <div class="mi-field"><label for="mi-inv-f-email">${esc(T('i_ent_email'))}</label><input id="mi-inv-f-email" type="text" inputmode="email" data-iff="email" maxlength="${EMAIL_MAX}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(f.email)}"></div>
                ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'i_saving' : 'i_ent_save'))}</button></form></main>`;
    }
    function validateEntity(f) {
        const rfc = f.rfc.trim();
        if (!f.id && (rfc.length < 12 || rfc.length > 13)) return 'i_e_RFC';
        if (!f.name.trim() || Array.from(f.name).length > NAME_MAX || looksLikeCard(f.name)) return 'i_e_NAME';
        if (!/^\d{5}$/.test(f.zip.trim())) return 'i_e_ZIP';
        if (!f.regime) return 'i_e_REGIME';
        if (f.alias && Array.from(f.alias).length > ALIAS_MAX) return 'i_e_ALIAS';
        return '';
    }
    async function saveEntity() {
        const f = I.entForm; if (!f || f.busy) return;
        const bad1 = validateEntity(f);
        if (bad1) { f.error = T(bad1); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        const body = { name: f.name.trim(), zip: f.zip.trim(), regime: f.regime, cfdiUse: f.cfdiUse, alias: f.alias.trim(), email: f.email.trim() };
        try {
            if (f.id) await H.api('PUT', `/inv/entities/${encodeURIComponent(f.id)}`, body);
            else await H.api('POST', '/inv/entities', { rfc: f.rfc.trim(), ...body });
            I.entForm = null; I.page = I.entFrom === 'main' ? 'main' : 'ents'; H.toast(T('i_ent_saved')); H.render(); window.scrollTo(0, 0); reloadData(true);
        } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = err(e); H.render(); }
    }
    async function archiveEntity(id, archived) {
        try { await H.api('POST', `/inv/entities/${encodeURIComponent(id)}/archive`, { archived }); H.toast(T(archived ? 'i_ent_archived_ok' : 'i_ent_unarchived_ok')); await reloadData(true); } catch (e) { bad(e); }
    }
    async function deleteEntity(id) {
        S.modal = null;
        try { await H.api('DELETE', `/inv/entities/${encodeURIComponent(id)}`); H.toast(T('i_ent_deleted')); } catch (e) { if (bad(e)) return; }
        H.render(); reloadData(true);
    }

    // ---- registrar / editar un gasto ----
    const defaultEntity = () => { const act = activeEntities(); return act.find((e) => e.id === I.lastEntity) ? I.lastEntity : (act[0] ? act[0].id : 0); };
    const blankForm = () => ({ id: null, uid: newUid(), entityId: defaultEntity(), merchant: '', folio: '', amount: '', category: 'food', payMethod: 'cash', purchasedOn: localDate(), deadlineOn: '', note: '', error: '', busy: false, dup: null, orig: null, status: 'to_request' });
    function expenseFormView() {
        const f = I.form; const invoiced = f.status === 'invoiced'; const entLocked = f.status === 'requested' || invoiced;
        const ents = I.entities && I.entities.length ? (f.id ? I.entities : activeEntities()) : [];
        const dup = f.dup ? `<div class="fin-warn" role="alert"><b>${esc(T('i_dup_title'))}</b> ${esc(T('i_dup_text', { merchant: f.dup.merchant || f.merchant, date: dayLabel(f.dup.purchasedOn) }))}<div class="mi-actions"><button type="button" class="mi-btn small" data-act="inv-detail" data-id="${esc(f.dup.id)}">${esc(T('i_dup_open'))}</button></div></div>` : '';
        const dis = invoiced ? 'disabled' : '';
        return `<main class="mi-main">${head('inv-add-back', T(f.id ? 'i_d_back' : 'i_title'))}<h1>${esc(T(f.id ? 'i_exp_edit' : 'i_exp_new'))}</h1>
            <form class="mi-card" id="mi-inv-exp-form" novalidate>
                ${invoiced ? `<p class="mi-note">${esc(T('i_locked_hint'))}</p>` : ''}
                <div class="mi-field"><label for="mi-inv-f-entity">${esc(T('i_exp_entity'))}</label><select id="mi-inv-f-entity" data-iff="entityId" ${entLocked ? 'disabled' : ''}>${ents.map((e) => `<option value="${esc(e.id)}" ${e.id === f.entityId ? 'selected' : ''}>${esc(entLabel(e) + (e.rfc ? ` · ${e.rfc}` : ''))}</option>`).join('')}</select>${f.status === 'requested' ? `<span class="mi-muted">${esc(T('i_entity_locked_hint'))}</span>` : ''}</div>
                <div class="mi-field"><label for="mi-inv-f-merchant">${esc(T('i_exp_merchant'))}</label><input id="mi-inv-f-merchant" type="text" data-iff="merchant" maxlength="${MERCHANT_MAX}" autocomplete="off" value="${esc(f.merchant)}" ${dis}></div>
                <div class="mi-field"><label for="mi-inv-f-folio">${esc(T('i_exp_folio'))}</label><input id="mi-inv-f-folio" type="text" data-iff="folio" maxlength="${FOLIO_MAX}" autocomplete="off" autocapitalize="characters" value="${esc(f.folio)}" ${dis}><span class="mi-muted">${esc(T('i_exp_folio_hint'))}</span></div>
                <div class="mi-field"><label for="mi-inv-f-amount">${esc(T('i_exp_amount'))}</label><input id="mi-inv-f-amount" class="fin-big" type="text" inputmode="decimal" data-iff="amount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.amount)}" ${dis}></div>
                <div class="mi-field"><label for="mi-inv-f-cat">${esc(T('i_exp_cat'))}</label><select id="mi-inv-f-cat" data-iff="category" ${dis}>${CATEGORIES.map((c) => `<option value="${c}" ${c === f.category ? 'selected' : ''}>${esc(catName(c))}</option>`).join('')}</select></div>
                <div class="mi-field"><label for="mi-inv-f-pay">${esc(T('i_exp_pay'))}</label><select id="mi-inv-f-pay" data-iff="payMethod" ${dis}>${PAY.map((c) => `<option value="${c}" ${c === f.payMethod ? 'selected' : ''}>${esc(payName(c))}</option>`).join('')}</select></div>
                <div class="mi-field"><label for="mi-inv-f-date">${esc(T('i_exp_date'))}</label><input id="mi-inv-f-date" type="date" data-iff="purchasedOn" max="${dayShift(1)}" value="${esc(f.purchasedOn)}" ${dis}></div>
                <div class="mi-field"><label for="mi-inv-f-deadline">${esc(T('i_exp_deadline'))}</label><input id="mi-inv-f-deadline" type="date" data-iff="deadlineOn" value="${esc(f.deadlineOn)}" ${dis}><span class="mi-muted">${esc(T('i_exp_deadline_hint'))}</span></div>
                <div class="mi-field"><label for="mi-inv-f-note">${esc(T('i_exp_note'))}</label><input id="mi-inv-f-note" type="text" data-iff="note" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"><span class="mi-muted">${esc(T('i_exp_note_hint'))}</span></div>
                ${dup}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'i_saving' : 'i_save'))}</button></form></main>`;
    }
    function startForm(e) {
        const f = blankForm();
        if (e) Object.assign(f, { id: e.id, uid: e.uid, entityId: e.entityId, merchant: e.merchant, folio: e.folio, amount: centsText(e.amountCents), category: e.category, payMethod: e.payMethod, purchasedOn: e.purchasedOn, deadlineOn: e.deadlineOn || '', note: e.note, status: e.status });
        if (e) f.orig = { entityId: f.entityId, merchant: f.merchant, folio: f.folio, amount: f.amount, category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, deadlineOn: f.deadlineOn, note: f.note };
        I.form = f; I.page = 'add'; H.render(); window.scrollTo(0, 0);
    }
    function validateForm(f) {
        if (!f.entityId) return 'i_e_ENTITY';
        if (!f.merchant.trim() || Array.from(f.merchant).length > MERCHANT_MAX || looksLikeCard(f.merchant)) return 'i_e_MERCHANT';
        if (parseAmount(f.amount) === null) return 'i_e_AMOUNT';
        if (!validDate(f.purchasedOn) || f.purchasedOn > dayShift(1)) return 'i_e_DATE';
        if (f.deadlineOn && (!validDate(f.deadlineOn) || f.deadlineOn < f.purchasedOn)) return 'i_e_DEADLINE';
        if (Array.from(f.note).length > NOTE_MAX || looksLikeCard(f.note)) return looksLikeCard(f.note) ? 'i_e_CARD_NUMBER' : 'i_e_NOTE';
        return '';
    }
    async function saveForm() {
        const f = I.form; if (!f || f.busy) return;
        const invalid = f.status === 'invoiced' ? (Array.from(f.note).length > NOTE_MAX ? 'i_e_NOTE' : looksLikeCard(f.note) ? 'i_e_CARD_NUMBER' : '') : validateForm(f);
        if (invalid) { f.error = T(invalid); H.render(); return; }
        f.error = ''; f.dup = null;
        if (f.id) {
            if (offline()) { f.error = T('i_offline'); H.render(); return; }
            const mine = { entityId: f.entityId, merchant: f.merchant.trim(), folio: f.folio.trim(), amount: f.amount ? normAmount(f.amount) : '', category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, deadlineOn: f.deadlineOn, note: f.note };
            const body = {};
            if (f.status === 'invoiced') { if (mine.note !== f.orig.note) body.note = mine.note; } else {
                Object.keys(mine).forEach((k) => { const before = k === 'amount' ? normAmount(f.orig.amount) : String(f.orig[k] == null ? '' : f.orig[k]); if (String(mine[k]) !== before) body[k] = mine[k]; });
                if ('deadlineOn' in body && !body.deadlineOn) delete body.deadlineOn; // vaciar la fecha límite no cambia nada: el servidor la vuelve a calcular al cambiar la fecha de compra
            }
            if (!Object.keys(body).length) { I.form = null; I.page = 'detail'; H.render(); return; }
            f.busy = true; H.render();
            try {
                await H.api('PUT', `/inv/expenses/${encodeURIComponent(f.id)}`, body);
                I.form = null; I.page = 'detail'; H.toast(T('i_edited')); H.render(); loadDetail(); reloadData(true);
            } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = err(e); if (e.code === 'DUPLICATE' && e.existing) f.dup = e.existing; H.render(); }
            return;
        }
        if (offline()) { enqueue(f); return; }
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/inv/expenses', { uid: f.uid, entityId: f.entityId, merchant: f.merchant.trim(), folio: f.folio.trim(), amount: normAmount(f.amount), category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, ...(f.deadlineOn ? { deadlineOn: f.deadlineOn } : {}), note: f.note });
            I.lastEntity = f.entityId; void out;
            I.form = null; I.page = 'main'; H.toast(T('i_saved')); H.render(); window.scrollTo(0, 0); reloadData(true);
        } catch (e) {
            if (e.code === 'OFFLINE') { f.busy = false; enqueue(f); return; }
            if (bad(e, true)) return;
            f.busy = false;
            if (e.code === 'DUPLICATE' && e.existing) { f.dup = e.existing; f.error = ''; } else f.error = err(e);
            H.render();
        }
    }
    function enqueue(f) {
        if (!I.queue.items.some((it) => it.uid === f.uid)) I.queue.items.push({ uid: f.uid, entityId: f.entityId, merchant: f.merchant.trim(), folio: f.folio.trim(), amount: normAmount(f.amount), category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, deadlineOn: f.deadlineOn || '', note: f.note, ts: Date.now() });
        saveQueue(); I.lastEntity = f.entityId; I.form = null; I.page = 'main'; H.toast(T('i_saved_offline')); H.render(); window.scrollTo(0, 0);
    }
    async function moreExpenses() {
        try { const out = await H.api('GET', `/inv/expenses?filter=${I.filter}&limit=${PAGE}&offset=${I.list.expenses.length}`); I.list = { ...out, expenses: I.list.expenses.concat(out.expenses) }; H.render(); } catch (e) { bad(e); }
    }
    async function setFilter(value) {
        if (!FILTERS.includes(value)) return;
        I.filter = value; I.list = null; H.render();
        try { I.list = await H.api('GET', `/inv/expenses?filter=${value}&limit=${PAGE}&offset=0`); } catch (e) { if (!bad(e, true)) I.error = err(e); }
        H.render();
    }

    // ---- el detalle de un gasto ----
    async function openDetail(id) {
        I.page = 'detail'; I.detail = { id: Number(id), expense: null, events: [], loading: true, error: '' }; I.up = null; I.form = null; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        await loadDetail();
    }
    async function loadDetail() {
        const d = I.detail; if (!d) return;
        try { const out = await H.api('GET', `/inv/expenses/${d.id}`); if (I.detail !== d) return; d.expense = out.expense; d.events = out.events; d.loading = false; d.error = ''; } catch (e) {
            if (I.detail !== d) return;
            if (bad(e, true)) return;
            d.loading = false; d.error = e.status === 404 ? T('i_e_NOT_FOUND') : err(e);
        }
        if (S.view === 'inv' && !S.modal && I.page === 'detail') H.render();
    }
    const probText = (code, e, ent) => {
        const key = `i_pr_${code}`;
        return T(key) !== key ? T(key, { rfc: ent ? ent.rfc : '', zip: ent ? ent.zip : '', regime: ent ? ent.regime : '', total: money(e.amountCents) }) : T('i_pr_other');
    };
    function uploadCard() {
        const u = I.up; if (!u) return '';
        const slot = (kind, label, file) => `<div class="inv-file"><div class="inv-file-body"><b>${esc(label)}</b><span class="mi-muted">${esc(file ? file.name : T('i_up_none'))}</span></div><span class="inv-file-actions"><button type="button" class="mi-btn small ghost" data-act="inv-up-pick" data-value="${kind}" ${u.busy ? 'disabled' : ''}>${esc(T(file ? 'i_up_change' : 'i_up_pick'))}</button>${file && kind === 'pdf' ? `<button type="button" class="mi-btn small ghost" data-act="inv-up-clear" data-value="pdf" ${u.busy ? 'disabled' : ''}>${esc(T('i_up_remove'))}</button>` : ''}</span></div>`;
        return `<section class="mi-card" id="mi-inv-upload"><h2>${esc(T('i_up_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_up_hint'))}</p>${slot('xml', T('i_up_xml'), u.xml)}${slot('pdf', T('i_up_pdf'), u.pdf)}
            ${u.error ? `<p class="mi-err" role="alert">${esc(u.error)}</p>` : ''}<div class="mi-actions"><button type="button" class="mi-btn" data-act="inv-up-go" ${u.busy ? 'disabled' : ''}>${esc(T(u.busy ? 'i_up_busy' : 'i_up_go'))}</button><button type="button" class="mi-btn ghost" data-act="inv-up-cancel" ${u.busy ? 'disabled' : ''}>${esc(T('i_up_cancel'))}</button></div></section>`;
    }
    function detailView() {
        const d = I.detail; const back = head('inv-detail-back', T('i_title'));
        if (!d || d.loading) return `<main class="mi-main">${back}<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        if (d.error || !d.expense) return `<main class="mi-main">${back}<p class="mi-err" role="alert">${esc(d.error || T('i_e_NOT_FOUND'))}</p></main>`;
        const e = d.expense; const ent = entById(e.entityId); const st = e.status;
        const btn = (act, key, cls, extra) => `<button type="button" class="mi-btn ${cls || ''} block" data-act="${act}" data-id="${esc(e.id)}" ${extra || ''}>${esc(T(key))}</button>`;
        const act = [];
        if (st === 'to_request' || st === 'problem') act.push(btn('inv-status', 'i_a_request', '', 'data-value="request"'));
        if (st === 'requested') act.push(btn('inv-status', 'i_a_unrequest', 'ghost', 'data-value="unrequest"'));
        if (st === 'to_request' || st === 'requested' || st === 'problem') { act.push(btn('inv-up-open', st === 'problem' ? 'i_a_upload_again' : 'i_a_upload', st === 'requested' ? '' : 'ghost')); act.push(btn('inv-status', 'i_a_no_invoice', 'ghost', 'data-value="no_invoice"')); }
        if (st === 'no_invoice') act.push(btn('inv-status', 'i_a_reopen', '', 'data-value="reopen"'));
        const problems = st === 'problem' && e.problems && e.problems.length ? `<section class="mi-card fin-failed"><h2>${esc(T('i_prob_title'))}</h2><ul class="inv-probs">${e.problems.map((c) => `<li>${esc(probText(c, e, ent))}</li>`).join('')}</ul><p class="mi-muted" style="margin:0">${esc(T('i_prob_hint'))}</p></section>` : '';
        const files = st === 'invoiced' ? `<section class="mi-card"><h2>${esc(T('i_s_invoiced'))}</h2>
            ${btn('inv-file', 'i_a_dl_xml', 'ghost', 'data-value="xml"')}${e.hasPdf ? `${btn('inv-file', 'i_a_dl_pdf', 'ghost', 'data-value="pdf"')}${btn('inv-pdf-rm', 'i_a_rm_pdf', 'ghost')}` : btn('inv-pdf-add', 'i_a_add_pdf', 'ghost')}${btn('inv-rm-ask', 'i_a_rm_invoice', 'danger')}</section>` : '';
        const events = d.events.length ? `<section class="mi-card"><h3>${esc(T('i_d_events'))}</h3><ul class="inv-events">${d.events.map((ev) => { const k = `i_ev_${ev.kind}`; return `<li><span>${esc(stamp(ev.at))}</span><b>${esc(T(k) !== k ? T(k) : ev.kind)}</b></li>`; }).join('')}</ul></section>` : '';
        return `<main class="mi-main">${back}<div class="inv-title"><h1>${esc(e.merchant)}</h1>${pill(e.state)}</div>
            <section class="mi-card"><div class="inv-kv">${kv(T('i_d_total'), money(e.amountCents))}${kv(T('i_d_date'), dayLabel(e.purchasedOn))}${kv(T('i_d_entity'), ent ? `${entLabel(ent)} · ${ent.rfc}` : '')}${kv(T('i_d_folio'), e.folio)}${kv(T('i_d_cat'), catName(e.category))}${kv(T('i_d_pay'), payName(e.payMethod))}${kv(T('i_d_note'), e.note)}
                ${st === 'to_request' || st === 'requested' || st === 'problem' ? kv(T('i_d_deadline'), `${dayLabel(e.deadlineOn)}${daysText(e) ? ` · ${daysText(e)}` : ''}`) : ''}${kv(T('i_d_requested'), e.requestedAt ? stamp(e.requestedAt) : '')}${kv(T('i_d_invoiced'), e.invoicedAt ? stamp(e.invoicedAt) : '')}${kv(T('i_d_issuer'), e.issuerName)}${kv(T('i_d_uuid'), e.uuid)}</div></section>
            ${problems}${act.length ? `<section class="mi-card">${act.join('')}</section>` : ''}${uploadCard()}${files}${events}
            <section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="inv-edit" data-id="${esc(e.id)}">${esc(T('i_a_edit'))}</button><button type="button" class="mi-btn danger block" data-act="inv-del-ask" data-id="${esc(e.id)}">${esc(T('i_a_delete'))}</button></section></main>`;
    }
    async function doStatus(id, action) {
        try { await H.api('POST', `/inv/expenses/${encodeURIComponent(id)}/status`, { action }); H.toast(T('i_status_done')); await loadDetail(); reloadData(true); } catch (e) { if (!bad(e)) loadDetail(); }
    }
    async function deleteExpense(id) {
        S.modal = null;
        try { await H.api('DELETE', `/inv/expenses/${encodeURIComponent(id)}`); I.detail = null; I.page = 'main'; H.toast(T('i_deleted')); H.render(); window.scrollTo(0, 0); reloadData(true); } catch (e) { if (bad(e)) return; H.render(); }
    }
    // elegir un archivo del aparato (sin subirlo todavía)
    function pickFile(accept, done) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = accept; el.hidden = true;
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) done(file); });
        document.body.appendChild(el); el.click();
    }
    const readText = (file) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result || '')); fr.onerror = () => reject(new Error('read')); fr.readAsText(file, 'UTF-8'); });
    const readBase64 = (file) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result || '').replace(/^data:[^,]*,/, '')); fr.onerror = () => reject(new Error('read')); fr.readAsDataURL(file); });
    function pickForUpload(kind) {
        const u = I.up; if (!u) return;
        pickFile(kind === 'xml' ? '.xml,text/xml,application/xml' : '.pdf,application/pdf', async (file) => {
            if (!I.up) return;
            if (!sizeOk(file, kind === 'xml' ? XML_MAX : PDF_MAX)) { I.up.error = T(kind === 'xml' ? 'i_up_xml_big' : 'i_up_pdf_big'); H.render(); return; }
            try { if (kind === 'xml') I.up.xml = { name: file.name, text: await readText(file) }; else I.up.pdf = { name: file.name, b64: await readBase64(file) }; I.up.error = ''; } catch { if (I.up) I.up.error = T('i_up_read'); }
            if (I.up) H.render();
        });
    }
    async function submitUpload() {
        const u = I.up; const d = I.detail; if (!u || !d || u.busy) return;
        if (!u.xml) { u.error = T('i_up_need_xml'); H.render(); return; }
        if (offline()) { u.error = T('i_up_offline'); H.render(); return; }
        u.busy = true; u.error = ''; H.render();
        try {
            await H.api('PUT', `/inv/expenses/${d.id}/invoice`, { xml: u.xml.text, ...(u.pdf ? { pdf: u.pdf.b64 } : {}) });
            I.up = null; H.toast(T('i_up_ok')); await loadDetail(); reloadData(true);
        } catch (e) {
            if (e.code === 'INVOICE_PROBLEM') { I.up = null; await loadDetail(); reloadData(true); H.render(); window.scrollTo(0, 0); return; } // el gasto quedó «Con problema»: el detalle muestra las razones exactas
            if (bad(e, true)) return;
            u.busy = false; u.error = err(e); H.render();
        }
    }
    async function addPdf(id) {
        pickFile('.pdf,application/pdf', async (file) => {
            if (!sizeOk(file, PDF_MAX)) { H.toast(T('i_up_pdf_big')); return; }
            try { await H.api('PUT', `/inv/expenses/${encodeURIComponent(id)}/pdf`, { pdf: await readBase64(file) }); H.toast(T('i_pdf_done')); await loadDetail(); } catch (e) { if (e && e.message === 'read') H.toast(T('i_up_read')); else bad(e); }
        });
    }
    async function removePdf(id) { try { await H.api('DELETE', `/inv/expenses/${encodeURIComponent(id)}/pdf`); H.toast(T('i_pdf_removed')); await loadDetail(); } catch (e) { bad(e); } }
    async function removeInvoice(id) {
        S.modal = null;
        try { await H.api('DELETE', `/inv/expenses/${encodeURIComponent(id)}/invoice`); H.toast(T('i_invoice_removed')); await loadDetail(); reloadData(true); } catch (e) { if (bad(e)) return; }
        H.render();
    }
    function saveBlob(blob, name) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        H.toast(T('i_dl_done'));
    }
    async function download(path, name) {
        try {
            const res = await H.rawGet(path);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            saveBlob(await res.blob(), name);
        } catch (e) { bad(e); }
    }
    const downloadAll = (kind) => (kind === 'zip' ? download(`/inv/export.zip?lang=${H.lang()}`, H.lang() === 'en' ? 'my-invoices.zip' : 'mis-facturas.zip') : download(`/inv/export?lang=${H.lang()}`, H.lang() === 'en' ? 'my-expenses-and-invoices.csv' : 'mis-gastos-y-facturas.csv'));
    async function submitData() {
        const errEl = document.getElementById('mi-inv-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/inv/data', { pin: document.getElementById('mi-inv-data-pin').value });
            const inInv = S.view === 'inv'; // se borró desde Facturas o desde «Yo» (Mis datos de Facturas)
            S.modal = null; purgeLocal(); reset();
            H.toast(T('i_del_data_done'));
            if (inInv) open(); else { H.render(); H.reloadMe(); } // desde «Yo» no se abre el servicio: solo se vuelve a leer la cuenta para que «Mis datos de Facturas» desaparezca
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }

    // ---- ventanas ----
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, doAct, doLabel, id) => shell(`<h2>${esc(title)}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${doAct}" data-id="${esc(id || '')}">${esc(doLabel)}</button></div>`);
        if (m.type === 'inv-del') return ask(T('i_del_ask'), 'inv-del-do', T('i_a_delete'), m.id);
        if (m.type === 'inv-entdel') return ask(T('i_ent_delete_ask'), 'inv-ent-del-do', T('i_ent_delete'), m.id);
        if (m.type === 'inv-rm') return ask(T('i_rm_ask'), 'inv-rm-do', T('i_a_rm_invoice'), m.id);
        if (m.type === 'inv-queue') return ask(T('i_pending_ask'), 'inv-queue-discard-do', T('i_pending_discard'), '');
        if (m.type === 'inv-logout') return shell(`<h2>${esc(T('i_logout_title', { n: m.n }))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_logout_body'))}</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('i_logout_cancel'))}</button><button type="button" class="mi-btn danger" data-act="inv-logout-do">${esc(T('i_logout_yes'))}</button></div>`);
        if (m.type === 'inv-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-inv-data-form" role="dialog" aria-modal="true"><h2>${esc(T('i_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_del_data_ask'))}</p><div class="mi-field"><label for="mi-inv-data-pin">${esc(T('fPin'))}</label><input id="mi-inv-data-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-inv-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('no'))}</button><button type="submit" class="mi-btn danger">${esc(T('i_del_data_btn'))}</button></div></form></div>`;
        return '';
    }

    function view() {
        if (I.page === 'detail') return detailView();
        if (I.page === 'add' && I.form) return expenseFormView();
        if (I.page === 'ent' && I.entForm) return entityFormView();
        if (I.page === 'ents') return entitiesView();
        return mainView();
    }

    // ---- eventos que mi-app.js nos pasa ----
    async function click(act, el) {
        const v = el.dataset.value; const id = el.dataset.id;
        switch (act) {
            case 'inv-open': open(); break;
            case 'inv-home': S.view = ''; S.tab = 'home'; I.page = 'main'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-retry': I.error = ''; I.status = null; H.render(); refresh(); break;
            case 'inv-filter': await setFilter(v); break;
            case 'inv-more': await moreExpenses(); break;
            case 'inv-add': startForm(null); break;
            case 'inv-add-back': { const back = I.form && I.form.id ? 'detail' : 'main'; I.form = null; I.page = back; H.render(); break; }
            case 'inv-ents': I.page = 'ents'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-ents-back': I.page = 'main'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-ent-new': case 'inv-ent-new-first': I.entForm = blankEntity(); I.entFrom = act === 'inv-ent-new-first' ? 'main' : 'ents'; I.page = 'ent'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-ent-edit': { const e = entById(Number(id)); if (e) { I.entForm = { ...blankEntity(), id: e.id, rfc: e.rfc, name: e.name, zip: e.zip, regime: e.regime, cfdiUse: e.cfdiUse || 'G03', alias: e.alias || '', email: e.email || '' }; I.entFrom = 'ents'; I.page = 'ent'; H.render(); window.scrollTo(0, 0); } break; }
            case 'inv-ent-cancel': I.entForm = null; I.page = I.entFrom === 'main' ? 'main' : 'ents'; H.render(); break;
            case 'inv-ent-archive': await archiveEntity(Number(id), v === '1'); break;
            case 'inv-ent-del-ask': S.modal = { type: 'inv-entdel', id }; H.render(); break;
            case 'inv-ent-del-do': await deleteEntity(id); break;
            case 'inv-detail': await openDetail(id); break;
            case 'inv-detail-back': I.detail = null; I.up = null; I.page = 'main'; H.render(); window.scrollTo(0, 0); reloadData(true); break;
            case 'inv-edit': if (I.detail && I.detail.expense) startForm(I.detail.expense); break;
            case 'inv-del-ask': S.modal = { type: 'inv-del', id }; H.render(); break;
            case 'inv-del-do': await deleteExpense(id); break;
            case 'inv-status': await doStatus(id, v); break;
            case 'inv-up-open': I.up = { xml: null, pdf: null, busy: false, error: '' }; H.render(); { const c = document.getElementById('mi-inv-upload'); if (c) c.scrollIntoView({ block: 'center' }); } break;
            case 'inv-up-cancel': I.up = null; H.render(); break;
            case 'inv-up-pick': pickForUpload(v); break;
            case 'inv-up-clear': if (I.up) { I.up.pdf = null; H.render(); } break;
            case 'inv-up-go': await submitUpload(); break;
            case 'inv-pdf-add': await addPdf(id); break;
            case 'inv-pdf-rm': await removePdf(id); break;
            case 'inv-file': await download(`/inv/expenses/${encodeURIComponent(id)}/files/${v === 'pdf' ? 'pdf' : 'xml'}`, `factura-${id}.${v === 'pdf' ? 'pdf' : 'xml'}`); break;
            case 'inv-rm-ask': S.modal = { type: 'inv-rm', id }; H.render(); break;
            case 'inv-rm-do': await removeInvoice(id); break;
            case 'inv-download': await downloadAll(v); break;
            case 'inv-data-ask': S.modal = { type: 'inv-data' }; H.render(); break;
            case 'inv-logout-do': await H.doLogout(); break;
            case 'inv-queue-discard': S.modal = { type: 'inv-queue' }; H.render(); break;
            case 'inv-queue-discard-do': I.queue.items = []; saveQueue(); S.modal = null; H.render(); break;
            case 'inv-failed-discard': I.queue.failed.splice(Number(id), 1); saveQueue(); H.render(); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-exp-form') saveForm();
        else if (form.id === 'mi-inv-ent-form') saveEntity();
        else if (form.id === 'mi-inv-data-form') submitData();
    }
    // al escribir solo se actualiza lo que se guarda (sin repintar la pantalla, así no se pierde el cursor)
    function field(el) {
        if (el.id === 'mi-inv-data-pin') { el.value = el.value.replace(/\D+/g, '').slice(0, 6); return true; }
        const ff = el.dataset && el.dataset.iff; // OJO: no se llama data-ff porque mi-fin.js atiende (y se traga) todo input con ese atributo
        if (!ff) return false;
        const e = I.entForm; const f = I.form;
        if (e && I.page === 'ent') {
            if (ff === 'rfc') { el.value = el.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, '').slice(0, 13); e.rfc = el.value; }
            else if (ff === 'zip') { el.value = el.value.replace(/\D+/g, '').slice(0, 5); e.zip = el.value; }
            else if (ff in e) e[ff] = el.value;
            return true;
        }
        if (f && I.page === 'add') {
            if (ff === 'amount') { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); f.amount = el.value; }
            else if (ff === 'entityId') f.entityId = Number(el.value);
            else if (ff in f) f[ff] = el.value;
            if (ff === 'purchasedOn' || ff === 'merchant' || ff === 'folio') f.dup = null;
        }
        return true;
    }
    // al terminar de escribir el RFC se repinta el formulario: según tenga 12 o 13 caracteres cambia la lista de regímenes que le corresponden
    function changed(event) {
        const el = event.target;
        field(el);
        if (el.dataset && el.dataset.iff === 'rfc' && I.entForm && I.page === 'ent') {
            const regimes = rfcKind(I.entForm.rfc) === 'company' ? REGIMES_COMPANY : REGIMES_PERSON;
            if (I.entForm.regime && !regimes.includes(I.entForm.regime)) I.entForm.regime = '';
            H.render();
        }
        return !!(el.dataset && (el.dataset.iff || el.id === 'mi-inv-data-pin'));
    }
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); repaint(); } });
    window.addEventListener('offline', () => { repaint(); });
    return { visible, tile, view, modal, click, submit, input: (event) => field(event.target), change: changed, afterMe, reset, purgeLocal, open, pendingCount, dataCard };
};
})();
