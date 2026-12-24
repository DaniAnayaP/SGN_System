// ---------------------------------------------------------------------------
// «REPORTE» (Daniel, 2026-12-24: «un icono de reportes, donde yo pueda tener todo tipo de filtros para descargar diferentes tipos de archivos… y antes de imprimir visualizar como si fuera una tabla
// de análisis que podemos elegir cómo descargarla y darle formato» · «recuerda que debemos hacerlo para todos los servicios»). Tres pasos: 1) armar (de cuándo, de qué, filtros, columnas, agrupar),
// 2) vista previa como TABLA (ordenar, ocultar, mover, totales) o como HOJA (así saldrá en papel), 3) descargar (Excel, PDF, Word, CSV, imagen), compartir o imprimir.
// Este archivo NO sabe nada del Checador: cada servicio le da un «proveedor» y aquí se pinta todo. Los archivos los arma mi-files.js. Solo define `window.MiReport`; no tiene rutas propias.
//   proveedor: { prefix, scope(), title(), foot(), who(), file(), ranges: [[id, clave]], period(range, offset) => {from,to}, periodTitle(range, offset), minOffset(range),
//                kinds() => [{id,label}], kindNoun(), filters() => [{id,label}], columns() => [{id,label,type,on,total}], groups() => [{id,label}], chart: {col, title()},
//                load({from,to,kinds}) => Promise<{ rows: [{ date, kind, where, flags, c }] }>, paint(), close() }
//   opcionales: places: false (sin lugares) · anySpan (periodos de más de un año) · maxOffset(range) (deja ir a periodos futuros) · sign: false · allLabel()
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        rp_open: 'Reporte', rp_build: 'Armar reporte', rp_prev_h: 'Vista previa', rp_when: '¿De cuándo?', rp_what: '¿De qué?', rp_custom: 'Elegir fechas', rp_from: 'Desde', rp_to: 'Hasta',
        rp_before: 'Anterior', rp_after: 'Siguiente', rp_filter: 'Filtrar', rp_filter_all: 'Todos los días', rp_include: 'Qué incluir', rp_group: 'Agrupar por', rp_g_none: 'Día (sin agrupar)', rp_g_week: 'Semana', rp_g_month: 'Mes',
        rp_place_any: 'Un lugar en especial', rp_no_places: 'En esas fechas no hay lugares guardados.', rp_save: 'Guardar estos filtros', rp_saved: 'Tus reportes guardados', rp_saved_ok: 'Guardado. Lo tienes aquí para la próxima.', rp_drop: 'Quitar «{name}»',
        rp_see: 'Ver antes de descargar', rp_table: 'Tabla', rp_sheet: 'Hoja', rp_view_aria: 'Cómo verlo', rp_cols: 'Columnas', rp_group_short: 'Agrupar', rp_totals: 'Totales', rp_design: 'Diseño',
        rp_color: 'Con color', rp_portrait: 'Vertical', rp_land: 'Horizontal', rp_chart: 'Con gráfica', rp_sign: 'Línea de firma', rp_sign_1: 'Firma', rp_sign_2: 'Recibió', rp_title: 'Título de la hoja',
        rp_col_h: 'Columna «{c}»', rp_asc: 'Ordenar de menor a mayor', rp_desc: 'Ordenar de mayor a menor', rp_unsort: 'Quitar el orden', rp_hide: 'Ocultar', rp_left: 'Mover a la izquierda', rp_right: 'Mover a la derecha', rp_tap: 'Toca el nombre de una columna para ordenarla, ocultarla o moverla.',
        rp_total: 'Total', rp_sub: 'Subtotal', rp_week_n: 'Semana {n}', rp_empty: 'No hay registros con esos filtros.', rp_change: 'Cambiar filtros', rp_loading: 'Juntando tus registros…', rp_fail: 'No se pudo traer. Revisa tu señal.', rp_retry: 'Intentar de nuevo',
        rp_count: '{n} renglones', rp_count1: '1 renglón', rp_more_pages: 'La hoja tiene {n} páginas; aquí se ven las primeras {m}.', rp_pages: '{n} páginas', rp_range_bad: 'La fecha «Desde» debe ser antes que «Hasta», y el periodo no puede pasar de un año.',
        rp_dl: 'Descargar', rp_dl_as: 'Descargar como', rp_xlsx: 'Excel', rp_xlsx_p: 'Para hacer cuentas', rp_pdf: 'PDF', rp_pdf_p: 'Para mandar o imprimir', rp_docx: 'Word', rp_docx_p: 'Para cambiarle el texto',
        rp_csv: 'CSV', rp_csv_p: 'Para pasarlo a otro sistema', rp_png: 'Imagen', rp_png_p: 'Para mandarlo por chat', rp_share: 'Compartir', rp_print: 'Imprimir', rp_close: 'Cerrar', rp_done: 'Listo: se creó tu archivo.', rp_err: 'No se pudo crear el archivo.',
        m_rep_open: 'Arma un reporte de tus registros para verlo y descargarlo.', m_rep_open_e: 'Tu mes en PDF para guardarlo o entregarlo.', m_rep_back: 'Regresa al paso anterior.', m_rep_back_e: 'De la vista previa vuelves a los filtros.',
        m_rep_range: 'Escoge de cuándo es el reporte.', m_rep_range_e: '«Quincena» o «Elegir fechas».', m_rep_prev: 'Pasa al periodo anterior.', m_rep_prev_e: 'La semana pasada.', m_rep_next: 'Pasa al periodo siguiente.', m_rep_next_e: 'Regresar a esta semana.',
        m_rep_kind: 'Enciende o apaga cada tipo de registro.', m_rep_kind_e: 'Dejar solo un tipo.', m_rep_acc: 'Abre esa parte para escoger.', m_rep_acc_e: '«Qué incluir» para quitar columnas.',
        m_rep_flt: 'Deja solo los días que cumplen lo marcado.', m_rep_flt_e: 'Ver nada más lo que marcas.', m_rep_place: 'Deja solo lo de ese lugar.', m_rep_place_e: '«Casa».', m_rep_inc: 'Pone o quita una columna.', m_rep_inc_e: 'Quitar «Lugar».',
        m_rep_group: 'Junta los renglones y saca subtotales.', m_rep_group_e: 'Por «Semana».', m_rep_save: 'Guarda estos filtros en este celular.', m_rep_save_e: 'Tu reporte de cada viernes.', m_rep_use: 'Usa los filtros que guardaste.', m_rep_use_e: 'Un toque y listo.',
        m_rep_drop: 'Borra ese reporte guardado.', m_rep_drop_e: 'Uno que ya no usas.', m_rep_see: 'Enseña cómo va a quedar antes de descargar.', m_rep_see_e: 'Revisas que estén todos tus días.', m_rep_view: 'Cambia entre tabla y hoja de papel.', m_rep_view_e: '«Hoja» para ver cómo se imprime.',
        m_rep_tool: 'Abre las opciones de la tabla.', m_rep_tool_e: '«Columnas».', m_rep_totals: 'Muestra u oculta las sumas.', m_rep_totals_e: 'La suma de una columna.', m_rep_col: 'Abre las opciones de esa columna.', m_rep_col_e: 'Toca un encabezado.',
        m_rep_colact: 'Ordena, oculta o mueve la columna.', m_rep_colact_e: 'De mayor a menor.', m_rep_opt: 'Cambia cómo se ve la hoja.', m_rep_opt_e: '«Horizontal» si tiene muchas columnas.', m_rep_dl: 'Abre los tipos de archivo.', m_rep_dl_e: 'Excel o PDF.',
        m_rep_file: 'Crea ese archivo. En iPhone se abre el menú para guardarlo o mandarlo.', m_rep_file_e: '«PDF» y «Guardar en Archivos».', m_rep_share: 'Manda el PDF a otra app.', m_rep_share_e: 'A un correo o un chat.', m_rep_print: 'Abre la impresión de tu equipo.', m_rep_print_e: 'Dos copias para firmar.', m_rep_retry: 'Vuelve a pedir los registros.', m_rep_retry_e: 'Cuando regresa la señal.',
    },
    en: {
        rp_open: 'Report', rp_build: 'Build a report', rp_prev_h: 'Preview', rp_when: 'From when?', rp_what: 'Of what?', rp_custom: 'Pick dates', rp_from: 'From', rp_to: 'To',
        rp_before: 'Previous', rp_after: 'Next', rp_filter: 'Filter', rp_filter_all: 'Every day', rp_include: 'What to include', rp_group: 'Group by', rp_g_none: 'Day (no groups)', rp_g_week: 'Week', rp_g_month: 'Month',
        rp_place_any: 'One place only', rp_no_places: 'There are no places in those dates.', rp_save: 'Save these filters', rp_saved: 'Your saved reports', rp_saved_ok: 'Saved. It will be here next time.', rp_drop: 'Remove “{name}”',
        rp_see: 'Preview before downloading', rp_table: 'Table', rp_sheet: 'Page', rp_view_aria: 'How to see it', rp_cols: 'Columns', rp_group_short: 'Group', rp_totals: 'Totals', rp_design: 'Design',
        rp_color: 'In color', rp_portrait: 'Portrait', rp_land: 'Landscape', rp_chart: 'With chart', rp_sign: 'Signature line', rp_sign_1: 'Signature', rp_sign_2: 'Received by', rp_title: 'Page title',
        rp_col_h: 'Column “{c}”', rp_asc: 'Sort low to high', rp_desc: 'Sort high to low', rp_unsort: 'Remove sorting', rp_hide: 'Hide', rp_left: 'Move left', rp_right: 'Move right', rp_tap: 'Tap a column name to sort, hide or move it.',
        rp_total: 'Total', rp_sub: 'Subtotal', rp_week_n: 'Week {n}', rp_empty: 'Nothing matches those filters.', rp_change: 'Change filters', rp_loading: 'Gathering your records…', rp_fail: 'Could not load. Check your signal.', rp_retry: 'Try again',
        rp_count: '{n} rows', rp_count1: '1 row', rp_more_pages: 'The document has {n} pages; the first {m} are shown.', rp_pages: '{n} pages', rp_range_bad: 'The “From” date must be before “To”, and the period cannot be longer than a year.',
        rp_dl: 'Download', rp_dl_as: 'Download as', rp_xlsx: 'Excel', rp_xlsx_p: 'To do the math', rp_pdf: 'PDF', rp_pdf_p: 'To send or print', rp_docx: 'Word', rp_docx_p: 'To edit the text',
        rp_csv: 'CSV', rp_csv_p: 'To move it to another system', rp_png: 'Image', rp_png_p: 'To send in a chat', rp_share: 'Share', rp_print: 'Print', rp_close: 'Close', rp_done: 'Done: your file was created.', rp_err: 'The file could not be created.',
        m_rep_open: 'Builds a report of your records to see and download it.', m_rep_open_e: 'Your month in PDF to keep or hand in.', m_rep_back: 'Goes back one step.', m_rep_back_e: 'From the preview you return to the filters.',
        m_rep_range: 'Choose the dates of the report.', m_rep_range_e: '“Half month” or “Pick dates”.', m_rep_prev: 'Goes to the previous period.', m_rep_prev_e: 'Last week.', m_rep_next: 'Goes to the next period.', m_rep_next_e: 'Back to this week.',
        m_rep_kind: 'Turns each kind of record on or off.', m_rep_kind_e: 'Keep just one kind.', m_rep_acc: 'Opens that part so you can choose.', m_rep_acc_e: '“What to include” to remove columns.',
        m_rep_flt: 'Keeps only the days that match.', m_rep_flt_e: 'See only what you tick.', m_rep_place: 'Keeps only that place.', m_rep_place_e: '“Home”.', m_rep_inc: 'Adds or removes a column.', m_rep_inc_e: 'Remove “Place”.',
        m_rep_group: 'Groups the rows and adds subtotals.', m_rep_group_e: 'By “Week”.', m_rep_save: 'Saves these filters on this phone.', m_rep_save_e: 'Your Friday report.', m_rep_use: 'Uses the filters you saved.', m_rep_use_e: 'One tap and done.',
        m_rep_drop: 'Deletes that saved report.', m_rep_drop_e: 'One you no longer use.', m_rep_see: 'Shows how it will look before downloading.', m_rep_see_e: 'Check that every day is there.', m_rep_view: 'Switches between table and paper page.', m_rep_view_e: '“Page” to see how it prints.',
        m_rep_tool: 'Opens the table options.', m_rep_tool_e: '“Columns”.', m_rep_totals: 'Shows or hides the sums.', m_rep_totals_e: 'The sum of a column.', m_rep_col: 'Opens the options of that column.', m_rep_col_e: 'Tap a column name.',
        m_rep_colact: 'Sorts, hides or moves the column.', m_rep_colact_e: 'Largest first.', m_rep_opt: 'Changes how the page looks.', m_rep_opt_e: '“Landscape” when there are many columns.', m_rep_dl: 'Opens the file types.', m_rep_dl_e: 'Excel or PDF.',
        m_rep_file: 'Creates that file. On iPhone a menu opens to save or send it.', m_rep_file_e: '“PDF” and “Save to Files”.', m_rep_share: 'Sends the PDF to another app.', m_rep_share_e: 'To an email or a chat.', m_rep_print: 'Opens your device printing.', m_rep_print_e: 'Two copies to sign.', m_rep_retry: 'Asks for the records again.', m_rep_retry_e: 'When the signal is back.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    rep: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 17v-4M12.5 17v-7M16 17v-2"/>'), cols: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>'),
    group: svg('<path d="M4 6h16M8 12h12M8 18h12M4 10v8h2"/>'), sum: svg('<path d="M17 5H6l6 7-6 7h11"/>'), pal: svg('<path d="M12 3a9 9 0 1 0 0 18c2 0 1-2 2-3s7 1 7-5c0-6-4-10-9-10z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/>'),
    xlsx: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>'), pdf: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>'),
    docx: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12l1.5 6 2-4 2 4 1.5-6"/>'), csv: svg('<path d="M5 6h14M5 12h14M5 18h14M9 4v16M15 4v16"/>'),
    png: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'), share: svg('<path d="M12 15V4M8 8l4-4 4 4M6 12H5v8h14v-8h-1"/>'),
    print: svg('<path d="M7 9V4h10v5M7 18H4v-8h16v8h-3"/><rect x="7" y="14" width="10" height="7"/>'), down: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), star: svg('<path d="m12 4 2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z"/>'),
    chev: svg('<path d="m9 6 6 6-6 6"/>'),
};
const FORMATS = ['xlsx', 'pdf', 'docx', 'csv', 'png'];
const DAY = 86400000;
const at = (d) => Date.parse(`${d}T00:00:00Z`);
const addDays = (d, n) => new Date(at(d) + n * DAY).toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(at(s));
const dowOf = (d) => (new Date(at(d)).getUTCDay() + 6) % 7;
const weekNo = (d) => { const thu = at(addDays(d, 3 - dowOf(d))); const jan4 = `${new Date(thu).getUTCFullYear()}-01-04`; return 1 + Math.round(((thu - at(jan4)) / DAY - 3 + dowOf(jan4)) / 7); };

window.MiReport = { button(H, prefix) { H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); return `<button type="button" class="rep-open" data-act="${prefix}-open">${IC.rep}<span>${H.esc(H.T('rp_open'))}</span></button>`; },
make(H, P) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const A = P.prefix; let R = null; let seq = 0;
    const loc = () => H.locale();
    const fmtDay = (d, o) => new Date(at(d)).toLocaleDateString(loc(), { timeZone: 'UTC', ...o }).replace(/[.,]/g, '');
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
    const btn = (cls, act, inner, extra) => `<button type="button" class="${cls}" data-act="${A}-${act}"${extra || ''}>${inner}</button>`;
    const chip = (act, v, label, on, extra) => btn('rep-chip', act, esc(label), ` data-v="${esc(v)}" aria-pressed="${!!on}"${extra || ''}`);
    const hm = (m) => `${m < 0 ? '-' : ''}${Math.floor(Math.abs(m) / 60)}:${String(Math.abs(m) % 60).padStart(2, '0')}`;

    // ---------- reportes guardados (solo en este celular) ----------
    const storeKey = () => `mi.rep.${A}.${P.scope()}`;
    const saved = () => { try { const v = JSON.parse(localStorage.getItem(storeKey()) || '[]'); return Array.isArray(v) ? v.slice(0, 6) : []; } catch { return []; } };
    const keep = (list) => { try { localStorage.setItem(storeKey(), JSON.stringify(list.slice(0, 6))); } catch { /* sin almacenamiento: no se guarda */ } };

    const periodNow = () => (R.range === 'custom' ? { from: R.from, to: R.to } : P.period(R.range, R.offset));
    const rangeOk = () => { const p = periodNow(); return isDate(p.from) && isDate(p.to) && p.from <= p.to && (P.anySpan || (at(p.to) - at(p.from)) / DAY <= 366); };
    const usePlaces = P.places !== false;
    const maxOffset = () => (P.maxOffset ? P.maxOffset(R.range) : 0);
    const dataKey = () => { const p = periodNow(); return `${p.from}|${p.to}|${R.kinds.join(',')}`; };
    const cols = () => P.columns();
    const colById = (id) => cols().find((c) => c.id === id);
    const shownCols = () => R.order.map(colById).filter((c) => c && R.inc[c.id]);
    const landscape = () => (R.land === null ? shownCols().length > 7 : R.land);

    function open(init) {
        const p = P.period(init.range || 'week', init.offset || 0); const kinds = P.kinds().map((k) => k.id);
        const want = (init.kinds || []).filter((k) => kinds.includes(k));
        R = { screen: 'build', range: init.range || 'week', offset: init.offset || 0, from: p.from, to: p.to, kinds: want.length ? want : kinds, flt: [], place: '', inc: {}, order: cols().map((c) => c.id), group: 'none', acc: '', view: 'table', tool: '', col: '', sort: null, totals: true, color: true, land: null, chart: true, sign: P.sign !== false, title: '', data: null, key: '', loading: '', failed: '' };
        cols().forEach((c) => { R.inc[c.id] = !!c.on; });
        if (R.kinds.length > 1 && R.inc.kind !== undefined) R.inc.kind = true;
    }
    function close() { R = null; seq += 1; }
    const isOpen = () => !!R;

    function load() {
        if (!R || !rangeOk() || !R.kinds.length) return;
        const key = dataKey(); if (R.key === key || R.loading === key || R.failed === key) return;
        R.loading = key; const mine = ++seq; const p = periodNow();
        P.load({ from: p.from, to: p.to, kinds: R.kinds.slice() }).then((data) => {
            if (!R || mine !== seq) return;
            R.data = data; R.key = key; R.loading = ''; P.paint();
        }).catch(() => { if (!R || mine !== seq) return; R.loading = ''; R.failed = key; P.paint(); });
    }
    const ready = () => !!(R && R.data && R.key === dataKey());

    // ---------- los renglones que quedan ----------
    const passes = (row) => (!R.flt.length || R.flt.some((f) => f !== 'place' && row.flags && row.flags[f])) && true;
    const rows = () => (ready() ? R.data.rows.filter((r) => passes(r) && (!R.place || (r.where || '').split(', ').includes(R.place))) : []);
    const places = () => (ready() ? [...new Set(R.data.rows.flatMap((r) => (r.where ? r.where.split(', ') : [])))].sort().slice(0, 20) : []);
    const groupOptions = () => [{ id: 'none', label: T('rp_g_none') }, { id: 'week', label: T('rp_g_week') }, { id: 'month', label: T('rp_g_month') }, ...P.groups()];
    function grouped(list) {
        if (R.group === 'none') return [{ label: '', list }];
        const keyOf = (r) => (R.group === 'week' ? addDays(r.date, -dowOf(r.date)) : R.group === 'month' ? r.date.slice(0, 7) : R.group === 'place' ? r.where || '—' : R.group === 'kind' ? r.kind : String(r.c[R.group] || '—'));
        const labelOf = (k) => (R.group === 'week' ? `${T('rp_week_n', { n: weekNo(k) })} · ${fmtDay(k, { day: 'numeric', month: 'short' })}` : R.group === 'month' ? cap(fmtDay(`${k}-01`, { month: 'long', year: 'numeric' })) : R.group === 'kind' ? (P.kinds().find((x) => x.id === k) || {}).label || k : k);
        const map = new Map(); list.forEach((r) => { const k = keyOf(r); if (!map.has(k)) map.set(k, []); map.get(k).push(r); });
        return [...map.keys()].sort().map((k) => ({ label: labelOf(k), list: map.get(k) }));
    }
    const sorted = (list) => {
        if (!R.sort) return list;
        const id = R.sort.id; const dir = R.sort.dir === 'desc' ? -1 : 1; const empty = (v) => v === null || v === undefined || v === '';
        return [...list].sort((a, b) => { const x = a.c[id]; const y = b.c[id]; if (empty(x) || empty(y)) return empty(x) - empty(y); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), loc())) * dir; });
    };
    const rangeText = () => {
        const p = periodNow(); const year = { day: 'numeric', month: 'short', year: 'numeric' };
        return p.from === p.to ? fmtDay(p.from, year) : `${fmtDay(p.from, p.from.slice(0, 4) === p.to.slice(0, 4) ? { day: 'numeric', month: 'short' } : year)} – ${fmtDay(p.to, year)}`;
    };
    function chartPoints(list) {
        const id = P.chart && P.chart.col; if (!id) return null;
        const p = periodNow(); const days = Math.round((at(p.to) - at(p.from)) / DAY) + 1;
        const by = days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
        const keyOf = (d) => (by === 'day' ? d : by === 'week' ? addDays(d, -dowOf(d)) : d.slice(0, 7));
        const map = new Map(); for (let i = 0; i < days; i += 1) map.set(keyOf(addDays(p.from, i)), 0);
        list.forEach((r) => { const k = keyOf(r.date); if (map.has(k)) map.set(k, map.get(k) + (r.c[id] || 0)); });
        return [...map].map(([k, value]) => ({ value, label: by === 'month' ? cap(fmtDay(`${k}-01`, { month: 'short' })) : by === 'day' && days <= 7 ? cap(fmtDay(k, { weekday: 'short' })).slice(0, 2) : String(Number(k.slice(8))) }));
    }
    function model() {
        const columns = shownCols(); const list = rows(); const p = periodNow(); const months = p.from.slice(0, 7) !== p.to.slice(0, 7);
        const years = p.from.slice(0, 4) !== p.to.slice(0, 4);
        // una fecha de otro mes (o año) que el del periodo se escribe completa
        const dayStyle = (v) => ({ weekday: 'short', day: 'numeric', ...(months || v.slice(0, 7) !== p.from.slice(0, 7) ? { month: 'short' } : {}), ...(years || v.slice(0, 4) !== p.from.slice(0, 4) ? { year: '2-digit' } : {}) });
        const cash = (v, cents) => `${v < 0 ? '-' : ''}$${(Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: cents, maximumFractionDigits: cents })}`;
        const fmt = (type, v) => (type === 'money' ? cash(v, 2) : type === 'money0' ? cash(v, 0) : type === 'date' ? cap(fmtDay(v, dayStyle(v))) : type === 'clock' ? `${hm(v % 1440)}${v >= 1440 ? ' +1' : ''}` : type === 'dur' ? hm(v) : String(v));
        const vals = (r) => columns.map((c) => { const v = r.c[c.id]; return v === undefined ? null : v; });
        const sums = (l) => columns.map((c) => (c.total ? l.reduce((a, r) => a + (Number(r.c[c.id]) || 0), 0) : null));
        const lines = []; const adds = columns.some((c) => c.total); // sin columnas que sumar no hay renglón de «Total»
        grouped(list).forEach((g) => {
            if (g.label) lines.push({ k: 'group', label: g.label });
            sorted(g.list).forEach((r) => lines.push({ k: 'row', v: vals(r) }));
            if (g.label && R.totals && adds) lines.push({ k: 'sub', label: T('rp_sub'), v: sums(g.list) });
        });
        if (R.totals && adds && list.length) lines.push({ k: 'total', label: T('rp_total'), v: sums(list) });
        const who = P.who();
        return {
            title: R.title.trim() || P.title(), sub: [who, rangeText()].filter(Boolean).join(' · '), foot: P.foot(), sheet: P.title(), cols: columns, lines, fmt, labelCol: columns.findIndex((c) => !c.total), count: list.length,
            opts: { landscape: landscape(), color: R.color, sign: R.sign ? [T('rp_sign_1'), T('rp_sign_2')] : null, chart: R.chart ? chartPoints(list) : null, chartTitle: R.chart && P.chart ? P.chart.title() : '', chartType: P.chart && (colById(P.chart.col) || {}).type === 'money' ? 'money0' : 'dur' },
        };
    }

    // ---------- pantallas ----------
    const top = (title) => `<header class="rep-top">${btn('rep-back', 'back', `<i aria-hidden="true">‹</i><b>${esc(title)}</b>`)}</header>`;
    const state = () => {
        if (!rangeOk()) return `<p class="rep-note warn" role="alert">${esc(T('rp_range_bad'))}</p>`;
        if (R.failed === dataKey()) return `<p class="rep-note warn" role="alert">${esc(T('rp_fail'))}</p>${btn('mi-btn ghost small', 'retry', esc(T('rp_retry')))}`;
        if (!ready()) return `<p class="rep-note" role="status">${esc(T('rp_loading'))}</p>`;
        return '';
    };
    function accordion(id, icon, title, value, body) {
        const on = R.acc === id;
        return `<section class="mi-card rep-acc">${btn('rep-acch', 'acc', `${icon}<span><b>${esc(title)}</b><small>${esc(value)}</small></span><i class="${on ? 'on' : ''}">${IC.chev}</i>`, ` data-v="${id}" aria-expanded="${on}"`)}${on ? `<div class="rep-accb">${body}</div>` : ''}</section>`;
    }
    const incList = () => `<div class="rep-checks">${R.order.map(colById).filter(Boolean).map((c) => btn('rep-check', 'inc', `<i aria-hidden="true">${R.inc[c.id] ? '✓' : ''}</i>${esc(c.label)}`, ` data-v="${c.id}" aria-pressed="${!!R.inc[c.id]}"`)).join('')}</div>`;
    const groupList = () => `<div class="rep-chips wrap">${groupOptions().map((g) => chip('group', g.id, g.label, R.group === g.id)).join('')}</div>`;
    function buildView() {
        const kinds = P.kinds(); const p = periodNow();
        const ranges = [...P.ranges.map(([id, key]) => chip('range', id, T(key), R.range === id)), chip('range', 'custom', T('rp_custom'), R.range === 'custom')].join('');
        const nav = R.range === 'custom'
            ? `<div class="rep-dates"><label>${esc(T('rp_from'))}<input type="date" id="rep-from" value="${esc(R.from)}"></label><label>${esc(T('rp_to'))}<input type="date" id="rep-to" value="${esc(R.to)}"></label></div>`
            : `<div class="rep-nav">${btn('', 'prev', '‹', ` aria-label="${esc(T('rp_before'))}"${R.offset <= P.minOffset(R.range) ? ' disabled' : ''}`)}<b>${esc(P.periodTitle(R.range, R.offset))}</b>${btn('', 'next', '›', ` aria-label="${esc(T('rp_after'))}"${R.offset >= maxOffset() ? ' disabled' : ''}`)}</div>`;
        const what = kinds.length > 1 ? `<h3>${esc(T('rp_what'))}</h3><div class="rep-chips">${kinds.map((k) => chip('kind', k.id, k.label, R.kinds.includes(k.id))).join('')}</div>` : '';
        const filters = P.filters(); const fnames = [...filters.filter((f) => R.flt.includes(f.id)).map((f) => f.label), R.place].filter(Boolean);
        const list = places();
        const placeBody = usePlaces ? `<p class="rep-sublab">${esc(T('rp_place_any'))}</p>${list.length ? `<div class="rep-chips wrap">${list.map((x) => chip('place', x, x, R.place === x)).join('')}</div>` : `<p class="rep-note">${esc(T('rp_no_places'))}</p>`}` : '';
        const fbody = `<div class="rep-checks">${filters.map((f) => btn('rep-check', 'flt', `<i aria-hidden="true">${R.flt.includes(f.id) ? '✓' : ''}</i>${esc(f.label)}`, ` data-v="${f.id}" aria-pressed="${R.flt.includes(f.id)}"`)).join('')}</div>${placeBody}`;
        const incNames = shownCols().map((c) => c.label).join(', ');
        const mine = saved();
        const savedHtml = mine.length ? `<p class="rep-sublab">${esc(T('rp_saved'))}</p><div class="rep-saved">${mine.map((s, i) => `<span>${btn('rep-use', 'use', `${IC.star}<span>${esc(s.name)}</span>`, ` data-v="${i}"`)}${btn('rep-drop', 'drop', '×', ` data-v="${i}" aria-label="${esc(T('rp_drop', { name: s.name }))}"`)}</span>`).join('')}</div>` : '';
        const n = ready() ? rows().length : 0;
        const count = ready() ? ` · ${n === 1 ? T('rp_count1') : T('rp_count', { n })}` : '';
        return `<div class="rep">${top(T('rp_build'))}
            <section class="mi-card rep-card"><h3>${esc(T('rp_when'))}</h3><div class="rep-chips">${ranges}</div>${nav}${what}</section>
            ${filters.length || usePlaces ? accordion('flt', svg('<path d="M4 5h16l-6 8v6l-4-2v-4z"/>'), T('rp_filter'), fnames.length ? fnames.join(', ') : P.allLabel ? P.allLabel() : T('rp_filter_all'), fbody) : ''}
            ${accordion('inc', IC.cols, T('rp_include'), incNames, incList())}
            ${accordion('group', IC.group, T('rp_group'), (groupOptions().find((g) => g.id === R.group) || {}).label || '', groupList())}
            ${savedHtml}${btn('rep-link', 'save', `${IC.star}<span>${esc(T('rp_save'))}</span>`)}
            ${state()}${btn('mi-btn rep-go', 'see', `${esc(T('rp_see'))}${esc(count)}`, rangeOk() && R.kinds.length && shownCols().length ? '' : ' disabled')}</div>`;
    }
    function tableHtml(m) {
        const head = m.cols.map((c) => { const s = R.sort && R.sort.id === c.id ? (R.sort.dir === 'desc' ? ' ▾' : ' ▴') : ''; return `<th scope="col" class="t-${c.type}${R.col === c.id ? ' on' : ''}">${btn('', 'col', `${esc(c.label)}${s}`, ` data-v="${c.id}" aria-expanded="${R.col === c.id}"`)}</th>`; }).join('');
        const cell = (c, v) => (v === null || v === undefined || v === '' ? (c.type === 'text' ? '' : '—') : esc(m.fmt(c.type, v)));
        const body = m.lines.map((l) => (l.k === 'group' ? `<tr class="rep-grp"><th scope="rowgroup" colspan="${m.cols.length}">${esc(l.label)}</th></tr>` : `<tr class="rep-${l.k}">${m.cols.map((c, i) => `<td class="t-${c.type}">${l.k !== 'row' && i === m.labelCol ? esc(l.label) : l.k !== 'row' && !c.total ? '' : cell(c, l.v[i])}</td>`).join('')}</tr>`)).join('');
        return `<div class="rep-tblw" data-keep="rep-tbl"><table class="rep-tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    }
    function colMenu() {
        const c = R.col ? colById(R.col) : null; if (!c || !R.inc[c.id]) return '';
        const item = (v, key, off) => btn('', 'colact', esc(T(key)), ` data-v="${v}"${off ? ' disabled' : ''}`);
        const ids = shownCols().map((x) => x.id); const i = ids.indexOf(c.id);
        return `<div class="mi-card rep-pop"><b>${esc(T('rp_col_h', { c: c.label }))}</b>${item('asc', 'rp_asc')}${item('desc', 'rp_desc')}${R.sort && R.sort.id === c.id ? item('off', 'rp_unsort') : ''}${item('hide', 'rp_hide', ids.length < 2)}${item('left', 'rp_left', i === 0)}${item('right', 'rp_right', i === ids.length - 1)}</div>`;
    }
    function previewView() {
        const seg = `<div class="rep-seg" role="group" aria-label="${esc(T('rp_view_aria'))}">${['table', 'sheet'].map((v) => btn('', 'view', esc(T(v === 'table' ? 'rp_table' : 'rp_sheet')), ` data-v="${v}" aria-pressed="${R.view === v}"`)).join('')}</div>`;
        const wait = state();
        if (wait) return `<div class="rep">${top(T('rp_prev_h'))}${seg}${wait}</div>`;
        const m = model();
        if (!m.count) return `<div class="rep">${top(T('rp_prev_h'))}<p class="rep-note">${esc(T('rp_empty'))}</p>${btn('mi-btn ghost', 'back', esc(T('rp_change')))}</div>`;
        let body;
        if (R.view === 'table') {
            const tool = (v, icon, key, on, act) => btn('rep-tool', act || 'tool', `${icon}<span>${esc(T(key))}</span>`, act ? ` aria-pressed="${on}"` : ` data-v="${v}" aria-expanded="${on}"`);
            const panel = R.tool === 'cols' ? incList() : R.tool === 'group' ? groupList() : R.tool === 'design' ? `<div class="rep-chips wrap">${chip('opt', 'color', T('rp_color'), R.color)}${chip('opt', 'land', T('rp_land'), landscape())}</div>` : '';
            body = `<div class="rep-tools">${tool('cols', IC.cols, 'rp_cols', R.tool === 'cols')}${tool('group', IC.group, 'rp_group_short', R.tool === 'group')}${m.cols.some((c) => c.total) ? tool('', IC.sum, 'rp_totals', R.totals, 'totals') : ''}${tool('design', IC.pal, 'rp_design', R.tool === 'design')}</div>
                ${panel ? `<section class="mi-card rep-panel">${panel}</section>` : ''}${colMenu()}${tableHtml(m)}<p class="rep-note">${esc(T('rp_tap'))}</p>`;
        } else {
            const opts = `<div class="rep-chips wrap">${chip('opt', 'portrait', T('rp_portrait'), !landscape())}${chip('opt', 'land', T('rp_land'), landscape())}${P.chart ? chip('opt', 'chart', T('rp_chart'), R.chart) : ''}${chip('opt', 'sign', T('rp_sign'), R.sign)}${chip('opt', 'color', T('rp_color'), R.color)}</div>`;
            body = `<div class="rep-paper" id="rep-paper" role="img" aria-label="${esc(`${m.title}. ${m.sub}`)}"></div>${opts}<label class="rep-title">${esc(T('rp_title'))}<input type="text" id="rep-title" maxlength="60" value="${esc(R.title)}" placeholder="${esc(P.title())}"></label>`;
        }
        return `<div class="rep">${top(T('rp_prev_h'))}${seg}${body}${btn('mi-btn rep-go', 'dl', `${IC.down}<span>${esc(T('rp_dl'))}</span>`)}</div>`;
    }
    const view = () => (R.screen === 'prev' ? previewView() : buildView());

    function paper() {
        const host = document.getElementById('rep-paper'); if (!host || !window.MiFiles || !ready()) return;
        const m = model(); const { pages, width, height } = window.MiFiles.layout(m);
        const scale = Math.min(3, ((host.clientWidth || 340) / width) * (window.devicePixelRatio || 1));
        host.textContent = '';
        pages.slice(0, 4).forEach((items) => host.appendChild(window.MiFiles.paintPage(document.createElement('canvas'), items, width, height, scale)));
        if (pages.length > 1) { const p = document.createElement('p'); p.className = 'rep-note'; p.textContent = pages.length > 4 ? T('rp_more_pages', { n: pages.length, m: 4 }) : T('rp_pages', { n: pages.length }); host.appendChild(p); }
    }
    let typing = null;
    function afterRender() {
        if (!R) return;
        load();
        ['from', 'to'].forEach((k) => { const el = document.getElementById(`rep-${k}`); if (el) el.addEventListener('change', () => { if (R && el.value) { R[k] = el.value; R.failed = ''; P.paint(); } }); });
        const title = document.getElementById('rep-title');
        if (title) title.addEventListener('input', () => { if (!R) return; R.title = title.value; clearTimeout(typing); typing = setTimeout(paper, 250); });
        paper();
    }

    // ---------- sacar el archivo ----------
    const fileName = (ext) => `${P.file()}_${periodNow().from}_${periodNow().to}.${ext}`;
    const makeFile = (kind) => { const [type, make] = window.MiFiles.TYPES[kind]; return new File([make(model())], fileName(kind), { type }); };
    const canShare = (file) => !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    function anchor(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); H.toast(T('rp_done')); }
    const share = (file) => navigator.share({ files: [file], title: file.name }).catch((e) => { if (e && e.name !== 'AbortError') anchor(file); });
    // en el celular se abre el menú (en iPhone es la forma de guardarlo en Archivos); en la computadora, se descarga
    function deliver(kind) { try { const file = makeFile(kind); if (window.matchMedia('(pointer: coarse)').matches && canShare(file)) share(file); else anchor(file); } catch { H.toast(T('rp_err')); } }
    function shareIt() { try { const file = makeFile('pdf'); if (canShare(file)) share(file); else anchor(file); } catch { H.toast(T('rp_err')); } }
    function printIt() {
        try {
            const old = document.getElementById('rep-print'); if (old) old.remove();
            const box = document.createElement('div'); box.id = 'rep-print';
            window.MiFiles.canvases(model(), 2).forEach((c) => box.appendChild(c));
            document.body.appendChild(box); document.body.classList.add('rep-printing');
            const done = () => { document.body.classList.remove('rep-printing'); box.remove(); window.removeEventListener('afterprint', done); };
            window.addEventListener('afterprint', done); setTimeout(done, 120000);
            window.print();
        } catch { H.toast(T('rp_err')); }
    }
    function modal() {
        const row = (k) => btn(`rep-fmt f-${k}`, 'file', `<i aria-hidden="true">${IC[k]}</i><span><b>${esc(T(`rp_${k}`))}</b><small>${esc(T(`rp_${k}_p`))}</small></span>${IC.chev}`, ` data-v="${k}"`);
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal rep-dl" role="dialog" aria-modal="true" aria-labelledby="rep-dl-h"><h2 id="rep-dl-h">${esc(T('rp_dl_as'))}</h2>${FORMATS.map(row).join('')}
            <div class="rep-two">${btn('mi-btn ghost', 'share', `${IC.share}<span>${esc(T('rp_share'))}</span>`)}${btn('mi-btn ghost', 'print', `${IC.print}<span>${esc(T('rp_print'))}</span>`)}</div>
            <button type="button" class="rep-link" data-act="modal-close">${esc(T('rp_close'))}</button></div></div>`;
    }

    // ---------- clics ----------
    const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
    function move(id, step) {
        const ids = shownCols().map((c) => c.id); const other = ids[ids.indexOf(id) + step]; if (!other) return;
        const a = R.order.indexOf(id); const b = R.order.indexOf(other); R.order[a] = other; R.order[b] = id;
    }
    function click(act, el) {
        if (!R) return;
        const k = act.slice(A.length + 1); const v = el.dataset.v;
        if (k === 'back') { if (R.screen === 'prev') { R.screen = 'build'; R.col = ''; R.tool = ''; } else { close(); P.close(); return; } }
        else if (k === 'range') { R.range = v; R.offset = 0; R.place = ''; R.failed = ''; if (v !== 'custom') Object.assign(R, P.period(v, 0)); }
        else if (k === 'prev' || k === 'next') { const next = R.offset + (k === 'prev' ? -1 : 1); if (next <= maxOffset() && next >= P.minOffset(R.range)) { R.offset = next; R.place = ''; R.failed = ''; Object.assign(R, P.period(R.range, next)); } }
        else if (k === 'kind') { const n = flip(R.kinds, v); if (n.length) { R.kinds = n; R.failed = ''; R.place = ''; if (R.inc.kind !== undefined) R.inc.kind = n.length > 1; } }
        else if (k === 'acc') R.acc = R.acc === v ? '' : v;
        else if (k === 'flt') R.flt = flip(R.flt, v);
        else if (k === 'place') R.place = R.place === v ? '' : v;
        else if (k === 'inc') { if (!R.inc[v] || shownCols().length > 1) R.inc[v] = !R.inc[v]; }
        else if (k === 'group') R.group = v;
        else if (k === 'save') {
            const range = R.range === 'custom' ? rangeText() : T((P.ranges.find((x) => x[0] === R.range) || [0, ''])[1]);
            const name = [range, ...(R.kinds.length < P.kinds().length ? P.kinds().filter((x) => R.kinds.includes(x.id)).map((x) => x.label) : []), ...P.filters().filter((f) => R.flt.includes(f.id)).map((f) => f.label), R.place].filter(Boolean).join(' · ').slice(0, 60);
            keep([{ name, range: R.range, from: R.from, to: R.to, kinds: R.kinds, flt: R.flt, place: R.place, inc: R.inc, order: R.order, group: R.group }, ...saved().filter((s) => s.name !== name)]);
            H.toast(T('rp_saved_ok'));
        } else if (k === 'use') {
            const s = saved()[Number(v)]; if (!s) return;
            const kinds = P.kinds().map((x) => x.id); const want = (s.kinds || []).filter((x) => kinds.includes(x));
            Object.assign(R, { range: s.range || 'week', offset: 0, kinds: want.length ? want : kinds, flt: s.flt || [], place: s.place || '', group: s.group || 'none', failed: '', sort: null });
            if (s.inc) R.inc = { ...R.inc, ...s.inc };
            if (Array.isArray(s.order)) R.order = [...s.order.filter((id) => R.order.includes(id)), ...R.order.filter((id) => !s.order.includes(id))];
            Object.assign(R, R.range === 'custom' ? { from: s.from, to: s.to } : P.period(R.range, 0));
        } else if (k === 'drop') keep(saved().filter((_, i) => i !== Number(v)));
        else if (k === 'see') { R.screen = 'prev'; R.view = 'table'; R.col = ''; R.tool = ''; H.render(); window.scrollTo(0, 0); return; }
        else if (k === 'retry') R.failed = '';
        else if (k === 'view') { R.view = v; R.col = ''; R.tool = ''; }
        else if (k === 'tool') { R.tool = R.tool === v ? '' : v; R.col = ''; }
        else if (k === 'totals') R.totals = !R.totals;
        else if (k === 'col') { R.col = R.col === v ? '' : v; R.tool = ''; }
        else if (k === 'colact') {
            const id = R.col;
            if (v === 'asc' || v === 'desc') R.sort = { id, dir: v };
            else if (v === 'off') R.sort = null;
            else if (v === 'hide') { if (shownCols().length > 1) R.inc[id] = false; }
            else move(id, v === 'left' ? -1 : 1);
            R.col = '';
        } else if (k === 'opt') {
            if (v === 'land') R.land = R.view === 'table' ? !landscape() : true; else if (v === 'portrait') R.land = false; else if (v === 'chart') R.chart = !R.chart; else if (v === 'sign') R.sign = !R.sign; else if (v === 'color') R.color = !R.color;
        } else if (k === 'dl') { S.modal = { type: `${A}-dl` }; }
        else if (k === 'file') { deliver(v); S.modal = null; }
        else if (k === 'share') { shareIt(); S.modal = null; }
        else if (k === 'print') { S.modal = null; H.render(); printIt(); return; }
        H.render();
    }
    return { open, close, isOpen, view, modal, click, afterRender };
} };
})();
