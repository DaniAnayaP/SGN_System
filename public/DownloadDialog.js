// «Mi personalización de Descarga» (Daniel, 2026-11-28, «Sí a las recomendadas en todo», maqueta mi-personalizacion-descarga-v2): el cuadro que se abre al descargar (formato, mi personalización, lo que cada formato permite
// ajustar y «Así queda») y el administrador de mis personalizaciones (icono nuevo junto al de Descargar). Lo carga Dashboard.js cuando hace falta (attachTableDownloadButton). El servidor guarda y revisa cada personalización
// (downloadPresets.js / downloadPresetsApi.js); aquí solo se arma el cuadro y se dice a la descarga cuál aplicar: { preset: 'factory' | id } (una guardada), { p: <JSON> } (con cambios o la del registro) o {} (nada elegido: sale como siempre).
(function () {
    'use strict';
    const API = '/api/business/download-presets';
    const LAST_KEY = 'sgn_dl_last';
    // La de fábrica «Como siempre» (la misma de downloadPresets.js)
    const FACTORY = {
        v: 1, title: '', date: true, logo: true, brand: false, general: true, kpis: true, fill: '#9a3cc2', ink: '#ffffff', bold: true, filter: true, titleInk: null, bodyInk: null, zebra: null, cw: 'content', keyFill: true, freeze: true, frozenHeader: true, cband: true,
        dec: 'screen', miles: null, neg: 'normal', empty: 'dash', sep: ',', enc: 'bom', csvTitle: false, orient: 'v', paper: 'carta', foot: false, lines: [],
    };
    const FILLS = [['#9a3cc2', 'dlFillPurple'], ['#2f6fb0', 'dlFillBlue'], ['#2b8456', 'dlFillGreen'], ['#6b7280', 'dlFillGray'], [null, 'dlFillNone']];
    // los renglones alternos con nombre (tonos suaves) y la paleta tipo Excel (grises y estándar); los de la compañía los manda el servidor (brandColors)
    const ZEBRAS = [['#f2f2f2', 'dlZebraGray'], ['#f3e8f7', 'dlZebraLilac'], ['#e8f0fa', 'dlZebraBlue'], ['#e6f4ec', 'dlZebraGreen']];
    const PAL_GRAYS = ['#ffffff', '#f2f2f2', '#d9d9d9', '#bfbfbf', '#7f7f7f', '#404040', '#000000'];
    const PAL_STANDARD = ['#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0'];
    const QUICK = { fill: FILLS.map((x) => x[0]).filter(Boolean), ink: ['#ffffff', '#111111'], titleInk: ['#111111'], bodyInk: ['#111111'], zebra: ZEBRAS.map((x) => x[0]) };
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const T = (key, params) => (window.Dashboard && window.Dashboard.t ? window.Dashboard.t(`main.${key}`, params) : key);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const toast = (message, type) => { if (window.Dashboard && window.Dashboard.showToast) window.Dashboard.showToast(message, type || 'info'); };
    const full = (preset) => Object.assign(clone(FACTORY), preset || {});
    const same = (a, b) => JSON.stringify(full(a)) === JSON.stringify(full(b));
    const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

    // ---- lo que dice el servidor -----------------------------------------------------------------------------------------------------------------------------
    let cache = null; // { available, presets: [{ id, name, preset }], active: null | 'factory' | id }
    const registryCache = new Map(); // llave del registro → { preset, canEdit } | null
    async function api(method, path, body) {
        const res = await fetch(path, { method, credentials: 'include', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
        let json = null; try { json = await res.json(); } catch (e) { /* sin cuerpo */ }
        if (!res.ok) { const err = new Error((json && json.message) || 'dl'); err.code = json && json.code; throw err; }
        return json;
    }
    async function load(force) {
        if (cache && !force) return cache;
        try { cache = await api('GET', API); } catch (e) { cache = { available: false, presets: [], active: null }; }
        return cache;
    }
    async function loadRegistry(key, force) {
        if (!key) return null;
        if (registryCache.has(key) && !force) return registryCache.get(key);
        let out = null;
        try { const r = await api('GET', `/api/business/manual-registries/${encodeURIComponent(key)}/download-preset`); out = { preset: r.preset, canEdit: !!r.canEdit }; } catch (e) { out = null; }
        registryCache.set(key, out);
        return out;
    }
    const changed = () => document.dispatchEvent(new CustomEvent('download-presets:changed'));
    // Cuál tiene la persona al descargar: { kind: 'own' | 'factory' | 'registry' | 'default', id, name, preset }
    function chosenOf(state, registry) {
        if (state.active === 'factory') return { kind: 'factory', name: T('dlFactory'), preset: full(FACTORY) };
        if (Number.isInteger(state.active)) {
            const mine = state.presets.find((p) => p.id === state.active);
            if (mine) return { kind: 'own', id: mine.id, name: mine.name, preset: full(mine.preset) };
        }
        if (registry && registry.preset) return { kind: 'registry', name: T('dlFromRegistry'), preset: full(registry.preset) };
        return { kind: 'default', name: T('dlFactory'), preset: full(FACTORY) };
    }
    // El texto de la etiqueta «Descarga con: X» junto al icono
    async function pillText(registryKey) {
        const state = await load();
        if (!state.available) return '';
        const reg = await loadRegistry(registryKey);
        return T('dlPill', { name: chosenOf(state, reg).name });
    }

    // ---- lo que cada formato deja ajustar (según la tabla que baja) ----------------------------------------------------------------------------------------------
    // kind: 'flex' (registro de tabla libre), 'fixed' (registro de siempre), 'analysis' (Excel de Análisis) o 'generic' (el Excel y el PDF de las demás pantallas: celdas de texto).
    function allowed(field, format, kind) {
        const numeric = kind === 'flex' || kind === 'fixed' || kind === 'analysis';
        switch (field) {
            case 'title': return true;
            case 'brand': return format === 'xlsx' || format === 'pdf'; // el logo de la compañía: en todo Excel (también el que se escribe por tramos: Análisis y Registros) y en el PDF
            case 'lines': return format === 'xlsx' || format === 'pdf';
            case 'date': case 'general': case 'kpis': case 'keyFill': case 'freeze': return format === 'xlsx' && kind === 'flex';
            case 'fill': case 'ink': case 'bold': return format === 'xlsx' || format === 'pdf';
            case 'titleInk': case 'bodyInk': case 'zebra': return format === 'xlsx' || format === 'pdf'; // colores: el Excel y el PDF
            case 'cw': return format === 'xlsx'; // ancho de columnas: solo el Excel
            case 'filter': case 'frozenHeader': return format === 'xlsx';
            case 'cband': return format === 'xlsx' && (kind === 'analysis' || kind === 'flex'); // la franja de clasificación: el Excel de Análisis y el de las tablas libres de Registros
            case 'dec': return (format === 'xlsx' && numeric) || (format === 'csv' && (kind === 'flex' || kind === 'fixed'));
            case 'miles': case 'neg': return format === 'xlsx' && numeric;
            case 'empty': return (format === 'xlsx' && (kind === 'analysis' || kind === 'flex' || kind === 'fixed')) || (format === 'csv' && (kind === 'flex' || kind === 'fixed')); // las celdas sin dato (guion, vacía o cero): el Excel de Análisis y el Excel y CSV de Registros, que es donde la pantalla las pinta con «—»
            case 'sep': case 'enc': case 'csvTitle': return format === 'csv';
            case 'orient': case 'paper': case 'foot': return format === 'pdf';
            default: return false;
        }
    }
    const SECTIONS = [
        { id: 't', name: 'dlSecTitle', fields: ['title', 'titleInk', 'date', 'general', 'kpis'] },
        { id: 'h', name: 'dlSecHeader', fields: ['fill', 'ink', 'bold', 'filter', 'cband'] },
        { id: 'd', name: 'dlSecBody', fields: ['bodyInk', 'zebra'] },
        { id: 'c', name: 'dlSecColumns', fields: ['cw', 'keyFill', 'freeze', 'frozenHeader'] },
        { id: 'l', name: 'dlSecLines', fields: ['lines'] },
        { id: 'n', name: 'dlSecNumbers', fields: ['dec', 'miles', 'neg', 'empty'] },
        { id: 'a', name: 'dlSecFile', fields: ['sep', 'enc', 'csvTitle'] },
        { id: 'p', name: 'dlSecSheet', fields: ['orient', 'paper', 'foot'] },
    ];

    // ---- Líneas (bordes): los patrones del menú de Bordes de Excel, los estilos y los colores ------------------------------------------------------------------------------------------------
    const PATS = ['inferior', 'superior', 'izq', 'der', 'sin', 'todos', 'externos', 'ext_grueso', 'doble_inf', 'inf_grueso', 'sup_inf', 'sup_inf_grueso', 'sup_inf_doble'];
    const FORCED = { ext_grueso: 'gruesa', inf_grueso: 'gruesa', sup_inf_grueso: 'gruesa', doble_inf: 'doble', sup_inf_doble: 'doble' };
    const STYLES = ['fina', 'media', 'gruesa', 'punteada', 'doble'];
    const CSS_LINE = { fina: '1px solid', media: '2px solid', gruesa: '3px solid', punteada: '1px dotted', doble: '3px double' };
    const LCOL = { gris: '#6b7280', negro: '#111111', morado: '#9a3cc2', azul: '#2f6fb0', rojo: '#c00000' };
    const BIG = 16384; // «hasta la última columna»: el servidor lo recorta a las columnas que se bajan
    function patIcon(p) {
        const grid = '<path d="M2 2h12M2 8h12M2 14h12M2 2v12M8 2v12M14 2v12" stroke-dasharray="1 1.6" stroke-width=".9" opacity=".45"/>';
        const seg = { inferior: 'M2 14h12', superior: 'M2 2h12', izq: 'M2 2v12', der: 'M14 2v12', sin: '', todos: 'M2 2h12M2 8h12M2 14h12M2 2v12M8 2v12M14 2v12', externos: 'M2 2h12v12H2z', ext_grueso: 'M2 2h12v12H2z', doble_inf: 'M2 13h12M2 15h12', inf_grueso: 'M2 14h12', sup_inf: 'M2 2h12M2 14h12', sup_inf_grueso: 'M2 2h12M2 14h12', sup_inf_doble: 'M2 1h12M2 3h12M2 13h12M2 15h12' }[p];
        const w = /grueso/.test(p) ? 3 : 1.6;
        return `<svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="square" aria-hidden="true">${grid}${seg ? `<path d="${seg}" stroke-width="${w}"/>` : '<path d="M3 3l10 10M13 3L3 13" stroke-width="1.2" opacity=".5"/>'}</svg>`;
    }

    // ---- «Así queda»: la vista previa con los primeros renglones de la tabla --------------------------------------------------------------------------------------
    function numberOf(text) { const t = String(text == null ? '' : text).trim().replace(/,/g, ''); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; }
    function numberView(text, P) {
        const n = numberOf(text);
        if (n === null) return { text: String(text == null ? '' : text), neg: false };
        const original = String(text).trim();
        const decOriginal = (original.split('.')[1] || '').length;
        const dec = P.dec === 'screen' ? decOriginal : P.dec;
        let body = Math.abs(n).toFixed(dec);
        if (P.miles === true || (P.miles === null && original.includes(','))) { const [whole, frac] = body.split('.'); body = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac !== undefined ? `.${frac}` : ''); }
        const negative = n < 0;
        if (negative && P.neg === 'par') return { text: `(${body})`, neg: false };
        return { text: (negative ? '-' : '') + body, neg: negative && P.neg === 'rojo' };
    }
    // ui: { consecutive (columnas seguidas: así las posiciones de las celdas marcadas son las de la tabla), picking (se marcan celdas aquí), sel(r, c) }
    function previewHtml(P, format, kind, snap, ui) {
        ui = ui || {};
        // hasta 5 columnas: las primeras y, si la tabla trae columnas de números más allá, las dos primeras de ellas (para que los decimales se vean)
        const numIdx = snap.columns.map((c, i) => (c.num ? i : -1)).filter((i) => i >= 0);
        let idx = snap.columns.map((c, i) => i).slice(0, 5);
        if (!ui.consecutive && numIdx.length && !idx.some((i) => numIdx.includes(i))) idx = [...idx.slice(0, 3), ...numIdx.slice(0, 2)];
        const cols = idx.map((i) => snap.columns[i]);
        const rows = snap.rows.slice(0, 4).map((r) => idx.map((i) => r[i]));
        const title = P.title || '';
        // ancho de columnas del Excel: «al encabezado» y «lo más angosto» recortan lo que no cabe (como en el archivo)
        const narrow = format === 'xlsx' && (P.cw === 'header' || P.cw === 'min');
        const cwStyle = (k) => (!narrow ? '' : `max-width:${P.cw === 'min' ? 6 : String(cols[k].label).length + 3}ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`);
        if (format === 'csv') {
            const sep = P.sep === '\t' ? '→' : P.sep;
            const line = (cells) => cells.map((c) => esc(String(c).includes(P.sep) ? `"${c}"` : c)).join(`<i>${esc(sep)}</i>`);
            const lines = [];
            if (P.csvTitle) lines.push(esc(title || snap.title || ''));
            lines.push(line(cols.map((c) => c.label)));
            rows.slice(0, 3).forEach((r) => lines.push(line(r.slice(0, cols.length))));
            return `<pre class="dl-csv">${lines.join('\n')}</pre><span class="dl-chip">${esc(P.enc === 'bom' ? T('dlEncBom') : T('dlEncPlain'))}</span>`;
        }
        // las líneas (bordes) de la personalización, sobre la misma cuadrícula que usa el servidor (renglón 0 = encabezado)
        const lib = window.DownloadLines;
        const grid = lib && (format === 'xlsx' || format === 'pdf') && P.lines && P.lines.length ? lib.createGrid(P.lines.map((l) => Object.assign({}, l, { co: LCOL[l.co] || l.co })), { rows: rows.length, cols: snap.columns.length, colIndex: (name) => snap.columns.findIndex((c) => fold(c.label) === fold(name)) }) : null;
        const edgeCss = (r, k) => { if (!grid) return ''; const e = grid.cell(r, idx[k]); let o = ''; ['top', 'right', 'bottom', 'left'].forEach((s) => { if (e[s]) o += `border-${s}:${CSS_LINE[e[s].st]} ${e[s].co};`; }); return o; };
        const selCls = (r, k) => (ui.sel && ui.sel(r, idx[k], rows.length) ? 'dl-sel' : '');
        const head = cols.map((c, i) => `<th data-r="0" data-c="${idx[i]}" class="${selCls(0, i)}" style="${P.fill ? `background:${P.fill};` : ''}color:${P.ink};font-weight:${P.bold ? 700 : 400};${cwStyle(i)}${edgeCss(0, i)}">${esc(c.label)}${format === 'xlsx' && P.filter ? '<b>▾</b>' : ''}</th>`).join('');
        const body = rows.map((r, ri) => `<tr>${cols.map((c, i) => { const shown = ((kind === 'analysis' && format === 'xlsx') || ((kind === 'flex' || kind === 'fixed') && (format === 'xlsx' || format === 'csv'))) && (r[i] === '—' || r[i] === '') ? (P.empty === 'blank' ? '' : (P.empty === 'zero' ? (cols[i].num ? '0' : '') : '—')) : r[i]; const v = cols[i].num ? numberView(shown, P) : { text: String(shown == null ? '' : shown), neg: false }; const cls = [format === 'xlsx' && kind === 'flex' && P.keyFill && i === 0 ? 'dl-key' : '', selCls(ri + 1, i)].filter(Boolean).join(' '); return `<td data-r="${ri + 1}" data-c="${idx[i]}"${cls ? ` class="${cls}"` : ''} style="${v.neg ? 'color:#c00000;' : (P.bodyInk ? `color:${P.bodyInk};` : '')}${P.zebra && ri % 2 === 1 ? `background:${P.zebra};` : ''}${cwStyle(i)}${edgeCss(ri + 1, i)}">${esc(v.text)}</td>`; }).join('')}</tr>`).join('');
        const titleRow = title ? `<tr><td class="dl-ttl" colspan="${cols.length || 1}"${P.titleInk ? ` style="color:${P.titleInk}"` : ''}>${esc(title)}</td></tr>` : '';
        if (format === 'pdf') {
            const ratio = P.orient === 'h' ? 'landscape' : 'portrait';
            const paper = { carta: T('dlPaperLetter'), a4: 'A4', legal: T('dlPaperLegal') }[P.paper] || '';
            const foot = P.foot ? `<div class="dl-foot"><span>${esc(new Date().toISOString().slice(0, 10))}</span><span>1 / 1</span></div>` : '';
            return `<div class="dl-page ${ratio}">${title ? `<div class="dl-pt"${P.titleInk ? ` style="color:${P.titleInk}"` : ''}>${esc(title)}</div>` : ''}<table class="dl-xl${ui.picking ? ' dl-pick' : ''}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${foot}</div><span class="dl-chip">${esc(paper)} · ${esc(P.orient === 'h' ? T('dlOrientH') : T('dlOrientV'))}</span>`;
        }
        const cover = kind === 'flex' ? `<div class="dl-cover">${[[P.date, 'dlDate'], [P.general, 'dlGeneral'], [P.kpis, 'dlKpis']].filter((x) => x[0]).map((x) => `<span class="dl-chip">${esc(T(x[1]))}</span>`).join('')}</div>` : '';
        return `<div class="dl-scr"><table class="dl-xl${ui.picking ? ' dl-pick' : ''}${narrow ? ' dl-narrow' : ''}"><thead>${titleRow}<tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${cover}`;
    }

    // ---- el cuadro de Descargar -------------------------------------------------------------------------------------------------------------------------------------
    // opts: { format, kind | kindOf(format), registryKey, snapshot: { columns: [{label}], rows: [[texto]] }, title, onDownload({ format, preset, param }) }
    async function open(opts) {
        const state = await load();
        if (!state.available) { opts.onDownload({ format: opts.format, preset: null, param: {} }); return; }
        const reg = await loadRegistry(opts.registryKey);
        const snap = Object.assign({ columns: [], rows: [] }, opts.snapshot || {}, { title: opts.title || '' });
        let format = opts.format || 'xlsx';
        const kindFor = (f) => (opts.kindOf ? opts.kindOf(f) : opts.kind) || 'generic';
        let kind = kindFor(format);
        // Excel de un Análisis (maqueta «Descargar» de Cargas Manuales): cómo bajan las columnas formuladas (ƒ) —fórmulas vivas de Excel o solo valores— y si lleva la hoja «Referencia». Lo elegido se recuerda en este navegador y no es parte de «mi personalización».
        const X = opts.extras && typeof opts.extras === 'object' ? { formulas: opts.extras.value && opts.extras.value.formulas === 'values' ? 'values' : 'live', reference: !opts.extras.value || opts.extras.value.reference !== false } : null;
        const initial = chosenOf(state, reg);
        let sel = initial.kind === 'own' ? `own:${initial.id}` : initial.kind === 'factory' ? 'factory' : initial.kind === 'registry' ? 'registry' : 'default';
        let P = clone(initial.preset);
        let base = clone(initial.preset); // con lo que se compara para saber si hay cambios
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `<div class="modal-panel dl-dialog" role="dialog" aria-modal="true" aria-labelledby="dl-title" style="max-width: 62rem;">
            <div class="dl-head"><h3 id="dl-title">${esc(T('dlDialogTitle'))}</h3><div class="dl-fmts" role="tablist" aria-label="${esc(T('dlDialogTitle'))}">
                ${['xlsx', 'csv', 'pdf'].map((f) => `<button type="button" role="tab" data-f="${f}" data-help-key="tabla_dl_fmtTab" aria-selected="false">${esc(T(`dlFmt_${f}`))}</button>`).join('')}</div>
                <button type="button" class="dl-x" data-act="close" data-help-key="tabla_dl_close" aria-label="${esc(T('dlClose'))}">×</button></div>
            <div class="dl-body"><div class="dl-left"><div class="dl-mine"><label for="dl-pre">${esc(T('dlMine'))}</label><select id="dl-pre" class="dl-field" data-help-key="tabla_dl_pre"></select><span class="dl-mod" id="dl-mod" data-help-key="tabla_dl_mod" hidden>${esc(T('dlChanged'))}</span></div><div class="dl-xf" id="dl-xf" data-help-key="tabla_dl_xf" hidden></div><div id="dl-secs"></div></div>
            <div class="dl-right"><span class="dl-tag">${esc(T('dlPreview'))}</span><div id="dl-prev" data-help-key="tabla_dl_prev" aria-label="${esc(T('dlPreview'))}"></div></div></div>
            <div class="dl-foot-bar"><button type="button" class="btn dl-go" data-act="go" data-help-key="tabla_dl_go">${esc(T('dlGo'))}</button>
                <button type="button" class="btn btn-secondary dl-btn" data-act="save" data-help-key="tabla_dl_save">${esc(T('dlSaveAs'))}</button>
                <span class="dl-saverow" id="dl-saverow" hidden><input class="dl-field" id="dl-name" data-help-key="tabla_dl_name" type="text" maxlength="60" placeholder="${esc(T('dlSaveName'))}" aria-label="${esc(T('dlSaveName'))}"><button type="button" class="btn" id="dl-saveok" data-act="saveok" data-help-key="tabla_dl_saveok">${esc(T('dlSave'))}</button></span>
                ${reg && reg.canEdit ? `<button type="button" class="btn btn-secondary dl-btn" data-act="regsave" data-help-key="tabla_dl_regsave">${esc(T('dlSaveRegistry'))}</button>` : ''}
                <span class="dl-msg" id="dl-msg" role="status"></span></div></div>`;
        document.body.appendChild(overlay);
        const $ = (sel2) => overlay.querySelector(sel2);
        const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); };
        const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (palette.el) closePal(); else close(); } };
        document.addEventListener('keydown', onKey, true);
        overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
        const say = (m, bad) => { const el = $('#dl-msg'); el.textContent = m || ''; el.classList.toggle('bad', !!bad); };

        const drawSelect = () => {
            const rows = [];
            rows.push(['factory', T('dlFactory')]);
            if (reg && reg.preset) rows.push(['registry', T('dlFromRegistry')]);
            state.presets.forEach((p) => rows.push([`own:${p.id}`, p.name + (state.active === p.id ? ` (${T('dlUsing')})` : '')]));
            const sel2 = $('#dl-pre');
            sel2.innerHTML = rows.map(([v, label]) => `<option value="${esc(v)}">${esc(label)}</option>`).join('');
            sel2.value = sel === 'default' ? (reg && reg.preset ? 'registry' : 'factory') : sel;
        };
        const field = (id, label, inner) => `<div class="dl-row" data-f="${id}"><span class="dl-l">${esc(label)}</span><div class="dl-c">${inner}</div></div>`;
        const seg = (key, opts2) => `<span class="dl-seg" role="group">${opts2.map(([v, label, extra]) => `<button type="button" data-k="${key}" data-help-key="tabla_dl_${key}" data-v="${esc(JSON.stringify(v))}" aria-pressed="${JSON.stringify(P[key]) === JSON.stringify(v)}"${extra ? ` style="${extra}"` : ''}>${esc(label)}</button>`).join('')}</span>`;
        const chk = (key, label) => `<label class="dl-chk" data-help-key="tabla_dl_chk_${key}"><input type="checkbox" data-k="${key}" ${P[key] ? 'checked' : ''}><span>${esc(label)}</span></label>`;
        // ---- la paleta de colores tipo Excel ----
        const palette = { el: null, key: null };
        const hexOf = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : '');
        const isCustom = (key) => !!hexOf(P[key]) && !(QUICK[key] || []).includes(hexOf(P[key]));
        const PAL_NONE = { fill: 'none', zebra: 'none', titleInk: 'auto', bodyInk: 'auto', ink: '' }; // qué botón de «sin color» lleva cada una
        const palBtn = (key) => `<button type="button" class="dl-pal-btn${isCustom(key) ? ' is-on' : ''}" data-pal="${key}" data-help-key="tabla_dl_pal" aria-haspopup="true" aria-label="${esc(T('dlPalMore'))}" title="${esc(T('dlPalMore'))}"${isCustom(key) ? ` style="background:${esc(P[key])}"` : ''}></button>`;
        const closePal = () => { if (palette.el) { palette.el.remove(); palette.el = null; palette.key = null; } };
        const openPal = (btn) => {
            closePal();
            const key = btn.dataset.pal;
            const dot = (hex) => `<button type="button" class="dl-pal-dot" data-pal-pick="${hex}" style="background:${hex}" aria-label="${hex}" aria-pressed="${hexOf(P[key]) === hex}"></button>`;
            const brand = ((state && state.brandColors) || []).map(hexOf).filter(Boolean);
            const none = PAL_NONE[key];
            const el = document.createElement('div');
            el.className = 'dl-pal';
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-label', T('dlPalTitle'));
            el.setAttribute('data-help-key', 'tabla_dl_pal');
            el.innerHTML = `${brand.length ? `<div class="dl-pal-sec">${esc(T('dlPalCompany'))}</div><div class="dl-pal-row">${brand.map(dot).join('')}</div>` : ''}
                <div class="dl-pal-sec">${esc(T('dlPalGray'))}</div><div class="dl-pal-row">${PAL_GRAYS.map(dot).join('')}</div>
                <div class="dl-pal-sec">${esc(T('dlPalStd'))}</div><div class="dl-pal-row">${PAL_STANDARD.map(dot).join('')}</div>
                <div class="dl-pal-foot">${none ? `<button type="button" class="dl-pal-none" data-pal-pick="" aria-pressed="${!hexOf(P[key])}">${esc(T(none === 'none' ? 'dlPalNone' : 'dlPalAuto'))}</button>` : ''}<label class="reg-fm-custom dl-pal-custom${isCustom(key) ? ' is-on' : ''}" title="${esc(T('dlPalOther'))}"${isCustom(key) ? ` style="background:${esc(P[key])}"` : ''}><input type="color" data-pal-color value="${hexOf(P[key]) || '#d96ecf'}" aria-label="${esc(T('dlPalOther'))}"></label><span class="dl-pal-other">${esc(T('dlPalOther'))}</span></div>`;
            const panel = overlay.querySelector('.dl-dialog');
            panel.appendChild(el);
            const pr = panel.getBoundingClientRect();
            const br = btn.getBoundingClientRect();
            el.style.left = `${Math.max(8, Math.min(br.left - pr.left - 8, pr.width - el.offsetWidth - 8))}px`;
            el.style.top = `${br.bottom - pr.top + panel.scrollTop + 6}px`;
            palette.el = el;
            palette.key = key;
        };
        const FIELD_HTML = {
            title: () => field('title', T('dlTitle'), `<input class="dl-field dl-wide" data-k="title" data-help-key="tabla_dl_title" type="text" maxlength="120" value="${esc(P.title)}" placeholder="${esc(T('dlTitlePh'))}" aria-label="${esc(T('dlTitle'))}">`),
            date: () => '', general: () => '', kpis: () => '',
            fill: () => field('fill', T('dlFill'), seg('fill', FILLS.map(([hex, key]) => [hex, T(key), hex ? `--sw:${hex}` : ''])) + palBtn('fill')),
            ink: () => field('ink', T('dlInk'), seg('ink', [['#ffffff', T('dlInkWhite')], ['#111111', T('dlInkBlack')]]) + palBtn('ink')),
            titleInk: () => field('titleInk', T('dlTitleInk'), seg('titleInk', [[null, T('dlAuto')], ['#111111', T('dlInkBlack')]]) + palBtn('titleInk')),
            bodyInk: () => field('bodyInk', T('dlBodyInk'), seg('bodyInk', [[null, T('dlAuto')], ['#111111', T('dlInkBlack')]]) + palBtn('bodyInk')),
            zebra: () => field('zebra', T('dlZebra'), seg('zebra', [[null, T('dlZebraNone')], ...ZEBRAS.map(([hex, key]) => [hex, T(key), `--sw:${hex}`])]) + palBtn('zebra')),
            cw: () => field('cw', T('dlCw'), seg('cw', [['content', T('dlCwContent')], ['header', T('dlCwHeader')], ['min', T('dlCwMin')]])),
            bold: () => '', filter: () => '', cband: () => '', keyFill: () => '', freeze: () => '', frozenHeader: () => '',
            dec: () => field('dec', T('dlDec'), seg('dec', [['screen', T('dlDecScreen')], [0, '0'], [1, '1'], [2, '2']])),
            miles: () => field('miles', T('dlMiles'), seg('miles', [[null, T('dlMilesAuto')], [true, T('dlMilesYes')], [false, T('dlMilesNo')]])),
            neg: () => field('neg', T('dlNeg'), seg('neg', [['normal', T('dlNegNormal')], ['rojo', T('dlNegRed')], ['par', T('dlNegPar')]])),
            empty: () => field('empty', T('dlEmpty'), seg('empty', [['dash', T('dlEmptyDash')], ['blank', T('dlEmptyBlank')], ['zero', T('dlEmptyZero')]])),
            sep: () => field('sep', T('dlSep'), seg('sep', [[',', T('dlSepComma')], [';', T('dlSepSemi')], ['\t', T('dlSepTab')], ['|', T('dlSepPipe')]])),
            enc: () => field('enc', T('dlEnc'), seg('enc', [['bom', T('dlEncBom')], ['plain', T('dlEncPlain')]])),
            csvTitle: () => '',
            orient: () => field('orient', T('dlOrient'), seg('orient', [['v', T('dlOrientV')], ['h', T('dlOrientH')]])),
            paper: () => field('paper', T('dlPaper'), seg('paper', [['carta', T('dlPaperLetter')], ['a4', 'A4'], ['legal', T('dlPaperLegal')]])),
            foot: () => '',
        };
        // los casilleros van juntos en una sola fila por sección
        const CHECKS = { t: [['brand', 'dlBrand'], ['date', 'dlDate'], ['general', 'dlGeneral'], ['kpis', 'dlKpis']], h: [['bold', 'dlBold'], ['filter', 'dlFilter'], ['cband', 'dlClassBand']], c: [['keyFill', 'dlKeyFill'], ['freeze', 'dlFreeze'], ['frozenHeader', 'dlFrozenHeader']], a: [['csvTitle', 'dlCsvTitle']], p: [['foot', 'dlFoot']] };
        let openSec = 'h';
        // Líneas: lo que la persona va armando (dónde, patrón, estilo y color); las capas ya aplicadas viven en P.lines
        const L = { scope: 'all', cols: {}, rect: null, anchor: null, pat: 'todos', st: 'fina', co: 'negro', more: false, mt: { t: true, b: true, l: true, r: true, ih: false, iv: false } };
        const inSel = (r, c, lastRow) => {
            if (L.scope === 'col') return !!L.cols[c];
            if (L.scope === 'cell' && L.rect) { const x = L.rect; if (x.last) return lastRow > 0 && r === lastRow && c >= x.c1 && c <= x.c2; return r >= x.r1 && (x.r2 === null || r <= x.r2) && c >= x.c1 && c <= x.c2; }
            return false;
        };
        const layerName = (l) => {
            const w = l.where || {};
            const where = w.scope === 'all' ? T('dlLnAll') : w.scope === 'col' ? T('dlLnLayerCol', { name: w.col }) : T('dlLnLayerCells', { rows: w.last ? T('dlLnLastRow') : w.r1 === w.r2 ? (w.r1 === 0 ? T('dlLnHeader') : w.r1) : `${w.r1 === 0 ? T('dlLnHeader') : w.r1}–${w.r2 === null ? '…' : w.r2}`, cols: w.c1 === w.c2 ? w.c1 + 1 : `${w.c1 + 1}–${w.c2 >= BIG ? '…' : w.c2 + 1}` });
            const pat = l.pat === 'custom' ? T('dlLnMore') : T(`dlPat_${l.pat}`);
            return `${where} · ${pat}${l.pat === 'sin' ? '' : ` · ${T(`dlSt_${FORCED[l.pat] || l.st}`).toLowerCase()} ${T(`dlCo_${typeof l.co === 'string' && LCOL[l.co] ? l.co : Object.keys(LCOL).find((k) => LCOL[k] === l.co) || 'negro'}`).toLowerCase()}`}`;
        };
        const buildLines = (box) => {
            const chip = (ln, label, on, extra) => `<button type="button" class="dl-ch" data-ln="${ln}" data-help-key="tabla_dl_ln_${ln}" aria-pressed="${!!on}"${extra ? ` data-v="${esc(extra)}"` : ''}>${esc(label)}</button>`;
            const dot = (ln, label, on, hex, extra) => `<button type="button" class="dl-ch" data-ln="${ln}" data-help-key="tabla_dl_ln_${ln}" aria-pressed="${!!on}" data-v="${esc(extra)}"><i class="dl-dot" style="background:${hex}"></i>${esc(label)}</button>`;
            const row = (label, inner) => `<div class="dl-row"><span class="dl-l">${esc(label)}</span><div class="dl-c">${inner}</div></div>`;
            let h = row(T('dlLnWhere'), ['all', 'col', 'cell'].map((s) => chip('scope', T(`dlLn_${s}`), L.scope === s, s)).join(''));
            if (L.scope === 'col') h += row(T('dlLnCols'), snap.columns.slice(0, 40).map((c, i) => chip('col', c.label, !!L.cols[i], String(i))).join(''));
            if (L.scope === 'cell') h += row(T('dlLnMark'), [['dlLnHeader', 0, 0, 0, BIG], ['dlLnData', 1, null, 0, BIG], ['dlLnLastRow', 0, 0, 0, BIG, true], ['dlLnFirstCol', 0, null, 0, 0]].map(([k, r1, r2, c1, c2, last]) => chip('quick', T(k), false, JSON.stringify({ r1, r2, c1, c2, ...(last ? { last: true } : {}) }))).join(''));
            h += `<div class="dl-bgrid" role="group" aria-label="${esc(T('dlLnPatterns'))}">${PATS.map((p) => `<button type="button" class="dl-bpat" data-ln="pat" data-help-key="tabla_dl_ln_pat" data-v="${p}" aria-pressed="${!L.more && L.pat === p}">${patIcon(p)}<span>${esc(T(`dlPat_${p}`))}</span></button>`).join('')}</div>`;
            const forced = !L.more && FORCED[L.pat];
            h += row(T('dlLnStyle'), STYLES.map((s) => chip('st', T(`dlSt_${s}`), (forced || L.st) === s, s)).join(''));
            h += row(T('dlLnColor'), Object.keys(LCOL).map((k) => dot('co', T(`dlCo_${k}`), L.co === k, LCOL[k], k)).join(''));
            h += row('', chip('more', T('dlLnMore'), L.more, ''));
            if (L.more) h += `<div class="dl-more">${[['t', 'dlLnTop'], ['b', 'dlLnBottom'], ['l', 'dlLnLeft'], ['r', 'dlLnRight'], ['ih', 'dlLnInnerH'], ['iv', 'dlLnInnerV']].map(([k, label]) => chip('mt', T(label), L.mt[k], k)).join('')}</div>`;
            h += row('', `<button type="button" class="btn dl-apply" data-ln="apply" data-help-key="tabla_dl_ln_apply">${esc(T('dlLnApply'))}</button>${P.lines.length ? `<button type="button" class="btn btn-secondary" data-ln="clear" data-help-key="tabla_dl_ln_clear">${esc(T('dlLnClear'))}</button>` : ''}`);
            h += P.lines.map((l, i) => `<div class="dl-layer"><span>${esc(layerName(l))}</span><button type="button" data-ln="del" data-help-key="tabla_dl_ln_del" data-v="${i}" aria-label="${esc(T('dlLnRemove'))}">✕</button></div>`).join('');
            box.innerHTML = h;
        };
        const redrawLines = () => { const box = overlay.querySelector('.dl-lines'); if (box) buildLines(box); drawPreview(); };
        const linesClick = (b) => {
            const k = b.dataset.ln; const v = b.dataset.v;
            if (k === 'scope') { L.scope = v; L.rect = null; L.anchor = null; }
            else if (k === 'col') L.cols[Number(v)] = !L.cols[Number(v)];
            else if (k === 'quick') L.rect = JSON.parse(v);
            else if (k === 'pat') { L.pat = v; L.more = false; }
            else if (k === 'st') L.st = v;
            else if (k === 'co') L.co = v;
            else if (k === 'more') L.more = !L.more;
            else if (k === 'mt') L.mt[v] = !L.mt[v];
            else if (k === 'del') P.lines.splice(Number(v), 1);
            else if (k === 'clear') P.lines = [];
            else if (k === 'apply') {
                const wheres = [];
                if (L.scope === 'all') wheres.push({ scope: 'all' });
                else if (L.scope === 'col') Object.keys(L.cols).filter((i) => L.cols[i]).forEach((i) => { if (snap.columns[i]) wheres.push({ scope: 'col', col: snap.columns[i].label }); });
                else if (L.rect) wheres.push({ scope: 'cells', r1: L.rect.r1, c1: L.rect.c1, r2: L.rect.r2, c2: L.rect.c2, ...(L.rect.last ? { last: true } : {}) });
                if (!wheres.length) { say(T(L.scope === 'col' ? 'dlLnPickCols' : 'dlLnPickCells'), true); return; }
                wheres.forEach((w) => P.lines.push({ where: w, pat: L.more ? 'custom' : L.pat, mt: L.more ? clone(L.mt) : null, st: L.st, co: L.co, label: '' }));
                L.rect = null; L.anchor = null; L.cols = {}; say('');
            }
            redrawLines();
        };
        const drawSections = () => {
            const box = $('#dl-secs');
            box.innerHTML = '';
            SECTIONS.forEach((s) => {
                const fields = s.fields.filter((f) => allowed(f, format, kind));
                if (!fields.length) return;
                const d = document.createElement('details');
                d.dataset.id = s.id;
                d.open = s.id === openSec;
                if (s.id === 'l') {
                    d.innerHTML = `<summary data-help-key="downloadLines"><b>${esc(T(s.name))}</b></summary><div class="dl-fields dl-lines"></div>`;
                    d.addEventListener('toggle', () => { if (d.open) { openSec = s.id; drawPreview(); } });
                    box.appendChild(d);
                    buildLines(d.querySelector('.dl-lines'));
                    return;
                }
                const rowsHtml = fields.map((f) => FIELD_HTML[f]()).join('');
                const checks = (CHECKS[s.id] || []).filter(([f]) => allowed(f, format, kind));
                d.innerHTML = `<summary data-help-key="tabla_dl_section"><b>${esc(T(s.name))}</b></summary><div class="dl-fields">${rowsHtml}${checks.length ? field(`${s.id}-chk`, T('dlOptions'), `<span class="dl-checks">${checks.map(([f, label]) => chk(f, T(label))).join('')}</span>`) : ''}</div>`;
                d.addEventListener('toggle', () => { if (d.open) { openSec = s.id; drawPreview(); } });
                box.appendChild(d);
            });
        };
        const dirty = () => !same(P, base);
        const drawPreview = () => {
            const working = openSec === 'l' && allowed('lines', format, kind);
            $('#dl-prev').innerHTML = previewHtml(P, format, kind, snap, { consecutive: working, picking: working && L.scope !== 'all', sel: working ? inSel : null });
            $('#dl-mod').hidden = !dirty();
        };
        const drawTabs = () => overlay.querySelectorAll('.dl-fmts [data-f]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.f === format)));
        const drawExtras = () => {
            const box = $('#dl-xf');
            const on = !!(X && kind === 'analysis' && format === 'xlsx');
            box.hidden = !on;
            if (!on) { box.innerHTML = ''; return; }
            const formulasRow = opts.extras.hasFormulas ? field('xf-f', T('dlXlsxFormulas'), `<span class="dl-seg" role="group">${[['live', 'dlXlsxLive'], ['values', 'dlXlsxValues']].map(([v, k]) => `<button type="button" data-xf="formulas" data-v="${v}" data-help-key="tabla_dl_xfFormulas" aria-pressed="${X.formulas === v}">${esc(T(k))}</button>`).join('')}</span>`) : '';
            box.innerHTML = `<div class="dl-xf-t">${esc(T('dlXlsxTitle'))}</div>${formulasRow}${field('xf-r', T('dlXlsxSheets'), `<label class="dl-chk" data-help-key="tabla_dl_xfRef"><input type="checkbox" data-xf="reference" ${X.reference ? 'checked' : ''}><span>${esc(T('dlXlsxReference'))}</span></label>`)}${opts.extras.hasFormulas ? `<p class="dl-xf-hint">${esc(T('dlXlsxHint'))}</p>` : ''}`;
        };
        const redraw = () => { closePal(); drawTabs(); drawSelect(); drawExtras(); drawSections(); drawPreview(); };
        const loadSel = (value) => {
            sel = value;
            if (value === 'factory') P = full(FACTORY);
            else if (value === 'registry') P = full(reg && reg.preset);
            else { const p = state.presets.find((x) => `own:${x.id}` === value); P = full(p && p.preset); }
            base = clone(P);
        };
        overlay.addEventListener('change', (e) => {
            const el = e.target;
            if (el.matches && el.matches('input[data-pal-color]')) { P[palette.key] = el.value; closePal(); drawSections(); drawPreview(); return; } // «Otro color»: al soltar el color queda
            if (el.id === 'dl-pre') { loadSel(el.value); drawSections(); drawPreview(); say(''); return; }
            if (el.matches && el.matches('input[type=checkbox][data-xf]') && X) { X[el.dataset.xf] = el.checked; return; }
            if (el.matches && el.matches('input[type=checkbox][data-k]')) { P[el.dataset.k] = el.checked; drawPreview(); }
        });
        overlay.addEventListener('input', (e) => {
            const el = e.target;
            if (el.matches && el.matches('input[data-pal-color]')) { P[palette.key] = el.value; drawPreview(); return; } // mientras se arrastra el color se ve en «Así queda»
            if (el.matches && el.matches('input[type=text][data-k]')) { P[el.dataset.k] = el.value; drawPreview(); }
            if (el.id === 'dl-name') { const taken = state.presets.some((p) => fold(p.name) === fold(el.value)); $('#dl-saveok').textContent = taken ? T('dlReplace') : T('dlSave'); }
        });
        // lo que se manda a la descarga: una guardada por su id, «Como siempre», o la personalización completa cuando tiene cambios (o es la del registro y la persona no eligió otra)
        const paramOf = () => {
            if (dirty()) return { p: JSON.stringify(P) };
            if (sel.startsWith('own:')) return { preset: Number(sel.slice(4)) };
            if (sel === 'factory') return state.active === null && !(reg && reg.preset) ? {} : { preset: 'factory' };
            if (sel === 'registry') return state.active === null ? {} : { p: JSON.stringify(P) };
            return {};
        };
        const remember = () => { try { localStorage.setItem(LAST_KEY, JSON.stringify(P)); } catch (e) { /* sin almacenamiento */ } };
        overlay.addEventListener('click', async (e) => {
            const palOpen = e.target.closest('[data-pal]');
            if (palOpen) { if (palette.el && palette.key === palOpen.dataset.pal) closePal(); else openPal(palOpen); return; }
            const palPick = e.target.closest('[data-pal-pick]');
            if (palPick) { P[palette.key] = palPick.dataset.palPick || null; closePal(); drawSections(); drawPreview(); return; }
            if (palette.el && !e.target.closest('.dl-pal')) closePal(); // un clic en otro lado cierra la paleta
            const ln = e.target.closest('[data-ln]');
            if (ln) { linesClick(ln); return; }
            // marcar en «Así queda»: una columna (tocando su encabezado) o un grupo de celdas (una y luego otra, como en Excel)
            const cellEl = e.target.closest('#dl-prev [data-r]');
            if (cellEl && openSec === 'l' && L.scope !== 'all') {
                const r = Number(cellEl.dataset.r); const c = Number(cellEl.dataset.c);
                if (L.scope === 'col') L.cols[c] = !L.cols[c];
                else if (!L.anchor) { L.anchor = { r, c }; L.rect = { r1: r, c1: c, r2: r, c2: c }; }
                else { L.rect = { r1: Math.min(L.anchor.r, r), c1: Math.min(L.anchor.c, c), r2: Math.max(L.anchor.r, r), c2: Math.max(L.anchor.c, c) }; L.anchor = null; }
                redrawLines();
                return;
            }
            const tab = e.target.closest('.dl-fmts [data-f]');
            if (tab) { format = tab.dataset.f; kind = kindFor(format); redraw(); return; }
            const xfPick = e.target.closest('button[data-xf]');
            if (xfPick && X) { X[xfPick.dataset.xf] = xfPick.dataset.v; drawExtras(); return; }
            const pick = e.target.closest('button[data-k]');
            if (pick) { P[pick.dataset.k] = JSON.parse(pick.dataset.v); overlay.querySelectorAll(`button[data-k="${pick.dataset.k}"]`).forEach((b) => b.setAttribute('aria-pressed', String(b === pick))); drawPreview(); return; }
            const act = e.target.closest('[data-act]');
            if (!act) return;
            const what = act.dataset.act;
            if (what === 'close') { close(); return; }
            if (what === 'go') { const param = paramOf(); remember(); const extra = X && kind === 'analysis' && format === 'xlsx' ? clone(X) : null; if (extra && opts.extras.save) opts.extras.save(extra); close(); opts.onDownload({ format, preset: clone(P), param, ...(extra ? { extra } : {}) }); return; }
            if (what === 'save') { const row = $('#dl-saverow'); row.hidden = !row.hidden; if (!row.hidden) $('#dl-name').focus(); return; }
            if (what === 'saveok') {
                const name = $('#dl-name').value.trim();
                if (!name) { say(T('dlNameNeeded'), true); return; }
                try {
                    const existing = state.presets.find((p) => fold(p.name) === fold(name));
                    const out = existing ? await api('PUT', `${API}/${existing.id}`, { preset: P }) : await api('POST', API, { name, preset: P });
                    const id = existing ? existing.id : out.id;
                    await api('PUT', `${API}/active`, { id });
                    Object.assign(state, await load(true));
                    const saved = state.presets.find((p) => p.id === id);
                    sel = `own:${id}`; P = full(saved && saved.preset); base = clone(P);
                    $('#dl-saverow').hidden = true; $('#dl-name').value = '';
                    redraw(); changed(); say(T('dlSaved', { name }));
                } catch (err) { say(err.code === 'TOO_MANY' ? T('dlTooMany') : T('dlError'), true); }
                return;
            }
            if (what === 'regsave') {
                try {
                    await api('PUT', `/api/business/manual-registries/${encodeURIComponent(opts.registryKey)}/download-preset`, { preset: P });
                    registryCache.delete(opts.registryKey);
                    Object.assign(reg, await loadRegistry(opts.registryKey, true));
                    sel = 'registry'; base = clone(P); redraw(); changed(); say(T('dlRegistrySaved'));
                } catch (err) { say(T('dlError'), true); }
            }
        });
        redraw();
        const first = $('.dl-fmts [aria-selected="true"]'); if (first) first.focus();
    }

    // ---- el administrador: mis personalizaciones (el icono nuevo) --------------------------------------------------------------------------------------------------
    // opts: { registryKey }
    async function manage(opts) {
        opts = opts || {};
        let state = await load(true);
        if (!state.available) return;
        let reg = await loadRegistry(opts.registryKey, true);
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `<div class="modal-panel dl-manage" role="dialog" aria-modal="true" aria-labelledby="dlm-title" style="max-width: 40rem;"><div class="dl-head"><h3 id="dlm-title">${esc(T('dlManageTitle'))}</h3><button type="button" class="dl-x" data-act="close" data-help-key="tabla_dl_close" aria-label="${esc(T('dlClose'))}">×</button></div>
            <div class="dl-list" id="dlm-list"></div>
            <div class="dl-foot-bar"><button type="button" class="btn btn-secondary dl-btn" data-act="new" data-help-key="tabla_dlm_new">${esc(T('dlNewFromLast'))}</button><span class="dl-saverow" id="dlm-newrow" hidden><input class="dl-field" id="dlm-name" data-help-key="tabla_dlm_newName" type="text" maxlength="60" placeholder="${esc(T('dlSaveName'))}" aria-label="${esc(T('dlSaveName'))}"><button type="button" class="btn" data-act="newok" data-help-key="tabla_dlm_newok">${esc(T('dlSave'))}</button></span><span class="dl-msg" id="dlm-msg" role="status"></span></div></div>`;
        document.body.appendChild(overlay);
        const $ = (s) => overlay.querySelector(s);
        const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); };
        const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
        document.addEventListener('keydown', onKey, true);
        overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
        const say = (m, bad) => { const el = $('#dlm-msg'); el.textContent = m || ''; el.classList.toggle('bad', !!bad); };
        let renaming = null; let deleting = null;
        const chosen = () => chosenOf(state, reg);
        const draw = () => {
            const c = chosen();
            const row = (key, name, badge, inUse, extra) => `<div class="dl-item" data-help-key="tabla_dlm_item" data-key="${esc(key)}"><span class="dl-nm">${esc(name)}</span>${badge ? `<span class="dl-badge" data-help-key="tabla_dlm_badge">${esc(badge)}</span>` : ''}${inUse ? `<span class="dl-badge on" data-help-key="tabla_dlm_inuse">${esc(T('dlInUse'))}</span>` : `<button type="button" class="dl-mini" data-act="use" data-help-key="tabla_dlm_use" data-key="${esc(key)}">${esc(T('dlUse'))}</button>`}${extra || ''}</div>`;
            const parts = [];
            parts.push(row('factory', T('dlFactory'), T('dlFactoryBadge'), c.kind === 'factory' || c.kind === 'default'));
            if (reg && reg.preset) parts.push(row('registry', T('dlFromRegistry'), T('dlRegistryBadge'), c.kind === 'registry', reg.canEdit ? `<button type="button" class="dl-mini" data-act="regdel" data-help-key="tabla_dlm_regdel">${esc(T('dlRegistryRemove'))}</button>` : ''));
            state.presets.forEach((p) => {
                const key = `own:${p.id}`;
                if (renaming === p.id) { parts.push(`<div class="dl-item" data-key="${esc(key)}"><input class="dl-field dl-wide" id="dlm-ren" data-help-key="tabla_dlm_renInput" type="text" maxlength="60" value="${esc(p.name)}" aria-label="${esc(T('dlRename'))}"><button type="button" class="btn" data-act="renok" data-help-key="tabla_dlm_renok" data-id="${p.id}">${esc(T('dlSave'))}</button><button type="button" class="dl-mini" data-act="rencancel" data-help-key="tabla_dlm_rencancel">${esc(T('dlNo'))}</button></div>`); return; }
                const tools = deleting === p.id
                    ? `<span class="dl-sure">${esc(T('dlDeleteSure'))}</span><button type="button" class="dl-mini bad" data-act="delok" data-help-key="tabla_dlm_delok" data-id="${p.id}">${esc(T('dlYes'))}</button><button type="button" class="dl-mini" data-act="delcancel" data-help-key="tabla_dlm_delcancel">${esc(T('dlNo'))}</button>`
                    : `<button type="button" class="dl-mini" data-act="ren" data-help-key="tabla_dlm_ren" data-id="${p.id}">${esc(T('dlRename'))}</button><button type="button" class="dl-mini" data-act="del" data-help-key="tabla_dlm_del" data-id="${p.id}">${esc(T('dlDelete'))}</button>`;
                parts.push(row(key, p.name, '', c.kind === 'own' && c.id === p.id, tools));
            });
            $('#dlm-list').innerHTML = parts.join('');
        };
        const refresh = async () => { state = await load(true); changed(); draw(); };
        overlay.addEventListener('click', async (e) => {
            const act = e.target.closest('[data-act]');
            if (!act) return;
            const what = act.dataset.act;
            try {
                if (what === 'close') { close(); return; }
                if (what === 'use') {
                    const key = act.dataset.key;
                    await api('PUT', `${API}/active`, { id: key === 'factory' ? 'factory' : key === 'registry' ? null : Number(key.slice(4)) });
                    await refresh(); say(''); return;
                }
                if (what === 'ren') { renaming = Number(act.dataset.id); deleting = null; draw(); const input = $('#dlm-ren'); if (input) { input.focus(); input.select(); } return; }
                if (what === 'rencancel') { renaming = null; draw(); return; }
                if (what === 'renok') {
                    const name = $('#dlm-ren').value.trim();
                    if (!name) { say(T('dlNameNeeded'), true); return; }
                    await api('PUT', `${API}/${act.dataset.id}`, { name }); renaming = null; await refresh(); say(''); return;
                }
                if (what === 'del') { deleting = Number(act.dataset.id); renaming = null; draw(); return; }
                if (what === 'delcancel') { deleting = null; draw(); return; }
                if (what === 'delok') { await api('DELETE', `${API}/${act.dataset.id}`); deleting = null; await refresh(); say(''); return; }
                if (what === 'regdel') {
                    await api('DELETE', `/api/business/manual-registries/${encodeURIComponent(opts.registryKey)}/download-preset`);
                    registryCache.delete(opts.registryKey); reg = await loadRegistry(opts.registryKey, true); await refresh(); return;
                }
                if (what === 'new') { const row = $('#dlm-newrow'); row.hidden = !row.hidden; if (!row.hidden) $('#dlm-name').focus(); return; }
                if (what === 'newok') {
                    const name = $('#dlm-name').value.trim();
                    if (!name) { say(T('dlNameNeeded'), true); return; }
                    let last = FACTORY; try { last = JSON.parse(localStorage.getItem(LAST_KEY) || 'null') || FACTORY; } catch (err) { last = FACTORY; }
                    await api('POST', API, { name, preset: last });
                    $('#dlm-newrow').hidden = true; $('#dlm-name').value = '';
                    await refresh(); say(T('dlSaved', { name }));
                }
            } catch (err) { say(err.code === 'NAME_TAKEN' ? T('dlNameTaken') : err.code === 'TOO_MANY' ? T('dlTooMany') : T('dlError'), true); }
        });
        overlay.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'dlm-ren') { const ok = overlay.querySelector('[data-act="renok"]'); if (ok) ok.click(); } if (e.key === 'Enter' && e.target.id === 'dlm-name') { const ok = overlay.querySelector('[data-act="newok"]'); if (ok) ok.click(); } });
        draw();
    }

    // Descargar SIN cuadro (Todos mis botones › Descargar con un formato por omisión): lo mismo que da «Descargar» del cuadro cuando la persona no cambia nada, o sea su personalización activa
    // (una guardada por su id, «Como siempre» o la del registro). opts: { format, registryKey } → { format, preset, param }, listo para onDownload.
    async function quick(opts) {
        const state = await load();
        if (!state.available) return { format: opts.format, preset: null, param: {} };
        const reg = await loadRegistry(opts.registryKey);
        const initial = chosenOf(state, reg);
        const P = clone(initial.preset);
        let param = {};
        if (initial.kind === 'own') param = { preset: initial.id };
        else if (initial.kind === 'factory') param = state.active === null && !(reg && reg.preset) ? {} : { preset: 'factory' };
        else if (initial.kind === 'registry') param = state.active === null ? {} : { p: JSON.stringify(P) };
        return { format: opts.format, preset: P, param };
    }
    window.DownloadDialog = { open, manage, load, pillText, quick, FACTORY };
})();
