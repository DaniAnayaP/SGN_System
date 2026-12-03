// ---------------------------------------------------------------------------
// «Aviso al cambiar el tipo de dato» (Daniel, 2026-12-03, «Sí a las recomendaciones»): qué análisis usan UNA columna de un registro y cómo.
// Función pura sobre los diseños ya revisados (manualAnalyses.normalizeDesign): no lee la base ni los renglones.
//
// Un análisis usa una columna de un registro de cinco maneras (de la que más cambia al tipo a la que menos):
//   · key   — es una llave de las columnas base del análisis (el archivo base).
//   · link  — con ella se liga una llave del análisis: en «De varios archivos» (baseFiles) o en «De un archivo» (keyMap de una columna).
//   · cond  — la usa una condición («Y solo los renglones donde…»), sea la columna comparada, la «otra columna» o, con b/ob, una columna base del análisis.
//   · value — es la columna de la que se toma el valor que se suma/cuenta (valueCols).
//   · desc  — es una columna base que NO es llave (descripción: solo cambia cómo se ve y se ordena).
// El tipo de dato solo vale para las columnas de llave/dato (celdas) de una tabla libre; la columna se identifica por su `sid` (la clave estable que usa el Análisis).
// ---------------------------------------------------------------------------
'use strict';

const KINDS = ['key', 'link', 'cond', 'value', 'desc'];
// Qué tanto puede cambiar el análisis si cambia el tipo: 'hi' = puede cambiar qué llaves ligan, qué renglones entran o lo que se suma; 'lo' = solo cómo se ve u ordena.
const EFFECT = { key: 'hi', link: 'hi', cond: 'hi', value: 'hi', desc: 'lo' };

const isUsable = (design) => !!(design && design.legacy !== true && design.baseRegistry && Array.isArray(design.base) && Array.isArray(design.columns));

// Los usos de la columna (registryKey, colKey) en UN diseño: [{ kind, names? }] (cada manera sale una sola vez; names = a qué parte del análisis sirve, sin repetir). Vacío si no la usa.
// labelOf(registryKey, colKey) = el nombre de una columna de un archivo (para decir con qué llave del análisis se liga); es opcional.
function usesOf(design, registryKey, colKey, labelOf = null) {
    if (!isUsable(design) || !registryKey || !colKey) return [];
    const found = new Map(); // kind -> Set(names)
    const add = (kind, name) => { if (!found.has(kind)) found.set(kind, new Set()); if (name) found.get(kind).add(name); };
    const baseLabel = (b) => b.label || (labelOf ? labelOf(design.baseRegistry, b.col) : '') || b.col; // el nombre de una columna base (el que le puso la persona a la llave, o el de su columna)
    const baseByCol = new Map(design.base.map((b) => [b.col, b]));
    const inBase = design.baseRegistry === registryKey;

    // 1) columnas base del archivo base: llave o descripción
    if (inBase) {
        const mine = baseByCol.get(colKey);
        if (mine) add(mine.key ? 'key' : 'desc', mine.key ? baseLabel(mine) : '');
    }
    // 2) «De varios archivos»: la columna con la que este archivo se liga a cada llave del análisis
    (design.baseFiles || []).forEach((f) => {
        if (f.registry !== registryKey) return;
        (f.keyMap || []).forEach((k) => { if (k.file === colKey && baseByCol.has(k.base)) add('link', baseLabel(baseByCol.get(k.base))); });
    });
    // 3) las columnas del análisis: ligas (keyMap), valor que se suma y condiciones
    design.columns.forEach((c) => {
        const own = c.registry === registryKey; // la columna saca sus datos de este archivo
        if (own) {
            (c.keyMap || []).forEach((k) => { if (k.file === colKey && baseByCol.has(k.base)) add('link', baseLabel(baseByCol.get(k.base))); });
            if ((c.valueCols || []).includes(colKey)) add('value', c.label);
        }
        (c.conds || []).forEach((cond) => {
            // la columna comparada: del archivo de la columna (b falso) o una columna base del análisis (b: true, siempre del archivo base)
            const mainHit = cond.col === colKey && (cond.b ? inBase : own);
            // «es igual a OTRA columna»: la otra también es del archivo (ob falso) o una columna base (ob: true)
            const otherHit = !!cond.other && cond.other === colKey && (cond.ob ? inBase : own);
            if (mainHit || otherHit) add('cond', c.label);
        });
    });
    return KINDS.filter((k) => found.has(k)).map((kind) => ({ kind, effect: EFFECT[kind], names: [...found.get(kind)] }));
}

// Los análisis (activos) que usan la columna: [{ id, name, uses }] en el orden de la lista. analyses = [{ id, name, design }] con el diseño ya revisado.
function findUsage(analyses, registryKey, colKey, labelOf = null) {
    const out = [];
    for (const a of analyses || []) {
        const uses = usesOf(a && a.design, registryKey, colKey, labelOf);
        if (uses.length) out.push({ id: a.id, name: a.name, uses });
    }
    return out;
}

module.exports = { KINDS, EFFECT, usesOf, findUsage };
