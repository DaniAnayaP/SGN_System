// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, pieza 1 (Daniel, 2026-12-18), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiNotes, y mi-app.js lo arma con lo que necesita (su estado,
// sus textos, el acceso a la API y el pintado). Las rutas están en endNotesRoutes.js (/api/public/mi/notes/*).
//   · Un mosaico «Notas» en Servicios, SOLO si el servidor dice notes.visible en /me (interruptor global abierto). Apagado: ni se pinta (sin parpadeo).
//   · Ya DENTRO del servicio la barra de abajo cambia (Daniel, 2026-12-18): en vez de Inicio · Servicios · … salen las opciones de Notas (Notas · Categorías) y, a la izquierda, «Umbral» para volver al menú inicial.
//   · Notas: lista con buscador, filtros (Todas · Fijadas · Listas) y categorías; una nota tiene título, texto y pendientes (casillas que se marcan sin abrir el editor); se puede fijar arriba. Categorías con nombre, color e ícono de listas fijas.
//   · Sin internet se puede LEER lo último visto y ESCRIBIR (crear, editar, marcar, fijar, borrar): lo escrito queda en este aparato y se manda solo al volver la señal. Solo en Notas.
//   · Solo la persona ve sus notas (nadie de SGN ni de ningún negocio). Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        n_title: 'Notas', n_tile_sub: 'Tus notas por categoría', n_navUmbral: 'Umbral', n_navUmbralAria: 'Volver a Umbral, el menú inicial', n_navNotes: 'Notas', n_navCats: 'Categorías',
        n_search: 'Buscar en tus notas', n_f_all: 'Todas', n_f_pinned: 'Fijadas', n_f_lists: 'Listas', n_f_none: 'Sin categoría', n_filters: 'Filtros', n_pinned_h: 'Fijadas', n_recent_h: 'Recientes',
        n_new: 'Nueva nota', n_empty: 'Todavía no tienes notas. Toca «Nueva nota» para escribir la primera.', n_empty_filter: 'No hay notas con este filtro.', n_empty_search: 'No encontré notas con «{q}».', n_more: 'Ver más', n_retry: 'Reintentar', n_load_err: 'No se pudo cargar. Revisa tu conexión.',
        n_offline: 'Sin conexión: ves lo último guardado en este aparato. Lo que escribas se enviará solo al volver la señal.', n_pending: 'Por enviar ({n})', n_pending_hint: 'Están guardados en este aparato y se mandan solos al volver la conexión.', n_pending_discard: 'Descartar pendientes', n_pending_ask: '¿Descartar los cambios que no se han enviado? No se podrán recuperar.',
        n_failed: 'No se pudieron enviar ({n})', n_failed_hint: 'El servidor no los aceptó. Puedes descartarlos.', n_failed_discard: 'Descartar', n_pending_tag: 'Por enviar',
        n_no_title: '(Sin título)', n_items_of: '{done} de {total}', n_edited: 'Editada {when}', n_today: 'hoy {time}', n_back: 'Notas',
        n_edit: 'Editar', n_pin: 'Fijar arriba', n_unpin: 'Soltar', n_delete: 'Borrar nota', n_del_ask: '¿Borrar esta nota? No se puede deshacer.', n_del_yes: 'Sí, borrar', n_deleted: 'Nota borrada.', n_no: 'No',
        n_f_title: 'Título', n_f_cat: 'Categoría', n_f_body: 'Texto', n_f_items: 'Pendientes', n_add_item: 'Agregar pendiente', n_item_ph: 'Escribe un pendiente', n_rm_item: 'Quitar este pendiente', n_item_done: 'Hecho', n_save: 'Guardar', n_saving: 'Guardando…', n_saved: 'Nota guardada.', n_saved_off: 'Sin conexión: la nota quedó guardada en este aparato y se enviará sola.',
        n_cancel: 'Cancelar', n_discard_ask: '¿Descartar lo que escribiste?', n_discard_yes: 'Sí, descartar', n_keep: 'Seguir escribiendo', n_pin_sw: 'Fijar arriba', n_new_title: 'Nueva nota', n_edit_title: 'Editar nota',
        n_cats_title: 'Categorías', n_cats_sub: 'Ordena tus notas por tema. Las categorías son solo tuyas.', n_cat_new: 'Nueva categoría', n_cat_edit: 'Editar categoría', n_cat_name: 'Nombre', n_cat_color: 'Color', n_cat_icon: 'Ícono', n_cat_save: 'Guardar', n_cat_del: 'Borrar categoría', n_cat_del_do: 'Sí, borrar',
        n_cat_del_ask: '¿Borrar la categoría «{name}»? Sus {n} notas no se borran: pasan a «Sin categoría».', n_cat_del_ask1: '¿Borrar la categoría «{name}»? Su nota no se borra: pasa a «Sin categoría».', n_cat_del_ask0: '¿Borrar la categoría «{name}»? No tiene notas.', n_cat_deleted: 'Categoría borrada.', n_cat_saved: 'Categoría guardada.', n_cat_only_you: 'Solo tú', n_cat_count: '{n} notas', n_cat_count1: '1 nota',
        n_cat_suggest: 'Crear categorías sugeridas', n_cat_suggest_hint: 'Casa, Trabajo, Familia, Compras, Ideas y Salud. Las puedes cambiar o borrar cuando quieras.', n_cat_empty: 'Todavía no tienes categorías.', n_cat_open: 'Ver sus notas', n_cats_made: 'Listo: se crearon tus categorías.',
        n_col_blue: 'Azul', n_col_green: 'Verde', n_col_gold: 'Dorado', n_col_red: 'Rojo', n_col_violet: 'Violeta', n_col_teal: 'Verde azulado', n_col_pink: 'Rosa', n_col_gray: 'Gris',
        n_ic_home: 'Casa', n_ic_briefcase: 'Trabajo', n_ic_heart: 'Corazón', n_ic_cart: 'Compras', n_ic_bulb: 'Idea', n_ic_health: 'Salud', n_ic_star: 'Estrella', n_ic_book: 'Libro',
        n_sug: ['Casa|blue|home', 'Trabajo|gray|briefcase', 'Familia|pink|heart', 'Compras|gold|cart', 'Ideas|violet|bulb', 'Salud|green|health'],
        n_logout_title: 'Notas sin enviar: {n}', n_logout_body: 'Si cierras sesión se pierden: al salir, lo que esté guardado sin enviar en este aparato se borra. Puedes cancelar, esperar a tener internet para que se envíen y salir después.', n_logout_cancel: 'Cancelar, seguir aquí', n_logout_yes: 'Cerrar sesión y perderlas',
        n_data_title: 'Mis datos de Notas', n_data_hint: 'Tus notas y categorías son solo tuyas: nadie de SGN ni de ningún negocio las lee. Aquí las puedes descargar o borrar.', n_data_yo: 'Tienes notas o categorías guardadas ({n}), aunque Notas no está disponible por ahora.', n_dl: 'Descargar mis notas', n_dl_done: 'Descarga lista.',
        n_del_data: 'Borrar mis datos de Notas', n_del_data_ask: 'Se borrarán TODAS tus notas, sus pendientes y tus categorías. No se puede deshacer. Escribe tu PIN para confirmar.', n_del_data_btn: 'Borrar todo', n_del_data_done: 'Listo: se borraron tus datos de Notas.',
        n_e_TITLE: 'El título puede tener hasta 120 letras.', n_e_BODY: 'El texto es demasiado largo (máximo 20 mil letras).', n_e_ITEMS: 'Hay demasiados pendientes en esta nota (máximo 200).', n_e_ITEM_TEXT: 'Un pendiente puede tener hasta 300 letras.', n_e_EMPTY: 'Escribe un título, un texto o algún pendiente.',
        n_e_CAT_NAME: 'Escribe un nombre de hasta 30 letras.', n_e_CAT_COLOR: 'Elige un color de la lista.', n_e_CAT_ICON: 'Elige un ícono de la lista.', n_e_CAT_EXISTS: 'Ya tienes una categoría con ese nombre.', n_e_CAT_NOT_FOUND: 'Esa categoría ya no existe.', n_e_CAT: 'Esa categoría no es válida.',
        n_e_NOT_FOUND: 'Eso ya no existe.', n_e_NOTES_OFF: 'Notas no está disponible por ahora.', n_e_PIN: 'El PIN debe ser de 4 a 6 números.',
    },
    en: {
        n_title: 'Notes', n_tile_sub: 'Your notes by category', n_navUmbral: 'Umbral', n_navUmbralAria: 'Back to Umbral, the main menu', n_navNotes: 'Notes', n_navCats: 'Categories',
        n_search: 'Search your notes', n_f_all: 'All', n_f_pinned: 'Pinned', n_f_lists: 'Lists', n_f_none: 'No category', n_filters: 'Filters', n_pinned_h: 'Pinned', n_recent_h: 'Recent',
        n_new: 'New note', n_empty: 'You have no notes yet. Tap “New note” to write the first one.', n_empty_filter: 'There are no notes with this filter.', n_empty_search: 'I found no notes with “{q}”.', n_more: 'See more', n_retry: 'Try again', n_load_err: 'Could not load. Check your connection.',
        n_offline: 'No connection: you see what was last saved on this device. What you write will be sent automatically when the signal returns.', n_pending: 'Waiting to be sent ({n})', n_pending_hint: 'They are saved on this device and sent automatically when the connection returns.', n_pending_discard: 'Discard pending', n_pending_ask: 'Discard the changes that have not been sent? They cannot be recovered.',
        n_failed: 'Could not be sent ({n})', n_failed_hint: 'The server did not accept them. You can discard them.', n_failed_discard: 'Discard', n_pending_tag: 'Waiting to be sent',
        n_no_title: '(Untitled)', n_items_of: '{done} of {total}', n_edited: 'Edited {when}', n_today: 'today {time}', n_back: 'Notes',
        n_edit: 'Edit', n_pin: 'Pin to top', n_unpin: 'Unpin', n_delete: 'Delete note', n_del_ask: 'Delete this note? This cannot be undone.', n_del_yes: 'Yes, delete', n_deleted: 'Note deleted.', n_no: 'No',
        n_f_title: 'Title', n_f_cat: 'Category', n_f_body: 'Text', n_f_items: 'To-dos', n_add_item: 'Add to-do', n_item_ph: 'Write a to-do', n_rm_item: 'Remove this to-do', n_item_done: 'Done', n_save: 'Save', n_saving: 'Saving…', n_saved: 'Note saved.', n_saved_off: 'No connection: the note is saved on this device and will be sent automatically.',
        n_cancel: 'Cancel', n_discard_ask: 'Discard what you wrote?', n_discard_yes: 'Yes, discard', n_keep: 'Keep writing', n_pin_sw: 'Pin to top', n_new_title: 'New note', n_edit_title: 'Edit note',
        n_cats_title: 'Categories', n_cats_sub: 'Sort your notes by topic. Categories are only yours.', n_cat_new: 'New category', n_cat_edit: 'Edit category', n_cat_name: 'Name', n_cat_color: 'Color', n_cat_icon: 'Icon', n_cat_save: 'Save', n_cat_del: 'Delete category', n_cat_del_do: 'Yes, delete',
        n_cat_del_ask: 'Delete the category “{name}”? Its {n} notes are not deleted: they move to “No category”.', n_cat_del_ask1: 'Delete the category “{name}”? Its note is not deleted: it moves to “No category”.', n_cat_del_ask0: 'Delete the category “{name}”? It has no notes.', n_cat_deleted: 'Category deleted.', n_cat_saved: 'Category saved.', n_cat_only_you: 'Only you', n_cat_count: '{n} notes', n_cat_count1: '1 note',
        n_cat_suggest: 'Create suggested categories', n_cat_suggest_hint: 'Home, Work, Family, Shopping, Ideas and Health. You can change or delete them whenever you want.', n_cat_empty: 'You have no categories yet.', n_cat_open: 'See its notes', n_cats_made: 'Done: your categories were created.',
        n_col_blue: 'Blue', n_col_green: 'Green', n_col_gold: 'Gold', n_col_red: 'Red', n_col_violet: 'Violet', n_col_teal: 'Teal', n_col_pink: 'Pink', n_col_gray: 'Gray',
        n_ic_home: 'Home', n_ic_briefcase: 'Work', n_ic_heart: 'Heart', n_ic_cart: 'Shopping', n_ic_bulb: 'Idea', n_ic_health: 'Health', n_ic_star: 'Star', n_ic_book: 'Book',
        n_sug: ['Home|blue|home', 'Work|gray|briefcase', 'Family|pink|heart', 'Shopping|gold|cart', 'Ideas|violet|bulb', 'Health|green|health'],
        n_logout_title: 'Notes not sent yet: {n}', n_logout_body: 'If you log out they are lost: when you leave, anything saved but not sent on this device is deleted. You can cancel, wait for internet so they are sent, and log out later.', n_logout_cancel: 'Cancel, stay here', n_logout_yes: 'Log out and lose them',
        n_data_title: 'My Notes data', n_data_hint: 'Your notes and categories are only yours: nobody at SGN or at any business reads them. Here you can download or delete them.', n_data_yo: 'You have notes or categories saved ({n}), even though Notes is not available right now.', n_dl: 'Download my notes', n_dl_done: 'Download ready.',
        n_del_data: 'Delete my Notes data', n_del_data_ask: 'ALL your notes, their to-dos and your categories will be deleted. This cannot be undone. Enter your PIN to confirm.', n_del_data_btn: 'Delete everything', n_del_data_done: 'Done: your Notes data was deleted.',
        n_e_TITLE: 'The title can have up to 120 letters.', n_e_BODY: 'The text is too long (20 thousand letters at most).', n_e_ITEMS: 'There are too many to-dos in this note (200 at most).', n_e_ITEM_TEXT: 'A to-do can have up to 300 letters.', n_e_EMPTY: 'Write a title, some text or a to-do.',
        n_e_CAT_NAME: 'Write a name of up to 30 letters.', n_e_CAT_COLOR: 'Choose a color from the list.', n_e_CAT_ICON: 'Choose an icon from the list.', n_e_CAT_EXISTS: 'You already have a category with that name.', n_e_CAT_NOT_FOUND: 'That category no longer exists.', n_e_CAT: 'That category is not valid.',
        n_e_NOT_FOUND: 'That no longer exists.', n_e_NOTES_OFF: 'Notes is not available right now.', n_e_PIN: 'The PIN must be 4 to 6 digits.',
    },
};

// Ayuda (Modo ayuda y recorrido «Notas»): el texto de lo que hace cada botón, con un ejemplo; mi-help.js sabe a qué botón corresponde cada uno
const HELP = {
    es: {
        h_t_notes: 'Notas', h_t_notes_sub: 'Tus notas por categoría y tus listas',
        h_s_notes1_t: 'Nueva nota', h_s_notes1_w: 'Abre una hoja en blanco para escribir una nota: título, texto y pendientes.', h_s_notes1_e: 'Anotas la lista del súper con sus casillas.',
        h_s_notes2_t: 'Buscar', h_s_notes2_w: 'Escribe una palabra y la lista muestra solo las notas que la tienen.', h_s_notes2_e: 'Escribes «dentista» y ves la nota de tu cita.',
        h_s_notes3_t: 'Filtros y categorías', h_s_notes3_w: 'Cambia entre todas, las fijadas, las listas o una categoría.', h_s_notes3_e: 'Tocas «Casa» y ves solo las notas de la casa.',
        h_s_notes4_t: 'Categorías', h_s_notes4_w: 'Aquí creas y cambias tus categorías, con su color e ícono. Son solo tuyas.', h_s_notes4_e: 'Creas «Familia» en rosa.',
        h_s_notes5_t: 'Volver a Umbral', h_s_notes5_w: 'Este botón te regresa al menú inicial de la app, donde están todos tus servicios.', h_s_notes5_e: 'Terminas de anotar y vuelves a Inicio.',
        m_nt_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_nt_umbral_e: 'Sales de Notas y regresas a Inicio.', m_nt_tab: 'Cambia de pantalla dentro de Notas: tus notas o tus categorías.', m_nt_tab_e: 'Para pasar de la lista a las categorías.',
        m_nt_filter: 'Muestra todas las notas, solo las fijadas o solo las listas con pendientes.', m_nt_filter_e: 'Solo las «Fijadas».', m_nt_catfilter: 'Muestra solo las notas de esa categoría. Tócala otra vez para ver todas.', m_nt_catfilter_e: 'Solo las de «Trabajo».',
        m_nt_new: 'Te deja elegir qué vas a escribir: una nota, una lista, un plan o un evento.', m_nt_new_e: 'Un plan para organizar la posada familiar.', m_nt_note: 'Abre esa nota para leerla.', m_nt_note_e: 'Para ver tu lista y marcar lo que ya compraste.', m_nt_more: 'Muestra más notas de la lista.', m_nt_more_e: 'Cuando tienes muchas notas.',
        m_nt_edit: 'Abre el editor de esta nota para cambiarla.', m_nt_edit_e: 'Agregas un pendiente que se te olvidó.', m_nt_pin: 'Fija la nota arriba de la lista, o la suelta.', m_nt_pin_e: 'La nota que más usas, siempre a la mano.',
        m_nt_del: 'Borra esta nota. Pide confirmación y no se puede deshacer.', m_nt_del_e: 'Una nota que ya no sirve.', m_nt_item: 'Marca o desmarca este pendiente. La nota guarda quién lo marcó.', m_nt_item_e: 'Ya compraste la leche: la marcas.',
        m_nt_idone: 'Marca este pendiente como hecho mientras editas.', m_nt_idone_e: 'Un pendiente que ya hiciste.', m_nt_pinsw: 'Si está encendida, la nota queda fija arriba de la lista.', m_nt_pinsw_e: 'Tu nota más importante.',
        m_nt_cancel: 'Sales sin guardar. Si escribiste algo, te pregunta antes.', m_nt_cancel_e: 'Te arrepentiste de lo que ibas a escribir.', m_nt_save: 'Guarda la nota. Sin internet queda en este aparato y se envía sola al volver la señal.', m_nt_save_e: 'Guardas tu nota en el metro.',
        m_nt_pickcat: 'Elige la categoría de esta nota.', m_nt_pickcat_e: '«Compras» para la lista del súper.', m_nt_additem: 'Agrega el pendiente que escribiste a la lista de la nota.', m_nt_additem_e: '«Leche» y se suma a la lista.', m_nt_rmitem: 'Quita este pendiente de la nota.', m_nt_rmitem_e: 'Uno que escribiste mal.',
        m_nt_catnew: 'Crea una categoría nueva con su nombre, color e ícono.', m_nt_catnew_e: '«Familia» en rosa con un corazón.', m_nt_catedit: 'Cambia el nombre, el color o el ícono de esta categoría.', m_nt_catedit_e: 'Pasar «Trabajo» de gris a azul.',
        m_nt_catopen: 'Abre la lista de notas de esta categoría.', m_nt_catopen_e: 'Ver las notas de «Casa».', m_nt_catsuggest: 'Crea de una vez Casa, Trabajo, Familia, Compras, Ideas y Salud. Las puedes cambiar o borrar.', m_nt_catsuggest_e: 'Empiezas con categorías ya listas.',
        m_nt_catcolor: 'Elige el color de la categoría.', m_nt_catcolor_e: 'Verde para «Salud».', m_nt_caticon: 'Elige el ícono de la categoría.', m_nt_caticon_e: 'Un corazón para «Familia».', m_nt_catdel: 'Borra la categoría. Sus notas no se borran: pasan a «Sin categoría».', m_nt_catdel_e: 'Una categoría que ya no usas.',
        m_nt_download: 'Descarga todas tus notas en un archivo de texto.', m_nt_download_e: 'Para guardar una copia.', m_nt_datadel: 'Borra todas tus notas y categorías. Pide tu PIN y no se puede deshacer.', m_nt_datadel_e: 'Empezar de cero.',
        m_nt_queue: 'Tira los cambios que están guardados en este aparato y todavía no se han enviado.', m_nt_queue_e: 'Escribiste algo sin internet y ya no lo quieres.', m_nt_failed: 'Quita el aviso de lo que el servidor no aceptó.', m_nt_failed_e: 'Una nota que ya no cabía.',
        m_nt_del_do: 'Confirma y borra la nota.', m_nt_del_do_e: 'Estás seguro de borrarla.', m_nt_discard_do: 'Sales y se pierde lo que escribiste.', m_nt_discard_do_e: 'Ya no quieres esa nota.', m_nt_queue_do: 'Confirma que se tiran los cambios sin enviar.', m_nt_queue_do_e: 'Empezar limpio.',
        m_nt_catdel_do: 'Confirma y borra la categoría.', m_nt_catdel_do_e: 'Sus notas pasan a «Sin categoría».', m_nt_logout_do: 'Cierra sesión y pierde lo que no se había enviado.', m_nt_logout_do_e: 'Solo si ya no lo necesitas.',
    },
    en: {
        h_t_notes: 'Notes', h_t_notes_sub: 'Your notes by category and your lists',
        h_s_notes1_t: 'New note', h_s_notes1_w: 'Opens a blank page to write a note: title, text and to-dos.', h_s_notes1_e: 'You write the grocery list with its checkboxes.',
        h_s_notes2_t: 'Search', h_s_notes2_w: 'Type a word and the list shows only the notes that have it.', h_s_notes2_e: 'You type “dentist” and see the note about your appointment.',
        h_s_notes3_t: 'Filters and categories', h_s_notes3_w: 'Switch between all, pinned, lists or one category.', h_s_notes3_e: 'You tap “Home” and see only the home notes.',
        h_s_notes4_t: 'Categories', h_s_notes4_w: 'Here you create and change your categories, with their color and icon. They are only yours.', h_s_notes4_e: 'You create “Family” in pink.',
        h_s_notes5_t: 'Back to Umbral', h_s_notes5_w: 'This button takes you back to the main menu of the app, where all your services are.', h_s_notes5_e: 'You finish writing and go back to Home.',
        m_nt_umbral: 'Goes back to Umbral, the main menu of the app.', m_nt_umbral_e: 'You leave Notes and return to Home.', m_nt_tab: 'Switches screens inside Notes: your notes or your categories.', m_nt_tab_e: 'To go from the list to the categories.',
        m_nt_filter: 'Shows all notes, only the pinned ones or only the lists with to-dos.', m_nt_filter_e: 'Only the “Pinned”.', m_nt_catfilter: 'Shows only the notes of that category. Tap it again to see all.', m_nt_catfilter_e: 'Only the “Work” ones.',
        m_nt_new: 'Lets you choose what to write: a note, a list, a plan or an event.', m_nt_new_e: 'A plan to organize the family party.', m_nt_note: 'Opens that note to read it.', m_nt_note_e: 'To see your list and check what you already bought.', m_nt_more: 'Shows more notes from the list.', m_nt_more_e: 'When you have many notes.',
        m_nt_edit: 'Opens the editor of this note to change it.', m_nt_edit_e: 'You add a to-do you forgot.', m_nt_pin: 'Pins the note to the top of the list, or unpins it.', m_nt_pin_e: 'The note you use most, always at hand.',
        m_nt_del: 'Deletes this note. It asks to confirm and cannot be undone.', m_nt_del_e: 'A note that is no longer useful.', m_nt_item: 'Checks or unchecks this to-do. The note keeps who checked it.', m_nt_item_e: 'You already bought the milk: you check it.',
        m_nt_idone: 'Marks this to-do as done while you edit.', m_nt_idone_e: 'A to-do you already did.', m_nt_pinsw: 'If it is on, the note stays pinned to the top of the list.', m_nt_pinsw_e: 'Your most important note.',
        m_nt_cancel: 'You leave without saving. If you wrote something, it asks first.', m_nt_cancel_e: 'You changed your mind about what you were writing.', m_nt_save: 'Saves the note. Without internet it stays on this device and is sent automatically when the signal returns.', m_nt_save_e: 'You save your note on the subway.',
        m_nt_pickcat: 'Chooses the category of this note.', m_nt_pickcat_e: '“Shopping” for the grocery list.', m_nt_additem: 'Adds the to-do you wrote to the note’s list.', m_nt_additem_e: '“Milk” and it joins the list.', m_nt_rmitem: 'Removes this to-do from the note.', m_nt_rmitem_e: 'One you typed wrong.',
        m_nt_catnew: 'Creates a new category with its name, color and icon.', m_nt_catnew_e: '“Family” in pink with a heart.', m_nt_catedit: 'Changes the name, color or icon of this category.', m_nt_catedit_e: 'Turn “Work” from gray to blue.',
        m_nt_catopen: 'Opens the list of notes of this category.', m_nt_catopen_e: 'See the “Home” notes.', m_nt_catsuggest: 'Creates Home, Work, Family, Shopping, Ideas and Health at once. You can change or delete them.', m_nt_catsuggest_e: 'You start with ready-made categories.',
        m_nt_catcolor: 'Chooses the color of the category.', m_nt_catcolor_e: 'Green for “Health”.', m_nt_caticon: 'Chooses the icon of the category.', m_nt_caticon_e: 'A heart for “Family”.', m_nt_catdel: 'Deletes the category. Its notes are not deleted: they move to “No category”.', m_nt_catdel_e: 'A category you no longer use.',
        m_nt_download: 'Downloads all your notes in a text file.', m_nt_download_e: 'To keep a copy.', m_nt_datadel: 'Deletes all your notes and categories. It asks for your PIN and cannot be undone.', m_nt_datadel_e: 'Start from zero.',
        m_nt_queue: 'Throws away the changes saved on this device that have not been sent yet.', m_nt_queue_e: 'You wrote something without internet and no longer want it.', m_nt_failed: 'Removes the notice about what the server did not accept.', m_nt_failed_e: 'A note that no longer fit.',
        m_nt_del_do: 'Confirms and deletes the note.', m_nt_del_do_e: 'You are sure you want to delete it.', m_nt_discard_do: 'You leave and lose what you wrote.', m_nt_discard_do_e: 'You no longer want that note.', m_nt_queue_do: 'Confirms that the unsent changes are thrown away.', m_nt_queue_do_e: 'Start clean.',
        m_nt_catdel_do: 'Confirms and deletes the category.', m_nt_catdel_do_e: 'Its notes move to “No category”.', m_nt_logout_do: 'Logs out and loses what had not been sent.', m_nt_logout_do_e: 'Only if you no longer need it.',
    },
};

// Notas con fechas y avance (Daniel, 2026-12-18): las cuatro formas (Nota, Lista, Plan, Evento), el estado, la prioridad, las fechas y los filtros
const PLAN = {
    es: {
        n_k_note: 'Nota', n_k_list: 'Lista', n_k_plan: 'Plan', n_k_event: 'Evento', n_kd_note: 'Texto libre, como siempre.', n_kd_list: 'Pendientes que se marcan.', n_kd_plan: 'Con fechas, pasos y avance.', n_kd_event: 'Día, hora y lugar.',
        n_kind_title: '¿Qué vas a escribir?', n_kind_sub: 'Después puedes agregarle fechas y estado a cualquiera.',
        n_new_note: 'Nueva nota', n_new_list: 'Nueva lista', n_new_plan: 'Nuevo plan', n_new_event: 'Nuevo evento', n_ed_note: 'Editar nota', n_ed_list: 'Editar lista', n_ed_plan: 'Editar plan', n_ed_event: 'Editar evento',
        n_s_todo: 'Por hacer', n_s_doing: 'En curso', n_s_done: 'Hecho', n_s_paused: 'Pausada', n_s_late: 'Atrasada',
        n_p_0: 'Sin prioridad', n_p_1: 'Baja', n_p_2: 'Media', n_p_3: 'Alta', n_prio_of: 'Prioridad {p}',
        n_w_late: 'Atrasadas', n_w_today: 'Hoy', n_w_week: 'Próximos 7 días', n_w_month: 'Lo que falta del mes', n_w_none: 'Sin fecha',
        n_t_late: 'Atrasadas', n_t_today: 'Para hoy', n_t_week: 'Próx. 7 días', n_t_aria: 'Lo urgente',
        n_fl_btn: 'Filtros', n_fl_title: 'Filtrar notas', n_fl_sub: 'Combina lo que quieras', n_fl_status: 'Estado', n_fl_when: 'Fecha', n_fl_kind: 'Forma', n_fl_prio: 'Prioridad', n_fl_apply: 'Ver notas', n_fl_clear: 'Limpiar', n_fl_remove: 'Quitar este filtro: {name}', n_fl_active: 'Filtros activos',
        n_f_imp: '¿Qué tan importante es?', n_imp_auto: 'Automática', n_imp_urgent: 'Urgente', n_imp_important: 'Importante', n_imp_low: 'No importante', n_imp_hint_auto: 'Umbral decide. Hoy sería: {level}.', n_imp_s_urgent: 'Va primero y se ve arriba en tu Inicio.', n_imp_s_important: 'Va después de lo urgente.', n_imp_s_low: 'Va al final, sin prisa.',
        n_f_status: 'Estado', n_f_prio: 'Prioridad', n_f_start: 'Empieza', n_f_end: 'Termina', n_f_day: 'Día', n_f_time: 'Hora', n_f_place: 'Lugar', n_f_place_ph: 'Dónde será', n_f_dates_open: 'Agregar fechas y estado', n_f_dates_close: 'Ocultar fechas y estado', n_f_clear: 'Quitar esta fecha',
        n_f_steps: 'Pasos', n_f_step_date: 'Fecha del paso {n}', n_f_due: 'Para el', n_v_aria: 'Cómo ver tus notas', n_v_list: 'Lista', n_v_board: 'Tablero', n_v_gantt: 'Cronograma', n_b_empty: 'Aquí salen las notas con fecha, estado o plan. Crea un plan, o ponle fechas a una nota, para verla en el tablero y el cronograma.', n_b_plain1: 'Hay 1 nota sin fecha ni estado: está en la vista Lista.', n_b_plain: 'Hay {n} notas sin fecha ni estado: están en la vista Lista.', n_b_none: 'Nada aquí', n_b_move: 'Cambiar de columna', n_b_state: 'Cambiar el estado de «{t}»', n_g_1w: '1 semana', n_g_3w: '3 semanas', n_g_3m: '3 meses', n_g_prev: 'Antes', n_g_next: 'Después', n_g_today: 'Hoy', n_g_range_aria: 'Fechas que se ven', n_g_empty: 'No hay notas con fecha en estas fechas.', n_g_out1: 'Hay 1 nota con fecha fuera de estas fechas: usa las flechas para verla.', n_g_out: 'Hay {n} notas con fecha fuera de estas fechas: usa las flechas para verlas.', n_g_row: '{t}: del {a} al {b}, {p} % de avance', n_g_row_day: '{t}: {a}', n_g_leg_dates: 'Fechas', n_g_leg_prog: 'Avance', n_g_leg_day: 'Un solo día', n_g_leg_today: 'Hoy', n_add_step: 'Agregar paso', n_step_ph: 'Escribe un paso', n_rm_step: 'Quitar este paso', n_step_done: 'Paso hecho',
        n_d_today: 'Hoy', n_d_tomorrow: 'Mañana', n_d_yesterday: 'Ayer', n_d_late_yd: 'Venció ayer', n_d_late_n: 'Venció hace {n} días', n_d_late_on: 'Venció el {date}', n_d_left_n: 'Faltan {n} días', n_d_left_1: 'Falta 1 día', n_d_left_0: 'Termina hoy', n_d_for: 'Para el {date}', n_d_range: '{a} → {b}', n_d_at: '{date} · {time}',
        n_r_steps: '{done} de {total} pasos', n_r_progress: '{p} % de avance', n_r_state: 'Estado', n_r_hist: 'Historial de la nota', n_h_created: 'Creaste la nota', n_h_step: 'Marcaste «{text}»', n_h_step_by: '{name} marcó «{text}»', n_h_step_other: 'Se marcó «{text}»', n_h_done: 'La terminaste', n_r_prio: 'Prioridad {p}',
        n_e_DATES: 'La fecha de fin no puede ser antes que la de inicio.', n_e_EVENT_DATE: 'Un evento necesita su día.', n_e_TIME_NEEDS_DATE: 'Para poner una hora, elige primero el día.', n_e_DATE: 'Esa fecha no es válida.', n_e_ITEM_DATE: 'La fecha de un paso no es válida.', n_e_TIME: 'Esa hora no es válida.', n_e_PLACE: 'El lugar puede tener hasta 120 letras.', n_e_KIND: 'No se pudo guardar: revisa los datos.', n_e_STATUS: 'No se pudo guardar: revisa los datos.', n_e_PRIORITY: 'No se pudo guardar: revisa los datos.',
    },
    en: {
        n_k_note: 'Note', n_k_list: 'List', n_k_plan: 'Plan', n_k_event: 'Event', n_kd_note: 'Free text, as always.', n_kd_list: 'To-dos you check off.', n_kd_plan: 'With dates, steps and progress.', n_kd_event: 'Day, time and place.',
        n_kind_title: 'What are you going to write?', n_kind_sub: 'You can add dates and a status to any of them later.',
        n_new_note: 'New note', n_new_list: 'New list', n_new_plan: 'New plan', n_new_event: 'New event', n_ed_note: 'Edit note', n_ed_list: 'Edit list', n_ed_plan: 'Edit plan', n_ed_event: 'Edit event',
        n_s_todo: 'To do', n_s_doing: 'In progress', n_s_done: 'Done', n_s_paused: 'Paused', n_s_late: 'Overdue',
        n_p_0: 'No priority', n_p_1: 'Low', n_p_2: 'Medium', n_p_3: 'High', n_prio_of: '{p} priority',
        n_w_late: 'Overdue', n_w_today: 'Today', n_w_week: 'Next 7 days', n_w_month: 'Rest of the month', n_w_none: 'No date',
        n_t_late: 'Overdue', n_t_today: 'For today', n_t_week: 'Next 7 days', n_t_aria: 'What is urgent',
        n_fl_btn: 'Filters', n_fl_title: 'Filter notes', n_fl_sub: 'Combine what you want', n_fl_status: 'Status', n_fl_when: 'Date', n_fl_kind: 'Type', n_fl_prio: 'Priority', n_fl_apply: 'See notes', n_fl_clear: 'Clear', n_fl_remove: 'Remove this filter: {name}', n_fl_active: 'Active filters',
        n_f_imp: 'How important is it?', n_imp_auto: 'Automatic', n_imp_urgent: 'Urgent', n_imp_important: 'Important', n_imp_low: 'Not important', n_imp_hint_auto: 'Umbral decides. Today it would be: {level}.', n_imp_s_urgent: 'Goes first and shows at the top of your Home.', n_imp_s_important: 'Goes after the urgent ones.', n_imp_s_low: 'Goes last, no rush.',
        n_f_status: 'Status', n_f_prio: 'Priority', n_f_start: 'Starts', n_f_end: 'Ends', n_f_day: 'Day', n_f_time: 'Time', n_f_place: 'Place', n_f_place_ph: 'Where it will be', n_f_dates_open: 'Add dates and status', n_f_dates_close: 'Hide dates and status', n_f_clear: 'Remove this date',
        n_f_steps: 'Steps', n_f_step_date: 'Date of step {n}', n_f_due: 'Due', n_v_aria: 'How to see your notes', n_v_list: 'List', n_v_board: 'Board', n_v_gantt: 'Timeline', n_b_empty: 'Notes with a date, a status or a plan show up here. Create a plan, or give a note some dates, to see it on the board and the timeline.', n_b_plain1: '1 note has no date or status: it is in the List view.', n_b_plain: '{n} notes have no date or status: they are in the List view.', n_b_none: 'Nothing here', n_b_move: 'Move to another column', n_b_state: 'Change the status of “{t}”', n_g_1w: '1 week', n_g_3w: '3 weeks', n_g_3m: '3 months', n_g_prev: 'Earlier', n_g_next: 'Later', n_g_today: 'Today', n_g_range_aria: 'Dates shown', n_g_empty: 'No notes with dates in this period.', n_g_out1: '1 note with a date is outside this period: use the arrows to see it.', n_g_out: '{n} notes with dates are outside this period: use the arrows to see them.', n_g_row: '{t}: from {a} to {b}, {p} % done', n_g_row_day: '{t}: {a}', n_g_leg_dates: 'Dates', n_g_leg_prog: 'Progress', n_g_leg_day: 'One day', n_g_leg_today: 'Today', n_add_step: 'Add step', n_step_ph: 'Write a step', n_rm_step: 'Remove this step', n_step_done: 'Step done',
        n_d_today: 'Today', n_d_tomorrow: 'Tomorrow', n_d_yesterday: 'Yesterday', n_d_late_yd: 'Was due yesterday', n_d_late_n: 'Was due {n} days ago', n_d_late_on: 'Was due {date}', n_d_left_n: '{n} days left', n_d_left_1: '1 day left', n_d_left_0: 'Ends today', n_d_for: 'Due {date}', n_d_range: '{a} → {b}', n_d_at: '{date} · {time}',
        n_r_steps: '{done} of {total} steps', n_r_progress: '{p}% progress', n_r_state: 'Status', n_r_hist: 'History of the note', n_h_created: 'You created the note', n_h_step: 'You checked “{text}”', n_h_step_by: '{name} checked “{text}”', n_h_step_other: 'Someone checked “{text}”', n_h_done: 'You finished it', n_r_prio: '{p} priority',
        n_e_DATES: 'The end date cannot be before the start date.', n_e_EVENT_DATE: 'An event needs its day.', n_e_TIME_NEEDS_DATE: 'To set a time, choose the day first.', n_e_DATE: 'That date is not valid.', n_e_ITEM_DATE: 'The date of a step is not valid.', n_e_TIME: 'That time is not valid.', n_e_PLACE: 'The place can have up to 120 letters.', n_e_KIND: 'Could not save: check the data.', n_e_STATUS: 'Could not save: check the data.', n_e_PRIORITY: 'Could not save: check the data.',
    },
};
const PLAN_HELP = {
    es: {
        m_nt_kindpick: 'Elige para qué es la nota nueva: texto libre, una lista de pendientes, un plan con fechas y pasos, o un evento con día y hora.', m_nt_kindpick_e: '«Plan» para organizar la posada familiar.', m_nt_histmore: 'Muestra más movimientos del historial de esta nota.', m_nt_histmore_e: 'Cuando la nota ya tuvo muchos cambios.', m_nt_view: 'Cambia cómo ves tus notas: en lista, en tablero por estado o en cronograma con barras de fechas.', m_nt_view_e: '«Cronograma» para ver de golpe todo lo de las próximas semanas.', m_nt_bstate: 'Abre las columnas para pasar esta nota a otro estado.', m_nt_bstate_e: 'De «Por hacer» a «En curso».', m_nt_bpick: 'Pone la nota en ese estado y la manda a esa columna.', m_nt_bpick_e: '«Hecho» cuando ya terminaste.', m_nt_gspan: 'Elige cuánto tiempo ves en el cronograma: una semana, tres semanas o tres meses.', m_nt_gspan_e: '«3 meses» para ver un viaje que se planea con tiempo.', m_nt_gnav: 'Mueve el cronograma hacia antes o después; «Hoy» regresa a esta semana.', m_nt_gnav_e: 'Para revisar lo que viene el mes que entra.',
        m_nt_filters: 'Abre los filtros para combinar estado, fecha, forma y prioridad.', m_nt_filters_e: 'Solo los planes «En curso» de prioridad alta.', m_nt_fopt: 'Enciende o apaga este filtro. Lo que elijas se combina con lo demás.', m_nt_fopt_e: 'Estado «En curso» y fecha «Próximos 7 días».',
        m_nt_fapply: 'Cierra los filtros y muestra las notas que cumplen lo que elegiste.', m_nt_fapply_e: 'Ver solo lo que toca esta semana.', m_nt_fclear: 'Quita todos los filtros de golpe.', m_nt_fclear_e: 'Para volver a ver todas tus notas.', m_nt_fremove: 'Quita solo este filtro y deja los demás.', m_nt_fremove_e: 'Dejas de filtrar por «En curso».',
        m_nt_tile: 'Muestra solo las notas atrasadas, las de hoy o las de los próximos 7 días. Tócalo otra vez para ver todas.', m_nt_tile_e: 'Ver lo que ya se te pasó.',
        m_nt_pickimp: 'Elige qué tan importante es esta nota con fecha: Automática (Umbral decide), Urgente, Importante o No importante. Así sale en tu Inicio y en el Calendario. Es solo tuya: las personas con quienes la compartas no la ven. Es distinta de «Prioridad».', m_nt_pickimp_e: 'La nota «Pagar el seguro» con fecha de mañana la marcas «Urgente».',
        m_nt_status: 'Cambia en cuál estado va esta nota: por hacer, en curso, hecho o en pausa.', m_nt_status_e: 'Pasas la posada a «En curso».', m_nt_pickstatus: 'Elige el estado de la nota.', m_nt_pickstatus_e: '«Pausada» si la dejas para después.', m_nt_pickprio: 'Elige qué tan importante es la nota.', m_nt_pickprio_e: '«Alta» para lo que no puede esperar.',
        m_nt_dates: 'Muestra u oculta las fechas, el estado y la prioridad de esta nota.', m_nt_dates_e: 'Le pones fecha a una nota que ya tenías.', m_nt_cleardate: 'Quita esta fecha y la deja vacía.', m_nt_cleardate_e: 'La nota ya no tiene fecha de fin.',
    },
    en: {
        m_nt_kindpick: 'Choose what the new note is for: free text, a to-do list, a plan with dates and steps, or an event with a day and time.', m_nt_kindpick_e: '“Plan” to organize the family party.', m_nt_histmore: 'Shows more entries from this note’s history.', m_nt_histmore_e: 'When the note has had many changes.', m_nt_view: 'Changes how you see your notes: as a list, as a board by status or as a timeline with date bars.', m_nt_view_e: '“Timeline” to see everything coming in the next weeks at a glance.', m_nt_bstate: 'Opens the columns so you can move this note to another status.', m_nt_bstate_e: 'From “To do” to “In progress”.', m_nt_bpick: 'Puts the note in that status and moves it to that column.', m_nt_bpick_e: '“Done” when you finished.', m_nt_gspan: 'Chooses how much time the timeline shows: one week, three weeks or three months.', m_nt_gspan_e: '“3 months” for a trip you plan ahead.', m_nt_gnav: 'Moves the timeline earlier or later; “Today” goes back to this week.', m_nt_gnav_e: 'To check what comes next month.',
        m_nt_filters: 'Opens the filters to combine status, date, type and priority.', m_nt_filters_e: 'Only the “In progress” plans with high priority.', m_nt_fopt: 'Turns this filter on or off. What you choose is combined with the rest.', m_nt_fopt_e: 'Status “In progress” and date “Next 7 days”.',
        m_nt_fapply: 'Closes the filters and shows the notes that match what you chose.', m_nt_fapply_e: 'See only what is due this week.', m_nt_fclear: 'Removes all the filters at once.', m_nt_fclear_e: 'To see all your notes again.', m_nt_fremove: 'Removes only this filter and keeps the others.', m_nt_fremove_e: 'You stop filtering by “In progress”.',
        m_nt_tile: 'Shows only the overdue notes, today’s or the next 7 days. Tap again to see all.', m_nt_tile_e: 'See what you already missed.',
        m_nt_pickimp: 'Choose how important this dated note is: Automatic (Umbral decides), Urgent, Important or Not important. It shows in your Home and in the Calendar. It is only yours: the people you share the note with do not see it. It is different from “Priority”.', m_nt_pickimp_e: 'You mark the note “Pay the insurance” dated tomorrow as “Urgent”.',
        m_nt_status: 'Changes the status of this note: to do, in progress, done or paused.', m_nt_status_e: 'You move the party to “In progress”.', m_nt_pickstatus: 'Choose the status of the note.', m_nt_pickstatus_e: '“Paused” if you leave it for later.', m_nt_pickprio: 'Choose how important the note is.', m_nt_pickprio_e: '“High” for what cannot wait.',
        m_nt_dates: 'Shows or hides the dates, status and priority of this note.', m_nt_dates_e: 'You add a date to a note you already had.', m_nt_cleardate: 'Removes this date and leaves it empty.', m_nt_cleardate_e: 'The note no longer has an end date.',
    },
};

// El color y el ícono de una categoría salen de listas fijas (las mismas del servidor): aquí solo se dibujan
const COLORS = { blue: '#2A62C9', green: '#23744A', gold: '#B7791F', red: '#C0392B', violet: '#6F46C2', teal: '#1F6F78', pink: '#C23B65', gray: '#5D6673' };
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const GLYPH = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>', briefcase: '<path d="M4 8h16v11H4z"/><path d="M9 8V5h6v3"/><path d="M4 13h16"/>', heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    cart: '<path d="M3 4h3l2.4 11h9.2L20 8H7"/><path d="M10 20h.01M17 20h.01"/>', bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', book: '<path d="M4 5.5C7 4.3 9.5 4.7 12 6.5c2.5-1.8 5-2.2 8-1V19c-3-1.2-5.5-.8-8 1-2.5-1.8-5-2.2-8-1z"/><path d="M12 6.5V20"/>',
};
const ICON = svg('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6M9 16h6"/>');
const ICON_CATS = svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_PIN = svg('<path d="M12 17v5"/><path d="M8 3h8l-1 6 3 3H6l3-3z"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_X = svg('<path d="M6 6l12 12M18 6 6 18"/>');
const ICON_EDIT = svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>');
const ICON_CAL = svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>');
const ICON_CLOCK = svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
const ICON_FLAG = svg('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>');
const ICON_LIST = svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>');
const ICON_FILTER = svg('<path d="M3 5h18l-7 8v6l-4 2v-8z"/>');
const ICON_BOARD = svg('<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>');
const ICON_GANTT = svg('<path d="M3 5h10M7 12h14M5 19h9"/><path d="M3 3v18"/>');
const ICON_CARET = svg('<path d="m6 9 6 6 6-6"/>');
const ICON_PLACE = svg('<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>');
const KIND_ICON = { note: ICON, list: ICON_LIST, plan: ICON_FLAG, event: ICON_CAL };
const NOTE_KINDS = ['note', 'list', 'plan', 'event'];
const STATUSES = ['todo', 'doing', 'done', 'paused'];
const IMP = ['urgent', 'important', 'low']; // «¿Qué tan importante es?» (Inicio de Umbral): los mismos valores que el servidor (endNotes.js IMPORTANCE); vacío = «Automática». Es OTRO dato distinto de «Prioridad»

window.MiNotes = function MiNotes(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', HELP.es); H.addTexts('en', HELP.en);
    H.addTexts('es', PLAN.es); H.addTexts('en', PLAN.en); H.addTexts('es', PLAN_HELP.es); H.addTexts('en', PLAN_HELP.en);
    const blankF = () => ({ status: [], when: '', kind: [], prio: [] });
    const VIEWS = ['list', 'board', 'gantt']; const G_SPAN = { '1w': 7, '3w': 21, '3m': 91 };
    const vKey = () => `ntv.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`;
    const N = {
        screen: 'list', from: 'list', status: null, cats: null, none: 0, total: 0, list: null, listTotal: 0, filter: 'all', cat: '', q: '', error: '', note: null, draft: null, catForm: null, busy: false,
        queue: { items: [], failed: [] }, syncing: false, seq: 0, qTimer: 0, offlineShown: false, cache: null, f: blankF(), fdraft: null, sum: null, histAll: false, view: 'list', gspan: '3w', goff: 0,
    };
    let SHR = null;
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const qKey = () => `ntq.${phoneKey()}`;
    const cKey = () => `ntc.${phoneKey()}`;
    const visible = () => !!(S.me && S.me.notes && S.me.notes.visible);
    const offline = () => navigator.onLine === false;
    const owns = (view) => view === 'notes';
    const err = (e) => { const k = `n_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    // Si el servidor dice que Notas ya no está (interruptor cerrado), se vuelve a Inicio y se vuelve a leer /me para que el mosaico desaparezca; la sesión vencida la atiende la página; lo demás se avisa aquí
    function bad(e, quiet) {
        if (e && e.code === 'NOTES_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; N.seq += 1; N.status = null; N.list = null; N.cats = null; H.reloadMe(); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }
    const newUid = () => { const a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a); return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 32); };
    const repaint = () => { if (S.view === 'notes' && !S.modal) H.render(); };

    // ---- formato ----
    const when = (iso) => {
        const d = new Date(iso || ''); if (Number.isNaN(d.getTime())) return '';
        const now = new Date();
        const time = d.toLocaleTimeString(H.locale(), { hour: '2-digit', minute: '2-digit' });
        if (d.toDateString() === now.toDateString()) return T('n_today', { time });
        return d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
    };
    const catById = (id) => (N.cats || []).find((c) => c.id === id) || null;
    const catDot = (c) => `<i class="nt-dot" style="--nc:${esc(COLORS[c.color] || COLORS.gray)}" aria-hidden="true"></i>`;
    const catGlyph = (c, big) => `<span class="nt-cg${big ? ' big' : ''}" style="--nc:${esc(COLORS[c.color] || COLORS.gray)}" aria-hidden="true">${svg(GLYPH[c.icon] || GLYPH.star)}</span>`;
    const catPill = (id) => { const c = id ? catById(id) : null; return c ? `<span class="nt-pill">${catDot(c)}${esc(c.name)}</span>` : ''; };

    // ---- fechas, estado y avance: las MISMAS reglas del servidor (endNotes.js), para verlas y filtrarlas también sin internet. «Atrasada» no se guarda: sale de la fecha de hoy de este aparato ----
    const pad2 = (v) => String(v).padStart(2, '0');
    const dayStr = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const todayStr = () => dayStr(new Date());
    // GRÁFICOS DE INICIO (2026-12-22; mi-notes-charts.js): si el archivo no cargó, la lista queda exactamente como siempre (sin panel arriba)
    const mKey = () => `ntg.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`; // OJO: `ntc.` es la copia de la lista sin internet (cKey); esta es solo «¿tiene abiertos los otros gráficos?»
    const toList = () => { const el = document.getElementById('mi-nt-tiles') || document.getElementById('mi-nt-list'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); };
    const CH = typeof window.MiNotesCharts === 'function' ? window.MiNotesCharts(H, {
        today: () => todayStr(), tz: () => new Date().getTimezoneOffset(), catDot: (c) => catDot(c),
        more: () => H.store.get(mKey(), '0') === '1', setMore: (on) => H.store.set(mKey(), on ? '1' : '0'),
        setStatus: async (v) => { N.f = blankF(); N.f.status = [v]; N.filter = 'all'; N.cat = ''; N.q = ''; N.list = null; N.listTotal = 0; H.render(); toList(); await loadList(); },
        openCat: async (id) => { N.f = blankF(); N.cat = String(id); N.filter = 'all'; N.q = ''; N.list = null; N.listTotal = 0; H.render(); toList(); await loadList(); },
    }) : null;
    function patchCharts() { const el = document.getElementById('mi-nt-charts'); if (el && CH && S.view === 'notes' && N.screen === 'list') el.innerHTML = CH.view(); }
    const parseDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
    const addDays = (iso, n) => { const d = parseDay(iso); d.setDate(d.getDate() + n); return dayStr(d); };
    const diffDays = (a, b) => Math.round((parseDay(a) - parseDay(b)) / 86400000);
    const dueOf = (n) => n.endOn || n.startOn || '';
    const isLate = (n, today) => n.kind !== 'event' && n.status !== 'done' && n.status !== 'paused' && !!dueOf(n) && dueOf(n) < (today || todayStr());
    const isTracked = (n) => n.kind === 'plan' || n.kind === 'event' || !!n.startOn || !!n.endOn || (n.status || 'todo') !== 'todo';
    const progressOf = (total, done, status) => (total ? Math.round((done / total) * 100) : status === 'done' ? 100 : 0);
    const autoStatus = (status, total, done) => (!total ? status : done === total ? 'done' : status === 'done' ? 'doing' : done > 0 && status === 'todo' ? 'doing' : status);
    const windowOf = (when, today) => {
        if (when === 'today') return { from: today, to: today };
        if (when === 'week') return { from: today, to: addDays(today, 6) };
        const d = parseDay(today); return { from: today, to: dayStr(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
    };
    // Una nota guardada con una versión vieja de la app no trae los campos nuevos: se completan con lo de siempre
    const norm = (n) => {
        if (!n) return n;
        if (!n.kind) n.kind = (n.itemsTotal > 0 || (n.items && n.items.length)) ? 'list' : 'note';
        if (!n.status) n.status = 'todo';
        n.importance = IMP.includes(n.importance) ? n.importance : ''; n.priority = n.priority || 0; n.startOn = n.startOn || ''; n.endOn = n.endOn || ''; n.startTime = n.startTime || ''; n.place = n.place || '';
        return n;
    };
    const fmtDay = (iso, weekday) => { const d = parseDay(iso); if (!d) return ''; const o = { day: 'numeric', month: 'short' }; if (weekday) o.weekday = 'short'; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString(H.locale(), o); };
    const fmtClock = (hhmm) => { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ''); return m ? new Date(2000, 0, 1, Number(m[1]), Number(m[2])).toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }) : ''; };
    const relDay = (iso, today) => (iso === today ? T('n_d_today') : iso === addDays(today, 1) ? T('n_d_tomorrow') : iso === addDays(today, -1) ? T('n_d_yesterday') : '');
    // Lo que se escribe junto a la fecha de una nota: el día del evento, el rango del plan, «Venció ayer»… (cls = «bad» si ya se pasó)
    function dateInfo(n) {
        const today = todayStr();
        if (n.kind === 'event' && n.startOn) { const base = relDay(n.startOn, today) || fmtDay(n.startOn, true); return { text: n.startTime ? T('n_d_at', { date: base, time: fmtClock(n.startTime) }) : base, cls: '' }; }
        const due = dueOf(n); if (!due) return null;
        if (isLate(n, today)) { const k = diffDays(today, due); return { text: k === 1 ? T('n_d_late_yd') : k <= 14 ? T('n_d_late_n', { n: k }) : T('n_d_late_on', { date: fmtDay(due) }), cls: 'bad' }; }
        if (n.startOn && n.endOn && n.startOn !== n.endOn) return { text: T('n_d_range', { a: fmtDay(n.startOn), b: fmtDay(n.endOn) }), cls: '' };
        return { text: relDay(due, today) || T('n_d_for', { date: fmtDay(due) }), cls: '' };
    }
    const stateKey = (n) => (isLate(n) ? 'late' : n.status || 'todo');
    const statePill = (n) => (isTracked(n) ? `<span class="nt-st ${stateKey(n)}">${esc(T(`n_s_${stateKey(n)}`))}</span>` : '');
    const kindTag = (n) => (n.kind && n.kind !== 'note' ? `<span class="nt-tp">${KIND_ICON[n.kind] || ''}${esc(T(`n_k_${n.kind}`))}</span>` : '');
    const hasAdv = () => !!(N.f.status.length || N.f.when || N.f.kind.length || N.f.prio.length);
    const advCount = () => N.f.status.length + (N.f.when ? 1 : 0) + N.f.kind.length + N.f.prio.length;

    // ---- lo guardado en este aparato: la cola de cambios sin enviar y lo último que se vio (solo esta persona; cerrar sesión a propósito lo borra) ----
    const KINDS = ['save', 'toggle', 'pin', 'del'];
    const okItem = (it) => !!it && typeof it === 'object' && KINDS.includes(it.kind) && typeof it.ts === 'number'
        && (it.kind !== 'save' || (typeof it.uid === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(it.uid) && it.fields && typeof it.fields === 'object' && Number.isInteger(it.id || 0)))
        && (it.kind === 'save' || Number.isInteger(it.id));
    function loadQueue() {
        try {
            const q = JSON.parse(H.store.get(qKey(), '') || '{}');
            N.queue = { items: Array.isArray(q.items) ? q.items.filter(okItem) : [], failed: Array.isArray(q.failed) ? q.failed.filter((it) => okItem(it) && typeof it.code === 'string') : [] };
        } catch { N.queue = { items: [], failed: [] }; }
    }
    const saveQueue = () => { if (!phoneKey()) return; if (!N.queue.items.length && !N.queue.failed.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(N.queue)); };
    function loadCache() {
        if (N.cache) return N.cache;
        try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); N.cache = c && typeof c === 'object' && Array.isArray(c.cats) && Array.isArray(c.list) && c.notes && typeof c.notes === 'object' ? c : null; } catch { N.cache = null; }
        if (N.cache) { N.cache.list.forEach(norm); Object.keys(N.cache.notes).forEach((k) => norm(N.cache.notes[k])); } // lo guardado con una versión vieja no trae los campos nuevos
        return N.cache;
    }
    function saveCache() {
        if (!phoneKey() || !N.cache) return;
        const c = N.cache; const ids = Object.keys(c.notes); if (ids.length > 60) ids.slice(0, ids.length - 60).forEach((k) => delete c.notes[k]); // solo las últimas 60 notas abiertas
        H.store.set(cKey(), JSON.stringify(c));
    }
    const ensureCache = () => { if (!loadCache()) N.cache = { cats: [], none: 0, total: 0, list: [], notes: {} }; return N.cache; };
    const summaryOf = (n) => ({ id: n.id, uid: n.uid, catId: n.catId || 0, title: n.title, snippet: String(n.body || '').replace(/\s+/g, ' ').trim().slice(0, 140), pinned: !!n.pinned, itemsTotal: (n.items || []).length, itemsDone: (n.items || []).filter((i) => i.done).length, kind: n.kind || 'note', status: n.status || 'todo', priority: n.priority || 0, startOn: n.startOn || '', endOn: n.endOn || '', startTime: n.startTime || '', place: n.place || '', doneAt: n.doneAt || '',
        progress: n.progress === undefined ? progressOf((n.items || []).length, (n.items || []).filter((i) => i.done).length, n.status || 'todo') : n.progress, createdAt: n.createdAt, updatedAt: n.updatedAt, pending: !!n.pending });
    // Un cambio hecho SIN internet se ve ya en lo guardado del aparato (la lista y la nota), igual que si el servidor lo hubiera aceptado
    function cachePut(note) {
        const c = ensureCache(); c.notes[String(note.id)] = note;
        const i = c.list.findIndex((s) => s.id === note.id);
        const s = summaryOf(note);
        if (i >= 0) c.list[i] = s; else c.list.unshift(s);
        c.list.sort((a, b) => (b.pinned - a.pinned) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
        saveCache();
    }
    function cacheDrop(id) { const c = ensureCache(); delete c.notes[String(id)]; c.list = c.list.filter((s) => s.id !== id); saveCache(); }

    // ---- datos ----
    async function loadStatus() { try { N.status = await H.api('GET', '/notes/status'); } catch (e) { if (bad(e, true)) return; } }
    async function loadCats() {
        const seq = N.seq;
        try {
            const out = await H.api('GET', '/notes/cats'); if (seq !== N.seq) return;
            N.cats = out.categories; N.none = out.none; N.total = out.total; N.offlineShown = false;
            const c = ensureCache(); c.cats = out.categories; c.none = out.none; c.total = out.total; saveCache();
            // «Mis datos de Notas» (en Categorías y en Cuenta) sale o se va según haya algo guardado: si cambió, se vuelve a leer la cuenta (no mientras se escribe una nota)
            const has = out.categories.length > 0 || out.total > 0; if (S.me && S.me.notes && !!S.me.notes.hasData !== has && N.screen !== 'edit' && !S.modal) H.reloadMe();
        } catch (e) {
            if (seq !== N.seq || bad(e, true)) return;
            const c = loadCache(); if (c && N.cats === null) { N.cats = c.cats; N.none = c.none; N.total = c.total; N.offlineShown = true; }
            if (N.cats === null) N.cats = [];
        }
    }
    const listQuery = (offset) => {
        const p = new URLSearchParams({ limit: '100', offset: String(offset || 0), today: todayStr() }); if (N.filter !== 'all') p.set('filter', N.filter); if (N.cat) p.set('cat', N.cat); if (N.q.trim()) p.set('q', N.q.trim());
        if (N.f.status.length) p.set('status', N.f.status.join(',')); if (N.f.when) p.set('when', N.f.when); if (N.f.kind.length) p.set('kind', N.f.kind.join(',')); if (N.f.prio.length) p.set('prio', N.f.prio.join(','));
        return p.toString();
    };
    // Los filtros de estado, fecha, forma y prioridad sobre lo guardado en el aparato (las mismas reglas del servidor)
    function matchesAdv(s) {
        const f = N.f; const today = todayStr(); const late = isLate(s, today);
        if (f.status.length && !f.status.some((x) => (x === 'late' ? late : isTracked(s) && s.status === x))) return false;
        if (f.kind.length && !f.kind.includes(s.kind)) return false;
        if (f.prio.length && !f.prio.includes(String(s.priority))) return false;
        if (f.when === 'late') return late;
        if (f.when === 'none') return !s.startOn && !s.endOn;
        if (f.when) {
            const w = windowOf(f.when, today); const a = s.startOn || s.endOn; const b = s.endOn || s.startOn;
            if (!a || a > w.to || b < w.from) return false;
            if (!f.status.length && (s.status === 'done' || s.status === 'paused')) return false;
        }
        return true;
    }
    // La lista de lo guardado en el aparato, con los mismos filtros (el texto solo se busca en título y primeras palabras)
    function cachedList() {
        const c = loadCache(); if (!c) return null;
        const q = N.q.trim().toLowerCase();
        return c.list.filter((s) => (N.filter !== 'pinned' || s.pinned) && (N.filter !== 'lists' || s.itemsTotal > 0) && (N.cat === '' || (N.cat === 'none' ? !s.catId : String(s.catId) === N.cat)) && matchesAdv(s) && (!q || `${s.title} ${s.snippet}`.toLowerCase().includes(q)));
    }
    // Los tres números de arriba (atrasadas, para hoy, próximos 7 días): del servidor; sin internet, de lo guardado en el aparato
    function sumFromCache() {
        const c = loadCache(); if (!c) return null; const today = todayStr(); const wk = windowOf('week', today);
        const act = (s) => s.status !== 'done' && s.status !== 'paused'; const within = (s, w) => { const a = s.startOn || s.endOn; const b = s.endOn || s.startOn; return !!a && a <= w.to && b >= w.from; };
        return { late: c.list.filter((s) => isLate(s, today)).length, dueToday: c.list.filter((s) => act(s) && within(s, { from: today, to: today })).length, week: c.list.filter((s) => act(s) && within(s, wk)).length, tracked: c.list.filter(isTracked).length };
    }
    async function loadSummary() {
        try { const out = await H.api('GET', `/notes/summary?today=${todayStr()}`); N.sum = out.summary; } catch (e) { if (bad(e, true)) return; N.sum = sumFromCache(); }
        patchTiles();
    }
    async function loadList(more) {
        const seq = ++N.seq; N.error = '';
        try {
            const out = await H.api('GET', `/notes/notes?${listQuery(more && N.list ? N.list.length : 0)}`); if (seq !== N.seq) return;
            // lo escrito sin internet y todavía sin enviar se ve arriba, marcado «Por enviar» (con los mismos filtros), aunque el servidor ya conteste
            const pend = more ? [] : (cachedList() || []).filter((s) => s.pending && !out.notes.some((n) => n.uid === s.uid));
            N.list = more && N.list ? N.list.concat(out.notes) : pend.concat(out.notes); N.listTotal = out.total + pend.length; N.offlineShown = false;
            if (N.filter === 'all' && !N.cat && !N.q.trim() && !hasAdv() && !more) { const c = ensureCache(); const keep = c.list.filter((s) => s.pending); c.list = keep.filter((k) => !out.notes.some((s) => s.uid === k.uid)).concat(out.notes); saveCache(); } // lo último que se vio, para leerlo sin internet
            if (!more) loadSummary();
        } catch (e) {
            if (seq !== N.seq || bad(e, true)) return;
            const cl = cachedList();
            if (cl) { N.list = cl; N.listTotal = cl.length; N.offlineShown = true; if (!N.sum) N.sum = sumFromCache(); } else { N.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('n_load_err'); if (N.list === null) N.list = []; }
        }
        patchList();
    }
    // Repinta solo la lista (no el buscador: así no se pierde el cursor al escribir)
    function patchList() {
        const el = document.getElementById('mi-nt-list');
        if (el && S.view === 'notes' && N.screen === 'list') { el.innerHTML = listBody(); const b = document.getElementById('mi-nt-banners'); if (b) b.innerHTML = banners(); patchTiles(); }
        else repaint();
    }
    // Repinta solo los tres números de arriba
    function patchTiles() { const el = document.getElementById('mi-nt-tiles'); if (el && S.view === 'notes' && N.screen === 'list') { el.innerHTML = tilesHtml(); const v = document.getElementById('mi-nt-view'); if (v) v.innerHTML = viewSwitch(); if (CH) CH.touch(patchCharts); } }
    async function enter() {
        N.screen = 'list'; N.from = 'list'; N.filter = 'all'; N.cat = ''; N.q = ''; N.note = null; N.draft = null; N.catForm = null; N.list = null; N.cats = null; N.error = ''; N.f = blankF(); N.fdraft = null; N.sum = null; N.histAll = false; N.goff = 0; { const v = H.store.get(vKey(), 'list'); N.view = VIEWS.includes(v) ? v : 'list'; }
        loadQueue(); H.render();
        await Promise.all([loadStatus(), loadCats()]);
        await loadList();
        sync();
    }
    function open() { S.backFromNotes = S.tab; S.view = 'notes'; S.modal = null; enter(); window.scrollTo(0, 0); }
    const leave = () => { N.seq += 1; N.note = null; N.draft = null; N.catForm = null; S.view = ''; S.modal = null; H.goUmbral(); };

    // ---- la cola de cambios sin internet ----
    function enqueue(item) {
        item.ts = Date.now();
        if (item.kind === 'save') {
            const same = N.queue.items.find((q) => q.kind === 'save' && q.uid === item.uid);
            if (same) { same.fields = { ...same.fields, ...item.fields }; same.ts = item.ts; saveQueue(); return; }
        } else if (item.kind === 'del') { N.queue.items = N.queue.items.filter((q) => !(q.kind !== 'save' ? q.id === item.id : q.id === item.id)); }
        else if (item.kind === 'pin') N.queue.items = N.queue.items.filter((q) => !(q.kind === 'pin' && q.id === item.id));
        N.queue.items.push(item); saveQueue();
    }
    async function sync() {
        if (N.syncing || !visible() || !N.queue.items.length || offline()) return;
        N.syncing = true; let sent = 0;
        try {
            while (N.queue.items.length) {
                const it = N.queue.items[0];
                try {
                    if (it.kind === 'save') {
                        const body = { ...it.fields }; if (!it.id) body.uid = it.uid;
                        const out = it.id ? await H.api('PUT', `/notes/notes/${it.id}`, body) : await H.api('POST', '/notes/notes', body);
                        const c = ensureCache(); if (!it.id) { const tmp = c.list.find((s) => s.uid === it.uid && s.pending); if (tmp) cacheDrop(tmp.id); } cachePut(out.note);
                    } else if (it.kind === 'toggle') await H.api('POST', `/notes/notes/${it.id}/items/${it.itemId}`, { done: !!it.done });
                    else if (it.kind === 'pin') await H.api('POST', `/notes/notes/${it.id}/pin`, { pinned: !!it.pinned });
                    else if (it.kind === 'del') await H.api('DELETE', `/notes/notes/${it.id}`);
                    N.queue.items.shift(); sent += 1; saveQueue();
                } catch (e) {
                    if (e && (e.code === 'OFFLINE' || e.code === 'NOTES_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'SESSION_LOCKED' || e.code === 'MUST_CHANGE_PIN' || e.code === 'RATE_LIMIT')) { if (e.code !== 'OFFLINE' && e.code !== 'RATE_LIMIT') bad(e, true); break; }
                    if (e && e.code === 'NOT_FOUND' && it.kind !== 'save') { N.queue.items.shift(); saveQueue(); continue; } // la nota ya no está: no hay nada que hacer con esto
                    N.queue.failed.push({ ...it, code: (e && e.code) || 'ERROR' }); N.queue.items.shift(); saveQueue();
                }
            }
        } finally { N.syncing = false; }
        if (sent && visible() && S.view === 'notes' && N.screen === 'list') { await loadCats(); await loadList(); }
        else if (sent && visible()) { loadCats(); }
    }
    const pendingCount = () => { loadQueue(); return N.queue.items.length; };

    // ---- pantallas ----
    function banners() {
        let html = '';
        if (offline() || N.offlineShown) html += `<p class="mi-note" role="status">${esc(T('n_offline'))}</p>`;
        const n = N.queue.items.length;
        if (n) html += `<section class="mi-card nt-pending"><h3>${esc(T('n_pending', { n }))}</h3><p class="mi-muted" style="margin:0">${esc(T('n_pending_hint'))}</p><button type="button" class="mi-btn small ghost" data-act="nt-queue-ask">${esc(T('n_pending_discard'))}</button></section>`;
        const f = N.queue.failed.length;
        if (f) html += `<section class="mi-card nt-pending"><h3>${esc(T('n_failed', { n: f }))}</h3><p class="mi-muted" style="margin:0">${esc(T('n_failed_hint'))}</p><p class="mi-err" role="alert" style="margin:0">${esc(err({ code: N.queue.failed[0].code }))}</p><button type="button" class="mi-btn small ghost" data-act="nt-failed-discard">${esc(T('n_failed_discard'))}</button></section>`;
        return html;
    }
    const chip = (act, attrs, label, on, extra) => `<button type="button" class="nt-chip${on ? ' on' : ''}" data-act="${act}" ${attrs} aria-pressed="${on ? 'true' : 'false'}">${extra || ''}${esc(label)}</button>`;
    function chipsHtml() {
        const cats = (N.cats || []).map((c) => chip('nt-cat-filter', `data-cat="${c.id}"`, c.name, N.cat === String(c.id), catDot(c))).join('');
        const none = (N.cats || []).length && N.none ? chip('nt-cat-filter', 'data-cat="none"', T('n_f_none'), N.cat === 'none') : '';
        return `${SHR ? SHR.chipHtml() : ''}${chip('nt-filter', 'data-filter="all"', T('n_f_all'), N.filter === 'all' && !N.cat)}${chip('nt-filter', 'data-filter="pinned"', T('n_f_pinned'), N.filter === 'pinned' && !N.cat)}${chip('nt-filter', 'data-filter="lists"', T('n_f_lists'), N.filter === 'lists' && !N.cat)}${cats}${none}`;
    }
    function card(n) {
        norm(n);
        const pct = n.itemsTotal ? Math.round((n.itemsDone / n.itemsTotal) * 100) : 0;
        const info = isTracked(n) ? dateInfo(n) : null;
        const lateCard = isLate(n);
        const progText = `${T('n_items_of', { done: n.itemsDone, total: n.itemsTotal })}${n.kind === 'plan' ? ` · ${pct} %` : ''}`;
        return `<button type="button" class="nt-card${n.pending ? ' pend' : ''}${lateCard ? ' late' : ''}" data-act="nt-open-note" data-id="${esc(n.id)}"><span class="nt-card-top"><b>${esc(n.title || T('n_no_title'))}</b>${n.pinned ? `<i class="nt-pinned" aria-label="${esc(T('n_f_pinned'))}">${ICON_PIN}</i>` : ''}${statePill(n)}</span>
            ${n.snippet ? `<span class="nt-snip">${esc(n.snippet)}</span>` : ''}
            <span class="nt-meta">${catPill(n.catId)}${SHR ? SHR.badge(n) : ''}${info ? `<span class="nt-dtx${info.cls ? ` ${info.cls}` : ''}">${n.kind === 'event' && n.startTime ? ICON_CLOCK : ICON_CAL}${esc(info.text)}</span>` : ''}${kindTag(n)}${n.priority === 3 ? `<span class="nt-pr" role="img" aria-label="${esc(T('n_prio_of', { p: T('n_p_3').toLowerCase() }))}">${ICON_FLAG}${esc(T('n_p_3'))}</span>` : ''}${n.itemsTotal ? `<span class="nt-prog" role="img" aria-label="${esc(progText)}"><span class="nt-bar-bg"><i style="width:${pct}%"></i></span><small>${esc(progText)}</small></span>` : ''}${n.pending ? `<span class="nt-tag">${esc(T('n_pending_tag'))}</span>` : `<small class="nt-when">${esc(when(n.updatedAt))}</small>`}</span></button>`;
    }
    // Los tres números de arriba de la lista: tocar uno filtra por eso (tocarlo otra vez quita el filtro)
    function tilesHtml() {
        const s = N.sum; if (!s || !s.tracked) return '';
        const tile = (key, n, label) => { const on = N.f.when === key; return `<button type="button" class="nt-tile${key === 'late' ? ' late' : ''}${on ? ' on' : ''}" data-act="nt-tile" data-tile="${key}" aria-pressed="${on ? 'true' : 'false'}"><b>${esc(n)}</b><span>${esc(label)}</span></button>`; };
        return `<div class="nt-tiles" role="group" aria-label="${esc(T('n_t_aria'))}">${tile('late', s.late, T('n_t_late'))}${tile('today', s.dueToday, T('n_t_today'))}${tile('week', s.week, T('n_t_week'))}</div>`;
    }
    // Los filtros de arriba (Estado, Fecha, Forma, Prioridad) que están puestos, cada uno con su «✕»
    function activeHtml() {
        const out = [];
        N.f.status.forEach((v) => out.push(['status', v, T(`n_s_${v}`)]));
        if (N.f.when) out.push(['when', N.f.when, T(`n_w_${N.f.when}`)]);
        N.f.kind.forEach((v) => out.push(['kind', v, T(`n_k_${v}`)]));
        N.f.prio.forEach((v) => out.push(['prio', v, T(`n_prio_of`, { p: T(`n_p_${v}`).toLowerCase() })]));
        if (!out.length) return '';
        return `<div class="nt-chips" role="group" aria-label="${esc(T('n_fl_active'))}">${out.map(([k, v, label]) => `<button type="button" class="nt-chip on" data-act="nt-f-remove" data-fk="${k}" data-fv="${esc(v)}" aria-label="${esc(T('n_fl_remove', { name: label }))}">${esc(label)}${ICON_X}</button>`).join('')}<button type="button" class="nt-chip" data-act="nt-f-clear">${esc(T('n_fl_clear'))}</button></div>`;
    }
    const moreBtn = () => (N.list.length < N.listTotal ? `<button type="button" class="mi-btn small ghost block" data-act="nt-more">${esc(T('n_more'))}</button>` : '');
    const plainNote = (n) => (n ? `<p class="mi-muted nt-plain">${esc(n === 1 ? T('n_b_plain1') : T('n_b_plain', { n }))}</p>` : '');
    // Lista | Tablero | Cronograma: solo sale cuando ya hay notas con seguimiento (o si se está en otra vista, para poder volver)
    function viewSwitch() {
        if (!(N.view !== 'list' || (N.sum && N.sum.tracked))) return '';
        const b = (v, icon) => `<button type="button" class="${N.view === v ? 'on' : ''}" data-act="nt-view" data-value="${v}" aria-pressed="${N.view === v ? 'true' : 'false'}">${icon}<span>${esc(T(`n_v_${v}`))}</span></button>`;
        return `<div class="nt-seg" role="group" aria-label="${esc(T('n_v_aria'))}">${b('list', ICON_LIST)}${b('board', ICON_BOARD)}${b('gantt', ICON_GANTT)}</div>`;
    }
    const catColor = (n) => { const c = n.catId ? catById(n.catId) : null; return c ? (COLORS[c.color] || COLORS.gray) : 'var(--mi-primary)'; };
    // ---- Tablero: una columna por estado; cada nota tiene su botón de estado para pasarla de columna ----
    function bcard(n) {
        norm(n);
        const info = dateInfo(n); const key = stateKey(n); const title = n.title || T('n_no_title');
        const pct = n.itemsTotal ? Math.round((n.itemsDone / n.itemsTotal) * 100) : 0; const progText = T('n_items_of', { done: n.itemsDone, total: n.itemsTotal });
        return `<article class="nt-bk${isLate(n) ? ' late' : ''}${n.pending ? ' pend' : ''}"><button type="button" class="nt-bk-open" data-act="nt-open-note" data-id="${esc(n.id)}"><b>${esc(title)}</b><span class="nt-meta">${catPill(n.catId)}${SHR ? SHR.badge(n) : ''}${info ? `<span class="nt-dtx${info.cls ? ` ${info.cls}` : ''}">${n.kind === 'event' && n.startTime ? ICON_CLOCK : ICON_CAL}${esc(info.text)}</span>` : ''}${n.priority === 3 ? `<span class="nt-pr">${ICON_FLAG}${esc(T('n_p_3'))}</span>` : ''}</span></button>
            <div class="nt-bk-foot">${n.itemsTotal ? `<span class="nt-prog" role="img" aria-label="${esc(progText)}"><span class="nt-bar-bg"><i style="width:${pct}%"></i></span><small>${esc(progText)}</small></span>` : '<span></span>'}<button type="button" class="nt-bk-st" data-act="nt-bstate" data-id="${esc(n.id)}" aria-label="${esc(T('n_b_state', { t: title }))}"><span class="nt-st ${key}">${esc(T(`n_s_${key}`))}</span>${ICON_CARET}</button></div></article>`;
    }
    function boardBody() {
        const tr = N.list.filter(isTracked); const plain = N.list.length - tr.length;
        if (!tr.length) return `<p class="mi-empty">${esc(T('n_b_empty'))}</p>${plainNote(plain)}${moreBtn()}`;
        const byDue = (a, b) => (dueOf(a) || '9999').localeCompare(dueOf(b) || '9999') || (b.priority || 0) - (a.priority || 0) || String(a.title).localeCompare(String(b.title));
        const col = (st) => {
            const items = tr.filter((n) => (n.status || 'todo') === st).sort(st === 'done' ? (a, b) => String(b.doneAt || b.updatedAt).localeCompare(String(a.doneAt || a.updatedAt)) : byDue);
            return `<section class="nt-col" aria-label="${esc(T(`n_s_${st}`))}"><div class="nt-colh"><span class="nt-st ${st}">${esc(T(`n_s_${st}`))}</span><em>${items.length}</em></div>${items.length ? items.map(bcard).join('') : `<p class="nt-colz">${esc(T('n_b_none'))}</p>`}</section>`;
        };
        return `<div class="nt-board">${STATUSES.map(col).join('')}</div>${plainNote(plain)}${moreBtn()}`;
    }
    // ---- Cronograma: una barra por nota, de su fecha de inicio a la de fin, rellena según el avance ----
    const mondayOf = (iso) => addDays(iso, -((parseDay(iso).getDay() + 6) % 7));
    const shortDay = (iso) => parseDay(iso).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short' });
    function ganttHead(from, span) {
        if (span === 7) return Array.from({ length: 7 }, (_, i) => { const d = parseDay(addDays(from, i)); return `<span class="nt-gseg">${esc(d.toLocaleDateString(H.locale(), { weekday: 'narrow' }))}<b>${d.getDate()}</b></span>`; }).join('');
        if (span === 21) {
            return [0, 1, 2].map((k) => {
                const a = addDays(from, k * 7); const b = addDays(a, 6); const da = parseDay(a); const db = parseDay(b);
                const label = da.getMonth() === db.getMonth() ? `${da.getDate()} – ${db.getDate()} ${db.toLocaleDateString(H.locale(), { month: 'short' })}` : `${shortDay(a)} – ${shortDay(b)}`;
                return `<span class="nt-gseg">${esc(label)}</span>`;
            }).join('');
        }
        const segs = []; for (let i = 0; i < span; i += 1) { const d = parseDay(addDays(from, i)); const key = d.getFullYear() * 12 + d.getMonth(); if (segs.length && segs[segs.length - 1].key === key) segs[segs.length - 1].days += 1; else segs.push({ key, days: 1, d }); }
        return segs.map((g) => `<span class="nt-gseg" style="flex:${g.days} 1 0">${g.days >= 6 ? esc(g.d.toLocaleDateString(H.locale(), { month: 'short' })) : ''}</span>`).join('');
    }
    function ganttBody() {
        const today = todayStr(); const span = G_SPAN[N.gspan] || 21; const from = addDays(mondayOf(today), N.goff * span); const to = addDays(from, span - 1);
        const dated = N.list.filter((n) => n.startOn || n.endOn); const a0 = (n) => n.startOn || n.endOn; const b0 = (n) => n.endOn || n.startOn;
        const rows = dated.filter((n) => a0(n) <= to && b0(n) >= from).sort((x, y) => a0(x).localeCompare(a0(y)) || String(x.title).localeCompare(String(y.title)));
        const out = dated.length - rows.length; const plain = N.list.length - dated.length;
        const pos = (iso) => (diffDays(iso, from) / span) * 100;
        const span3 = (k) => `<button type="button" class="nt-chip${N.gspan === k ? ' on' : ''}" data-act="nt-gspan" data-value="${k}" aria-pressed="${N.gspan === k ? 'true' : 'false'}">${esc(T(`n_g_${k}`))}</button>`;
        const controls = `<div class="nt-gc"><div class="nt-chips" role="group" aria-label="${esc(T('n_v_gantt'))}">${span3('1w')}${span3('3w')}${span3('3m')}</div>
            <div class="nt-gnav"><button type="button" class="nt-gn" data-act="nt-gnav" data-value="-1" aria-label="${esc(T('n_g_prev'))}">‹</button><span role="status" aria-label="${esc(T('n_g_range_aria'))}">${esc(shortDay(from))} – ${esc(shortDay(to))}</span><button type="button" class="nt-gn" data-act="nt-gnav" data-value="1" aria-label="${esc(T('n_g_next'))}">›</button><button type="button" class="nt-chip" data-act="nt-gnav" data-value="0">${esc(T('n_g_today'))}</button></div></div>`;
        const notes = `${out ? `<p class="mi-muted nt-plain">${esc(out === 1 ? T('n_g_out1') : T('n_g_out', { n: out }))}</p>` : ''}${plainNote(plain)}${moreBtn()}`;
        if (!dated.length) return `${controls}<p class="mi-empty">${esc(T('n_b_empty'))}</p>${notes}`;
        if (!rows.length) return `${controls}<p class="mi-empty">${esc(T('n_g_empty'))}</p>${notes}`;
        const row = (n) => {
            norm(n); const a = a0(n); const b = b0(n); const ev = n.kind === 'event' || a === b; const late = isLate(n, today);
            const p = n.progress !== undefined ? n.progress : progressOf(n.itemsTotal || 0, n.itemsDone || 0, n.status);
            const l = Math.max(0, pos(a)); const r = Math.min(100, pos(addDays(b, 1))); const w = Math.max(r - l, 2.2);
            const info = dateInfo(n); const sub = late ? T('n_s_late') : n.kind === 'event' ? (info ? info.text : '') : (n.itemsTotal || n.status === 'done') ? `${p} %` : T(`n_s_${n.status || 'todo'}`);
            const aria = a === b ? T('n_g_row_day', { t: n.title || T('n_no_title'), a: fmtDay(a) }) : T('n_g_row', { t: n.title || T('n_no_title'), a: fmtDay(a), b: fmtDay(b), p });
            const mark = ev ? `<span class="nt-gms" style="--l:${Math.min(Math.max(pos(a) + 50 / span, 1.5), 98.5)}%"></span>`
                : `<span class="nt-gbar${late ? ' late' : ''}${n.status === 'done' ? ' done' : ''}${a < from ? ' cl' : ''}${b > to ? ' cr' : ''}" style="--l:${l}%;--w:${Math.min(w, 100 - l)}%"><i style="--p:${Math.min(100, Math.max(0, p))}%"></i></span>`;
            return `<button type="button" class="nt-gr" data-act="nt-open-note" data-id="${esc(n.id)}" aria-label="${esc(aria)}"><span class="nt-gl"><b>${esc(n.title || T('n_no_title'))}</b><small class="${late ? 'bad' : ''}">${esc(sub)}</small></span><span class="nt-gk" style="--cc:${late ? 'var(--mi-bad)' : catColor(n)}">${mark}</span></button>`;
        };
        const cols = span === 7 ? 7 : span === 21 ? 3 : 13; const tx = pos(today) + 50 / span;
        const todayLine = tx >= 0 && tx <= 100 ? `<span class="nt-gtoday" style="--x:${tx}%" aria-hidden="true"></span>` : '';
        return `${controls}<div class="nt-gt" style="--cols:${cols}"><div class="nt-gh${span === 91 ? ' fl' : ''}" aria-hidden="true">${ganttHead(from, span)}</div><div class="nt-gb">${todayLine}${rows.map(row).join('')}</div></div>
            <div class="nt-gleg" aria-hidden="true"><span><i class="b"></i>${esc(T('n_g_leg_dates'))}</span><span><i class="p"></i>${esc(T('n_g_leg_prog'))}</span><span><i class="d"></i>${esc(T('n_g_leg_day'))}</span><span><i class="t"></i>${esc(T('n_g_leg_today'))}</span></div>${notes}`;
    }
    function listBody() {
        if (N.list === null) return `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        if (N.error && !N.list.length) return `<p class="mi-err" role="alert">${esc(N.error)}</p><button type="button" class="mi-btn block" data-act="nt-retry">${esc(T('n_retry'))}</button>`;
        if (!N.list.length) return `<p class="mi-empty">${esc(N.q.trim() ? T('n_empty_search', { q: N.q.trim() }) : N.filter !== 'all' || N.cat || hasAdv() ? T('n_empty_filter') : T('n_empty'))}</p>`;
        if (N.view === 'board') return boardBody();
        if (N.view === 'gantt') return ganttBody();
        const pinned = N.list.filter((n) => n.pinned); const rest = N.list.filter((n) => !n.pinned);
        const grouped = pinned.length && rest.length && N.filter === 'all' && !N.q.trim();
        const group = (title, arr) => (arr.length ? `<h2 class="nt-h">${esc(title)}</h2><div class="nt-grid">${arr.map(card).join('')}</div>` : '');
        const body = grouped ? group(T('n_pinned_h'), pinned) + group(T('n_recent_h'), rest) : `<div class="nt-grid">${N.list.map(card).join('')}</div>`;
        return `${body}${N.list.length < N.listTotal ? `<button type="button" class="mi-btn small ghost block" data-act="nt-more">${esc(T('n_more'))}</button>` : ''}`;
    }
    function listView() {
        const advN = advCount();
        return `<main class="mi-main nt"><div id="mi-nt-banners">${banners()}</div>
            ${window.MiReports ? window.MiReports.button('notes') : ''}<div id="mi-nt-charts">${CH ? CH.view() : ''}</div>
            <div id="mi-nt-tiles">${tilesHtml()}</div>
            <div id="mi-nt-view">${viewSwitch()}</div>
            <div class="nt-srbar"><div class="mi-field nt-search"><label class="mi-sr" for="mi-nt-q">${esc(T('n_search'))}</label><input id="mi-nt-q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${esc(T('n_search'))}" value="${esc(N.q)}"></div>
                <button type="button" class="nt-fbtn${advN ? ' on' : ''}" data-act="nt-filters-open" aria-label="${esc(T('n_fl_btn'))}${advN ? ` (${advN})` : ''}">${ICON_FILTER}<span>${esc(T('n_fl_btn'))}</span>${advN ? `<em>${advN}</em>` : ''}</button></div>
            ${activeHtml()}
            <div class="nt-chips" role="group" aria-label="${esc(T('n_filters'))}">${chipsHtml()}</div>
            <div id="mi-nt-list">${listBody()}</div>
            <button type="button" class="nt-fab" data-act="nt-new">${ICON_PLUS}<span>${esc(T('n_new'))}</span></button></main>`;
    }
    const dueTag = (i) => { if (!i.dueOn) return ''; const today = todayStr(); return `<small class="nt-idue${!i.done && i.dueOn < today ? ' bad' : ''}">${esc(relDay(i.dueOn, today) || fmtDay(i.dueOn))}</small>`; };
    const itemsHtml = (n) => (n.items.length ? `<ul class="nt-items">${n.items.map((i) => { const wm = SHR ? SHR.whoDid(n, i) : ''; const main = `<span class="${i.done ? 'done' : ''}">${esc(i.text)}</span>`; return `<li><label class="nt-chk"><input type="checkbox" data-act="nt-item" data-nt-item="${esc(i.id)}"${i.done ? ' checked' : ''}>${wm ? `<span class="nt-itc">${main}${wm}</span>${dueTag(i)}` : `${main}${dueTag(i)}`}</label></li>`; }).join('')}</ul>` : '');
    // «Faltan 6 días», «Termina hoy» o, si ya se pasó, «Venció ayer»
    function leftText(n) {
        const due = dueOf(n); if (!due || n.status === 'done' || n.kind === 'event') return '';
        const today = todayStr(); if (isLate(n, today)) return dateInfo(n).text;
        const k = diffDays(due, today);
        return k <= 0 ? T('n_d_left_0') : k === 1 ? T('n_d_left_1') : T('n_d_left_n', { n: k });
    }
    // El avance, las fechas y el estado de una nota con seguimiento (el estado se cambia aquí con un toque)
    function trackHtml(n) {
        const total = n.items.length; const done = n.items.filter((i) => i.done).length;
        const p = n.progress !== undefined ? n.progress : progressOf(total, done, n.status);
        const left = leftText(n);
        const head = n.kind === 'event' ? '' : `<div class="nt-hd"><span class="nt-ring" style="--p:${p}%" role="img" aria-label="${esc(T('n_r_progress', { p }))}"><b>${p}%</b></span><div><b>${esc(total ? T('n_r_steps', { done, total }) : T('n_r_progress', { p }))}</b>${left ? `<small class="${isLate(n) ? 'bad' : ''}">${esc(left)}</small>` : ''}</div></div>`;
        const cell = (label, val) => (val ? `<div><span>${esc(label)}</span><b>${esc(val)}</b></div>` : '');
        const prio = (n.priority ? cell(T('n_f_prio'), T(`n_p_${n.priority}`)) : '') + (n.importance ? cell(T('n_f_imp'), T(`n_imp_${n.importance}`)) : '');
        const dts = n.kind === 'event'
            ? cell(T('n_f_day'), n.startOn ? fmtDay(n.startOn, true) : '') + cell(T('n_f_time'), fmtClock(n.startTime)) + cell(T('n_f_place'), n.place) + prio
            : cell(T('n_f_start'), n.startOn ? fmtDay(n.startOn) : '') + cell(T('n_f_end'), n.endOn ? fmtDay(n.endOn) : '') + prio;
        const states = STATUSES.map((s) => chip('nt-status', `data-value="${s}"`, T(`n_s_${s}`), n.status === s)).join('');
        return `<section class="mi-card nt-track">${head}${dts ? `<div class="nt-dts">${dts}</div>` : ''}<div class="mi-field"><span class="mi-label">${esc(T('n_r_state'))}</span><div class="nt-chips wrap" role="group" aria-label="${esc(T('n_r_state'))}">${states}</div></div></section>`;
    }
    // Lo que pasó en la nota (se creó, se marcó un paso, se terminó): sale de lo que ya se guarda, más reciente primero
    function historyHtml(n) {
        const h = Array.isArray(n.history) ? n.history : [];
        if (!h.length || !(isTracked(n) || h.length > 1)) return '';
        const shown = N.histAll ? h : h.slice(0, 6);
        const line = (x) => (x.type === 'step' ? (x.other ? ((SHR && SHR.shareOf(n) && SHR.shareOf(n).doneBy && SHR.shareOf(n).doneBy[x.itemId]) ? T('n_h_step_by', { name: SHR.shareOf(n).doneBy[x.itemId], text: x.text }) : T('n_h_step_other', { text: x.text })) : T('n_h_step', { text: x.text })) : x.type === 'done' ? T('n_h_done') : T('n_h_created'));
        return `<section class="mi-card nt-hist"><h2>${esc(T('n_r_hist'))}</h2><ul>${shown.map((x) => `<li><span>${esc(when(x.at))}</span><b>${esc(line(x))}</b></li>`).join('')}</ul>${h.length > 6 && !N.histAll ? `<button type="button" class="mi-btn small ghost" data-act="nt-hist-more">${esc(T('n_more'))}</button>` : ''}</section>`;
    }
    function noteView() {
        const n = norm(N.note);
        if (!n) return `<main class="mi-main nt"><div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        const done = n.items.filter((i) => i.done).length;
        const tracked = isTracked(n);
        const inner = `${n.body ? `<p class="nt-body">${esc(n.body)}</p>` : ''}${itemsHtml(n)}`;
        return `<main class="mi-main nt"><div id="mi-nt-banners">${banners()}</div>
            <div class="nt-top"><button type="button" class="mi-btn ghost small" data-act="nt-back">‹ ${esc(T('n_back'))}</button>
                <button type="button" class="mi-icon-btn nt-pinbtn" data-act="nt-pin-toggle" aria-pressed="${n.pinned ? 'true' : 'false'}" aria-label="${esc(T(n.pinned ? 'n_unpin' : 'n_pin'))}" title="${esc(T(n.pinned ? 'n_unpin' : 'n_pin'))}">${ICON_PIN}</button></div>
            <section class="mi-card nt-read"><h1>${esc(n.title || T('n_no_title'))}</h1>
                <div class="nt-meta">${catPill(n.catId)}${kindTag(n)}${statePill(n)}${n.items.length && !tracked ? `<small>${esc(T('n_items_of', { done, total: n.items.length }))}</small>` : ''}<small class="nt-when">${esc(n.pending ? T('n_pending_tag') : T('n_edited', { when: when(n.updatedAt) }))}</small></div>
                ${tracked ? '' : inner}</section>
            ${tracked ? trackHtml(n) : ''}${tracked && inner ? `<section class="mi-card nt-read">${inner}</section>` : ''}${historyHtml(n)}${SHR ? SHR.ownerBlock(n) : ''}
            <button type="button" class="mi-btn block" data-act="nt-edit">${ICON_EDIT}<span>${esc(T('n_edit'))}</span></button>
            <button type="button" class="mi-btn danger block" data-act="nt-del-ask">${esc(T('n_delete'))}</button></main>`;
    }
    const itemRow = (it, i, kind) => `<li class="nt-irow${kind === 'plan' ? ' wide' : ''}"><input type="checkbox" data-act="nt-idone" data-nt-idone="${i}"${it.done ? ' checked' : ''} aria-label="${esc(T(kind === 'plan' ? 'n_step_done' : 'n_item_done'))}"><input type="text" class="nt-itext" data-nt-itext="${i}" maxlength="300" value="${esc(it.text)}" aria-label="${esc(T(kind === 'plan' ? 'n_f_steps' : 'n_f_items'))} ${i + 1}"><button type="button" class="mi-icon-btn" data-act="nt-rm-item" data-i="${i}" aria-label="${esc(T(kind === 'plan' ? 'n_rm_step' : 'n_rm_item'))}">${ICON_X}</button>${kind === 'plan' ? `<label class="nt-idw"><span>${esc(T('n_f_due'))}</span><input type="date" class="nt-idate" data-nt-idate="${i}" min="2000-01-01" max="2100-12-31" value="${esc(it.dueOn || '')}" aria-label="${esc(T('n_f_step_date', { n: i + 1 }))}">${it.dueOn ? `<button type="button" class="mi-icon-btn" data-act="nt-clear-date" data-f="item" data-i="${i}" aria-label="${esc(T('n_f_clear'))}">${ICON_X}</button>` : ''}</label>` : ''}</li>`;
    const clearBtn = (field) => `<button type="button" class="mi-icon-btn" data-act="nt-clear-date" data-f="${field}" aria-label="${esc(T('n_f_clear'))}">${ICON_X}</button>`;
    const dateField = (id, label, val, field) => `<div class="mi-field nt-df"><label for="${id}">${esc(label)}</label><div class="nt-dwrap"><input id="${id}" type="date" min="2000-01-01" max="2100-12-31" value="${esc(val)}">${val ? clearBtn(field) : ''}</div></div>`;
    function editView() {
        const d = N.draft; if (!d) return listView();
        const kind = d.kind; const plan = kind === 'plan'; const ev = kind === 'event';
        const cats = (N.cats || []).map((c) => chip('nt-pick-cat', `data-cat="${c.id}"`, c.name, d.catId === c.id, catDot(c))).join('');
        const titleB = `<div class="mi-field"><label for="mi-nt-title">${esc(T('n_f_title'))}</label><input id="mi-nt-title" type="text" maxlength="120" autocomplete="off" value="${esc(d.title)}"></div>`;
        const catB = `<div class="mi-field"><span class="mi-label">${esc(T('n_f_cat'))}</span><div class="nt-chips wrap" role="group">${chip('nt-pick-cat', 'data-cat="0"', T('n_f_none'), !d.catId)}${cats}</div></div>`;
        const bodyB = kind === 'list' && !d.body ? '' : `<div class="mi-field"><label for="mi-nt-body">${esc(T('n_f_body'))}</label><textarea id="mi-nt-body" rows="${plan || ev ? 3 : 5}" maxlength="20000">${esc(d.body)}</textarea></div>`;
        const itemsB = kind === 'list' || plan || d.items.length ? `<div class="mi-field"><span class="mi-label">${esc(T(plan ? 'n_f_steps' : 'n_f_items'))}</span><ul class="nt-ilist">${d.items.map((it, i) => itemRow(it, i, kind)).join('')}</ul>
                    <div class="nt-newitem"><input id="mi-nt-newitem" type="text" maxlength="300" autocomplete="off" enterkeyhint="done" placeholder="${esc(T(plan ? 'n_step_ph' : 'n_item_ph'))}" aria-label="${esc(T(plan ? 'n_add_step' : 'n_add_item'))}"><button type="button" class="mi-btn small" data-act="nt-add-item">${ICON_PLUS}<span>${esc(T(plan ? 'n_add_step' : 'n_add_item'))}</span></button></div></div>` : '';
        const dates = ev
            ? `<div class="nt-dgrid">${dateField('mi-nt-day', T('n_f_day'), d.startOn, 'startOn')}<div class="mi-field nt-df"><label for="mi-nt-time">${esc(T('n_f_time'))}</label><div class="nt-dwrap"><input id="mi-nt-time" type="time" value="${esc(d.startTime)}">${d.startTime ? clearBtn('startTime') : ''}</div></div></div>
                <div class="mi-field"><label for="mi-nt-place">${esc(T('n_f_place'))}</label><input id="mi-nt-place" type="text" maxlength="120" autocomplete="off" placeholder="${esc(T('n_f_place_ph'))}" value="${esc(d.place)}"></div>`
            : `<div class="nt-dgrid">${dateField('mi-nt-start', T('n_f_start'), d.startOn, 'startOn')}${dateField('mi-nt-end', T('n_f_end'), d.endOn, 'endOn')}</div>`;
        const statusChips = STATUSES.map((s) => chip('nt-pick-status', `data-value="${s}"`, T(`n_s_${s}`), d.status === s)).join('');
        const prioChips = [0, 1, 2, 3].map((p) => chip('nt-pick-prio', `data-value="${p}"`, T(`n_p_${p}`), d.priority === p)).join('');
        // «¿Qué tan importante es?»: Automática (Umbral decide) o una de las tres; solo de la dueña de la nota
        const impAuto = () => { const p = window.MiPrio; if (!p || !p.auto) return ''; const date = d.startOn || d.endOn; if (!date) return ''; return p.auto({ kind: 'note', date, time: d.startTime }, p.nowOf()).level; };
        const impHint = d.importance ? T(`n_imp_s_${d.importance}`) : (impAuto() ? T('n_imp_hint_auto', { level: T(`n_imp_${impAuto()}`) }) : '');
        const impChips = chip('nt-pick-imp', 'data-value=""', T('n_imp_auto'), !d.importance) + IMP.map((lv) => chip('nt-pick-imp', `data-value="${lv}"`, T(`n_imp_${lv}`), d.importance === lv)).join('');
        const impB = `<div class="mi-field"><span class="mi-label">${esc(T('n_f_imp'))}</span><div class="nt-chips wrap" role="group" aria-label="${esc(T('n_f_imp'))}">${impChips}</div>${impHint ? `<small class="mi-muted">${esc(impHint)}</small>` : ''}</div>`;
        const moreB = plan || ev || d.more ? `<div class="nt-more">${dates}<div class="mi-field"><span class="mi-label">${esc(T('n_f_status'))}</span><div class="nt-chips wrap" role="group">${statusChips}</div></div><div class="mi-field"><span class="mi-label">${esc(T('n_f_prio'))}</span><div class="nt-chips wrap" role="group">${prioChips}</div></div>${impB}</div>` : '';
        const toggleB = plan || ev ? '' : `<button type="button" class="mi-btn ghost small block" data-act="nt-dates-toggle" aria-expanded="${d.more ? 'true' : 'false'}">${ICON_CAL}<span>${esc(T(d.more ? 'n_f_dates_close' : 'n_f_dates_open'))}</span></button>`;
        const order = plan ? [bodyB, moreB, itemsB] : ev ? [moreB, bodyB, itemsB] : kind === 'list' ? [itemsB, bodyB, toggleB, moreB] : [bodyB, itemsB, toggleB, moreB];
        return `<main class="mi-main nt"><div id="mi-nt-banners">${banners()}</div>
            <div class="nt-top"><h1>${esc(T(`${d.id || d.pendingId ? 'n_ed_' : 'n_new_'}${kind}`))}</h1><button type="button" class="mi-btn ghost small" data-act="nt-cancel">${esc(T('n_cancel'))}</button></div>
            <section class="mi-card nt-form">
                ${titleB}${catB}${order.join('')}
                <label class="mi-switch"><span><strong>${esc(T('n_pin_sw'))}</strong></span><input id="mi-nt-pinsw" data-act="nt-pinsw" type="checkbox"${d.pinned ? ' checked' : ''}></label>
                ${d.error ? `<p class="mi-err" role="alert">${esc(d.error)}</p>` : ''}
                <button type="button" class="mi-btn block" data-act="nt-save"${d.busy ? ' disabled' : ''}>${esc(T(d.busy ? 'n_saving' : 'n_save'))}</button></section></main>`;
    }
    function catsView() {
        const cats = N.cats;
        let body;
        if (cats === null) body = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        else {
            const rows = cats.map((c) => `<div class="nt-crow">${catGlyph(c, true)}<button type="button" class="nt-cname" data-act="nt-cat-open" data-cat="${c.id}"><b>${esc(c.name)}</b><small>${esc(T(c.noteCount === 1 ? 'n_cat_count1' : 'n_cat_count', { n: c.noteCount }))} · ${esc(T('n_cat_only_you'))}</small></button>${SHR ? SHR.catButton(c) : ''}<button type="button" class="mi-icon-btn" data-act="nt-cat-edit" data-cat="${c.id}" aria-label="${esc(`${T('n_cat_edit')}: ${c.name}`)}">${ICON_EDIT}</button></div>`).join('');
            const noneRow = N.none ? `<div class="nt-crow"><span class="nt-cg big" style="--nc:${COLORS.gray}" aria-hidden="true">${svg('<path d="M6 3h9l4 4v14H6z"/>')}</span><button type="button" class="nt-cname" data-act="nt-cat-open" data-cat="none"><b>${esc(T('n_f_none'))}</b><small>${esc(T(N.none === 1 ? 'n_cat_count1' : 'n_cat_count', { n: N.none }))}</small></button></div>` : '';
            body = `${cats.length || noneRow ? `<section class="mi-card nt-clist">${rows}${noneRow}</section>` : ''}
                ${cats.length ? '' : `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('n_cat_empty'))}</p><p class="mi-muted" style="margin:0">${esc(T('n_cat_suggest_hint'))}</p><button type="button" class="mi-btn block" data-act="nt-cat-suggest"${N.busy ? ' disabled' : ''}>${esc(T('n_cat_suggest'))}</button></section>`}
                <button type="button" class="mi-btn block" data-act="nt-cat-new">${ICON_PLUS}<span>${esc(T('n_cat_new'))}</span></button>`;
        }
        return `<main class="mi-main nt"><div id="mi-nt-banners">${banners()}</div><h1>${esc(T('n_cats_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('n_cats_sub'))}</p>${body}${dataCard(true)}</main>`;
    }
    function view() {
        if (SHR && SHR.owns(N.screen)) return SHR.view();
        if (N.screen === 'note') return noteView();
        if (N.screen === 'edit') return editView();
        if (N.screen === 'cats') return catsView();
        return listView();
    }

    // La barra de abajo DENTRO de Notas (Daniel, 2026-12-18): las opciones del servicio y, a la izquierda, «Umbral» como círculo aparte (Daniel, 2026-12-19, opción D) para volver al menú inicial
    function nav() {
        const tab = (screen, label, icon, current) => `<button type="button" class="mi-tab" data-act="nt-tab" data-screen="${screen}"${current ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        return `<nav class="mi-nav nt-nav" aria-label="${esc(T('n_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb nt-umbral" data-act="nt-umbral" aria-label="${esc(T('n_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('n_navUmbral'))}</span></button>${tab('list', T('n_navNotes'), ICON, N.screen !== 'cats')}${tab('cats', T('n_navCats'), ICON_CATS, N.screen === 'cats')}</div></nav>`;
    }
    // El mosaico de Servicios (mi-app.js le pone el marco): color dorado de Notas
    const logo = `<span class="mi-svc-logo" style="--svc:#B7791F;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;

    // «Mis datos de Notas»: solo si la persona tiene datos guardados (conteo > 0), aunque el servicio no esté disponible. Descargar y borrar siempre funcionan mientras haya sesión. inService = dentro de Categorías (ya está abierto)
    function dataCard(inService) {
        const nt = S.me && S.me.notes;
        if (!nt || !nt.hasData) return '';
        return `<section class="mi-card" id="mi-nt-mydata"><h2>${esc(T('n_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(nt.visible || inService ? T('n_data_hint') : T('n_data_yo', { n: nt.notes + nt.cats }))}</p>
            <button type="button" class="mi-btn ghost block" data-act="nt-download">${esc(T('n_dl'))}</button><button type="button" class="mi-btn danger block" data-act="nt-data-ask">${esc(T('n_del_data'))}</button></section>`;
    }

    // ---- ventanas ----
    function modal(m) {
        if (SHR && /^nt-sh-/.test(m.type)) return SHR.modal(m);
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, text, doAct, doLabel, cancelLabel) => shell(`<h2>${esc(title)}</h2>${text ? `<p class="mi-muted" style="margin:0">${esc(text)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(cancelLabel || T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${doAct}">${esc(doLabel)}</button></div>`);
        if (m.type === 'nt-kind') return shell(`<h2>${esc(T('n_kind_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('n_kind_sub'))}</p><div class="nt-kinds">${NOTE_KINDS.map((k) => `<button type="button" class="nt-kd" data-act="nt-kind-pick" data-kind="${k}">${KIND_ICON[k]}<b>${esc(T(`n_k_${k}`))}</b><small>${esc(T(`n_kd_${k}`))}</small></button>`).join('')}</div><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('n_cancel'))}</button></div>`);
        if (m.type === 'nt-filters') {
            const f = N.fdraft || blankF();
            const opt = (fk, v, label, on) => chip('nt-fopt', `data-fk="${fk}" data-fv="${esc(v)}"`, label, on);
            const group = (title, inner) => `<div class="mi-field"><span class="mi-label">${esc(title)}</span><div class="nt-chips wrap" role="group" aria-label="${esc(title)}">${inner}</div></div>`;
            return shell(`<div class="nt-fh"><span class="nt-cg big" style="--nc:${COLORS.gold}" aria-hidden="true">${ICON_FILTER}</span><div><h2>${esc(T('n_fl_title'))}</h2><small class="mi-muted">${esc(T('n_fl_sub'))}</small></div></div>
                ${group(T('n_fl_status'), [...STATUSES, 'late'].map((s) => opt('status', s, T(`n_s_${s}`), f.status.includes(s))).join(''))}
                ${group(T('n_fl_when'), ['late', 'today', 'week', 'month', 'none'].map((w) => opt('when', w, T(`n_w_${w}`), f.when === w)).join(''))}
                ${group(T('n_fl_kind'), NOTE_KINDS.map((k) => opt('kind', k, T(`n_k_${k}`), f.kind.includes(k))).join(''))}
                ${group(T('n_fl_prio'), ['3', '2', '1'].map((p) => opt('prio', p, T(`n_p_${p}`), f.prio.includes(p))).join(''))}
                <div class="row"><button type="button" class="mi-btn ghost" data-act="nt-fd-clear">${esc(T('n_fl_clear'))}</button><button type="button" class="mi-btn" data-act="nt-f-apply">${esc(T('n_fl_apply'))}</button></div>`);
        }
        if (m.type === 'nt-state') {
            const n = (N.list || []).find((x) => String(x.id) === String(m.id)); if (!n) return '';
            return shell(`<h2>${esc(T('n_b_move'))}</h2><p class="mi-muted" style="margin:0">${esc(n.title || T('n_no_title'))}</p><div class="nt-chips wrap" role="group" aria-label="${esc(T('n_b_move'))}">${STATUSES.map((st) => chip('nt-bpick', `data-id="${esc(n.id)}" data-value="${st}"`, T(`n_s_${st}`), (n.status || 'todo') === st)).join('')}</div><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('n_cancel'))}</button></div>`);
        }
        if (m.type === 'nt-del') return ask(T('n_del_ask'), '', 'nt-del-do', T('n_del_yes'));
        if (m.type === 'nt-discard') return ask(T('n_discard_ask'), '', 'nt-discard-do', T('n_discard_yes'), T('n_keep'));
        if (m.type === 'nt-logout') return shell('<h2>' + esc(T('n_logout_title', { n: m.n })) + '</h2><p class="mi-muted" style="margin:0">' + esc(T('n_logout_body')) + '</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">' + esc(T('n_logout_cancel')) + '</button><button type="button" class="mi-btn danger" data-act="nt-logout-do">' + esc(T('n_logout_yes')) + '</button></div>');
        if (m.type === 'nt-queue') return ask(T('n_pending_ask'), '', 'nt-queue-discard-do', T('n_pending_discard'));
        if (m.type === 'nt-catdel') return ask(T(m.n > 1 ? 'n_cat_del_ask' : m.n === 1 ? 'n_cat_del_ask1' : 'n_cat_del_ask0', { name: m.name, n: m.n }), '', 'nt-cat-del-do', T('n_cat_del_do'));
        if (m.type === 'nt-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-nt-data-form" role="dialog" aria-modal="true"><h2>${esc(T('n_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('n_del_data_ask'))}</p><div class="mi-field"><label for="mi-nt-data-pin">${esc(T('fPin'))}</label><input id="mi-nt-data-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" required></div><p class="mi-err" id="mi-nt-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('n_no'))}</button><button type="submit" class="mi-btn danger">${esc(T('n_del_data_btn'))}</button></div></form></div>`;
        if (m.type === 'nt-cat') {
            const f = N.catForm; if (!f) return '';
            const sw = Object.keys(COLORS).map((k) => `<button type="button" class="nt-sw" style="--nc:${COLORS[k]}" data-act="nt-cat-color" data-value="${k}" aria-pressed="${f.color === k ? 'true' : 'false'}" aria-label="${esc(T(`n_col_${k}`))}"></button>`).join('');
            const ic = Object.keys(GLYPH).map((k) => `<button type="button" class="nt-ic" style="--nc:${COLORS[f.color] || COLORS.blue}" data-act="nt-cat-icon" data-value="${k}" aria-pressed="${f.icon === k ? 'true' : 'false'}" aria-label="${esc(T(`n_ic_${k}`))}">${svg(GLYPH[k])}</button>`).join('');
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-nt-cat-form" role="dialog" aria-modal="true" novalidate><h2>${esc(T(f.id ? 'n_cat_edit' : 'n_cat_new'))}</h2>
                <div class="mi-field"><label for="mi-nt-cat-name">${esc(T('n_cat_name'))}</label><input id="mi-nt-cat-name" type="text" maxlength="30" autocomplete="off" value="${esc(f.name)}" required></div>
                <div class="mi-field"><span class="mi-label">${esc(T('n_cat_color'))}</span><div class="nt-swatches">${sw}</div></div>
                <div class="mi-field"><span class="mi-label">${esc(T('n_cat_icon'))}</span><div class="nt-icons">${ic}</div></div>
                ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn"${f.busy ? ' disabled' : ''}>${esc(T('n_cat_save'))}</button></div>
                ${f.id ? `<button type="button" class="mi-btn danger block" data-act="nt-cat-del-ask" data-cat="${f.id}">${esc(T('n_cat_del'))}</button>` : ''}</form></div>`;
        }
        return '';
    }
    function focus() { const el = document.getElementById('mi-nt-cat-name') || document.getElementById('mi-nt-data-pin') || document.getElementById('mi-nt-sh-code'); if (el) el.focus(); }

    // ---- acciones ----
    async function openNote(id) {
        N.from = 'list';
        const cached = loadCache() && N.cache.notes[String(id)];
        N.note = cached || null; N.screen = 'note'; H.render(); window.scrollTo(0, 0);
        if (Number(id) < 0) return; // una nota creada sin internet: solo existe en este aparato hasta que se envíe
        try {
            const out = await H.api('GET', `/notes/notes/${encodeURIComponent(id)}`);
            if (N.screen !== 'note' || (N.note && N.note.id !== out.note.id && cached)) return;
            N.note = SHR ? SHR.merge(out) : out.note; cachePut(out.note); repaint();
        } catch (e) {
            if (bad(e, true)) return;
            if (e && e.code === 'NOT_FOUND') { H.toast(T('n_e_NOT_FOUND')); N.screen = 'list'; await loadList(); await loadCats(); repaint(); return; }
            if (!N.note) { N.screen = 'list'; H.toast(err(e)); repaint(); }
        }
    }
    function newDraft(note, kind) {
        if (note) {
            norm(note);
            return { id: note.id, uid: note.uid, kind: note.kind, title: note.title, body: note.body, catId: note.catId || 0, pinned: !!note.pinned, items: note.items.map((i) => ({ id: i.id, text: i.text, done: !!i.done, dueOn: i.dueOn || '' })),
                status: note.status, priority: note.priority, importance: note.importance || '', startOn: note.startOn, endOn: note.endOn, startTime: note.startTime, place: note.place, more: !!(note.startOn || note.endOn || note.status !== 'todo' || note.priority),
                dirty: false, error: '', busy: false, pendingId: note.pending ? note.id : 0 };
        }
        // Un evento nace con el día de hoy y un plan empieza hoy: se cambia con un toque
        return { id: 0, uid: newUid(), kind, title: '', body: '', catId: /^\d+$/.test(N.cat) ? Number(N.cat) : 0, pinned: false, items: [], status: 'todo', priority: 0, importance: '', startOn: kind === 'event' || kind === 'plan' ? todayStr() : '', endOn: '', startTime: '', place: '', more: false, dirty: false, error: '', busy: false, pendingId: 0 };
    }
    function startEdit(note, from, kind) { N.draft = newDraft(note, kind || 'note'); N.from = from; N.screen = 'edit'; H.render(); window.scrollTo(0, 0); const t = document.getElementById(note ? 'mi-nt-body' : 'mi-nt-title'); if (t && !note) t.focus(); }
    function closeEdit(savedNote) {
        const back = N.from === 'note' && savedNote ? 'note' : 'list';
        N.draft = null; N.screen = back; if (back === 'note') N.note = savedNote;
        H.render(); window.scrollTo(0, 0);
        if (back === 'list') { loadCats(); loadList(); }
    }
    function readDraft() {
        const d = N.draft;
        return {
            title: d.title, body: d.body, catId: d.catId || 0, pinned: !!d.pinned, kind: d.kind, status: d.status, priority: d.priority, importance: IMP.includes(d.importance) ? d.importance : null, startOn: d.startOn, endOn: d.endOn, startTime: d.startTime, place: d.place.trim(),
            items: d.items.filter((i) => i.text.trim()).map((i) => (i.id ? { id: i.id, text: i.text, done: !!i.done, dueOn: i.dueOn || '' } : { text: i.text, done: !!i.done, dueOn: i.dueOn || '' })),
        };
    }
    // Las reglas entre campos, las mismas del servidor: se avisan aquí antes de mandar
    function shapeProblem(f) {
        if (f.startOn && f.endOn && f.endOn < f.startOn) return 'DATES';
        if (f.kind === 'event' && !f.startOn) return 'EVENT_DATE';
        if (f.startTime && !f.startOn) return 'TIME_NEEDS_DATE';
        return '';
    }
    async function save() {
        const d = N.draft; if (!d || d.busy) return;
        const fields = readDraft();
        if (!fields.title.trim() && !fields.body.trim() && !fields.items.length) { d.error = T('n_e_EMPTY'); H.render(); return; }
        const problem = shapeProblem(fields); if (problem) { d.error = T(`n_e_${problem}`); H.render(); return; }
        d.error = ''; d.busy = true; H.render();
        const offlineSave = () => {
            const tempId = d.id || d.pendingId || -Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 1000);
            const base = (N.cache && N.cache.notes[String(d.id)]) || {};
            const now = new Date().toISOString();
            const items = fields.items.map((i, k) => ({ id: i.id || -(k + 1), text: i.text, done: !!i.done, doneBy: 0, doneAt: '', dueOn: i.dueOn || '' }));
            const full = { id: tempId, uid: d.uid, catId: fields.catId, title: fields.title.trim(), body: fields.body, pinned: fields.pinned, items, kind: fields.kind, status: fields.status, priority: fields.priority, importance: fields.importance || '', startOn: fields.startOn, endOn: fields.endOn, startTime: fields.startTime, place: fields.place, doneAt: fields.status === 'done' ? (base.doneAt || now) : '', createdAt: base.createdAt || now, updatedAt: now, pending: true };
            full.progress = progressOf(items.length, items.filter((i) => i.done).length, full.status); full.history = base.history;
            cachePut(full); enqueue({ kind: 'save', uid: d.uid, id: d.id > 0 ? d.id : 0, fields });
            H.toast(T('n_saved_off')); closeEdit(full);
        };
        if (offline()) { offlineSave(); return; }
        try {
            const out = d.id > 0 ? await H.api('PUT', `/notes/notes/${d.id}`, fields) : await H.api('POST', '/notes/notes', { ...fields, uid: d.uid });
            cachePut(out.note); H.toast(T('n_saved')); closeEdit(out.note);
        } catch (e) {
            if (e && e.code === 'OFFLINE') { offlineSave(); return; }
            d.busy = false;
            if (bad(e, true)) return;
            d.error = err(e); H.render();
        }
    }
    // El estado y el avance de una nota con seguimiento, calculados aquí con las mismas reglas del servidor (así se ven al instante, también sin internet)
    function applyLocalState(n) {
        const total = n.items.length; const done = n.items.filter((i) => i.done).length;
        if (isTracked(n)) { const next = autoStatus(n.status, total, done); if (next !== n.status) { n.status = next; n.doneAt = next === 'done' ? new Date().toISOString() : ''; } }
        n.progress = progressOf(total, done, n.status);
    }
    async function toggleItem(itemId, done) {
        const n = N.note; if (!n) return;
        const it = n.items.find((x) => x.id === itemId); if (!it) return;
        const before = { status: n.status, doneAt: n.doneAt, progress: n.progress };
        it.done = done; n.updatedAt = new Date().toISOString(); applyLocalState(n); cachePut(n); repaint();
        const queueIt = () => { if (n.id < 0 || n.pending) { const q = N.queue.items.find((x) => x.kind === 'save' && x.uid === n.uid); if (q) { q.fields.items = n.items.map((i) => (i.id > 0 ? { id: i.id, text: i.text, done: !!i.done, dueOn: i.dueOn || '' } : { text: i.text, done: !!i.done, dueOn: i.dueOn || '' })); q.fields.status = n.status; saveQueue(); return; } } enqueue({ kind: 'toggle', id: n.id, itemId, done }); };
        if (offline() || n.id < 0) { queueIt(); return; }
        try { const out = await H.api('POST', `/notes/notes/${n.id}/items/${itemId}`, { done }); if (N.note && N.note.id === out.note.id) N.note = out.note; cachePut(out.note); repaint(); }
        catch (e) { if (e && e.code === 'OFFLINE') { queueIt(); return; } it.done = !done; Object.assign(n, before); cachePut(n); if (!bad(e)) repaint(); }
    }
    // Cambiar solo el estado o la prioridad de la nota abierta (sin abrir el editor); sin internet queda en cola como una edición más
    async function patchNote(fields) {
        const n = N.note; if (!n) return;
        const before = {}; Object.keys(fields).forEach((k) => { before[k] = n[k]; }); before.doneAt = n.doneAt; before.progress = n.progress;
        Object.assign(n, fields); n.updatedAt = new Date().toISOString();
        if (fields.status !== undefined) n.doneAt = fields.status === 'done' ? n.doneAt || n.updatedAt : '';
        n.progress = progressOf(n.items.length, n.items.filter((i) => i.done).length, n.status);
        cachePut(n); repaint();
        const queueIt = () => { const q = N.queue.items.find((x) => x.kind === 'save' && x.uid === n.uid); if (q) { q.fields = { ...q.fields, ...fields }; q.ts = Date.now(); saveQueue(); } else enqueue({ kind: 'save', uid: n.uid, id: n.id > 0 ? n.id : 0, fields }); };
        if (offline() || n.id < 0) { queueIt(); return; }
        try { const out = await H.api('PUT', `/notes/notes/${n.id}`, fields); if (N.note && N.note.id === out.note.id) N.note = out.note; cachePut(out.note); repaint(); }
        catch (e) { if (e && e.code === 'OFFLINE') { queueIt(); return; } Object.assign(n, before); cachePut(n); if (!bad(e)) repaint(); }
    }
    // Pasar una nota de columna desde el tablero: se ve al instante (también sin internet, en cola como una edición más)
    async function boardStatus(id, status) {
        S.modal = null;
        const n = (N.list || []).find((x) => String(x.id) === String(id)); if (!n || !STATUSES.includes(status) || (n.status || 'todo') === status) { H.render(); return; }
        const before = { status: n.status, doneAt: n.doneAt, progress: n.progress, updatedAt: n.updatedAt };
        const now = new Date().toISOString();
        const apply = (o) => { o.status = status; o.doneAt = status === 'done' ? (o.doneAt || now) : ''; o.updatedAt = now; };
        apply(n); n.progress = progressOf(n.itemsTotal || 0, n.itemsDone || 0, status);
        const c = ensureCache(); const cs = c.list.find((x) => x.id === n.id); if (cs) { apply(cs); cs.progress = n.progress; }
        const full = c.notes[String(n.id)]; if (full) { apply(full); full.progress = progressOf(full.items.length, full.items.filter((x) => x.done).length, status); } saveCache();
        H.render(); patchTiles();
        const fields = { status };
        const queueIt = () => { const q = N.queue.items.find((x) => x.kind === 'save' && x.uid === n.uid); if (q) { q.fields = { ...q.fields, ...fields }; q.ts = Date.now(); saveQueue(); } else enqueue({ kind: 'save', uid: n.uid, id: n.id > 0 ? n.id : 0, fields }); N.sum = sumFromCache(); patchTiles(); };
        if (offline() || n.id < 0) { queueIt(); return; }
        try { const out = await H.api('PUT', `/notes/notes/${n.id}`, fields); cachePut(out.note); const k = N.list.findIndex((x) => x.id === n.id); if (k >= 0) N.list[k] = norm(summaryOf(out.note)); repaint(); loadSummary(); }
        catch (e) { if (e && e.code === 'OFFLINE') { queueIt(); return; } Object.assign(n, before); if (cs) Object.assign(cs, before); if (full) Object.assign(full, before); saveCache(); if (!bad(e)) repaint(); }
    }
    async function pinToggle() {
        const n = N.note; if (!n) return;
        const pinned = !n.pinned; n.pinned = pinned; cachePut(n); repaint();
        const queueIt = () => { const q = n.pending ? N.queue.items.find((x) => x.kind === 'save' && x.uid === n.uid) : null; if (q) { q.fields.pinned = pinned; saveQueue(); } else enqueue({ kind: 'pin', id: n.id, pinned }); };
        if (offline() || n.id < 0) { queueIt(); return; }
        try { const out = await H.api('POST', `/notes/notes/${n.id}/pin`, { pinned }); N.note = out.note; cachePut(out.note); }
        catch (e) { if (e && e.code === 'OFFLINE') { queueIt(); return; } n.pinned = !pinned; cachePut(n); if (!bad(e)) repaint(); }
    }
    async function deleteNote() {
        const n = N.note; S.modal = null; if (!n) { H.render(); return; }
        const done = () => { cacheDrop(n.id); N.note = null; N.screen = 'list'; H.toast(T('n_deleted')); H.render(); window.scrollTo(0, 0); loadCats(); loadList(); };
        if (n.id < 0 || n.pending) { N.queue.items = N.queue.items.filter((q) => !(q.kind === 'save' && q.uid === n.uid)); if (n.id > 0) enqueue({ kind: 'del', id: n.id }); saveQueue(); done(); return; }
        if (offline()) { enqueue({ kind: 'del', id: n.id }); done(); return; }
        try { await H.api('DELETE', `/notes/notes/${n.id}`); done(); }
        catch (e) { if (e && e.code === 'OFFLINE') { enqueue({ kind: 'del', id: n.id }); done(); return; } if (e && e.code === 'NOT_FOUND') { done(); return; } if (!bad(e)) H.render(); }
    }
    // categorías
    const blankCat = () => ({ id: 0, name: '', color: 'blue', icon: 'star', error: '', busy: false });
    async function saveCat() {
        const f = N.catForm; if (!f || f.busy) return;
        const name = f.name.trim();
        if (!name) { f.error = T('n_e_CAT_NAME'); S.modal = { type: 'nt-cat' }; H.render(); return; }
        f.busy = true; f.error = ''; H.render();
        try {
            if (f.id) await H.api('PUT', `/notes/cats/${f.id}`, { name, color: f.color, icon: f.icon }); else await H.api('POST', '/notes/cats', { name, color: f.color, icon: f.icon });
            N.catForm = null; S.modal = null; H.toast(T('n_cat_saved')); await loadCats(); H.render();
        } catch (e) { f.busy = false; if (bad(e, true)) return; if (e && e.code === 'OFFLINE') f.error = H.T('offline'); else f.error = err(e); H.render(); }
    }
    async function suggestCats() {
        if (N.busy) return; N.busy = true; H.render();
        const sug = (H.lang() === 'en' ? TXT.en : TXT.es).n_sug;
        try { for (const s of sug) { const [name, color, icon] = s.split('|'); try { await H.api('POST', '/notes/cats', { name, color, icon }); } catch (e) { if (e && e.code !== 'CAT_EXISTS') throw e; } } H.toast(T('n_cats_made')); }
        catch (e) { if (!bad(e)) { /* ya se avisó */ } }
        N.busy = false; await loadCats(); H.render();
    }
    async function delCat(id) {
        S.modal = null; N.catForm = null;
        try { await H.api('DELETE', `/notes/cats/${id}`); H.toast(T('n_cat_deleted')); if (N.cat === String(id)) N.cat = ''; await loadCats(); } catch (e) { if (bad(e)) return; }
        H.render();
    }
    // mis datos
    async function download() {
        try {
            const res = await H.rawGet(`/notes/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-notes.txt' : 'mis-notas.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('n_dl_done'));
        } catch (e) { bad(e); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-nt-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/notes/data', { pin: document.getElementById('mi-nt-data-pin').value });
            const inNotes = S.view === 'notes';
            S.modal = null; purgeLocal(); reset();
            H.toast(T('n_del_data_done'));
            if (inNotes) { open(); } else { H.render(); H.reloadMe(); } // desde Cuenta solo se vuelve a leer la cuenta para que «Mis datos de Notas» desaparezca
            if (inNotes) H.reloadMe();
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }

    // ---- eventos ----
    async function click(act, el) {
        const id = el.dataset.id; const v = el.dataset.value;
        switch (act) {
            case 'nt-open': open(); break;
            case 'nt-umbral': leave(); break;
            case 'nt-tab':
                if (el.dataset.screen === 'cats') { N.screen = 'cats'; N.note = null; N.draft = null; H.render(); window.scrollTo(0, 0); loadCats().then(repaint); }
                else { N.screen = 'list'; N.note = null; N.draft = null; H.render(); window.scrollTo(0, 0); loadCats(); loadList(); }
                break;
            case 'nt-filter': N.filter = el.dataset.filter; N.cat = ''; N.list = null; N.listTotal = 0; H.render(); await loadList(); break;
            case 'nt-cat-filter': N.cat = N.cat === el.dataset.cat ? '' : el.dataset.cat; N.filter = 'all'; N.list = null; N.listTotal = 0; H.render(); await loadList(); break;
            case 'nt-cat-open': N.cat = el.dataset.cat; N.filter = 'all'; N.q = ''; N.list = null; N.screen = 'list'; H.render(); window.scrollTo(0, 0); await loadList(); break;
            case 'nt-more': await loadList(true); break;
            case 'nt-retry': N.list = null; H.render(); await Promise.all([loadCats(), loadList()]); break;
            case 'nt-open-note': await openNote(Number(id)); break;
            case 'nt-new': S.modal = { type: 'nt-kind' }; H.render(); break;
            case 'nt-kind-pick': S.modal = null; startEdit(null, 'list', NOTE_KINDS.includes(el.dataset.kind) ? el.dataset.kind : 'note'); break;
            case 'nt-tile': { const k = el.dataset.tile; const same = N.f.when === k && advCount() === 1; N.f = blankF(); if (!same) N.f.when = k; N.list = null; N.listTotal = 0; H.render(); await loadList(); break; }
            case 'nt-filters-open': N.fdraft = { status: N.f.status.slice(), when: N.f.when, kind: N.f.kind.slice(), prio: N.f.prio.slice() }; S.modal = { type: 'nt-filters' }; H.render(); break;
            case 'nt-fopt': {
                const f = N.fdraft; if (!f) break; const fk = el.dataset.fk; const fv = el.dataset.fv;
                if (fk === 'when') f.when = f.when === fv ? '' : fv; else f[fk] = f[fk].includes(fv) ? f[fk].filter((x) => x !== fv) : f[fk].concat(fv);
                H.render(); break;
            }
            case 'nt-fd-clear': N.fdraft = blankF(); H.render(); break;
            case 'nt-f-apply': N.f = N.fdraft || blankF(); N.fdraft = null; S.modal = null; N.list = null; N.listTotal = 0; H.render(); await loadList(); break;
            case 'nt-f-clear': N.f = blankF(); N.list = null; N.listTotal = 0; H.render(); await loadList(); break;
            case 'nt-f-remove': { const fk = el.dataset.fk; const fv = el.dataset.fv; if (fk === 'when') N.f.when = ''; else N.f[fk] = N.f[fk].filter((x) => x !== fv); N.list = null; N.listTotal = 0; H.render(); await loadList(); break; }
            case 'nt-status': await patchNote({ status: v }); break;
            case 'nt-view': if (VIEWS.includes(v) && v !== N.view) { N.view = v; N.goff = 0; H.store.set(vKey(), v); H.render(); } break;
            case 'nt-bstate': S.modal = { type: 'nt-state', id }; H.render(); break;
            case 'nt-bpick': await boardStatus(id, v); break;
            case 'nt-gspan': if (G_SPAN[v] && v !== N.gspan) { N.gspan = v; N.goff = 0; H.render(); } break;
            case 'nt-gnav': N.goff = v === '0' ? 0 : N.goff + (Number(v) < 0 ? -1 : 1); H.render(); break;
            case 'nt-hist-more': N.histAll = true; H.render(); break;
            case 'nt-pick-status': if (N.draft) { N.draft.status = v; N.draft.dirty = true; H.render(); } break;
            case 'nt-pick-imp': if (N.draft) { N.draft.importance = IMP.includes(v) ? v : ''; N.draft.dirty = true; H.render(); } break;
            case 'nt-pick-prio': if (N.draft) { N.draft.priority = Number(v) || 0; N.draft.dirty = true; H.render(); } break;
            case 'nt-dates-toggle': if (N.draft) { N.draft.more = !N.draft.more; H.render(); } break;
            case 'nt-clear-date':
                if (N.draft && el.dataset.f === 'item') { const it = N.draft.items[Number(el.dataset.i)]; if (it) { it.dueOn = ''; N.draft.dirty = true; H.render(); } }
                else if (N.draft && ['startOn', 'endOn', 'startTime'].includes(el.dataset.f)) { N.draft[el.dataset.f] = ''; N.draft.dirty = true; H.render(); }
                break;
            case 'nt-back': N.note = null; N.screen = 'list'; H.render(); window.scrollTo(0, 0); loadList(); break;
            case 'nt-edit': startEdit(N.note, 'note'); break;
            case 'nt-cancel': if (N.draft && N.draft.dirty) { S.modal = { type: 'nt-discard' }; H.render(); } else closeEdit(N.from === 'note' ? N.note : null); break;
            case 'nt-discard-do': S.modal = null; closeEdit(N.from === 'note' ? N.note : null); break;
            case 'nt-save': await save(); break;
            case 'nt-pick-cat': if (N.draft) { N.draft.catId = Number(el.dataset.cat) || 0; N.draft.dirty = true; H.render(); } break;
            case 'nt-add-item': addItem(); break;
            case 'nt-rm-item': if (N.draft) { N.draft.items.splice(Number(el.dataset.i), 1); N.draft.dirty = true; H.render(); } break;
            case 'nt-pin-toggle': await pinToggle(); break;
            case 'nt-del-ask': S.modal = { type: 'nt-del' }; H.render(); break;
            case 'nt-del-do': await deleteNote(); break;
            case 'nt-queue-ask': S.modal = { type: 'nt-queue' }; H.render(); break;
            case 'nt-queue-discard-do': { const tmp = N.queue.items.filter((q) => q.kind === 'save' && !q.id).map((q) => q.uid); N.queue.items = []; saveQueue(); const c = ensureCache(); c.list = c.list.filter((s) => !tmp.includes(s.uid)); saveCache(); S.modal = null; H.render(); await loadList(); break; }
            case 'nt-failed-discard': N.queue.failed.shift(); saveQueue(); H.render(); break;
            case 'nt-cat-new': N.catForm = blankCat(); S.modal = { type: 'nt-cat' }; H.render(); break;
            case 'nt-cat-edit': { const c = catById(Number(el.dataset.cat)); if (c) { N.catForm = { id: c.id, name: c.name, color: c.color, icon: c.icon, error: '', busy: false }; S.modal = { type: 'nt-cat' }; H.render(); } break; }
            case 'nt-cat-color': if (N.catForm) { N.catForm.color = v; H.render(); } break;
            case 'nt-cat-icon': if (N.catForm) { N.catForm.icon = v; H.render(); } break;
            case 'nt-cat-suggest': await suggestCats(); break;
            case 'nt-cat-del-ask': { const c = catById(Number(el.dataset.cat)); if (c) { N.catForm = null; S.modal = { type: 'nt-catdel', id: c.id, name: c.name, n: c.noteCount }; H.render(); } break; }
            case 'nt-cat-del-do': await delCat(S.modal && S.modal.id); break;
            case 'nt-logout-do': await H.doLogout(); break;
            case 'nt-download': await download(); break;
            case 'nt-data-ask': S.modal = { type: 'nt-data' }; H.render(); break;
            default: if (CH && /^nt-ch-/.test(act)) await CH.click(act, el); else if (SHR && /^nt-sh-/.test(act)) await SHR.click(act, el); break;
        }
    }
    function addItem() {
        const d = N.draft; const inp = document.getElementById('mi-nt-newitem'); if (!d || !inp) return;
        const text = inp.value.trim(); if (!text) { inp.focus(); return; }
        d.items.push({ id: 0, text, done: false, dueOn: '' }); d.dirty = true; H.render();
        const again = document.getElementById('mi-nt-newitem'); if (again) again.focus();
    }
    function submit(form) {
        if (form.id === 'mi-nt-cat-form') saveCat();
        else if (form.id === 'mi-nt-data-form') submitData();
        else if (SHR) SHR.submit(form);
    }
    const DATE_FIELD = { 'mi-nt-start': 'startOn', 'mi-nt-day': 'startOn', 'mi-nt-end': 'endOn', 'mi-nt-time': 'startTime' };
    // Al escribir se guarda en el borrador sin repintar la pantalla (así no se pierde el cursor)
    function input(event) {
        if (SHR && SHR.input(event)) return true;
        const t = event.target; if (!t || !t.id && !(t.dataset && (t.dataset.ntItext !== undefined || t.dataset.ntIdate !== undefined))) return false;
        if (t.id === 'mi-nt-q') { N.q = t.value; clearTimeout(N.qTimer); N.qTimer = setTimeout(() => { N.list = null; patchList(); loadList(); }, 300); return true; }
        if (t.id === 'mi-nt-cat-name' && N.catForm) { N.catForm.name = t.value; return true; }
        if (t.id === 'mi-nt-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (!N.draft) return false;
        if (t.id === 'mi-nt-title') { N.draft.title = t.value; N.draft.dirty = true; return true; }
        if (t.id === 'mi-nt-body') { N.draft.body = t.value; N.draft.dirty = true; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, 480)}px`; return true; }
        if (t.dataset && t.dataset.ntItext !== undefined) { const it = N.draft.items[Number(t.dataset.ntItext)]; if (it) { it.text = t.value; N.draft.dirty = true; } return true; }
        if (t.id === 'mi-nt-place') { N.draft.place = t.value; N.draft.dirty = true; return true; }
        if (DATE_FIELD[t.id]) { N.draft[DATE_FIELD[t.id]] = t.value; N.draft.dirty = true; return true; }
        if (t.dataset && t.dataset.ntIdate !== undefined) { const it = N.draft.items[Number(t.dataset.ntIdate)]; if (it) { it.dueOn = t.value; N.draft.dirty = true; } return true; }
        return t.id === 'mi-nt-newitem';
    }
    function change(event) {
        if (SHR && SHR.change(event)) return true;
        const t = event.target; if (!t || !t.dataset) return false;
        // Al elegir o cambiar una fecha o una hora se repinta el formulario (para que salga o se quite su botón «Quitar»)
        if (N.draft && (DATE_FIELD[t.id] || t.dataset.ntIdate !== undefined)) { input(event); H.render(); return true; }
        if (t.dataset.ntItem !== undefined && N.note) { toggleItem(Number(t.dataset.ntItem), t.checked); return true; }
        if (t.dataset.ntIdone !== undefined && N.draft) { const it = N.draft.items[Number(t.dataset.ntIdone)]; if (it) { it.done = t.checked; N.draft.dirty = true; } return true; }
        if (t.id === 'mi-nt-pinsw' && N.draft) { N.draft.pinned = t.checked; N.draft.dirty = true; return true; }
        return false;
    }
    // «Enter» en la casilla de «Escribe un pendiente» agrega el pendiente
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.target && event.target.id === 'mi-nt-newitem' && S.view === 'notes' && N.screen === 'edit') { event.preventDefault(); addItem(); }
    });
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); } });

    function afterMe() { if (visible()) { loadQueue(); if (N.queue.items.length) sync(); } }
    function reset() { N.screen = 'list'; N.from = 'list'; N.status = null; N.cats = null; N.none = 0; N.total = 0; N.list = null; N.listTotal = 0; N.filter = 'all'; N.cat = ''; N.q = ''; N.error = ''; N.note = null; N.draft = null; N.catForm = null; N.busy = false; N.f = blankF(); N.fdraft = null; N.sum = null; N.histAll = false; N.view = 'list'; N.gspan = '3w'; N.goff = 0; N.queue = { items: [], failed: [] }; N.seq += 1; N.cache = null; N.offlineShown = false; clearTimeout(N.qTimer); if (CH) CH.reset(); if (SHR) SHR.reset(); }
    // Al CERRAR la sesión a propósito, lo de Notas guardado en este aparato (la cola sin enviar y lo último visto) se borra con ella; si la sesión terminó sola, se queda para mandarse al volver a entrar
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`ntq.${k}`); H.store.del(`ntc.${k}`); H.store.del(`ntg.${k}`); } N.cache = null; }
    // Compartir notas (pieza 3, 2026-12-19): vive en mi-notes-share.js; si ese archivo no cargó, Notas sigue igual, sin compartir
    SHR = typeof window.MiNotesShare === 'function' ? window.MiNotesShare(H, { N, err, bad, chip, when, norm, statePill, kindTag, isTracked, dateInfo, dueTag, banners, catById }) : null;
    return { visible, owns, logo, view, nav, modal, focus, click, submit, input, change, afterMe, reset, open, leave, purgeLocal, pendingCount, dataCard: () => dataCard(false), icon: ICON, noticeText: (n) => (SHR ? SHR.noticeText(n) : '') };
};
})();
