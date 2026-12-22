// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · DOCUMENTOS DE CADA GASTO (2026-12-22), dentro de la página /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiInvDocs, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesDocsRoutes.js (/api/public/mi/inv/expenses/:id/docs*, /space, /docs-notice).
//   · Cada gasto puede llevar, TODOS opcionales: ticket de compra, ticket de pago, factura (PDF), XML y hasta 8 fotos. Sin ninguno, un gasto es un gasto normal.
//   · Las fotos se reducen EN EL TELÉFONO (lado mayor 1600 px, JPEG) antes de subir. SGN no lee los tickets ni las fotos y no las manda a ningún servicio externo.
//   · El XML sigue entrando por su revisión de siempre (pantalla «Subir mi factura»); aquí solo se ve, se descarga y se quita con la factura.
//   · Sin conexión: el gasto va a la cola de siempre; los documentos (ya reducidos) se guardan en ESTE teléfono (IndexedDB, tope 20 MB) y se suben solos al volver la red. Si se cierra la sesión o se borran los datos del navegador antes, se pierden: la pantalla lo dice.
//   · Todo texto del servidor o de la persona se escapa con esc() antes de pintarse. El nombre del archivo que traía la persona jamás se muestra ni se manda: el servidor pone los nombres.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const MB = 1024 * 1024;
const SLOTS = ['ticket_buy', 'ticket_pay', 'pdf', 'xml', 'photo'];
const PHOTO_MAX = 8; const IMG_MAX = 4 * MB; const PDF_MAX = 3 * MB; const XML_MAX = MB; const SIDE = 1600; const PEND_MAX = 20 * MB; const SPACE_MAX_DEFAULT = 500 * MB;
const ICONS = {
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
    file: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>',
    xml: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    dots: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
};
const ic = (n) => `<svg class="dc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;
const SLOT_ICON = { ticket_buy: 'receipt', ticket_pay: 'card', pdf: 'file', xml: 'xml', photo: 'camera' };

const TXT = {
    es: {
        dc_title: 'Documentos', dc_optional: 'opcional', dc_count: '{n} de 5',
        dc_k_ticket_buy: 'Ticket de compra', dc_h_ticket_buy: 'Foto o PDF del ticket del comercio', dc_k_ticket_pay: 'Ticket de pago', dc_h_ticket_pay: 'Foto o PDF del voucher o comprobante de pago',
        dc_k_pdf: 'Factura (PDF)', dc_h_pdf: 'El PDF que te dio el comercio', dc_k_xml: 'XML', dc_h_xml: 'El XML de tu factura; la app lo revisa', dc_k_photo: 'Fotos del gasto', dc_h_photo: 'Una o varias fotos de lo que compraste',
        dc_s_ticket_buy: 'Compra', dc_s_ticket_pay: 'Pago', dc_s_pdf: 'Factura', dc_s_xml: 'XML', dc_s_photos_one: '1 foto', dc_s_photos: '{n} fotos', dc_miss: 'Faltan documentos', dc_none: 'Sin documentos',
        dc_add: 'Agregar', dc_view: 'Ver', dc_more: 'Más opciones', dc_replace: 'Reemplazar', dc_download: 'Descargar', dc_delete: 'Borrar', dc_change: 'Cambiar', dc_remove: 'Quitar', dc_retry: 'Reintentar', dc_cancel: 'Cancelar', dc_pick_other: 'Elegir otro', dc_close: 'Cerrar',
        dc_xml_up: 'Subir XML', dc_xml_reviewed: 'Revisado por la app', dc_xml_empty: 'Con el XML tu gasto pasa a «Facturado»; la app lo revisa antes.', dc_xml_closed: 'Reabre el gasto para subir su XML.', dc_xml_rm: 'Quitar la factura', dc_xml_full: 'Libera espacio para subir el XML.',
        dc_ph_count: '{n} de 8', dc_ph_max: 'Llegaste al máximo de 8 fotos. Borra una para agregar otra.', dc_ph_add: '＋ Agregar', dc_photo_n: 'Foto {n}', dc_ph_of: 'Foto {i} de {n}', dc_ph_alt: 'Foto {n} del gasto',
        dc_sheet_title: 'Agregar un documento', dc_sh_camera: 'Tomar foto', dc_sh_camera_s: 'Abre la cámara', dc_sh_gallery: 'Elegir de la galería', dc_sh_gallery_s: 'Una foto que ya tienes', dc_sh_file: 'Elegir archivo', dc_sh_file_s: 'Un PDF o una imagen', dc_sh_note: 'La foto se reduce sola antes de subir. SGN no la lee ni la manda a otros servicios.',
        dc_reducing: 'Reduciendo la foto…', dc_uploading: 'Subiendo… {p} %', dc_pend: 'Pendiente de subir', dc_pend_phone: 'Tu archivo sigue en el teléfono y se sube solo cuando vuelva la red.', dc_waiting: 'En espera', dc_ready: 'Listo para subir',
        dc_e_big_pdf: 'Ese PDF pesa {size}. El máximo es 3 MB.', dc_e_big_img: 'Esa foto pesa {size} aun reducida. El máximo es 4 MB.', dc_e_big_xml: 'Ese XML pesa {size}. El máximo es 1 MB.', dc_e_type: 'Ese tipo de archivo no sirve aquí. Elige una foto o un PDF.', dc_e_type_pdf: 'Ese tipo de archivo no sirve aquí. Elige un PDF.', dc_e_type_xml: 'Ese tipo de archivo no sirve aquí. Elige un XML.', dc_e_read: 'No se pudo leer esa foto. Prueba con otra.',
        dc_e_kept: 'Se cortó la conexión. Tu archivo sigue en el teléfono y se subirá solo cuando vuelva la red.', dc_e_pend_cap: 'Ya hay 20 MB de documentos esperando en este teléfono. Espera a que suban o bórralos.', dc_e_idb: 'Este navegador no puede guardar documentos sin conexión. Sube el documento cuando vuelva la red.', dc_e_off_now: 'Sin conexión.',
        i_e_DOC_BAD: 'Ese archivo no es una foto ni un PDF válido.', i_e_DOC_TYPE: 'Ese tipo de archivo no sirve aquí.', i_e_DOC_TOO_BIG: 'Ese archivo pesa demasiado.', i_e_DOC_PHOTOS_MAX: 'Llegaste al máximo de 8 fotos. Borra una para agregar otra.', i_e_DOC_NUMBER: 'Ese espacio no existe.', i_e_DOC_KIND: 'Ese documento no se sube así.', i_e_DOC_NOTICE: 'No se pudo cambiar el aviso.', i_e_ZIP_TOO_MANY: 'Hay demasiados archivos para un solo ZIP. Descarga por proyecto o viaje.',
        i_e_STORAGE_FULL: 'Se llenó tu espacio de documentos. Descarga y borra los viejos para subir más.',
        dc_del_title: '¿Borrar «{name}»?', dc_del_body: 'Se borra de SGN y no se puede recuperar. Si quieres conservarlo, descárgalo antes. Los demás documentos del gasto no se tocan.', dc_del_dl: 'Descargar antes', dc_del_yes: 'Sí, borrar', dc_deleted: 'Documento borrado.', dc_saved: 'Documento guardado.',
        dc_more_title: 'Opciones de «{name}»',
        dc_v_back: 'Documentos', dc_v_zoom: 'Acercar', dc_v_unzoom: 'Alejar', dc_v_prev: 'Anterior', dc_v_next: 'Siguiente', dc_v_loading: 'Cargando…', dc_v_pdf: 'Si tu teléfono no muestra el PDF aquí, toca «Abrir» para verlo en su propio visor.', dc_v_open: 'Abrir', dc_v_pdf_title: 'Vista del PDF', dc_v_nopdf: 'Este navegador no muestra PDF dentro de la app. Toca «Abrir» para verlo en su visor o «Descargar» para guardarlo.', dc_v_err: 'No se pudo abrir este documento.', dc_v_alt: 'Documento del gasto',
        dc_space_link: 'Tu espacio: {used} de {max} · Ver', dc_space_title: 'Mi espacio', dc_space_of: '{used} de {max}', dc_space_pct: '{n} % usado', dc_space_almost: 'Casi lleno', dc_space_full: 'Lleno', dc_space_ok: 'Con espacio', dc_space_scale: 'Escala del espacio', dc_space_back: 'Mis datos',
        dc_br_title: 'Lo que más pesa', dc_br_photo: 'Fotos del gasto', dc_br_ticket: 'Tickets (compra y pago)', dc_br_pdf: 'Facturas (PDF)', dc_br_xml: 'XML', dc_br_n_one: '1 archivo', dc_br_n: '{n} archivos', dc_space_hint: 'Cuenta todo lo que subes a tus gastos: fotos, tickets, facturas y XML. Capturar gastos sigue funcionando aunque se llene.',
        dc_full_title: 'Tu espacio está lleno', dc_full_body: 'Usas {used} de {max}. Puedes seguir capturando gastos; para subir más documentos, libera espacio.', dc_almost_title: 'Tu espacio está casi lleno', dc_almost_body: 'Usas {used} de {max}. Puedes seguir subiendo.', dc_full_dl: 'Descargar y borrar viejos', dc_full_see: 'Ver mi espacio',
        dc_notice_label: 'Mostrar el aviso «Faltan documentos» en mis gastos', dc_notice_hint: 'Es discreto y nunca obliga a subir nada.', dc_notice_on: 'Aviso prendido.', dc_notice_off: 'Aviso apagado.',
        dc_f_open: '＋ Agregar documentos (opcional)', dc_f_note: 'Se suben al guardar el gasto. Si algo falla, el gasto queda guardado y puedes reintentar desde su detalle.', dc_f_offline: 'Sin conexión: los documentos se guardan en este teléfono ya reducidos y se suben solos al volver la red. Si cierras sesión o borras los datos del navegador antes de que suban, se pierden.', dc_f_xml_off: 'El XML no se sube sin conexión: súbelo después desde el detalle del gasto.', dc_f_photos: 'Fotos {n} de 8', dc_f_xml_none: 'El XML se sube con su revisión, ya con el gasto guardado.',
        dc_pend_title: 'Pendientes de subir', dc_pend_body: '{n} documentos · {size}. Ya van reducidos. Se suben solos cuando vuelva la red.', dc_pend_body_one: '1 documento · {size}. Ya va reducido. Se sube solo cuando vuelva la red.', dc_pend_warn: 'Si cierras sesión o borras los datos del navegador antes de que suban, se pierden.', dc_pend_now: 'Reintentar ahora', dc_pend_now_off: 'Reintentar ahora (sin red)',
        dc_xml_problem: 'El XML no coincide con tu gasto: mira los detalles.', dc_xml_ok: 'XML revisado: el gasto pasó a «Facturado».',
        i_ev_doc_added: 'Documento agregado', i_ev_doc_replaced: 'Documento reemplazado', i_ev_doc_removed: 'Documento quitado',
        m_inv_doc_add: 'Agrega este documento al gasto: una foto, un archivo o una foto nueva con la cámara. Las fotos se reducen en tu teléfono antes de subir.', m_inv_doc_add_e: 'La foto del ticket de la gasolinera.',
        m_inv_doc_pick: 'Elige de dónde viene el documento: la cámara, la galería o un archivo.', m_inv_doc_pick_e: 'Tomar la foto en el momento.',
        m_inv_doc_view: 'Abre el documento. Las fotos y los PDF se ven aquí mismo, a pantalla completa; el XML se descarga.', m_inv_doc_view_e: 'Revisar que el ticket se lea bien.', m_inv_doc_open: 'Abre el PDF en el visor de tu teléfono o de tu navegador, en otra pestaña, para verlo más grande o compartirlo.', m_inv_doc_open_e: 'Ver la factura completa con las herramientas de tu visor.',
        m_inv_doc_more: 'Abre las opciones de este documento: descargar, reemplazar o borrar.', m_inv_doc_more_e: 'Cambiar una foto borrosa.',
        m_inv_doc_dl: 'Baja una copia del documento a tu teléfono.', m_inv_doc_dl_e: 'Guardar el ticket fuera de la app.', m_inv_doc_replace: 'Cambia este documento por otro. El anterior se borra.', m_inv_doc_replace_e: 'La foto salió movida.',
        m_inv_doc_rm_ask: 'Pide confirmar antes de borrar este documento. No se puede recuperar.', m_inv_doc_rm_ask_e: 'Una foto que subiste por error.', m_inv_doc_rm_do: 'Borra el documento de SGN. Los demás documentos del gasto no se tocan.', m_inv_doc_rm_do_e: 'Quitar el ticket equivocado.',
        m_inv_doc_retry: 'Vuelve a intentar subir este documento.', m_inv_doc_retry_e: 'Se cortó la conexión a la mitad.', m_inv_doc_cancel: 'Detiene la subida de este documento.', m_inv_doc_cancel_e: 'Elegiste el archivo equivocado.',
        m_inv_doc_retry_all: 'Intenta subir ahora todo lo que espera en este teléfono.', m_inv_doc_retry_all_e: 'Ya volvió la señal.',
        m_inv_doc_fopen: 'Abre la sección para agregar documentos a este gasto. Es opcional.', m_inv_doc_fopen_e: 'Tienes la foto del ticket a la mano.', m_inv_doc_fadd: 'Elige el documento de este espacio. Se sube al guardar el gasto.', m_inv_doc_fadd_e: 'El ticket de pago de la terminal.',
        m_inv_doc_fclear: 'Quita este documento antes de guardar el gasto.', m_inv_doc_fclear_e: 'Elegiste la foto equivocada.',
        m_inv_doc_space: 'Abre «Mi espacio»: cuánto llevas de tus 500 MB y qué es lo que más pesa.', m_inv_doc_space_e: 'Ver si ya casi se llena.', m_inv_doc_space_back: 'Regresa a donde estabas.', m_inv_doc_space_back_e: 'Volver a Mis datos.',
        m_inv_doc_notice: 'Prende o apaga el aviso discreto «Faltan documentos» en tu lista de gastos. Nunca es obligatorio subir nada.', m_inv_doc_notice_e: 'Si no quieres ver el aviso, apágalo.',
        m_inv_doc_viewer_back: 'Cierra el documento y regresa al gasto.', m_inv_doc_viewer_back_e: 'Terminaste de revisar la foto.', m_inv_doc_prev: 'Va a la foto anterior del gasto.', m_inv_doc_prev_e: 'Revisar las 3 fotos del viaje.', m_inv_doc_next: 'Va a la foto siguiente del gasto.', m_inv_doc_next_e: 'Revisar las 3 fotos del viaje.',
        m_inv_doc_zoom: 'Acerca o aleja la foto para ver el detalle.', m_inv_doc_zoom_e: 'Leer el total del ticket.', m_inv_doc_sheet_close: 'Cierra esta hoja sin agregar nada.', m_inv_doc_sheet_close_e: 'Cambiaste de opinión.',
        m_inv_doc_xml: 'Abre «Subir mi factura» para elegir el XML; la app lo revisa antes de guardarlo.', m_inv_doc_xml_e: 'Ya te llegó la factura por correo.',
    },
    en: {
        dc_title: 'Documents', dc_optional: 'optional', dc_count: '{n} of 5',
        dc_k_ticket_buy: 'Purchase receipt', dc_h_ticket_buy: 'Photo or PDF of the merchant’s receipt', dc_k_ticket_pay: 'Payment receipt', dc_h_ticket_pay: 'Photo or PDF of the card slip or payment proof',
        dc_k_pdf: 'Invoice (PDF)', dc_h_pdf: 'The PDF the merchant gave you', dc_k_xml: 'XML', dc_h_xml: 'Your invoice’s XML; the app checks it', dc_k_photo: 'Expense photos', dc_h_photo: 'One or more photos of what you bought',
        dc_s_ticket_buy: 'Purchase', dc_s_ticket_pay: 'Payment', dc_s_pdf: 'Invoice', dc_s_xml: 'XML', dc_s_photos_one: '1 photo', dc_s_photos: '{n} photos', dc_miss: 'Documents missing', dc_none: 'No documents',
        dc_add: 'Add', dc_view: 'View', dc_more: 'More options', dc_replace: 'Replace', dc_download: 'Download', dc_delete: 'Delete', dc_change: 'Change', dc_remove: 'Remove', dc_retry: 'Retry', dc_cancel: 'Cancel', dc_pick_other: 'Choose another', dc_close: 'Close',
        dc_xml_up: 'Upload XML', dc_xml_reviewed: 'Checked by the app', dc_xml_empty: 'With the XML your expense becomes “Invoiced”; the app checks it first.', dc_xml_closed: 'Reopen the expense to upload its XML.', dc_xml_rm: 'Remove the invoice', dc_xml_full: 'Free up space to upload the XML.',
        dc_ph_count: '{n} of 8', dc_ph_max: 'You reached the limit of 8 photos. Delete one to add another.', dc_ph_add: '＋ Add', dc_photo_n: 'Photo {n}', dc_ph_of: 'Photo {i} of {n}', dc_ph_alt: 'Photo {n} of the expense',
        dc_sheet_title: 'Add a document', dc_sh_camera: 'Take a photo', dc_sh_camera_s: 'Opens the camera', dc_sh_gallery: 'Choose from gallery', dc_sh_gallery_s: 'A photo you already have', dc_sh_file: 'Choose a file', dc_sh_file_s: 'A PDF or an image', dc_sh_note: 'The photo is shrunk automatically before uploading. SGN does not read it or send it to other services.',
        dc_reducing: 'Shrinking the photo…', dc_uploading: 'Uploading… {p} %', dc_pend: 'Waiting to upload', dc_pend_phone: 'Your file is still on the phone and uploads by itself when the connection is back.', dc_waiting: 'Waiting', dc_ready: 'Ready to upload',
        dc_e_big_pdf: 'That PDF is {size}. The limit is 3 MB.', dc_e_big_img: 'That photo is {size} even after shrinking. The limit is 4 MB.', dc_e_big_xml: 'That XML is {size}. The limit is 1 MB.', dc_e_type: 'That file type does not work here. Choose a photo or a PDF.', dc_e_type_pdf: 'That file type does not work here. Choose a PDF.', dc_e_type_xml: 'That file type does not work here. Choose an XML.', dc_e_read: 'That photo could not be read. Try another one.',
        dc_e_kept: 'The connection dropped. Your file is still on the phone and will upload by itself when the connection is back.', dc_e_pend_cap: 'There are already 20 MB of documents waiting on this phone. Wait for them to upload or delete them.', dc_e_idb: 'This browser cannot keep documents while offline. Upload the document when the connection is back.', dc_e_off_now: 'No connection.',
        i_e_DOC_BAD: 'That file is not a valid photo or PDF.', i_e_DOC_TYPE: 'That file type does not work here.', i_e_DOC_TOO_BIG: 'That file is too large.', i_e_DOC_PHOTOS_MAX: 'You reached the limit of 8 photos. Delete one to add another.', i_e_DOC_NUMBER: 'That slot does not exist.', i_e_DOC_KIND: 'That document is not uploaded this way.', i_e_DOC_NOTICE: 'The notice could not be changed.', i_e_ZIP_TOO_MANY: 'There are too many files for a single ZIP. Download by project or trip.',
        i_e_STORAGE_FULL: 'Your document space is full. Download and delete old ones to upload more.',
        dc_del_title: 'Delete “{name}”?', dc_del_body: 'It is deleted from SGN and cannot be recovered. If you want to keep it, download it first. The other documents of the expense are not touched.', dc_del_dl: 'Download first', dc_del_yes: 'Yes, delete', dc_deleted: 'Document deleted.', dc_saved: 'Document saved.',
        dc_more_title: 'Options for “{name}”',
        dc_v_back: 'Documents', dc_v_zoom: 'Zoom in', dc_v_unzoom: 'Zoom out', dc_v_prev: 'Previous', dc_v_next: 'Next', dc_v_loading: 'Loading…', dc_v_pdf: 'If your phone does not show the PDF here, tap “Open” to see it in its own viewer.', dc_v_open: 'Open', dc_v_pdf_title: 'PDF preview', dc_v_nopdf: 'This browser does not show PDFs inside the app. Tap “Open” to see it in its viewer or “Download” to save it.', dc_v_err: 'This document could not be opened.', dc_v_alt: 'Document of the expense',
        dc_space_link: 'Your space: {used} of {max} · See', dc_space_title: 'My space', dc_space_of: '{used} of {max}', dc_space_pct: '{n} % used', dc_space_almost: 'Almost full', dc_space_full: 'Full', dc_space_ok: 'Space available', dc_space_scale: 'Space scale', dc_space_back: 'My data',
        dc_br_title: 'What takes the most', dc_br_photo: 'Expense photos', dc_br_ticket: 'Receipts (purchase and payment)', dc_br_pdf: 'Invoices (PDF)', dc_br_xml: 'XML', dc_br_n_one: '1 file', dc_br_n: '{n} files', dc_space_hint: 'It counts everything you upload to your expenses: photos, receipts, invoices and XML. Entering expenses keeps working even when it is full.',
        dc_full_title: 'Your space is full', dc_full_body: 'You use {used} of {max}. You can keep entering expenses; to upload more documents, free up space.', dc_almost_title: 'Your space is almost full', dc_almost_body: 'You use {used} of {max}. You can keep uploading.', dc_full_dl: 'Download and delete old ones', dc_full_see: 'See my space',
        dc_notice_label: 'Show the “Documents missing” notice in my expenses', dc_notice_hint: 'It is discreet and never forces you to upload anything.', dc_notice_on: 'Notice on.', dc_notice_off: 'Notice off.',
        dc_f_open: '＋ Add documents (optional)', dc_f_note: 'They upload when you save the expense. If something fails, the expense stays saved and you can retry from its detail.', dc_f_offline: 'No connection: the documents are kept on this phone, already shrunk, and upload by themselves when the connection is back. If you sign out or clear the browser data before they upload, they are lost.', dc_f_xml_off: 'The XML is not uploaded offline: upload it later from the expense detail.', dc_f_photos: 'Photos {n} of 8', dc_f_xml_none: 'The XML is uploaded with its check, once the expense is saved.',
        dc_pend_title: 'Waiting to upload', dc_pend_body: '{n} documents · {size}. Already shrunk. They upload by themselves when the connection is back.', dc_pend_body_one: '1 document · {size}. Already shrunk. It uploads by itself when the connection is back.', dc_pend_warn: 'If you sign out or clear the browser data before they upload, they are lost.', dc_pend_now: 'Retry now', dc_pend_now_off: 'Retry now (no connection)',
        dc_xml_problem: 'The XML does not match your expense: see the details.', dc_xml_ok: 'XML checked: the expense is now “Invoiced”.',
        i_ev_doc_added: 'Document added', i_ev_doc_replaced: 'Document replaced', i_ev_doc_removed: 'Document removed',
        m_inv_doc_add: 'Adds this document to the expense: a photo, a file or a new photo with the camera. Photos are shrunk on your phone before uploading.', m_inv_doc_add_e: 'The photo of the gas station receipt.',
        m_inv_doc_pick: 'Choose where the document comes from: the camera, the gallery or a file.', m_inv_doc_pick_e: 'Taking the photo right away.',
        m_inv_doc_view: 'Opens the document. Photos and PDFs show right here, full screen; the XML is downloaded.', m_inv_doc_view_e: 'Checking that the receipt is readable.', m_inv_doc_open: 'Opens the PDF in your phone’s or browser’s own viewer, in another tab, to see it larger or share it.', m_inv_doc_open_e: 'Seeing the whole invoice with your viewer’s tools.',
        m_inv_doc_more: 'Opens the options of this document: download, replace or delete.', m_inv_doc_more_e: 'Changing a blurry photo.',
        m_inv_doc_dl: 'Saves a copy of the document on your phone.', m_inv_doc_dl_e: 'Keeping the receipt outside the app.', m_inv_doc_replace: 'Swaps this document for another one. The old one is deleted.', m_inv_doc_replace_e: 'The photo came out blurry.',
        m_inv_doc_rm_ask: 'Asks you to confirm before deleting this document. It cannot be recovered.', m_inv_doc_rm_ask_e: 'A photo you uploaded by mistake.', m_inv_doc_rm_do: 'Deletes the document from SGN. The other documents of the expense are not touched.', m_inv_doc_rm_do_e: 'Removing the wrong receipt.',
        m_inv_doc_retry: 'Tries to upload this document again.', m_inv_doc_retry_e: 'The connection dropped halfway.', m_inv_doc_cancel: 'Stops uploading this document.', m_inv_doc_cancel_e: 'You chose the wrong file.',
        m_inv_doc_retry_all: 'Tries right now to upload everything waiting on this phone.', m_inv_doc_retry_all_e: 'The signal is back.',
        m_inv_doc_fopen: 'Opens the section to add documents to this expense. It is optional.', m_inv_doc_fopen_e: 'You have the receipt photo at hand.', m_inv_doc_fadd: 'Choose the document for this slot. It uploads when you save the expense.', m_inv_doc_fadd_e: 'The card slip from the terminal.',
        m_inv_doc_fclear: 'Removes this document before saving the expense.', m_inv_doc_fclear_e: 'You chose the wrong photo.',
        m_inv_doc_space: 'Opens “My space”: how much of your 500 MB you use and what takes the most.', m_inv_doc_space_e: 'Checking whether it is almost full.', m_inv_doc_space_back: 'Goes back to where you were.', m_inv_doc_space_back_e: 'Back to My data.',
        m_inv_doc_notice: 'Turns the discreet “Documents missing” notice on or off in your expense list. Uploading anything is never required.', m_inv_doc_notice_e: 'If you do not want to see the notice, turn it off.',
        m_inv_doc_viewer_back: 'Closes the document and goes back to the expense.', m_inv_doc_viewer_back_e: 'You finished checking the photo.', m_inv_doc_prev: 'Goes to the previous photo of the expense.', m_inv_doc_prev_e: 'Checking the 3 photos of the trip.', m_inv_doc_next: 'Goes to the next photo of the expense.', m_inv_doc_next_e: 'Checking the 3 photos of the trip.',
        m_inv_doc_zoom: 'Zooms the photo in or out to see detail.', m_inv_doc_zoom_e: 'Reading the receipt total.', m_inv_doc_sheet_close: 'Closes this sheet without adding anything.', m_inv_doc_sheet_close_e: 'You changed your mind.',
        m_inv_doc_xml: 'Opens “Upload my invoice” to choose the XML; the app checks it before saving it.', m_inv_doc_xml_e: 'The invoice just arrived by email.',
    },
};

window.MiInvDocs = function MiInvDocs(deps) {
    const { H, I, S, T, esc, offline, err, bad, stamp, phoneKey, saveBlob, openDetail, loadDetail, reloadData } = deps;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    let pdfUrl = ''; // el PDF que se está viendo (una dirección blob: temporal; se libera al cerrar el visor)
    const freePdf = () => { if (pdfUrl) { try { URL.revokeObjectURL(pdfUrl); } catch { /* ya liberada */ } pdfUrl = ''; } };
    const isPdf = (d) => !!d && d.kind !== 'photo' && String(d.mime || '').toLowerCase() === 'application/pdf';
    const canEmbedPdf = () => { try { return navigator.pdfViewerEnabled === true; } catch { return false; } }; // si el navegador puede mostrar un PDF dentro de la página (en varios celulares no)
    const Dc = { list: null, busy: {}, thumbs: new Map(), space: null, spaceLoading: false, viewer: null, sheet: null, page: '', from: null, pend: { items: [], n: 0, bytes: 0 }, jobs: 0, flushing: false };

    // ---- formato ----
    const fmtSize = (b) => { const n = Number(b) || 0; if (n < 1024) return `${n} B`; if (n < MB) return `${Math.max(1, Math.round(n / 1024))} KB`; return `${(n / MB).toLocaleString(H.locale(), { maximumFractionDigits: n >= 100 * MB ? 0 : 1 })} MB`; };
    const kindName = (k) => T(`dc_k_${k}`);
    const nameOf = (k, n) => (k === 'photo' && n ? T('dc_photo_n', { n }) : kindName(k)); // «Foto 2» en lugar de «Fotos del gasto» cuando se habla de UNA foto
    const photoWord = (n) => T(n === 1 ? 'dc_s_photos_one' : 'dc_s_photos', { n });
    const docUrl = (id, kind, n) => `/inv/expenses/${encodeURIComponent(id)}/docs/${kind}/${n}`;
    const typeOf = (file) => { const t = String((file && file.type) || '').toLowerCase(); const name = String((file && file.name) || '').toLowerCase(); if (t === 'application/pdf' || /\.pdf$/.test(name)) return 'pdf'; if (/xml/.test(t) || /\.xml$/.test(name)) return 'xml'; if (t.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/.test(name)) return 'image'; return ''; };
    const cur = () => (I.detail && I.detail.expense) || null;
    // repintar tras algo que llegó en segundo plano: nunca con una hoja abierta ni mientras la persona llena un formulario de Facturas
    const bg = () => { if (S.modal) return; if (S.view === 'inv' && !(I.page === 'main' || I.page === 'detail' || Dc.page)) return; H.render(); };

    // ---- IndexedDB: lo que espera en este teléfono (ArrayBuffer ya reducido; nunca el nombre del archivo) ----
    let dbp = null;
    const idb = () => {
        if (dbp) return dbp;
        dbp = new Promise((resolve, reject) => {
            if (!window.indexedDB) { reject(new Error('idb')); return; }
            let rq; try { rq = window.indexedDB.open('umbral-inv-docs', 1); } catch (e) { reject(e); return; }
            rq.onupgradeneeded = () => { const d = rq.result; if (!d.objectStoreNames.contains('pend')) d.createObjectStore('pend', { keyPath: 'id', autoIncrement: true }); };
            rq.onsuccess = () => resolve(rq.result); rq.onerror = () => reject(rq.error || new Error('idb')); rq.onblocked = () => reject(new Error('idb'));
        }).catch((e) => { dbp = null; throw e; });
        return dbp;
    };
    const tx = async (mode, fn) => { const d = await idb(); return new Promise((resolve, reject) => { const t = d.transaction('pend', mode); const store = t.objectStore('pend'); let out; try { out = fn(store); } catch (e) { reject(e); return; } t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error); }); };
    const pendAll = async () => { try { const all = await tx('readonly', (s) => s.getAll()); const mine = (all || []).filter((r) => r.person === phoneKey()); return mine; } catch { return []; } };
    async function pendRefresh() {
        const all = await pendAll();
        Dc.pend = { items: all.map((r) => ({ id: r.id, expenseId: r.expenseId, uid: r.uid, kind: r.kind, number: r.number, size: r.size })), n: all.length, bytes: all.reduce((a, r) => a + r.size, 0) };
        bg();
    }
    // guarda en el teléfono; false si no cabe (20 MB) o el navegador no puede
    async function pendPut(rec, buf) {
        try {
            const all = await pendAll(); const used = all.reduce((a, r) => a + r.size, 0);
            if (used + buf.byteLength > PEND_MAX) return 'cap';
            await tx('readwrite', (s) => s.add({ ...rec, person: phoneKey(), buf, size: buf.byteLength, mime: rec.mime || '', at: Date.now() }));
            await pendRefresh(); return 'ok';
        } catch { return 'idb'; }
    }
    const pendDel = async (id) => { try { await tx('readwrite', (s) => s.delete(id)); } catch { /* ya no está */ } };
    async function purge(key) {
        try {
            const all = await tx('readonly', (s) => s.getAll());
            await tx('readwrite', (s) => { (all || []).forEach((r) => { if (r.person === (key || phoneKey())) s.delete(r.id); }); });
        } catch { /* sin IndexedDB: no hay nada que borrar */ }
        Dc.pend = { items: [], n: 0, bytes: 0 };
    }

    // ---- reducir una foto en el teléfono (lado mayor 1600 px, JPEG): pesa poco, el EXIF (ubicación) no viaja ----
    async function shrink(file) {
        let src = null; let w = 0; let h = 0;
        try { if (window.createImageBitmap) { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; } } catch { src = null; }
        if (!src) {
            const url = await new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result)); fr.onerror = () => reject(new Error('img')); fr.readAsDataURL(file); }); // la página no deja «blob:» en imágenes: se pasa por data:
            src = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('img')); img.src = url; }); w = src.naturalWidth; h = src.naturalHeight;
        }
        if (!w || !h) throw new Error('img');
        const toBlob = async (side, q) => {
            const scale = Math.min(1, side / Math.max(w, h));
            const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
            return new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', q); });
        };
        let blob = await toBlob(SIDE, 0.82);
        if (blob && blob.size > IMG_MAX) blob = await toBlob(1200, 0.6);
        if (src.close) src.close();
        if (!blob) throw new Error('img');
        return blob;
    }
    const readBuf = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => reject(new Error('read')); fr.readAsArrayBuffer(blob); });
    const readDataUrl = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result)); fr.onerror = () => reject(new Error('read')); fr.readAsDataURL(blob); });
    const readText = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result || '')); fr.onerror = () => reject(new Error('read')); fr.readAsText(blob, 'UTF-8'); });

    // un archivo elegido → { blob, mime, size, kind: 'pdf'|'image'|'xml' } listo para subir, o { error } (texto ya en el idioma de la persona)
    async function prepare(file, slot, onStage) {
        const t = typeOf(file);
        if (slot === 'xml') { if (t !== 'xml') return { error: T('dc_e_type_xml') }; if (file.size > XML_MAX) return { error: T('dc_e_big_xml', { size: fmtSize(file.size) }) }; return { blob: file, mime: 'application/xml', size: file.size, kind: 'xml' }; }
        if (slot === 'pdf') { if (t !== 'pdf') return { error: T('dc_e_type_pdf') }; if (file.size > PDF_MAX) return { error: T('dc_e_big_pdf', { size: fmtSize(file.size) }) }; return { blob: file, mime: 'application/pdf', size: file.size, kind: 'pdf' }; }
        if (t === 'pdf' && slot !== 'photo') { if (file.size > PDF_MAX) return { error: T('dc_e_big_pdf', { size: fmtSize(file.size) }) }; return { blob: file, mime: 'application/pdf', size: file.size, kind: 'pdf' }; }
        if (t !== 'image') return { error: T(slot === 'photo' ? 'dc_e_type' : 'dc_e_type') };
        try {
            if (onStage) onStage('reduce');
            const blob = await shrink(file);
            if (blob.size > IMG_MAX) return { error: T('dc_e_big_img', { size: fmtSize(blob.size) }) };
            return { blob, mime: 'image/jpeg', size: blob.size, kind: 'image' };
        } catch { return { error: T('dc_e_read') }; }
    }
    function pickFile(accept, capture, done) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = accept; el.hidden = true; if (capture) el.setAttribute('capture', capture);
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) done(file); });
        document.body.appendChild(el); el.click();
    }
    const acceptFor = (slot, how) => (slot === 'xml' ? '.xml,text/xml,application/xml' : slot === 'pdf' ? '.pdf,application/pdf' : how === 'file' && slot !== 'photo' ? 'application/pdf,image/*' : 'image/*');

    // ---- leer y refrescar ----
    // «firma» de lo que el gasto dice que tiene: si cambia (se subió el XML por otro lado, se quitó la factura…), la lista se vuelve a leer
    const sigOf = (e) => { const d = (e && e.docs) || {}; return [d.ticketBuy ? 1 : 0, d.ticketPay ? 1 : 0, d.pdf ? 1 : 0, d.xml ? 1 : 0, d.photos || 0].join(''); };
    async function loadList(id, force) {
        if (!force && Dc.list && Dc.list.id === id) return;
        if (Dc.list && Dc.list.id !== id) Dc.thumbs.clear();
        const cur0 = cur(); const sig = cur0 && cur0.id === id ? sigOf(cur0) : '';
        Dc.list = { id, sig, docs: Dc.list && Dc.list.id === id ? Dc.list.docs : [], loading: true, error: '' };
        const prev = Dc.list && Dc.list.id === id ? Dc.list.docs : [];
        try {
            const out = await H.api('GET', `/inv/expenses/${encodeURIComponent(id)}/docs`); if (!Dc.list || Dc.list.id !== id) return;
            const docs = out.docs || [];
            // un documento que se REEMPLAZÓ (mismo lugar, otro archivo) ya no debe verse con su miniatura vieja
            for (const d of docs) { const o = prev.find((x) => x.kind === d.kind && x.number === d.number); if (o && (o.size !== d.size || o.createdAt !== d.createdAt)) Dc.thumbs.delete(`${id}/${d.kind}/${d.number}`); }
            Dc.list = { id, sig, docs, loading: false, error: '' };
            refreshViewer(id);
        } catch (e) {
            if (!Dc.list || Dc.list.id !== id) return;
            if (bad(e, true)) return;
            Dc.list = { id, sig, docs: Dc.list.docs, loading: false, error: err(e) };
        }
        if (I.page === 'detail' || Dc.viewer) bg();
    }
    // si el visor está abierto sobre este gasto, que muestre lo que hay AHORA (reemplazar una foto, quitar otra…)
    function refreshViewer(id) {
        const v = Dc.viewer; if (!v || v.id !== id || !Dc.list || Dc.list.id !== id) return;
        const cur1 = v.items[v.idx]; const docs = Dc.list.docs.filter((x) => x.kind === cur1.kind).sort((a, b) => a.number - b.number);
        if (!docs.length) { closeViewer(); return; }
        const same = v.items.length === docs.length && v.items.every((x, i) => x.number === docs[i].number && x.size === docs[i].size && x.createdAt === docs[i].createdAt);
        if (same) return;
        v.items = docs; v.idx = Math.max(0, docs.findIndex((x) => x.number === cur1.number)); viewerLoad();
    }
    async function loadSpace(force) {
        if (Dc.spaceLoading || (Dc.space && !force)) return;
        Dc.spaceLoading = true; Dc.spaceErr = false;
        try { Dc.space = await H.api('GET', '/inv/space'); } catch (e) { Dc.spaceErr = true; if (bad(e, true)) { Dc.spaceLoading = false; return; } }
        Dc.spaceLoading = false; bg();
    }
    const spaceNow = () => { const lim = I.status && I.status.limits ? I.status.limits : {}; const sp = Dc.space; return { used: Math.max(0, sp ? sp.used : (lim.storageUsed || 0)), max: sp ? sp.max : (lim.storageMax || SPACE_MAX_DEFAULT) }; };
    const spaceFull = () => { const s = spaceNow(); return s.used >= s.max; };
    function touched() { Dc.space = null; Dc.spaceErr = false; if (I.status && I.status.limits) I.status.limits.docUsed = true; }
    const noticeOn = () => !I.status || !I.status.limits || I.status.limits.docNotice !== false;

    // ---- subir un documento (con barra de avance) ----
    const keyOf = (id, kind, n) => `${id}:${kind}:${n}`;
    // lo que se está subiendo (o falló) de un tipo de documento de un gasto: [clave, estado] o null
    const busyFor = (id, slot) => { const pre = `${id}:${slot}:`; const k = Object.keys(Dc.busy).find((x) => x.startsWith(pre)); return k ? [k, Dc.busy[k]] : null; };
    const setBusy = (key, v) => { if (v) Dc.busy[key] = v; else delete Dc.busy[key]; };
    function progress(key, pct) {
        const b = Dc.busy[key]; if (!b) return; b.pct = pct;
        const bar = document.querySelector(`[data-dc-prog="${key}"]`); if (bar) { const fill = bar.querySelector('i'); if (fill) fill.style.width = `${pct}%`; const txt = bar.querySelector('span'); if (txt) txt.textContent = T('dc_uploading', { p: pct }); bar.setAttribute('aria-valuenow', String(pct)); }
    }
    // guarda lo preparado y lo manda; si se cae la red, se queda en el teléfono (pendiente)
    async function sendDoc(id, slot, number, prepared, quiet) {
        const key = keyOf(id, slot, number || 'new');
        const old = busyFor(id, slot); if (old && old[1].err) delete Dc.busy[old[0]]; // un error viejo de este tipo de documento ya no cuenta
        setBusy(key, { pct: 0, stage: 'up', slot });
        if (!quiet) H.render();
        let promise;
        try {
            promise = H.upload('PUT', docUrl(id, slot, number || 'new'), prepared.blob, 'application/octet-stream', (p) => progress(key, p));
            Dc.busy[key].abort = () => { if (promise && promise.abort) promise.abort(); };
            const out = await promise;
            setBusy(key, null);
            if (I.detail && I.detail.id === id && out.expense) I.detail.expense = out.expense;
            touched(); await loadList(id, true); reloadData(true);
            H.toast(T('dc_saved')); H.render(); return true;
        } catch (e) {
            setBusy(key, null);
            if (e && e.code === 'ABORT') { H.render(); return false; }
            if (e && e.code === 'OFFLINE') {
                const buf = await readBuf(prepared.blob); const r = await pendPut({ expenseId: id, uid: '', kind: slot, number: Number(number) || 0, mime: prepared.mime }, buf);
                Dc.busy[key] = { err: T(r === 'ok' ? 'dc_e_kept' : r === 'cap' ? 'dc_e_pend_cap' : 'dc_e_idb'), kept: r === 'ok', slot };
                H.render(); return false;
            }
            if (bad(e, true)) return false;
            Dc.busy[key] = { err: err(e), slot }; H.render(); return false;
        }
    }
    // el XML pasa por su revisión de siempre (PUT …/invoice): aquí solo se manda lo elegido en el formulario de captura
    async function sendXml(id, xmlText) {
        try { const out = await H.api('PUT', `/inv/expenses/${encodeURIComponent(id)}/invoice`, { xml: xmlText }); if (I.detail && I.detail.id === id && out.expense) I.detail.expense = out.expense; H.toast(T('dc_xml_ok')); return true; } catch (e) {
            if (e && e.code === 'INVOICE_PROBLEM') { H.toast(T('dc_xml_problem')); return false; }
            if (!bad(e, true)) H.toast(err(e)); return false;
        }
    }

    // ---- elegir y subir desde el detalle ----
    async function pickAndSend(id, slot, number, how) {
        if (offline()) { H.toast(T('dc_e_off_now')); return; }
        pickFile(acceptFor(slot, how), how === 'camera' ? 'environment' : '', async (file) => {
            const key = keyOf(id, slot, number || 'new');
            setBusy(key, { stage: 'reduce', slot }); H.render();
            const prepared = await prepare(file, slot, () => {});
            if (prepared.error) { setBusy(key, { err: prepared.error, slot }); H.render(); return; }
            await sendDoc(id, slot, number || 'new', prepared);
        });
    }
    const startAdd = (id, slot, number) => {
        if (spaceFull()) { H.toast(T('i_e_STORAGE_FULL')); return; }
        if (slot === 'xml') { deps.openUpload(); return; }
        if (slot === 'pdf') { pickAndSend(id, 'pdf', 1, 'file'); return; }
        Dc.sheet = { id, slot, number: number || (slot === 'photo' ? 'new' : 1), form: null }; S.modal = { type: 'inv-doc-sheet' }; H.render();
    };

    // ---- el borrado ----
    async function removeDoc(id, slot, number) {
        S.modal = null;
        try {
            const out = await H.api('DELETE', docUrl(id, slot, slot === 'photo' ? number : 1));
            if (I.detail && I.detail.id === id && out.expense) I.detail.expense = out.expense;
            Dc.thumbs.delete(`${id}/${slot}/${number}`); touched(); H.toast(T('dc_deleted'));
            if (Dc.viewer) closeViewer();
            await loadList(id, true); reloadData(true); H.render();
        } catch (e) { if (!bad(e)) H.render(); }
    }
    // el servidor pone el nombre del archivo (Content-Disposition): jamás el que traía la persona
    async function saveFile(id, slot, number) {
        try {
            const res = await H.rawGet(docUrl(id, slot, slot === 'photo' ? number : 1));
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const m = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '');
            saveBlob(await res.blob(), m ? m[1].replace(/[^\w.-]/g, '_') : `gasto-${id}-${slot}`);
        } catch (e) { bad(e); }
    }

    // ---- ver una foto a pantalla completa ----
    // retry = el visor sí vuelve a intentar lo que falló; la cuadrícula NO (un fallo se recuerda: si no, repintar volvería a pedirlo sin parar)
    async function thumbOf(id, slot, number, retry) {
        const key = `${id}/${slot}/${number}`;
        if (Dc.thumbs.has(key) && !(retry && Dc.thumbs.get(key) === '')) return Dc.thumbs.get(key);
        try {
            const res = await H.rawGet(docUrl(id, slot, number)); if (!res.ok) throw new Error('dl');
            const blob = await res.blob(); const url = /^image\//.test(blob.type) ? await readDataUrl(blob) : '';
            Dc.thumbs.set(key, url); return url;
        } catch { Dc.thumbs.set(key, ''); return ''; }
    }
    let thumbQueue = 0;
    async function loadThumbs(id, docs) {
        for (const d of docs) {
            if (!d.mime || !/^image\//.test(d.mime)) continue;
            const key = `${id}/${d.kind}/${d.number}`; if (Dc.thumbs.has(key)) continue;
            if (thumbQueue >= 3) return; thumbQueue += 1;
            thumbOf(id, d.kind, d.number).then(() => { thumbQueue -= 1; if (I.page === 'detail' && !Dc.viewer && I.detail && I.detail.id === id) bg(); });
        }
    }
    async function openViewer(id, slot, number) {
        const docs = (Dc.list && Dc.list.id === id ? Dc.list.docs : []);
        const d = docs.find((x) => x.kind === slot && x.number === Number(number));
        if (!d) return;
        if (!/^image\//.test(d.mime || '') && !isPdf(d)) { await saveFile(id, slot, number); return; } // el XML se descarga; las fotos y los PDF se ven aquí (2026-12-23: el PDF ya no se descarga)
        const items = slot === 'photo' ? docs.filter((x) => x.kind === 'photo').sort((a, b) => a.number - b.number) : [d];
        Dc.viewer = { id, items, idx: Math.max(0, items.findIndex((x) => x.number === d.number && x.kind === d.kind)), src: '', blob: null, loading: true, zoom: false, error: '' };
        H.render(); window.scrollTo(0, 0); await viewerLoad();
    }
    function closeViewer() { freePdf(); Dc.viewer = null; }
    async function viewerLoad() {
        const v = Dc.viewer; if (!v) return; const it = v.items[v.idx]; v.loading = true; v.error = ''; v.src = ''; v.blob = null; freePdf();
        if (isPdf(it)) { // PDF: se baja con la sesión de la persona (nunca con una liga abierta) y se muestra desde una dirección blob: temporal
            let blob = null;
            try { const res = await H.rawGet(docUrl(v.id, it.kind, it.kind === 'photo' ? it.number : 1)); if (!res.ok) throw new Error('dl'); blob = new Blob([await res.blob()], { type: 'application/pdf' }); } catch { blob = null; }
            if (Dc.viewer !== v || v.items[v.idx] !== it) return;
            v.loading = false; v.blob = blob; if (blob) { pdfUrl = URL.createObjectURL(blob); v.src = pdfUrl; v.error = ''; } else v.error = T('dc_v_err');
            H.render(); return;
        }
        const url = await thumbOf(v.id, it.kind, it.number, true);
        if (Dc.viewer !== v) return;
        v.loading = false; v.src = url; v.error = url ? '' : T('dc_v_err'); H.render();
    }
    function viewerStep(d) { const v = Dc.viewer; if (!v) return; const n = v.items.length; v.idx = (v.idx + d + n) % n; v.zoom = false; H.render(); viewerLoad(); }
    // deslizar de lado para pasar a la otra foto
    let tx0 = null;
    document.addEventListener('touchstart', (ev) => { const t = ev.target; tx0 = Dc.viewer && t && t.closest && t.closest('#dc-viewer') && ev.touches.length === 1 ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
    document.addEventListener('touchend', (ev) => { if (!tx0 || !Dc.viewer || Dc.viewer.zoom) { tx0 = null; return; } const t = ev.changedTouches[0]; const dx = t.clientX - tx0.x; const dy = t.clientY - tx0.y; tx0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Dc.viewer.items.length > 1) viewerStep(dx < 0 ? 1 : -1); }, { passive: true });

    // ---- pantallas ----
    const present = (docs, slot) => docs.filter((d) => d.kind === slot);
    // la tarjeta «Documentos» del detalle del gasto
    function detailCard(e) {
        if (!e) return '';
        if (!Dc.list || Dc.list.id !== e.id) loadList(e.id);
        else if (!Dc.list.loading && !Dc.list.error && Dc.list.sig !== sigOf(e)) loadList(e.id, true);
        const list = Dc.list && Dc.list.id === e.id ? Dc.list : { docs: [], loading: true, error: '' };
        const docs = list.docs; const sp = spaceNow(); const full = spaceFull();
        if (Dc.space === null && !Dc.spaceLoading && !Dc.spaceErr) loadSpace();
        if (!list.loading) loadThumbs(e.id, present(docs, 'photo'));
        const have = SLOTS.filter((s) => present(docs, s).length).length;
        const pendBy = (slot, n) => Dc.pend.items.find((p) => p.expenseId === e.id && p.kind === slot && (slot !== 'photo' || !n || p.number === n || p.number === 0));
        const busyHtml = (key, b) => (b.stage === 'reduce' ? `<span class="dc-state" role="status">${esc(T('dc_reducing'))}</span>`
            : b.err ? `<span class="dc-err" role="alert">${ic('warn')} ${esc(b.err)}</span>`
            : `<span class="dc-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(b.pct || 0)}" data-dc-prog="${esc(key)}"><i style="width:${Number(b.pct) || 0}%"></i><span>${esc(T('dc_uploading', { p: b.pct || 0 }))}</span></span>`);
        const row = (slot) => {
            const mine = present(docs, slot); const d = mine[0]; const bf = busyFor(e.id, slot); const key = bf ? bf[0] : ''; const b = bf ? bf[1] : null;
            const head = `<span class="dc-ico ${d ? 'on' : ''}">${ic(SLOT_ICON[slot])}</span>`;
            if (slot === 'photo') return photosRow(e, mine, bf, pendBy('photo'), full);
            let meta; let acts = '';
            if (b && b.stage === 'reduce') meta = busyHtml(key, b);
            else if (b && !b.err) { meta = busyHtml(key, b); acts = `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-cancel" data-id="${esc(e.id)}" data-value="${slot}">${esc(T('dc_cancel'))}</button>`; } else if (b && b.err) { meta = busyHtml(key, b); acts = b.kept ? `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-retry-all">${esc(T('dc_retry'))}</button>` : `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-add" data-id="${esc(e.id)}" data-value="${slot}">${esc(T('dc_pick_other'))}</button>`; } else if (d) {
                meta = `<span class="mi-muted">${esc(fmtSize(d.size))} · ${esc(stamp(d.createdAt))}</span>${slot === 'xml' ? `<span class="dc-ok">${ic('check')} ${esc(T('dc_xml_reviewed'))}</span>` : ''}`;
                acts = `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-view" data-id="${esc(e.id)}" data-value="${slot}" data-n="1">${esc(T('dc_view'))}</button><button type="button" class="mi-btn small ghost dc-b dc-dots" data-act="inv-doc-more" data-id="${esc(e.id)}" data-value="${slot}" data-n="1" aria-label="${esc(T('dc_more'))}">${ic('dots')}</button>`;
            } else if (pendBy(slot)) { meta = `<span class="dc-pendtag">${ic('info')} ${esc(T('dc_pend'))}</span><span class="mi-muted">${esc(T('dc_pend_phone'))}</span>`; acts = `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-retry-all">${esc(T('dc_retry'))}</button>`; } else if (slot === 'xml') {
                const open = ['to_request', 'requested', 'problem'].includes(e.status);
                meta = `<span class="mi-muted">${esc(T(full ? 'dc_xml_full' : open ? 'dc_xml_empty' : 'dc_xml_closed'))}</span>`;
                acts = open && !full ? `<button type="button" class="mi-btn small dc-b" data-act="inv-doc-xml">${esc(T('dc_xml_up'))}</button>` : '';
            } else { meta = `<span class="mi-muted">${esc(T(`dc_h_${slot}`))}</span>`; acts = full ? '' : `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-add" data-id="${esc(e.id)}" data-value="${slot}">${esc(T('dc_add'))}</button>`; }
            return `<div class="dc-slot">${head}<div class="dc-body"><b>${esc(kindName(slot))}</b>${meta}</div><div class="dc-acts">${acts}</div></div>`;
        };
        const banner = full ? `<div class="dc-banner full" role="alert">${ic('warn')}<div><b>${esc(T('dc_full_title'))}</b><span>${esc(T('dc_full_body', { used: fmtSize(sp.used), max: fmtSize(sp.max) }))}</span><div class="dc-bacts"><button type="button" class="mi-btn small" data-act="inv-download" data-value="zip">${esc(T('dc_full_dl'))}</button><button type="button" class="mi-btn small ghost" data-act="inv-doc-space">${esc(T('dc_full_see'))}</button></div></div></div>` : '';
        return `<section class="mi-card dc-card" id="mi-inv-docs"><div class="dc-head"><h2>${esc(T('dc_title'))}</h2><span class="mi-muted">${esc(T('dc_count', { n: have }))} · ${esc(T('dc_optional'))}</span></div>${banner}
            ${list.error ? `<p class="mi-err" role="alert">${esc(list.error)}</p>` : ''}${list.loading && !docs.length ? `<p class="mi-muted" role="status">${esc(T('loading'))}</p>` : ''}
            ${SLOTS.map(row).join('')}
            <button type="button" class="dc-link" data-act="inv-doc-space">${ic('lock')} ${esc(T('dc_space_link', { used: fmtSize(sp.used), max: fmtSize(sp.max) }))}</button></section>`;
    }
    function photosRow(e, photos, bf, pend, full) {
        const b = bf ? bf[1] : null;
        const n = photos.length; const maxed = n >= PHOTO_MAX;
        const tiles = photos.sort((x, y) => x.number - y.number).map((p) => {
            const key = `${e.id}/photo/${p.number}`; const src = Dc.thumbs.get(key);
            return `<button type="button" class="dc-ph" data-act="inv-doc-view" data-id="${esc(e.id)}" data-value="photo" data-n="${esc(p.number)}" aria-label="${esc(T('dc_photo_n', { n: p.number }))}">${src ? `<img src="${esc(src)}" alt="${esc(T('dc_ph_alt', { n: p.number }))}">` : ic('image')}<span class="dc-num">${esc(p.number)}</span></button>`;
        }).join('');
        const addKey = bf ? bf[0] : keyOf(e.id, 'photo', 'new'); const busy = b ? `<div class="dc-phbusy">${b.stage === 'reduce' ? `<span class="dc-state" role="status">${esc(T('dc_reducing'))}</span>` : b.err ? `<span class="dc-err" role="alert">${ic('warn')} ${esc(b.err)}</span>` : `<span class="dc-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(b.pct || 0)}" data-dc-prog="${esc(addKey)}"><i style="width:${Number(b.pct) || 0}%"></i><span>${esc(T('dc_uploading', { p: b.pct || 0 }))}</span></span>`}</div>` : '';
        const add = !maxed && !full && !(b && !b.err) ? `<button type="button" class="dc-ph add" data-act="inv-doc-add" data-id="${esc(e.id)}" data-value="photo"><span>${esc(T('dc_ph_add'))}</span></button>` : '';
        return `<div class="dc-slot ph"><span class="dc-ico ${n ? 'on' : ''}">${ic('camera')}</span><div class="dc-body"><b>${esc(kindName('photo'))} <span class="mi-muted">${esc(T('dc_ph_count', { n }))}</span></b>${n ? '' : `<span class="mi-muted">${esc(T('dc_h_photo'))}</span>`}
            <div class="dc-phgrid">${tiles}${add}</div>${busy}${maxed ? `<span class="mi-muted">${esc(T('dc_ph_max'))}</span>` : ''}${pend ? `<span class="dc-pendtag">${ic('info')} ${esc(T('dc_pend'))}</span>` : ''}</div></div>`;
    }
    // ---- el formulario de captura: sección «Documentos» (opcional) ----
    const fdocs = (f) => { if (!f.docs) f.docs = { open: false, items: {}, photos: [], err: '', busy: false }; return f.docs; };
    function formBlock(f) {
        if (!f || f.id) return '';
        const d = fdocs(f); const n = Object.keys(d.items).length + d.photos.length;
        if (!d.open && !n) return `<section class="dc-form"><button type="button" class="mi-btn ghost block" data-act="inv-doc-fopen">${esc(T('dc_f_open'))}</button></section>`;
        const tile = (slot) => {
            const it = d.items[slot];
            if (slot === 'photo') {
                return `<div class="dc-slot ph"><span class="dc-ico ${d.photos.length ? 'on' : ''}">${ic('camera')}</span><div class="dc-body"><b>${esc(kindName('photo'))} <span class="mi-muted">${esc(T('dc_ph_count', { n: d.photos.length }))}</span></b>
                    <div class="dc-phgrid">${d.photos.map((p, i) => `<span class="dc-ph on" aria-label="${esc(T('dc_photo_n', { n: i + 1 }))}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="${esc(T('dc_ph_alt', { n: i + 1 }))}">` : ic('image')}<span class="dc-num">${i + 1}</span><button type="button" class="dc-x" data-act="inv-doc-fclear" data-value="photo" data-n="${i}" aria-label="${esc(T('dc_remove'))}">×</button></span>`).join('')}${d.photos.length < PHOTO_MAX ? `<button type="button" class="dc-ph add" data-act="inv-doc-fadd" data-value="photo"><span>${esc(T('dc_ph_add'))}</span></button>` : ''}</div></div></div>`;
            }
            const hint = slot === 'xml' ? T(offline() ? 'dc_f_xml_off' : 'dc_f_xml_none') : T(`dc_h_${slot}`);
            return `<div class="dc-slot"><span class="dc-ico ${it ? 'on' : ''}">${ic(SLOT_ICON[slot])}</span><div class="dc-body"><b>${esc(kindName(slot))}</b>${it ? `<span class="dc-ok">${ic('check')} ${esc(T('dc_ready'))} · ${esc(fmtSize(it.size))}</span>` : `<span class="mi-muted">${esc(hint)}</span>`}</div>
                <div class="dc-acts">${it ? `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-fclear" data-value="${slot}">${esc(T('dc_remove'))}</button>` : (slot === 'xml' && offline() ? '' : `<button type="button" class="mi-btn small ghost dc-b" data-act="inv-doc-fadd" data-value="${slot}">${esc(T('dc_add'))}</button>`)}</div></div>`;
        };
        return `<section class="dc-form"><div class="dc-head"><h3>${esc(T('dc_title'))}</h3><span class="mi-muted">${esc(T('dc_optional'))}</span></div>${SLOTS.map(tile).join('')}
            ${d.err ? `<p class="mi-err" role="alert">${esc(d.err)}</p>` : ''}${d.busy ? `<p class="mi-muted" role="status">${esc(T('dc_reducing'))}</p>` : ''}<p class="mi-muted dc-note">${esc(T(offline() ? 'dc_f_offline' : 'dc_f_note'))}</p></section>`;
    }
    async function formAdd(slot, how) {
        const f = I.form; if (!f) return; const d = fdocs(f);
        if (slot === 'photo' && d.photos.length >= PHOTO_MAX) { d.err = T('dc_ph_max'); H.render(); return; }
        pickFile(acceptFor(slot, how), how === 'camera' ? 'environment' : '', async (file) => {
            d.err = ''; d.busy = true; H.render();
            const prepared = await prepare(file, slot, () => {});
            d.busy = false;
            if (prepared.error) { d.err = prepared.error; H.render(); return; }
            let thumb = ''; if (prepared.kind === 'image') { try { thumb = await readDataUrl(prepared.blob); } catch { thumb = ''; } }
            if (slot === 'xml') { try { prepared.text = await readText(prepared.blob); } catch { d.err = T('dc_e_read'); H.render(); return; } }
            if (slot === 'photo') d.photos.push({ ...prepared, thumb }); else d.items[slot] = { ...prepared, thumb };
            H.render();
        });
    }
    // lo elegido en el formulario antes de guardar: ¿hay algo que subir?
    const formHas = (f) => !!(f && f.docs && (Object.keys(f.docs.items).length || f.docs.photos.length));
    // el gasto ya existe: se suben los documentos de a uno y el detalle muestra cada avance (si algo falla, el gasto ya quedó guardado)
    function carry(f, expense, backTo) {
        if (!formHas(f)) return false;
        const d = f.docs; const jobs = [];
        Object.keys(d.items).forEach((slot) => { if (slot !== 'xml') jobs.push({ slot, number: 1, p: d.items[slot] }); });
        d.photos.forEach((p) => jobs.push({ slot: 'photo', number: 0, p }));
        const xml = d.items.xml && d.items.xml.text ? d.items.xml.text : '';
        (async () => {
            await openDetail(expense.id, backTo || '');
            for (const j of jobs) await sendDoc(expense.id, j.slot, j.number || 'new', j.p, true); // si la red se cae a medias, cada uno se guarda en este teléfono (sendDoc) y sube solo después
            if (xml) { await sendXml(expense.id, xml); await loadDetail(); reloadData(true); }
            H.render();
        })();
        return true;
    }
    // un gasto de la cola se descartó: sus documentos guardados en este teléfono ya no tienen a dónde ir
    async function dropUids(uids) {
        if (!uids || !uids.length) return;
        try { const all = await pendAll(); await tx('readwrite', (st) => { all.filter((r) => r.expenseId === 0 && uids.includes(r.uid)).forEach((r) => st.delete(r.id)); }); } catch { /* nada que borrar */ }
        pendRefresh();
    }
    // sin conexión: el gasto va a la cola de siempre; los documentos se guardan en este teléfono bajo el id del gasto (uid) y se suben al llegar el gasto
    async function keepForQueue(f) {
        if (!formHas(f)) return;
        const d = f.docs; let xmlLost = false; let failed = '';
        const list = [];
        Object.keys(d.items).forEach((slot) => { if (slot === 'xml') xmlLost = true; else list.push({ slot, number: 1, p: d.items[slot] }); });
        d.photos.forEach((p) => list.push({ slot: 'photo', number: 0, p }));
        for (const j of list) { const r = await pendPut({ expenseId: 0, uid: f.uid, kind: j.slot, number: j.number, mime: j.p.mime }, await readBuf(j.p.blob)); if (r !== 'ok') failed = r; }
        if (xmlLost) H.toast(T('dc_f_xml_off'));
        if (failed) H.toast(T(failed === 'cap' ? 'dc_e_pend_cap' : 'dc_e_idb'));
    }
    // el gasto de la cola ya llegó al servidor: sus documentos esperando pasan a subirse
    async function afterSynced(uid, expenseId) {
        try {
            const all = await pendAll(); const mine = all.filter((r) => r.uid === uid && r.expenseId === 0);
            if (!mine.length) return;
            await tx('readwrite', (s) => { mine.forEach((r) => s.put({ ...r, expenseId })); });
            await pendRefresh(); flush();
        } catch { /* quedan en el teléfono; se reintentan solos */ }
    }
    // sube lo que espera en este teléfono (ya reducido). Se detiene si no hay red.
    async function flush() {
        if (Dc.flushing || offline() || !S.token) return;
        Dc.flushing = true;
        try {
            const all = (await pendAll()).filter((r) => r.expenseId > 0).sort((a, b) => a.id - b.id);
            for (const r of all) {
                const key = keyOf(r.expenseId, r.kind, r.number || 'new');
                try {
                    setBusy(key, { pct: 0, stage: 'up', slot: r.kind }); bg();
                    const out = await H.upload('PUT', docUrl(r.expenseId, r.kind, r.number || 'new'), new Blob([r.buf], { type: 'application/octet-stream' }), 'application/octet-stream', (p) => progress(key, p));
                    setBusy(key, null); await pendDel(r.id);
                    if (I.detail && I.detail.id === r.expenseId && out.expense) I.detail.expense = out.expense;
                    if (Dc.list && Dc.list.id === r.expenseId) await loadList(r.expenseId, true);
                } catch (e) {
                    setBusy(key, null);
                    if (e && e.code === 'OFFLINE') break;
                    if (e && (e.code === 'RATE_LIMIT' || e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) break;
                    if (e && e.code === 'NOT_FOUND') { await pendDel(r.id); continue; } // el gasto ya no existe
                    if (e && ['DOC_BAD', 'DOC_TYPE', 'DOC_TOO_BIG', 'DOC_PHOTOS_MAX', 'DOC_NUMBER', 'DOC_KIND'].includes(e.code)) { await pendDel(r.id); H.toast(err(e)); continue; }
                    if (e && e.code === 'STORAGE_FULL') { H.toast(err(e)); break; }
                    break;
                }
            }
        } finally { Dc.flushing = false; await pendRefresh(); touched(); reloadData(true); }
    }
    window.addEventListener('online', () => { if (S.token) flush(); });

    // ---- la lista de «Mis gastos»: chips pequeños, con icono y palabra (nunca solo color) ----
    function chips(e) {
        const d = e.docs; if (!d) return '';
        const parts = [];
        if (d.ticketBuy) parts.push(['receipt', T('dc_s_ticket_buy')]);
        if (d.ticketPay) parts.push(['card', T('dc_s_ticket_pay')]);
        if (d.pdf) parts.push(['file', T('dc_s_pdf')]);
        if (d.xml) parts.push(['xml', T('dc_s_xml')]);
        if (d.photos) parts.push(['camera', photoWord(d.photos)]);
        const total = (d.ticketBuy ? 1 : 0) + (d.ticketPay ? 1 : 0) + (d.pdf ? 1 : 0) + (d.xml ? 1 : 0) + (d.photos || 0);
        // el aviso discreto (sugerencia mía): solo si la persona ya usa documentos, si lo tiene prendido, y nunca en gastos «sin factura» o ya facturados
        let miss = '';
        const uses = !!(I.status && I.status.limits && I.status.limits.docUsed);
        if (noticeOn() && uses && e.status !== 'no_invoice') {
            if (!total) miss = T('dc_none');
            else if (!d.xml && ['to_request', 'requested', 'problem'].includes(e.status)) miss = T('dc_miss');
        }
        if (!parts.length && !miss) return '';
        return `<span class="dc-chips">${parts.map(([i, t]) => `<span class="dc-chip">${ic(i)}${esc(t)}</span>`).join('')}${miss ? `<span class="dc-chip miss">${ic('info')}${esc(miss)}</span>` : ''}</span>`;
    }

    // ---- «Mi espacio» ----
    const ring = (pct, tone) => { const r = 48; const c = 2 * Math.PI * r; return `<svg class="dc-ring" viewBox="0 0 120 120" role="img" aria-label="${esc(T('dc_space_pct', { n: pct }))}"><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--mi-line)" stroke-width="12"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="${tone}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${((pct / 100) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/><text x="60" y="66" text-anchor="middle" font-size="24" font-weight="800" fill="currentColor">${pct} %</text></svg>`; };
    function spaceView() {
        const sp = Dc.space; if (!sp && !Dc.spaceLoading && !Dc.spaceErr) loadSpace();
        const used = sp ? sp.used : spaceNow().used; const max = sp ? sp.max : spaceNow().max;
        const pct = max ? Math.min(100, Math.floor((used / max) * 100)) : 0; const state = used >= max ? 'full' : pct >= 80 ? 'almost' : 'ok';
        const tone = state === 'full' ? 'var(--mi-bad)' : state === 'almost' ? 'var(--mi-warn)' : 'var(--mi-primary)';
        const word = T(state === 'full' ? 'dc_space_full' : state === 'almost' ? 'dc_space_almost' : 'dc_space_ok');
        const by = sp ? sp.by : null;
        const line = (k, label) => { const x = by ? by[k] : { count: 0, bytes: 0 }; return `<li><span>${esc(label)}</span><b>${esc(fmtSize(x.bytes))}</b><small>${esc(T(x.count === 1 ? 'dc_br_n_one' : 'dc_br_n', { n: x.count }))}</small></li>`; };
        const order = by ? ['photo', 'ticket', 'pdf', 'xml'].sort((a, b) => by[b].bytes - by[a].bytes) : ['photo', 'ticket', 'pdf', 'xml'];
        const labels = { photo: T('dc_br_photo'), ticket: T('dc_br_ticket'), pdf: T('dc_br_pdf'), xml: T('dc_br_xml') };
        const bar = [0, 25, 50, 75, 100].map((p) => `<i style="left:${p}%"></i>`).join('');
        return `<main class="mi-main"><div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="inv-doc-space-back">‹ ${esc(T(Dc.from && Dc.from.view !== 'inv' ? 'dc_space_back' : 'i_d_back'))}</button></div><h1>${esc(T('dc_space_title'))}</h1>
            <section class="mi-card dc-space"><div class="dc-ringrow">${ring(pct, tone)}<div><b class="dc-big">${esc(T('dc_space_of', { used: fmtSize(used), max: fmtSize(max) }))}</b><span class="dc-state ${state}">${state === 'ok' ? ic('check') : ic('warn')} ${esc(word)}</span></div></div>
                <div class="dc-bar" role="img" aria-label="${esc(T('dc_space_scale'))}"><span class="dc-fill ${state}" style="width:${pct}%"></span>${bar}</div><div class="dc-scale"><span>0</span><span>${esc(fmtSize(max / 4))}</span><span>${esc(fmtSize(max / 2))}</span><span>${esc(fmtSize((max * 3) / 4))}</span><span>${esc(fmtSize(max))}</span></div>
                <p class="mi-muted" style="margin:0">${esc(T('dc_space_hint'))}</p></section>
            <section class="mi-card"><h2>${esc(T('dc_br_title'))}</h2><ul class="dc-br">${order.map((k) => line(k, labels[k])).join('')}</ul></section>
            <section class="mi-card"><label class="dc-switch"><input type="checkbox" data-act="inv-doc-notice" ${noticeOn() ? 'checked' : ''}> <span>${esc(T('dc_notice_label'))}</span></label><span class="mi-muted">${esc(T('dc_notice_hint'))}</span></section>
            <section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="csv">${esc(T('i_dl_csv'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-download" data-value="zip">${esc(T('i_dl_zip'))}</button><button type="button" class="mi-btn danger block" data-act="inv-data-ask">${esc(T('i_del_data'))}</button></section></main>`;
    }
    // un renglón pequeño dentro de «Mis datos» (Yo): lo usado y un botón a la pantalla completa
    function dataBlock() {
        if (!Dc.space && !Dc.spaceLoading && !Dc.spaceErr) loadSpace();
        const s = spaceNow(); const pct = s.max ? Math.min(100, Math.floor((Math.max(0, s.used) / s.max) * 100)) : 0; const state = s.used >= s.max ? 'full' : pct >= 80 ? 'almost' : 'ok';
        return `<div class="dc-mini"><span class="dc-bar sm" role="img" aria-label="${esc(T('dc_space_pct', { n: pct }))}"><span class="dc-fill ${state}" style="width:${pct}%"></span></span><span class="mi-muted">${esc(T('dc_space_of', { used: fmtSize(Math.max(0, s.used)), max: fmtSize(s.max) }))}${state !== 'ok' ? ` · ${esc(T(state === 'full' ? 'dc_space_full' : 'dc_space_almost'))}` : ''}</span><button type="button" class="mi-btn ghost block" data-act="inv-doc-space">${esc(T('dc_full_see'))}</button></div>`;
    }
    // el visor a pantalla completa
    function viewerView() {
        const v = Dc.viewer; const it = v.items[v.idx]; const e = cur();
        const cap = it.kind === 'photo' ? T('dc_ph_of', { i: v.idx + 1, n: v.items.length }) : kindName(it.kind);
        const pdf = isPdf(it);
        const stage = v.loading ? `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('dc_v_loading'))}"></div></div>` : v.error ? `<p class="mi-err" role="alert">${esc(v.error)}</p>`
            : pdf ? (canEmbedPdf() ? `<iframe class="dc-pdf" src="${esc(v.src)}#view=FitH" title="${esc(T('dc_v_pdf_title'))}"></iframe>` : `<div class="dc-pdfcard">${ic('file')}<p>${esc(T('dc_v_nopdf'))}</p></div>`)
            : `<img src="${esc(v.src)}" alt="${esc(T('dc_v_alt'))}" class="dc-img">`;
        return `<main class="mi-main dc-vmain"><div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="inv-doc-viewer-back">‹ ${esc(T('dc_v_back'))}</button></div>
            <section class="mi-card dc-v" id="dc-viewer"><h2>${esc(cap)}</h2>${e ? `<p class="mi-muted" style="margin:0">${esc(e.merchant)} · ${esc(fmtSize(it.size))}</p>` : ''}
            <div class="dc-stage ${pdf ? 'pdf' : v.zoom ? 'zoom' : ''}">${stage}</div>${pdf && !v.loading && !v.error && canEmbedPdf() ? `<p class="mi-muted dc-pdfnote" style="margin:0">${esc(T('dc_v_pdf'))}</p>` : ''}
            ${v.items.length > 1 ? `<div class="dc-nav"><button type="button" class="mi-btn ghost" data-act="inv-doc-prev">‹ ${esc(T('dc_v_prev'))}</button><span class="dc-pager" aria-hidden="true">${v.items.map((_, i) => `<i class="${i === v.idx ? 'on' : ''}"></i>`).join('')}</span><button type="button" class="mi-btn ghost" data-act="inv-doc-next">${esc(T('dc_v_next'))} ›</button></div>` : ''}
            <div class="dc-vacts">${pdf ? `<button type="button" class="mi-btn" data-act="inv-doc-open" ${v.blob ? '' : 'disabled'}>${esc(T('dc_v_open'))}</button>` : `<button type="button" class="mi-btn ghost" data-act="inv-doc-zoom" aria-pressed="${v.zoom ? 'true' : 'false'}">${esc(T(v.zoom ? 'dc_v_unzoom' : 'dc_v_zoom'))}</button>`}<button type="button" class="mi-btn ghost" data-act="inv-doc-dl" data-id="${esc(v.id)}" data-value="${esc(it.kind)}" data-n="${esc(it.number)}">${esc(T('dc_download'))}</button><button type="button" class="mi-btn ghost" data-act="inv-doc-replace" data-id="${esc(v.id)}" data-value="${esc(it.kind)}" data-n="${esc(it.number)}">${esc(T('dc_replace'))}</button><button type="button" class="mi-btn danger" data-act="inv-doc-rm-ask" data-id="${esc(v.id)}" data-value="${esc(it.kind)}" data-n="${esc(it.number)}">${esc(T('dc_delete'))}</button></div></section></main>`;
    }
    // lo que espera en este teléfono (la tarjeta «Pendientes de subir»)
    function pendingBox() {
        if (!Dc.pend.n) return '';
        const size = fmtSize(Dc.pend.bytes);
        return `<section class="mi-card fin-pending dc-pending"><h3>${esc(T('dc_pend_title'))} <span class="dc-pendtag">${esc(T('dc_waiting'))}</span></h3><p class="mi-muted" style="margin:0">${esc(T(Dc.pend.n === 1 ? 'dc_pend_body_one' : 'dc_pend_body', { n: Dc.pend.n, size }))}</p><p class="mi-muted" style="margin:0">${esc(T('dc_pend_warn'))}</p>
            <button type="button" class="mi-btn small ghost" data-act="inv-doc-retry-all" ${offline() ? 'disabled' : ''}>${esc(T(offline() ? 'dc_pend_now_off' : 'dc_pend_now'))}</button></section>`;
    }
    const owns = () => !!(Dc.viewer && I.page === 'detail') || Dc.page === 'space';
    const view = () => (Dc.page === 'space' ? spaceView() : viewerView());
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const s = Dc.sheet;
        if (m.type === 'inv-doc-sheet' && s) {
            const opt = (how, icon, a, b) => `<button type="button" class="dc-opt" data-act="inv-doc-pick" data-value="${how}">${ic(icon)}<span><b>${esc(T(a))}</b><small>${esc(T(b))}</small></span></button>`;
            return shell(`<h2>${esc(T('dc_sheet_title'))}</h2><p class="mi-muted" style="margin:0"><b>${esc(kindName(s.slot))}</b></p><div class="dc-opts">${opt('camera', 'camera', 'dc_sh_camera', 'dc_sh_camera_s')}${opt('gallery', 'image', 'dc_sh_gallery', 'dc_sh_gallery_s')}${opt('file', 'file', 'dc_sh_file', 'dc_sh_file_s')}</div>
                <p class="mi-muted" style="margin:0">${esc(T('dc_sh_note'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="inv-doc-sheet-close">${esc(T('dc_cancel'))}</button></div>`);
        }
        if (m.type === 'inv-doc-more') {
            return shell(`<h2>${esc(T('dc_more_title', { name: nameOf(m.slot, m.n) }))}</h2><div class="dc-opts"><button type="button" class="dc-opt" data-act="inv-doc-dl" data-id="${esc(m.id)}" data-value="${esc(m.slot)}" data-n="${esc(m.n)}">${ic('download')}<span><b>${esc(T('dc_download'))}</b></span></button>
                ${m.slot === 'xml' ? '' : `<button type="button" class="dc-opt" data-act="inv-doc-replace" data-id="${esc(m.id)}" data-value="${esc(m.slot)}" data-n="${esc(m.n)}">${ic('file')}<span><b>${esc(T('dc_replace'))}</b></span></button><button type="button" class="dc-opt danger" data-act="inv-doc-rm-ask" data-id="${esc(m.id)}" data-value="${esc(m.slot)}" data-n="${esc(m.n)}">${ic('warn')}<span><b>${esc(T('dc_delete'))}</b></span></button>`}
                ${m.slot === 'xml' && cur() && cur().status === 'invoiced' ? `<button type="button" class="dc-opt danger" data-act="inv-rm-ask" data-id="${esc(m.id)}">${ic('warn')}<span><b>${esc(T('dc_xml_rm'))}</b></span></button>` : ''}</div><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('dc_close'))}</button></div>`);
        }
        if (m.type === 'inv-doc-del') {
            return shell(`<h2>${esc(T('dc_del_title', { name: nameOf(m.slot, m.n) }))}</h2><p class="mi-muted" style="margin:0">${esc(T('dc_del_body'))}</p><div class="dc-opts"><button type="button" class="mi-btn ghost block" data-act="inv-doc-dl" data-id="${esc(m.id)}" data-value="${esc(m.slot)}" data-n="${esc(m.n)}">${esc(T('dc_del_dl'))}</button></div>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('dc_cancel'))}</button><button type="button" class="mi-btn danger" data-act="inv-doc-rm-do" data-id="${esc(m.id)}" data-value="${esc(m.slot)}" data-n="${esc(m.n)}">${esc(T('dc_del_yes'))}</button></div>`);
        }
        return '';
    }
    // ---- toques ----
    async function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id) || (cur() ? cur().id : 0); const n = Number(el.dataset.n) || 0;
        switch (act) {
            case 'inv-doc-add': startAdd(id, v, v === 'photo' ? 'new' : 1); break;
            case 'inv-doc-xml': deps.openUpload(); break;
            case 'inv-doc-pick': { const s = Dc.sheet; S.modal = null; Dc.sheet = null; H.render(); if (!s) break; if (s.form) formAdd(s.slot, v); else pickAndSend(s.id, s.slot, s.slot === 'photo' ? s.number : 1, v); break; }
            case 'inv-doc-sheet-close': S.modal = null; Dc.sheet = null; H.render(); break;
            case 'inv-doc-view': await openViewer(id, v, n || 1); break;
            case 'inv-doc-more': S.modal = { type: 'inv-doc-more', id, slot: v, n: n || 1 }; H.render(); break;
            case 'inv-doc-dl': S.modal = S.modal && S.modal.type === 'inv-doc-del' ? null : S.modal; if (S.modal && S.modal.type === 'inv-doc-more') S.modal = null; H.render(); await saveFile(id, v, n || 1); break;
            case 'inv-doc-replace': S.modal = null; H.render(); if (v === 'photo') { Dc.sheet = { id, slot: 'photo', number: n, form: null }; S.modal = { type: 'inv-doc-sheet' }; H.render(); } else startAdd(id, v, 1); break;
            case 'inv-doc-rm-ask': S.modal = { type: 'inv-doc-del', id, slot: v, n: n || 1 }; H.render(); break;
            case 'inv-doc-rm-do': await removeDoc(id, v, n || 1); break;
            case 'inv-doc-retry': case 'inv-doc-retry-all': flush(); H.render(); break;
            case 'inv-doc-cancel': { const key = keyOf(id, v, v === 'photo' ? 'new' : 1); const b = Dc.busy[key]; if (b && b.abort) b.abort(); break; }
            case 'inv-doc-fopen': { const f = I.form; if (f) { fdocs(f).open = true; H.render(); } break; }
            case 'inv-doc-fadd': { const f = I.form; if (!f) break; fdocs(f); if (v === 'xml') formAdd('xml', 'file'); else if (v === 'pdf') formAdd('pdf', 'file'); else { Dc.sheet = { id: 0, slot: v, number: 'new', form: true }; S.modal = { type: 'inv-doc-sheet' }; H.render(); } break; }
            case 'inv-doc-fclear': { const f = I.form; if (!f || !f.docs) break; if (v === 'photo') f.docs.photos.splice(n, 1); else delete f.docs.items[v]; f.docs.err = ''; H.render(); break; }
            case 'inv-doc-space': Dc.from = { view: S.view, tab: S.tab, page: I.page }; Dc.page = 'space'; closeViewer(); S.view = 'inv'; Dc.space = null; H.render(); window.scrollTo(0, 0); loadSpace(true); break;
            case 'inv-doc-space-back': { Dc.page = ''; const fr = Dc.from || { view: 'inv', tab: S.tab, page: 'main' }; Dc.from = null; S.view = fr.view; if (fr.tab) S.tab = fr.tab; I.page = fr.page || 'main'; H.render(); window.scrollTo(0, 0); break; }
            case 'inv-doc-viewer-back': closeViewer(); H.render(); break;
            case 'inv-doc-open': { // el PDF en el visor propio del teléfono o del navegador (otra pestaña); su dirección se libera a los 10 minutos
                const v = Dc.viewer; if (!v || !v.blob) break;
                const url = URL.createObjectURL(v.blob); window.open(url, '_blank', 'noopener'); setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* ya liberada */ } }, 10 * 60 * 1000); break;
            }
            case 'inv-doc-prev': viewerStep(-1); break;
            case 'inv-doc-next': viewerStep(1); break;
            case 'inv-doc-zoom': if (Dc.viewer) { Dc.viewer.zoom = !Dc.viewer.zoom; H.render(); } break;
            case 'inv-doc-notice': {
                const on = !!el.checked;
                try { const out = await H.api('PUT', '/inv/docs-notice', { on }); if (I.status && I.status.limits) I.status.limits.docNotice = out.notice; H.toast(T(out.notice ? 'dc_notice_on' : 'dc_notice_off')); } catch (e) { bad(e); }
                H.render(); break;
            }
            default: break;
        }
    }
    // al salir del visor o de «Mi espacio» (un botón de la barra, volver al gasto…)
    function leave() { closeViewer(); Dc.sheet = null; Dc.page = ''; Dc.from = null; }
    function reset() { Dc.list = null; Dc.busy = {}; Dc.thumbs.clear(); Dc.space = null; closeViewer(); Dc.sheet = null; Dc.page = ''; Dc.from = null; }
    // al abrir Facturas o volver la red: se leen y se suben los pendientes de este teléfono
    function start() {
        (async () => {
            try { // documentos «huérfanos»: su gasto ya no está en la cola ni existe (por ejemplo se descartó antes de esta versión)
                const known = deps.queuedUids ? deps.queuedUids() : []; const all = await pendAll();
                const lost = all.filter((r) => r.expenseId === 0 && !known.includes(r.uid));
                if (lost.length) await tx('readwrite', (st) => { lost.forEach((r) => st.delete(r.id)); });
            } catch { /* sin IndexedDB */ }
            await pendRefresh(); if (Dc.pend.n) flush();
        })();
    }
    return { detailCard, formBlock, formHas, carry, keepForQueue, afterSynced, chips, dataBlock, pendingBox, owns, view, modal, click, leave, reset, purge, start, flush, pendCount: () => Dc.pend.n, dropUids, touched, spaceOpen: () => Dc.page === 'space' };
};
})();
