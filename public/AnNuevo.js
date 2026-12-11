// ---------------------------------------------------------------------------
// Cadena de Suministro › Cargas Manuales › Análisis Registros Manuales › «＋ Agregar nuevo análisis» (Daniel, 2026-12-03, «Sí, constrúyelo con las recomendaciones»): la ventana de alta en TRES pestañas consecutivas:
//   1. Crear — el nombre y cómo empieza (en blanco o copiando otro análisis).
//   2. Datos de relación — de dónde salen las llaves: «De un archivo» (como hasta hoy: archivo base, columnas base, llave, duplicados), «De varios archivos» (AnVarios.js: la unión o lo que coincide en todos) o «De mi lista» (pega desde Excel o sube un .xlsx/.csv con SOLO los renglones que quiere revisar,
//      marca cuáles columnas son llave —aunque cargue 6 o más—, y elige sin / con duplicados).
//   3. Previsualización (Ejemplo) — los primeros renglones tal como entrarían (en una lista, con el aviso de los que se repiten).
// «Siguiente ›» en las dos primeras, «‹ Atrás» desde la segunda y «Crear y abrir» solo en la última. Al copiar otro análisis no hay más que elegir: se copia todo y «Crear y abrir» sale en la primera.
// Lo de la lista (public/AnLista.js) se guarda con el análisis; las llaves y la lista se pueden cambiar después desde el Análisis («Columnas base», «Mi lista»).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = window.AnLista;
const LIST_KEY = '@lista';
// Las columnas que, si la lista las trae, se marcan solas como llave (sitio + código); si no trae ninguna, la primera.
const KEY_WORDS = ['unidad', 'sitio', 'site', 'unit', 'centro de costos', 'clave unidad', 'codigo', 'cod', 'code', 'sku', 'item', 'articulo', 'clave articulo'];
const fold = (v) => String(v == null ? '' : v).trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function guessBase(cols) {
    const keyCols = new Set(cols.filter((c) => KEY_WORDS.includes(fold(c.label))).map((c) => c.key));
    if (!keyCols.size && cols.length) keyCols.add(cols[0].key);
    return cols.map((c) => ({ col: c.key, key: keyCols.has(c.key) }));
}
// Las columnas base que se ofrecen de un archivo: SOLO las llaves (Daniel, 2026-12-04, «que la propuesta traiga solo las llaves»): unidad/sitio y código en los mensuales y diarios; en una tabla libre, las que se cargaron como llave (o, si no hay, la primera de texto).
// Las demás columnas (Descripción, Categoría…) se agregan a mano con «Otra columna».
function suggestBase(source) {
    const cols = source ? source.columns : [];
    const isPeriodic = cols.some((c) => c.kind === 'dim');
    let picked;
    if (isPeriodic) picked = [['unidad', true], ['codigo', true]];
    else {
        const keys = cols.filter((c) => c.group === 'key');
        const loose = cols.filter((c) => c.kind === 'text');
        picked = keys.length ? keys.map((c) => [c.key, true]) : loose.slice(0, 1).map((c) => [c.key, true]);
    }
    return picked.filter(([key]) => cols.some((c) => c.key === key)).map(([col, key]) => ({ col, key }));
}
const num = (n, kit) => Number(n).toLocaleString(kit.lang() === 'en' ? 'en-US' : 'es-MX');

// opts: { analyses (los que ya hay, para copiar), modal(html, onReady), errorText(body), area? } — los pone CmAnalisisLista.js. area ('centralizado' | 'especifico', del «＋ Agregar nuevo análisis» de cada área del menú): el análisis nace en esa área y no se pregunta cómo se comparte.
async function open({ analyses, modal, errorText, area }) {
    const fixedArea = area === 'centralizado' || area === 'especifico' ? area : '';
    const kit = window.AnalysisKit;
    const sources = (await kit.loadSources()).registries || [];
    const copyable = (analyses || []).filter((a) => a.status === 'active'); // un análisis desactivado ya no se ofrece para copiar (igual que un registro desactivado para uno nuevo)
    const regs = sources.filter((r) => r.status === 'active' && !r.obsolete && !(fixedArea === 'centralizado' && r.custom && r.area === 'especifico')); // un análisis Centralizado no se arma con un registro Específico (R1); sin el área fija, el servidor lo rechaza con su aviso // un registro desactivado u obsoleto ya no se ofrece para análisis nuevos
    const tabBtn = (n, cls, label, extra = '') => `<button type="button" class="an-ftab${cls}" role="tab" data-nw-tab="${n}" data-help-key="analisis_newTab${n}"><span class="an-fnm">${esc(label)}</span>${extra}</button>`;
    const dedupeBox = (name, dupHint) => `<div class="an-opts" data-nw-dedupe="${name}">
            <label class="an-opt" data-help-key="anDedupe"><input type="radio" name="nw-dd-${name}" value="sin" checked><span><b>${esc(t('main.an2NoDup'))}</b><small data-nw-nodup></small></span><em>${esc(t('main.an2Default'))}</em></label>
            <label class="an-opt" data-help-key="anDedupe"><input type="radio" name="nw-dd-${name}" value="con"><span><b>${esc(t('main.an2Dup'))}</b><small>${esc(dupHint)}</small></span></label></div>
        <div class="an-prev" data-nw-counts></div>`;
    const html = `<h3>${esc(t('main.anNewTitle'))}</h3>
        <div class="an-ftabs an-nw-tabs" role="tablist">${tabBtn(0, ' is-fixed is-on', t('main.anNwTabCreate'))}<span class="an-ftabs-sep"></span>${tabBtn(1, '', t('main.anNwTabRelation'), '<small data-nw-keyn>0</small>')}${tabBtn(2, '', t('main.anNwTabPreview'))}</div>
        <div class="an-nw-pane" data-nw-pane="0">
            <label for="nw-name">${esc(t('main.anName'))}</label><input type="text" id="nw-name" data-help-key="analisis_newName" maxlength="80" autocomplete="off">
            <p class="reg-field-label">${esc(t('main.anStart'))}</p>
            <div class="an-start"><label data-help-key="analisis_newStartBlank"><input type="radio" name="nw-start" value="blank" checked> <span>${esc(t('main.anStartBlank'))}</span></label>
            <label data-help-key="analisis_newStartCopy"><input type="radio" name="nw-start" value="copy"${copyable.length ? '' : ' disabled'}> <span>${esc(t('main.anStartCopy'))}</span></label>
            <select id="nw-copy" data-help-key="analisis_newCopy" aria-label="${esc(t('main.anStartCopy'))}" hidden${copyable.length ? '' : ' disabled'}>${copyable.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></div>
            <p class="admin-hint" data-nw-copynote hidden>${esc(t('main.anNwCopyNote'))}</p>
            ${fixedArea ? `<p class="admin-hint" data-help-key="analisis_newAreaFixed">${esc(t(`main.anAreaFixed_${fixedArea}`))}</p>` : ''}
            <p class="reg-field-label" data-help-key="analisis_newArea"${fixedArea ? ' hidden style="display:none"' : ''}>${esc(t('main.anAreaQ'))}</p>
            <div class="an-opts an-nw-area" role="radiogroup" aria-label="${esc(t('main.anAreaQ'))}"${fixedArea ? ' hidden style="display:none"' : ''}>
                <label class="an-opt" data-help-key="analisis_newAreaCentral"><input type="radio" name="nw-area" value="centralizado"${fixedArea === 'centralizado' ? ' checked' : ''}><span><b>${esc(t('main.anArea_centralizado'))}</b><small>${esc(t('main.anAreaCentralHint'))}</small></span></label>
                <label class="an-opt" data-help-key="analisis_newAreaSpecific"><input type="radio" name="nw-area" value="especifico"${fixedArea === 'centralizado' ? '' : ' checked'}><span><b>${esc(t('main.anArea_especifico'))}</b><small>${esc(t('main.anAreaSpecificHint'))}</small></span><em>${esc(t('main.an2Default'))}</em></label>
            </div>
            <p class="admin-hint"${fixedArea ? ' hidden style="display:none"' : ''}>${esc(t('main.anAreaNote'))}</p>
        </div>
        <div class="an-nw-pane" data-nw-pane="1" hidden>
            <p class="reg-field-label">${esc(t('main.anNwSourceTitle'))}</p>
            <div class="an-opts an-nw-source">
                <label class="an-opt" data-help-key="analisis_newSourceFile"><input type="radio" name="nw-src" value="file" checked><span><b>${esc(t('main.anNwSourceFile'))}</b><small>${esc(t('main.anNwSourceFileHint'))}</small></span></label>
                <label class="an-opt" data-help-key="analisis_newSourceMulti"><input type="radio" name="nw-src" value="multi"><span><b>${esc(t('main.anNwSourceMulti'))}</b><small>${esc(t('main.anNwSourceMultiHint'))}</small></span><em class="an-new">${esc(t('main.anNwNew'))}</em></label>
                <label class="an-opt" data-help-key="analisis_newSourceList"><input type="radio" name="nw-src" value="list"><span><b>${esc(t('main.anNwSourceList'))}</b><small>${esc(t('main.anNwSourceListHint'))}</small></span></label>
            </div>
            <div data-nw-group="file">
                <label for="nw-base" data-help-key="anBaseFile">${esc(t('main.an2BaseFile'))} <small>${esc(t('main.an2BaseFileHint'))}</small></label>
                <select id="nw-base" data-help-key="anBaseFile">${regs.map((r) => `<option value="${esc(r.key)}">${esc(kit.regName(r))}</option>`).join('')}</select>
                <p class="reg-field-label" data-help-key="anBaseCols">${esc(t('main.an2BaseCols'))}</p>
                <div class="an-basecols" data-nw-chips="file"></div>
                <div class="an-llave" data-nw-llave></div>
                <p class="reg-field-label" data-help-key="anDedupe">${esc(t('main.an2RowsOfKey'))}</p>
                ${dedupeBox('file', t('main.an2DupHint'))}
            </div>
            <div data-nw-group="multi" hidden><div data-nw-va></div></div>
            <div data-nw-group="list" hidden>
                <p class="reg-field-label">${esc(t('main.anNwMyList'))} <small>${esc(t('main.anNwListNote'))}</small></p>
                <div class="an-ll" data-nw-loader></div>
                <div data-nw-listcols hidden>
                    <p class="reg-field-label" data-help-key="anNwKeyTitle">${esc(t('main.anNwKeyTitle'))} <small data-nw-loaded></small></p>
                    <div class="an-basecols" data-nw-chips="list"></div>
                    <p class="admin-hint">${esc(t('main.anNwKeyHelp'))}</p>
                    <div class="an-llave" data-nw-llave></div>
                    <p class="reg-field-label" data-help-key="anDedupe">${esc(t('main.an2RowsOfKey'))}</p>
                    ${dedupeBox('list', t('main.anNwDupListHint'))}
                </div>
                <p class="admin-hint" data-nw-needlist>${esc(t('main.anNwNeedList'))}</p>
            </div>
        </div>
        <div class="an-nw-pane" data-nw-pane="2" hidden><div class="an-nw-prev" data-nw-prev></div></div>
        <p class="admin-error" id="nw-error" role="alert" hidden></p>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" data-nw-back data-help-key="analisis_newBack" hidden>${esc(t('main.anNwBack'))}</button>
            <button type="button" class="btn" data-nw-next data-help-key="analisis_newNext">${esc(t('main.anNwNext'))}</button>
            <button type="button" class="btn" data-nw-go data-help-key="analisis_newGo" hidden>${esc(t('main.anCreate'))}</button>
            <button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
    modal(html, (overlay) => {
        const $ = (sel) => overlay.querySelector(sel);
        const $$ = (sel) => [...overlay.querySelectorAll(sel)];
        $('.modal-panel').classList.add('an-nw-panel'); // más ancha que las ventanas de un solo campo: lleva pestañas, la lista y la tabla de ejemplo
        // las pestañas quedan fijas justo debajo del título (también fijo) al bajar por la ventana: su «top» es la altura del título menos el relleno de la ventana (1.5rem)
        const head = $('.modal-panel h3'); const strip = $('.an-nw-tabs');
        if (head && strip) { const fit = () => { strip.style.top = `calc(${head.offsetHeight}px - 1.5rem)`; }; fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(head); }
        // el estado de la ventana
        const S = { step: 0, source: 'file', fileBase: [], listBase: [], multiBase: [], dedupe: 'sin', loaded: null, listCols: [], listKeysSig: '', preview: null, va: null };
        const copying = () => $('input[name="nw-start"]:checked').value === 'copy';
        const base = () => (S.source === 'list' ? S.listBase : (S.source === 'multi' ? S.multiBase : S.fileBase));
        const keyCount = () => base().filter((b) => b.key).length;
        const src = () => regs.find((r) => r.key === $('#nw-base').value);
        const fileCols = () => (src() ? src().columns.filter((c) => c.kind !== 'load') : []);
        const principalCols = () => { const r = regs.find((x) => x.key === (S.va && S.va.files[0])); return r ? r.columns.filter((c) => c.kind !== 'load') : []; }; // «De varios archivos»: las columnas del primer archivo de la lista (de él salen las descripciones)
        const keyName = (b) => b.label || labelOf(b.col); // «De varios archivos»: la llave lleva el nombre que la persona le puso (si no, el de su columna)
        const colsNow = () => (S.source === 'list' ? S.listCols : (S.source === 'multi' ? principalCols() : fileCols()));
        const labelOf = (key) => { const c = colsNow().find((x) => x.key === key); return c ? c.label : key; };
        const err = (text) => { const el = $('#nw-error'); el.textContent = text; el.hidden = !text; };

        // ---- las fichas de columnas (la misma pieza para el archivo y para la lista)
        const chips = {
            file: L.mountChips($('[data-nw-chips="file"]'), { t, mode: 'file', getCols: fileCols, getBase: () => S.fileBase, onChange: (b) => { S.fileBase = b; refresh(); } }),
            list: L.mountChips($('[data-nw-chips="list"]'), { t, mode: 'list', getCols: () => S.listCols, getBase: () => S.listBase, onChange: (b) => { S.listBase = b; refresh(); } }),
        };
        // ---- cuántos renglones salen con las llaves de ahora
        let fileTimer = null; let fileSeq = 0;
        function drawCounts(group, counts, loading) {
            const box = $(`[data-nw-group="${group}"] [data-nw-counts]`);
            if (!counts) { box.innerHTML = loading ? '<span class="an-prev-n">…</span>' : ''; return; }
            box.innerHTML = `<div class="an-prev-nums"><div><b>${esc(num(counts.distinct, kit))}</b><span>${esc(t('main.an2PrevDistinct'))}</span></div><div><b>${esc(num(counts.total, kit))}</b><span>${esc(t('main.an2PrevTotal'))}</span></div></div>`;
        }
        function refresh() {
            S.preview = null; // cambió el archivo, las llaves o las columnas: la Previsualización que ya estaba dibujada ya no vale (Daniel, 2026-12-04: seguía mostrando columnas que había quitado)
            const keys = base().filter((b) => b.key);
            const llave = keys.length ? keys.map((b) => esc(keyName(b))).join(' + ') : `<span class="admin-error">${esc(t('main.an2NeedKey'))}</span>`;
            $$(`[data-nw-group="${S.source}"] [data-nw-llave]`).forEach((el) => { el.innerHTML = `<span>${esc(t('main.anNwFullKey'))}</span><b>${llave}</b>`; });
            const hint = keys.length ? t('main.an2NoDupHint', { keys: keys.map((b) => keyName(b)).join(' + ') }) : t('main.an2NeedKey');
            $$(`[data-nw-group="${S.source}"] [data-nw-nodup]`).forEach((el) => { el.textContent = hint; });
            $('[data-nw-keyn]').textContent = String(keys.length);
            if (S.step === 1) $('[data-nw-next]').disabled = !canLeaveRelation(); // «Siguiente» se apaga si no hay ninguna llave (o todavía no hay lista)
            if (chips[S.source]) chips[S.source].draw(); // «De varios archivos» ya no tiene fichas
            if (S.source === 'multi') { const mid = $('[data-nw-multi-mid]'); if (mid) mid.hidden = !(S.va && S.va.files.length); return; }
            if (S.source === 'list') {
                const cur = S.loaded ? L.preview({ columns: S.listCols, rows: S.loaded.rows }, S.listBase, 0) : null;
                drawCounts('list', cur && keys.length ? cur : null);
            } else {
                clearTimeout(fileTimer);
                const mine = ++fileSeq;
                if (!keys.length) { $('[data-nw-group="file"] [data-nw-counts]').innerHTML = ''; return; }
                drawCounts('file', null, true);
                fileTimer = setTimeout(async () => {
                    try {
                        const res = await fetch(`${API}/base-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ baseRegistry: $('#nw-base').value, base: S.fileBase }) });
                        const out = await res.json().catch(() => ({}));
                        if (mine !== fileSeq) return;
                        if (!res.ok) { drawCounts('file', null); return; }
                        drawCounts('file', out);
                    } catch { if (mine === fileSeq) drawCounts('file', null); }
                }, 250);
            }
        }
        // ---- «De varios archivos»: casillas de archivos, tabla de llaves (un selector en CADA archivo, sin «principal»), qué renglones entran y cuentas (AnVarios.js).
        // Las llaves salen de la tabla (onKeys). Aquí SOLO se crea la llave (Daniel, 2026-12-09, «aquí solo se crea la llave principal… ya yo la agrego más adelante agregando columnas»): ya no hay fichas de «Columnas base» (solo ofrecían columnas del
        // primer archivo); las demás columnas se traen después con «＋ Agregar columna», de cada registro o análisis.
        S.va = window.AnVarios.mount($('[data-nw-va]'), {
            t, kit, getRegs: () => regs, getBase: () => S.multiBase, labelOf, errorText, keysFromOne: true, filesHintKey: 'main.anVaFilesHintKeys', orderNoteKey: 'main.anVaOrderNoteKeys', // aquí ya no se eligen descripciones: el orden solo decide el nombre de las llaves
            onKeys: (keys) => { S.multiBase = window.AnVarios.withKeys(S.multiBase, keys); },
            onPrincipal: (key, opt) => { // el primero de la lista es otro archivo: sus demás columnas se vuelven a proponer (y sus llaves, si las de antes no existen en él)
                const sug = key ? suggestBase(regs.find((r) => r.key === key)) : [];
                S.multiBase = opt && opt.keepKeys ? window.AnVarios.withNonKeys(S.multiBase, sug.filter((b) => !b.key)) : sug;
            },
            onChange: () => { S.preview = null; refresh(); }, // refresh() también vuelve a dibujar las fichas
        });
        S.va.mid.hidden = true; S.va.mid.setAttribute('data-nw-multi-mid', '');
        S.va.mid.innerHTML = '<div class="an-llave" data-nw-llave></div>';
        const resetFileBase = () => { S.fileBase = suggestBase(src()); refresh(); };

        // ---- la lista cargada: sus columnas y qué llaves se marcan solas
        const loader = L.mountLoader($('[data-nw-loader]'), {
            t,
            onChange: (loaded) => {
                S.loaded = loaded;
                S.preview = null;
                if (!loaded) { S.listCols = []; S.listBase = []; S.listKeysSig = ''; }
                else {
                    S.listCols = L.columnKeys(loaded.columns);
                    const sig = S.listCols.map((c) => c.key).join('|');
                    if (sig !== S.listKeysSig) { S.listBase = guessBase(S.listCols); S.listKeysSig = sig; } // otra lista con las mismas columnas conserva lo que ya se marcó
                }
                $('[data-nw-listcols]').hidden = !loaded;
                $('[data-nw-needlist]').hidden = !!loaded;
                $('[data-nw-loaded]').textContent = loaded ? t('main.anNwLoaded', { n: S.listCols.length }) : '';
                refresh();
            },
        });

        // ---- pestañas y botones
        function show(step) {
            S.step = step;
            $$('[data-nw-pane]').forEach((p) => { p.hidden = Number(p.dataset.nwPane) !== step; });
            $$('[data-nw-tab]').forEach((b) => { const on = Number(b.dataset.nwTab) === step; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
            const only = copying();
            $$('[data-nw-tab]').forEach((b) => { const n = Number(b.dataset.nwTab); b.disabled = only && n > 0; });
            $('[data-nw-back]').hidden = step === 0;
            $('[data-nw-next]').hidden = only || step === 2;
            $('[data-nw-go]').hidden = !(only ? step === 0 : step === 2);
            $('[data-nw-next]').disabled = step === 1 && !canLeaveRelation();
            err('');
            if (step === 2) drawPreview();
        }
        const canLeaveRelation = () => (S.source === 'multi' ? !S.va.problem() : keyCount() > 0 && (S.source !== 'list' || !!S.loaded));
        const blockText = () => {
            if (S.source === 'list') return S.loaded ? t('main.an2NeedKey') : t('main.anNwNeedList');
            if (S.source === 'multi') { const p = S.va.problem(); return t(p === 'needTwo' ? 'main.anVaNeedTwo' : (p === 'needLinks' ? 'main.anVaNeedLinks' : 'main.an2NeedKey')); }
            return t('main.an2NeedKey');
        };
        function guard(step) {
            if (step >= 1 && !$('#nw-name').value.trim()) { err(t('main.anErr_AN_NAME_REQUIRED')); show(0); $('#nw-name').focus(); return false; }
            if (step >= 2 && !canLeaveRelation()) { err(blockText()); show(1); return false; }
            return true;
        }
        $$('[data-nw-tab]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.nwTab); if (n === S.step || b.disabled) return; if (n < S.step || guard(n)) show(n); }));
        $('[data-nw-next]').addEventListener('click', () => { const n = S.step + 1; if (guard(n)) show(n); });
        $('[data-nw-back]').addEventListener('click', () => show(S.step - 1));
        // al copiar otro análisis, la pregunta «¿Cómo se comparte?» empieza en el área de ese análisis (se puede cambiar)
        const areaOfCopy = () => { if (fixedArea || !copying()) return; const from = copyable.find((a) => a.id === Number($('#nw-copy').value)); const r = $(`input[name="nw-area"][value="${from && from.area === 'centralizado' ? 'centralizado' : 'especifico'}"]`); if (r) r.checked = true; };
        $$('input[name="nw-start"]').forEach((r) => r.addEventListener('change', () => { $('[data-nw-copynote]').hidden = !copying(); $('#nw-copy').hidden = !copying(); areaOfCopy(); show(S.step); }));
        $('#nw-copy').addEventListener('change', areaOfCopy);
        $$('input[name="nw-src"]').forEach((r) => r.addEventListener('change', () => {
            S.source = $('input[name="nw-src"]:checked').value;
            if (S.source === 'multi' && !S.va.files.length && $('#nw-base').value) S.va.add($('#nw-base').value);
            $$('[data-nw-group]').forEach((g) => { g.hidden = g.dataset.nwGroup !== S.source; });
            S.preview = null;
            refresh(); show(S.step);
        }));
        $$('[data-nw-dedupe] input[type="radio"]').forEach((r) => r.addEventListener('change', () => {
            S.dedupe = r.value; S.preview = null;
            $$('[data-nw-dedupe] input[type="radio"]').forEach((x) => { x.checked = x.value === S.dedupe; }); // las dos listas de opciones (archivo y lista) dicen lo mismo
        }));
        $('#nw-base').addEventListener('change', resetFileBase);

        // ---- Previsualización (Ejemplo)
        async function drawPreview() {
            const box = $('[data-nw-prev]');
            if (S.preview) { box.innerHTML = S.preview; return; }
            box.innerHTML = '<span class="an-prev-n">…</span>';
            try {
                const body = S.source === 'list' ? { baseRegistry: LIST_KEY, base: S.listBase, list: { columns: S.loaded.columns, rows: S.loaded.rows } } : (S.source === 'multi' ? { ...S.va.design(), base: S.multiBase, baseOrigin: true } : { baseRegistry: $('#nw-base').value, base: S.fileBase }); // en «varios» siempre se pide el origen: la tabla lo oculta si la persona lo apagó
                const res = await fetch(`${API}/base-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) { box.innerHTML = `<p class="admin-error">${esc(errorText(out))}</p>`; return; }
                const sin = S.dedupe === 'sin';
                if (S.source === 'list') {
                    const head = `<th class="col-num">#</th><th>${esc(t('main.anNwNotice'))}</th>${out.columns.map((c) => `<th>${esc(c.label)}${c.isKey ? ` <span class="an-tg">${esc(t('main.an2Key'))}</span>` : ''}</th>`).join('')}`;
                    const rows = out.sample.map((r) => `<tr${r.dup && sin ? ' class="is-dup"' : ''}><td class="col-num">${r.n}</td><td>${r.dup ? `<span class="an-pill an-pill-warn">${esc(t('main.anNwRepeats'))}</span>` : ''}</td>${r.cells.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('');
                    const more = out.rows - out.sample.length;
                    const pill = out.repeated ? `<span class="an-pill an-pill-warn">${esc(t('main.anNwRepeatsN', { n: num(out.repeated, kit) }))}</span>` : `<span class="an-pill">${esc(t('main.anNwNoRepeats'))}</span>`;
                    S.preview = `<p class="admin-hint">${esc(t('main.anNwPrevNote'))}</p><div class="an-nw-read">${pill}<span class="admin-hint">${esc(t('main.anNwListRows', { n: num(out.rows, kit) }))}</span></div><div class="wp-imp-table-wrap"><table class="wp-imp-table an-nw-table"><thead><tr>${head}</tr></thead><tbody>${rows}${more > 0 ? `<tr><td class="an-more" colspan="${out.columns.length + 2}">${esc(t('main.anNwMore', { n: num(more, kit) }))}</td></tr>` : ''}</tbody></table></div>`;
                } else if (S.source === 'multi' && out.multi) {
                    const files = out.multi.files; // { key, name } en el orden en que se marcaron: el principal primero
                    const idxByName = new Map(files.map((f, i) => [f.name, i]));
                    const uiName = (i) => kit.regName(regs.find((r) => r.key === files[i].key)) || files[i].name;
                    const oi = out.columns.findIndex((c) => c.origin);
                    const showOrigin = S.va.origin;
                    const head = out.columns.map((c) => (c.origin && !showOrigin ? '' : `<th>${c.origin ? esc(t('main.anVaOriginHead')) : esc(c.label)}${c.isKey ? ` <span class="an-tg">${esc(t('main.an2Key'))}</span>` : ''}</th>`)).join('');
                    const rows = (out.sample || []).map((r) => {
                        const present = oi >= 0 ? String(r[oi] || '').split(' · ').map((n) => idxByName.get(n)).filter((i) => i !== undefined) : [];
                        const fromOther = present.length > 0 && !present.includes(0); // la llave no está en el principal: sus descripciones vienen de otro archivo
                        const cells = r.map((v, ci) => {
                            if (ci === oi) return showOrigin ? `<td>${present.map((i) => `<span class="an-va-org" style="--c:${window.AnVarios.DOTS[i % window.AnVarios.DOTS.length]}">${esc(uiName(i))}</span>`).join(' ')}</td>` : '';
                            return `<td>${esc(v)}${fromOther && !out.columns[ci].isKey && v ? ` <span class="an-pill an-pill-warn">${esc(t('main.anVaFrom', { file: uiName(present[0]) }))}</span>` : ''}</td>`;
                        }).join('');
                        return `<tr${present.length === 1 ? ' class="an-va-solo"' : ''}>${cells}</tr>`;
                    }).join('');
                    const total = S.va.design().baseMode === 'intersect' ? out.multi.inter : out.multi.union;
                    const more = total - (out.sample || []).length;
                    S.preview = `<p class="admin-hint">${esc(t('main.anNwPrevNote'))} ${esc(t('main.anVaPrevNote'))}</p><div class="wp-imp-table-wrap"><table class="wp-imp-table an-nw-table"><thead><tr>${head}</tr></thead><tbody>${rows}${more > 0 ? `<tr><td class="an-more" colspan="${out.columns.length}">${esc(t('main.anNwMore', { n: num(more, kit) }))}</td></tr>` : ''}</tbody></table></div><p class="admin-hint">${esc(t('main.anVaPrevTotal', { n: num(total, kit) }))}</p>`;
                } else {
                    const rows = (out.sample || []).map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('');
                    const total = sin ? out.distinct : out.total;
                    const more = total - (out.sample || []).length;
                    S.preview = `<p class="admin-hint">${esc(t('main.anNwPrevNote'))}</p><div class="wp-imp-table-wrap"><table class="wp-imp-table an-nw-table"><thead><tr>${(out.columns || []).map((c) => `<th>${esc(c.label)}${c.isKey ? ` <span class="an-tg">${esc(t('main.an2Key'))}</span>` : ''}</th>`).join('')}</tr></thead><tbody>${rows}${more > 0 ? `<tr><td class="an-more" colspan="${(out.columns || []).length}">${esc(t('main.anNwMore', { n: num(more, kit) }))}</td></tr>` : ''}</tbody></table></div>`;
                }
                if (S.step === 2) box.innerHTML = S.preview;
            } catch { box.innerHTML = `<p class="admin-error">${esc(t('admin.saveError'))}</p>`; }
        }

        // ---- crear
        $('[data-nw-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget;
            if (!guard(copying() ? 1 : 3)) return;
            btn.disabled = true; err('');
            try {
                const body = { name: $('#nw-name').value, area: $('input[name="nw-area"]:checked').value };
                if (copying()) body.copyFrom = Number($('#nw-copy').value);
                else if (S.source === 'multi') Object.assign(body, { ...S.va.design(), base: S.multiBase, dedupe: 'sin' });
                else if (S.source === 'list') Object.assign(body, { baseRegistry: LIST_KEY, base: S.listBase, dedupe: S.dedupe, list: { columns: S.loaded.columns, rows: S.loaded.rows } });
                else Object.assign(body, { baseRegistry: $('#nw-base').value, base: S.fileBase, dedupe: S.dedupe });
                const res = await fetch(API, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                location.href = `CmAnalisis.html?id=${out.analysis.id}`; // se abre en su Análisis; el menú ya la trae como pantalla nueva
            } catch (e) { btn.disabled = false; err(errorText(e.body)); }
        });

        resetFileBase();
        show(0);
        $('#nw-name').focus();
    });
}
window.AnNuevo = { open, guessBase, suggestBase };
})();
