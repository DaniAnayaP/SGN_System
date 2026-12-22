// ---------------------------------------------------------------------------
// Análisis sin Diseño (Daniel, 2026-11-26): las dos ventanas del Análisis que arma cada columna:
//   · «De un archivo»: elige el archivo, qué columna(s) de valor trae, con qué llave se liga (cada columna base llave ← una del archivo), las condiciones (ninguna, una o más; cada una «columna es alguna de estas opciones»,
//     o «columna es igual a OTRA columna» (Daniel, 2026-12-01); la columna puede ser del archivo o del ANÁLISIS (la del renglón que se arma: «sumar.si.conjunto» entre los dos archivos); unidas con «y» u «o»), cómo juntar los valores si la llave se repite (suma, promedio, mínimo, máximo, conteo, el primero), el nombre, la clasificación, el formato y el aspecto (como en Excel). Trae una vista previa.
//   · «Columnas base»: qué columnas lleva el análisis, cuáles son llave y si llevan duplicados.
// Usa lo que expone CmAnalisis.js (window.AnalysisPage) y los formatos y el selector múltiple de AnalysisKit.js.
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
if (!P) return;
const { st, t, esc, modal, kit } = P;
const API = kit.API;
const AGG_LABEL = (a) => t(`main.an2Agg_${a}`);
const FORMAT_ALL = ['general', ...kit.FORMATS_COMMON];
const sourceOf = (key) => (st.sources || []).find((r) => r.key === key);
const colsOf = (reg) => (reg ? reg.columns : []).filter((c) => c.kind !== 'load');
// «De otro análisis» (Daniel, 2026-12-04): otro análisis hace de «archivo» (@an:<id> = En vivo, @an:<id>:<versión> = una versión guardada; ver CmAnalisis.js loadRelatable). Los archivos de «De un archivo» y de las llaves no incluyen análisis.
const isAn = (key) => P.isAnKey(key);
const anIdOf = (key) => { const m = /^@an:(\d+)(?::(\d+))?$/.exec(String(key || '')); return m ? { id: Number(m[1]), eid: m[2] ? Number(m[2]) : 0 } : null; };
const fileSources = () => (st.sources || []).filter((r) => r.key !== '@lista' && r.kind !== 'analisis');
// Los archivos que se ofrecen en «Archivo» (Daniel, 2026-12-04, «¿por qué me aparecen los obsoletos?»): para una columna NUEVA solo los activos y no obsoletos, como en «Agregar nuevo análisis». Se conservan, con su etiqueta, el archivo base, el de la columna que se edita y los que ya usa alguna columna del análisis: así un análisis ya hecho con un obsoleto sigue leyéndolo y editándose.
const usedFiles = (design) => new Set([design.baseRegistry, ...(design.baseFiles || []).map((f) => f.registry), ...(design.columns || []).map((c) => c.registry)].filter(Boolean));
const offeredFiles = (design, current) => { const used = usedFiles(design); return fileSources().filter((r) => (r.status === 'active' && !r.obsolete) || used.has(r.key) || r.key === current); };
const stateTag = (r) => (r.obsolete ? 'main.an2ObsoleteTag' : r.status !== 'active' ? 'main.an2InactiveTag' : '');
const anSources = () => (st.sources || []).filter((r) => r.kind === 'analisis' && !r.version); // un renglón por análisis; sus versiones se eligen en «Qué datos»
const anVersions = (anId) => (st.sources || []).filter((r) => r.kind === 'analisis' && r.anId === anId && r.version);
const stampText = (value) => { try { const date = Dashboard.parseUtcStamp(value); return date ? Dashboard.formatLocalStamp(date).slice(0, 17) : ''; } catch { return ''; } }; // «03/dic/2026 14:12» en la zona de quien mira
const blockedText = (b) => (b ? t(`main.an2RelBlocked_${b}`) : '');
// «La más reciente» (⟳): lo que el archivo ofrece ({ id, name?, today }); en una tabla libre cada familia de columnas con día y hora, en un registro mensual o diario el último periodo.
const liveOpts = (regKey) => ((sourceOf(regKey) || {}).live || []);
const liveName = (o) => (o.id === 'last' ? t('main.an2LiveLast') : (o.name || o.id));
// al agregar una columna de una tabla libre, lo normal es que sea la más reciente (se actualiza sola); en los demás archivos, el primer periodo de siempre
const defaultPick = (regKey) => { const reg = sourceOf(regKey); const live = liveOpts(regKey); const firstValue = colsOf(reg).find((c) => c.kind === 'value'); return reg && reg.kind === 'tabla' && live.length ? { valueCols: [], live: [live[0].id] } : { valueCols: firstValue ? [firstValue.key] : [], live: [] }; };
// Un archivo «sin datos» (Daniel, 2026-11-26): uno de formato fijo (mensual o diario) sin ninguna fecha cargada, o una tabla libre sin cargas vigentes. Solo trae sus columnas de referencia: no hay nada que elegir como valor.
const noData = (reg) => { if (!reg || reg.kind === 'analisis') return false; const cols = colsOf(reg); return reg.columns.some((c) => c.kind === 'dim') ? !cols.some((c) => c.kind === 'value') : !cols.length; };
const SYN = kit.SYN; // los nombres que significan lo mismo viven en AnalysisKit (los usa también «De varios archivos»)
const synKey = kit.synKey;
const parseRef = (v) => { const s = String(v || ''); return { b: s.startsWith('b:'), key: s.slice(2) }; }; // el valor de un selector de columna: «f:clave» (del archivo) o «b:clave» (del análisis)
const debounce = (fn, ms) => { let timer = null; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); }; };
const PALETTE = kit.CLASS_COLORS;

// ---------------------------------------------------------------------------------------------- «De un archivo»
// Con qué columna del archivo se liga una columna base: la de la última columna sacada de ese archivo; en el mismo archivo base, ella misma; si no, la que se llama parecido.
function suggestKeyMap(design, regKey, editing) {
    const reg = sourceOf(regKey);
    const baseReg = sourceOf(design.baseRegistry);
    const last = [...(design.columns || [])].reverse().find((c) => c.registry === regKey && (!editing || c.id !== editing.id) && (c.keyMap || []).length);
    const map = {};
    const on = {}; // «Ligar solo las llaves que ocupas» (Daniel, 2026-12-04): qué llaves cuentan; la última columna de este archivo que ligó solo algunas deja el mismo acomodo (el Maestro con solo el código)
    const cols = colsOf(reg);
    (design.base || []).filter((b) => b.key).forEach((b) => {
        const fromLast = last && last.keyMap.find((k) => k.base === b.col);
        on[b.col] = !(last && last.keysOnly === true && !fromLast);
        if (fromLast && cols.some((c) => c.key === fromLast.file)) { map[b.col] = fromLast.file; return; }
        if (regKey === design.baseRegistry) { map[b.col] = b.col; return; }
        const baseLabel = ((baseReg ? baseReg.columns : []).find((c) => c.key === b.col) || {}).label || b.col;
        let same = cols.find((c) => kit.fold(c.label) === kit.fold(baseLabel)) || cols.find((c) => synKey(c.label) && synKey(c.label) === (synKey(baseLabel) || (SYN[b.col] ? b.col : null)));
        if (!same && reg && reg.kind === 'analisis') {
            // de otro análisis se ligan primero sus columnas llave: «Sitio» ← «Sitio nuevo»; si no se parecen en el nombre pero hay las mismas llaves, van en orden
            const keys = cols.filter((c) => c.isKey);
            const bl = kit.fold(baseLabel);
            const at = (design.base || []).filter((x) => x.key).findIndex((x) => x.col === b.col);
            same = keys.find((c) => { const f = kit.fold(c.label); return f && bl && (f.includes(bl) || bl.includes(f)); }) || (keys.length === (design.base || []).filter((x) => x.key).length ? keys[at] : null);
        }
        map[b.col] = same ? same.key : '';
    });
    return { map, on, kept: !!last && regKey !== design.baseRegistry };
}
function initialState(design, editId, mode) {
    const editing = editId ? (design.columns || []).find((c) => c.id === editId) : null;
    const regs = offeredFiles(design, editing ? editing.registry : '');
    if (editing) {
        const keyMap = {};
        const keyOn = {}; // una columna con keysOnly solo usa las llaves que están en su keyMap; las demás quedan sin marcar
        (design.base || []).filter((b) => b.key).forEach((b) => { const m = (editing.keyMap || []).find((k) => k.base === b.col); keyMap[b.col] = m ? m.file : (editing.registry === design.baseRegistry ? b.col : ''); keyOn[b.col] = editing.keysOnly === true ? !!m : true; });
        // de otro análisis: los valores que el análisis de origen ya no tiene se sueltan (no se ven en la lista y el servidor rechazaría guardar la columna con ellos)
        const regNow = isAn(editing.registry) ? sourceOf(editing.registry) : null;
        const haveCols = regNow ? new Set(colsOf(regNow).map((c) => c.key)) : null;
        const keptValues = haveCols ? editing.valueCols.filter((v) => haveCols.has(v)) : [...editing.valueCols];
        // «Cómo juntar» sigue el tipo de la columna (syncAgg) mientras sea el que se puso solo: si la persona lo cambió a mano, se respeta
        const autoAgg = regNow ? (editing.valueCols.some((v) => { const c = colsOf(regNow).find((x) => x.key === v); return !!c && c.kind !== 'value'; }) ? 'first' : 'sum') : '';
        const aggAuto = !!regNow && (editing.agg || 'sum') === autoAgg;
        return { editing, registry: editing.registry, valueCols: keptValues, live: [...(editing.live || [])], agg: editing.agg || 'sum', aggTouched: !aggAuto, keyMap, keyOn, kept: false, conds: (editing.conds || []).map((c) => ({ col: c.col, b: c.b === true, values: [...(c.values || [])], vs: !!c.other, other: c.other || '', ob: c.ob === true, not: c.not === true, join: c.join === 'or' ? 'or' : 'and' })),
            label: editing.label, labelTouched: true, cls: editing.cls || '', color: kit.hasClassColor(editing.color) ? editing.color : null, colorTouched: false, byClass: false, keepCls: false, fmt: editing.fmt || 'general', pat: editing.pat || '', style: JSON.parse(JSON.stringify(editing.style || {})) };
    }
    const other = mode === 'analysis' ? anSources().find((r) => !r.blocked) : (regs.find((r) => r.key !== design.baseRegistry && r.status === 'active' && !r.obsolete) || regs.find((r) => r.key === design.baseRegistry) || regs[0]);
    const regKey = other ? other.key : design.baseRegistry;
    const km = suggestKeyMap(design, regKey, null);
    const pick = defaultPick(regKey);
    return { editing: null, registry: regKey, valueCols: pick.valueCols, live: pick.live, dflt: { valueCols: [...pick.valueCols], live: [...pick.live] }, agg: 'sum', aggTouched: false, aggAuto: false, keyMap: km.map, keyOn: km.on, kept: km.kept, conds: [], label: '', labelTouched: false, cls: '', color: null, colorTouched: false, byClass: false, keepCls: true, fmt: 'general', pat: '', style: {} };
}
const labelOfCol = (regKey, colKey) => { const c = colsOf(sourceOf(regKey)).find((x) => x.key === colKey); return c ? c.label : colKey; };
// Las columnas que se crean al agregar (Daniel, 2026-12-03): cada ficha marcada (una carga o periodo, o «la más reciente») es una columna nueva; con varias, cada una se llama «tu nombre + la ficha» (name). Con una sola, name queda vacío.
const pickedColumns = (d) => {
    const picks = [...d.valueCols.map((v) => ({ v })), ...(d.live || []).map((l) => ({ l }))];
    const many = picks.length > 1;
    return picks.map((p) => ({ ...p, name: many ? `${(d.label || '').trim() ? `${d.label.trim()} ` : ''}${p.v ? labelOfCol(d.registry, p.v) : liveName(liveOpts(d.registry).find((o) => o.id === p.l) || { id: p.l })}`.slice(0, 80) : '' }));
};
// «Traer por clasificación» (Daniel, 2026-12-09, pieza 1): de otro análisis, las columnas de valor se pueden elegir por la clasificación que ya tienen allá (una marca = todas sus columnas).
// Es la MISMA selección (d.valueCols) vista de otra forma: las columnas que se crean son sueltas e independientes, y la llave la elige la persona en «Datos de relación».
const MAX_FILE_COLUMNS = 80; // lo que admite un análisis de columnas de archivo (manualAnalyses.MAX_COLUMNS)
const foldCls = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const dataColsOf = (reg) => colsOf(reg).filter((c) => !c.isKey);
// las clasificaciones del análisis de origen con sus columnas de valor, en el orden en que aparecen; al final las que no tienen clasificación
function classGroups(reg) {
    const groups = [];
    const by = new Map();
    dataColsOf(reg).forEach((c) => {
        const name = typeof c.cls === 'string' ? c.cls.trim() : '';
        const k = name ? foldCls(name) : '';
        if (!by.has(k)) { const g = { name, color: null, cols: [] }; by.set(k, g); groups.push(g); }
        const g = by.get(k); g.cols.push(c);
        if (g.color === null && kit.hasClassColor(c.color)) g.color = c.color;
    });
    return [...groups.filter((g) => g.name), ...groups.filter((g) => !g.name)];
}
const hasClassGroups = (d) => !d.editing && isAn(d.registry) && classGroups(sourceOf(d.registry)).some((g) => g.name);
const originOf = (d, key) => { const c = colsOf(sourceOf(d.registry)).find((x) => x.key === key); return c && typeof c.cls === 'string' && c.cls.trim() ? { cls: c.cls.trim(), color: kit.hasClassColor(c.color) ? c.color : null } : null; };
// los nombres de clasificación (sin repetir) que traen las columnas marcadas
const keptNames = (d) => { const seen = new Map(); d.valueCols.forEach((v) => { const o = originOf(d, v); if (o && !seen.has(foldCls(o.cls))) seen.set(foldCls(o.cls), o.cls); }); return [...seen.values()]; };
const keepActive = (d) => !d.editing && isAn(d.registry) && d.keepCls !== false && keptNames(d).length > 0;
// la clasificación que conserva una columna: el mismo nombre; el color, el de origen, salvo que este análisis ya use ese nombre (un nombre lleva un solo color)
function keepClassOn(d, entry, valueKey) {
    delete entry.cls; delete entry.color;
    const o = originOf(d, valueKey);
    if (!o) return;
    entry.cls = o.cls;
    const known = P.classKnown().some((x) => foldCls(x) === foldCls(o.cls));
    const color = known ? P.colorOfClass(o.cls, null) : o.color;
    if (kit.hasClassColor(color)) entry.color = color;
}
// las columnas nuevas tal como se van a guardar (la Previsualización calcula las mismas): una por cada ficha marcada; al editar, la columna de siempre
// de otro análisis, «Si la llave se repite» se pone solo POR COLUMNA mientras la persona no elija otra cosa: la suma en las de números y el primero en las de texto (con la suma un texto saldría vacío)
const autoAggOf = (d, key) => { const c = colsOf(sourceOf(d.registry)).find((x) => x.key === key); return c && c.kind !== 'value' ? 'first' : 'sum'; };
const aggMixed = (d) => !d.editing && isAn(d.registry) && !d.aggTouched && new Set(d.valueCols.map((v) => autoAggOf(d, v))).size > 1;
function entriesFor(d, idPrefix) {
    if (d.editing) return [columnFrom(d, d.editing.id, d.valueCols, d.live || [])];
    const picks = pickedColumns(d);
    if (!picks.length) picks.push({ name: '' });
    return picks.map((p, k) => {
        const entry = columnFrom(d, `${idPrefix}${k}`, p.v ? [p.v] : [], p.l ? [p.l] : []);
        if (p.v && isAn(d.registry) && !d.aggTouched) entry.agg = autoAggOf(d, p.v);
        if (p.name) entry.label = p.name;
        if (keepActive(d)) keepClassOn(d, entry, p.v);
        return entry;
    });
}
function defaultLabel(d) {
    if (d.valueCols.length) return labelOfCol(d.registry, d.valueCols[0]);
    const o = liveOpts(d.registry).find((x) => x.id === (d.live || [])[0]);
    return o ? liveName(o) : '';
}
function columnFrom(d, id, valueCols, live = []) {
    const entry = { id, label: (d.label || '').trim() || (valueCols.length ? labelOfCol(d.registry, valueCols[0]) : t('main.an2ColumnN')), registry: d.registry, valueCols, agg: d.agg,
        keyMap: Object.entries(d.keyMap).filter(([base, file]) => file && d.keyOn[base] !== false).map(([base, file]) => ({ base, file })),
        // una condición es «la columna es alguna de estas opciones» o, con vs, «la columna es igual a OTRA columna del mismo renglón» (other)
        // b = la columna de la condición es del ANÁLISIS (una columna base) y no del archivo; ob = lo mismo para la otra columna con la que se compara
        conds: d.conds.filter((c) => c.col && (c.vs ? c.other && !(c.other === c.col && !!c.ob === !!c.b) : c.values.length)).map((c, i) => ({ col: c.col, ...(c.b ? { b: true } : {}), ...(c.vs ? { other: c.other, ...(c.ob ? { ob: true } : {}) } : { values: c.values }), ...(c.not ? { not: true } : {}), join: i && c.join === 'or' ? 'or' : 'and' })) };
    if (live.length) entry.live = live;
    if (Object.keys(d.keyMap).some((k) => d.keyOn[k] === false)) entry.keysOnly = true; // «Ligar solo las llaves que ocupas»: busca solo con las llaves marcadas
    if (d.cls.trim()) { entry.cls = d.cls.trim(); if (kit.hasClassColor(d.color)) entry.color = d.color; }
    if (d.fmt && d.fmt !== 'general') { entry.fmt = d.fmt; if (d.fmt === 'pers' && d.pat) entry.pat = d.pat; }
    if (Object.keys(d.style).length) entry.style = d.style;
    return entry;
}

const CHIP_HELP = { 'data-fd-live': 'anFdLive', 'data-fd-val': 'anFdValue' }; // Modo ayuda: cada casilla de columna se explica sola
// El tipo de dato de una columna (Registros Información › ⋮ › Tipo de dato) en una etiqueta chica, para ver cómo la va a leer el Análisis (Daniel, 2026-12-03, «Aviso al cambiar el tipo»). Una columna en Automático no lleva etiqueta; es solo informativa.
const typeTag = (type, attrs = '') => `<small class="an-ty"${attrs}${type ? '' : ' hidden'} title="${esc(type ? t('main.anTypeTip', { type: t(`main.regType_${type}`) }) : '')}" data-help-key="anTipoEtiqueta">${esc(type ? t(`main.regType_${type}`) : '')}</small>`;
const paintTypeTag = (tag, type) => { tag.hidden = !type; tag.textContent = type ? t(`main.regType_${type}`) : ''; tag.title = type ? t('main.anTypeTip', { type: t(`main.regType_${type}`) }) : ''; };
const typeOfCol = (reg, key) => { const c = colsOf(reg).find((x) => x.key === key); return c && c.type ? c.type : ''; };
function chipsFor(name, items, selected, attr) {
    return items.map((v) => `<label class="an-vchip"${CHIP_HELP[attr] ? ` data-help-key="${CHIP_HELP[attr]}"` : ''}><input type="checkbox" ${attr}="${esc(v.value)}"${selected(v.value) ? ' checked' : ''}><span>${esc(v.label)}${v.type ? typeTag(v.type) : ''}</span></label>`).join('');
}
const swatch = (attr, value, color, on, title) => `<button type="button" class="an-sw${on ? ' on' : ''}${color ? '' : ' none'}" ${attr}="${esc(value)}" data-help-key="${attr.startsWith('data-fd-clscolor') ? 'analisis_fdClsColor' : 'anFdLook'}" style="${color ? `background:${color}` : ''}" aria-pressed="${on ? 'true' : 'false'}" title="${esc(title || '')}" aria-label="${esc(title || '')}"></button>`;
const hexOf = (c) => (typeof c === 'string' ? c : '#8a3590');

// El renglón «La más reciente» (⟳) encima de las cargas: un botón por cada columna (Exist, Costo…) o, en un registro mensual, «El último periodo»; dice cuál es hoy.
function liveBlock(d) {
    const live = liveOpts(d.registry);
    if (!live.length) return '';
    const picked = d.live || [];
    const today = picked.map((id) => (live.find((o) => o.id === id) || {}).today).filter(Boolean).join(' · ');
    return `<div class="an-live-group" data-help-key="anFdLive"><span class="an-live-title">${esc(t('main.an2LiveTitle'))}</span><div class="an-valcols">${chipsFor('l', live.map((o) => ({ value: o.id, label: `⟳ ${liveName(o)}` })), (v) => picked.includes(v), 'data-fd-live')}</div>${picked.length ? `<span class="an-live-today">${esc(t('main.an2LiveToday', { label: today }))}</span><span class="an-dim">${esc(t('main.an2LiveHint'))}</span>` : ''}</div><span class="an-live-title">${esc(t('main.an2FixedTitle'))}</span>`;
}
// «De otro análisis»: en vez del archivo se elige el análisis y, aparte, qué datos suyos (sus datos de hoy, En vivo, o una versión guardada).
function analysisPicker(d) {
    const cur = anIdOf(d.registry) || { id: 0, eid: 0 };
    const list = anSources();
    const here = list.find((r) => r.anId === cur.id);
    const options = list.map((r) => `<option value="${esc(r.key)}"${r.anId === cur.id ? ' selected' : ''}${r.blocked && r.anId !== cur.id ? ' disabled' : ''}>${esc(r.name)}${r.blocked ? ` · ${esc(blockedText(r.blocked))}` : ''}</option>`).join('');
    const gone = here ? '' : `<option value="${esc(d.registry)}" selected>${esc(t('main.anRelGone'))}</option>`;
    const versions = here ? anVersions(here.anId) : [];
    return `<label for="fd-reg" data-help-key="anRelAnalysis">${esc(t('main.an2RelAnalysis'))} <small>${esc(t('main.an2RelAnalysisHint'))}</small></label>
    <select id="fd-reg" data-help-key="anRelAnalysis">${gone}${options}</select>
    <label for="fd-ver" data-help-key="anRelData">${esc(t('main.an2RelData'))}</label>
    <select id="fd-ver" data-help-key="anRelData"${here ? '' : ' disabled'}><option value="${here ? esc(here.key) : ''}"${cur.eid ? '' : ' selected'}>⟳ ${esc(t('main.an2RelLive'))}</option>${versions.map((v) => `<option value="${esc(v.key)}"${v.key === d.registry ? ' selected' : ''}>${esc(t('main.an2RelVersion', { n: v.version, at: stampText(v.at) }))}</option>`).join('')}</select>
    <p class="admin-hint" data-help-key="anRelData">${esc(t(cur.eid ? 'main.an2RelDataHintVersion' : 'main.an2RelDataHintLive'))}</p>`;
}
// Lo que se dice bajo las llaves cuando alguna no se usa: con cuáles busca, cuáles no se miran y el aviso de sumar sin ligar todas (se repinta solo al cambiar la casilla o «Si la llave se repite»).
function keyNotesHtml(d, design) {
    const baseReg = sourceOf(design.baseRegistry);
    const nameOf = (col) => ((baseReg ? baseReg.columns : []).find((c) => c.key === col) || {}).label || col;
    const keys = (design.base || []).filter((b) => b.key);
    const on = keys.filter((b) => d.keyOn[b.col] !== false).map((b) => nameOf(b.col));
    const off = keys.filter((b) => d.keyOn[b.col] === false).map((b) => nameOf(b.col));
    if (!off.length) return '';
    if (!on.length) return `<p class="an-keynote is-bad" role="status">${esc(t('main.an2KeyNone'))}</p>`;
    const warn = ['sum', 'avg', 'min', 'max'].includes(d.agg) ? `<p class="an-keynote is-warn" role="status">${esc(t('main.an2KeySumWarn', { agg: AGG_LABEL(d.agg), keys: off.join(', ') }))}</p>` : '';
    return `<p class="an-keynote" role="status" data-help-key="anFdKeyUse">${esc(t('main.an2KeyOnly', { keys: on.join(', ') }))} ${esc(t('main.an2KeyNoLook', { keys: off.join(', ') }))}</p>${warn}`;
}
// «Valor de qué columna»: las fichas de siempre o, de otro análisis con clasificaciones, la lista de clasificaciones (marcar una marca todas sus columnas) con «Por columna | Por clasificación» para cambiar de forma
function valuePicker(d, dataFirst, cols) {
    const chips = `<div class="an-valcols">${chipsFor('v', dataFirst.map((c) => ({ value: c.key, label: c.label, type: c.type })), (v) => d.valueCols.includes(v), 'data-fd-val')}</div>`;
    if (!hasClassGroups(d)) return `${liveBlock(d)}${chips}`;
    const byClass = !!d.byClass;
    const mode = `<div class="an-swrow an-fd-mode" role="group" aria-label="${esc(t('main.an2ModeLabel'))}" data-help-key="anFdByClass"><button type="button" class="an-vchip-btn${byClass ? '' : ' on'}" data-fd-mode="col" aria-pressed="${byClass ? 'false' : 'true'}" data-help-key="anFdByClass">${esc(t('main.an2ModeCol'))}</button><button type="button" class="an-vchip-btn${byClass ? ' on' : ''}" data-fd-mode="cls" aria-pressed="${byClass ? 'true' : 'false'}" data-help-key="anFdByClass">${esc(t('main.an2ModeCls'))}</button></div>`;
    if (!byClass) return `${mode}${liveBlock(d)}${chips}`;
    const groups = classGroups(sourceOf(d.registry));
    const rows = groups.map((g, i) => {
        const have = g.cols.filter((c) => d.valueCols.includes(c.key)).length;
        const all = have === g.cols.length;
        const dot = g.name && kit.hasClassColor(g.color) ? kit.classColor(g.color) : '#8c939c';
        const count = have && !all ? t('main.an2ClsRowPart', { k: have, n: g.cols.length }) : t(g.cols.length === 1 ? 'main.an2ClsRow1' : 'main.an2ClsRowN', { n: g.cols.length });
        return `<label class="an-clsrow${have ? ' is-on' : ''}" data-help-key="anFdByClass"><input type="checkbox" data-fd-clsrow="${i}"${all ? ' checked' : ''}${have && !all ? ' data-partial="1"' : ''} data-help-key="anFdByClass"><span class="an-clsdot" style="background:${esc(dot)}" aria-hidden="true"></span><span class="an-clsname">${esc(g.name || t('main.an2ClsNone'))}</span><small>${esc(count)}</small></label>`;
    }).join('');
    const picked = d.valueCols.map((v) => cols.find((c) => c.key === v)).filter(Boolean);
    const list = picked.length
        ? `<span class="an-live-title" data-help-key="anFdByClass">${esc(t('main.an2ClsPickedTitle', { n: picked.length }))}</span><div class="an-valcols">${picked.map((c) => `<button type="button" class="an-vchip-btn on" data-fd-valx="${esc(c.key)}" data-help-key="anFdByClass" title="${esc(t('main.an2ClsPickedRemove', { name: c.label }))}" aria-label="${esc(t('main.an2ClsPickedRemove', { name: c.label }))}"><span>${esc(c.label)}</span> <i class="bx bx-x" aria-hidden="true"></i></button>`).join('')}</div><p class="admin-hint">${esc(t('main.an2ClsPickedHint'))}</p>`
        : `<p class="admin-hint">${esc(t('main.an2ClsPickHint'))}</p>`;
    return `${mode}<div class="an-clsrows">${rows}</div>${list}`;
}
// «Clasificación de las columnas nuevas»: conservar la de origen (mismo nombre y color) o ponerles otra
function keepBlock(d) {
    if (d.editing || !isAn(d.registry)) return '';
    const names = keptNames(d);
    if (!names.length) return '';
    const keep = d.keepCls !== false;
    const quoted = names.length > 3 ? `${names.slice(0, 3).map((x) => `«${x}»`).join(', ')} +${names.length - 3}` : names.map((x) => `«${x}»`).join(', ');
    return `<p class="reg-field-label" data-help-key="anFdKeepCls">${esc(t('main.an2KeepClsTitle'))}</p>
    <div class="an-opts" role="radiogroup" aria-label="${esc(t('main.an2KeepClsTitle'))}">
        <label class="an-opt" data-help-key="anFdKeepCls"><input type="radio" name="fd-keepcls" value="keep" data-help-key="anFdKeepCls"${keep ? ' checked' : ''}><span>${esc(t('main.an2KeepClsKeep', { names: quoted }))}<small>${esc(t('main.an2KeepClsKeepHint'))}</small></span></label>
        <label class="an-opt" data-help-key="anFdKeepCls"><input type="radio" name="fd-keepcls" value="own" data-help-key="anFdKeepCls"${keep ? '' : ' checked'}><span>${esc(t('main.an2KeepClsOwn'))}<small>${esc(t('main.an2KeepClsOwnHint'))}</small></span></label>
    </div>`;
}
function formHtml(d, design) {
    const regs = offeredFiles(design, d.registry);
    const reg = sourceOf(d.registry);
    const anMode = isAn(d.registry);
    const cols = colsOf(reg);
    const valueFirst = [...cols.filter((c) => c.kind === 'value'), ...cols.filter((c) => c.kind !== 'value')];
    // las columnas llave del análisis de origen se ofrecen primero al ligar (Sitio ← Sitio nuevo) y, como valor, al final y aparte
    const keyCols = anMode ? [...cols.filter((c) => c.isKey), ...cols.filter((c) => !c.isKey)] : cols;
    const dataFirst = anMode ? valueFirst.filter((c) => !c.isKey) : valueFirst;
    const keyChips = anMode ? valueFirst.filter((c) => c.isKey) : [];
    const keyBase = (design.base || []).filter((b) => b.key);
    const baseReg = sourceOf(design.baseRegistry);
    const baseLabel = (col) => ((baseReg ? baseReg.columns : []).find((c) => c.key === col) || {}).label || col;
    const known = P.classKnown();
    const s = d.style;
    const bd = new Set(s.bd || []);
    const isPalette = (c, i) => c === i;
    // Las columnas que se pueden poner en una condición: las del archivo y las del ANÁLISIS (las columnas base: lo que ya trae el renglón que se arma). value = «f:clave» o «b:clave».
    const refOpts = (selB, selKey, skipB, skipKey) => {
        const mk = (b, key, label) => `<option value="${b ? 'b' : 'f'}:${esc(key)}"${!!selB === b && selKey === key ? ' selected' : ''}>${esc(label)}</option>`;
        const skip = (b, key) => skipKey !== undefined && skipB === b && skipKey === key;
        const fileOpts = cols.filter((x) => !skip(false, x.key)).map((x) => mk(false, x.key, x.label)).join('');
        const baseOpts = (design.base || []).filter((x) => !skip(true, x.col)).map((x) => mk(true, x.col, baseLabel(x.col))).join('');
        return `<optgroup label="${esc(t(anMode ? 'main.an2CondAnCols' : 'main.an2CondFileCols'))}">${fileOpts}</optgroup>${baseOpts ? `<optgroup label="${esc(t('main.an2CondBaseCols'))}">${baseOpts}</optgroup>` : ''}`;
    };
    // «Ligar solo las llaves que ocupas» (Daniel, 2026-12-04): cada llave del análisis lleva su casilla «Usar»; la que no se marca no cuenta para esta columna y su selector queda apagado
    const keyRow = (b) => {
        const off = d.keyOn[b.col] === false;
        const sel = `<select data-fd-key="${esc(b.col)}" data-help-key="anFdKey" aria-label="${esc(baseLabel(b.col))}"${off ? ' disabled' : ''}><option value="">${esc(t('main.an2PickCol'))}</option>${keyCols.map((c) => `<option value="${esc(c.key)}"${d.keyMap[b.col] === c.key ? ' selected' : ''}>${esc(c.label)}${anMode && c.isKey ? ` · ${esc(t('main.an2RelKeyTag'))}` : ''}</option>`).join('')}</select>`;
        return `<label class="an-kb an-kuse${off ? ' is-off' : ''}" data-help-key="anFdKeyUse"><input type="checkbox" data-fd-keyon="${esc(b.col)}" data-help-key="anFdKeyUse"${off ? '' : ' checked'} aria-label="${esc(t('main.an2KeyUse', { key: baseLabel(b.col) }))}"><span>${esc(baseLabel(b.col))}</span></label><span class="an-arrow${off ? ' is-off' : ''}">←</span><span class="an-keysel${off ? ' is-off' : ''}">${sel}${typeTag(typeOfCol(reg, d.keyMap[b.col]), ` data-fd-keyty="${esc(b.col)}"`)}</span>`;
    };
    return [`
    ${anMode ? analysisPicker(d) : `<label for="fd-reg" data-help-key="anFdFile">${esc(t('main.an2File'))}</label>
    <select id="fd-reg" data-help-key="anFdFile">${regs.map((r) => `<option value="${esc(r.key)}"${r.key === d.registry ? ' selected' : ''}>${esc(kit.regName(r))}${r.key === design.baseRegistry ? ` · ${esc(t('main.an2IsBase'))}` : ''}${stateTag(r) ? ` · ${esc(t(stateTag(r)))}` : ''}${noData(r) ? ` · ${esc(t('main.an2NoDataTag'))}` : ''}</option>`).join('')}</select>`}
    <p class="reg-field-label" data-help-key="anFdValue">${esc(t('main.an2ValueCols'))} <small>${esc(t(anMode ? 'main.an2RelValueColsHint' : 'main.an2ValueColsHint'))}</small></p>
    ${valuePicker(d, dataFirst, cols)}
    ${keyChips.length && !(d.byClass && hasClassGroups(d)) ? `<span class="an-live-title" data-help-key="anRelKeyCols">${esc(t('main.an2RelKeyCols'))}</span><div class="an-valcols">${chipsFor('v', keyChips.map((c) => ({ value: c.key, label: c.label })), (v) => d.valueCols.includes(v), 'data-fd-val')}</div>` : ''}
    ${noData(reg) ? `<p class="admin-hint">${esc(t('main.an2NoDataNotice'))}</p>` : ''}
    <p class="admin-hint an-fd-willmake" data-fd-will data-help-key="anFdWillMake" hidden></p>
    <label for="fd-label">${esc(t('main.anColLabel'))}</label><input type="text" id="fd-label" data-help-key="analisis_fdLabel" maxlength="80" autocomplete="off" value="${esc(d.label)}" placeholder="${esc(defaultLabel(d))}">
    <div data-fd-keep>${keepBlock(d)}</div>
    <div class="an-clsown"${keepActive(d) ? ' hidden' : ''}>
    <label for="fd-cls" data-help-key="anColClass">${esc(t('main.anColClass'))} <small>${esc(t('main.an2ClassHint'))}</small></label>
    <input type="text" id="fd-cls" data-help-key="anColClass" maxlength="40" autocomplete="off" list="fd-cls-list" value="${esc(d.cls)}" placeholder="${esc(t('main.anColClassNone'))}"><datalist id="fd-cls-list">${known.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>
    <div class="an-swrow">${known.length ? `<span class="an-dim">${esc(t('main.an2UsedClasses'))}</span>${known.map((x) => `<button type="button" class="an-vchip-btn" data-fd-usedcls="${esc(x)}" data-help-key="analisis_fdUsedCls">${esc(x)}</button>`).join('')}` : ''}<span class="an-swatches">${PALETTE.map((c, i) => swatch('data-fd-clscolor', i, c, d.color === i, `${t('main.anColClassColor')} ${i + 1}`)).join('')}<label class="an-sw custom${typeof d.color === 'string' ? ' on' : ''}" data-help-key="analisis_fdClsColor" data-fd-clscustomwrap${typeof d.color === 'string' ? ` style="background:${esc(d.color)}"` : ''} title="${esc(t('main.an2OtherColor'))}"><input type="color" data-fd-clscustom data-help-key="analisis_fdClsColor" value="${typeof d.color === 'string' ? esc(d.color) : '#8a3590'}" aria-label="${esc(t('main.an2OtherColor'))}"></label></span></div></div>
    `,
    `
    <p class="reg-field-label" data-help-key="anFdKey">${esc(t('main.an2KeyTitle'))} <small>${esc(t(anMode ? 'main.an2KeyHintAn' : 'main.an2KeyHint'))}</small></p>
    <div class="an-keymap">${keyBase.map(keyRow).join('')}</div>
    ${d.kept ? `<p class="an-kept">${esc(t(anMode ? 'main.an2KeyKeptAn' : 'main.an2KeyKept'))}</p>` : ''}
    <div data-fd-keynotes>${keyNotesHtml(d, design)}</div>
    <p class="reg-field-label" data-help-key="anFdConds">${esc(t('main.an2CondsTitle'))} <small>${esc(t('main.an2CondsHint'))}</small></p>
    <div class="an-conds">${d.conds.length ? d.conds.map((c, i) => `${i ? `<div class="an-conn"><span>${esc(t('main.an2Between'))}</span><button type="button" class="an-conn-btn${c.join !== 'or' ? ' on' : ''}" data-fd-join="${i}" data-v="and" data-help-key="analisis_fdJoin">${esc(t('main.an2And'))}</button><button type="button" class="an-conn-btn${c.join === 'or' ? ' on' : ''}" data-fd-join="${i}" data-v="or" data-help-key="analisis_fdJoin">${esc(t('main.an2Or'))}</button></div>` : ''}
        <div class="an-cond2"><select data-fd-ccol="${i}" data-help-key="analisis_fdCondCol" aria-label="${esc(t('main.an2CondCol'))}">${refOpts(c.b, c.col)}</select><select data-fd-cnot="${i}" data-help-key="analisis_fdCondNot" aria-label="${esc(t('main.an2IsOrNot'))}"><option value="is"${!c.vs && !c.not ? ' selected' : ''}>${esc(t('main.an2Is'))}</option><option value="not"${!c.vs && c.not ? ' selected' : ''}>${esc(t('main.an2IsNot'))}</option><option value="eqcol"${c.vs && !c.not ? ' selected' : ''}>${esc(t('main.an2IsSameCol'))}</option><option value="necol"${c.vs && c.not ? ' selected' : ''}>${esc(t('main.an2IsNotSameCol'))}</option></select>${c.vs
            ? `<select data-fd-cother="${i}" data-help-key="analisis_fdCondOther" aria-label="${esc(t('main.an2OtherCol'))}"><option value="">${esc(t('main.an2PickCol'))}</option>${refOpts(c.ob, c.other, !!c.b, c.col)}</select>`
            : `<div class="an-msh" data-fd-cval="${i}"></div>`}<button type="button" class="admin-icon-btn" data-fd-delcond="${i}" data-help-key="analisis_fdDelCond" aria-label="${esc(t('main.an2RemoveCond'))}" title="${esc(t('main.an2RemoveCond'))}"><i class="bx bx-x" aria-hidden="true"></i></button></div>`).join('') : `<p class="admin-hint">${esc(t(anMode ? 'main.an2NoCondsAn' : 'main.an2NoConds'))}</p>`}</div>
    <p><button type="button" class="btn btn-secondary btn-small" data-fd-addcond data-help-key="analisis_fdAddCond"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.an2AddCond'))}</button></p>
    <label for="fd-agg" data-help-key="anFdAgg">${esc(t(anMode ? 'main.an2AggTitleAn' : 'main.an2AggTitle'))} <small>${esc(t('main.an2AggHint'))}</small></label>
    <select id="fd-agg" data-help-key="anFdAgg">${kit.AGGS.map((a) => `<option value="${a}"${d.agg === a ? ' selected' : ''}>${esc(AGG_LABEL(a))}</option>`).join('')}</select>
    `,
    `
    <p class="reg-field-label" data-help-key="anColFormat">${esc(t('main.anColFormat'))}</p>
    <div class="an-fmtrow">${FORMAT_ALL.map((f) => `<button type="button" class="an-vchip-btn${d.fmt === f ? ' on' : ''}" data-fd-fmt="${f}" data-help-key="anColFormat">${esc(t(`main.anFmt_${f}`))}</button>`).join('')}
        <select id="fd-fmt-more" data-help-key="anColFormat" aria-label="${esc(t('main.an2OtherFormat'))}"><option value="">${esc(t('main.an2OtherFormat'))}</option>${kit.FORMATS_MORE.map(([g, ids]) => `<optgroup label="${esc(t(`main.an2FmtGroup_${g === 'Número' ? 'num' : (g === 'Fecha y hora' ? 'date' : 'other')}`))}">${ids.map((f) => `<option value="${f}"${d.fmt === f ? ' selected' : ''}>${esc(t(`main.anFmt_${f}`))}</option>`).join('')}</optgroup>`).join('')}</select></div>
    ${d.fmt === 'pers' ? `<div class="an-pers"><input type="text" id="fd-pat" data-help-key="analisis_fdPattern" maxlength="40" value="${esc(d.pat)}" placeholder="#,##0.0000" aria-label="${esc(t('main.an2CustomFormat'))}"><span class="an-dim">${esc(t('main.an2CustomFormatHint'))}</span></div>` : ''}
    <p class="reg-field-label" data-help-key="anFdLook">${esc(t('main.an2Look'))} <small>${esc(t('main.an2LookHint'))}</small></p>
    <div class="an-fxbar"><button type="button" class="an-fxb${s.b ? ' on' : ''}" data-fd-fx="b" data-help-key="anFdLook" title="${esc(t('main.an2Bold'))}"><b>N</b></button><button type="button" class="an-fxb${s.i ? ' on' : ''}" data-fd-fx="i" data-help-key="anFdLook" title="${esc(t('main.an2Italic'))}"><i>K</i></button><button type="button" class="an-fxb${s.u ? ' on' : ''}" data-fd-fx="u" data-help-key="anFdLook" title="${esc(t('main.an2Underline'))}"><u>S</u></button><button type="button" class="an-fxb${s.s ? ' on' : ''}" data-fd-fx="s" data-help-key="anFdLook" title="${esc(t('main.an2Strike'))}"><s>T</s></button></div>
    <div class="an-swrow"><span class="an-dim an-swlab">${esc(t('main.an2HeaderColor'))}</span>${swatch('data-fd-color="hc" data-v', 0, null, s.hc === undefined, t('main.an2NoColor'))}${[1, 2, 3, 4].map((i) => swatch('data-fd-color="hc" data-v', i, PALETTE[i - 1], isPalette(s.hc, i), `${t('main.an2HeaderColor')} ${i}`)).join('')}<label class="an-sw custom" title="${esc(t('main.an2OtherColor'))}"><input type="color" data-fd-custom="hc" data-help-key="anFdLook" value="${hexOf(s.hc)}" aria-label="${esc(t('main.an2OtherColor'))}"></label></div>
    <div class="an-swrow"><span class="an-dim an-swlab">${esc(t('main.an2DataShade'))}</span>${swatch('data-fd-color="dc" data-v', 0, null, s.dc === undefined, t('main.an2NoColor'))}${[1, 2, 3, 4].map((i) => swatch('data-fd-color="dc" data-v', i, PALETTE[i - 1], isPalette(s.dc, i), `${t('main.an2DataShade')} ${i}`)).join('')}<label class="an-sw custom" title="${esc(t('main.an2OtherColor'))}"><input type="color" data-fd-custom="dc" data-help-key="anFdLook" value="${hexOf(s.dc)}" aria-label="${esc(t('main.an2OtherColor'))}"></label></div>
    <div class="an-swrow"><span class="an-dim an-swlab">${esc(t('main.an2Borders'))}</span><div class="an-fxbar">${[['all', '▦'], ['t', '▔'], ['b', '▁'], ['l', '▏'], ['r', '▕']].map(([k, ch]) => `<button type="button" class="an-fxb${bd.has(k) ? ' on' : ''}" data-fd-bd="${k}" data-help-key="anFdLook" title="${esc(t(`main.an2Bd_${k}`))}">${ch}</button>`).join('')}</div></div>
    <div class="an-swrow"><span class="an-dim an-swlab">${esc(t('main.an2Line'))}</span>${['solid', 'dotted', 'dashed', 'double', 'thick'].map((l) => `<button type="button" class="an-vchip-btn${(s.line || 'solid') === l ? ' on' : ''}" data-fd-line="${l}" data-help-key="anFdLook">${esc(t(`main.an2Line_${l}`))}</button>`).join('')}</div>
    <div class="an-swrow"><span class="an-dim an-swlab">${esc(t('main.an2LineColor'))}</span>${swatch('data-fd-color="lc" data-v', 0, null, s.lc === undefined, t('main.an2NoColor'))}${[1, 2, 3, 4].map((i) => swatch('data-fd-color="lc" data-v', i, PALETTE[i - 1], isPalette(s.lc, i), `${t('main.an2LineColor')} ${i}`)).join('')}<label class="an-sw custom" title="${esc(t('main.an2OtherColor'))}"><input type="color" data-fd-custom="lc" data-help-key="anFdLook" value="${hexOf(s.lc)}" aria-label="${esc(t('main.an2OtherColor'))}"></label></div>
    `,
    `<p class="admin-hint an-fd-willmake" data-fd-will data-help-key="anFdWillMake" hidden></p>
    <p class="reg-field-label">${esc(t('main.an2Preview'))}</p><div class="an-fdprev" id="fd-prev"><span class="an-dim">…</span></div>
    <div class="an-fd-sum" id="fd-sum" data-help-key="anFdSummary"></div>`];
}

async function openFileColumn(editId, mode, opts) {
    const design = st.design;
    if (!design || !design.baseRegistry) return;
    // «＋ Agregar columna» (AnAgregarColumna.js, Daniel, 2026-12-07): al crear desde sus dos preguntas, «‹ Atrás» en la primera pestaña vuelve a ellas con lo ya elegido
    const onBack = !editId && opts && typeof opts.onBack === 'function' ? opts.onBack : null;
    const editingCol = editId ? (design.columns || []).find((c) => c.id === editId) : null;
    const anWanted = mode === 'analysis' || (!!editingCol && isAn(editingCol.registry));
    if (anWanted) {
        await P.loadRelatable(); // los análisis de donde se puede traer, con sus columnas y por qué alguno no se puede elegir
        if (!editingCol && !anSources().some((r) => !r.blocked)) { Dashboard.showToast(t('main.an2RelNone'), 'error'); if (onBack) onBack(); return; }
    }
    const d = initialState(design, editId, anWanted ? 'analysis' : '');
    // La ventana va en cuatro pestañas fijas como «Agregar nuevo análisis» (Daniel, 2026-12-04): Crear · Datos de relación · Formato · Previsualización.
    // El título y las pestañas quedan arriba y los botones abajo mientras se baja por el contenido.
    const tabBtn = (n, label, extra = '') => `<button type="button" class="an-ftab${n === 0 ? ' is-fixed is-on' : ''}" role="tab" data-fd-tab="${n}" data-help-key="analisis_fdTab${n}"><span class="an-fnm">${esc(label)}</span>${extra}</button>`;
    const html = `<h3>${esc(anWanted ? t(d.editing ? 'main.an2EditAnalysisColTitle' : 'main.an2AddAnalysisColTitle') : t(d.editing ? 'main.an2EditFileColTitle' : 'main.an2AddFileColTitle'))}</h3>
        <div class="an-ftabs an-nw-tabs" role="tablist">${tabBtn(0, t('main.anFdTabCreate'))}<span class="an-ftabs-sep"></span>${tabBtn(1, t('main.anFdTabRelation'), '<small data-fd-keyn>0</small>')}${tabBtn(2, t('main.anFdTabFormat'))}${tabBtn(3, t('main.anFdTabPreview'))}</div>
        <div id="fd-body" class="an-fd">${[0, 1, 2, 3].map((i) => `<div class="an-nw-pane" data-fd-pane="${i}"${i ? ' hidden' : ''}></div>`).join('')}</div>
        <div class="an-fd-foot"><p class="admin-error" id="fd-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-fd-back data-help-key="analisis_fdBack"${onBack ? '' : ' hidden'}>${esc(t('main.anNwBack'))}</button><button type="button" class="btn" data-fd-next data-help-key="analisis_fdNext"${d.editing ? ' hidden' : ''}>${esc(t('main.anNwNext'))}</button><button type="button" class="btn" data-an-go data-help-key="analisis_fdGo"${d.editing ? '' : ' hidden'}>${esc(d.editing ? t('main.an2Save') : t('main.anAddColumnFile'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div></div>`;
    modal(html, (overlay, close) => {
        overlay.querySelector('.exp-panel').classList.add('an-fd-panel');
        const host = overlay.querySelector('#fd-body');
        const $$ = (sel) => [...overlay.querySelectorAll(sel)];
        // el título y las pestañas quedan fijos arriba al bajar por la ventana: el «top» de las pestañas es la altura del título menos el relleno de la ventana (1.5rem), igual que en «Agregar nuevo análisis»
        const head = overlay.querySelector('.exp-panel > h3'); const strip = overlay.querySelector('.an-nw-tabs');
        if (head && strip) { const fit = () => { strip.style.top = `calc(${head.offsetHeight}px - 1.5rem)`; }; fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(head); }
        let step = 0;
        const TAB_LAST = 3;
        const err = (text) => { const el = overlay.querySelector('#fd-error'); el.textContent = text; el.hidden = !text; };
        // «Se creará 1 columna» / «Se crearán N columnas: …» (Daniel, 2026-12-03 y 2026-12-04): antes de agregar se dice cuántas columnas salen y cómo se llamará cada una (cada ficha marcada es una columna nueva); sale en «Crear» y otra vez en «Previsualización»
        const paintWill = () => {
            const cols = d.editing ? [] : pickedColumns(d);
            const text = cols.length > 6 ? t('main.an2WillMakeMany', { n: numOf(cols.length), names: cols.slice(0, 6).map((c) => `«${c.name}»`).join(', '), more: numOf(cols.length - 6) })
                : cols.length > 1 ? t('main.an2WillMake', { n: numOf(cols.length), names: cols.map((c) => `«${c.name}»`).join(', ') })
                : (cols.length === 1 ? t('main.an2WillMake1', { name: (d.label || '').trim() || defaultLabel(d) }) : '');
            $$('[data-fd-will]').forEach((el) => { el.hidden = !text; el.textContent = text; });
        };
        const numOf = (n) => Number(n).toLocaleString(kit.lang() === 'en' ? 'en-US' : 'es-MX');
        const needValue = () => !d.valueCols.length && !(d.live || []).length && d.agg !== 'count';
        // «Ligar solo las llaves que ocupas» (Daniel, 2026-12-04): cuentan solo las llaves marcadas (casilla «Usar»); falta algo si no hay ninguna marcada o a una marcada le falta su columna del archivo
        const keysOn = () => Object.keys(d.keyMap).filter((k) => d.keyOn[k] !== false);
        const needKey = () => !keysOn().length || keysOn().some((k) => !d.keyMap[k]);
        // el numerito de «Datos de relación»: cuántas llaves están ligadas; la pestaña lleva un «!» cuando falta algo
        const paintKeyN = () => { const el = overlay.querySelector('[data-fd-keyn]'); if (el) el.textContent = String(keysOn().filter((k) => d.keyMap[k]).length); };
        // al marcar o quitar columnas cambia qué clasificaciones traen: se repinta solo ese bloque (sin tocar las fichas, para no perder el foco del teclado)
        const paintKeep = () => { const box = overlay.querySelector('[data-fd-keep]'); if (box) box.innerHTML = keepBlock(d); const own = overlay.querySelector('.an-clsown'); if (own) own.hidden = keepActive(d); };
        const paintKeyNotes = () => { const box = overlay.querySelector('[data-fd-keynotes]'); if (box) box.innerHTML = keyNotesHtml(d, design); };
        // lo que cuenta la Previsualización cuando solo se ligan algunas llaves: cuántos renglones encuentran más de uno en el archivo y cuántos tienen datos distintos
        const prevNotes = (s) => {
            if (!s || !s.partial) return '';
            const lines = [];
            if (s.repeated > 0 && d.agg !== 'count') lines.push(`<p class="an-keynote">${esc(t('main.an2PrevRepeated', { n: numOf(s.repeated), max: numOf(s.maxRepeat), agg: AGG_LABEL(d.agg) }))}</p>`);
            if (s.differing > 0) lines.push(`<p class="an-keynote is-warn">${esc(t('main.an2PrevDiffers', { n: numOf(s.differing) }))}</p>`);
            return lines.join('');
        };
        // un análisis admite hasta 80 columnas de archivo: se avisa antes de pasar de ahí (el servidor no las recorta en silencio)
        const tooMany = () => { if (d.editing) return null; const n = pickedColumns(d).length || 1; const now = (design.columns || []).length; return now + n > MAX_FILE_COLUMNS ? { now, n, max: MAX_FILE_COLUMNS } : null; };
        const warn = (n, on) => { const b = overlay.querySelector(`[data-fd-tab="${n}"]`); if (b) b.classList.toggle('is-warn', !!on); };
        const syncWarns = () => { if (!needValue() && !tooMany()) warn(0, false); if (!needKey()) warn(1, false); };
        // «Resumen» de Previsualización (solo lectura): lo que se va a agregar, para confirmar antes de «Agregar columna»
        const paintSummary = () => {
            const box = overlay.querySelector('#fd-sum');
            if (!box) return;
            const reg = sourceOf(d.registry);
            const baseReg = sourceOf(design.baseRegistry);
            const baseLabel = (col) => ((baseReg ? baseReg.columns : []).find((c) => c.key === col) || {}).label || col;
            const colName = (b, key) => (b ? baseLabel(key) : labelOfCol(d.registry, key));
            const live = (d.live || []).map((id) => { const o = liveOpts(d.registry).find((x) => x.id === id) || { id }; return `⟳ ${liveName(o)}${o.today ? ` (${o.today})` : ''}`; });
            const valueNames = [...live, ...d.valueCols.map((v) => labelOfCol(d.registry, v))];
            const value = (valueNames.length > 6 ? `${valueNames.slice(0, 6).join(' · ')} · ${t('main.an2SumMore', { n: numOf(valueNames.length - 6) })}` : valueNames.join(' · ')) || t('main.anFdSumNone');
            const keys = Object.entries(d.keyMap).map(([base, file]) => (d.keyOn[base] === false ? t('main.anFdKeyNoCount', { name: baseLabel(base) }) : (file ? `${baseLabel(base)} ← ${labelOfCol(d.registry, file)}` : ''))).filter(Boolean).join(' · ') || t('main.anFdSumNone');
            const conds = d.conds.filter((c) => c.col && (c.vs ? c.other : c.values.length)).map((c, i) => `${i ? ` ${t(c.join === 'or' ? 'main.an2Or' : 'main.an2And')} ` : ''}${colName(c.b, c.col)} ${t(c.vs ? (c.not ? 'main.an2IsNotSameCol' : 'main.an2IsSameCol') : (c.not ? 'main.an2IsNot' : 'main.an2Is'))} ${c.vs ? colName(c.ob, c.other) : c.values.join(', ')}`).join('') || t('main.anFdSumNone');
            const clsText = keepActive(d) ? t('main.an2KeepClsSummary', { names: keptNames(d).join(', ') }) : d.cls.trim();
            const fmt = `${t(`main.anFmt_${d.fmt || 'general'}`)}${clsText ? ` · ${clsText}` : ''}`;
            const rows = [[t(isAn(d.registry) ? 'main.an2RelAnalysis' : 'main.an2File'), reg ? kit.regName(reg) : ''], [t('main.anFdSumValue'), value], [t('main.anFdSumKey'), keys], [t('main.anFdSumConds'), conds], [t('main.anFdSumAgg'), aggMixed(d) ? t('main.an2AggAutoMixed') : AGG_LABEL(d.agg)], [t('main.anFdSumFormat'), fmt]];
            box.innerHTML = `<p class="reg-field-label">${esc(t('main.anFdSumTitle'))} <small>${esc(t('main.anFdSumHint'))}</small></p><dl class="an-fd-sumlist">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
        };
        // las pestañas y los botones: «Atrás» / «Siguiente» y «Agregar columna» solo en la última; al editar la columna ya existe, así que «Guardar» está en todas y no hay Atrás/Siguiente
        function show(n) {
            step = n;
            $$('[data-fd-pane]').forEach((p) => { p.hidden = Number(p.dataset.fdPane) !== n; });
            $$('[data-fd-tab]').forEach((b) => { const on = Number(b.dataset.fdTab) === n; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
            const on = strip && strip.querySelector('.an-ftab.is-on'); // en una pantalla angosta la tira se desplaza de lado: la pestaña de ahora se deja a la vista
            if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, on.offsetLeft - 24);
            overlay.querySelector('[data-fd-back]').hidden = !!d.editing || (n === 0 && !onBack);
            overlay.querySelector('[data-fd-next]').hidden = !!d.editing || n === TAB_LAST;
            overlay.querySelector('[data-an-go]').hidden = !d.editing && n !== TAB_LAST;
            err('');
            if (n === TAB_LAST) paintSummary();
        }
        // no se avanza sin el valor (para pasar de «Crear») ni sin las llaves ligadas (para pasar de «Datos de relación»): se queda en la pestaña que falta y lo dice
        function guard(n) {
            if (n >= 1 && needValue()) { warn(0, true); show(0); err(t('main.anErr_COL_VALUE')); return false; }
            const over = n >= 1 ? tooMany() : null;
            if (over) { warn(0, true); show(0); err(t('main.an2TooManyCols', { now: numOf(over.now), n: numOf(over.n), max: numOf(over.max) })); return false; }
            if (n >= 2 && needKey()) { warn(1, true); show(1); err(t(keysOn().length ? 'main.anErr_COL_KEY' : 'main.an2KeyNone')); return false; }
            return true;
        }
        $$('[data-fd-tab]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.fdTab); if (n === step) return; if (n < step || guard(n)) show(n); }));
        overlay.querySelector('[data-fd-next]').addEventListener('click', () => { const n = step + 1; if (guard(n)) show(n); });
        overlay.querySelector('[data-fd-back]').addEventListener('click', () => { if (step === 0 && onBack) { close(); onBack(); } else show(step - 1); });
        const PREVIEW_MAX = 12; // lo que calcula la vista previa del servidor (el resto se agrega igual)
        const runPreview = debounce(async () => {
            const box = host.querySelector('#fd-prev');
            if (!box) return;
            const vals = d.valueCols.length ? d.valueCols : [];
            const lives = d.live || [];
            if (!vals.length && !lives.length && d.agg !== 'count') { box.innerHTML = `<span class="an-dim">${esc(t('main.an2PickValue'))}</span>`; return; }
            if (needKey()) { box.innerHTML = `<span class="an-dim">${esc(t('main.an2PickKey'))}</span>`; return; }
            try {
                // al editar, la vista previa mira la primera columna de valor, como siempre; al crear, las columnas nuevas (hasta PREVIEW_MAX)
                const entries = d.editing ? [columnFrom(d, 'preview', vals.slice(0, 1), vals.length ? [] : lives.slice(0, 1))] : entriesFor(d, 'preview');
                const res = await fetch(`${API}/${st.id}/column-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ columns: entries.slice(0, PREVIEW_MAX) }) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) { box.innerHTML = `<span class="admin-error">${esc(P.errorText(out))}</span>`; return; }
                const per = Array.isArray(out.perColumn) && out.perColumn.length ? out.perColumn : [{ label: d.label || defaultLabel(d), withValue: out.withValue, stats: out.stats }];
                const rows = (out.sample || []).slice(0, 6);
                const names = per.map((c, i) => c.label || (entries[i] && entries[i].label) || '');
                const cell = (r, i) => { const v = Array.isArray(r.values) ? r.values[i] : (i === 0 ? r.value : null); return `<td class="col-num">${esc(v === null || v === undefined ? '' : kit.fmtValue(v, d.fmt, d.pat))}</td>`; };
                const head = per.length > 1
                    ? `<p><b>${esc(t('main.an2PrevNewCols', { n: numOf(per.length) }))}</b> · ${esc(numOf(out.total))} ${esc(t('main.an2PrevRowsInAnalysis'))}</p>
                       <div class="wp-imp-table-wrap an-cov"><table class="wp-imp-table" data-help-key="anFdCovers"><thead><tr><th>${esc(t('main.an2PrevColHead'))}</th><th>${esc(t('main.an2PrevCovHead'))}</th></tr></thead><tbody>${per.map((c, i) => `<tr${c.withValue ? '' : ' class="is-none"'}><td>${esc(names[i])}</td><td class="col-num">${c.withValue ? '' : '<i class="bx bx-error-circle" aria-hidden="true"></i> '}${esc(numOf(c.withValue))} ${esc(t('main.an2PrevOf'))} ${esc(numOf(out.total))}${out.total ? ` (${esc(String(Math.round((c.withValue / out.total) * 100)))}%)` : ''}</td></tr>`).join('')}</tbody></table></div>
                       ${out.limited ? `<p class="an-keynote">${esc(t('main.an2PrevLimited', { n: numOf(per.length), total: numOf(out.requested) }))}</p>` : (entries.length > PREVIEW_MAX ? `<p class="an-keynote">${esc(t('main.an2PrevLimited', { n: numOf(PREVIEW_MAX), total: numOf(entries.length) }))}</p>` : '')}`
                    : `<p><b>${esc(numOf(per[0].withValue))}</b> ${esc(t('main.an2PrevOf'))} <b>${esc(numOf(out.total))}</b> ${esc(t('main.an2PrevWithValue'))}</p>`;
                const shownCount = Math.min(per.length, 12);
                box.innerHTML = `${head}${prevNotes(per[0].stats)}${rows.length ? `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr>${(out.columns || []).map((c) => `<th>${esc(c.label)}</th>`).join('')}${names.slice(0, shownCount).map((n) => `<th>${esc(n || d.label || defaultLabel(d))}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.base.map((v) => `<td>${esc(v)}</td>`).join('')}${names.slice(0, shownCount).map((_, i) => cell(r, i)).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`;
            } catch { box.innerHTML = ''; }
        }, 400);
        const draw = () => {
            const parts = formHtml(d, design); // un trozo por pestaña; las pestañas (los contenedores) no se tocan, solo su contenido
            host.querySelectorAll('[data-fd-pane]').forEach((pane) => { pane.innerHTML = parts[Number(pane.dataset.fdPane)] || ''; });
            host.querySelectorAll('[data-fd-cval]').forEach((el) => {
                const i = Number(el.dataset.fdCval);
                const cond = d.conds[i];
                kit.multiSelect(el, { selected: cond.values, getOptions: (q) => kit.sourceValues(cond.b ? design.baseRegistry : d.registry, cond.col, q), onChange: (arr) => { cond.values = arr; runPreview(); } });
            });
            host.querySelectorAll('[data-partial]').forEach((box) => { box.indeterminate = true; }); // una clasificación con solo algunas columnas marcadas: casilla «a medias»
            paintWill(); paintKeyN(); syncWarns();
            if (step === TAB_LAST) paintSummary();
            runPreview();
        };
        const refreshKeys = () => { const km = suggestKeyMap(design, d.registry, d.editing); d.keyMap = km.map; d.keyOn = km.on; d.kept = km.kept; };
        // de otro análisis, una columna que no es número (una llave, un texto) se trae con «El primero»; si hay números, con la suma; mientras la persona no elija otra cosa
        // de un archivo: solo cuando se ligan algunas llaves y TODO lo que se trae es texto, «Si la llave se repite» se pone solo en «El primero» (con todas las llaves sigue como siempre); si la persona marca otra vez todas las llaves, vuelve a la suma
        const syncAgg = () => {
            if (isAn(d.registry)) {
                if (!d.aggTouched) {
                    const cols = colsOf(sourceOf(d.registry));
                    const nonValue = (v) => { const c = cols.find((x) => x.key === v); return !!c && c.kind !== 'value'; };
                    d.agg = (d.editing ? d.valueCols.some(nonValue) : (d.valueCols.length > 0 && d.valueCols.every(nonValue))) ? 'first' : 'sum';
                }
            } else if (!d.aggTouched) {
                const cols = colsOf(sourceOf(d.registry));
                const partial = Object.keys(d.keyMap).some((k) => d.keyOn[k] === false);
                const textOnly = d.valueCols.length > 0 && d.valueCols.every((v) => { const c = cols.find((x) => x.key === v); return !!c && c.kind !== 'value'; });
                if (partial && textOnly) { d.agg = 'first'; d.aggAuto = true; } else if (d.aggAuto) { d.agg = 'sum'; d.aggAuto = false; }
            }
            paintKeyNotes();
        };
        host.addEventListener('change', (event) => {
            const el = event.target;
            if (el.id === 'fd-reg') {
                d.registry = el.value; refreshKeys(); d.conds = [];
                const pick = defaultPick(d.registry); d.valueCols = pick.valueCols; d.live = pick.live; d.byClass = false; d.keepCls = true;
                if (!d.editing) d.dflt = { valueCols: [...pick.valueCols], live: [...pick.live] };
                if (!d.labelTouched) d.label = '';
                syncAgg(); draw(); return;
            }
            // «Qué datos del análisis»: de hoy (En vivo) o una versión guardada del MISMO análisis; lo que ya se eligió se queda si esa versión también lo tiene
            if (el.id === 'fd-ver') {
                d.registry = el.value;
                const have = new Set(colsOf(sourceOf(d.registry)).map((c) => c.key));
                d.valueCols = d.valueCols.filter((v) => have.has(v));
                d.conds = d.conds.filter((c) => (c.b || have.has(c.col)) && (!c.vs || c.ob || have.has(c.other)));
                if (Object.values(d.keyMap).some((v) => v && !have.has(v))) refreshKeys();
                if (!d.valueCols.length) d.valueCols = defaultPick(d.registry).valueCols;
                syncAgg(); draw(); return;
            }
            // Lo marcado de entrada («la más reciente», o la primera carga) es solo una propuesta (Daniel, 2026-12-03): al marcar OTRA ficha cede su lugar —si de verdad quiere las dos, la vuelve a marcar—; si la quita, ya no se propone más.
            // Así no se crea una columna que nadie pidió (cada ficha marcada es una columna nueva).
            const settleDefault = (kind, id, checked) => {
                const dflt = d.dflt;
                if (!dflt) return false;
                d.dflt = null;
                if (!checked || dflt[kind].includes(id)) return false;
                d.valueCols = d.valueCols.filter((v) => !dflt.valueCols.includes(v));
                d.live = (d.live || []).filter((v) => !dflt.live.includes(v));
                return dflt.valueCols.length > 0 || dflt.live.length > 0;
            };
            // «Por clasificación»: la casilla de una clasificación marca (o desmarca) todas sus columnas; las columnas quedan en el orden del análisis de origen
            if (el.dataset.fdClsrow !== undefined) {
                const g = classGroups(sourceOf(d.registry))[Number(el.dataset.fdClsrow)];
                if (!g) return;
                const keys = g.cols.map((c) => c.key);
                const dflt = d.dflt; d.dflt = null; // lo que venía marcado de entrada era solo una propuesta: cede su lugar si no es de esta clasificación
                if (el.checked && dflt && !keys.some((k) => dflt.valueCols.includes(k))) { d.valueCols = d.valueCols.filter((v) => !dflt.valueCols.includes(v)); d.live = (d.live || []).filter((v) => !dflt.live.includes(v)); }
                d.valueCols = el.checked ? [...d.valueCols, ...keys.filter((k) => !d.valueCols.includes(k))] : d.valueCols.filter((v) => !keys.includes(v));
                const order = colsOf(sourceOf(d.registry)).map((c) => c.key);
                d.valueCols.sort((a, b) => order.indexOf(a) - order.indexOf(b));
                syncAgg(); draw(); return;
            }
            if (el.name === 'fd-keepcls') { d.keepCls = el.value !== 'own'; const own = overlay.querySelector('.an-clsown'); if (own) own.hidden = keepActive(d); if (step === TAB_LAST) paintSummary(); return; }
            if (el.dataset.fdLive !== undefined) { settleDefault('live', el.dataset.fdLive, el.checked); d.live = el.checked ? [...(d.live || []), el.dataset.fdLive] : (d.live || []).filter((v) => v !== el.dataset.fdLive); draw(); return; }
            if (el.dataset.fdVal !== undefined) {
                const yielded = settleDefault('valueCols', el.dataset.fdVal, el.checked);
                d.valueCols = el.checked ? [...d.valueCols, el.dataset.fdVal] : d.valueCols.filter((v) => v !== el.dataset.fdVal);
                syncAgg(); const aggSel = host.querySelector('#fd-agg'); if (aggSel) aggSel.value = d.agg;
                if (yielded) { draw(); return; } // la propuesta se desmarca: se vuelve a pintar el formulario
                if (!d.labelTouched) { const ph = host.querySelector('#fd-label'); if (ph) ph.placeholder = defaultLabel(d); }
                paintKeep(); paintWill(); syncWarns(); runPreview(); return;
            }
            // la casilla «Usar» de una llave: la que no se marca no cuenta para esta columna (se vuelve a pintar el formulario con su selector apagado)
            if (el.dataset.fdKeyon !== undefined) { d.keyOn[el.dataset.fdKeyon] = el.checked; d.kept = false; syncAgg(); draw(); return; }
            if (el.dataset.fdKey !== undefined) {
                d.keyMap[el.dataset.fdKey] = el.value; d.kept = false; paintKeyN(); syncWarns();
                host.querySelectorAll('[data-fd-keyty]').forEach((tag) => { if (tag.dataset.fdKeyty === el.dataset.fdKey) paintTypeTag(tag, typeOfCol(sourceOf(d.registry), el.value)); }); // la etiqueta del tipo sigue a la columna elegida
                runPreview(); return;
            }
            // «es» / «no es» (opciones) o «es igual a» / «no es igual a» (otra columna del mismo renglón)
            if (el.dataset.fdCnot !== undefined) { const c = d.conds[Number(el.dataset.fdCnot)]; c.not = el.value === 'not' || el.value === 'necol'; c.vs = el.value === 'eqcol' || el.value === 'necol'; if (c.vs && c.other === c.col && !!c.ob === !!c.b) c.other = ''; draw(); return; }
            if (el.dataset.fdCother !== undefined) { const c = d.conds[Number(el.dataset.fdCother)]; const p = parseRef(el.value); c.other = p.key; c.ob = p.b; runPreview(); return; }
            if (el.dataset.fdCcol !== undefined) { const c = d.conds[Number(el.dataset.fdCcol)]; const p = parseRef(el.value); c.col = p.key; c.b = p.b; c.values = []; if (c.other === c.col && !!c.ob === !!c.b) c.other = ''; draw(); return; }
            if (el.id === 'fd-agg') { d.agg = el.value; d.aggTouched = true; paintKeyNotes(); syncWarns(); runPreview(); return; }
            if (el.id === 'fd-fmt-more') { if (el.value) { d.fmt = el.value; draw(); } return; }
            if (el.dataset.fdCustom) { d.style[el.dataset.fdCustom] = el.value.toLowerCase(); draw(); return; }
            if (el.dataset.fdClscustom !== undefined) { d.color = el.value.toLowerCase(); d.colorTouched = true; draw(); } // cualquier color para la clasificación
        });
        host.addEventListener('input', (event) => {
            const el = event.target;
            if (el.id === 'fd-label') { d.label = el.value; d.labelTouched = true; paintWill(); return; }
            if (el.id === 'fd-cls') {
                d.cls = el.value; if (!d.colorTouched) d.color = el.value.trim() ? P.colorOfClass(el.value.trim(), d.editing) : null;
                host.querySelectorAll('[data-fd-clscolor]').forEach((b) => { const on = Number(b.dataset.fdClscolor) === d.color; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
                const custom = host.querySelector('[data-fd-clscustomwrap]'); // el círculo multicolor: con el color elegido cuando la clasificación usa uno propio
                if (custom) { const hex = typeof d.color === 'string'; custom.classList.toggle('on', hex); custom.style.background = hex ? d.color : ''; const picker = custom.querySelector('input'); if (picker && hex) picker.value = d.color; }
                return;
            }
            if (el.id === 'fd-pat') { d.pat = el.value; runPreview(); }
        });
        host.addEventListener('click', (event) => {
            const b = event.target.closest('button');
            if (!b) return;
            if (b.dataset.fdMode !== undefined) { d.byClass = b.dataset.fdMode === 'cls'; draw(); return; }
            if (b.dataset.fdValx !== undefined) { d.dflt = null; d.valueCols = d.valueCols.filter((v) => v !== b.dataset.fdValx); syncAgg(); draw(); return; }
            if (b.dataset.fdAddcond !== undefined) { const cols = colsOf(sourceOf(d.registry)); d.conds.push({ col: (cols.find((c) => c.kind !== 'value') || cols[0] || {}).key || '', b: false, values: [], vs: false, other: '', ob: false, not: false, join: 'and' }); draw(); return; }
            if (b.dataset.fdDelcond !== undefined) { d.conds.splice(Number(b.dataset.fdDelcond), 1); draw(); return; }
            if (b.dataset.fdJoin !== undefined) { d.conds[Number(b.dataset.fdJoin)].join = b.dataset.v; draw(); return; }
            if (b.dataset.fdFmt) { d.fmt = b.dataset.fdFmt; draw(); return; }
            if (b.dataset.fdUsedcls !== undefined) { d.cls = b.dataset.fdUsedcls; d.color = P.colorOfClass(d.cls, d.editing); d.colorTouched = false; draw(); return; }
            if (b.dataset.fdClscolor !== undefined) { d.color = Number(b.dataset.fdClscolor); d.colorTouched = true; draw(); return; }
            if (b.dataset.fdFx) { const k = b.dataset.fdFx; if (d.style[k]) delete d.style[k]; else d.style[k] = true; draw(); return; }
            if (b.dataset.fdColor) { const k = b.dataset.fdColor; const v = Number(b.dataset.v || 0); if (!v) delete d.style[k]; else d.style[k] = v; draw(); return; }
            if (b.dataset.fdBd) { const k = b.dataset.fdBd; const set = new Set(d.style.bd || []); if (set.has(k)) set.delete(k); else set.add(k); if (set.size) d.style.bd = [...set]; else delete d.style.bd; draw(); return; }
            if (b.dataset.fdLine) { if (b.dataset.fdLine === 'solid') delete d.style.line; else d.style.line = b.dataset.fdLine; draw(); }
        });
        draw();
        overlay.querySelector('[data-an-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget;
            err('');
            if (!guard(TAB_LAST)) return; // falta el valor o una llave: se va a la pestaña que falta y lo dice
            btn.disabled = true;
            try {
                const stamp = Date.now().toString(36);
                let list;
                if (d.editing) {
                    const entry = columnFrom(d, d.editing.id, d.valueCols, d.live || []);
                    list = (design.columns || []).map((c) => (c.id === d.editing.id ? entry : c));
                } else {
                    // cada columna de valor elegida (una carga concreta o «la más reciente», o una de las de una clasificación) es una columna nueva, suelta e independiente
                    const added = entriesFor(d, `f${stamp}`);
                    list = [...(design.columns || []), ...added];
                }
                // el mismo nombre lleva el mismo color: también en las columnas de Operación y Criterio (las agrega el servidor al guardar)
                const repaint = !keepActive(d) && d.cls.trim() && d.colorTouched && kit.hasClassColor(d.color);
                if (repaint) P.paintClass(d.cls.trim(), d.color);
                await P.saveColumns(list, repaint ? { paint: { cls: d.cls.trim(), color: d.color } } : {});
                close();
            } catch (e) { btn.disabled = false; err(P.errorText(e.body)); }
        });
    });
}

// ---------------------------------------------------------------------------------------------- «Columnas base»
// Qué columnas lleva el análisis, cuáles son llave y si llevan duplicados. Con lista propia las columnas salen de la lista (tres estados: fuera / columna / llave); si no, del archivo base.
// Cambiar las llaves toca a las columnas «De un archivo» que ya existen (Daniel, 2026-12-03):
//   · llave NUEVA → cada archivo consultado pregunta con qué columna suya se liga (se propone la que se llama parecido) antes de guardar;
//   · llave QUITADA → se avisa qué columnas cambian (ya no se ligan con ella) y se pide confirmar.
// Todo queda pendiente (como cualquier cambio de columnas) hasta «Actualizar».
function openBase() {
    const design = st.design;
    if (!design || !design.baseRegistry) return;
    const L = window.AnLista;
    const isList = design.baseRegistry === '@lista';
    const src = sourceOf(design.baseRegistry);
    const all = colsOf(src).filter((c) => c.kind !== 'load');
    let base = (design.base || []).map((b) => ({ ...b }));
    let dedupe = design.dedupe === 'con' ? 'con' : 'sin';
    // «De varios archivos» (AnVarios.js): se agregan o se quitan archivos de las llaves; con mi lista no se mezclan (por ahora)
    const canMulti = !isList;
    const oldFiles = (design.baseFiles || []).map((f) => f.registry);
    let va = null; let dropAck = false;
    const oldKeys = (design.base || []).filter((b) => b.key).map((b) => b.col);
    const labelOf = (key) => (all.find((c) => c.key === key) || {}).label || key;
    const html = `<h3>${esc(t('main.an2BaseTitle'))}</h3>
        <div data-bd-step="0">
            <p class="admin-hint">${esc(kit.regName(src) || '')}</p>
            <div id="bd-basebox"><p class="reg-field-label" id="bd-baselabel">${esc(t(isList ? 'main.anNwKeyTitle' : 'main.an2BaseCols'))}</p><div class="an-basecols" id="bd-cols"></div>
            <p class="admin-hint" id="bd-keyhelp">${esc(t('main.anNwKeyHelp'))}</p></div>
            ${canMulti ? '<div id="bd-va"></div>' : ''}<div id="bd-dedupe"><p class="reg-field-label">${esc(t('main.an2RowsOfKey'))}</p>
            <div class="an-opts"><label class="an-opt" data-help-key="anDedupe"><input type="radio" name="bd-dedupe" value="sin"><span><b>${esc(t('main.an2NoDup'))}</b></span></label><label class="an-opt" data-help-key="anDedupe"><input type="radio" name="bd-dedupe" value="con"><span><b>${esc(t('main.an2Dup'))}</b><small>${esc(t(isList ? 'main.anNwDupListHint' : 'main.an2DupHint'))}</small></span></label></div>
            </div><p class="an-bs-warn" id="bd-drop" role="alert" hidden></p>
            <p class="admin-error" id="bd-error" role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_baseSave">${esc(t('main.an2Save'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>
        </div>
        <div data-bd-step="1" hidden></div>`;
    modal(html, (overlay, close) => {
        const $ = (sel) => overlay.querySelector(sel);
        const err = (text) => { const el = $('#bd-error'); el.textContent = text; el.hidden = !text; };
        overlay.querySelectorAll('input[name="bd-dedupe"]').forEach((r) => { r.checked = r.value === dedupe; r.addEventListener('change', () => { dedupe = r.value; }); });
        // Con varios archivos las llaves se eligen en la tabla de llaves (AnVarios.js); estas fichas solo ponen las demás columnas del primer archivo, sin marcar llave.
        const multi = () => !!(va && va.isMulti());
        const keyCols = () => new Set(base.filter((b) => b.key).map((b) => b.col));
        // «Del sistema › Sitio Sistema» (Daniel, 2026-12-08): solo en un análisis Centralizado y para quien puede cambiarlo; se liga y se quita al momento desde su ventana (AnLigarSitio.js), no con «Guardar» de esta
        // Pieza D (2026-12-09): además de «Sitio Sistema», «Centro de costos Sistema» (mismos pasos, con la Relación de Centros de costos).
        const sysOpt = st.canCreate && st.analysis && st.analysis.area === 'centralizado' && window.AnLigarSitio ? [
            { linked: () => !!(st.analysis.design && st.analysis.design.siteSystem), open: () => window.AnLigarSitio.open({ onDone: () => paintBase() }), remove: () => window.AnLigarSitio.remove({ onDone: () => paintBase() }) },
            ...(window.AnLigarCentro ? [{ id: 'center', head: 'main.anCsHead', hint: 'main.anCsMenuHint', tip: 'main.anCsChipTip', removeText: 'main.anCsRemove', helpChip: 'analisis_csChip', helpOff: 'analisis_csOff', helpPick: 'analisis_csPick', linked: () => !!(st.analysis.design && st.analysis.design.costCenterSystem), open: () => window.AnLigarCentro.open({ onDone: () => paintBase() }), remove: () => window.AnLigarCentro.remove({ onDone: () => paintBase() }) }] : []),
        ] : null;
        const chips = L.mountChips($('#bd-cols'), {
            t, mode: () => (isList ? 'list' : (multi() ? 'cols' : 'file')), noAdd: () => multi(), // con varios archivos ya no se ofrecen más columnas aquí: se agregan con «＋ Agregar columna» (Daniel, 2026-12-09)
            getCols: () => (multi() ? all.filter((c) => !keyCols().has(c.key)) : all),
            getBase: () => (multi() ? base.filter((b) => !b.key) : base),
            onChange: (b) => { base = multi() ? window.AnVarios.withNonKeys(base, b) : b; err(''); chips.draw(); drawKeyHelp(); if (va) { va.refresh(); syncDedupe(); resetAck(); } },
            system: sysOpt,
        });
        // El bloque de fichas: con una sola fuente son las llaves y columnas (como siempre); con varios archivos las llaves salen de la tabla y aquí solo quedan las columnas que el análisis ya traía y «Del sistema › Sitio Sistema» (si no hay ninguna, el bloque no se muestra).
        function drawKeyHelp() {
            const lbl = $('#bd-baselabel'); const help = $('#bd-keyhelp'); const box = $('#bd-basebox');
            if (multi()) {
                if (lbl) lbl.textContent = t('main.anVaBaseExtras');
                if (help) help.textContent = t('main.anVaBaseExtrasHelp');
                if (box) box.hidden = !(base.some((b) => !b.key) || sysOpt);
            } else {
                if (lbl) lbl.textContent = t(isList ? 'main.anNwKeyTitle' : 'main.an2BaseCols');
                if (help) help.textContent = t('main.anNwKeyHelp');
                if (box) box.hidden = false;
            }
        }
        function paintBase() { chips.draw(); drawKeyHelp(); }
        paintBase();
        const goBtn = () => $('[data-an-go]');
        const resetAck = () => { dropAck = false; const w = $('#bd-drop'); if (w) w.hidden = true; if (goBtn()) goBtn().textContent = t('main.an2Save'); };
        const syncDedupe = () => { const box = $('#bd-dedupe'); if (box) box.hidden = !!(va && va.isMulti()); }; // con varios archivos cada llave entra una sola vez
        if (canMulti) {
            const files = [design.baseRegistry, ...oldFiles];
            const links = {};
            (design.baseFiles || []).forEach((f) => { links[f.registry] = {}; (f.keyMap || []).forEach((k) => { links[f.registry][k.base] = k.file; }); });
            va = window.AnVarios.mount($('#bd-va'), {
                t, kit, fixedPrincipal: design.baseRegistry, labelOf, errorText: P.errorText,
                getRegs: () => fileSources().filter((r) => (r.status === 'active' && !r.obsolete) || files.includes(r.key)),
                getBase: () => base,
                initial: { files, links, mode: design.baseMode, origin: design.baseOrigin !== false },
                onKeys: (keys) => { base = window.AnVarios.withKeys(base, keys); }, // las llaves salen de la tabla; las fichas de arriba solo tienen las demás columnas
                onChange: () => { err(''); chips.draw(); drawKeyHelp(); syncDedupe(); resetAck(); },
            });
            va.mid.hidden = true; // las columnas base ya están arriba, en las fichas de esta ventana
            chips.draw(); drawKeyHelp();
            syncDedupe();
        }
        const step = (n) => { overlay.querySelectorAll('[data-bd-step]').forEach((el) => { el.hidden = Number(el.dataset.bdStep) !== n; }); };
        const save = async (columns, btn) => {
            if (btn) btn.disabled = true;
            const multiExtra = !canMulti ? {} : (va.isMulti() ? { baseFiles: va.design().baseFiles, baseMode: va.design().baseMode, baseOrigin: va.design().baseOrigin } : { baseFiles: [] });
            try { await P.saveColumns(columns, { base, dedupe: canMulti && va.isMulti() ? 'sin' : dedupe, ...multiExtra }); close(); } catch (e) { if (btn) btn.disabled = false; err(P.errorText(e.body)); step(0); }
        };
        // con qué columna de OTRO archivo se propone ligar una llave: la que se llama igual o parecido
        const guessFile = (regKey, baseKey) => {
            const cols = colsOf(sourceOf(regKey));
            const bl = labelOf(baseKey);
            return (cols.find((c) => kit.fold(c.label) === kit.fold(bl)) || cols.find((c) => synKey(c.label) && synKey(c.label) === synKey(bl)) || {}).key || '';
        };
        $('[data-an-go]').addEventListener('click', (event) => {
            const btn = event.currentTarget;
            const keys = base.filter((b) => b.key).map((b) => b.col);
            if (!keys.length) { err(t('main.an2NeedKey')); return; }
            if (canMulti && va.isMulti() && va.problem()) { err(t(va.problem() === 'needLinks' ? 'main.anVaNeedLinks' : 'main.an2NeedKey')); return; }
            // quitar un archivo de las llaves: se avisa qué cambia y se pide confirmar con el mismo botón
            const removedFiles = canMulti ? oldFiles.filter((f) => !va.files.includes(f)) : [];
            if (removedFiles.length && !dropAck) {
                dropAck = true; err('');
                const w = $('#bd-drop'); w.textContent = t('main.anVaDropNote', { files: removedFiles.map((f) => kit.regName(sourceOf(f)) || f).join(', ') }); w.hidden = false;
                btn.textContent = t('main.anVaDropApply');
                return;
            }
            err('');
            const added = keys.filter((k) => !oldKeys.includes(k));
            const dropped = oldKeys.filter((k) => !keys.includes(k));
            const cols = design.columns || [];
            const sameFile = (c) => c.registry === design.baseRegistry; // las columnas del mismo archivo base se ligan solas, con la misma columna
            const partialCol = (c) => c.keysOnly === true; // «Ligar solo las llaves que ocupas»: una columna que liga solo algunas llaves no recibe llaves nuevas (siguen sin contar) y solo pierde las que se quitan
            const keepPartial = (c) => ({ ...c, keyMap: (c.keyMap || []).filter((k) => keys.includes(k.base)) });
            const external = cols.filter((c) => !sameFile(c) && !partialCol(c));
            const groups = [...new Set(external.map((c) => c.registry))];
            const hurt = dropped.length ? cols.filter((c) => (c.keyMap || []).some((k) => dropped.includes(k.base))) : [];
            if (!added.length && !dropped.length) { save(cols, btn); return; } // las llaves no cambiaron (solo columnas o duplicados): las columnas «De un archivo» quedan como están
            if (!cols.length || ((!added.length || !external.length) && !hurt.length)) {
                // nada que ligar ni que avisar: se guarda tal cual (las columnas del mismo archivo base se ajustan solas)
                const next = cols.map((c) => (partialCol(c) ? keepPartial(c) : (sameFile(c) ? { ...c, keyMap: keys.map((k) => ({ base: k, file: k })) } : { ...c, keyMap: (c.keyMap || []).filter((k) => keys.includes(k.base)) })));
                save(next, btn);
                return;
            }
            // paso 2: ligar las llaves nuevas y confirmar las que se quitan
            const picks = {};
            groups.forEach((reg) => { picks[reg] = {}; added.forEach((k) => { picks[reg][k] = guessFile(reg, k); }); });
            const regLabel = (reg) => kit.regName(sourceOf(reg)) || reg;
            const rowsHtml = groups.map((reg) => added.map((k) => {
                const fileCols = colsOf(sourceOf(reg));
                const names = external.filter((c) => c.registry === reg).map((c) => c.label).join(', ');
                return `<label class="an-bs-row"><span>${esc(t('main.anBsLinkRow', { key: labelOf(k), file: regLabel(reg) }))}<small>${esc(t('main.anBsLinkCols', { cols: names }))}</small></span><select data-bs-reg="${esc(reg)}" data-bs-key="${esc(k)}" data-help-key="analisis_baseLink"><option value="">${esc(t('main.anBsPick'))}</option>${fileCols.map((c) => `<option value="${esc(c.key)}"${picks[reg][k] === c.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>`;
            }).join('')).join('');
            const dropHtml = dropped.length && hurt.length ? `<p class="an-bs-warn" data-help-key="analisis_baseDrop">${esc(t('main.anBsDropNote', { keys: dropped.map(labelOf).join(', '), cols: hurt.map((c) => c.label).join(', ') }))}</p>` : '';
            $('[data-bd-step="1"]').innerHTML = `${added.length && groups.length ? `<p class="reg-field-label">${esc(t('main.anBsLinkTitle'))}</p><p class="admin-hint">${esc(t('main.anBsLinkNote'))}</p>${rowsHtml}` : ''}${dropHtml}
                <p class="admin-error" data-bs-error role="alert" hidden></p>
                <div class="admin-form-actions"><button type="button" class="btn" data-bs-apply>${esc(t('main.anBsApply'))}</button><button type="button" class="btn btn-secondary" data-bs-back>${esc(t('main.anNwBack'))}</button></div>`;
            step(1);
            const stepEl = $('[data-bd-step="1"]');
            const apply = stepEl.querySelector('[data-bs-apply]');
            const refresh = () => { apply.disabled = groups.some((reg) => added.some((k) => !picks[reg][k])); };
            stepEl.querySelectorAll('select[data-bs-reg]').forEach((sel) => sel.addEventListener('change', () => { picks[sel.dataset.bsReg][sel.dataset.bsKey] = sel.value; refresh(); }));
            refresh();
            stepEl.querySelector('[data-bs-back]').addEventListener('click', () => step(0));
            apply.addEventListener('click', () => {
                const next = cols.map((c) => {
                    if (partialCol(c)) return keepPartial(c);
                    if (sameFile(c)) return { ...c, keyMap: keys.map((k) => ({ base: k, file: k })) };
                    const kept = (c.keyMap || []).filter((k) => keys.includes(k.base));
                    return { ...c, keyMap: keys.map((k) => kept.find((x) => x.base === k) || { base: k, file: (picks[c.registry] || {})[k] || '' }) };
                });
                save(next, apply);
            });
        });
    });
}

P.openFileColumn = openFileColumn;
P.openBase = openBase;
})();
