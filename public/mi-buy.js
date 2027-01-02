// ---------------------------------------------------------------------------
// «POR COMPRAR», paso 1 (Daniel, 2026-12-26), dentro de Finanzas personales en la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiBuy y mi-app.js lo arma.
//   · La LISTA: qué quieres comprar, más o menos cuánto, para cuándo y en qué entra; te dice si te cabe en tu presupuesto y qué de eso ofrecen tus aliados (se compara en el teléfono: el negocio no ve tu lista).
//   · «YA LO COMPRÉ»: ticket de compra, ticket de pago, factura (PDF), XML y foto. Se puede guardar con lo que se tenga. SGN lee los tickets y la factura en su propio servidor y llena el total, el lugar, la fecha,
//     la hora y cómo se pagó (de la tarjeta, solo los últimos 4); la persona revisa y confirma. Queda como gasto en «Movimientos».
// Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        by_title: 'Por comprar', by_add: 'Agregar', by_new: '¿Qué quieres comprar?', by_new_h: 'Nueva compra', by_edit_h: 'Editar', by_name_ph: 'Ej. llantas, despensa, lentes', by_amount: '¿Cuánto más o menos?', by_amount_opt: 'Puede ir vacío', by_when: '¿Para cuándo?', by_cat: '¿En qué entra?',
        by_w_week: 'Esta semana', by_w_month: 'Este mes', by_w_later: 'Después', by_cart: 'A Posibles compras', by_now: 'Comprar ya', by_mine: 'Mis compras', by_save_edit: 'Guardar cambios', by_saved_edit: 'Cambios guardados', by_docs_row: 'Documentos', by_docs_saved1: '1 documento guardado', by_docs_saved: '{n} documentos guardados', by_docs_none: 'Sin documentos todavía', by_docs_noinv: 'falta la factura', by_back_hist: 'Mi historial', by_goal_made: 'Meta creada: la ves en Mi perfil, en Metas.', by_offer_line: '{t} · {p}',
        by_g_late: 'Atrasadas', by_g_week: 'Esta semana', by_g_month: 'Este mes', by_g_later: 'Después', by_g_done: 'Ya compradas', by_more: 'Ver todas ({n})', by_less: 'Ver menos',
        by_offer1: '1 oferta de tus aliados', by_offers: '{n} ofertas de tus aliados', by_svc1: 'Un aliado lo ofrece', by_svcs: '{n} opciones de tus aliados',
        by_empty_h: 'Sin compras todavía', by_empty: 'Aquí salen tus compras y lo que les falte.',
        by_fit: 'Te cabe: en {cat} te quedan {v}', by_over: 'Te pasas por {v} en {cat}', by_already: 'En {cat} ya vas {v} arriba de tu tope', by_left: 'En {cat} te quedan {v}', by_nocap: 'No tienes tope en {cat}',
        by_bought: 'Comprar ya', by_bought_else: 'Lo compré en otro lado', by_allies: 'De tus aliados', by_allies_none: 'Tus aliados no tienen ofertas de esto por ahora.', by_allies_wait: 'Buscando en tus aliados…', by_private: 'Tus aliados no ven lo que anotas.', by_ask_svc: 'Pedir cita',
        by_edit: 'Editar', by_remove: 'Quitar', by_remove_ask: '¿Quitar «{n}» de tus posibles compras?', by_remove_yes: 'Sí, quitar', by_removed: 'Quitado', by_added: 'Guardado en Posibles compras',
        by_docs_h: 'Tu compra', by_docs_sub: 'Agrega lo que tengas. Puedes guardar aunque falte algo.',
        by_d_ticket_buy: 'Ticket de compra', by_d_ticket_pay: 'Ticket de pago', by_d_pdf: 'Factura (PDF)', by_d_xml: 'Factura (XML)', by_d_photo: 'Foto de la compra',
        by_have: 'Listo', by_missing: 'Falta', by_doc_add: 'Agregar {d}', by_doc_rm: 'Quitar {d}', by_read: 'Leer y llenar mi compra', by_manual: 'Llenarlo a mano', by_reading: 'Leyendo tu {d}…',
        by_read_note: 'Se lee en SGN; no se manda a otros servicios. Si falta la factura, te lo recordamos.', by_docs_off: 'Por ahora no se pueden guardar documentos. Tu compra sí se guarda.',
        by_rev_h: 'Esto leí. ¿Está bien?', by_rev_h_empty: 'Llena tu compra', by_rev_none: 'No pude leer los datos: escríbelos tú.', by_rev_some: 'Revisa: una foto se puede leer mal.',
        by_f_total: 'Total', by_f_merchant: '¿Dónde?', by_f_date: 'Fecha', by_f_time: 'Hora', by_f_acc: '¿Cómo pagaste?', by_f_last4: 'Últimos 4 de la tarjeta', by_f_item: '¿Qué compraste?',
        by_pay_total: 'En tu ticket de pago dice {v}', by_use_it: 'Usar ese', by_cur: 'La factura viene en {c}: escribe el total en pesos.', by_save_buy: 'Guardar compra', by_to_inv: 'Guardarla también en Facturas, para pedir su factura',
        by_dup_h: '¿Es la misma compra?', by_dup: 'Ya tenías un gasto de {v} en {cat} ese día.', by_dup_same: 'Sí, es ese: ponle estos documentos', by_dup_other: 'No, es otra compra',
        by_saved: 'Compra guardada', by_saved_inv: 'Compra guardada, también en Facturas', by_inv_rfc: 'Para guardarla en Facturas primero pon tu RFC.', by_inv_fail: 'La compra quedó; no se pudo pasar a Facturas.', by_doc_fail: 'La compra quedó, pero faltó subir: {d}',
        by_buy_acc: '{a} ····{n}', by_view: 'Ver', by_del_doc: 'Quitar', by_del_doc_ask: '¿Quitar {d}?', by_del_doc_yes: 'Sí, quitar', by_noinv: 'No voy a pedir factura', by_noinv_on: 'Sin factura (no te lo recordamos). Tocar para recordármelo', by_close: 'Cerrar', by_download: 'Descargar', by_open_pdf: 'Abrir PDF',
        by_todo_h: 'Por completar', by_todo_n: '{n} de {t}', by_todo_miss: 'Falta: {list}', by_todo_data: 'Faltan datos del ticket', by_todo_all: 'Ver todas ({n})', by_todo_back: 'Anotar', by_todo_docs: 'Evidencias', by_todo_have: '✓ Listo', by_todo_photo: '✓ La foto que pusiste', by_todo_nostate: 'No lo tengo', by_todo_no: 'No tengo', by_todo_undo: 'Sí lo tengo', by_todo_rm: 'Quitar', by_todo_none: 'No tengo nada más', by_todo_ticket: 'Datos del ticket', by_todo_places: 'De compras anteriores', by_todo_save: 'Guardar datos', by_todo_saved: 'Datos guardados', by_todo_done: 'Listo: ya está completo', by_todo_closed: 'Cerraste «{n}»', by_todo_reopen: 'Volver a abrir', by_todo_read: 'Leí estos datos de tu documento: revísalos y guarda.', by_todo_reading: 'Leyendo…', by_todo_up: 'Subiendo…', by_todo_prog: '{n} de {t} evidencias',
        by_s_ticket_buy: 'ticket', by_s_ticket_pay: 'pago', by_s_pdf: 'factura', by_s_xml: 'XML', by_s_photo: 'foto',
        m_buy_todo_open: 'Abre ese gasto para subir lo que le falta.', m_buy_todo_open_e: 'Anotaste la gasolina; en la tarde subes el ticket.',
        m_buy_todo_more: 'Muestra todos los pendientes o solo los últimos.', m_buy_todo_more_e: 'Para encontrar uno de la semana pasada.',
        m_buy_todo_back: 'Regresa a «Anotar».', m_buy_todo_back_e: 'Sin perder lo que ya subiste.',
        m_buy_todo_add: 'Sube esa evidencia: foto, PDF o XML según el renglón.', m_buy_todo_add_e: 'Tomas la foto del ticket de pago.',
        m_buy_todo_view: 'Abre lo que ya subiste.', m_buy_todo_view_e: 'Para revisar que se lea bien.',
        m_buy_todo_no: 'Di que esa evidencia no la tienes: ya no se te pide en este gasto.', m_buy_todo_no_e: 'En el mercado no dan factura: «No tengo».',
        m_buy_todo_undo: 'La vuelve a pedir.', m_buy_todo_undo_e: 'Siempre sí encontraste el ticket.',
        m_buy_todo_place: 'Usa el lugar de una compra anterior, sin escribirlo.', m_buy_todo_place_e: 'Pagaste en efectivo donde siempre: lo tocas.',
        m_buy_todo_save: 'Guarda el lugar, qué compraste y la hora de este gasto.', m_buy_todo_save_e: 'Sin ticket, escribes dónde fue.',
        m_buy_todo_none: 'Lo cierra como está y sale de «Por completar». El gasto se queda.', m_buy_todo_none_e: 'Ya no vas a conseguir nada más de esa compra.',
        m_buy_todo_reopen: 'Regresa a «Por completar» lo que acabas de cerrar.', m_buy_todo_reopen_e: 'Lo cerraste sin querer.',
        e_BUY_ITEM: 'Revisa «¿Qué compraste?» (hasta 80 letras).', e_LINK: 'Ese enlace no sirve: pega la dirección completa (https://…).',
        by_pend_h1: 'A una compra le falta la factura', by_pend_h: 'A {n} compras les falta la factura', by_ndocs1: '1 documento', by_ndocs: '{n} documentos', by_nodocs: 'sin documentos', by_offline: 'Sin internet: tus posibles compras se ven, pero para cambiarlas necesitas señal.', by_retry: 'Reintentar',
        m_buy_to_cart: 'La deja en Posibles compras para decidirla después. Todavía no cuenta como gasto.', m_buy_to_cart_e: 'Las llantas: las decides en la quincena.',
        m_buy_now: 'La compras ahora: pones tus comprobantes y el total, y queda como gasto.', m_buy_now_e: 'Ya estás en la caja.',
        m_buy_f_cart: 'Manda eso que escribiste a tu carrito, con un toque.', m_buy_f_cart_e: 'Escribes «leche» y la dejas para el súper.',
        m_buy_f_buy: 'Compras eso ahora: pones el total y queda como gasto.', m_buy_f_buy_e: 'Escribes «gasolina» estando en la estación.',
        m_buy_f_docs: 'Abre tus compras a las que les falta la factura.', m_buy_f_docs_e: 'Para subir las que te llegaron.',
        m_buy_open_cart: 'Abre tus posibles compras.', m_buy_open_cart_e: 'Para ver lo que tienes pendiente de comprar.',
        m_buy_docs_toggle: 'Muestra u oculta los documentos de esta compra.', m_buy_docs_toggle_e: 'Para ver el ticket.',
        m_buy_add: 'Anota una compra nueva: luego eliges si la guardas o si la compras ya.', m_buy_add_e: 'Anotas «llantas, más o menos 4,800, este mes».',
        m_buy_item: 'Abre esa compra: si te cabe en tu presupuesto, qué ofrecen tus aliados y «Comprar ya».', m_buy_item_e: 'Antes de ir a comprar, revisas si hay una oferta.',
        m_buy_open: 'Abre una compra ya hecha, con sus documentos.', m_buy_open_e: 'Para ver el ticket o subir la factura que te llegó después.',
        m_buy_when: 'Elige para cuándo lo quieres: así se ordenan tus posibles compras.', m_buy_when_e: 'Las llantas: este mes; los lentes: después.',
        m_buy_cat: 'Elige en qué entra: es la categoría de tu presupuesto.', m_buy_cat_e: 'Las llantas entran en Transporte.',
        m_buy_bought: 'Úsalo cuando lo compras: agregas tus documentos y queda como gasto.', m_buy_bought_e: 'Al salir de la tienda tomas la foto del ticket.',
        m_buy_edit: 'Cambia el nombre, el precio, la fecha o la categoría.', m_buy_edit_e: 'Ya sabes el precio real: lo corriges.',
        m_buy_del: 'Quita eso de posibles compras. No borra gastos.', m_buy_del_e: 'Ya no lo vas a comprar.',
        m_buy_doc_pick: 'Agrega ese documento: foto, PDF o XML según el renglón.', m_buy_doc_pick_e: 'Tomas la foto del ticket de compra.',
        m_buy_doc_clear: 'Quita ese archivo antes de guardar.', m_buy_doc_clear_e: 'La foto salió borrosa: la quitas y tomas otra.',
        m_buy_read: 'SGN lee tus tickets y tu factura y llena el total, el lugar, la fecha y cómo pagaste. Tú revisas antes de guardar.', m_buy_read_e: 'En vez de escribir todo, solo confirmas.',
        m_buy_manual: 'Escribes los datos tú, sin leer los documentos.', m_buy_manual_e: 'No te dieron ticket: lo escribes.',
        m_buy_acc: 'Di cómo pagaste. De la tarjeta solo se guardan los últimos 4 números.', m_buy_acc_e: 'Pagaste con débito terminación 1234.',
        m_buy_use_total: 'Usa el total que dice tu ticket de pago (puede incluir propina).', m_buy_use_total_e: 'En el restaurante pagaste más que la cuenta por la propina.',
        m_buy_same: 'Es el mismo gasto que ya tenías: solo se le ponen los documentos, sin duplicarlo.', m_buy_same_e: 'Lo anotaste rápido al pagar y ahora subes el ticket.',
        m_buy_other: 'Es otra compra: se guarda como un gasto nuevo.', m_buy_other_e: 'Compraste dos veces lo mismo el mismo día.',
        m_buy_doc_view: 'Abre ese documento.', m_buy_doc_view_e: 'Para revisar la factura cuando la necesites.',
        m_buy_doc_add: 'Sube un documento que faltaba a esta compra.', m_buy_doc_add_e: 'Te llegó la factura por correo: la agregas.',
        m_buy_doc_del: 'Quita ese documento. El gasto se queda.', m_buy_doc_del_e: 'Subiste el archivo equivocado.',
        m_buy_noinv: 'Para compras donde no vas a pedir factura: ya no te lo recordamos.', m_buy_noinv_e: 'Compraste en un puesto que no factura.',
        m_buy_more: 'Muestra todas tus compras recientes o solo las últimas.', m_buy_more_e: 'Para buscar una de hace un mes.',
        e_WANT_NAME: 'Escribe qué quieres comprar (hasta 80 letras).', e_TOO_MANY_WANTS: 'Ya son muchas posibles compras: quita alguna antes de agregar.', e_MERCHANT: 'Revisa el nombre del lugar.', e_TIME: 'Revisa la hora.', e_CARD_LAST4: 'Escribe solo los últimos 4 números de la tarjeta.',
        e_READ_BUSY: 'Hay muchas lecturas en este momento: intenta en un momento.', e_READ_OFF: 'La lectura no está disponible ahora: llénalo a mano.', e_READ_FAIL: 'No pude leer ese archivo.', e_DOC_BAD: 'Ese archivo no se pudo abrir: usa una foto JPG o PNG, o un PDF.', e_DOC_TYPE: 'Ese tipo de archivo no va en ese lugar.', e_DOC_TOO_BIG: 'El archivo pesa demasiado.', e_BUY_DOCS_OFF: 'Por ahora no se pueden guardar documentos.', e_STORAGE_FULL: 'Ya llenaste tu espacio para documentos de compras.',
        e_XML_BAD: 'Ese XML no se pudo leer.', e_XML_NOT_CFDI: 'Ese XML no es una factura.', e_XML_TOO_BIG: 'El XML pesa demasiado.', e_XML_EMPTY: 'El XML está vacío.',
    },
    en: {
        by_title: 'To buy', by_add: 'Add', by_new: 'What do you want to buy?', by_new_h: 'New purchase', by_edit_h: 'Edit', by_name_ph: 'E.g. tires, groceries, glasses', by_amount: 'About how much?', by_amount_opt: 'Can be left empty', by_when: 'By when?', by_cat: 'Which category?',
        by_w_week: 'This week', by_w_month: 'This month', by_w_later: 'Later', by_cart: 'To maybe list', by_now: 'Buy now', by_mine: 'My purchases', by_save_edit: 'Save changes', by_saved_edit: 'Changes saved', by_docs_row: 'Documents', by_docs_saved1: '1 document saved', by_docs_saved: '{n} documents saved', by_docs_none: 'No documents yet', by_docs_noinv: 'invoice missing', by_back_hist: 'My history', by_goal_made: 'Goal created: see it in My profile, under Goals.', by_offer_line: '{t} · {p}',
        by_g_late: 'Overdue', by_g_week: 'This week', by_g_month: 'This month', by_g_later: 'Later', by_g_done: 'Already bought', by_more: 'See all ({n})', by_less: 'See less',
        by_offer1: '1 offer from your allies', by_offers: '{n} offers from your allies', by_svc1: 'An ally offers it', by_svcs: '{n} options from your allies',
        by_empty_h: 'No purchases yet', by_empty: 'Your purchases and what they are missing show up here.',
        by_fit: 'It fits: you have {v} left in {cat}', by_over: 'You go {v} over in {cat}', by_already: 'You are already {v} over your limit in {cat}', by_left: 'You have {v} left in {cat}', by_nocap: 'You have no limit in {cat}',
        by_bought: 'Buy now', by_bought_else: 'I bought it elsewhere', by_allies: 'From your allies', by_allies_none: 'Your allies have no offers for this right now.', by_allies_wait: 'Looking among your allies…', by_private: 'Your allies do not see what you write down.', by_ask_svc: 'Book',
        by_edit: 'Edit', by_remove: 'Remove', by_remove_ask: 'Remove “{n}” from your maybe list?', by_remove_yes: 'Yes, remove', by_removed: 'Removed', by_added: 'Kept in your maybe list',
        by_docs_h: 'Your purchase', by_docs_sub: 'Add what you have. You can save even if something is missing.',
        by_d_ticket_buy: 'Purchase receipt', by_d_ticket_pay: 'Payment receipt', by_d_pdf: 'Invoice (PDF)', by_d_xml: 'Invoice (XML)', by_d_photo: 'Photo of the purchase',
        by_have: 'Ready', by_missing: 'Missing', by_doc_add: 'Add {d}', by_doc_rm: 'Remove {d}', by_read: 'Read and fill my purchase', by_manual: 'Fill it by hand', by_reading: 'Reading your {d}…',
        by_read_note: 'It is read at SGN; nothing is sent to other services. If the invoice is missing, we remind you.', by_docs_off: 'Documents cannot be saved right now. Your purchase is still saved.',
        by_rev_h: 'This is what I read. Is it right?', by_rev_h_empty: 'Fill your purchase', by_rev_none: 'I could not read the data: type it yourself.', by_rev_some: 'Check it: a photo can be misread.',
        by_f_total: 'Total', by_f_merchant: 'Where?', by_f_date: 'Date', by_f_time: 'Time', by_f_acc: 'How did you pay?', by_f_last4: 'Last 4 of the card', by_f_item: 'What did you buy?',
        by_pay_total: 'Your payment receipt says {v}', by_use_it: 'Use it', by_cur: 'The invoice is in {c}: type the total in pesos.', by_save_buy: 'Save purchase', by_to_inv: 'Also save it in Invoices, to ask for its invoice',
        by_dup_h: 'Is it the same purchase?', by_dup: 'You already had an expense of {v} in {cat} that day.', by_dup_same: 'Yes, it is that one: add these documents', by_dup_other: 'No, it is another purchase',
        by_saved: 'Purchase saved', by_saved_inv: 'Purchase saved, also in Invoices', by_inv_rfc: 'To save it in Invoices, add your tax ID first.', by_inv_fail: 'The purchase was saved; it could not be passed to Invoices.', by_doc_fail: 'The purchase was saved, but these did not upload: {d}',
        by_buy_acc: '{a} ····{n}', by_view: 'View', by_del_doc: 'Remove', by_del_doc_ask: 'Remove {d}?', by_del_doc_yes: 'Yes, remove', by_noinv: 'I will not ask for an invoice', by_noinv_on: 'No invoice (we will not remind you). Tap to be reminded', by_close: 'Close', by_download: 'Download', by_open_pdf: 'Open PDF',
        by_todo_h: 'To complete', by_todo_n: '{n} of {t}', by_todo_miss: 'Missing: {list}', by_todo_data: 'Receipt details missing', by_todo_all: 'See all ({n})', by_todo_back: 'Add', by_todo_docs: 'Proof', by_todo_have: '✓ Ready', by_todo_photo: '✓ The photo you added', by_todo_nostate: 'I do not have it', by_todo_no: 'I don’t have it', by_todo_undo: 'I do have it', by_todo_rm: 'Remove', by_todo_none: 'I have nothing else', by_todo_ticket: 'Receipt details', by_todo_places: 'From earlier purchases', by_todo_save: 'Save details', by_todo_saved: 'Details saved', by_todo_done: 'Done: it is complete', by_todo_closed: 'You closed “{n}”', by_todo_reopen: 'Open again', by_todo_read: 'I read these details from your file: check and save.', by_todo_reading: 'Reading…', by_todo_up: 'Uploading…', by_todo_prog: '{n} of {t} proofs',
        by_s_ticket_buy: 'receipt', by_s_ticket_pay: 'payment', by_s_pdf: 'invoice', by_s_xml: 'XML', by_s_photo: 'photo',
        m_buy_todo_open: 'Opens that expense to upload what is missing.', m_buy_todo_open_e: 'You noted the gas; later you upload the receipt.',
        m_buy_todo_more: 'Shows all pending ones or only the latest.', m_buy_todo_more_e: 'To find one from last week.',
        m_buy_todo_back: 'Goes back to “Add”.', m_buy_todo_back_e: 'Without losing what you uploaded.',
        m_buy_todo_add: 'Uploads that proof: photo, PDF or XML depending on the row.', m_buy_todo_add_e: 'You take a photo of the payment receipt.',
        m_buy_todo_view: 'Opens what you already uploaded.', m_buy_todo_view_e: 'To check it can be read.',
        m_buy_todo_no: 'Say you do not have that proof: it is no longer asked for this expense.', m_buy_todo_no_e: 'The market gives no invoice: “I don’t have it”.',
        m_buy_todo_undo: 'Asks for it again.', m_buy_todo_undo_e: 'You found the receipt after all.',
        m_buy_todo_place: 'Uses the place of an earlier purchase, without typing.', m_buy_todo_place_e: 'You paid cash at your usual place: tap it.',
        m_buy_todo_save: 'Saves the place, what you bought and the time for this expense.', m_buy_todo_save_e: 'No receipt, you type where it was.',
        m_buy_todo_none: 'Closes it as it is and removes it from “To complete”. The expense stays.', m_buy_todo_none_e: 'You will not get anything else for that purchase.',
        m_buy_todo_reopen: 'Brings back what you just closed.', m_buy_todo_reopen_e: 'You closed it by mistake.',
        e_BUY_ITEM: 'Check “What did you buy?” (up to 80 letters).', e_LINK: 'That link does not work: paste the full address (https://…).',
        by_pend_h1: 'A purchase is missing its invoice', by_pend_h: '{n} purchases are missing their invoice', by_ndocs1: '1 document', by_ndocs: '{n} documents', by_nodocs: 'no documents', by_offline: 'No internet: you can see your maybe list, but you need signal to change it.', by_retry: 'Try again',
        m_buy_to_cart: 'Keeps it in your maybe list to decide later. It is not an expense yet.', m_buy_to_cart_e: 'Tires: you decide on payday.',
        m_buy_now: 'You buy it now: add your documents and the total, and it becomes an expense.', m_buy_now_e: 'You are at the checkout.',
        m_buy_f_cart: 'Sends what you typed to your cart with one tap.', m_buy_f_cart_e: 'You type “milk” and leave it for the supermarket.',
        m_buy_f_buy: 'You buy it now: add the total and it becomes an expense.', m_buy_f_buy_e: 'You type “gas” at the station.',
        m_buy_f_docs: 'Opens your purchases that are missing their invoice.', m_buy_f_docs_e: 'To upload the ones that arrived.',
        m_buy_open_cart: 'Opens your maybe list.', m_buy_open_cart_e: 'To see what you still have to buy.',
        m_buy_docs_toggle: 'Shows or hides the documents of this purchase.', m_buy_docs_toggle_e: 'To see the receipt.',
        m_buy_add: 'Write down a new purchase: then keep it or buy it now.', m_buy_add_e: 'You note “tires, about 4,800, this month”.',
        m_buy_item: 'Opens that item: whether it fits your budget, what your allies offer and “Buy now”.', m_buy_item_e: 'Before going shopping, you check for an offer.',
        m_buy_open: 'Opens a purchase you made, with its documents.', m_buy_open_e: 'To see the receipt or upload the invoice that arrived later.',
        m_buy_when: 'Choose when you want it: your maybe list is sorted that way.', m_buy_when_e: 'Tires: this month; glasses: later.',
        m_buy_cat: 'Choose the category: the one in your budget.', m_buy_cat_e: 'Tires go under Transport.',
        m_buy_bought: 'Use it when you buy it: add your documents and it becomes an expense.', m_buy_bought_e: 'Leaving the store you take a photo of the receipt.',
        m_buy_edit: 'Change the name, price, date or category.', m_buy_edit_e: 'You now know the real price: you fix it.',
        m_buy_del: 'Removes it from your maybe list. It does not delete expenses.', m_buy_del_e: 'You are not buying it anymore.',
        m_buy_doc_pick: 'Add that document: photo, PDF or XML depending on the row.', m_buy_doc_pick_e: 'You take a photo of the purchase receipt.',
        m_buy_doc_clear: 'Removes that file before saving.', m_buy_doc_clear_e: 'The photo came out blurry: remove it and take another.',
        m_buy_read: 'SGN reads your receipts and invoice and fills the total, place, date and how you paid. You check before saving.', m_buy_read_e: 'Instead of typing everything, you just confirm.',
        m_buy_manual: 'You type the data yourself, without reading the documents.', m_buy_manual_e: 'You got no receipt: you type it.',
        m_buy_acc: 'Say how you paid. Only the last 4 numbers of the card are kept.', m_buy_acc_e: 'You paid with debit ending in 1234.',
        m_buy_use_total: 'Uses the total on your payment receipt (it may include a tip).', m_buy_use_total_e: 'At the restaurant you paid more than the bill because of the tip.',
        m_buy_same: 'It is the expense you already had: the documents are added to it, without duplicating.', m_buy_same_e: 'You noted it quickly when paying and now upload the receipt.',
        m_buy_other: 'It is another purchase: saved as a new expense.', m_buy_other_e: 'You bought the same thing twice on the same day.',
        m_buy_doc_view: 'Opens that document.', m_buy_doc_view_e: 'To check the invoice when you need it.',
        m_buy_doc_add: 'Uploads a document that was missing for this purchase.', m_buy_doc_add_e: 'The invoice arrived by email: you add it.',
        m_buy_doc_del: 'Removes that document. The expense stays.', m_buy_doc_del_e: 'You uploaded the wrong file.',
        m_buy_noinv: 'For purchases you will not ask an invoice for: we stop reminding you.', m_buy_noinv_e: 'You bought at a stand that does not invoice.',
        m_buy_more: 'Shows all your recent purchases or only the latest.', m_buy_more_e: 'To find one from a month ago.',
        e_WANT_NAME: 'Write what you want to buy (up to 80 letters).', e_TOO_MANY_WANTS: 'Your maybe list is too long: remove something before adding.', e_MERCHANT: 'Check the name of the place.', e_TIME: 'Check the time.', e_CARD_LAST4: 'Type only the last 4 numbers of the card.',
        e_READ_BUSY: 'Too many readings right now: try again in a moment.', e_READ_OFF: 'Reading is not available now: fill it by hand.', e_READ_FAIL: 'I could not read that file.', e_DOC_BAD: 'That file could not be opened: use a JPG or PNG photo, or a PDF.', e_DOC_TYPE: 'That kind of file does not go there.', e_DOC_TOO_BIG: 'The file is too large.', e_BUY_DOCS_OFF: 'Documents cannot be saved right now.', e_STORAGE_FULL: 'Your space for purchase documents is full.',
        e_XML_BAD: 'That XML could not be read.', e_XML_NOT_CFDI: 'That XML is not an invoice.', e_XML_TOO_BIG: 'The XML is too large.', e_XML_EMPTY: 'The XML is empty.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    chev: svg('<path d="M9 6l6 6-6 6"/>'),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    ticket_buy: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    ticket_pay: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>'),
    pdf: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 14h6M10 17h4"/>'),
    xml: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M11 12l-2 2.5L11 17M15 12l2 2.5-2 2.5"/>'),
    photo: svg('<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>'),
    bag: svg('<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
};
const KINDS = ['ticket_buy', 'ticket_pay', 'pdf', 'xml', 'photo'];
const READABLE = ['xml', 'pdf', 'ticket_buy', 'ticket_pay'];
const ACCEPT = { ticket_buy: 'image/*,application/pdf', ticket_pay: 'image/*,application/pdf', pdf: 'application/pdf', xml: '.xml,text/xml,application/xml', photo: 'image/*' };
// de dónde sale cada dato cuando hay varios documentos: la fecha y la hora, del ticket (la factura puede ser de otro día); cómo se pagó, del ticket de pago; el total y el vendedor, de la factura si la hay
const ORDER = { totalCents: ['xml', 'ticket_pay', 'ticket_buy', 'pdf'], merchant: ['xml', 'ticket_buy', 'pdf', 'ticket_pay'], date: ['ticket_buy', 'ticket_pay', 'xml', 'pdf'], time: ['ticket_buy', 'ticket_pay', 'xml', 'pdf'], account: ['ticket_pay', 'ticket_buy', 'xml', 'pdf'], last4: ['ticket_pay', 'ticket_buy', 'pdf'], category: ['ticket_buy', 'xml', 'pdf', 'ticket_pay'] };

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const endOfWeek = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return iso(d); }; // el domingo de esta semana
const endOfMonth = () => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
const groupOf = (due) => (!due ? 'later' : due < today() ? 'late' : due <= endOfWeek() ? 'week' : due <= endOfMonth() ? 'month' : 'later');
const dueFor = (when) => (when === 'week' ? endOfWeek() : when === 'month' ? endOfMonth() : '');
const whenOf = (due) => { const g = groupOf(due); return g === 'late' ? 'week' : g; };

window.MiBuy = function MiBuy(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ page: 'home', base: 'home', netId: '', netMerchant: '', netNeed: '', data: null, sum: null, loading: false, error: '', seq: 0, run: 0, wantName: '', wantCategory: 'other_exp', wantAmount: null, form: null, wantId: 0, allDone: false, docs: {}, reading: '', review: null, dup: null, saving: false, buyId: 0, buy: null, view: null, stale: true, hist: { months: 6, filter: 'all', q: '', month: '', shown: 30 }, from: 'list', mvId: 0, offersOpen: false, docsOpen: false, fromWiz: false, detail: null, quick: false, todo: { data: null, stale: true, loading: false, seq: 0, all: false, closed: null }, tk: null });
    let B = fresh();
    const F = () => H.fin();
    const money = (cents) => F().money(cents);
    const catName = (c) => F().catName(c);
    const phoneKey = () => String((H.person() && H.person().phone) || '').replace(/\D/g, '');
    const cacheKey = () => `buy.${phoneKey()}`;
    const onScreen = () => S.view === 'fin' && F().navState().sec === 'buy';
    const typing = () => { const el = document.activeElement; return B.page === 'form' && el && (el.id === 'mi-buy-what' || el.id === 'mi-buy-amount'); };
    // escribiendo en los pasos de una compra: no se repinta (se pone al día solo lo que cambia), para no perder el cursor
    const holding = () => { const el = document.activeElement; const bf = (el && el.dataset && el.dataset.bf) || ''; return bf.startsWith('fw_') || bf.startsWith('td_') || bf.startsWith('sm_'); };
    const paint = () => { if (!onScreen() || S.modal) return; if (typing()) refreshForm(); else if (holding()) return; else if (SH && SH.typing()) SH.refresh(); else H.render(); };
    const offline = () => navigator.onLine === false;
    // «Tiendas · Carrito · Mi pedido» (mi-shop.js): comprar directo a los aliados. Solo se ve cuando alguno publicó productos.
    const SHOP_PAGES = ['home', 'list', 'item', 'wiz'];
    const SH = window.MiShop ? window.MiShop(H, { sum: () => B.sum, catName, today: () => today(), onScreen: () => onScreen() && SHOP_PAGES.includes(B.page), wants: () => wants(), openBuy: (id) => { SH.close(); B.from = 'list'; openBuy(id, true); }, goCart: () => { showCart(); H.render(); window.scrollTo(0, 0); }, stale: () => { B.stale = true; }, reload: () => load(true),
        holding: () => holding(), cartTop: () => X.cartTop(), cartExtra: () => X.cartExtra(), cartTail: () => X.fab(), others: (linkId) => X.others(linkId),
        sent: (order, linkId, lines) => { if (B.page === 'wiz') { X.done(); B.page = 'home'; } X.sent(order, linkId, lines); },
        received: (order) => { const need = X.receivedNeed(order.id); if (need && order.movementId) H.api('PUT', `/fin/movements/${order.movementId}/need`, { need }).catch(() => {}); } }) : null;
    const A = window.MiBuyAn(H, { data: () => B.data, sum: () => B.sum, money, catName, today: () => today(), dateLabel: (d) => F().dateLabel(d), dayLabel: (d) => F().dayLabel(d), monthName: (m) => F().monthName(m), monthShort: (m) => F().monthShort(m) });
    // el buscador, las categorías y «antes de decidir» viven en mi-find.js
    const X = window.MiFind(H, { sum: () => B.sum, shop: () => SH, wants: () => wants(), cartWants: () => cartWants().map((w) => ({ id: w.id, name: w.name, category: w.category, cents: w.amountCents || 0, now: groupOf(w.due) !== 'later' })), wantsHtml: () => wantsHtml(), dueFor: (when) => dueFor(when), goalCard: (cents) => A.goalCard(cents), missing: () => (B.data ? missingDocs(B.data.buys || []).length : 0), similar: (name) => A.similar(name), needOf: (c, stored) => A.needOf(c, stored), needSeg: (need) => A.seg(need), limit: (c, need) => A.limit(c, need),
        nextMonth: () => { const d = new Date(); return F().monthName(iso(new Date(d.getFullYear(), d.getMonth() + 1, 1)).slice(0, 7)); },
        pending: () => (offline() ? `<p class="mi-note" role="status">${esc(T('by_offline'))}</p>` : '') + errLine(B.error) + (B.error ? `<button type="button" class="mi-btn small ghost" data-act="buy-retry">${esc(T('by_retry'))}</button>` : ''),
        // «Comprar otra vez»: los nombres de lo último que compró
        past: () => { const seen = new Set(); return A.hist().map((e) => String(e.name || '').trim()).filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase())).slice(0, 10); } });
    // «Mi súper» (mi-super.js): el menú de la semana y la lista para la tienda
    const G = window.MiSuper ? window.MiSuper(H, { sum: () => B.sum, tabs: () => X.tabs('super'), onScreen: () => onScreen() && B.page === 'super', stale: () => { B.stale = true; } }) : null;

    // ---- datos ----
    async function load(force) {
        if (B.loading || (!force && !B.stale && B.data)) return;
        if (offline()) { if (!B.data) { try { B.data = JSON.parse(H.store.get(cacheKey(), '') || 'null'); } catch { B.data = null; } if (B.data) paint(); } return; }
        const seq = ++B.seq; B.loading = true; B.error = ''; B.stale = false; // si falla no se vuelve a pedir sola: para eso está «Reintentar»
        try {
            const [data, sum] = await Promise.all([H.api('GET', '/fin/buy'), H.api('GET', `/fin/summary?month=${today().slice(0, 7)}`)]);
            if (seq !== B.seq) return;
            B.data = data; B.sum = sum;
            try { H.store.set(cacheKey(), JSON.stringify({ wants: data.wants, buys: [], docsReady: data.docsReady })); } catch { /* sin caché */ }
        } catch (e) { if (seq !== B.seq) return; if (!H.fail(e, true)) B.error = H.errText(e); } finally { if (seq === B.seq) { B.loading = false; paint(); } }
        if (seq === B.seq && H.allies()) { const ok = await H.allies().ensure(); if (ok && seq === B.seq && ['home', 'list', 'item', 'form', 'wiz'].includes(B.page)) paint(); }
    }
    const stale = () => { B.stale = true; B.todo.stale = true; };
    function enter() { Object.assign(B, { page: 'home', base: 'home', netId: '', netMerchant: '', netNeed: '', form: null, wantId: 0, docs: {}, review: null, dup: null, buy: null, buyId: 0, reading: '', stale: true, error: '', from: 'list', mvId: 0, tk: null, fromWiz: false }); X.enter(); if (SH) SH.enter(); }
    function reset() { B = fresh(); X.reset(); if (SH) SH.reset(); if (G) G.reset(); }
    function after() { if (onScreen() && B.stale && !B.loading) load(); if (SH) SH.after(); if (G && onScreen() && B.page === 'super') G.after(); }

    const wants = () => (B.data && B.data.wants) || [];
    const want = () => wants().find((w) => w.id === B.wantId) || null;
    const catOfSum = (c) => (B.sum && B.sum.categories ? B.sum.categories.find((x) => x.category === c) : null);
    const matchesOf = (name) => (H.allies() ? H.allies().wantMatches(name) : { offers: [], services: [] });

    // ---- piezas ----
    const back = (title, label) => `<div class="fin-head"><button type="button" class="mi-btn ghost small" data-act="buy-back">‹ ${esc(label || T('fd_back'))}</button>${title ? `<h1>${esc(title)}</h1>` : ''}</div>`;
    const errLine = (text) => (text ? `<p class="mi-err" role="alert">${esc(text)}</p>` : '');
    const spin = (label) => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(label || T('loading'))}"></div></div>`;
    function fit(w) {
        const c = catOfSum(w.category); if (!B.sum) return '';
        const cat = catName(w.category);
        if (!c || !c.budgetCents) return `<p class="by-fit none">${esc(T('by_nocap', { cat }))}</p>`;
        const left = c.budgetCents - c.spentCents;
        if (left < 0) return `<p class="by-fit bad">${esc(T('by_already', { cat, v: money(-left) }))}</p>`; // ya iba pasado antes de esta compra
        if (w.amountCents === null) return `<p class="by-fit ${left > 0 ? 'ok' : 'bad'}">${esc(left >= 0 ? T('by_left', { cat, v: money(left) }) : T('by_over', { cat, v: money(-left) }))}</p>`;
        return w.amountCents <= left ? `<p class="by-fit ok">${esc(T('by_fit', { cat, v: money(left) }))}</p>` : `<p class="by-fit bad">${esc(T('by_over', { cat, v: money(w.amountCents - left) }))}</p>`;
    }
    function allyChip(name) {
        const m = matchesOf(name);
        if (m.offers.length) return `<em class="by-chip on">${esc(T(m.offers.length === 1 ? 'by_offer1' : 'by_offers', { n: m.offers.length }))}</em>`;
        if (m.services.length) return `<em class="by-chip">${esc(T(m.services.length === 1 ? 'by_svc1' : 'by_svcs', { n: m.services.length }))}</em>`;
        return '';
    }
    const missingDocs = (buys) => { const from = new Date(); from.setDate(from.getDate() - 30); const since = iso(from); return buys.filter((b) => b.date >= since && !b.noInvoice && !b.docs.some((d) => d.kind === 'pdf' || d.kind === 'xml')); };
    function pendingDocs(buys) {
        const miss = missingDocs(buys);
        if (!miss.length) return '';
        return `<section class="mi-card by-pend"><h3>${esc(miss.length === 1 ? T('by_pend_h1') : T('by_pend_h', { n: miss.length }))}</h3>${miss.slice(0, 3).map((b) => buyRow(b, ' data-docs="1"')).join('')}</section>`;
    }
    const buyRow = (b, extra) => `<button type="button" class="by-row" data-act="buy-open-buy" data-id="${b.movementId}"${typeof extra === 'string' ? extra : ''}><span class="by-body"><b>${esc(b.item)}</b><small>${esc([b.merchant, F().dateLabel(b.date), b.docs.length ? T(b.docs.length === 1 ? 'by_ndocs1' : 'by_ndocs', { n: b.docs.length }) : T('by_nodocs')].filter(Boolean).join(' · '))}</small></span><span class="by-amt">${esc(money(b.amountCents))}</span></button>`;
    const wantRow = (w) => `<button type="button" class="by-row" data-act="buy-open-item" data-id="${w.id}"><span class="by-ic">${w.photo ? `<img class="by-pic" src="${esc(w.photo)}" alt="">` : F().catIcon(w.category)}</span><span class="by-body"><b>${esc(w.name)}</b><small>${esc([catName(w.category), w.detail && w.detail.lines.length > 1 ? T('fd_n_things', { n: w.detail.lines.length }) : '', w.store].filter(Boolean).join(' · '))}</small>${(SH && SH.chip(w)) || allyChip(w.name)}</span><span class="by-amt">${w.amountCents === null ? '' : esc(money(w.amountCents))}</span></button>`;

    // «Posibles compras» (2026-12-28): lo anotado que aún no se compra. Lo que ya va en el pedido a un aliado se ve arriba, en su pedido
    const cartWants = () => wants().filter((w) => !(SH && SH.hasWant(w.id)));
    function wantsHtml() {
        if (!B.data) return B.error ? { html: `${errLine(B.error)}<button type="button" class="mi-btn block" data-act="buy-retry">${esc(T('by_retry'))}</button>`, n: 1 } : offline() ? { html: '', n: 0 } : { html: spin(), n: 1 };
        const list = cartWants();
        const html = ['late', 'week', 'month', 'later'].map((g) => { const items = list.filter((w) => groupOf(w.due) === g); return items.length ? `<h2 class="by-group${g === 'late' ? ' late' : ''}">${esc(T(`by_g_${g}`))}</h2><div class="by-list">${items.map(wantRow).join('')}</div>` : ''; }).join('');
        return { html, n: list.length };
    }
    // «Mis compras»: lo ya comprado y lo que le falta (lo pendiente de comprar vive en el carrito)
    function listView() {
        const head = `<h1 class="mi-sr">${esc(T('by_mine'))}</h1>${X.top('docs')}`;
        if (!B.data) return head + (B.error ? `${errLine(B.error)}<button type="button" class="mi-btn block" data-act="buy-retry">${esc(T('by_retry'))}</button>` : offline() ? `<p class="mi-note">${esc(T('by_offline'))}</p>` : spin()) + X.fab();
        const buys = B.data.buys || [];
        const above = new Set(missingDocs(buys).slice(0, 3)); const rest = buys.filter((b) => !above.has(b)); // lo que ya sale en el aviso de arriba no se repite abajo
        const done = !buys.length ? `<section class="mi-card by-empty"><span class="by-empty-ic">${IC.bag}</span><h2>${esc(T('by_empty_h'))}</h2><p class="mi-muted">${esc(T('by_empty'))}</p></section>`
            : rest.length ? `<h2 class="by-group">${esc(T('by_g_done'))}</h2><div class="by-list">${(B.allDone ? rest : rest.slice(0, 3)).map(buyRow).join('')}</div>${rest.length > 3 ? `<button type="button" class="fc-link" data-act="buy-more" aria-expanded="${B.allDone}">${esc(B.allDone ? T('by_less') : T('by_more', { n: rest.length }))}</button>` : ''}` : '';
        return head + (offline() ? `<p class="mi-note" role="status">${esc(T('by_offline'))}</p>` : '') + errLine(B.error) + pendingDocs(buys) + done + X.fab();
    }

    // ---- agregar o editar: arriba lo que se escribe; abajo, lo que cambia según lo escrito (se rehace solo eso, sin perder el cursor) ----
    const catChips = (act, current, keep) => `<div class="fin-chiprow" role="group" aria-label="${esc(T('by_cat'))}" data-keepx="${keep}">${F().expenseCats().map((c) => `<button type="button" data-act="${act}" data-value="${c}" aria-pressed="${current === c}"><span class="by-ci">${F().catIcon(c)}</span>${esc(catName(c))}</button>`).join('')}</div>`;
    const formAmount = (f) => (f.amount.trim() ? F().parseAmount(f.amount) : null);
    function offerLine(name) {
        const al = H.allies(); if (!al) return '';
        const m = matchesOf(name); const n = m.offers.length || m.services.length; if (!n) return '';
        const label = m.offers.length ? T(n === 1 ? 'by_offer1' : 'by_offers', { n }) : T(n === 1 ? 'by_svc1' : 'by_svcs', { n });
        const first = m.offers.length ? `: ${m.offers[0].o.title}` : '';
        const open = B.offersOpen ? al.wantHtml(name, T('by_ask_svc')) : '';
        return `<button type="button" class="by-offline" data-act="buy-offers" aria-expanded="${B.offersOpen}"><span>${esc(label + first)}</span>${IC.chev}</button>${open ? `<div class="al-off-list">${open}</div><p class="mi-muted by-priv">${esc(T('by_private'))}</p>` : ''}`;
    }
    function formDyn(f) {
        const need = A.needOf(f.category, f.need); const amount = formAmount(f);
        const fit = A.fitCard({ amountCents: amount, category: f.category, need });
        const tight = !f.id && fit.fits === false;
        const goal = tight ? A.goalCard(amount) : '';
        const two = `<div class="fd-end"><button type="submit" class="mi-btn ghost" data-act="buy-to-cart" ${f.busy ? 'disabled' : ''}>${esc(T('by_cart'))}</button><button type="button" class="mi-btn${tight ? ' ghost' : ''}" data-act="buy-now" ${f.busy ? 'disabled' : ''}>${esc(T('by_now'))}</button></div>`;
        const save = f.id ? `<button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T('by_save_edit'))}</button>`
            : `${tight ? `<button type="button" class="mi-btn block" data-act="buy-goal" ${f.busy ? 'disabled' : ''}>${esc(T('by_make_goal'))}</button>` : ''}${two}`;
        return `<div class="mi-field"><span class="by-lbl">${esc(T('by_cat'))}</span>${catChips('buy-cat', f.category, 'by-cats')}</div>${A.seg(need)}${fit.html}${A.onCard(f.name)}${offerLine(f.name)}${goal}${errLine(f.error)}${save}`;
    }
    function formView() {
        const f = B.form; const named = !!f.name.trim();
        const when = [['week', 'by_w_week'], ['month', 'by_w_month'], ['later', 'by_w_later']].map(([id, key]) => `<option value="${id}" ${f.when === id ? 'selected' : ''}>${esc(T(key))}</option>`).join('');
        return back('') + `<form class="by-flow" id="mi-buy-form" novalidate><h2>${esc(T(f.id ? 'by_edit_h' : 'by_new_h'))}</h2>
            <div class="mi-field"><label for="mi-buy-what">${esc(T('by_new'))}</label><input id="mi-buy-what" type="text" data-bf="name" maxlength="80" autocomplete="off" placeholder="${esc(T('by_name_ph'))}" value="${esc(f.name)}"></div>
            <div class="by-flow" id="by-start" ${named ? 'hidden' : ''}>${named ? '' : A.startBlock()}</div>
            <div class="by-flow" id="by-more" ${named ? '' : 'hidden'}><div class="by-two"><div class="mi-field"><label for="mi-buy-amount">${esc(T('by_amount'))}</label><input id="mi-buy-amount" type="text" data-bf="amount" inputmode="decimal" data-money autocomplete="off" placeholder="${esc(T('by_amount_opt'))}" value="${esc(f.amount)}"></div>
            <div class="mi-field"><label for="mi-buy-when">${esc(T('by_when'))}</label><select id="mi-buy-when" data-bf="when">${when}</select></div></div>
            <div class="by-flow" id="by-dyn">${named ? formDyn(f) : ''}</div></div></form>`;
    }
    function refreshForm() {
        const f = B.form; const start = document.getElementById('by-start'); const more = document.getElementById('by-more'); const dyn = document.getElementById('by-dyn');
        if (!f || !start || !more || !dyn) return;
        const named = !!f.name.trim(); start.hidden = named; more.hidden = !named;
        if (!named && !start.firstChild) start.innerHTML = A.startBlock();
        const row = dyn.querySelector('[data-keepx]'); const x = row ? row.scrollLeft : 0;
        dyn.innerHTML = named ? formDyn(f) : '';
        const next = dyn.querySelector('[data-keepx]'); if (!next) return;
        next.scrollLeft = x;
        const on = next.querySelector('[aria-pressed="true"]');
        if (on && (on.offsetLeft < next.scrollLeft || on.offsetLeft + on.offsetWidth > next.scrollLeft + next.clientWidth)) next.scrollLeft = Math.max(0, on.offsetLeft - (next.clientWidth - on.offsetWidth) / 2);
    }

    // lo que va dentro de una compra: para qué es y cada servicio o artículo (con uno solo basta el motivo). title = lo que ya se lee arriba, para no repetirlo
    const reasonOf = (d, title) => (d && !(d.reason && d.reason === title) ? X.reasonPill(d.why, d.reason) : '');
    function detailCard(d, noted, title, noPill) {
        if (!d) return '';
        const pill = noPill ? '' : reasonOf(d, title);
        if (d.lines.length < 2) return pill;
        const rows = d.lines.map((l) => `<div class="fd-ln"><span><b>${esc(l.name)}</b><small>${esc([T(l.kind === 'service' ? 'fd_serv' : 'fd_art'), l.store].filter(Boolean).join(' · '))}</small></span><em>${l.amountCents === null ? '—' : esc(money(l.amountCents))}</em></div>`).join('');
        const of = (kind) => d.lines.filter((l) => l.kind === kind).reduce((n, l) => n + (l.amountCents || 0), 0);
        const services = of('service'); const articles = of('article');
        const sum = services && articles ? `<p class="fd-mline">${esc(`${T('fd_servs')} ${money(services)} · ${T('fd_arts')} ${money(articles)}`)}</p>` : '';
        return `${pill}<section class="mi-card fd-lines">${noted ? `<small class="fd-lbl">${esc(T('fd_noted'))}</small>` : ''}${rows}${sum}</section>`;
    }

    function itemView() {
        const w = want(); if (!w) { B.page = 'list'; return listView(); }
        const home = B.data ? '' : spin(); if (home) return back('') + home;
        const al = H.allies(); const html = al ? al.wantHtml(w.name, T('by_ask_svc')) : '';
        const waiting = al && !html && B.loading;
        const info = [w.amountCents === null ? '' : money(w.amountCents), catName(w.category), w.detail && w.detail.lines.length === 1 && w.detail.lines[0].kind === 'service' ? T('fd_serv') : '', w.store, T(`by_g_${groupOf(w.due)}`)].filter(Boolean).join(' · ');
        const need = A.needOf(w.category, w.need);
        const shop = SH ? SH.itemBlock(w) : { html: '', found: false };
        const link = X.storeUrl(w); const web = link ? `<a class="mi-btn small ghost by-web" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-act="buy-f-seenweb">${esc(T('fd_net_open'))}</a>` : '';
        return back('') + `<section class="mi-card by-item">${w.photo ? `<img class="by-photo" src="${esc(w.photo)}" alt="">` : ''}${reasonOf(w.detail, w.name)}<h2>${esc(w.name)}</h2><p class="mi-muted">${esc(info)}</p>${web}<button type="button" class="mi-btn block${shop.ordered ? ' ghost' : ''}" data-act="buy-bought">${esc(T(shop.ordered ? 'by_bought_else' : 'by_bought'))}</button></section>${detailCard(w.detail, false, w.name, true)}${shop.html}${A.seg(need)}${A.fitCard({ amountCents: w.amountCents, category: w.category, need }).html}${A.onCard(w.name)}
            ${shop.found && !html ? '' : `<h2 class="by-group">${esc(T('by_allies'))}</h2>${html ? `<div class="al-off-list">${html}</div>` : `<p class="mi-muted">${esc(T(waiting ? 'by_allies_wait' : 'by_allies_none'))}</p>`}`}<p class="mi-muted by-priv">${esc(T('by_private'))}</p>
            <div class="by-actions"><button type="button" class="mi-btn small ghost" data-act="buy-edit">${esc(T('by_edit'))}</button><button type="button" class="mi-btn small ghost" data-act="buy-del-ask">${esc(T('by_remove'))}</button></div>`;
    }

    function docRow(kind, has, thumb, extra) {
        const name = T(`by_d_${kind}`);
        return `<div class="by-doc${has ? ' has' : ''}"><span class="by-di">${thumb ? `<img src="${esc(thumb)}" alt="">` : IC[kind]}</span><span class="by-body"><b>${esc(name)}</b><small>${esc(T(has ? 'by_have' : 'by_missing'))}</small></span>${extra}</div>`;
    }
    function docsView() {
        const rows = KINDS.map((kind) => {
            const d = B.docs[kind];
            const extra = d ? `<button type="button" class="by-x" data-act="buy-doc-clear" data-value="${kind}" aria-label="${esc(T('by_doc_rm', { d: T(`by_d_${kind}`) }))}">${IC.x}</button>`
                : `<button type="button" class="mi-btn small ghost" data-act="buy-doc-pick" data-value="${kind}" aria-label="${esc(T('by_doc_add', { d: T(`by_d_${kind}`) }))}" ${B.reading ? 'disabled' : ''}>${esc(T('by_add'))}</button>`;
            return docRow(kind, !!d, d && d.thumb, extra);
        }).join('');
        const canRead = READABLE.some((k) => B.docs[k]) && !offline();
        const off = B.data && B.data.docsReady === false ? `<p class="mi-note" role="status">${esc(T('by_docs_off'))}</p>` : '';
        return back('', B.fromWiz ? T('fd_s_decide') : '') + `<section class="mi-card by-docs"><h2>${esc(T('by_docs_h'))}</h2><p class="mi-muted">${esc(B.wantName)} · ${esc(T('by_docs_sub'))}</p>${off}${rows}${errLine(B.error)}
            ${B.reading ? `<div class="by-reading" role="status"><div class="mi-spin"></div><span>${esc(T('by_reading', { d: T(`by_d_${B.reading}`) }))}</span></div>` : `<button type="button" class="mi-btn block" data-act="buy-read" ${canRead ? '' : 'disabled'}>${esc(T('by_read'))}</button><button type="button" class="fc-link" data-act="buy-manual">${esc(T('by_manual'))}</button>`}
            <p class="mi-muted by-priv">${esc(T('by_read_note'))}</p></section>`;
    }

    function reviewView() {
        const r = B.review;
        const acc = F().accounts().map((a) => `<button type="button" data-act="buy-acc" data-value="${a}" aria-pressed="${r.account === a}">${esc(F().accName(a))}</button>`).join('');
        const hint = r.read ? (r.found ? T('by_rev_some') : T('by_rev_none')) : '';
        const other = r.payTotal && r.payTotal !== r.readTotal ? `<p class="mi-note">${esc(T('by_pay_total', { v: money(r.payTotal) }))} <button type="button" class="fc-link" data-act="buy-use-total">${esc(T('by_use_it'))}</button></p>` : '';
        const cur = r.otherCurrency ? `<p class="mi-note">${esc(T('by_cur', { c: r.otherCurrency }))}</p>` : '';
        const inv = S.me && S.me.invoices && S.me.invoices.visible && !r.attachTo ? `<label class="mi-switch"><strong>${esc(T('by_to_inv'))}</strong><input type="checkbox" data-bf="toInv" ${r.toInv ? 'checked' : ''}></label>` : '';
        return back('') + `<form class="mi-card by-form" id="mi-buy-review" novalidate><h2>${esc(T(r.read && r.found ? 'by_rev_h' : 'by_rev_h_empty'))}</h2>${hint ? `<p class="mi-muted">${esc(hint)}</p>` : ''}${cur}
            <div class="mi-field"><label for="mi-buy-total">${esc(T('by_f_total'))}</label><input id="mi-buy-total" type="text" class="by-total" data-bf="total" inputmode="decimal" data-money autocomplete="off" value="${esc(r.total)}"></div>${other}
            <div class="mi-field"><label for="mi-buy-item">${esc(T('by_f_item'))}</label><input id="mi-buy-item" type="text" data-bf="item" maxlength="80" autocomplete="off" value="${esc(r.item)}"></div>
            <div class="mi-field"><label for="mi-buy-merchant">${esc(T('by_f_merchant'))}</label><input id="mi-buy-merchant" type="text" data-bf="merchant" maxlength="60" autocomplete="off" value="${esc(r.merchant)}"></div>
            <div class="by-two"><div class="mi-field"><label for="mi-buy-date">${esc(T('by_f_date'))}</label><input id="mi-buy-date" type="date" data-bf="date" value="${esc(r.date)}" max="${today()}"></div>
            <div class="mi-field"><label for="mi-buy-time">${esc(T('by_f_time'))}</label><input id="mi-buy-time" type="time" data-bf="time" value="${esc(r.time)}"></div></div>
            <div class="mi-field"><span class="by-lbl">${esc(T('by_f_acc'))}</span><div class="fin-chiprow" role="group" aria-label="${esc(T('by_f_acc'))}">${acc}</div></div>
            ${r.account === 'cash' ? '' : `<div class="mi-field"><label for="mi-buy-last4">${esc(T('by_f_last4'))}</label><input id="mi-buy-last4" type="text" data-bf="last4" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(r.last4)}"></div>`}
            <div class="mi-field"><span class="by-lbl">${esc(T('by_cat'))}</span>${catChips('buy-cat', r.category, 'by-rcats')}</div>
            ${inv}${errLine(r.error)}<button type="submit" class="mi-btn block" ${B.saving ? 'disabled' : ''}>${esc(T('by_save_buy'))}</button></form>`;
    }

    const spentHead = (cat, date, account, name, cents, extra) => `<section class="mi-card by-item by-headc"><small class="mi-muted">${esc([catName(cat), F().dayLabel(date), F().accName(account), extra].filter(Boolean).join(' · '))}</small><h2>${esc(name)}</h2><p class="by-big">${esc(money(cents))}</p></section>`;
    const backTo = () => (B.from === 'hist' ? `<div class="fin-head"><button type="button" class="mi-btn ghost small" data-act="buy-back">‹ ${esc(T('by_back_hist'))}</button></div>` : back(''));
    function buyView() {
        const v = B.buy;
        if (!v) return backTo() + (B.error ? errLine(B.error) : spin());
        const b = v.buy; const m = v.movement;
        const paid = b.last4 ? T('by_buy_acc', { a: F().accName(m.account), n: b.last4 }) : F().accName(m.account);
        const by = Object.fromEntries(b.docs.map((d) => [d.kind, d]));
        if (!by.ticket_buy && m.hasReceipt) by.ticket_buy = { kind: 'ticket_buy', receipt: true }; // la foto que puso al anotar
        const rows = KINDS.map((kind) => {
            const d = by[kind]; const name = T(`by_d_${kind}`);
            const extra = d ? `<span class="by-acts"><button type="button" class="mi-btn small ghost" data-act="buy-doc-view" data-value="${kind}">${esc(T('by_view'))}</button>${d.receipt ? '' : `<button type="button" class="by-x" data-act="buy-doc-del-ask" data-value="${kind}" aria-label="${esc(`${T('by_del_doc')} ${name}`)}">${IC.x}</button>`}</span>`
                : v.docsReady ? `<button type="button" class="mi-btn small ghost" data-act="buy-doc-add" data-value="${kind}" aria-label="${esc(T('by_doc_add', { d: name }))}">${esc(T('by_add'))}</button>` : '';
            return docRow(kind, !!d, '', extra);
        }).join('');
        const noInvoice = !by.pdf && !by.xml ? `<button type="button" class="fc-link" data-act="buy-noinv" aria-pressed="${b.noInvoice}">${esc(T(b.noInvoice ? 'by_noinv_on' : 'by_noinv'))}</button>` : '';
        const count = b.docs.length ? T(b.docs.length === 1 ? 'by_docs_saved1' : 'by_docs_saved', { n: b.docs.length }) : T('by_docs_none');
        const miss = !by.pdf && !by.xml && !b.noInvoice ? T('by_docs_noinv') : '';
        const linked = !F().expenseCats().includes(m.category);
        const need = A.needOf(m.category, m.need);
        const review = linked ? '' : `${A.seg(need)}${A.analysis({ id: m.id, amountCents: m.amountCents, category: m.category, date: m.date, need, name: b.item })}`;
        return backTo() + spentHead(m.category, m.date, m.account, b.item, m.amountCents, [b.merchant, b.time].filter(Boolean).join(' ')) + detailCard(b.detail, true, b.item) + review
            + `<button type="button" class="by-row" data-act="buy-docs-toggle" aria-expanded="${B.docsOpen}"><span class="by-ic">${IC.pdf}</span><span class="by-body"><b>${esc(T('by_docs_row'))}</b><small>${esc([count, miss, b.last4 ? paid : ''].filter(Boolean).join(' · '))}</small></span><span class="by-go${B.docsOpen ? ' open' : ''}">${IC.chev}</span></button>`
            + (B.docsOpen ? `<section class="mi-card by-docs">${rows}${noInvoice}</section>` : '') + errLine(B.error);
    }
    // un gasto del historial que no se capturó con «Ya lo compré»: su análisis (sin documentos)
    function mvView() {
        const e = A.hist().find((x) => x.id === B.mvId); if (!e) { B.page = 'hist'; return histView(); }
        const name = e.name || catName(e.category);
        return backTo() + spentHead(e.category, e.date, e.account, name, e.amountCents, e.merchant) + A.seg(e.need) + A.analysis(e) + errLine(B.error);
    }
    function histView() {
        // desde la forma de editar se regresa a ella; si no, es una vista de la barra de Compras
        const fromForm = B.histFrom === 'hist-form';
        const head2 = fromForm ? `<div class="fin-head"><button type="button" class="mi-btn ghost small" data-act="buy-back">‹ ${esc(T('by_h_back'))}</button><h1>${esc(T('by_hist'))}</h1></div>` : `<h1 class="mi-sr">${esc(T('by_hist'))}</h1>${X.top('hist')}`;
        const tail = fromForm ? '' : X.fab();
        if (!B.data) return head2 + (B.error ? errLine(B.error) : spin()) + tail;
        return head2 + `<div class="by-flow">${A.historyView(B.hist)}</div>` + tail;
    }

    // ---- «Por completar» (2026-12-28): el gasto ya cuenta; lo que le falta se queda abajo de «Guardar gasto» hasta tenerlo ----
    const missingOf = (it) => KINDS.filter((k) => !it.have.includes(k) && !it.none.includes(k));
    function todoRow(it) {
        const miss = missingOf(it); const name = it.item || catName(it.category);
        const sub = miss.length ? T('by_todo_miss', { list: miss.map((k) => T(`by_s_${k}`)).join(', ') }) : T('by_todo_data');
        return `<button type="button" class="by-row by-todo-row" data-act="buy-todo-open" data-id="${it.movementId}"><span class="by-ic">${F().catIcon(it.category)}</span><span class="by-body"><b>${esc(name)}</b><small>${esc(F().dayLabel(it.date))}</small></span><span class="by-todo-n"><span class="by-amt">${esc(money(it.amountCents))}</span><small>${esc(T('by_todo_n', { n: it.settled, t: it.total }))}</small></span><small class="by-todo-miss">${esc(sub)}</small></button>`;
    }
    function todoInner() {
        const t = B.todo; const d = t.data; if (!d || !d.docsReady) return '';
        const undo = t.closed ? `<p class="by-todo-undo"><span>${esc(T('by_todo_closed', { n: t.closed.name }))}</span><button type="button" class="fc-link" data-act="buy-todo-reopen" data-id="${t.closed.id}">${esc(T('by_todo_reopen'))}</button></p>` : '';
        if (!d.items.length) return undo ? `<section class="mi-card by-todo">${undo}</section>` : '';
        const list = t.all ? d.items : d.items.slice(0, 3);
        const more = d.items.length > 3 ? `<button type="button" class="fc-link" data-act="buy-todo-more" aria-expanded="${t.all}">${esc(t.all ? T('by_less') : T('by_todo_all', { n: d.total }))}</button>` : '';
        return `<section class="mi-card by-todo"><h3>${esc(T('by_todo_h'))} <em>${d.total}</em></h3>${list.map(todoRow).join('')}${more}${undo}</section>`;
    }
    // se pide solo y se pone en su hueco, sin volver a pintar la pantalla (así no se pierde lo que se está escribiendo arriba)
    async function loadTodo() {
        const t = B.todo; if (t.loading || offline()) return;
        t.loading = true; t.stale = false; const seq = ++t.seq; let ok = false;
        try { const out = await H.api('GET', '/fin/buy/todo'); if (seq === t.seq && B.todo === t) { t.data = out; ok = true; } } catch (e) { if (H.fail(e, true)) return; }
        t.loading = false;
        const box = ok && document.getElementById('mi-buy-todo'); if (box) box.innerHTML = todoInner();
        if (ok && t.stale) loadTodo();
    }
    function todoCard() {
        if (B.todo.stale) loadTodo();
        return `<div id="mi-buy-todo">${todoInner()}</div>`;
    }
    const tkForm = (it) => ({ merchant: it.merchant, item: it.item, time: it.time, last4: it.last4 });
    async function openTodo(id) {
        B.buyId = id; B.tk = { id, item: null, places: [], form: null, error: '', note: '', reading: false, busy: false, up: '' }; B.page = 'todo'; B.error = ''; paint(); window.scrollTo(0, 0);
        await refreshTodo();
    }
    async function refreshTodo() {
        const t = B.tk; if (!t) return;
        try { const out = await H.api('GET', `/fin/buy/todo/${t.id}`); if (B.tk !== t) return; t.places = out.places; t.ready = out.docsReady; t.read = out.read; applyTodo(out.item); }
        catch (e) { if (H.fail(e, true) || B.tk !== t) return; t.error = H.errText(e); paint(); }
    }
    // lo que contesta el servidor: si ya quedó completo, se regresa a «Anotar»
    function applyTodo(item) {
        const t = B.tk; const was = t.item; t.item = item; t.error = '';
        if (!t.form) t.form = tkForm(item);
        B.todo.stale = true; B.stale = true;
        if (item.closed && was && !was.closed) { H.toast(T('by_todo_done')); B.tk = null; F().touched(); F().goSec('add', 'done'); return; }
        paint();
    }
    async function todoAct(body) {
        const t = B.tk; if (!t || t.busy) return;
        t.busy = true;
        try { const out = await H.api('PUT', `/fin/buy/todo/${t.id}`, body); if (B.tk !== t) return; t.busy = false; applyTodo(out.item); }
        catch (e) { t.busy = false; if (H.fail(e, true) || B.tk !== t) return; t.error = H.errText(e); paint(); }
    }
    async function closeTodo() {
        const t = B.tk; if (!t || !t.item || t.busy) return;
        t.busy = true;
        try {
            await H.api('PUT', `/fin/buy/todo/${t.id}`, { closed: true });
            B.todo.closed = { id: t.id, name: t.item.item || catName(t.item.category) }; B.todo.stale = true; B.stale = true; B.tk = null; F().touched(); F().goSec('add', 'done');
        } catch (e) { t.busy = false; if (H.fail(e, true) || B.tk !== t) return; t.error = H.errText(e); paint(); }
    }
    async function reopenTodo(id) {
        try { await H.api('PUT', `/fin/buy/todo/${id}`, { closed: false }); B.todo.closed = null; F().touched(); B.todo.stale = true; H.render(); }
        catch (e) { if (H.fail(e)) return; H.render(); }
    }
    async function saveTodo() {
        const t = B.tk; if (!t || !t.form || t.busy) return;
        const box = document.activeElement; if (box && box.blur) box.blur(); // con «Enter» el teclado sigue abierto y no se vería lo que conteste
        t.busy = true; t.error = ''; paint();
        const f = t.form;
        try {
            const out = await H.api('PUT', `/fin/buy/todo/${t.id}/data`, { merchant: f.merchant, item: f.item, time: f.time, last4: f.last4 });
            if (B.tk !== t) return; t.busy = false; t.note = '';
            if (!out.item.closed) H.toast(T('by_todo_saved'));
            F().touched(); applyTodo(out.item);
            if (B.tk === t) { t.form = tkForm(out.item); paint(); }
        } catch (e) { t.busy = false; if (H.fail(e, true) || B.tk !== t) return; t.error = H.errText(e); paint(); }
    }
    // al subir un ticket o la factura se leen y se llenan solo los huecos (la persona revisa y guarda)
    async function readInto(t, kind, d) {
        if (!t.read || !READABLE.includes(kind) || !t.form) return;
        const f = t.form; if (f.merchant && f.time) return;
        t.reading = true; paint();
        try {
            const out = await H.api('POST', `/fin/buy/read?kind=${kind}`, d.blob, d.type); if (B.tk !== t) return;
            const x = out.fields || {}; const card = t.item.account === 'debit' || t.item.account === 'credit'; let any = false;
            const put = (key, value) => { if (value && !f[key]) { f[key] = String(value); any = true; } };
            put('merchant', x.merchant); put('time', x.time); if (card) put('last4', x.last4);
            if (any) t.note = T('by_todo_read');
        } catch { /* se escribe a mano */ }
        if (B.tk !== t) return; t.reading = false; paint();
    }
    function addTodoDoc(kind) {
        const t = B.tk; if (!t) return;
        pickFile(kind, async (d) => {
            if (B.tk !== t) return;
            t.busy = true; t.up = kind; t.error = ''; paint();
            try {
                await H.api('PUT', `/fin/buy/buys/${t.id}/docs/${kind}`, d.blob, d.type); if (B.tk !== t) return;
                t.busy = false; t.up = ''; F().touched(); B.stale = true;
                await refreshTodo(); if (B.tk === t) await readInto(t, kind, d);
            } catch (e) { t.busy = false; t.up = ''; if (H.fail(e, true) || B.tk !== t) return; t.error = H.errText(e); paint(); }
        });
    }
    function todoView() {
        const t = B.tk; const head = `<div class="fin-head"><button type="button" class="mi-btn ghost small" data-act="buy-todo-back">‹ ${esc(T('by_todo_back'))}</button></div>`;
        if (!t || !t.item) return head + (t && t.error ? errLine(t.error) : spin());
        const it = t.item; const f = t.form; const card = it.account === 'debit' || it.account === 'credit';
        const top = `<section class="mi-card by-todo-top"><div class="by-todo-h"><span class="by-ic">${F().catIcon(it.category)}</span><span class="by-body"><b>${esc(it.item || catName(it.category))}</b><small>${esc(`${F().dateLabel(it.date)} · ${F().accName(it.account)}`)}</small></span><span class="by-amt">${esc(money(it.amountCents))}</span></div><div class="by-bar" aria-hidden="true"><i style="width:${Math.round((it.settled / it.total) * 100)}%"></i></div><small class="mi-muted">${esc(T('by_todo_prog', { n: it.settled, t: it.total }))}</small></section>`;
        const rows = KINDS.map((kind) => {
            const have = it.have.includes(kind); const none = it.none.includes(kind); const name = T(`by_d_${kind}`); const fromNote = kind === 'ticket_buy' && it.receipt;
            const state = t.up === kind ? T('by_todo_up') : have ? T(fromNote ? 'by_todo_photo' : 'by_todo_have') : none ? T('by_todo_nostate') : T('by_missing');
            const link = have ? (fromNote ? '' : `<button type="button" class="fc-link" data-act="buy-doc-del-ask" data-value="${kind}">${esc(T('by_todo_rm'))}</button>`) : `<button type="button" class="fc-link" data-act="${none ? 'buy-todo-undo' : 'buy-todo-no'}" data-value="${kind}">${esc(T(none ? 'by_todo_undo' : 'by_todo_no'))}</button>`;
            const side = have ? `<button type="button" class="mi-btn small ghost" data-act="buy-todo-view" data-value="${kind}">${esc(T('by_view'))}</button>` : t.ready && !none ? `<button type="button" class="mi-btn small ghost" data-act="buy-todo-add" data-value="${kind}" aria-label="${esc(T('by_doc_add', { d: name }))}">${IC.plus}<span>${esc(T('by_add'))}</span></button>` : '';
            return `<div class="by-ev${have ? ' have' : ''}${none ? ' none' : ''}"><span class="by-ic">${IC[kind]}</span><span class="by-body"><b>${esc(name)}</b><span class="by-ev-sub"><small>${esc(state)}</small>${link}</span></span>${side}</div>`;
        }).join('');
        const places = t.places.length ? `<span class="by-lbl">${esc(T('by_todo_places'))}</span><div class="fin-chiprow" data-keepx="by-places">${t.places.map((p, i) => `<button type="button" data-act="buy-todo-place" data-value="${i}" aria-pressed="${f.merchant === p.merchant}">${esc(p.merchant)}</button>`).join('')}</div>` : '';
        const field = (id, key, label, attrs) => `<div class="mi-field"><label for="mi-buy-td-${id}">${esc(T(label))}</label><input id="mi-buy-td-${id}" data-bf="td_${id}" value="${esc(f[key])}" autocomplete="off" ${attrs}></div>`;
        const extra = `<div class="by-two">${field('time', 'time', 'by_f_time', 'type="time"')}${card ? field('last4', 'last4', 'by_f_last4', 'type="text" inputmode="numeric" maxlength="4"') : ''}</div>`;
        const data = `<form class="mi-card by-form" id="mi-buy-todo-form" novalidate><h2>${esc(T('by_todo_ticket'))}</h2>${t.reading ? `<p class="mi-muted" role="status">${esc(T('by_todo_reading'))}</p>` : t.note ? `<p class="mi-muted" role="status">${esc(t.note)}</p>` : ''}${places}${field('merchant', 'merchant', 'by_f_merchant', 'type="text" maxlength="60"')}${field('item', 'item', 'by_f_item', 'type="text" maxlength="80"')}${extra}<button type="submit" class="mi-btn" data-act="buy-todo-save" ${t.busy ? 'disabled' : ''}>${esc(T('by_todo_save'))}</button></form>`;
        return `${head}${top}${errLine(t.error)}<h2 class="by-group">${esc(T('by_todo_docs'))}</h2><section class="mi-card by-evs">${rows}</section>${data}<button type="button" class="mi-btn ghost by-none" data-act="buy-todo-none" ${t.busy ? 'disabled' : ''}>${esc(T('by_todo_none'))}</button>`;
    }

    function homeView() {
        if (!B.data && !B.error && !offline()) return `<h1 class="mi-sr">${esc(T('fd_back'))}</h1>${spin()}`;
        return X.view('home');
    }
    function view() {
        const tab = SH ? SH.tab() : 'list';
        if (tab === 'cart' || tab === 'order') return (offline() ? `<p class="mi-note" role="status">${esc(T('by_offline'))}</p>` : '') + SH.view();
        if (B.page === 'form' && B.form) return formView();
        if (B.page === 'item') return itemView();
        if (B.page === 'docs') return docsView();
        if (B.page === 'review' && B.review) return reviewView();
        if (B.page === 'buy') return buyView();
        if (B.page === 'todo') return todoView();
        if (B.page === 'hist') return histView();
        if (B.page === 'mv') return mvView();
        if (B.page === 'wiz') return X.view('wiz');
        if (B.page === 'super' && G) return G.view();
        if (B.page === 'list') return listView();
        return homeView();
    }

    // ---- ventanas ----
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const two = (yesAct, yesText, attrs) => `<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${yesAct}"${attrs || ''}>${esc(yesText)}</button></div>`;
        if (SH && /^buy-s-/.test(m.type)) return SH.modal(m);
        if (G && /^buy-sm-/.test(m.type)) return G.modal(m);
        if (m.type === 'buy-del') return shell(`<h2>${esc(T('by_remove_ask', { n: m.name }))}</h2>${two('buy-del-do', T('by_remove_yes'))}`);
        if (m.type === 'buy-docdel') return shell(`<h2>${esc(T('by_del_doc_ask', { d: T(`by_d_${m.kind}`) }))}</h2>${two('buy-doc-del-do', T('by_del_doc_yes'), ` data-value="${m.kind}"`)}`);
        if (m.type === 'buy-dup') return shell(`<h2>${esc(T('by_dup_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('by_dup', { v: money(m.existing.amountCents), cat: catName(m.existing.category) }))}</p><button type="button" class="mi-btn block" data-act="buy-same">${esc(T('by_dup_same'))}</button><button type="button" class="mi-btn ghost block" data-act="buy-other">${esc(T('by_dup_other'))}</button>`);
        if (m.type === 'buy-view') {
            const name = T(`by_d_${m.kind}`);
            const body = !m.url ? (m.error ? errLine(m.error) : spin()) : m.mime.startsWith('image/') ? `<div class="fin-ticket"><img src="${esc(m.url)}" alt="${esc(name)}"></div>`
                : m.mime === 'application/pdf' ? `${navigator.pdfViewerEnabled === true ? `<iframe class="by-pdf" src="${esc(m.url)}#view=FitH" title="${esc(name)}"></iframe>` : `<a class="mi-btn block" href="${esc(m.url)}" target="_blank" rel="noopener">${esc(T('by_open_pdf'))}</a>`}<a class="mi-btn ghost block" href="${esc(m.url)}" download="documento.pdf">${esc(T('by_download'))}</a>`
                    : `<a class="mi-btn ghost block" href="${esc(m.url)}" download="factura.xml">${esc(T('by_download'))}</a>`;
            return shell(`<h2>${esc(name)}</h2>${body}<button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('by_close'))}</button>`);
        }
        return '';
    }

    // ---- archivos ----
    function pickFile(kind, done) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = ACCEPT[kind]; el.hidden = true;
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) prepare(kind, file).then(done).catch((e) => { H.toast(T(e && e.code ? `e_${e.code}` : 'e_DOC_BAD')); }); });
        document.body.appendChild(el); el.click();
    }
    const asDataUrl = (blob) => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(blob); });
    // una foto se reduce en el teléfono (máx. 1600 px, JPEG); un PDF o un XML van tal cual
    async function prepare(kind, file) {
        const name = String(file.name || '').toLowerCase(); const type = String(file.type || '').toLowerCase();
        if (kind === 'xml') { if (!/\.xml$/.test(name) && !/xml/.test(type)) throw { code: 'DOC_TYPE' }; if (file.size > 1024 * 1024) throw { code: 'XML_TOO_BIG' }; return { blob: file, type: 'application/xml', thumb: '' }; }
        if (type === 'application/pdf' || /\.pdf$/.test(name)) { if (kind === 'photo') throw { code: 'DOC_TYPE' }; if (file.size > 3 * 1024 * 1024) throw { code: 'DOC_TOO_BIG' }; return { blob: file, type: 'application/pdf', thumb: '' }; }
        if (kind === 'pdf') throw { code: 'DOC_TYPE' };
        const url = await asDataUrl(file);
        const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }).catch(() => { throw { code: 'DOC_BAD' }; });
        const draw = (max, q) => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k)); const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height); return cv; };
        // un ticket largo se deja más alto para que las letras chicas se sigan leyendo
        const tall = img.naturalHeight > img.naturalWidth * 1.8;
        const blob = await new Promise((ok) => draw(tall ? 2600 : 1800, 0.85).toBlob(ok, 'image/jpeg', 0.85));
        if (!blob) throw { code: 'DOC_BAD' };
        return { blob, type: 'image/jpeg', thumb: draw(120, 0.7).toDataURL('image/jpeg', 0.7) };
    }

    // ---- leer ----
    const blankReview = () => ({ total: '', item: B.wantName, merchant: B.netMerchant, date: today(), time: '', account: 'cash', last4: '', category: B.wantCategory, read: false, found: false, readTotal: 0, payTotal: 0, otherCurrency: '', toInv: false, attachTo: 0, uid: F().newUid(), error: '' });
    async function readDocs() {
        const run = ++B.run; const got = {}; B.error = '';
        for (const kind of READABLE) {
            const d = B.docs[kind]; if (!d) continue;
            B.reading = kind; paint();
            try { const out = await H.api('POST', `/fin/buy/read?kind=${kind}`, d.blob, d.type); got[kind] = out.fields || {}; }
            catch (e) { if (run !== B.run) return; if (H.fail(e, true)) return; H.toast(`${T(`by_d_${kind}`)}: ${H.errText(e)}`); }
            if (run !== B.run || B.page !== 'docs') return;
        }
        B.reading = '';
        const pick = (field) => { for (const kind of ORDER[field]) if (got[kind] && got[kind][field] !== undefined) return got[kind][field]; return ''; };
        const r = blankReview(); r.read = true;
        const total = pick('totalCents'); const date = pick('date'); const account = pick('account');
        r.found = !!(total || pick('merchant') || date);
        if (total) { r.total = F().shortAmount(total); r.readTotal = total; }
        if (got.ticket_pay && got.ticket_pay.totalCents) r.payTotal = got.ticket_pay.totalCents;
        r.merchant = pick('merchant') || B.netMerchant; if (date) r.date = date; r.time = pick('time') || '';
        if (account) r.account = account; const last4 = pick('last4'); if (last4) { r.last4 = last4; if (!account) r.account = 'debit'; }
        r.otherCurrency = (got.xml && got.xml.otherCurrency) || '';
        if (!r.category) r.category = pick('category') || 'other_exp';
        B.review = r; B.page = 'review'; paint(); window.scrollTo(0, 0);
    }

    // ---- guardar ----
    async function submitForm() {
        await saveWant();
    }
    async function saveWant() {
        const f = B.form; if (!f || f.busy) return;
        if (!f.name.trim()) { f.error = T('e_WANT_NAME'); paint(); return; }
        if (f.amount.trim() && F().parseAmount(f.amount) === null) { f.error = T('e_AMOUNT'); paint(); return; }
        f.busy = true; f.error = ''; paint();
        const body = { uid: f.uid, name: f.name, amount: f.amount.trim() ? F().normAmount(f.amount) : '', due: f.keepDue && f.when === f.whenWas ? f.due : dueFor(f.when), category: f.category, need: f.need };
        try {
            const out = await H.api(f.id ? 'PUT' : 'POST', f.id ? `/fin/buy/wants/${f.id}` : '/fin/buy/wants', body);
            if (B.data) { B.data.wants = B.data.wants.filter((w) => w.id !== out.want.id).concat(out.want); }
            B.form = null; B.wantId = out.want.id; B.stale = true; H.toast(T(f.id ? 'by_saved_edit' : 'by_added'));
            if (f.id) B.page = 'item'; else showCart();
            paint(); window.scrollTo(0, 0); load(true);
        } catch (e) { if (H.fail(e, true)) return; f.busy = false; f.error = H.errText(e); paint(); }
    }
    function showCart() { B.page = 'home'; B.base = 'home'; if (SH) SH.openCart(); else B.page = 'list'; }
    const release = () => { const el = document.activeElement; if (el && el.blur) el.blur(); }; // con la caja tomada no se cambiaría de pantalla
    // «Comprar ya»: se va directo a anotar la compra (comprobantes y total); queda como gasto
    function startBuy(o) {
        release(); if (SH) SH.close();
        Object.assign(B, { fromWiz: !!o.fromWiz, detail: o.detail || null, wantId: o.wantId || 0, wantName: o.name, wantCategory: o.category, wantAmount: o.cents, netId: '', netMerchant: o.fromWiz ? o.store || '' : '', netNeed: o.need || '', docs: {}, review: null, form: null, error: '', reading: '', from: 'list' });
        B.page = 'docs'; paint(); window.scrollTo(0, 0);
    }
    function buyNow() {
        const f = B.form; if (!f || f.busy) return;
        if (!f.name.trim()) { f.error = T('e_WANT_NAME'); refreshForm(); return; }
        if (f.amount.trim() && F().parseAmount(f.amount) === null) { f.error = T('e_AMOUNT'); refreshForm(); return; }
        startBuy({ name: f.name.trim(), category: f.category, cents: formAmount(f), need: f.need });
    }
    // «Guardar en Posibles compras»: lo de un aliado va a su pedido; lo demás, a la lista
    async function saveWiz() {
        if (B.quick) return; release();
        const d = X.saveData(); if (!d) { paint(); return; }
        if (d.ally) { if (SH) SH.put(d.ally.linkId, d.ally.productId, d.ally.qty); X.done(); H.toast(T('fd_saved')); showCart(); paint(); window.scrollTo(0, 0); return; }
        B.quick = true;
        try {
            const out = d.id ? await H.api('PUT', `/fin/buy/wants/${d.id}`, d.body) : await H.api('POST', '/fin/buy/wants', d.body);
            B.quick = false; if (B.data) B.data.wants = B.data.wants.filter((w) => w.id !== out.want.id).concat(out.want);
            X.done(); B.stale = true; H.toast(T(d.id ? 'by_saved_edit' : 'fd_saved'));
            if (d.id) { B.wantId = out.want.id; B.page = 'item'; } else showCart();
            paint(); window.scrollTo(0, 0); load(true);
        } catch (e) { B.quick = false; if (H.fail(e, true)) return; X.fail(H.errText(e)); paint(); }
    }
    // no cabe: desde el paso 3 se puede convertir en meta de ahorro
    async function wizGoal() {
        const d = X.goalData(); if (!d || B.quick) return; release(); B.quick = true;
        try {
            await H.api('POST', '/fin/goals', { name: Array.from(d.name).slice(0, 40).join(''), target: F().normAmount(d.amount) });
            B.quick = false; X.done(); F().touched(); H.toast(T('by_goal_made')); B.page = 'home'; B.base = 'home'; paint(); window.scrollTo(0, 0); load(true);
        } catch (e) { B.quick = false; if (H.fail(e, true)) return; X.fail(H.errText(e)); paint(); }
    }
    // la barra de Compras: categorías, posibles compras, historial y facturas
    function openTab(v) {
        release();
        if (v === 'cart') { showCart(); paint(); return; }
        if (SH) SH.close();
        if (v === 'super' && G) { B.page = 'super'; B.base = 'home'; B.error = ''; G.open(); paint(); if (B.stale) load(); return; }
        if (v === 'hist') Object.assign(B, { histFrom: 'list', from: 'list', hist: { months: 6, filter: 'all', q: '', month: '', shown: 30 }, page: 'hist' });
        else B.page = v === 'docs' ? 'list' : 'home';
        B.base = 'home'; B.error = ''; paint(); if (B.stale) load();
    }
    // lo que no cabe este mes, como meta de ahorro (Mi perfil › Metas)
    async function makeGoal() {
        const f = B.form; if (!f || f.busy) return;
        const cents = formAmount(f); if (!f.name.trim() || cents === null) return;
        f.busy = true; f.error = ''; refreshForm();
        try {
            await H.api('POST', '/fin/goals', { name: Array.from(f.name.trim()).slice(0, 40).join(''), target: F().normAmount(f.amount) });
            B.form = null; F().touched(); H.toast(T('by_goal_made')); goBase(); load(true);
        } catch (e) { if (H.fail(e, true)) return; f.busy = false; f.error = H.errText(e); refreshForm(); }
    }
    // «necesario o gusto»: en lo que escribe, en su lista o en un gasto ya hecho
    async function setNeed(value) {
        if (B.page === 'form' && B.form) { B.form.need = value; refreshForm(); return; }
        if (B.page === 'wiz') { X.setNeed(value); paint(); return; }
        if (B.page === 'item') {
            const w = want(); if (!w || w.need === value) return;
            try { const out = await H.api('PUT', `/fin/buy/wants/${w.id}`, { uid: w.uid, name: w.name, amount: w.amountCents === null ? '' : F().normAmount(F().shortAmount(w.amountCents)), due: w.due, category: w.category, need: value }); B.data.wants = B.data.wants.map((x) => (x.id === out.want.id ? out.want : x)); } catch (e) { if (H.fail(e)) return; }
            paint(); return;
        }
        const id = B.page === 'buy' && B.buy ? B.buy.movement.id : B.page === 'mv' ? B.mvId : 0; if (!id) return;
        try {
            await H.api('PUT', `/fin/movements/${id}/need`, { need: value });
            if (B.data && B.data.history) B.data.history = B.data.history.map((e) => (e.id === id ? { ...e, need: value } : e));
            if (B.buy && B.buy.movement.id === id) B.buy.movement.need = value;
        } catch (e) { if (H.fail(e)) return; }
        paint();
    }
    async function submitBuy(extra) {
        const r = B.review; if (!r || B.saving) return;
        if (F().parseAmount(r.total) === null) { r.error = T('e_AMOUNT'); paint(); return; }
        if (!r.item.trim()) { r.error = T('e_WANT_NAME'); paint(); return; }
        if (r.account !== 'cash' && r.last4 && !/^\d{4}$/.test(r.last4)) { r.error = T('e_CARD_LAST4'); paint(); return; }
        B.saving = true; r.error = ''; paint();
        const body = { uid: r.uid, amount: F().normAmount(r.total), category: r.category, account: r.account, date: r.date, item: r.item, merchant: r.merchant, time: r.time, last4: r.account === 'cash' ? '' : r.last4, wantId: B.wantId, ...(B.detail ? { detail: B.detail } : {}), ...(extra || {}) };
        let out;
        try { out = await H.api('POST', '/fin/buy/buys', body); }
        catch (e) {
            B.saving = false;
            if (H.fail(e, true)) return;
            if (e.code === 'DUPLICATE_SUSPECT' && e.existing) { S.modal = { type: 'buy-dup', existing: e.existing }; H.render(); return; }
            r.error = H.errText(e); paint(); return;
        }
        const id = out.movement.id; const failed = [];
        if (out.docsReady) {
            for (const kind of KINDS) {
                const d = B.docs[kind]; if (!d) continue;
                try { await H.api('PUT', `/fin/buy/buys/${id}/docs/${kind}`, d.blob, d.type); } catch (e) { if (e && e.code === 'UNAUTHENTICATED') { H.fail(e); return; } failed.push(T(`by_d_${kind}`)); }
            }
        }
        const toInv = r.toInv ? await passToInvoices(r, id) : '';
        if (B.netId) X.removeNet(B.netId);
        if (B.netNeed) H.api('PUT', `/fin/movements/${id}/need`, { need: B.netNeed }).catch(() => {});
        B.netId = ''; B.netMerchant = ''; B.netNeed = '';
        F().touched();
        B.saving = false; B.docs = {}; B.review = null; B.wantId = 0; B.stale = true; B.detail = null;
        if (B.fromWiz) { X.done(); B.fromWiz = false; }
        H.toast(failed.length ? T('by_doc_fail', { d: failed.join(', ') }) : toInv === 'ok' ? T('by_saved_inv') : toInv === 'rfc' ? T('by_inv_rfc') : toInv === 'fail' ? T('by_inv_fail') : T('by_saved'));
        openBuy(id); load(true);
    }
    // la misma compra en Facturas, para pedir su factura: gasto rápido y sus documentos (el XML se revisa allá). Ahí mismo se recuerda, así que aquí ya no se avisa
    async function passToInvoices(r, movementId) {
        try {
            const out = await H.api('POST', '/inv/expenses/quick', { uid: F().newUid(), merchant: (r.merchant || r.item).slice(0, 60), amount: F().normAmount(r.total), purchasedOn: r.date, payMethod: r.account });
            const exp = out.expense.id;
            for (const [kind, num] of [['ticket_buy', '1'], ['ticket_pay', '1'], ['pdf', '1'], ['photo', 'new']]) {
                const d = B.docs[kind]; if (!d) continue;
                try { await H.api('PUT', `/inv/expenses/${exp}/docs/${kind}/${num}`, d.blob, d.type); } catch { /* ese documento queda solo en Finanzas */ }
            }
            try { await H.api('PUT', `/fin/buy/buys/${movementId}`, { noInvoice: true }); } catch { /* se avisará también desde Finanzas */ }
            return 'ok';
        } catch (e) { return e && e.code === 'ENTITY' ? 'rfc' : 'fail'; }
    }
    async function openBuy(id, keepDocs) {
        B.docsOpen = !!keepDocs; B.page = 'buy'; B.buyId = id; B.buy = null; B.error = ''; paint(); window.scrollTo(0, 0);
        try { const out = await H.api('GET', `/fin/buy/buys/${id}`); if (B.buyId !== id) return; B.buy = out; } catch (e) { if (H.fail(e, true)) return; if (B.buyId !== id) return; B.error = H.errText(e); }
        paint();
    }
    async function addSavedDoc(kind) {
        const id = B.buyId;
        pickFile(kind, async (d) => {
            try { const out = await H.api('PUT', `/fin/buy/buys/${id}/docs/${kind}`, d.blob, d.type); if (B.buy && B.buyId === id) { B.buy.buy = out.buy; B.error = ''; } B.stale = true; F().touched(); }
            catch (e) { if (H.fail(e, true)) return; B.error = H.errText(e); }
            paint();
        });
    }
    async function viewDoc(kind) {
        const id = B.buyId; const m = { type: 'buy-view', kind, url: '', mime: '', error: '' }; S.modal = m; H.render();
        try {
            const res = await H.rawGet(`/fin/buy/buys/${id}/docs/${kind}`);
            if (!res.ok) throw { code: 'NO_FILE' };
            const blob = await res.blob(); m.mime = blob.type || '';
            m.url = m.mime.startsWith('image/') ? await asDataUrl(blob) : URL.createObjectURL(blob);
        } catch (e) { m.error = H.errText(e); }
        if (S.modal === m) H.render();
    }

    // ---- eventos ----
    function goBase() { const toCart = B.base === 'cart' && !!SH; Object.assign(B, { page: toCart ? 'home' : B.base, netId: '', netMerchant: '', netNeed: '', from: 'list', mvId: 0, form: null, docs: {}, review: null, dup: null, buy: null, buyId: 0, reading: '', error: '', saving: false, detail: null }); if (toCart) { B.base = 'home'; SH.openCart(); } B.run += 1; paint(); window.scrollTo(0, 0); if (B.stale) load(); }
    async function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id) || 0;
        if (SH && act === 'buy-s-open') { F().open({ sec: 'buy' }); SH.openOrder(id); return; } // desde la campana
        if (SH && /^buy-s-/.test(act)) { SH.click(act, el); return; }
        if (G && /^buy-sm-/.test(act)) { G.click(act, el); return; }
        const top = () => window.scrollTo(0, 0);
        const toPage = (page) => { const a = document.activeElement; if (a && a.blur) a.blur(); if (SH) SH.close(); B.page = page; paint(); top(); }; // sin soltar la caja donde se escribe no se cambiaría de pantalla
        if (act === 'buy-back') {
            if (SH && SH.tab() === 'cart') { SH.close(); paint(); top(); return; }
            if (B.page === 'list') { B.base = 'home'; toPage('home'); return; }
            if (B.page === 'wiz') { release(); if (X.back()) { paint(); top(); } else if (X.editing()) toPage('item'); else { B.base = 'home'; toPage('home'); } return; }
            if (B.page === 'docs' && B.fromWiz) { Object.assign(B, { docs: {}, error: '', reading: '', fromWiz: false }); B.run += 1; toPage('wiz'); return; }
            if (B.page === 'item' && B.base !== 'cart') B.base = 'list';
            if (B.page === 'docs' && B.netId) { goBase(); if (SH) { SH.openCart(); paint(); } return; }
        }
        switch (act) {
            case 'buy-open-cart': if (!onScreen()) F().goSec('buy'); release(); showCart(); paint(); top(); break;
            case 'buy-to-cart': break; // lo manda el formulario
            case 'buy-now': buyNow(); break;
            case 'buy-f-tab': openTab(v); break;
            case 'buy-f-new': X.start(''); B.base = 'home'; toPage('wiz'); break;
            case 'buy-f-cat': X.start(v); B.base = 'home'; toPage('wiz'); break;
            case 'buy-f-next': release(); X.next(); paint(); top(); break;
            case 'buy-f-catopen': release(); X.catOpen(); paint(); break;
            case 'buy-f-why': release(); X.why(v); paint(); break;
            case 'buy-f-needflip': release(); X.flipNeed(); paint(); break;
            case 'buy-f-add': release(); X.add(v); paint(); { const i = document.getElementById('mi-find-q'); if (i) i.focus(); } break;
            case 'buy-f-edit': release(); X.edit(Number(v)); paint(); break;
            case 'buy-f-rm': release(); X.rm(Number(v)); paint(); break;
            case 'buy-f-price': release(); X.price(); paint(); { const i = document.getElementById('mi-find-price'); if (i) i.focus(); } break;
            case 'buy-f-kind': release(); X.kind(v); paint(); break;
            case 'buy-f-mode': release(); X.mode(v); paint(); break;
            case 'buy-f-line': release(); X.line(Number(v)); paint(); top(); break;
            case 'buy-f-whenopen': release(); X.whenOpen(); paint(); break;
            case 'buy-f-again': X.again(el.dataset.q || ''); paint(); break;
            case 'buy-f-photo': release(); X.pickPhoto(true, showPhoto); break;
            case 'buy-f-image': release(); X.pickPhoto(false, showPhoto); break;
            case 'buy-f-photo-clear': X.clearPhoto(); paint(); break;
            case 'buy-f-link': release(); X.openLink(); paint(); pasteLink(); break;
            case 'buy-f-paste': pasteLink(); break;
            case 'buy-f-nolink': release(); X.noLink(); paint(); break;
            case 'buy-f-allies': release(); X.browse(); paint(); top(); break;
            case 'buy-f-src': X.src(v); paint(); break;
            case 'buy-f-pick': release(); S.modal = null; X.pick(id, Number(v), Number(el.dataset.qty) || 0); H.render(); top(); break; // viene del botón «Escoger» de la pantalla del producto
            case 'buy-f-web': X.seen(v); setTimeout(paint, 400); break; // primero se abre la tienda; luego se marca
            case 'buy-f-own': X.own(); paint(); { const i = document.getElementById('mi-find-store'); if (i) i.focus(); } break;
            case 'buy-f-when': release(); X.when(v); paint(); break;
            case 'buy-f-qminus': X.qty(-1); paint(); break;
            case 'buy-f-qplus': X.qty(1); paint(); break;
            case 'buy-f-save': saveWiz(); break;
            case 'buy-f-now': {
                release(); const d = X.buyData(); if (!d) { paint(); break; }
                if (d.ally) { paint(); const b = document.querySelector('.fd-direct'); if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break; }
                startBuy({ ...d, fromWiz: true }); break;
            }
            case 'buy-f-del': X.removeNet(v); paint(); break;
            case 'buy-f-got': {
                const item = X.bought(v); if (!item) { paint(); break; }
                if (SH) SH.close();
                Object.assign(B, { wantId: 0, wantName: item.name, wantCategory: item.category, wantAmount: item.priceCents, netId: v ? item.id : '', netMerchant: item.store, netNeed: item.need, docs: {}, review: null, error: '', from: 'list' });
                B.fromWiz = false; B.detail = null; B.page = 'docs'; paint(); top(); break;
            }
            case 'buy-open': F().open({ sec: 'buy' }); break; // desde la campana
            case 'buy-todo-open': if (!onScreen()) F().goSec('buy'); if (SH) SH.close(); openTodo(id); break; // desde «Anotar»
            case 'buy-todo-back': B.tk = null; F().goSec('add', 'done'); break;
            case 'buy-todo-more': B.todo.all = !B.todo.all; H.render(); break;
            case 'buy-todo-reopen': reopenTodo(id); break;
            case 'buy-todo-add': addTodoDoc(v); break;
            case 'buy-todo-view': viewDoc(v); break;
            case 'buy-todo-no': todoAct({ kind: v, none: true }); break;
            case 'buy-todo-undo': todoAct({ kind: v, none: false }); break;
            case 'buy-todo-none': closeTodo(); break;
            case 'buy-todo-place': { const t = B.tk; const place = t && t.places[Number(v)]; if (!place || !t.form) break; t.form.merchant = place.merchant; if (!t.form.item) t.form.item = place.item; paint(); break; }
            case 'buy-open-buy': if (!onScreen()) F().goSec('buy'); B.from = 'list'; openBuy(id, el.dataset.docs === '1'); break; // desde «Movimientos» o desde la lista
            case 'buy-retry': B.error = ''; load(true); paint(); break;
            case 'buy-more': B.allDone = !B.allDone; paint(); break;
            case 'buy-add': B.offersOpen = false; B.base = SH && SH.tab() === 'cart' ? 'cart' : B.base; if (SH) SH.close(); B.form = { id: 0, uid: F().newUid(), name: '', amount: '', when: 'month', category: 'other_exp', need: '', picked: false, due: '', keepDue: false, error: '', busy: false }; B.page = 'form'; paint(); window.scrollTo(0, 0); { const i = document.getElementById('mi-buy-what'); if (i) i.focus(); } break;
            case 'buy-open-item': B.from = 'list'; B.base = SH && SH.tab() === 'cart' ? 'cart' : 'list'; if (SH) SH.close(); B.wantId = id; B.page = 'item'; paint(); window.scrollTo(0, 0); break;
            case 'buy-back': if (B.page === 'hist') { if (B.from === 'hist-form' && B.form) { B.page = 'form'; B.from = 'list'; paint(); } else goBase(); window.scrollTo(0, 0); } else if ((B.page === 'mv' || B.page === 'buy') && B.from === 'hist') { B.page = 'hist'; B.from = B.histFrom || 'list'; B.buy = null; B.error = ''; paint(); window.scrollTo(0, 0); } else if ((B.page === 'docs') && want()) { B.page = 'item'; B.docs = {}; B.error = ''; B.reading = ''; B.run += 1; paint(); } else if (B.page === 'review') { B.page = 'docs'; B.review = null; paint(); } else if (B.page === 'form' && B.form && B.form.id) { B.form = null; B.page = 'item'; paint(); } else goBase(); break;
            case 'buy-edit': { const w = want(); if (!w) break; if (w.detail) { X.load(w, whenOf(w.due)); toPage('wiz'); break; } B.form = { id: w.id, uid: w.uid, name: w.name, amount: w.amountCents === null ? '' : F().shortAmount(w.amountCents), when: whenOf(w.due), whenWas: whenOf(w.due), category: w.category, need: w.need, picked: true, due: w.due, keepDue: true, error: '', busy: false }; B.offersOpen = false; B.page = 'form'; paint(); window.scrollTo(0, 0); break; }
            case 'buy-sugg': { const e = A.hist().find((x) => x.id === id); if (!e || !B.form) break; Object.assign(B.form, { name: e.name, amount: F().shortAmount(e.amountCents), category: e.category, need: e.need, picked: true }); H.render(); break; }
            case 'buy-offers': B.offersOpen = !B.offersOpen; refreshForm(); break;
            case 'buy-goal': if (B.page === 'wiz') wizGoal(); else makeGoal(); break;
            case 'buy-need': setNeed(v); break;
            case 'buy-hist': { const q = el.dataset.q || ''; B.histFrom = B.page === 'form' ? 'hist-form' : 'list'; B.from = B.histFrom; B.hist = { months: q ? 12 : 6, filter: 'all', q, month: '', shown: 30 }; B.page = 'hist'; paint(); window.scrollTo(0, 0); if (B.stale) load(); break; }
            case 'buy-hfilter': Object.assign(B.hist, { filter: v, month: '', shown: 30 }); paint(); break;
            case 'buy-hrange': Object.assign(B.hist, { months: Number(v) || 6, month: '', shown: 30 }); paint(); break;
            case 'buy-hclear': Object.assign(B.hist, { q: '', month: '', shown: 30 }); paint(); break;
            case 'buy-hmonth': B.hist.month = B.hist.month === v ? '' : v; B.hist.shown = 30; paint(); break;
            case 'buy-hmore': B.hist.shown += 30; paint(); break;
            case 'buy-mv': { const e = A.hist().find((x) => x.id === id); if (!e) break; B.from = B.page === 'hist' ? 'hist' : 'list'; B.error = ''; if (e.bought) openBuy(id); else { B.mvId = id; B.page = 'mv'; paint(); window.scrollTo(0, 0); } break; }
            case 'buy-docs-toggle': B.docsOpen = !B.docsOpen; paint(); break;
            case 'buy-cat': if (B.page === 'wiz') { release(); X.setCategory(v); paint(); } else if (B.page === 'form' && B.form) { B.form.category = v; B.form.picked = true; refreshForm(); } else if (B.review) { B.review.category = v; paint(); } break;
            case 'buy-acc': if (B.review) { B.review.account = v; paint(); } break;
            case 'buy-del-ask': { const w = want(); if (w) { S.modal = { type: 'buy-del', name: w.name }; H.render(); } break; }
            case 'buy-del-do': S.modal = null; try { await H.api('DELETE', `/fin/buy/wants/${B.wantId}`); if (B.data) B.data.wants = B.data.wants.filter((w) => w.id !== B.wantId); H.toast(T('by_removed')); F().touched(); goBase(); } catch (e) { if (H.fail(e)) return; H.render(); } break;
            case 'buy-bought': { const w = want(); if (!w) break; B.fromWiz = false; B.detail = null; B.netId = ''; B.netMerchant = w.store || ''; B.netNeed = ''; B.wantName = w.name; B.wantCategory = w.category; B.wantAmount = w.amountCents; B.docs = {}; B.error = ''; B.page = 'docs'; paint(); window.scrollTo(0, 0); break; }
            case 'buy-doc-pick': pickFile(v, (d) => { if (B.page !== 'docs') return; B.docs[v] = d; B.error = ''; paint(); }); break;
            case 'buy-doc-clear': delete B.docs[v]; paint(); break;
            case 'buy-read': readDocs(); break;
            case 'buy-manual': { const r = blankReview(); if (B.wantAmount) r.total = F().shortAmount(B.wantAmount); B.review = r; B.page = 'review'; paint(); window.scrollTo(0, 0); break; }
            case 'buy-use-total': if (B.review) { B.review.total = F().shortAmount(B.review.payTotal); B.review.readTotal = B.review.payTotal; paint(); } break;
            case 'buy-same': { const m = S.modal; S.modal = null; H.render(); if (m && m.existing) { B.review.attachTo = m.existing.id; submitBuy({ attachTo: m.existing.id }); } break; }
            case 'buy-other': S.modal = null; H.render(); submitBuy({ force: true }); break;
            case 'buy-doc-add': addSavedDoc(v); break;
            case 'buy-doc-view': viewDoc(v); break;
            case 'buy-doc-del-ask': S.modal = { type: 'buy-docdel', kind: v }; H.render(); break;
            case 'buy-doc-del-do': S.modal = null; try { const out = await H.api('DELETE', `/fin/buy/buys/${B.buyId}/docs/${v}`); if (B.buy) B.buy.buy = out.buy; B.stale = true; F().touched(); if (B.page === 'todo') await refreshTodo(); } catch (e) { if (H.fail(e)) return; } H.render(); break;
            case 'buy-noinv': if (B.buy) { try { const out = await H.api('PUT', `/fin/buy/buys/${B.buyId}`, { noInvoice: !B.buy.buy.noInvoice }); B.buy.buy = out.buy; B.stale = true; } catch (e) { if (H.fail(e)) return; } paint(); } break;
            default: break;
        }
    }
    // la foto va cambiando (leyendo → código): se repinta el paso y, si estaba escribiendo, se regresa el cursor a su caja
    function showPhoto() {
        if (!onScreen() || S.modal || B.page !== 'wiz') return;
        const a = document.activeElement; const id = a && a.id && a.id.startsWith('mi-find-') ? a.id : '';
        H.render();
        const box = id ? document.getElementById(id) : null; if (box) { box.focus(); try { box.setSelectionRange(box.value.length, box.value.length); } catch { /* cajas sin cursor */ } }
    }
    // se llama dentro del toque: el teléfono solo deja leer lo copiado así
    function pasteLink() {
        X.paste().then((r) => {
            if (B.page !== 'wiz') return;
            if (r !== 'ok') { H.toast(T(r === 'none' ? 'fd_paste_none' : 'fd_paste_no')); const i = document.getElementById('mi-find-url'); if (i && r === 'no') i.focus(); return; }
            H.render();
        });
    }
    function submit(form) {
        if (G && form.id.startsWith('mi-buy-sm-')) { G.submit(form); return; }
        if (form.id === 'mi-buy-form') submitForm(); else if (form.id === 'mi-buy-review') submitBuy(); else if (form.id === 'mi-buy-todo-form') saveTodo(); else if (SH && form.id === 'mi-buy-shop-recv') SH.save();
        else if (form.id === 'mi-buy-wiz') { // «siguiente» en el teclado: del nombre pasa al precio; de ahí, al otro paso
            const price = document.getElementById('mi-find-price'); if (document.activeElement && document.activeElement.id === 'mi-find-q' && price && !price.value.trim()) { price.focus(); return; }
            release(); X.next(); paint(); window.scrollTo(0, 0);
        }
    }
    // al escribir solo se guarda el dato (sin repintar, así no se pierde el cursor)
    function input(event) {
        const el = event.target; const bf = el.dataset && el.dataset.bf; if (!bf) return false;
        if (SH && (bf === 'sq' || bf === 'spaid' || bf === 'saddr' || bf === 'sclear')) { SH.input(el); return true; }
        if (bf.startsWith('fw_')) { X.input(el); return true; }
        if (G && bf.startsWith('sm_')) { G.input(el); return true; }
        if (bf.startsWith('td_')) {
            const t = B.tk; if (!t || !t.form) return true;
            if (bf === 'td_last4') el.value = el.value.replace(/\D+/g, '').slice(0, 4);
            t.form[bf.slice(3)] = el.value; return true;
        }
        const cash = () => { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); return el.value; };
        const f = B.form; const r = B.review;
        if (B.page === 'form' && f) {
            if (bf === 'name') {
                f.name = el.value; f.error = '';
                // la categoría se adivina de lo que ya compró, mientras no la haya elegido
                if (!f.picked) { const like = A.similar(f.name)[0]; f.category = like && like.category !== 'other_exp' ? like.category : X.wordCat(f.name) || 'other_exp'; }
            } else if (bf === 'amount') f.amount = cash(); else if (bf === 'when') f.when = el.value;
            refreshForm();
        }
        else if (r) {
            if (bf === 'total') r.total = cash(); else if (bf === 'item') r.item = el.value; else if (bf === 'merchant') r.merchant = el.value; else if (bf === 'date') r.date = el.value; else if (bf === 'time') r.time = el.value;
            else if (bf === 'last4') { el.value = el.value.replace(/\D+/g, '').slice(0, 4); r.last4 = el.value; } else if (bf === 'toInv') r.toInv = el.checked;
        }
        return true;
    }

    return { view, after, enter, stale, reset, click, submit, input, change: input, modal, todoCard, todoOn: () => !!(B.todo.data && B.todo.data.docsReady), inTodo: () => B.page === 'todo' };
};
})();
