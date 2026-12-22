'use strict';
// ---------------------------------------------------------------------------
// Análisis sin Diseño (Daniel, 2026-11-26): el motor puro (sin base de datos) que arma la versión de un análisis.
// Un análisis tiene un ARCHIVO BASE (un registro) y COLUMNAS BASE (columnas de ese archivo; las marcadas «llave» identifican cada renglón). Con «sin duplicados» cada combinación de llaves sale una sola vez; con «con duplicados» sale cada renglón.
// Cada COLUMNA que se trae de un archivo dice: de qué archivo, qué columna(s) de valor, con qué llave se liga (cada columna base llave ← una columna del archivo), qué condiciones deben cumplir los renglones del archivo
// (ninguna, una o más; cada una dice «columna es alguna de estas opciones» y se une a la anterior con «y» o con «o», de izquierda a derecha) y cómo juntar los valores si la llave se repite (suma, promedio, mínimo, máximo, conteo o el primero).
// tables = { claveDelRegistro: { columns: [{ key, label }], rows: [[celdas]] } } (ver analysisSources.js).
// ---------------------------------------------------------------------------
const MAX_ROWS = 300000;
const AGGS2 = ['sum', 'avg', 'min', 'max', 'count', 'first'];
const DIM_KEYS = ['unidad', 'unidadNombre', 'codigo', 'descripcion', 'categoria', 'udm'];
const round6 = (n) => Math.round(n * 1e6) / 1e6;

const ASCII_ONLY = /^[\x00-\x7f]*$/;
// La forma en que se comparan llaves y valores de condiciones: sin acentos, mayúsculas ni espacios de los lados (100013 y «100013 » son lo mismo).
const norm = (v) => {
    if (v === null || v === undefined) return '';
    const t = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v);
    if (ASCII_ONLY.test(t)) return t.trim().toLowerCase(); // sin acentos que quitar: el mismo resultado, mucho más rápido
    return t.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
};
const parseNum = (v) => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const s = String(v).trim().replace(/[$,\s%]/g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};
const cellOf = (v) => (v === null || v === undefined ? '' : v);

// Las columnas del archivo, por clave → posición.
const indexOf = (table) => new Map(table.columns.map((c, i) => [c.key, i]));

// «La más reciente» (Daniel, 2026-11-26): una columna de valor puede pedir, en vez de una columna concreta, la más nueva de la tabla de HOY.
//   · tabla libre: liveId «v:<nombre>» = la columna de ese nombre de la carga más reciente (por su día y hora; si empatan, la última que se cargó);
//   · registro mensual o diario: «last» = el último periodo.
function resolveLiveIdx(columns, liveId) {
    let best = -1;
    if (liveId === 'last') {
        columns.forEach((c, i) => { if (c.kind === 'value' && c.period && (best < 0 || c.period > columns[best].period)) best = i; });
        return best;
    }
    columns.forEach((c, i) => {
        if (c.liveId !== liveId) return;
        if (best < 0) { best = i; return; }
        const a = c.at || ''; const b = columns[best].at || '';
        if (a > b || (a === b && (c.loadId || 0) > (columns[best].loadId || 0))) best = i;
    });
    return best;
}
// Las posiciones de las columnas de valor de una columna del análisis: las que eligió (por clave) y las «más recientes» de hoy.
function valueIndexes(col, table, idx) {
    const out = (col.valueCols || []).map((k) => idx.get(k)).filter((i) => i !== undefined);
    (col.live || []).forEach((id) => { const i = resolveLiveIdx(table.columns, id); if (i >= 0 && !out.includes(i)) out.push(i); });
    return out;
}
// Para armar muchas columnas sobre un registro grande sin repetir el mismo trabajo (un análisis de 36 columnas sobre 140 mil renglones tardaba 16 s y dejaba la página «pasmada»):
// lo que depende solo de la TABLA se calcula una vez y lo comparten todas las columnas: a qué grupo de llave pertenece cada renglón y qué renglones cumplen unas condiciones.
const tableMemo = new WeakMap(); // table.rows → { len, groups, masks } (se va con la tabla cuando ya no se usa)
function memoOf(table) {
    let m = tableMemo.get(table.rows);
    if (!m || m.len !== table.rows.length) { m = { len: table.rows.length, groups: new Map(), masks: new Map() }; tableMemo.set(table.rows, m); }
    return m;
}
// Cada renglón de la tabla → el número de su grupo de llave (los renglones con la misma llave comparten número).
function groupsOf(table, keyIdx) {
    const m = memoOf(table);
    const sig = keyIdx.join(',');
    let g = m.groups.get(sig);
    if (g) return g;
    if (m.groups.size >= 8) m.groups.clear();
    const rows = table.rows;
    const gid = new Int32Array(rows.length);
    const map = new Map();
    for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        let tk = norm(r[keyIdx[0]]);
        for (let k = 1; k < keyIdx.length; k += 1) tk += '\u0001' + norm(r[keyIdx[k]]);
        let id = map.get(tk);
        if (id === undefined) { id = map.size; map.set(tk, id); }
        gid[i] = id;
    }
    g = { gid, map, count: map.size };
    m.groups.set(sig, g);
    return g;
}
// Qué renglones de la tabla cumplen las condiciones (1 = cumple). conds = [{ i: posición de la columna, set: opciones ya normalizadas, or: se une a la anterior con «o», not: «no es» (cumple lo que NO está en las opciones),
//   o: posición de OTRA columna (≥ 0) = la condición es «igual a esa columna» (mismo renglón, sin importar mayúsculas, acentos ni espacios; dos celdas vacías cuentan como iguales); not = «no es igual a» }].
function maskOf(table, conds) {
    const m = memoOf(table);
    const sig = JSON.stringify(conds.map((c) => [c.i, c.o, c.or, !!c.not, [...c.set].sort()]));
    let mask = m.masks.get(sig);
    if (mask) return mask;
    if (m.masks.size >= 40) m.masks.clear();
    const rows = table.rows;
    mask = new Uint8Array(rows.length);
    const seen = conds.map(() => new Map()); // valor de la celda → ¿está en las opciones? (una vez por valor distinto)
    for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];
        let ok = true;
        for (let n = 0; n < conds.length; n += 1) {
            const c = conds[n];
            const raw = r[c.i];
            let hit;
            if (c.o >= 0) { hit = norm(raw) === norm(r[c.o]); if (c.not) hit = !hit; } // contra otra columna: depende de las dos celdas, no se guarda por valor
            else {
                hit = seen[n].get(raw);
                if (hit === undefined) { hit = c.set.has(norm(raw)); if (c.not) hit = !hit; seen[n].set(raw, hit); }
            }
            ok = n === 0 ? hit : (c.or ? ok || hit : ok && hit);
        }
        mask[i] = ok ? 1 : 0;
    }
    m.masks.set(sig, mask);
    return mask;
}

// Los renglones del archivo de cada grupo de llave, juntos: order = posiciones de los renglones del archivo ordenadas por grupo; los del grupo k van de start[k] a start[k + 1].
function rowsByGroup(g) {
    if (g.order) return g;
    const n = g.gid.length;
    const start = new Int32Array(g.count + 1);
    for (let i = 0; i < n; i += 1) start[g.gid[i] + 1] += 1;
    for (let k = 0; k < g.count; k += 1) start[k + 1] += start[k];
    const fill = start.slice(0, g.count);
    const order = new Int32Array(n);
    for (let i = 0; i < n; i += 1) { order[fill[g.gid[i]]] = i; fill[g.gid[i]] += 1; }
    g.order = order; g.start = start;
    return g;
}
// Las condiciones que miran al renglón del análisis (Daniel, 2026-12-01: «sumar.si.conjunto» entre los dos archivos): el valor de cada renglón del análisis se arma con los renglones de SU grupo de llave que cumplen
// todo (de izquierda a derecha, «y» / «o»), donde cada condición puede ser:
//   · solo del archivo (columna del archivo contra opciones u otra columna del archivo): ya viene resuelta por renglón del archivo (maskOf);
//   · solo del análisis (columna del análisis contra opciones u otra columna del análisis): vale igual para todos los renglones del archivo de ese renglón del análisis;
//   · de las dos (columna del archivo contra columna del análisis): se compara con lo que vale en ESE renglón del análisis.
// conds = [{ i, o, lb, ob, set, or, not }]: i y o son posiciones en el archivo, o en rows[].vals si lb / ob. Devuelve un valor (o null) por renglón del análisis.
function pairValues(conds, table, valueIdx, agg, g, at, rows) {
    const src = table.rows;
    rowsByGroup(g);
    const { order, start } = g;
    const hasRight = (c) => c.o >= 0;
    const rightBase = (c) => hasRight(c) && c.ob;
    const fileOnly = conds.map((c) => !c.lb && !rightBase(c));
    const baseOnly = conds.map((c) => c.lb && (!hasRight(c) || rightBase(c)));
    const fileHits = conds.map((c, n) => (fileOnly[n] ? maskOf(table, [{ i: c.i, o: c.o, set: c.set, or: false, not: c.not }]) : null));
    const bhit = new Uint8Array(conds.length);
    const bnorm = new Array(conds.length);
    const out = new Array(rows.length);
    for (let r = 0; r < rows.length; r += 1) {
        const id = at[r];
        if (id < 0) { out[r] = null; continue; }
        const vals = rows[r].vals;
        for (let n = 0; n < conds.length; n += 1) {
            const c = conds[n];
            if (fileOnly[n]) continue;
            if (baseOnly[n]) { const a = norm(vals[c.i]); let hit = hasRight(c) ? a === norm(vals[c.o]) : c.set.has(a); if (c.not) hit = !hit; bhit[n] = hit ? 1 : 0; }
            else bnorm[n] = norm(c.lb ? vals[c.i] : vals[c.o]); // el lado del análisis de una condición que compara archivo contra análisis
        }
        let cnt = 0; let nn = 0; let sum = 0; let min = Infinity; let max = -Infinity; let firstV;
        for (let p = start[id]; p < start[id + 1]; p += 1) {
            const i = order[p];
            const row = src[i];
            let ok = true;
            for (let n = 0; n < conds.length; n += 1) {
                const c = conds[n];
                let hit;
                if (fileOnly[n]) hit = fileHits[n][i] === 1;
                else if (baseOnly[n]) hit = bhit[n] === 1;
                else { hit = norm(row[c.lb ? c.o : c.i]) === bnorm[n]; if (c.not) hit = !hit; }
                ok = n === 0 ? hit : (c.or ? ok || hit : ok && hit);
            }
            if (!ok) continue;
            cnt += 1;
            if (agg === 'count') continue;
            for (let k = 0; k < valueIdx.length; k += 1) {
                const raw = row[valueIdx[k]];
                if (agg === 'first') { if (firstV === undefined && raw !== null && raw !== undefined && raw !== '') firstV = raw; continue; }
                const x = parseNum(raw);
                if (x === null) continue;
                nn += 1; sum += x;
                if (x < min) min = x;
                if (x > max) max = x;
            }
        }
        if (!cnt) out[r] = null;
        else if (agg === 'count') out[r] = cnt;
        else if (agg === 'first') out[r] = firstV === undefined ? null : firstV;
        else if (!nn) out[r] = null;
        else if (agg === 'sum') out[r] = round6(sum);
        else if (agg === 'avg') out[r] = round6(sum / nn);
        else out[r] = agg === 'min' ? min : max;
    }
    return out;
}

// Los valores de UNA columna nueva, uno por renglón del análisis. rows = [{ tuple }] con la llave de cada renglón (ya normalizada); keyBase = las columnas base llave, en orden.
// ctx (opcional) = { base: new Map() }: lo que se reutiliza entre las columnas de una misma versión. Devuelve { values } o { error, field }.
function columnValues(col, tables, baseRegistry, keyBase, rows, ctx) {
    const table = tables[col.registry];
    if (!table) return { error: 'COL_REGISTRY', field: col.id };
    const idx = indexOf(table);
    // «Ligar solo las llaves que ocupas» (Daniel, 2026-12-04): con keysOnly la columna busca SOLO con las llaves de su keyMap y las demás no cuentan
    // (la descripción del Maestro con solo el código, sin el sitio); sin keysOnly busca con todas las llaves, como siempre. pos = qué llaves del análisis (en orden) se usan.
    const keysOnly = col.keysOnly === true;
    const keyIdx = [];
    const pos = [];
    for (let n = 0; n < keyBase.length; n += 1) {
        const b = keyBase[n];
        const mapped = (col.keyMap || []).find((k) => k.base === b.col);
        if (keysOnly && !mapped) continue;
        const fileCol = mapped ? mapped.file : (col.registry === baseRegistry ? b.col : null);
        if (!fileCol || !idx.has(fileCol)) return { error: 'COL_KEY', field: col.id };
        keyIdx.push(idx.get(fileCol));
        pos.push(n);
    }
    if (keysOnly && !keyIdx.length) return { error: 'COL_KEY', field: col.id };
    const partial = pos.length < keyBase.length;
    const valueIdx = valueIndexes(col, table, idx);
    if (!valueIdx.length && col.agg !== 'count') return { error: 'COL_VALUE', field: col.id };
    // Cada condición mira una columna del ARCHIVO (b ausente) o una columna del ANÁLISIS, la del renglón que se está armando (b: true); y la compara con opciones (values) o con otra columna (other, y ob: true si esa es del análisis).
    // baseKeys = las columnas base del análisis, en el orden de rows[].vals.
    const baseKeys = (ctx && ctx.baseKeys) || [];
    const conds = [];
    let withBase = false;
    for (const c of col.conds || []) {
        const L = c.b ? baseKeys.indexOf(c.col) : (idx.has(c.col) ? idx.get(c.col) : -1);
        if (L < 0) return { error: c.b ? 'COL_COND_BASE' : 'COL_COND', field: col.id };
        let R = -1;
        if (c.other) { R = c.ob ? baseKeys.indexOf(c.other) : (idx.has(c.other) ? idx.get(c.other) : -1); if (R < 0) return { error: c.ob ? 'COL_COND_BASE' : 'COL_COND', field: col.id }; }
        if (c.b || (c.other && c.ob)) withBase = true;
        conds.push({ i: L, o: R, lb: c.b === true, ob: !!c.other && c.ob === true, set: new Set((c.values || []).map(norm)), or: c.join === 'or', not: c.not === true });
    }
    const agg = AGGS2.includes(col.agg) ? col.agg : 'sum';
    const g = groupsOf(table, keyIdx);
    // a qué grupo de la tabla corresponde cada renglón del análisis (una vez por tabla, llave y llaves usadas, no por columna)
    // con solo algunas llaves, el renglón se busca con la llave armada solo con ellas; si todas vienen vacías no se busca (un código vacío no empata con los renglones vacíos del archivo)
    const posSig = partial ? pos.join(',') : '*';
    let perGroup = ctx ? ctx.base.get(g) : null;
    let at = perGroup ? perGroup.get(posSig) : null;
    if (!at) {
        at = new Int32Array(rows.length);
        if (!partial) {
            for (let i = 0; i < rows.length; i += 1) { const id = g.map.get(rows[i].tuple); at[i] = id === undefined ? -1 : id; }
        } else {
            for (let i = 0; i < rows.length; i += 1) {
                const parts = rows[i].tuple.split('\u0001');
                let tk = parts[pos[0]];
                let empty = tk === '';
                for (let k = 1; k < pos.length; k += 1) { const part = parts[pos[k]]; tk += '\u0001' + part; if (part !== '') empty = false; }
                const id = empty ? undefined : g.map.get(tk);
                at[i] = id === undefined ? -1 : id;
            }
        }
        if (ctx) { if (!perGroup) { perGroup = new Map(); ctx.base.set(g, perGroup); } perGroup.set(posSig, at); }
    }
    if (withBase) return { values: pairValues(conds, table, valueIdx, agg, g, at, rows), stats: null }; // alguna condición mira al renglón del análisis: se revisa renglón por renglón del análisis
    const mask = conds.length ? maskOf(table, conds) : null;
    const src = table.rows;
    const gid = g.gid;
    const cnt = new Int32Array(g.count); // renglones del archivo que cumplen, por grupo
    const n = agg === 'count' || agg === 'first' ? null : new Int32Array(g.count); // valores numéricos, por grupo
    const sum = n ? new Float64Array(g.count) : null;
    const min = agg === 'min' ? new Float64Array(g.count).fill(Infinity) : null;
    const max = agg === 'max' ? new Float64Array(g.count).fill(-Infinity) : null;
    const first = agg === 'first' ? new Array(g.count) : null;
    // con solo algunas llaves y «El primero» de UNA columna: qué grupos tienen más de una versión del dato (para avisarlo en la Previsualización)
    const diffs = first && partial && valueIdx.length === 1 ? new Uint8Array(g.count) : null;
    for (let i = 0; i < src.length; i += 1) {
        if (mask !== null && mask[i] === 0) continue;
        const id = gid[i];
        cnt[id] += 1;
        if (agg === 'count') continue;
        const r = src[i];
        for (let k = 0; k < valueIdx.length; k += 1) {
            const raw = r[valueIdx[k]];
            if (first) {
                const has = raw !== null && raw !== undefined && raw !== '';
                if (first[id] === undefined) { if (has) first[id] = raw; } else if (diffs && has && norm(raw) !== norm(first[id])) diffs[id] = 1;
                continue;
            }
            const x = parseNum(raw);
            if (x === null) continue;
            n[id] += 1; sum[id] += x;
            if (min && x < min[id]) min[id] = x;
            if (max && x > max[id]) max[id] = x;
        }
    }
    const values = new Array(rows.length);
    // lo que la Previsualización cuenta: cuántos renglones del análisis no encuentran nada en el archivo, cuántos encuentran más de un renglón (y hasta cuántos) y, con «El primero» y solo algunas llaves, en cuántos hay datos distintos
    const stats = { partial, noMatch: 0, repeated: 0, maxRepeat: 0, differing: 0 };
    for (let i = 0; i < rows.length; i += 1) {
        const id = at[i];
        if (id < 0 || cnt[id] === 0) { values[i] = null; stats.noMatch += 1; continue; }
        if (cnt[id] > 1) { stats.repeated += 1; if (cnt[id] > stats.maxRepeat) stats.maxRepeat = cnt[id]; if (diffs && diffs[id]) stats.differing += 1; }
        if (agg === 'count') values[i] = cnt[id];
        else if (agg === 'first') values[i] = first[id] === undefined ? null : first[id];
        else if (!n[id]) values[i] = null;
        else if (agg === 'sum') values[i] = round6(sum[id]);
        else if (agg === 'avg') values[i] = round6(sum[id] / n[id]);
        else values[i] = agg === 'min' ? min[id] : max[id];
    }
    return { values, stats };
}

// «De varios archivos» (Daniel, 2026-12-03): los renglones del análisis salen de la unión (o de la intersección) de las llaves de varios archivos. Cada archivo extra trae la columna suya que se liga a cada columna llave del principal (keyMap);
// las columnas base que no son llave se toman del primer archivo de la lista que tenga esa llave y traiga esa columna (se busca la del mismo nombre); si ninguno la trae queda vacía.
// Devuelve { files: [{ key, table, keyIdx, colIdx }], firsts: [Map llave → primer renglón], order: [llaves en orden] } o { error, field }.
function multiBase(design, tables, base, keyBase) {
    const baseTable = tables[design.baseRegistry];
    const idx = indexOf(baseTable);
    const files = [{ key: design.baseRegistry, table: baseTable, keyIdx: keyBase.map((b) => idx.get(b.col)), colIdx: base.map((b) => idx.get(b.col)) }];
    for (const f of design.baseFiles || []) {
        const table = tables[f.registry];
        if (!table) return { error: 'BASEFILE_MISSING', field: 'baseFiles' };
        const fidx = indexOf(table);
        const keyIdx = [];
        for (const b of keyBase) {
            const m = (f.keyMap || []).find((k) => k.base === b.col);
            if (!m || !fidx.has(m.file)) return { error: 'BASEFILE_KEY', field: 'baseFiles' };
            keyIdx.push(fidx.get(m.file));
        }
        const byLabel = new Map();
        table.columns.forEach((c, i) => { const l = norm(c.label); if (l && !byLabel.has(l)) byLabel.set(l, i); });
        const colIdx = base.map((b) => { if (b.key) return keyIdx[keyBase.indexOf(b)]; const l = norm(baseTable.columns[idx.get(b.col)].label); return byLabel.has(l) ? byLabel.get(l) : -1; });
        files.push({ key: f.registry, table, keyIdx, colIdx });
    }
    const firsts = files.map((f) => {
        const m = new Map();
        for (const r of f.table.rows) {
            const tuple = f.keyIdx.map((i) => norm(r[i]));
            if (tuple.every((t) => t === '')) continue;
            const tk = tuple.join('\u0001');
            if (!m.has(tk)) m.set(tk, r);
        }
        return m;
    });
    const order = [];
    const seen = new Set();
    firsts.forEach((m) => { for (const tk of m.keys()) if (!seen.has(tk)) { seen.add(tk); order.push(tk); } });
    return { files, firsts, order };
}
// Cuántas llaves tiene cada archivo, en cuántos archivos está cada llave y cuántas entran con cada modo (para la ventana de alta).
function multiCounts(design, tables) {
    const baseTable = tables[design.baseRegistry];
    if (!baseTable) return { error: 'BASE_MISSING', field: 'baseRegistry' };
    const idx = indexOf(baseTable);
    const base = (design.base || []).filter((b) => idx.has(b.col));
    const keyBase = base.filter((b) => b.key);
    if (!keyBase.length) return { error: 'BASE_KEY', field: 'base' };
    const m = multiBase(design, tables, base, keyBase);
    if (m.error) return m;
    const dist = new Array(m.files.length + 1).fill(0); // dist[n] = llaves que están en exactamente n archivos
    for (const tk of m.order) { let n = 0; m.firsts.forEach((f) => { if (f.has(tk)) n += 1; }); dist[n] += 1; }
    return { files: m.files.map((f, i) => ({ key: f.key, rows: f.table.rows.length, keys: m.firsts[i].size })), dist: dist.slice(1), union: m.order.length, inter: dist[m.files.length] };
}

// Arma la versión: { columns, rows, truncated } (el mismo formato que usan la pantalla y las columnas agregadas) o { error, field }.
// maxRows: cuántos renglones se arman como máximo (por omisión MAX_ROWS, que es lo que cabe en una versión guardada); En vivo y la descarga piden Infinity.
// stats (opcional) = una lista a la que se agrega, por cada columna de archivo, lo que contó columnValues (la Previsualización de «Agregar columna» la usa).
// siteResolver (opcional, de siteRelations.buildResolver): con él la columna «Sitio Sistema» (design.siteSystem) sale con el código del sitio del SISTEMA (HAESP) de cada renglón: el del archivo si ya es un código del sistema ('direct'),
// el de la Relación de Sitios si es una abreviatura (GAE → HAESP, 'relation') o vacío si no se reconoce ('none'). El texto de la celda es solo el código; de dónde salió viaja aparte, en `via` de cada renglón (nunca en el texto).
// centerResolver (opcional, de costCenterRelations.buildResolver; Daniel, 2026-12-09, pieza D): lo mismo para «Centro de costos Sistema» (design.costCenterSystem): el código del centro del SISTEMA (HAESPCDI) de cada renglón y, aparte, `cvia`.
function buildExtractionV2(design, tables, { maxRows = MAX_ROWS, stats = null, siteResolver = null, centerResolver = null } = {}) {
    const baseTable = tables[design.baseRegistry];
    if (!baseTable) return { error: 'BASE_MISSING', field: 'baseRegistry' };
    const idx = indexOf(baseTable);
    const base = (design.base || []).filter((b) => idx.has(b.col));
    const keyBase = base.filter((b) => b.key);
    if (!keyBase.length) return { error: 'BASE_KEY', field: 'base' };
    const rows = [];
    const seen = new Set();
    let truncated = false;
    const multi = (design.baseFiles || []).length > 0;
    const siteCols = design.siteSystem && design.siteSystem.cols ? design.siteSystem.cols : null;
    // sin Relación (revisar un diseño, repuntar columnas) el código del archivo se toma tal cual; el servidor siempre manda la del cliente
    const resolveSite = siteResolver ? siteResolver.resolve : (raw) => { const key = String(raw === null || raw === undefined ? '' : raw).replace(/\s+/g, ' ').trim().toUpperCase(); return key ? { key, site: key, via: 'direct' } : { key: '', site: '', via: 'none' }; };
    const siteOf = (raw) => { const r = resolveSite(raw); return { value: r.site || null, via: r.via }; };
    const siteIdxOf = (registry, table) => { const col = siteCols && siteCols[registry]; const at = col && table ? indexOf(table).get(col) : undefined; return at === undefined ? -1 : at; };
    // «Centro de costos Sistema»: igual que el sitio, con la Relación de Centros de costos
    const centerCols = design.costCenterSystem && design.costCenterSystem.cols ? design.costCenterSystem.cols : null;
    const resolveCenter = centerResolver ? centerResolver.resolve : (raw) => { const key = String(raw === null || raw === undefined ? '' : raw).replace(/\s+/g, ' ').trim().toUpperCase(); return key ? { key, center: key, via: 'direct' } : { key: '', center: '', via: 'none' }; };
    const centerOf = (raw) => { const r = resolveCenter(raw); return { value: r.center || null, via: r.via }; };
    const centerIdxOf = (registry, table) => { const col = centerCols && centerCols[registry]; const at = col && table ? indexOf(table).get(col) : undefined; return at === undefined ? -1 : at; };
    if (multi) {
        // varios archivos: unión (todas las llaves de cualquier archivo) o intersección (solo las que están en todos); el primer archivo que tenga la llave pone sus columnas
        const m = multiBase(design, tables, base, keyBase);
        if (m.error) return m;
        const names = m.files.map((f) => f.table.name || f.key);
        const siteAtFile = siteCols ? m.files.map((f) => siteIdxOf(f.key, f.table)) : [];
        const centerAtFile = centerCols ? m.files.map((f) => centerIdxOf(f.key, f.table)) : [];
        const inter = design.baseMode === 'intersect';
        for (const tk of m.order) {
            const have = [];
            m.firsts.forEach((f, i) => { if (f.has(tk)) have.push(i); });
            if (inter && have.length !== m.files.length) continue;
            if (rows.length >= maxRows) { truncated = true; break; }
            const vals = base.map((b, n) => {
                for (const i of have) { const ci = m.files[i].colIdx[n]; if (ci < 0) continue; const v = m.firsts[i].get(tk)[ci]; if (v !== null && v !== undefined && v !== '') return v; }
                return '';
            });
            if (design.baseOrigin !== false) vals.push(have.map((i) => names[i]).join(' · '));
            let via = '';
            if (siteCols) { // el sitio lo trae el primer archivo (de los que tienen esta llave) que lo tiene escrito en su columna
                let raw = '';
                for (const i of have) { const at = siteAtFile[i]; if (at < 0) continue; const v = m.firsts[i].get(tk)[at]; if (v !== null && v !== undefined && String(v).trim() !== '') { raw = v; break; } }
                const s = siteOf(raw); vals.push(s.value); via = s.via;
            }
            let cvia = '';
            if (centerCols) { // el centro de costos, igual: el primer archivo (de los que tienen esta llave) que lo tiene escrito
                let raw = '';
                for (const i of have) { const at = centerAtFile[i]; if (at < 0) continue; const v = m.firsts[i].get(tk)[at]; if (v !== null && v !== undefined && String(v).trim() !== '') { raw = v; break; } }
                const c = centerOf(raw); vals.push(c.value); cvia = c.via;
            }
            rows.push({ vals, tuple: tk, via, cvia });
        }
    } else {
        const siteAt = siteCols ? siteIdxOf(design.baseRegistry, baseTable) : -1;
        const centerAt = centerCols ? centerIdxOf(design.baseRegistry, baseTable) : -1;
        for (const r of baseTable.rows) {
            const tuple = keyBase.map((b) => norm(r[idx.get(b.col)]));
            if (tuple.every((t) => t === '')) continue;
            const tk = tuple.join('\u0001');
            if (design.dedupe !== 'con') { if (seen.has(tk)) continue; seen.add(tk); }
            if (rows.length >= maxRows) { truncated = true; break; }
            const vals = base.map((b) => cellOf(r[idx.get(b.col)]));
            let via = '';
            if (siteCols) { const s = siteOf(siteAt >= 0 ? r[siteAt] : ''); vals.push(s.value); via = s.via; }
            let cvia = '';
            if (centerCols) { const c = centerOf(centerAt >= 0 ? r[centerAt] : ''); vals.push(c.value); cvia = c.via; }
            rows.push({ vals, tuple: tk, via, cvia });
        }
    }
    const columns = base.map((b) => ({ key: `ref_${b.col}`, group: 'reference', ...(DIM_KEYS.includes(b.col) && !b.label ? { dim: b.col } : {}), label: b.label || baseTable.columns[idx.get(b.col)].label, isKey: true === b.key, srcCol: b.col })); // b.label = el nombre que la persona le puso a la llave (De varios archivos)
    if (multi && design.baseOrigin !== false) columns.push({ key: 'ref_@origen', group: 'reference', label: 'Archivo de origen', isKey: false, srcCol: '@origen', origin: true }); // dice en cuáles archivos está cada llave (la pantalla lo traduce)
    if (siteCols) columns.push({ key: 'ref_@sitio', group: 'reference', label: 'Sitio Sistema', isKey: false, srcCol: '@sitio', siteSystem: true }); // el sitio del sistema de cada renglón (solo lectura; la pantalla traduce su nombre)
    if (centerCols) columns.push({ key: 'ref_@centro', group: 'reference', label: 'Centro de costos Sistema', isKey: false, srcCol: '@centro', costCenterSystem: true }); // el centro de costos del sistema de cada renglón (solo lectura; va después del sitio)
    const extra = [];
    const ctx = { base: new Map(), baseKeys: base.map((b) => b.col) }; // lo que comparten las columnas de esta versión (y qué columna base es cada una de rows[].vals)
    for (const col of design.columns || []) {
        const out = columnValues(col, tables, design.baseRegistry, keyBase, rows, ctx);
        if (out.error) return out;
        if (stats) stats.push(out.stats || null);
        const table = tables[col.registry];
        const vIdx = valueIndexes(col, table, indexOf(table));
        const def = { key: `c_${col.id}`, group: 'consulted', id: col.id, label: col.label, registry: col.registry, agg: col.agg, valueCols: vIdx.map((i) => table.columns[i].key) };
        // la columna que hoy es «la más reciente» (se ve al pasar el cursor por el encabezado; el encabezado en sí no cambia)
        if ((col.live || []).length) { def.live = col.live; def.liveTitle = (col.live || []).map((id) => resolveLiveIdx(table.columns, id)).filter((i) => i >= 0).map((i) => table.columns[i].label).join(' · '); }
        columns.push(def);
        extra.push(out.values);
    }
    const data = rows.map((row, i) => { const out = [...row.vals, ...extra.map((vals) => vals[i])]; if (row.via) out.via = row.via; if (row.cvia) out.cvia = row.cvia; return out; }); // via / cvia: de dónde salió el sitio y el centro de costos del renglón (no son parte de las celdas)
    return { columns, rows: data, truncated };
}

// Una vista previa de la llave de la base: cuántos renglones salen sin duplicados y cuántos con duplicados.
function baseCounts(baseTable, base) {
    const idx = indexOf(baseTable);
    const keyBase = (base || []).filter((b) => b.key && idx.has(b.col));
    if (!keyBase.length) return { distinct: 0, total: 0 };
    const seen = new Set();
    let total = 0;
    for (const r of baseTable.rows) {
        const tuple = keyBase.map((b) => norm(r[idx.get(b.col)]));
        if (tuple.every((t) => t === '')) continue;
        total += 1;
        seen.add(tuple.join('\u0001'));
    }
    return { distinct: seen.size, total };
}

module.exports = { MAX_ROWS, AGGS2, norm, parseNum, buildExtractionV2, baseCounts, multiCounts, columnValues, resolveLiveIdx };
