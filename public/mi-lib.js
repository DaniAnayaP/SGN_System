// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · MI BIBLIOTECA y ANÁLISIS (Daniel, 2026-12-24), dentro de la página /mi (App 2, «Umbral»). Este archivo solo define window.MiLib y guarda el código de una liga recibida;
// mi-app.js lo arma con lo que necesita. Las rutas están en endLibraryRoutes.js (/api/public/mi/lib/* y /anl/*) y, para «Míos», las de la biblioteca de archivos (/training/files*).
//   · Mi biblioteca: «Compartidos conmigo» (sin acceso: quién, qué y cuándo, sin datos) y «Míos» (sus archivos, su espacio y sus copias).
//   · Análisis: «Crear reporte» con una hoja de Excel o CSV; cifras y gráfico; compartir. Lo compartido conmigo sale en los dos lugares (es lo mismo, no se repite la copia).
//   · Recibir: una liga /mi#compartido=CÓDIGO. El código se quita de la barra de direcciones en cuanto carga la página y se activa al entrar.
//   · Todo texto que viene del servidor o de un archivo se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const KEEP = 'mi-share-token';
function grabToken() {
    const m = /^#compartido=([A-Za-z0-9_-]{32})$/.exec(window.location.hash || '');
    if (!m) return false;
    try { window.sessionStorage.setItem(KEEP, m[1]); } catch { window.__miShareToken = m[1]; }
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* sin historial */ }
    return true;
}
const takeToken = () => {
    let t = window.__miShareToken || '';
    try { t = window.sessionStorage.getItem(KEEP) || t; window.sessionStorage.removeItem(KEEP); } catch { /* sin almacenamiento */ }
    window.__miShareToken = '';
    return t;
};
const hasToken = () => { try { return !!(window.sessionStorage.getItem(KEEP) || window.__miShareToken); } catch { return !!window.__miShareToken; } };
grabToken();

const TXT = {
    es: {
        lb_title: 'Mi biblioteca', lb_tile_sub: 'Lo que te comparten y lo tuyo', an_title: 'Análisis', an_tile_sub: 'Tus hojas en cifras y gráficos', lb_space_title: 'Espacio propio',
        lb_navUmbral: 'Umbral', lb_navUmbralAria: 'Volver al menú de Umbral', lb_navLib: 'Biblioteca', lb_navAn: 'Análisis',
        lb_tab_shared: 'Compartidos conmigo', lb_tab_mine: 'Míos',
        lb_locked_t1: 'Te compartieron 1 cosa', lb_locked_t: 'Te compartieron {n} cosas', lb_locked_b: 'Para verlas necesitas tu acceso. Uno solo abre todo lo que te compartan.', lb_activate: 'Activar mi acceso',
        lb_wait: 'Tu solicitud está en revisión. Cuando el equipo de SGN la confirme, aquí podrás abrirlo.',
        lb_card_new1: 'Te compartieron algo nuevo', lb_card_new: 'Te compartieron {n} cosas nuevas', lb_card_see: 'Ver',
        lb_empty_shared_t: 'Nadie te ha compartido nada todavía', lb_empty_shared_b: 'Cuando alguien te mande una liga o un código QR, lo que te comparta aparece aquí.',
        lb_from: 'De {who}', lb_new: 'Nuevo', lb_locked_aria: 'Con candado',
        lb_loading: 'Cargando…', lb_load_err: 'No pudimos cargar.', lb_retry: 'Reintentar', lb_back_lib: 'Mi biblioteca', lb_back_an: 'Análisis', lb_cancel: 'Cancelar', lb_close: 'Cerrar',
        lb_used: '{used} de {quota} usados', lb_upload: 'Subir archivo', lb_uploading: 'Subiendo… {p}%', lb_buy_space: 'Contratar espacio', lb_try_space: 'Probar espacio propio',
        lb_space_hint: 'Para subir tus archivos necesitas tu espacio.', lb_files_off: 'Guardar archivos estará disponible pronto.',
        lb_files: 'Mis archivos', lb_files_empty: 'Aún no tienes archivos.', lb_copies: 'Copias guardadas', lb_uploaded: 'Archivo guardado.',
        lb_open: 'Abrir', lb_download: 'Descargar', lb_share: 'Compartir', lb_delete: 'Borrar', lb_deleted: 'Se borró.',
        lb_del_file_h: '¿Borrar «{name}»?', lb_del_file_b: 'Se borra el archivo y quien lo tenga compartido ya no lo ve. No se puede deshacer.',
        lb_del_report_b: 'Se borra el reporte y quien lo tenga compartido ya no lo ve. No se puede deshacer.',
        lb_view_only: 'Solo ver', lb_can_copy: 'Puedes guardar una copia', lb_saved_copy: 'Copia guardada el {date}', lb_updated: 'Actualizado el {date}',
        lb_save_copy: 'Guardar una copia', lb_copy_done: 'Copia guardada en «Míos».', lb_remove: 'Quitar de mi biblioteca', lb_removed: 'Se quitó de tu biblioteca.', lb_del_copy: 'Borrar esta copia',
        lb_total_sum: 'Total de {col}', lb_total_avg: 'Promedio de {col}', lb_total_count: 'Registros', lb_groups: 'Grupos de {col}', lb_other: 'Otros ({n})', lb_blank: 'Sin dato', lb_chart_aria: 'Gráfico por {col}',
        lb_rows_show: 'Ver las filas', lb_rows_hide: 'Ocultar las filas', lb_rows_more: 'y {n} filas más', lb_file_size: 'Tamaño: {size}',
        lb_share_h: 'Compartir «{name}»', lb_share_who: '¿Para quién es?', lb_share_who_ph: 'Ej. Contador', lb_share_who_hint: 'Solo tú ves este nombre, para saber a quién invitaste.',
        lb_share_copy: 'Puede guardar una copia', lb_share_dl: 'Puede descargarlo', lb_share_rows: 'También mostrar las filas', lb_share_make: 'Crear liga', lb_share_again: 'Invitar a alguien más',
        lb_share_link: 'Liga para esa persona', lb_share_note: 'Sirve para una sola persona, vence en 14 días y solo se muestra ahora.', lb_share_send: 'Mandar', lb_share_copylink: 'Copiar liga', lb_copied: 'Liga copiada.', lb_copy_manual: 'Mantén presionada la liga para copiarla.', lb_qr_alt: 'Código QR de la liga',
        lb_share_pay: 'Quien la reciba usa su propio acceso para verlo.', lb_share_list: 'A quién invitaste', lb_share_rm: 'Quitar',
        lb_st_pending: 'Invitado, falta que lo active', lb_st_active: 'Ya lo activó', lb_st_seen: 'Ya lo vio', lb_st_removed: 'Lo quitó de su biblioteca', lb_st_expired: 'La liga venció', lb_st_revoked: 'Sin acceso',
        an_h_mine: 'Mis reportes', an_create: 'Crear reporte', an_create_hint: 'Con una hoja de Excel (.xlsx) o CSV: la primera fila son los títulos.', an_reading: 'Leyendo tu archivo…',
        an_empty_t: 'Aún no tienes reportes', an_empty_b: 'Sube una hoja y aquí verás sus cifras y su gráfico.', an_rows: '{n} filas',
        an_group: 'Agrupar por', an_value: 'Qué sumar', an_count: 'Contar filas', an_agg_sum: 'Suma', an_agg_avg: 'Promedio', an_created: 'Reporte creado.',
        lb_data_title: 'Mis datos de Mi biblioteca', lb_data_hint: 'Tus reportes, copias y lo que compartiste. Puedes descargarlos o borrarlo todo. Tus archivos se borran uno por uno en «Míos».',
        lb_data_dl: 'Descargar mis datos', lb_data_del: 'Borrar mis datos', lb_data_del_ask: 'Se borran tus reportes, tus copias y tus ligas, y sale de tu biblioteca lo que te compartieron. No se puede deshacer. Escribe tu PIN para confirmar.', lb_pin: 'PIN', lb_data_done: 'Listo: se borraron tus datos.',
        lb_claimed: 'Se agregó a tu biblioteca.',
        lb_k_reports: 'Reportes', lb_k_rows: 'Filas', lb_k_shared: 'Te comparten', lb_k_files: 'Mis archivos', lb_k_copies: 'Copias', an_sample: 'Así se verá tu gráfico', an_see_full: 'Ver completo',
        lb_who: 'Quién te comparte', lb_by_type: 'Tu espacio por tipo', lb_type_sheet: 'Hojas de cálculo', lb_type_doc: 'Documentos', lb_type_pdf: 'PDF', lb_type_img: 'Imágenes', lb_type_other: 'Otros',
        lb_rep: 'Reporte', lb_rep_h: 'Descargar reporte', lb_rep_sum: 'Resumen', lb_rep_all: 'Todas las filas', lb_rep_first: 'Lleva las primeras {n} filas.', lb_rep_prep: 'Preparando…', lb_rep_done: 'Listo: se creó tu archivo.', lb_rep_err: 'No se pudo crear el archivo.',
        lb_rep_foot: 'Hecho con Umbral · {date}', lb_rep_total: 'Total', lb_rep_by: '{value} por {group}', lb_rep_count: 'Registros por {group}',
        lb_f_xlsx: 'Excel', lb_f_xlsx_p: 'Para hacer cuentas', lb_f_pdf: 'PDF', lb_f_pdf_p: 'Para mandar o imprimir', lb_f_docx: 'Word', lb_f_docx_p: 'Para cambiarle el texto', lb_f_csv: 'CSV', lb_f_csv_p: 'Para pasarlo a otro sistema', lb_f_png: 'Imagen', lb_f_png_p: 'Para mandarlo por chat',
        m_lib_pick: 'Cambia el reporte cuyo gráfico ves arriba.', m_lib_pick_e: 'Tocas «Gastos» para ver su gráfico.', m_lib_dl: 'Descarga este reporte como archivo.', m_lib_dl_e: 'Sacas un PDF para mandarlo.',
        m_lib_dl_part: 'Elige si el archivo lleva el resumen o todas las filas.', m_lib_dl_part_e: 'Resumen para mandar; todas las filas para hacer cuentas.', m_lib_dl_fmt: 'Crea el archivo en el formato que elijas.', m_lib_dl_fmt_e: 'Excel para seguir trabajándolo.',
        lb_e_INVITE_NOT_FOUND: 'Esa liga ya no sirve.', lb_e_INVITE_EXPIRED: 'Esa liga venció. Pide una nueva.', lb_e_INVITE_TAKEN: 'Esa liga ya la usó otra persona. Pide una nueva.', lb_e_INVITE_OWN: 'Esa liga la creaste tú.',
        lb_e_LIB_OFF: 'Mi biblioteca todavía no está disponible.', lb_e_LIB_GONE: 'Esto ya no está disponible.', lb_e_LIB_PAUSED: 'Quien te lo compartió tiene su espacio en pausa.', lb_e_LIB_UNAVAILABLE: 'Esto no está disponible por ahora.', lb_e_LIB_LOCKED: 'Activa tu acceso para verlo.',
        lb_e_ANL_OFF: 'Necesitas el servicio de Análisis para hacerlo.', lb_e_SPACE_OFF: 'Necesitas tu espacio propio para compartir archivos.', lb_e_LABEL: 'Escribe para quién es.', lb_e_LIMIT: 'Llegaste al máximo. Quita alguno para agregar otro.',
        lb_e_FILE_TYPE: 'Solo se puede con Excel (.xlsx) o CSV.', lb_e_FILE_BAD: 'No pudimos leer ese archivo.', lb_e_FILE_EMPTY: 'La hoja necesita una fila de títulos y al menos una de datos.', lb_e_FILE_BIG: 'El archivo es muy grande (máximo 5 MB).',
        lb_e_FILE_ROWS: 'La hoja tiene más de 5,000 filas.', lb_e_FILE_COLS: 'La hoja tiene más de 30 columnas.', lb_e_TITLE: 'Ponle un nombre.', lb_e_NOT_FOUND: 'Esto ya no está.', lb_e_COPY_OFF: 'Quien lo compartió no permite guardarlo.',
        lb_e_FILES_OFF: 'Guardar archivos estará disponible pronto.', lb_e_QUOTA: 'Ya no te queda espacio.', lb_e_FILE_TOO_BIG: 'El archivo es muy grande.', lb_e_UPLOAD_FAILED: 'No se pudo subir. Revisa tu conexión.', lb_e_TOO_MANY_FILES: 'Llegaste al máximo de archivos.',
    },
    en: {
        lb_title: 'My library', lb_tile_sub: 'Shared with you, and yours', an_title: 'Analysis', an_tile_sub: 'Your sheets as figures and charts', lb_space_title: 'Your own space',
        lb_navUmbral: 'Umbral', lb_navUmbralAria: 'Back to the Umbral menu', lb_navLib: 'Library', lb_navAn: 'Analysis',
        lb_tab_shared: 'Shared with me', lb_tab_mine: 'Mine',
        lb_locked_t1: '1 item was shared with you', lb_locked_t: '{n} items were shared with you', lb_locked_b: 'You need your access to see them. One access opens everything shared with you.', lb_activate: 'Get my access',
        lb_wait: 'Your request is being reviewed. Once the SGN team confirms it, you can open it here.',
        lb_card_new1: 'Something new was shared with you', lb_card_new: '{n} new items were shared with you', lb_card_see: 'See',
        lb_empty_shared_t: 'Nothing has been shared with you yet', lb_empty_shared_b: 'When someone sends you a link or a QR code, what they share shows up here.',
        lb_from: 'From {who}', lb_new: 'New', lb_locked_aria: 'Locked',
        lb_loading: 'Loading…', lb_load_err: 'We could not load it.', lb_retry: 'Try again', lb_back_lib: 'My library', lb_back_an: 'Analysis', lb_cancel: 'Cancel', lb_close: 'Close',
        lb_used: '{used} of {quota} used', lb_upload: 'Upload file', lb_uploading: 'Uploading… {p}%', lb_buy_space: 'Get more space', lb_try_space: 'Try your own space',
        lb_space_hint: 'You need your own space to upload files.', lb_files_off: 'Saving files will be available soon.',
        lb_files: 'My files', lb_files_empty: 'You have no files yet.', lb_copies: 'Saved copies', lb_uploaded: 'File saved.',
        lb_open: 'Open', lb_download: 'Download', lb_share: 'Share', lb_delete: 'Delete', lb_deleted: 'Deleted.',
        lb_del_file_h: 'Delete “{name}”?', lb_del_file_b: 'The file is deleted and whoever you shared it with can no longer see it. This cannot be undone.',
        lb_del_report_b: 'The report is deleted and whoever you shared it with can no longer see it. This cannot be undone.',
        lb_view_only: 'View only', lb_can_copy: 'You can save a copy', lb_saved_copy: 'Copy saved on {date}', lb_updated: 'Updated on {date}',
        lb_save_copy: 'Save a copy', lb_copy_done: 'Copy saved under “Mine”.', lb_remove: 'Remove from my library', lb_removed: 'Removed from your library.', lb_del_copy: 'Delete this copy',
        lb_total_sum: 'Total of {col}', lb_total_avg: 'Average of {col}', lb_total_count: 'Rows', lb_groups: 'Groups of {col}', lb_other: 'Others ({n})', lb_blank: 'No data', lb_chart_aria: 'Chart by {col}',
        lb_rows_show: 'Show the rows', lb_rows_hide: 'Hide the rows', lb_rows_more: 'and {n} more rows', lb_file_size: 'Size: {size}',
        lb_share_h: 'Share “{name}”', lb_share_who: 'Who is it for?', lb_share_who_ph: 'E.g. Accountant', lb_share_who_hint: 'Only you see this name, to know who you invited.',
        lb_share_copy: 'Can save a copy', lb_share_dl: 'Can download it', lb_share_rows: 'Show the rows too', lb_share_make: 'Create link', lb_share_again: 'Invite someone else',
        lb_share_link: 'Link for that person', lb_share_note: 'It works for one person only, expires in 14 days and is shown just now.', lb_share_send: 'Send', lb_share_copylink: 'Copy link', lb_copied: 'Link copied.', lb_copy_manual: 'Press and hold the link to copy it.', lb_qr_alt: 'QR code of the link',
        lb_share_pay: 'Whoever receives it uses their own access to see it.', lb_share_list: 'Who you invited', lb_share_rm: 'Remove',
        lb_st_pending: 'Invited, not activated yet', lb_st_active: 'Activated', lb_st_seen: 'Has seen it', lb_st_removed: 'Removed it from their library', lb_st_expired: 'The link expired', lb_st_revoked: 'No access',
        an_h_mine: 'My reports', an_create: 'Create report', an_create_hint: 'With an Excel (.xlsx) or CSV sheet: the first row holds the titles.', an_reading: 'Reading your file…',
        an_empty_t: 'You have no reports yet', an_empty_b: 'Upload a sheet and you will see its figures and chart here.', an_rows: '{n} rows',
        an_group: 'Group by', an_value: 'What to add up', an_count: 'Count rows', an_agg_sum: 'Sum', an_agg_avg: 'Average', an_created: 'Report created.',
        lb_data_title: 'My library data', lb_data_hint: 'Your reports, copies and what you shared. You can download them or delete everything. Your files are deleted one by one under “Mine”.',
        lb_data_dl: 'Download my data', lb_data_del: 'Delete my data', lb_data_del_ask: 'Your reports, copies and links are deleted, and what was shared with you leaves your library. This cannot be undone. Type your PIN to confirm.', lb_pin: 'PIN', lb_data_done: 'Done: your data was deleted.',
        lb_claimed: 'Added to your library.',
        lb_k_reports: 'Reports', lb_k_rows: 'Rows', lb_k_shared: 'Shared with you', lb_k_files: 'My files', lb_k_copies: 'Copies', an_sample: 'This is how your chart will look', an_see_full: 'See it all',
        lb_who: 'Who shares with you', lb_by_type: 'Your space by type', lb_type_sheet: 'Spreadsheets', lb_type_doc: 'Documents', lb_type_pdf: 'PDF', lb_type_img: 'Images', lb_type_other: 'Others',
        lb_rep: 'Report', lb_rep_h: 'Download report', lb_rep_sum: 'Summary', lb_rep_all: 'All rows', lb_rep_first: 'It includes the first {n} rows.', lb_rep_prep: 'Preparing…', lb_rep_done: 'Done: your file was created.', lb_rep_err: 'The file could not be created.',
        lb_rep_foot: 'Made with Umbral · {date}', lb_rep_total: 'Total', lb_rep_by: '{value} by {group}', lb_rep_count: 'Rows by {group}',
        lb_f_xlsx: 'Excel', lb_f_xlsx_p: 'To do the math', lb_f_pdf: 'PDF', lb_f_pdf_p: 'To send or print', lb_f_docx: 'Word', lb_f_docx_p: 'To edit the text', lb_f_csv: 'CSV', lb_f_csv_p: 'To move it to another system', lb_f_png: 'Image', lb_f_png_p: 'To send in a chat',
        m_lib_pick: 'Changes which report’s chart you see at the top.', m_lib_pick_e: 'Tap “Expenses” to see its chart.', m_lib_dl: 'Downloads this report as a file.', m_lib_dl_e: 'You make a PDF to send it.',
        m_lib_dl_part: 'Choose whether the file has the summary or all the rows.', m_lib_dl_part_e: 'Summary to send; all rows to do the math.', m_lib_dl_fmt: 'Creates the file in the format you pick.', m_lib_dl_fmt_e: 'Excel to keep working on it.',
        lb_e_INVITE_NOT_FOUND: 'That link no longer works.', lb_e_INVITE_EXPIRED: 'That link expired. Ask for a new one.', lb_e_INVITE_TAKEN: 'Someone else already used that link. Ask for a new one.', lb_e_INVITE_OWN: 'You created that link.',
        lb_e_LIB_OFF: 'My library is not available yet.', lb_e_LIB_GONE: 'This is no longer available.', lb_e_LIB_PAUSED: 'The person who shared it has their space on hold.', lb_e_LIB_UNAVAILABLE: 'This is not available for now.', lb_e_LIB_LOCKED: 'Get your access to see it.',
        lb_e_ANL_OFF: 'You need the Analysis service for this.', lb_e_SPACE_OFF: 'You need your own space to share files.', lb_e_LABEL: 'Type who it is for.', lb_e_LIMIT: 'You reached the limit. Remove one to add another.',
        lb_e_FILE_TYPE: 'Only Excel (.xlsx) or CSV.', lb_e_FILE_BAD: 'We could not read that file.', lb_e_FILE_EMPTY: 'The sheet needs a title row and at least one data row.', lb_e_FILE_BIG: 'The file is too large (5 MB maximum).',
        lb_e_FILE_ROWS: 'The sheet has more than 5,000 rows.', lb_e_FILE_COLS: 'The sheet has more than 30 columns.', lb_e_TITLE: 'Give it a name.', lb_e_NOT_FOUND: 'This is no longer here.', lb_e_COPY_OFF: 'The person who shared it does not allow saving it.',
        lb_e_FILES_OFF: 'Saving files will be available soon.', lb_e_QUOTA: 'You are out of space.', lb_e_FILE_TOO_BIG: 'The file is too large.', lb_e_UPLOAD_FAILED: 'The upload failed. Check your connection.', lb_e_TOO_MANY_FILES: 'You reached the file limit.',
    },
};

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON_LIB = svg('<path d="M4 19V5a1 1 0 0 1 1-1h3v16H5a1 1 0 0 1-1-1z"/><path d="M8 4h4v16H8z"/><path d="m14.5 5 3.6-.9 3 15-3.6.9z"/>');
const ICON_AN = svg('<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5"/><path d="M12.5 16V7"/><path d="M17 16v-8"/>');
const ICON_LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const ICON_CHEV = svg('<path d="m9 6 6 6-6 6"/>');
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_UP = svg('<path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M5 19h14"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_FILE = svg('<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/>');
const ICON_SEND = svg('<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');

const ICON_DL = svg('<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 19h14"/>');
const FORMATS = [['xlsx', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>'], ['pdf', '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>'], ['docx', '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12l1.5 6 2-4 2 4 1.5-6"/>'], ['csv', '<path d="M5 6h14M5 12h14M5 18h14M9 4v16M15 4v16"/>'], ['png', '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-5 4 4 3-3 4 4"/>']];
const FILE_TYPES = [['sheet', /^(xlsx|xls|csv|ods)$/], ['pdf', /^pdf$/], ['doc', /^(docx|doc|pptx|ppt|txt|odt)$/], ['img', /^(png|jpe?g|gif|webp|heic)$/]];
// Lo mismo que entiende el servidor como número: 1234 · 1,234.50 · $1,234 · -12.5 (un porcentaje o un código con ceros a la izquierda se quedan como texto)
function toNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const s = String(v === null || v === undefined ? '' : v).trim().replace(/^(-?)\s*\$\s*/, '$1');
    if (!/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s) || /^-?0\d/.test(s)) return null;
    return Number(s.replace(/,/g, ''));
}
const cartLogo = (color, icon) => `<span class="mi-svc-logo" style="--svc:${color};--svc-ink:#ffffff" aria-hidden="true">${icon}</span>`; // el mismo cuadro de los demás servicios

window.MiLib = function MiLib(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);

    const sum = (key) => (S.me && S.me[key]) || {};
    const visible = (view) => (view === 'analysis' ? !!sum('anl').visible : !!sum('lib').visible || (!!sum('lib').on && hasToken()));
    const owns = (view) => view === 'library' || view === 'analysis';
    const fresh = () => ({ tab: 'shared', screen: 'home', list: null, files: null, reports: null, view: null, own: null, pick: 0, spot: null, showRows: false, error: '', loading: false, busy: false, up: null, seq: 0, sig: '' });
    let K = fresh();
    const live = () => owns(S.view) && !(S.modal && /^lib-/.test(S.modal.type));
    const repaint = () => { if (live()) H.render(); };
    const say = (e) => { const k = `lb_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    const bad = (e) => H.fail(e, true);
    const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
    const num = (n) => new Intl.NumberFormat(H.locale(), { maximumFractionDigits: 2 }).format(Number(n) || 0);
    const day = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
    const bytes = (n) => { const v = Number(n) || 0; if (v >= 1073741824) return `${num(Math.round((v / 1073741824) * 10) / 10)} GB`; if (v >= 1048576) return `${num(Math.round((v / 1048576) * 10) / 10)} MB`; return `${num(Math.max(v ? 1 : 0, Math.round(v / 1024)))} KB`; };
    const serviceState = (svc) => (S.me && S.me.umbral && S.me.umbral[svc]) || {};
    // «Probar» si nunca lo ha usado; si ya, «Contratar» (la hoja de cobro es la de siempre, mi-umbral.js)
    const planAct = (svc) => (serviceState(svc).state === 'none' ? 'um-try' : 'um-sub');

    // ---- leer ----
    // lo que puede cambiar por fuera (empezó su prueba, le contrataron): si cambia, la lista se vuelve a leer UNA vez
    const signature = () => `${!!sum('lib').open}|${!!sum('lib').space}|${!!sum('anl').open}|${Number(sum('lib').received) || 0}`;
    async function load() {
        const seq = ++K.seq; K.loading = true; K.error = ''; K.sig = signature();
        try {
            const jobs = [H.api('GET', '/lib')];
            if (S.view === 'analysis') jobs.push(H.api('GET', '/anl/reports'));
            else jobs.push(H.api('GET', '/training/files').catch((e) => (e && e.code === 'UNAUTHORIZED' ? Promise.reject(e) : { files: [], usage: null, limits: { enabled: false } })));
            const [list, second] = await Promise.all(jobs);
            if (seq !== K.seq) return;
            K.list = list;
            if (S.view === 'analysis') { K.reports = second.reports || []; pickReport(K.reports.some((r) => r.id === K.pick) ? K.pick : (K.reports[0] || {}).id || 0); } else K.files = second;
        } catch (e) { if (seq !== K.seq) return; if (bad(e)) { K.loading = false; return; } K.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('lb_load_err'); }
        K.loading = false; repaint();
    }

    // el reporte cuyo gráfico se ve al entrar a Análisis (el más reciente, o el que tocó)
    async function pickReport(id) {
        K.pick = id; if (!id) { K.spot = null; return; }
        const had = K.spot && K.spot.id === id;
        try { const out = await H.api('GET', `/anl/reports/${id}`); if (K.pick !== id) return; K.spot = out.report; repaint(); }
        catch (e) { if (bad(e) || had || K.pick !== id) return; K.spot = { id, failed: true }; repaint(); }
    }

    // ---- piezas de pantalla ----
    const loadingBlock = () => (K.error
        ? `<p class="mi-empty">${esc(K.error)}</p><button type="button" class="mi-btn ghost block" data-act="lib-retry">${esc(T('lb_retry'))}</button>`
        : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('lb_loading'))}"></div></div>`);
    const empty = (icon, title, text) => `<div class="lb-empty"><span class="lb-empty-i" aria-hidden="true">${icon}</span><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
    const row = ({ act, attrs, icon, title, sub, tag, locked }) => `<button type="button" class="lb-row" data-act="${act}" ${attrs}${locked ? ' data-locked="1"' : ''}><span class="lb-ri" aria-hidden="true">${icon}</span><span class="lb-rt"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${tag ? `<span class="lb-new">${esc(tag)}</span>` : ''}<span class="lb-go"${locked ? ` role="img" aria-label="${esc(T('lb_locked_aria'))}"` : ' aria-hidden="true"'}>${locked ? ICON_LOCK : ICON_CHEV}</span></button>`;
    const sharedRows = (items, access) => items.map((it) => row({
        act: 'lib-shared', attrs: `data-id="${it.id}"`, icon: it.kind === 'file' ? ICON_FILE : ICON_AN, title: it.title,
        sub: `${T('lb_from', { who: it.from })} · ${day(it.date)}`, tag: access && it.isNew ? T('lb_new') : '', locked: !access,
    })).join('');
    function lockedCard(n) {
        const state = serviceState('library').state;
        return `<div class="lb-lock"><b>${esc(n === 1 ? T('lb_locked_t1') : T('lb_locked_t', { n }))}</b><p>${esc(state === 'requested' ? T('lb_wait') : T('lb_locked_b'))}</p>
            ${state === 'requested' ? '' : `<button type="button" class="mi-btn block lb-cta" data-act="${planAct('library')}" data-svc="library">${esc(T('lb_activate'))}</button>`}</div>`;
    }

    const chart = (title, list) => { const max = Math.max(1, ...list.map((x) => x.value)); return `<h2 class="lb-h2">${esc(title)}</h2><ul class="lb-bars">${list.map((x) => `<li><span class="lb-bl">${esc(x.label)}</span><span class="lb-bv">${esc(x.text)}</span><span class="lb-track" aria-hidden="true"><i style="width:${Math.max(2, Math.round((x.value / max) * 100))}%"></i></span></li>`).join('')}</ul>`; };
    function sharedTab() {
        const L = K.list;
        if (!L.items.length) return empty(ICON_LIB, T('lb_empty_shared_t'), T('lb_empty_shared_b'));
        const by = new Map(); L.items.forEach((it) => by.set(it.from, (by.get(it.from) || 0) + 1));
        const who = by.size > 1 ? chart(T('lb_who'), [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value, text: num(value) }))) : '';
        return `${L.access ? '' : lockedCard(L.items.length)}${who}<div class="lb-list">${sharedRows(L.items, L.access)}</div>`;
    }
    function mineTab() {
        const L = K.list; const F = K.files || { files: [], usage: null, limits: {} };
        const files = F.files || []; const u = F.usage; const on = !!(F.limits && F.limits.enabled);
        const pct = u && u.quota ? Math.min(100, Math.round((u.used / u.quota) * 100)) : 0;
        const meter = u ? `<div class="lb-meter"><span>${esc(T('lb_used', { used: bytes(u.used), quota: bytes(u.quota) }))}</span><span class="lb-track" aria-hidden="true"><i style="width:${pct}%"></i></span></div>` : '';
        let main = '';
        if (!on) main = `<p class="mi-muted lb-note">${esc(T('lb_files_off'))}</p>`;
        else if (K.up) main = `<p class="lb-note" role="status" id="mi-lb-up">${esc(T('lb_uploading', { p: K.up.pct }))}</p>`;
        else if (L.space.canUpload) main = `<label class="mi-btn block lb-cta lb-file">${ICON_UP}<span>${esc(T('lb_upload'))}</span><input type="file" id="mi-lb-file" class="mi-sr" aria-label="${esc(T('lb_upload'))}" data-act="lib-upload"></label>`;
        const space = on && L.space.storageOn && !L.space.contracted && serviceState('storage').state !== 'requested'
            ? `<button type="button" class="${L.space.canUpload ? 'lb-linkbtn' : 'mi-btn block lb-cta'}" data-act="${planAct('storage')}" data-svc="storage">${esc(T(planAct('storage') === 'um-try' ? 'lb_try_space' : 'lb_buy_space'))}</button>` : '';
        const hint = on && !L.space.canUpload ? `<p class="mi-muted lb-note">${esc(T('lb_space_hint'))}</p>` : '';
        const list = files.length
            ? `<h2 class="lb-h2">${esc(T('lb_files'))}</h2><div class="lb-list">${files.map((f) => row({ act: 'lib-file', attrs: `data-id="${f.id}"`, icon: ICON_FILE, title: f.name, sub: `${String(f.ext || '').toUpperCase()} · ${bytes(f.size)} · ${day(f.createdAt)}` })).join('')}</div>`
            : empty(ICON_FILE, T('lb_files_empty'), '');
        const copies = L.copies.length
            ? `<h2 class="lb-h2">${esc(T('lb_copies'))}</h2><div class="lb-list">${L.copies.map((c) => row({ act: 'lib-copy', attrs: `data-id="${c.id}"`, icon: ICON_AN, title: c.title, sub: `${T('lb_from', { who: c.from })} · ${day(c.createdAt)}` })).join('')}</div>` : '';
        const by = new Map(); files.forEach((f) => { const ext = String(f.ext || '').toLowerCase(); const k = (FILE_TYPES.find((x) => x[1].test(ext)) || ['other'])[0]; by.set(k, (by.get(k) || 0) + (Number(f.size) || 0)); });
        const types = files.length ? chart(T('lb_by_type'), [...by.entries()].sort((a, b) => b[1] - a[1]).map(([k, value]) => ({ label: T(`lb_type_${k}`), value, text: bytes(value) }))) : '';
        return `${meter}${types}${hint}${main}${space}${list}${copies}`;
    }
    function libraryHome() {
        const tab = (id, label) => `<button type="button" class="lb-segb" data-act="lib-tab" data-v="${id}" aria-pressed="${K.tab === id}">${esc(label)}</button>`;
        const ready = K.list && K.files;
        const body = ready ? (K.tab === 'mine' ? mineTab() : sharedTab()) : loadingBlock();
        const L = K.list; const files = ready ? K.files.files || [] : [];
        const general = ready && (L.items.length || files.length || L.copies.length) ? tiles([[T('lb_k_shared'), L.items.length], [T('lb_k_files'), files.length], [T('lb_k_copies'), L.copies.length]]) : '';
        return `${general}<div class="lb-seg" role="group" aria-label="${esc(T('lb_title'))}">${tab('shared', T('lb_tab_shared'))}${tab('mine', T('lb_tab_mine'))}</div>${body}`;
    }
    function analysisHome() {
        if (!K.list || !K.reports) return loadingBlock();
        const create = K.busy ? `<p class="lb-note" role="status">${esc(T('an_reading'))}</p>`
            : `<label class="mi-btn block lb-cta lb-file">${ICON_PLUS}<span>${esc(T('an_create'))}</span><input type="file" id="mi-lb-sheet" class="mi-sr" accept=".xlsx,.csv" aria-label="${esc(T('an_create'))}" data-act="lib-new"></label><p class="mi-muted lb-note">${esc(T('an_create_hint'))}</p>`;
        const mine = K.reports.length
            ? `<h2 class="lb-h2">${esc(T('an_h_mine'))}</h2><div class="lb-list">${K.reports.map((r) => row({ act: 'lib-report', attrs: `data-id="${r.id}"`, icon: ICON_AN, title: r.title, sub: `${T('an_rows', { n: num(r.rows) })} · ${day(r.updatedAt)}` })).join('')}</div>`
            : '';
        const L = K.list;
        const shared = L.items.length ? `<h2 class="lb-h2">${esc(T('lb_tab_shared'))}</h2>${L.access ? '' : lockedCard(L.items.length)}<div class="lb-list">${sharedRows(L.items, L.access)}</div>` : '';
        // primero los gráficos: en general (cuántos) y del reporte elegido
        if (!K.reports.length) return `${sample(T('an_empty_t'), T('an_empty_b'))}${create}${shared}`;
        const general = tiles([[T('lb_k_reports'), K.reports.length], [T('lb_k_rows'), K.reports.reduce((a, r) => a + (Number(r.rows) || 0), 0)], [T('lb_k_shared'), L.items.length]]);
        return `${general}${spotlight()}${create}${mine}${shared}`;
    }
    const tiles = (list) => `<div class="lb-kpis lb-three">${list.map(([label, value]) => `<div class="lb-kpi"><small>${esc(label)}</small><b>${esc(num(value))}</b></div>`).join('')}</div>`;
    // sin nada todavía: cómo se verá, con barras punteadas (no son datos)
    const sample = (title, text) => `<div class="lb-empty lb-sample"><span class="lb-ghost" aria-hidden="true"><i style="height:45%"></i><i style="height:80%"></i><i style="height:60%"></i><i style="height:100%"></i><i style="height:35%"></i></span><small>${esc(T('an_sample'))}</small><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
    function spotlight() {
        const chips = K.reports.length > 1 ? `<div class="lb-chips" role="group" aria-label="${esc(T('an_h_mine'))}">${K.reports.slice(0, 6).map((r) => `<button type="button" class="lb-chip" data-act="lib-pick" data-id="${r.id}" aria-pressed="${K.pick === r.id}">${esc(r.title)}</button>`).join('')}</div>` : '';
        const d = K.spot && K.spot.id === K.pick ? K.spot : null;
        if (d && d.failed) return chips;
        if (!d) return `${chips}<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('lb_loading'))}"></div></div>`;
        const s = d.summary;
        return `${chips}<section class="lb-spot"><h2 class="lb-h2">${esc(d.title)}</h2><p class="lb-spot-t"><span>${esc(totalLabel(s))}</span><b>${esc(num(s.total))}</b></p>${barsOf(s)}<button type="button" class="lb-linkbtn" data-act="lib-report" data-id="${d.id}">${esc(T('an_see_full'))}</button></section>`;
    }

    // ---- las cifras y el gráfico ----
    const totalLabel = (s) => (s.agg === 'count' ? T('lb_total_count') : T(s.agg === 'avg' ? 'lb_total_avg' : 'lb_total_sum', { col: s.valueName }));
    const barName = (b) => (b.other ? T('lb_other', { n: b.groups }) : b.label || T('lb_blank'));
    const figures = (s) => `<div class="lb-kpis"><div class="lb-kpi"><small>${esc(totalLabel(s))}</small><b>${esc(num(s.total))}</b></div><div class="lb-kpi"><small>${esc(T('lb_groups', { col: s.groupName }))}</small><b>${esc(num(s.groups))}</b></div></div>${barsOf(s)}`;
    function barsOf(s) {
        const max = Math.max(0, ...s.bars.map((b) => Math.abs(b.value))) || 1;
        const whole = s.agg === 'avg' ? 0 : s.bars.reduce((a, b) => a + Math.max(0, b.value), 0);
        return `<ul class="lb-bars" aria-label="${esc(T('lb_chart_aria', { col: s.groupName }))}">${s.bars.map((b) => `<li${b.other ? ' class="lb-rest"' : ''}><span class="lb-bl">${esc(barName(b))}</span><span class="lb-bv">${esc(num(b.value))}${whole > 0 && b.value >= 0 ? ` <em>${Math.round((b.value / whole) * 100)}%</em>` : ''}</span><span class="lb-track" aria-hidden="true"><i style="width:${Math.max(b.value ? 2 : 0, Math.round((Math.abs(b.value) / max) * 100))}%"></i></span></li>`).join('')}</ul>`;
    }
    function rowsBlock(table) {
        if (!table) return '';
        const toggle = `<button type="button" class="mi-btn ghost block" data-act="lib-rows" aria-expanded="${K.showRows}">${esc(T(K.showRows ? 'lb_rows_hide' : 'lb_rows_show'))}</button>`;
        if (!K.showRows) return toggle;
        const cell = (v) => (typeof v === 'number' ? num(v) : String(v === null || v === undefined ? '' : v));
        return `${toggle}<div class="lb-scroll" tabindex="0"><table class="lb-table"><thead><tr>${table.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${table.rows.map((r) => `<tr>${table.columns.map((_, i) => `<td${typeof r[i] === 'number' ? ' class="n"' : ''}>${esc(cell(r[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
            ${table.more ? `<p class="mi-muted lb-note">${esc(T('lb_rows_more', { n: num(table.more) }))}</p>` : ''}`;
    }
    const backLink = () => `<button type="button" class="lb-backlink" data-act="lib-back">${ICON_BACK}<span>${esc(T(S.view === 'analysis' ? 'lb_back_an' : 'lb_back_lib'))}</span></button>`;

    function sharedView() {
        const v = K.view;
        if (!v) return `${backLink()}${loadingBlock()}`;
        const meta = v.copy ? [T('lb_from', { who: v.from }), T('lb_saved_copy', { date: day(v.savedAt) })]
            : [T('lb_from', { who: v.from }), T(v.allowCopy ? 'lb_can_copy' : 'lb_view_only'), v.updatedAt ? T('lb_updated', { date: day(v.updatedAt) }) : ''];
        const file = v.file ? `<div class="lb-filecard"><span aria-hidden="true">${ICON_FILE}</span><span><b>${esc(v.file.name)}.${esc(v.file.ext)}</b><small>${esc(T('lb_file_size', { size: bytes(v.file.size) }))}</small></span></div>
            ${v.file.inline ? `<button type="button" class="mi-btn block lb-cta" data-act="lib-open-file" data-mode="">${esc(T('lb_open'))}</button>` : ''}
            ${v.allowCopy ? `<button type="button" class="mi-btn block${v.file.inline ? ' ghost' : ' lb-cta'}" data-act="lib-open-file" data-mode="download">${esc(T('lb_download'))}</button>` : ''}` : '';
        const action = v.copy ? `<button type="button" class="lb-linkbtn lb-off" data-act="lib-copy-del">${esc(T('lb_del_copy'))}</button>`
            : `${v.allowCopy && !v.file ? `<button type="button" class="mi-btn block ghost" data-act="lib-save">${esc(T('lb_save_copy'))}</button>` : ''}<button type="button" class="lb-linkbtn lb-off" data-act="lib-remove">${esc(T('lb_remove'))}</button>`;
        return `${backLink()}<h1>${esc(v.title)}</h1><p class="mi-muted lb-meta">${meta.filter(Boolean).map(esc).join(' · ')}</p>${v.summary && !v.file && (v.copy || v.allowCopy) ? reportBar() : ''}${v.summary ? figures(v.summary) : ''}${file}${rowsBlock(v.table)}${action}`;
    }
    function reportView() {
        const r = K.own;
        if (!r) return `${backLink()}${loadingBlock()}`;
        const opt = (value, label, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
        const nums = r.columns.filter((c) => c.numeric);
        const dis = sum('anl').open ? '' : ' disabled';
        const controls = `<div class="lb-controls">
            <div class="mi-field"><label for="mi-lb-group">${esc(T('an_group'))}</label><select id="mi-lb-group"${dis} data-act="lib-chart">${r.columns.map((c) => opt(c.key, c.name, r.chart.group === c.key)).join('')}</select></div>
            <div class="mi-field"><label for="mi-lb-value">${esc(T('an_value'))}</label><select id="mi-lb-value"${dis} data-act="lib-chart">${opt('', T('an_count'), !r.chart.value)}${nums.map((c) => opt(c.key, c.name, r.chart.value === c.key)).join('')}</select></div></div>
            ${r.chart.value ? `<div class="lb-seg" role="group">${['sum', 'avg'].map((a) => `<button type="button" class="lb-segb" data-act="lib-agg" data-v="${a}" aria-pressed="${r.chart.agg === a}"${dis}>${esc(T(`an_agg_${a}`))}</button>`).join('')}</div>` : ''}`;
        return `${backLink()}<h1>${esc(r.title)}</h1><p class="mi-muted lb-meta">${esc(T('an_rows', { n: num(r.rows) }))} · ${esc(T('lb_updated', { date: day(r.updatedAt) }))}</p>${reportBar()}${controls}${figures(r.summary)}
            ${sum('lib').on ? `<button type="button" class="mi-btn block lb-cta" data-act="lib-share-report">${ICON_SEND}<span>${esc(T('lb_share'))}</span></button>` : ''}${rowsBlock(r.table)}
            <button type="button" class="lb-linkbtn lb-off" data-act="lib-report-del">${esc(T('lb_delete'))}</button>`;
    }
    function view() {
        if (K.screen === 'home' && K.sig && !K.loading && K.sig !== signature()) load();
        const inner = K.screen === 'shared' ? sharedView() : K.screen === 'report' ? reportView() : S.view === 'analysis' ? analysisHome() : libraryHome();
        return `<main class="mi-main lb lb-${S.view === 'analysis' ? 'an' : 'lib'}">${inner}</main>`; // el título ya lo dice la barra de arriba
    }
    function nav() {
        const cur = S.view;
        const item = (act, label, icon, on) => `<button type="button" class="mi-tab" data-act="${act}"${on ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        const door = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
        return `<nav class="mi-nav lb-nav" aria-label="${esc(T(cur === 'analysis' ? 'an_title' : 'lb_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb" data-act="lib-umbral" aria-label="${esc(T('lb_navUmbralAria'))}"><span class="mi-umb-c">${door}</span><span>${esc(T('lb_navUmbral'))}</span></button>${item('lib-open', T('lb_navLib'), ICON_LIB, cur === 'library')}${sum('anl').visible ? item('lib-an-open', T('lb_navAn'), ICON_AN, cur === 'analysis') : ''}</div></nav>`;
    }

    // La tarjeta de la pestaña Umbral: hay algo nuevo (o con candado) que me compartieron
    function receiveCard() {
        const l = sum('lib');
        if (!l.on || !l.received) return '';
        const n = l.open ? l.fresh : l.received;
        if (!n) return '';
        const title = l.open ? (n === 1 ? T('lb_card_new1') : T('lb_card_new', { n })) : (n === 1 ? T('lb_locked_t1') : T('lb_locked_t', { n }));
        return `<div class="lb-card"><span class="lb-card-i" aria-hidden="true">${ICON_LIB}</span><b>${esc(title)}</b><button type="button" class="mi-btn um-btn" data-act="lib-open">${esc(T('lb_card_see'))}</button></div>`;
    }
    function dataCard() {
        if (!sum('lib').hasData && !sum('anl').hasData) return '';
        return `<div class="mi-card lb-data"><h3>${esc(T('lb_data_title'))}</h3><p class="mi-muted">${esc(T('lb_data_hint'))}</p><button type="button" class="mi-btn ghost block" data-act="lib-download">${esc(T('lb_data_dl'))}</button><button type="button" class="lb-linkbtn lb-off" data-act="lib-data-ask">${esc(T('lb_data_del'))}</button></div>`;
    }

    // ---- el archivo del reporte: se arma en el celular (window.MiFiles) ----
    const reportBar = () => (window.MiFiles ? `<div class="lb-repbar"><button type="button" class="rep-open" data-act="lib-dl">${ICON_DL}<span>${esc(T('lb_rep'))}</span></button></div>` : '');
    function openReportFile() {
        const own = K.screen === 'report'; const v = own ? K.own : K.view;
        if (!v || !v.summary) return;
        const m = { type: 'lib-dl', title: v.title, summary: v.summary, part: 'sum', table: null, more: 0, failed: false };
        if (own) {
            H.api('GET', `/anl/reports/${v.id}/data`).then((x) => { m.table = { columns: x.columns, rows: x.rows }; if (S.modal === m) H.render(); }).catch((e) => { if (bad(e)) return; m.failed = true; if (S.modal === m) H.render(); });
        } else if (v.table) { m.table = { columns: v.table.columns.map((name) => ({ name })), rows: v.table.rows }; m.more = v.table.more || 0; }
        else m.table = false; // le compartieron solo el resumen
        S.modal = m; H.render();
    }
    function reportModel(m) {
        const s = m.summary;
        const title = s.agg === 'count' ? T('lb_rep_count', { group: s.groupName }) : T('lb_rep_by', { value: totalLabel(s), group: s.groupName });
        const fmt = (type, v) => (typeof v === 'number' ? num(v) : String(v === null || v === undefined ? '' : v));
        const base = { title: m.title, sub: `${title} · ${T('an_rows', { n: num(s.count) })}`, foot: T('lb_rep_foot', { date: day(new Date().toISOString()) }), sheet: T('lb_rep'), fmt };
        const opts = { landscape: false, color: true, sign: null, chart: s.bars.map((b) => ({ label: String(barName(b)).slice(0, 14), value: b.value })), chartTitle: title, chartType: 'num' };
        if (m.part === 'all' && m.table) {
            const t = m.table;
            const cols = t.columns.map((c, i) => {
                const numeric = c.numeric !== undefined ? c.numeric : t.rows.some((r) => r[i] !== '' && r[i] !== null) && t.rows.every((r) => r[i] === '' || r[i] === null || toNumber(r[i]) !== null);
                return { id: `c${i}`, label: c.name, type: numeric ? 'num' : 'text' };
            });
            const lines = t.rows.map((r) => ({ k: 'row', v: cols.map((c, i) => { const raw = r[i] === null || r[i] === undefined ? '' : r[i]; const n = c.type === 'num' ? toNumber(raw) : null; return n === null ? String(raw) : n; }) }));
            // el total solo de lo que la persona pidió sumar (sumar precios o folios no dice nada)
            const at = s.agg === 'sum' ? cols.findIndex((c) => c.label === s.valueName && c.type === 'num') : -1;
            const labelCol = Math.max(0, cols.findIndex((c, i) => i !== at && c.type === 'text'));
            if (at >= 0 && at !== labelCol && !m.more) lines.push({ k: 'total', label: T('lb_rep_total'), v: cols.map((c, i) => (i === at ? Math.round(lines.reduce((a, l) => a + (typeof l.v[i] === 'number' ? l.v[i] : 0), 0) * 100) / 100 : '')) });
            if (m.more) base.sub = `${base.sub} · ${T('lb_rep_first', { n: num(t.rows.length) })}`;
            return { ...base, cols, lines, labelCol, opts: { ...opts, landscape: cols.length > 5 } };
        }
        const cols = [{ id: 'g', label: s.groupName, type: 'text' }, { id: 'v', label: s.agg === 'count' ? T('lb_total_count') : s.valueName, type: 'num' }];
        const lines = s.bars.map((b) => ({ k: 'row', v: [barName(b), b.value] }));
        if (s.agg !== 'avg') lines.push({ k: 'total', label: T('lb_rep_total'), v: ['', s.total] });
        return { ...base, cols, lines, labelCol: 0, opts };
    }
    // en el celular se abre el menú (en iPhone es la forma de guardarlo en Archivos); en la computadora, se descarga. Todo dentro del mismo toque.
    function deliver(kind) {
        const m = S.modal; if (!m || m.type !== 'lib-dl' || !window.MiFiles) return;
        try {
            const [type, make] = window.MiFiles.TYPES[kind];
            const name = String(m.title).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60) || 'reporte';
            const file = new File([make(reportModel(m))], `${name}.${kind}`, { type });
            const anchor = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); H.toast(T('lb_rep_done')); };
            if (window.matchMedia('(pointer: coarse)').matches && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: file.name }).catch((e) => { if (e && e.name !== 'AbortError') anchor(); });
            else anchor();
        } catch (e) { H.toast(T('lb_rep_err')); }
    }
    function reportSheet(m) {
        const part = (v, label) => `<button type="button" class="lb-segb" data-act="lib-dl-part" data-v="${v}" aria-pressed="${m.part === v}">${esc(label)}</button>`;
        const wait = m.part === 'all' && m.table === null;
        const rows = FORMATS.map(([k, d]) => `<button type="button" class="rep-fmt f-${k}" data-act="lib-dl-fmt" data-v="${k}"${wait ? ' disabled' : ''}><i aria-hidden="true">${svg(d)}</i><span><b>${esc(T(`lb_f_${k}`))}</b><small>${esc(T(`lb_f_${k}_p`))}</small></span>${ICON_CHEV}</button>`).join('');
        const note = wait ? `<p class="lb-note mi-muted" role="status">${esc(T(m.failed ? 'lb_load_err' : 'lb_rep_prep'))}</p>` : m.part === 'all' && m.more ? `<p class="lb-note mi-muted">${esc(T('lb_rep_first', { n: num(m.table.rows.length) }))}</p>` : '';
        return sheet(T('lb_rep_h'), `${m.table === false ? '' : `<div class="lb-seg" role="group">${part('sum', T('lb_rep_sum'))}${part('all', T('lb_rep_all'))}</div>`}${note}<div class="rep-dl">${rows}</div>${closeBtn()}`);
    }

    // ---- las hojas ----
    const sheet = (title, body) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal lb-sheet${S.view === 'analysis' ? ' lb-an' : ''}" role="dialog" aria-modal="true" aria-labelledby="mi-lb-sh"><h2 id="mi-lb-sh">${esc(title)}</h2>${body}</div></div>`;
    const closeBtn = () => `<button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('lb_close'))}</button>`;
    const fileOf = (id) => ((K.files && K.files.files) || []).find((f) => f.id === id) || null;
    function shareSheet(m) {
        const forced = m.kind === 'file' && !m.inline;
        const form = m.link
            ? `<img class="lb-qr" src="${esc(m.qr)}" alt="${esc(T('lb_qr_alt'))}" width="200" height="200">
                <div class="mi-field"><label for="mi-lb-link">${esc(T('lb_share_link'))}</label><input id="mi-lb-link" type="text" readonly value="${esc(m.link)}"></div><p class="mi-muted lb-note">${esc(T('lb_share_note'))}</p>
                ${typeof navigator.share === 'function' ? `<button type="button" class="mi-btn block lb-cta" data-act="lib-send">${ICON_SEND}<span>${esc(T('lb_share_send'))}</span></button>` : ''}
                <button type="button" class="mi-btn block${typeof navigator.share === 'function' ? ' ghost' : ' lb-cta'}" data-act="lib-copylink">${esc(T('lb_share_copylink'))}</button>
                <button type="button" class="lb-linkbtn" data-act="lib-share-again">${esc(T('lb_share_again'))}</button>`
            : `<form id="mi-lb-share" class="lb-form"><div class="mi-field"><label for="mi-lb-who">${esc(T('lb_share_who'))}</label><input id="mi-lb-who" type="text" maxlength="40" placeholder="${esc(T('lb_share_who_ph'))}" value="${esc(m.label)}" autocomplete="off"><small class="mi-muted">${esc(T('lb_share_who_hint'))}</small></div>
                <label class="lb-check"><input type="checkbox" id="mi-lb-copy" data-act="lib-opt"${m.allowCopy || forced ? ' checked' : ''}${forced ? ' disabled' : ''}><span>${esc(T(m.kind === 'file' ? 'lb_share_dl' : 'lb_share_copy'))}</span></label>
                ${m.kind === 'report' ? `<label class="lb-check"><input type="checkbox" id="mi-lb-rows" data-act="lib-opt"${m.withRows ? ' checked' : ''}><span>${esc(T('lb_share_rows'))}</span></label>` : ''}
                <p class="mi-err" id="mi-lb-err" role="alert"${m.error ? '' : ' hidden'}>${esc(m.error)}</p>
                <button type="submit" class="mi-btn block lb-cta" data-act="lib-make"${m.busy ? ' disabled' : ''}>${esc(T('lb_share_make'))}</button><p class="mi-muted lb-note">${esc(T('lb_share_pay'))}</p></form>`;
        const list = m.invites && m.invites.length
            ? `<h3 class="lb-h2">${esc(T('lb_share_list'))}</h3><ul class="lb-invites">${m.invites.map((i) => `<li><span><b>${esc(i.label)}</b><small>${esc(T(`lb_st_${i.status}`))}</small></span><button type="button" class="lb-linkbtn lb-off" data-act="lib-revoke" data-id="${i.id}">${esc(T('lb_share_rm'))}</button></li>`).join('')}</ul>` : '';
        return sheet(T('lb_share_h', { name: m.title }), `${form}${list}${closeBtn()}`);
    }
    function modal() {
        const m = S.modal; if (!m) return '';
        if (m.type === 'lib-share') return shareSheet(m);
        if (m.type === 'lib-dl') return reportSheet(m);
        if (m.type === 'lib-file') {
            const f = fileOf(m.id); if (!f) return '';
            return sheet(f.name, `<p class="mi-muted lb-note">${esc(String(f.ext || '').toUpperCase())} · ${esc(bytes(f.size))}</p>
                <button type="button" class="mi-btn block lb-cta" data-act="lib-my-open" data-mode="">${esc(T('lb_open'))}</button>
                <button type="button" class="mi-btn ghost block" data-act="lib-my-open" data-mode="download">${esc(T('lb_download'))}</button>
                ${sum('lib').on && K.list && K.list.space.canUpload ? `<button type="button" class="mi-btn ghost block" data-act="lib-share-file">${ICON_SEND}<span>${esc(T('lb_share'))}</span></button>` : ''}
                <button type="button" class="lb-linkbtn lb-off" data-act="lib-file-del">${esc(T('lb_delete'))}</button>${closeBtn()}`);
        }
        if (m.type === 'lib-del') {
            return sheet(T('lb_del_file_h', { name: m.title }), `<p class="mi-muted lb-note">${esc(T(m.kind === 'file' ? 'lb_del_file_b' : 'lb_del_report_b'))}</p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('lb_cancel'))}</button><button type="button" class="mi-btn danger" data-act="lib-del-do">${esc(T('lb_delete'))}</button></div>`);
        }
        if (m.type === 'lib-data') {
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-lb-data-form" role="dialog" aria-modal="true"><h2>${esc(T('lb_data_del'))}</h2><p class="mi-muted" style="margin:0">${esc(T('lb_data_del_ask'))}</p>
                <div class="mi-field"><label for="mi-lb-pin">${esc(T('lb_pin'))}</label><input id="mi-lb-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-lb-pin-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('lb_cancel'))}</button><button type="submit" class="mi-btn danger" data-act="lib-data-do">${esc(T('lb_delete'))}</button></div></form></div>`;
        }
        return '';
    }
    function focus() { const m = S.modal; const el = m && document.getElementById(m.type === 'lib-data' ? 'mi-lb-pin' : m.type === 'lib-share' && !m.link ? 'mi-lb-who' : ''); if (el) el.focus(); }

    // ---- abrir ----
    function goto(screen) { K.screen = screen; K.showRows = false; K.error = ''; H.render(); window.scrollTo(0, 0); }
    function open(viewName = 'library', tab) {
        S.view = viewName; S.modal = null; K.screen = 'home'; K.view = null; K.own = null; K.error = '';
        if (tab) K.tab = tab;
        load();
        H.render(); window.scrollTo(0, 0);
    }
    async function openShared(id) {
        const L = K.list;
        if (L && !L.access) { H.toast(T('lb_e_LIB_LOCKED')); return; }
        K.view = null; goto('shared');
        const seq = ++K.seq;
        try { const out = await H.api('GET', `/lib/shared/${id}`); if (seq !== K.seq) return; K.view = out.view; const it = L && L.items.find((x) => x.id === id); if (it) it.isNew = false; repaint(); H.reloadMe(); }
        catch (e) { if (seq !== K.seq || bad(e)) return; K.screen = 'home'; H.toast(say(e)); load(); H.render(); }
    }
    async function openCopy(id) {
        K.view = null; goto('shared');
        const seq = ++K.seq;
        try { const out = await H.api('GET', `/lib/copies/${id}`); if (seq !== K.seq) return; K.view = out.view; repaint(); }
        catch (e) { if (seq !== K.seq || bad(e)) return; K.screen = 'home'; H.toast(say(e)); load(); H.render(); }
    }
    async function openReport(id) {
        K.own = null; goto('report');
        const seq = ++K.seq;
        try { const out = await H.api('GET', `/anl/reports/${id}`); if (seq !== K.seq) return; K.own = out.report; repaint(); }
        catch (e) { if (seq !== K.seq || bad(e)) return; K.screen = 'home'; H.toast(say(e)); load(); H.render(); }
    }
    async function setChart(change) {
        const r = K.own; if (!r || K.busy) return;
        const chart = { ...r.chart, ...change };
        if (change.value !== undefined) chart.agg = change.value ? (r.chart.agg === 'avg' ? 'avg' : 'sum') : 'count';
        K.busy = true;
        try { const out = await H.api('PUT', `/anl/reports/${r.id}`, { chart }); K.own = out.report; }
        catch (e) { if (!bad(e)) H.toast(say(e)); }
        K.busy = false; repaint();
    }
    async function newReport(file) {
        if (!file || K.busy) return;
        if (offline()) { H.toast(H.T('offline')); return; }
        if (file.size > 5 * 1024 * 1024) { H.toast(T('lb_e_FILE_BIG')); return; }
        K.busy = true; H.render();
        try {
            const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(file); });
            const out = await H.api('POST', '/anl/reports', { name: file.name, title: file.name.replace(/\.(xlsx|csv)$/i, ''), data });
            K.busy = false; K.own = out.report; goto('report'); H.toast(T('an_created')); H.reloadMe();
            H.api('GET', '/anl/reports').then((x) => { K.reports = x.reports || []; }).catch(() => {});
        } catch (e) { K.busy = false; if (bad(e)) return; H.toast(say(e)); repaint(); }
    }
    // Un archivo: pide la liga, lo manda directo al almacenamiento y lo confirma (las mismas rutas de la biblioteca de Capacitación)
    function put(url, type, file, onPct) {
        return new Promise((resolve, reject) => {
            const x = new XMLHttpRequest();
            x.open('PUT', url); x.setRequestHeader('Content-Type', type);
            x.upload.onprogress = (ev) => { if (ev.lengthComputable) onPct(Math.round((ev.loaded / ev.total) * 100)); };
            x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject({ code: 'UPLOAD_FAILED' }));
            x.onerror = () => reject({ code: 'UPLOAD_FAILED' }); x.ontimeout = x.onerror; x.onabort = x.onerror;
            x.send(file);
        });
    }
    async function upload(file) {
        if (!file || K.up) return;
        if (offline()) { H.toast(H.T('offline')); return; }
        K.up = { pct: 0 }; H.render();
        try {
            const req = await H.api('POST', '/training/files/upload-url', { name: file.name, size: file.size, area: 'personal', purpose: 'lib' });
            await put(req.url, req.contentType, file, (pct) => { K.up.pct = pct; const el = document.getElementById('mi-lb-up'); if (el) el.textContent = T('lb_uploading', { p: pct }); });
            await H.api('POST', `/training/files/${req.id}/confirm`, {});
            H.toast(T('lb_uploaded'));
        } catch (e) { if (bad(e)) { K.up = null; return; } H.toast(say(e)); }
        K.up = null; await load();
    }
    // «Registro rápido» desde Inicio: el archivo se elige en el mismo toque (el iPhone no deja abrir el selector después de esperar) y luego se abre la pantalla donde se sube.
    // El campo va fuera de la pantalla que se vuelve a pintar, para que no se pierda mientras la persona busca su archivo.
    function pick(kind) {
        const old = document.getElementById('mi-lb-quick'); if (old) old.remove();
        const input = document.createElement('input'); input.type = 'file'; input.id = 'mi-lb-quick'; input.className = 'mi-sr'; input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
        if (kind === 'sheet') input.accept = '.xlsx,.csv';
        input.addEventListener('change', () => {
            const file = input.files && input.files[0]; input.remove(); if (!file) return;
            if (kind === 'sheet') { open('analysis'); newReport(file); } else { open('library', 'mine'); upload(file); }
        });
        document.body.appendChild(input); input.click();
    }
    async function openUrl(path, mode) {
        if (offline()) { H.toast(H.T('offline')); return; }
        // la pestaña se abre en el mismo toque (el iPhone bloquea las que se abren después de esperar la respuesta)
        const tab = mode === 'download' ? null : window.open('', '_blank');
        try {
            const out = await H.api('GET', path);
            if (tab) { tab.opener = null; tab.location.href = out.url; return; }
            const a = document.createElement('a'); a.href = out.url; a.download = `${out.name}.${out.ext}`; a.rel = 'noopener noreferrer'; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
        } catch (e) { if (tab) tab.close(); if (!bad(e)) H.toast(say(e)); }
    }

    // ---- compartir lo mío ----
    async function loadInvites(m) {
        try { const out = await H.api('GET', `/lib/invites?kind=${m.kind}&ref=${m.ref}`); if (S.modal === m) { m.invites = out.invites; H.render(); } }
        catch (e) { bad(e); }
    }
    function openShare(kind, ref, title, inline) {
        const m = { type: 'lib-share', kind, ref, title, inline, label: '', allowCopy: false, withRows: false, link: '', qr: '', invites: null, error: '', busy: false };
        S.modal = m; H.render(); loadInvites(m);
    }
    async function makeLink() {
        const m = S.modal; if (!m || m.type !== 'lib-share' || m.busy) return;
        const who = document.getElementById('mi-lb-who'); m.label = who ? who.value : m.label;
        if (!m.label.trim()) { m.error = T('lb_e_LABEL'); H.render(); return; }
        m.busy = true; m.error = '';
        try {
            const out = await H.api('POST', '/lib/invites', { kind: m.kind, ref: m.ref, label: m.label.trim(), allowCopy: m.allowCopy, withRows: m.withRows });
            if (S.modal !== m) return;
            m.link = out.link; m.qr = out.qr; m.busy = false; H.render(); loadInvites(m);
        } catch (e) { m.busy = false; if (bad(e)) return; m.error = say(e); if (S.modal === m) H.render(); }
    }
    async function copyLink() {
        const el = document.getElementById('mi-lb-link'); if (!el) return;
        try { await navigator.clipboard.writeText(el.value); H.toast(T('lb_copied')); return; } catch { /* sin permiso de portapapeles */ }
        el.focus(); el.select(); el.setSelectionRange(0, el.value.length);
        let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
        H.toast(T(ok ? 'lb_copied' : 'lb_copy_manual'));
    }
    async function revoke(id) {
        const m = S.modal; if (!m || m.type !== 'lib-share') return;
        try { await H.api('DELETE', `/lib/invites/${id}`); m.invites = (m.invites || []).filter((i) => i.id !== id); if (S.modal === m) H.render(); }
        catch (e) { if (!bad(e)) H.toast(say(e)); }
    }

    async function removeThing() {
        const m = S.modal; if (!m || K.busy) return;
        K.busy = true;
        try {
            await H.api('DELETE', m.kind === 'file' ? `/training/files/${m.ref}` : `/anl/reports/${m.ref}`);
            S.modal = null; K.screen = 'home'; K.own = null; K.busy = false; H.render(); H.toast(T('lb_deleted')); H.reloadMe(); load();
        } catch (e) { K.busy = false; if (bad(e)) return; S.modal = null; H.render(); H.toast(say(e)); }
    }
    async function download() {
        try {
            const res = await H.rawGet(`/lib/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-library.json' : 'mi-biblioteca.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        } catch (e) { if (!bad(e)) H.toast(say(e)); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-lb-pin-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/lib/data', { pin: document.getElementById('mi-lb-pin').value });
            const inside = owns(S.view);
            S.modal = null; reset(); H.toast(T('lb_data_done'));
            if (inside) open(S.view); else H.render();
            H.reloadMe();
        } catch (e) { if (bad(e)) return; errEl.textContent = say(e); errEl.hidden = false; }
    }

    // ---- recibir una liga ----
    async function afterMe() {
        const token = takeToken();
        if (!token) return;
        try {
            await H.api('POST', '/lib/claim', { token });
            await H.reloadMe();
            H.toast(T('lb_claimed'));
            open('library', 'shared');
        } catch (e) { if (!bad(e)) H.toast(say(e)); }
    }
    window.addEventListener('hashchange', () => { if (grabToken() && S.token && S.me) afterMe(); });

    function reset() { const seq = K.seq + 1; K = fresh(); K.seq = seq; }
    async function click(act, el) {
        if (act === 'lib-open') { open('library', K.tab); return; }
        if (act === 'lib-an-open') { open('analysis'); return; }
        if (act === 'lib-umbral') { H.goUmbral(); return; }
        if (act === 'lib-retry') { K.error = ''; load(); H.render(); return; }
        if (act === 'lib-tab') { K.tab = el.dataset.v; H.render(); return; }
        if (act === 'lib-back') { K.screen = 'home'; K.view = null; K.own = null; load(); H.render(); window.scrollTo(0, 0); return; }
        if (act === 'lib-shared') { openShared(Number(el.dataset.id)); return; }
        if (act === 'lib-copy') { openCopy(Number(el.dataset.id)); return; }
        if (act === 'lib-report') { openReport(Number(el.dataset.id)); return; }
        if (act === 'lib-pick') { pickReport(Number(el.dataset.id)); H.render(); return; }
        if (act === 'lib-dl') { openReportFile(); return; }
        if (act === 'lib-dl-part') { const m = S.modal; if (m && m.type === 'lib-dl') { m.part = el.dataset.v; H.render(); } return; }
        if (act === 'lib-dl-fmt') { deliver(el.dataset.v); return; }
        if (act === 'lib-rows') { K.showRows = !K.showRows; H.render(); return; }
        if (act === 'lib-agg') { setChart({ agg: el.dataset.v }); return; }
        if (act === 'lib-open-file') { if (K.view) openUrl(`/lib/shared/${K.view.id}/file${el.dataset.mode ? '?mode=download' : ''}`, el.dataset.mode); return; }
        if (act === 'lib-save') { try { await H.api('POST', `/lib/shared/${K.view.id}/copy`, {}); H.toast(T('lb_copy_done')); H.reloadMe(); } catch (e) { if (!bad(e)) H.toast(say(e)); } return; }
        if (act === 'lib-remove' || act === 'lib-copy-del') {
            try { await H.api('DELETE', act === 'lib-remove' ? `/lib/shared/${K.view.id}` : `/lib/copies/${K.view.id}`); H.toast(T(act === 'lib-remove' ? 'lb_removed' : 'lb_deleted')); K.screen = 'home'; K.view = null; load(); H.render(); H.reloadMe(); }
            catch (e) { if (!bad(e)) H.toast(say(e)); }
            return;
        }
        if (act === 'lib-file') { S.modal = { type: 'lib-file', id: Number(el.dataset.id) }; H.render(); return; }
        if (act === 'lib-my-open') { const m = S.modal; if (m) openUrl(`/training/files/${m.id}/url${el.dataset.mode ? '?mode=download' : ''}`, el.dataset.mode); return; }
        if (act === 'lib-share-file') { const f = S.modal && fileOf(S.modal.id); if (f) openShare('file', f.id, f.name, !!f.inline); return; }
        if (act === 'lib-share-report') { if (K.own) openShare('report', K.own.id, K.own.title, true); return; }
        if (act === 'lib-file-del') { const f = S.modal && fileOf(S.modal.id); if (f) { S.modal = { type: 'lib-del', kind: 'file', ref: f.id, title: f.name }; H.render(); } return; }
        if (act === 'lib-report-del') { if (K.own) { S.modal = { type: 'lib-del', kind: 'report', ref: K.own.id, title: K.own.title }; H.render(); } return; }
        if (act === 'lib-del-do') { removeThing(); return; }
        if (act === 'lib-share-again') { const m = S.modal; if (m) { m.link = ''; m.qr = ''; m.label = ''; m.error = ''; H.render(); focus(); } return; }
        if (act === 'lib-send') { const m = S.modal; if (m && m.link) { try { await navigator.share({ title: m.title, text: m.title, url: m.link }); } catch (e) { if (e && e.name !== 'AbortError') copyLink(); } } return; }
        if (act === 'lib-copylink') { copyLink(); return; }
        if (act === 'lib-revoke') { revoke(Number(el.dataset.id)); return; }
        if (act === 'lib-download') { download(); return; }
        if (act === 'lib-data-ask') { S.modal = { type: 'lib-data' }; H.render(); focus(); }
    }
    function submit(form) { if (form.id === 'mi-lb-share') makeLink(); else if (form.id === 'mi-lb-data-form') submitData(); }
    function input(event) {
        const t = event.target; const m = S.modal;
        if (!t || t.id !== 'mi-lb-who' || !m || m.type !== 'lib-share') return false;
        m.label = t.value; return true;
    }
    function change(event) {
        const t = event.target; if (!t) return false;
        const m = S.modal;
        if (t.id === 'mi-lb-file') { upload(t.files && t.files[0]); return true; }
        if (t.id === 'mi-lb-sheet') { newReport(t.files && t.files[0]); return true; }
        if (t.id === 'mi-lb-group') { setChart({ group: t.value }); return true; }
        if (t.id === 'mi-lb-value') { setChart({ value: t.value }); return true; }
        if (m && m.type === 'lib-share' && t.id === 'mi-lb-copy') { m.allowCopy = t.checked; return true; }
        if (m && m.type === 'lib-share' && t.id === 'mi-lb-rows') { m.withRows = t.checked; return true; }
        return false;
    }

    return {
        pick, visible, owns, open, view, nav, modal, focus, click, submit, input, change, dataCard, receiveCard, afterMe, reset, purgeLocal: () => {},
        logo: cartLogo('#8A5A2B', ICON_LIB), analysisLogo: cartLogo('#31479E', ICON_AN), spaceLogo: cartLogo('#8A5A2B', ICON_UP),
    };
};
})();
