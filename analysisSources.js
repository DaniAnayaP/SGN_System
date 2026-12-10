'use strict';
// ---------------------------------------------------------------------------
// Análisis sin Diseño (Daniel, 2026-11-26, «constrúyelo todo de una vez»): las tablas de donde el Análisis toma sus datos.
// Cualquier registro (mensual, diario o de tabla libre) se ve igual: { columns: [{ key, label, kind }], rows: [[celdas en el orden de las columnas]] }.
//   · mensual / diario: las 6 columnas fijas (unidad, descripción de la unidad, código, descripción, categoría, UDM) y una columna por cada periodo cargado (p_AAAA_MM o p_AAAA_MM_DD).
//   · tabla libre: las columnas de datos y de valor de sus cargas vigentes (flexRegistries.buildColumns) y sus renglones (los que tienen llave y la última carga «tal cual»).
// La tabla de un registro se guarda en memoria MIENTRAS NO CAMBIEN SUS DATOS (firma = lo que cambia cuando se carga, se anula o se vuelve a considerar una carga, o se cambia el nombre o la clasificación de una columna):
// leerla de nuevo son ~2 s por cada 140 mil renglones (y mientras se lee el servidor no atiende a nadie). Se lee sola al arrancar y se vuelve a leer sola, por tandas, cuando cambia (refreshCached), así abrir un análisis casi siempre es instantáneo.
// ---------------------------------------------------------------------------
const db = require('./db');
const manual = require('./manualRegistries');
const flex = require('./flexRegistries');
const flexExcel = require('./flexExcel');
const FlexTypes = require('./public/FlexTypes.js'); // «Tipo de dato» de cada columna (Daniel, 2026-12-03, pieza 3): el Análisis lee una columna con el tipo que se le puso en el registro

const DIMS = manual.DIMS;
const CACHE_MAX = 10;
const CACHE_CELLS = 16000000; // ≈ 460 MB: una tabla de 140 mil renglones × 15 columnas ocupa ≈ 58 MB
const CACHE_IDLE_MS = 12 * 3600 * 1000; // una tabla que nadie abre en 12 horas se suelta
const REFRESH_EVERY_MS = 45000;
const WARM_AFTER_MS = 20000;
const cache = new Map();
const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

const periodColKey = (period) => `p_${String(period).replace(/-/g, '_')}`;
const periodOfColKey = (key) => { const m = /^p_(\d{4})_(\d{2})(?:_(\d{2}))?$/.exec(String(key || '')); return m ? `${m[1]}-${m[2]}${m[3] ? `-${m[3]}` : ''}` : null; };
const isFlex = (registry) => registry && registry.kind === 'tabla';
const periodOfValueName = manual.periodOfValueName; // «ene-25», «Existencias 25/nov/2026» → su periodo (ver manualRegistries.js)

// Los tipos de dato que la persona le puso a las columnas del registro (en el ⋮ de Registros Información): [[nombre de la columna, tipo]]. Cambiar uno cambia cómo se LEE la columna, así que la tabla se arma de nuevo.
function typeSignature(clientId, isTest, registry) {
    const saved = db.getRegistryFormat(clientId, isTest, registry.key);
    if (!saved || !saved.format) return [];
    const cols = flexExcel.mergeFormat(saved.format).columns || {};
    return Object.keys(cols).sort().filter((k) => cols[k] && cols[k].type).map((k) => [k, cols[k].type]);
}
// Lo que cambia cuando cambian los datos del registro (cargas vigentes y sus periodos) o el tipo de dato de sus columnas.
function signatureOf(clientId, isTest, registry) {
    if (isFlex(registry)) return JSON.stringify([db.flexVigenteLoads(clientId, isTest, registry.key).map((l) => [l.id, l.stamp, JSON.stringify(l.config)]), typeSignature(clientId, isTest, registry)]);
    const last = db.registryLastLoad(clientId, isTest, registry.key);
    return JSON.stringify([last ? last.id : 0, db.registrySignature(clientId, isTest ? 1 : 0, registry.key), db.registryPeriods(clientId, isTest, registry.key)]);
}

// ---- columnas (barato: no lee renglones) ----------------------------------------------------------------------------------------------------------------------
function periodicColumns(clientId, isTest, registry, lang) {
    const labels = manual.exportDimHeaders(lang);
    const dims = DIMS.map((d, i) => ({ key: d, label: labels[i], kind: 'dim' }));
    const periods = db.registryPeriods(clientId, isTest, registry.key);
    return [...dims, ...periods.map((p) => ({ key: periodColKey(p), label: manual.periodLabel(p, lang), kind: 'value', period: p }))];
}
function flexColumns(clientId, isTest, registry, lang) {
    const loads = db.flexVigenteLoads(clientId, isTest, registry.key);
    const built = flex.buildColumns(loads, { tz: 0, lang });
    const saved = db.getRegistryFormat(clientId, isTest, registry.key);
    const types = flexExcel.typesOf(built.columns, saved && saved.format); // el tipo de cada columna (null = Automático)
    return { loads, built, types, columns: built.columns.map((c, i) => { const period = c.kind === 'value' && !c.liveId ? periodOfValueName(c.name) : null; return ({ key: c.sid, label: c.label, name: c.name, kind: c.kind === 'value' ? 'value' : (c.kind === 'carga' ? 'load' : 'text'), group: c.group, cls: c.cls || '', ...(c.liveId ? { liveId: c.liveId, at: c.at, loadId: c.loadId } : {}), ...(period ? { period } : {}), ...(c.kind === 'cell' && types[i] ? { type: types[i] } : {}) }); }) };
}
function describe(clientId, isTest, registry, lang = 'es') {
    return isFlex(registry) ? flexColumns(clientId, isTest, registry, lang).columns : periodicColumns(clientId, isTest, registry, lang);
}

// ---- renglones ----------------------------------------------------------------------------------------------------------------------------------------------
function loadPeriodic(clientId, isTest, registry, lang) {
    const columns = periodicColumns(clientId, isTest, registry, lang);
    const periods = columns.filter((c) => c.period).map((c) => c.period);
    const map = periods.length ? db.registrySources(clientId, isTest, registry.key, periods, {}) : new Map();
    const rows = [];
    for (const entry of map.values()) {
        rows.push([...DIMS.map((d) => entry.dims[d] || ''), ...periods.map((p) => (entry.values[p] === undefined ? null : entry.values[p]))]);
    }
    return { columns, rows, truncated: map.size > rows.length };
}
// La lectura de una tabla libre, por tandas de 5,000 renglones: cada `yield` es un lugar donde se puede ceder el turno a los demás usuarios (loadFlexAsync); loadFlex la corre de corrido.
function* flexSteps(clientId, isTest, registry, lang, batchSize = 5000) {
    const { loads, built, columns, types } = flexColumns(clientId, isTest, registry, lang);
    const cols = built.columns;
    // con un tipo de dato guardado, cada celda de llave o de dato se lee con el tipo de su columna (lo que no se puede leer se queda como venía): llaves, condiciones, sumas, filtros y orden ven lo mismo que Registros Información
    const readers = cols.map((c, i) => (c.kind === 'cell' && types[i] ? FlexTypes.reader(types[i]) : null));
    // las capturas a mano no traen columnas: sin una carga de Excel vigente que las defina no hay tabla que leer (igual que la pantalla de Registros)
    const rolesAll = loads.filter((l) => l.config && l.config.mode === 'roles');
    const rolesLoads = rolesAll.some((l) => !l.config.manual) ? rolesAll : [];
    const asisLoads = loads.filter((l) => l.config && l.config.mode === 'asis');
    const scopeAsis = asisLoads.slice(-1);
    const rows = [];
    let truncated = false;
    const loadIds = rolesLoads.map((l) => l.id);
    if (loadIds.length) {
        let afterId = 0;
        outer: for (;;) {
            const batch = db.flexListRows(clientId, isTest, registry.key, loadIds, { afterId, limit: batchSize });
            if (!batch.length) break;
            afterId = batch[batch.length - 1].id;
            const vals = db.flexValuesFor(batch.map((x) => x.id), loadIds);
            for (const r of batch) {
                const mine = vals.get(r.id);
                rows.push(cols.map((c, ci) => {
                    if (c.kind === 'cell') { const v = r.cells[c.srcKey.slice(2)]; if (v === undefined || v === '') return null; return readers[ci] ? readers[ci](v) : v; }
                    if (c.kind === 'value') { const v = mine && mine.get(c.srcKey); return v === undefined ? null : v; }
                    return null;
                }));
            }
            yield; // una tanda lista: aquí se puede dejar atender a los demás
        }
    }
    const colByName = new Map();
    cols.forEach((c, i) => { if (c.kind === 'cell') colByName.set(c.srcKey.slice(2), i); });
    const cargaIdx = cols.findIndex((c) => c.kind === 'carga');
    for (const load of scopeAsis) {
        const block = db.flexBlock(load.id);
        if (!block) continue;
        const label = built.labels.get(load.id);
        const map = block.columns.map((name) => colByName.get(flex.foldName(name)));
        for (const row of block.rows) {
            const cells = new Array(cols.length).fill(null);
            map.forEach((ci, k) => { if (ci !== undefined) { const v = row[k] === undefined ? null : row[k]; cells[ci] = readers[ci] && v !== null ? readers[ci](v) : v; } });
            if (cargaIdx >= 0) cells[cargaIdx] = label;
            rows.push(cells);
        }
    }
    return { columns, rows, truncated };
}
function loadFlex(clientId, isTest, registry, lang) {
    const it = flexSteps(clientId, isTest, registry, lang);
    let step = it.next();
    while (!step.done) step = it.next();
    return step.value;
}
async function loadFlexAsync(clientId, isTest, registry, lang) {
    const it = flexSteps(clientId, isTest, registry, lang, 1500); // tandas más chicas: cada una detiene al servidor menos tiempo
    let step = it.next();
    while (!step.done) { await nextTurn(); step = it.next(); }
    return step.value;
}
// La tabla completa del registro, en memoria mientras no cambien sus datos.
const cacheId = (clientId, isTest, registry, lang) => `${clientId}|${isTest ? 1 : 0}|${registry.key}|${lang}`;
// Guarda la tabla (la más reciente al final) y suelta las más viejas si pasan de CACHE_MAX o del presupuesto de celdas.
function remember(id, signature, table, args, used = Date.now()) {
    cache.delete(id);
    cache.set(id, { signature, used, table, cells: table.rows.length * Math.max(1, table.columns.length), args });
    let cells = 0;
    cache.forEach((e) => { cells += e.cells; });
    while (cache.size > 1 && (cache.size > CACHE_MAX || cells > CACHE_CELLS)) { const [oldId, old] = cache.entries().next().value; cells -= old.cells; cache.delete(oldId); }
}
function loadTable(clientId, isTest, registry, lang = 'es') {
    const id = cacheId(clientId, isTest, registry, lang);
    const signature = signatureOf(clientId, isTest, registry);
    const hit = cache.get(id);
    if (hit && hit.signature === signature) { hit.used = Date.now(); cache.delete(id); cache.set(id, hit); return hit.table; }
    const table = isFlex(registry) ? loadFlex(clientId, isTest, registry, lang) : loadPeriodic(clientId, isTest, registry, lang);
    remember(id, signature, table, { clientId, isTest, registry: { key: registry.key, kind: registry.kind }, lang });
    return table;
}
function clearCache() { cache.clear(); }
// Las tablas que ya están en memoria y cuyos datos cambiaron se leen de nuevo AQUÍ, sin que nadie las pida (por tandas, dejando atender a los demás); las que nadie abre en 12 horas se sueltan.
let refreshing = false;
async function refreshCached() {
    if (refreshing) return 0;
    refreshing = true;
    let n = 0;
    try {
        for (const [id, e] of [...cache]) {
            if (Date.now() - e.used > CACHE_IDLE_MS) { cache.delete(id); continue; }
            const { clientId, isTest, registry, lang } = e.args;
            let signature;
            try { signature = signatureOf(clientId, isTest, registry); } catch { cache.delete(id); continue; }
            if (signature === e.signature) continue;
            try {
                const table = isFlex(registry) ? await loadFlexAsync(clientId, isTest, registry, lang) : loadPeriodic(clientId, isTest, registry, lang);
                remember(id, signature, table, e.args, e.used); // si cambió otra vez mientras se leía, la siguiente vuelta la corrige
                n += 1;
            } catch (err) { cache.delete(id); console.error(`[análisis] No se pudo actualizar la tabla de ${registry.key}:`, err && err.message); }
            await nextTurn();
        }
    } finally { refreshing = false; }
    return n;
}
// Al arrancar: las tablas de los registros que usan los análisis se leen solas (en español, que es lo normal; la otra lengua se guarda la primera vez que se abre).
async function warmUp() {
    let n = 0;
    const memo = new Map();
    for (const row of db.listAnalysisDesigns()) {
        const d = row.design;
        if (!d || !d.baseRegistry || !Array.isArray(d.columns)) continue;
        const lane = `${row.clientId}|${row.isTest ? 1 : 0}`;
        if (!memo.has(lane)) memo.set(lane, db.listRegistryDefs(row.clientId, row.isTest));
        for (const key of new Set([d.baseRegistry, ...(Array.isArray(d.baseFiles) ? d.baseFiles.map((f) => f && f.registry).filter(Boolean) : []), ...d.columns.map((c) => c && c.registry).filter(Boolean)])) {
            if (String(key).startsWith('@')) continue; // la lista propia (@lista, ver analysisList.js) y otro análisis (@an:…, ver analysisLinks.js) no son registros: no se leen de la base
            const def = memo.get(lane).find((x) => x.key === key);
            const registry = { key, kind: def ? def.kind : 'month' };
            const id = cacheId(row.clientId, row.isTest, registry, 'es');
            if (cache.has(id)) continue;
            try {
                const table = isFlex(registry) ? await loadFlexAsync(row.clientId, row.isTest, registry, 'es') : loadPeriodic(row.clientId, row.isTest, registry, 'es');
                remember(id, signatureOf(row.clientId, row.isTest, registry), table, { clientId: row.clientId, isTest: row.isTest, registry, lang: 'es' });
                n += 1;
            } catch (err) { console.error(`[análisis] No se pudo leer de antemano la tabla de ${key}:`, err && err.message); }
            await nextTurn();
        }
    }
    return n;
}
// Arranca el trabajo de fondo: leer de antemano y mantener al día las tablas (los temporizadores no mantienen vivo el proceso).
function startBackground() {
    setTimeout(() => { warmUp().then((n) => { if (n) console.log(`[análisis] Se leyeron de antemano ${n} tablas de registros.`); }).catch((err) => console.error('[análisis] Lectura de antemano:', err && err.message)); }, WARM_AFTER_MS).unref();
    setInterval(() => { refreshCached().catch((err) => console.error('[análisis] Actualizar tablas:', err && err.message)); }, REFRESH_EVERY_MS).unref();
}

// Los valores distintos de una columna (para elegirlos en una condición): { values: [texto], complete }.
const compareText = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
function distinctValues(table, colKey, { limit = 500, query = '' } = {}) {
    const idx = table.columns.findIndex((c) => c.key === colKey);
    if (idx < 0) return null;
    const q = manual.fold(query);
    const seen = new Set();
    for (const row of table.rows) {
        const v = row[idx];
        if (v === null || v === undefined || v === '') continue;
        const text = typeof v === 'string' ? v : String(v);
        if (q && !manual.fold(text).includes(q)) continue;
        seen.add(text);
        if (seen.size > limit * 4) break;
    }
    const all = [...seen].sort(compareText);
    return { values: all.slice(0, limit), complete: all.length <= limit && seen.size <= limit * 4 };
}

// ---- «La más reciente» (Daniel, 2026-11-26) ----
// Lo que se puede pedir como «la más reciente» de un registro: en una tabla libre, cada familia de columnas con día y hora (Exist, Costo…) con la columna que hoy es la más nueva; en un registro mensual o diario, el último periodo.
// [{ id, name?, today }]: el id se guarda en la columna del análisis; `today` es la columna que hoy resuelve.
function liveOptions(clientId, isTest, registry, lang = 'es') {
    const cols = describe(clientId, isTest, registry, lang);
    const out = [];
    if (isFlex(registry)) {
        const best = new Map();
        cols.forEach((c) => {
            if (!c.liveId) return;
            const cur = best.get(c.liveId);
            if (!cur || (c.at || '') > (cur.at || '') || ((c.at || '') === (cur.at || '') && (c.loadId || 0) > (cur.loadId || 0))) best.set(c.liveId, c);
        });
        best.forEach((c, id) => out.push({ id, name: c.name, today: c.label }));
        // las columnas de nombre fijo que dicen un mes o un día («ene-25»): «la más reciente» es la de la fecha más nueva
        const periodic = cols.filter((c) => c.period);
        if (periodic.length) { const last = periodic.reduce((a, c) => (c.period > a.period ? c : a)); out.push({ id: 'last', today: last.label }); }
    } else {
        const periodic = cols.filter((c) => c.period);
        if (periodic.length) { const last = periodic.reduce((a, c) => (c.period > a.period ? c : a)); out.push({ id: 'last', today: last.label }); }
    }
    return out;
}
// Si se cambia el nombre de una familia de columnas (Columnas del registro), los análisis que la pedían «la más reciente» siguen pidiéndola con el nombre nuevo.
// Los análisis (ids) que piden «la más reciente» de alguna de estas columnas de un registro libre (liveIds = ['v:<nombre>', …]): sirve para avisar antes de cambiarles el nombre.
function liveUsers(clientId, isTest, registryKey, liveIds) {
    const wanted = new Set(liveIds || []);
    const out = new Set();
    for (const row of db.listAnalysisDesigns()) {
        if (row.clientId !== clientId || row.isTest !== !!isTest) continue;
        const d = row.design;
        if (!d || !Array.isArray(d.columns)) continue;
        if (d.columns.some((c) => c && c.registry === registryKey && Array.isArray(c.live) && c.live.some((x) => wanted.has(x)))) out.add(row.id);
    }
    return out;
}
function renameLive(clientId, isTest, registryKey, oldId, newId) {
    if (!oldId || !newId || oldId === newId) return 0;
    let n = 0;
    for (const row of db.listAnalysisDesigns()) {
        if (row.clientId !== clientId || row.isTest !== !!isTest) continue;
        const d = row.design;
        if (!d || !Array.isArray(d.columns)) continue;
        let changed = false;
        d.columns.forEach((c) => { if (c && c.registry === registryKey && Array.isArray(c.live) && c.live.includes(oldId)) { c.live = [...new Set(c.live.map((x) => (x === oldId ? newId : x)))]; changed = true; } });
        if (changed) { db.setAnalysisDesignRaw(row.id, d); n += 1; }
    }
    return n;
}

// ---- Claves estables (Daniel, 2026-11-26) ----
// Las columnas de una tabla libre se llamaban c0, c1… (por su posición): una carga con una columna nueva de llave o de dato recorría las de valor y un análisis leía OTRA columna sin avisar.
// Ahora cada una tiene una clave que sale de su identidad (flexRegistries.stableColumnId). Esto convierte las claves viejas de un diseño según las posiciones de HOY (no se puede saber más); si ya están convertidas no hace nada.
const LEGACY_KEY = /^c\d+$/;
function legacyMapFor(clientId, isTest, regKey, memo) {
    if (memo.has(regKey)) return memo.get(regKey);
    let map = null;
    if (!memo.has('\u0000defs')) memo.set('\u0000defs', db.listRegistryDefs(clientId, isTest));
    if (memo.get('\u0000defs').some((d) => d.key === regKey && d.kind === 'tabla')) {
        const built = flex.buildColumns(db.flexVigenteLoads(clientId, isTest, regKey), { tz: 0, lang: 'es' });
        map = new Map(built.columns.map((c) => [c.key, c.sid]));
    }
    memo.set(regKey, map);
    return map;
}
// Cambia el diseño que recibe (si trae claves viejas) y dice si cambió.
function upgradeDesign(clientId, isTest, design, memo = new Map()) {
    if (!design || !Array.isArray(design.columns) || !design.baseRegistry) return false;
    let changed = false;
    const conv = (reg, key) => {
        if (!LEGACY_KEY.test(String(key))) return key;
        const map = legacyMapFor(clientId, isTest, reg, memo);
        const to = map && map.get(key);
        if (to && to !== key) { changed = true; return to; }
        return key;
    };
    (Array.isArray(design.base) ? design.base : []).forEach((b) => { if (b) b.col = conv(design.baseRegistry, b.col); });
    design.columns.forEach((c) => {
        if (!c) return;
        if (Array.isArray(c.valueCols)) c.valueCols = c.valueCols.map((k) => conv(c.registry, k));
        if (Array.isArray(c.keyMap)) c.keyMap.forEach((k) => { if (k) { k.base = conv(design.baseRegistry, k.base); k.file = conv(c.registry, k.file); } });
        if (Array.isArray(c.conds)) c.conds.forEach((x) => { if (x) { x.col = conv(x.b ? design.baseRegistry : c.registry, x.col); if (x.other) x.other = conv(x.ob ? design.baseRegistry : c.registry, x.other); } });
    });
    return changed;
}
// Convierte (y guarda) el análisis que se acaba de leer.
function upgradeAnalysis(analysis, clientId, isTest) {
    if (analysis && upgradeDesign(clientId, isTest, analysis.design)) db.setAnalysisDesignRaw(analysis.id, analysis.design);
    return analysis;
}
// Al arrancar: convierte todos los análisis que todavía traen claves viejas.
function upgradeStoredKeys() {
    let n = 0;
    for (const row of db.listAnalysisDesigns()) {
        if (upgradeDesign(row.clientId, row.isTest, row.design)) { db.setAnalysisDesignRaw(row.id, row.design); n += 1; }
    }
    if (n) console.log(`[análisis] Claves de columna estables: se convirtieron ${n} análisis.`);
    return n;
}

module.exports = { signature: signatureOf, periodOfValueName, liveOptions, renameLive, liveUsers, refreshCached, warmUp, startBackground, upgradeDesign, upgradeAnalysis, upgradeStoredKeys, DIMS, periodColKey, periodOfColKey, isFlex, describe, loadTable, clearCache, distinctValues };
