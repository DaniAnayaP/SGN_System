// ---------------------------------------------------------------------------
// Registros de tabla libre › formato de cada columna EN PANTALLA (Daniel, 2026-11-26, «el menú en el encabezado, la B»).
// Es el mismo formato que ya usa el Excel de la descarga (flexExcel.js, por columna): número (General, Número, Moneda, Contabilidad, Fecha corta/larga, Hora, Porcentaje, Fracción, Científica),
// negritas / cursiva / subrayado, alineación, sombreado y color de letra de las celdas, y el encabezado de la columna (relleno, letra, negritas). Se guarda con el registro y vale para todas las cargas.
// Aquí vive lo que dibuja: formatValue (cómo se escribe un valor), cellCss / headCss (estilos), cellHtml (una celda), restyleColumn (cambiar una columna ya dibujada) y openMenu (el cuadro del encabezado).
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    const CUR = { MXN: '$', USD: 'US$', EUR: '€' };
    const NUMBER_FORMATS = ['general', 'numero', 'moneda', 'contabilidad', 'fcorta', 'flarga', 'hora', 'porcentaje', 'fraccion', 'cientifica'];
    const MONTHS = { es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
    const DAYS = { es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
    const SHADES = ['#fbe3d3', '#fff2cc', '#dcefde', '#dce8f3', '#ead0f0', '#f2f2f2'];
    const INKS = ['#2b2133', '#c00000', '#2a7a48', '#0070c0', '#7030a0', '#ffffff'];
    const HFILLS = ['#9a3cc2', '#3f78ad', '#2b8456', '#b57a05', '#c4473a', '#2b2133'];
    const HINKS = ['#ffffff', '#2b2133'];
// «Ajustar texto»: el texto se parte en renglones en vez de cortarse con «…» (lo mismo que hace «Encabezados y celdas» para toda la tabla, aquí solo para una columna)
const WRAP_CSS = { 'white-space': 'normal', 'overflow-wrap': 'anywhere', 'text-overflow': 'clip' };
// Los iconos de la cinta «Alineación» de Excel, de líneas (los mismos de «Encabezados y celdas» en Dashboard.js)
const ico = (inner) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ICONS = {
    va: { top: ico('<path d="M2 2h12M5 5.5h6M5 9h6"/>'), middle: ico('<path d="M2 8h12M5 4.5h6M5 11.5h6"/>'), bottom: ico('<path d="M2 14h12M5 7h6M5 10.5h6"/>') },
    wrap: ico('<path d="M2 3.5h12M2 7.5h8.5a2.5 2.5 0 0 1 0 5H7.5"/><path d="M9 10.5l-1.6 2 1.6 2"/>'),
    al: { left: ico('<path d="M2 3h12M2 6.5h8M2 10h12M2 13.5h8"/>'), center: ico('<path d="M2 3h12M4 6.5h8M2 10h12M4 13.5h8"/>'), right: ico('<path d="M2 3h12M6 6.5h8M2 10h12M6 13.5h8"/>') },
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const T = (key, params) => (window.Dashboard && window.Dashboard.t ? window.Dashboard.t(key, params) : key);
    const escDefault = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const pad = (n) => String(n).padStart(2, '0');
    const nfmt = (n, d, grp) => new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: grp }).format(n);
    const hasFormat = (f) => !!f && Object.keys(f).length > 0;

    function fraction(v) {
        const neg = v < 0; const a = Math.abs(v); const whole = Math.floor(a); const rest = a - whole;
        if (rest < 1e-9) return `${neg ? '-' : ''}${whole}`;
        let best = [0, 1]; let err = 9;
        for (let q = 2; q <= 9; q += 1) { const p = Math.round(rest * q); const e = Math.abs(rest - p / q); if (e < err - 1e-12) { err = e; best = [p, q]; } }
        if (best[0] === 0) return `${neg ? '-' : ''}${whole}`;
        if (best[0] === best[1]) return `${neg ? '-' : ''}${whole + 1}`;
        return `${neg ? '-' : ''}${whole ? `${whole} ` : ''}${best[0]}/${best[1]}`;
    }
    function scientific(v, d) {
        const [m, e] = v.toExponential(d).split('e');
        return `${m.toUpperCase()}E${e[0] === '-' ? '-' : '+'}${String(Math.abs(Number(e))).padStart(2, '0')}`;
    }
    const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/;
    const TIME_ONLY = /^(\d{2}):(\d{2})(?::(\d{2}))?$/; // una hora suelta (tipo «Hora»)
    // Los formatos que ofrece el ⋮ de Registros según el TIPO de dato de la columna (sin tipo = Automático: todos, como siempre). «Texto» no lleva formato.
    const NF_BY_TYPE = {
        number: ['general', 'numero', 'moneda', 'contabilidad', 'porcentaje', 'fraccion', 'cientifica'],
        date: ['general', 'fcorta', 'flarga'],
        datetime: ['general', 'fhora', 'fcorta', 'flarga', 'hora'],
        time: ['general', 'hora'],
    };
    // Cómo se escribe un valor con ese formato: { text, neg } o null si no se cambia (sin formato de número, o el valor no es de ese tipo: un texto con formato de moneda se queda como viene).
    function formatValue(v, f, lang) {
        if (v === null || v === undefined || v === '' || !f || !f.nf) return null;
        const L = lang === 'en' ? 'en' : 'es';
        const nf = f.nf;
        if (nf === 'fcorta' || nf === 'flarga' || nf === 'hora' || nf === 'fhora') {
            const m = typeof v === 'string' ? ISO.exec(v) : null;
            if (!m && nf === 'hora' && typeof v === 'string') { const tm = TIME_ONLY.exec(v); if (tm) return { text: `${pad(Number(tm[1]))}:${pad(Number(tm[2]))}:${pad(Number(tm[3] || 0))}`, neg: false }; }
            if (!m) return null;
            const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
            if (nf === 'fcorta') return { text: `${pad(d)}/${pad(mo)}/${y}`, neg: false };
            if (nf === 'fhora') return { text: `${pad(d)}/${pad(mo)}/${y} ${pad(Number(m[4] || 0))}:${pad(Number(m[5] || 0))}`, neg: false };
            if (nf === 'hora') return { text: `${pad(Number(m[4] || 0))}:${pad(Number(m[5] || 0))}:${pad(Number(m[6] || 0))}`, neg: false };
            const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
            return { text: L === 'en' ? `${DAYS.en[dow]}, ${MONTHS.en[mo - 1]} ${d}, ${y}` : `${DAYS.es[dow]}, ${d} de ${MONTHS.es[mo - 1]} de ${y}`, neg: false };
        }
        if (typeof v !== 'number' || !Number.isFinite(v)) return null;
        const dec = Number.isInteger(f.dec) ? f.dec : 2;
        const sym = CUR[f.cur || 'MXN'];
        if (nf === 'numero') return { text: nfmt(v, dec, !!f.miles), neg: false };
        if (nf === 'porcentaje') return { text: `${nfmt(v * 100, dec, true)}%`, neg: false };
        if (nf === 'fraccion') return { text: fraction(v), neg: false };
        if (nf === 'cientifica') return { text: scientific(v, dec), neg: false };
        const body = nfmt(Math.abs(v), dec, true);
        if (nf === 'contabilidad') return { text: v < 0 ? `${sym} (${body})` : `${sym} ${body}`, neg: false };
        if (nf === 'moneda') {
            if (v < 0 && f.neg === 'par') return { text: `(${sym}${body})`, neg: false };
            return { text: v < 0 ? `-${sym}${body}` : `${sym}${body}`, neg: v < 0 && f.neg === 'rojo' };
        }
        return null;
    }
    // Los estilos de las celdas y del encabezado de una columna.
    function cellProps(f) {
        const p = {};
        if (!f) return p;
        if (f.fill) p['background-color'] = f.fill;
        if (f.ink) p.color = f.ink;
        if (f.b) p['font-weight'] = '700';
        if (f.i) p['font-style'] = 'italic';
        if (f.u) p['text-decoration'] = 'underline';
        if (f.al) p['text-align'] = f.al;
        if (f.fam) p['font-family'] = `'${f.fam}', sans-serif`;
        if (f.size) p['font-size'] = `${Math.round((f.size / 11) * 100) / 100}em`;
        if (f.va) p['vertical-align'] = f.va;
        if (f.wrap) Object.assign(p, WRAP_CSS, { 'line-height': '1.3' });
        return p;
    }
    function headProps(f) {
        const p = {};
        if (!f) return p;
        if (f.hfill) p['background-color'] = f.hfill;
        if (f.hink) p.color = f.hink;
        if (f.hb) p['font-weight'] = '800';
        if (f.hal) p['text-align'] = f.hal;
        if (f.hva) p['vertical-align'] = f.hva;
        if (f.hwrap) Object.assign(p, WRAP_CSS, { 'line-height': '1.25' });
        return p;
    }
    const CELL_KEYS = ['background-color', 'color', 'font-weight', 'font-style', 'text-decoration', 'text-align', 'border', 'font-family', 'font-size', 'vertical-align', 'white-space', 'overflow-wrap', 'text-overflow', 'line-height'];
const HEAD_KEYS = ['background-color', 'color', 'font-weight', 'vertical-align', 'white-space', 'overflow-wrap', 'text-overflow', 'line-height'];
    const cellCss = (f) => Object.entries(cellProps(f)).map(([k, v]) => `${k}:${v}`).join(';');
    const headCss = (f) => Object.entries(headProps(f)).map(([k, v]) => `${k}:${v}`).join(';'); // el mismo estilo, para las hojas de estilo de TableFormat.js (formato de las columnas de cualquier tabla)
    function applyProps(el, props, keys) {
        keys.forEach((k) => { if (props[k] !== undefined) el.style.setProperty(k, props[k]); else el.style.removeProperty(k); });
    }
    // Una celda de la tabla ya con su formato (las que no tienen formato salen como siempre).
    function cellHtml(col, value, esc, baseCls, lang) {
        const e = esc || escDefault;
        const empty = value === null || value === undefined || value === '';
        const f = col.fmt;
        let text = empty ? '—' : e(value);
        let cls = baseCls || '';
        let attrs = '';
        const FT = col.type ? window.FlexTypes : null; // «Tipo de dato» de la columna (Daniel, 2026-12-03)
        if (hasFormat(f)) {
            const out = empty ? null : formatValue(value, f, lang);
            if (out) {
                text = e(out.text);
                attrs += ` data-v="${e(String(value))}"`;
                if (typeof value === 'number') attrs += ` data-sort-value="${value}"`;
                if (out.neg) cls += ' reg-fm-neg';
            }
            const css = cellCss(f);
            if (css) attrs += ` style="${e(css)}"`;
        }
        if (FT && !empty) {
            if (FT.isReadable(col.type, value)) { const sv = FT.sortValue(col.type, value); if (sv !== null && sv !== undefined && !/data-sort-value/.test(attrs)) attrs += ` data-sort-value="${sv}"`; }
            else { cls += ' reg-unreadable'; attrs += ` title="${e(T('main.regTypeCellTip', { type: T(`main.regType_${col.type}`) }))}"`; }
        }
        return `<td data-col="${col.key}"${cls.trim() ? ` class="${cls.trim()}"` : ''}${attrs}>${text}</td>`;
    }
    // Cambiar el formato de una columna que ya está dibujada: sus celdas y su encabezado, sin volver a armar la tabla.
    function restyleColumn(table, col, lang) {
        if (!table) return;
        const f = col.fmt;
        table.querySelectorAll(`td[data-col="${col.key}"]`).forEach((td) => {
            const raw = td.dataset.v !== undefined ? td.dataset.v : td.textContent.trim();
            if (raw !== '' && raw !== '—') {
                const value = col.num && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : raw;
                const out = hasFormat(f) ? formatValue(value, f, lang) : null;
                if (out) { td.dataset.v = raw; td.textContent = out.text; if (typeof value === 'number') td.dataset.sortValue = String(value); td.classList.toggle('reg-fm-neg', !!out.neg); }
                else { delete td.dataset.v; delete td.dataset.sortValue; td.textContent = raw; td.classList.remove('reg-fm-neg'); }
            }
            applyProps(td, cellProps(f), CELL_KEYS);
            if (col.type && window.FlexTypes && raw !== '' && raw !== '—') { // el orden por tipo (fechas por fecha, números por valor)
                const value = col.type === 'number' && Number.isFinite(Number(raw)) ? Number(raw) : raw;
                const sv = window.FlexTypes.isReadable(col.type, value) ? window.FlexTypes.sortValue(col.type, value) : null;
                if (sv !== null && sv !== undefined) td.dataset.sortValue = String(sv); else delete td.dataset.sortValue;
            }
        });
        const th = table.querySelector(`thead th[data-col="${col.key}"]`);
        if (th) applyHeader(th, f);
        refreshLook(table); // «Ajustar texto» de una columna cambia lo que se abrevia
        if (table.__fmBd) table.__fmBd.refresh(); // y sus bordes (que ya no van celda por celda)
    }
    // La alineación propia del encabezado se marca (data-fm-hal) para que «Como los datos» de toda la tabla no la pise; «Ajustar texto» (data-fm-hwrap) lo lee «Ajustar columnas al encabezado».
    function applyHeader(th, f) {
        const p = headProps(f);
        const had = !!(th.dataset.fmHal || th.dataset.fmHwrap);
        applyProps(th, p, HEAD_KEYS);
        if (p['text-align']) { th.style.setProperty('text-align', p['text-align']); th.dataset.fmHal = '1'; }
        else if (th.dataset.fmHal) { th.style.removeProperty('text-align'); delete th.dataset.fmHal; }
        if (f && f.hwrap) th.dataset.fmHwrap = '1'; else delete th.dataset.fmHwrap;
        if (had || th.dataset.fmHal || th.dataset.fmHwrap) refreshLook(th.closest('table'));
    }
    // ---- los BORDES de una columna o de una clasificación (Daniel, 2026-11-28): un RANGO como en Excel (arriba del encabezado, abajo del último renglón, izquierda, derecha e interior), con estilo y color ----
    // La cuenta es la misma del servidor (DownloadLines.js): aquí solo se dibuja sobre la tabla. cfg = { cols: [{ key, bd }], classes: [{ keys, bd, color }] }; bd = lo guardado (true = todos los bordes finos negros).
    const BD_CSS = { fina: '1px solid', media: '2px solid', gruesa: '3px solid', punteada: '1px dotted', doble: '3px double' };
    const BD_SIDES = [['top', 'border-top'], ['right', 'border-right'], ['bottom', 'border-bottom'], ['left', 'border-left']];
    function applyBorders(table, cfg) {
        const L = window.DownloadLines;
        if (!table || !table.tHead || !L) return;
        table.querySelectorAll('[data-fm-bd]').forEach((el) => { BD_SIDES.forEach(([, prop]) => el.style.removeProperty(prop)); el.removeAttribute('data-fm-bd'); });
        const c = cfg || {};
        if (!(c.cols && c.cols.length) && !(c.classes && c.classes.length)) return;
        const headRow = table.tHead.querySelector('tr.data-table-header-row') || table.tHead.rows[table.tHead.rows.length - 1];
        if (!headRow) return;
        const heads = [];
        Array.from(headRow.children).forEach((th, at) => { if (th.dataset && th.dataset.col && th.offsetParent !== null && th.offsetWidth > 0) heads.push({ key: th.dataset.col, th, at }); }); // una columna oculta queda con ancho 0: no cuenta (si no, el recuadro de su clasificación se quedaría sin lado)
        const body = table.tBodies[0];
        const rows = body ? Array.from(body.rows).filter((tr) => tr.offsetParent !== null) : [];
        const pos = new Map(heads.map((h, i) => [h.key, i]));
        // Con cfg.wrap el contorno de una clasificación rodea el bloque COMPLETO: su franja de arriba (la fila justo encima de los encabezados), los encabezados, los datos y la fila de totales (Σ).
        // Si la franja no se puede emparejar con los encabezados (sus celdas no suman lo mismo), se queda como antes: del encabezado a los datos.
        let band = null;
        const foot = c.wrap && table.tFoot && table.tFoot.rows[0] && table.tFoot.rows[0].offsetParent !== null ? table.tFoot.rows[0] : null;
        if (c.wrap) {
            const prev = headRow.previousElementSibling;
            // cfg.bandSel: la franja que de verdad es de las clasificaciones (en las tablas de las pantallas puede haber otras franjas, la del tipo o la de la tabla); si no está pegada a los encabezados, el recuadro empieza en ellos
            if (prev && prev.querySelector('th[data-group-key]') && (!c.bandSel || prev.matches(c.bandSel))) {
                const at = []; let k = 0;
                Array.from(prev.children).forEach((th) => { const span = th.colSpan || 1; for (let j = 0; j < span; j += 1) at[k + j] = { th, first: k, last: k + span - 1 }; k += span; });
                if (k === headRow.children.length) band = { at };
            }
        }
        const top = band ? 1 : 0; // la fila de la cuadrícula donde están los encabezados (0 = la franja, cuando se incluye)
        const layers = [];
        (c.classes || []).forEach((k) => {
            const spec = L.bdOf(k.bd, { cls: true });
            const idx = (k.keys || []).map((key) => pos.get(key)).filter((i) => i !== undefined).sort((a, b) => a - b);
            L.runsOf(idx).forEach((run) => { const layer = L.layerOfBd(spec, run.c1, run.c2, k.color); if (layer) layers.push(layer); });
        });
        (c.cols || []).forEach((k) => { const i = pos.get(k.key); if (i === undefined) return; const layer = L.layerOfBd(L.bdOf(k.bd), i, i); if (layer) { if (top) layer.where.r1 = top; layers.push(layer); } }); // una columna empieza en su encabezado
        if (!layers.length) return;
        const grid = L.createGrid(layers, { rows: rows.length + top + (foot ? 1 : 0), cols: heads.length });
        const touched = new Set();
        layers.forEach((l) => { for (let i = l.where.c1; i <= Math.min(l.where.c2, heads.length - 1); i += 1) touched.add(i); });
        const put = (el, edges) => {
            let any = false;
            BD_SIDES.forEach(([side, prop]) => { const e = edges[side]; if (e) { el.style.setProperty(prop, `${BD_CSS[e.st] || BD_CSS.fina} ${e.co}`); any = true; } });
            if (any) el.setAttribute('data-fm-bd', '1');
        };
        touched.forEach((i) => {
            const h = heads[i];
            put(h.th, grid.cell(top, i));
            for (let r = 0; r < rows.length; r += 1) { const td = rows[r].children[h.at]; if (td) put(td, grid.cell(r + top + 1, i)); }
            if (foot) { const td = foot.children[h.at]; if (td) put(td, grid.cell(rows.length + top + 1, i)); }
        });
        if (band) {
            const seen = new Set();
            touched.forEach((i) => {
                const b = band.at[heads[i].at];
                if (!b || seen.has(b.th)) return;
                seen.add(b.th);
                const idx = heads.map((h, n) => (h.at >= b.first && h.at <= b.last ? n : -1)).filter((n) => n >= 0);
                if (!idx.length) return;
                const lo = grid.cell(0, idx[0]); const hi = grid.cell(0, idx[idx.length - 1]);
                put(b.th, { top: lo.top, bottom: lo.bottom, left: lo.left, right: hi.right });
            });
        }
    }
    // Vuelve a dibujar los bordes cada vez que la tabla cambia (ordenar, filtrar, «Mostrar más», mover o ocultar columnas): getCfg() devuelve lo vigente.
    function watchBorders(table, getCfg) {
        if (!table) return null;
        if (table.__fmBd) { table.__fmBd.getCfg = getCfg; table.__fmBd.refresh(); return table.__fmBd; }
        let queued = false;
        const w = { getCfg, refresh() { if (queued) return; queued = true; setTimeout(() => { queued = false; try { applyBorders(table, w.getCfg()); } catch (err) { /* un borde mal puesto no rompe la tabla */ } }, 30); } };
        table.__fmBd = w;
        new MutationObserver(() => w.refresh()).observe(table, { childList: true, subtree: true });
        w.refresh();
        return w;
    }
    function refreshLook(table) { if (table && window.Dashboard && window.Dashboard.refreshTableLook) window.Dashboard.refreshTableLook(table); }

    // ---- el cuadro del encabezado (⋮) ----
    let current = null;
    function closeMenu() { if (current) { const onClose = current._onClose; current.remove(); current = null; document.removeEventListener('mousedown', onOutside, true); document.removeEventListener('keydown', onKey, true); if (onClose) onClose(); } } // onClose: quien abrió el cuadro se entera (por ejemplo, para quitar el resaltado de la columna)
    function onOutside(event) { if (current && !current.contains(event.target) && !event.target.closest('.reg-fm-btn')) closeMenu(); }
    function onKey(event) { if (event.key === 'Escape') closeMenu(); }
    // opts: { anchor, title, f (formato de ahora), canSave, onChange(f) }: onChange se llama con el formato nuevo después de cada cambio (vacío = sin formato).
    function openMenu(opts) {
        closeMenu();
        const state = { f: { ...(opts.f || {}) } };
        const box = document.createElement('div');
        box.className = 'reg-fm-pop';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-label', opts.title);
        box.setAttribute('data-help-key', opts.helpKey || (opts.mode === 'borders' ? 'regFormatoClase' : 'regFormatoColumna'));
        document.body.appendChild(box);
        current = box;
        box._onClose = opts.onClose || null;
        const esc = escDefault;
        // Modo ayuda: cada botón del cuadro se explica solo (si no, todos dirían lo mismo que el cuadro entero); la clave sale de la acción del botón
        const HELP_BY_ACT = [[/^(b|i|u|hb)$/, 'fontStyle'], [/^dec[+-]$/, 'decimals'], [/^miles$/, 'thousands'], [/^h?va-/, 'alignV'], [/^h?wrap$/, 'wrap'], [/^h?al-/, 'alignH'], [/^bd-open$/, 'borders'], [/^bd-q-/, 'bdQuick'], [/^bd-s-/, 'bdSide'],
            [/^bd-st-/, 'bdStyle'], [/^lk-cc/, 'lookColor'], [/^lk-tc/, 'lookInk'], [/^bd-co-/, 'bdColor'], [/^bd-more$/, 'bdMore'], [/^(fill|ink|hfill|hink)(-c)?$/, null], [/^close$/, 'close'], [/^clear$/, 'clear'], [/^collapse$/, 'collapse'], [/^nf$/, 'numberFormat']];
        const hk = (act) => {
            const hit = HELP_BY_ACT.find(([re]) => re.test(act));
            if (!hit) return '';
            return ` data-help-key="flexFormato_${hit[1] || act.replace(/-c$/, '')}"`;
        };
        const change = (patch) => {
            Object.entries(patch).forEach(([k, v]) => { if (v === null || v === undefined) delete state.f[k]; else state.f[k] = v; });
            opts.onChange({ ...state.f });
            draw();
        };
        // «Otro color» (Daniel, 2026-11-28): un círculo arcoíris como los demás (el selector del navegador va escondido adentro); si el color elegido no es de la paleta, el círculo se pinta de ese color y queda marcado
        const isCustomColor = (list, cur) => !!cur && !list.some((c) => String(c).toLowerCase() === String(cur).toLowerCase());
        const swatches = (act, list, cur, label, noNone, noneLabel, noCustom) => `<span class="reg-fm-sw"><span class="reg-fm-lab">${esc(label)}</span>${noNone ? '' : `<button type="button" class="reg-fm-none" data-fm="${act}" data-v=""${hk(act)} aria-pressed="${!cur}" title="${esc(noneLabel || T('main.fmtNone'))}" aria-label="${esc(label)}: ${esc(noneLabel || T('main.fmtNone'))}"></button>`}${list.map((c) => `<button type="button" data-fm="${act}" data-v="${c}"${hk(act)} style="background:${c}" aria-pressed="${cur === c}" aria-label="${esc(label)}: ${c}"></button>`).join('')}${noCustom ? '' : `<label class="reg-fm-custom${isCustomColor(list, cur) ? ' is-on' : ''}"${hk(act)}${isCustomColor(list, cur) ? ` style="background:${esc(cur)}"` : ''} title="${esc(label)}: ${esc(T('main.fmtMoreColors'))}"><input type="color" data-fm="${act}-c"${hk(act)} value="${cur || '#d96ecf'}" aria-label="${esc(label)}: ${esc(T('main.fmtMoreColors'))}"></label>`}</span>`;
        const toggle = (act, on, label, inner) => `<button type="button" class="reg-fm-ic" data-fm="${act}"${hk(act)} aria-pressed="${on}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>`;
        // ---- el menú de bordes (el ▦ de «Celdas», o el de una clasificación): lados, todo el cuadro, interior y, en «Más bordes…», estilo y color ----
        const isCls = opts.mode === 'borders';
        const BD_COLORS = ['#111111', '#6b7280', '#2f6fb0', '#c00000', '#2b8456', '#9a3cc2'];
        const BD_STYLES = ['fina', 'media', 'gruesa', 'punteada', 'doble'];
        state.bdOpen = false; state.bdMore = !!isCls; state.pref = { st: 'fina', co: '#111111' };
        const bdLib = () => window.DownloadLines;
        const bdCur = () => {
            const L = bdLib(); const sp = L ? L.bdOf(state.f.bd, { cls: isCls }) : null;
            const has = sp && !sp.clear;
            return { t: has && sp.t, b: has && sp.b, l: has && sp.l, r: has && sp.r, i: has && sp.i, st: has ? sp.st : state.pref.st, co: has ? sp.co : state.pref.co };
        };
        const bdSet = (n) => { const any = n.t || n.b || n.l || n.r || n.i; change({ bd: any ? { t: !!n.t, b: !!n.b, l: !!n.l, r: !!n.r, i: !!n.i, st: n.st, co: n.co } : null }); };
        const bdGlyph = (kind) => {
            const on = 'currentColor'; const off = '#c9bccf';
            const ln = (x1, y1, x2, y2, k) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${k ? on : off}" stroke-width="${k ? 2.2 : 1}"${k ? '' : ' stroke-dasharray="1.5 1.5"'}/>`;
            if (kind === 'none') return `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" fill="none" stroke="${off}" stroke-dasharray="1.5 1.5"/><path d="M3 13L13 3" stroke="#c4473a" stroke-width="1.4"/></svg>`;
            const side = (s) => ({ t: [2, 2, 14, 2], b: [2, 14, 14, 14], l: [2, 2, 2, 14], r: [14, 2, 14, 14] }[s]);
            if (kind === 'box' || kind === 'grid') return `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${['t', 'b', 'l', 'r'].map((s) => ln(...side(s), true)).join('')}${kind === 'grid' ? ln(8, 2, 8, 14, true) + ln(2, 8, 14, 8, true) : ''}</svg>`;
            return `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${['t', 'b', 'l', 'r'].map((s) => ln(...side(s), s === kind)).join('')}</svg>`;
        };
        const bdChip = (act, label, on, icon) => `<button type="button" class="reg-fm-ch" data-fm="${act}"${hk(act)} aria-pressed="${!!on}">${icon || ''}${esc(label)}</button>`;
        const bdPanel = () => {
            const n = bdCur(); const box4 = n.t && n.b && n.l && n.r; const none = !(n.t || n.b || n.l || n.r || n.i);
            const hex = n.co === 'cls' ? (opts.clsColor || '#111111') : n.co;
            const line = `${({ fina: '1px solid', media: '2px solid', gruesa: '3px solid', punteada: '1px dotted', doble: '3px double' })[n.st]} ${hex}`;
            const pv = `<span class="reg-fm-pv" aria-hidden="true">${n.t ? `<i style="left:0;right:0;top:-1px;border-top:${line}"></i>` : ''}${n.b ? `<i style="left:0;right:0;bottom:-1px;border-top:${line}"></i>` : ''}${n.l ? `<i style="top:0;bottom:0;left:-1px;border-left:${line}"></i>` : ''}${n.r ? `<i style="top:0;bottom:0;right:-1px;border-left:${line}"></i>` : ''}${n.i ? `<i style="left:0;right:0;top:50%;border-top:${line}"></i><i style="top:0;bottom:0;left:50%;border-left:${line}"></i>` : ''}</span>`;
            const sw = BD_COLORS.map((c) => `<button type="button" class="reg-fm-cdot" data-fm="bd-co-${c}" data-help-key="flexFormato_bdColor" aria-pressed="${n.co === c}" aria-label="${esc(c)}" title="${esc(c)}" style="background:${c}"></button>`).join('');
            const clsSw = isCls ? `<button type="button" class="reg-fm-ch" data-fm="bd-co-cls" data-help-key="flexFormato_bdColor" aria-pressed="${n.co === 'cls'}"><span class="reg-fm-cdot" style="background:${esc(opts.clsColor || '#8a3590')};display:inline-block;margin-right:.3rem"></span>${esc(T('main.fmtBdClsColor'))}</button>` : '';
            return `<div class="reg-fm-bd" role="group" aria-label="${esc(T('main.fmtBorders'))}">
                <div class="reg-fm-r">${bdChip('bd-q-box', T('main.fmtBdBox'), box4 && !n.i, bdGlyph('box'))}${bdChip('bd-q-grid', T('main.fmtBdGrid'), box4 && n.i, bdGlyph('grid'))}${bdChip('bd-q-none', T('main.fmtBdNone'), none && !!(state.f.bd && state.f.bd.clear), bdGlyph('none'))}</div>
                <div class="reg-fm-bdrow"><div class="reg-fm-r">${bdChip('bd-s-t', T('main.fmtBdTop'), n.t, bdGlyph('t'))}${bdChip('bd-s-b', T('main.fmtBdBottom'), n.b, bdGlyph('b'))}${bdChip('bd-s-l', T('main.fmtBdLeft'), n.l, bdGlyph('l'))}${bdChip('bd-s-r', T('main.fmtBdRight'), n.r, bdGlyph('r'))}</div>${pv}</div>
                ${isCls ? '' : `<button type="button" class="reg-fm-more" data-fm="bd-more" data-help-key="flexFormato_bdMore" aria-expanded="${state.bdMore}">${esc(T('main.fmtBdMore'))} ${state.bdMore ? '▴' : '▾'}</button>`}
                ${state.bdMore ? `<div class="reg-fm-r"><span class="reg-fm-lab">${esc(T('main.fmtBdStyle'))}</span>${BD_STYLES.map((s) => bdChip(`bd-st-${s}`, T(`main.fmtBdSt_${s}`), n.st === s)).join('')}</div>
                <div class="reg-fm-r"><span class="reg-fm-lab">${esc(T('main.fmtBdColor'))}</span>${sw}${clsSw}</div>` : ''}</div>`;
        };
        const bdAct = (act) => {
            const n = bdCur();
            if (act === 'bd-q-box') { n.t = n.b = n.l = n.r = true; n.i = false; bdSet(n); }
            else if (act === 'bd-q-grid') { n.t = n.b = n.l = n.r = n.i = true; bdSet(n); }
            else if (act === 'bd-q-none') change({ bd: isCls ? null : { clear: true } }); // en una columna, «Sin borde» también quita lo que le venga de su clasificación
            else if (/^bd-s-[tblr]$/.test(act)) { const k = act.slice(-1); n[k] = !n[k]; bdSet(n); }
            else if (act.startsWith('bd-st-')) { n.st = act.slice(6); state.pref.st = n.st; bdSet(n); draw(); }
            else if (act.startsWith('bd-co-')) { n.co = act.slice(6); state.pref.co = n.co; bdSet(n); draw(); }
        };
        // alineación vertical (arriba / en medio / abajo), «Ajustar texto» y horizontal (izquierda / centro / derecha), con los iconos de Excel; p = '' para las celdas y 'h' para el encabezado
        const aligns = (p, f) => ['top', 'middle', 'bottom'].map((v) => toggle(`${p}va-${v}`, f[`${p}va`] === v, T(`main.look${cap(v)}`), ICONS.va[v])).join('')
            + `<span class="reg-fm-sep"></span>${toggle(`${p}wrap`, !!f[`${p}wrap`], T('main.lookWrap'), ICONS.wrap)}<span class="reg-fm-sep"></span>`
            + ['left', 'center', 'right'].map((v) => toggle(`${p}al-${v}`, f[`${p}al`] === v, T(`main.look${cap(v)}`), ICONS.al[v])).join('');
        // «Aplicar también a…» (Daniel, 2026-11-30, «por categoría»): en el contorno de una clasificación, otras clasificaciones que reciben lo mismo. opts.also = { items: [{ key, label, color, on }], onToggle(key, on) }
        const alsoRow = () => {
            const a = opts.also;
            if (!isCls || !a || !a.items || !a.items.length) return '';
            const allOn = a.items.every((it) => it.on);
            return `<div class="reg-fm-also" role="group" aria-label="${esc(T('main.fmtBdAlso'))}" data-help-key="flexFormato_bdAlso"><span class="reg-fm-lab">${esc(T('main.fmtBdAlso'))}</span><div class="reg-fm-r">${a.items.map((it) => `<button type="button" class="reg-fm-ch" data-fm="also:${esc(it.key)}" data-help-key="flexFormato_bdAlso" aria-pressed="${!!it.on}"><span class="reg-fm-cdot" style="background:${esc(it.color || '#8a3590')};display:inline-block;margin-right:.3rem"></span>${esc(it.label)}</button>`).join('')}<button type="button" class="reg-fm-ch" data-fm="also-all" data-help-key="flexFormato_bdAlso" aria-pressed="${allOn}">${esc(T('main.fmtBdAlsoAll'))}</button></div></div>`;
        };
        // «Colores» de una CLASIFICACIÓN (Daniel, 2026-12-09, «el color de la clasificación, la letra de la clasificación»): su color y el de la letra de su franja.
        // opts.look = { color: '#rrggbb', tc: '#rrggbb' | null, palette: [...], onColor(hex), onText(hex | null) }; el que abre el cuadro guarda y repinta la franja al momento.
        const LK_INKS = ['#111111', '#ffffff', '#6b7280'];
        const lookPanel = () => {
            const k = opts.look;
            if (!isCls || !k) return '';
            const cc = String(k.color || '').toLowerCase(); const tc = k.tc ? String(k.tc).toLowerCase() : '';
            return `<div class="reg-fm-look" role="group" aria-label="${esc(T('main.fmtLookTitle'))}" data-help-key="flexFormato_look">${swatches('lk-cc', k.palette || [], cc, T('main.fmtLookColor'), true, undefined, !!k.noCustom)}${swatches('lk-tc', LK_INKS, tc, T('main.fmtLookInk'), false, T('main.fmtLookAuto'))}</div>`;
        };
        const extraNode = opts.extra ? opts.extra({ close: closeMenu, patch: (p) => change(p), get: () => ({ ...state.f }) }) : null; // secciones propias de la pantalla (se arman una vez y se vuelven a poner en cada dibujo)
        const draw = () => {
            const f = state.f;
            if (isCls) { // el de una CLASIFICACIÓN: solo sus bordes (del bloque completo)
                box.innerHTML = `<div class="reg-fm-head"><div class="reg-fm-ttl"><b>${esc(opts.title)}</b>${opts.subtitle ? `<small class="reg-fm-sub">${esc(opts.subtitle)}</small>` : ""}</div><button type="button" class="reg-fm-x" data-fm="close" data-help-key="flexFormato_close" aria-label="${esc(T('main.regCancel'))}">×</button></div>${extraNode ? '<div data-fm-extra></div>' : ''}${lookPanel()}${bdPanel()}${alsoRow()}
                <div class="reg-fm-foot"><button type="button" class="reg-fm-clear" data-fm="clear" data-help-key="flexFormato_bdClear">${esc(T('main.fmtBdClear'))}</button><span class="reg-fm-note">${esc(opts.note || '')}</span></div>`;
                if (extraNode) { const slot = box.querySelector('[data-fm-extra]'); if (slot) slot.appendChild(extraNode); } // «Para todos / Solo para mí» de las tablas de las pantallas
                return;
            }
            // opts.noNumber: las tablas de las pantallas (TableFormat.js) dan estilo a sus columnas pero no cambian cómo se escribe un dato: sin la sección «Número»
            box.innerHTML = `<div class="reg-fm-head"><div class="reg-fm-ttl"><b>${esc(opts.title)}</b>${opts.subtitle ? `<small class="reg-fm-sub">${esc(opts.subtitle)}</small>` : ""}</div><button type="button" class="reg-fm-x" data-fm="close" data-help-key="flexFormato_close" aria-label="${esc(T('main.regCancel'))}">×</button></div>${extraNode ?'<div data-fm-extra></div>' : ''}
            ${opts.noNumber || (opts.typed && f.type === 'text') ? '' : `<div class="reg-fm-g"><small>${esc(T(opts.typed ? 'main.fmtFormat' : 'main.fmtNumber'))}</small><div class="reg-fm-r"><select data-fm="nf" data-help-key="flexFormato_numberFormat" aria-label="${esc(T(opts.typed ? 'main.fmtFormat' : 'main.fmtNumber'))}">${((opts.typed && NF_BY_TYPE[f.type]) || NUMBER_FORMATS).map((n) => `<option value="${n}"${(f.nf || 'general') === n ? ' selected' : ''}>${esc(T(`main.fmtNf_${n}`))}</option>`).join('')}</select>
                ${opts.typed && f.type && f.type !== 'number' ? '' : `${toggle('dec-', false, T('main.fmtDecLess'), '−.0')}${toggle('dec+', false, T('main.fmtDecMore'), '+.0')}${toggle('miles', !!f.miles, T('main.fmtThousands'), '000')}`}</div></div>`}
            <div class="reg-fm-g"><small>${esc(T('main.fmtCells'))}</small><div class="reg-fm-r">${toggle('b', !!f.b, T('main.fmtBold'), '<b>N</b>')}${toggle('i', !!f.i, T('main.fmtItalic'), '<i>K</i>')}${toggle('u', !!f.u, T('main.fmtUnderline'), '<u>S</u>')}<button type="button" class="reg-fm-ic" data-fm="bd-open" data-help-key="flexFormato_borders" aria-pressed="${!!(f.bd && !(f.bd.clear))}" aria-expanded="${state.bdOpen}" aria-haspopup="true" title="${esc(T('main.fmtBorders'))}" aria-label="${esc(T('main.fmtBorders'))}">▦ <span class="reg-fm-cv">▾</span></button></div>
                ${state.bdOpen ? bdPanel() : ''}
                <div class="reg-fm-r">${aligns('', f)}</div>
                ${swatches('fill', SHADES, f.fill, T('main.fmtShade'))}${swatches('ink', INKS, f.ink, T('main.fmtInk'))}</div>
            <div class="reg-fm-g"><small>${esc(T('main.fmtHeader'))}</small><div class="reg-fm-r">${toggle('hb', !!f.hb, T('main.fmtBold'), '<b>N</b>')}<span class="reg-fm-sep"></span>${aligns('h', f)}</div>
                ${swatches('hfill', HFILLS, f.hfill, T('main.fmtHFill'))}${swatches('hink', HINKS, f.hink, T('main.fmtInk'))}</div>
            <div class="reg-fm-foot"><button type="button" class="reg-fm-clear" data-fm="clear" data-help-key="flexFormato_clear">${esc(T('main.fmtClear'))}</button>${opts.onCollapse ? `<button type="button" class="reg-fm-clear" data-fm="collapse" data-help-key="flexFormato_collapse">${esc(T('main.colCollapse'))}</button>` : ''}${opts.onRemove ? `<button type="button" class="reg-fm-clear reg-fm-del" data-fm="remove" data-help-key="flexFormato_remove">${esc(T('main.colRemove'))}</button>` : ''}<span class="reg-fm-note">${esc(opts.note || T('main.fmtSaveNote'))}</span></div>`;
            if (extraNode) { const slot = box.querySelector('[data-fm-extra]'); if (slot) slot.appendChild(extraNode); }
        };
        draw();
        // la posición: debajo del botón, sin salirse de la ventana
        const r = opts.anchor.getBoundingClientRect();
        const w = Math.min(box.offsetWidth || 380, window.innerWidth - 16);
        box.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
        box.style.top = `${Math.min(r.bottom + 6, Math.max(8, window.innerHeight - box.offsetHeight - 8))}px`;
        box.addEventListener('click', (event) => {
            const b = event.target.closest('[data-fm]');
            if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
            const act = b.dataset.fm; const f = state.f;
            if (act === 'bd-open') { state.bdOpen = !state.bdOpen; draw(); return; }
            if (act === 'bd-more') { state.bdMore = !state.bdMore; draw(); return; }
            if (act.startsWith('also:') || act === 'also-all') {
                const a = opts.also;
                if (!a || !a.items) return;
                if (act === 'also-all') { const on = !a.items.every((it) => it.on); a.items.forEach((it) => { it.on = on; if (a.onToggle) a.onToggle(it.key, on); }); }
                else { const it = a.items.find((x) => x.key === act.slice(5)); if (!it) return; it.on = !it.on; if (a.onToggle) a.onToggle(it.key, it.on); }
                draw();
                return;
            }
            if (act === 'lk-cc' || act === 'lk-tc') { // el color de la clasificación o el de su letra («Automática» = sin color propio)
                const k = opts.look; if (!k) return;
                const v = b.dataset.v || '';
                if (act === 'lk-cc') { if (!v) return; k.color = v; opts.clsColor = v; if (k.onColor) k.onColor(v); }
                else { k.tc = v || null; if (k.onText) k.onText(k.tc); }
                draw();
                return;
            }
            if (act.startsWith('bd-')) { bdAct(act); return; }
            if (act === 'close') { closeMenu(); return; }
            if (act === 'clear') { state.f = opts.typed && f.type ? { type: f.type } : {}; opts.onChange({ ...state.f }); draw(); return; } // «Quitar formato» no quita el tipo de dato: el tipo es cómo se lee, no cómo se ve
            if (act === 'collapse') { closeMenu(); if (opts.onCollapse) opts.onCollapse(); return; }
            if (act === 'remove') { closeMenu(); if (opts.onRemove) opts.onRemove(); return; } // «Eliminar columna»: solo lo ofrecen las pantallas que pasan onRemove (el Análisis)
            if (act === 'dec+' || act === 'dec-') { const d = Number.isInteger(f.dec) ? f.dec : 2; change({ nf: f.nf || 'numero', dec: Math.max(0, Math.min(6, d + (act === 'dec+' ? 1 : -1))) }); return; }
            if (act === 'miles') { change({ miles: f.miles ? null : true, nf: f.nf || 'numero' }); return; }
            if (act === 'b' || act === 'i' || act === 'u' || act === 'bd' || act === 'hb') { change({ [act]: f[act] ? null : true }); return; }
            const pos = /^(h?)(va|al)-(top|middle|bottom|left|center|right)$/.exec(act);
            if (pos) { const key = `${pos[1]}${pos[2]}`; change({ [key]: f[key] === pos[3] ? null : pos[3] }); return; }
            if (act === 'wrap' || act === 'hwrap') { change({ [act]: f[act] ? null : true }); return; }
            if (act === 'fill' || act === 'ink' || act === 'hfill' || act === 'hink') change({ [act]: b.dataset.v || null });
        });
        box.addEventListener('change', (event) => {
            const el = event.target;
            if (!el.dataset || !el.dataset.fm) return;
            if (el.dataset.fm === 'nf') { const v = el.value; change({ nf: v === 'general' ? null : v, dec: v === 'general' || ['fcorta', 'flarga', 'hora', 'fraccion'].includes(v) ? null : (v === 'porcentaje' ? 0 : 2), miles: v === 'numero' ? (state.f.miles || null) : null }); return; }
            if (el.dataset.fm === 'lk-cc-c' || el.dataset.fm === 'lk-tc-c') { // «Otro color» de la clasificación o de su letra
                const k = opts.look; if (!k) return;
                const v = String(el.value || '').toLowerCase();
                if (el.dataset.fm === 'lk-cc-c') { k.color = v; opts.clsColor = v; if (k.onColor) k.onColor(v); } else { k.tc = v; if (k.onText) k.onText(v); }
                draw();
                return;
            }
            if (/-c$/.test(el.dataset.fm)) change({ [el.dataset.fm.slice(0, -2)]: el.value });
        });
        setTimeout(() => { document.addEventListener('mousedown', onOutside, true); document.addEventListener('keydown', onKey, true); }, 0);
        return { close: closeMenu };
    }
    window.FlexFormat = { NUMBER_FORMATS, NF_BY_TYPE, formatValue, cellCss, headCss, cellHtml, restyleColumn, applyHeader, openMenu, closeMenu, hasFormat, applyBorders, watchBorders };
}());
