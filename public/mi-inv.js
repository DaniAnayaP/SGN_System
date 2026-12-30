// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, pieza 1 (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiInv, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endInvoicesRoutes.js (/api/public/mi/inv/*) y los datos son SOLO de la persona.
//   · «Mi RFC» (el RFC propio de la persona: persona física, uno solo) y «Mis RFC» (los demás: empresa, familiar…; el tope de activos, 20 por omisión, cuenta SOLO a «Mis RFC»): RFC, nombre, código postal fiscal, régimen y uso de la factura. Sin «Verificada»: se muestra «Sin constancia».
//   · Gastos: comercio, folio, total, categoría, forma de pago, fecha y fecha límite (por omisión, el fin del mes de la compra, la calcula el servidor). Estados: Falta pedirla → Pedida → Facturada, Con problema, Vencida, Sin factura.
//   · Subir la factura a mano: el XML (y el PDF si se quiere); el servidor compara RFC, código postal, régimen y total. Si no coincide, queda «Con problema» con las razones y NO se archiva nada.
//   · Sin internet SOLO la captura de gastos (sin archivos): se guarda en este aparato con un id que genera el aparato y se manda sola al volver la conexión; el servidor no duplica si se repite el id.
//   · SGN no emite facturas, no las valida ante el SAT y no da asesoría fiscal. Todo texto de la persona se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const CATEGORIES = ['food', 'transport', 'fuel', 'health', 'education', 'home', 'services', 'clothes', 'fun', 'work', 'other'];
const PAY = ['cash', 'debit', 'credit', 'transfer', 'other'];
const FILTERS = ['all', 'incomplete', 'open', 'overdue', 'invoiced', 'problem', 'no_invoice']; // «incomplete» = «Por completar» (gasto rápido, mi-inv-quick.js): el chip solo sale si hay de esos
const STATES = ['to_request', 'requested', 'invoiced', 'problem', 'overdue', 'no_invoice'];
const REGIMES_PERSON = ['605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '621', '622', '625', '626', '629', '630'];
const REGIMES_COMPANY = ['601', '603', '610', '620', '622', '623', '624', '626', '628', '629', '630'];
const USES = ['G01', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05', 'I06', 'I07', 'I08', 'D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'S01'];
const NOTE_MAX = 120; const MERCHANT_MAX = 80; const FOLIO_MAX = 40; const NAME_MAX = 150; const ALIAS_MAX = 30; const EMAIL_MAX = 100;
const XML_MAX = 1024 * 1024; const PDF_MAX = 3 * 1024 * 1024; const CS_PDF_MAX = 6 * 1024 * 1024; const CS_IMG_MAX = 7 * 1024 * 1024; const CS_IMG_SIDE = 2600; const MAX_CENTS = 9999999999; const PAGE = 50;
const VALIDATION = ['UID', 'ENTITY', 'MERCHANT', 'FOLIO', 'AMOUNT', 'CATEGORY', 'PAY', 'DATE', 'DEADLINE', 'NOTE', 'CARD_NUMBER', 'DUPLICATE', 'ENTITY_ARCHIVED', 'TOO_MANY_MONTH', 'TOO_MANY_TOTAL', 'VIATIC', 'CARD_LAST4', 'SCOPE', 'PAY_KIND', 'ENTITY_SCOPE', 'PROJECT', 'TRIP', 'PROJECT_CLOSED'];
// pieza 2
const SORTS = ['recent', 'due'];
const ALERT_KINDS = ['overdue', 'due0', 'due1', 'due3', 'problem', 'to_request', 'duplicate'];
const RULE_KINDS = ['viatic', 'card', 'category'];
const WINDOW_MODES = ['month', 'days', 'none'];
const CARD_PAY = ['debit', 'credit'];
const OPEN_STATES = ['to_request', 'requested', 'problem'];

const TXT = {
    es: {
        i_title: 'Facturas', i_tile_sub: 'Tus gastos, tus RFC y tus facturas', i_home: 'Inicio', i_loading_err: 'No se pudo cargar Facturas. Revisa tu conexión e intenta de nuevo.',
        i_scope: 'Aquí llevas la cuenta de lo que te falta pedir y de lo que ya te facturaron. SGN no emite facturas, no las valida ante el SAT y no da asesoría fiscal.', i_legal: '[POR CONFIRMAR con abogado] Aquí irá el aviso de privacidad de Facturas.',
        i_offline: 'Sin conexión. Los gastos que captures se guardan en este aparato y se envían solos al volver la señal. Para subir una factura (XML o PDF) hace falta internet.',
        i_s_to_request: 'Falta pedirla', i_s_requested: 'Pedida', i_s_invoiced: 'Facturada', i_s_problem: 'Con problema', i_s_overdue: 'Vencida', i_s_no_invoice: 'Sin factura',
        i_f_all: 'Todos', i_f_open: 'Por pedir', i_f_overdue: 'Vencidos', i_f_invoiced: 'Facturados', i_f_problem: 'Con problema', i_f_no_invoice: 'Sin factura', i_filter_label: 'Filtrar gastos',
        i_days_left: 'Quedan {n} días', i_days_one: 'Queda 1 día', i_days_zero: 'Vence hoy', i_days_over: 'Venció hace {n} días', i_days_over_one: 'Venció ayer',
        i_list_title: 'Mis gastos', i_sum_title: 'Resumen', i_sum_pending: 'Por facturar', i_sum_open: 'Por pedir', i_sum_overdue: 'Vencidos', i_sum_problem: 'Con problema', i_sum_invoiced: 'Facturados', i_sum_pending_amount: 'Por facturar: {amount}', i_soon_title: 'Vencen pronto',
        i_empty: 'Aún no has capturado gastos. Anota cada ticket para no olvidar pedir su factura a tiempo.', i_empty_filter: 'No hay gastos con este filtro.', i_more: 'Ver más', i_add_expense: '＋ Capturar un gasto',
        i_noent_title: 'Primero registra tu RFC', i_noent_body: 'Es el nombre y el RFC con los que te van a facturar. «Mi RFC» es el tuyo; en «Mis RFC» van los demás (por ejemplo, tu negocio o un familiar).', i_noent_archived: 'Todos tus RFC están archivados. Reactiva uno para capturar gastos.', i_add_entity: 'Agregar mi RFC',
        i_noent_go: 'Completar en Mi perfil', i_noent_pf: 'Se llena una sola vez en Mi perfil y sirve para todos tus servicios.', i_pf_back: 'Mi perfil',
        i_ents_btn: 'Mis RFC', i_ents_title: 'Mis RFC', i_ent_new: 'Nuevo RFC', i_ent_edit_title: 'Editar RFC', i_ent_limit: 'Tienes {n} de {max} RFC activos.', i_ent_limit_full: 'Llegaste al máximo de RFC activos ({max}). Archiva uno para agregar otro.',
        i_ent_rfc: 'RFC', i_ent_rfc_hint: '12 caracteres para persona moral y 13 para persona física. No se puede cambiar después.', i_ent_name: 'Nombre o razón social (como aparece en tu constancia)', i_ent_zip: 'Código postal fiscal', i_ent_regime: 'Régimen fiscal', i_ent_regime_pick: 'Elige tu régimen',
        i_ent_regime_note: 'Revisa tu constancia de situación fiscal: el nombre de cada régimen está por confirmar. [POR CONFIRMAR con contador]', i_ent_use: 'Uso de la factura', i_ent_alias: 'Apodo (opcional)', i_ent_email: 'Correo para recibirla (opcional)',
        i_ent_nocert: 'Sin constancia', i_ent_nocert_hint: 'Todavía no se compara con tu constancia de situación fiscal: revisa que tus datos sean los de ella.', i_ent_archived: 'Archivada', i_ent_count: '{n} gastos', i_ent_count_one: '1 gasto',
        i_ent_save: 'Guardar RFC', i_ent_saved: 'RFC guardado.', i_ent_edit: 'Editar', i_ent_archive: 'Archivar', i_ent_unarchive: 'Reactivar', i_ent_archived_ok: 'RFC archivado.', i_ent_unarchived_ok: 'RFC reactivado.',
        i_ent_delete: 'Borrar', i_ent_delete_ask: '¿Borrar este RFC? Solo se puede si no tiene gastos; si tiene, archívalo. También se borra su historial de constancias.', i_ent_deleted: 'RFC borrado.', i_ent_kind_person: 'Persona física', i_ent_kind_company: 'Persona moral',
        i_exp_new: 'Capturar un gasto', i_exp_edit: 'Editar el gasto', i_exp_entity: 'RFC con el que pedirás la factura', i_exp_merchant: 'Comercio', i_exp_folio: 'Folio o número del ticket (opcional)', i_exp_folio_hint: 'Sirve para avisarte si ya habías capturado este ticket.',
        i_exp_amount: 'Total pagado', i_exp_cat: 'Categoría', i_exp_pay: 'Forma de pago', i_exp_date: 'Fecha de la compra', i_exp_deadline: 'Fecha límite para pedirla (opcional)', i_exp_deadline_hint: 'Si la dejas vacía, es el último día del mes de la compra.', i_exp_note: 'Nota (opcional)', i_exp_note_hint: 'Sin números de tarjeta.',
        i_save: 'Guardar', i_saving: 'Guardando…', i_saved: 'Gasto guardado.', i_saved_offline: 'Sin conexión: el gasto quedó guardado en este aparato y se enviará solo.', i_edited: 'Cambios guardados.', i_deleted: 'Gasto borrado.', i_locked_hint: 'Este gasto ya tiene su factura: solo puedes cambiar la nota.', i_entity_locked_hint: 'El RFC queda fijo una vez que pediste la factura.',
        i_dup_title: 'Parece que ya lo capturaste', i_dup_text: 'Ya hay un gasto de «{merchant}» con ese folio (compra del {date}). Si es otro ticket, cambia el folio.', i_dup_open: 'Ver ese gasto',
        i_c_food: 'Comida', i_c_transport: 'Transporte', i_c_fuel: 'Gasolina', i_c_health: 'Salud', i_c_education: 'Educación', i_c_home: 'Hogar', i_c_services: 'Servicios', i_c_clothes: 'Ropa', i_c_fun: 'Diversión', i_c_work: 'Trabajo', i_c_other: 'Otro',
        i_p_cash: 'Efectivo', i_p_debit: 'Tarjeta de débito', i_p_credit: 'Tarjeta de crédito', i_p_transfer: 'Transferencia', i_p_other: 'Otra',
        i_d_back: 'Atrás', i_d_total: 'Total', i_d_date: 'Compra', i_d_entity: 'RFC', i_d_folio: 'Folio', i_d_cat: 'Categoría', i_d_pay: 'Forma de pago', i_d_note: 'Nota', i_d_deadline: 'Pídela antes del', i_d_requested: 'Pedida el', i_d_invoiced: 'Facturada el', i_d_issuer: 'Emisor', i_d_uuid: 'UUID',
        i_d_events: 'Historial', i_ev_created: 'Gasto capturado', i_ev_edited: 'Gasto editado', i_ev_requested: 'Marcada como pedida', i_ev_unrequested: 'Se deshizo «ya la pedí»', i_ev_no_invoice: 'Marcada «sin factura»', i_ev_reopened: 'Gasto reabierto', i_ev_problem: 'La factura no coincidió', i_ev_invoiced: 'Factura recibida y revisada',
        i_ev_pdf_added: 'PDF agregado', i_ev_pdf_removed: 'PDF quitado', i_ev_invoice_removed: 'Factura quitada',
        i_a_request: 'Ya la pedí', i_a_unrequest: 'Deshacer «ya la pedí»', i_a_no_invoice: 'No me dan factura', i_a_reopen: 'Volver a abrir', i_a_upload: 'Subir mi factura', i_a_upload_again: 'Subir otra factura', i_a_edit: 'Editar', i_a_delete: 'Borrar gasto',
        i_a_dl_xml: 'Descargar el XML', i_a_dl_pdf: 'Descargar el PDF', i_a_add_pdf: 'Agregar el PDF', i_a_rm_pdf: 'Quitar el PDF', i_a_rm_invoice: 'Quitar la factura', i_rm_ask: '¿Quitar la factura? Se borran el XML y el PDF y el gasto vuelve a «Falta pedirla».', i_del_ask: '¿Borrar este gasto y todo lo que tiene guardado? No se puede deshacer.',
        i_status_done: 'Listo.', i_pdf_done: 'PDF guardado.', i_pdf_removed: 'PDF quitado.', i_invoice_removed: 'Factura quitada.', i_dl_done: 'Descarga lista.',
        i_up_title: 'Subir mi factura', i_up_hint: 'Elige el archivo XML que te dio el comercio (obligatorio) y, si quieres, el PDF. La app revisa que el RFC, el código postal, el régimen y el total coincidan con tu gasto antes de guardarla. No se valida ante el SAT.',
        i_up_xml: 'Archivo XML', i_up_pdf: 'Archivo PDF (opcional)', i_up_pick: 'Elegir archivo', i_up_change: 'Cambiar', i_up_remove: 'Quitar', i_up_none: 'Ningún archivo', i_up_go: 'Revisar y guardar', i_up_busy: 'Revisando…', i_up_cancel: 'Cancelar', i_up_ok: 'Factura guardada: todo coincide.',
        i_up_need_xml: 'Elige el archivo XML de tu factura.', i_up_xml_big: 'El XML pesa más de 1 MB: no parece una factura.', i_up_pdf_big: 'El PDF pesa más de 3 MB.', i_up_read: 'No se pudo leer el archivo.', i_up_offline: 'Sin internet no se puede subir una factura. Intenta cuando tengas conexión.',
        i_prob_title: 'La factura no coincide con tu gasto', i_prob_hint: 'No se guardó ningún archivo. Pide al comercio que la corrija y vuelve a subirla.',
        i_pr_VERSION: 'El XML no es una factura versión 4.0.', i_pr_NO_STAMP: 'El XML no trae el timbre fiscal (UUID) de una factura timbrada.', i_pr_TYPE: 'No es una factura de ingreso (tipo «I»).', i_pr_RECEIVER_RFC: 'El RFC del receptor no es el que registraste ({rfc}).',
        i_pr_RECEIVER_ZIP: 'El código postal del receptor no es el de tu RFC ({zip}).', i_pr_RECEIVER_REGIME: 'El régimen del receptor no es el de tu RFC ({regime}).', i_pr_TOTAL: 'El total del XML no coincide con lo que pagaste ({total}).', i_pr_CURRENCY: 'La moneda del XML no es pesos mexicanos (MXN).',
        i_pr_UUID_USED: 'Ese UUID ya está en otra de tus facturas.', i_pr_other: 'El XML no coincide con tu gasto.',
        i_data_title: 'Mis datos de Facturas', i_data_hint: 'Tus datos de Facturas son solo tuyos. Puedes descargarlos o borrarlos cuando quieras.', i_data_yo: 'Guardaste {n} registros de Facturas (RFC, gastos y archivos). Son tuyos aunque el servicio no esté disponible: puedes descargarlos o borrarlos cuando quieras.',
        i_dl_csv: 'Descargar mis gastos (Excel)', i_dl_zip: 'Descargar todo con mis facturas (ZIP)', i_del_data: 'Borrar mis datos de Facturas',
        i_del_data_ask: 'Se borrarán TODOS tus RFC (incluido «Mi RFC»), gastos, facturas y archivos guardados. Tu cuenta y tus demás servicios se quedan. Esto no se puede deshacer. Escribe tu PIN para confirmar.', i_del_data_btn: 'Borrar mis datos', i_del_data_done: 'Tus datos de Facturas se borraron.',
        i_pending: 'Pendiente de enviar ({n})', i_pending_hint: 'Están guardados en este aparato y se mandan solos al volver la conexión.', i_pending_tag: 'Pendiente de enviar', i_pending_discard: 'Descartar pendientes', i_pending_ask: '¿Descartar los gastos que no se han enviado? No se podrán recuperar.',
        i_failed_title: 'No se pudieron guardar ({n})', i_failed_hint: 'El servidor no los aceptó. Revisa los datos y vuelve a capturarlos.', i_failed_discard: 'Quitar', i_sync_done: 'Gastos pendientes que ya se enviaron: {n}.', i_sync_blocked: 'Los pendientes no se pueden enviar ahora: {why}',
        i_logout_title: 'Capturas sin enviar: {n}', i_logout_body: 'Si cierras sesión se pierden: al salir, lo que esté guardado sin enviar en este aparato (Facturas y Finanzas) se borra. Puedes cancelar, esperar a tener internet para que se envíen y salir después.', i_logout_cancel: 'Cancelar, seguir aquí', i_logout_yes: 'Cerrar sesión y perderlos',
        i_e_RFC: 'El RFC no es válido: revisa las letras, la fecha y la homoclave.', i_e_RFC_GENERIC: 'Ese es un RFC genérico: usa el RFC propio de la persona o del negocio.', i_e_RFC_LOCKED: 'El RFC no se puede cambiar. Registra otro.', i_e_NAME: 'Escribe el nombre o la razón social (hasta 150 letras, sin números de tarjeta).',
        i_e_ZIP: 'El código postal fiscal debe tener 5 números.', i_e_REGIME: 'Elige un régimen fiscal que corresponda a tu tipo de RFC.', i_e_USE: 'Elige un uso de la factura de la lista.', i_e_ALIAS: 'El apodo puede tener hasta 30 letras.', i_e_EMAIL: 'El correo no parece válido.',
        i_e_RFC_TAKEN: 'Ya tienes ese RFC (puede estar en «Mi RFC», en «Mis RFC» o archivado).', i_e_TOO_MANY_ENTITIES: 'Llegaste al máximo de RFC activos en «Mis RFC». Archiva uno para agregar otro.', i_e_HAS_EXPENSES: 'Este RFC tiene gastos: no se puede borrar, pero sí archivar.',
        i_e_ENTITY: 'Elige uno de tus RFC.', i_e_ENTITY_ARCHIVED: 'Ese RFC está archivado. Reactívalo o elige otro.', i_e_ENTITY_LOCKED: 'El RFC queda fijo una vez que pediste la factura.', i_e_UID: 'Algo falló al guardar. Intenta de nuevo.',
        i_e_MERCHANT: 'Escribe el comercio (hasta 80 letras, sin números de tarjeta).', i_e_FOLIO: 'El folio solo puede llevar letras, números y - _ / . (hasta 40).', i_e_AMOUNT: 'Escribe el total pagado, mayor que cero (por ejemplo 116.00 o 116,00).', i_e_CATEGORY: 'Elige una categoría.', i_e_PAY: 'Elige la forma de pago.',
        i_e_DATE: 'La fecha de compra no es válida: no puede ser futura ni de hace más de 2 años.', i_e_DEADLINE: 'La fecha límite no es válida: no puede ser anterior a la compra ni pasar de 400 días.', i_e_NOTE: 'La nota puede tener hasta 120 letras.', i_e_CARD_NUMBER: 'Quita los números largos: la app nunca guarda números de tarjeta ni de cuenta.',
        i_e_TOO_MANY_TOTAL: 'Llegaste al máximo de gastos guardados.', i_e_TOO_MANY_MONTH: 'Llegaste al máximo de gastos de ese mes.', i_e_DUPLICATE: 'Ya capturaste un gasto con ese comercio y ese folio.', i_e_LOCKED_INVOICED: 'Este gasto ya tiene su factura: solo puedes cambiar la nota.',
        i_e_STATE: 'Ese cambio ya no aplica al estado actual del gasto.', i_e_ACTION: 'Esa acción no existe.', i_e_NOTHING: 'No hay nada que cambiar.', i_e_ALREADY_INVOICED: 'Este gasto ya tiene su factura. Quítala primero si quieres subir otra.', i_e_NOT_INVOICED: 'Primero sube la factura (XML) de este gasto.',
        i_e_NO_FILE: 'Ese archivo no existe.', i_e_STORAGE_FULL: 'Se llenó tu espacio de archivos. Quita facturas viejas (descárgalas antes).', i_e_NOT_FOUND: 'No se encontró (quizá ya se borró).', i_e_TZ: 'La zona horaria no es válida.', i_e_PIN: 'Escribe tu PIN de 4 a 6 números.',
        i_e_XML_EMPTY: 'El archivo XML está vacío.', i_e_XML_TOO_BIG: 'El XML pesa más de 1 MB: no parece una factura.', i_e_XML_BAD: 'El archivo no es un XML válido.', i_e_XML_DTD: 'El XML trae definiciones no permitidas y no se aceptó.', i_e_XML_ENTITY: 'El XML trae referencias no permitidas y no se aceptó.',
        i_e_XML_LIMIT: 'El XML es demasiado complejo y no se aceptó.', i_e_XML_NOT_CFDI: 'Ese XML no es una factura (CFDI).', i_e_PDF_BAD: 'El archivo no es un PDF válido.', i_e_PDF_TOO_BIG: 'El PDF pesa más de 3 MB.', i_e_INV_OFF: 'Facturas no está disponible por ahora.', i_e_INV_KEY_MISSING: 'Facturas no está disponible por ahora.', i_e_INV_KEY_BAD: 'Facturas no está disponible por ahora.', i_e_INV_DECRYPT: 'No se pudo abrir este dato de forma segura. Inténtalo más tarde.', i_e_INVOICE_PROBLEM: 'La factura no coincide con tu gasto.',
    },
    en: {
        i_title: 'Invoices', i_tile_sub: 'Your expenses, tax IDs and invoices', i_home: 'Home', i_loading_err: 'Invoices could not be loaded. Check your connection and try again.',
        i_scope: 'Here you keep track of what you still have to request and what has already been invoiced. SGN does not issue invoices, does not validate them with the tax authority (SAT) and does not give tax advice.', i_legal: '[TO BE CONFIRMED with a lawyer] The Invoices privacy notice will go here.',
        i_offline: 'No connection. Expenses you enter are saved on this device and sent automatically when the signal returns. Uploading an invoice (XML or PDF) needs internet.',
        i_s_to_request: 'To request', i_s_requested: 'Requested', i_s_invoiced: 'Invoiced', i_s_problem: 'Problem', i_s_overdue: 'Overdue', i_s_no_invoice: 'No invoice',
        i_f_all: 'All', i_f_open: 'To request', i_f_overdue: 'Overdue', i_f_invoiced: 'Invoiced', i_f_problem: 'Problem', i_f_no_invoice: 'No invoice', i_filter_label: 'Filter expenses',
        i_days_left: '{n} days left', i_days_one: '1 day left', i_days_zero: 'Due today', i_days_over: 'Overdue by {n} days', i_days_over_one: 'Overdue since yesterday',
        i_list_title: 'My expenses', i_sum_title: 'Summary', i_sum_pending: 'Still to invoice', i_sum_open: 'To request', i_sum_overdue: 'Overdue', i_sum_problem: 'Problem', i_sum_invoiced: 'Invoiced', i_sum_pending_amount: 'Still to invoice: {amount}', i_soon_title: 'Due soon',
        i_empty: 'You have not entered any expenses yet. Note each receipt so you do not forget to request its invoice in time.', i_empty_filter: 'There are no expenses with this filter.', i_more: 'See more', i_add_expense: '＋ Enter an expense',
        i_noent_title: 'First register your RFC', i_noent_body: 'It is the name and tax ID (RFC) the invoices will be issued to. “My RFC” is yours; “My RFCs” holds the others (for example, your business or a relative).', i_noent_archived: 'All your RFCs are archived. Reactivate one to enter expenses.', i_add_entity: 'Add my RFC',
        i_noent_go: 'Complete it in My profile', i_noent_pf: 'You fill it in once in My profile and it works for all your services.', i_pf_back: 'My profile',
        i_ents_btn: 'My RFCs', i_ents_title: 'My RFCs', i_ent_new: 'New RFC', i_ent_edit_title: 'Edit RFC', i_ent_limit: 'You have {n} of {max} active RFCs.', i_ent_limit_full: 'You reached the maximum of active RFCs ({max}). Archive one to add another.',
        i_ent_rfc: 'RFC (tax ID)', i_ent_rfc_hint: '12 characters for a company and 13 for an individual. It cannot be changed later.', i_ent_name: 'Name or legal name (as it appears on your tax certificate)', i_ent_zip: 'Tax postal code', i_ent_regime: 'Tax regime', i_ent_regime_pick: 'Choose your regime',
        i_ent_regime_note: 'Check your tax situation certificate: the name of each regime is still to be confirmed. [TO BE CONFIRMED with an accountant]', i_ent_use: 'Invoice use', i_ent_alias: 'Nickname (optional)', i_ent_email: 'Email to receive it (optional)',
        i_ent_nocert: 'No certificate', i_ent_nocert_hint: 'It is not compared with your tax situation certificate yet: check that your data matches it.', i_ent_archived: 'Archived', i_ent_count: '{n} expenses', i_ent_count_one: '1 expense',
        i_ent_save: 'Save RFC', i_ent_saved: 'RFC saved.', i_ent_edit: 'Edit', i_ent_archive: 'Archive', i_ent_unarchive: 'Reactivate', i_ent_archived_ok: 'RFC archived.', i_ent_unarchived_ok: 'RFC reactivated.',
        i_ent_delete: 'Delete', i_ent_delete_ask: 'Delete this RFC? It can only be deleted if it has no expenses; otherwise archive it. Its certificate history is deleted too.', i_ent_deleted: 'RFC deleted.', i_ent_kind_person: 'Individual', i_ent_kind_company: 'Company',
        i_exp_new: 'Enter an expense', i_exp_edit: 'Edit the expense', i_exp_entity: 'RFC you will request the invoice with', i_exp_merchant: 'Merchant', i_exp_folio: 'Receipt number (optional)', i_exp_folio_hint: 'It warns you if you had already entered this receipt.',
        i_exp_amount: 'Total paid', i_exp_cat: 'Category', i_exp_pay: 'Payment method', i_exp_date: 'Purchase date', i_exp_deadline: 'Deadline to request it (optional)', i_exp_deadline_hint: 'If left empty, it is the last day of the purchase month.', i_exp_note: 'Note (optional)', i_exp_note_hint: 'No card numbers.',
        i_save: 'Save', i_saving: 'Saving…', i_saved: 'Expense saved.', i_saved_offline: 'No connection: the expense is saved on this device and will be sent automatically.', i_edited: 'Changes saved.', i_deleted: 'Expense deleted.', i_locked_hint: 'This expense already has its invoice: you can only change the note.', i_entity_locked_hint: 'The RFC is fixed once you requested the invoice.',
        i_dup_title: 'It looks like you already entered it', i_dup_text: 'There is already an expense from “{merchant}” with that receipt number (purchase of {date}). If it is another receipt, change the number.', i_dup_open: 'See that expense',
        i_c_food: 'Food', i_c_transport: 'Transport', i_c_fuel: 'Fuel', i_c_health: 'Health', i_c_education: 'Education', i_c_home: 'Home', i_c_services: 'Services', i_c_clothes: 'Clothes', i_c_fun: 'Fun', i_c_work: 'Work', i_c_other: 'Other',
        i_p_cash: 'Cash', i_p_debit: 'Debit card', i_p_credit: 'Credit card', i_p_transfer: 'Transfer', i_p_other: 'Other',
        i_d_back: 'Back', i_d_total: 'Total', i_d_date: 'Purchase', i_d_entity: 'RFC', i_d_folio: 'Receipt no.', i_d_cat: 'Category', i_d_pay: 'Payment method', i_d_note: 'Note', i_d_deadline: 'Request it before', i_d_requested: 'Requested on', i_d_invoiced: 'Invoiced on', i_d_issuer: 'Issuer', i_d_uuid: 'UUID',
        i_d_events: 'History', i_ev_created: 'Expense entered', i_ev_edited: 'Expense edited', i_ev_requested: 'Marked as requested', i_ev_unrequested: '“Requested” was undone', i_ev_no_invoice: 'Marked “no invoice”', i_ev_reopened: 'Expense reopened', i_ev_problem: 'The invoice did not match', i_ev_invoiced: 'Invoice received and checked',
        i_ev_pdf_added: 'PDF added', i_ev_pdf_removed: 'PDF removed', i_ev_invoice_removed: 'Invoice removed',
        i_a_request: 'I already requested it', i_a_unrequest: 'Undo “I requested it”', i_a_no_invoice: 'They will not invoice me', i_a_reopen: 'Reopen', i_a_upload: 'Upload my invoice', i_a_upload_again: 'Upload another invoice', i_a_edit: 'Edit', i_a_delete: 'Delete expense',
        i_a_dl_xml: 'Download the XML', i_a_dl_pdf: 'Download the PDF', i_a_add_pdf: 'Add the PDF', i_a_rm_pdf: 'Remove the PDF', i_a_rm_invoice: 'Remove the invoice', i_rm_ask: 'Remove the invoice? The XML and the PDF are deleted and the expense goes back to “To request”.', i_del_ask: 'Delete this expense and everything saved with it? This cannot be undone.',
        i_status_done: 'Done.', i_pdf_done: 'PDF saved.', i_pdf_removed: 'PDF removed.', i_invoice_removed: 'Invoice removed.', i_dl_done: 'Download ready.',
        i_up_title: 'Upload my invoice', i_up_hint: 'Choose the XML file the merchant gave you (required) and, if you want, the PDF. The app checks that the RFC, postal code, regime and total match your expense before saving it. It is not validated with the SAT.',
        i_up_xml: 'XML file', i_up_pdf: 'PDF file (optional)', i_up_pick: 'Choose file', i_up_change: 'Change', i_up_remove: 'Remove', i_up_none: 'No file', i_up_go: 'Check and save', i_up_busy: 'Checking…', i_up_cancel: 'Cancel', i_up_ok: 'Invoice saved: everything matches.',
        i_up_need_xml: 'Choose the XML file of your invoice.', i_up_xml_big: 'The XML is larger than 1 MB: it does not look like an invoice.', i_up_pdf_big: 'The PDF is larger than 3 MB.', i_up_read: 'The file could not be read.', i_up_offline: 'An invoice cannot be uploaded without internet. Try when you are connected.',
        i_prob_title: 'The invoice does not match your expense', i_prob_hint: 'No file was saved. Ask the merchant to correct it and upload it again.',
        i_pr_VERSION: 'The XML is not a version 4.0 invoice.', i_pr_NO_STAMP: 'The XML has no tax stamp (UUID) of a stamped invoice.', i_pr_TYPE: 'It is not an income invoice (type “I”).', i_pr_RECEIVER_RFC: 'The receiver’s RFC is not the one you registered ({rfc}).',
        i_pr_RECEIVER_ZIP: 'The receiver’s postal code is not the one of your RFC ({zip}).', i_pr_RECEIVER_REGIME: 'The receiver’s regime is not the one of your RFC ({regime}).', i_pr_TOTAL: 'The XML total does not match what you paid ({total}).', i_pr_CURRENCY: 'The XML currency is not Mexican pesos (MXN).',
        i_pr_UUID_USED: 'That UUID is already on another of your invoices.', i_pr_other: 'The XML does not match your expense.',
        i_data_title: 'My Invoices data', i_data_hint: 'Only you can see your Invoices data. You can download or delete it whenever you want.', i_data_yo: 'You saved {n} Invoices records (RFCs, expenses and files). They are yours even if the service is not available: you can download or delete them whenever you want.',
        i_dl_csv: 'Download my expenses (Excel)', i_dl_zip: 'Download everything with my invoices (ZIP)', i_del_data: 'Delete my Invoices data',
        i_del_data_ask: 'ALL your RFCs (including “My RFC”), expenses, invoices and saved files will be deleted. Your account and your other services stay. This cannot be undone. Enter your PIN to confirm.', i_del_data_btn: 'Delete my data', i_del_data_done: 'Your Invoices data was deleted.',
        i_pending: 'Waiting to be sent ({n})', i_pending_hint: 'They are saved on this device and sent automatically when the connection returns.', i_pending_tag: 'Waiting to be sent', i_pending_discard: 'Discard pending', i_pending_ask: 'Discard the expenses that have not been sent? They cannot be recovered.',
        i_failed_title: 'Could not be saved ({n})', i_failed_hint: 'The server did not accept them. Check the data and enter them again.', i_failed_discard: 'Remove', i_sync_done: 'Pending expenses that were sent: {n}.', i_sync_blocked: 'Pending items cannot be sent right now: {why}',
        i_logout_title: 'Not sent yet: {n}', i_logout_body: 'If you log out they are lost: when you leave, anything saved but not sent on this device (Invoices and Finances) is deleted. You can cancel, wait for internet so they are sent, and log out later.', i_logout_cancel: 'Cancel, stay here', i_logout_yes: 'Log out and lose them',
        i_e_RFC: 'The RFC is not valid: check the letters, the date and the last three characters.', i_e_RFC_GENERIC: 'That is a generic RFC: use the own RFC of the person or business.', i_e_RFC_LOCKED: 'The RFC cannot be changed. Register another one.', i_e_NAME: 'Enter the name or legal name (up to 150 letters, no card numbers).',
        i_e_ZIP: 'The tax postal code must have 5 digits.', i_e_REGIME: 'Choose a tax regime that matches your type of RFC.', i_e_USE: 'Choose an invoice use from the list.', i_e_ALIAS: 'The nickname can have up to 30 letters.', i_e_EMAIL: 'The email does not look valid.',
        i_e_RFC_TAKEN: 'You already have that RFC (it may be in “My RFC”, in “My RFCs” or archived).', i_e_TOO_MANY_ENTITIES: 'You reached the maximum of active RFCs in “My RFCs”. Archive one to add another.', i_e_HAS_EXPENSES: 'This RFC has expenses: it cannot be deleted, but it can be archived.',
        i_e_ENTITY: 'Choose one of your RFCs.', i_e_ENTITY_ARCHIVED: 'That RFC is archived. Reactivate it or choose another.', i_e_ENTITY_LOCKED: 'The RFC is fixed once you requested the invoice.', i_e_UID: 'Something went wrong while saving. Please try again.',
        i_e_MERCHANT: 'Enter the merchant (up to 80 letters, no card numbers).', i_e_FOLIO: 'The receipt number can only have letters, numbers and - _ / . (up to 40).', i_e_AMOUNT: 'Enter the total paid, greater than zero (for example 116.00 or 116,00).', i_e_CATEGORY: 'Choose a category.', i_e_PAY: 'Choose the payment method.',
        i_e_DATE: 'The purchase date is not valid: it cannot be in the future or more than 2 years ago.', i_e_DEADLINE: 'The deadline is not valid: it cannot be before the purchase or more than 400 days after.', i_e_NOTE: 'The note can have up to 120 letters.', i_e_CARD_NUMBER: 'Remove the long numbers: the app never keeps card or account numbers.',
        i_e_TOO_MANY_TOTAL: 'You reached the maximum number of saved expenses.', i_e_TOO_MANY_MONTH: 'You reached the maximum number of expenses for that month.', i_e_DUPLICATE: 'You already entered an expense with that merchant and receipt number.', i_e_LOCKED_INVOICED: 'This expense already has its invoice: you can only change the note.',
        i_e_STATE: 'That change no longer applies to the current state of the expense.', i_e_ACTION: 'That action does not exist.', i_e_NOTHING: 'There is nothing to change.', i_e_ALREADY_INVOICED: 'This expense already has its invoice. Remove it first if you want to upload another.', i_e_NOT_INVOICED: 'First upload the invoice (XML) of this expense.',
        i_e_NO_FILE: 'That file does not exist.', i_e_STORAGE_FULL: 'Your file space is full. Remove old invoices (download them first).', i_e_NOT_FOUND: 'Not found (it may have been deleted).', i_e_TZ: 'The time zone is not valid.', i_e_PIN: 'Enter your 4 to 6 digit PIN.',
        i_e_XML_EMPTY: 'The XML file is empty.', i_e_XML_TOO_BIG: 'The XML is larger than 1 MB: it does not look like an invoice.', i_e_XML_BAD: 'The file is not a valid XML.', i_e_XML_DTD: 'The XML has definitions that are not allowed and was not accepted.', i_e_XML_ENTITY: 'The XML has references that are not allowed and was not accepted.',
        i_e_XML_LIMIT: 'The XML is too complex and was not accepted.', i_e_INV_KEY_MISSING: 'Invoices is not available right now.', i_e_INV_KEY_BAD: 'Invoices is not available right now.', i_e_INV_DECRYPT: 'This detail could not be opened securely. Try again later.', i_e_XML_NOT_CFDI: 'That XML is not an invoice (CFDI).', i_e_PDF_BAD: 'The file is not a valid PDF.', i_e_PDF_TOO_BIG: 'The PDF is larger than 3 MB.', i_e_INV_OFF: 'Invoices is not available right now.', i_e_INVOICE_PROBLEM: 'The invoice does not match your expense.',
    },
};
// ---- PIEZA 2 (reglas de razón social, plazos y avisos DENTRO de la app): textos nuevos, aparte de los de la pieza 1 ----
Object.assign(TXT.es, {
    i_rules_btn: 'Mis reglas y plazos', i_alerts_btn: 'Avisos', i_sort_label: 'Ordenar los gastos', i_sort_recent: 'Más recientes', i_sort_due: 'Por vencer', i_no_limit: 'Sin fecha límite',
    i_tile_alerts: '{n} avisos sin ver', i_tile_alerts_one: '1 aviso sin ver', i_al_card: 'Tienes {n} avisos sin ver.', i_al_card_one: 'Tienes 1 aviso sin ver.', i_al_card_none: 'No tienes avisos sin ver.', i_al_card_open: 'Ver los avisos',
    i_exp_viatic: 'Es un viático (gasto de trabajo)', i_exp_card: 'Últimos 4 dígitos de la tarjeta (opcional)', i_exp_card_hint: 'Solo los últimos 4. Nunca escribas el número completo: la app no lo guarda.',
    i_pick_by: 'Se eligió «{entity}» por {rule}. Puedes cambiarla.', i_pick_none: 'Ninguna regla aplica a este gasto: elige el RFC.',
    i_via_viatic: 'la regla de viáticos', i_via_card: 'la regla de tu tarjeta', i_via_category: 'la regla de la categoría «{cat}»', i_via_default: 'tu RFC predeterminado',
    i_dv_viatic: 'La regla de viáticos', i_dv_card: 'La regla de la tarjeta', i_dv_category: 'La regla de la categoría', i_dv_default: 'Tu RFC predeterminado',
    i_d_viatic: 'Viático', i_d_card: 'Tarjeta', i_d_rule: 'RFC elegido por', i_yes: 'Sí', i_card_mask: '•••• {n}',
    i_prev_default: 'Si la dejas vacía: {when}.', i_prev_win: 'Si la dejas vacía: {when}. Plazo de «{what}»: {rule}.', i_prev_none_when: 'sin fecha límite',
    i_wr_month: 'solo en el mes de la compra', i_wr_days: '{n} días después de la compra', i_wr_none: 'sin límite',
    i_rules_title: 'Mis reglas y plazos', i_rules_back: 'Facturas', i_rules_intro: 'Las reglas eligen solas el RFC cuando capturas un gasto, y siempre puedes cambiarlo a mano. De la tarjeta SGN guarda solo el apodo y los últimos 4 dígitos: nunca el número completo.',
    i_prio_title: 'Orden de las reglas', i_prio_hint: 'Manda la primera que aplique, de arriba hacia abajo:', i_prio_1: 'Viático', i_prio_2: 'Tarjeta', i_prio_3: 'Categoría', i_prio_4: 'RFC predeterminado',
    i_def_label: 'RFC predeterminado (si ninguna regla aplica)', i_def_none: 'Ninguna', i_def_saved: 'Predeterminada guardada.',
    i_rules_list: 'Reglas de RFC ({n} de {max})', i_rules_empty: 'Aún no tienes reglas.', i_rule_prio: 'Prioridad {n}',
    i_rule_viatic: 'Viáticos → {entity}', i_rule_card: 'Tarjeta {card}{alias} → {entity}', i_rule_category: 'Categoría {cat} → {entity}', i_rule_off_tag: 'Apagada',
    i_rule_turn_on: 'Encender', i_rule_turn_off: 'Apagar', i_rule_del: 'Borrar', i_rule_deleted: 'Regla borrada.', i_rule_saved: 'Regla guardada.', i_rule_changed: 'Regla cambiada.',
    i_rule_new: 'Agregar una regla', i_rule_kind: 'Tipo de regla', i_rk_viatic: 'Viáticos', i_rk_card: 'Una tarjeta', i_rk_category: 'Una categoría', i_rule_card4: 'Últimos 4 dígitos de la tarjeta', i_rule_alias: 'Apodo de la tarjeta (opcional)', i_rule_entity: 'Usar el RFC', i_rule_add: 'Guardar la regla', i_rule_noent: 'Primero registra un RFC activo.',
    i_win_title: 'Plazos para pedir la factura ({n} de {max})', i_win_intro: 'Por comercio o por categoría. Si el comercio y su categoría tienen plazo, gana el del comercio. Sin plazo, la fecha límite es el último día del mes de la compra.', i_win_empty: 'Aún no tienes plazos.',
    i_win_row_merchant: 'Comercio «{what}»: {rule}', i_win_row_category: 'Categoría {what}: {rule}', i_win_new: 'Agregar un plazo', i_win_scope: 'Aplica a', i_ws_merchant: 'Un comercio', i_ws_category: 'Una categoría', i_win_merchant: 'Nombre del comercio', i_win_mode: 'Plazo',
    i_wm_month: 'Solo en el mes de la compra', i_wm_days: 'Cierto número de días', i_wm_none: 'Sin límite', i_win_days: 'Días después de la compra (1 a 400)', i_win_add: 'Guardar el plazo', i_win_saved: 'Plazo guardado.', i_win_deleted: 'Plazo borrado.',
    i_log_title: 'Historial de cambios', i_log_empty: 'Todavía no hay cambios.', i_lg_rule_added: 'Regla agregada', i_lg_rule_on: 'Regla encendida', i_lg_rule_off: 'Regla apagada', i_lg_rule_changed: 'Regla cambiada', i_lg_rule_removed: 'Regla borrada', i_lg_rule_auto_removed: 'Regla quitada al archivar su RFC',
    i_lg_default_set: 'RFC predeterminado elegido', i_lg_default_cleared: 'Se quitó el RFC predeterminado', i_lg_alerts_changed: 'Cambiaron los avisos que quieres', i_lg_quiet_changed: 'Cambiaron las horas tranquilas', i_lg_window_added: 'Plazo agregado', i_lg_window_changed: 'Plazo cambiado', i_lg_window_removed: 'Plazo borrado',
    i_al_title: 'Avisos de Facturas', i_al_back: 'Facturas', i_al_intro: 'Estos avisos viven solo dentro de la app: no se mandan por correo ni al celular.', i_al_empty: 'No hay avisos por ahora.', i_al_seen: 'Marcar como visto', i_al_seen_all: 'Marcar todos como vistos', i_al_open: 'Ver el gasto', i_al_new: 'Nuevo',
    i_al_quiet: 'Estás en tus horas tranquilas: en la pantalla de inicio no se muestra el número de avisos, pero aquí ves todo.',
    i_ak_overdue: 'Ya venció el plazo para pedir esta factura', i_ak_due0: 'Vence hoy', i_ak_due1: 'Vence mañana', i_ak_due3: 'Vence en {n} días', i_ak_problem: 'La factura no coincidió: hay que corregirla', i_ak_to_request: 'Todavía falta pedir su factura', i_ak_duplicate: 'Posible gasto repetido',
    i_pf_title: 'Qué avisos quiero', i_pk_overdue: 'Vencidas', i_pk_due0: 'Vence hoy', i_pk_due1: 'Vence mañana', i_pk_due3: 'Vence en 2 o 3 días', i_pk_problem: 'Con problema', i_pk_to_request: 'Falta pedirla', i_pk_duplicate: 'Posible duplicado',
    i_q_title: 'Horas tranquilas', i_q_hint: 'En ese horario no se muestra el número de avisos en tu pantalla de inicio.', i_q_on: 'Usar horas tranquilas', i_q_from: 'Desde las', i_q_to: 'Hasta las', i_pf_saved: 'Preferencias guardadas.',
    i_arch_ask_rules: 'Si archivas este RFC se quitan sus {n} reglas. ¿Archivar?', i_arch_ask_default: 'Este RFC es tu predeterminado: dejará de serlo. ¿Archivar?', i_arch_ask_both: 'Si archivas este RFC se quitan sus {n} reglas y deja de ser tu predeterminado. ¿Archivar?', i_arch_do: 'Archivar',
    i_ent_archived_rules: 'RFC archivado. Se quitaron {n} reglas.', i_ent_rules_n: '{n} reglas', i_ent_rules_one: '1 regla', i_ent_default_tag: 'Predeterminada',
    i_e_RULE_EXISTS: 'Ya tienes una regla o un plazo igual: edítalo o bórralo primero.', i_e_TOO_MANY_RULES: 'Llegaste al máximo de reglas (o de plazos).', i_e_RULE_KIND: 'Elige el tipo de regla.', i_e_CARD_LAST4: 'Escribe solo los últimos 4 dígitos de la tarjeta.', i_e_RULE_LOCKED: 'Eso no se puede cambiar: borra la regla y crea otra.',
    i_e_WINDOW_SCOPE: 'Elige a qué aplica el plazo.', i_e_WINDOW_MODE: 'Elige el tipo de plazo.', i_e_WINDOW_DAYS: 'Escribe los días (un número entero de 1 a 400).', i_e_VIATIC: 'Revisa la casilla de viático.', i_e_ENABLED: 'No se pudo encender o apagar la regla.',
    i_tg_on: 'Encendido', i_tg_off: 'Apagado', i_e_QUIET: 'Revisa las horas tranquilas: de 0 a 23 y distintas.', i_e_MUTED: 'No se pudo guardar esa preferencia.', i_e_card_long: 'Quita los números largos: aquí solo van los últimos 4 dígitos.',
});
Object.assign(TXT.en, {
    i_rules_btn: 'My rules and deadlines', i_alerts_btn: 'Alerts', i_sort_label: 'Sort the expenses', i_sort_recent: 'Most recent', i_sort_due: 'Due soonest', i_no_limit: 'No deadline',
    i_tile_alerts: '{n} unseen alerts', i_tile_alerts_one: '1 unseen alert', i_al_card: 'You have {n} unseen alerts.', i_al_card_one: 'You have 1 unseen alert.', i_al_card_none: 'You have no unseen alerts.', i_al_card_open: 'See the alerts',
    i_exp_viatic: 'It is a work expense (per diem)', i_exp_card: 'Last 4 digits of the card (optional)', i_exp_card_hint: 'Only the last 4. Never type the full number: the app does not keep it.',
    i_pick_by: '“{entity}” was chosen by {rule}. You can change it.', i_pick_none: 'No rule applies to this expense: choose the RFC.',
    i_via_viatic: 'the work-expense rule', i_via_card: 'the rule of your card', i_via_category: 'the rule of the category “{cat}”', i_via_default: 'your default RFC',
    i_dv_viatic: 'The work-expense rule', i_dv_card: 'The card rule', i_dv_category: 'The category rule', i_dv_default: 'Your default RFC',
    i_d_viatic: 'Work expense', i_d_card: 'Card', i_d_rule: 'RFC chosen by', i_yes: 'Yes', i_card_mask: '•••• {n}',
    i_prev_default: 'If you leave it empty: {when}.', i_prev_win: 'If you leave it empty: {when}. Deadline of “{what}”: {rule}.', i_prev_none_when: 'no deadline',
    i_wr_month: 'only within the purchase month', i_wr_days: '{n} days after the purchase', i_wr_none: 'no limit',
    i_rules_title: 'My rules and deadlines', i_rules_back: 'Invoices', i_rules_intro: 'Rules choose the RFC for you when you enter an expense, and you can always change it by hand. Of the card, SGN keeps only the nickname and the last 4 digits: never the full number.',
    i_prio_title: 'Order of the rules', i_prio_hint: 'The first one that applies decides, from top to bottom:', i_prio_1: 'Work expense', i_prio_2: 'Card', i_prio_3: 'Category', i_prio_4: 'Default RFC',
    i_def_label: 'Default RFC (when no rule applies)', i_def_none: 'None', i_def_saved: 'Default saved.',
    i_rules_list: 'RFC rules ({n} of {max})', i_rules_empty: 'You have no rules yet.', i_rule_prio: 'Priority {n}',
    i_rule_viatic: 'Work expenses → {entity}', i_rule_card: 'Card {card}{alias} → {entity}', i_rule_category: 'Category {cat} → {entity}', i_rule_off_tag: 'Off',
    i_rule_turn_on: 'Turn on', i_rule_turn_off: 'Turn off', i_rule_del: 'Delete', i_rule_deleted: 'Rule deleted.', i_rule_saved: 'Rule saved.', i_rule_changed: 'Rule changed.',
    i_rule_new: 'Add a rule', i_rule_kind: 'Type of rule', i_rk_viatic: 'Work expenses', i_rk_card: 'A card', i_rk_category: 'A category', i_rule_card4: 'Last 4 digits of the card', i_rule_alias: 'Card nickname (optional)', i_rule_entity: 'Use the RFC', i_rule_add: 'Save the rule', i_rule_noent: 'First register an active RFC.',
    i_win_title: 'Deadlines to request the invoice ({n} of {max})', i_win_intro: 'By merchant or by category. If the merchant and its category both have a deadline, the merchant one wins. Without a deadline, the limit is the last day of the purchase month.', i_win_empty: 'You have no deadlines yet.',
    i_win_row_merchant: 'Merchant “{what}”: {rule}', i_win_row_category: 'Category {what}: {rule}', i_win_new: 'Add a deadline', i_win_scope: 'Applies to', i_ws_merchant: 'A merchant', i_ws_category: 'A category', i_win_merchant: 'Merchant name', i_win_mode: 'Deadline',
    i_wm_month: 'Only within the purchase month', i_wm_days: 'A number of days', i_wm_none: 'No limit', i_win_days: 'Days after the purchase (1 to 400)', i_win_add: 'Save the deadline', i_win_saved: 'Deadline saved.', i_win_deleted: 'Deadline deleted.',
    i_log_title: 'Change history', i_log_empty: 'There are no changes yet.', i_lg_rule_added: 'Rule added', i_lg_rule_on: 'Rule turned on', i_lg_rule_off: 'Rule turned off', i_lg_rule_changed: 'Rule changed', i_lg_rule_removed: 'Rule deleted', i_lg_rule_auto_removed: 'Rule removed when its RFC was archived',
    i_lg_default_set: 'Default RFC chosen', i_lg_default_cleared: 'Default RFC removed', i_lg_alerts_changed: 'The alerts you want changed', i_lg_quiet_changed: 'Quiet hours changed', i_lg_window_added: 'Deadline added', i_lg_window_changed: 'Deadline changed', i_lg_window_removed: 'Deadline deleted',
    i_al_title: 'Invoices alerts', i_al_back: 'Invoices', i_al_intro: 'These alerts live only inside the app: they are not sent by email or to your phone.', i_al_empty: 'There are no alerts right now.', i_al_seen: 'Mark as seen', i_al_seen_all: 'Mark all as seen', i_al_open: 'See the expense', i_al_new: 'New',
    i_al_quiet: 'You are in your quiet hours: the home screen hides the number of alerts, but you can see everything here.',
    i_ak_overdue: 'The time to request this invoice has passed', i_ak_due0: 'Due today', i_ak_due1: 'Due tomorrow', i_ak_due3: 'Due in {n} days', i_ak_problem: 'The invoice did not match: it needs a fix', i_ak_to_request: 'Its invoice still has to be requested', i_ak_duplicate: 'Possible repeated expense',
    i_pf_title: 'Which alerts I want', i_pk_overdue: 'Overdue', i_pk_due0: 'Due today', i_pk_due1: 'Due tomorrow', i_pk_due3: 'Due in 2 or 3 days', i_pk_problem: 'With a problem', i_pk_to_request: 'Still to request', i_pk_duplicate: 'Possible duplicate',
    i_q_title: 'Quiet hours', i_q_hint: 'During that time the number of alerts is not shown on your home screen.', i_q_on: 'Use quiet hours', i_q_from: 'From', i_q_to: 'Until', i_pf_saved: 'Preferences saved.',
    i_arch_ask_rules: 'If you archive this RFC its {n} rules are removed. Archive it?', i_arch_ask_default: 'This RFC is your default: it will stop being it. Archive it?', i_arch_ask_both: 'If you archive this RFC its {n} rules are removed and it stops being your default. Archive it?', i_arch_do: 'Archive',
    i_ent_archived_rules: 'RFC archived. {n} rules were removed.', i_ent_rules_n: '{n} rules', i_ent_rules_one: '1 rule', i_ent_default_tag: 'Default',
    i_e_RULE_EXISTS: 'You already have an equal rule or deadline: edit or delete it first.', i_e_TOO_MANY_RULES: 'You reached the maximum of rules (or of deadlines).', i_e_RULE_KIND: 'Choose the type of rule.', i_e_CARD_LAST4: 'Type only the last 4 digits of the card.', i_e_RULE_LOCKED: 'That cannot be changed: delete the rule and create another.',
    i_e_WINDOW_SCOPE: 'Choose what the deadline applies to.', i_e_WINDOW_MODE: 'Choose the type of deadline.', i_e_WINDOW_DAYS: 'Enter the days (a whole number from 1 to 400).', i_e_VIATIC: 'Check the work-expense box.', i_e_ENABLED: 'The rule could not be turned on or off.',
    i_tg_on: 'On', i_tg_off: 'Off', i_e_QUIET: 'Check the quiet hours: from 0 to 23 and different.', i_e_MUTED: 'That preference could not be saved.', i_e_card_long: 'Remove the long numbers: only the last 4 digits go here.',
});
// PIEZA 3 · «Pedir por correo»: textos. [POR CONFIRMAR con abogado/contador] el texto de la autorización y el del correo.
Object.assign(TXT.es, {
    i_mail_title: 'Pedir por correo', i_mail_btn: 'Pedir por correo', i_mail_btn_again: 'Pedir otra vez por correo',
    i_mail_off: 'Esta opción está apagada por ahora. Cuando se encienda podrás pedirle la factura al comercio por correo, en tu nombre.',
    i_mail_why_STATE: 'Este gasto ya no está pendiente de factura, así que no se puede pedir por correo.', i_mail_why_EXPIRED: 'Ya pasó el plazo para pedir esta factura.', i_mail_why_ENTITY_ARCHIVED: 'El RFC de este gasto está archivado. Reactívalo para pedirla por correo.',
    i_mail_no_consent: 'SGN le escribe al comercio en tu nombre, con los datos de {entity}. Antes del primer correo te pedimos tu autorización para ese RFC.',
    i_mail_ready: 'Puedes pedirle la factura al comercio por correo. Lo manda SGN en tu nombre con los datos de {entity} y, si no llega la factura, le vuelve a escribir al comercio a los 3 y a los 7 días.',
    i_mail_queued: 'Tu solicitud está en cola: sale en unos minutos a {to}. Las respuestas del comercio llegan a {reply}.', i_mail_sent: 'Enviado el {at} a {to}. Las respuestas del comercio llegan a {reply}.',
    i_mail_failed: 'No se pudo entregar el correo a {to}. Revisa la dirección y vuelve a intentarlo.', i_mail_paused: 'El correo está apagado por ahora: tu solicitud espera, y no se manda ni se insiste, hasta que se encienda.',
    i_mail_rem_title: 'Recordatorios', i_mail_rem_day: 'A los {n} días', i_mail_rs_pending: 'programado (si no llega la factura)', i_mail_rs_queued: 'en cola', i_mail_rs_sending: 'enviándose', i_mail_rs_sent: 'enviado', i_mail_rs_failed: 'no se pudo enviar', i_mail_rs_cancelled: 'cancelado', i_mail_rs_none: '—',
    i_mail_stop_invoiced: 'La solicitud anterior se detuvo porque ya llegó la factura.', i_mail_stop_no_invoice: 'La solicitud anterior se detuvo porque marcaste «No me dan factura».', i_mail_stop_problem: 'La solicitud anterior se detuvo porque la factura traía un problema.', i_mail_stop_deadline: 'La solicitud anterior se detuvo porque venció el plazo.', i_mail_stop_consent_revoked: 'La solicitud anterior se detuvo porque quitaste tu autorización.', i_mail_stop_cancelled: 'Cancelaste la solicitud anterior: no se mandan más recordatorios.', i_mail_stop_send_failed: 'La solicitud anterior se detuvo porque no se pudo entregar el correo.',
    i_mail_left: 'Solicitudes por correo que quedan para este gasto: {n}.', i_mail_cancel: 'Cancelar y dejar de insistir', i_mail_revoke: 'Quitar mi autorización', i_mail_revoke_ask: '¿Quitar tu autorización para {entity}? Ya no se mandarán correos en su nombre y se cancelan los pendientes.',
    i_mail_f_title: 'Pedir la factura por correo', i_mail_f_intro: 'SGN manda el correo en tu nombre. Escribe a dónde mandarlo y a dónde quieres recibir la respuesta.', i_mail_f_to: 'Correo del comercio (donde piden las facturas)', i_mail_f_reply: 'Tu correo (donde quieres recibir la factura)', i_mail_f_lang: 'Idioma del correo',
    i_mail_f_consent: '[POR CONFIRMAR con abogado] Autorizo a SGN a mandar, en mi nombre, un correo al comercio con los datos fiscales de {entity} (RFC, nombre, código postal y régimen) para pedir mi factura. SGN no emite facturas ni guarda contraseñas de portales. Puedo quitar esta autorización cuando quiera.',
    i_mail_f_go: 'Mandar', i_mail_f_busy: 'Mandando…', i_mail_need_consent: 'Marca la casilla para autorizar el envío.', i_mail_bad_mail: 'Escribe un correo válido en cada casilla (uno solo en cada una).', i_mail_offline: 'Necesitas conexión para pedir por correo.',
    i_mail_done: 'Listo: tu solicitud quedó en cola.', i_mail_cancelled: 'Solicitud cancelada.', i_mail_revoked: 'Autorización quitada.',
    i_ev_mail_queued: 'Solicitud por correo en cola', i_ev_mail_sent: 'Correo enviado al comercio', i_ev_mail_stopped: 'Se detuvo la solicitud por correo', i_ev_mail_failed: 'No se pudo entregar el correo',
    i_e_MAIL_OFF: 'El correo está apagado por ahora.', i_e_NO_CONSENT: 'Falta tu autorización para ese RFC.', i_e_ACCEPT: 'Marca la casilla para autorizar el envío.', i_e_MAIL_TO: 'El correo del comercio no es válido (escribe uno solo).', i_e_MAIL_REPLY: 'Tu correo no es válido (escribe uno solo).', i_e_CONSENT_VERSION: 'El texto de la autorización cambió. Cierra esta ventana y ábrela otra vez.',
    i_e_ALREADY_ACTIVE: 'Ya hay una solicitud activa para este gasto.', i_e_TOO_MANY_REQUESTS: 'Este gasto ya llegó al máximo de solicitudes por correo.', i_e_MAIL_CAP_PERSON: 'Llegaste al máximo de solicitudes por correo de hoy. Inténtalo mañana.', i_e_MAIL_CAP_GLOBAL: 'El correo está muy ocupado hoy. Inténtalo mañana.', i_e_EXPIRED: 'Ya pasó el plazo para pedir esta factura.', i_e_NOT_ACTIVE: 'No hay una solicitud activa para cancelar.',
});
Object.assign(TXT.en, {
    i_mail_title: 'Ask by email', i_mail_btn: 'Ask by email', i_mail_btn_again: 'Ask by email again',
    i_mail_off: 'This option is off for now. When it is turned on you will be able to ask the merchant for the invoice by email, on your behalf.',
    i_mail_why_STATE: 'This expense is no longer waiting for an invoice, so it cannot be asked by email.', i_mail_why_EXPIRED: 'The time to ask for this invoice has passed.', i_mail_why_ENTITY_ARCHIVED: 'This expense’s RFC is archived. Reactivate it to ask by email.',
    i_mail_no_consent: 'SGN writes to the merchant on your behalf, with the data of {entity}. Before the first email we ask for your authorization for that RFC.',
    i_mail_ready: 'You can ask the merchant for the invoice by email. SGN sends it on your behalf with the data of {entity} and, if the invoice does not arrive, writes to the merchant again at 3 and 7 days.',
    i_mail_queued: 'Your request is queued: it goes out in a few minutes to {to}. The merchant’s replies arrive at {reply}.', i_mail_sent: 'Sent on {at} to {to}. The merchant’s replies arrive at {reply}.',
    i_mail_failed: 'The email could not be delivered to {to}. Check the address and try again.', i_mail_paused: 'Email is off for now: your request waits, and nothing is sent or repeated, until it is turned on.',
    i_mail_rem_title: 'Reminders', i_mail_rem_day: 'At {n} days', i_mail_rs_pending: 'scheduled (if the invoice does not arrive)', i_mail_rs_queued: 'queued', i_mail_rs_sending: 'being sent', i_mail_rs_sent: 'sent', i_mail_rs_failed: 'could not be sent', i_mail_rs_cancelled: 'cancelled', i_mail_rs_none: '—',
    i_mail_stop_invoiced: 'The previous request stopped because the invoice arrived.', i_mail_stop_no_invoice: 'The previous request stopped because you marked “They will not give me one”.', i_mail_stop_problem: 'The previous request stopped because the invoice had a problem.', i_mail_stop_deadline: 'The previous request stopped because the time ran out.', i_mail_stop_consent_revoked: 'The previous request stopped because you withdrew your authorization.', i_mail_stop_cancelled: 'You cancelled the previous request: no more reminders are sent.', i_mail_stop_send_failed: 'The previous request stopped because the email could not be delivered.',
    i_mail_left: 'Email requests left for this expense: {n}.', i_mail_cancel: 'Cancel and stop reminding', i_mail_revoke: 'Withdraw my authorization', i_mail_revoke_ask: 'Withdraw your authorization for {entity}? No more emails will be sent on its behalf and the pending ones are cancelled.',
    i_mail_f_title: 'Ask for the invoice by email', i_mail_f_intro: 'SGN sends the email on your behalf. Write where to send it and where you want to receive the answer.', i_mail_f_to: 'Merchant’s email (where they take invoice requests)', i_mail_f_reply: 'Your email (where you want to receive the invoice)', i_mail_f_lang: 'Language of the email',
    i_mail_f_consent: '[TO BE CONFIRMED with a lawyer] I authorize SGN to send, on my behalf, an email to the merchant with the tax data of {entity} (tax ID, name, postal code and regime) to ask for my invoice. SGN does not issue invoices or store portal passwords. I can withdraw this authorization at any time.',
    i_mail_f_go: 'Send', i_mail_f_busy: 'Sending…', i_mail_need_consent: 'Tick the box to authorize the sending.', i_mail_bad_mail: 'Write a valid email in each box (just one in each).', i_mail_offline: 'You need a connection to ask by email.',
    i_mail_done: 'Done: your request is queued.', i_mail_cancelled: 'Request cancelled.', i_mail_revoked: 'Authorization withdrawn.',
    i_ev_mail_queued: 'Email request queued', i_ev_mail_sent: 'Email sent to the merchant', i_ev_mail_stopped: 'The email request was stopped', i_ev_mail_failed: 'The email could not be delivered',
    i_e_MAIL_OFF: 'Email is off for now.', i_e_NO_CONSENT: 'Your authorization for that RFC is missing.', i_e_ACCEPT: 'Tick the box to authorize the sending.', i_e_MAIL_TO: 'The merchant’s email is not valid (write just one).', i_e_MAIL_REPLY: 'Your email is not valid (write just one).', i_e_CONSENT_VERSION: 'The authorization text changed. Close this window and open it again.',
    i_e_ALREADY_ACTIVE: 'There is already an active request for this expense.', i_e_TOO_MANY_REQUESTS: 'This expense reached the maximum of email requests.', i_e_MAIL_CAP_PERSON: 'You reached today’s maximum of email requests. Try again tomorrow.', i_e_MAIL_CAP_GLOBAL: 'Email is very busy today. Try again tomorrow.', i_e_EXPIRED: 'The time to ask for this invoice has passed.', i_e_NOT_ACTIVE: 'There is no active request to cancel.',
});
// CONSTANCIA DE SITUACIÓN FISCAL (Daniel, 2026-12-21): «Nueva razón social» pide primero la constancia (PDF o foto) para que el RFC, el nombre, el código postal y el régimen salgan idénticos a los del SAT. El archivo se lee en el
// servidor de SGN (nunca en un servicio externo). Desde 2026-12-22 se guarda TODO lo que trae y el archivo, CIFRADOS, como versiones (historial); el texto leído no se guarda. SGN no valida la constancia ante el SAT ni dice «verificada». [POR CONFIRMAR con contador]
Object.assign(TXT.es, {
    i_cs_title: 'Sube tu constancia de situación fiscal', i_cs_why: 'Así tus datos salen idénticos a los del SAT y tu factura no se rechaza por un error al escribirlos. Guardamos tu constancia como registro, cifrada y con su archivo: RFC, nombre, domicilio, regímenes con fechas, actividades y obligaciones.',
    i_cs_hint: 'Es el PDF que te da el SAT. Si solo tienes una foto o una captura de pantalla, también sirve.', i_cs_pdf: 'Subir PDF', i_cs_photo: 'Tomar foto', i_cs_image: 'Elegir imagen',
    i_cs_skip: 'No la tengo ahora', i_cs_try: 'Mejor subir mi constancia', i_cs_back: 'Volver a mis datos', i_cs_skip_note: 'Este RFC se guardará como «Sin constancia». Cuando la tengas, toca «Agregar constancia» en tu lista.',
    i_cs_reading: 'Leyendo tu constancia…', i_cs_reading_wait: 'Puede tardar unos segundos. Se lee en el servidor de SGN: no se manda a ningún otro servicio.', i_cs_cancel: 'Cancelar',
    i_cs_pdf_banner: 'Datos tomados de tu constancia', i_cs_issued: 'emitida el {date}', i_cs_photo_banner: 'Leímos tu foto. Revisa que cada dato sea igual al de tu constancia antes de guardar.', i_cs_again: 'Subir otra constancia',
    i_cs_from: 'Tomado de tu constancia', i_cs_locked_edit: 'Tomado de tu constancia. Para cambiarlo, sube tu constancia nueva.', i_cs_check: 'Revisa que sea igual a tu constancia.', i_cs_missing: 'No lo pudimos leer: escríbelo como aparece en tu constancia.',
    i_cs_society: 'Quitamos el tipo de sociedad (por ejemplo «S.A. de C.V.»). Revisa que sea igual a tu constancia. [POR CONFIRMAR con contador]', i_cs_regime_pick: 'Tu constancia trae varios regímenes: elige con el que vas a pedir tus facturas.',
    i_cs_pill: 'Constancia leída', i_cs_read_on: 'Constancia leída el {date}', i_cs_photo_rev: 'de foto, revisada por ti', i_cs_pill_hint: 'Tus datos salieron de tu constancia en PDF. SGN no la valida ante el SAT.',
    i_cs_pill_photo_hint: 'Tus datos salieron de una foto de tu constancia y tú los revisaste. SGN no la valida ante el SAT.', i_cs_add: 'Agregar constancia', i_cs_update: 'Actualizar con mi constancia',
    i_cs_update_title: 'Actualizar con mi constancia', i_cs_update_h: 'Sube tu constancia nueva', i_cs_update_why: 'Tiene que ser la constancia de este mismo RFC ({rfc}). Antes de guardar te mostramos qué cambió.',
    i_cs_diff_title: 'Esto cambió respecto a lo que tenías:', i_cs_diff_item: '{field}: antes «{from}», ahora «{to}»', i_cs_nodiff: 'Tus datos ya eran iguales a los de tu constancia.', i_cs_f_name: 'Nombre', i_cs_f_zip: 'Código postal', i_cs_f_regime: 'Régimen',
    i_cs_e_offline: 'Para leer tu constancia hace falta internet. Puedes llenar tus datos a mano.', i_cs_e_image: 'No pudimos abrir esa imagen. Prueba con otra foto o con el PDF.',
    i_e_CS_FORMAT: 'Ese archivo no sirve. Sube el PDF de tu constancia o una foto (JPG, PNG o WEBP).', i_e_CS_SIZE: 'El archivo es demasiado grande o trae muchas páginas. El PDF debe pesar máximo 6 MB y la foto 7 MB.',
    i_e_CS_UNREADABLE: 'No pudimos leer el archivo. Prueba con el PDF original del SAT o con una foto derecha, con buena luz y sin sombras.', i_e_CS_SCANNED: 'Ese PDF es una imagen y no trae texto que podamos leer. Toma una foto de tu constancia o sube una captura de pantalla.',
    i_e_CS_NOT_CONSTANCIA: 'Ese archivo no parece una constancia de situación fiscal del SAT. Revisa que sea el documento correcto.', i_e_CS_BUSY: 'Hay muchas lecturas en este momento. Espera un minuto e inténtalo de nuevo.',
    i_e_CS_UNAVAILABLE: 'La lectura de constancias no está disponible por ahora. Puedes llenar tus datos a mano.', i_e_CS_EXPIRED: 'La lectura de tu constancia caducó. Súbela otra vez.', i_e_CS_MISMATCH: 'Los datos no coinciden con tu constancia. Súbela otra vez.',
    i_e_CS_RFC_MISMATCH: 'Esa constancia es de otro RFC. Sube la constancia de este mismo RFC.',
    m_inv_cs_pdf: 'Eliges el PDF de tu constancia de situación fiscal; SGN lee tus datos (RFC, nombre, domicilio, regímenes…) y los guarda cifrados, con el archivo, como registro.', m_inv_cs_pdf_e: 'Así no los escribes y no te equivocas.',
    m_inv_cs_photo: 'Abre la cámara para fotografiar tu constancia; SGN la lee y tú revisas los datos.', m_inv_cs_photo_e: 'Sirve si solo tienes la hoja impresa.',
    m_inv_cs_image: 'Eliges una foto o captura de tu constancia que ya tengas en el aparato.', m_inv_cs_image_e: 'Una captura del PDF también sirve.',
    m_inv_cs_skip: 'Llenas los datos a mano. El RFC queda como «Sin constancia».', m_inv_cs_skip_e: 'Cuando la consigas, toca «Agregar constancia».',
    m_inv_cs_again: 'Subes otra constancia para volver a leer tus datos.', m_inv_cs_again_e: 'Si cambiaste de domicilio o de régimen.',
    m_inv_cs_add: 'Lee tu constancia para que estos datos salgan idénticos a los del SAT. Antes de guardar te muestra qué cambió.', m_inv_cs_add_e: 'Solo sirve la constancia del mismo RFC.',
    m_inv_cs_cancel: 'Dejas de esperar la lectura y regresas.', m_inv_cs_cancel_e: 'Si tardó mucho o elegiste mal el archivo.',
});
Object.assign(TXT.en, {
    i_cs_title: 'Upload your tax situation certificate', i_cs_why: 'This way your details match the tax authority’s exactly and your invoice is not rejected over a typing mistake. We keep your certificate as a record, encrypted and with its file: RFC, name, address, regimes with dates, activities and obligations.',
    i_cs_hint: 'It is the PDF the SAT gives you. If you only have a photo or a screenshot, that works too.', i_cs_pdf: 'Upload PDF', i_cs_photo: 'Take a photo', i_cs_image: 'Choose an image',
    i_cs_skip: 'I do not have it now', i_cs_try: 'Upload my certificate instead', i_cs_back: 'Back to my details', i_cs_skip_note: 'This RFC will be saved as “No certificate”. When you have it, tap “Add certificate” in your list.',
    i_cs_reading: 'Reading your certificate…', i_cs_reading_wait: 'It can take a few seconds. It is read on SGN’s server: it is not sent to any other service.', i_cs_cancel: 'Cancel',
    i_cs_pdf_banner: 'Details taken from your certificate', i_cs_issued: 'issued on {date}', i_cs_photo_banner: 'We read your photo. Check that every detail matches your certificate before saving.', i_cs_again: 'Upload another certificate',
    i_cs_from: 'Taken from your certificate', i_cs_locked_edit: 'Taken from your certificate. To change it, upload your new certificate.', i_cs_check: 'Check that it matches your certificate.', i_cs_missing: 'We could not read it: type it as it appears on your certificate.',
    i_cs_society: 'We removed the company type (for example “S.A. de C.V.”). Check that it matches your certificate. [TO BE CONFIRMED with an accountant]', i_cs_regime_pick: 'Your certificate lists several regimes: choose the one you will use to ask for invoices.',
    i_cs_pill: 'Certificate read', i_cs_read_on: 'Certificate read on {date}', i_cs_photo_rev: 'from a photo, checked by you', i_cs_pill_hint: 'Your details came from your certificate in PDF. SGN does not validate it with the SAT.',
    i_cs_pill_photo_hint: 'Your details came from a photo of your certificate and you checked them. SGN does not validate it with the SAT.', i_cs_add: 'Add certificate', i_cs_update: 'Update with my certificate',
    i_cs_update_title: 'Update with my certificate', i_cs_update_h: 'Upload your new certificate', i_cs_update_why: 'It must be the certificate of this same RFC ({rfc}). Before saving we show you what changed.',
    i_cs_diff_title: 'This changed from what you had:', i_cs_diff_item: '{field}: before “{from}”, now “{to}”', i_cs_nodiff: 'Your details were already the same as your certificate.', i_cs_f_name: 'Name', i_cs_f_zip: 'Postal code', i_cs_f_regime: 'Regime',
    i_cs_e_offline: 'Reading your certificate needs internet. You can fill in your details by hand.', i_cs_e_image: 'We could not open that image. Try another photo or the PDF.',
    i_e_CS_FORMAT: 'That file does not work. Upload the PDF of your certificate or a photo (JPG, PNG or WEBP).', i_e_CS_SIZE: 'The file is too big or has too many pages. The PDF can weigh up to 6 MB and the photo up to 7 MB.',
    i_e_CS_UNREADABLE: 'We could not read the file. Try the original PDF from the SAT or a straight photo with good light and no shadows.', i_e_CS_SCANNED: 'That PDF is an image and has no text we can read. Take a photo of your certificate or upload a screenshot.',
    i_e_CS_NOT_CONSTANCIA: 'That file does not look like a SAT tax situation certificate. Check that it is the right document.', i_e_CS_BUSY: 'There are many readings right now. Wait a minute and try again.',
    i_e_CS_UNAVAILABLE: 'Reading certificates is not available right now. You can fill in your details by hand.', i_e_CS_EXPIRED: 'The reading of your certificate expired. Upload it again.', i_e_CS_MISMATCH: 'The details do not match your certificate. Upload it again.',
    i_e_CS_RFC_MISMATCH: 'That certificate belongs to another RFC. Upload the certificate of this same RFC.',
    m_inv_cs_pdf: 'You choose the PDF of your tax situation certificate; SGN reads your details (RFC, name, address, regimes…) and keeps them encrypted, with the file, as a record.', m_inv_cs_pdf_e: 'This way you do not type them and cannot make a mistake.',
    m_inv_cs_photo: 'Opens the camera to photograph your certificate; SGN reads it and you check the details.', m_inv_cs_photo_e: 'It works if you only have the printed sheet.',
    m_inv_cs_image: 'You choose a photo or screenshot of your certificate that is already on the device.', m_inv_cs_image_e: 'A screenshot of the PDF works too.',
    m_inv_cs_skip: 'You fill in the details by hand. The RFC stays as “No certificate”.', m_inv_cs_skip_e: 'When you get it, tap “Add certificate”.',
    m_inv_cs_again: 'You upload another certificate to read your details again.', m_inv_cs_again_e: 'If you moved or changed regime.',
    m_inv_cs_add: 'Reads your certificate so these details match the SAT’s exactly. Before saving it shows you what changed.', m_inv_cs_add_e: 'Only the certificate of the same RFC works.',
    m_inv_cs_cancel: 'You stop waiting for the reading and go back.', m_inv_cs_cancel_e: 'If it took too long or you picked the wrong file.',
});
// REGISTRO de la constancia de situación fiscal (Daniel, 2026-12-22): «me debe guardar los regímenes fiscales, todos los datos… y hacer un resguardo de la información como registro, ya que estos datos se actualizan constantemente».
// Se guarda TODO lo que trae (cifrado) y el archivo, una versión por constancia nueva; aquí van la lectura con todos los regímenes y fechas, el historial y el detalle de cada versión. SGN no la valida ante el SAT.
Object.assign(TXT.es, {
    i_csf_store: 'Se guardarán todos los datos de tu constancia (cifrados) y el archivo, como registro. Tu constancia cambia con el tiempo y así conservas cada versión. SGN no la valida ante el SAT.',
    i_csf_regs_title: 'Regímenes de tu constancia', i_csf_regs_none: 'No pudimos leer los regímenes de tu constancia: elige el tuyo de la lista. [POR CONFIRMAR con contador]',
    i_csf_reg_range: 'del {from} al {to}', i_csf_reg_since: 'desde el {from}', i_csf_reg_nodate: 'sin fechas', i_csf_reg_ended: 'Ya terminó', i_csf_reg_unk: 'Clave por confirmar',
    i_csf_reg_unknown_note: 'No reconocimos el nombre de alguno de tus regímenes; su clave está por confirmar. [POR CONFIRMAR con contador]', i_csf_more: 'Ver todo lo que leímos',
    i_csf_same: 'Esta constancia es igual a la última que tenías guardada: no se creará otra versión, solo se anotará que la volviste a leer.', i_csf_changed: 'Cambió respecto a tu última constancia:',
    i_csf_unverified: 'Se leyó de una foto: estos datos no están verificados. Revisa que cada uno sea igual a tu constancia.',
    i_csf_c_first: 'Primera constancia', i_csf_c_name: 'Nombre', i_csf_c_address: 'Domicilio', i_csf_c_regime_added: 'Régimen agregado', i_csf_c_regime_added_n: '{n} regímenes agregados', i_csf_c_regime_removed: 'Régimen quitado', i_csf_c_regime_removed_n: '{n} regímenes quitados',
    i_csf_c_regime_dates: 'Fechas de un régimen', i_csf_c_regime_dates_n: 'Fechas de {n} regímenes', i_csf_c_status: 'Estatus', i_csf_c_trade_name: 'Nombre comercial', i_csf_c_curp: 'CURP', i_csf_c_started_on: 'Inicio de operaciones', i_csf_c_capital: 'Régimen de capital',
    i_csf_c_activities: 'Actividades', i_csf_c_obligations: 'Obligaciones', i_csf_c_other: 'Otros datos',
    i_csf_hist_btn: 'Historial de constancias ({n})', i_csf_hist_title: 'Historial de constancias', i_csf_hist_note: 'Cada constancia nueva con cambios se guarda como una versión, cifrada y con su archivo. Se conservan las últimas {n} de este RFC. SGN no las valida ante el SAT.',
    i_csf_files_note: 'Tus archivos de constancias ocupan {used} MB de {max} MB. Si te pasas, se borran los archivos más viejos; sus datos se quedan.', i_csf_empty: 'Este RFC todavía no tiene constancias guardadas.',
    i_csf_offline: 'Para ver tu historial hace falta internet: estos datos no se guardan en tu aparato.', i_csf_issued: 'Emitida el {date}', i_csf_issued_none: 'Sin fecha de emisión', i_csf_readon: 'Leída el {date}', i_csf_src_pdf: 'PDF', i_csf_src_foto: 'Foto',
    i_csf_regs_n: 'Regímenes: {n}', i_csf_file_yes: 'Con archivo', i_csf_file_no: 'Sin archivo', i_csf_open: 'Ver detalle', i_csf_ver_title: 'Constancia del {date}', i_csf_ver_title_none: 'Constancia sin fecha de emisión',
    i_csf_sat_note: 'Sin validar ante el SAT: esto es lo que decía tu constancia cuando la subiste.', i_csf_s_ident: 'Identificación', i_csf_s_addr: 'Domicilio fiscal', i_csf_s_regs: 'Regímenes (con fechas)', i_csf_s_acts: 'Actividades económicas', i_csf_s_obls: 'Obligaciones',
    i_csf_l_rfc: 'RFC', i_csf_l_name: 'Nombre o razón social', i_csf_l_kind: 'Tipo', i_csf_l_curp: 'CURP', i_csf_l_trade: 'Nombre comercial', i_csf_l_started: 'Inicio de operaciones', i_csf_l_status: 'Estatus en el padrón', i_csf_l_status_on: 'Último cambio de estado',
    i_csf_l_idcif: 'idCIF', i_csf_l_capital: 'Régimen de capital', i_csf_l_zip: 'Código postal', i_csf_l_road_type: 'Tipo de vialidad', i_csf_l_road: 'Nombre de vialidad', i_csf_l_ext: 'Número exterior', i_csf_l_int: 'Número interior', i_csf_l_neigh: 'Colonia',
    i_csf_l_loc: 'Localidad', i_csf_l_mun: 'Municipio o demarcación', i_csf_l_state: 'Entidad federativa', i_csf_l_between: 'Entre calles', i_csf_and: 'y', i_csf_none: 'No se pudo leer esta parte de la constancia.', i_csf_due: 'Vencimiento: {due}',
    i_csf_dl: 'Descargar archivo', i_csf_del: 'Borrar esta versión', i_csf_del_ask: '¿Borrar esta versión? Se borran sus datos y su archivo; las demás versiones se quedan.', i_csf_deleted: 'Versión borrada.', i_csf_no_file: 'Esta versión no tiene archivo guardado.',
    i_csf_saved_new: 'RFC guardado. También guardamos tu constancia como una versión nueva.', i_csf_saved_same: 'RFC guardado. Esa constancia ya la tenías: no se creó otra versión.', i_csf_trimmed: 'Para no pasarte del espacio se borraron archivos de constancias más viejas (sus datos se quedaron).',
    m_inv_csf_hist: 'Abre el historial de constancias de este RFC: una versión por cada constancia nueva, con lo que cambió.', m_inv_csf_hist_e: 'Sirve para ver cómo cambiaron tus regímenes o tu domicilio.',
    m_inv_csf_back: 'Regresas a la pantalla de tus RFC.', m_inv_csf_back_e: 'Tus versiones se quedan guardadas.',
    m_inv_csf_ver: 'Abre todos los datos de esa versión: identificación, domicilio, regímenes con fechas, actividades y obligaciones.', m_inv_csf_ver_e: 'Los ves tal como los leímos de tu constancia.',
    m_inv_csf_ver_back: 'Regresas al historial de constancias.', m_inv_csf_ver_back_e: 'No se borra nada.', m_inv_csf_file: 'Descarga el archivo original que subiste (PDF o foto) de esa versión.', m_inv_csf_file_e: 'Por ejemplo, para mandárselo a tu contador.',
    m_inv_csf_del_ask: 'Pide confirmar para borrar esa versión con sus datos y su archivo.', m_inv_csf_del_ask_e: 'Las demás versiones se quedan.', m_inv_csf_del_do: 'Borra esa versión para siempre.', m_inv_csf_del_do_e: 'No se puede deshacer.',
});
Object.assign(TXT.en, {
    i_csf_store: 'All the details of your certificate will be saved (encrypted), plus the file, as a record. Your certificate changes over time, and this way you keep every version. SGN does not validate it with the SAT.',
    i_csf_regs_title: 'Regimes on your certificate', i_csf_regs_none: 'We could not read the regimes on your certificate: choose yours from the list. [TO BE CONFIRMED with an accountant]',
    i_csf_reg_range: 'from {from} to {to}', i_csf_reg_since: 'since {from}', i_csf_reg_nodate: 'no dates', i_csf_reg_ended: 'Already ended', i_csf_reg_unk: 'Code to be confirmed',
    i_csf_reg_unknown_note: 'We did not recognize the name of one of your regimes; its code is to be confirmed. [TO BE CONFIRMED with an accountant]', i_csf_more: 'See everything we read',
    i_csf_same: 'This certificate is the same as the last one you had saved: no new version will be created, we will only note that you read it again.', i_csf_changed: 'What changed since your last certificate:',
    i_csf_unverified: 'It was read from a photo: these details are not verified. Check that each one matches your certificate.',
    i_csf_c_first: 'First certificate', i_csf_c_name: 'Name', i_csf_c_address: 'Address', i_csf_c_regime_added: 'Regime added', i_csf_c_regime_added_n: '{n} regimes added', i_csf_c_regime_removed: 'Regime removed', i_csf_c_regime_removed_n: '{n} regimes removed',
    i_csf_c_regime_dates: 'Dates of one regime', i_csf_c_regime_dates_n: 'Dates of {n} regimes', i_csf_c_status: 'Status', i_csf_c_trade_name: 'Trade name', i_csf_c_curp: 'CURP', i_csf_c_started_on: 'Start of operations', i_csf_c_capital: 'Capital regime',
    i_csf_c_activities: 'Activities', i_csf_c_obligations: 'Obligations', i_csf_c_other: 'Other details',
    i_csf_hist_btn: 'Certificate history ({n})', i_csf_hist_title: 'Certificate history', i_csf_hist_note: 'Each new certificate with changes is saved as a version, encrypted and with its file. The last {n} of this RFC are kept. SGN does not validate them with the SAT.',
    i_csf_files_note: 'Your certificate files use {used} MB of {max} MB. If you go over, the oldest files are deleted; their details stay.', i_csf_empty: 'This RFC has no saved certificates yet.',
    i_csf_offline: 'You need internet to see your history: these details are not stored on your device.', i_csf_issued: 'Issued on {date}', i_csf_issued_none: 'No issue date', i_csf_readon: 'Read on {date}', i_csf_src_pdf: 'PDF', i_csf_src_foto: 'Photo',
    i_csf_regs_n: 'Regimes: {n}', i_csf_file_yes: 'With file', i_csf_file_no: 'No file', i_csf_open: 'See details', i_csf_ver_title: 'Certificate of {date}', i_csf_ver_title_none: 'Certificate with no issue date',
    i_csf_sat_note: 'Not validated with the SAT: this is what your certificate said when you uploaded it.', i_csf_s_ident: 'Identification', i_csf_s_addr: 'Tax address', i_csf_s_regs: 'Regimes (with dates)', i_csf_s_acts: 'Economic activities', i_csf_s_obls: 'Obligations',
    i_csf_l_rfc: 'RFC', i_csf_l_name: 'Name or company name', i_csf_l_kind: 'Type', i_csf_l_curp: 'CURP', i_csf_l_trade: 'Trade name', i_csf_l_started: 'Start of operations', i_csf_l_status: 'Status in the registry', i_csf_l_status_on: 'Last status change',
    i_csf_l_idcif: 'idCIF', i_csf_l_capital: 'Capital regime', i_csf_l_zip: 'Postal code', i_csf_l_road_type: 'Street type', i_csf_l_road: 'Street name', i_csf_l_ext: 'Outside number', i_csf_l_int: 'Inside number', i_csf_l_neigh: 'Neighborhood',
    i_csf_l_loc: 'Locality', i_csf_l_mun: 'Municipality', i_csf_l_state: 'State', i_csf_l_between: 'Between streets', i_csf_and: 'and', i_csf_none: 'This part of the certificate could not be read.', i_csf_due: 'Due: {due}',
    i_csf_dl: 'Download file', i_csf_del: 'Delete this version', i_csf_del_ask: 'Delete this version? Its details and file are deleted; the other versions stay.', i_csf_deleted: 'Version deleted.', i_csf_no_file: 'This version has no saved file.',
    i_csf_saved_new: 'RFC saved. We also saved your certificate as a new version.', i_csf_saved_same: 'RFC saved. You already had that certificate: no new version was created.', i_csf_trimmed: 'To stay within your space, older certificate files were deleted (their details stayed).',
    m_inv_csf_hist: 'Opens the certificate history of this RFC: one version for each new certificate, with what changed.', m_inv_csf_hist_e: 'Useful to see how your regimes or address changed.',
    m_inv_csf_back: 'You go back to the screen of your RFCs.', m_inv_csf_back_e: 'Your versions stay saved.',
    m_inv_csf_ver: 'Opens every detail of that version: identification, address, regimes with dates, activities and obligations.', m_inv_csf_ver_e: 'You see them as we read them from your certificate.',
    m_inv_csf_ver_back: 'You go back to the certificate history.', m_inv_csf_ver_back_e: 'Nothing is deleted.', m_inv_csf_file: 'Downloads the original file you uploaded (PDF or photo) for that version.', m_inv_csf_file_e: 'For example, to send it to your accountant.',
    m_inv_csf_del_ask: 'Asks you to confirm deleting that version with its details and file.', m_inv_csf_del_ask_e: 'The other versions stay.', m_inv_csf_del_do: 'Deletes that version for good.', m_inv_csf_del_do_e: 'It cannot be undone.',
});
// «Mi RFC» y «Mis RFC» (Daniel, 2026-12-22): «Aquí esto se debe guardar en perfil, como mis RFCs, y otro mi RFC». Mi RFC = el propio (persona física, uno solo); Mis RFC = todos los demás (empresa, familiar…). Nada de esto es asesoría fiscal ni lo valida el SAT.
Object.assign(TXT.es, {
    i_self_tag: 'Mi RFC', i_self_title: 'Mi RFC', i_self_new: 'Registrar mi RFC', i_self_new_title: 'Registrar mi RFC', i_self_edit_title: 'Editar mi RFC', i_self_save: 'Guardar mi RFC', i_self_saved: 'Mi RFC guardado.',
    i_self_none_title: 'Registra tu RFC', i_self_none_body: 'Es el tuyo, el de persona física (13 caracteres). Puedes leerlo de tu constancia de situación fiscal (PDF o foto) o escribirlo a mano.',
    i_self_rfc_hint: 'Tu RFC de persona física: 13 caracteres. No se puede cambiar después.',
    i_self_pm_read: 'Esa constancia es de una empresa (persona moral). Aquí va tu RFC de persona física; la de la empresa guárdala en «Mis RFC».',
    i_self_pick: 'Elegir uno que ya tengo', i_self_pick_title: 'Elegir mi RFC', i_self_pick_intro: 'Estos son los RFC de persona física que ya registraste. Elige cuál es el tuyo; pasará a «Mi RFC».',
    i_self_pick_empty: 'No tienes otro RFC de persona física para elegir. Registra el tuyo primero.', i_self_pick_go: 'Este es mi RFC', i_self_change: 'Cambiar por otro RFC mío', i_self_off: 'Quitar de «Mi RFC»',
    i_self_set_title: '¿Este es tu RFC?', i_self_set_ask: '{name} · {rfc} pasará a «Mi RFC». No se borra nada.',
    i_self_set_replace: 'Ya tienes un «Mi RFC» ({old}). Si sigues, ese pasa a «Mis RFC» (no se borra nada) y {name} · {rfc} será tu «Mi RFC».', i_self_set_yes: 'Sí, es mi RFC', i_self_set_done: 'Listo, ese es tu «Mi RFC».',
    i_self_off_title: '¿Quitarlo de «Mi RFC»?', i_self_off_ask: '{name} dejará de ser tu «Mi RFC» y pasará a «Mis RFC», con sus gastos y su constancia. No se borra nada.', i_self_off_yes: 'Sí, quitarlo',
    i_self_off_done: 'Listo: ya no es tu «Mi RFC». Sigue en «Mis RFC».', i_self_off_full: 'No se puede quitar de «Mi RFC» porque «Mis RFC» ya tiene el máximo de activos ({max}). Archiva uno de «Mis RFC» primero.',
    i_self_others: 'Los RFC de una empresa, de un familiar o de quien quieras pedir facturas están en «Mis RFC».', i_self_others_go: 'Ir a «Mis RFC»',
    i_ents_self_note: 'Tu propio RFC está en «Mi RFC».', i_ents_self_go: 'Ir a «Mi RFC»', i_ents_empty: 'Aquí van los RFC de una empresa, de un familiar o de quien quieras pedir facturas. Aún no tienes ninguno.',
    i_selfcard_title: 'Registra tu RFC', i_selfcard_body: 'Aún no tienes «Mi RFC». Regístralo una vez y te lo ofrecemos primero al capturar un gasto.', i_selfcard_go: 'Registrar mi RFC',
    i_door_self: 'Mi RFC (el mío, persona física)', i_door_mis: 'Mis RFC (empresa, familiar…)',
    i_e_SELF_EXISTS: 'Ya tienes un «Mi RFC». Para cambiarlo usa «Elegir uno que ya tengo» en «Mi RFC».', i_e_SELF_KIND: 'Solo un RFC de persona física (13 caracteres) puede ser «Mi RFC».',
    i_e_SELF_FLAG: 'No pudimos marcar ese RFC como tuyo. Intenta de nuevo.', i_e_REPLACE: 'No pudimos cambiar tu «Mi RFC». Intenta de nuevo.',
    m_inv_self_open: 'Abre «Mi RFC»: tu propio RFC de persona física (o te deja registrarlo si aún no lo tienes).', m_inv_self_open_e: 'Lo llenas una sola vez y es el primero que te ofrecemos al capturar un gasto.',
    m_inv_self_go: 'Te lleva a «Mi RFC», tu propio RFC.', m_inv_self_go_e: 'Para ver o cambiar el tuyo.', m_inv_ents_go: 'Te lleva a «Mis RFC»: los de una empresa, un familiar, etc.', m_inv_ents_go_e: 'Por ejemplo, el RFC de tu negocio.',
    m_inv_self_new: 'Empieza a registrar tu RFC: lo lees de tu constancia (PDF o foto) o lo escribes a mano.', m_inv_self_new_e: 'Con la constancia, tus datos salen idénticos a los de ella.',
    m_inv_self_pick: 'Te deja elegir, entre los RFC de persona física que ya registraste, cuál es el tuyo.', m_inv_self_pick_e: 'Por si lo registraste en «Mis RFC» antes de que existiera «Mi RFC».',
    m_inv_self_pick_back: 'Regresas a «Mi RFC».', m_inv_self_pick_back_e: 'No se cambia nada.', m_inv_self_set: 'Marca ese RFC como el tuyo; antes te pide confirmar.', m_inv_self_set_e: 'Pasa a «Mi RFC» y no se borra nada.',
    m_inv_self_set_do: 'Confirma que ese es tu RFC. Si ya tenías otro en «Mi RFC», ese pasa a «Mis RFC».', m_inv_self_set_do_e: 'Sus gastos y su constancia se quedan donde están.',
    m_inv_self_off_ask: 'Pide confirmar para quitar este RFC de «Mi RFC». No se borra nada.', m_inv_self_off_ask_e: 'Pasa a «Mis RFC».', m_inv_self_off_do: 'Lo quita de «Mi RFC»: pasa a «Mis RFC» con sus gastos y su constancia.', m_inv_self_off_do_e: 'Después puedes marcar otro como el tuyo.',
});
Object.assign(TXT.en, {
    i_self_tag: 'My RFC', i_self_title: 'My RFC', i_self_new: 'Register my RFC', i_self_new_title: 'Register my RFC', i_self_edit_title: 'Edit my RFC', i_self_save: 'Save my RFC', i_self_saved: 'My RFC saved.',
    i_self_none_title: 'Register your RFC', i_self_none_body: 'It is yours, the individual one (13 characters). You can read it from your tax situation certificate (PDF or photo) or type it by hand.',
    i_self_rfc_hint: 'Your individual RFC: 13 characters. It cannot be changed later.',
    i_self_pm_read: 'That certificate belongs to a company. Your individual RFC goes here; save the company’s in “My RFCs”.',
    i_self_pick: 'Choose one I already have', i_self_pick_title: 'Choose my RFC', i_self_pick_intro: 'These are the individual RFCs you already registered. Choose which one is yours; it will move to “My RFC”.',
    i_self_pick_empty: 'You have no other individual RFC to choose from. Register yours first.', i_self_pick_go: 'This is my RFC', i_self_change: 'Switch to another RFC of mine', i_self_off: 'Remove from “My RFC”',
    i_self_set_title: 'Is this your RFC?', i_self_set_ask: '{name} · {rfc} will move to “My RFC”. Nothing is deleted.',
    i_self_set_replace: 'You already have a “My RFC” ({old}). If you continue, that one moves to “My RFCs” (nothing is deleted) and {name} · {rfc} becomes your “My RFC”.', i_self_set_yes: 'Yes, it is my RFC', i_self_set_done: 'Done, that is your “My RFC”.',
    i_self_off_title: 'Remove it from “My RFC”?', i_self_off_ask: '{name} will stop being your “My RFC” and move to “My RFCs”, with its expenses and its certificate. Nothing is deleted.', i_self_off_yes: 'Yes, remove it',
    i_self_off_done: 'Done: it is no longer your “My RFC”. It stays in “My RFCs”.', i_self_off_full: 'It cannot be removed from “My RFC” because “My RFCs” already has the maximum of active ones ({max}). Archive one of “My RFCs” first.',
    i_self_others: 'The RFCs of a company, a relative or anyone you ask invoices for are in “My RFCs”.', i_self_others_go: 'Go to “My RFCs”',
    i_ents_self_note: 'Your own RFC is in “My RFC”.', i_ents_self_go: 'Go to “My RFC”', i_ents_empty: 'Here go the RFCs of a company, a relative or anyone you ask invoices for. You have none yet.',
    i_selfcard_title: 'Register your RFC', i_selfcard_body: 'You do not have a “My RFC” yet. Register it once and we offer it first when you enter an expense.', i_selfcard_go: 'Register my RFC',
    i_door_self: 'My RFC (mine, individual)', i_door_mis: 'My RFCs (company, relative…)',
    i_e_SELF_EXISTS: 'You already have a “My RFC”. To change it use “Choose one I already have” in “My RFC”.', i_e_SELF_KIND: 'Only an individual RFC (13 characters) can be “My RFC”.',
    i_e_SELF_FLAG: 'We could not mark that RFC as yours. Try again.', i_e_REPLACE: 'We could not change your “My RFC”. Try again.',
    m_inv_self_open: 'Opens “My RFC”: your own individual RFC (or lets you register it if you do not have it yet).', m_inv_self_open_e: 'You fill it in once and it is the first one we offer when you enter an expense.',
    m_inv_self_go: 'Takes you to “My RFC”, your own RFC.', m_inv_self_go_e: 'To see or change yours.', m_inv_ents_go: 'Takes you to “My RFCs”: the ones of a company, a relative, etc.', m_inv_ents_go_e: 'For example, your business’s RFC.',
    m_inv_self_new: 'Starts registering your RFC: you read it from your certificate (PDF or photo) or type it by hand.', m_inv_self_new_e: 'With the certificate, your details match it exactly.',
    m_inv_self_pick: 'Lets you choose, among the individual RFCs you already registered, which one is yours.', m_inv_self_pick_e: 'In case you registered it in “My RFCs” before “My RFC” existed.',
    m_inv_self_pick_back: 'You go back to “My RFC”.', m_inv_self_pick_back_e: 'Nothing changes.', m_inv_self_set: 'Marks that RFC as yours; it asks you to confirm first.', m_inv_self_set_e: 'It moves to “My RFC” and nothing is deleted.',
    m_inv_self_set_do: 'Confirms that this is your RFC. If you already had another in “My RFC”, it moves to “My RFCs”.', m_inv_self_set_do_e: 'Their expenses and certificate stay where they are.',
    m_inv_self_off_ask: 'Asks you to confirm removing this RFC from “My RFC”. Nothing is deleted.', m_inv_self_off_ask_e: 'It moves to “My RFCs”.', m_inv_self_off_do: 'Removes it from “My RFC”: it moves to “My RFCs” with its expenses and certificate.', m_inv_self_off_do_e: 'Afterwards you can mark another one as yours.',
});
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
        queue: { items: [], failed: [] }, syncing: false, syncBlocked: '', seq: 0, csSeq: 0, lastEntity: 0, csf: null,
        sort: 'recent', rules: null, rf: null, wf: null, alerts: null, alertList: null, prefs: null, rulesError: '', alertsError: '', defaultEntityId: null, pickSeq: 0, prevSeq: 0,
        backTo: '', // «Negocios» (2026-12-22): 'bizd' = el gasto o el formulario se abrió desde un negocio y el «‹» regresa a ese negocio
        scope: 'all', scopeEnt: 0, // Proyectos, viajes y empresas (2026-12-22): el ámbito que se ve en el inicio (all | personal | business | company) y, en «company», una sola empresa (id) o 0 = todas
        host: '', entSum: null, // Mi perfil (Perfil único, 2026-12-20): host 'profile' = las razones sociales se ven dentro de Cuenta › Mi perfil (S.view 'me-pf-ents'); entSum = {active, max, self} para la lista de Mi perfil (active = solo «Mis RFC»; self = «Mi RFC» o null)
    };
    let PF = null; // mi-profile.js (si cargó): Buzón le manda a Mi perfil lo de las razones sociales
    let BIZ = null; // mi-inv-biz.js (si cargó): la pantalla «Negocios»; se arma al final de este archivo
    let QK = null; // mi-inv-quick.js (si cargó): «Gasto rápido» y «Por completar»; se arma al final de este archivo
    let DOCS = null; // mi-inv-docs.js (si cargó): los documentos de cada gasto (tickets, factura PDF, XML y fotos); se arma al final de este archivo
    let PJ = null; // mi-inv-proj.js (si cargó): proyectos, viajes, empresas y reembolsos; se arma al final de este archivo
    let PO = null; // mi-inv-portal.js (si cargó): «Portales guiados» (pieza 7): la guía paso a paso del portal de un comercio con los datos listos para copiar; se arma al final de este archivo
    let QR = null; // mi-inv-qr.js (si cargó): «Facturar un ticket con QR» y «Buscar un comercio» (pieza 4, comercios con SGN); se arma al final de este archivo
    let TEAM = null; // mi-inv-team.js (si cargó): «Mi empresa y mi equipo» (pieza 5, Facturas del equipo: la empresa invita a compartir viáticos); se arma al final de este archivo
    let WA = null; // mi-inv-wa.js (si cargó): «Pedir por WhatsApp» (abrir WhatsApp con el mensaje listo y, apagado, que SGN lo mande); se arma al final de este archivo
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
        if (e && e.code === 'INV_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; I.page = 'main'; I.host = ''; I.form = null; I.entForm = null; I.detail = null; I.up = null; I.seq += 1; H.reloadMe(); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }

    // Repintar tras leer datos en segundo plano: no mientras la persona escribe en un formulario (se perdería el cursor); lo escrito ya está en el estado, así que al cerrar el formulario todo se ve al día
    const repaint = () => { if ((S.view === 'inv' || ((S.view === 'me-pf-ents' || S.view === 'me-pf-rfc') && I.host === 'profile')) && !S.modal && I.page !== 'add' && I.page !== 'ent' && I.page !== 'rules' && !(BIZ && BIZ.typing()) && !(PJ && PJ.typing()) && !(QK && QK.typing())) H.render(); };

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
    // «Mi RFC» (2026-12-22): el RFC propio (a lo más uno, nunca archivado); «Mis RFC» = los demás
    const selfEnt = () => (I.entities || []).find((e) => e.isSelf && !e.archived) || null;
    const misEntities = () => activeEntities().filter((e) => !e.isSelf);
    const selfCandidates = () => (I.entities || []).filter((e) => !e.archived && !e.isSelf && e.kind === 'person');
    const entsSorted = (list) => list.slice().sort((a, b) => (b.isSelf ? 1 : 0) - (a.isSelf ? 1 : 0)); // «Mi RFC» primero; el orden del resto no cambia
    const entOptLabel = (e) => `${e.isSelf ? `${T('i_self_tag')} · ` : ''}${entLabel(e)}`;
    const selfSum = (list) => { const e = (list || []).find((x) => x.isSelf && !x.archived); return e ? { id: e.id, label: e.alias || e.name, rfc: e.rfc } : null; };
    const daysText = (e) => {
        if (e.noLimit && OPEN_STATES.includes(e.state)) return T('i_no_limit'); // pieza 2: plazo «sin límite»: nunca vence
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
        && CATEGORIES.includes(it.category) && PAY.includes(it.payMethod) && typeof it.purchasedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.purchasedOn) && typeof it.deadlineOn === 'string' && typeof it.note === 'string'
        && (it.viatic === undefined || typeof it.viatic === 'boolean') && (it.cardLast4 === undefined || (typeof it.cardLast4 === 'string' && /^(\d{4})?$/.test(it.cardLast4)))
        && (it.scope === undefined || ['business', 'company'].includes(it.scope)) && (it.projectId === undefined || (Number.isInteger(it.projectId) && it.projectId > 0)) && (it.tripId === undefined || (Number.isInteger(it.tripId) && it.tripId > 0)) && (it.payKind === undefined || ['reimburse', 'viatic', 'own'].includes(it.payKind));
    // el gasto rápido de la cola lleva SOLO lo que el aparato sabe: id, lugar, total y día (el RFC, la categoría y el pago los pone el servidor al enviarlo)
    const okQuick = (it) => !!it && typeof it === 'object' && it.quick === true && typeof it.uid === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(it.uid) && typeof it.merchant === 'string' && typeof it.amount === 'string' && typeof it.purchasedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.purchasedOn);
    const okAny = (it) => okQuick(it) || okItem(it);
    function loadQueue() {
        try {
            const q = JSON.parse(H.store.get(qKey(), '') || '{}');
            I.queue = { items: Array.isArray(q.items) ? q.items.filter(okAny) : [], failed: Array.isArray(q.failed) ? q.failed.filter((it) => okAny(it) && typeof it.code === 'string') : [] };
        } catch { I.queue = { items: [], failed: [] }; }
    }
    const saveQueue = () => { if (!phoneKey()) return; if (!I.queue.items.length && !I.queue.failed.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(I.queue)); };
    // para poder capturar sin internet se recuerdan SOLO los nombres de las razones sociales (sin RFC) y la zona horaria
    function cacheNow() { try { H.store.set(cKey(), JSON.stringify({ entities: activeEntities().map((e) => ({ id: e.id, label: entLabel(e), self: !!e.isSelf, scope: e.scope || '', workRel: e.workRel || '' })), ...(PJ ? { projects: PJ.cacheList() } : {}) })); } catch { /* sin caché */ } } // sin RFC ni montos: solo los nombres para poder capturar sin internet
    function cached() { try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); return c && Array.isArray(c.entities) ? c : null; } catch { return null; } }

    // ---- datos ----
    async function syncTz(st) {
        let tz = '';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* sin zona: se usa la que ya tiene guardada */ }
        if (!tz || tz === st.tz) return;
        try { const out = await H.api('PUT', '/inv/settings', { tz }); st.tz = tz; st.today = out.today; } catch (e) { if (e.code === 'UNAUTHENTICATED' || e.code === 'INV_OFF' || e.code === 'MUST_CHANGE_PIN') throw e; }
    }
    // el ámbito y la empresa que se ven en el inicio (los filtros del servidor: scope y entity)
    const scopeQ = () => [I.scope && I.scope !== 'all' ? `scope=${I.scope}` : '', I.scopeEnt ? `entity=${I.scopeEnt}` : ''].filter(Boolean).join('&');
    const listUrl = (filter, sort, offset) => `/inv/expenses?filter=${filter}&sort=${sort}&limit=${PAGE}&offset=${offset}${scopeQ() ? `&${scopeQ()}` : ''}`;
    async function loadAll(seq) {
        const [summary, ents, list, al] = await Promise.all([H.api('GET', `/inv/summary${scopeQ() ? `?${scopeQ()}` : ''}`), H.api('GET', '/inv/entities'), H.api('GET', listUrl(I.filter, I.sort, 0)), H.api('GET', '/inv/alerts?limit=1').catch(() => null), CH ? CH.load() : null, PJ ? PJ.loadHome().catch(() => null) : null, TEAM ? TEAM.load().catch(() => null) : null]);
        if (seq !== undefined && seq !== I.seq) return;
        I.summary = summary; I.entities = ents.entities; I.list = list; I.defaultEntityId = ents.defaultEntityId || null;
        if (al) I.alerts = { unseen: al.unseen, total: al.total, quiet: al.quiet };
        I.status.limits = { ...(I.status.limits || {}), maxEntities: ents.maxEntities, entities: ents.active };
        I.entSum = { active: ents.active, max: ents.maxEntities, self: selfSum(ents.entities) };
        if (QK && I.filter === 'incomplete' && !Number(summary && summary.incomplete)) { I.filter = 'all'; try { I.list = await H.api('GET', listUrl('all', I.sort, 0)); } catch { /* se queda la lista vacía de «Por completar» */ } } // ya no queda ninguno por completar: la lista vuelve a «Todos»
        cacheNow();
        if (QK) QK.prefetch(); // los últimos lugares de «Gasto rápido» quedan listos antes de abrir la hoja
    }
    async function refresh() {
        const seq = ++I.seq;
        I.loading = true; I.error = '';
        try {
            let st;
            try { st = await H.api('GET', '/inv/status'); } catch (e) {
                const c = cached();
                if (e.code === 'OFFLINE' && c) { I.status = { offlineCache: true, limits: {}, catalogs: {} }; I.entities = c.entities.map((x) => ({ id: x.id, alias: x.label, name: x.label, archived: false, rfc: '', expenseCount: 0, isSelf: !!x.self, scope: x.scope || (x.self ? 'personal' : ''), workRel: x.workRel || '' })); if (PJ && Array.isArray(c.projects)) PJ.fromCache(c.projects); return; }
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
        S.view = 'inv'; I.host = ''; I.page = 'main'; I.filter = 'all'; I.form = null; I.entForm = null; I.detail = null; I.up = null; I.error = ''; I.backTo = '';
        if (BIZ) BIZ.reset();
        if (PJ) PJ.reset();
        if (DOCS) DOCS.leave();
        loadQueue();
        H.render(); window.scrollTo(0, 0);
        return refresh().then(() => sync());
    }
    // El Inicio (Factura): abre Facturas y deja listo el formulario de un gasto nuevo; si todavía no tiene una razón social, se queda en la pantalla del servicio, donde se agrega
    function quickAdd() {
        return open().then(() => { if (S.view === 'inv' && I.page === 'main' && !S.modal && activeEntities().length) { if (QK && QK.canQuick()) QK.open(); else startForm(null); } });
    }

    // Desde el Inicio («Subir factura», mi-sheet.js): ese gasto, listo para subir su XML
    function openUpload(id) {
        open();
        return openDetail(id).then(() => {
            if (S.view !== 'inv' || I.page !== 'detail' || !I.detail || !I.detail.expense || I.detail.expense.incomplete) return; // «Por completar»: solo se abre, para revisarlo
            I.up = { xml: null, pdf: null, busy: false, error: '' }; H.render();
            const c = document.getElementById('mi-inv-upload'); if (c) c.scrollIntoView({ block: 'center' });
        });
    }
    // «Ya la pedí» y «No hay factura» desde el Inicio (y su «Deshacer»): las mismas rutas de siempre. { ok } | { error } | { gone }
    async function mark(id, action) {
        if (offline()) return { error: T('f_d_offline') };
        try { await H.api('POST', `/inv/expenses/${encodeURIComponent(id)}/status`, { action }); reloadData(true); return { ok: true }; } catch (e) { if (bad(e, true)) return { gone: true }; return { error: err(e) }; }
    }

    // ---- cola: enviar lo guardado sin internet (el servidor no duplica si el id se repite) ----
    async function sync() {
        if (I.syncing || !visible() || !I.queue.items.length || offline()) return;
        I.syncing = true; I.syncBlocked = ''; let sent = 0; let stripped = 0;
        try {
            while (I.queue.items.length) {
                const it = I.queue.items[0];
                try {
                    const out = await H.api('POST', it.quick ? '/inv/expenses/quick' : '/inv/expenses', it.quick ? { uid: it.uid, merchant: it.merchant, amount: it.amount, purchasedOn: it.purchasedOn } : { uid: it.uid, entityId: it.entityId, merchant: it.merchant, folio: it.folio, amount: it.amount, category: it.category, payMethod: it.payMethod, purchasedOn: it.purchasedOn, ...(it.deadlineOn ? { deadlineOn: it.deadlineOn } : {}), note: it.note, ...(it.viatic ? { viatic: true } : {}), ...(it.cardLast4 ? { cardLast4: it.cardLast4 } : {}), ...(it.scope ? { scope: it.scope } : {}), ...(it.projectId ? { projectId: it.projectId } : {}), ...(it.tripId ? { tripId: it.tripId } : {}), ...(it.payKind ? { payKind: it.payKind } : {}) });
                    I.queue.items.shift(); sent += 1; saveQueue(); if (DOCS && out && out.expense) DOCS.afterSynced(it.uid, out.expense.id); // sus documentos (guardados en este teléfono) ya pueden subirse
                } catch (e) {
                    if (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN') { bad(e, true); break; }
                    if (e.code === 'INV_OFF') { bad(e, true); break; }
                    if (e.code === 'OFFLINE') break;
                    if (e.code === 'RATE_LIMIT') { setTimeout(sync, 30000); break; }
                    // el proyecto o el viaje ya no existen (o el proyecto se cerró) mientras no había internet: el gasto NO se pierde, se manda sin ellos
                    if ((e.status === 400 || e.status === 409) && ['PROJECT', 'TRIP', 'PROJECT_CLOSED'].includes(e.code) && (it.projectId || it.tripId)) { delete it.projectId; delete it.tripId; stripped += 1; saveQueue(); continue; }
                    if ((e.status === 400 || e.status === 409) && VALIDATION.includes(e.code)) { I.queue.failed.push({ ...it, code: e.code }); I.queue.items.shift(); saveQueue(); continue; }
                    I.syncBlocked = e.code || 'ERROR'; break; // otro error del servidor: se conservan y se reintenta después
                }
            }
        } finally { I.syncing = false; }
        if (stripped) H.toast(T('pj_moved_toast'));
        if (sent) { H.toast(T('i_sync_done', { n: sent })); if (S.view === 'inv') await reloadData(true); }
        else repaint();
    }
    function afterMe() {
        if (visible()) { loadQueue(); if (I.queue.items.length) sync(); if (DOCS) DOCS.start(); }
        const qrToken = QR && QR.afterMe(); // la página del QR del ticket manda a /mi#factura=<código>: se abre Facturas con la hoja de pedir y el ticket ya buscado
        if (qrToken && visible()) open().then(() => QR.openClaim(qrToken)); // primero se cargan sus razones sociales; si no, la hoja de pedir saldría sin ninguna que elegir
    }
    function reset() { if (PO) PO.reset(); if (QR) QR.reset(); if (TEAM) TEAM.reset(); if (BIZ) BIZ.reset(); if (PJ) PJ.reset(); if (QK) QK.reset(); if (DOCS) DOCS.reset(); if (WA) WA.reset(); I.scope = 'all'; I.scopeEnt = 0; I.backTo = ''; I.host = ''; I.entSum = null; I.status = null; I.summary = null; I.list = null; I.entities = null; I.form = null; I.entForm = null; I.detail = null; I.up = null; I.page = 'main'; I.filter = 'all'; I.queue = { items: [], failed: [] }; I.error = ''; I.seq += 1; I.sort = 'recent'; I.rules = null; I.rf = null; I.wf = null; I.alerts = null; I.alertList = null; I.prefs = null; I.rulesError = ''; I.alertsError = ''; I.defaultEntityId = null; if (CH) CH.reset(); }
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`invq.${k}`); H.store.del(`inv.cache.${k}`); if (DOCS) DOCS.purge(k); } }
    // Cuántos gastos guardados sin internet siguen sin enviarse (se lee del aparato: sirve aunque Facturas no se haya abierto en esta sesión). Cerrar sesión los borra, así que antes se avisa.
    function pendingCount() { loadQueue(); return I.queue.items.length + (DOCS ? DOCS.pendCount() : 0); } // los documentos esperando en este teléfono también se perderían al cerrar sesión
    // «Mis datos de Facturas» en «Yo»: solo si la persona tiene datos guardados (conteo > 0), aunque el servicio no esté disponible. Descargar y borrar siempre funcionan mientras haya sesión.
    function dataCard() {
        const inv = S.me && S.me.invoices;
        if (!inv || !inv.hasData) return '';
        return `<section class="mi-card" id="mi-inv-mydata"><h2>${esc(T('i_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(inv.visible ? T('i_data_hint') : T('i_data_yo', { n: inv.dataCount }))}</p>${DOCS ? DOCS.dataBlock() : ''}
            <button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="csv">${esc(T('i_dl_csv'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="zip">${esc(T('i_dl_zip'))}</button>
            <button type="button" class="mi-btn danger block" data-act="inv-data-ask">${esc(T('i_del_data'))}</button></section>`;
    }

    // ---- piezas de pantalla ----
    const logo = `<span class="mi-svc-logo fin-logo" style="--svc:#6B4FA0;--svc-ink:#ffffff" aria-hidden="true">${RECEIPT}</span>`;
    // soon = el servicio todavía no está abierto para esta persona (interruptor del SaaS cerrado): la ficha se ve atenuada con «Próximamente» y sin «Abrir» (Daniel, 2026-12-15, Detalle 5)
    function tile(soon) {
        if (soon) return `<article class="mi-svc inv-tile mi-cart-tile off" data-svc-tile="inv" data-act="svc-soon">${logo}<div class="mi-svc-body"><strong>${esc(T('i_title'))} <span class="mi-badge">${esc(T('svcSoon'))}</span></strong><small>${esc(T('i_tile_sub'))}</small></div></article>`;
        // pieza 2: solo el NÚMERO de avisos sin ver (nunca montos ni comercios); el servidor lo pone en 0 en las horas tranquilas
        const n = Math.max(0, Number(S.me && S.me.invoices && S.me.invoices.alerts) || 0);
        const badge = n ? ` <span class="inv-badge" role="img" aria-label="${esc(T(n === 1 ? 'i_tile_alerts_one' : 'i_tile_alerts', { n }))}">${n > 99 ? '99+' : n}</span>` : '';
        return `<article class="mi-svc inv-tile">${logo}<div class="mi-svc-body"><strong>${esc(T('i_title'))}${badge}</strong><small>${esc(T('i_tile_sub'))}</small></div><div class="mi-svc-actions"><button type="button" class="mi-btn small" data-act="inv-open">${esc(T('open'))}</button></div></article>`;
    }
    const head = (backAct, backLabel) => `<div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="${backAct}">‹ ${esc(backLabel)}</button></div>`;
    const kv = (label, value) => (value ? `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>` : '');
    function pendingBox() {
        const n = I.queue.items.length; const f = I.queue.failed; let html = '';
        if (n) html += `<section class="mi-card fin-pending"><h3>${esc(T('i_pending', { n }))}</h3><p class="mi-muted" style="margin:0">${esc(T('i_pending_hint'))}</p>${I.syncBlocked ? `<p class="mi-muted" style="margin:0">${esc(T('i_sync_blocked', { why: err({ code: I.syncBlocked }) }))}</p>` : ''}<button type="button" class="mi-btn small ghost" data-act="inv-queue-discard">${esc(T('i_pending_discard'))}</button></section>`;
        if (f.length) html += `<section class="mi-card fin-failed"><h3>${esc(T('i_failed_title', { n: f.length }))}</h3><p class="mi-muted" style="margin:0">${esc(T('i_failed_hint'))}</p>${f.map((it, i) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(it.merchant)} · ${esc(it.amount)}</b><span>${esc(err({ code: it.code }))}</span></div><button type="button" class="mi-btn small ghost" data-act="inv-failed-discard" data-id="${i}">${esc(T('i_failed_discard'))}</button></div>`).join('')}</section>`;
        return html + (DOCS ? DOCS.pendingBox() : '');
    }
    // act = lo que hace el toque (por omisión abre el detalle; en un proyecto o viaje lo abre «viniendo de» ahí)
    function rowHtml(e, act) {
        const ent = entById(e.entityId);
        const sub = [dayLabel(e.purchasedOn), ent ? entLabel(ent) : '', daysText(e)].filter(Boolean).join(' · ');
        const inc = !!(QK && e.incomplete); // «Por completar» (gasto rápido): la fila dice qué se puso solo y al tocarla se abre «Completar gasto»
        return `<article class="fin-mov"><button type="button" class="inv-rowbtn" data-act="${inc && act === 'inv-detail' ? 'inv-qk-complete' : act}" data-id="${esc(e.id)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(e.merchant)}</b><span>${esc(sub)}</span>${inc ? QK.autoLine(e) : ''}${PJ ? PJ.chips(e) : ''}${DOCS ? DOCS.chips(e) : ''}</span><span class="inv-right"><span class="fin-amt">${esc(money(e.amountCents))}</span>${inc ? QK.pill() : pill(e.state)}</span></span></button></article>`;
    }
    const expenseRow = (e) => rowHtml(e, 'inv-detail');
    function queuedRow(it) {
        const ent = entById(it.entityId);
        return `<article class="fin-mov pend"><div class="fin-row"><div class="fin-row-body"><b>${esc(it.merchant)}</b><span>${esc(dayLabel(it.purchasedOn))}${ent ? ` · ${esc(entLabel(ent))}` : ''} · ${esc(T('i_pending_tag'))}${it.quick ? ` · ${esc(T('iq_pill'))}` : ''}</span></div><span class="fin-amt">${esc(money(parseAmount(it.amount) || 0))}</span></div></article>`;
    }
    // GRÁFICOS DE INICIO (2026-12-22, mi-inv-charts.js): reemplazan al Resumen de siempre; si la lectura no llegó (sin internet, error) se queda el Resumen simple de abajo. Lo que se «indaga» (tocar una cifra o una barra) deja la lista de «Mis gastos» filtrada.
    // «Negocios» ya existe (BIZ): tocar un negocio de «Dónde más he gastado» abre su detalle. Gancho para lo que todavía no existe: «Proyectos» enchufa window.MiProyectos = { openProject(id), openList() }; sin él ese bloque no sale.
    const hookOf = (name, fn) => { const o = window[name]; return o && typeof o[fn] === 'function' ? o : null; };
    const soonRows = () => { const s = I.summary; return s && s.soon && s.soon.length ? `<h3>${esc(T('i_soon_title'))}</h3>${s.soon.map(expenseRow).join('')}` : ''; };
    async function goList(filter, sort) {
        if (sort && SORTS.includes(sort)) I.sort = sort;
        await setFilter(filter);
        const el = document.getElementById('mi-inv-list'); if (el) el.scrollIntoView({ block: 'start' });
    }
    const CH = typeof window.MiInvCharts === 'function' ? window.MiInvCharts(H, {
        money: (cents) => money(cents), canAdd: () => activeEntities().length > 0, goList, soonRows,
        get bizOpen() { return BIZ ? (ref) => BIZ.openDetail(ref, 'main') : null; }, // «Negocios» (mi-inv-biz.js): la clave del negocio es la misma `merchant_key` que manda el servidor en `ref`
        get bizList() { return BIZ ? () => { BIZ.openList(); } : null; },
        get projOpen() { const b = hookOf('MiProyectos', 'openProject'); return b ? (id) => b.openProject(id) : null; },
        get projList() { const b = hookOf('MiProyectos', 'openList'); return b ? () => b.openList() : null; },
        scopeQuery: () => (scopeQ() ? `&${scopeQ()}` : ''), // el inicio por ámbito / empresa
    }) : null;
    const summaryBlock = () => (CH && !(I.status && I.status.offlineCache) && I.summary && CH.view()) || summaryCard();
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
        // Daniel, 2026-12-22: el nombre del servicio ya está en la barra de arriba; el h1 sigue para el lector de pantalla (mi-sr) y no se repite en grande
        const top = `${head('inv-home', T('i_home'))}<h1 class="mi-sr">${esc(T('i_title'))}</h1>`;
        if (!st) return `<main class="mi-main">${top}${I.error ? `<p class="mi-err" role="alert">${esc(I.error)}</p><button type="button" class="mi-btn block" data-act="inv-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const off = offline() || st.offlineCache ? `<p class="mi-note" role="status">${esc(T('i_offline'))}</p>` : '';
        const quickOk = !!(QK && QK.canQuick()); // con un RFC personal el botón de siempre es «Gasto rápido»; si no, el formulario completo de antes
        const addBtn = activeEntities().length ? (quickOk ? QK.fab() : `<button type="button" class="mi-btn block fin-add" data-act="inv-add">${esc(T('i_add_expense'))}</button>`) : '';
        if (st.offlineCache) {
            const rows = I.queue.items.map(queuedRow).join('');
            return `<main class="mi-main">${top}${off}${pendingBox()}${rows ? `<section class="mi-card">${rows}</section>` : ''}${addBtn}</main>`;
        }
        const noEnt = !(I.entities || []).length; const allArchived = !noEnt && !activeEntities().length;
        const noEntBtns = noEnt ? `<button type="button" class="mi-btn block" data-act="inv-self-open">${esc(T('i_door_self'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-ent-new-first">${esc(T('i_door_mis'))}</button>` : `<button type="button" class="mi-btn block" data-act="inv-ents">${esc(T('i_ents_btn'))}</button>`;
        const entCard = noEnt || allArchived ? `<section class="mi-card"><h2>${esc(T('i_noent_title'))}</h2><p style="margin:0">${esc(T(noEnt ? 'i_noent_body' : 'i_noent_archived'))}</p>${PF ? `<p class="mi-muted" style="margin:0">${esc(T('i_noent_pf'))}</p>` : ''}${noEntBtns}</section>` : '';
        // «Mi RFC» (2026-12-22): si ya tiene RFC pero ninguno marcado como suyo, una tarjeta chica lo invita a registrarlo
        const selfAsk = !noEnt && !allArchived && !selfEnt() ? `<section class="mi-card inv-selfask"><h3>${esc(T('i_selfcard_title'))}</h3><p class="mi-muted" style="margin:0">${esc(T('i_selfcard_body'))}</p><button type="button" class="mi-btn small" data-act="inv-self-open">${esc(T('i_selfcard_go'))}</button></section>` : '';
        const chips = `<div class="inv-chips" role="group" aria-label="${esc(T('i_filter_label'))}">${FILTERS.filter((f) => f !== 'incomplete' || (QK && QK.showChip())).map((f) => `<button type="button" data-act="inv-filter" data-value="${f}" aria-pressed="${I.filter === f}">${esc(f === 'incomplete' ? QK.chipLabel() : T(`i_f_${f}`))}</button>`).join('')}</div>`;
        const sorts = `<div class="inv-chips inv-sort" role="group" aria-label="${esc(T('i_sort_label'))}">${SORTS.map((s) => `<button type="button" data-act="inv-sort" data-value="${s}" aria-pressed="${I.sort === s}">${esc(T(`i_sort_${s}`))}</button>`).join('')}</div>`;
        const queued = I.queue.items.map(queuedRow).join('');
        const list = I.list
            ? (I.list.expenses.length || queued ? I.list.expenses.map(expenseRow).join('') + (I.list.expenses.length < I.list.total ? `<button type="button" class="mi-btn small ghost" data-act="inv-more">${esc(T('i_more'))}</button>` : '') : `<p class="mi-muted" style="margin:0">${esc(T(I.filter === 'all' ? 'i_empty' : I.filter === 'incomplete' ? 'iq_empty' : 'i_empty_filter'))}</p>`)
            : `<p class="mi-muted" style="margin:0">${esc(T('loading'))}</p>`;
        return `<main class="mi-main">${top}<p class="mi-muted" style="margin:0">${esc(T('i_scope'))}</p>${!noEnt && window.MiReports ? window.MiReports.button('invoices') : ''}${off}${pendingBox()}${entCard}${selfAsk}${TEAM ? TEAM.card() : ''}${QR ? QR.card() : ''}${noEnt || !QK ? '' : QK.card()}${noEnt ? '' : alertsCard()}${noEnt || !PJ ? '' : PJ.homeBar()}${noEnt ? '' : summaryBlock()}${noEnt || !PJ ? '' : PJ.homeBlock()}
            ${noEnt ? '' : `<section class="mi-card" id="mi-inv-list"><h2>${esc(T('i_list_title'))}</h2>${chips}${QK ? QK.listHint() : ''}${sorts}${I.error ? `<p class="mi-err" role="alert">${esc(I.error)}</p>` : ''}${queued}${list}</section>`}
            ${noEnt ? '' : `<button type="button" class="mi-btn ghost block" data-act="inv-ents">${esc(T('i_ents_btn'))}</button>${BIZ ? `<button type="button" class="mi-btn ghost block" data-act="inv-biz">${esc(T('biz_btn'))}</button>` : ''}<button type="button" class="mi-btn ghost block" data-act="inv-rules">${esc(T('i_rules_btn'))}</button>`}${quickOk ? '' : addBtn}${dataSection()}${quickOk ? addBtn : ''}</main>`;
    }
    // pieza 2: la tarjeta de avisos de la pantalla principal (solo un resumen; el detalle está en «Avisos»)
    function alertsCard() {
        const a = I.alerts; if (!a || !a.total) return '';
        const text = a.unseen ? T(a.unseen === 1 ? 'i_al_card_one' : 'i_al_card', { n: a.unseen }) : T('i_al_card_none');
        return `<section class="mi-card inv-alerts-card"><h2>${esc(T('i_alerts_btn'))}${a.unseen ? ` <span class="inv-badge" aria-hidden="true">${a.unseen > 99 ? '99+' : a.unseen}</span>` : ''}</h2><p class="mi-muted" style="margin:0" role="status">${esc(text)}</p><button type="button" class="mi-btn small ${a.unseen ? '' : 'ghost'}" data-act="inv-alerts">${esc(T('i_al_card_open'))}</button></section>`;
    }

    // ---- razones sociales ----
    const csDate = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
    const certLine = (e) => (e.certSource ? `${T('i_cs_read_on', { date: csDate(e.certReadAt) })}${e.certSource === 'foto' ? ` · ${T('i_cs_photo_rev')}` : ''}` : '');
    const certPill = (e) => (e.certSource
        ? `<span class="inv-pill requested" title="${esc(T(e.certSource === 'foto' ? 'i_cs_pill_photo_hint' : 'i_cs_pill_hint'))}">${esc(T('i_cs_pill'))}</span>`
        : `<span class="inv-pill muted" title="${esc(T('i_ent_nocert_hint'))}">${esc(T('i_ent_nocert'))}</span>`);
    function entitiesView() {
        const list = (I.entities || []).filter((e) => !e.isSelf); const lim = (I.status && I.status.limits) || {}; const mine = misEntities().length; const full = lim.maxEntities && mine >= lim.maxEntities;
        const rows = list.map((e) => `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(entLabel(e))}</b><span>${esc(e.rfc)} · ${esc(T(e.kind === 'company' ? 'i_ent_kind_company' : 'i_ent_kind_person'))}</span>${e.alias ? `<span>${esc(e.name)}</span>` : ''}${PJ ? PJ.entTag(e) : ''}<span>${esc(e.expenseCount === 1 ? T('i_ent_count_one') : T('i_ent_count', { n: e.expenseCount }))}${e.ruleCount ? ` · ${esc(e.ruleCount === 1 ? T('i_ent_rules_one') : T('i_ent_rules_n', { n: e.ruleCount }))}` : ''}</span>${e.certSource ? `<span class="inv-cs-from">${esc(certLine(e))}</span>` : ''}</div>
            <span class="inv-right">${certPill(e)}${e.archived ? `<span class="inv-pill no_invoice">${esc(T('i_ent_archived'))}</span>` : ''}${!e.archived && e.id === I.defaultEntityId ? `<span class="inv-pill muted">${esc(T('i_ent_default_tag'))}</span>` : ''}</span></div>
            <div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="inv-ent-edit" data-id="${esc(e.id)}">${esc(T('i_ent_edit'))}</button>${e.archived ? '' : `<button type="button" class="mi-btn small ghost" data-act="inv-cs-add" data-id="${esc(e.id)}">${esc(T(e.certSource ? 'i_cs_update' : 'i_cs_add'))}</button>`}${e.csfCount ? `<button type="button" class="mi-btn small ghost" data-act="inv-csf-hist" data-id="${esc(e.id)}">${esc(T('i_csf_hist_btn', { n: e.csfCount }))}</button>` : ''}<button type="button" class="mi-btn small ghost" data-act="inv-ent-archive" data-id="${esc(e.id)}" data-value="${e.archived ? '0' : '1'}">${esc(T(e.archived ? 'i_ent_unarchive' : 'i_ent_archive'))}</button>${e.expenseCount === 0 ? `<button type="button" class="mi-btn small danger" data-act="inv-ent-del-ask" data-id="${esc(e.id)}">${esc(T('i_ent_delete'))}</button>` : ''}</div></article>`).join('');
        const inPf = I.host === 'profile';
        const selfNote = `<section class="mi-card inv-selfnote"><p class="mi-muted" style="margin:0">${esc(T('i_ents_self_note'))}</p><button type="button" class="mi-btn small ghost" data-act="inv-self-go">${esc(T('i_ents_self_go'))}</button></section>`;
        return `<main class="mi-main">${inPf ? head('inv-pf-back', pfLabel()) : head('inv-ents-back', T('i_title'))}<h1>${esc(T('i_ents_title'))}</h1>
            ${selfNote}<section class="mi-card">${lim.maxEntities ? `<p class="mi-muted" style="margin:0">${esc(T(full ? 'i_ent_limit_full' : 'i_ent_limit', { n: mine, max: lim.maxEntities }))}</p>` : ''}${rows || `<p class="mi-muted" style="margin:0">${esc(T('i_ents_empty'))}</p>`}</section>
            ${full ? '' : `<button type="button" class="mi-btn block" data-act="inv-ent-new">${esc(T('i_ent_new'))}</button>`}${inPf ? '' : `<button type="button" class="mi-btn ghost block" data-act="inv-rules">${esc(T('i_rules_btn'))}</button>`}</main>`;
    }
    // ---- «MI RFC» (2026-12-22): el RFC propio de la persona (persona física, uno solo, con su constancia). Los demás RFC (empresa, familiar…) van en «Mis RFC». ----
    function selfLoading(inPf, title) { return `<main class="mi-main">${inPf ? head('inv-pf-back', pfLabel()) : head('inv-ents-back', T('i_title'))}<h1>${esc(title)}</h1>${I.error ? `<p class="mi-err" role="alert">${esc(I.error)}</p><button type="button" class="mi-btn block" data-act="inv-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`; }
    function selfView() {
        const inPf = I.host === 'profile';
        if (!I.entities || !I.status) return selfLoading(inPf, T('i_self_title'));
        const top = `${inPf ? head('inv-pf-back', pfLabel()) : head('inv-ents-back', T('i_title'))}<h1>${esc(T('i_self_title'))}</h1>`;
        const e = selfEnt(); const cands = selfCandidates();
        const others = `<section class="mi-card inv-selfnote"><p class="mi-muted" style="margin:0">${esc(T('i_self_others'))}</p><button type="button" class="mi-btn small ghost" data-act="inv-ents-go">${esc(T('i_self_others_go'))}</button></section>`;
        if (!e) {
            return `<main class="mi-main">${top}<section class="mi-card inv-self"><h2>${esc(T('i_self_none_title'))}</h2><p style="margin:0">${esc(T('i_self_none_body'))}</p>${PF ? `<p class="mi-muted" style="margin:0">${esc(T('i_noent_pf'))}</p>` : ''}
                <button type="button" class="mi-btn block" data-act="inv-self-new">${esc(T('i_self_new'))}</button>${cands.length ? `<button type="button" class="mi-btn ghost block" data-act="inv-self-pick">${esc(T('i_self_pick'))}</button>` : ''}</section>${others}</main>`;
        }
        return `<main class="mi-main">${top}<section class="mi-card inv-self"><div class="fin-row"><div class="fin-row-body"><b>${esc(entLabel(e))}</b>${e.alias ? `<span>${esc(e.name)}</span>` : ''}<span>${esc(e.rfc)} · ${esc(T('i_ent_kind_person'))}</span></div><span class="inv-right">${certPill(e)}</span></div>
            <div class="inv-kv">${kv(T('i_ent_regime'), regimeLabel(e.regime))}${kv(T('i_ent_zip'), e.zip)}</div>${e.certSource ? `<p class="mi-muted" style="margin:0">${esc(certLine(e))}</p>` : ''}
            <div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="inv-ent-edit" data-id="${esc(e.id)}">${esc(T('i_ent_edit'))}</button><button type="button" class="mi-btn small ghost" data-act="inv-cs-add" data-id="${esc(e.id)}">${esc(T(e.certSource ? 'i_cs_update' : 'i_cs_add'))}</button>${e.csfCount ? `<button type="button" class="mi-btn small ghost" data-act="inv-csf-hist" data-id="${esc(e.id)}">${esc(T('i_csf_hist_btn', { n: e.csfCount }))}</button>` : ''}</div></section>
            <section class="mi-card inv-selfnote">${cands.length ? `<button type="button" class="mi-btn small ghost" data-act="inv-self-pick">${esc(T('i_self_change'))}</button>` : ''}<button type="button" class="mi-btn small ghost" data-act="inv-self-off-ask" data-id="${esc(e.id)}">${esc(T('i_self_off'))}</button></section>${others}</main>`;
    }
    // «Elegir uno que ya tengo» (sugerencia mía): entre los RFC de persona física ya registrados, cuál es el de la persona
    function selfPickView() {
        const inPf = I.host === 'profile';
        if (!I.entities || !I.status) return selfLoading(inPf, T('i_self_pick_title'));
        const list = selfCandidates();
        const rows = list.map((e) => `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(entLabel(e))}</b><span>${esc(e.rfc)}</span>${e.alias ? `<span>${esc(e.name)}</span>` : ''}</div></div><div class="fin-mov-actions"><button type="button" class="mi-btn small" data-act="inv-self-set" data-id="${esc(e.id)}">${esc(T('i_self_pick_go'))}</button></div></article>`).join('');
        return `<main class="mi-main">${head('inv-self-pick-back', T('i_self_title'))}<h1>${esc(T('i_self_pick_title'))}</h1><section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T(list.length ? 'i_self_pick_intro' : 'i_self_pick_empty'))}</p>${rows}</section></main>`;
    }
    // marcar uno que ya existe como «Mi RFC» (si ya había otro, el servidor lo pasa a «Mis RFC» solo con replace:true; nada se borra)
    async function setSelf(id) {
        S.modal = null; const e = entById(Number(id)); if (!e) { H.render(); return; }
        const cur = selfEnt(); const replace = !!(cur && cur.id !== e.id);
        try {
            await H.api('POST', `/inv/entities/${encodeURIComponent(id)}/self`, { replace });
            I.csSeq += 1; I.entForm = null; I.page = 'self'; H.toast(T('i_self_set_done'));
            await reloadData(true); H.render(); window.scrollTo(0, 0);
            if (I.host === 'profile' && PF && S.view === 'me-pf-rfc') PF.saved('rfc');
        } catch (x) { if (x && x.code === 'SELF_EXISTS') await reloadData(true); if (bad(x)) return; H.render(); }
    }
    async function clearSelf(id) {
        S.modal = null;
        try {
            await H.api('DELETE', `/inv/entities/${encodeURIComponent(id)}/self`);
            I.page = 'self'; H.toast(T('i_self_off_done')); await reloadData(true); H.render(); window.scrollTo(0, 0);
        } catch (x) {
            if (x && x.code === 'TOO_MANY_ENTITIES') { H.toast(T('i_self_off_full', { max: (I.status && I.status.limits && I.status.limits.maxEntities) || 20 })); H.render(); return; }
            if (!bad(x)) H.render();
        }
    }
    // ---- REGISTRO de la constancia (2026-12-22): la lectura con TODOS sus datos, el historial de versiones y el detalle de cada una. Se pide al servidor cada vez (no se guarda en el aparato). ----
    const csfSrc = (src) => T(src === 'foto' ? 'i_csf_src_foto' : 'i_csf_src_pdf');
    const csfChipText = (c) => { const k = `i_csf_c_${c.code}`; const kn = `${k}_n`; if (c.n > 1 && T(kn) !== kn) return T(kn, { n: c.n }); return T(k) !== k ? T(k) : ''; };
    const csfChips = (changes) => { const html = (changes || []).map(csfChipText).filter(Boolean).map((t) => `<span class="inv-csf-chip">${esc(t)}</span>`).join(''); return html ? `<div class="inv-csf-chips">${html}</div>` : ''; };
    const csfRange = (from, to) => (from ? T(to ? 'i_csf_reg_range' : 'i_csf_reg_since', { from: dayLabel(from), to: dayLabel(to) }) : T('i_csf_reg_nodate'));
    const csfRegimeRow = (r) => `<li class="inv-csf-reg${r.to ? ' ended' : ''}"><b>${esc(r.name)}</b><span class="inv-csf-regmeta">${r.code ? `<span class="inv-csf-code">${esc(r.code)}</span>` : `<span class="inv-csf-code unk">${esc(T('i_csf_reg_unk'))}</span>`}<span>${esc(csfRange(r.from, r.to))}</span>${r.to ? `<span class="inv-csf-ended">${esc(T('i_csf_reg_ended'))}</span>` : ''}</span></li>`;
    const csfKv = (label, value) => `<div><span>${esc(label)}</span><b>${value ? esc(value) : '—'}</b></div>`;
    // lo leído (respuesta de «leer constancia») con la misma forma que lo guardado en una versión
    const csfDataOfRead = (rd) => { const x = rd.extra || {}; return { kind: rd.kind, rfc: rd.rfc.value, name: rd.name.value, unverified: rd.source !== 'pdf' || !!x.unverified, identification: { curp: x.curp, tradeName: x.tradeName, startedOn: x.startedOn, status: x.status, statusChangedOn: x.statusChangedOn, idcif: x.idcif, capitalRegime: x.capitalRegime }, address: x.address || {}, regimes: rd.regimes || [], activities: x.activities || [], obligations: x.obligations || [] }; };
    function csfSections(d, withRegimes) {
        const id = d.identification || {}; const a = d.address || {}; const sec = (title, body) => `<section class="inv-csf-sec"><h3>${esc(title)}</h3>${body}</section>`;
        const between = [a.between1, a.between2].filter(Boolean).join(` ${T('i_csf_and')} `);
        const ident = `<div class="inv-kv">${csfKv(T('i_csf_l_rfc'), d.rfc)}${csfKv(T('i_csf_l_name'), d.name)}${csfKv(T('i_csf_l_kind'), d.kind ? T(d.kind === 'company' ? 'i_ent_kind_company' : 'i_ent_kind_person') : '')}${d.kind === 'company' ? csfKv(T('i_csf_l_capital'), id.capitalRegime) : csfKv(T('i_csf_l_curp'), id.curp)}${csfKv(T('i_csf_l_trade'), id.tradeName)}${csfKv(T('i_csf_l_started'), id.startedOn ? dayLabel(id.startedOn) : '')}${csfKv(T('i_csf_l_status'), id.status)}${csfKv(T('i_csf_l_status_on'), id.statusChangedOn ? dayLabel(id.statusChangedOn) : '')}${csfKv(T('i_csf_l_idcif'), id.idcif)}</div>`;
        const addr = `<div class="inv-kv">${csfKv(T('i_csf_l_zip'), a.zip)}${csfKv(T('i_csf_l_road_type'), a.roadType)}${csfKv(T('i_csf_l_road'), a.roadName)}${csfKv(T('i_csf_l_ext'), a.extNumber)}${csfKv(T('i_csf_l_int'), a.intNumber)}${csfKv(T('i_csf_l_neigh'), a.neighborhood)}${csfKv(T('i_csf_l_loc'), a.locality)}${csfKv(T('i_csf_l_mun'), a.municipality)}${csfKv(T('i_csf_l_state'), a.state)}${csfKv(T('i_csf_l_between'), between)}</div>`;
        const none = `<p class="mi-muted" style="margin:0">${esc(T('i_csf_none'))}</p>`;
        const regs = (d.regimes || []).length ? `<ul class="inv-csf-regs">${d.regimes.map(csfRegimeRow).join('')}</ul>` : none;
        const acts = (d.activities || []).length ? `<ol class="inv-csf-list">${d.activities.map((x) => `<li><b>${esc(x.name)}</b><span>${esc(`${x.percent}% · ${csfRange(x.from, x.to)}`)}</span></li>`).join('')}</ol>` : none;
        const obls = (d.obligations || []).length ? `<ul class="inv-csf-list">${d.obligations.map((x) => `<li><b>${esc(x.name)}</b>${x.due ? `<span>${esc(T('i_csf_due', { due: x.due }))}</span>` : ''}<span>${esc(csfRange(x.from, x.to))}</span></li>`).join('')}</ul>` : none;
        return `${d.unverified ? `<p class="inv-check">${esc(T('i_csf_unverified'))}</p>` : ''}${sec(T('i_csf_s_ident'), ident)}${sec(T('i_csf_s_addr'), addr)}${withRegimes ? sec(T('i_csf_s_regs'), regs) : ''}${sec(T('i_csf_s_acts'), acts)}${sec(T('i_csf_s_obls'), obls)}`;
    }
    // al leer la constancia: TODOS los regímenes con su clave y sus fechas (la persona elige abajo con cuál va a pedir sus facturas), si es igual o qué cambió, y el aviso de lo que se guardará
    function csReadCard(rd, f) {
        const regs = rd.regimes || [];
        const regsHtml = regs.length ? `<h3>${esc(T('i_csf_regs_title'))}</h3><ul class="inv-csf-regs">${regs.map(csfRegimeRow).join('')}</ul>${regs.some((r) => !r.known) ? `<p class="inv-check">${esc(T('i_csf_reg_unknown_note'))}</p>` : ''}` : `<p class="inv-check">${esc(T('i_csf_regs_none'))}</p>`;
        const c = rd.csf; let status = '';
        if (f.id && c) status = c.same ? `<p class="inv-cs-banner ok" role="status">${esc(T('i_csf_same'))}</p>` : (c.changes && c.changes.length ? `<div class="inv-cs-banner warn" role="status"><b>${esc(T('i_csf_changed'))}</b>${csfChips(c.changes)}</div>` : '');
        return `<section class="inv-csf-read">${status}${regsHtml}<details class="inv-csf-more"><summary>${esc(T('i_csf_more'))}</summary>${csfSections(csfDataOfRead(rd), false)}</details><p class="inv-csf-store" role="note">${esc(T('i_csf_store'))}</p></section>`;
    }
    const csfHead = (c) => { const e = entById(c.entityId); return e ? `<p class="mi-muted" style="margin:0"><b>${esc(entLabel(e))}</b> · ${esc(e.rfc)}</p>` : ''; };
    function csfHistView(c) {
        const lim = c.limits || {}; let body;
        if (c.loading && !c.versions) body = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        else if (c.error) body = `<p class="mi-err" role="alert">${esc(c.error)}</p><button type="button" class="mi-btn small ghost" data-act="inv-csf-hist" data-id="${esc(c.entityId)}">${esc(T('retry'))}</button>`;
        else if (!(c.versions || []).length) body = `<p class="mi-muted" style="margin:0">${esc(T('i_csf_empty'))}</p>`;
        else body = c.versions.map((v) => `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(v.issuedOn ? T('i_csf_issued', { date: dayLabel(v.issuedOn) }) : T('i_csf_issued_none'))}</b><span>${esc(T('i_csf_readon', { date: csDate(v.readAt) }))}</span>${csfChips(v.changes)}</div>
            <span class="inv-right"><span class="inv-pill ${v.source === 'foto' ? 'to_request' : 'requested'}">${esc(csfSrc(v.source))}</span><span class="inv-pill muted">${esc(T(v.hasFile ? 'i_csf_file_yes' : 'i_csf_file_no'))}</span></span></div>
            <div class="fin-mov-actions"><span class="mi-muted">${esc(T('i_csf_regs_n', { n: v.regimesN }))}</span><button type="button" class="mi-btn small ghost" data-act="inv-csf-ver" data-id="${esc(v.id)}">${esc(T('i_csf_open'))}</button></div></article>`).join('');
        const used = ((c.filesUsed || 0) / 1048576).toFixed(1); const max = Math.round((lim.filesBytes || 0) / 1048576);
        return `<main class="mi-main">${head('inv-csf-back', T((entById(c.entityId) || {}).isSelf ? 'i_self_title' : 'i_ents_btn'))}<h1>${esc(T('i_csf_hist_title'))}</h1>${csfHead(c)}
            <p class="mi-muted" style="margin:0">${esc(T('i_csf_hist_note', { n: lim.versions || 20 }))}</p>
            <section class="mi-card">${body}</section>
            ${max && (c.versions || []).length ? `<p class="mi-muted" style="margin:0">${esc(T('i_csf_files_note', { used, max }))}</p>` : ''}
            <button type="button" class="mi-btn block" data-act="inv-cs-add" data-id="${esc(c.entityId)}" ${offline() ? 'disabled' : ''}>${esc(T('i_cs_update'))}</button></main>`;
    }
    function csfVerView(c) {
        const v = c.ver; const back = head('inv-csf-ver-back', T('i_csf_hist_title'));
        if (c.vloading || !v) return `<main class="mi-main">${back}<h1>${esc(T('i_csf_hist_title'))}</h1>${c.verror ? `<p class="mi-err" role="alert">${esc(c.verror)}</p>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const s0 = v.version;
        return `<main class="mi-main">${back}<h1>${esc(s0.issuedOn ? T('i_csf_ver_title', { date: dayLabel(s0.issuedOn) }) : T('i_csf_ver_title_none'))}</h1>${csfHead(c)}
            <p class="mi-muted" style="margin:0"><span class="inv-pill ${s0.source === 'foto' ? 'to_request' : 'requested'}">${esc(csfSrc(s0.source))}</span> ${esc(T('i_csf_readon', { date: csDate(s0.readAt) }))}</p>${csfChips(s0.changes)}
            <p class="mi-muted" style="margin:0">${esc(T('i_csf_sat_note'))}</p>
            <section class="mi-card inv-csf-detail">${csfSections(v.data, true)}</section>
            ${c.verror ? `<p class="mi-err" role="alert">${esc(c.verror)}</p>` : ''}
            ${s0.hasFile ? `<button type="button" class="mi-btn block" data-act="inv-csf-file" ${offline() ? 'disabled' : ''}>${esc(T('i_csf_dl'))}</button>` : `<p class="mi-muted" style="margin:0">${esc(T('i_csf_no_file'))}</p>`}
            <button type="button" class="mi-btn danger block" data-act="inv-csf-del-ask" data-id="${esc(s0.id)}">${esc(T('i_csf_del'))}</button></main>`;
    }
    const csfView = () => { const c = I.csf; if (!c) return entitiesView(); return c.verId ? csfVerView(c) : csfHistView(c); };
    async function csfLoad() {
        const c = I.csf; if (!c) return;
        c.loading = true; c.error = ''; H.render();
        if (offline()) { c.loading = false; c.error = T('i_csf_offline'); H.render(); return; }
        try { const out = await H.api('GET', `/inv/entities/${encodeURIComponent(c.entityId)}/csf`); if (I.csf !== c) return; c.versions = out.versions || []; c.limits = out.limits || {}; c.filesUsed = out.filesUsed || 0; c.loading = false; } catch (e) { if (I.csf !== c) return; if (bad(e, true)) return; c.loading = false; c.error = err(e); }
        H.render();
    }
    async function csfOpen(id) {
        const e = entById(Number(id)); if (!e) return;
        I.csf = { entityId: e.id, loading: true, error: '', versions: null, limits: {}, filesUsed: 0, verId: 0, ver: null, vloading: false, verror: '' };
        I.page = 'csf'; window.scrollTo(0, 0); await csfLoad();
    }
    async function csfVerOpen(vid) {
        const c = I.csf; if (!c) return;
        c.verId = Number(vid); c.ver = null; c.verror = ''; c.vloading = true; H.render(); window.scrollTo(0, 0);
        if (offline()) { c.vloading = false; c.verror = T('i_csf_offline'); H.render(); return; }
        try { const out = await H.api('GET', `/inv/entities/${encodeURIComponent(c.entityId)}/csf/${encodeURIComponent(vid)}`); if (I.csf !== c || c.verId !== Number(vid)) return; c.ver = out; c.vloading = false; } catch (e) { if (I.csf !== c) return; if (bad(e, true)) return; c.vloading = false; c.verror = err(e); }
        H.render();
    }
    async function csfFile() {
        const c = I.csf; if (!c || !c.ver) return; const v = c.ver.version;
        await download(`/inv/entities/${encodeURIComponent(c.entityId)}/csf/${encodeURIComponent(v.id)}/file`, `constancia-${v.issuedOn || v.id}.${v.fileKind === 'pdf' ? 'pdf' : 'jpg'}`);
    }
    async function csfDelete(id) {
        const c = I.csf; S.modal = null; if (!c) { H.render(); return; }
        try { const out = await H.api('DELETE', `/inv/entities/${encodeURIComponent(c.entityId)}/csf/${encodeURIComponent(id)}`); c.versions = out.versions || []; c.verId = 0; c.ver = null; c.verror = ''; H.toast(T('i_csf_deleted')); reloadData(true); } catch (e) { if (bad(e)) return; }
        H.render(); window.scrollTo(0, 0);
    }

    // step: 'ask' (pide la constancia) · 'reading' (la está leyendo el servidor) · 'form' (los datos). read = lo que leyó el servidor; readId = su clave; certSource = de dónde salieron los datos ya guardados; orig = lo que había antes (para decir qué cambió)
    const blankEntity = () => ({ id: null, rfc: '', name: '', zip: '', regime: '', cfdiUse: 'G03', alias: '', email: '', error: '', busy: false, step: 'ask', read: null, readId: '', certSource: '', csError: '', diff: null, manual: false, orig: null, self: false, scope: '', workRel: '', locked: false });
    // «Mi RFC» (self): solo persona física (13 caracteres) y se manda isSelf al crearlo; el «‹» y el título dicen «Mi RFC»
    const entBack = (f) => T(f.self ? 'i_self_title' : 'i_ents_btn');
    const entNewTitle = (f) => T(f.self ? 'i_self_new_title' : 'i_ent_new');
    const entFormOf = (e, step) => ({ ...blankEntity(), id: e.id, rfc: e.rfc, name: e.name, zip: e.zip, regime: e.regime, cfdiUse: e.cfdiUse || 'G03', alias: e.alias || '', email: e.email || '', certSource: e.certSource || '', orig: { name: e.name, zip: e.zip, regime: e.regime, scope: e.scope || '', workRel: e.workRel || '' }, step, self: !!e.isSelf, ...(PJ ? PJ.entInit(e) : {}) });
    const regimeLabel = (code) => (code ? `${code} · ${catalogName(code)}` : '');
    function csAskView(f) {
        const upd = !!f.id; const off = offline(); const dis = off ? 'disabled' : '';
        const lower = upd ? '' : `<button type="button" class="mi-btn ghost block" data-act="inv-cs-skip">${esc(T(f.read ? 'i_cs_back' : 'i_cs_skip'))}</button>`;
        return `<main class="mi-main">${head('inv-ent-cancel', entBack(f))}<h1>${esc(upd ? T('i_cs_update_title') : entNewTitle(f))}</h1>
            <section class="mi-card inv-cs"><h2>${esc(T(upd ? 'i_cs_update_h' : 'i_cs_title'))}</h2>
                ${upd || !PJ ? '' : PJ.typePicker(f)}<p style="margin:0">${esc(T(upd ? 'i_cs_update_why' : 'i_cs_why', { rfc: f.rfc }))}</p><p class="mi-muted" style="margin:0">${esc(T('i_cs_hint'))}</p>
                ${off ? `<p class="mi-err" role="alert">${esc(T('i_cs_e_offline'))}</p>` : ''}${f.csError && !(off && f.csError === T('i_cs_e_offline')) ? `<p class="mi-err" role="alert">${esc(f.csError)}</p>` : ''}
                <div class="inv-cs-btns"><button type="button" class="mi-btn block" data-act="inv-cs-pdf" ${dis}>${esc(T('i_cs_pdf'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-cs-photo" ${dis}>${esc(T('i_cs_photo'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-cs-image" ${dis}>${esc(T('i_cs_image'))}</button></div></section>${lower}</main>`;
    }
    function csReadingView(f) {
        return `<main class="mi-main">${head('inv-cs-cancel', entBack(f))}<h1>${esc(f.id ? T('i_cs_update_title') : entNewTitle(f))}</h1>
            <section class="mi-card inv-cs" role="status" aria-live="polite"><div class="mi-loading"><div class="mi-spin" aria-hidden="true"></div></div><p style="margin:0;text-align:center"><b>${esc(T('i_cs_reading'))}</b></p><p class="mi-muted" style="margin:0;text-align:center">${esc(T('i_cs_reading_wait'))}</p></section>
            <button type="button" class="mi-btn ghost block" data-act="inv-cs-cancel">${esc(T('i_cs_cancel'))}</button></main>`;
    }
    function entityFormView() {
        const f = I.entForm;
        if (f.step === 'ask') return csAskView(f);
        if (f.step === 'reading') return csReadingView(f);
        const kind = f.self ? 'person' : rfcKind(f.rfc); const regimes = kind === 'company' ? REGIMES_COMPANY : REGIMES_PERSON;
        const rd = f.read; const pdf = !!(rd && rd.source === 'pdf');
        const okCodes = rd ? (rd.regimes || []).filter((r) => r.known && r.supported).map((r) => r.code) : [];
        // PDF: lo que se leyó con certeza no se puede escribir encima (para no cometer errores); foto: todo se puede corregir y lo dudoso se marca
        const lockedRead = (k) => pdf && rd[k].state === 'ok';
        const lockedSaved = (k) => !rd && !!f.id && f.certSource === 'pdf' && (k === 'name' || k === 'zip'); // una razón ya tomada de un PDF: su nombre y su código postal solo cambian con una constancia nueva
        const locked = (k) => lockedRead(k) || lockedSaved(k);
        const fromTag = `<span class="inv-cs-from">✓ ${esc(T('i_cs_from'))}</span>`;
        const stateNote = (k) => {
            if (!rd) return lockedSaved(k) ? `<span class="inv-cs-from">${esc(T('i_cs_locked_edit'))}</span>` : '';
            if (lockedRead(k)) return fromTag;
            if (rd[k].state === 'falta') return `<span class="inv-check">${esc(T('i_cs_missing'))}</span>`;
            return `<span class="inv-check">${esc(T(k === 'name' && rd.society ? 'i_cs_society' : 'i_cs_check'))}</span>`;
        };
        const pickRegimes = pdf && okCodes.length ? regimes.filter((c) => okCodes.includes(c)) : regimes; // PDF: solo los regímenes que trae la constancia
        const lockRegime = pdf && okCodes.length === 1 && rd.regime.state === 'ok';
        let regimeNote = '';
        if (rd) { if (lockRegime) regimeNote = fromTag; else if (pdf && okCodes.length > 1) regimeNote = `<span class="inv-check">${esc(T('i_cs_regime_pick'))}</span>`; else if (rd.regime.state !== 'ok') regimeNote = `<span class="inv-check">${esc(T(rd.regime.state === 'falta' ? 'i_cs_missing' : 'i_cs_check'))}</span>`; }
        const opt = (code, current) => `<option value="${esc(code)}" ${code === current ? 'selected' : ''}>${esc(`${code} · ${catalogName(code)}`)}</option>`;
        let top = '';
        if (rd) {
            top = `<p class="inv-cs-banner ${pdf ? 'ok' : 'warn'}" role="status"><b>${esc(T(pdf ? 'i_cs_pdf_banner' : 'i_cs_photo_banner'))}</b>${pdf && rd.issuedOn ? ` · ${esc(T('i_cs_issued', { date: dayLabel(rd.issuedOn) }))}` : ''}</p>`;
            if (f.id) top += f.diff && f.diff.length ? `<div class="inv-cs-banner warn" role="status"><b>${esc(T('i_cs_diff_title'))}</b><ul class="inv-cs-diff">${f.diff.map((d) => `<li>${esc(T('i_cs_diff_item', { field: T(`i_cs_f_${d.k}`), from: d.k === 'regime' ? regimeLabel(d.from) : d.from, to: d.k === 'regime' ? regimeLabel(d.to) : d.to }))}</li>`).join('')}</ul></div>` : `<p class="inv-cs-banner ok" role="status">${esc(T('i_cs_nodiff'))}</p>`;
            top += csReadCard(rd, f);
            top += `<button type="button" class="mi-btn small ghost" data-act="inv-cs-again">${esc(T('i_cs_again'))}</button>`;
        } else if (f.id) top = `<button type="button" class="mi-btn small ghost" data-act="inv-cs-again">${esc(T(f.certSource ? 'i_cs_update' : 'i_cs_add'))}</button>`;
        else if (f.manual) top = `<p class="inv-cs-banner" role="status">${esc(T('i_cs_skip_note'))}</p><button type="button" class="mi-btn small ghost" data-act="inv-cs-again">${esc(T('i_cs_try'))}</button>`;
        const rfcLocked = !!f.id || lockedRead('rfc');
        let rfcNote = `<span class="mi-muted">${esc(T(f.self ? 'i_self_rfc_hint' : 'i_ent_rfc_hint'))}</span>`;
        if (rd && !f.id) rfcNote = lockedRead('rfc') ? fromTag : `<span class="inv-check">${esc(T(rd.rfc.state === 'falta' ? 'i_cs_missing' : 'i_cs_check'))}</span>`;
        return `<main class="mi-main">${head('inv-ent-cancel', entBack(f))}<h1>${esc(f.id ? T(f.self ? 'i_self_edit_title' : 'i_ent_edit_title') : entNewTitle(f))}</h1>
            <form class="mi-card" id="mi-inv-ent-form" novalidate>${top}${PJ ? PJ.typePicker(f) : ''}
                <div class="mi-field"><label for="mi-inv-f-rfc">${esc(T('i_ent_rfc'))}</label><input id="mi-inv-f-rfc" type="text" data-iff="rfc" maxlength="13" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(f.rfc)}" ${rfcLocked ? 'disabled' : ''}>${rfcNote}</div>
                <div class="mi-field"><label for="mi-inv-f-name">${esc(T('i_ent_name'))}</label>${locked('name') ? `<textarea id="mi-inv-f-name" class="inv-ro" data-iff="name" rows="${Math.min(4, Math.max(1, Math.ceil(Array.from(f.name).length / 26)))}" readonly aria-readonly="true">${esc(f.name)}</textarea>` : `<input id="mi-inv-f-name" type="text" data-iff="name" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(f.name)}">`}${stateNote('name')}</div>
                <div class="mi-field"><label for="mi-inv-f-zip">${esc(T('i_ent_zip'))}</label><input id="mi-inv-f-zip" type="text" inputmode="numeric" data-iff="zip" maxlength="5" autocomplete="off" value="${esc(f.zip)}" ${locked('zip') ? 'readonly aria-readonly="true"' : ''}>${stateNote('zip')}</div>
                <div class="mi-field"><label for="mi-inv-f-regime">${esc(T('i_ent_regime'))}</label><select id="mi-inv-f-regime" data-iff="regime" ${lockRegime ? 'disabled' : ''}><option value="">${esc(T('i_ent_regime_pick'))}</option>${pickRegimes.map((c) => opt(c, f.regime)).join('')}</select>${regimeNote}<span class="mi-muted">${esc(T('i_ent_regime_note'))}</span></div>
                <div class="mi-field"><label for="mi-inv-f-use">${esc(T('i_ent_use'))}</label><select id="mi-inv-f-use" data-iff="cfdiUse">${USES.map((c) => opt(c, f.cfdiUse)).join('')}</select></div>
                <div class="mi-field"><label for="mi-inv-f-alias">${esc(T('i_ent_alias'))}</label><input id="mi-inv-f-alias" type="text" data-iff="alias" maxlength="${ALIAS_MAX}" autocomplete="off" value="${esc(f.alias)}"></div>
                <div class="mi-field"><label for="mi-inv-f-email">${esc(T('i_ent_email'))}</label><input id="mi-inv-f-email" type="text" inputmode="email" data-iff="email" maxlength="${EMAIL_MAX}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(f.email)}"></div>
                ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'i_saving' : (f.self && !f.id ? 'i_self_save' : 'i_ent_save')))}</button></form></main>`;
    }
    function validateEntity(f) {
        const rfc = f.rfc.trim();
        if (!f.id && (rfc.length < 12 || rfc.length > 13)) return 'i_e_RFC';
        if (f.self && !f.id && rfc.length !== 13) return 'i_e_SELF_KIND'; // «Mi RFC» es de persona física (13)
        if (!f.name.trim() || Array.from(f.name).length > NAME_MAX || looksLikeCard(f.name)) return 'i_e_NAME';
        if (!/^\d{5}$/.test(f.zip.trim())) return 'i_e_ZIP';
        if (!f.regime) return 'i_e_REGIME';
        if (f.alias && Array.from(f.alias).length > ALIAS_MAX) return 'i_e_ALIAS';
        if (PJ) { const c = PJ.entCheck(f); if (c) return c; }
        return '';
    }
    async function saveEntity() {
        const f = I.entForm; if (!f || f.busy || f.step !== 'form') return;
        const bad1 = validateEntity(f);
        if (bad1) { f.error = T(bad1); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        const body = { name: f.name.trim(), zip: f.zip.trim(), regime: f.regime, cfdiUse: f.cfdiUse, alias: f.alias.trim(), email: f.email.trim(), ...(f.readId ? { constanciaId: f.readId } : {}), ...(PJ ? PJ.entBody(f, f.orig) : {}) };
        try {
            const saved = f.id ? await H.api('PUT', `/inv/entities/${encodeURIComponent(f.id)}`, body) : await H.api('POST', '/inv/entities', { rfc: f.rfc.trim(), ...body, ...(f.self ? { isSelf: true } : {}) });
            I.csSeq += 1;
            let msg = T(f.self ? 'i_self_saved' : 'i_ent_saved');
            if (saved && saved.csf) { msg = T(saved.csf.already ? 'i_csf_saved_same' : 'i_csf_saved_new'); if (saved.csf.filesTrimmed) msg += ` ${T('i_csf_trimmed')}`; }
            const toSelf = !!f.self || I.entFrom === 'self'; // «Mi RFC»: se regresa a su pantalla
            I.entForm = null; I.page = toSelf ? 'self' : (I.entFrom === 'main' && I.host !== 'profile' ? 'main' : 'ents'); H.toast(msg); H.render(); window.scrollTo(0, 0);
            if (I.host === 'profile') { reloadData(true).then(() => { if (PF && I.host === 'profile' && (S.view === 'me-pf-ents' || S.view === 'me-pf-rfc')) PF.saved(toSelf ? 'rfc' : 'ents'); }); return; } // dentro de Mi perfil: si Buzón mandó a llenarla, al quedar una activa se regresa a Buzón
            reloadData(true);
        } catch (e) {
            if (bad(e, true)) return;
            f.busy = false;
            if (['CS_EXPIRED', 'CS_MISMATCH', 'CS_RFC_MISMATCH'].includes(e && e.code)) { f.read = null; f.readId = ''; f.diff = null; f.step = 'ask'; f.csError = err(e); } else f.error = err(e); // la lectura ya no sirve: se vuelve a pedir la constancia
            H.render();
        }
    }
    // ---- leer la constancia (PDF o foto): se manda el archivo tal cual al servidor de SGN, que lo lee y NO lo guarda ----
    // La imagen se reduce y se vuelve JPG en el aparato: pesa poco, el iPhone (HEIC) y el EXIF quedan resueltos y no viaja la ubicación de la foto.
    async function shrinkImage(file) {
        let src = null; let w = 0; let h = 0;
        try { if (window.createImageBitmap) { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; } } catch { src = null; }
        if (!src) {
            // sin createImageBitmap (aparatos viejos): la página no deja cargar imágenes «blob:» (img-src solo 'self' y data:), así que se pasa por un data: URL
            const url = await new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result)); fr.onerror = () => reject(new Error('img')); fr.readAsDataURL(file); });
            src = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('img')); img.src = url; }); w = src.naturalWidth; h = src.naturalHeight;
        }
        if (!w || !h) throw new Error('img');
        const scale = Math.min(1, CS_IMG_SIDE / Math.max(w, h));
        const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
        if (src.close) src.close();
        const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.88); });
        if (!blob) throw new Error('img');
        return blob;
    }
    const csDiffOf = (f, out) => {
        const list = []; const o = f.orig || {};
        if (out.name.value && out.name.value !== o.name) list.push({ k: 'name', from: o.name, to: out.name.value });
        if (out.zip.value && out.zip.value !== o.zip) list.push({ k: 'zip', from: o.zip, to: out.zip.value });
        if (out.regime.value && out.regime.value !== o.regime) list.push({ k: 'regime', from: o.regime, to: out.regime.value });
        return list;
    };
    function csApply(f, out) {
        const okCodes = (out.regimes || []).filter((r) => r.known && r.supported).map((r) => r.code);
        f.read = out; f.readId = out.readId; f.csError = ''; f.manual = false; f.error = ''; f.step = 'form';
        if (f.id) { // actualizar una razón ya guardada: el RFC no cambia; lo leído se pone y se dice qué cambió
            f.diff = csDiffOf(f, out);
            if (out.name.value) f.name = out.name.value;
            if (out.zip.value) f.zip = out.zip.value;
            f.regime = out.regime.value || (okCodes.includes(f.regime) ? f.regime : '');
        } else { f.rfc = out.rfc.value; f.name = out.name.value; f.zip = out.zip.value; f.regime = out.regime.value; f.diff = null; }
    }
    async function csRead(file) {
        const f = I.entForm; if (!f || f.step !== 'ask') return;
        if (offline()) { f.csError = T('i_cs_e_offline'); H.render(); return; }
        I.csSeq += 1; const seq = I.csSeq; f.csError = ''; f.step = 'reading'; H.render(); window.scrollTo(0, 0);
        const alive = () => I.csSeq === seq && I.entForm === f;
        let body; let type;
        try {
            if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) {
                if (file.size > CS_PDF_MAX) throw Object.assign(new Error('big'), { code: 'CS_SIZE' });
                body = file; type = 'application/pdf';
            } else {
                body = await shrinkImage(file); type = 'image/jpeg';
                if (body.size > CS_IMG_MAX) throw Object.assign(new Error('big'), { code: 'CS_SIZE' });
            }
        } catch (e) { if (!alive()) return; f.step = 'ask'; f.csError = e && e.code === 'CS_SIZE' ? T('i_e_CS_SIZE') : T('i_cs_e_image'); H.render(); return; }
        try {
            const out = await H.api('POST', `/inv/entities/read-constancia${f.id ? `?entity=${encodeURIComponent(f.id)}` : ''}`, body, type);
            if (!alive()) return;
            if (f.self && !f.id && out && out.rfc && out.rfc.value && out.rfc.value.length === 12) { f.step = 'ask'; f.csError = T('i_self_pm_read'); H.render(); window.scrollTo(0, 0); return; } // es de una empresa: va en «Mis RFC»
            csApply(f, out); H.render(); window.scrollTo(0, 0);
        } catch (e) {
            if (!alive()) return;
            if (bad(e, true)) return;
            f.step = 'ask'; f.csError = e && e.code === 'CS_UNREADABLE' && e.scanned ? T('i_e_CS_SCANNED') : err(e); H.render();
        }
    }
    function csPick(kind) {
        const f = I.entForm; if (!f || f.step !== 'ask') return;
        if (offline()) { f.csError = T('i_cs_e_offline'); H.render(); return; }
        pickFile(kind === 'pdf' ? '.pdf,application/pdf' : 'image/*', csRead, kind === 'photo' ? 'environment' : '');
    }
    async function archiveEntity(id, archived) {
        S.modal = null;
        try {
            const out = await H.api('POST', `/inv/entities/${encodeURIComponent(id)}/archive`, { archived });
            H.toast(archived && out && out.rulesRemoved ? T('i_ent_archived_rules', { n: out.rulesRemoved }) : T(archived ? 'i_ent_archived_ok' : 'i_ent_unarchived_ok'));
            if (I.rules) I.rules = null; // sus reglas ya no existen: la pantalla de reglas se vuelve a leer al abrirla
            await reloadData(true); H.render();
        } catch (e) { if (!bad(e)) H.render(); }
    }
    // archivar una razón social con reglas (o la predeterminada) avisa ANTES lo que se quita
    function askArchive(id) {
        const e = entById(Number(id)); if (!e) return;
        const n = e.ruleCount || 0; const isDef = e.id === I.defaultEntityId;
        if (!n && !isDef) { archiveEntity(e.id, true); return; }
        S.modal = { type: 'inv-entarch', id: e.id, n, isDef }; H.render();
    }
    async function deleteEntity(id) {
        S.modal = null;
        try { await H.api('DELETE', `/inv/entities/${encodeURIComponent(id)}`); H.toast(T('i_ent_deleted')); } catch (e) { if (bad(e)) return; }
        H.render(); reloadData(true);
    }

    // ---- registrar / editar un gasto ----
    const defaultEntity = () => { const act = activeEntities(); const me = selfEnt(); return act.find((e) => e.id === I.lastEntity) ? I.lastEntity : (me ? me.id : (act[0] ? act[0].id : 0)); }; // sin último usado ni regla: «Mi RFC» primero
    const blankForm = () => ({ id: null, uid: newUid(), entityId: defaultEntity(), merchant: '', folio: '', amount: '', category: 'food', payMethod: 'cash', purchasedOn: localDate(), deadlineOn: '', note: '', error: '', busy: false, dup: null, orig: null, status: 'to_request', viatic: false, cardLast4: '', pick: null, entityTouched: false, preview: null, scope: 'personal', projectId: null, tripId: null, projectName: '', tripName: '', payKind: 'own', payTouched: false });
    // pieza 2: la razón social que le toca a este gasto según las reglas (el servidor decide; sin internet la persona la elige a mano)
    const viaText = (via, f) => (via === 'category' ? T('i_via_category', { cat: catName(f.category) }) : T(`i_via_${via}`));
    async function pickEntity() {
        const f = I.form; if (!f || f.id || f.entityTouched || offline()) return;
        const seq = ++I.pickSeq;
        try {
            const out = await H.api('POST', '/inv/rules/pick', { viatic: !!f.viatic, cardLast4: f.cardLast4, payMethod: f.payMethod, category: f.category, ...(f.projectId ? { projectId: f.projectId } : {}), ...(f.scope === 'company' ? { payKind: f.payKind } : {}) });
            if (seq !== I.pickSeq || I.form !== f || f.entityTouched) return;
            const hit = out.pick && activeEntities().find((e) => e.id === out.pick.entityId && (!PJ || PJ.entsFor(f.scope).some((x) => x.id === e.id)));
            f.pick = hit ? { entityId: hit.id, via: out.pick.via } : null;
            if (hit) f.entityId = hit.id;
        } catch (e) { if (e && (e.code === 'INV_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) bad(e, true); return; }
        if (I.page === 'add' && I.form === f) H.render();
    }
    // la fecha límite que saldría si la persona deja el campo vacío (la calcula el servidor con sus plazos y su zona horaria)
    async function previewDeadline() {
        const f = I.form; if (!f || f.status === 'invoiced' || offline() || !validDate(f.purchasedOn)) { if (f) f.preview = null; return; }
        const seq = ++I.prevSeq;
        try {
            const out = await H.api('POST', '/inv/windows/preview', { merchant: f.merchant.trim(), category: f.category, purchasedOn: f.purchasedOn });
            if (seq !== I.prevSeq || I.form !== f) return;
            f.preview = out;
        } catch (e) { if (e && (e.code === 'INV_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) bad(e, true); return; }
        if (I.page === 'add' && I.form === f) H.render();
    }
    const windowRule = (mode, days) => T(`i_wr_${mode}`, { n: days });
    function previewText(f) {
        const p = f.preview; if (!p || f.deadlineOn) return '';
        const when = p.noLimit ? T('i_prev_none_when') : dayLabel(p.deadlineOn);
        if (p.via === 'default') return T('i_prev_default', { when });
        const what = p.via === 'merchant' ? f.merchant.trim() : catName(f.category);
        return T('i_prev_win', { when, what, rule: windowRule(p.mode, p.days) });
    }
    function expenseFormView() {
        const f = I.form; const invoiced = f.status === 'invoiced'; const entLocked = f.status === 'requested' || invoiced;
        let ents = I.entities && I.entities.length ? entsSorted(f.id ? I.entities : activeEntities()) : [];
        if (PJ) { const okIds = new Set(PJ.entsFor(f.scope).map((e) => e.id)); ents = ents.filter((e) => e.id === f.entityId || okIds.has(e.id)); } // solo los RFC del tipo que toca para el ámbito
        const dup = f.dup ? `<div class="fin-warn" role="alert"><b>${esc(T('i_dup_title'))}</b> ${esc(T('i_dup_text', { merchant: f.dup.merchant || f.merchant, date: dayLabel(f.dup.purchasedOn) }))}<div class="mi-actions"><button type="button" class="mi-btn small" data-act="inv-detail" data-id="${esc(f.dup.id)}">${esc(T('i_dup_open'))}</button></div></div>` : '';
        const dis = invoiced ? 'disabled' : '';
        const pe = f.pick && !f.id && !f.entityTouched ? entById(f.entityId) : null;
        const pickNote = pe && f.pick.entityId === f.entityId ? `<span class="inv-pick" role="status">${esc(T('i_pick_by', { entity: entLabel(pe), rule: viaText(f.pick.via, f) }))}</span>` : '';
        const cardOn = CARD_PAY.includes(f.payMethod);
        const prev = previewText(f);
        return `<main class="mi-main">${head('inv-add-back', T(f.id ? 'i_d_back' : 'i_title'))}<h1>${esc(T(f.id ? 'i_exp_edit' : 'i_exp_new'))}</h1>
            <form class="mi-card" id="mi-inv-exp-form" novalidate>
                ${invoiced ? `<p class="mi-note">${esc(T('i_locked_hint'))}</p>` : ''}
                ${PJ ? PJ.formScope(f, entLocked ? 'disabled' : '') : ''}
                <div class="mi-field"><label for="mi-inv-f-entity">${esc(T(PJ && f.scope === 'company' ? 'pj_f_ent_q' : PJ && f.scope === 'business' ? 'pj_f_ent_biz' : 'i_exp_entity'))}</label><select id="mi-inv-f-entity" data-iff="entityId" ${entLocked ? 'disabled' : ''}>${ents.map((e) => `<option value="${esc(e.id)}" ${e.id === f.entityId ? 'selected' : ''}>${esc(entOptLabel(e) + (e.rfc ? ` · ${e.rfc}` : ''))}</option>`).join('')}</select>${f.status === 'requested' ? `<span class="mi-muted">${esc(T('i_entity_locked_hint'))}</span>` : ''}${pickNote}</div>
                ${PJ ? PJ.formProject(f, '') : ''}
                <div class="mi-field"><label for="mi-inv-f-merchant">${esc(T('i_exp_merchant'))}</label><input id="mi-inv-f-merchant" type="text" data-iff="merchant" maxlength="${MERCHANT_MAX}" autocomplete="off" value="${esc(f.merchant)}" ${dis}></div>
                <div class="mi-field"><label for="mi-inv-f-folio">${esc(T('i_exp_folio'))}</label><input id="mi-inv-f-folio" type="text" data-iff="folio" maxlength="${FOLIO_MAX}" autocomplete="off" autocapitalize="characters" value="${esc(f.folio)}" ${dis}><span class="mi-muted">${esc(T('i_exp_folio_hint'))}</span></div>
                <div class="mi-field"><label for="mi-inv-f-amount">${esc(T('i_exp_amount'))}</label><input id="mi-inv-f-amount" class="fin-big" type="text" inputmode="decimal" data-iff="amount" placeholder="$0" autocomplete="off" maxlength="20" value="${esc(f.amount)}" ${dis}></div>
                <div class="mi-field"><label for="mi-inv-f-cat">${esc(T('i_exp_cat'))}</label><select id="mi-inv-f-cat" data-iff="category" ${dis}>${CATEGORIES.map((c) => `<option value="${c}" ${c === f.category ? 'selected' : ''}>${esc(catName(c))}</option>`).join('')}</select></div>
                <div class="mi-field"><label for="mi-inv-f-pay">${esc(T('i_exp_pay'))}</label><select id="mi-inv-f-pay" data-iff="payMethod" ${dis}>${PAY.map((c) => `<option value="${c}" ${c === f.payMethod ? 'selected' : ''}>${esc(payName(c))}</option>`).join('')}</select></div>
                ${cardOn ? `<div class="mi-field"><label for="mi-inv-f-card">${esc(T('i_exp_card'))}</label><input id="mi-inv-f-card" type="text" inputmode="numeric" data-iff="cardLast4" autocomplete="off" spellcheck="false" placeholder="1234" value="${esc(f.cardLast4)}" ${dis}><span class="mi-muted">${esc(T('i_exp_card_hint'))}</span></div>` : ''}
                ${(() => { const box = `<div class="mi-field inv-check"><label for="mi-inv-f-viatic"><input id="mi-inv-f-viatic" type="checkbox" data-iff="viatic" ${f.viatic ? 'checked' : ''} ${dis}> ${esc(T('i_exp_viatic'))}</label></div>`; return PJ ? PJ.formPay(f, '', box) : box; })()}
                <div class="mi-field"><label for="mi-inv-f-date">${esc(T('i_exp_date'))}</label><input id="mi-inv-f-date" type="date" data-iff="purchasedOn" max="${dayShift(1)}" value="${esc(f.purchasedOn)}" ${dis}></div>
                <div class="mi-field"><label for="mi-inv-f-deadline">${esc(T('i_exp_deadline'))}</label><input id="mi-inv-f-deadline" type="date" data-iff="deadlineOn" value="${esc(f.deadlineOn)}" ${dis}><span class="mi-muted">${esc(T('i_exp_deadline_hint'))}</span>${prev ? `<span class="inv-pick" role="status">${esc(prev)}</span>` : ''}</div>
                <div class="mi-field"><label for="mi-inv-f-note">${esc(T('i_exp_note'))}</label><input id="mi-inv-f-note" type="text" data-iff="note" maxlength="${NOTE_MAX}" autocomplete="off" value="${esc(f.note)}"><span class="mi-muted">${esc(T('i_exp_note_hint'))}</span></div>
                ${DOCS ? DOCS.formBlock(f) : ''}
                ${dup}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'i_saving' : 'i_save'))}</button></form></main>`;
    }
    function startForm(e, preset) {
        const f = blankForm();
        if (!e && preset) Object.assign(f, preset); // «Capturar un gasto aquí» (Negocios): ya trae el nombre del comercio
        if (PJ) Object.assign(f, PJ.formInit(e, preset));
        if (e) Object.assign(f, { id: e.id, uid: e.uid, entityId: e.entityId, merchant: e.merchant, folio: e.folio, amount: centsText(e.amountCents), category: e.category, payMethod: e.payMethod, purchasedOn: e.purchasedOn, deadlineOn: e.deadlineOn || '', note: e.note, status: e.status, viatic: !!e.viatic, cardLast4: e.cardLast4 || '' });
        if (e) f.wasIncomplete = !!e.incomplete; // «Por completar»: al guardar el formulario completo el gasto queda completo
        if (e) f.orig = { entityId: f.entityId, merchant: f.merchant, folio: f.folio, amount: f.amount, category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, deadlineOn: f.deadlineOn, note: f.note, viatic: f.viatic, cardLast4: f.cardLast4, scope: f.scope, projectId: f.projectId, tripId: f.tripId, payKind: f.payKind };
        I.form = f; I.page = 'add'; H.render(); window.scrollTo(0, 0);
        if (!e) pickEntity();
        previewDeadline();
    }
    function validateForm(f) {
        if (!f.entityId) return 'i_e_ENTITY';
        if (!f.merchant.trim() || Array.from(f.merchant).length > MERCHANT_MAX || looksLikeCard(f.merchant)) return 'i_e_MERCHANT';
        if (parseAmount(f.amount) === null) return 'i_e_AMOUNT';
        if (!validDate(f.purchasedOn) || f.purchasedOn > dayShift(1)) return 'i_e_DATE';
        if (f.deadlineOn && (!validDate(f.deadlineOn) || f.deadlineOn < f.purchasedOn)) return 'i_e_DEADLINE';
        if (CARD_PAY.includes(f.payMethod) && f.cardLast4 && !/^\d{4}$/.test(f.cardLast4)) return 'i_e_CARD_LAST4';
        if (Array.from(f.note).length > NOTE_MAX || looksLikeCard(f.note)) return looksLikeCard(f.note) ? 'i_e_CARD_NUMBER' : 'i_e_NOTE';
        if (PJ) { const c = PJ.formCheck(f); if (c) return c; }
        return '';
    }
    async function saveForm() {
        const f = I.form; if (!f || f.busy) return;
        const invalid = f.status === 'invoiced' ? (Array.from(f.note).length > NOTE_MAX ? 'i_e_NOTE' : looksLikeCard(f.note) ? 'i_e_CARD_NUMBER' : '') : validateForm(f);
        if (invalid) { f.error = T(invalid); H.render(); return; }
        f.error = ''; f.dup = null;
        if (f.id) {
            if (offline()) { f.error = T('i_offline'); H.render(); return; }
            const mine = { entityId: f.entityId, merchant: f.merchant.trim(), folio: f.folio.trim(), amount: f.amount ? normAmount(f.amount) : '', category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, deadlineOn: f.deadlineOn, note: f.note, viatic: !!f.viatic, cardLast4: CARD_PAY.includes(f.payMethod) ? f.cardLast4 : '' };
            const body = {};
            if (f.status === 'invoiced') { if (mine.note !== f.orig.note) body.note = mine.note; } else {
                Object.keys(mine).forEach((k) => { const before = k === 'amount' ? normAmount(f.orig.amount) : String(f.orig[k] == null ? '' : f.orig[k]); if (String(mine[k]) !== before) body[k] = mine[k]; });
                if ('cardLast4' in body && !CARD_PAY.includes(f.payMethod)) delete body.cardLast4; // en efectivo/transferencia los 4 dígitos no aplican: el servidor los borra al cambiar la forma de pago
                if ('deadlineOn' in body && !body.deadlineOn) delete body.deadlineOn; // vaciar la fecha límite no cambia nada: el servidor la vuelve a calcular al cambiar la fecha de compra
            }
            if (PJ) PJ.formDiff(f, body);
            if (f.wasIncomplete && f.status !== 'invoiced') body.complete = true;
            if (!Object.keys(body).length) { I.form = null; I.page = 'detail'; H.render(); return; }
            f.busy = true; H.render();
            try {
                await H.api('PUT', `/inv/expenses/${encodeURIComponent(f.id)}`, body);
                I.form = null; I.page = 'detail'; H.toast(T(body.complete ? 'iq_c_done' : 'i_edited')); H.render(); loadDetail(); reloadData(true);
            } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = err(e); if (e.code === 'DUPLICATE' && e.existing) f.dup = e.existing; H.render(); }
            return;
        }
        if (offline()) { enqueue(f); return; }
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/inv/expenses', { uid: f.uid, entityId: f.entityId, merchant: f.merchant.trim(), folio: f.folio.trim(), amount: normAmount(f.amount), category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, ...(f.deadlineOn ? { deadlineOn: f.deadlineOn } : {}), note: f.note, ...(f.viatic && !(PJ && f.scope === 'company') ? { viatic: true } : {}), ...(CARD_PAY.includes(f.payMethod) && f.cardLast4 ? { cardLast4: f.cardLast4 } : {}), ...(PJ ? PJ.formBody(f) : {}) });
            I.lastEntity = f.entityId;
            I.form = null; H.toast(T('i_saved'));
            if (DOCS && out && out.expense && DOCS.carry(f, out.expense, I.backTo)) { reloadData(true); return; } // con documentos: se abre el gasto ya guardado y ahí se suben, uno por uno
            if (!backToBiz()) { I.page = 'main'; H.render(); window.scrollTo(0, 0); } reloadData(true);
        } catch (e) {
            if (e.code === 'OFFLINE') { f.busy = false; enqueue(f); return; }
            if (bad(e, true)) return;
            f.busy = false;
            if (e.code === 'DUPLICATE' && e.existing) { f.dup = e.existing; f.error = ''; } else f.error = err(e);
            H.render();
        }
    }
    function enqueue(f) {
        if (DOCS && !I.queue.items.some((it) => it.uid === f.uid) && DOCS.formHas(f)) DOCS.keepForQueue(f); // sus documentos se guardan en este teléfono (ya reducidos) y suben al llegar el gasto
        if (!I.queue.items.some((it) => it.uid === f.uid)) I.queue.items.push({ uid: f.uid, entityId: f.entityId, merchant: f.merchant.trim(), folio: f.folio.trim(), amount: normAmount(f.amount), category: f.category, payMethod: f.payMethod, purchasedOn: f.purchasedOn, deadlineOn: f.deadlineOn || '', note: f.note, viatic: !!f.viatic && !(PJ && f.scope === 'company'), cardLast4: CARD_PAY.includes(f.payMethod) ? f.cardLast4 : '', ...(PJ ? PJ.queueFields(f) : {}), ts: Date.now() });
        saveQueue(); I.lastEntity = f.entityId; I.form = null; I.page = 'main'; H.toast(T('i_saved_offline')); H.render(); window.scrollTo(0, 0);
    }
    async function moreExpenses() {
        try { const out = await H.api('GET', listUrl(I.filter, I.sort, I.list.expenses.length)); I.list = { ...out, expenses: I.list.expenses.concat(out.expenses) }; H.render(); } catch (e) { bad(e); }
    }
    async function setFilter(value) {
        if (!FILTERS.includes(value)) return;
        I.filter = value; I.list = null; H.render();
        try { I.list = await H.api('GET', listUrl(value, I.sort, 0)); } catch (e) { if (!bad(e, true)) I.error = err(e); }
        H.render();
    }
    async function setSort(value) {
        if (!SORTS.includes(value) || value === I.sort) return;
        I.sort = value; I.list = null; H.render();
        try { I.list = await H.api('GET', listUrl(I.filter, value, 0)); } catch (e) { if (!bad(e, true)) I.error = err(e); }
        H.render();
    }

    // ---- el detalle de un gasto ----
    async function openDetail(id, from) {
        if (DOCS) DOCS.leave();
        I.backTo = from || ''; I.page = 'detail'; I.detail = { id: Number(id), expense: null, events: [], loading: true, error: '' }; I.up = null; I.form = null; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        await loadDetail();
    }
    async function loadDetail() {
        const d = I.detail; if (!d) return;
        const mailReq = loadMailState(d); const waReq = WA ? WA.load(d) : Promise.resolve(null);
        try { const out = await H.api('GET', `/inv/expenses/${d.id}`); const mailState = await mailReq; const waState = await waReq; if (I.detail !== d) return; d.expense = out.expense; d.events = out.events; d.mail = mailState; d.wa = waState; d.loading = false; d.error = ''; } catch (e) {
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
        const d = I.detail; const back = head('inv-detail-back', I.backTo === 'bizd' && BIZ ? T('biz_title') : I.backTo === 'trd' && PJ ? T('pj_back_to_trip') : I.backTo === 'pjd' && PJ ? T('pj_back_to_pj') : T('i_title'));
        if (!d || d.loading) return `<main class="mi-main">${back}<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        if (d.error || !d.expense) return `<main class="mi-main">${back}<p class="mi-err" role="alert">${esc(d.error || T('i_e_NOT_FOUND'))}</p></main>`;
        const e = d.expense; const ent = entById(e.entityId); const st = e.status;
        const btn = (act, key, cls, extra) => `<button type="button" class="mi-btn ${cls || ''} block" data-act="${act}" data-id="${esc(e.id)}" ${extra || ''}>${esc(T(key))}</button>`;
        const act = []; const inc = !!(QK && e.incomplete); // «Por completar»: primero se revisa; hasta entonces no se pide ni se sube la factura (el servidor también lo impide)
        if (!inc && (st === 'to_request' || st === 'problem')) act.push(btn('inv-status', 'i_a_request', '', 'data-value="request"'));
        if (st === 'requested') act.push(btn('inv-status', 'i_a_unrequest', 'ghost', 'data-value="unrequest"'));
        if (!inc && (st === 'to_request' || st === 'requested' || st === 'problem')) { act.push(btn('inv-up-open', st === 'problem' ? 'i_a_upload_again' : 'i_a_upload', st === 'requested' ? '' : 'ghost')); act.push(btn('inv-status', 'i_a_no_invoice', 'ghost', 'data-value="no_invoice"')); }
        if (st === 'no_invoice') act.push(btn('inv-status', 'i_a_reopen', '', 'data-value="reopen"'));
        const problems = st === 'problem' && e.problems && e.problems.length ? `<section class="mi-card fin-failed"><h2>${esc(T('i_prob_title'))}</h2><ul class="inv-probs">${e.problems.map((c) => `<li>${esc(probText(c, e, ent))}</li>`).join('')}</ul><p class="mi-muted" style="margin:0">${esc(T('i_prob_hint'))}</p></section>` : '';
        const files = st === 'invoiced' ? `<section class="mi-card"><h2>${esc(T('i_s_invoiced'))}</h2>
            ${DOCS ? '' : `${btn('inv-file', 'i_a_dl_xml', 'ghost', 'data-value="xml"')}${e.hasPdf ? `${btn('inv-file', 'i_a_dl_pdf', 'ghost', 'data-value="pdf"')}${btn('inv-pdf-rm', 'i_a_rm_pdf', 'ghost')}` : btn('inv-pdf-add', 'i_a_add_pdf', 'ghost')}`}${btn('inv-rm-ask', 'i_a_rm_invoice', 'danger')}</section>` : '';
        const events = d.events.length ? `<section class="mi-card"><h3>${esc(T('i_d_events'))}</h3><ul class="inv-events">${d.events.map((ev) => { const k = `i_ev_${ev.kind}`; return `<li><span>${esc(stamp(ev.at))}</span><b>${esc(T(k) !== k ? T(k) : ev.kind)}</b></li>`; }).join('')}</ul></section>` : '';
        return `<main class="mi-main">${back}<div class="inv-title"><h1>${esc(e.merchant)}</h1>${inc ? QK.pill() : pill(e.state)}</div>
            ${inc ? QK.banner(e) : ''}<section class="mi-card"><div class="inv-kv">${kv(T('i_d_total'), money(e.amountCents))}${kv(T('i_d_date'), dayLabel(e.purchasedOn))}${kv(T('i_d_entity'), ent ? `${entLabel(ent)} · ${ent.rfc}` : '')}${kv(T('i_d_folio'), e.folio)}${kv(T('i_d_cat'), catName(e.category))}${kv(T('i_d_pay'), payName(e.payMethod))}${e.cardLast4 ? kv(T('i_d_card'), T('i_card_mask', { n: e.cardLast4 })) : ''}${e.viatic ? kv(T('i_d_viatic'), T('i_yes')) : ''}${PJ ? PJ.detailRows(e, kv) : ''}${['viatic', 'card', 'category', 'default', 'project'].includes(e.ruleVia) ? kv(T('i_d_rule'), T(`i_dv_${e.ruleVia}`)) : ''}${kv(T('i_d_note'), e.note)}
                ${OPEN_STATES.includes(st) ? kv(T('i_d_deadline'), e.noLimit ? T('i_no_limit') : `${dayLabel(e.deadlineOn)}${daysText(e) ? ` · ${daysText(e)}` : ''}`) : ''}${kv(T('i_d_requested'), e.requestedAt ? stamp(e.requestedAt) : '')}${kv(T('i_d_invoiced'), e.invoicedAt ? stamp(e.invoicedAt) : '')}${kv(T('i_d_issuer'), e.issuerName)}${kv(T('i_d_uuid'), e.uuid)}</div></section>
            ${problems}${act.length ? `<section class="mi-card">${act.join('')}</section>` : ''}${PJ ? PJ.detailActions(e) : ''}${inc || !PO ? '' : PO.detailCard(e)}${inc || !WA ? '' : WA.card(d)}${inc ? '' : mailCard(d)}${uploadCard()}${DOCS ? DOCS.detailCard(e) : ''}${files}${events}
            <section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="inv-edit" data-id="${esc(e.id)}">${esc(T('i_a_edit'))}</button><button type="button" class="mi-btn danger block" data-act="inv-del-ask" data-id="${esc(e.id)}">${esc(T('i_a_delete'))}</button></section></main>`;
    }
    // ---- PIEZA 3 · «Pedir por correo»: la tarjeta solo EXPLICA el estado (apagado, sin autorización, en cola, enviado, recordatorios); el servidor decide si el correo está encendido ----
    function mailCard(d) {
        const m = d.mail; const e = d.expense; if (!m || !e) return '';
        const open = ['to_request', 'requested'].includes(e.status); const rq = m.request;
        if (!open && !rq) return '';
        const ent = entById(e.entityId); const entity = ent ? entLabel(ent) : '';
        const line = (text) => `<p class="mi-muted" style="margin:0">${esc(text)}</p>`;
        let body = ''; let acts = '';
        const openBtn = (key) => `<button type="button" class="mi-btn block" data-act="inv-mail-open" data-id="${esc(e.id)}">${esc(T(key))}</button>`;
        const disabledBtn = `<button type="button" class="mi-btn block" disabled>${esc(T('i_mail_btn'))}</button>`;
        if (m.state === 'queued' || m.state === 'sent') {
            body = line(T(m.state === 'queued' ? 'i_mail_queued' : 'i_mail_sent', { to: rq.to, reply: rq.reply, at: stamp(rq.firstSentAt) }));
            if (m.paused) body += line(T('i_mail_paused'));
            if (rq.reminders && rq.reminders.planned) {
                const rem = (n, status) => `<li><span>${esc(T('i_mail_rem_day', { n }))}</span><b>${esc(T(`i_mail_rs_${status || 'none'}`))}</b></li>`;
                body += `<h3 style="margin:.6rem 0 .2rem">${esc(T('i_mail_rem_title'))}</h3><ul class="inv-events">${rem(3, rq.reminders.rem3)}${rem(7, rq.reminders.rem7)}</ul>`;
            }
            acts = `<button type="button" class="mi-btn ghost block" data-act="inv-mail-cancel" data-id="${esc(e.id)}">${esc(T('i_mail_cancel'))}</button>`;
        } else if (m.state === 'off') { body = line(T('i_mail_off')); acts = disabledBtn; }
        else if (m.state === 'unavailable') { body = line(T(`i_mail_why_${m.why || 'STATE'}`)); }
        else if (m.state === 'failed') { body = line(T('i_mail_failed', { to: rq ? rq.to : '' })); acts = openBtn('i_mail_btn_again'); }
        else if (m.state === 'no_consent') { body = line(T('i_mail_no_consent', { entity })); acts = openBtn('i_mail_btn'); }
        else { body = line(T('i_mail_ready', { entity })); acts = openBtn(rq ? 'i_mail_btn_again' : 'i_mail_btn'); }
        // lo que pasó con la solicitud anterior (solo si ya no hay una activa)
        if (rq && rq.state === 'stopped' && rq.stopReason && T(`i_mail_stop_${rq.stopReason}`) !== `i_mail_stop_${rq.stopReason}`) body += line(T(`i_mail_stop_${rq.stopReason}`));
        if (m.requestsLeft < 3 && (m.state === 'ready' || m.state === 'failed' || m.state === 'no_consent')) body += line(T('i_mail_left', { n: m.requestsLeft }));
        const revoke = m.consent && m.consent.granted ? `<button type="button" class="mi-btn ghost block" data-act="inv-mail-revoke-ask" data-id="${esc(e.id)}">${esc(T('i_mail_revoke'))}</button>` : '';
        return `<section class="mi-card" id="mi-inv-mail"><h2>${esc(T('i_mail_title'))}</h2>${body}<div class="mi-actions">${acts}${revoke}</div></section>`;
    }
    async function loadMailState(d) {
        try { const out = await H.api('GET', `/inv/mail/expenses/${d.id}`); return out.mail || null; } catch { return null; } // si el correo no contesta, la tarjeta simplemente no sale: el gasto se sigue viendo igual
    }
    const mailMail = (s) => /^[^\s@,;<>"']+@[^\s@,;<>"']+\.[^\s@,;<>"']+$/.test(s);
    async function submitMail() {
        const d = I.detail; if (!d || !d.expense || !d.mail) return;
        const errEl = document.getElementById('mi-inv-mail-err'); const go = document.getElementById('mi-inv-mail-go'); if (!errEl || !go) return;
        const show = (text) => { errEl.textContent = text; errEl.hidden = false; };
        errEl.hidden = true;
        const toEmail = document.getElementById('mi-inv-mail-to').value.trim(); const replyEmail = document.getElementById('mi-inv-mail-reply').value.trim();
        const lang = document.getElementById('mi-inv-mail-lang').value === 'en' ? 'en' : 'es'; const ok = document.getElementById('mi-inv-mail-ok');
        if (!mailMail(toEmail) || !mailMail(replyEmail)) { show(T('i_mail_bad_mail')); return; }
        if (!d.mail.consent.granted && !(ok && ok.checked)) { show(T('i_mail_need_consent')); return; }
        if (offline()) { show(T('i_mail_offline')); return; }
        go.disabled = true; go.textContent = T('i_mail_f_busy');
        try {
            if (!d.mail.consent.granted) { await H.api('POST', '/inv/mail/consent', { entityId: d.mail.consent.entityId, version: d.mail.consent.version, accept: true }); d.mail.consent.granted = true; }
            await H.api('POST', `/inv/mail/expenses/${encodeURIComponent(d.id)}/request`, { toEmail, replyEmail, lang });
            S.modal = null; H.toast(T('i_mail_done')); await loadDetail(); reloadData(true);
        } catch (e) { if (bad(e, true)) return; go.disabled = false; go.textContent = T('i_mail_f_go'); show(err(e)); }
    }
    async function mailCancel(id) {
        try { await H.api('POST', `/inv/mail/expenses/${encodeURIComponent(id)}/cancel`, {}); H.toast(T('i_mail_cancelled')); await loadDetail(); } catch (e) { if (!bad(e)) loadDetail(); }
    }
    async function mailRevoke() {
        const d = I.detail; S.modal = null; if (!d || !d.mail) { H.render(); return; }
        try { await H.api('DELETE', `/inv/mail/consent/${encodeURIComponent(d.mail.consent.entityId)}`); H.toast(T('i_mail_revoked')); } catch (e) { if (bad(e)) return; }
        await loadDetail();
    }
    async function doStatus(id, action) {
        try { await H.api('POST', `/inv/expenses/${encodeURIComponent(id)}/status`, { action }); H.toast(T('i_status_done')); await loadDetail(); reloadData(true); } catch (e) { if (!bad(e)) loadDetail(); }
    }
    async function deleteExpense(id) {
        S.modal = null;
        try { await H.api('DELETE', `/inv/expenses/${encodeURIComponent(id)}`); I.detail = null; H.toast(T('i_deleted')); if (!backToBiz()) { I.page = 'main'; H.render(); window.scrollTo(0, 0); } reloadData(true); } catch (e) { if (bad(e)) return; H.render(); }
    }
    // elegir un archivo del aparato (sin subirlo todavía)
    function pickFile(accept, done, capture) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = accept; el.hidden = true; if (capture) el.setAttribute('capture', capture);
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

    // ---- PIEZA 2 · «Mis reglas y plazos» (reglas de razón social, plazos por comercio o categoría, historial) ----
    const RULE_PRIO = { viatic: 1, card: 2, category: 3 };
    const blankRuleForm = (kind) => ({ kind: kind || 'viatic', entityId: defaultEntity(), cardLast4: '', cardAlias: '', category: 'fuel', error: '', busy: false });
    const blankWindowForm = () => ({ scope: 'category', merchant: '', category: 'fuel', mode: 'days', days: '5', error: '', busy: false });
    async function loadRules() {
        try { I.rules = await H.api('GET', '/inv/rules'); I.defaultEntityId = I.rules.prefs.defaultEntityId; I.rulesError = ''; } catch (e) { if (bad(e, true)) return; I.rulesError = err(e); }
        if (S.view === 'inv' && !S.modal && I.page === 'rules') H.render();
    }
    async function openRules() {
        if (offline()) { H.toast(T('i_offline')); return; }
        I.page = 'rules'; I.rf = blankRuleForm(); I.wf = blankWindowForm(); I.rulesError = ''; H.render(); window.scrollTo(0, 0);
        await loadRules();
    }
    const winRuleText = (w) => windowRule(w.mode, w.days);
    function ruleLabel(r) {
        const ent = entById(r.entityId); const entity = ent ? entLabel(ent) : '—';
        if (r.kind === 'viatic') return T('i_rule_viatic', { entity });
        if (r.kind === 'card') return T('i_rule_card', { card: T('i_card_mask', { n: r.cardLast4 }), alias: r.cardAlias ? ` (${r.cardAlias})` : '', entity });
        return T('i_rule_category', { cat: catName(r.category), entity });
    }
    function rulesView() {
        const back = head('inv-rules-back', T('i_rules_back')); const top = `${back}<h1>${esc(T('i_rules_title'))}</h1>`;
        const R = I.rules;
        if (!R) return `<main class="mi-main">${top}${I.rulesError ? `<p class="mi-err" role="alert">${esc(I.rulesError)}</p><button type="button" class="mi-btn block" data-act="inv-rules">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const act = entsSorted(activeEntities()); const rf = I.rf || blankRuleForm(); const wf = I.wf || blankWindowForm();
        const entOpts = (current) => act.map((e) => `<option value="${esc(e.id)}" ${e.id === current ? 'selected' : ''}>${esc(entOptLabel(e))}</option>`).join('');
        const sorted = R.rules.slice().sort((a, b) => (RULE_PRIO[a.kind] - RULE_PRIO[b.kind]) || (a.id - b.id));
        const prio = `<section class="mi-card"><h2>${esc(T('i_prio_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_prio_hint'))}</p><ol class="inv-prio">${[1, 2, 3, 4].map((n) => `<li>${esc(T(`i_prio_${n}`))}</li>`).join('')}</ol>
            <div class="mi-field"><label for="mi-inv-f-default">${esc(T('i_def_label'))}</label><select id="mi-inv-f-default" data-iff="pf.default"><option value="">${esc(T('i_def_none'))}</option>${act.map((e) => `<option value="${esc(e.id)}" ${e.id === R.prefs.defaultEntityId ? 'selected' : ''}>${esc(entOptLabel(e))}</option>`).join('')}</select></div></section>`;
        const rows = sorted.map((r) => `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(ruleLabel(r))}</b><span>${esc(T('i_rule_prio', { n: RULE_PRIO[r.kind] }))}${r.enabled ? '' : ` · ${esc(T('i_rule_off_tag'))}`}</span></div></div>
            <div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="inv-rule-toggle" data-id="${esc(r.id)}" data-value="${r.enabled ? '0' : '1'}">${esc(T(r.enabled ? 'i_rule_turn_off' : 'i_rule_turn_on'))}</button><button type="button" class="mi-btn small danger" data-act="inv-rule-del" data-id="${esc(r.id)}">${esc(T('i_rule_del'))}</button></div></article>`).join('');
        const ruleFull = R.rules.length >= R.max;
        const ruleForm = ruleFull ? '' : !act.length ? `<p class="mi-muted" style="margin:0">${esc(T('i_rule_noent'))}</p>` : `<form id="mi-inv-rule-form" novalidate><h3>${esc(T('i_rule_new'))}</h3>
            <div class="mi-field"><label for="mi-inv-rf-kind">${esc(T('i_rule_kind'))}</label><select id="mi-inv-rf-kind" data-iff="rf.kind">${RULE_KINDS.map((k) => `<option value="${k}" ${k === rf.kind ? 'selected' : ''}>${esc(T(`i_rk_${k}`))}</option>`).join('')}</select></div>
            ${rf.kind === 'card' ? `<div class="mi-field"><label for="mi-inv-rf-card">${esc(T('i_rule_card4'))}</label><input id="mi-inv-rf-card" type="text" inputmode="numeric" data-iff="rf.cardLast4" autocomplete="off" spellcheck="false" placeholder="1234" value="${esc(rf.cardLast4)}"><span class="mi-muted">${esc(T('i_exp_card_hint'))}</span></div>
                <div class="mi-field"><label for="mi-inv-rf-alias">${esc(T('i_rule_alias'))}</label><input id="mi-inv-rf-alias" type="text" data-iff="rf.cardAlias" maxlength="${ALIAS_MAX}" autocomplete="off" value="${esc(rf.cardAlias)}"></div>` : ''}
            ${rf.kind === 'category' ? `<div class="mi-field"><label for="mi-inv-rf-cat">${esc(T('i_exp_cat'))}</label><select id="mi-inv-rf-cat" data-iff="rf.category">${CATEGORIES.map((c) => `<option value="${c}" ${c === rf.category ? 'selected' : ''}>${esc(catName(c))}</option>`).join('')}</select></div>` : ''}
            <div class="mi-field"><label for="mi-inv-rf-ent">${esc(T('i_rule_entity'))}</label><select id="mi-inv-rf-ent" data-iff="rf.entityId">${entOpts(rf.entityId)}</select></div>
            ${rf.error ? `<p class="mi-err" role="alert">${esc(rf.error)}</p>` : ''}<button type="submit" class="mi-btn block" ${rf.busy ? 'disabled' : ''}>${esc(T(rf.busy ? 'i_saving' : 'i_rule_add'))}</button></form>`;
        const winRows = R.windows.map((w) => `<article class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(w.scope === 'merchant' ? T('i_win_row_merchant', { what: w.merchant, rule: winRuleText(w) }) : T('i_win_row_category', { what: catName(w.category), rule: winRuleText(w) }))}</b></div></div>
            <div class="fin-mov-actions"><button type="button" class="mi-btn small danger" data-act="inv-win-del" data-id="${esc(w.id)}">${esc(T('i_rule_del'))}</button></div></article>`).join('');
        const winFull = R.windows.length >= R.max;
        const winForm = winFull ? '' : `<form id="mi-inv-win-form" novalidate><h3>${esc(T('i_win_new'))}</h3>
            <div class="mi-field"><label for="mi-inv-wf-scope">${esc(T('i_win_scope'))}</label><select id="mi-inv-wf-scope" data-iff="wf.scope"><option value="category" ${wf.scope === 'category' ? 'selected' : ''}>${esc(T('i_ws_category'))}</option><option value="merchant" ${wf.scope === 'merchant' ? 'selected' : ''}>${esc(T('i_ws_merchant'))}</option></select></div>
            ${wf.scope === 'merchant' ? `<div class="mi-field"><label for="mi-inv-wf-merchant">${esc(T('i_win_merchant'))}</label><input id="mi-inv-wf-merchant" type="text" data-iff="wf.merchant" maxlength="${MERCHANT_MAX}" autocomplete="off" value="${esc(wf.merchant)}"></div>`
        : `<div class="mi-field"><label for="mi-inv-wf-cat">${esc(T('i_exp_cat'))}</label><select id="mi-inv-wf-cat" data-iff="wf.category">${CATEGORIES.map((c) => `<option value="${c}" ${c === wf.category ? 'selected' : ''}>${esc(catName(c))}</option>`).join('')}</select></div>`}
            <div class="mi-field"><label for="mi-inv-wf-mode">${esc(T('i_win_mode'))}</label><select id="mi-inv-wf-mode" data-iff="wf.mode">${WINDOW_MODES.map((m) => `<option value="${m}" ${m === wf.mode ? 'selected' : ''}>${esc(T(`i_wm_${m}`))}</option>`).join('')}</select></div>
            ${wf.mode === 'days' ? `<div class="mi-field"><label for="mi-inv-wf-days">${esc(T('i_win_days'))}</label><input id="mi-inv-wf-days" type="text" inputmode="numeric" data-iff="wf.days" maxlength="3" autocomplete="off" value="${esc(wf.days)}"></div>` : ''}
            ${wf.error ? `<p class="mi-err" role="alert">${esc(wf.error)}</p>` : ''}<button type="submit" class="mi-btn block" ${wf.busy ? 'disabled' : ''}>${esc(T(wf.busy ? 'i_saving' : 'i_win_add'))}</button></form>`;
        const log = R.log.length ? `<ul class="inv-events">${R.log.map((l) => { const k = `i_lg_${l.kind}`; return `<li><span>${esc(stamp(l.at))}</span><b>${esc(T(k) !== k ? T(k) : l.kind)}</b></li>`; }).join('')}</ul>` : `<p class="mi-muted" style="margin:0">${esc(T('i_log_empty'))}</p>`;
        return `<main class="mi-main">${top}<p class="mi-muted" style="margin:0">${esc(T('i_rules_intro'))}</p>${prio}
            <section class="mi-card"><h2>${esc(T('i_rules_list', { n: R.rules.length, max: R.max }))}</h2>${rows || `<p class="mi-muted" style="margin:0">${esc(T('i_rules_empty'))}</p>`}${ruleForm}</section>
            <section class="mi-card"><h2>${esc(T('i_win_title', { n: R.windows.length, max: R.max }))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_win_intro'))}</p>${winRows || `<p class="mi-muted" style="margin:0">${esc(T('i_win_empty'))}</p>`}${winForm}</section>
            <section class="mi-card"><h3>${esc(T('i_log_title'))}</h3>${log}</section></main>`;
    }
    async function submitRule() {
        const f = I.rf; if (!f || f.busy) return;
        if (!f.entityId) { f.error = T('i_e_ENTITY'); H.render(); return; }
        if (f.kind === 'card' && !/^\d{4}$/.test(f.cardLast4)) { f.error = T('i_e_CARD_LAST4'); H.render(); return; }
        if (f.kind === 'card' && f.cardAlias && (Array.from(f.cardAlias).length > ALIAS_MAX || looksLikeCard(f.cardAlias))) { f.error = T('i_e_ALIAS'); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        const body = { kind: f.kind, entityId: f.entityId, ...(f.kind === 'card' ? { cardLast4: f.cardLast4, cardAlias: f.cardAlias.trim() } : {}), ...(f.kind === 'category' ? { category: f.category } : {}) };
        try { await H.api('POST', '/inv/rules', body); I.rf = blankRuleForm(f.kind); H.toast(T('i_rule_saved')); await loadRules(); reloadData(true); } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = err(e); H.render(); }
    }
    async function submitWindow() {
        const f = I.wf; if (!f || f.busy) return;
        if (f.scope === 'merchant' && (!f.merchant.trim() || looksLikeCard(f.merchant))) { f.error = T('i_e_MERCHANT'); H.render(); return; }
        const days = Number(f.days);
        if (f.mode === 'days' && !(/^\d{1,3}$/.test(f.days) && days >= 1 && days <= 400)) { f.error = T('i_e_WINDOW_DAYS'); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        const body = { scope: f.scope, ...(f.scope === 'merchant' ? { merchant: f.merchant.trim() } : { category: f.category }), mode: f.mode, ...(f.mode === 'days' ? { days } : {}) };
        try { await H.api('POST', '/inv/windows', body); I.wf = blankWindowForm(); H.toast(T('i_win_saved')); await loadRules(); } catch (e) { if (bad(e, true)) return; f.busy = false; f.error = err(e); H.render(); }
    }
    async function toggleRule(id, enabled) { try { await H.api('PUT', `/inv/rules/${encodeURIComponent(id)}`, { enabled }); H.toast(T('i_rule_changed')); await loadRules(); } catch (e) { if (!bad(e)) loadRules(); } }
    async function deleteRule(id) { try { await H.api('DELETE', `/inv/rules/${encodeURIComponent(id)}`); H.toast(T('i_rule_deleted')); await loadRules(); reloadData(true); } catch (e) { if (!bad(e)) loadRules(); } }
    async function deleteWindow(id) { try { await H.api('DELETE', `/inv/windows/${encodeURIComponent(id)}`); H.toast(T('i_win_deleted')); await loadRules(); } catch (e) { if (!bad(e)) loadRules(); } }
    async function savePrefs(body, fromAlerts) {
        try {
            const out = await H.api('PUT', '/inv/prefs', body); I.defaultEntityId = out.prefs.defaultEntityId; if (I.rules) I.rules.prefs = out.prefs; if (I.prefs) I.prefs = out.prefs;
            H.toast(T(fromAlerts ? 'i_pf_saved' : 'i_def_saved'));
            if (fromAlerts) await loadAlerts(); else H.render();
        } catch (e) { if (!bad(e)) { if (fromAlerts) await loadAlerts(); else await loadRules(); } }
    }

    // ---- PIEZA 2 · «Avisos» (lista, «visto», qué avisos quiero y horas tranquilas) ----
    async function loadAlerts() {
        try {
            const [al, pf] = await Promise.all([H.api('GET', '/inv/alerts'), H.api('GET', '/inv/prefs')]);
            I.alertList = al; I.prefs = pf.prefs; I.alerts = { unseen: al.unseen, total: al.total, quiet: al.quiet }; I.alertsError = '';
        } catch (e) { if (bad(e, true)) return; I.alertsError = err(e); }
        if (S.view === 'inv' && !S.modal && I.page === 'alerts') H.render();
    }
    async function openAlerts() {
        if (offline()) { H.toast(T('i_offline')); return; }
        I.page = 'alerts'; I.alertList = null; I.alertsError = ''; H.render(); window.scrollTo(0, 0);
        await loadAlerts();
    }
    const alertText = (a) => (a.kind === 'due3' ? T('i_ak_due3', { n: a.daysLeft == null ? 3 : Math.max(2, a.daysLeft) }) : T(`i_ak_${a.kind}`));
    function alertsView() {
        const back = head('inv-alerts-back', T('i_al_back')); const top = `${back}<h1>${esc(T('i_al_title'))}</h1>`;
        const L = I.alertList; const P = I.prefs;
        if (!L || !P) return `<main class="mi-main">${top}${I.alertsError ? `<p class="mi-err" role="alert">${esc(I.alertsError)}</p><button type="button" class="mi-btn block" data-act="inv-alerts">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const rows = L.alerts.map((a) => `<article class="fin-mov inv-alert ${a.seen ? 'seen' : ''}"><div class="fin-row"><div class="fin-row-body"><b>${esc(a.merchant)}</b><span>${esc(alertText(a))}</span></div><span class="inv-right"><span class="fin-amt">${esc(money(a.amountCents))}</span>${a.seen ? '' : `<span class="inv-pill problem">${esc(T('i_al_new'))}</span>`}</span></div>
            <div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="inv-detail" data-id="${esc(a.expenseId)}">${esc(T('i_al_open'))}</button>${a.seen ? '' : `<button type="button" class="mi-btn small" data-act="inv-al-seen" data-id="${esc(a.id)}">${esc(T('i_al_seen'))}</button>`}</div></article>`).join('');
        const hours = (current) => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === current ? 'selected' : ''}>${esc(`${pad2(h)}:00`)}</option>`).join('');
        const kinds = ALERT_KINDS.map((k) => { const on = !P.muted.includes(k); return `<button type="button" class="inv-toggle" data-act="inv-al-kind" data-value="${k}" aria-pressed="${on}"><span>${esc(T(`i_pk_${k}`))}</span><b>${esc(T(on ? 'i_tg_on' : 'i_tg_off'))}</b></button>`; }).join('');
        return `<main class="mi-main">${top}<p class="mi-muted" style="margin:0">${esc(T('i_al_intro'))}</p>${L.quiet ? `<p class="mi-note" role="status">${esc(T('i_al_quiet'))}</p>` : ''}
            <section class="mi-card">${L.unseen ? `<button type="button" class="mi-btn small ghost" data-act="inv-al-seen-all">${esc(T('i_al_seen_all'))}</button>` : ''}${rows || `<p class="mi-muted" style="margin:0">${esc(T('i_al_empty'))}</p>`}</section>
            <section class="mi-card"><h2>${esc(T('i_pf_title'))}</h2><div class="inv-toggles">${kinds}</div></section>
            <section class="mi-card"><h2>${esc(T('i_q_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_q_hint'))}</p>
                <div class="mi-field inv-check"><label for="mi-inv-q-on"><input id="mi-inv-q-on" type="checkbox" data-iff="pf.quietOn" ${P.quietOn ? 'checked' : ''}> ${esc(T('i_q_on'))}</label></div>
                ${P.quietOn ? `<div class="mi-field"><label for="mi-inv-q-from">${esc(T('i_q_from'))}</label><select id="mi-inv-q-from" data-iff="pf.quietFrom">${hours(P.quietFrom)}</select></div><div class="mi-field"><label for="mi-inv-q-to">${esc(T('i_q_to'))}</label><select id="mi-inv-q-to" data-iff="pf.quietTo">${hours(P.quietTo)}</select></div>` : ''}</section></main>`;
    }
    async function markSeen(id) { try { await H.api('POST', `/inv/alerts/${encodeURIComponent(id)}/seen`, {}); await loadAlerts(); } catch (e) { if (!bad(e)) loadAlerts(); } }
    async function markAllSeen() { try { await H.api('POST', '/inv/alerts/seen', {}); await loadAlerts(); } catch (e) { if (!bad(e)) loadAlerts(); } }
    function toggleKind(kind) {
        if (!I.prefs || !ALERT_KINDS.includes(kind)) return;
        const muted = I.prefs.muted.includes(kind) ? I.prefs.muted.filter((k) => k !== kind) : I.prefs.muted.concat(kind);
        return savePrefs({ muted }, true);
    }
    function quietChanged() {
        const P = I.prefs; if (!P) return;
        const on = document.getElementById('mi-inv-q-on'); const from = document.getElementById('mi-inv-q-from'); const to = document.getElementById('mi-inv-q-to');
        const body = { quietOn: !!(on && on.checked) };
        if (body.quietOn) { body.quietFrom = from ? Number(from.value) : P.quietFrom; body.quietTo = to ? Number(to.value) : P.quietTo; }
        return savePrefs(body, true);
    }

    // ---- ventanas ----
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, doAct, doLabel, id) => shell(`<h2>${esc(title)}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${doAct}" data-id="${esc(id || '')}">${esc(doLabel)}</button></div>`);
        if (QK && m.type === 'inv-qk') return QK.modal(m);
        if (PJ && /^inv-pj-/.test(m.type)) return PJ.modal(m);
        if (DOCS && /^inv-doc-/.test(m.type)) return DOCS.modal(m);
        if (WA && /^inv-wa/.test(m.type)) return WA.modal(m);
        if (TEAM && /^inv-team/.test(m.type)) return TEAM.modal(m);
        if (PO && /^inv-portal/.test(m.type)) return PO.modal(m);
        if (QR && /^inv-qr/.test(m.type)) return QR.modal(m);
        if (BIZ && m.type === 'inv-bizrm') return BIZ.modal(m);
        if (m.type === 'inv-del') return ask(T('i_del_ask'), 'inv-del-do', T('i_a_delete'), m.id);
        if (m.type === 'inv-csfdel') return ask(T('i_csf_del_ask'), 'inv-csf-del-do', T('i_csf_del'), m.id);
        if (m.type === 'inv-entdel') return ask(T('i_ent_delete_ask'), 'inv-ent-del-do', T('i_ent_delete'), m.id);
        if (m.type === 'inv-rm') return ask(T('i_rm_ask'), 'inv-rm-do', T('i_a_rm_invoice'), m.id);
        if (m.type === 'inv-entarch') return ask(T(m.n && m.isDef ? 'i_arch_ask_both' : m.n ? 'i_arch_ask_rules' : 'i_arch_ask_default', { n: m.n }), 'inv-ent-arch-do', T('i_arch_do'), m.id);
        if (m.type === 'inv-self-set') { // «Este es mi RFC»: confirmar (si ya había otro, se dice que pasa a «Mis RFC»)
            const e = entById(Number(m.id)); if (!e) return ''; const cur = selfEnt();
            const body = cur && cur.id !== e.id ? T('i_self_set_replace', { old: `${entLabel(cur)} · ${cur.rfc}`, name: entLabel(e), rfc: e.rfc }) : T('i_self_set_ask', { name: entLabel(e), rfc: e.rfc });
            return shell(`<h2>${esc(T('i_self_set_title'))}</h2><p class="mi-muted" style="margin:0">${esc(body)}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn" data-act="inv-self-set-do" data-id="${esc(e.id)}">${esc(T('i_self_set_yes'))}</button></div>`);
        }
        if (m.type === 'inv-self-off') { const e = entById(Number(m.id)); if (!e) return ''; return shell(`<h2>${esc(T('i_self_off_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_self_off_ask', { name: entLabel(e) }))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn" data-act="inv-self-off-do" data-id="${esc(e.id)}">${esc(T('i_self_off_yes'))}</button></div>`); }
        if (m.type === 'inv-queue') return ask(T('i_pending_ask'), 'inv-queue-discard-do', T('i_pending_discard'), '');
        if (m.type === 'inv-logout') return shell(`<h2>${esc(T('i_logout_title', { n: m.n }))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_logout_body'))}</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('i_logout_cancel'))}</button><button type="button" class="mi-btn danger" data-act="inv-logout-do">${esc(T('i_logout_yes'))}</button></div>`);
        if (m.type === 'inv-mail-revoke') { const ex = I.detail && I.detail.expense; const en = ex ? entById(ex.entityId) : null; return ask(T('i_mail_revoke_ask', { entity: en ? entLabel(en) : '' }), 'inv-mail-revoke-do', T('i_mail_revoke'), ''); }
        if (m.type === 'inv-mail') {
            const d = I.detail; const mm = d && d.mail; const ex = d && d.expense; if (!mm || !ex) return '';
            const en = entById(ex.entityId); const lg = H.lang() === 'en' ? 'en' : 'es';
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-inv-mail-form" role="dialog" aria-modal="true" novalidate><h2>${esc(T('i_mail_f_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_mail_f_intro'))}</p>
                <div class="mi-field"><label for="mi-inv-mail-to">${esc(T('i_mail_f_to'))}</label><input id="mi-inv-mail-to" type="email" inputmode="email" autocomplete="off" maxlength="120" required></div>
                <div class="mi-field"><label for="mi-inv-mail-reply">${esc(T('i_mail_f_reply'))}</label><input id="mi-inv-mail-reply" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc((en && en.email) || '')}" required></div>
                <div class="mi-field"><label for="mi-inv-mail-lang">${esc(T('i_mail_f_lang'))}</label><select id="mi-inv-mail-lang"><option value="es" ${lg === 'es' ? 'selected' : ''}>Español</option><option value="en" ${lg === 'en' ? 'selected' : ''}>English</option></select></div>
                ${mm.consent.granted ? '' : `<div class="mi-field inv-check inv-mail-consent"><label for="mi-inv-mail-ok"><input id="mi-inv-mail-ok" type="checkbox"> ${esc(T('i_mail_f_consent', { entity: en ? `${entLabel(en)} (${en.rfc})` : '' }))}</label></div>`}
                <p class="mi-err" id="mi-inv-mail-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" id="mi-inv-mail-go">${esc(T('i_mail_f_go'))}</button></div></form></div>`;
        }
        if (m.type === 'inv-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-inv-data-form" role="dialog" aria-modal="true"><h2>${esc(T('i_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_del_data_ask'))}</p><div class="mi-field"><label for="mi-inv-data-pin">${esc(T('fPin'))}</label><input id="mi-inv-data-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-inv-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('no'))}</button><button type="submit" class="mi-btn danger">${esc(T('i_del_data_btn'))}</button></div></form></div>`;
        return '';
    }

    // ---- Mi perfil (Perfil único, 2026-12-20): las razones sociales se llenan en Cuenta › Mi perfil; esta es la misma pantalla, con su propio «‹ Mi perfil» ----
    const attachProfile = (pf) => { PF = pf; };
    const pfLabel = () => (PF && PF.backLabel ? PF.backLabel() : T('i_pf_back')); // «‹ Buzón» si de ahí venía; si no, «‹ Mi perfil»
    const entSummary = () => I.entSum;
    // Lee (en voz baja) cuántas razones sociales activas tiene, para la lista de Mi perfil
    async function entSummaryLoad() {
        if (!visible()) return;
        try { const ents = await H.api('GET', '/inv/entities'); I.entSum = { active: ents.active, max: ents.maxEntities, self: selfSum(ents.entities) }; } catch (e) { if (e && e.code === 'INV_OFF') { bad(e, true); return; } }
        if ((S.view === 'me-profile' || (!S.view && S.tab === 'me')) && !S.modal) H.render();
    }
    // which = 'rfc' abre «Mi RFC» (me-pf-rfc); si no, «Mis RFC» (me-pf-ents)
    function pfOpen(newForm, which) {
        const rfc = which === 'rfc';
        I.host = 'profile'; I.error = ''; I.form = null; I.detail = null; I.up = null;
        I.entForm = newForm ? { ...blankEntity(), self: rfc } : null; I.entFrom = rfc ? 'self' : 'ents'; I.page = newForm ? 'ent' : (rfc ? 'self' : 'ents');
        S.tab = 'me'; S.view = rfc ? 'me-pf-rfc' : 'me-pf-ents'; S.secOpen = false; S.modal = null;
        loadQueue(); H.render(); window.scrollTo(0, 0);
        return I.status && !I.status.offlineCache ? reloadData(true) : refresh();
    }
    function pfView() {
        if (I.page === 'ent' && I.entForm) return entityFormView();
        if (I.page === 'csf' && I.csf) return csfView();
        const mine = I.page === 'self' || I.page === 'selfpick'; // «Mi RFC»
        if (!I.entities || !I.status) {
            return `<main class="mi-main">${head('inv-pf-back', pfLabel())}<h1>${esc(T(mine ? 'i_self_title' : 'i_ents_title'))}</h1>${I.error ? `<p class="mi-err" role="alert">${esc(I.error)}</p><button type="button" class="mi-btn block" data-act="inv-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        }
        if (I.page === 'self') return selfView();
        if (I.page === 'selfpick') return selfPickView();
        return entitiesView();
    }

    function view() {
        if (BIZ && BIZ.owns()) return BIZ.view();
        if (PJ && PJ.owns()) return PJ.view();
        if (QK && QK.owns()) return QK.view();
        if (DOCS && DOCS.owns()) return DOCS.view();
        if (I.page === 'detail') return detailView();
        if (I.page === 'add' && I.form) return expenseFormView();
        if (I.page === 'ent' && I.entForm) return entityFormView();
        if (I.page === 'csf' && I.csf) return csfView();
        if (I.page === 'self') return selfView();
        if (I.page === 'selfpick') return selfPickView();
        if (I.page === 'ents') return entitiesView();
        if (I.page === 'rules') return rulesView();
        if (I.page === 'alerts') return alertsView();
        return mainView();
    }

    // Para la barra de abajo del servicio (mi-svcnav.js): en qué pantalla está, si ya tiene razones sociales y cuántos avisos nuevos hay
    // «Negocios» marcado en la barra: su lista, su detalle, su formulario, y el gasto o el formulario que se abrió desde un negocio
    const navState = () => ({ page: (PJ && PJ.owns()) || (QK && QK.owns()) || (DOCS && DOCS.spaceOpen()) ? 'main' : I.page, biz: I.page === 'biz' || I.page === 'bizd' || I.page === 'biza' || ((I.page === 'detail' || I.page === 'add') && I.backTo === 'bizd'), hasEntities: (I.entities || []).length > 0, unseen: Number(I.alerts && I.alerts.unseen) || 0 });

    // ---- eventos que mi-app.js nos pasa ----
    // «Negocios»: de un gasto o un formulario abierto desde un negocio se regresa a ese negocio
    const backToBiz = () => { if ((I.backTo === 'trd' || I.backTo === 'pjd') && PJ) { const w = I.backTo; I.backTo = ''; PJ.reopen(w); return true; } if (I.backTo !== 'bizd' || !BIZ) return false; I.backTo = ''; BIZ.reopen(); return true; };
    async function click(act, el) {
        const v = el.dataset.value; const id = el.dataset.id;
        if (DOCS && DOCS.owns() && !/^inv-doc-|^inv-download$|^inv-data-ask$|^inv-logout-do$/.test(act)) DOCS.leave(); // un botón de la barra o «volver»: se sale del visor o de «Mi espacio»
        if (DOCS && /^inv-doc-/.test(act)) { await DOCS.click(act, el); return; }
        if (PJ && /^inv-pj-/.test(act)) { await PJ.click(act, el); return; }
        if (BIZ && /^inv-biz/.test(act)) { await BIZ.click(act, el); return; }
        if (WA && /^inv-wa-/.test(act)) { await WA.click(act, el); return; }
        if (TEAM && /^inv-team-/.test(act)) { await TEAM.click(act, el); return; }
        if (PO && /^inv-portal-/.test(act)) { await PO.click(act, el); return; }
        if (QR && /^inv-qr-/.test(act)) { await QR.click(act, el); return; }
        if (QK && /^inv-qk-/.test(act)) { await QK.click(act, el); return; }
        switch (act) {
            case 'inv-open': open(); break;
            case 'inv-home': S.view = ''; S.tab = 'home'; I.page = 'main'; H.render(); window.scrollTo(0, 0); H.reloadMe(); break; // reloadMe: el número de avisos del mosaico se pone al día
            case 'inv-sort': await setSort(v); break;
            case 'inv-rules': await openRules(); break;
            case 'inv-rules-back': I.page = 'main'; H.render(); window.scrollTo(0, 0); reloadData(true); break;
            case 'inv-rule-toggle': await toggleRule(id, v === '1'); break;
            case 'inv-rule-del': await deleteRule(id); break;
            case 'inv-win-del': await deleteWindow(id); break;
            case 'inv-alerts': await openAlerts(); break;
            case 'inv-alerts-back': I.page = 'main'; H.render(); window.scrollTo(0, 0); reloadData(true); H.reloadMe(); break;
            case 'inv-al-seen': await markSeen(id); break;
            case 'inv-al-seen-all': await markAllSeen(); break;
            case 'inv-al-kind': await toggleKind(v); break;
            case 'inv-ent-arch-do': await archiveEntity(Number(id), true); break;
            case 'inv-retry': I.error = ''; I.status = null; H.render(); refresh(); break;
            case 'inv-filter': await setFilter(v); break;
            case 'inv-more': await moreExpenses(); break;
            case 'inv-add': I.backTo = ''; if (QK && QK.canQuick()) QK.open(); else startForm(null); break; // «Gasto rápido» (la hoja); el formulario completo sigue en su enlace «¿Prefieres poner todos los datos?»
            case 'inv-add-back': { const isNew = !(I.form && I.form.id); I.form = null; if (isNew && backToBiz()) break; I.page = isNew ? 'main' : 'detail'; H.render(); break; }
            case 'inv-ents': if (PF && PF.openPart('ents', 'inv')) break; I.entForm = null; I.page = 'ents'; H.render(); window.scrollTo(0, 0); break; // Perfil único: las razones sociales se llenan en Mi perfil
            case 'inv-pf-back': I.csSeq += 1; I.host = ''; I.entForm = null; I.page = 'main'; if (PF) PF.leaveBack(); window.scrollTo(0, 0); break;
            case 'inv-main': { const was = I.page; I.backTo = ''; I.detail = null; I.up = null; I.form = null; I.entForm = null; I.page = 'main'; H.render(); window.scrollTo(0, 0); reloadData(true); if (was === 'alerts') H.reloadMe(); break; } // «Facturas» de la barra de abajo
            case 'inv-ents-back': I.page = 'main'; H.render(); window.scrollTo(0, 0); break;
            // «Mi RFC» (2026-12-22): el propio de la persona; «Mis RFC» = los demás
            case 'inv-self-open': if (PF && PF.openPart('rfc', 'inv')) break; I.entForm = null; I.page = 'self'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-self-go': if (I.host === 'profile' && PF && PF.openPart('rfc', '', { keepBack: true })) break; I.entForm = null; I.page = 'self'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-ents-go': if (I.host === 'profile' && PF && PF.openPart('ents', '', { keepBack: true })) break; I.entForm = null; I.page = 'ents'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-self-new': I.csSeq += 1; I.entForm = { ...blankEntity(), self: true }; I.entFrom = 'self'; I.page = 'ent'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-self-pick': I.page = 'selfpick'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-self-pick-back': I.page = 'self'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-self-set': S.modal = { type: 'inv-self-set', id }; H.render(); break;
            case 'inv-self-set-do': await setSelf(id); break;
            case 'inv-self-off-ask': S.modal = { type: 'inv-self-off', id }; H.render(); break;
            case 'inv-self-off-do': await clearSelf(id); break;
            case 'inv-ent-new': case 'inv-ent-new-first': if (act === 'inv-ent-new-first' && PF && PF.openPart('ents', 'inv', { newForm: true })) break; I.csSeq += 1; I.entForm = blankEntity(); I.entFrom = act === 'inv-ent-new-first' ? 'main' : 'ents'; I.page = 'ent'; H.render(); window.scrollTo(0, 0); break;
            case 'inv-ent-edit': { const e = entById(Number(id)); if (e) { I.csSeq += 1; I.entForm = entFormOf(e, 'form'); I.entFrom = e.isSelf ? 'self' : 'ents'; I.page = 'ent'; H.render(); window.scrollTo(0, 0); } break; }
            case 'inv-ent-cancel': I.csSeq += 1; I.entForm = null; I.page = I.entFrom === 'main' ? 'main' : (I.entFrom === 'self' ? 'self' : 'ents'); H.render(); break;
            case 'inv-cs-add': { const e = entById(Number(id)); if (e) { I.csSeq += 1; I.entForm = entFormOf(e, 'ask'); I.entFrom = e.isSelf ? 'self' : 'ents'; I.page = 'ent'; H.render(); window.scrollTo(0, 0); } break; }
            case 'inv-csf-hist': await csfOpen(id); break;
            case 'inv-csf-back': { const back = I.csf && (entById(I.csf.entityId) || {}).isSelf ? 'self' : 'ents'; I.csf = null; I.page = back; H.render(); window.scrollTo(0, 0); reloadData(true); break; }
            case 'inv-csf-ver': await csfVerOpen(id); break;
            case 'inv-csf-ver-back': if (I.csf) { I.csf.verId = 0; I.csf.ver = null; I.csf.verror = ''; H.render(); window.scrollTo(0, 0); } break;
            case 'inv-csf-file': await csfFile(); break;
            case 'inv-csf-del-ask': S.modal = { type: 'inv-csfdel', id }; H.render(); break;
            case 'inv-csf-del-do': await csfDelete(id); break;
            case 'inv-cs-pdf': csPick('pdf'); break;
            case 'inv-cs-photo': csPick('photo'); break;
            case 'inv-cs-image': csPick('image'); break;
            case 'inv-cs-skip': { const f = I.entForm; if (f) { f.step = 'form'; f.csError = ''; if (!f.read) f.manual = true; H.render(); window.scrollTo(0, 0); } break; }
            case 'inv-cs-again': { const f = I.entForm; if (f) { f.step = 'ask'; f.csError = ''; H.render(); window.scrollTo(0, 0); } break; }
            case 'inv-cs-cancel': { const f = I.entForm; I.csSeq += 1; if (f) { f.step = 'ask'; f.csError = ''; H.render(); } break; }
            case 'inv-ent-archive': if (v === '1') askArchive(id); else await archiveEntity(Number(id), false); break;
            case 'inv-ent-del-ask': S.modal = { type: 'inv-entdel', id }; H.render(); break;
            case 'inv-ent-del-do': await deleteEntity(id); break;
            case 'inv-detail': await openDetail(id); break;
            case 'inv-detail-back': I.detail = null; I.up = null; if (backToBiz()) break; I.page = 'main'; H.render(); window.scrollTo(0, 0); reloadData(true); break;
            case 'inv-edit': if (I.detail && I.detail.expense) startForm(I.detail.expense); break;
            case 'inv-del-ask': S.modal = { type: 'inv-del', id }; H.render(); break;
            case 'inv-del-do': await deleteExpense(id); break;
            case 'inv-status': await doStatus(id, v); break;
            case 'inv-mail-open': if (I.detail && I.detail.mail) { S.modal = { type: 'inv-mail' }; H.render(); { const f = document.getElementById('mi-inv-mail-to'); if (f) f.focus(); } } break;
            case 'inv-mail-cancel': await mailCancel(id); break;
            case 'inv-mail-revoke-ask': S.modal = { type: 'inv-mail-revoke' }; H.render(); break;
            case 'inv-mail-revoke-do': await mailRevoke(); break;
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
            case 'inv-queue-discard-do': if (DOCS) DOCS.dropUids(I.queue.items.map((it) => it.uid)); I.queue.items = []; saveQueue(); S.modal = null; H.render(); break;
            case 'inv-failed-discard': if (DOCS && I.queue.failed[Number(id)]) DOCS.dropUids([I.queue.failed[Number(id)].uid]); I.queue.failed.splice(Number(id), 1); saveQueue(); H.render(); break;
            default: if (CH && act.indexOf('inv-ic-') === 0) await CH.click(act, el); break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-exp-form') saveForm();
        else if (form.id === 'mi-inv-ent-form') saveEntity();
        else if (form.id === 'mi-inv-rule-form') submitRule();
        else if (form.id === 'mi-inv-win-form') submitWindow();
        else if (form.id === 'mi-inv-data-form') submitData();
        else if (form.id === 'mi-inv-mail-form') submitMail();
        else if (WA && WA.submit(form)) { /* pedir por WhatsApp */ }
        else if (TEAM && TEAM.submit(form)) { /* aceptar compartir viáticos con la empresa */ }
        else if (QR && QR.submit(form)) { /* pedir la factura de un ticket con QR, buscar o proponer un comercio */ }
        else if (QK && QK.submit(form)) { /* gasto rápido o completar */ }
        else if (PJ && PJ.submit(form)) { /* proyecto, viaje o reembolso */ }
        else if (BIZ) BIZ.submit(form);
    }
    // al escribir solo se actualiza lo que se guarda (sin repintar la pantalla, así no se pierde el cursor)
    function field(el) {
        if (QK && QK.input(el)) return true;
        if (PJ && PJ.input(el)) return true;
        if (BIZ && BIZ.input(el)) return true;
        if (el.id === 'mi-inv-data-pin') { el.value = el.value.replace(/\D+/g, '').slice(0, 6); return true; }
        const ff = el.dataset && el.dataset.iff; // OJO: no se llama data-ff porque mi-fin.js atiende (y se traga) todo input con ese atributo
        if (!ff) return false;
        const e = I.entForm; const f = I.form;
        if (I.page === 'rules') { // pieza 2: lo escrito se guarda en el estado sin repintar (así no se pierde el cursor); las preferencias se guardan al soltar (changed)
            const rf = I.rf; const wf = I.wf; const key = ff.slice(3);
            if (ff.startsWith('rf.') && rf) {
                if (ff === 'rf.cardLast4') { const digits = el.value.replace(/\D+/g, ''); if (digits.length > 4) { el.value = ''; rf.cardLast4 = ''; H.toast(T(digits.length >= 13 ? 'i_e_CARD_NUMBER' : 'i_e_card_long')); } else { el.value = digits; rf.cardLast4 = digits; } }
                else if (ff === 'rf.entityId') rf.entityId = Number(el.value);
                else if (key in rf) rf[key] = el.value;
            } else if (ff.startsWith('wf.') && wf) {
                if (ff === 'wf.days') { el.value = el.value.replace(/\D+/g, '').slice(0, 3); wf.days = el.value; } else if (key in wf) wf[key] = el.value;
            }
            return true;
        }
        if (I.page === 'alerts') return true;
        if (e && I.page === 'ent') {
            if (ff === 'rfc') { el.value = el.value.toUpperCase().replace(/[^A-ZÑ&0-9]/g, '').slice(0, 13); e.rfc = el.value; }
            else if (ff === 'zip') { el.value = el.value.replace(/\D+/g, '').slice(0, 5); e.zip = el.value; }
            else if (ff in e) e[ff] = el.value;
            return true;
        }
        if (f && I.page === 'add') {
            if (ff === 'amount') { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); f.amount = el.value; }
            else if (ff === 'entityId') { f.entityId = Number(el.value); f.entityTouched = true; f.pick = null; } // la persona cambió la razón social a mano: las reglas ya no la mueven
            else if (ff === 'viatic') f.viatic = !!el.checked;
            else if (ff === 'projectId' || ff === 'tripId') { /* lo atiende changed() con PJ */ }
            else if (ff === 'cardLast4') { const digits = el.value.replace(/\D+/g, ''); if (digits.length > 4) { el.value = ''; f.cardLast4 = ''; H.toast(T(digits.length >= 13 ? 'i_e_CARD_NUMBER' : 'i_e_card_long')); } else { el.value = digits; f.cardLast4 = digits; } } // la app jamás guarda un número de tarjeta: solo 4 dígitos
            else if (ff in f) f[ff] = el.value;
            if (ff === 'purchasedOn' || ff === 'merchant' || ff === 'folio') f.dup = null;
        }
        return true;
    }
    // al terminar de escribir el RFC se repinta el formulario: según tenga 12 o 13 caracteres cambia la lista de regímenes que le corresponden
    function changed(event) {
        const el = event.target;
        if (QK && QK.change(event)) return true;
        if (PJ && PJ.change(event)) return true;
        if (BIZ && BIZ.change(event)) return true;
        field(el);
        const ff0 = el.dataset && el.dataset.iff;
        if (ff0 && I.page === 'rules') { // pieza 2: lo que cambia la forma de la pantalla se repinta; la predeterminada se guarda sola
            if (ff0 === 'rf.kind' || ff0 === 'wf.scope' || ff0 === 'wf.mode') H.render();
            else if (ff0 === 'pf.default') savePrefs({ defaultEntityId: el.value ? Number(el.value) : null }, false);
            return true;
        }
        if (ff0 && I.page === 'alerts') { if (ff0.startsWith('pf.quiet')) quietChanged(); return true; }
        if (ff0 && I.page === 'add' && I.form) { // pieza 2: al cambiar lo que usan las reglas o los plazos se vuelve a preguntar al servidor
            if (ff0 === 'payMethod') { if (!CARD_PAY.includes(I.form.payMethod)) I.form.cardLast4 = ''; H.render(); }
            if (PJ && ff0 === 'projectId') { PJ.onProject(I.form, el.value); H.render(); pickEntity(); }
            if (PJ && ff0 === 'tripId') { PJ.onTrip(I.form, el.value); H.render(); pickEntity(); }
            if (ff0 === 'category' || ff0 === 'payMethod' || ff0 === 'viatic' || ff0 === 'cardLast4') pickEntity();
            if (ff0 === 'merchant' || ff0 === 'category' || ff0 === 'purchasedOn') previewDeadline();
            if (ff0 === 'deadlineOn') H.render();
        }
        if (el.dataset && el.dataset.iff === 'rfc' && I.entForm && I.page === 'ent') {
            const regimes = !I.entForm.self && rfcKind(I.entForm.rfc) === 'company' ? REGIMES_COMPANY : REGIMES_PERSON;
            if (I.entForm.regime && !regimes.includes(I.entForm.regime)) I.entForm.regime = '';
            H.render();
        }
        return !!(el.dataset && (el.dataset.iff || el.id === 'mi-inv-data-pin'));
    }
    // «Gasto rápido» y «Por completar» (2026-12-22): viven en mi-inv-quick.js (si no cargó, Facturas sigue con el formulario de siempre)
    const toMain = () => { I.page = 'main'; H.render(); window.scrollTo(0, 0); reloadData(true); };
    const queueAdd = (item) => { if (!I.queue.items.some((it) => it.uid === item.uid)) I.queue.items.push({ ...item, ts: Date.now() }); saveQueue(); };
    function editIncomplete(e, pending, from) { I.detail = { id: e.id, expense: e, events: [], loading: false, error: '' }; I.backTo = from || ''; startForm(e); if (pending && I.form) { Object.assign(I.form, pending); H.render(); } loadDetail(); } // «Cambiar algo y guardar»: el formulario completo; su «‹» regresa al gasto
    function startFull(preset) { I.backTo = ''; startForm(null, preset); }
    QK = typeof window.MiInvQuick === 'function' ? window.MiInvQuick({ H, I, T, esc, head, money, dayLabel, entById, entOptLabel, entsSorted, personalEntities: () => (PJ ? PJ.entsFor('personal') : activeEntities()), offline, err, bad, parseAmount, normAmount, localDate, newUid, looksLikeCard, MERCHANT_MAX, FOLIO_MAX, CATEGORIES, PAY, catName, payName, openDetail, editFrom: editIncomplete, startFull, reload: (quiet) => reloadData(quiet), toMain, goList, queueAdd }) : null;
    // «Negocios» (2026-12-22): los lugares de compra y cómo pedir su factura; viven en mi-inv-biz.js (si no cargó, Facturas sigue sin ellos)
    BIZ = typeof window.MiInvBiz === 'function' ? window.MiInvBiz({ H, I, T, esc, head, money, dayLabel, pill, entById, entLabel, daysText, activeEntities, offline, err, bad, windowRule, openDetail, startForm, portalBtn: (name) => (PO ? PO.bizButton(name) : '') }) : null;
    // «Proyectos, viajes y empresas» (2026-12-22): proyectos, viajes, reembolsos y el tipo de cada RFC; viven en mi-inv-proj.js (si no cargó, Facturas sigue sin ellos)
    PJ = typeof window.MiInvProj === 'function' ? window.MiInvProj({ H, I, T, esc, head, money, dayLabel, entById, entLabel, activeEntities, offline, err, bad, openDetail, startForm, rowHtml, download, centsText, normAmount, parseAmount, localDate, dayShift, validDate, lastEntity: () => I.lastEntity, pick: () => pickEntity(), reload: (quiet) => reloadData(quiet), afterExpenseChange: () => { loadDetail(); reloadData(true); } }) : null;
    // «Documentos de cada gasto» (2026-12-22): tickets, factura PDF, XML y hasta 8 fotos por gasto; viven en mi-inv-docs.js (si no cargó, Facturas sigue como antes, sin ellos)
    DOCS = typeof window.MiInvDocs === 'function' ? window.MiInvDocs({ H, I, S, T, esc, offline, err, bad, stamp, phoneKey, saveBlob, openDetail, loadDetail, reloadData, openUpload: () => { I.up = { xml: null, pdf: null, busy: false, error: '' }; H.render(); const c = document.getElementById('mi-inv-upload'); if (c) c.scrollIntoView({ block: 'center' }); }, queuedUids: () => I.queue.items.concat(I.queue.failed).map((it) => it.uid) }) : null;
    // «Pedir por WhatsApp» (2026-12-23): abrir WhatsApp con el mensaje listo (lo manda la persona) y, apagado, que SGN lo mande; vive en mi-inv-wa.js (si no cargó, Facturas sigue como antes, sin él)
    WA = typeof window.MiInvWa === 'function' ? window.MiInvWa({ H, I, S, T, esc, entById, entLabel, offline, err, bad, stamp, loadDetail, reloadData }) : null;
    // «Facturas del equipo» (2026-12-23): la empresa donde trabaja la persona la invita a compartir sus viáticos; vive en mi-inv-team.js (si no cargó, Facturas sigue como antes, sin él)
    TEAM = typeof window.MiInvTeam === 'function' ? window.MiInvTeam({ H, I, S, T, esc, entLabel, offline, err, bad, stamp, money, dayLabel, openDetail, reloadData }) : null;
    // «Comercios con SGN» (2026-12-23): pedir la factura de un ticket con QR con mi cuenta y el directorio de comercios; vive en mi-inv-qr.js (si no cargó, Facturas sigue como antes, sin él)
    QR = typeof window.MiInvQr === 'function' ? window.MiInvQr({ H, I, S, T, esc, entLabel, activeEntities, offline, err, bad, reloadData, portalBtn: (name) => (PO ? PO.dirButton(name) : '') }) : null;
    // «Portales guiados» (2026-12-23): la guía paso a paso del portal de un comercio y los datos listos para copiar; vive en mi-inv-portal.js (si no cargó, Facturas sigue como antes, sin él)
    PO = typeof window.MiInvPortal === 'function' ? window.MiInvPortal({ H, I, S, T, esc, entById, entLabel, activeEntities, offline, err, bad, money, dayLabel, payName, regimeLabel, catalogName, doStatus,
        uploadOpen: () => { I.up = { xml: null, pdf: null, busy: false, error: '' }; H.render(); const c = document.getElementById('mi-inv-upload'); if (c) c.scrollIntoView({ block: 'center' }); } }) : null;
    if (PJ) window.MiProyectos = { openProject: (id) => PJ.openProject(id), openList: () => PJ.openList() }; // los gráficos del inicio abren un proyecto o la lista por aquí
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); repaint(); } });
    window.addEventListener('offline', () => { repaint(); });
    return { visible, tile, logo, view, modal, click, submit, input: (event) => field(event.target), change: changed, afterMe, reset, purgeLocal, open, openUpload, mark, quickAdd, pendingCount, dataCard, navState, attachProfile, entSummary, entSummaryLoad, pfOpen, pfView };
};
})();
