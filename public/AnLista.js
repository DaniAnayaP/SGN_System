// ---------------------------------------------------------------------------
// Análisis con LLAVE PROPIA (Daniel, 2026-12-03, «Sí, constrúyelo con las recomendaciones»): lo que comparten la ventana «Agregar nuevo análisis» y el menú «Mi lista» del Análisis.
//   · La parte PURA (sin pantalla) también la usa el servidor (analysisList.js): cómo se llama cada columna de la lista (l_sitio, l_sub_inventario…), para que la pantalla y el servidor hablen de la misma columna.
//   · La parte de PANTALLA: leer lo pegado desde Excel o un archivo .xlsx / .csv (la primera fila trae los nombres de las columnas) y las fichas de columnas de relación (llave): tocar la ficha la marca o quita como llave, la × la saca del análisis.
// ---------------------------------------------------------------------------
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AnLista = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const MAX_ROWS = 20000;
    const MAX_COLS = 30;
    const MAX_LABEL = 60;
    const MAX_FILE = 5 * 1024 * 1024;
    const fold = (v) => String(v == null ? '' : v).trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const cellText = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').replace(/\r?\n/g, ' ').trim().slice(0, max);
    // El nombre de una columna → su clave (sin acentos ni signos, en minúsculas): «Sub inventario» → l_sub_inventario.
    const slugOf = (label) => `l_${fold(label).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 34) || 'col'}`;
    // Los nombres de las columnas → [{ key, label }]: una columna sin nombre se llama «Columna N» y dos con el mismo nombre no comparten clave (_2, _3…).
    function columnKeys(labels) {
        const used = new Set();
        return (labels || []).map((raw, i) => {
            const label = cellText(raw && typeof raw === 'object' ? raw.label : raw, MAX_LABEL) || `Columna ${i + 1}`;
            let key = slugOf(label);
            let n = 2;
            while (used.has(key)) { key = `${slugOf(label)}_${n}`; n += 1; }
            used.add(key);
            return { key, label };
        });
    }
    // Texto con celdas separadas por tabulador (lo que pega Excel), punto y coma o coma (un .csv): filas de celdas.
    function parseDelimited(text) {
        const t = String(text || '').replace(/\r\n?/g, '\n');
        const firstLine = t.split('\n').find((l) => l.trim() !== '') || '';
        const delim = firstLine.includes('\t') ? '\t' : (firstLine.includes(';') ? ';' : ',');
        const rows = [];
        let row = [];
        let cell = '';
        let quoted = false;
        for (let i = 0; i < t.length; i += 1) {
            const ch = t[i];
            if (quoted) {
                if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false; } else cell += ch;
            } else if (ch === '"' && cell === '') quoted = true;
            else if (ch === delim) { row.push(cell); cell = ''; }
            else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
            else cell += ch;
        }
        row.push(cell);
        if (row.length > 1 || row[0] !== '') rows.push(row);
        return rows;
    }
    // Filas de celdas → la lista: la primera fila con algo trae los nombres de las columnas. { columns: [nombres], rows, skipped } o { error: 'empty' | 'norows' | 'cols' | 'rows' }.
    function matrixToList(matrix) {
        const all = (matrix || []).map((r) => (Array.isArray(r) ? r : []).map((c) => String(c == null ? '' : c)));
        const start = all.findIndex((r) => r.some((c) => c.trim() !== ''));
        if (start < 0) return { error: 'empty' };
        const head = all[start].map((c) => cellText(c, MAX_LABEL));
        let width = head.length;
        while (width > 0 && head[width - 1] === '') width -= 1;
        if (!width) return { error: 'empty' };
        if (width > MAX_COLS) return { error: 'cols', count: width };
        const columns = head.slice(0, width).map((h, i) => h || `Columna ${i + 1}`);
        const rows = [];
        let skipped = 0;
        for (const r of all.slice(start + 1)) {
            const cells = columns.map((_, i) => cellText(r[i], 200));
            if (cells.every((c) => c === '')) { skipped += 1; continue; }
            rows.push(cells);
        }
        if (!rows.length) return { error: 'norows', columns };
        if (rows.length > MAX_ROWS) return { error: 'rows', count: rows.length };
        return { columns, rows, skipped };
    }
    // Una vista previa de la lista con las llaves elegidas (la usan la pantalla, para contar al instante, y el servidor, para revisar): cuántos renglones salen sin duplicados y con duplicados, y los primeros renglones de la lista,
    // cada uno diciendo si su llave ya apareció antes. list = { columns: [{ key, label }], rows }; base = [{ col, key }] (las columnas que se quedan en el análisis).
    // Devuelve { distinct, total, repeated, columns: [{ key, label, isKey }], sample: [{ n, dup, cells }] }; un renglón sin nada en ninguna llave no cuenta.
    function preview(list, base, limit = 8) {
        const colAt = (key) => list.columns.findIndex((c) => c.key === key);
        const shown = (base || []).map((b) => ({ b, i: colAt(b.col) })).filter((x) => x.i >= 0);
        const columns = shown.map(({ b, i }) => ({ key: b.col, label: list.columns[i].label, isKey: !!b.key }));
        const keyIdx = (base || []).filter((b) => b.key).map((b) => colAt(b.col)).filter((i) => i >= 0);
        if (!keyIdx.length) return { distinct: 0, total: 0, repeated: 0, columns, sample: [] };
        const seen = new Set();
        let total = 0;
        const sample = [];
        list.rows.forEach((row, n) => {
            const parts = keyIdx.map((i) => fold(row[i]));
            if (parts.every((p) => p === '')) return;
            total += 1;
            const tk = parts.join('\u0001');
            const dup = seen.has(tk);
            seen.add(tk);
            if (sample.length < limit) sample.push({ n: n + 1, dup, cells: shown.map(({ i }) => row[i]) });
        });
        return { distinct: seen.size, total, repeated: total - seen.size, columns, sample };
    }
    const pure = { MAX_ROWS, MAX_COLS, MAX_FILE, slugOf, columnKeys, parseDelimited, matrixToList, preview };
    if (typeof document === 'undefined') return pure;

    // ------------------------------------------------------------------------------------------------ pantalla
    const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // Lee un archivo .xlsx (la primera hoja) o .csv / .tsv / .txt → filas de celdas.
    async function readFile(file) {
        if (file.size > MAX_FILE) throw Object.assign(new Error('big'), { code: 'big' });
        const name = String(file.name || '').toLowerCase();
        if (name.endsWith('.xlsx')) {
            if (!window.SimpleXlsx) throw Object.assign(new Error('xlsx'), { code: 'read' });
            try { return await window.SimpleXlsx.readXlsx(await file.arrayBuffer()); } catch (err) { throw Object.assign(new Error('xlsx'), { code: err && err.message === 'no-decompression' ? 'nodecomp' : 'read' }); }
        }
        if (/\.(csv|tsv|txt)$/.test(name)) return parseDelimited(await file.text());
        throw Object.assign(new Error('kind'), { code: 'kind' });
    }
    // Arma en `host` dónde cargar la lista: «Pegar desde Excel» o «Subir archivo». onChange(lista | null) cada vez que cambia lo leído; lista = { columns: [nombres], rows, skipped }.
    function mountLoader(host, { t, onChange }) {
        host.innerHTML = `<div class="an-seg" role="tablist">
            <button type="button" class="an-seg-btn is-on" role="tab" aria-selected="true" data-ll-mode="paste" data-help-key="anLlPaste">${esc(t('main.anLlPaste'))}</button>
            <button type="button" class="an-seg-btn" role="tab" aria-selected="false" data-ll-mode="file" data-help-key="anLlFile">${esc(t('main.anLlFile'))}</button></div>
            <div data-ll-pane="paste"><textarea class="an-ll-ta" wrap="off" spellcheck="false" id="an-ll-text" data-help-key="anLlText" aria-label="${esc(t('main.anLlPasteLabel'))}" placeholder="${esc(t('main.anLlPlaceholder'))}"></textarea><p class="admin-hint">${esc(t('main.anLlPasteHint'))}</p></div>
            <div data-ll-pane="file" hidden><div class="an-ll-drop"><button type="button" class="btn btn-secondary" data-ll-pick data-help-key="anLlPick">${esc(t('main.anLlPick'))}</button><input type="file" id="an-ll-file" accept=".xlsx,.csv,.tsv,.txt" hidden><span class="an-ll-name"></span></div><p class="admin-hint">${esc(t('main.anLlFileHint'))}</p></div>
            <p class="an-ll-status" role="status"></p>`;
        const $ = (sel) => host.querySelector(sel);
        const results = { paste: null, file: null };
        let mode = 'paste';
        const status = (text, bad) => { const el = $('.an-ll-status'); el.textContent = text || ''; el.classList.toggle('is-bad', !!bad); };
        const problem = (r) => ({ empty: t('main.anLlEmpty'), norows: t('main.anLlNoRows'), cols: t('main.anLlTooManyCols', { max: MAX_COLS }), rows: t('main.anLlTooManyRows', { max: MAX_ROWS.toLocaleString('en-US') }) }[r.error] || t('main.anLlReadError'));
        const publish = () => {
            const cur = results[mode];
            if (!cur) { status(''); onChange(null); return; }
            if (cur.error) { status(problem(cur), true); onChange(null); return; }
            status(t('main.anLlRead', { rows: cur.rows.length.toLocaleString('en-US'), cols: cur.columns.length }) + (cur.skipped ? ` · ${t('main.anLlSkipped', { n: cur.skipped })}` : ''));
            onChange(cur);
        };
        let timer = null;
        $('#an-ll-text').addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(() => { const v = $('#an-ll-text').value; results.paste = v.trim() ? matrixToList(parseDelimited(v)) : null; publish(); }, 250);
        });
        host.addEventListener('click', (event) => {
            const seg = event.target.closest('[data-ll-mode]');
            if (seg) {
                mode = seg.dataset.llMode;
                host.querySelectorAll('[data-ll-mode]').forEach((b) => { const on = b === seg; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
                host.querySelectorAll('[data-ll-pane]').forEach((p) => { p.hidden = p.dataset.llPane !== mode; });
                publish();
            } else if (event.target.closest('[data-ll-pick]')) $('#an-ll-file').click();
        });
        $('#an-ll-file').addEventListener('change', async (event) => {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            $('.an-ll-name').textContent = file.name;
            try { results.file = matrixToList(await readFile(file)); } catch (err) { results.file = { error: 'read' }; status({ big: t('main.anLlBigFile'), kind: t('main.anLlBadKind'), nodecomp: t('main.anLlNoXlsx') }[err && err.code] || t('main.anLlReadError'), true); onChange(null); return; }
            publish();
        });
        return { reset() { results.paste = null; results.file = null; $('#an-ll-text').value = ''; $('.an-ll-name').textContent = ''; publish(); } };
    }

    // Las fichas de columnas de relación. cols = las columnas que se pueden usar [{ key, label }]; base = [{ col, key }] las que están en el análisis.
    //   mode 'list': todas las columnas de la lista se ven, cada una en uno de tres estados: fuera / columna / llave (tocar la ficha la marca o quita como llave; la × la saca; una que está fuera se vuelve a poner con un toque).
    //   mode 'file': solo las del análisis (llave / columna) y «＋ Otra columna» con las demás del archivo.
    // onChange(base nueva). Devuelve { draw() } (llamar draw() cuando cambie `base` o `cols` desde fuera).
    // system (opcional, Daniel 2026-12-08, «Sitio Sistema»): { linked() → ¿ya la lleva?, open() → abre «Ligar con los Sitios del sistema», remove() → la quita }. Con él, «＋ Otra columna» trae el grupo «Del sistema» con «Sitio Sistema» y,
    // si ya está ligada, una ficha de solo lectura (tocarla vuelve a abrir la ventana; la × la quita).
    // Pieza D (2026-12-09): también puede ser una LISTA de esas columnas del sistema, cada una { id, head, hint, tip, removeText (los textos: claves main.*), helpChip, helpOff, helpPick, linked, open, remove (la función que la quita) }; sin id/textos es «Sitio Sistema» como siempre.
    // noAdd (opcional, Daniel 2026-12-09, «ya yo la agrego más adelante agregando columnas»): con true (o una función que lo diga) ya no se ofrecen más columnas del archivo en «＋ Otra columna»: quedan las fichas que ya había (con su ×) y,
    // si hay `system`, solo su grupo «Del sistema». Lo usa «Columnas base» de un análisis de varios archivos; las columnas nuevas se agregan con «＋ Agregar columna».
    function mountChips(host, { t, getCols, getBase, mode: modeOpt, onChange, system = null, noAdd = false }) {
        // «Del sistema»: una columna (como siempre: Sitio Sistema) o una lista; cada una con sus textos y ayudas
        const SYS_SITE = { id: 'site', head: 'main.anSsHead', hint: 'main.anSsMenuHint', tip: 'main.anSsChipTip', removeText: 'main.anSsRemove', helpChip: 'analisis_ssChip', helpOff: 'analisis_ssOff', helpPick: 'analisis_ssPick' };
        const sysItems = (Array.isArray(system) ? system : (system ? [system] : [])).map((x) => ({ ...SYS_SITE, ...x }));
        const modeNow = () => (typeof modeOpt === 'function' ? modeOpt() : modeOpt);
        const noAddNow = () => (typeof noAdd === 'function' ? !!noAdd() : !!noAdd);
        const labelOf = (key) => { const c = getCols().find((x) => x.key === key); return c ? c.label : key; };
        // el tipo de dato de la columna (Registros Información › ⋮), en una etiqueta chica: cómo la va a leer el Análisis (Daniel, 2026-12-03); sin tipo (Automático) no lleva
        const tyTag = (key) => { const c = getCols().find((x) => x.key === key); const name = c && c.type ? t(`main.regType_${c.type}`) : ''; return name ? `<small class="an-ty" title="${esc(t('main.anTypeTip', { type: name }))}" data-help-key="anTipoEtiqueta">${esc(name)}</small>` : ''; };
        function draw() {
            const mode = modeNow();
            const cols = getCols();
            const base = getBase();
            const inBase = new Map(base.map((b) => [b.col, b]));
            if (mode === 'list') {
                host.innerHTML = cols.map((c) => {
                    const b = inBase.get(c.key);
                    if (!b) return `<span class="an-chipg is-off"><button type="button" class="an-chip an-chip-off" data-ac="on" data-col="${esc(c.key)}" data-help-key="analisis_baseOn" title="${esc(t('main.anChipOn'))}">${esc(c.label)}</button></span>`;
                    return `<span class="an-chipg ${b.key ? 'is-key' : 'is-col'}"><button type="button" class="an-chip${b.key ? ' an-chip-key' : ''}" data-ac="toggle" data-col="${esc(c.key)}" aria-pressed="${b.key ? 'true' : 'false'}" data-help-key="analisis_baseKey" title="${esc(t(b.key ? 'main.anChipUnkey' : 'main.anChipKey'))}">${esc(c.label)}<em>${esc(t(b.key ? 'main.an2Key' : 'main.anChipPlusKey'))}</em></button><button type="button" class="an-chip-x" data-ac="off" data-col="${esc(c.key)}" data-help-key="analisis_baseOff" aria-label="${esc(t('main.anChipOff'))}" title="${esc(t('main.anChipOff'))}">×</button></span>`;
                }).join('');
                return;
            }
            const rest = noAddNow() ? [] : cols.filter((c) => !inBase.has(c.key));
            // las columnas «Del sistema» (Sitio Sistema y, desde la pieza D, Centro de costos Sistema): cada una con su ficha de solo lectura si ya está ligada y, si no, con su entrada en el grupo «Del sistema» del menú
            const sysChip = sysItems.filter((x) => x.linked()).map((x) => `<span class="an-chipg is-sys"><button type="button" class="an-chip an-chip-sys" data-ac="sysopen" data-sys="${x.id}" data-help-key="${x.helpChip}" title="${esc(t(x.tip))}">${esc(t(x.head))}<em>${esc(t('main.anSsReadOnly'))}</em></button><button type="button" class="an-chip-x" data-ac="sysoff" data-sys="${x.id}" data-help-key="${x.helpOff}" aria-label="${esc(t(x.removeText))}" title="${esc(t(x.removeText))}">×</button></span>`).join('');
            const sysFree = sysItems.filter((x) => !x.linked());
            const sysMenu = sysFree.length ? `<span class="an-bmenu-group">${esc(t('main.anSsGroup'))}</span>${sysFree.map((x) => `<button type="button" data-ac="sysopen" data-sys="${x.id}" data-help-key="${x.helpPick}">${esc(t(x.head))}<small class="an-bmenu-hint">${esc(t(x.hint))}</small></button>`).join('')}` : '';
            // modo 'cols' (De varios archivos): las llaves salen de la tabla de llaves; aquí solo se eligen las demás columnas, sin marcar llave
            const chip = (b) => (mode === 'cols'
                ? `<span class="an-chipg is-col"><span class="an-chip an-chip-plain">${esc(labelOf(b.col))}${tyTag(b.col)}</span><button type="button" class="an-chip-x" data-ac="off" data-col="${esc(b.col)}" data-help-key="analisis_baseOff" aria-label="${esc(t('main.anChipOff'))}" title="${esc(t('main.anChipOff'))}">×</button></span>`
                : null);
            host.innerHTML = `${base.map((b) => chip(b) || `<span class="an-chipg ${b.key ? 'is-key' : 'is-col'}"><button type="button" class="an-chip${b.key ? ' an-chip-key' : ''}" data-ac="toggle" data-col="${esc(b.col)}" aria-pressed="${b.key ? 'true' : 'false'}" data-help-key="analisis_baseKey" title="${esc(t(b.key ? 'main.anChipUnkey' : 'main.anChipKey'))}">${esc(labelOf(b.col))}${tyTag(b.col)}<em>${esc(t(b.key ? 'main.an2Key' : 'main.anChipPlusKey'))}</em></button><button type="button" class="an-chip-x" data-ac="off" data-col="${esc(b.col)}" data-help-key="analisis_baseOff" aria-label="${esc(t('main.anChipOff'))}" title="${esc(t('main.anChipOff'))}">×</button></span>`).join('')}${sysChip}${rest.length || sysMenu ? `<span class="an-addwrap"><button type="button" class="an-bchip an-bchip-add" data-ac="more" data-help-key="analisis_baseAdd" aria-haspopup="true">${esc(t(rest.length ? 'main.an2AddCol' : 'main.an2AddSystem'))} <i class="bx bx-chevron-down" aria-hidden="true"></i></button><span class="an-addmenu an-bmenu" hidden>${rest.map((c) => `<button type="button" data-ac="pick" data-col="${esc(c.key)}" data-help-key="analisis_basePick">${esc(c.label)}${tyTag(c.key)}</button>`).join('')}${sysMenu}</span></span>` : ''}`;
        }
        host.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-ac]');
            const menu = host.querySelector('.an-bmenu');
            if (menu && !(btn && btn.dataset.ac === 'more')) menu.hidden = true;
            if (!btn) return;
            const act = btn.dataset.ac;
            const col = btn.dataset.col;
            const mode = modeNow();
            let base = getBase().map((b) => ({ ...b }));
            if (act === 'more') { if (menu) { menu.hidden = !menu.hidden; event.stopPropagation(); } return; }
            if (act === 'sysopen' || act === 'sysoff') { const sys = sysItems.find((x) => x.id === btn.dataset.sys); if (sys) (act === 'sysopen' ? sys.open() : sys.remove()); return; } // «Sitio Sistema» no es una columna del archivo: se liga o se quita desde su propia ventana
            if (act === 'toggle') { const b = base.find((x) => x.col === col); if (b) b.key = !b.key; }
            else if (act === 'off') base = base.filter((x) => x.col !== col);
            else if (act === 'on' || act === 'pick') {
                if (mode === 'list') { const keep = new Set(base.map((b) => b.col)); keep.add(col); const byCol = new Map(base.map((b) => [b.col, b])); base = getCols().filter((c) => keep.has(c.key)).map((c) => byCol.get(c.key) || { col: c.key, key: false }); } // la lista conserva el orden de sus columnas
                else base.push({ col, key: false });
            }
            onChange(base);
        });
        return { draw };
    }
    return { ...pure, readFile, mountLoader, mountChips };
}));
