// ---------------------------------------------------------------------------
// Cadena de Suministro › Centro de Distribución › Cargas Manuales › [un análisis] (Daniel, 2026-11-25, «Sí, empieza el Análisis»): la pantalla de UN análisis, con tres pestañas:
//   «Diseño» (qué columnas lleva, en tres grupos: referencia, consultadas de registros y —en la siguiente pieza— formuladas), «Archivo» (la versión extraída, en tabla estándar con la referencia primero y luego lo consultado)
//   y «Extracciones» (las versiones: cada «Extraer análisis» saca una COPIA con su fecha que no cambia aunque después cambie un registro; una versión equivocada se anula, no se borra).
// Los botones son del árbol: «Crear análisis» (armar el diseño), «Extraer análisis» y «Anular extracción».
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const FILE_TABLE = 'analisis-archivo';
const VERSIONS_TABLE = 'analisis-extracciones';
const DIMS = ['unidad', 'unidadNombre', 'codigo', 'descripcion', 'categoria', 'udm'];
const KEY_DIMS = ['unidad', 'codigo'];
const AGGS = ['value', 'avg', 'sum', 'min', 'max'];
const MAX_CONSULTED = 40; // el mismo tope que el servidor (manualAnalyses.js)
const t = (key, params) => Dashboard.t(key, params);
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { maximumFractionDigits: 3 });
const MONTH_ABBR = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] };
function periodLabel(period) {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(period || '');
    if (!m) return String(period || '');
    const abbr = MONTH_ABBR[lang()][Number(m[2]) - 1];
    return m[3] ? `${m[3]}/${abbr}/${m[1]}` : `${abbr}-${m[1].slice(2)}`;
}
const periodsText = (periods) => (periods.length <= 2 ? periods.map(periodLabel).join(', ') : `${periodLabel(periods[0])} – ${periodLabel(periods[periods.length - 1])} (${periods.length})`);
const regName = (r) => (r ? (r.name || t(r.nameKey)) : '');
const colKeyOf = (key) => `an_${key}`;

const params = new URLSearchParams(location.search);
const st = { id: Number(params.get('id')) || 0, analysis: null, registries: [], extractions: [], canCreate: false, canExtract: false, canAnnul: false, design: null, picked: new Set(), dirty: false, sources: [], tab: params.get('tab') || '', extraction: null, data: null, text: '', selMode: false, sel: new Set(), bulkOpen: false, lastPick: -1, entries: [], leaving: false, refreshing: false, view: null, sortSpec: null, cf: null, canComment: false, canTotals: false, numCols: new Set() };
const wrapperOf = (id) => document.querySelector(`[data-table-id="${id}"]`);
// El panel «Relación de Consultas de Archivos» (con la pestaña fija «Agregados de Análisis») se abre y se cierra con una flecha DENTRO de la pastilla «Análisis», junto al «＋ Agregar relación» (Daniel, 2026-11-28: «ya solo trabajo
// en la tabla y me ocupa espacio»; «en el botón de Análisis coloca el icono de agregar relación… se abre el icono de abrir relación»). Cerrado se esconde TODO (también el resumen: «Tambien debe de ocultar esto»). Se recuerda por persona; «Seleccionar» lo abre mientras dura.
const PANEL_KEY = 'anColsPanelHidden';
const readPanelHidden = () => { try { return localStorage.getItem(PANEL_KEY) === '1'; } catch { return false; } };
const savePanelHidden = (on) => { try { if (on) localStorage.setItem(PANEL_KEY, '1'); else localStorage.removeItem(PANEL_KEY); } catch { /* sin almacenamiento */ } };
const panelShut = () => { if (st.panelHidden === undefined) st.panelHidden = readPanelHidden(); return !!st.panelHidden; };
let legendRegistered = false;
// «＋» Agregar relación (siempre que se pueda crear) y la flecha (cuando hay algo que abrir o cerrar), dentro de la pastilla «Análisis»; también explicados en la Simbología (ya no están en la barra de la tabla)
function syncTabTools(show, canAdd, hasPanel) {
    if (!legendRegistered && Dashboard.registerLegendIcons) {
        legendRegistered = true;
        Dashboard.registerLegendIcons(FILE_TABLE, () => [
            { group: 'design', iconHtml: '<i class="bx bx-plus" aria-hidden="true"></i>', name: t('main.anAddRelation'), desc: t('help.anAddRelation.what') },
            { group: 'design', iconHtml: '<i class="bx bx-chevron-down" aria-hidden="true"></i>', name: t('main.anRelationToggle'), desc: t('help.anPanelToggle.what') },
        ]);
    }
    const host = document.getElementById('an-tabtools'); const split = host && host.parentElement;
    if (!host || !split) return;
    const items = [];
    if (show && canAdd) { const label = t('main.anAddRelation'); items.push(`<button type="button" class="an-tabtool an-tabtool-add" data-an-addrel data-help-key="anAddRelation" aria-label="${esc(label)}" title="${esc(label)}"><i class="bx bx-plus" aria-hidden="true"></i></button>`); }
    if (show && hasPanel) { const shut = panelShut(); const label = t(shut ? 'main.anPanelShow' : 'main.anPanelHide'); items.push(`<button type="button" class="an-tabtool${shut ? ' is-shut' : ''}" data-an-paneltoggle data-help-key="anPanelToggle" aria-expanded="${shut ? 'false' : 'true'}" aria-controls="an-added-bar" aria-label="${esc(label)}" title="${esc(label)}"><i class="bx bx-chevron-down" aria-hidden="true"></i></button>`); }
    host.innerHTML = items.join('');
    host.hidden = !items.length;
    split.classList.remove('an-tools-0', 'an-tools-1', 'an-tools-2');
    split.classList.add(`an-tools-${items.length}`);
}
const tableOf = (id) => wrapperOf(id)?.querySelector('table.data-table');
const registryByKey = (k) => st.registries.find((r) => r.key === k) || (st.sources || []).find((r) => r.key === k);
// «De otro análisis» (Daniel, 2026-12-04): los análisis de donde se puede traer una columna se ven como archivos más: @an:<id> = sus datos de hoy (En vivo) y @an:<id>:<versión> = una versión guardada.
// Llegan de GET /:id/relatable (con sus columnas y por qué alguno no se puede elegir: él mismo, daría vuelta o la cadena pasaría de 3) y se meten en st.sources; se piden al abrir la ventana o, si el análisis ya trae columnas de otro, al abrirlo.
const isAnKey = (k) => /^@an:\d+(?::\d+)?$/.test(String(k || ''));
const hasAnLinks = () => ((st.design && st.design.columns) || []).some((c) => isAnKey(c.registry));
function relSources(a) {
    const base = { kind: 'analisis', custom: true, anId: a.id, blocked: a.blocked || null, inUse: !!a.inUse, status: 'active', live: [] };
    return [{ ...base, key: a.key, name: a.name, columns: a.columns || [], versions: (a.extractions || []).length },
        ...(a.extractions || []).map((e) => ({ ...base, key: `${a.key}:${e.id}`, name: `${a.name} · v${e.version}`, version: e.version, at: e.createdAt, rows: e.rowsCount, columns: e.columns || a.columns || [] }))];
}
async function loadRelatable() {
    let list = [];
    try { const res = await fetch(`${API}/${st.id}/relatable`, { credentials: 'include', cache: 'no-store' }); if (res.ok) list = (await res.json()).analyses || []; } catch { list = []; }
    st.relatable = list;
    st.sources = [...(st.sources || []).filter((r) => r.kind !== 'analisis'), ...list.flatMap(relSources)];
    return list;
}
// Análisis con lista propia (Daniel, 2026-12-03): los renglones y las llaves salen de la lista que la persona cargó. Para las ventanas la lista es un archivo más (@lista) con sus columnas.
const isListAn = () => !!(st.analysis && st.analysis.design && st.analysis.design.baseRegistry === '@lista');
const listSource = (design) => ({ key: '@lista', kind: 'lista', status: 'active', nameKey: 'main.anLlListMenu', columns: ((design.list && design.list.columns) || []).map((c) => ({ key: c.key, label: c.label, kind: 'text' })), live: [] });
const listKeysText = () => { const d = (st.analysis && st.analysis.design) || {}; const cols = (d.list && d.list.columns) || []; return (d.base || []).filter((b) => b.key).map((b) => (cols.find((c) => c.key === b.col) || { label: b.col }).label).join(' + '); };

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        if (window.TableFill) window.TableFill.start(); // la tabla llena el alto libre de la pantalla y la página no tiene barra propia (TableFill.js)
        if (!st.id) { location.replace('CmAnalisisLista.html'); return; }
        await load();
        if (!st.analysis) return;
        if (Dashboard.setScreenArea) Dashboard.setScreenArea(st.analysis.area === 'centralizado' ? 'an-centralizados' : 'an-especificos', { shared: !!st.analysis.sharedBy }); // al cambiar de área arriba, un análisis de la otra área se cierra (a Panel) como las demás pantallas
        document.querySelectorAll('[data-an-tab]').forEach((btn) => btn.addEventListener('click', () => showTab(btn.dataset.anTab)));
        const bar = document.getElementById('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = (document.getElementById('filter-search-text')?.value || '').trim(); loadFile(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; loadFile(); });
        // «Actualizar» vuelve a abrir la pantalla: los filtros por columna y la búsqueda que tenías puestos se vuelven a poner, no se borran (Daniel, 2026-12-09)
        st.restore = Dashboard.takeStashedTableFilters ? Dashboard.takeStashedTableFilters(FILE_TABLE, st.id) : null;
        if (st.restore && st.restore.extra && st.restore.extra.text) { st.text = String(st.restore.extra.text); const box = document.getElementById('filter-search-text'); if (box) box.value = st.text; }
        document.addEventListener('dashboard:language-changed', () => { renderHead(); });
        // sin Diseño (Daniel, 2026-11-26): el Análisis se ve «En vivo» (con los datos de hoy) o en una de sus versiones guardadas
        const wanted = Number(params.get('v')) || 0;
        st.extraction = st.extractions.find((e) => e.id === wanted) || liveExtraction();
        renderHead();
        // Compartidos (Daniel, 2026-12-11): si este análisis me lo compartió otra persona, abrirlo quita su punto de «nuevo» (y el servidor solo lo marca si de verdad me lo comparten)
        if (st.analysis.sharedBy && Dashboard.markSharedSeen) Dashboard.markSharedSeen('analysis', st.id);
        showTab(['file', 'versions'].includes(st.tab) ? st.tab : 'file');
    } catch (err) {
        console.error('Análisis: failed to initialize', err);
    }
})();

async function load() {
    const res = await fetch(`${API}/${st.id}`, { credentials: 'include' });
    if (res.status === 404) { location.replace('CmAnalisisLista.html'); return; }
    if (!res.ok) throw new Error('load failed');
    const body = await res.json();
    st.analysis = body.analysis; st.registries = body.registries || []; st.extractions = body.extractions || []; st.dataUpdatedAt = body.dataUpdatedAt || '';
    st.canCreate = !!body.canCreate; st.canExtract = !!body.canExtract; st.canAnnul = !!body.canAnnul; st.canComment = !!body.canComment; st.canTotals = !!body.canTotals; st.canExplain = !!body.canExplain;
    st.design = JSON.parse(JSON.stringify(st.analysis.design));
    restoreWork(); // los cambios de columnas que quedaron sin aplicar en esta pestaña
    try { st.sources = (await window.AnalysisKit.loadSources()).registries || []; } catch { st.sources = []; }
    if (isListAn()) st.sources = [...st.sources, listSource(st.analysis.design)];
    st.relatable = null;
    if (hasAnLinks()) await loadRelatable(); // las columnas «De otro análisis» necesitan el nombre y las columnas de su origen
    renderHead();
}
const liveExtraction = () => ({ id: 0, version: 0, live: true, status: 'vigente', createdAt: '', createdBy: '' });
function renderHead() {
    const head = document.getElementById('an-head');
    if (!head || !st.analysis) return;
    // (Daniel, 2026-11-28) la cabecera ya no lista los nombres de los registros consultados: se ven abajo, en el panel «Relación de Consultas de Archivos»
    const viewOpts = [`<option value="0"${!st.extraction || st.extraction.live ? ' selected' : ''}>${esc(t('main.an2Live'))}</option>`, ...st.extractions.filter((e) => e.status === 'vigente').map((e) => `<option value="${e.id}"${st.extraction && st.extraction.id === e.id ? ' selected' : ''}>v${e.version}</option>`)].join('');
    const multiPill = (st.analysis.design.baseFiles || []).length ? `<span class="reg-pill an-keypill" data-help-key="anVaPill">${esc(t('main.anVaPill', { n: st.analysis.design.baseFiles.length + 1 }))}</span>` : '';
    const keyPill = isListAn() ? `<span class="reg-pill an-keypill" data-help-key="anLlKeyPill">${esc(t('main.anLlKeyPill', { keys: listKeysText() }))}</span>` : '';
    // «Cambiar nombre» junto al título (Daniel, 2026-12-07): antes solo se podía desde «Todos los análisis». Mismas reglas que la lista: solo con el botón «Crear análisis».
    const renameBtn = st.canCreate ? `<button type="button" class="btn btn-secondary reg-manage-btn an-rename-btn" data-an-rename data-help-key="anRename" aria-label="${esc(t('main.regRename'))}" title="${esc(t('main.regRename'))}"><i class="bx bx-edit" aria-hidden="true"></i><span class="an-rename-lbl">${esc(t('main.regRename'))}</span></button>` : '';
    // «Filtros del sistema» (Daniel, 2026-12-07, pieza 3 de las áreas): solo en un análisis Centralizado del diseño nuevo, para quien puede cambiar el análisis; abre AnFiltrosSistema.js
    const sysBtn = st.canCreate && st.analysis.area === 'centralizado' && st.analysis.design.baseRegistry && st.analysis.design.legacy !== true ? `<button type="button" class="admin-icon-btn an-sf-btn${st.analysis.design.systemFilters ? (st.analysis.design.systemFilters.site === 'ref_@sitio' ? ' an-sf-btn-ok' : '') : ' an-sf-btn-todo'}" data-an-sysfilters aria-label="${esc(t('main.anSfOpen'))}" title="${esc(t('main.anSfOpen'))}" data-help-key="anSysFilters"><i class="bx bx-map-pin" aria-hidden="true"></i></button>` : '';
    // «Compartir» (Daniel, 2026-12-07, pieza 4 de las áreas): solo en un análisis Específico y solo para quien puede cambiar con quién se comparte (quien lo creó o un administrador); abre AnCompartir.js.
    // Cuando se comparte solo con personas y puestos elegidos, la cabecera lo dice (para quien lo ve y para quien lo comparte).
    const shareBtn = (st.analysis.canShare || st.analysis.canShareOut) && window.AnCompartir ? `<button type="button" class="admin-icon-btn an-share-btn" data-an-share aria-label="${esc(t('main.anShareOpen'))}" title="${esc(t('main.anShareOpen'))}" data-help-key="anShareBtn"><i class="bx bx-share-alt" aria-hidden="true"></i></button>` : '';
    const sharePill = st.analysis.area === 'especifico' && st.analysis.shareMode === 'personas' && window.AnCompartir ? `<span class="reg-pill an-keypill an-share-pill" title="${esc(t('main.anCompartir'))}" data-help-key="anShareBtn"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(window.AnCompartir.seesText(st.analysis))}</span>` : '';
    // «Compartido por …» (Compartidos, Daniel 2026-12-11): este análisis me lo compartió otra persona (a mi nombre o al de mi puesto); se abre con las mismas reglas de siempre
    const sharedPill = st.analysis.sharedBy ? `<span class="reg-pill an-keypill an-shared-pill" data-help-key="anSharedBy"><i class="bx bx-group" aria-hidden="true"></i> ${esc(t('main.regOrigin_shared', { name: st.analysis.sharedBy }))}<span data-an-shared-at></span></span>` : '';
    // «Cambiar de área» (pieza 5): solo para quien creó el análisis o un administrador; abre AnCambiarArea.js (avisa a cuántas personas les cambia lo que ven antes de guardar).
    const areaBtn = st.analysis.canChangeArea && window.AnCambiarArea && window.AnCompartir ? `<button type="button" class="admin-icon-btn an-area-btn" data-an-area aria-label="${esc(t('main.anAreaOpen'))}" title="${esc(t('main.anAreaOpen'))}" data-help-key="anAreaBtn"><i class="bx bx-transfer" aria-hidden="true"></i></button>` : '';
    // «Explicar» (Daniel, 2026-12-10, pieza 2.1): arma la presentación de «Cómo funciona» del análisis; solo con la hoja «Explicar el análisis» del árbol (apagada por omisión); abre AnExplicar.js.
    const explainBtn = st.canExplain && window.AnExplicar ? `<button type="button" class="admin-icon-btn an-explain-btn" data-an-explain aria-label="${esc(t('main.anExplainOpen'))}" title="${esc(t('main.anExplainOpen'))}" data-help-key="anExplainBtn"><i class="bx bx-slideshow" aria-hidden="true"></i></button>` : '';
    head.innerHTML = `<h2 class="an-title">${esc(st.analysis.name)}</h2><span class="reg-pill reg-pill-${st.analysis.status === 'active' ? 'ok' : 'off'}">${esc(t(`main.anStatus_${st.analysis.status}`))}</span>${renameBtn}${keyPill}${multiPill}
        <select id="an-view" class="an-viewsel" aria-label="${esc(t('main.an2View'))}" title="${esc(t('main.an2View'))}" data-help-key="anView">${viewOpts}</select>${st.canCreate && !isListAn() ? `<button type="button" class="admin-icon-btn" data-an-editbase aria-label="${esc(t('main.an2EditBase'))}" title="${esc(t('main.an2EditBase'))}" data-help-key="anBaseCols"><i class="bx bx-cog" aria-hidden="true"></i></button>` : ''}${sysBtn}${shareBtn}${areaBtn}${explainBtn}${sharePill}${sharedPill}<span class="an-list-count" id="an-list-count" data-help-key="anLlCount"></span><span class="an-file-info" id="an-file-info"></span>`;
    const sharedAt = head.querySelector('[data-an-shared-at]');
    if (sharedAt && st.analysis.sharedAt) { sharedAt.append(' · '); const when = document.createElement('span'); sharedAt.appendChild(when); Dashboard.renderTimeStamp(when, st.analysis.sharedAt); }
    const sel = head.querySelector('#an-view');
    if (sel) sel.addEventListener('change', () => { location.href = `CmAnalisis.html?id=${st.id}&v=${sel.value}&tab=file`; });
    const rename = head.querySelector('[data-an-rename]');
    if (rename) rename.addEventListener('click', openRename);
    renderListCount();
    renderFileInfo();
}
// «98 renglones · 96 con dato»: cuántos renglones tiene la lista (los que pasan el filtro) y cuántos trajeron dato en alguna columna «De un archivo»
function renderListCount() {
    const el = document.getElementById('an-list-count');
    if (!el) return;
    const d = st.data;
    el.hidden = !isListAn() || !d || st.tab !== 'file';
    if (el.hidden) { el.textContent = ''; return; }
    const one = d.total === 1;
    el.textContent = d.withData === undefined ? (one ? t('main.anListCountOneN') : t('main.anListCountN', { n: num(d.total) })) : (one ? t('main.anListCountOne', { m: num(d.withData) }) : t('main.anListCount', { n: num(d.total), m: num(d.withData) }));
}
function renderFileInfo() {
    const el = document.getElementById('an-file-info');
    if (!el) return;
    const e = st.extraction;
    if (!e || st.tab !== 'file') { el.textContent = ''; return; }
    el.classList.toggle('an-file-info-live', !!e.live); // «En vivo»: una sola línea a la derecha del título; una versión lleva más texto y va en su propio renglón
    if (e.live) {
        // «En vivo»: su «Última actualización» (la carga más reciente de los archivos que lee), como en Registros Información; la explicación va en el Modo ayuda (anView)
        el.textContent = '';
        if (!st.dataUpdatedAt) return;
        const label = document.createElement('b');
        label.textContent = `${t('main.regUpdated')} `;
        const when = document.createElement('span');
        Dashboard.renderTimeStamp(when, st.dataUpdatedAt);
        el.append(label, when);
        return;
    }
    const used = Object.entries((e.notes && e.notes.periods) || {}).filter(([, list]) => list.length).map(([k, list]) => `${regName(registryByKey(k)) || k}: ${periodsText(list)}`).join(' · ');
    el.textContent = '';
    const when = document.createElement('span');
    Dashboard.renderTimeStamp(when, e.createdAt);
    el.append(document.createTextNode(`v${e.version} · `), when, document.createTextNode(` · ${e.createdBy}${used ? ` · ${used}` : ''}${e.status === 'anulada' ? ` · ${t('main.anStatusExt_anulada')}` : ''}`));
}

// ---- las pestañas ----------------------------------------------------------------------------------------------------------------------------------
function showTab(tab) {
    st.tab = tab;
    document.querySelectorAll('[data-an-tab]').forEach((btn) => { const on = btn.dataset.anTab === tab; btn.classList.toggle('reg-tab-on', on); btn.setAttribute('aria-selected', on ? 'true' : 'false'); });
    const design = document.getElementById('an-design'); const bar = document.getElementById('filter-bar');
    const fileW = wrapperOf(FILE_TABLE); const verW = wrapperOf(VERSIONS_TABLE);
    const fileBar = fileW.previousElementSibling; const verBar = verW.previousElementSibling;
    design.hidden = tab !== 'design';
    if (bar) bar.hidden = tab !== 'file';
    fileW.hidden = tab !== 'file'; verW.hidden = tab !== 'versions';
    if (fileBar && fileBar.classList.contains('data-table-zoom')) fileBar.hidden = tab !== 'file';
    if (verBar && verBar.classList.contains('data-table-zoom')) verBar.hidden = tab !== 'versions';
    const note = document.getElementById('an-truncated'); if (note) note.hidden = tab !== 'file';
    const scopeBar = document.getElementById('an-scope'); if (scopeBar && tab !== 'file') scopeBar.hidden = true;
    const addedBar = document.getElementById('an-added-bar'); if (addedBar && tab !== 'file') addedBar.hidden = true;
    const toolsRow = document.getElementById('an-tools'); if (toolsRow && tab !== 'file') toolsRow.hidden = true;
    // en la pestaña Archivo los iconos de la tabla van en la misma fila que los botones (ver Admin.css: .an-file-layout)
    const pageContent = document.querySelector('.page-content'); if (pageContent) pageContent.classList.toggle('an-file-layout', tab === 'file');
    if (fileBar && fileBar.classList.contains('data-table-zoom')) fileBar.classList.add('an-file-toolbar');
    ['an-selbar', 'an-editpanel', 'an-pending', 'an-broken'].forEach((id) => { const el = document.getElementById(id); if (el && tab !== 'file') el.hidden = true; });
    renderFileInfo();
    if (tab === 'design') renderDesign();
    else if (tab === 'file') loadFile();
    else drawVersions();
}

// ---- Diseño -------------------------------------------------------------------------------------------------------------------------------------------
function defaultLabel(reg, agg, periods) {
    const value = ((reg && reg.valueName) || t((reg && reg.valueNameKey) || 'main.regValueColumn'));
    return agg === 'value' ? `${value} ${periodsText(periods)}` : `${t(`main.anAggShort_${agg}`)} ${value} ${periodsText(periods)}`;
}
function renderDesign() {
    const host = document.getElementById('an-design');
    const d = st.design;
    const dis = st.canCreate ? '' : ' disabled';
    const refs = DIMS.map((dim) => `<label class="an-check${KEY_DIMS.includes(dim) ? ' an-check-fixed' : ''}"><input type="checkbox" data-an-ref="${dim}"${d.reference.includes(dim) ? ' checked' : ''}${KEY_DIMS.includes(dim) || !st.canCreate ? ' disabled' : ''}> <span>${esc(t(`main.regDim_${dim}`))}</span>${KEY_DIMS.includes(dim) ? `<small>${esc(t('main.anKey'))}</small>` : ''}</label>`).join('');
    const last = d.consulted.length - 1;
    const order = (i) => (st.canCreate
        ? `<td class="an-order"><button type="button" class="admin-icon-btn an-grip" draggable="true" data-an-drag="${i}" aria-label="${esc(t('main.anDragHandle'))}" title="${esc(t('main.anDragHandle'))}"><i class="bx bx-dots-vertical-rounded" aria-hidden="true"></i><i class="bx bx-dots-vertical-rounded" aria-hidden="true"></i></button>`
          + `<button type="button" class="admin-icon-btn" data-an-move="${i}" data-dir="-1" aria-label="${esc(t('main.anMoveUp'))}" title="${esc(t('main.anMoveUp'))}"${i === 0 ? ' disabled' : ''}><i class="bx bx-chevron-up" aria-hidden="true"></i></button>`
          + `<button type="button" class="admin-icon-btn" data-an-move="${i}" data-dir="1" aria-label="${esc(t('main.anMoveDown'))}" title="${esc(t('main.anMoveDown'))}"${i === last ? ' disabled' : ''}><i class="bx bx-chevron-down" aria-hidden="true"></i></button></td>`
        : '<td></td>');
    // Clasificación (nombre libre + color) y Formato de cada columna consultada
    const classCells = (c, i, disabled) => `<td><div class="an-clsrow"><input type="text" class="an-cls" data-an-cls="${i}" list="an-cls-list" value="${esc(c.cls || '')}" maxlength="40" autocomplete="off" placeholder="${esc(t('main.anColClassNone'))}"${disabled}><button type="button" class="an-sw" data-an-clscolor="${i}" style="background:${c.cls && Number.isInteger(c.color) ? CLASS_COLORS[c.color] : 'transparent'}" aria-label="${esc(t('main.anColClassColor'))}" title="${esc(t('main.anColClassColor'))}"${disabled}></button></div></td>`
        + `<td><select class="an-fmt" data-an-fmt="${i}" aria-label="${esc(t('main.anColFormat'))}"${disabled}>${FORMATS.map((f) => `<option value="${f}"${(c.fmt || 'general') === f ? ' selected' : ''}>${esc(t(`main.anFmt_${f}`))}</option>`).join('')}</select></td>`;
    const rows = d.consulted.map((c, i) => `<tr data-an-row="${i}">${order(i)}<td><input type="text" class="an-label" data-an-label="${i}" value="${esc(c.label)}" maxlength="80"${dis}></td><td>${esc(regName(registryByKey(c.registry)) || c.registry)}</td><td>${esc(t(`main.anAgg_${c.agg}`))}</td><td>${esc(periodsText(c.periods))}</td>${classCells(c, i, dis)}<td>${st.canCreate ? `<button type="button" class="admin-icon-btn" data-an-remove="${i}" aria-label="${esc(t('main.anRemove'))}" title="${esc(t('main.anRemove'))}"><i class="bx bx-trash" aria-hidden="true"></i></button>` : ''}</td></tr>`).join('');
    const list = (key) => (d.filters[key] || []).join(', ');
    host.innerHTML = `<section class="an-block an-block-ref" data-help-key="anRefBlock"><header><b>${esc(t('main.anRefTitle'))}</b></header><div class="an-checks-row">${refs}</div></section>
        <section class="an-block an-block-cons" data-help-key="anConsBlock"><header><b>${esc(t('main.anConsTitle'))}</b></header>
            ${d.consulted.length ? `<div class="wp-imp-table-wrap"><table class="wp-imp-table an-cons-table"><thead><tr><th>${esc(t('main.anColOrder'))}</th><th>${esc(t('main.anColLabel'))}</th><th>${esc(t('main.anColRegistry'))}</th><th>${esc(t('main.anColWhat'))}</th><th>${esc(t('main.anColPeriods'))}</th><th data-help-key="anColClass">${esc(t('main.anColClass'))}</th><th data-help-key="anColFormat">${esc(t('main.anColFormat'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table><datalist id="an-cls-list">${classKnown().map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist></div>` : `<p class="admin-hint">${esc(t('main.anNoColumns'))}</p>`}
            ${st.canCreate ? `<p><button type="button" class="btn btn-secondary" data-an-add><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddColumn'))}</button></p>` : ''}</section>
        <section class="an-block an-block-filters" data-help-key="anFiltersBlock"><header><b>${esc(t('main.anFiltersTitle'))}</b></header><div class="an-filters">
            ${['unidades', 'categorias', 'codigos'].map((k) => `<div class="filter-field"><label for="an-f-${k}">${esc(t(`main.anFilter_${k}`))}</label><input type="text" id="an-f-${k}" data-an-filter="${k}" value="${esc(list(k))}" placeholder="${esc(t('main.anFilterHint'))}"${dis}></div>`).join('')}</div></section>
        <div class="admin-form-actions">${st.canCreate ? `<button type="button" class="btn btn-secondary" data-an-save${st.dirty ? '' : ' disabled'}>${esc(t('main.anSaveDesign'))}</button>` : ''}${st.canExtract ? `<button type="button" class="btn" data-an-extract data-help-key="anExtract"><i class="bx bx-export" aria-hidden="true"></i> ${esc(t('main.anExtract'))}</button>` : ''}</div>
        <p class="admin-error" id="an-d-error" role="alert" hidden></p>`;
}
function setDirty() {
    st.dirty = true;
    const save = document.querySelector('[data-an-save]'); if (save) save.disabled = false;
}
function showError(text) { const el = document.getElementById('an-d-error'); if (el) { el.textContent = text; el.hidden = !text; } }
function errorText(body) {
    const code = body && body.code;
    // la columna que falla viene de otro análisis: el mismo aviso, pero hablando del análisis (no del archivo)
    if (['COL_NOT_FOUND', 'COL_COND', 'COL_KEY'].includes(code) && body.field) {
        const col = [st.design, st.analysis && st.analysis.design].reduce((found, d) => found || ((d && d.columns) || []).find((c) => c.id === body.field), null);
        if (col && isAnKey(col.registry)) return t(`main.anErr_${code}_AN`);
    }
    return ['AN_NAME_REQUIRED', 'AN_NAME_TAKEN', 'DESIGN_REGISTRIES', 'DESIGN_COLUMN_REGISTRY', 'DESIGN_COLUMN_PERIODS', 'ADDED_NAME', 'ADDED_STEPS', 'ADDED_RULES', 'ADDED_FORMULA_LONG', 'ADDED_KIND', 'ADDED_OPTIONS', 'SELECT_COLUMN', 'SELECT_KEY', 'SELECT_OPTION', 'ADDED_TOO_MANY', 'COL_TOO_MANY', 'BASE_KEY', 'BASE_MISSING', 'COL_REGISTRY', 'COL_KEY', 'COL_VALUE', 'COL_COND', 'COL_NOT_FOUND', 'AN_NO_COLUMNS', 'AN_EMPTY', 'AN_INACTIVE', 'AN_BUSY', 'AN_FORBIDDEN', 'AN_ERROR', 'LIST_EMPTY', 'LIST_TOO_MANY_ROWS', 'LIST_TOO_MANY_COLS', 'LIST_KEY_MISSING', 'LIST_CHANGED', 'LIST_NOT_FOUND', 'LIST_MODE', 'AN_CENTRAL_SPECIFIC', 'AN_REL_MISSING', 'AN_REL_SELF', 'AN_REL_CYCLE', 'AN_REL_DEPTH', 'AN_REL_BROKEN'].includes(code) ? t(`main.anErr_${code}`) : t('admin.saveError');
}
function readFilters() {
    document.querySelectorAll('[data-an-filter]').forEach((input) => {
        st.design.filters[input.dataset.anFilter] = input.value.split(',').map((x) => x.trim()).filter(Boolean);
    });
}
async function saveDesign() {
    readFilters();
    const res = await fetch(`${API}/${st.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design: st.design }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
    st.analysis = out.analysis; st.design = JSON.parse(JSON.stringify(out.analysis.design)); st.dirty = false;
}
async function extract() {
    showError('');
    const btn = document.querySelector('[data-an-extract]');
    if (btn) { btn.disabled = true; btn.lastChild.textContent = ` ${t('main.anExtracting')}`; }
    try {
        const res = await fetch(`${API}/${st.id}/extract`, { method: 'POST', credentials: 'include' });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
        Dashboard.showToast(t('main.anExtractDone', { v: out.extraction.version, n: num(out.extraction.rowsCount) }), 'success');
        location.href = `CmAnalisis.html?id=${st.id}&v=${out.extraction.id}&tab=file`;
    } catch (err) {
        if (btn) { btn.disabled = false; btn.lastChild.textContent = ` ${t('main.anExtract')}`; }
        showError(errorText(err.body));
    }
}
function modal(html, onReady) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}
// La ventana de 4 pestañas del diseño B (Daniel, 2026-12-07, «＋ Agregar columna»): Crear · <datos del tipo> · Formato · Previsualización, la misma para cada tipo de columna agregada
// (la usan comentarios, selección, operación, reglas y grupo de columnas). Es el mismo armazón de «De un archivo» (AnArchivoDialog.js): título y pestañas fijos arriba, botones abajo.
//   · Al CREAR: «‹ Atrás» (en la primera pestaña vuelve a las dos preguntas de «＋ Agregar columna»), «Siguiente ›» y «Agregar columna» solo en la última pestaña.
//   · Al EDITAR: se abre en la pestaña de datos, el tipo ya no se cambia y «Guardar cambios» está en todas las pestañas.
// cfg: title, dataLabel (nombre de la pestaña de datos), dataHelp (su ayuda), panes (4 trozos de HTML), editing, opts ({ onBack }), guard(n) → { tab, msg } | null (se llama al pasar a la pestaña n; con n = 3 es la revisión
// final antes de guardar), onShow(n), ready(api) (api: overlay, close, $, $$, err, show, warn, badge, step), save() (async: guarda; la ventana se cierra si no lanza).
function frameModal(cfg) {
    const { editing, opts } = cfg;
    const onBack = !editing && opts && typeof opts.onBack === 'function' ? opts.onBack : null;
    const tabBtn = (n, label, help, extra = '') => `<button type="button" class="an-ftab${n === 0 ? ' is-fixed' : ''}" role="tab" data-fd-tab="${n}" data-help-key="${help}"><span class="an-fnm">${esc(label)}</span>${extra}</button>`;
    const html = `<h3>${esc(cfg.title)}</h3>
        <div class="an-ftabs an-nw-tabs" role="tablist">${tabBtn(0, t('main.anFdTabCreate'), 'analisis_cgTab0')}<span class="an-ftabs-sep"></span>${tabBtn(1, cfg.dataLabel, cfg.dataHelp, '<small data-fd-keyn hidden></small>')}${tabBtn(2, t('main.anFdTabFormat'), 'analisis_cgTab2')}${tabBtn(3, t('main.anFdTabPreview'), 'analisis_cgTab3')}</div>
        <div id="fd-body" class="an-fd">${cfg.panes.map((p, i) => `<div class="an-nw-pane" data-fd-pane="${i}" hidden>${p}</div>`).join('')}</div>
        <div class="an-fd-foot"><p class="admin-error" id="fd-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-fd-back data-help-key="analisis_cgBack" hidden>${esc(t('main.anNwBack'))}</button><button type="button" class="btn" data-fd-next data-help-key="analisis_cgNext" hidden>${esc(t('main.anNwNext'))}</button><button type="button" class="btn" data-an-go data-help-key="analisis_addGo" hidden>${esc(t(editing ? 'main.anAddedSave' : 'main.anAddedGo'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div></div>`;
    modal(html, (overlay, close) => {
        overlay.querySelector('.exp-panel').classList.add('an-fd-panel');
        const $ = (sel) => overlay.querySelector(sel);
        const $$ = (sel) => [...overlay.querySelectorAll(sel)];
        // el título y las pestañas quedan fijos arriba al bajar por la ventana: el «top» de las pestañas es la altura del título menos el relleno de la ventana (1.5rem)
        const head = $('.exp-panel > h3'); const strip = $('.an-nw-tabs');
        if (head && strip) { const fit = () => { strip.style.top = `calc(${head.offsetHeight}px - 1.5rem)`; }; fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(head); }
        let step = 0;
        const err = (text) => { const el = $('#fd-error'); el.textContent = text; el.hidden = !text; };
        const warn = (n, on) => { const b = $(`[data-fd-tab="${n}"]`); if (b) b.classList.toggle('is-warn', !!on); }; // el «!» de la pestaña donde falta algo
        const badge = (value) => { const el = $('[data-fd-keyn]'); if (!el) return; el.textContent = value === null || value === undefined ? '' : String(value); el.hidden = el.textContent === ''; }; // el numerito de la pestaña de datos
        const api = { overlay, close, $, $$, err, warn, badge, show: null, step: () => step };
        function show(n) {
            step = n;
            $$('[data-fd-pane]').forEach((p) => { p.hidden = Number(p.dataset.fdPane) !== n; });
            $$('[data-fd-tab]').forEach((b) => { const on = Number(b.dataset.fdTab) === n; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
            const on = strip && strip.querySelector('.an-ftab.is-on'); // en una pantalla angosta la tira se desplaza de lado: la pestaña de ahora se deja a la vista
            if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, on.offsetLeft - 24);
            $('[data-fd-back]').hidden = !!editing || (n === 0 && !onBack);
            $('[data-fd-next]').hidden = !!editing || n === 3;
            $('[data-an-go]').hidden = !editing && n !== 3;
            err('');
            if (cfg.onShow) cfg.onShow(n, api);
        }
        api.show = show;
        // no se pasa a otra pestaña (ni se guarda) si falta algo: se va a la pestaña que falta y lo dice
        const check = (n) => {
            const bad = cfg.guard ? cfg.guard(n) : null;
            if (!bad) return true;
            warn(bad.tab, true); show(bad.tab); err(bad.msg);
            return false;
        };
        $$('[data-fd-tab]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.fdTab); if (n === step) return; if (n < step || check(n)) show(n); }));
        $('[data-fd-next]').addEventListener('click', () => { const n = step + 1; if (check(n)) show(n); });
        $('[data-fd-back]').addEventListener('click', () => { if (step === 0 && onBack) { close(); onBack(); } else show(step - 1); });
        const clearWarn = (event) => { const pane = event.target.closest && event.target.closest('[data-fd-pane]'); if (pane) warn(Number(pane.dataset.fdPane), false); };
        overlay.addEventListener('input', clearWarn);
        overlay.addEventListener('click', clearWarn);
        $('[data-an-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget;
            err('');
            if (!check(3)) return;
            btn.disabled = true;
            try { await cfg.save(); close(); } catch (e) { btn.disabled = false; err(errorText(e.body)); }
        });
        show(editing ? 1 : 0);
        if (cfg.ready) cfg.ready(api);
    });
}
// «Previsualización» de un tipo que se llena después (comentarios, selección): los primeros renglones del análisis con la columna nueva aún vacía y el «Resumen» (solo lectura) de lo que se va a agregar
function framePreview({ name, cell, rows }) {
    const d = st.data;
    const keyIdx = [];
    if (d && d.columns && d.rows) d.columns.forEach((c, i) => { if (c.group === 'reference' && c.isKey && keyIdx.length < 2) keyIdx.push(i); });
    const table = keyIdx.length
        ? `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr>${keyIdx.map((i) => `<th>${esc(columnTitle(d.columns[i]))}</th>`).join('')}<th>${esc(name)}</th></tr></thead><tbody>${d.rows.slice(0, 3).map((r) => `<tr>${keyIdx.map((i) => `<td>${esc(r[i] === null || r[i] === undefined ? '' : String(r[i]))}</td>`).join('')}<td>${cell}</td></tr>`).join('')}</tbody></table></div>`
        : '';
    return `<p class="admin-hint an-fd-willmake" data-help-key="analisis_cgTab3">${esc(t('main.anCgPrevLater'))}</p>
        <p class="reg-field-label">${esc(t('main.an2Preview'))}</p>${table}
        <div class="an-fd-sum"><p class="reg-field-label">${esc(t('main.anFdSumTitle'))} <small>${esc(t('main.anFdSumHint'))}</small></p><dl class="an-fd-sumlist">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`;
}
// «Formato» de los tipos que no llevan (comentarios, selección)
const frameNoFormat = () => `<p class="admin-hint an-fd-willmake" data-help-key="analisis_cgTab2"><b>${esc(t('main.anCgNoFmt'))}</b><br>${esc(t('main.anCgNoFmtHint'))}</p>`;
// la línea «Tipo: Que la gente lo llene › Comentarios que tú escribes» de la primera pestaña (el tipo se cambia con «‹ Atrás»)
const frameTypeLine = (group, kind) => `<p class="admin-hint" data-help-key="analisis_cgTab0">${esc(t('main.anAcType', { type: `${t(`main.anAcG_${group}`)} › ${t(`main.anAcK_${kind}`)}` }))}</p>`;
// «Cambiar nombre» (la misma ventana y el mismo PATCH que el lápiz de «Todos los análisis»): el nombre es obligatorio, hasta 80 letras y no puede repetirse. Se recarga la página para que el menú y la ruta traigan el nombre nuevo; los cambios de columnas sin aplicar se recuerdan en esta pestaña (restoreWork).
function openRename() {
    if (!st.canCreate || !st.analysis) return;
    modal(`<h3>${esc(t('main.regRename'))}</h3><label for="an-r-name">${esc(t('main.anName'))}</label><input type="text" id="an-r-name" data-help-key="analisis_renameName" maxlength="80" value="${esc(st.analysis.name)}" autocomplete="off">
        <p class="admin-error" id="an-r-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_renameGo">${esc(t('main.regRename'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const input = overlay.querySelector('#an-r-name');
        const go = overlay.querySelector('[data-an-go]');
        const err = overlay.querySelector('#an-r-error');
        const save = async () => {
            if (go.disabled) return;
            const name = input.value.trim();
            if (name === st.analysis.name) { close(); return; } // sin cambio no hay nada que guardar
            go.disabled = true; err.hidden = true;
            try {
                const res = await fetch(`${API}/${st.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                st.leaving = true;
                location.reload();
            } catch (e) { go.disabled = false; err.textContent = errorText(e.body); err.hidden = false; }
        };
        go.addEventListener('click', save);
        input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); save(); } });
        input.focus(); input.select();
    });
}
function openAddColumn() {
    const regs = (st.design.registries || []).map(registryByKey).filter(Boolean);
    if (!regs.length) return;
    const html = `<h3>${esc(t('main.anAddColumn'))}</h3>
        <label for="an-a-reg">${esc(t('main.anColRegistry'))}</label><select id="an-a-reg">${regs.map((r) => `<option value="${esc(r.key)}">${esc(regName(r))}</option>`).join('')}</select>
        <label for="an-a-agg">${esc(t('main.anColWhat'))}</label><select id="an-a-agg">${AGGS.map((a) => `<option value="${a}">${esc(t(`main.anAgg_${a}`))}</option>`).join('')}</select>
        <p class="reg-field-label">${esc(t('main.anColPeriods'))}</p><div class="an-periods" id="an-a-periods"></div>
        <label for="an-a-label">${esc(t('main.anColLabel'))}</label><input type="text" id="an-a-label" maxlength="80" autocomplete="off">
        <label for="an-a-cls">${esc(t('main.anColClass'))}</label>
        <div class="an-clsrow" data-help-key="anColClass"><input type="text" id="an-a-cls" maxlength="40" autocomplete="off" list="an-a-cls-list" placeholder="${esc(t('main.anColClassNone'))}"><datalist id="an-a-cls-list">${classKnown().map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>
            <span class="an-swatches" id="an-a-sw" role="group" aria-label="${esc(t('main.anColClassColor'))}">${CLASS_COLORS.map((col, i) => `<button type="button" class="an-sw" data-an-sw="${i}" style="background:${col}" aria-pressed="false" aria-label="${esc(t('main.anColClassColor'))} ${i + 1}"></button>`).join('')}</span></div>
        <label for="an-a-fmt">${esc(t('main.anColFormat'))}</label><select id="an-a-fmt" data-help-key="anColFormat">${FORMATS.map((f) => `<option value="${f}">${esc(t(`main.anFmt_${f}`))}</option>`).join('')}</select>
        <p class="admin-error" id="an-a-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go>${esc(t('main.anAddColumn'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
    modal(html, (overlay, close) => {
        const reg = () => registryByKey(overlay.querySelector('#an-a-reg').value);
        const agg = () => overlay.querySelector('#an-a-agg').value;
        const chosen = () => [...overlay.querySelectorAll('#an-a-periods input:checked')].map((i) => i.value);
        let labelTouched = false;
        // «El valor» de varios periodos = una columna por cada periodo (en orden de fecha); el nombre de la casilla es entonces el nombre base y a cada columna se le agrega su periodo
        const many = () => agg() === 'value' && chosen().length > 1;
        const valueName = () => ((reg() && reg().valueName) || t((reg() && reg().valueNameKey) || 'main.regValueColumn'));
        let wasMany = false;
        const syncLabel = () => {
            if (many() !== wasMany) { wasMany = many(); labelTouched = false; }
            // sin periodos marcados (o sin periodos cargados) el nombre vuelve al de lo que mide el registro, no se queda con el de otro registro
            if (!labelTouched) overlay.querySelector('#an-a-label').value = chosen().length ? (many() ? valueName() : defaultLabel(reg(), agg(), chosen())) : valueName();
        };
        const drawPeriods = () => {
            const r = reg();
            const list = (r && r.periods) || [];
            overlay.querySelector('#an-a-periods').innerHTML = list.length ? list.slice().reverse().map((p, i) => `<label class="an-pchip"><input type="checkbox" name="an-a-p" value="${esc(p)}"${i === 0 ? ' checked' : ''}><span>${esc(periodLabel(p))}</span></label>`).join('') : `<span class="admin-hint">${esc(t('main.anNoPeriods'))}</span>`;
            wasMany = false;
            syncLabel();
        };
        overlay.querySelector('#an-a-reg').addEventListener('change', () => { labelTouched = false; drawPeriods(); });
        overlay.querySelector('#an-a-agg').addEventListener('change', syncLabel);
        overlay.querySelector('#an-a-periods').addEventListener('change', syncLabel);
        overlay.querySelector('#an-a-label').addEventListener('input', () => { labelTouched = true; });
        // la clasificación: el nombre libre y su color (si ya hay columnas con ese nombre, toma su color mientras no se elija otro)
        let color = null; let colorTouched = false;
        const clsTyped = () => overlay.querySelector('#an-a-cls').value.trim();
        const drawSwatches = () => overlay.querySelectorAll('[data-an-sw]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.anSw) === color ? 'true' : 'false'));
        overlay.querySelector('#an-a-cls').addEventListener('input', () => { if (!colorTouched) { color = clsTyped() ? colorOfClass(clsTyped(), null) : null; drawSwatches(); } });
        overlay.querySelector('#an-a-sw').addEventListener('click', (event) => { const b = event.target.closest('[data-an-sw]'); if (!b) return; color = Number(b.dataset.anSw); colorTouched = true; drawSwatches(); });
        drawPeriods();
        overlay.querySelector('[data-an-go]').addEventListener('click', () => {
            const periods = chosen().sort();
            const fail = (text) => { const el = overlay.querySelector('#an-a-error'); el.textContent = text; el.hidden = false; };
            if (!periods.length) return fail(t('main.anErr_DESIGN_COLUMN_PERIODS'));
            const typed = overlay.querySelector('#an-a-label').value.trim();
            const stamp = Date.now().toString(36);
            const added = many()
                ? periods.map((p, k) => ({ id: `c${stamp}${k}`, label: `${typed || valueName()} ${periodsText([p])}`.slice(0, 80), registry: reg().key, agg: 'value', periods: [p] }))
                : [{ id: `c${stamp}`, label: typed || defaultLabel(reg(), agg(), periods), registry: reg().key, agg: agg(), periods }];
            const typedRaw = clsTyped(); const typedClass = classKnown().find((x) => foldCls(x) === foldCls(typedRaw)) || typedRaw; // si ya hay una con ese nombre (sin importar mayúsculas), se usa la que ya existe
            const picked = overlay.querySelector('#an-a-fmt').value;
            if (typedClass) { const pick = Number.isInteger(color) ? color : colorOfClass(typedClass, null); if (colorTouched) paintClass(typedClass, pick); added.forEach((x) => { x.cls = typedClass; x.color = pick; }); }
            if (picked !== 'general') added.forEach((x) => { x.fmt = picked; });
            if (st.design.consulted.length + added.length > MAX_CONSULTED) return fail(t('main.anErr_TOO_MANY', { max: MAX_CONSULTED, total: st.design.consulted.length + added.length }));
            st.design.consulted.push(...added);
            setDirty(); close(); renderDesign();
        });
    });
}
// El orden de las columnas consultadas es el orden en el archivo: se cambia con las flechas o arrastrando el asa de cada renglón (de la posición from a la to).
function moveColumn(from, to, dir) {
    const list = st.design.consulted;
    if (!st.canCreate || from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    list.splice(to, 0, list.splice(from, 1)[0]);
    setDirty(); renderDesign();
    // con las flechas, el foco sigue a la columna que se movió, para poder seguir moviéndola
    const again = dir ? document.querySelector(`[data-an-move="${to}"][data-dir="${dir}"]:not([disabled])`) || document.querySelector(`[data-an-move="${to}"]:not([disabled])`) : null;
    if (again) again.focus();
}
let dragFrom = -1;
const dropTarget = (event) => { const tr = event.target.closest && event.target.closest('tr[data-an-row]'); return tr && tr.closest('.an-cons-table') ? tr : null; };
const clearDrop = () => document.querySelectorAll('.an-drop-above, .an-drop-below, .an-dragging').forEach((n) => n.classList.remove('an-drop-above', 'an-drop-below', 'an-dragging'));
document.addEventListener('dragstart', (event) => {
    const grip = event.target.closest && event.target.closest('[data-an-drag]');
    if (!grip) return;
    dragFrom = Number(grip.dataset.anDrag);
    const tr = grip.closest('tr');
    if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(dragFrom)); if (tr && event.dataTransfer.setDragImage) event.dataTransfer.setDragImage(tr, 16, 16); }
    if (tr) tr.classList.add('an-dragging');
});
document.addEventListener('dragover', (event) => {
    if (dragFrom < 0) return;
    const tr = dropTarget(event);
    if (!tr) return;
    event.preventDefault();
    const box = tr.getBoundingClientRect();
    const below = event.clientY > box.top + box.height / 2;
    document.querySelectorAll('.an-drop-above, .an-drop-below').forEach((n) => n.classList.remove('an-drop-above', 'an-drop-below'));
    tr.classList.add(below ? 'an-drop-below' : 'an-drop-above');
});
document.addEventListener('drop', (event) => {
    if (dragFrom < 0) return;
    const tr = dropTarget(event);
    if (!tr) return;
    event.preventDefault();
    const box = tr.getBoundingClientRect();
    const over = Number(tr.dataset.anRow);
    const slot = event.clientY > box.top + box.height / 2 ? over + 1 : over; // lugar entre renglones, antes de sacar el que se arrastra
    const from = dragFrom;
    dragFrom = -1; clearDrop();
    moveColumn(from, from < slot ? slot - 1 : slot, '');
});
document.addEventListener('dragend', () => { dragFrom = -1; clearDrop(); });
document.addEventListener('click', async (event) => {
    const add = event.target.closest('[data-an-add]'); const remove = event.target.closest('[data-an-remove]');
    const save = event.target.closest('[data-an-save]'); const go = event.target.closest('[data-an-extract]'); const move = event.target.closest('[data-an-move]');
    if (add) openAddColumn();
    else if (move) moveColumn(Number(move.dataset.anMove), Number(move.dataset.anMove) + Number(move.dataset.dir), move.dataset.dir);
    else if (event.target.closest('[data-an-clscolor]')) cycleClassColor(event.target.closest('[data-an-clscolor]'));
    else if (remove) { st.design.consulted.splice(Number(remove.dataset.anRemove), 1); setDirty(); renderDesign(); }
    else if (save) {
        save.disabled = true; showError('');
        try { await saveDesign(); renderHead(); renderDesign(); Dashboard.showToast(t('main.anSaved'), 'success'); } catch (err) { save.disabled = false; showError(errorText(err.body)); }
    } else if (go) extract();
});
async function refreshAnalysis() {
    if (st.refreshing) return;
    st.refreshing = true;
    const busy = (on) => document.querySelectorAll('[data-an-refresh]').forEach((btn) => { btn.disabled = on; const l = btn.querySelector('[data-an-refresh-label]'); if (l) l.textContent = on ? t('main.anRefreshing') : t(btn.closest('#an-pending') ? 'main.anPendGo' : 'main.anRefresh'); });
    busy(true);
    // los cambios de columnas sin aplicar se guardan juntos, una sola vez, y luego se arma todo
    try { if (pendingInfo().total) await commitPending(); } catch (err) { st.refreshing = false; busy(false); Dashboard.showToast(errorText(err.body), 'error'); return; }
    try { sessionStorage.setItem('anRefreshed', String(st.id)); } catch { /* sin memoria del navegador: solo no sale el aviso */ }
    if (Dashboard.stashTableFilters) Dashboard.stashTableFilters(FILE_TABLE, st.id, { text: st.text }); // los filtros por columna y la búsqueda se guardan para volver a ponerlos al abrir
    // se abre otra vez el análisis En vivo: el servidor arma todo de nuevo con los datos de hoy (como al guardar una columna agregada)
    const search = `?id=${st.id}&v=0&tab=file`;
    st.leaving = true;
    if (location.search === search) location.reload(); else location.href = `CmAnalisis.html${search}`;
}
document.addEventListener('click', (event) => {
    if (event.target.closest('[data-an-refresh]')) { refreshAnalysis(); return; }
    if (event.target.closest('[data-an-brokenfix]')) { fixBrokenColumn(); return; } // el aviso de «columna que ya no se puede leer»
    if (event.target.closest('[data-an-brokendel]')) { removeBrokenColumn(); return; }
    // los menús «Columnas base ⌄» y «Mi lista ⌄» (solo con lista propia): se abren con su botón y se cierran con cualquier otro clic
    const lmBtn = event.target.closest('[data-an-lmenu]'); const lAct = event.target.closest('[data-an-lact]');
    document.querySelectorAll('.an-lmenu').forEach((m) => { if (!lmBtn || m !== lmBtn.nextElementSibling) m.hidden = true; });
    if (lmBtn) { const am = document.querySelector('.an-addmenu:not(.an-lmenu)'); if (am) am.hidden = true; const lm = lmBtn.nextElementSibling; lm.hidden = !lm.hidden; if (!lm.hidden) { lm.style.left = ''; lm.style.right = ''; if (lm.getBoundingClientRect().right > window.innerWidth - 8) { lm.style.left = 'auto'; lm.style.right = '0'; } } return; }
    if (lAct) { if (lAct.dataset.anLact === 'base') window.AnalysisPage.openBase(); else window.AnalysisPage.openListChange(lAct.dataset.anLact); return; }
    if (event.target.closest('[data-an-addrel]')) { window.AnalysisPage.openFileColumn(null); return; } // «＋ Agregar relación» de la pastilla «Análisis»
    if (event.target.closest('[data-an-paneltoggle]')) { st.panelHidden = !panelShut(); savePanelHidden(st.panelHidden); renderAddedBar(); return; } // la flecha de la pastilla abre o cierra el panel
    const farrow = event.target.closest('[data-an-farrow]'); // las flechas ‹ › de la tira de pestañas de archivo
    if (farrow) { const sc = document.querySelector('#an-added-bar .an-fscroll'); if (sc) sc.scrollBy({ left: Number(farrow.dataset.anFarrow) * sc.clientWidth * 0.8, behavior: 'smooth' }); return; }
    const cmCell = event.target.closest('td.an-cm');
    if (cmCell && cmCell.closest(`[data-table-id="${FILE_TABLE}"]`)) { openCommentsPanel(cmCell); return; } // un clic en una celda de comentarios abre su lista
    const selCell = event.target.closest('td.an-sel');
    if (selCell && selCell.closest(`[data-table-id="${FILE_TABLE}"]`)) { openSelectMenu(selCell); return; } // un clic en una celda de selección abre sus opciones
    const q = (sel) => event.target.closest(sel);
    if (q('[data-an-selmode],[data-an-pick],[data-an-selall],[data-an-selnone],[data-an-seldone],[data-an-bulkedit],[data-an-bulkclose],[data-an-bulkfmt],[data-an-bulkapply],[data-an-bulkremove],[data-an-bulksource],[data-an-regsource],[data-an-srcundo],[data-an-undo],[data-an-discard],[data-an-cat],[data-an-filetab],[data-an-catmark],[data-an-markall],[data-an-catcollapse],[data-an-catexpand]')) {
        const m = document.querySelector('.an-addmenu'); if (m) m.hidden = true;
        if (q('[data-an-selmode]')) { if (st.selMode) endSelection(); else { st.selMode = true; renderAddedBar(); } }
        else if (q('[data-an-pick]')) toggleSel(q('[data-an-pick]').dataset.anPick, event.shiftKey);
        else if (q('[data-an-selall]')) { (st.entries || []).forEach((e) => { if (e.status !== 'removed') st.sel.add(e.key); }); renderAddedBar(); }
        else if (q('[data-an-selnone]')) { st.sel.clear(); st.bulkOpen = false; renderAddedBar(); }
        else if (q('[data-an-seldone]')) endSelection();
        else if (q('[data-an-bulkedit]')) { st.bulkOpen = !st.bulkOpen; renderAddedBar(); }
        else if (q('[data-an-bulkclose]')) { st.bulkOpen = false; renderAddedBar(); }
        else if (q('[data-an-bulkfmt]')) openBulkFormat(q('[data-an-bulkfmt]'));
        else if (q('[data-an-bulkapply]')) applyBulk();
        else if (q('[data-an-bulkremove]')) bulkRemove();
        else if (q('[data-an-bulksource]')) { if (window.AnalysisPage.openSourceChange) window.AnalysisPage.openSourceChange({ keys: selectedKeys() }); } // «De dónde salen… (N)»: solo lo marcado
        else if (q('[data-an-regsource]')) { if (window.AnalysisPage.openSourceChange) window.AnalysisPage.openSourceChange({ registry: q('[data-an-regsource]').dataset.anRegsource }); } // «Cambiar de dónde salen…» de la pestaña de un archivo
        else if (q('[data-an-srcundo]')) undoSourceGroup(Number(q('[data-an-srcundo]').dataset.anSrcundo));
        else if (q('[data-an-undo]')) stageUndo(q('[data-an-undo]').dataset.anUndo);
        else if (q('[data-an-discard]')) discardPending();
        else if (q('[data-an-cat]')) toggleCat(q('[data-an-cat]').dataset.anCat);
        else if (q('[data-an-filetab]')) setFileTab(q('[data-an-filetab]').dataset.anFiletab);
        else if (q('[data-an-catmark]')) markCat(q('[data-an-catmark]').dataset.anCatmark);
        else if (q('[data-an-markall]')) markAll();
        else if (q('[data-an-catcollapse]')) setAllCats(false);
        else if (q('[data-an-catexpand]')) setAllCats(true);
        return;
    }
    const addCol = event.target.closest('[data-an-addcol]'); const editCol = event.target.closest('[data-an-editcol]'); const delCol = event.target.closest('[data-an-delcol]');
    document.querySelectorAll('.an-addmenu').forEach((m) => { m.hidden = true; }); // los menús «Columnas base» y «Mi lista» se cierran con cualquier otro clic
    const editFile = event.target.closest('[data-an-editfile]'); const delFile = event.target.closest('[data-an-delfile]'); const editBase = event.target.closest('[data-an-editbase]');
    if (editBase) window.AnalysisPage.openBase();
    else if (editFile) window.AnalysisPage.openFileColumn(editFile.dataset.anEditfile);
    else if (delFile) window.AnalysisPage.removeFileColumn(delFile.dataset.anDelfile);
    else if (addCol) window.AnalysisPage.openAddColumn();
    else if (editCol) openAddedDialog(editCol.dataset.anEditcol);
    else if (delCol) removeAdded(delCol.dataset.anDelcol);
});
document.addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.matches && event.target.matches('td.an-sel') && event.target.closest(`[data-table-id="${FILE_TABLE}"]`)) openSelectMenu(event.target); });
document.addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.matches && event.target.matches('td.an-cm') && event.target.closest(`[data-table-id="${FILE_TABLE}"]`)) openCommentsPanel(event.target); });
document.addEventListener('change', (event) => {
    if (event.target.id === 'an-bk-mode') { const input = document.getElementById('an-bk-cls'); if (input) { input.disabled = event.target.value !== 'set'; if (!input.disabled) input.focus(); } return; } // edición en grupo: solo «Poner…» deja escribir la clasificación
    const ref = event.target.closest('[data-an-ref]'); const filter = event.target.closest('[data-an-filter]');
    if (ref) { const set = new Set(st.design.reference); if (ref.checked) set.add(ref.dataset.anRef); else set.delete(ref.dataset.anRef); st.design.reference = DIMS.filter((d) => set.has(d)); setDirty(); }
    else if (filter) { readFilters(); setDirty(); }
});
document.addEventListener('input', (event) => {
    const label = event.target.closest('[data-an-label]');
    if (label) { st.design.consulted[Number(label.dataset.anLabel)].label = label.value; setDirty(); return; }
    // la clasificación de una columna consultada: el nombre que quiera la persona; toma el color de las que ya se llaman igual (o el siguiente libre) mientras no haya elegido uno
    const cls = event.target.closest('[data-an-cls]');
    if (cls) {
        const c = st.design.consulted[Number(cls.dataset.anCls)];
        const typed = cls.value.trim();
        if (typed) { c.cls = typed; if (!st.picked.has(c.id)) c.color = colorOfClass(typed, c); } else { delete c.cls; delete c.color; }
        const dot = cls.parentElement.querySelector('[data-an-clscolor]');
        if (dot) dot.style.background = c.cls && Number.isInteger(c.color) ? CLASS_COLORS[c.color] : 'transparent';
        setDirty();
    }
});
document.addEventListener('change', (event) => {
    const fmt = event.target.closest('[data-an-fmt]');
    if (!fmt) return;
    const c = st.design.consulted[Number(fmt.dataset.anFmt)];
    if (fmt.value === 'general') delete c.fmt; else c.fmt = fmt.value;
    setDirty();
});

// ---- columnas agregadas en el Archivo (Daniel, 2026-11-26): se agregan sobre el archivo ya extraído; pieza 1 = «Operación paso a paso» ---------------------------------------------------------
const CLASS_COLORS = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a'];
const OPS = ['add', 'sub', 'mul', 'div', 'pow', 'min', 'max', 'logbase', 'round', 'sqrt', 'ln', 'log10', 'exp', 'abs'];
// Las acciones agrupadas por tipo, como la Biblioteca de funciones de Excel (Daniel, 2026-11-27, «la A»): un título de tipo antes de cada grupo (<optgroup>); la lista es la misma de siempre
const OP_GROUPS = [['basic', ['add', 'sub', 'mul', 'div']], ['pow', ['pow', 'sqrt', 'ln', 'log10', 'logbase', 'exp']], ['round', ['round', 'abs']], ['minmax', ['min', 'max']]];
const groupedOptions = (groups, groupKey, itemKey, selected) => groups.map(([g, list]) => `<optgroup label="${esc(t(`main.${groupKey}_${g}`))}">${list.map((o) => `<option value="${o}"${selected === o ? ' selected' : ''}>${esc(t(`main.${itemKey}_${o}`))}</option>`).join('')}</optgroup>`).join('');
const OPS_NO_ARG = new Set(['sqrt', 'ln', 'log10', 'exp', 'abs']);
const OPS_VALUE_ONLY = new Set(['logbase', 'round']);
const foldCls = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
// Clasificación de columnas (Daniel, 2026-11-26): el nombre lo escribe la persona y cada nombre lleva un color; columnas con el mismo nombre comparten color y banda en el Archivo.
const FORMATS = ['general', 'int', 'dec1', 'dec2', 'money'];
const classedList = () => [...((st.design && st.design.consulted) || []), ...((st.design && st.design.columns) || []), ...((st.design && st.design.added) || [])];
const classKnown = () => [...new Set(classedList().map((x) => x.cls).filter(Boolean))];
// El selector de clasificación (AnClassPicker.js): cada clasificación del análisis con su color y cuántas columnas la usan; el primer color libre; y el color que se eligió al CREAR una nueva (lo usa colorOfClass mientras ninguna columna la lleve).
const classStats = () => {
    const m = new Map();
    classedList().forEach((x) => {
        const k = foldCls(x.cls); if (!k) return;
        if (!m.has(k)) m.set(k, { name: String(x.cls).trim(), n: 0, color: null });
        const g = m.get(k); g.n += 1;
        if (g.color === null && window.AnalysisKit.hasClassColor(x.color)) g.color = window.AnalysisKit.classColor(x.color);
    });
    return [...m.values()];
};
const nextClassColor = () => { const used = new Set(classedList().map((x) => x.color).filter(Number.isInteger)); for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i; return classedList().length % CLASS_COLORS.length; };
const reserveClassColor = (cls, idx) => { if (!cls || !Number.isInteger(idx)) return; st.newClassColor = st.newClassColor || {}; st.newClassColor[foldCls(cls)] = idx; };
const colorOfClass = (cls, skip) => {
    if (!cls) return null;
    const others = classedList().filter((x) => x !== skip);
    const same = others.find((x) => foldCls(x.cls) === foldCls(cls) && window.AnalysisKit.hasClassColor(x.color)); // el color puede ser de la paleta (número) o uno elegido (#rrggbb)
    if (same) return same.color;
    const reserved = st.newClassColor && st.newClassColor[foldCls(cls)]; // una clasificación recién creada en el selector: el color que se eligió ahí
    if (Number.isInteger(reserved)) return reserved;
    const used = new Set(others.map((x) => x.color).filter(Number.isInteger));
    for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i;
    return others.length % CLASS_COLORS.length;
};
const paintClass = (cls, color) => { [...(st.design.consulted || []), ...(st.design.columns || [])].forEach((x) => { if (x.cls && foldCls(x.cls) === foldCls(cls)) x.color = color; }); };
const fmtByKind = (v, fmt) => {
    if (v === null || v === undefined) return '';
    const dec = (d) => Number(v).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
    if (fmt === 'int') return dec(0);
    if (fmt === 'dec1') return dec(1);
    if (fmt === 'dec2') return dec(2);
    if (fmt === 'money') return `$${dec(2)}`;
    return num(v);
};
function cycleClassColor(btn) {
    const c = st.design.consulted[Number(btn.dataset.anClscolor)];
    if (!c || !c.cls) { Dashboard.showToast(t('main.anColClassFirst'), 'error'); return; }
    const next = (Number.isInteger(c.color) ? c.color + 1 : 0) % CLASS_COLORS.length;
    paintClass(c.cls, next); st.picked.add(c.id); setDirty(); renderDesign();
}
const columnLetter = (index) => { let n = index + 1; let out = ''; while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); } return out; };
const fmtCell = (v, decimals) => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string') return v; // el resultado de un criterio puede ser un texto
    return decimals === null || decimals === undefined ? num(v) : Number(v).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};
const columnTitle = (c) => (c.origin ? t('main.anVaOriginHead') : c.siteSystem ? t('main.anSsHead') : c.costCenterSystem ? t('main.anCsHead') : c.group === 'reference' ? (c.dim ? t(`main.regDim_${c.dim}`) : c.label) : c.label);

// ---- los cambios de columnas esperan al «Actualizar» (Daniel, 2026-11-27) --------------------------------------------------------------------------------------------------------
// Agregar, quitar o cambiar una columna (o las columnas base) ya no vuelve a armar el análisis en cada cambio: queda como «cambio sin aplicar» sobre la copia de trabajo (st.design) y todo se guarda junto, una sola vez, al dar «Actualizar».
// Lo guardado en el análisis es st.analysis.design; la tabla muestra lo último que se armó. Los cambios sin aplicar se recuerdan en esta pestaña (sessionStorage) por si se recarga la página.
// Lo que solo cambia cómo se VE una columna (nombre, clasificación, formato) no espera: se guarda al momento (columns-meta y format/column) y no entra en los cambios sin aplicar.
const canon = (v) => JSON.stringify(v, (k, val) => (val && typeof val === 'object' && !Array.isArray(val) ? Object.fromEntries(Object.keys(val).sort().map((x) => [x, val[x]])) : val));
const sameJson = (a, b) => canon(a) === canon(b);
// «De varios archivos»: los archivos de las llaves, cómo entran los renglones y si va la columna «Archivo de origen» (sin archivos extra todo queda en blanco: igual que antes)
const baseFilesSig = (d) => ((d && Array.isArray(d.baseFiles) && d.baseFiles.length) ? { files: d.baseFiles, mode: d.baseMode === 'intersect' ? 'intersect' : 'union', origin: d.baseOrigin !== false } : null);
const workLists = (d) => ({ columns: (d && d.columns) || [], added: (d && d.added) || [], base: (d && d.base) || [], dedupe: (d && d.dedupe) || 'sin', baseFiles: (d && d.baseFiles) || [], baseMode: (d && d.baseMode) || 'union', baseOrigin: !(d && d.baseOrigin === false) });
const workKey = () => `anWork:${st.id}`;
function pendingInfo() {
    const saved = (st.analysis && st.analysis.design) || {}; const work = st.design || {};
    const out = { removed: new Set(), isnew: new Set(), edited: new Set(), baseChanged: false, total: 0 };
    [['f', 'columns'], ['a', 'added']].forEach(([p, field]) => {
        const before = saved[field] || []; const after = work[field] || [];
        const now = new Map(after.map((x) => [x.id, x]));
        before.forEach((x) => { const y = now.get(x.id); if (!y) out.removed.add(`${p}:${x.id}`); else if (!sameJson(x, y)) out.edited.add(`${p}:${x.id}`); });
        const had = new Set(before.map((x) => x.id));
        after.forEach((x) => { if (!had.has(x.id)) out.isnew.add(`${p}:${x.id}`); });
    });
    out.baseChanged = !sameJson(saved.base || [], work.base || []) || (saved.dedupe || 'sin') !== (work.dedupe || 'sin') || !sameJson(baseFilesSig(saved), baseFilesSig(work));
    out.total = out.removed.size + out.isnew.size + out.edited.size + (out.baseChanged ? 1 : 0);
    return out;
}
function persistWork() {
    try { if (pendingInfo().total) sessionStorage.setItem(workKey(), JSON.stringify({ saved: workLists(st.analysis.design), work: workLists(st.design) })); else sessionStorage.removeItem(workKey()); } catch { /* sin memoria del navegador: solo no se recuerdan al recargar */ }
}
function restoreWork() {
    if (!st.canCreate || !st.design) return;
    try {
        const raw = sessionStorage.getItem(workKey()); if (!raw) return;
        const o = JSON.parse(raw);
        if (!sameJson(o.saved, workLists(st.analysis.design))) { sessionStorage.removeItem(workKey()); return; } // el análisis cambió desde entonces: esos cambios ya no aplican
        Object.assign(st.design, o.work);
    } catch { /* nada */ }
}
window.addEventListener('beforeunload', (event) => { if (!st.leaving && st.canCreate && st.analysis && pendingInfo().total) { event.preventDefault(); event.returnValue = ''; } }); // cambios sin aplicar: el navegador pregunta antes de salir
function afterStage() { persistWork(); renderAddedBar(); }
// Las fichas de la franja: primero las columnas de archivo (⊞) y luego las agregadas (ƒ, ?); las quitadas sin aplicar siguen en su lugar (con «deshacer») y las nuevas van al final de su grupo.
function barEntries(live) {
    const saved = st.analysis.design; const work = live ? st.design : st.analysis.design; const p = live ? pendingInfo() : null;
    const out = [];
    [['f', 'columns'], ['a', 'added']].forEach(([kind, field]) => {
        const before = saved[field] || []; const after = work[field] || [];
        const now = new Map(after.map((x) => [x.id, x]));
        before.forEach((x) => { const key = `${kind}:${x.id}`; const y = now.get(x.id); out.push({ kind, id: x.id, key, item: y || x, status: !y ? 'removed' : (p && p.edited.has(key) ? 'edited' : 'saved') }); });
        const had = new Set(before.map((x) => x.id));
        after.forEach((x) => { if (!had.has(x.id)) out.push({ kind, id: x.id, key: `${kind}:${x.id}`, item: x, status: 'new' }); });
    });
    return out;
}
const entryByKey = (key) => (st.entries || []).find((e) => e.key === key);
const entryLabel = (e) => (e.kind === 'f' ? e.item.label : e.item.name);
function stageRemove(keys) {
    const f = new Set(); const a = new Set();
    keys.forEach((k) => { (k[0] === 'f' ? f : a).add(k.slice(2)); });
    st.design.columns = (st.design.columns || []).filter((c) => !f.has(c.id));
    st.design.added = (st.design.added || []).filter((x) => !a.has(x.id));
    afterStage();
}
function stageUndo(key) {
    const field = key[0] === 'f' ? 'columns' : 'added'; const id = key.slice(2);
    const saved = st.analysis.design[field] || []; const idx = saved.findIndex((x) => x.id === id);
    const list = st.design[field] || [];
    if (idx < 0 || list.some((x) => x.id === id)) return;
    let at = 0;
    for (let i = idx - 1; i >= 0; i -= 1) { const j = list.findIndex((x) => x.id === saved[i].id); if (j >= 0) { at = j + 1; break; } } // vuelve a su lugar: después de la anterior que sigue ahí
    list.splice(at, 0, JSON.parse(JSON.stringify(saved[idx])));
    st.design[field] = list;
    afterStage();
}
function discardPending() {
    const saved = JSON.parse(JSON.stringify(workLists(st.analysis.design)));
    Object.assign(st.design, saved);
    st.sel.clear(); st.bulkOpen = false;
    afterStage();
}
// Quitar una columna que usan fórmulas las deja vacías (#REF!): se avisa cuáles (las fórmulas que se quitan junto con ella no cuentan).
async function confirmRemoval(keys) {
    const gone = new Set(keys);
    const keyOf = (k) => (k[0] === 'f' ? `c_${k.slice(2)}` : `a_${k.slice(2)}`);
    const users = new Map();
    (st.design.added || []).forEach((a) => {
        if (gone.has(`a:${a.id}`)) return;
        const json = JSON.stringify(a);
        keys.forEach((k) => { if (json.includes(`"col":"${keyOf(k)}"`)) { if (!users.has(k)) users.set(k, []); users.get(k).push(a.name); } });
    });
    if (!users.size) return true;
    const lines = [...users.entries()].map(([k, names]) => { const e = entryByKey(k); return t('main.anRemoveUsedLine', { name: e ? entryLabel(e) : k, users: names.join(', ') }); });
    return Dashboard.confirm(`${lines.join(' ')} ${t('main.anRemoveUsedConfirm')}`);
}
async function removeFileColumn(id) { const k = `f:${id}`; if (await confirmRemoval([k])) stageRemove([k]); }
async function removeAdded(id) { const k = `a:${id}`; if (await confirmRemoval([k])) stageRemove([k]); }
// «Eliminar columna» del ⋮ del encabezado (Daniel, 2026-12-04): hace lo mismo que la ✕ de su ficha (avisa si otras fórmulas la usan y espera al «Actualizar», con «deshacer» y «Descartar»).
// Solo las columnas que tienen ficha (consultadas ⊞ y agregadas ƒ), igual que el nombre y la clasificación del panel; las llaves y columnas base se quitan desde «Columnas base».
function panelRemovableKey(col) {
    if (!st.canCreate || !(st.extraction && st.extraction.live) || !st.design || col.group === 'reference') return null;
    const isFile = col.group === 'consulted'; const id = String(col.key).slice(2);
    return ((isFile ? st.design.columns : st.design.added) || []).some((x) => x.id === id) ? `${isFile ? 'f' : 'a'}:${id}` : null;
}
async function removeFromPanel(col) {
    const k = panelRemovableKey(col);
    if (!k || !(await confirmRemoval([k]))) return;
    stageRemove([k]);
    Dashboard.showToast(t('main.anColRemoveStaged', { name: col.label }), 'info');
}
// El acomodo original de las columnas (layout = { order, hidden, pinned, widths } o null para quitarlo): lo guarda el servidor en el análisis y lo ve quien lo abra.
async function saveOriginalLayout(layout) {
    const res = await fetch(`${API}/${st.id}/layout`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ layout }) });
    if (!res.ok) throw new Error('layout failed');
    const body = await res.json();
    const saved = body.layout || undefined;
    if (st.analysis.design) st.analysis.design.layout = saved;
    if (st.design) st.design.layout = saved; // la copia de trabajo también (no se pierde al guardar las columnas)
}
async function saveAdded(list) { st.design.added = list; afterStage(); }
async function saveColumns(columns, extra = {}) {
    st.design.columns = columns;
    if (extra.base) st.design.base = extra.base;
    if (extra.dedupe) st.design.dedupe = extra.dedupe;
    if (extra.baseFiles !== undefined) { // las llaves de varios archivos (o vuelven a ser de un archivo con la lista vacía)
        if (extra.baseFiles.length) { st.design.baseFiles = extra.baseFiles; st.design.baseMode = extra.baseMode; st.design.baseOrigin = extra.baseOrigin; st.design.dedupe = 'sin'; } else { delete st.design.baseFiles; delete st.design.baseMode; delete st.design.baseOrigin; }
    }
    // el mismo nombre lleva el mismo color: también en las columnas de Operación y Criterio (antes lo hacía el servidor al guardar; ahora se guardan juntas al Actualizar)
    if (extra.paint && extra.paint.cls) (st.design.added || []).forEach((a) => { if (a.cls && foldCls(a.cls) === foldCls(extra.paint.cls)) a.color = extra.paint.color; });
    if (st.broken && !st.data) { repairApply(); return; } // arreglando una columna que ya no se podía leer: no hay barra de fichas ni «Actualizar», así que se guarda y se vuelve a abrir
    afterStage();
}
// «Actualizar»: guarda juntos los cambios sin aplicar (columnas y columnas base, luego las agregadas) y vuelve a abrir el análisis con todo.
async function commitPending() {
    const p = pendingInfo();
    if (!p.total) return;
    const saved = st.analysis.design; const work = st.design;
    const send = async (path, body) => {
        const res = await fetch(`${API}/${st.id}/${path}`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
        st.analysis = out.analysis;
    };
    if (p.baseChanged || !sameJson(saved.columns || [], work.columns || [])) await send('columns', { columns: work.columns || [], ...(p.baseChanged ? { base: work.base, dedupe: work.dedupe, baseFiles: work.baseFiles || [], baseMode: work.baseMode, baseOrigin: work.baseOrigin } : {}) });
    if (!sameJson((st.analysis.design.added) || [], work.added || [])) await send('added', { added: work.added || [] });
    st.design = JSON.parse(JSON.stringify(st.analysis.design));
    persistWork();
}
// Los datos de una columna por su ficha: «f:ID» → c_ID, «a:ID» → a_ID.
const dataKeyOfEntry = (key) => (key[0] === 'f' ? `c_${key.slice(2)}` : `a_${key.slice(2)}`);
// Nombre y clasificación se guardan al momento (no hace falta «Actualizar»): items = [{ kind: 'f' | 'a', id, label?, cls?, color? }]
async function saveMeta(items) {
    const res = await fetch(`${API}/${st.id}/columns-meta`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
    st.analysis = out.analysis;
    items.forEach((it) => { // la copia de trabajo solo toma nombre y clasificación: lo demás que esté sin aplicar se queda como estaba
        const target = (it.kind === 'f' ? st.design.columns : st.design.added || []).find((x) => x.id === it.id);
        if (!target) return;
        if (it.label !== undefined) { if (it.kind === 'f') target.label = it.label; else target.name = it.label; }
        if (it.cls !== undefined) { if (it.cls) { target.cls = it.cls; if (it.color !== undefined) target.color = it.color; } else { delete target.cls; delete target.color; } }
    });
    persistWork();
}
function reloadFile() { st.leaving = true; location.reload(); } // el motor de tablas no cambia el encabezado de una tabla ya iniciada: se vuelve a abrir (los cambios sin aplicar se recuerdan)
// ---- seleccionar varias columnas para editarlas o quitarlas juntas (Daniel, 2026-11-27) ----
function toggleSel(key, range) {
    const list = (st.entries || []).filter((e) => e.status !== 'removed');
    const at = list.findIndex((e) => e.key === key);
    if (range && st.lastPick >= 0 && at >= 0) { for (let i = Math.min(st.lastPick, at); i <= Math.max(st.lastPick, at); i += 1) st.sel.add(list[i].key); } // Mayús + clic: de la última marcada hasta esta
    else if (st.sel.has(key)) st.sel.delete(key); else st.sel.add(key);
    st.lastPick = at;
    renderAddedBar();
}
const selectedKeys = () => [...st.sel].filter((k) => { const e = entryByKey(k); return e && e.status !== 'removed'; });
function endSelection() { st.selMode = false; st.sel.clear(); st.bulkOpen = false; st.lastPick = -1; renderAddedBar(); }
function renderSelBar() {
    const bar = document.getElementById('an-selbar'); const panel = document.getElementById('an-editpanel');
    if (!bar || !panel) return;
    const live = !!(st.extraction && st.extraction.live);
    const on = st.selMode && st.canCreate && live && st.tab === 'file' && st.data;
    const keys = on ? selectedKeys() : [];
    bar.hidden = !on || !keys.length;
    // «De dónde salen… (N)»: solo si entre lo marcado hay columnas de un archivo de tabla libre (las únicas que salen de una familia «Exist», «Costo»…)
    const srcCols = keys.filter((k) => k[0] === 'f').map((k) => ((st.design && st.design.columns) || []).find((c) => c.id === k.slice(2))).filter(Boolean);
    const canSrc = !!window.AnOrigen && srcCols.some((c) => { const r = (st.sources || []).find((x) => x.key === c.registry); return !!r && r.kind === 'tabla' && window.AnOrigen.families(r).length > 0; });
    const sourceBtn = canSrc ? `<button type="button" class="btn btn-secondary" data-an-bulksource data-help-key="anOrigen"><i class="bx bx-transfer" aria-hidden="true"></i> ${esc(t('main.anSrcBtnSel', { n: keys.length }))}</button>` : '';
    if (!bar.hidden) bar.innerHTML = `<span><b>${esc(t('main.anSelCount', { n: keys.length }))}</b></span><button type="button" class="btn btn-secondary" data-an-selall data-help-key="analisis_selAll">${esc(t('main.anSelAll'))}</button><button type="button" class="btn btn-secondary" data-an-selnone data-help-key="analisis_selNone">${esc(t('main.anSelNone'))}</button><span class="an-selbar-sp"></span><button type="button" class="btn btn-secondary" data-an-bulkedit data-help-key="analisis_bulkEdit"><i class="bx bx-edit" aria-hidden="true"></i> ${esc(t('main.anBulkEdit', { n: keys.length }))}</button>${sourceBtn}<button type="button" class="btn btn-secondary an-danger" data-an-bulkremove data-help-key="analisis_bulkRemove"><i class="bx bx-trash" aria-hidden="true"></i> ${esc(t('main.anBulkRemove', { n: keys.length }))}</button><button type="button" class="btn btn-secondary" data-an-seldone data-help-key="analisis_selDone">${esc(t('main.anSelDone'))}</button>`;
    panel.hidden = !(on && st.bulkOpen && keys.length);
    if (panel.hidden) { panel.innerHTML = ''; delete panel.dataset.keys; return; }
    if (panel.dataset.keys === keys.join('|')) return; // el panel se arma una vez por selección: no se borra lo que se está escribiendo
    panel.dataset.keys = keys.join('|');
    const hasFile = keys.some((k) => k[0] === 'f');
    const aggs = ['sum', 'avg', 'min', 'max', 'count', 'first'];
    panel.innerHTML = `<h4>${esc(t('main.anBulkTitle', { n: keys.length }))}</h4>
        <div class="an-f2">
            <div><label for="an-bk-mode">${esc(t('main.anBulkCls'))}</label><div class="an-bk-row"><select id="an-bk-mode" data-help-key="analisis_bulkMode"><option value="keep">${esc(t('main.anBulkKeep'))}</option><option value="set">${esc(t('main.anBulkClsSet'))}</option><option value="none">${esc(t('main.anBulkClsNone'))}</option></select><input type="text" id="an-bk-cls" data-help-key="analisis_bulkCls" maxlength="40" autocomplete="off" list="an-bk-cls-list" placeholder="${esc(t('main.anBulkClsPh'))}" disabled><datalist id="an-bk-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div><small class="an-bk-note">${esc(t('main.anBulkNowNote'))}</small></div>
            <div><label>${esc(t('main.anBulkFormat'))}</label><div><button type="button" class="btn btn-secondary" data-an-bulkfmt data-help-key="analisis_bulkFmt"><i class="bx bx-slider-alt" aria-hidden="true"></i> ${esc(t('main.anBulkFormatBtn'))}</button></div><small class="an-bk-note">${esc(t('main.anBulkFmtNote'))}</small></div>
            ${hasFile ? `<div><label for="an-bk-agg">${esc(t('main.anBulkAgg'))}</label><select id="an-bk-agg" data-help-key="analisis_bulkAgg"><option value="">${esc(t('main.anBulkKeep'))}</option>${aggs.map((a) => `<option value="${a}">${esc(t(`main.an2Agg_${a}`))}</option>`).join('')}</select><small class="an-bk-note">${esc(t('main.anBulkWaitNote'))}</small></div>` : ''}
        </div>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-bulkapply data-help-key="analisis_bulkApply">${esc(t('main.anBulkApply'))}</button><button type="button" class="btn btn-secondary" data-an-bulkclose>${esc(t('main.regCancel'))}</button></div>`;
}
// El formato (número, celdas, encabezado) de varias columnas a la vez: el mismo cuadro del ⋮; cada cambio se aplica a todas las marcadas (solo lo que se toca, no borra el resto de cada una).
function openBulkFormat(anchor) {
    const keys = selectedKeys().map(dataKeyOfEntry).filter((k) => st.data && st.data.columns.some((c) => c.key === k));
    if (!keys.length || !window.FlexFormat) return;
    const FF = window.FlexFormat; let prev = {};
    FF.openMenu({
        anchor, title: t('main.anBulkFormatTitle', { n: keys.length }), note: t('main.anBulkFormatNote'), f: {},
        onChange: (f) => {
            const patch = {}; const clear = !Object.keys(f).length;
            new Set([...Object.keys(prev), ...Object.keys(f)]).forEach((k) => { if (!sameJson(prev[k], f[k])) patch[k] = f[k]; });
            prev = { ...f };
            keys.forEach((dk) => { const col = st.data.columns.find((c) => c.key === dk); if (col) setColumnFormat(col, clear ? {} : { ...(col.ff || {}), ...patch }, clear ? null : patch); });
            st.filePlan = fileCellPlan(st.data.columns);
            keys.forEach((dk) => { const col = st.data.columns.find((c) => c.key === dk); const idx = st.data.columns.indexOf(col); FF.restyleColumn(tableOf(FILE_TABLE), { key: colKeyOf(dk), fmt: col.ff, num: !!(st.filePlan[idx] && st.filePlan[idx].numeric) }, lang()); });
        },
    });
}
// col.ff = formato nuevo (sin las llaves que se quitaron) y se guarda en el análisis
function setColumnFormat(col, merged, patch) {
    const FF = window.FlexFormat;
    const next = { ...merged };
    if (patch) Object.keys(patch).forEach((k) => { if (patch[k] === undefined || patch[k] === null) delete next[k]; });
    if (FF.hasFormat(next)) col.ff = next; else delete col.ff;
    saveFileFormat(col.key, next);
}
async function applyBulk() {
    const keys = selectedKeys();
    if (!keys.length) return;
    const mode = (document.getElementById('an-bk-mode') || {}).value || 'keep';
    const typed = ((document.getElementById('an-bk-cls') || {}).value || '').trim();
    const agg = (document.getElementById('an-bk-agg') || {}).value || '';
    if (mode === 'set' && !typed) { Dashboard.showToast(t('main.anBulkClsNeed'), 'error'); return; }
    if (mode === 'keep' && !agg) { Dashboard.showToast(t('main.anBulkNothing'), 'info'); return; }
    if (agg) { // cómo juntar los valores cambia los DATOS: espera al «Actualizar»
        (st.design.columns || []).forEach((c) => { if (keys.includes(`f:${c.id}`)) c.agg = agg; });
        afterStage();
    }
    if (mode !== 'keep') { // clasificación: no cambia datos, se guarda al momento
        const items = keys.map((k) => {
            const e = entryByKey(k);
            return { kind: k[0], id: k.slice(2), cls: mode === 'set' ? typed : '', ...(mode === 'set' ? { color: colorOfClass(typed, e && e.item) } : {}) };
        });
        try { await saveMeta(items); } catch (err) { Dashboard.showToast(errorText(err.body), 'error'); return; }
        reloadFile();
        return;
    }
    st.bulkOpen = false; renderAddedBar();
    Dashboard.showToast(t('main.anBulkDone', { n: keys.length }), 'success');
}
// ---- el menú ⋮ de un encabezado: además del formato, nombre, clasificación y de dónde sale (Daniel, 2026-11-27) ----
function buildMetaExtra(col, menu) {
    if (!st.canCreate || !(st.extraction && st.extraction.live) || col.group === 'reference') return null;
    const isFile = col.group === 'consulted'; const kind = isFile ? 'f' : 'a'; const id = String(col.key).slice(2);
    const item = (isFile ? st.design.columns : st.design.added || []).find((x) => x.id === id);
    if (!item) return null;
    const label = isFile ? item.label : item.name;
    const wrap = document.createElement('div'); wrap.className = 'reg-fm-extra';
    let src = '';
    if (isFile) {
        // Daniel, 2026-12-01: «que me diga de dónde viene»: el archivo, la columna del archivo (la más reciente o una carga concreta), los periodos y cómo junta los valores (antes solo decía el archivo y «la más reciente»)
        const reg = (st.sources || []).find((x) => x.key === item.registry);
        const got = reg && reg.kind === 'tabla' && window.AnOrigen ? window.AnOrigen.describe(item, reg) : [];
        const rows = [[t(isAnKey(item.registry) ? 'main.anMetaAnalysis' : 'main.anMetaFile'), regName(registryByKey(item.registry)) || (isAnKey(item.registry) ? t('main.anRelGone') : item.registry)]];
        if (got.length) got.forEach((g) => rows.push([t('main.anMetaColumn'), g.live ? `«${g.fam}» · ⟳ ${t('main.anMetaSourceLive')}` : `«${g.fam}» · ${g.text}`]));
        else if ((item.live || []).length) rows.push([t('main.anMetaColumn'), `⟳ ${t('main.anMetaSourceLive')}`]);
        if (Array.isArray(item.periods) && item.periods.length) rows.push([t('main.anMetaPeriods'), periodsText(item.periods)]);
        if (item.agg) { const aggText = t(`main.anAgg_${item.agg}`); if (aggText && aggText !== `main.anAgg_${item.agg}`) rows.push([t('main.anMetaAgg'), aggText]); }
        src = `<div class="reg-fm-g an-meta-from"><small>${esc(t('main.anMetaSource'))}</small><dl class="an-src-list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><button type="button" class="reg-fm-clear" data-meta="source" data-help-key="analisis_metaSource">${esc(t('main.anMetaSourceBtn'))}</button></div>`;
    }
    // La fórmula de una columna agregada (Daniel, 2026-11-28, «Esta columna formulada, ¿cómo veo la fórmula?»): la misma «fórmula de Excel» que ya se ve dentro de su cuadro, ahora también en el ⋮ (el servidor la manda en cada columna agregada).
    // Con un cambio sin aplicar en la columna se ve la de la última vez que se armó el análisis, y se avisa. Comentarios y Selección no se calculan: no tienen fórmula.
    let fx = '';
    if (!isFile && col.formula) {
        const stale = pendingInfo().edited.has(`a:${id}`);
        fx = `<div class="reg-fm-g an-meta-fx" data-help-key="anMetaFormula"><small>${esc(t('main.anMetaFormula'))}</small><code class="an-meta-fx-code" tabindex="0">${esc(col.formula)}</code>${stale ? `<p class="reg-fm-note">${esc(t('main.anMetaFormulaStale'))}</p>` : ''}<button type="button" class="reg-fm-clear" data-meta="editcol" data-help-key="analisis_metaEditCol">${esc(t('main.anMetaFormulaEdit'))}</button></div>`;
    }
    wrap.innerHTML = `<div class="reg-fm-g"><small>${esc(t('main.anMetaName'))}</small><input type="text" maxlength="80" autocomplete="off" data-meta="label" data-help-key="analisis_metaLabel" aria-label="${esc(t('main.anMetaName'))}" value="${esc(label)}"></div>
        <div class="reg-fm-g"><small>${esc(t('main.anMetaCls'))}</small><input type="text" maxlength="40" autocomplete="off" data-meta="cls" data-help-key="analisis_metaCls" aria-label="${esc(t('main.anMetaCls'))}" list="an-meta-cls-list" placeholder="${esc(t('main.anBulkClsNone'))}" value="${esc(item.cls || '')}"><datalist id="an-meta-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
        <p class="reg-fm-note">${esc(t('main.anMetaNote'))}</p>${src}${fx}`;
    let busy = false;
    const commit = async () => {
        if (busy) return;
        const nextLabel = wrap.querySelector('[data-meta="label"]').value.trim(); const nextCls = wrap.querySelector('[data-meta="cls"]').value.trim();
        if (nextLabel === label && nextCls === (item.cls || '')) return;
        if (!nextLabel) { Dashboard.showToast(t('main.anErr_ADDED_NAME'), 'error'); wrap.querySelector('[data-meta="label"]').value = label; return; }
        busy = true;
        const it = { kind, id };
        if (nextLabel !== label) it.label = nextLabel;
        if (nextCls !== (item.cls || '')) { it.cls = nextCls; if (nextCls) it.color = colorOfClass(nextCls, item); }
        try { await saveMeta([it]); reloadFile(); } catch (err) { busy = false; Dashboard.showToast(errorText(err.body), 'error'); }
    };
    wrap.addEventListener('change', (event) => { if (event.target.dataset.meta === 'label' || event.target.dataset.meta === 'cls') commit(); });
    wrap.addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.dataset && event.target.dataset.meta) { event.preventDefault(); commit(); } });
    wrap.addEventListener('click', (event) => {
        if (event.target.closest('[data-meta="source"]')) { menu.close(); window.AnalysisPage.openFileColumn(id); }
        else if (event.target.closest('[data-meta="editcol"]')) { menu.close(); openAddedDialog(id); } // «Editar columna…»: el mismo cuadro de un clic en su ficha
    });
    return wrap;
}
// ---- el apartado «Columnas consultadas» (Daniel, 2026-11-27: «Archivo consultado → Categoría consultada → Columna consultada») y «Columnas agregadas» ----
// Las fichas dejan de ir revueltas con los botones: los botones van en una fila chica y las columnas en dos apartados. Las consultadas se ordenan por el ARCHIVO de donde salen (el registro), luego por su categoría (la Clasificación,
// la misma de la banda del encabezado y de su color; las que no tienen caen en «Sin clasificación») y al final la ficha de cada columna. Los archivos entran abiertos y las categorías cerradas; lo que la persona abre o cierra se
// recuerda en su navegador. Las agregadas (operación, criterio, comentarios) no tienen archivo: van en su propio apartado. Con pocas columnas consultadas se ven sueltas, sin niveles.
const CAT_MIN_CHIPS = 7;
const CAT_NONE = '__none';
const CAT_NONE_COLOR = '#8a7d94';
const catKeyOf = (e) => foldCls(e.item.cls) || CAT_NONE;
const catsStorageKey = () => `anCats:${st.id}`;
const filesStorageKey = () => `anFileTab:${st.id}`;
function loadFlags(key) { try { const o = JSON.parse(localStorage.getItem(key) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
function saveFlags(key, flags) {
    try {
        const on = Object.keys(flags || {}).filter((k) => flags[k]);
        if (on.length) localStorage.setItem(key, JSON.stringify(Object.fromEntries(on.map((k) => [k, true])))); else localStorage.removeItem(key);
    } catch { /* sin memoria del navegador: lo abierto no se recuerda */ }
}
const catOpenFlags = () => { if (!st.catOpen) st.catOpen = loadFlags(catsStorageKey()); return st.catOpen; }; // categorías abiertas
const fileTabKey = () => { if (st.fileTab === undefined) { try { st.fileTab = localStorage.getItem(filesStorageKey()) || ''; } catch { st.fileTab = ''; } } return st.fileTab; }; // el archivo que se ve (su pestaña); de fábrica, el primero
function setFileTab(k) { st.fileTab = k; st.fileCenter = true; try { localStorage.setItem(filesStorageKey(), k); } catch { /* sin memoria del navegador */ } renderAddedBar(); } // fileCenter: la tira de pestañas centra la que se eligió
// una columna entra en su categoría (la clasificación): la llave lleva el archivo, o ADD_TAB en las agregadas (la misma clasificación puede estar en dos lugares)
function pushCat(cats, catMap, prefix, e) {
    const ck = catKeyOf(e);
    if (!catMap.has(ck)) { const g = { k: `${prefix}|${ck}`, name: ck === CAT_NONE ? '' : String(e.item.cls || '').trim(), none: ck === CAT_NONE, color: CAT_NONE_COLOR, colored: false, list: [] }; catMap.set(ck, g); cats.push(g); }
    const g = catMap.get(ck); g.list.push(e);
    if (!g.none && !g.colored) { g.color = window.AnalysisKit.classColor(e.item.color); g.colored = window.AnalysisKit.hasClassColor(e.item.color); }
}
// las columnas consultadas por archivo y, dentro, por categoría; la llave de una categoría lleva su archivo
function groupFiles(list) {
    const order = []; const map = new Map();
    list.forEach((e) => {
        const fk = String(e.item.registry || '');
        if (!map.has(fk)) { map.set(fk, { key: fk, name: (window.AnalysisPage && regName(registryByKey(fk))) || (isAnKey(fk) ? t('main.anRelGone') : fk), list: [], cats: [], catMap: new Map() }); order.push(fk); }
        const f = map.get(fk); f.list.push(e);
        pushCat(f.cats, f.catMap, fk, e);
    });
    return order.map((k) => map.get(k));
}
// las columnas agregadas (operación, criterio, bloque, comentarios, selección) también llevan clasificación: se agrupan igual, en la pestaña fija «Agregados de Análisis»
const ADD_TAB = '__added';
function groupAdded(list) { const cats = []; const catMap = new Map(); list.forEach((e) => pushCat(cats, catMap, ADD_TAB, e)); return cats; }
const consultedEntries = () => (st.entries || []).filter((e) => e.kind === 'f');
const addedEntries = () => (st.entries || []).filter((e) => e.kind === 'a');
const isNested = () => consultedEntries().length >= CAT_MIN_CHIPS || addedEntries().length >= CAT_MIN_CHIPS;
const allCats = () => groupFiles(consultedEntries()).flatMap((f) => f.cats).concat(groupAdded(addedEntries()));
function toggleCat(k) { const f = catOpenFlags(); f[k] = !f[k]; saveFlags(catsStorageKey(), f); renderAddedBar(); }
function setAllCats(open) {
    const f = catOpenFlags();
    allCats().forEach((g) => { f[g.k] = open; });
    saveFlags(catsStorageKey(), f); renderAddedBar();
}
function markCat(k) { // «Marcar todas» de una categoría (o «Quitar marcas» si ya están todas), también con la categoría contraída
    const g = allCats().find((x) => x.k === k); if (!g) return;
    const list = g.list.filter((e) => e.status !== 'removed');
    const every = list.length && list.every((e) => st.sel.has(e.key));
    list.forEach((e) => { if (every) st.sel.delete(e.key); else st.sel.add(e.key); });
    renderAddedBar();
}
function markAll() { // «Marcar todo» (o «Quitar marcas» si ya están todas): todas las columnas del análisis, de todas las pestañas; las quitadas sin aplicar no se marcan
    const list = (st.entries || []).filter((e) => e.status !== 'removed');
    const every = list.length && list.every((e) => st.sel.has(e.key));
    list.forEach((e) => { if (every) st.sel.delete(e.key); else st.sel.add(e.key); });
    renderAddedBar();
}
// lo que cambió dentro de algo contraído (nuevas, quitadas, con cambios sin aplicar) se ve en su encabezado
function catBadges(list) {
    const count = (x) => list.filter((e) => e.status === x).length;
    const bit = (n, cls, one, many) => (n ? `<span class="an-catbd ${cls}">${esc(n === 1 ? t(one) : t(many, { n }))}</span>` : '');
    return bit(count('new'), 'is-new', 'main.anCatNew1', 'main.anCatNewN') + bit(count('removed'), 'is-removed', 'main.anCatRemoved1', 'main.anCatRemovedN') + bit(count('edited'), 'is-edited', 'main.anCatEdited1', 'main.anCatEditedN');
}
const colsText = (n) => (n === 1 ? t('main.anCatCount1') : t('main.anCatCountN', { n }));
// «Relación de Consultas de Archivos» (Daniel, 2026-11-28): una sola pieza con las pestañas en la misma línea del título; la PRIMERA es fija, «Agregados de Análisis» (las columnas que armas en el análisis), y luego una por archivo
// (forma C de la maqueta). Dentro de cada pestaña, sus categorías en una fila y, debajo, las fichas de las categorías abiertas (cada grupo con el punto de su color). Con pocas columnas las categorías van abiertas y sin interruptor;
// si lo único que hay es «Sin clasificación», las fichas van sueltas. Cerrada con la flecha de la pastilla «Análisis», no se ve nada de ella.
function renderCatBody(cats, nested, chip, pick) {
    if (!cats.length) return '<div class="an-ftab-body"></div>';
    if (!nested && cats.length === 1 && cats[0].none) return `<div class="an-ftab-body"><div class="an-catchips">${cats[0].list.map(chip).join('')}</div></div>`;
    const open = catOpenFlags();
    const pills = cats.map((g) => {
        const isOpen = !nested || !!open[g.k]; const selectable = g.list.filter((e) => e.status !== 'removed'); const picked = selectable.filter((e) => st.sel.has(e.key)).length;
        const name = g.none ? t('main.anCatNone') : g.name;
        const label = `<i class="an-dot" style="background:${esc(g.color)}" aria-hidden="true"></i>${esc(name)}<small>${g.list.length}${pick && picked ? ` · ${esc(t('main.anCatPicked', { n: picked }))}` : ''}</small>${isOpen ? '' : catBadges(g.list)}`;
        const pill = nested ? `<button type="button" class="an-cpill${isOpen ? ' is-on' : ''}" data-an-cat="${esc(g.k)}" aria-expanded="${isOpen ? 'true' : 'false'}" data-help-key="anCategorias">${label}</button>` : `<span class="an-cpill is-on" data-help-key="anCategorias">${label}</span>`;
        const mark = pick && selectable.length ? `<button type="button" class="btn btn-secondary an-sm" data-an-catmark="${esc(g.k)}" data-help-key="analisis_catMark">${esc(t(picked === selectable.length ? 'main.anCatUnmark' : 'main.anCatMark'))}</button>` : '';
        return `<span class="an-cpillwrap">${pill}${mark}</span>`;
    }).join('');
    const blocks = cats.filter((g) => !nested || open[g.k]).map((g) => `<div class="an-copen"><i class="an-dot" style="background:${esc(g.color)}" aria-hidden="true"></i><span class="an-catchips">${g.list.map(chip).join('')}</span></div>`).join('');
    return `<div class="an-ftab-body"><div class="an-cpills">${pills}</div>${blocks}</div>`;
}
function renderRelationPanel(consulted, added, chip, pick, editable) {
    if (!consulted.length && !added.length) return '';
    const files = groupFiles(consulted);
    const countText = `${colsText(consulted.length)} · ${esc(files.length === 1 ? t('main.anPanelFile1') : t('main.anPanelFilesN', { n: files.length }))}`;
    if (panelShut() && !pick) return ''; // cerrado: se esconde todo, también el resumen; solo queda la flecha de la pastilla «Análisis» para volver a abrirlo
    const wanted = fileTabKey();
    const addOn = wanted === ADD_TAB || !files.length; // de fábrica abre el primer archivo; después, la pestaña que la persona usó por última vez
    const active = addOn ? null : (files.find((f) => f.key === wanted) || files[0]);
    // El nombre va en su propio <span> (data-full = completo, data-short = versión corta de la fija): layoutFileTabs() lo abrevia si no cabe y el title lo muestra completo.
    const tab = (cls, attr, on, label, n, list, extra = '') => `<button type="button" class="an-ftab${cls}${on ? ' is-on' : ''}" role="tab" aria-selected="${on ? 'true' : 'false'}" title="${label}" data-help-key="${cls.includes('is-fixed') ? 'analisis_addedTab' : 'analisis_fileTab'}" ${attr}><span class="an-fnm" data-full="${label}"${extra}>${label}</span><small>${n}</small>${on ? '' : catBadges(list)}</button>`;
    // «Pestañas de archivos cuando son muchas» (Daniel, 2026-11-28): la pestaña fija queda a la izquierda y las de archivo van en una tira que se reparte el ancho, abrevia y, si no cabe, se desliza (con flechas ‹ ›)
    const fileTabs = files.map((f) => tab('', `data-an-filetab="${esc(f.key)}"`, f === active, esc(f.name), f.list.length, f.list)).join('');
    const strip = files.length ? `<span class="an-ftabs-sep" aria-hidden="true"></span><div class="an-fstrip"><button type="button" class="an-farrow an-fl" data-an-farrow="-1" tabindex="-1" data-help-key="analisis_tabsArrow" aria-label="${esc(t('main.anTabsPrev'))}" title="${esc(t('main.anTabsPrev'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button><div class="an-fscroll">${fileTabs}</div><button type="button" class="an-farrow an-fr" data-an-farrow="1" tabindex="-1" data-help-key="analisis_tabsArrow" aria-label="${esc(t('main.anTabsNext'))}" title="${esc(t('main.anTabsNext'))}"><i class="bx bx-chevron-right" aria-hidden="true"></i></button></div>` : '';
    const tabs = `<div class="an-ftabs" role="tablist">${tab(' is-fixed', `data-an-filetab="${ADD_TAB}"`, addOn, esc(t('main.anPanelAdded')), added.length, added, ` data-short="${esc(t('main.anPanelAddedShort'))}"`)}${strip}</div>`;
    const head = `<header class="an-panel-h" data-help-key="anColumnas"><b>${esc(t('main.anPanelConsulted'))}</b><small>${countText}</small>${tabs}</header>`;
    // «Cambiar de dónde salen…» (Daniel, 2026-11-28): dentro de la pestaña abierta de un archivo de tabla libre, arriba de sus columnas (no en «Agregados de Análisis»); trae todas las columnas de ese archivo
    const srcReg = !addOn && editable && window.AnOrigen ? (st.sources || []).find((r) => r.key === active.key) : null;
    const srcHead = srcReg && srcReg.kind === 'tabla' && window.AnOrigen.families(srcReg).length
        ? `<div class="an-tbhead"><b>${esc(active.name)}</b><small>${esc(colsText(active.list.length))}</small><span class="an-tbhead-sp"></span><button type="button" class="btn btn-secondary an-sm" data-an-regsource="${esc(active.key)}" data-help-key="anOrigen"><i class="bx bx-transfer" aria-hidden="true"></i> ${esc(t('main.anSrcBtnTab'))}</button></div>` : '';
    const body = addOn ? renderCatBody(groupAdded(added), added.length >= CAT_MIN_CHIPS, chip, pick) : srcHead + renderCatBody(active.cats, consulted.length >= CAT_MIN_CHIPS, chip, pick);
    return `<section class="an-panel">${head}${body}</section>`;
}
// ---- Pestañas de archivos cuando son muchas (Daniel, 2026-11-28, «Sí a las recomendadas») ----------------------------------------------------------------------------------------------
// La tira de pestañas de archivo ocupa UNA línea: si caben junto al título se ven como siempre; si no, bajan a su propia línea; si aún no caben se reparten el ancho y abrevian el nombre por palabras («Cons. Hosp. Norte 2025»);
// y si ni abreviadas caben (11 rem cada una) se deslizan de lado a lado (rueda, arrastre, dedo o las flechas ‹ ›). La pestaña activa muestra su nombre completo (hasta 15.5 rem); «Agregados de Análisis» no se desliza y en un ancho
// corto se abrevia a «Agregados». El cálculo está en TabStrip.js (se prueba sin navegador); aquí solo se mide y se pone.
let tabsCanvas = null; let tabsRO = null; let tabsW = 0; let tabsTimer = null;
function fileTabsEdges(panel) {
    const sc = panel.querySelector('.an-fscroll'); const strip = panel.querySelector('.an-fstrip');
    if (!sc || !strip) return;
    strip.classList.toggle('can-l', sc.scrollLeft > 2);
    strip.classList.toggle('can-r', sc.scrollLeft < sc.scrollWidth - sc.clientWidth - 2);
}
function centerFileTab(sc, tab, smooth) { sc.scrollTo({ left: Math.max(0, tab.offsetLeft - (sc.clientWidth - tab.offsetWidth) / 2), behavior: smooth ? 'smooth' : 'auto' }); }
function layoutFileTabs() {
    const bar = document.getElementById('an-added-bar'); const panel = bar && !bar.hidden ? bar.querySelector('.an-panel') : null;
    if (!panel || !panel.offsetWidth || typeof TabStrip === 'undefined') return;
    const line = panel.querySelector('.an-ftabs'); const fixedNm = panel.querySelector('.an-ftab.is-fixed .an-fnm');
    if (!line || !fixedNm) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // en un ancho corto (celular) la pestaña fija se abrevia a «Agregados» para dejarle lugar a las demás
    panel.classList.add('an-own'); const lineW = line.clientWidth; panel.classList.remove('an-own');
    fixedNm.textContent = lineW < 27.5 * rem && fixedNm.dataset.short ? fixedNm.dataset.short : fixedNm.dataset.full;
    const sc = panel.querySelector('.an-fscroll'); const strip = panel.querySelector('.an-fstrip');
    if (!sc || !strip) return;
    const tabs = [...sc.querySelectorAll('.an-ftab')];
    const nameOf = (tab) => tab.querySelector('.an-fnm');
    tabs.forEach((tab) => { tab.style.width = ''; nameOf(tab).textContent = nameOf(tab).dataset.full; }); // medir con el nombre completo
    const naturals = tabs.map((tab) => tab.offsetWidth);
    const chromes = tabs.map((tab) => tab.offsetWidth - nameOf(tab).offsetWidth); // lo que gasta cada una sin su nombre (relleno, borde, cuenta y avisos)
    const gap = 0.4 * rem;
    const availOf = () => { sc.style.flexBasis = '0'; strip.style.flexBasis = '0'; const w = Math.floor(strip.clientWidth); sc.style.flexBasis = ''; strip.style.flexBasis = ''; return w; };
    const total = naturals.reduce((s, w) => s + w, 0) + gap * Math.max(0, tabs.length - 1);
    panel.classList.remove('an-own');
    let avail = availOf();
    if (total > avail) { panel.classList.add('an-own'); avail = availOf(); } // no cabe junto al título: la tira baja a su propia línea y usa todo el ancho
    const plan = TabStrip.plan({ naturals, avail, gap, minW: 11 * rem, active: tabs.findIndex((tab) => tab.classList.contains('is-on')), activeMax: 15.5 * rem });
    if (plan.widths) {
        if (!tabsCanvas) tabsCanvas = document.createElement('canvas').getContext('2d');
        tabsCanvas.font = getComputedStyle(nameOf(tabs[0])).font;
        const textW = (s) => tabsCanvas.measureText(s).width;
        tabs.forEach((tab, i) => {
            const w = Math.floor(plan.widths[i]); tab.style.width = `${w}px`;
            const nm = nameOf(tab);
            nm.textContent = w >= naturals[i] - 0.5 ? nm.dataset.full : TabStrip.shorten(nm.dataset.full, w - chromes[i] - 1, textW, 'words');
        });
    }
    panel.dataset.tabsMode = plan.mode;
    const on = sc.querySelector('.an-ftab.is-on');
    if (st.fileCenter || st.fileScroll === undefined) { // al elegir una pestaña (o la primera vez) se centra la activa
        const smooth = st.fileCenter && typeof st.fileScroll === 'number';
        if (smooth) sc.scrollLeft = st.fileScroll;
        if (on) centerFileTab(sc, on, smooth);
        st.fileCenter = false;
    } else sc.scrollLeft = st.fileScroll;
    if (!sc.dataset.wired) { sc.dataset.wired = '1'; sc.addEventListener('scroll', () => { st.fileScroll = sc.scrollLeft; fileTabsEdges(panel); }, { passive: true }); }
    st.fileScroll = sc.scrollLeft;
    fileTabsEdges(panel);
}
function watchFileTabs() {
    const panel = document.querySelector('#an-added-bar .an-panel');
    if (!panel || typeof ResizeObserver === 'undefined') return;
    if (!tabsRO) tabsRO = new ResizeObserver(() => { const p = document.querySelector('#an-added-bar .an-panel'); if (p && p.offsetWidth !== tabsW) { tabsW = p.offsetWidth; layoutFileTabs(); } });
    tabsRO.disconnect(); tabsW = panel.offsetWidth; tabsRO.observe(panel);
}
window.addEventListener('resize', () => { clearTimeout(tabsTimer); tabsTimer = setTimeout(layoutFileTabs, 80); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layoutFileTabs()); // con la letra ya cargada las medidas son las buenas
// deslizar con el ratón: arrastrar (un arrastre no cuenta como clic en una pestaña) y la rueda; las flechas ‹ › están en el clic de abajo
let tabDrag = null;
document.addEventListener('pointerdown', (event) => {
    st.fileDragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const sc = event.target.closest && event.target.closest('.an-fscroll');
    if (sc && sc.scrollWidth > sc.clientWidth + 1) tabDrag = { sc, x: event.clientX, left: sc.scrollLeft, moved: false };
});
window.addEventListener('pointermove', (event) => {
    if (!tabDrag) return;
    const d = event.clientX - tabDrag.x;
    if (!tabDrag.moved && Math.abs(d) > 4) { tabDrag.moved = true; tabDrag.sc.classList.add('is-drag'); }
    if (tabDrag.moved) tabDrag.sc.scrollLeft = tabDrag.left - d;
});
window.addEventListener('pointerup', () => { if (!tabDrag) return; tabDrag.sc.classList.remove('is-drag'); st.fileDragged = tabDrag.moved; tabDrag = null; });
document.addEventListener('click', (event) => { if (st.fileDragged) { st.fileDragged = false; if (event.target.closest('.an-fscroll')) { event.preventDefault(); event.stopPropagation(); } } }, true);
document.addEventListener('wheel', (event) => {
    const sc = event.target.closest && event.target.closest('.an-fscroll');
    if (!sc || sc.scrollWidth <= sc.clientWidth + 1 || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    if ((event.deltaY < 0 && sc.scrollLeft <= 0) || (event.deltaY > 0 && sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 1)) return; // en el borde la página sigue su camino
    event.preventDefault(); sc.scrollLeft += event.deltaY;
}, { passive: false });
document.addEventListener('keydown', (event) => { // flechas del teclado: de una pestaña a otra
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const tab = event.target.closest && event.target.closest('.an-ftab'); const list = tab && tab.closest('.an-ftabs');
    if (!list) return;
    const all = [...list.querySelectorAll('.an-ftab')]; const next = all[all.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1)];
    if (!next) return;
    event.preventDefault(); next.focus();
    const sc = next.closest('.an-fscroll'); if (sc) centerFileTab(sc, next, true);
});
// la franja de arriba del Archivo: «＋ Agregar columna», «Seleccionar» y las columnas ya agregadas (un clic las edita; ✕ las quita; los cambios esperan al «Actualizar»)
function renderAddedBar() {
    const bar = document.getElementById('an-added-bar'); const tools = document.getElementById('an-tools');
    if (!bar || !tools) return;
    if (st.tab !== 'file' || !st.extraction || !st.data) { bar.hidden = true; tools.hidden = true; syncTabTools(false); renderSelBar(); renderPendingBar(); return; }
    const live = !!(st.extraction && st.extraction.live);
    const editable = st.canCreate && live;
    const cols = st.data.columns || [];
    const letterOfKey = (key) => { const i = cols.findIndex((c) => c.key === key); return i < 0 ? '' : columnLetter(i); };
    const entries = barEntries(live);
    st.entries = entries;
    const pick = !!(st.selMode && editable);
    const pend = editable ? pendingInfo() : null;
    const chip = (e) => {
        const isFile = e.kind === 'f';
        const letter = e.status === 'new' ? '' : letterOfKey(dataKeyOfEntry(e.key));
        const icon = isFile ? '⊞' : (e.item.kind === 'criterion' ? '?' : (e.item.kind === 'comment' ? '✎' : (e.item.kind === 'select' ? '▾' : (e.item.kind === 'block' ? 'Σ' : 'ƒ'))));
        const picked = pick && st.sel.has(e.key);
        const cls = `an-addedchip${isFile ? ' an-filechip' : ''}${e.status !== 'saved' ? ` an-chip-${e.status}` : ''}${picked ? ' an-chip-picked' : ''}`;
        const attr = pick ? `data-an-pick="${esc(e.key)}"` : (isFile ? `data-an-editfile="${esc(e.id)}"` : `data-an-editcol="${esc(e.id)}"`);
        const title = pick ? t('main.anPickTitle') : t(isFile ? 'main.an2EditFileCol' : 'main.anAddedEditTitle');
        const tag = e.status === 'new' ? `<span class="an-chip-tag">${esc(t('main.anChipNew'))}</span>` : (e.status === 'edited' ? `<span class="an-chip-tag">${esc(t('main.anChipEdited'))}</span>` : '');
        const head = `<button type="button" ${attr} data-help-key="${pick ? 'analisis_chipPick' : (isFile ? 'analisis_chipEditFile' : 'analisis_chipEditCol')}" title="${esc(title)}"${editable && e.status !== 'removed' ? '' : ' disabled'}>${pick ? `<span class="an-chip-box" aria-hidden="true">${picked ? '☑' : '☐'}</span>` : ''}${icon} ${esc(entryLabel(e))} <small>${esc(letter)}</small></button>${tag}`;
        let tail = '';
        if (e.status === 'removed') tail = `<button type="button" class="an-chip-undo" data-an-undo="${esc(e.key)}" data-help-key="analisis_chipUndo">${esc(t('main.anChipUndo'))}</button>`;
        else if (editable && !pick) tail = `<button type="button" ${isFile ? 'data-an-delfile' : 'data-an-delcol'}="${esc(e.id)}" data-help-key="analisis_chipDel" aria-label="${esc(t(isFile ? 'main.an2RemoveFileCol' : 'main.anAddedRemove'))}" title="${esc(t(isFile ? 'main.an2RemoveFileCol' : 'main.anAddedRemove'))}"><i class="bx bx-x" aria-hidden="true"></i></button>`;
        return `<span class="${cls}">${head}${tail}</span>`;
    };
    // «＋ Agregar columna» (Daniel, 2026-12-07, diseño B): un solo botón sin menú; las dos preguntas («¿De dónde sale el dato?» y «¿Cómo?») se contestan en la ventana (AnAgregarColumna.js)
    const addMenu = st.canCreate ? `<span class="an-addwrap"><button type="button" class="btn btn-secondary an-sm" data-an-addcol data-help-key="anAddedBar"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddColumnFile'))}</button></span>` : '';
    // con lista propia (Daniel, 2026-12-03): «Columnas base ⌄» (llaves y columnas de la lista) y «Mi lista ⌄» (agregar, reemplazar o quitar códigos), junto a «＋ Agregar columna»
    const lmenu = (labelKey, help, items) => `<span class="an-addwrap"><button type="button" class="btn btn-secondary an-sm" data-an-lmenu aria-haspopup="true" data-help-key="${help}">${esc(t(labelKey))} <i class="bx bx-chevron-down" aria-hidden="true"></i></button><span class="an-addmenu an-lmenu" hidden>${items.map(([act, key, hint, hk]) => `<button type="button" data-an-lact="${act}" data-help-key="${hk}">${esc(t(key))}<small>${esc(t(hint))}</small></button>`).join('')}</span></span>`;
    const listMenus = isListAn() && editable
        ? lmenu('main.anLlBaseMenu', 'analisis_listBaseMenu', [['base', 'main.anLlBaseKey', 'main.anLlBaseKeyHint', 'analisis_baseKey'], ['base', 'main.anLlBaseCols', 'main.anLlBaseColsHint', 'analisis_baseAdd']])
          + lmenu('main.anLlListMenu', 'analisis_listMenu', [['add', 'main.anLlAdd', 'main.anLlAddHint', 'analisis_listAdd'], ['replace', 'main.anLlReplace', 'main.anLlReplaceHint', 'analisis_listReplace'], ['remove', 'main.anLlRemove', 'main.anLlRemoveHint', 'analisis_listRemove']])
        : '';
    const selBtn = editable && entries.filter((e) => e.status !== 'removed').length > 1 ? `<button type="button" class="btn btn-secondary an-sm${st.selMode ? ' an-on' : ''}" data-an-selmode aria-pressed="${st.selMode ? 'true' : 'false'}" data-help-key="anSelect"><i class="bx bx-select-multiple" aria-hidden="true"></i> ${esc(t('main.anSelectBtn'))}</button>` : '';
    // los botones en una sola fila chica (Daniel, 2026-11-27): agregar y seleccionar a la izquierda; actualizar y extraer a la derecha
    // «Marcar todo» (Daniel, 2026-11-28): desde el primer toque de «Seleccionar», junto al botón, con su cuenta; marca todas las columnas del análisis (de todas las pestañas) y pasa a «Quitar marcas»
    const markable = entries.filter((e) => e.status !== 'removed');
    const markedN = markable.filter((e) => st.sel.has(e.key)).length;
    const markAll = pick && markable.length ? `<button type="button" class="btn an-sm an-markall" data-an-markall data-help-key="anMarkAll">${esc(t(markedN === markable.length ? 'main.anCatUnmark' : 'main.anMarkAll'))}</button><span class="an-markcount" aria-live="polite">${t('main.anMarkCount', { n: `<b>${markedN}</b>`, total: markable.length })}</span>` : '';
    const nested = isNested();
    // «Contraer todo» / «Expandir todo» (Daniel, 2026-12-09, «para qué sirven, no veo que funcionen en nada»): abren o cierran las categorías del panel «Relación de Consultas de Archivos»; con el panel cerrado (la flecha de la pastilla «Análisis») no hay nada que ver, así que ahí no se ofrecen
    const ghost = nested && (!panelShut() || pick) ? `<button type="button" class="btn btn-secondary an-sm an-ghost" data-an-catcollapse data-help-key="analisis_catCollapseAll">${esc(t('main.anCatCollapseAll'))}</button><button type="button" class="btn btn-secondary an-sm an-ghost" data-an-catexpand data-help-key="analisis_catExpandAll">${esc(t('main.anCatExpandAll'))}</button>` : '';
    // «Actualizar» (Daniel, 2026-11-26): vuelve a cargar el análisis En vivo con lo que hay hoy (datos de los registros, fórmulas, columnas agregadas y, desde 2026-11-27, los cambios sin aplicar)
    const refreshBtn = live ? `<button type="button" class="btn btn-secondary an-sm" data-an-refresh data-help-key="anRefresh"><i class="bx bx-refresh" aria-hidden="true"></i> <span data-an-refresh-label>${esc(t('main.anRefresh'))}</span>${pend && pend.total ? ` <span class="an-badge">${pend.total}</span>` : ''}</button>` : '';
    const extractBtn = st.canExtract && st.analysis.status === 'active' ? `<button type="button" class="btn an-sm" data-an-extract data-help-key="anExtract"><i class="bx bx-export" aria-hidden="true"></i> ${esc(t('main.anExtract'))}</button>` : '';
    tools.innerHTML = `${addMenu}${listMenus}${selBtn}${markAll}${ghost}<span class="an-tools-sp"></span>${refreshBtn}${extractBtn}`;
    bar.innerHTML = renderRelationPanel(entries.filter((e) => e.kind === 'f'), entries.filter((e) => e.kind === 'a'), chip, pick, editable);
    tools.hidden = false;
    bar.hidden = false;
    layoutFileTabs(); watchFileTabs(); // las pestañas de archivo se reparten el ancho (y se vuelven a acomodar si la ventana cambia)
    syncTabTools(true, editable, entries.length > 0);
    renderSelBar();
    renderPendingBar();
}
function renderPendingBar() {
    const el = document.getElementById('an-pending');
    if (!el) return;
    const on = st.canCreate && st.tab === 'file' && st.data && st.extraction && st.extraction.live;
    const p = on ? pendingInfo() : null;
    el.hidden = !p || !p.total;
    if (el.hidden) { el.innerHTML = ''; return; }
    const bits = [];
    if (p.isnew.size) bits.push(t('main.anPendNew', { n: p.isnew.size }));
    if (p.removed.size) bits.push(t('main.anPendRemoved', { n: p.removed.size }));
    if (p.edited.size) bits.push(t('main.anPendEdited', { n: p.edited.size }));
    if (p.baseChanged) bits.push(t('main.anPendBase'));
    // los cambios de «de dónde sale» (Daniel, 2026-11-28): cada grupo «Exist → Existencia Total · 3 columnas» con su «deshacer»
    st.srcGroups = window.AnOrigen ? window.AnOrigen.diffGroups(((st.analysis && st.analysis.design) || {}).columns || [], (st.design && st.design.columns) || [], (k) => { const r = (st.sources || []).find((x) => x.key === k); return r && r.kind === 'tabla' ? window.AnOrigen.families(r) : []; }) : [];
    const srcList = st.srcGroups.length ? `<ul class="an-pending-src">${st.srcGroups.map((g, i) => `<li><span>${esc(t('main.anSrcPend', { from: g.from, to: g.to }))} · ${esc(t(g.ids.length === 1 ? 'main.anSrcPendN1' : 'main.anSrcPendN', { n: g.ids.length }))}</span><button type="button" class="an-pending-undo" data-an-srcundo="${i}" data-help-key="analisis_srcUndo">${esc(t('main.anSrcUndo'))}</button></li>`).join('')}</ul>` : '';
    el.innerHTML = `<span><b>${esc(t('main.anPendTitle', { n: p.total }))}</b> ${esc(bits.join(' · '))}. ${esc(t('main.anPendNote'))}</span><span class="an-pending-sp"></span><button type="button" class="btn btn-secondary" data-an-discard data-help-key="analisis_pendDiscard">${esc(t('main.anPendDiscard'))}</button><button type="button" class="btn" data-an-refresh data-help-key="anPending"><i class="bx bx-refresh" aria-hidden="true"></i> <span data-an-refresh-label>${esc(t('main.anPendGo'))}</span></button>${srcList}`;
}
function undoSourceGroup(i) {
    const g = (st.srcGroups || [])[i];
    if (!g || !window.AnOrigen) return;
    st.design.columns = window.AnOrigen.undoSource(st.design.columns || [], (st.analysis.design && st.analysis.design.columns) || [], g.ids);
    afterStage();
}
async function bulkRemove() {
    const keys = selectedKeys();
    if (!keys.length) return;
    if (!(await confirmRemoval(keys))) return;
    stageRemove(keys);
    st.sel.clear(); st.bulkOpen = false; renderAddedBar();
    Dashboard.showToast(t('main.anBulkRemoved', { n: keys.length }), 'info');
}
// ---- «Fórmula» en la ventana de Operación (Daniel, 2026-11-27, «la A»): escribir =H*I en vez de armar los pasos. La fórmula se convierte en los MISMOS pasos de siempre (de izquierda a derecha, cada uno con una columna o un número), así que lo guardado,
// la fórmula de Excel que se muestra y el cálculo del servidor no cambian. Las funciones llevan su nombre de Excel en español (el mismo que escribe formulaOfSteps en el servidor). ----
// El cálculo de la fórmula (leer lo escrito → pasos o fórmula libre, el lugar exacto de lo que no cuadra, los avisos de rangos) vive en AnFormula.js, sin pantalla y probado en Node; lo que se ve (colores de paréntesis, «Estás en…», avisos y el selector) en AnFxUi.js.
// Funciones: ABS, RAIZ, LN, LOG10, EXP, REDONDEAR, POTENCIA, MIN, MAX, LOG + SI, SI.CONJUNTO, Y, O, NO, ENTRE, FUERA.DE y ESBLANCO, con el nombre de Excel en español (el mismo que escribe formulaOfSteps en el servidor).
const { parseFormula, FX_FUNCS, FX_NAME_OF } = window.AnFormula;
const FX_LOGIC_GROUPS = [['cond', [['SI', 'SI'], ['SI.CONJUNTO', 'SICONJUNTO'], ['Y', 'Y'], ['O', 'O'], ['NO', 'NO']]], ['cmp', [['ENTRE', 'ENTRE'], ['FUERA.DE', 'FUERADE'], ['ESBLANCO', 'ESBLANCO']]]]; // el menú «Insertar función…»: [nombre que se escribe, clave de su texto]
function openAddedDialog(editId, opts) {
    const allCols = (st.data && st.data.columns) || [];
    const added = (st.design.added || []);
    const editing = editId ? added.find((a) => a.id === editId) : null;
    if (editing && editing.kind === 'criterion') { openCriterionDialog(editId); return; }
    if (editing && editing.kind === 'block') { openBlockDialog(editId); return; }
    if (editing && editing.kind === 'comment') { openCommentColumnDialog(editId); return; }
    if (editing && editing.kind === 'select') { openSelectColumnDialog(editId); return; }
    // las columnas que se pueden usar: las consultadas y las agregadas ANTES de esta (cada una con su letra de Excel)
    const editAt = editing && allCols.some((c) => c.key === `a_${editing.id}`) ? allCols.findIndex((c) => c.key === `a_${editing.id}`) : allCols.length; // una columna agregada que aún no se arma (cambio sin aplicar) puede usar todas las que ya están
    const pickable = allCols.map((c, i) => ({ key: c.key, title: columnTitle(c), letter: columnLetter(i), group: c.group, cls: c.cls || '' })).filter((c, i) => c.group !== 'reference' && c.kind !== 'comment' && c.kind !== 'select' && i < editAt); // una columna de comentarios o de selección no entra en una fórmula
    const newLetter = columnLetter(editing ? editAt : allCols.length);
    const toDraftStep = (s) => (s.op === 'start' || s.arg
        ? { op: s.op, kind: s.arg && s.arg.col !== undefined ? 'col' : 'value', col: s.arg && s.arg.col !== undefined ? s.arg.col : '', value: s.arg && s.arg.value !== undefined ? String(s.arg.value) : '' }
        : { op: s.op, kind: 'value', col: '', value: '' });
    const first = pickable[0];
    // «Según el resultado, pongo…» (Daniel, 2026-12-09, pieza 2): reglas «si… entonces…» al final de los pasos; miran el cálculo de arriba (CALC) o una columna y ponen un texto, un número, una columna o el cálculo de arriba
    const CALC = window.AnOpRules.CALC;
    const OPRULE_COND_GROUPS = COND_GROUPS.filter(([g]) => g !== 'text'); // aquí no hay «contiene» (la fórmula de SI de la pestaña «Fórmula» y de Excel no lo tiene)
    const OPRULE_RESULT_TYPES = ['text', 'value', 'col', 'calc', 'empty'];
    const ruleRes = (type) => ({ type, text: '', value: '', col: first ? first.key : '' });
    const ruleResOf = (r) => { if (!r || r.empty) return ruleRes('empty'); if (r.calc) return ruleRes('calc'); if (r.col !== undefined) return { ...ruleRes('col'), col: r.col }; if (r.text !== undefined) return { ...ruleRes('text'), text: r.text }; return { ...ruleRes('value'), value: String(r.value) }; };
    const ruleCond = () => ({ col: CALC, op: 'gt', value: '', value2: '' });
    const ruleDraft = (r) => ({ conds: r.conds.map((c) => ({ col: c.col, op: c.op, value: c.value === undefined ? '' : String(c.value), value2: c.value2 === undefined ? '' : String(c.value2) })), join: r.join === 'or' ? 'or' : 'and', res: ruleResOf(r.result) });
    const draft = editing
        ? { name: editing.name, cls: editing.cls || '', decimals: editing.decimals, steps: editing.steps ? editing.steps.map(toDraftStep) : [], expr: editing.expr || null, rules: editing.rules ? editing.rules.map(ruleDraft) : null, otherwise: editing.rules && editing.otherwise ? ruleResOf(editing.otherwise) : ruleRes('calc') }
        : { name: '', cls: '', decimals: 1, steps: [{ op: 'start', kind: 'col', col: first ? first.key : '', value: '' }], expr: null, rules: null, otherwise: ruleRes('calc') }; // expr: la fórmula libre (no cabe en pasos); si hay, manda sobre los pasos. rules: las condiciones de «Según el resultado, pongo…» (null = sin condiciones)
    const hooks = {}; // lo arma setup() cuando la ventana ya existe: toDef (la columna lista para guardar o null), fxMsg (lo que no se entendió de la fórmula escrita) y formula (el texto de la fórmula de Excel)
    // Las 4 pestañas del diseño B (Daniel, 2026-12-07, etapa 2b): Crear · Pasos · Formato · Previsualización (el marco es frameModal, el mismo de comentarios y selección)
    const pane0 = `${frameTypeLine('calc', 'op')}
        <div class="an-f2">
            <div><label for="an-ad-name">${esc(t('main.anColLabel'))}</label><input type="text" id="an-ad-name" data-help-key="analisis_addName" maxlength="80" autocomplete="off" value="${esc(draft.name)}"></div>
            <div><label for="an-ad-cls">${esc(t('main.anAddedClass'))}</label><input type="text" id="an-ad-cls" data-help-key="anColClass" maxlength="40" autocomplete="off" list="an-ad-cls-list" placeholder="${esc(t('main.anAddedClassNone'))}" value="${esc(draft.cls)}"><datalist id="an-ad-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
        </div>`;
    const pane1 = `<div class="reg-tabs an-ad-tabs" role="tablist" aria-label="${esc(t('main.anAdModeLabel'))}" data-help-key="anFormulaTab">
            <button type="button" class="reg-tab reg-tab-on" role="tab" id="an-ad-tab-steps" data-an-adtab="steps" data-help-key="anFormulaTab" aria-selected="true" aria-controls="an-ad-pane-steps">${esc(t('main.anAdTabSteps'))}</button>
            <button type="button" class="reg-tab" role="tab" id="an-ad-tab-fx" data-an-adtab="fx" data-help-key="anFormulaTab" aria-selected="false" aria-controls="an-ad-pane-fx">${esc(t('main.anAdTabFx'))}</button>
        </div>
        <div id="an-ad-pane-steps" role="tabpanel" aria-labelledby="an-ad-tab-steps">
            <p class="reg-field-label">${esc(t('main.anAddedSteps'))}</p>
            <div class="an-steps" id="an-ad-steps"></div>
            <p><button type="button" class="btn btn-secondary" data-an-addstep data-help-key="analisis_opAddStep"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddStep'))}</button></p>
            <div class="an-oprules" id="an-ad-rulesbox"></div>
        </div>
        <div id="an-ad-pane-fx" role="tabpanel" aria-labelledby="an-ad-tab-fx" hidden>
            <div class="an-fx-wrap"><textarea id="an-ad-fx" data-help-key="analisis_opFx" class="an-fx" rows="3" spellcheck="false" autocomplete="off" placeholder="=H*I" aria-label="${esc(t('main.anAdTabFx'))}" aria-describedby="an-ad-fx-where an-ad-fx-err"></textarea><div class="an-fx-hl" aria-hidden="true"><div class="an-fx-hl-in"></div></div></div>
            <div class="an-fx-where" id="an-ad-fx-where" data-help-key="analisis_opFxWhere" aria-live="polite"></div>
            <div class="an-fx-notes" id="an-ad-fx-err" data-help-key="analisis_opFxNotes" role="status"></div>
            <div class="an-fx-ins">
                <button type="button" class="an-fx-pk" id="an-ad-fx-col" data-help-key="analisis_opFxCol" aria-haspopup="dialog" aria-expanded="false"><i class="bx bx-columns" aria-hidden="true"></i><span>${esc(t('main.anFxInsertCol'))}</span><i class="bx bx-chevron-down" aria-hidden="true"></i></button>
                <button type="button" class="an-fx-pk" id="an-ad-fx-fn" data-help-key="analisis_opFxFn" aria-haspopup="dialog" aria-expanded="false"><i class="bx bx-math" aria-hidden="true"></i><span>${esc(t('main.anFxInsertFn'))}</span><i class="bx bx-chevron-down" aria-hidden="true"></i></button>
            </div>
        </div>
        <p class="reg-field-label">${esc(t('main.anFormulaExcel'))}</p>
        <div class="an-formula" id="an-ad-formula">—</div>`;
    const pane2 = `<div class="an-f2">
            <div><label for="an-ad-dec">${esc(t('main.anAddedFormat'))}</label><select id="an-ad-dec" data-help-key="analisis_addDec"><option value="">${esc(t('main.anFmtAuto'))}</option>${[0, 1, 2, 3, 4].map((n) => `<option value="${n}">${esc(t('main.anFmtDecimals', { n }))}</option>`).join('')}</select></div>
        </div>
        <p class="admin-hint an-fd-willmake" data-help-key="analisis_addDec">${esc(t('main.anOpFmtHint'))}</p>`;
    const pane3 = `<p class="reg-field-label">${esc(t('main.an2Preview'))}</p>
        <div id="an-ad-preview"></div>
        <div class="an-fd-sum" id="an-ad-sum" data-help-key="anFdSummary"></div>`;
    const setup = (api) => {
        const overlay = api.overlay;
        const $ = api.$;
        $('#an-ad-dec').value = draft.decimals === null || draft.decimals === undefined ? '' : String(draft.decimals);
        let mode = 'steps'; let fxError = ''; // «Paso a paso» o «Fórmula»: la pestaña que está puesta es la que manda; fxError = lo que no se entendió de la fórmula escrita
        const letterKeys = new Map(pickable.map((c) => [c.letter, c.key]));
        const keyLetters = new Map(pickable.map((c) => [c.key, c.letter]));
        // los pasos de hoy como fórmula de Excel (el mismo texto que arma el servidor) para llenar la pestaña «Fórmula» al abrirla; null si algún paso aún está incompleto
        const sumOutside = (expr) => { let depth = 0; for (let k = 0; k < expr.length; k += 1) { const ch = expr[k]; if (ch === '(') depth += 1; else if (ch === ')') depth -= 1; else if (depth === 0 && k > 0 && (ch === '+' || ch === '-')) return true; } return false; };
        const wrapSum = (expr) => (sumOutside(expr) ? `(${expr})` : expr);
        const draftFormula = (steps) => {
            let expr = '';
            for (const s of steps) {
                let a = '';
                if (s.op === 'start' || !OPS_NO_ARG.has(s.op)) {
                    if (s.kind === 'col' && !OPS_VALUE_ONLY.has(s.op)) { const l = keyLetters.get(s.col); if (!l) return null; a = `${l}2`; } else { const n = Number(String(s.value).replace(',', '.')); if (String(s.value).trim() === '' || !Number.isFinite(n)) return null; a = String(n); }
                }
                if (s.op === 'start') expr = a;
                else if (s.op === 'add') expr = `${expr}+${a}`;
                else if (s.op === 'sub') expr = `${expr}-${a}`;
                else if (s.op === 'mul') expr = `${wrapSum(expr)}*${a}`;
                else if (s.op === 'div') expr = `${wrapSum(expr)}/${a}`;
                else if (OPS_NO_ARG.has(s.op)) expr = `${FX_NAME_OF[s.op]}(${expr})`;
                else expr = `${FX_NAME_OF[s.op]}(${expr};${a})`;
            }
            return `=${expr}`;
        };
        // una fórmula libre como texto (el mismo que arma el servidor): paréntesis solo donde hacen falta
        const exprFormula = (expr) => {
            const sign = { add: '+', sub: '-', mul: '*', div: '/' }; const prec = { add: 1, sub: 1, mul: 2, div: 2 };
            const cmpSign = { lt: '<', lte: '<=', gt: '>', gte: '>=', eq: '=', neq: '<>' };
            const text = (node, parentOp, side) => {
                if (node.col !== undefined) { const l = keyLetters.get(node.col); return l ? `${l}2` : '#REF!'; }
                if (node.value !== undefined) return String(node.value);
                if (node.text !== undefined) return `"${node.text.replace(/"/g, '""')}"`;
                if (node.bool !== undefined) return node.bool ? 'VERDADERO' : 'FALSO';
                if (node.fn) return `${FX_NAME_OF[node.fn]}(${node.args.map((a) => text(a, null, null)).join(';')})`;
                // el SI y las condiciones, como se escriben (ENTRE, FUERA.DE y ESBLANCO con su nombre): varios SI seguidos se ven en fila con SI.CONJUNTO, una pareja «condición; resultado» por renglón
                if (node.when !== undefined) {
                    const chain = []; let cur = node;
                    while (cur.when !== undefined) { chain.push([cur.when, cur.then]); cur = cur.else; }
                    if (chain.length === 1) return `SI(${text(node.when, null, null)};${text(node.then, null, null)};${text(node.else, null, null)})`;
                    const parts = chain.map(([c, v]) => `${text(c, null, null)};${text(v, null, null)}`);
                    if (!(cur.text === '')) parts.push(`VERDADERO;${text(cur, null, null)}`);
                    return `SI.CONJUNTO(\n  ${parts.join(';\n  ')})`;
                }
                if (node.cmp) { const c = `${text(node.l, 'cmp', 'l')}${cmpSign[node.cmp]}${text(node.r, 'cmp', 'r')}`; return parentOp ? `(${c})` : c; }
                if (node.and || node.or) return `${node.and ? 'Y' : 'O'}(${(node.and || node.or).map((a) => text(a, null, null)).join(';')})`;
                if (node.not !== undefined) return `NO(${text(node.not, null, null)})`;
                if (node.blank !== undefined) return `ESBLANCO(${text(node.blank, null, null)})`;
                if (node.between || node.outside) return `${node.between ? 'ENTRE' : 'FUERA.DE'}(${(node.between || node.outside).map((a) => text(a, null, null)).join(';')})`;
                const out = `${text(node.l, node.op, 'l')}${sign[node.op]}${text(node.r, node.op, 'r')}`;
                if (!parentOp) return out;
                return prec[node.op] < prec[parentOp] || (prec[node.op] === prec[parentOp] && side === 'r' && (parentOp === 'sub' || parentOp === 'div')) ? `(${out})` : out;
            };
            return `=${text(expr, null, null)}`;
        };
        const currentFormula = () => {
            if (draft.expr) return exprFormula(draft.expr);
            if (draft.rules) { const d = buildDef(); return d ? exprFormula(window.AnOpRules.fullTree(d)) : null; } // pasos + condiciones: el mismo SI que arma el servidor
            return draftFormula(draft.steps);
        };
        // lo que la fórmula no puede usar, para explicarlo bien: las columnas de esta y las que van después (aún no existen para ella) y las de comentarios, selección o referencia
        const fxLater = new Set([newLetter]); const fxSkipped = new Set();
        allCols.forEach((c, i) => { if (i >= editAt) fxLater.add(columnLetter(i)); else if (c.group === 'reference' || c.kind === 'comment' || c.kind === 'select') fxSkipped.add(columnLetter(i)); });
        const fxUi = window.AnFxUi.attach({ box: $('#an-ad-fx'), where: $('#an-ad-fx-where'), notes: $('#an-ad-fx-err'), t });
        let fxFix = null; // el arreglo seguro que ofrece el error de ahora (un clic): { text, … } o null
        const applyFx = (text, adopt = true) => {
            const r = parseFormula(text, letterKeys, { later: fxLater, skipped: fxSkipped });
            fxUi.update(r, text);
            if (!adopt) { fxError = ''; fxFix = null; return; } // solo se mira: las condiciones armadas en «Paso a paso» siguen siendo lo que se guarda hasta que se escriba otra cosa
            if (r.err) { fxError = window.AnFxUi.errorText(r, t); fxFix = r.fix || null; return; }
            fxError = ''; fxFix = null;
            draft.rules = null; // lo que se escribe en «Fórmula» manda: ya no se arman las condiciones por pasos
            if (r.expr) draft.expr = r.expr; else { draft.expr = null; draft.steps = r.steps.map(toDraftStep); } // cabe en pasos → pasos de siempre; si no → fórmula libre
            stepsBadge();
        };
        // «Insertar columna / función»: el menú propio (con buscador) y lo elegido se escribe en la fórmula donde está el cursor
        const insertAtCaret = (text) => {
            const box = $('#an-ad-fx');
            const from = box.selectionStart == null ? box.value.length : box.selectionStart; const to = box.selectionEnd == null ? from : box.selectionEnd;
            box.value = box.value.slice(0, from) + text + box.value.slice(to);
            const at = from + text.length; box.focus(); try { box.setSelectionRange(at, at); } catch { /* sin cursor */ }
            applyFx(box.value); preview();
        };
        const colItems = (list) => list.map((c) => ({ value: c.letter, name: c.letter, desc: c.title, tag: c.cls, foot: t('main.anFxPkFootCol', { letter: c.letter, title: c.title }) }));
        const openColPicker = () => {
            const own = pickable.filter((c) => !String(c.key).startsWith('a_')); const mine = pickable.filter((c) => String(c.key).startsWith('a_'));
            const groups = [[t('main.anFxPkGroupFile'), own], [t('main.anFxPkGroupAdded'), mine]].filter(([, l]) => l.length).map(([label, l]) => ({ label, items: colItems(l) }));
            window.AnFxUi.openPicker({ anchor: $('#an-ad-fx-col'), title: t('main.anFxPkCol'), searchPh: t('main.anFxPkSearchCol'), emptyText: t(groups.length ? 'main.anFxPkEmpty' : 'main.anFxErr_COLNONE'), groups, onPick: (letter) => insertAtCaret(letter) });
        };
        const sigFoot = (name) => { const sig = window.AnFormula.sigParts(name, -1); return sig ? `${sig.name}(${sig.parts.map((p) => p.text).join('; ')})` : ''; };
        const openFnPicker = () => {
            const fnItem = (name, desc) => ({ value: name, name, desc, foot: sigFoot(name) });
            const groups = FX_LOGIC_GROUPS.map(([g, list]) => ({ label: t(`main.anFxGroup_${g}`), items: list.map(([name, key]) => fnItem(name, t(`main.anFxFn_${key}`))) }));
            OP_GROUPS.forEach(([g, list]) => { const fns = list.filter((o) => FX_NAME_OF[o]); if (fns.length) groups.push({ label: t(`main.anOpGroup_${g}`), items: fns.map((o) => fnItem(FX_NAME_OF[o], t(`main.anOp_${o}`))) }); });
            window.AnFxUi.openPicker({ anchor: $('#an-ad-fx-fn'), title: t('main.anFxPkFn'), searchPh: t('main.anFxPkSearchFn'), emptyText: t('main.anFxPkEmpty'), groups, onPick: (name) => insertAtCaret(`${name}(`) });
        };
        const setMode = (next) => {
            if (next === mode) return;
            api.err(''); // el aviso rojo de abajo (de un intento de pasar de pestaña) no se queda al cambiar entre «Paso a paso» y «Fórmula»
            window.AnFxUi.closePicker();
            if (next === 'fx') { const box = $('#an-ad-fx'); box.value = currentFormula() || '='; mode = 'fx'; applyFx(box.value, !draft.rules); } else { mode = 'steps'; fxError = ''; fxFix = null; drawSteps(); drawRules(); }
            $('#an-ad-pane-steps').hidden = mode !== 'steps'; $('#an-ad-pane-fx').hidden = mode !== 'fx';
            if (mode === 'fx') fxUi.sync(); // el cuadro estaba oculto al armarse: se mide de nuevo ahora que se ve
            overlay.querySelectorAll('[data-an-adtab]').forEach((b) => { const on = b.dataset.anAdtab === mode; b.classList.toggle('reg-tab-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
            preview();
            if (mode === 'fx') $('#an-ad-fx').focus();
        };
        const colSelect = (value, field, stepIndex, withValue) => `<select data-st="${stepIndex}" data-f="${field}" data-help-key="analisis_opStepPick" aria-label="${esc(t('main.anBkColumn'))}">${pickable.map((c) => `<option value="${esc(c.key)}"${value === c.key ? ' selected' : ''}>${esc(c.letter)} · ${esc(c.title)}</option>`).join('')}${withValue ? `<option value="__value"${value === '__value' ? ' selected' : ''}>${esc(t('main.anArgValue'))}</option>` : ''}</select>`;
        const stepsBadge = () => api.badge(draft.expr ? null : draft.steps.length); // el numerito de la pestaña «Pasos»: cuántos pasos lleva (nada si es una fórmula libre)
        const drawSteps = () => {
            stepsBadge();
            $('[data-an-addstep]').parentElement.hidden = !!draft.expr;
            if (draft.expr) { $('#an-ad-steps').innerHTML = `<p class="an-fx-note">${esc(t('main.anFxNoStepsView'))}</p>`; return; }
            $('#an-ad-steps').innerHTML = draft.steps.map((s, i) => {
                if (i === 0) {
                    return `<div class="an-step"><b>1</b><span>${esc(t('main.anStepStart'))}</span>${colSelect(s.kind === 'col' ? s.col : '__value', 'pick', 0, true)}${s.kind === 'value' ? `<input type="text" inputmode="decimal" data-st="0" data-f="value" data-help-key="analisis_opStepValue" value="${esc(s.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">` : ''}</div>`;
                }
                const opSel = `<select data-st="${i}" data-f="op" data-help-key="analisis_opStepOp" aria-label="${esc(t('main.anAddKindOp'))}">${groupedOptions(OP_GROUPS, 'anOpGroup', 'anOp', s.op)}</select>`;
                let arg = '';
                if (!OPS_NO_ARG.has(s.op)) {
                    const valueOnly = OPS_VALUE_ONLY.has(s.op);
                    arg = `${valueOnly ? '' : colSelect(s.kind === 'col' ? s.col : '__value', 'pick', i, true)}${valueOnly || s.kind === 'value' ? `<input type="text" inputmode="decimal" data-st="${i}" data-f="value" data-help-key="analisis_opStepValue" value="${esc(s.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">` : ''}`;
                }
                return `<div class="an-step"><b>${i + 1}</b>${opSel}${arg}<button type="button" class="admin-icon-btn" data-an-delstep="${i}" data-help-key="analisis_opDelStep" aria-label="${esc(t('main.anRemoveStep'))}" title="${esc(t('main.anRemoveStep'))}"><i class="bx bx-x" aria-hidden="true"></i></button></div>`;
            }).join('');
        };
        // ---- «Según el resultado, pongo…»: las reglas de abajo de los pasos ----
        const ruleColSel = (value, attrs) => `<select ${attrs}><option value="${CALC}"${value === CALC ? ' selected' : ''}>${esc(t('main.anCalcUp'))}</option>${pickable.map((c) => `<option value="${esc(c.key)}"${value === c.key ? ' selected' : ''}>${esc(c.letter)} · ${esc(c.title)}</option>`).join('')}</select>`;
        const ruleResEditor = (res, scope) => {
            const typeSel = `<select data-or="${scope}" data-f="rtype" data-help-key="anOpRuleRes" aria-label="${esc(t('main.anThen'))}">${OPRULE_RESULT_TYPES.map((r) => `<option value="${r}"${res.type === r ? ' selected' : ''}>${esc(t(`main.anRes_${r}`))}</option>`).join('')}</select>`;
            if (res.type === 'text') return `${typeSel}<input type="text" maxlength="80" data-or="${scope}" data-f="rtext" data-help-key="analisis_crResText" value="${esc(res.text)}" placeholder="${esc(t('main.anResTextPh'))}" aria-label="${esc(t('main.anRes_text'))}">`;
            if (res.type === 'value') return `${typeSel}<input type="text" inputmode="decimal" data-or="${scope}" data-f="rvalue" data-help-key="analisis_crResValue" value="${esc(res.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anRes_value'))}">`;
            if (res.type === 'col') return `${typeSel}<select data-or="${scope}" data-f="rcol" data-help-key="analisis_crResCol" aria-label="${esc(t('main.anBkColumn'))}">${pickable.map((c) => `<option value="${esc(c.key)}"${res.col === c.key ? ' selected' : ''}>${esc(c.letter)} · ${esc(c.title)}</option>`).join('')}</select>`;
            return typeSel;
        };
        const drawRules = () => {
            const box = $('#an-ad-rulesbox');
            box.hidden = !!draft.expr; // una fórmula libre (escrita en «Fórmula») no se ve por pasos, ni sus condiciones
            if (draft.expr) { box.innerHTML = ''; return; }
            if (!draft.rules) {
                box.innerHTML = `<p><button type="button" class="btn btn-secondary" data-an-rules-on data-help-key="anOpRulesAdd"><i class="bx bx-git-branch" aria-hidden="true"></i> ${esc(t('main.anOpRulesTitle'))}</button></p><p class="admin-hint an-oprules-hint">${esc(t('main.anOpRulesHint'))}</p>`;
                return;
            }
            const cards = draft.rules.map((rule, i) => {
                const conds = rule.conds.map((c, j) => {
                    const lead = j === 0 ? t('main.anIf') : t(rule.join === 'or' ? 'main.anOrElse' : 'main.anAndAlso');
                    const attrs = (f) => `data-or="${i}" data-c="${j}" data-f="${f}"`;
                    let vals = '';
                    if (!NO_VALUE_COND_OPS.has(c.op)) {
                        vals = `<input type="text" ${NUMERIC_COND_OPS.has(c.op) ? 'inputmode="decimal"' : ''} ${attrs('value')} data-help-key="analisis_crValue" value="${esc(c.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">`;
                        if (c.op === 'between' || c.op === 'notBetween') vals += `<span>${esc(t('main.anBetweenAnd'))}</span><input type="text" inputmode="decimal" ${attrs('value2')} data-help-key="analisis_crValue" value="${esc(c.value2)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">`;
                    }
                    return `<div class="an-cond"><span class="an-lead">${esc(lead)}</span>${ruleColSel(c.col, `${attrs('col')} data-help-key="anOpRuleCol" aria-label="${esc(t('main.anIf'))}"`)}<select ${attrs('op')} data-help-key="analisis_crOp" aria-label="${esc(t('main.anTypeCriterion'))}">${groupedOptions(OPRULE_COND_GROUPS, 'anCondGroup', 'anCond', c.op)}</select>${vals}${rule.conds.length > 1 ? `<button type="button" class="admin-icon-btn" data-an-delopcond="${i}:${j}" data-help-key="analisis_crDelCond" aria-label="${esc(t('main.anRemoveCond'))}" title="${esc(t('main.anRemoveCond'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : ''}</div>`;
                }).join('');
                const join = rule.conds.length > 1 ? `<div class="an-cond"><span class="an-lead">${esc(t('main.anJoinLabel'))}</span><select data-or="${i}" data-f="join" data-help-key="analisis_crJoin" aria-label="${esc(t('main.anJoinLabel'))}"><option value="and"${rule.join === 'and' ? ' selected' : ''}>${esc(t('main.anJoinAnd'))}</option><option value="or"${rule.join === 'or' ? ' selected' : ''}>${esc(t('main.anJoinOr'))}</option></select></div>` : '';
                return `<div class="an-rule"><div class="an-rulehead"><b>${esc(t('main.anRuleN', { n: i + 1 }))}</b>${draft.rules.length > 1 ? `<button type="button" class="admin-icon-btn" data-an-delophrule="${i}" data-help-key="analisis_crDelRule" aria-label="${esc(t('main.anRemoveRule'))}" title="${esc(t('main.anRemoveRule'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : ''}</div>${conds}${rule.conds.length < 5 ? `<div><button type="button" class="btn btn-secondary" data-an-addopcond="${i}" data-help-key="analisis_crAddCond"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddCond'))}</button></div>` : ''}${join}<div class="an-cond"><span class="an-lead">${esc(t('main.anThen'))}</span>${ruleResEditor(rule.res, String(i))}</div></div>`;
            }).join('');
            box.innerHTML = `<p class="reg-field-label" data-help-key="anOpRules">${esc(t('main.anOpRulesTitle'))}</p><p class="admin-hint an-oprules-hint">${esc(t('main.anOpRulesHint'))}</p><div class="an-rules">${cards}</div><p>${draft.rules.length < 20 ? `<button type="button" class="btn btn-secondary" data-an-addoprule data-help-key="analisis_crAddRule"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddRule'))}</button> ` : ''}<button type="button" class="btn btn-secondary" data-an-rules-off data-help-key="anOpRulesDrop"><i class="bx bx-trash" aria-hidden="true"></i> ${esc(t('main.anOpRulesDrop'))}</button></p><div class="an-step"><b>·</b><span>${esc(t('main.anNoneMatch'))}</span>${ruleResEditor(draft.otherwise, 'o')}</div>`;
        };
        // lo que se escribe o se elige en una regla; true = hay que volver a dibujar las reglas
        const applyRuleField = (el) => {
            const scope = el.dataset.or; const f = el.dataset.f;
            const rule = scope === 'o' || !draft.rules ? null : draft.rules[Number(scope)];
            if (scope !== 'o' && !rule) return false;
            const res = scope === 'o' ? draft.otherwise : rule.res;
            if (f === 'rtype') { res.type = el.value; return true; }
            if (f === 'rtext') { res.text = el.value; return false; }
            if (f === 'rvalue') { res.value = el.value; return false; }
            if (f === 'rcol') { res.col = el.value; return false; }
            if (f === 'join') { rule.join = el.value === 'or' ? 'or' : 'and'; return true; }
            const c = rule.conds[Number(el.dataset.c)];
            if (!c) return false;
            if (f === 'col') c.col = el.value; else if (f === 'op') { c.op = el.value; return true; } else if (f === 'value') c.value = el.value; else if (f === 'value2') c.value2 = el.value;
            return false;
        };
        const parseRuleRes = (res) => {
            if (res.type === 'empty') return { empty: true };
            if (res.type === 'calc') return { calc: true };
            if (res.type === 'text') { const tx = res.text.trim(); return tx ? { text: tx } : null; }
            if (res.type === 'value') { const n = numOf(res.value); return n === null ? null : { value: n }; }
            return res.col ? { col: res.col } : null;
        };
        // las reglas listas para guardar ({ rules, otherwise }) o null si alguna no está completa
        const buildRules = () => {
            const rules = [];
            for (const rule of draft.rules) {
                const conds = [];
                for (const c of rule.conds) {
                    if (!c.col) return null;
                    if (NO_VALUE_COND_OPS.has(c.op)) { conds.push({ col: c.col, op: c.op }); continue; }
                    if (c.op === 'between' || c.op === 'notBetween') { const a = numOf(c.value); const b = numOf(c.value2); if (a === null || b === null) return null; conds.push({ col: c.col, op: c.op, value: a, value2: b }); continue; }
                    if (NUMERIC_COND_OPS.has(c.op)) { const n = numOf(c.value); if (n === null) return null; conds.push({ col: c.col, op: c.op, value: n }); continue; }
                    const text = String(c.value).trim();
                    if (!text) return null;
                    conds.push({ col: c.col, op: c.op, value: text });
                }
                const result = parseRuleRes(rule.res);
                if (!result) return null;
                rules.push({ conds, join: rule.join, result });
            }
            const otherwise = parseRuleRes(draft.otherwise);
            return otherwise ? { rules, otherwise } : null;
        };
        const colorFor = (cls) => colorOfClass(cls, editing); // el mismo nombre de clasificación lleva el mismo color en las columnas consultadas y en las agregadas
        const stepsDef = () => {
            if (draft.expr) return { id: editing ? editing.id : undefined, kind: 'op', name: draft.name.trim(), cls: draft.cls.trim(), color: colorFor(draft.cls.trim()), decimals: draft.decimals, expr: draft.expr };
            const steps = [];
            for (const s of draft.steps) {
                if (s.op === 'start') {
                    if (s.kind === 'col') { if (!s.col) return null; steps.push({ op: 'start', arg: { col: s.col } }); } else { const n = Number(String(s.value).replace(',', '.')); if (String(s.value).trim() === '' || !Number.isFinite(n)) return null; steps.push({ op: 'start', arg: { value: n } }); }
                } else if (OPS_NO_ARG.has(s.op)) steps.push({ op: s.op });
                else if (s.kind === 'col' && !OPS_VALUE_ONLY.has(s.op)) { if (!s.col) return null; steps.push({ op: s.op, arg: { col: s.col } }); } else { const n = Number(String(s.value).replace(',', '.')); if (String(s.value).trim() === '' || !Number.isFinite(n)) return null; steps.push({ op: s.op, arg: { value: n } }); }
            }
            return { id: editing ? editing.id : undefined, kind: 'op', name: draft.name.trim(), cls: draft.cls.trim(), color: colorFor(draft.cls.trim()), decimals: draft.decimals, steps };
        };
        // la columna lista para guardar: los pasos y, si hay, sus condiciones («Según el resultado, pongo…»); null si algo no está completo
        const buildDef = () => {
            const def = stepsDef();
            if (!def || draft.expr || !draft.rules) return def;
            const built = buildRules();
            return built ? { ...def, rules: built.rules, otherwise: built.otherwise } : null;
        };
        const toDef = () => (mode === 'fx' && fxError ? null : buildDef()); // la fórmula escrita no se entiende: no hay nada que calcular ni guardar
        hooks.toDef = toDef;
        hooks.fxMsg = () => (mode === 'fx' && fxError ? fxError : '');
        hooks.failMsg = () => hooks.fxMsg() || (draft.rules && !draft.expr && stepsDef() ? t('main.anErr_ADDED_RULES') : t('main.anErr_ADDED_STEPS')); // qué avisar cuando no se puede pasar: la fórmula, las condiciones o los pasos
        hooks.formula = () => ($('#an-ad-formula').textContent || '—');
        // la fórmula y los primeros renglones los calcula el servidor (el mismo cálculo de siempre): se pide un momento después del último cambio
        let timer = null; let seq = 0; let tooLong = false; // tooLong: el servidor dijo que la fórmula no cabe en Excel (no se deja pasar de pestaña hasta quitar pasos o reglas)
        hooks.tooLong = () => tooLong;
        const preview = () => {
            clearTimeout(timer);
            const def = toDef();
            const box = $('#an-ad-preview'); const fx = $('#an-ad-formula');
            if (!def) { tooLong = false; fx.textContent = '—'; box.innerHTML = ''; return; }
            timer = setTimeout(async () => {
                const mine = ++seq;
                try {
                    const res = await fetch(`${API}/${st.id}/extractions/${st.extraction.id}/added-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ def: { ...def, name: def.name || 'x' } }) });
                    const out = await res.json().catch(() => ({}));
                    if (mine !== seq) return;
                    tooLong = out.code === 'ADDED_FORMULA_LONG';
                    if (!res.ok) { fx.textContent = '—'; box.innerHTML = out.code === 'ADDED_FORMULA_LONG' ? `<p class="an-fx-note">${esc(t('main.anErr_ADDED_FORMULA_LONG'))}</p>` : ''; return; } // la fórmula no cabe en Excel: se dice aquí, antes de guardar
                    fx.textContent = out.formula;
                    const numCls = (out.rows || []).some((r) => typeof r.value === 'string') ? '' : ' class="col-num"'; // un resultado de texto (la fórmula con SI) va a la izquierda
                    box.innerHTML = `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regDim_codigo'))}</th><th${numCls}>${esc(newLetter)} · ${esc(def.name || t('main.anAddedTitle'))}</th></tr></thead><tbody>${(out.rows || []).map((r) => `<tr><td>${esc(r.label)}</td><td${numCls}>${r.value === null ? '—' : esc(fmtCell(r.value, def.decimals))}</td></tr>`).join('')}</tbody></table></div>`;
                } catch { /* sin vista previa */ }
            }, 250);
        };
        drawSteps(); drawRules(); preview();
        if (draft.expr) setMode('fx'); // una fórmula libre guardada se abre en «Fórmula»: no se ve en pasos
        overlay.addEventListener('input', (event) => {
            const el = event.target;
            if (el.dataset && el.dataset.or !== undefined) { applyRuleField(el); preview(); return; } // una caja de las condiciones
            if (el.id === 'an-ad-name') { draft.name = el.value; preview(); return; } // la vista previa lleva el nombre en su encabezado
            if (el.id === 'an-ad-cls') { draft.cls = el.value; return; }
            if (el.id === 'an-ad-fx') { applyFx(el.value); preview(); return; }
            if (el.dataset && el.dataset.f === 'value') { draft.steps[Number(el.dataset.st)].value = el.value; preview(); }
        });
        overlay.addEventListener('change', (event) => {
            const el = event.target;
            if (el.id === 'an-ad-dec') { draft.decimals = el.value === '' ? null : Number(el.value); preview(); return; } // la vista previa se ve con esos decimales
            if (el.id === 'an-ad-cls') { draft.cls = el.value; return; }
            if (el.dataset && el.dataset.or !== undefined) { if (applyRuleField(el)) drawRules(); preview(); return; } // un selector de las condiciones
            if (!el.dataset || el.dataset.st === undefined) return;
            const s = draft.steps[Number(el.dataset.st)];
            if (el.dataset.f === 'op') { s.op = el.value; if (OPS_VALUE_ONLY.has(s.op)) s.kind = 'value'; }
            if (el.dataset.f === 'pick') { if (el.value === '__value') s.kind = 'value'; else { s.kind = 'col'; s.col = el.value; } }
            drawSteps(); preview();
        });
        overlay.addEventListener('click', (event) => {
            const del = event.target.closest('[data-an-delstep]');
            const tab = event.target.closest('[data-an-adtab]');
            if (tab) { setMode(tab.dataset.anAdtab); return; }
            if (event.target.closest('#an-ad-fx-col')) { openColPicker(); return; }
            if (event.target.closest('#an-ad-fx-fn')) { openFnPicker(); return; }
            if (event.target.closest('[data-an-fxfix]')) { // el arreglo seguro de un clic: quita los paréntesis que cierran antes de tiempo y cierra al final
                if (!fxFix) return;
                const box = $('#an-ad-fx'); box.value = fxFix.text; box.focus(); try { box.setSelectionRange(box.value.length, box.value.length); } catch { /* sin cursor */ }
                applyFx(box.value); preview(); return;
            }
            // las condiciones de «Según el resultado, pongo…»: prender, quitar, agregar o quitar una regla o una condición
            const rulesEdit = ['[data-an-rules-on]', '[data-an-rules-off]', '[data-an-addoprule]', '[data-an-delophrule]', '[data-an-addopcond]', '[data-an-delopcond]'].map((sel) => event.target.closest(sel));
            if (rulesEdit.some(Boolean)) {
                const [on, off, addRule, delRule, addCond, delCond] = rulesEdit;
                if (on) { draft.rules = [{ conds: [ruleCond()], join: 'and', res: ruleRes('text') }]; draft.otherwise = ruleRes('calc'); }
                else if (off) draft.rules = null;
                else if (!draft.rules) return;
                else if (addRule) { if (draft.rules.length < 20) draft.rules.push({ conds: [ruleCond()], join: 'and', res: ruleRes('text') }); }
                else if (delRule) { if (draft.rules.length > 1) draft.rules.splice(Number(delRule.dataset.anDelophrule), 1); }
                else if (addCond) { const rule = draft.rules[Number(addCond.dataset.anAddopcond)]; if (rule && rule.conds.length < 5) rule.conds.push(ruleCond()); }
                else if (delCond) { const [i, j] = delCond.dataset.anDelopcond.split(':').map(Number); const rule = draft.rules[i]; if (rule && rule.conds.length > 1) rule.conds.splice(j, 1); }
                drawRules(); preview(); return;
            }
            if (event.target.closest('[data-an-addstep]')) { draft.steps.push({ op: 'add', kind: 'value', col: '', value: '' }); drawSteps(); preview(); return; }
            if (del) { draft.steps.splice(Number(del.dataset.anDelstep), 1); drawSteps(); preview(); }
        });
        if (!editing) setTimeout(() => $('#an-ad-name').focus(), 0);
    };
    frameModal({
        title: t(editing ? 'main.anAddedEditTitle' : 'main.anAddedTitle'),
        dataLabel: t('main.anOpDataTab'), dataHelp: 'analisis_opTab1',
        panes: [pane0, pane1, pane2, pane3],
        editing, opts,
        // no se pasa de pestaña (ni se guarda) si falta el nombre, si los pasos no están completos o si la fórmula escrita no se entiende
        guard: (n) => {
            if (n >= 1 && !draft.name.trim()) return { tab: 0, msg: t('main.anErr_ADDED_NAME') };
            if (n >= 2 && !hooks.toDef()) return { tab: 1, msg: hooks.failMsg() };
            if (n >= 2 && hooks.tooLong && hooks.tooLong()) return { tab: 1, msg: t('main.anErr_ADDED_FORMULA_LONG') };
            if (n >= 3 && !editing && added.length >= 40) return { tab: 0, msg: t('main.anErr_ADDED_TOO_MANY') };
            return null;
        },
        onShow: (n, api) => {
            if (n !== 3 || !hooks.toDef) return;
            const decimals = draft.decimals === null || draft.decimals === undefined ? t('main.anFmtAuto') : t('main.anFmtDecimals', { n: draft.decimals });
            const rows = [[t('main.anCgSumType'), `${t('main.anAcG_calc')} › ${t('main.anAcK_op')}`], [t('main.anCgSumName'), draft.name.trim() || '—'], [t('main.anAddedClass'), draft.cls.trim() || t('main.anAddedClassNone')], [t('main.anAddedFormat'), decimals], ...(draft.rules && !draft.expr ? [[t('main.anOpRulesTitle'), String(draft.rules.length)]] : []), [t('main.anAdTabFx'), hooks.formula()]];
            api.$('#an-ad-sum').innerHTML = `<p class="reg-field-label">${esc(t('main.anFdSumTitle'))} <small>${esc(t('main.anFdSumHint'))}</small></p><dl class="an-fd-sumlist">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
        },
        ready: setup,
        save: async () => {
            const def = hooks.toDef();
            const next = editing ? added.map((a) => (a.id === editing.id ? def : a)) : [...added, { ...def, id: `a${Date.now().toString(36)}` }];
            await saveAdded(next);
        }
    });
}

// ---- «Varias columnas (bloque)» (Daniel, 2026-11-27, «Sí a las recomendadas»): una función sobre un grupo de columnas, como el rango de Excel (F2:AM2) ------------------------------------------------------
// El bloque se guarda por sus dos puntas (Desde–hasta): lo que quede entre ellas, en el orden del archivo, entra solo. Se escoge con las listas o con «Marcar en la tabla» (clic en la primera columna y clic en la última, o Mayús + clic).
const BLOCK_FNS = ['blank', 'filled', 'zero', 'meet', 'months', 'sum', 'avg', 'min', 'max', 'median', 'mode', 'pcMes', 'pcCol', 'pcVal'];
// los cálculos por tipo, como la Biblioteca de funciones de Excel (Daniel, 2026-11-27): Contar y Estadística. «Cuántas cumplen…» lleva su condición; la suma, el promedio, el menor y el mayor la aceptan opcional («Solo las que…»)
// Dos FAMILIAS (Daniel, 2026-12-08): las GENÉRICAS son las de Excel (sello «Excel») y las ESPECÍFICAS las creó SGN para el análisis (sello «SGN»; Excel no las reconoce): hoy, las del primer consumo.
const BLOCK_FN_GROUPS = [['count', 'gen', ['filled', 'blank', 'zero', 'meet']], ['stat', 'gen', ['sum', 'avg', 'min', 'max', 'median', 'mode']], ['first', 'sgn', ['months', 'pcMes', 'pcCol', 'pcVal']]]; // «months» = cuántos meses desde su primer consumo (Daniel, 2026-11-30)
const BLOCK_COND_FNS = new Set(['meet', 'sum', 'avg', 'min', 'max']);
const BLOCK_FIRST_FNS = new Set(['pcMes', 'pcCol', 'pcVal']); // traen el mes, la columna o el valor del primer consumo: ya buscan el primer consumo, no llevan «desde su primer consumo» ni condición
const BLOCK_EMPTY_FNS = new Set(['sum', 'avg', 'min', 'max', 'median', 'mode', 'pcMes', 'pcCol', 'pcVal']); // las que pueden quedar vacías: llevan «Si queda vacío» (las de contar nunca quedan vacías)
const BLOCK_TEXT_FNS = new Set(['pcMes', 'pcCol']); // las que dan un texto («mar-26», «Consumo mar-26»)
const BLOCK_IE_KINDS = ['num', 'text', 'col'];
const BLOCK_IE_TEXT_MAX = 60;
const blockFamilyOfFn = (fn) => (BLOCK_FIRST_FNS.has(fn) || fn === 'months' ? 'sgn' : 'gen');
const BLOCK_CONDS = ['eq', 'neq', 'lt', 'lte', 'gt', 'gte'];
const blockCountText = (n) => (n === 1 ? t('main.anBlockCount1') : t('main.anBlockCount', { n }));
// cuántas columnas hay entre dos puntas; cols = solo las que cuentan en un bloque (sin las de referencia ni las de comentarios), en el orden del archivo
function blockCount(cols, from, to) {
    const a = cols.findIndex((c) => c.key === from); const b = cols.findIndex((c) => c.key === to);
    return a < 0 || b < 0 ? 0 : Math.abs(a - b) + 1;
}
// las puntas con las que arranca un bloque nuevo: la primera y la última de las columnas consultadas (si no hay, de todas)
function defaultBlockEnds(cols) {
    const pool = cols.some((c) => c.group === 'consulted') ? cols.filter((c) => c.group === 'consulted') : cols;
    return { from: pool.length ? pool[0].key : '', to: pool.length ? pool[pool.length - 1].key : '' };
}
const blockSelect = (cols, attrs, value) => `<select ${attrs}>${cols.map((c) => `<option value="${esc(c.key)}"${value === c.key ? ' selected' : ''}>${esc(c.letter)} · ${esc(c.title)}</option>`).join('')}</select>`;
// «Marcar en la tabla»: la ventana se esconde, la tabla muestra la letra de cada columna y se marca el bloque con un clic en la primera y otro en la última (o Mayús + clic); «Listo» devuelve las dos puntas, «Cancelar» o Esc las deja como estaban.
function markOnTable({ cols, from, to, overlay, onDone }) {
    const table = tableOf(FILE_TABLE); const host = document.querySelector('.page-content');
    if (!table || !host || !cols.length) return;
    const order = cols.map((c) => c.key); const letterOf = new Map(cols.map((c) => [c.key, c.letter]));
    let a = order.includes(from) ? from : order[0]; let b = order.includes(to) ? to : a; let waiting = false;
    const bar = document.createElement('div');
    bar.className = 'an-markbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${esc(t('main.anMarkHelp'))}</span><b class="an-mark-info"></b><span class="an-tools-sp"></span><button type="button" class="btn an-sm" data-mk="ok" data-help-key="analisis_markOk">${esc(t('main.anMarkDone'))}</button><button type="button" class="btn btn-secondary an-sm" data-mk="cancel">${esc(t('main.regCancel'))}</button>`;
    host.appendChild(bar);
    overlay.style.display = 'none';
    table.classList.add('an-marking');
    const ths = [...table.querySelectorAll('thead th[data-col]')];
    ths.forEach((th) => { const l = letterOf.get(dataKeyOf(th.dataset.col)); if (l) { const tag = document.createElement('span'); tag.className = 'an-mark-letter'; tag.textContent = l; th.appendChild(tag); } });
    const span = () => { const i = order.indexOf(a); const j = order.indexOf(b); return i < 0 || j < 0 ? [] : order.slice(Math.min(i, j), Math.max(i, j) + 1); };
    const paint = () => {
        const keys = span(); const set = new Set(keys);
        ths.forEach((th) => th.classList.toggle('an-markon', set.has(dataKeyOf(th.dataset.col))));
        bar.querySelector('.an-mark-info').textContent = !keys.length ? t('main.anMarkNone') : (keys.length === 1 ? t('main.anMarkOne', { from: letterOf.get(keys[0]) }) : t('main.anMarkInfo', { from: letterOf.get(keys[0]), to: letterOf.get(keys[keys.length - 1]), n: keys.length }));
        bar.querySelector('[data-mk="ok"]').disabled = !keys.length;
    };
    const finish = (apply) => {
        document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true);
        bar.remove(); table.classList.remove('an-marking');
        ths.forEach((th) => { th.classList.remove('an-markon'); th.querySelectorAll('.an-mark-letter').forEach((tag) => tag.remove()); });
        overlay.style.display = '';
        if (apply) { const keys = span(); if (keys.length) onDone({ from: keys[0], to: keys[keys.length - 1] }); }
    };
    function onClick(event) {
        if (bar.contains(event.target)) { const mk = event.target.closest('[data-mk]'); if (mk) { event.stopPropagation(); finish(mk.dataset.mk === 'ok'); } return; }
        const th = event.target.closest && event.target.closest('thead th');
        if (!th || !table.contains(th)) return;
        event.preventDefault(); event.stopPropagation(); // en este modo un clic en un encabezado marca: no ordena ni abre menús
        const key = dataKeyOf(th.dataset.col || '');
        if (!order.includes(key)) return;
        if (event.shiftKey || waiting) { b = key; waiting = false; } else { a = key; b = key; waiting = true; }
        paint();
    }
    function onKey(event) { if (event.key === 'Escape') { event.stopPropagation(); finish(false); } }
    document.addEventListener('click', onClick, true); document.addEventListener('keydown', onKey, true);
    paint();
    const firstTh = ths.find((th) => dataKeyOf(th.dataset.col) === a);
    if (firstTh) firstTh.scrollIntoView({ block: 'nearest', inline: 'center' });
}
// ---- «Fórmulas por filas» (Daniel, 2026-11-28, «Sí a las recomendadas»): la columna se arma con una LISTA DE FILAS; cada fila es de un tipo (un cálculo sobre columnas, otra columna o un número) y se unen con + − × ÷, de arriba hacia abajo.
// Siempre se ve «Dicho en palabras», la fórmula de Excel (que también se puede ESCRIBIR: las filas y la fórmula se mantienen iguales en los dos sentidos; el analizador está en BlockFormula.js) y la vista previa de tres renglones.
// Las columnas se ven por su NOMBRE (la letra va aparte) y se pueden elegir con «Marcar en la tabla» o con «Buscar columna». Lo que ya estaba guardado no cambia: un solo cálculo es una sola fila.
const BK_OPS = ['add', 'sub', 'mul', 'div'];
const BK_SIGN = { add: '+', sub: '−', mul: '×', div: '÷' };
const BK_MAX_PIECES = 10;
const BK_FORMULA_FNS = [['SUMA', 'sum'], ['PROMEDIO', 'avg'], ['MIN', 'min'], ['MAX', 'max'], ['MEDIANA', 'median'], ['MODA', 'mode'], ['CONTARA', 'filled'], ['CONTAR.BLANCO', 'blank'], ['CONTAR.SI', 'cs'], ['SUMAR.SI', 'sumsi'], ['PROMEDIO.SI', 'avgsi'], ['DESDE.CONSUMO', 'from'], ['COLUMNAS', 'cols'], ['PRIMER.CONSUMO.MES', 'pcMes'], ['PRIMER.CONSUMO.COLUMNA', 'pcCol'], ['PRIMER.CONSUMO.VALOR', 'pcVal'], ['SI.VACIO', 'ifEmpty']];
const BK_SGN_FNS = new Set(['from', 'cols', 'pcMes', 'pcCol', 'pcVal', 'ifEmpty']); // las funciones de la fórmula que creó SGN (Excel no las reconoce): sus botones llevan su propio color
const bkFold = (s) => String(s === null || s === undefined ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const bkPieceFromDef = (p) => {
    if (p.type === 'col') return { type: 'col', col: p.col };
    if (p.type === 'num') return { type: 'num', num: String(p.value) };
    // cada bloque guarda CÓMO se buscan sus columnas: por posición (como siempre), por MESES (de «jun-24» al último mes) o por NOMBRE
    const ranges = p.blocks.map((b) => (b.mode === 'months' ? { mode: 'months', from: b.from, to: b.to === undefined ? null : b.to } : (b.mode === 'names' ? { mode: 'names', keys: b.keys.slice() } : { mode: 'pos', from: b.from, to: b.to })));
    return { type: 'fn', fn: p.fn, ranges, withCond: !!p.cond, cop: p.cond ? p.cond.op : 'gt', cv: p.cond ? String(p.cond.value) : '0', fromFirst: !!p.fromFirst, ie: bkIeFromDef(p.ifEmpty) };
};
// «Si queda vacío» (Daniel, 2026-12-08): lo que se pone cuando el cálculo no tiene resultado: un número, un texto u otra columna (null = se deja vacío, como siempre)
const bkIeFromDef = (ie) => (ie ? { kind: ie.kind, num: ie.kind === 'num' ? String(ie.value) : '0', text: ie.kind === 'text' ? ie.value : '', col: ie.kind === 'col' ? ie.col : '' } : null);
// las filas de una columna guardada: la de piezas, o la de siempre (un solo cálculo = una sola fila)
const bkDraftOf = (def) => (Array.isArray(def.pieces)
    ? { pieces: def.pieces.map(bkPieceFromDef), ops: def.ops.slice() }
    : { pieces: [bkPieceFromDef({ type: 'fn', fn: def.fn, blocks: def.blocks, cond: def.cond, fromFirst: def.fromFirst, ifEmpty: def.ifEmpty })], ops: [] });
// ¿la fila da un TEXTO (el mes o la columna del primer consumo, o un texto de «si queda vacío»)? Una columna de texto va sola: no se combina con + − × ÷
const bkIsText = (p) => p.type === 'fn' && (BLOCK_TEXT_FNS.has(p.fn) || (!!p.ie && p.ie.kind === 'text' && BLOCK_EMPTY_FNS.has(p.fn)));
function openBlockDialog(editId, opts) {
    const allCols = (st.data && st.data.columns) || [];
    const added = (st.design.added || []);
    const editing = editId ? added.find((a) => a.id === editId) : null;
    // las columnas que se pueden usar: las anteriores a esta (cada una con su letra de Excel); sin las de referencia ni las de comentarios y selección
    const editAt = editing && allCols.some((c) => c.key === `a_${editing.id}`) ? allCols.findIndex((c) => c.key === `a_${editing.id}`) : allCols.length;
    const before = allCols.slice(0, editAt).map((c, i) => ({ key: c.key, title: columnTitle(c), letter: columnLetter(i), group: c.group, kind: c.kind, month: c.group !== 'reference' && c.kind !== 'comment' && c.kind !== 'select' ? BlockFormula.monthOfLabel(columnTitle(c)) : null })); // month: el mes que dice el nombre de la columna («Consumo jun-24» → 2024-06)
    const usableCol = (c) => c.group !== 'reference' && c.kind !== 'comment' && c.kind !== 'select';
    const cols = before.filter(usableCol);
    const parseCols = before.map((c) => ({ key: c.key, letter: c.letter, usable: usableCol(c), label: c.title, month: c.month }));
    const byKey = new Map(cols.map((c) => [c.key, c]));
    const newLetter = columnLetter(editAt);
    const ends = defaultBlockEnds(cols);
    // las columnas con un MES en su nombre: un bloque nuevo las busca por meses (de «jun-24» al último mes que haya), no por su lugar (Daniel, 2026-11-30)
    const monthCols = cols.filter((c) => c.month);
    const monthList = [...new Set(monthCols.map((c) => c.month))].sort();
    const hasMonths = monthList.length >= 2;
    const newRange = () => (hasMonths ? { mode: 'months', from: monthList[0], to: null } : { mode: 'pos', from: ends.from, to: ends.to });
    const newFn = () => ({ type: 'fn', fn: 'sum', ranges: [newRange()], withCond: false, cop: 'gt', cv: '0', fromFirst: false, ie: null });
    const S = editing ? bkDraftOf(editing) : { pieces: [newFn()], ops: [] };
    Object.assign(S, { open: -1, xlBad: false, xlPos: null, last: '', sr: null });
    const draft = { name: editing ? editing.name : t('main.anBlockName_sum'), cls: editing ? editing.cls || '' : '', decimals: editing ? editing.decimals : null };
    let touchedName = !!editing;
    const hooks = {}; // lo arma setup() cuando la ventana ya existe: toDef (la columna lista para guardar o null), formula (el texto de la fórmula de Excel) y sum (vuelve a dibujar el resumen)
    // Las 4 pestañas del diseño B (Daniel, 2026-12-07, etapa 2d): Crear · Cálculo · Formato · Previsualización (el marco es frameModal, el mismo de comentarios, selección, operación y reglas)
    const pane0 = `${frameTypeLine('calc', 'block')}
        <div class="an-f2">
            <div><label for="an-bk-name">${esc(t('main.anColLabel'))}</label><input type="text" id="an-bk-name" data-help-key="analisis_addName" maxlength="80" autocomplete="off" value="${esc(draft.name)}"></div>
            <div><label for="an-bk-cls">${esc(t('main.anAddedClass'))}</label><input type="text" id="an-bk-cls" data-help-key="anColClass" maxlength="40" autocomplete="off" list="an-bk-cls-list" placeholder="${esc(t('main.anAddedClassNone'))}" value="${esc(draft.cls)}"><datalist id="an-bk-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
        </div>`;
    const pane1 = `<p class="reg-field-label">${esc(t('main.anBkPiecesTitle'))}</p>
        <div class="an-pcs" id="an-bk-pieces"></div>
        <p class="an-bk-warn" id="an-bk-textnote" role="status" style="display:none">${esc(t('main.anBkTextAlone'))}</p>
        <p><button type="button" class="btn btn-secondary an-sm" data-bk="add" data-help-key="analisis_bkAddPiece"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anBkAddPiece'))}</button> <span class="an-bk-note">${esc(t('main.anBkOrderNote'))}</span></p>
        <p class="reg-field-label">${esc(t('main.anBkWordsTitle'))}</p>
        <div class="an-words" id="an-bk-words"></div>
        <label class="reg-field-label" for="an-bk-xl">${esc(t('main.anFormulaExcel'))} · <u>${esc(t('main.anBkXlWrite'))}</u></label>
        <input type="text" id="an-bk-xl" data-help-key="analisis_bkXl" class="an-xl" spellcheck="false" autocomplete="off" placeholder="=SUMA(${esc(cols.length ? `${cols[0].letter}2:${cols[cols.length - 1].letter}2` : 'C2:H2')})" aria-describedby="an-bk-xlmsg">
        <div class="an-fnrow" id="an-bk-fnrow"></div>
        <div class="an-tools an-bk-xltools"><button type="button" class="btn btn-secondary an-sm" data-bk="srchopen" data-help-key="analisis_bkSearch"><i class="bx bx-search" aria-hidden="true"></i> ${esc(t('main.anBkSearchCol'))}</button><button type="button" class="btn btn-secondary an-sm" data-bk="markxl" data-help-key="analisis_bkMark">⌖ ${esc(t('main.anBlockMark'))}</button><span class="an-bk-note">${esc(t('main.anBkInsertNote'))}</span></div>
        <div class="an-sr" id="an-bk-sr" hidden></div>
        <div class="an-legend" id="an-bk-leg"></div>
        <div class="an-xlmsg" id="an-bk-xlmsg" role="status"></div>`;
    const pane2 = `<div class="an-f2">
            <div><label for="an-bk-dec">${esc(t('main.anAddedFormat'))}</label><select id="an-bk-dec" data-help-key="analisis_addDec"><option value="">${esc(t('main.anFmtAuto'))}</option>${[0, 1, 2, 3, 4].map((n) => `<option value="${n}">${esc(t('main.anFmtDecimals', { n }))}</option>`).join('')}</select></div>
        </div>
        <p class="admin-hint an-fd-willmake" data-help-key="analisis_addDec">${esc(t('main.anBkFmtHint'))}</p>`;
    const pane3 = `<p class="reg-field-label">${esc(t('main.an2Preview'))}</p>
        <div id="an-bk-preview"></div>
        <div class="an-fd-sum" id="an-bk-sum" data-help-key="anFdSummary"></div>`;
    const setup = (api) => {
        const overlay = api.overlay;
        const $ = api.$;
        const pieceBadge = () => api.badge(S.pieces.length); // el numerito de la pestaña «Cálculo»: cuántas filas lleva
        $('#an-bk-dec').value = draft.decimals === null || draft.decimals === undefined ? '' : String(draft.decimals);
        const nameOf = (key) => (byKey.has(key) ? byKey.get(key).title : key);
        const posOf = new Map(cols.map((c, i) => [c.key, i]));
        const monthWord = (m) => BlockFormula.monthText(m);
        // las columnas que cubre un bloque, en el orden en que se leen: por MESES (todas las que traen ese mes en su nombre, en orden de fechas, esté donde esté cada una), por NOMBRE (las elegidas) o por posición (de una punta a la otra)
        const rangeCols = (r) => {
            if (r.mode === 'months') {
                const last = monthList[monthList.length - 1];
                const swap = r.to !== null && r.to !== undefined && r.from > r.to;
                const to = r.to === null || r.to === undefined ? last : r.to;
                const lo = swap ? to : r.from; const hi = swap ? r.from : to;
                return monthCols.filter((c) => c.month >= lo && c.month <= hi).sort((x, y) => (x.month < y.month ? -1 : (x.month > y.month ? 1 : posOf.get(x.key) - posOf.get(y.key))));
            }
            if (r.mode === 'names') return (r.keys || []).map((k) => byKey.get(k)).filter(Boolean);
            const a = posOf.get(r.from); const b = posOf.get(r.to);
            return a === undefined || b === undefined ? [] : cols.slice(Math.min(a, b), Math.max(a, b) + 1);
        };
        const countOf = (p) => p.ranges.reduce((s, r) => s + rangeCols(r).length, 0);
        const rangeLabel = (r) => {
            if (r.mode === 'months') return `${monthWord(r.from)} → ${r.to === null || r.to === undefined ? t('main.anBkLast') : monthWord(r.to)}`;
            if (r.mode === 'names') return !r.keys.length ? '—' : (r.keys.length === 1 ? nameOf(r.keys[0]) : `${nameOf(r.keys[0])} +${r.keys.length - 1}`);
            return r.from === r.to ? nameOf(r.from) : `${nameOf(r.from)} → ${nameOf(r.to)}`;
        };
        const rangeLetters = (r) => { const list = rangeCols(r); if (!list.length) return ''; return list.length === 1 ? list[0].letter : `${list[0].letter} → ${list[list.length - 1].letter}`; };
        const rangeModeName = (r) => t(`main.anBkMode_${r.mode || 'pos'}`);
        // pasar un bloque de una forma de buscar las columnas a otra sin cambiar lo que cubre hoy
        const switchMode = (r, mode) => {
            const list = rangeCols(r);
            if (mode === 'months') {
                const ms = list.map((c) => c.month).filter(Boolean).sort();
                const lastM = monthList[monthList.length - 1];
                const from = ms.length ? ms[0] : monthList[0]; const hi = ms.length ? ms[ms.length - 1] : lastM;
                return { mode: 'months', from, to: hi === lastM ? null : hi };
            }
            if (mode === 'names') return { mode: 'names', keys: list.map((c) => c.key).slice(0, 60) };
            const idx = list.map((c) => posOf.get(c.key)).filter((x) => x !== undefined).sort((x, y) => x - y);
            return idx.length ? { mode: 'pos', from: cols[idx[0]].key, to: cols[idx[idx.length - 1]].key } : { mode: 'pos', from: ends.from, to: ends.to };
        };
        // ---- las filas ----
        const typeSelect = (p, i) => {
            const cur = p.type === 'fn' ? p.fn : p.type;
            // dos familias (2026-12-08): «Genéricas (como en Excel)» y «Específicas de SGN»; cada opción lleva su sello (· Excel / · SGN)
            const group = (g, fam, list) => `<optgroup label="${esc(t(`main.anBlockGroup_${g}`))}">${list.map((k) => `<option value="${k}"${cur === k ? ' selected' : ''}>${esc(t(k === 'col' || k === 'num' ? `main.anBkType_${k}` : `main.anBlockFn_${k}`))}${fam ? ` · ${esc(t(`main.anBkSeal_${fam}`))}` : ''}</option>`).join('')}</optgroup>`;
            return `<select data-bk="type" data-pi="${i}" data-help-key="analisis_bkType" aria-label="${esc(t('main.anBkTypeLabel', { n: i + 1 }))}">${BLOCK_FN_GROUPS.map(([g, fam, list]) => group(g, fam, list)).join('')}${group('other', '', ['col', 'num'])}</select>`;
        };
        // el sello de la fila: «Excel» si Excel la entiende; «SGN» si es de las específicas, o si lleva «desde su primer consumo» o «si queda vacío» (Excel no las reconoce)
        const sealOf = (p) => (p.type !== 'fn' ? '' : (blockFamilyOfFn(p.fn) === 'sgn' || p.fromFirst || p.ie ? 'sgn' : 'gen'));
        const sealChip = (p) => { const f = sealOf(p); return f ? `<span class="an-seal an-seal-${f}" title="${esc(t(`main.anBkSealTip_${f}`))}">${esc(t(`main.anBkSeal_${f}`))}</span>` : ''; };
        // «Si queda vacío»: opcional; lo que se pone cuando el cálculo no tiene resultado (un número, un texto u otra columna)
        const ieRow = (p, i) => {
            if (!p.ie) return `<button type="button" class="an-link" data-bk="ie" data-pi="${i}" data-help-key="analisis_bkIfEmpty">＋ ${esc(t('main.anBkIfEmptyAdd'))}</button>`;
            const val = p.ie.kind === 'num' ? `<input type="text" inputmode="decimal" autocomplete="off" class="an-pc-num" data-bk="ienum" data-pi="${i}" data-help-key="analisis_bkIfEmptyValue" value="${esc(p.ie.num)}" aria-label="${esc(t('main.anBkIfEmptyNumber'))}">`
                : (p.ie.kind === 'text' ? `<input type="text" autocomplete="off" maxlength="${BLOCK_IE_TEXT_MAX}" data-bk="ietext" data-pi="${i}" data-help-key="analisis_bkIfEmptyValue" value="${esc(p.ie.text)}" aria-label="${esc(t('main.anBkIfEmptyText'))}" placeholder="${esc(t('main.anBkIfEmptyTextPh'))}">`
                    : blockSelect(cols, `data-bk="iecol" data-pi="${i}" data-help-key="analisis_bkIfEmptyValue" aria-label="${esc(t('main.anBkIfEmptyCol'))}"`, p.ie.col));
            return `<span class="an-ie"><span>${esc(t('main.anBkIfEmptyOn'))}</span><select data-bk="iekind" data-pi="${i}" data-help-key="analisis_bkIfEmptyKind" aria-label="${esc(t('main.anBkIfEmptyKind'))}">${BLOCK_IE_KINDS.map((k) => `<option value="${k}"${p.ie.kind === k ? ' selected' : ''}>${esc(t(`main.anBkIfEmptyK_${k}`))}</option>`).join('')}</select>${val}<button type="button" class="admin-icon-btn" data-bk="noie" data-pi="${i}" data-help-key="analisis_bkIfEmpty" aria-label="${esc(t('main.anBkIfEmptyNone'))}" title="${esc(t('main.anBkIfEmptyNone'))}"><i class="bx bx-x" aria-hidden="true"></i></button></span>`;
        };
        const condRow = (p, i) => `<span class="an-bk-cond2"><select data-bk="cop" data-pi="${i}" data-help-key="analisis_bkCondOp" aria-label="${esc(t('main.anBlockCondLead'))}">${BLOCK_CONDS.map((o) => `<option value="${o}"${p.cop === o ? ' selected' : ''}>${esc(t(`main.anCond_${o}`))}</option>`).join('')}</select><input type="text" inputmode="decimal" autocomplete="off" data-bk="cv" data-pi="${i}" data-help-key="analisis_bkCondValue" value="${esc(p.cv)}" aria-label="${esc(t('main.anBlockCondValue'))}" placeholder="${esc(t('main.anBlockCondValue'))}"></span>`;
        const monthOpts = (value, withLast) => `${withLast ? `<option value=""${value === null || value === undefined ? ' selected' : ''}>${esc(t('main.anBkToLast'))}</option>` : ''}${monthList.map((m) => `<option value="${m}"${value === m ? ' selected' : ''}>${esc(monthWord(m))}</option>`).join('')}`;
        // cómo se buscan las columnas de un bloque (Daniel, 2026-11-30): por MESES (recomendada), por NOMBRE o por posición como Excel
        const modeChips = (r, i, j) => `<div class="an-range an-modes"><span class="an-bk-note">${esc(t('main.anBkModeLabel'))}</span>${['months', 'names', 'pos'].map((m) => `<button type="button" class="an-chipbtn${(r.mode || 'pos') === m ? ' is-on' : ''}" data-bk="rmode" data-pi="${i}" data-ri="${j}" data-v="${m}" data-help-key="analisis_bkMode" aria-pressed="${(r.mode || 'pos') === m ? 'true' : 'false'}"${m === 'months' && !hasMonths ? ' disabled' : ''}>${esc(t(`main.anBkMode_${m}`))}</button>`).join('')}</div>`;
        const rangeBody = (r, i, j) => {
            const mark = `<button type="button" class="btn btn-secondary an-sm" data-bk="markrange" data-pi="${i}" data-ri="${j}" data-help-key="analisis_bkMark">⌖ ${esc(t('main.anBlockMark'))}</button>`;
            if (r.mode === 'months') return `<div class="an-range"><span class="an-lead">${esc(t('main.anBlockFrom'))}</span><select data-bk="rmfrom" data-pi="${i}" data-ri="${j}" data-help-key="analisis_bkMonthFrom" aria-label="${esc(t('main.anBlockFrom'))}">${monthOpts(r.from, false)}</select><span>${esc(t('main.anBlockTo'))}</span><select data-bk="rmto" data-pi="${i}" data-ri="${j}" data-help-key="analisis_bkMonthTo" aria-label="${esc(t('main.anBlockTo'))}">${monthOpts(r.to, true)}</select>${mark}</div><p class="an-bk-ok">${esc(t('main.anBkMonthsNote'))}</p>`;
            if (r.mode === 'names') return `<div class="an-names" role="group" aria-label="${esc(t('main.anBkMode_names'))}">${cols.map((c) => `<label class="an-nm"><input type="checkbox" data-bk="rname" data-pi="${i}" data-ri="${j}" value="${esc(c.key)}"${r.keys.includes(c.key) ? ' checked' : ''}> <span>${esc(c.title)}</span> <small>${esc(c.letter)}</small></label>`).join('')}</div><div class="an-range">${mark}</div><p class="an-bk-ok">${esc(t('main.anBkNamesNote'))}</p>`;
            return `<div class="an-range"><span class="an-lead">${esc(t('main.anBlockFrom'))}</span>${blockSelect(cols, `data-bk="rfrom" data-pi="${i}" data-ri="${j}" data-help-key="analisis_bkRangeFrom" aria-label="${esc(t('main.anBlockFrom'))}"`, r.from)}<span>${esc(t('main.anBlockTo'))}</span>${blockSelect(cols, `data-bk="rto" data-pi="${i}" data-ri="${j}" data-help-key="analisis_bkRangeTo" aria-label="${esc(t('main.anBlockTo'))}"`, r.to)}${mark}</div><p class="an-bk-warn">${esc(t('main.anBkPosNote'))}</p>`;
        };
        const rangeEditor = (p, i) => `<div class="an-pc-ed">${p.ranges.map((r, j) => `${modeChips(r, i, j)}${rangeBody(r, i, j)}${p.ranges.length > 1 ? `<div class="an-pc-actions"><button type="button" class="an-link" data-bk="rdel" data-pi="${i}" data-ri="${j}" data-help-key="analisis_bkRangeDel">${esc(t('main.anBlockRemove'))}</button></div>` : ''}`).join('<hr class="an-hr">')}<div class="an-pc-actions"><button type="button" class="an-link" data-bk="radd" data-pi="${i}" data-help-key="analisis_bkRangeAdd">＋ ${esc(t('main.anBkAnotherBlock'))}</button><button type="button" class="an-link" data-bk="rall" data-pi="${i}" data-help-key="analisis_bkRangeAll">${esc(t('main.anBkAllCols'))}</button><button type="button" class="an-link" data-bk="rclose" data-help-key="analisis_bkRangeClose">${esc(t('main.anMarkDone'))}</button></div></div>`;
        const drawPieces = () => {
            $('#an-bk-pieces').innerHTML = S.pieces.map((p, i) => {
                const opRow = i > 0 ? `<div class="an-opsrow"><span class="an-ops" role="group" aria-label="${esc(t('main.anBkOpLabel'))}">${BK_OPS.map((o) => `<button type="button" class="an-op${S.ops[i - 1] === o ? ' is-on' : ''}" data-bk="op" data-pi="${i - 1}" data-v="${o}" data-help-key="analisis_bkOp" aria-pressed="${S.ops[i - 1] === o ? 'true' : 'false'}" aria-label="${esc(t(`main.anBkOp_${o}`))}" title="${esc(t(`main.anBkOp_${o}`))}">${BK_SIGN[o]}</button>`).join('')}</span></div>` : '';
                let head = `<span class="an-pn" aria-hidden="true">${i + 1}</span>${typeSelect(p, i)}${sealChip(p)}`;
                if (p.type === 'num') head += `<input type="text" inputmode="decimal" autocomplete="off" class="an-pc-num" data-bk="num" data-pi="${i}" data-help-key="analisis_bkNum" value="${esc(p.num)}" aria-label="${esc(t('main.anBkNumber'))}">`;
                else if (p.type === 'col') head += `${blockSelect(cols, `data-bk="pcol" data-pi="${i}" data-help-key="analisis_bkPcol" aria-label="${esc(t('main.anBkColumn'))}"`, p.col)}<button type="button" class="btn btn-secondary an-sm" data-bk="markcol" data-pi="${i}" data-help-key="analisis_bkMark">⌖ ${esc(t('main.anBlockMark'))}</button>`;
                else {
                    head += `<span>${esc(t('main.anBkOf'))}</span><button type="button" class="an-pc-range" data-bk="ropen" data-pi="${i}" data-help-key="analisis_bkRangeOpen" aria-expanded="${S.open === i ? 'true' : 'false'}" title="${esc(p.ranges.map((r) => `${rangeModeName(r)}${rangeLetters(r) ? ` · ${t('main.anBkToday')} ${rangeLetters(r)}` : ''}`).join(' + '))}">${esc(p.ranges.map(rangeLabel).join(' + '))}<small>${esc(blockCountText(countOf(p)))}${p.ranges.every((r) => r.mode === 'months') ? ` · ${esc(t('main.anBkMode_months').toLowerCase())}` : ''}</small></button>`;
                    if (p.fn !== 'months' && !BLOCK_FIRST_FNS.has(p.fn)) head += p.fromFirst ? `<span class="an-mod">✓ ${esc(t('main.anBkFromFirstOn'))}<button type="button" class="admin-icon-btn" data-bk="nofrom" data-pi="${i}" data-help-key="analisis_bkFrom" aria-label="${esc(t('main.anBkNoFrom'))}" title="${esc(t('main.anBkNoFrom'))}"><i class="bx bx-x" aria-hidden="true"></i></button></span>` : `<button type="button" class="an-link" data-bk="from" data-pi="${i}" data-help-key="analisis_bkFrom">＋ ${esc(t('main.anBkFromFirstAdd'))}</button>`;
                    if (p.fn === 'meet') head += condRow(p, i);
                    else if (BLOCK_COND_FNS.has(p.fn)) head += p.withCond ? `<span>${esc(t('main.anBkOnlyThose'))}</span>${condRow(p, i)}<button type="button" class="admin-icon-btn" data-bk="nocond" data-pi="${i}" data-help-key="analisis_bkNoCond" aria-label="${esc(t('main.anBkNoCond'))}" title="${esc(t('main.anBkNoCond'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : `<button type="button" class="an-link" data-bk="cond" data-pi="${i}" data-help-key="analisis_bkCond">＋ ${esc(t('main.anBkOnlyThoseAdd'))}</button>`;
                    if (BLOCK_EMPTY_FNS.has(p.fn)) head += ieRow(p, i);
                }
                if (S.pieces.length > 1) head += `<button type="button" class="admin-icon-btn an-pc-del" data-bk="del" data-pi="${i}" data-help-key="analisis_bkDelPiece" aria-label="${esc(t('main.anBkDelPiece', { n: i + 1 }))}" title="${esc(t('main.anBkDelPiece', { n: i + 1 }))}"><i class="bx bx-x" aria-hidden="true"></i></button>`;
                return `${opRow}<div class="an-pc"><div class="an-pc-h">${head}</div>${S.open === i && p.type === 'fn' ? rangeEditor(p, i) : ''}</div>`;
            }).join('');
        };
        // ---- «Dicho en palabras» y la leyenda de letras ----
        const em = (s) => `<em>${esc(s)}</em>`;
        const colsWords = (p) => `<em>${esc(p.ranges.map((r) => {
            if (r.mode === 'months') return r.to === null || r.to === undefined ? `«${monthWord(r.from)}» ${t('main.anBkWToLast')}` : `«${monthWord(r.from)}» ${t('main.anBkWTo')} «${monthWord(r.to)}»`;
            if (r.mode === 'names') return r.keys.map((k) => `«${nameOf(k)}»`).join(', ');
            return r.from === r.to ? `«${nameOf(r.from)}»` : `«${nameOf(r.from)}» ${t('main.anBkWTo')} «${nameOf(r.to)}»`;
        }).join(` ${t('main.anBkAnd')} `))}</em>`;
        const condWords = (p) => em(t(`main.anBkCW_${p.cop}`, { v: p.cv }));
        // «y si queda vacío, pone 0 / el texto «…» / la columna «…»»
        const ieWords = (p) => (p.ie && BLOCK_EMPTY_FNS.has(p.fn) ? t(`main.anBkWIfEmpty_${p.ie.kind}`, { v: em(p.ie.kind === 'num' ? p.ie.num : (p.ie.kind === 'text' ? p.ie.text : `«${nameOf(p.ie.col)}»`)) }) : '');
        const pieceWords = (p) => {
            if (p.type === 'num') return em(p.num);
            if (p.type === 'col') return t('main.anBkWCol', { col: em(`«${nameOf(p.col)}»`) });
            return t(`main.anBkW_${p.fn}`, { cols: colsWords(p), cond: condWords(p) }) + (p.withCond && BLOCK_COND_FNS.has(p.fn) && p.fn !== 'meet' ? t('main.anBkWCondSuffix', { cond: condWords(p) }) : '') + (p.fromFirst && p.fn !== 'months' && !BLOCK_FIRST_FNS.has(p.fn) ? t('main.anBkWFromFirst') : '') + ieWords(p);
        };
        const drawWords = () => {
            const text = S.pieces.map((p, i) => `${i > 0 ? ` <b>${esc(BK_SIGN[S.ops[i - 1]])}</b> ` : ''}${pieceWords(p)}`).join('');
            $('#an-bk-words').innerHTML = text.charAt(0) === '<' ? text : text.charAt(0).toUpperCase() + text.slice(1);
        };
        const drawLegend = () => {
            const used = new Set(); const lines = [];
            S.pieces.forEach((p) => {
                if (p.type === 'col') used.add(p.col);
                else if (p.type === 'fn') {
                    p.ranges.forEach((r) => { if (r.mode === 'months' || r.mode === 'names') { const l = rangeLetters(r); if (l) lines.push(`${rangeLabel(r)}: ${t('main.anBkToday')} ${l}`); } else { used.add(r.from); used.add(r.to); } });
                    if (p.ie && p.ie.kind === 'col' && BLOCK_EMPTY_FNS.has(p.fn)) used.add(p.ie.col); // la columna que se pone si queda vacío también lleva su letra
                }
            });
            const list = cols.filter((c) => used.has(c.key)).map((c) => `${c.letter} = ${c.title}`);
            $('#an-bk-leg').textContent = [list.length ? t('main.anBkLegend', { list: list.join(' · ') }) : '', lines.length ? t('main.anBkLegendNames', { list: lines.join(' · ') }) : ''].filter(Boolean).join(' · ');
        };
        const colorFor = (cls) => colorOfClass(cls, editing);
        const toDef = () => {
            if (!S.pieces.length || S.pieces.length > BK_MAX_PIECES) return null;
            const pieces = [];
            for (const p of S.pieces) {
                if (p.type === 'col') { if (!byKey.has(p.col)) return null; pieces.push({ type: 'col', col: p.col }); continue; }
                if (p.type === 'num') { const n = numOf(p.num); if (n === null) return null; pieces.push({ type: 'num', value: n }); continue; }
                if (!p.ranges.length || p.ranges.length > 10) return null;
                const blocks = [];
                for (const r of p.ranges) {
                    if (r.mode === 'months') { if (!r.from) return null; blocks.push({ mode: 'months', from: r.from, to: r.to === undefined ? null : r.to }); }
                    else if (r.mode === 'names') { if (!r.keys.length || r.keys.some((k) => !byKey.has(k))) return null; blocks.push({ mode: 'names', keys: r.keys.slice() }); }
                    else { if (!byKey.has(r.from) || !byKey.has(r.to)) return null; blocks.push({ from: r.from, to: r.to }); }
                }
                let cond = null;
                if (p.fn === 'meet' || (p.withCond && BLOCK_COND_FNS.has(p.fn))) { const n = numOf(p.cv); if (n === null) return null; cond = { op: p.cop, value: n }; } // sin número no hay condición: en «cuántas cumplen» es obligatoria
                let ifEmpty = null; // «si queda vacío»: número, texto (hasta 60 letras) u otra columna; sin lo que falte, la fila no está completa
                if (p.ie && BLOCK_EMPTY_FNS.has(p.fn)) {
                    if (p.ie.kind === 'num') { const n = numOf(p.ie.num); if (n === null) return null; ifEmpty = { kind: 'num', value: n }; }
                    else if (p.ie.kind === 'text') { const tx = String(p.ie.text || '').trim().slice(0, BLOCK_IE_TEXT_MAX); if (!tx) return null; ifEmpty = { kind: 'text', value: tx }; }
                    else { if (!byKey.has(p.ie.col)) return null; ifEmpty = { kind: 'col', col: p.ie.col }; }
                }
                pieces.push({ type: 'fn', fn: p.fn, blocks, ...(cond ? { cond } : {}), ...(p.fromFirst && p.fn !== 'months' && !BLOCK_FIRST_FNS.has(p.fn) ? { fromFirst: true } : {}), ...(ifEmpty ? { ifEmpty } : {}) });
            }
            if (pieces.length > 1 && S.pieces.some(bkIsText)) return null; // un resultado de texto va solo en la columna
            return { id: editing ? editing.id : undefined, kind: 'block', name: draft.name.trim(), cls: draft.cls.trim(), color: colorFor(draft.cls.trim()), decimals: draft.decimals, pieces, ops: S.ops.slice() };
        };
        // ---- vista previa y fórmula de Excel (la que escribe el servidor es la buena; la caja se rellena con ella cuando nadie la está escribiendo) ----
        let timer = null; let seq = 0;
        const xl = () => $('#an-bk-xl');
        hooks.toDef = toDef;
        hooks.xlPending = () => { const typed = xl().value.trim(); return !!typed && typed !== '='; }; // hay una fórmula escrita a medias que aún no se entiende
        hooks.formula = () => { const typed = xl().value.trim(); return S.last || (typed && typed !== '=' ? typed : '—'); };
        // el «Resumen» de la última pestaña (solo lectura): lo que se va a agregar, con el cálculo dicho en palabras y la fórmula de Excel
        hooks.sum = () => {
            const decimals = draft.decimals === null || draft.decimals === undefined ? t('main.anFmtAuto') : t('main.anFmtDecimals', { n: draft.decimals });
            const rows = [[t('main.anCgSumType'), `${t('main.anAcG_calc')} › ${t('main.anAcK_block')}`], [t('main.anCgSumName'), draft.name.trim() || '—'], [t('main.anAddedClass'), draft.cls.trim() || t('main.anAddedClassNone')], [t('main.anAddedFormat'), decimals], [t('main.anBkDataTab'), $('#an-bk-words').textContent.trim() || '—'], [t('main.anAdTabFx'), hooks.formula()]];
            $('#an-bk-sum').innerHTML = `<p class="reg-field-label">${esc(t('main.anFdSumTitle'))} <small>${esc(t('main.anFdSumHint'))}</small></p><dl class="an-fd-sumlist">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
        };
        const preview = () => {
            clearTimeout(timer);
            const def = toDef(); const box = $('#an-bk-preview');
            if (!def) { S.last = ''; if (document.activeElement !== xl() && !S.xlBad) xl().value = ''; box.innerHTML = ''; return; }
            timer = setTimeout(async () => {
                const mine = ++seq;
                try {
                    const res = await fetch(`${API}/${st.id}/extractions/${st.extraction.id}/added-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ def: { ...def, name: def.name || 'x' } }) });
                    const out = await res.json().catch(() => ({}));
                    if (mine !== seq) return;
                    if (!res.ok) { S.last = ''; box.innerHTML = ''; return; }
                    S.last = out.formula;
                    if (document.activeElement !== xl() && !S.xlBad) xl().value = out.formula;
                    const numCls = (out.rows || []).some((r) => typeof r.value === 'string') ? '' : ' class="col-num"'; // un resultado de texto va a la izquierda
                    box.innerHTML = `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regDim_codigo'))}</th><th${numCls}>${esc(newLetter)} · ${esc(def.name || t('main.anBlockTitle'))}</th></tr></thead><tbody>${(out.rows || []).map((r) => `<tr><td>${esc(r.label)}</td><td${numCls}>${r.value === null ? '—' : esc(fmtCell(r.value, def.decimals))}</td></tr>`).join('')}</tbody></table></div>`;
                    if (api.step() === 3) hooks.sum(); // el resumen lleva la fórmula del servidor: si ya se está viendo, se actualiza
                } catch { /* sin vista previa */ }
            }, 250);
        };
        const textNote = () => { const el = $('#an-bk-textnote'); if (el) el.style.display = S.pieces.length > 1 && S.pieces.some(bkIsText) ? '' : 'none'; }; // el aviso de que un texto va solo en la columna (inline: el hidden lo pisa el CSS)
        const redraw = () => { drawPieces(); drawWords(); drawLegend(); preview(); pieceBadge(); textNote(); };
        // ---- escribir la fórmula: se lee y las filas se acomodan (y al revés) ----
        const msg = (kind, text) => { const el = $('#an-bk-xlmsg'); el.className = `an-xlmsg${kind ? ` is-${kind}` : ''}`; el.textContent = text || ''; };
        const errText = (e) => t(`main.anBkErr_${e[0]}`, { a: e[1] === undefined || e[1] === null ? '' : e[1], b: e[2] === undefined || e[2] === null ? '' : e[2] });
        const suggestName = () => { if (!touchedName && S.pieces.length === 1 && S.pieces[0].type === 'fn') { draft.name = t(`main.anBlockName_${S.pieces[0].fn}`); $('#an-bk-name').value = draft.name; } }; // el nombre sugerido cambia con lo que se calcula mientras nadie lo escriba
        const onType = () => {
            const src = xl().value;
            if (!src.trim() || src.trim() === '=') { S.xlBad = true; msg('', t('main.anBkXlHint')); return; }
            const out = BlockFormula.parse(src, parseCols);
            if (out.err) { S.xlBad = true; msg('bad', errText(out.err)); return; }
            if (out.pieces.some((p) => p.blocks && p.blocks.length > 10)) { S.xlBad = true; msg('bad', t('main.anBkErr_BLOCKS')); return; }
            S.pieces = out.pieces.map(bkPieceFromDef); S.ops = out.ops.slice(); S.open = -1; S.xlBad = false;
            suggestName(); redraw(); msg('ok', t('main.anBkXlOk'));
        };
        const prefixAt = () => { const el = xl(); const pos = el.selectionStart === null || el.selectionStart === undefined ? el.value.length : el.selectionStart; const m = /[A-Za-z.]*$/.exec(el.value.slice(0, pos)); return { pre: m ? m[0].toUpperCase() : '', pos }; };
        const drawFnChips = () => {
            const { pre } = prefixAt();
            const names = BK_FORMULA_FNS.filter(([n]) => !pre || n.startsWith(pre));
            const letters = /^[A-Z]{1,2}\d*$/.test(pre) ? pre.replace(/\d+$/, '') : '';
            const near = letters ? cols.filter((c) => c.letter.startsWith(letters)).slice(0, 6) : [];
            $('#an-bk-fnrow').innerHTML = `<span class="an-bk-note">${esc(pre ? t('main.anBkFnStarts', { pre }) : t('main.anBkFnAll'))}</span>${names.map(([n, id]) => `<button type="button" class="an-chipbtn${BK_SGN_FNS.has(id) ? ' an-chip-sgn' : ''}" data-bk="fnins" data-v="${n}" data-help-key="analisis_bkFnIns" title="${esc(t(`main.anBkTip_${id}`))}${BK_SGN_FNS.has(id) ? ` · ${esc(t('main.anBkSealTip_sgn'))}` : ''}">${n}</button>`).join('')}${names.length ? '' : `<span class="an-bk-note">${esc(t('main.anBkFnNone'))}</span>`}${near.length ? `<span class="an-bk-note an-fnrow-full">${esc(t('main.anBkColsStarts', { pre: letters }))}</span>${near.map((c) => `<button type="button" class="an-chipbtn" data-bk="refins" data-v="${esc(c.key)}" data-help-key="analisis_bkRefIns" title="${esc(c.title)}">${esc(c.letter)} · ${esc(c.title)}</button>`).join('')}` : ''}`;
        };
        const insertFn = (name) => {
            const el = xl(); const { pre, pos } = prefixAt();
            let head = el.value.slice(0, pos - pre.length); const tail = el.value.slice(pos);
            if (!head.trim()) head = '=';
            el.value = `${head}${name}(${tail}`;
            const np = `${head}${name}(`.length;
            el.focus(); el.setSelectionRange(np, np); S.xlPos = np;
            onType(); drawFnChips();
        };
        // inserta una columna (o un bloque) en la fórmula escrita, en el cursor: una letra a medias se reemplaza, un bloque suelto se mete en SUMA( ) y dentro de una función abierta se cierra el paréntesis
        const insertCols = (lo, hi) => {
            const el = xl(); const a = byKey.get(lo); const b = byKey.get(hi);
            if (!a || !b) return;
            const byMonth = !!(a.month && b.month); // las columnas con mes en su nombre se insertan POR NOMBRE ([jun-24]:[oct-26]), no por letra: así no se descomponen al mover columnas
            let text = byMonth ? (a === b ? `[${monthWord(a.month)}]` : `[${monthWord(a.month)}]:[${monthWord(b.month)}]`) : (a === b ? `${a.letter}2` : `${a.letter}2:${b.letter}2`);
            const cellText = text;
            let pos = S.xlPos === null ? el.value.length : Math.min(S.xlPos, el.value.length);
            if (!el.value.trim()) el.value = '=';
            if (pos < 1 && el.value[0] === '=') pos = 1;
            let head = el.value.slice(0, pos); const tail = el.value.slice(pos);
            const partial = /[A-Za-z]+\d*$/.exec(head);
            if (partial) head = head.slice(0, head.length - partial[0].length); // una letra o función a medias se reemplaza
            const depth = head.split('').reduce((d, ch) => (ch === '(' ? d + 1 : (ch === ')' ? d - 1 : d)), 0);
            let wrapped = false;
            if (a !== b && depth <= 0) { text = `SUMA(${text})`; wrapped = true; }
            const closer = depth > 0 && tail.trim()[0] !== ')' ? ')' : '';
            el.value = head + text + closer + tail;
            S.xlPos = (head + text).length;
            closeSearch(); el.focus(); el.setSelectionRange(S.xlPos, S.xlPos);
            onType(); drawFnChips();
            if (wrapped && !S.xlBad) msg('ok', t('main.anBkWrapped'));
            else if (!wrapped) msg(S.xlBad ? '' : 'ok', t('main.anBkInserted', { cell: cellText, name: a === b ? a.title : `${a.title} → ${b.title}` }) + (S.xlBad ? ` · ${t('main.anBkIncomplete')}` : ''));
        };
        // ---- «Buscar columna» ----
        const searchList = () => { const q = bkFold(($('#an-bk-srq') && $('#an-bk-srq').value || '').trim()); return cols.filter((c) => !q || bkFold(c.title).includes(q) || c.letter.toLowerCase().startsWith(q)); };
        const drawSearch = (first) => {
            const el = $('#an-bk-sr'); if (!S.sr) return;
            if (first || !$('#an-bk-srq')) el.innerHTML = `<div class="an-pkh"><b>${esc(t('main.anBkSearchCol'))}</b><button type="button" class="an-link" data-bk="srclose" data-help-key="analisis_bkSearchClose">${esc(t('main.anBkClose'))}</button></div><input type="text" id="an-bk-srq" data-help-key="analisis_bkSearchBox" autocomplete="off" placeholder="${esc(t('main.anBkSearchPlaceholder'))}" aria-label="${esc(t('main.anBkSearchCol'))}"><div class="an-srl" id="an-bk-srl" role="listbox"></div><span class="an-bk-note">${esc(t('main.anBkSearchNote'))}</span>`;
            const list = searchList().slice(0, 80);
            if (S.sr.act >= list.length) S.sr.act = Math.max(0, list.length - 1);
            const q = bkFold(($('#an-bk-srq').value || '').trim());
            $('#an-bk-srl').innerHTML = list.length ? list.map((c, k) => {
                const at = q ? bkFold(c.title).indexOf(q) : -1;
                const nm = at >= 0 ? `${esc(c.title.slice(0, at))}<mark>${esc(c.title.slice(at, at + q.length))}</mark>${esc(c.title.slice(at + q.length))}` : esc(c.title);
                return `<button type="button" class="an-sri${k === S.sr.act ? ' act' : ''}" role="option" data-help-key="analisis_bkSearchPick" data-bk="srpick" data-v="${esc(c.key)}"><b>${esc(c.letter)}</b><span>${nm}</span></button>`;
            }).join('') : `<div class="an-bk-note an-srnone">${esc(t('main.anBkSearchNone'))}</div>`;
            if (first) setTimeout(() => { const i = $('#an-bk-srq'); if (i) i.focus(); }, 0);
        };
        const openSearch = () => { S.sr = { act: 0 }; $('#an-bk-sr').hidden = false; drawSearch(true); };
        function closeSearch() { S.sr = null; const el = $('#an-bk-sr'); el.hidden = true; el.innerHTML = ''; }
        const setType = (i, v) => {
            const old = S.pieces[i];
            if (v === 'col') S.pieces[i] = { type: 'col', col: old.type === 'col' ? old.col : (cols[0] ? cols[0].key : '') };
            else if (v === 'num') S.pieces[i] = { type: 'num', num: old.type === 'num' ? old.num : '100' };
            else { const keep = old.type === 'fn' ? old : null; S.pieces[i] = { type: 'fn', fn: v, ranges: keep ? keep.ranges : [newRange()], withCond: !!keep && keep.withCond && BLOCK_COND_FNS.has(v) && v !== 'meet', cop: keep ? keep.cop : 'gt', cv: keep ? keep.cv : '0', fromFirst: !!keep && !!keep.fromFirst && v !== 'months' && !BLOCK_FIRST_FNS.has(v), ie: keep && keep.ie && BLOCK_EMPTY_FNS.has(v) ? keep.ie : null }; }
            if (S.pieces[i].type !== 'fn') S.open = -1;
            suggestName();
        };
        drawPieces(); drawWords(); drawLegend(); drawFnChips(); pieceBadge(); textNote();
        msg('', t('main.anBkXlHint'));
        preview();
        overlay.addEventListener('click', (event) => {
            const b = event.target.closest('[data-bk]');
            if (b && b.tagName !== 'SELECT' && b.tagName !== 'INPUT') {
                const k = b.dataset.bk; const i = Number(b.dataset.pi); const j = Number(b.dataset.ri);
                if (k === 'fnins') { insertFn(b.dataset.v); return; }
                if (k === 'refins' || k === 'srpick') { insertCols(b.dataset.v, b.dataset.v); return; }
                if (k === 'srchopen') { openSearch(); return; }
                if (k === 'srclose') { closeSearch(); return; }
                if (k === 'markxl') { const first = cols[0] ? cols[0].key : ''; markOnTable({ cols, from: first, to: first, overlay, onDone: (r) => insertCols(r.from, r.to) }); return; }
                if (k === 'markrange') {
                    const r = S.pieces[i] && S.pieces[i].ranges[j];
                    if (r) {
                        const cur = rangeCols(r); const f = cur.length ? cur[0].key : ends.from; const l = cur.length ? cur[cur.length - 1].key : ends.to;
                        markOnTable({ cols, from: f, to: l, overlay, onDone: (m) => {
                            const a = byKey.get(m.from); const b = byKey.get(m.to);
                            if (r.mode === 'months' && a && b && a.month && b.month) { // por meses: se guardan los MESES de las dos columnas marcadas, no su lugar
                                const lo = a.month <= b.month ? a.month : b.month; const hi = a.month <= b.month ? b.month : a.month;
                                r.from = lo; r.to = hi === monthList[monthList.length - 1] ? null : hi;
                            } else if (r.mode === 'names') { // por nombre: las marcadas se suman a las que ya estaban
                                const x = posOf.get(m.from); const y = posOf.get(m.to);
                                if (x !== undefined && y !== undefined) r.keys = [...new Set([...r.keys, ...cols.slice(Math.min(x, y), Math.max(x, y) + 1).map((c) => c.key)])].slice(0, 60);
                            } else { r.mode = 'pos'; r.from = m.from; r.to = m.to; delete r.keys; }
                            S.xlBad = false; redraw();
                        } });
                    }
                    return;
                }
                if (k === 'markcol') { const p = S.pieces[i]; if (p) markOnTable({ cols, from: p.col, to: p.col, overlay, onDone: (m) => { p.col = m.from; S.xlBad = false; redraw(); } }); return; }
                // cualquier otro cambio en las filas: la fórmula se reescribe desde ellas (lo escrito a medias se deja)
                S.xlBad = false; if (document.activeElement === xl()) xl().blur(); msg('', t('main.anBkXlHint'));
                if (k === 'add') { if (S.pieces.length < BK_MAX_PIECES) { S.pieces.push(newFn()); S.ops.push('add'); S.open = S.pieces.length - 1; } }
                else if (k === 'del') { S.pieces.splice(i, 1); if (i === 0) S.ops.shift(); else S.ops.splice(i - 1, 1); S.open = -1; suggestName(); }
                else if (k === 'op') S.ops[i] = b.dataset.v;
                else if (k === 'ropen') S.open = S.open === i ? -1 : i;
                else if (k === 'rclose') S.open = -1;
                else if (k === 'radd') { if (S.pieces[i].ranges.length < 10) S.pieces[i].ranges.push(newRange()); }
                else if (k === 'rdel') S.pieces[i].ranges.splice(j, 1);
                else if (k === 'rall') S.pieces[i].ranges = [newRange()];
                else if (k === 'cond') S.pieces[i].withCond = true;
                else if (k === 'nocond') S.pieces[i].withCond = false;
                else if (k === 'from') S.pieces[i].fromFirst = true; // «desde su primer consumo»
                else if (k === 'nofrom') S.pieces[i].fromFirst = false;
                else if (k === 'ie') S.pieces[i].ie = { kind: 'num', num: '0', text: '', col: cols[0] ? cols[0].key : '' }; // «Si queda vacío»: empieza poniendo un 0
                else if (k === 'noie') S.pieces[i].ie = null;
                else if (k === 'rmode') { const r = S.pieces[i].ranges[j]; if (r && (r.mode || 'pos') !== b.dataset.v && (b.dataset.v !== 'months' || hasMonths)) S.pieces[i].ranges[j] = switchMode(r, b.dataset.v); }
                else return;
                redraw();
                return;
            }
            if (event.target === xl()) { S.xlPos = xl().selectionStart; drawFnChips(); }
        });
        overlay.addEventListener('change', (event) => {
            const el = event.target;
            if (el.id === 'an-bk-dec') { draft.decimals = el.value === '' ? null : Number(el.value); preview(); return; }
            if (el.id === 'an-bk-cls') { draft.cls = el.value; return; }
            const k = el.dataset && el.dataset.bk;
            if (!k || (el.tagName !== 'SELECT' && k !== 'rname')) return;
            const i = Number(el.dataset.pi); const j = Number(el.dataset.ri);
            S.xlBad = false;
            if (k === 'type') setType(i, el.value);
            else if (k === 'cop') S.pieces[i].cop = el.value;
            else if (k === 'rfrom') S.pieces[i].ranges[j].from = el.value;
            else if (k === 'rto') S.pieces[i].ranges[j].to = el.value;
            else if (k === 'rmfrom') S.pieces[i].ranges[j].from = el.value;
            else if (k === 'rmto') S.pieces[i].ranges[j].to = el.value === '' ? null : el.value;
            else if (k === 'rname') { const r = S.pieces[i].ranges[j]; if (el.checked) { if (r.keys.length < 60) r.keys = [...new Set([...r.keys, el.value])]; else el.checked = false; } else r.keys = r.keys.filter((x) => x !== el.value); }
            else if (k === 'pcol') S.pieces[i].col = el.value;
            else if (k === 'iekind') { const ie = S.pieces[i].ie; if (ie) { ie.kind = el.value; if (ie.kind === 'col' && !ie.col) ie.col = cols[0] ? cols[0].key : ''; } }
            else if (k === 'iecol') { if (S.pieces[i].ie) S.pieces[i].ie.col = el.value; }
            else return;
            const names = overlay.querySelector('.an-names'); const keepTop = names ? names.scrollTop : 0; // marcar una casilla no manda la lista de nombres al principio
            redraw();
            const names2 = overlay.querySelector('.an-names'); if (names2) names2.scrollTop = keepTop;
        });
        overlay.addEventListener('input', (event) => {
            const el = event.target;
            if (el.id === 'an-bk-name') { draft.name = el.value; touchedName = true; return; }
            if (el.id === 'an-bk-cls') { draft.cls = el.value; return; }
            if (el.id === 'an-bk-xl') { S.xlPos = el.selectionStart; onType(); drawFnChips(); return; }
            if (el.id === 'an-bk-srq') { if (S.sr) { S.sr.act = 0; drawSearch(false); } return; }
            const k = el.dataset && el.dataset.bk;
            if (k === 'cv') { S.pieces[Number(el.dataset.pi)].cv = el.value; S.xlBad = false; drawWords(); preview(); }
            else if (k === 'num') { S.pieces[Number(el.dataset.pi)].num = el.value; S.xlBad = false; drawWords(); preview(); }
            else if (k === 'ienum' || k === 'ietext') { const ie = S.pieces[Number(el.dataset.pi)].ie; if (ie) { ie[k === 'ienum' ? 'num' : 'text'] = el.value; S.xlBad = false; drawWords(); preview(); } }
        });
        overlay.addEventListener('keydown', (event) => {
            if (event.target.id === 'an-bk-srq' && S.sr) {
                const n = searchList().slice(0, 80).length;
                if (event.key === 'ArrowDown') { event.preventDefault(); S.sr.act = Math.min(S.sr.act + 1, n - 1); drawSearch(false); }
                else if (event.key === 'ArrowUp') { event.preventDefault(); S.sr.act = Math.max(S.sr.act - 1, 0); drawSearch(false); }
                else if (event.key === 'Enter') { event.preventDefault(); const pick = searchList()[S.sr.act]; if (pick) insertCols(pick.key, pick.key); }
                else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeSearch(); xl().focus(); }
            }
        }, true);
        overlay.addEventListener('keyup', (event) => { if (event.target === xl()) { S.xlPos = xl().selectionStart; drawFnChips(); } });
        overlay.addEventListener('focusout', (event) => { if (event.target === xl() && !S.xlBad && S.last) xl().value = S.last; }); // al salir de la caja, la fórmula queda como la escribe el servidor
        if (!editing) setTimeout(() => { const box = $('#an-bk-name'); box.focus(); box.select(); }, 0);
    };
    frameModal({
        title: t(editing ? 'main.anBlockEditTitle' : 'main.anBlockTitle'),
        dataLabel: t('main.anBkDataTab'), dataHelp: 'analisis_bkTab1',
        panes: [pane0, pane1, pane2, pane3],
        editing, opts,
        // no se pasa de pestaña (ni se guarda) si falta el nombre, si hay una fórmula escrita a medias o si alguna fila no está completa (columnas, número o condición)
        guard: (n) => {
            if (n >= 1 && !draft.name.trim()) return { tab: 0, msg: t('main.anErr_ADDED_NAME') };
            if (n >= 2 && S.xlBad && hooks.xlPending && hooks.xlPending()) return { tab: 1, msg: t('main.anBkXlPending') };
            if (n >= 2 && S.pieces.length > 1 && S.pieces.some(bkIsText)) return { tab: 1, msg: t('main.anBkErr_TEXTALONE') };
            if (n >= 2 && !hooks.toDef()) return { tab: 1, msg: t('main.anErr_ADDED_BLOCK') };
            if (n >= 3 && !editing && added.length >= 40) return { tab: 0, msg: t('main.anErr_ADDED_TOO_MANY') };
            return null;
        },
        onShow: (n) => { if (n === 3 && hooks.sum) hooks.sum(); },
        ready: setup,
        save: async () => {
            const def = hooks.toDef();
            const next = editing ? added.map((a) => (a.id === editing.id ? def : a)) : [...added, { ...def, id: `a${Date.now().toString(36)}` }];
            await saveAdded(next);
        }
    });
}

// ---- «Criterio» (pieza 2): reglas «si… entonces…», de arriba abajo; gana la primera que se cumple ----------------------------------------------------------------------------------------
const COND_OPS = ['lt', 'lte', 'gt', 'gte', 'between', 'notBetween', 'eq', 'neq', 'contains', 'empty', 'notEmpty', 'blankZero'];
const COND_GROUPS = [['eq', ['eq', 'neq']], ['num', ['lt', 'lte', 'gt', 'gte', 'between', 'notBetween']], ['text', ['contains']], ['empty', ['empty', 'notEmpty', 'blankZero']]]; // las condiciones por tipo (Igualdad, Números, Texto, Vacíos), igual que las acciones
const NUMERIC_COND_OPS = new Set(['lt', 'lte', 'gt', 'gte', 'between', 'notBetween']);
const NO_VALUE_COND_OPS = new Set(['empty', 'notEmpty', 'blankZero']);
const RESULT_TYPES = ['text', 'value', 'col', 'empty'];
const SCAN_RESULT_TYPES = ['name', 'found', 'text', 'value', 'col', 'empty']; // una regla de bloque también puede poner el nombre o el valor de la columna que cumplió
const numOf = (v) => { const s = String(v === null || v === undefined ? '' : v).trim(); if (s === '') return null; const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : null; };

function openCriterionDialog(editId, opts) {
    const allCols = (st.data && st.data.columns) || [];
    const added = (st.design.added || []);
    const editing = editId ? added.find((a) => a.id === editId) : null;
    // las columnas que se pueden revisar: todas las del archivo y las agregadas ANTES de esta (cada una con su letra de Excel)
    const editAt = editing && allCols.some((c) => c.key === `a_${editing.id}`) ? allCols.findIndex((c) => c.key === `a_${editing.id}`) : allCols.length; // una columna agregada que aún no se arma (cambio sin aplicar) puede usar todas las que ya están
    const pickable = allCols.map((c, i) => ({ key: c.key, title: columnTitle(c), letter: columnLetter(i), kind: c.kind, group: c.group })).filter((c, i) => c.kind !== 'comment' && c.kind !== 'select' && i < editAt);
    const blockCols = pickable.filter((c) => c.group !== 'reference'); // las que cuentan en un bloque
    const newLetter = columnLetter(editing ? editAt : allCols.length);
    const blankRes = (type) => ({ type, text: '', value: '', col: pickable[0] ? pickable[0].key : '' });
    const fromResult = (r) => {
        if (!r || r.empty) return blankRes('empty');
        if (r.name) return blankRes('name');
        if (r.found) return blankRes('found');
        if (r.col !== undefined) return { ...blankRes('col'), col: r.col };
        if (r.text !== undefined) return { ...blankRes('text'), text: r.text };
        return { ...blankRes('value'), value: String(r.value) };
    };
    const blankCond = () => ({ col: pickable[0] ? pickable[0].key : '', op: 'gt', value: '', value2: '' });
    const blankScan = () => ({ scan: true, ...defaultBlockEnds(blockCols), dir: 'asc', cond: { op: 'gt', value: '0', value2: '' }, res: blankRes('name') });
    const scanFromRule = (r) => ({ scan: true, from: r.scan.from, to: r.scan.to, dir: r.scan.dir === 'desc' ? 'desc' : 'asc', cond: { op: r.scan.cond.op, value: r.scan.cond.value === undefined ? '' : String(r.scan.cond.value), value2: r.scan.cond.value2 === undefined ? '' : String(r.scan.cond.value2) }, res: fromResult(r.result) });
    const draft = editing
        ? { name: editing.name, cls: editing.cls || '', decimals: editing.decimals, rules: editing.rules.map((r) => (r.scan ? scanFromRule(r) : ({ conds: r.conds.map((c) => ({ col: c.col, op: c.op, value: c.value === undefined ? '' : String(c.value), value2: c.value2 === undefined ? '' : String(c.value2) })), join: r.join === 'or' ? 'or' : 'and', res: fromResult(r.result) }))), otherwise: fromResult(editing.otherwise) }
        : { name: '', cls: '', decimals: null, rules: [{ conds: [blankCond()], join: 'and', res: blankRes('text') }], otherwise: blankRes('empty') };
    const hooks = {}; // lo arma setup() cuando la ventana ya existe: toDef (la columna lista para guardar o null) y formula (el texto de la fórmula de Excel)
    // Las 4 pestañas del diseño B (Daniel, 2026-12-07, etapa 2c): Crear · Reglas · Formato · Previsualización (el marco es frameModal, el mismo de comentarios, selección y operación)
    const pane0 = `${frameTypeLine('calc', 'criterion')}
        <div class="an-f2">
            <div><label for="an-cr-name">${esc(t('main.anColLabel'))}</label><input type="text" id="an-cr-name" data-help-key="analisis_addName" maxlength="80" autocomplete="off" value="${esc(draft.name)}"></div>
            <div><label for="an-cr-cls">${esc(t('main.anAddedClass'))}</label><input type="text" id="an-cr-cls" data-help-key="anColClass" maxlength="40" autocomplete="off" list="an-cr-cls-list" placeholder="${esc(t('main.anAddedClassNone'))}" value="${esc(draft.cls)}"><datalist id="an-cr-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
        </div>`;
    const pane1 = `<p class="reg-field-label">${esc(t('main.anRules'))}</p>
        <div class="an-rules" id="an-cr-rules"></div>
        <p><button type="button" class="btn btn-secondary" data-an-addrule data-help-key="analisis_crAddRule"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddRule'))}</button> <button type="button" class="btn btn-secondary" data-an-addscan data-help-key="anReglaBloque"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddScanRule'))}</button></p>
        <div class="an-step" id="an-cr-other"></div>
        <div class="an-fx-notes" id="an-cr-notes" data-help-key="analisis_crNotes" role="status"></div>
        <p class="reg-field-label">${esc(t('main.anFormulaExcel'))}</p>
        <div class="an-formula" id="an-cr-formula">—</div>`;
    const pane2 = `<div class="an-f2">
            <div><label for="an-cr-dec">${esc(t('main.anAddedFormat'))}</label><select id="an-cr-dec" data-help-key="analisis_addDec"><option value="">${esc(t('main.anFmtAuto'))}</option>${[0, 1, 2, 3, 4].map((n) => `<option value="${n}">${esc(t('main.anFmtDecimals', { n }))}</option>`).join('')}</select></div>
        </div>
        <p class="admin-hint an-fd-willmake" data-help-key="analisis_addDec">${esc(t('main.anCrFmtHint'))}</p>`;
    const pane3 = `<p class="reg-field-label">${esc(t('main.an2Preview'))}</p>
        <div id="an-cr-preview"></div>
        <div class="an-fd-sum" id="an-cr-sum" data-help-key="anFdSummary"></div>`;
    const setup = (api) => {
        const overlay = api.overlay;
        const $ = api.$;
        $('#an-cr-dec').value = draft.decimals === null || draft.decimals === undefined ? '' : String(draft.decimals);
        const colSel = (value, attrs) => `<select ${attrs}>${pickable.map((c) => `<option value="${esc(c.key)}"${value === c.key ? ' selected' : ''}>${esc(c.letter)} · ${esc(c.title)}</option>`).join('')}</select>`;
        const resultEditor = (res, scope, types = RESULT_TYPES) => {
            const typeSel = `<select data-cr="${scope}" data-f="rtype" data-help-key="analisis_crResType" aria-label="${esc(t('main.anThen'))}">${types.map((r) => `<option value="${r}"${res.type === r ? ' selected' : ''}>${esc(t(`main.anRes_${r}`))}</option>`).join('')}</select>`;
            if (res.type === 'text') return `${typeSel}<input type="text" maxlength="80" data-cr="${scope}" data-f="rtext" data-help-key="analisis_crResText" value="${esc(res.text)}" placeholder="${esc(t('main.anResTextPh'))}" aria-label="${esc(t('main.anRes_text'))}">`;
            if (res.type === 'value') return `${typeSel}<input type="text" inputmode="decimal" data-cr="${scope}" data-f="rvalue" data-help-key="analisis_crResValue" value="${esc(res.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anRes_value'))}">`;
            if (res.type === 'col') return `${typeSel}${colSel(res.col, `data-cr="${scope}" data-f="rcol" data-help-key="analisis_crResCol" aria-label="${esc(t('main.anBkColumn'))}"`)}`;
            return typeSel;
        };
        // la regla de bloque: recorre las columnas del bloque (de izquierda a derecha o al revés) y se queda con la primera donde se cumple la condición
        const scanCard = (rule, i) => {
            const attrs = (f) => `data-cr="r${i}" data-f="${f}"`;
            const c = rule.cond; let vals = '';
            if (!NO_VALUE_COND_OPS.has(c.op)) {
                vals = `<input type="text" ${NUMERIC_COND_OPS.has(c.op) ? 'inputmode="decimal"' : ''} ${attrs('sval')} data-help-key="analisis_crValue" value="${esc(c.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">`;
                if (c.op === 'between' || c.op === 'notBetween') vals += `<span>${esc(t('main.anBetweenAnd'))}</span><input type="text" inputmode="decimal" ${attrs('sval2')} data-help-key="analisis_crValue" value="${esc(c.value2)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">`;
            }
            const delBtn = draft.rules.length > 1 ? `<button type="button" class="admin-icon-btn" data-an-delrule="${i}" data-help-key="analisis_crDelRule" aria-label="${esc(t('main.anRemoveRule'))}" title="${esc(t('main.anRemoveRule'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : '';
            return `<div class="an-rule an-rule-scan"><div class="an-rulehead"><b>${esc(t('main.anScanTitle', { n: i + 1 }))}</b>${delBtn}</div>
                <div class="an-cond"><span class="an-lead">${esc(t('main.anScanReview'))}</span><span>${esc(t('main.anBlockFrom'))}</span>${blockSelect(blockCols, `${attrs('sfrom')} data-help-key="analisis_crScanFrom" aria-label="${esc(t('main.anBlockFrom'))}"`, rule.from)}<span>${esc(t('main.anBlockTo'))}</span>${blockSelect(blockCols, `${attrs('sto')} data-help-key="analisis_crScanTo" aria-label="${esc(t('main.anBlockTo'))}"`, rule.to)}<button type="button" class="btn btn-secondary an-sm" data-an-markblock data-cr-scan="${i}" data-help-key="analisis_bkMark">⌖ ${esc(t('main.anBlockMark'))}</button><span class="an-cnt">${esc(blockCountText(blockCount(blockCols, rule.from, rule.to)))}</span></div>
                <div class="an-cond"><span class="an-lead">${esc(t('main.anScanDir'))}</span><select ${attrs('sdir')} data-help-key="analisis_crScanDir" aria-label="${esc(t('main.anScanReview'))} ${esc(t('main.anScanDir'))}"><option value="asc"${rule.dir === 'asc' ? ' selected' : ''}>${esc(t('main.anScanDir_asc'))}</option><option value="desc"${rule.dir === 'desc' ? ' selected' : ''}>${esc(t('main.anScanDir_desc'))}</option></select></div>
                <div class="an-cond"><span class="an-lead">${esc(t('main.anScanWhere'))}</span><select ${attrs('sop')} data-help-key="analisis_crOp" aria-label="${esc(t('main.anScanWhere'))}">${groupedOptions(COND_GROUPS, 'anCondGroup', 'anCond', c.op)}</select>${vals}</div>
                <div class="an-cond"><span class="an-lead">${esc(t('main.anThen'))}</span>${resultEditor(rule.res, `r${i}`, SCAN_RESULT_TYPES)}</div></div>`;
        };
        const draw = () => {
            api.badge(draft.rules.length); // el numerito de la pestaña «Reglas»: cuántas lleva
            $('#an-cr-rules').innerHTML = draft.rules.map((rule, i) => {
                if (rule.scan) return scanCard(rule, i);
                const conds = rule.conds.map((c, j) => {
                    const lead = j === 0 ? t('main.anIf') : t(rule.join === 'or' ? 'main.anOrElse' : 'main.anAndAlso');
                    const attrs = (f) => `data-cr="r${i}" data-c="${j}" data-f="${f}"`;
                    let vals = '';
                    if (!NO_VALUE_COND_OPS.has(c.op)) {
                        vals = `<input type="text" ${NUMERIC_COND_OPS.has(c.op) ? 'inputmode="decimal"' : ''} ${attrs('value')} data-help-key="analisis_crValue" value="${esc(c.value)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">`;
                        if (c.op === 'between' || c.op === 'notBetween') vals += `<span>${esc(t('main.anBetweenAnd'))}</span><input type="text" inputmode="decimal" ${attrs('value2')} data-help-key="analisis_crValue" value="${esc(c.value2)}" placeholder="${esc(t('main.anArgValuePh'))}" aria-label="${esc(t('main.anArgValuePh'))}">`;
                    }
                    return `<div class="an-cond"><span class="an-lead">${esc(lead)}</span>${colSel(c.col, `${attrs('col')} data-help-key="analisis_crCol" aria-label="${esc(t('main.anIf'))}"`)}<select ${attrs('op')} data-help-key="analisis_crOp" aria-label="${esc(t('main.anTypeCriterion'))}">${groupedOptions(COND_GROUPS, 'anCondGroup', 'anCond', c.op)}</select>${vals}${rule.conds.length > 1 ? `<button type="button" class="admin-icon-btn" data-an-delcond="${i}:${j}" data-help-key="analisis_crDelCond" aria-label="${esc(t('main.anRemoveCond'))}" title="${esc(t('main.anRemoveCond'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : ''}</div>`;
                }).join('');
                const join = rule.conds.length > 1 ? `<div class="an-cond"><span class="an-lead">${esc(t('main.anJoinLabel'))}</span><select data-cr="r${i}" data-f="join" data-help-key="analisis_crJoin" aria-label="${esc(t('main.anJoinLabel'))}"><option value="and"${rule.join === 'and' ? ' selected' : ''}>${esc(t('main.anJoinAnd'))}</option><option value="or"${rule.join === 'or' ? ' selected' : ''}>${esc(t('main.anJoinOr'))}</option></select></div>` : '';
                return `<div class="an-rule"><div class="an-rulehead"><b>${esc(t('main.anRuleN', { n: i + 1 }))}</b>${draft.rules.length > 1 ? `<button type="button" class="admin-icon-btn" data-an-delrule="${i}" data-help-key="analisis_crDelRule" aria-label="${esc(t('main.anRemoveRule'))}" title="${esc(t('main.anRemoveRule'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : ''}</div>${conds}${rule.conds.length < 5 ? `<div><button type="button" class="btn btn-secondary" data-an-addcond="${i}" data-help-key="analisis_crAddCond"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.anAddCond'))}</button></div>` : ''}${join}<div class="an-cond"><span class="an-lead">${esc(t('main.anThen'))}</span>${resultEditor(rule.res, `r${i}`)}</div></div>`;
            }).join('');
            $('#an-cr-other').innerHTML = `<b>·</b><span>${esc(t('main.anNoneMatch'))}</span>${resultEditor(draft.otherwise, 'o')}`;
            crNotes();
        };
        // avisos de rangos (Daniel, 2026-12-09): reglas que se empalman, rangos que ninguna considera y reglas que nunca se cumplen. Solo las reglas de números sobre UNA misma columna se analizan; si alguna regla es de otra forma, no se afirma nada de lo que ninguna recoge.
        const crNotes = () => {
            const box = $('#an-cr-notes');
            if (!box) return;
            const F = window.AnFormula;
            const letterOf = new Map(pickable.map((c) => [c.key, c.letter]));
            const resText = (res) => (res.type === 'text' ? res.text.trim() : res.type === 'value' ? String(res.value).trim() : res.type === 'col' ? (letterOf.get(res.col) || '') : '');
            const snipOf = (rule) => { const txt = rule.conds.map((c) => `${letterOf.get(c.col) || ''} ${t(`main.anCond_${c.op}`)}${NO_VALUE_COND_OPS.has(c.op) ? '' : ` ${c.value}${c.op === 'between' || c.op === 'notBetween' ? ` ${t('main.anBetweenAnd')} ${c.value2}` : ''}`}`).join(rule.join === 'or' ? ' / ' : ` ${t('main.anFxAnd')} `); return txt.length > 44 ? `${txt.slice(0, 43)}…` : txt; };
            const items = []; let all = true; let col = null;
            draft.rules.forEach((rule, i) => {
                const r = rule.scan ? null : F.ruleSet({ conds: rule.conds.map((c) => ({ col: c.col, op: c.op, value: c.value, value2: c.value2 })), join: rule.join }, numOf);
                if (!r || r.col === null || (col !== null && col !== r.col)) { all = false; return; }
                col = r.col;
                items.push({ set: r.set, n: i + 1, spans: [], snip: snipOf(rule), label: resText(rule.res) || t('main.anRuleN', { n: i + 1 }) });
            });
            const o = draft.otherwise;
            const a = items.length ? F.analyzeItems(items, o.type === 'empty' ? { empty: true, label: '' } : { label: resText(o) }) : { notes: [], map: null };
            const only = new Set(['impossible', 'neverOne', 'neverMany', 'overlap']);
            const notes = all ? a.notes : a.notes.filter((n) => only.has(n.code));
            box.innerHTML = window.AnFxUi.notesHtml(notes, all && a.map ? [a.map] : [], t, 'r');
        };
        const colorFor = (cls) => colorOfClass(cls, editing); // el mismo nombre de clasificación lleva el mismo color en las columnas consultadas y en las agregadas
        const parseResult = (res) => {
            if (res.type === 'empty') return { empty: true };
            if (res.type === 'name') return { name: true };
            if (res.type === 'found') return { found: true };
            if (res.type === 'text') { const tx = res.text.trim(); return tx ? { text: tx } : null; }
            if (res.type === 'value') { const n = numOf(res.value); return n === null ? null : { value: n }; }
            return res.col ? { col: res.col } : null;
        };
        const toDef = () => {
            const rules = [];
            for (const rule of draft.rules) {
                if (rule.scan) {
                    if (!blockCols.some((c) => c.key === rule.from) || !blockCols.some((c) => c.key === rule.to)) return null;
                    const k = rule.cond; let cond;
                    if (NO_VALUE_COND_OPS.has(k.op)) cond = { op: k.op };
                    else if (k.op === 'between' || k.op === 'notBetween') { const lo = numOf(k.value); const hi = numOf(k.value2); if (lo === null || hi === null) return null; cond = { op: k.op, value: lo, value2: hi }; }
                    else if (NUMERIC_COND_OPS.has(k.op)) { const n = numOf(k.value); if (n === null) return null; cond = { op: k.op, value: n }; }
                    else { const text = String(k.value).trim(); if (!text) return null; cond = { op: k.op, value: text }; }
                    const sres = parseResult(rule.res);
                    if (!sres) return null;
                    rules.push({ scan: { from: rule.from, to: rule.to, dir: rule.dir, cond }, result: sres });
                    continue;
                }
                const conds = [];
                for (const c of rule.conds) {
                    if (!c.col) return null;
                    if (NO_VALUE_COND_OPS.has(c.op)) { conds.push({ col: c.col, op: c.op }); continue; }
                    if (c.op === 'between' || c.op === 'notBetween') { const a = numOf(c.value); const b = numOf(c.value2); if (a === null || b === null) return null; conds.push({ col: c.col, op: c.op, value: a, value2: b }); continue; }
                    if (NUMERIC_COND_OPS.has(c.op)) { const n = numOf(c.value); if (n === null) return null; conds.push({ col: c.col, op: c.op, value: n }); continue; }
                    const text = String(c.value).trim();
                    if (!text) return null;
                    conds.push({ col: c.col, op: c.op, value: text });
                }
                const result = parseResult(rule.res);
                if (!result) return null;
                rules.push({ conds, join: rule.join, result });
            }
            const otherwise = draft.otherwise.type === 'empty' ? null : parseResult(draft.otherwise);
            if (draft.otherwise.type !== 'empty' && !otherwise) return null;
            return { id: editing ? editing.id : undefined, kind: 'criterion', name: draft.name.trim(), cls: draft.cls.trim(), color: colorFor(draft.cls.trim()), decimals: draft.decimals, rules, otherwise };
        };
        hooks.toDef = toDef;
        hooks.formula = () => ($('#an-cr-formula').textContent || '—');
        let timer = null; let seq = 0;
        const preview = () => {
            clearTimeout(timer);
            const def = toDef();
            const box = $('#an-cr-preview'); const fx = $('#an-cr-formula');
            if (!def) { fx.textContent = '—'; box.innerHTML = ''; return; }
            timer = setTimeout(async () => {
                const mine = ++seq;
                try {
                    const res = await fetch(`${API}/${st.id}/extractions/${st.extraction.id}/added-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ def: { ...def, name: def.name || 'x' } }) });
                    const out = await res.json().catch(() => ({}));
                    if (mine !== seq) return;
                    if (!res.ok) { fx.textContent = '—'; box.innerHTML = ''; return; }
                    fx.textContent = out.formula;
                    box.innerHTML = `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regDim_codigo'))}</th><th>${esc(newLetter)} · ${esc(def.name || t('main.anCriterionTitle'))}</th></tr></thead><tbody>${(out.rows || []).map((r) => `<tr><td>${esc(r.label)}</td><td>${r.value === null ? '—' : esc(fmtCell(r.value, def.decimals))}</td></tr>`).join('')}</tbody></table></div>`;
                } catch { /* sin vista previa */ }
            }, 250);
        };
        draw(); preview();
        // el modelo se actualiza con lo que se escribe (sin volver a dibujar, para no perder el cursor); los selectores sí vuelven a dibujar
        const applyField = (el) => {
            if (el.id === 'an-cr-name') { draft.name = el.value; return false; }
            if (el.id === 'an-cr-cls') { draft.cls = el.value; return false; }
            if (el.id === 'an-cr-dec') { draft.decimals = el.value === '' ? null : Number(el.value); return false; }
            const scope = el.dataset && el.dataset.cr;
            if (!scope) return false;
            const f = el.dataset.f;
            if (scope === 'o') {
                const res = draft.otherwise;
                if (f === 'rtype') { draft.otherwise = { ...blankRes(el.value), text: res.text, value: res.value, col: res.col }; draft.otherwise.type = el.value; return true; }
                if (f === 'rtext') res.text = el.value; else if (f === 'rvalue') res.value = el.value; else if (f === 'rcol') res.col = el.value;
                return false;
            }
            const rule = draft.rules[Number(scope.slice(1))];
            if (!rule) return false;
            if (rule.scan) {
                if (f === 'sfrom') { rule.from = el.value; return true; }
                if (f === 'sto') { rule.to = el.value; return true; }
                if (f === 'sdir') rule.dir = el.value === 'desc' ? 'desc' : 'asc';
                else if (f === 'sop') { rule.cond.op = el.value; return true; }
                else if (f === 'sval') rule.cond.value = el.value; else if (f === 'sval2') rule.cond.value2 = el.value;
                else if (f === 'rtype') { rule.res = { ...rule.res, type: el.value }; return true; }
                else if (f === 'rtext') rule.res.text = el.value; else if (f === 'rvalue') rule.res.value = el.value; else if (f === 'rcol') rule.res.col = el.value;
                return false;
            }
            if (el.dataset.c !== undefined) {
                const c = rule.conds[Number(el.dataset.c)];
                if (f === 'col') c.col = el.value; else if (f === 'op') { c.op = el.value; return true; } else if (f === 'value') c.value = el.value; else if (f === 'value2') c.value2 = el.value;
                return false;
            }
            if (f === 'join') { rule.join = el.value === 'or' ? 'or' : 'and'; return true; }
            if (f === 'rtype') { rule.res = { ...rule.res, type: el.value }; return true; }
            if (f === 'rtext') rule.res.text = el.value; else if (f === 'rvalue') rule.res.value = el.value; else if (f === 'rcol') rule.res.col = el.value;
            return false;
        };
        overlay.addEventListener('input', (event) => { if (event.target.tagName === 'INPUT') { applyField(event.target); crNotes(); preview(); } });
        overlay.addEventListener('change', (event) => { const redraw = applyField(event.target); if (redraw) draw(); else crNotes(); preview(); });
        overlay.addEventListener('click', (event) => {
            const addRule = event.target.closest('[data-an-addrule]'); const delRule = event.target.closest('[data-an-delrule]');
            const addCond = event.target.closest('[data-an-addcond]'); const delCond = event.target.closest('[data-an-delcond]');
            const addScan = event.target.closest('[data-an-addscan]'); const markScan = event.target.closest('[data-an-markblock]');
            if (markScan) {
                const rule = draft.rules[Number(markScan.dataset.crScan)];
                if (rule && rule.scan) markOnTable({ cols: blockCols, from: rule.from, to: rule.to, overlay, onDone: (r) => { rule.from = r.from; rule.to = r.to; draw(); preview(); } });
                return;
            }
            if (addScan) { if (draft.rules.length < 20 && blockCols.length) draft.rules.push(blankScan()); }
            else if (addRule) { if (draft.rules.length < 20) draft.rules.push({ conds: [blankCond()], join: 'and', res: blankRes('text') }); }
            else if (delRule) draft.rules.splice(Number(delRule.dataset.anDelrule), 1);
            else if (addCond) { const rule = draft.rules[Number(addCond.dataset.anAddcond)]; if (rule && rule.conds.length < 5) rule.conds.push(blankCond()); }
            else if (delCond) { const [i, j] = delCond.dataset.anDelcond.split(':').map(Number); const rule = draft.rules[i]; if (rule && rule.conds.length > 1) rule.conds.splice(j, 1); }
            else return;
            draw(); preview();
        });
        if (!editing) setTimeout(() => $('#an-cr-name').focus(), 0);
    };
    frameModal({
        title: t(editing ? 'main.anCriterionEditTitle' : 'main.anCriterionTitle'),
        dataLabel: t('main.anCrDataTab'), dataHelp: 'analisis_crTab1',
        panes: [pane0, pane1, pane2, pane3],
        editing, opts,
        // no se pasa de pestaña (ni se guarda) si falta el nombre o si alguna regla no está completa (condición, valor o resultado)
        guard: (n) => {
            if (n >= 1 && !draft.name.trim()) return { tab: 0, msg: t('main.anErr_ADDED_NAME') };
            if (n >= 2 && !hooks.toDef()) return { tab: 1, msg: t('main.anErr_ADDED_RULES') };
            if (n >= 3 && !editing && added.length >= 40) return { tab: 0, msg: t('main.anErr_ADDED_TOO_MANY') };
            return null;
        },
        onShow: (n, api) => {
            if (n !== 3 || !hooks.toDef) return;
            const decimals = draft.decimals === null || draft.decimals === undefined ? t('main.anFmtAuto') : t('main.anFmtDecimals', { n: draft.decimals });
            const rows = [[t('main.anCgSumType'), `${t('main.anAcG_calc')} › ${t('main.anAcK_criterion')}`], [t('main.anCgSumName'), draft.name.trim() || '—'], [t('main.anAddedClass'), draft.cls.trim() || t('main.anAddedClassNone')], [t('main.anAddedFormat'), decimals], [t('main.anCrDataTab'), String(draft.rules.length)], [t('main.anAdTabFx'), hooks.formula()]];
            api.$('#an-cr-sum').innerHTML = `<p class="reg-field-label">${esc(t('main.anFdSumTitle'))} <small>${esc(t('main.anFdSumHint'))}</small></p><dl class="an-fd-sumlist">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
        },
        ready: setup,
        save: async () => {
            const def = hooks.toDef();
            const next = editing ? added.map((a) => (a.id === editing.id ? def : a)) : [...added, { ...def, id: `a${Date.now().toString(36)}` }];
            await saveAdded(next);
        }
    });
}

// ---- tablas ---------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function stampCell(col, value) {
    const td = document.createElement('td');
    td.dataset.col = col;
    if (value) { const span = document.createElement('span'); Dashboard.renderTimeStamp(span, value); td.appendChild(span); } else td.textContent = '—';
    return td;
}
function buildHeader(tableId, columns) {
    const table = tableOf(tableId);
    if (!table || table.dataset.colInit) return false;
    const row = table.tHead.rows[0] || table.tHead.insertRow();
    row.textContent = '';
    columns.forEach((c) => {
        const th = document.createElement('th');
        th.dataset.col = c.col;
        if (c.group) th.dataset.group = c.group;
        if (c.groupTable) th.dataset.groupTable = c.groupTable; // la clasificación de una columna agregada (banda de arriba, con su color)
        if (c.typeBand) th.dataset.typeBand = c.typeBand; // el tipo de una columna agregada (Operación, Criterio, Bloque, Comentarios), una palabra por columna en la franja pegada al encabezado
        if (c.labelKey) { th.dataset.i18n = c.labelKey; th.textContent = t(c.labelKey); } else th.textContent = c.label;
        if (c.title) th.title = c.title; // en una columna «la más reciente»: de qué carga son los números de hoy
        if (c.cls) th.className = c.cls;
        if (c.noDownload) th.setAttribute('data-no-download', ''); // solo trae íconos: no baja en las descargas (Dashboard.noDownloadColumnKeys)
        row.appendChild(th);
    });
    return true;
}
// ---- el diseño de cada columna (Daniel, 2026-11-26): el menú ⋮ del encabezado, el mismo de Registros Información (FlexFormat.js). Se guarda en el análisis, vale para todos y para todas sus versiones ----
const ffTimers = new Map();
function saveFileFormat(key, f) {
    clearTimeout(ffTimers.get(key));
    ffTimers.set(key, setTimeout(async () => {
        try {
            const res = await fetch(`${API}/${st.id}/format/column`, { method: window.FlexFormat.hasFormat(f) ? 'PUT' : 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, format: f }) });
            if (!res.ok) throw new Error('save failed');
        } catch (err) { Dashboard.showToast(t('main.fmtSaveError'), 'error'); }
    }, 350));
}
function setupFileFormat(table, cols) {
    const FF = window.FlexFormat;
    if (!FF || !table || !table.tHead) return;
    cols.forEach((c) => { const th = table.querySelector(`thead th[data-col="${colKeyOf(c.key)}"]`); if (th) FF.applyHeader(th, c.ff); });
    if (!st.canCreate) return;
    cols.forEach((c) => {
        const th = table.querySelector(`thead th[data-col="${colKeyOf(c.key)}"]`);
        if (!th || th.querySelector('.reg-fm-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reg-fm-btn';
        btn.dataset.helpKey = 'regFormatoColumna';
        btn.textContent = '⋮';
        btn.title = t('main.fmtOpen', { name: c.label });
        btn.setAttribute('aria-label', t('main.fmtOpen', { name: c.label }));
        ['mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach((ev) => btn.addEventListener(ev, (event) => event.stopPropagation())); // tocar el ⋮ no ordena ni mueve la columna
        btn.addEventListener('click', (event) => {
            event.stopPropagation();
            const current = (st.data && st.data.columns.find((x) => x.key === c.key)) || c;
            // «arriba, qué columna estoy revisando» (Daniel, 2026-12-01): tipo de columna, su lugar en la tabla y su clasificación; y la columna se resalta en la tabla mientras el panel está abierto
            const allCols = (st.data && st.data.columns) || [];
            const pos = allCols.indexOf(current) + 1;
            const kindKey = current.group === 'consulted' ? 'main.anColKindConsulted' : (current.group === 'reference' ? 'main.anColKindReference' : 'main.anColKindAdded');
            const subtitle = [t(kindKey), pos > 0 ? t('main.fmtColPos', { n: pos, total: allCols.length }) : '', current.cls || ''].filter(Boolean).join(' · ');
            const mark = (on) => table.querySelectorAll(`[data-col="${colKeyOf(current.key)}"]`).forEach((el) => el.classList.toggle('reg-fm-on', on));
            mark(true);
            FF.openMenu({
                anchor: btn,
                title: t('main.fmtTitle', { name: current.label }),
                subtitle,
                onClose: () => mark(false),
                note: t('main.fmtSaveNoteAn'),
                f: current.ff,
                extra: (menu) => buildMetaExtra(current, menu),
                onCollapse: Dashboard.collapseColumn ? () => Dashboard.collapseColumn(FILE_TABLE, colKeyOf(current.key)) : null, // «Contraer columna»: la tira angosta (Dashboard.js)
                onRemove: panelRemovableKey(current) ? () => removeFromPanel(current) : null, // «Eliminar columna» (Daniel, 2026-12-04): lo mismo que la ✕ de su ficha
                onChange: (f) => {
                    if (FF.hasFormat(f)) current.ff = { ...f }; else delete current.ff;
                    st.filePlan = fileCellPlan(st.data.columns); // los renglones que se dibujen después ya traen el formato nuevo
                    const idx = st.data.columns.indexOf(current);
                    FF.restyleColumn(table, { key: colKeyOf(current.key), fmt: current.ff, num: !!(st.filePlan[idx] && st.filePlan[idx].numeric) }, lang());
                    saveFileFormat(current.key, f);
                },
            });
        });
        th.appendChild(btn);
    });
}
// ---- los BORDES de la tabla (Daniel, 2026-11-28): los de cada columna (el ▦ de su ⋮) y los de cada CLASIFICACIÓN (el ⋮ de su franja): un rango como en Excel, del bloque completo. Ver FlexFormat.js y DownloadLines.js ----
const classBorders = () => { const d = st.analysis && st.analysis.design; if (d && !d.classBorders) d.classBorders = {}; return (d && d.classBorders) || {}; };
function bordersCfg() {
    const cols = (st.data && st.data.columns) || [];
    const out = { wrap: true, cols: [], classes: [] }; // wrap: el contorno de una clasificación rodea también su franja de arriba y la fila de totales (Daniel, 2026-11-30: regla para todas las tablas)
    cols.forEach((c) => { if (c.ff && c.ff.bd) out.cols.push({ key: colKeyOf(c.key), bd: c.ff.bd }); });
    const cb = classBorders();
    Object.keys(cb).forEach((name) => {
        const members = cols.filter((c) => c.cls && foldCls(c.cls) === name);
        if (members.length) out.classes.push({ keys: members.map((c) => colKeyOf(c.key)), bd: cb[name], color: window.AnalysisKit.classColor(members[0].color) });
    });
    return out;
}
const cbTimers = new Map();
function saveClassBorders(name, bd) {
    const key = foldCls(name);
    clearTimeout(cbTimers.get(key));
    cbTimers.set(key, setTimeout(async () => {
        try {
            const res = await fetch(`${API}/${st.id}/format/class`, { method: bd ? 'PUT' : 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, bd }) });
            if (!res.ok) throw new Error('save failed');
        } catch (err) { Dashboard.showToast(t('main.fmtSaveError'), 'error'); }
    }, 350));
}
// ---- el COLOR y la LETRA de cada clasificación (Daniel, 2026-12-09, «Sí a las recomendaciones»): desde el ⋮ de su franja. El color va en las columnas del diseño (la franja y el selector de clasificación lo leen de ahí) y la letra en design.classText ----
const classText = () => { const d = st.analysis && st.analysis.design; if (d && !d.classText) d.classText = {}; return (d && d.classText) || {}; };
const designColumnLists = (d) => (d ? ['columns', 'consulted', 'added'].flatMap((k) => (Array.isArray(d[k]) ? d[k] : [])) : []);
// el color VIGENTE de una clasificación: el del diseño de hoy (así una versión vieja también lo muestra); si el diseño ya no la trae, el que traía la columna
const bandColorOf = (cls, own) => {
    const key = foldCls(cls);
    const hit = key ? designColumnLists(st.analysis && st.analysis.design).find((c) => c && c.cls && foldCls(c.cls) === key && window.AnalysisKit.hasClassColor(c.color)) : null;
    return hit ? hit.color : own;
};
const bandTextOf = (cls) => classText()[foldCls(cls)] || null;
// pone el color y/o la letra en lo que ya está en pantalla (columnas, diseño que se está editando, franja) sin volver a leer el análisis
function setClassLookLocal(name, patch) {
    const key = foldCls(name);
    if (patch.color !== undefined) [...designColumnLists(st.analysis && st.analysis.design), ...designColumnLists(st.design), ...((st.data && st.data.columns) || [])].forEach((c) => { if (c && c.cls && foldCls(c.cls) === key) c.color = patch.color; });
    if (patch.tc !== undefined) [st.analysis && st.analysis.design, st.design].forEach((d) => { if (!d) return; d.classText = d.classText || {}; if (patch.tc) d.classText[key] = patch.tc; else delete d.classText[key]; });
    (st.classGroups || new Map()).forEach((n, groupKey) => {
        if (foldCls(n) !== key || !Dashboard.setColumnClassMeta) return;
        const own = ((st.data && st.data.columns) || []).find((c) => c.cls && foldCls(c.cls) === key);
        Dashboard.setColumnClassMeta(groupKey, n, window.AnalysisKit.classColor(bandColorOf(n, own ? own.color : 0)), bandTextOf(n));
    });
    if (Dashboard.restyleClassBands) Dashboard.restyleClassBands(tableOf(FILE_TABLE));
    if (patch.color !== undefined && typeof renderDesign === 'function') renderDesign(); // los puntos de color de «Relación de Consultas» siguen al color nuevo
}
const clTimers = new Map();
function saveClassLook(name, patch) {
    const key = foldCls(name);
    const prev = clTimers.get(key);
    if (prev) clearTimeout(prev.timer);
    const merged = { ...((prev && prev.patch) || {}), ...patch }; // varios cambios seguidos (color y letra) viajan juntos
    clTimers.set(key, { patch: merged, timer: setTimeout(async () => {
        clTimers.delete(key);
        try {
            const res = await fetch(`${API}/${st.id}/format/class-look`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, ...merged }) });
            if (!res.ok) throw new Error('save failed');
        } catch (err) { Dashboard.showToast(t('main.fmtSaveError'), 'error'); }
    }, 350) });
}
function openClassBorders(anchor, name) {
    const FF = window.FlexFormat; const key = foldCls(name);
    const cols = (st.data && st.data.columns) || [];
    const members = cols.filter((c) => c.cls && foldCls(c.cls) === key);
    // «Aplicar también a…» (Daniel, 2026-11-30, «por categoría», regla para todas las tablas): otras clasificaciones del análisis que reciben el mismo contorno
    const colorOf = (n) => { const m = cols.find((c) => c.cls && foldCls(c.cls) === foldCls(n)); return m ? window.AnalysisKit.classColor(m.color) : '#8a3590'; };
    const names = [];
    cols.forEach((c) => { if (c.cls && !names.some((n) => foldCls(n) === foldCls(c.cls))) names.push(String(c.cls).trim()); });
    const items = names.filter((n) => foldCls(n) !== key).map((n) => ({ key: foldCls(n), name: n, label: n, color: colorOf(n), on: false }));
    const refresh = () => { const tb = tableOf(FILE_TABLE); if (tb && tb.__fmBd) tb.__fmBd.refresh(); };
    const apply = (n, bd) => { const cb = classBorders(); if (bd) cb[foldCls(n)] = bd; else delete cb[foldCls(n)]; saveClassBorders(n, bd); };
    let latest = classBorders()[key] || null;
    const asColor = (hex) => { const i = CLASS_COLORS.indexOf(String(hex).toLowerCase()); return i >= 0 ? i : String(hex).toLowerCase(); }; // un color de la paleta se guarda como su número, otro como #rrggbb
    const targets = () => [name, ...items.filter((i) => i.on).map((i) => i.name)]; // esta clasificación y las marcadas en «Aplicar también a…»
    const look = {
        color: window.AnalysisKit.classColor(bandColorOf(name, members.length ? members[0].color : 0)),
        tc: bandTextOf(name),
        palette: CLASS_COLORS,
        onColor: (hex) => {
            const v = asColor(hex);
            targets().forEach((n) => { setClassLookLocal(n, { color: v }); saveClassLook(n, { color: v }); });
            items.forEach((it) => { if (it.on) it.color = window.AnalysisKit.classColor(v); });
            refresh(); // los bordes «Color de la clasificación» siguen al color nuevo
        },
        onText: (hex) => { targets().forEach((n) => { setClassLookLocal(n, { tc: hex }); saveClassLook(n, { tc: hex }); }); },
    };
    FF.openMenu({
        mode: 'borders', anchor, helpKey: 'regFormatoClaseLook', title: t('main.fmtLookClsTitle', { name }), note: t('main.fmtLookClsNote', { n: members.length }),
        f: latest ? { bd: latest } : {}, clsColor: look.color, look,
        also: items.length ? { items, onToggle: (k, on) => { const it = items.find((i) => i.key === k); if (on && it && latest) { apply(it.name, latest); refresh(); } } } : null, // al marcar otra clasificación recibe lo que ya está puesto; después, cada cambio va a todas las marcadas
        onChange: (f) => {
            latest = f && f.bd ? f.bd : null;
            apply(name, latest);
            items.filter((i) => i.on).forEach((i) => apply(i.name, latest));
            refresh();
        },
    });
}
// el ⋮ de cada franja de clasificación (las de las personas: «ancls:…») y el dibujo de los bordes sobre la tabla
function setupFileBorders(table) {
    const FF = window.FlexFormat;
    if (!FF || !table || !table.tHead) return;
    FF.watchBorders(table, bordersCfg);
    if (!st.canCreate) return;
    const ensure = () => {
        table.tHead.querySelectorAll('th[data-group-key^="ancls:"]').forEach((th) => {
            const name = st.classGroups && st.classGroups.get(th.dataset.groupKey);
            if (!name || th.querySelector('.reg-fm-band')) return;
            const btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'reg-fm-btn reg-fm-band'; btn.textContent = '⋮';
            btn.dataset.helpKey = 'regFormatoClaseLook';
            btn.title = t('main.fmtOpenClassLook', { name }); btn.setAttribute('aria-label', t('main.fmtOpenClassLook', { name }));
            ['mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach((ev) => btn.addEventListener(ev, (event) => event.stopPropagation()));
            btn.addEventListener('click', (event) => { event.stopPropagation(); openClassBorders(btn, name); });
            th.appendChild(btn);
        });
    };
    if (!table.tHead.__anCm) { table.tHead.__anCm = new MutationObserver(ensure); table.tHead.__anCm.observe(table.tHead, { childList: true, subtree: true }); }
    ensure();
}
// La descarga en Excel con el MISMO formato de la pantalla (Daniel, 2026-11-26): la tabla manda lo que se ve (columnas visibles en su orden y renglones que pasan los filtros y el orden) con el valor de cada celda
// (el número tal cual, no el texto con formato) y el formato de cada columna; el servidor escribe el Excel (analysisExcel.js).
// ¿Se baja TODO desde el servidor? Sí cuando trae más renglones de los que se ven aquí (En vivo manda 5,000, una versión 2,000): el servidor aplica también el filtro por columna y el orden de la pantalla.
function fullDownloadApplies() {
    const table = tableOf(FILE_TABLE);
    return !!(st.data && st.data.truncated && table); // el servidor aplica el filtro y el orden de la pantalla: se baja TODO lo que pasa el filtro
}
// los decimales que la persona ve («Encabezados y celdas» › Celdas): el Excel baja lo que se ve
const lookDecBody = () => { const look = Dashboard.getDataTableLook && Dashboard.getDataTableLook(FILE_TABLE); return look && look.dec !== undefined ? { dec: look.dec } : {}; };
// Los cálculos de la franja Σ (suma, contar…) que la persona tiene puestos: el Excel los lleva como último renglón (Daniel, 2026-11-30). screenKeys = la llave en pantalla de cada columna que se baja; calcKeys = con la que viaja cada una.
function totalsCalcsBody(screenKeys, calcKeys) {
    const mine = Dashboard.getTotalsCalcs ? Dashboard.getTotalsCalcs(FILE_TABLE) : null;
    if (!mine) return {};
    const out = {};
    screenKeys.forEach((k, n) => { if (mine[k]) out[calcKeys[n]] = mine[k]; });
    return Object.keys(out).length ? { calcs: out } : {};
}
// Las columnas formuladas (ƒ) y la hoja «Referencia» del Excel (maqueta «Descargar» de Cargas Manuales, 2026-11-25): lo último que se eligió en el cuadro de Descargar, en este navegador.
// Por omisión: fórmulas vivas de Excel y con la hoja «Referencia». El servidor arma el texto de cada fórmula con el diseño del análisis; aquí solo se dice qué se quiere.
const XLSX_CHOICE_KEY = 'sgn.anXlsxChoice';
function xlsxChoice() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(XLSX_CHOICE_KEY) || '{}') || {}; } catch (err) { saved = {}; }
    return { formulas: saved.formulas === 'values' ? 'values' : 'live', reference: saved.reference !== false };
}
function saveXlsxChoice(value) {
    try { localStorage.setItem(XLSX_CHOICE_KEY, JSON.stringify({ formulas: value && value.formulas === 'values' ? 'values' : 'live', reference: !value || value.reference !== false })); } catch (err) { /* sin almacenamiento */ }
}
const hasFormulaColumns = () => !!(st.data && Array.isArray(st.data.columns) && st.data.columns.some((c) => c.group === 'added' && c.formula));
// lo que le toca al cuadro de Descargar: si el análisis trae columnas formuladas (para mostrar «Columnas formuladas»), lo elegido y cómo guardarlo
const xlsxExtras = () => ({ hasFormulas: hasFormulaColumns(), value: xlsxChoice(), save: saveXlsxChoice });
const xlsxChoiceBody = () => { const c = xlsxChoice(); return { formulas: hasFormulaColumns() ? c.formulas : 'values', reference: c.reference }; };
function buildAnalysisXlsx({ columns, trs }) {
    if (!st.data || !trs) return null;
    const defs = st.data.columns;
    const at = new Map(defs.map((c, i) => [colKeyOf(c.key), i]));
    const idx = columns.map((c) => at.get(c.key));
    if (idx.some((i) => i === undefined)) return null;
    const rows = trs.map((tr) => { const row = st.data.rows[Number(tr.dataset.r)] || []; return idx.map((i) => (row[i] === undefined ? null : row[i])); });
    if (fullDownloadApplies()) {
        Dashboard.showToast(t('main.downloadFullPreparing'), 'info');
        return { url: `${API}/${st.id}/export-xlsx`, body: { ...lookDecBody(), ...xlsxChoiceBody(), full: true, v: fileVersion(), text: st.text || '', keys: idx.map((i) => defs[i].key), ...totalsCalcsBody(idx.map((i) => colKeyOf(defs[i].key)), idx.map((i) => defs[i].key)), tz: new Date().getTimezoneOffset(), lang: lang(), ...(serverCf(st.cf) ? { cf: JSON.stringify(serverCf(st.cf)) } : {}), ...(st.sortSpec ? { sort: dataKeyOf(st.sortSpec.key), dir: st.sortSpec.dir } : {}) } };
    }
    // las columnas de comentarios: el Excel lleva todos los comentarios de cada renglón (el servidor los arma con la llave del renglón)
    const commentCols = [];
    idx.forEach((i, pos) => { if (defs[i].kind === 'comment') commentCols.push({ at: pos, col: defs[i].id }); });
    const commentExtra = commentCols.length ? { commentCols, rowKeys: trs.map((tr) => (st.data.keys || [])[Number(tr.dataset.r)] || ''), v: st.extraction && !st.extraction.live ? st.extraction.id : 0, tz: new Date().getTimezoneOffset() } : {};
    const labelOf = (c) => c.label || (c.dim ? t(`main.regDim_${c.dim}`) : c.key);
    return { url: `${API}/${st.id}/export-xlsx`, body: { ...lookDecBody(), ...xlsxChoiceBody(), v: fileVersion(), columns: idx.map((i) => ({ key: defs[i].key, label: labelOf(defs[i]), ff: defs[i].ff || null, fmt: defs[i].fmt || '', style: defs[i].style || null, decimals: Number.isInteger(defs[i].decimals) ? defs[i].decimals : null, opts: defs[i].options || null, cls: defs[i].cls || '', color: bandColorOf(defs[i].cls, defs[i].color), ctc: defs[i].cls ? bandTextOf(defs[i].cls) : null, group: defs[i].group || '', kind: defs[i].kind || '', text: defs[i].text === true })), classBd: classBorders(), rows, ...totalsCalcsBody(columns.map((c) => c.key), columns.map((c, n) => String(n))), lang: lang(), ...commentExtra } };
}
function ensureEmpty(tableId, span, key) {
    const tbody = tableOf(tableId).tBodies[0];
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.className = 'data-table-empty-cell'; td.colSpan = span;
    const inner = document.createElement('div'); inner.className = 'data-table-empty-inner'; inner.textContent = t(key || 'main.emptyStateText');
    td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
}
// Los renglones del Análisis se dibujan por partes (como en Registros Información): cada parte se arma como UN bloque de HTML. Ordenar, filtrar por columna y descargar piden primero el resto (registerPartialTable).
const FIRST_ROWS = 100; // los renglones que se dibujan al entrar
const NEXT_ROWS = 200; // los que se agregan al bajar o con «Mostrar más»
// Cómo se dibuja cada columna (la llave de la celda, su clase, cómo se escribe el valor y su aspecto), calculado una sola vez por carga.
function fileCellPlan(cols) {
    const FF = window.FlexFormat;
    const sample = (st.data && st.data.rows) || [];
    // al final va la columna «Acciones» (Daniel, 2026-12-10, «en todas las tablas debe haber una columna de registro de cambios»): no es un dato del análisis (i = -1), solo trae el ícono del registro de cambios de cada renglón
    const actions = { hist: true, i: -1, key: 'actions', cls: 'admin-table-actions', style: '', fmt: (v) => v, numeric: false };
    return [...cols.map((c, i) => {
        const key = esc(colKeyOf(c.key));
        let cls = 'an-ref'; let fmt = (v) => v;
        if (c.group === 'added') { cls = c.kind === 'criterion' || c.kind === 'comment' || c.kind === 'select' || c.text ? `an-added${c.kind === 'comment' ? ' an-cm' : (c.kind === 'select' ? ' an-sel' : '')}` : 'an-added col-num'; fmt = (v) => (v === null ? '' : fmtCell(v, c.decimals)); }
        else if (c.group !== 'reference') { cls = 'an-cons col-num'; fmt = (v) => (v === null ? '' : window.AnalysisKit.fmtValue(v, c.fmt, c.pat)); }
        const look = c.group === 'consulted' && c.style ? window.AnalysisKit.lookCss(c.style).cell : null; // el aspecto va en cada celda: los renglones que se dibujan después también lo traen
        let style = look && Object.keys(look).length ? ` style="${esc(Object.entries(look).map(([k, v]) => `${k}:${v}`).join(';'))}"` : '';
        // el formato que la persona le dio con el menú ⋮ del encabezado (el mismo de Registros Información): manda sobre lo anterior
        const ff = FF && FF.hasFormat(c.ff) ? c.ff : null;
        let numeric = false;
        for (let r = 0; r < sample.length && r < 200; r += 1) if (typeof sample[r][i] === 'number') { numeric = true; break; }
        if (ff) {
            const base = fmt;
            fmt = (v) => { if (v === null || v === undefined || v === '') return ''; const o = FF.formatValue(v, ff, lang()); return o ? o.text : base(v); };
            const css = FF.cellCss(ff);
            if (css) style = ` style="${esc(`${look && Object.keys(look).length ? `${Object.entries(look).map(([k, v]) => `${k}:${v}`).join(';')};` : ''}${css}`)}"`;
        }
        return { i, key, cls, fmt, style, ff: !!ff, numeric, site: c.siteSystem === true, ccs: c.costCenterSystem === true, cons: c.group === 'consulted', comment: c.group === 'added' && c.kind === 'comment', select: c.group === 'added' && c.kind === 'select', options: c.options || null, dataKey: c.key };
    }), actions];
}
// el ícono del registro de cambios de un renglón; sin llave del renglón (un análisis sin columnas que lo identifiquen) no hay a qué ligar los cambios y el ícono va apagado
function rowHistoryCellHtml(at) {
    const has = !!rowKeyAt(at);
    const label = esc(t('main.anRowHistoryTitle'));
    return `<td data-col="actions" class="admin-table-actions"><button type="button" class="admin-icon-btn" data-an-hist="${at}" data-help-key="anRowHistory" aria-label="${label}" title="${label}"${has ? '' : ' disabled'}><i class="bx bx-history" aria-hidden="true"></i></button></td>`;
}
function fileRowsHtml(from, to) {
    const rows = st.data.rows; const plan = st.filePlan; const view = st.view; const html = [];
    // con lista propia: un renglón cuyas columnas «De un archivo» vienen todas vacías no se encontró en ese archivo → «sin dato» (el renglón se queda)
    const consAt = isListAn() ? plan.filter((p) => p.cons).map((p) => p.i) : [];
    const noDataTag = consAt.length ? `<span class="an-nodata" data-help-key="anLlNoData">${esc(t('main.anNoData'))}</span>` : '';
    for (let r = from; r < to; r += 1) {
        const at = view[r]; const row = rows[at]; // st.view = los renglones de los datos que se ven (con el filtro y el orden de la pantalla)
        let tr = `<tr data-r="${at}">`; // el número del renglón de los datos: la descarga con formato toma de ahí el valor de cada celda
        const noData = consAt.length > 0 && consAt.every((i) => row[i] === null || row[i] === undefined || row[i] === '');
        for (let k = 0; k < plan.length; k += 1) {
            const p = plan[k];
            if (p.hist) { tr += rowHistoryCellHtml(at); continue; } // la columna «Acciones»: el registro de cambios del renglón
            const raw = row[p.i]; const v = p.fmt(raw);
            if (noData && p.cons) { tr += `<td data-col="${p.key}" class="${p.cls} an-sd"${p.style}>— ${noDataTag}</td>`; continue; }
            if (p.comment) { tr += commentCellHtml(p, at, raw); continue; } // la columna de comentarios: el último comentario y cuántos hay
            if (p.select) { tr += selectCellHtml(p, raw); continue; } // la columna de selección: la opción elegida, con su color
            // el número tal cual (data-v) para poder volver a darle formato sin recargar; con formato, también para ordenar por el número y no por el texto
            let extra = typeof raw === 'number' ? ` data-v="${raw}"${p.ff ? ` data-sort-value="${raw}"` : ''}` : '';
            // «Sitio Sistema»: de dónde salió el sitio de este renglón (d directo · r por la Relación · n sin sitio). Va como atributo y la etiqueta la dibuja el CSS (::after): el TEXTO de la celda es solo el código, para filtros y descargas.
            if (p.site && st.data.via && st.data.via[at]) { const via = st.data.via[at]; extra += ` data-via="${via}" data-via-tag="${esc(t(`main.anSsVia_${via}`))}" title="${esc(t(`main.anSsViaTip_${via}`))}"`; }
            else if (p.ccs && st.data.cvia && st.data.cvia[at]) { const via = st.data.cvia[at]; extra += ` data-via="${via}" data-via-tag="${esc(t(`main.anCsVia_${via}`))}" title="${esc(t(`main.anCsViaTip_${via}`))}"`; } // lo mismo para «Centro de costos Sistema» (cvia)
            tr += `<td data-col="${p.key}" class="${p.cls}"${p.style}${extra}>${v === null || v === undefined || v === '' ? '—' : esc(String(v))}</td>`;
        }
        html.push(`${tr}</tr>`);
    }
    return html.join('');
}
function drawFileRows(count) {
    const table = tableOf(FILE_TABLE);
    if (!st.data || !st.filePlan || !st.view || !table) return 0;
    const to = Math.min(st.view.length, st.drawn + count);
    if (to <= st.drawn) return 0;
    table.tBodies[0].insertAdjacentHTML('beforeend', fileRowsHtml(st.drawn, to));
    const added = to - st.drawn;
    st.drawn = to;
    updateFileNote();
    return added;
}
// ---- orden, filtro por columna y totales EN EL SERVIDOR (Daniel, 2026-11-27, «pasa el filtro del Análisis al servidor»): antes solo se filtraba y se ordenaba lo que la pantalla traía (los primeros 5,000 renglones de En vivo, 2,000 de una versión);
// ahora el servidor lo hace sobre TODOS los renglones y la pantalla recibe los primeros del resultado (y el total de los que pasan el filtro). Lo que se manda: cf (el filtro por columna con las llaves de los datos), sort + dir, text y lang. ----
const dataColumnIndexes = () => new Map(((st.data && st.data.columns) || []).map((c, i) => [colKeyOf(c.key), i]));
const dataKeyOf = (colKey) => String(colKey || '').replace(/^an_/, ''); // la llave de la columna en los datos (la que conoce el servidor)
function serverCf(spec) {
    if (!spec) return null;
    const out = {};
    ['f', 'r', 'x'].forEach((part) => { // x = «todos menos estos» (una selección grande de casillas)
        if (!spec[part]) return;
        const o = {};
        Object.keys(spec[part]).forEach((k) => { o[dataKeyOf(k)] = spec[part][k]; });
        if (Object.keys(o).length) out[part] = o;
    });
    return Object.keys(out).length ? out : null;
}
const fileVersion = () => (st.extraction && !st.extraction.live ? st.extraction.id : 0);
// noSort: los totales y las listas de valores no necesitan el orden
function fileQuery(extra = {}, { noSort = false } = {}) {
    const p = new URLSearchParams();
    if (st.text) p.set('text', st.text);
    const cf = serverCf(st.cf); if (cf) p.set('cf', JSON.stringify(cf));
    if (st.sortSpec && !noSort) { p.set('sort', dataKeyOf(st.sortSpec.key)); p.set('dir', st.sortSpec.dir); }
    p.set('lang', lang());
    Object.keys(extra).forEach((k) => p.set(k, extra[k]));
    return p;
}
// La pantalla ya trae solo lo que pasó el filtro y en su orden: la vista son todos los renglones que llegaron.
function buildView() {
    const n = st.data ? st.data.rows.length : 0;
    st.view = new Array(n);
    for (let r = 0; r < n; r += 1) st.view[r] = r;
}
let querySeq = 0;
// Vuelve a pedir al servidor los renglones con el filtro y el orden de ahora y dibuja los primeros (el resto sigue por partes al bajar o con «Mostrar más»).
// sameRows: ordenar no cambia qué renglones cuentan, así que la fila de totales no se vuelve a calcular
async function queryRows(sameRows) {
    const e = st.extraction; const table = tableOf(FILE_TABLE); const wrapper = wrapperOf(FILE_TABLE);
    if (!e || !table || !st.data) return;
    const seq = ++querySeq;
    setFileBusy(wrapper, true);
    try {
        const res = await fetch(`${API}/${st.id}/${e.live ? 'live' : `extractions/${e.id}/data`}?${fileQuery({ cached: '1' })}`, { credentials: 'include' });
        if (!res.ok) throw new Error('query failed');
        const body = await res.json();
        if (seq !== querySeq) return; // llegó una consulta más nueva
        st.data = body;
        st.filePlan = fileCellPlan(body.columns);
        buildView();
        table.tBodies[0].innerHTML = '';
        st.drawn = 0;
        drawFileRows(FIRST_ROWS);
        ensureEmpty(FILE_TABLE, body.columns.length + 1);
        if (wrapper) wrapper.scrollTop = 0;
        updateFileNote();
        if (Dashboard.refreshColumnFilterIndicators) Dashboard.refreshColumnFilterIndicators(FILE_TABLE, { fresh: true }); // llegaron los renglones: la franja de filtros vuelve a decir cuántos son
        if (!sameRows && Dashboard.refreshTotalsRow) Dashboard.refreshTotalsRow(FILE_TABLE);
    } catch (err) {
        console.error('Análisis: failed to query the rows', err);
        Dashboard.showToast(t('main.anLoadError'), 'error');
    } finally {
        if (seq === querySeq) setFileBusy(wrapper, false);
    }
}
function setFileSort(key, dir) { st.sortSpec = dir ? { key, dir } : null; queryRows(true); }
// ---- fila de totales: el servidor cuenta TODOS los renglones que pasan el filtro y la búsqueda ----
function fileTotalsInfo() {
    const n = st.data ? st.data.total : 0;
    return { count: n, total: n, filtered: !!(st.cf || st.text) };
}
async function computeFileTotals(specs) {
    const byKey = {};
    Object.keys(specs).forEach((k) => { byKey[dataKeyOf(k)] = specs[k]; });
    const p = fileQuery({ calcs: JSON.stringify(byKey), cached: '1' }, { noSort: true });
    if (fileVersion()) p.set('v', String(fileVersion()));
    const res = await fetch(`${API}/${st.id}/totals?${p}`, { credentials: 'include' });
    if (!res.ok) throw new Error('totals failed');
    const body = await res.json();
    const values = {};
    Object.keys(body.values || {}).forEach((k) => { values[colKeyOf(k)] = body.values[k]; });
    return { rows: body.rows, values };
}
// La lista de casillas del filtro de una columna: los valores distintos de TODOS los renglones (los pide al servidor).
async function fileColumnValues(key, opts) {
    const p = new URLSearchParams({ col: dataKeyOf(key), lang: lang() });
    if (opts && opts.q) { p.set('q', opts.q); p.set('mode', opts.mode || 'contains'); } // lo escrito en el buscador del filtro: los valores que coinciden de TODO el análisis
    const others = opts && opts.cf ? serverCf(opts.cf) : null; // filtros encadenados: los filtros de LAS DEMÁS columnas (con las llaves del servidor); la lista ofrece solo lo que queda con ellos
    if (others) p.set('cf', JSON.stringify(others));
    if (st.text) p.set('text', st.text);
    if (fileVersion()) p.set('v', String(fileVersion()));
    const res = await fetch(`${API}/${st.id}/column-values?${p}`, { credentials: 'include' });
    if (!res.ok) throw new Error('values failed');
    return res.json();
}
// ---- columna «Comentarios» (Daniel, 2026-11-27): la lista de comentarios de cada renglón, con fecha y autor; escribe quien tenga el permiso del árbol; una versión trae los de su momento ----
const canWriteComments = () => !!(st.canComment && st.extraction && st.extraction.live && st.analysis && st.analysis.status === 'active');
function commentInner(n, last) {
    if (n) return `<span class="an-cm-last">${esc(String(last === null || last === undefined ? '' : last))}</span><span class="an-cm-n" title="${esc(t('main.anCmCount', { n }))}">${n}</span>`;
    return canWriteComments() ? `<span class="an-cm-add">＋ ${esc(t('main.anCmAdd'))}</span>` : '—';
}
// ---- columna «Selección» (Daniel, 2026-11-28): una opción por renglón, con su color; elige quien tenga el permiso de comentar, solo en el En vivo ----
const SELECT_HEX = { gris: '#6b7280', azul: '#2f6fb0', verde: '#2b8456', ambar: '#b57a05', rojo: '#c4473a', morado: '#9a3cc2' };
const selectPill = (options, text) => { const o = (options || []).find((x) => x.t === text); return o ? `<span class="an-pill" style="--pc:${SELECT_HEX[o.c] || SELECT_HEX.gris}">${esc(o.t)}</span>` : ''; };
function selectInner(options, text) {
    if (text !== null && text !== undefined && text !== '') return selectPill(options, text) || esc(String(text));
    return canWriteComments() ? `<span class="an-sel-add">▾ ${esc(t('main.anSelPick'))}</span>` : '—';
}
function selectCellHtml(p, raw) { return `<td data-col="${p.key}" class="${p.cls}" tabindex="0">${selectInner(p.options, raw)}</td>`; }
let selectMenu = null;
function closeSelectMenu() {
    if (!selectMenu) return;
    document.removeEventListener('mousedown', selectMenu.onDoc, true);
    document.removeEventListener('keydown', selectMenu.onKey, true);
    selectMenu.el.remove();
    selectMenu = null;
}
function openSelectMenu(td) {
    closeSelectMenu();
    if (!canWriteComments()) return;
    const tr = td.closest('tr'); const r = Number(tr && tr.dataset.r);
    if (!st.data || !Number.isInteger(r)) return;
    const dataKey = String(td.dataset.col || '').replace(/^an_/, '');
    const colAt = st.data.columns.findIndex((c) => c.key === dataKey);
    const colDef = st.data.columns[colAt];
    const key = rowKeyAt(r);
    if (!colDef || colDef.kind !== 'select' || !key) return;
    const current = st.data.rows[r][colAt];
    const el = document.createElement('div');
    el.className = 'an-selmenu';
    el.setAttribute('role', 'listbox');
    el.innerHTML = (colDef.options || []).map((o) => `<button type="button" role="option" aria-selected="${o.t === current}" data-opt="${esc(o.id)}" data-help-key="analisis_selOpt"><span class="an-pill" style="--pc:${SELECT_HEX[o.c] || SELECT_HEX.gris}">${esc(o.t)}</span></button>`).join('') + `<div class="an-selsep"></div><button type="button" data-opt="" data-help-key="analisis_selClear">${esc(t('main.anSelClear'))}</button>`;
    document.body.appendChild(el);
    const rect = td.getBoundingClientRect();
    el.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${Math.max(8, Math.min(rect.bottom + 2, window.innerHeight - el.offsetHeight - 8))}px`;
    const choose = async (optionId) => {
        try {
            const res = await fetch(`${API}/${st.id}/selection`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ col: dataKey.slice(2), key, option: optionId || null }) });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('failed'), { body });
            st.data.rows[r][colAt] = body.text;
            td.innerHTML = selectInner(colDef.options, body.text);
            closeSelectMenu();
        } catch (err) { Dashboard.showToast(errorText(err.body), 'error'); }
    };
    el.addEventListener('click', (event) => { const b = event.target.closest('[data-opt]'); if (b) choose(b.dataset.opt); });
    const onDoc = (event) => { if (!el.contains(event.target)) closeSelectMenu(); };
    const onKey = (event) => { if (event.key === 'Escape') closeSelectMenu(); };
    document.addEventListener('mousedown', onDoc, true);
    document.addEventListener('keydown', onKey, true);
    selectMenu = { el, onDoc, onKey };
    const first = el.querySelector('button'); if (first) first.focus();
}
// La ventana de una columna de selección: nombre, clasificación y sus opciones (de 1 a 12, cada una con su color). Lo que se elige en cada renglón no va aquí.
function openSelectColumnDialog(editId, opts) {
    const added = (st.design.added || []);
    const editing = editId ? added.find((a) => a.id === editId) : null;
    const COLORS = ['gris', 'azul', 'verde', 'ambar', 'rojo', 'morado'];
    const draft = { name: editing ? editing.name : '', cls: editing ? (editing.cls || '') : '', options: (editing ? editing.options : []).map((o) => ({ ...o })) };
    let ov = null;
    const nameNow = () => (ov ? ov.querySelector('#an-sl-name').value.trim() : draft.name);
    const clsNow = () => (ov ? ov.querySelector('#an-sl-cls').value.trim() : draft.cls);
    const cleanOptions = () => draft.options.map((o) => ({ id: o.id, t: o.t.trim(), c: o.c })).filter((o) => o.t);
    const optionsProblem = () => { const options = cleanOptions(); if (!options.length) return t('main.anErr_ADDED_OPTIONS'); return new Set(options.map((o) => o.t.toLowerCase())).size !== options.length ? t('main.anSelDup') : ''; };
    const pane0 = `${frameTypeLine('gente', 'select')}
        <div class="an-f2">
            <div><label for="an-sl-name">${esc(t('main.anColLabel'))}</label><input type="text" id="an-sl-name" data-help-key="analisis_addName" maxlength="80" autocomplete="off" value="${esc(draft.name)}"></div>
            <div><label for="an-sl-cls">${esc(t('main.anAddedClass'))}</label><input type="text" id="an-sl-cls" data-help-key="anColClass" maxlength="40" autocomplete="off" list="an-sl-cls-list" placeholder="${esc(t('main.anAddedClassNone'))}" value="${esc(draft.cls)}"><datalist id="an-sl-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
        </div>`;
    const pane1 = `<div class="an-sl-opts-box"><label>${esc(t('main.anSelOptions'))}</label><div class="an-sl-opts" id="an-sl-opts"></div>
            <div class="an-sl-add"><input type="text" id="an-sl-new" data-help-key="analisis_slNew" maxlength="30" autocomplete="off" placeholder="${esc(t('main.anSelOptionPh'))}" aria-label="${esc(t('main.anSelOptionPh'))}"><button type="button" class="btn btn-secondary an-sm" id="an-sl-addb" data-help-key="analisis_slAdd">${esc(t('main.anSelAdd'))}</button></div></div>`;
    frameModal({
        title: t(editing ? 'main.anSelEditTitle' : 'main.anSelTitle'),
        dataLabel: t('main.anSelOptions'), dataHelp: 'analisis_slTab1',
        panes: [pane0, pane1, frameNoFormat(), '<div id="an-cg-prev"></div>'],
        editing, opts,
        guard: (n) => {
            if (n >= 1 && !nameNow()) return { tab: 0, msg: t('main.anErr_ADDED_NAME') };
            if (n >= 2 && optionsProblem()) return { tab: 1, msg: optionsProblem() };
            if (n >= 3 && !editing && added.length >= 40) return { tab: 0, msg: t('main.anErr_ADDED_TOO_MANY') };
            return null;
        },
        onShow: (n, api) => {
            if (n !== 3 || !ov) return;
            const options = cleanOptions();
            api.$('#an-cg-prev').innerHTML = framePreview({ name: nameNow() || t('main.anColLabel'), cell: `<span class="an-dim">${esc(t('main.anSelPick'))}</span>`, rows: [[t('main.anCgSumType'), `${t('main.anAcG_gente')} › ${t('main.anAcK_select')}`], [t('main.anCgSumName'), nameNow() || '—'], [t('main.anAddedClass'), clsNow() || t('main.anAddedClassNone')], [t('main.anSelOptions'), options.map((o) => o.t).join(' · ') || '—']] });
        },
        ready: (api) => {
            ov = api.overlay;
            const { $, err, badge } = api;
            const draw = () => {
                $('#an-sl-opts').innerHTML = draft.options.map((o, i) => `<div class="an-sl-opt"><button type="button" class="an-sl-dot" data-sl-color="${i}" data-help-key="analisis_slColor" style="background:${SELECT_HEX[o.c] || SELECT_HEX.gris}" title="${esc(t('main.anSelColor'))}" aria-label="${esc(t('main.anSelColor'))}"></button><input type="text" data-sl-text="${i}" data-help-key="analisis_slText" maxlength="30" value="${esc(o.t)}" aria-label="${esc(t('main.anSelOptionN', { n: i + 1 }))}"><button type="button" class="an-sl-x" data-sl-del="${i}" data-help-key="analisis_slDel" aria-label="${esc(t('main.anSelRemove'))}" title="${esc(t('main.anSelRemove'))}">×</button></div>`).join('');
                badge(draft.options.length || null);
            };
            const addOption = () => {
                const input = $('#an-sl-new'); const text = input.value.trim();
                if (!text) return;
                if (draft.options.length >= 12) return err(t('main.anErr_ADDED_OPTIONS'));
                if (draft.options.some((o) => o.t.toLowerCase() === text.toLowerCase())) return err(t('main.anSelDup'));
                let id; do { id = `o${Math.random().toString(36).slice(2, 7)}`; } while (draft.options.some((o) => o.id === id));
                draft.options.push({ id, t: text, c: COLORS[draft.options.length % COLORS.length] });
                input.value = ''; err(''); draw(); input.focus();
            };
            api.overlay.addEventListener('click', (event) => {
                const dot = event.target.closest('[data-sl-color]'); const del = event.target.closest('[data-sl-del]');
                if (dot) { const o = draft.options[Number(dot.dataset.slColor)]; o.c = COLORS[(COLORS.indexOf(o.c) + 1) % COLORS.length]; draw(); }
                else if (del) { draft.options.splice(Number(del.dataset.slDel), 1); draw(); }
            });
            api.overlay.addEventListener('input', (event) => { const i = event.target.dataset && event.target.dataset.slText; if (i !== undefined && draft.options[Number(i)]) draft.options[Number(i)].t = event.target.value; });
            $('#an-sl-addb').addEventListener('click', addOption);
            $('#an-sl-new').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); addOption(); } });
            draw();
            setTimeout(() => (editing ? $('#an-sl-new') : $('#an-sl-name')).focus(), 0);
        },
        save: async () => {
            const name = nameNow(); const cls = clsNow();
            const def = { id: editing ? editing.id : `a${Date.now().toString(36)}`, kind: 'select', name, cls, color: cls ? colorOfClass(cls, editing) : null, decimals: null, options: cleanOptions() };
            const next = editing ? added.map((a) => (a.id === editing.id ? def : a)) : [...added, def];
            await saveAdded(next);
        }
    });
}
function commentCellHtml(p, at, raw) {
    const n = ((st.data.cm || {})[p.dataKey] || { n: [] }).n[at] || 0;
    return `<td data-col="${p.key}" class="${p.cls}" tabindex="0">${commentInner(n, raw)}</td>`;
}
const rowKeyAt = (r) => (st.data && st.data.keys ? st.data.keys[r] : '') || '';
function rowTitleAt(r) {
    const parts = [];
    st.data.columns.forEach((c, i) => { if (c.group === 'reference' && c.isKey) { const v = st.data.rows[r][i]; if (v !== null && v !== undefined && v !== '') parts.push(String(v)); } });
    return parts.join(' · ');
}
function openCommentsPanel(td) {
    const tr = td.closest('tr'); const r = Number(tr && tr.dataset.r);
    if (!st.data || !Number.isInteger(r)) return;
    const dataKey = String(td.dataset.col || '').replace(/^an_/, '');
    const id = dataKey.slice(2); const key = rowKeyAt(r);
    if (!key) return;
    const live = !!(st.extraction && st.extraction.live);
    const canWrite = canWriteComments();
    const colAt = st.data.columns.findIndex((c) => c.key === dataKey);
    const colDef = st.data.columns[colAt];
    const html = `<h3>${esc(colDef ? colDef.label : '')} · ${esc(rowTitleAt(r))}</h3>
        <div class="an-cm-list" id="an-cm-list" aria-live="polite"><p class="admin-hint">${esc(t('main.anCmLoading'))}</p></div>
        ${canWrite ? `<textarea id="an-cm-text" data-help-key="analisis_cmText" class="an-cm-text" maxlength="1000" rows="3" placeholder="${esc(t('main.anCmPlaceholder'))}" aria-label="${esc(t('main.anCmPlaceholder'))}"></textarea><p class="admin-hint">${esc(t('main.anCmNote'))}</p>`
            : `<p class="admin-hint">${esc(!live ? t('main.anCmVersionNote') : (!st.canComment ? t('main.anCmNoPermission') : t('main.anCmInactiveNote')))}</p>`}
        <p class="admin-error" id="an-cm-error" role="alert" hidden></p>
        <div class="admin-form-actions">${canWrite ? `<button type="button" class="btn" data-an-cmadd data-help-key="analisis_cmAdd">${esc(t('main.anCmAddBtn'))}</button>` : ''}<button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.anCmClose'))}</button></div>`;
    modal(html, async (overlay) => {
        const list = overlay.querySelector('#an-cm-list');
        const drawList = (comments) => {
            list.innerHTML = '';
            if (!comments.length) { const p = document.createElement('p'); p.className = 'admin-hint'; p.textContent = t('main.anCmEmpty'); list.appendChild(p); return; }
            comments.forEach((c) => {
                const item = document.createElement('div'); item.className = 'an-cm-item';
                const head = document.createElement('div'); head.className = 'an-cm-head';
                const who = document.createElement('b'); who.textContent = c.by || '—';
                const when = document.createElement('span'); if (c.at) Dashboard.renderTimeStamp(when, c.at); // la hora se guarda en UTC y se ve en la hora de quien mira
                head.append(who, when);
                const body = document.createElement('p'); body.textContent = c.t;
                item.append(head, body); list.appendChild(item);
            });
            list.scrollTop = list.scrollHeight;
        };
        const showError = (text) => { const el = overlay.querySelector('#an-cm-error'); el.textContent = text; el.hidden = !text; };
        try {
            const res = await fetch(`${API}/${st.id}/comments?col=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}&v=${live ? 0 : st.extraction.id}`, { credentials: 'include' });
            if (!res.ok) throw new Error('load failed');
            drawList((await res.json()).comments || []);
        } catch { list.innerHTML = ''; showError(t('main.anCmLoadError')); }
        const btn = overlay.querySelector('[data-an-cmadd]');
        if (btn) btn.addEventListener('click', async () => {
            const box = overlay.querySelector('#an-cm-text'); const text = box.value.trim();
            showError('');
            if (!text) { showError(t('main.anErr_COMMENT_EMPTY')); return; }
            btn.disabled = true;
            try {
                const res = await fetch(`${API}/${st.id}/comments`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ col: id, key, text }) });
                const outBody = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: outBody });
                const comments = outBody.comments || [];
                drawList(comments); box.value = '';
                // la celda y los datos de la pantalla toman lo nuevo (el último comentario y cuántos hay)
                const last = comments.length ? comments[comments.length - 1].t : null;
                if (colAt >= 0) st.data.rows[r][colAt] = last;
                if (st.data.cm && st.data.cm[dataKey]) st.data.cm[dataKey].n[r] = comments.length;
                td.innerHTML = commentInner(comments.length, last);
                Dashboard.showToast(t('main.anCmAdded'), 'success');
            } catch (err) { showError(errorText(err.body)); } finally { btn.disabled = false; }
        });
    });
}
// La ventana de una columna de comentarios (nombre y clasificación): lo que se escribe en cada renglón no va aquí.
function openCommentColumnDialog(editId, opts) {
    const added = (st.design.added || []);
    const editing = editId ? added.find((a) => a.id === editId) : null;
    const draft = { name: editing ? editing.name : '', cls: editing ? (editing.cls || '') : '' };
    const dup = st.design.dedupe === 'con';
    let ov = null;
    const nameNow = () => (ov ? ov.querySelector('#an-cm-name').value.trim() : draft.name);
    const clsNow = () => (ov ? ov.querySelector('#an-cm-cls').value.trim() : draft.cls);
    const pane0 = `${frameTypeLine('gente', 'comment')}
        <div class="an-f2">
            <div><label for="an-cm-name">${esc(t('main.anColLabel'))}</label><input type="text" id="an-cm-name" data-help-key="analisis_addName" maxlength="80" autocomplete="off" value="${esc(draft.name)}"></div>
            <div><label for="an-cm-cls">${esc(t('main.anAddedClass'))}</label><input type="text" id="an-cm-cls" data-help-key="anColClass" maxlength="40" autocomplete="off" list="an-cm-cls-list" placeholder="${esc(t('main.anAddedClassNone'))}" value="${esc(draft.cls)}"><datalist id="an-cm-cls-list">${classKnown().map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist></div>
        </div>`;
    const pane1 = `<p class="admin-hint" data-help-key="analisis_cmTab1">${esc(t('main.anCmHint'))}</p>${dup ? `<p class="admin-hint an-cm-warn">${esc(t('main.anCmDupWarn'))}</p>` : ''}
        <p class="reg-field-label" data-help-key="analisis_cmTab1">${esc(t('main.anCmTabWho'))}</p><p class="admin-hint">${esc(t('main.anCmWho'))}</p>`;
    frameModal({
        title: t(editing ? 'main.anCmEditTitle' : 'main.anCmTitle'),
        dataLabel: t('main.anCmTabWho'), dataHelp: 'analisis_cmTab1',
        panes: [pane0, pane1, frameNoFormat(), '<div id="an-cg-prev"></div>'],
        editing, opts,
        guard: (n) => {
            if (n >= 1 && !nameNow()) return { tab: 0, msg: t('main.anErr_ADDED_NAME') };
            if (n >= 3 && !editing && added.length >= 40) return { tab: 0, msg: t('main.anErr_ADDED_TOO_MANY') };
            return null;
        },
        onShow: (n, api) => {
            if (n !== 3 || !ov) return;
            api.$('#an-cg-prev').innerHTML = framePreview({ name: nameNow() || t('main.anColLabel'), cell: `<span class="an-dim">${esc(t('main.anCmCount', { n: 0 }))}</span>`, rows: [[t('main.anCgSumType'), `${t('main.anAcG_gente')} › ${t('main.anAcK_comment')}`], [t('main.anCgSumName'), nameNow() || '—'], [t('main.anAddedClass'), clsNow() || t('main.anAddedClassNone')], [t('main.anCmTabWho'), t('main.anCmWho')]] });
        },
        ready: (api) => {
            ov = api.overlay;
            setTimeout(() => api.$('#an-cm-name').focus(), 0);
        },
        save: async () => {
            const name = nameNow(); const cls = clsNow();
            const def = { id: editing ? editing.id : `a${Date.now().toString(36)}`, kind: 'comment', name, cls, color: cls ? colorOfClass(cls, editing) : null, decimals: null };
            const next = editing ? added.map((a) => (a.id === editing.id ? def : a)) : [...added, def];
            await saveAdded(next);
        }
    });
}
function drawAllFileRows() { drawFileRows(Infinity); return Promise.resolve(true); }
function watchFileScroll(wrapper) {
    if (!wrapper || wrapper.dataset.anScroll) return;
    wrapper.dataset.anScroll = '1';
    wrapper.addEventListener('scroll', () => {
        if (st.view && st.drawn < st.view.length && wrapper.scrollTop + wrapper.clientHeight >= wrapper.scrollHeight - 800) drawFileRows(NEXT_ROWS);
    }, { passive: true });
}
// El aviso de abajo: «Mostrando X de Y» con los botones para dibujar más mientras falten renglones; si ya están todos los que llegaron pero el análisis tiene más, avisa que son los primeros.
function updateFileNote() {
    renderListCount();
    const body = st.data;
    const wrapper = wrapperOf(FILE_TABLE);
    let note = document.getElementById('an-truncated');
    const partial = !!body && !!st.view && st.drawn < st.view.length;
    if (!body || !wrapper || (!partial && !body.truncated)) { if (note) note.remove(); return; }
    if (!note) { note = document.createElement('p'); note.id = 'an-truncated'; note.className = 'admin-hint reg-more'; wrapper.after(note); }
    note.textContent = '';
    const text = document.createElement('span');
    text.textContent = partial ? t('main.regShowing', { shown: num(st.drawn), total: num(body.total) }) : t('main.anTruncated', { shown: body.rows.length, total: num(body.total) });
    note.appendChild(text);
    if (partial) {
        // «Mostrar todos» dibuja de golpe lo que falta (con 40 columnas, 5,000 renglones son 200,000 celdas y la página se congelaba): solo se ofrece cuando es poco; si no, quedan «Mostrar más», el orden, el filtro y la descarga
        const heavy = st.view.length * ((st.data && st.data.columns.length) || 1) > 60000;
        [['main.regShowMore', () => drawFileRows(NEXT_ROWS)], ...(heavy ? [] : [['main.regShowAll', () => drawAllFileRows()]])].forEach(([key, action]) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-secondary reg-more-btn';
            btn.setAttribute('data-help-key', 'regShowMore');
            btn.textContent = t(key);
            btn.addEventListener('click', action);
            note.appendChild(btn);
        });
    }
}
// Mientras el análisis se arma (el servidor puede tardar unos segundos con reportes grandes) la tabla se ve apagada y dice qué está pasando, en vez de quedarse en blanco.
function setFileBusy(wrapper, on) {
    if (!wrapper) return;
    wrapper.classList.toggle('reg-busy', on);
    let note = document.getElementById('an-loading-note');
    if (!on) { if (note) note.remove(); return; }
    if (!note) {
        note = document.createElement('p');
        note.id = 'an-loading-note'; note.className = 'reg-loading-note'; note.setAttribute('role', 'status');
        wrapper.after(note); // debajo de la tabla: el icono de descargar y los demás se buscan en el elemento que está ANTES de la tabla
    }
    note.innerHTML = '<i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ';
    note.append(t('main.anLoading'));
}
// ---- una columna de archivo (o «De otro análisis») que ya no se puede leer (Daniel, 2026-12-04): el análisis En vivo no se arma y no hay barra de fichas desde donde arreglarla, así que sale un aviso rojizo con la columna y dos botones ----
// Los errores del servidor que señalan UNA columna del diseño guardado (body.field = su id): el archivo o el análisis de origen ya no existe, le falta una columna, la condición o la llave, o daría vuelta / pasaría de 3 análisis.
const BROKEN_CODES = ['AN_REL_MISSING', 'AN_REL_BROKEN', 'AN_REL_CYCLE', 'AN_REL_DEPTH', 'AN_REL_SELF', 'COL_REGISTRY', 'COL_NOT_FOUND', 'COL_COND', 'COL_KEY'];
function brokenColumn(body) {
    if (!body || !body.field || !BROKEN_CODES.includes(body.code)) return null;
    const col = (((st.analysis || {}).design || {}).columns || []).find((c) => c.id === body.field);
    return col ? { id: col.id, code: body.code, label: col.label, registry: col.registry } : null;
}
function renderBrokenBar() {
    const el = document.getElementById('an-broken');
    if (!el) return;
    const b = st.broken;
    if (!b || st.tab !== 'file') { el.hidden = true; el.innerHTML = ''; return; }
    const src = (st.sources || []).find((r) => r.key === b.registry);
    const from = src ? regName(src) : (isAnKey(b.registry) ? t('main.anRelGone') : '');
    const buttons = st.canCreate
        ? `<button type="button" class="btn btn-secondary" data-an-brokenfix data-help-key="anBrokenFix"><i class="bx bx-edit" aria-hidden="true"></i> ${esc(t('main.anBrokenChange'))}</button><button type="button" class="btn" data-an-brokendel data-help-key="anBrokenDel"><i class="bx bx-trash" aria-hidden="true"></i> ${esc(t('main.anBrokenRemove'))}</button>`
        : '';
    el.innerHTML = `<span data-help-key="anBroken"><i class="bx bx-error-circle" aria-hidden="true"></i> <b>${esc(t('main.anBrokenTitle', { name: b.label }))}</b>${from ? ` <span class="an-dim">${esc(t('main.anBrokenFrom', { from }))}</span>` : ''}</span><span class="an-broken-sp"></span>${buttons}<p class="an-broken-why">${esc(errorText({ code: b.code, field: b.id }))} ${esc(t(st.canCreate ? 'main.anBrokenHint' : 'main.anBrokenAsk'))}</p>`;
    el.hidden = false;
}
// Guardar el arreglo (la columna cambiada o quitada) y abrir otra vez el análisis En vivo; si el servidor aún no la acepta, se avisa y el aviso sigue ahí.
async function repairApply() {
    if (st.repairing) return;
    st.repairing = true;
    try {
        await commitPending();
        st.leaving = true;
        reloadFile();
    } catch (err) {
        st.repairing = false;
        Dashboard.showToast(errorText(err.body), 'error');
    }
}
function fixBrokenColumn() { if (st.broken && st.canCreate) window.AnalysisPage.openFileColumn(st.broken.id); }
async function removeBrokenColumn() {
    const b = st.broken;
    if (!b || !st.canCreate) return;
    if (!(await Dashboard.confirm(t('main.anBrokenRemoveConfirm', { name: b.label })))) return;
    if (!(await confirmRemoval([`f:${b.id}`]))) return; // si otras columnas usan esta, antes se avisa cuáles quedarán vacías
    st.design.columns = (st.design.columns || []).filter((c) => c.id !== b.id);
    repairApply();
}
// La franja de arriba de la tabla de un análisis Centralizado (AnScope.js); en cualquier otro análisis no sale.
function renderScope() {
    const el = document.getElementById('an-scope');
    if (el && window.AnScope) window.AnScope.render(el, st.data && st.data.scope);
}
async function loadFile() {
    const e = st.extraction;
    const wrapper = wrapperOf(FILE_TABLE);
    if (!e) { buildHeader(FILE_TABLE, [{ col: 'ref_unidad', group: 'main.anGroupRef', labelKey: 'main.regDim_unidad', cls: 'an-ref' }]); ensureEmpty(FILE_TABLE, 1, 'main.anFileNone'); return; }
    setFileBusy(wrapper, true);
    try {
        const qs = `?${fileQuery()}`; // el filtro y el orden que ya estaban puestos se conservan al volver a leer
        const res = await fetch(e.live ? `${API}/${st.id}/live${qs}` : `${API}/${st.id}/extractions/${e.id}/data${qs}`, { credentials: 'include' });
        if (!res.ok) throw Object.assign(new Error('load failed'), { body: await res.json().catch(() => null) });
        st.data = await res.json();
        renderScope(); // Centralizado: «Filtrado por tus accesos…» / «Todos mis sitios» / «falta ligar el Sitio»
        st.broken = null; renderBrokenBar(); // si antes salía el aviso de una columna que no se podía leer, ya no
        const cols = st.data.columns;
        st.classGroups = new Map(); // la franja de cada clasificación (su llave) → su nombre, para el ⋮ de los bordes
        const columns = [
            ...cols.map((c) => {
                const baseBand = isListAn() ? 'main.anBandList' : 'main.anBandBase'; // con lista propia las columnas base son «De mi lista»
                if (c.group === 'reference') return c.label ? { col: colKeyOf(c.key), group: 'main.anGroupRef', typeBand: baseBand, label: c.origin ? t('main.anVaOriginHead') : (c.siteSystem ? t('main.anSsHead') : (c.costCenterSystem ? t('main.anCsHead') : c.label)), cls: c.isKey ? 'an-ref an-ref-key' : 'an-ref' } : { col: colKeyOf(c.key), group: 'main.anGroupRef', typeBand: baseBand, labelKey: `main.regDim_${c.dim}`, cls: 'an-ref' };
                if (c.group === 'added') {
                    let groupTable;
                    if (c.cls) { groupTable = `ancls:${foldCls(c.cls).replace(/\s+/g, '-')}`; if (Dashboard.setColumnClassMeta) Dashboard.setColumnClassMeta(groupTable, c.cls, window.AnalysisKit.classColor(bandColorOf(c.cls, c.color)), bandTextOf(c.cls)); if (!st.classGroups.has(groupTable)) st.classGroups.set(groupTable, c.cls); }
                    // el tipo de la columna ya no va como una letra pegada al nombre: sube a la franja de arriba con su palabra (Daniel, 2026-11-27, «la A»)
                    return { col: colKeyOf(c.key), group: 'main.anGroupAdded', groupTable, label: c.label, typeBand: `main.anBand${c.kind === 'criterion' ? 'Criterion' : (c.kind === 'comment' ? 'Comment' : (c.kind === 'select' ? 'Select' : (c.kind === 'block' ? 'Block' : 'Fx')))}`, cls: c.kind === 'criterion' || c.text ? 'an-added' : 'an-added col-num' };
                }
                // una columna consultada con clasificación va bajo su propia banda (nombre y color de la persona); sin clasificación, bajo «Consultadas» como siempre
                let consBand;
                if (c.cls) { consBand = `ancls:${foldCls(c.cls).replace(/\s+/g, '-')}`; if (Dashboard.setColumnClassMeta) Dashboard.setColumnClassMeta(consBand, c.cls, window.AnalysisKit.classColor(bandColorOf(c.cls, c.color)), bandTextOf(c.cls)); if (!st.classGroups.has(consBand)) st.classGroups.set(consBand, c.cls); }
                return { col: colKeyOf(c.key), group: 'main.anGroupCons', groupTable: consBand, typeBand: 'main.anBandCons', label: c.label, cls: 'an-cons col-num', title: c.liveTitle ? t('main.an2LiveToday', { label: c.liveTitle }) : '' };
            }),
        ];
        columns.push({ col: 'actions', labelKey: 'main.anColChanges', noDownload: true }); // «Acciones»: el registro de cambios de cada renglón (ver fileCellPlan)
        const first = buildHeader(FILE_TABLE, columns);
        const tbody = tableOf(FILE_TABLE).tBodies[0];
        tbody.innerHTML = '';
        st.filePlan = fileCellPlan(cols);
        st.numCols = new Set(st.filePlan.filter((p) => p.numeric || /col-num/.test(p.cls)).map((p) => p.key)); // las columnas con números (la fila de totales ofrece suma, promedio…)
        buildView();
        st.drawn = 0;
        drawFileRows(FIRST_ROWS); // el resto se dibuja por partes: dibujar los 5,000 renglones de golpe tardaba más de 5 segundos en el navegador
        ensureEmpty(FILE_TABLE, columns.length);
        // el acomodo de columnas es POR ANÁLISIS y hay un acomodo ORIGINAL que ve quien lo abra sin haberse acomodado nada (Daniel, 2026-11-27, «Sí a las recomendadas»)
        if (first) {
            wrapper.dataset.layoutScope = String(st.id);
            wrapper.dataset.focusCell = '1'; // «Celda de enfoque»: la cruz de fila y columna al dar clic en una celda (icono en Generales)
            if (Dashboard.registerOriginalLayout) Dashboard.registerOriginalLayout(FILE_TABLE, { get: () => (st.analysis.design && st.analysis.design.layout) || null, canEdit: () => !!st.canCreate, save: saveOriginalLayout });
        }
        if (first && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper, 1);
        if (first && Dashboard.registerPartialTable) Dashboard.registerPartialTable(FILE_TABLE, { isComplete: () => !st.data || !st.view || st.drawn >= st.view.length, loadAll: drawAllFileRows, dataMode: true, sortRows: setFileSort, rowIndexes: () => (st.view || []).slice() });
        // el filtro por columna y sus listas de valores los resuelve el servidor sobre todos los renglones (queryRows, fileColumnValues)
        if (first && Dashboard.registerServerFilteredTable) Dashboard.registerServerFilteredTable(FILE_TABLE, { onChange: (spec) => { st.cf = spec; queryRows(); }, getValues: fileColumnValues, counts: () => ({ shown: st.data ? st.data.total : null }) }); // counts: lo que dice la franja «Filtros activos» (cuántos renglones dejan los filtros)
        if (first && st.restore) { const snap = st.restore; st.restore = null; if (Dashboard.restoreStashedTableFilters) Dashboard.restoreStashedTableFilters(FILE_TABLE, snap); } // los filtros que tenías antes de «Actualizar»
        // la fila de totales (Daniel, 2026-11-27): el servidor suma y cuenta TODOS los renglones que pasan el filtro y la búsqueda
        if (first && Dashboard.registerTotalsRow) Dashboard.registerTotalsRow(FILE_TABLE, { scope: () => String(st.id), canUse: () => !!st.canTotals, isNumeric: (key) => st.numCols.has(key), rowsInfo: fileTotalsInfo, compute: computeFileTotals });
        watchFileScroll(wrapper);
        // el aspecto de cada columna (negrita, colores, bordes…) se pone después de armar la tabla
        cols.forEach((c) => { if (c.group === 'consulted' && c.style) window.AnalysisKit.applyLook(tableOf(FILE_TABLE), colKeyOf(c.key), c.style); });
        setupFileFormat(tableOf(FILE_TABLE), cols); // el formato de cada encabezado y su menú ⋮ (va después del aspecto de la columna: el ⋮ manda)
        setupFileBorders(tableOf(FILE_TABLE)); // los bordes de las columnas y de las clasificaciones (y el ⋮ de cada franja)
        if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(FILE_TABLE);
        if (Dashboard.refreshTotalsRow) Dashboard.refreshTotalsRow(FILE_TABLE);
        wrapper.setAttribute('data-help-key', 'anFile');
        if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(FILE_TABLE, { getKind: () => 'analysis', getTitle: () => `${st.analysis.name}_${e.live ? t('main.an2Live') : `v${e.version}`}_${Dashboard.fileStamp()}`, getNotice: (format) => (st.data && st.data.truncated && !(format === 'xlsx' && fullDownloadApplies()) ? t('main.anDownloadTruncated', { shown: st.data.rows.length, total: num(st.data.total) }) : ''), buildXlsx: buildAnalysisXlsx, getXlsxExtras: xlsxExtras });
        updateFileNote();
        renderAddedBar();
        try { if (sessionStorage.getItem('anRefreshed') === String(st.id)) { sessionStorage.removeItem('anRefreshed'); Dashboard.showToast(t('main.anRefreshDone'), 'success'); } } catch { /* nada */ }
        window.dispatchEvent(new Event('resize'));
    } catch (err) {
        console.error('Análisis: failed to load the file', err);
        st.broken = brokenColumn(err.body); // una columna de archivo / de otro análisis que ya no se puede leer: aviso con «Cambiarla» y «Quitarla» (si no, el aviso de siempre)
        renderBrokenBar();
        if (!st.broken) Dashboard.showToast(t('main.anLoadError'), 'error');
    } finally {
        setFileBusy(wrapper, false);
    }
}
function drawVersions() {
    const columns = [
        ...['colAnExtVersion', 'colAnExtFechaHora', 'colAnExtPor', 'colAnExtRenglones', 'colAnExtPeriodos', 'colAnExtEstado'].map((c) => ({ col: c, group: 'menu.cmAnalisisRegistros', labelKey: `main.${c}` })),
        { col: 'actions', labelKey: 'main.colActions' },
    ];
    const first = buildHeader(VERSIONS_TABLE, columns);
    const tbody = tableOf(VERSIONS_TABLE).tBodies[0];
    tbody.innerHTML = '';
    st.extractions.forEach((e) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = e.id;
        const status = document.createElement('td');
        status.dataset.col = 'colAnExtEstado';
        status.innerHTML = `<span class="reg-pill reg-pill-${e.status === 'vigente' ? 'ok' : 'off'}">${esc(t(`main.anStatusExt_${e.status}`))}</span>${e.annulNote ? ` <small>${esc(e.annulNote)}</small>` : ''}`;
        const actions = document.createElement('td');
        actions.dataset.col = 'actions';
        actions.className = 'admin-table-actions';
        const btn = (icon, key, helpKey, onClick) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'admin-icon-btn'; b.setAttribute('data-help-key', helpKey); b.setAttribute('aria-label', t(key)); b.title = t(key); b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`; b.addEventListener('click', onClick); return b; };
        actions.appendChild(btn('bx-table', 'main.anVersionView', 'anVersionView', () => { location.href = `CmAnalisis.html?id=${st.id}&v=${e.id}&tab=file`; }));
        actions.appendChild(btn('bx-history', 'main.changeHistoryTitleRecord', 'changeHistory', () => Dashboard.openChangeHistory(VERSIONS_TABLE, e.id)));
        if (st.canAnnul && e.status === 'vigente') actions.appendChild(btn('bx-block', 'main.anAnnul', 'anAnnul', () => openAnnul(e)));
        const used = Object.entries((e.notes && e.notes.periods) || {}).filter(([, list]) => list.length).map(([k, list]) => `${regName(registryByKey(k)) || k}: ${periodsText(list)}`).join(' · ');
        tr.append(cell('colAnExtVersion', `v${e.version}`), stampCell('colAnExtFechaHora', e.createdAt), cell('colAnExtPor', e.createdBy), cell('colAnExtRenglones', num(e.rowsCount), 'col-num'), cell('colAnExtPeriodos', used), status, actions);
        tbody.appendChild(tr);
    });
    ensureEmpty(VERSIONS_TABLE, columns.length);
    if (first && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapperOf(VERSIONS_TABLE), 2);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(VERSIONS_TABLE);
    wrapperOf(VERSIONS_TABLE).setAttribute('data-help-key', 'anVersions');
    if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(VERSIONS_TABLE, { getTitle: () => `${st.analysis.name}_${t('main.anTabVersions')}_${Dashboard.fileStamp()}` });
    window.dispatchEvent(new Event('resize'));
}
function openAnnul(e) {
    modal(`<h3>${esc(t('main.anAnnulTitle', { v: e.version }))}</h3><p class="admin-hint">${esc(t('main.anAnnulHint'))}</p><label for="an-n-note">${esc(t('main.regAnnulNote'))}</label><textarea id="an-n-note" rows="3" maxlength="300" data-help-key="analisis_annulNote"></textarea>
        <p class="admin-error" id="an-n-error" role="alert" hidden></p><div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="anAnnul">${esc(t('main.anAnnul'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay) => {
        overlay.querySelector('[data-an-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget; btn.disabled = true;
            try {
                const res = await fetch(`${API}/${st.id}/extractions/${e.id}/annul`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: overlay.querySelector('#an-n-note').value }) });
                if (!res.ok) throw new Error('annul failed');
                location.href = `CmAnalisis.html?id=${st.id}&tab=versions`;
            } catch { btn.disabled = false; const el = overlay.querySelector('#an-n-error'); el.textContent = t('admin.saveError'); el.hidden = false; }
        });
    });
}

// ---- «Registro de cambios» de cada renglón (Daniel, 2026-12-10): lo que se le ha escrito (comentarios) o elegido (selección) a ese renglón; el servidor manda los hechos y aquí se escriben con las palabras de la pantalla ----
function rowEventText(ev) {
    const column = ev.column || '—';
    if (ev.kind === 'comment') return t('main.anRhComment', { column, text: ev.text });
    if (ev.earlier) return t('main.anRhSelectEarlier', { column, to: ev.to || '—' });
    return t('main.anRhSelect', { column, from: ev.from || '—', to: ev.to || '—' });
}
// el nombre del renglón en la historia: los valores de sus columnas llave tal como se ven (la llave guardada va en minúsculas y sin acentos)
function rowLabelAt(r) {
    const row = st.data && st.data.rows[r];
    if (!row) return '';
    return st.data.columns.map((c, i) => (c.isKey ? row[i] : null)).filter((v) => v !== null && v !== undefined && v !== '').join(' · ');
}
async function loadRowHistory(key, label) {
    const res = await fetch(`${API}/${st.id}/row-history?key=${encodeURIComponent(key)}`, { credentials: 'include', cache: 'no-store' });
    if (!res.ok) throw new Error('history failed');
    const body = await res.json();
    return (body.events || []).map((ev) => [ev.at, ev.by || '—', label || key.split('').filter(Boolean).join(' · ') || '—', rowEventText(ev), '—', '—']);
}
document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-an-hist]');
    if (!btn || btn.disabled) return;
    const at = Number(btn.dataset.anHist);
    const key = rowKeyAt(at);
    if (!key || !Dashboard.openChangeHistoryWithRows) return;
    const label = rowLabelAt(at);
    Dashboard.openChangeHistoryWithRows(t('main.anRowHistoryTitle'), () => loadRowHistory(key, label));
});

// ---- lo que las ventanas «De un archivo» y «Columnas base» (AnArchivoDialog.js) usan de esta pantalla ----
window.AnalysisPage = { st, t, esc, modal, renderHead, reloadFile: loadFile, regName, registryByKey, loadRelatable, isAnKey, colorOfClass, classKnown, classStats, nextClassColor, reserveClassColor, CLASS_COLORS, errorText, saveColumns, pendingInfo, removeFileColumn, confirmRemoval, endSelection, paintClass, kit: window.AnalysisKit,
    // las ventanas de cada tipo de columna nueva, para «＋ Agregar columna» (AnAgregarColumna.js); cada una acepta { onBack } y entonces muestra «‹ Atrás» para volver a las dos preguntas
    openKind: { op: openAddedDialog, criterion: openCriterionDialog, block: openBlockDialog, comment: openCommentColumnDialog, select: openSelectColumnDialog } };
})();
