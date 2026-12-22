// Análisis Registros Manuales — columnas AGREGADAS en el Archivo (Daniel, 2026-11-26): se agregan sobre el archivo ya extraído y no vienen de ningún registro.
// Pieza 1: «Operación paso a paso». Cada columna agregada es { id, kind: 'op', name, cls, color, decimals, steps } y vive en el diseño del análisis (design.added), así que se repite sola en cada versión y se
// RECALCULA con los datos de esa versión (los datos de la versión no cambian; lo agregado se calcula al leerla). Las piezas siguientes (criterio, fórmula, captura) agregan sus propios «kind».
//
// Pieza 2, «Criterio»: { id, kind: 'criterion', name, cls, color, decimals, rules: [{ conds: [{ col, op, value, value2 }], join: 'and' | 'or', result }], otherwise } — las reglas se revisan de arriba abajo y gana la primera que
// se cumple; si ninguna, vale «otherwise» (o queda vacía). Un resultado es un texto, un número, el valor de otra columna o vacío. Operadores: lt, lte, gt, gte, between, eq, neq, contains, empty, notEmpty.
// Una celda vacía no cumple ninguna comparación (solo «está vacío» y «es distinto de»).
//
// Pieza «Varias columnas (bloque)» (Daniel, 2026-11-27, «Sí a las recomendadas»): { id, kind: 'block', name, cls, color, decimals, fn, blocks: [{ from, to }] } — una función sobre un grupo de columnas del archivo, como un rango de Excel
// (F2:AM2): fn = blank (cuántas están vacías), filled (cuántas tienen dato), zero (cuántas valen cero), sum, avg, min, max. El bloque se guarda por sus DOS PUNTAS (from, to): lo que quede entre ellas, en el orden del archivo, entra solo.
// Las columnas de referencia y las de comentarios no cuentan. Varios bloques se suman como en Excel (F2:H2; AK2).
// «Fórmulas por filas» (2026-11-28): una columna de bloque también puede ser una LISTA de piezas { pieces: [{ type: 'fn' | 'col' | 'num', … }], ops: ['add' | 'sub' | 'mul' | 'div', …] }, hechas de arriba hacia abajo (ver piecesOf).
// «Criterio» suma una REGLA DE BLOQUE: { scan: { from, to, dir: 'asc' | 'desc', cond: { op, value, value2 } }, result } que recorre las columnas del bloque (de izquierda a derecha o al revés) y se queda con la primera donde se cumple
// la condición; su resultado puede ser { name: true } (el nombre de esa columna), { found: true } (su valor), un texto, un número, el valor de otra columna o vacío. Y la condición nueva blankZero («vacío o 0»).
//
// Los pasos de «Operación» se aplican de arriba abajo sobre un acumulador: el primero toma una columna o un valor; los demás hacen una operación con otra columna o con un valor (o sobre el acumulador solo).
//   con argumento (columna o valor): add, sub, mul, div, pow, min, max, logbase (base), round (decimales)
//   sin argumento:                   sqrt, ln, log10, exp, abs
// Una celda vacía o que no es número en cualquier columna usada deja el resultado vacío; dividir entre cero, un logaritmo de un número que no es positivo o una raíz negativa también (no se inventa nada).

const AnOpRules = require('./public/AnOpRules.js'); // «Paso a paso con condiciones»: el árbol de pasos + reglas (el mismo de la pantalla)
const BlockFormula = require('./public/BlockFormula.js'); // los meses por nombre (monthOfLabel, monthText): los mismos de la pantalla
const MAX_ADDED = 40;
const MAX_STEPS = 20;
const MAX_NAME = 80;
const MAX_CLASS = 40;
const CLASS_COLORS = 6;
// El color de una clasificación (Daniel, 2026-11-26, «Sí, agrégalo»): un número de la paleta (0 a 5) o cualquier color #rrggbb que la persona elija; lo demás no se guarda (null).
function normalizeClassColor(v) {
    if (Number.isInteger(v) && v >= 0 && v < CLASS_COLORS) return v;
    return /^#[0-9a-fA-F]{6}$/.test(String(v === undefined || v === null ? '' : v)) ? String(v).toLowerCase() : null;
}
const COLUMN_KEY = /^(ref_[A-Za-z]+|c_[A-Za-z0-9_]+|a_[A-Za-z0-9_]+)$/;
const WITH_ARG = new Set(['add', 'sub', 'mul', 'div', 'pow', 'min', 'max', 'logbase', 'round']);
const NO_ARG = new Set(['sqrt', 'ln', 'log10', 'exp', 'abs']);
const VALUE_ONLY = new Set(['logbase', 'round']); // la base y los decimales son un valor, no una columna
const MAX_RULES = 20;
const MAX_CONDS = 5;
const MAX_TEXT = 80;
const COND_OPS = new Set(['lt', 'lte', 'gt', 'gte', 'between', 'notBetween', 'eq', 'neq', 'contains', 'empty', 'notEmpty', 'blankZero']); // notBetween = «está fuera de» (Daniel, 2026-12-09)
const BLOCK_FNS = new Set(['blank', 'filled', 'zero', 'meet', 'sum', 'avg', 'min', 'max', 'median', 'mode', 'months', 'pcMes', 'pcCol', 'pcVal']); // 'months' = cuántos meses (columnas) hay desde su primer consumo hasta el final del bloque
// «Cuántas cumplen…» necesita su condición; la suma, el promedio, el menor y el mayor la aceptan opcional («solo las que…»); el resto no la lleva (Daniel, 2026-11-27)
const BLOCK_COND_FNS = new Set(['meet', 'sum', 'avg', 'min', 'max']);
// Fórmulas ESPECÍFICAS de SGN del «primer consumo» (Daniel, 2026-12-08): el primer mes con valor mayor que 0 sobre las celdas COMPLETAS del bloque. pcMes = el mes («mar-26», texto), pcCol = el nombre de la columna (texto), pcVal = el valor de ese mes (número).
// No llevan «solo desde su primer consumo» ni condición.
const FIRST_FNS = new Set(['pcMes', 'pcCol', 'pcVal']);
// Las que pueden quedar VACÍAS (las de contar siempre dan un número): llevan la condición opcional «si queda vacío» (ifEmpty): un número, un texto o el número de otra columna.
const BLOCK_EMPTY_FNS = new Set(['sum', 'avg', 'min', 'max', 'median', 'mode', 'pcMes', 'pcCol', 'pcVal']);
const MAX_ALT_TEXT = 60;
const BLOCK_COND_OPS = new Set(['eq', 'neq', 'lt', 'lte', 'gt', 'gte']);
const MAX_BLOCKS = 10;
const NUMERIC_COND_OPS = new Set(['lt', 'lte', 'gt', 'gte']);

const round6 = (n) => Math.round(n * 1e6) / 1e6;
const cleanText = (value, max) => String(value == null ? '' : value).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// ---- revisar lo que manda la pantalla --------------------------------------------------------------------------------------------------------------------
function normalizeArg(raw, valueOnly) {
    if (!raw || typeof raw !== 'object') return null;
    if (!valueOnly && typeof raw.col === 'string' && COLUMN_KEY.test(raw.col)) return { col: raw.col };
    const n = typeof raw.value === 'number' ? raw.value : Number(String(raw.value == null ? '' : raw.value).replace(',', '.'));
    if (raw.value !== null && raw.value !== undefined && String(raw.value).trim() !== '' && Number.isFinite(n) && Math.abs(n) <= 1e12) return { value: n };
    return null;
}
function normalizeSteps(raw) {
    if (!Array.isArray(raw) || !raw.length || raw.length > MAX_STEPS) return null;
    const steps = [];
    for (let i = 0; i < raw.length; i += 1) {
        const s = raw[i];
        if (!s || typeof s !== 'object') return null;
        if (i === 0) {
            if (s.op !== 'start') return null;
            const arg = normalizeArg(s.arg, false);
            if (!arg) return null;
            steps.push({ op: 'start', arg });
            continue;
        }
        if (NO_ARG.has(s.op)) { steps.push({ op: s.op }); continue; }
        if (!WITH_ARG.has(s.op)) return null;
        const arg = normalizeArg(s.arg, VALUE_ONLY.has(s.op));
        if (!arg) return null;
        if (s.op === 'round' && !(Number.isInteger(arg.value) && arg.value >= 0 && arg.value <= 10)) return null;
        if (s.op === 'logbase' && !(arg.value > 0 && arg.value !== 1)) return null;
        steps.push({ op: s.op, arg });
    }
    return steps;
}
// ---- fórmula libre (Daniel, 2026-11-27, «haz las fórmulas libres»): una operación puede guardarse como un árbol de cuenta en vez de pasos cuando la fórmula escrita no cabe en pasos (=H*(I+J), =H*I+J*K).
// Nodos: { value } · { col } · { op: add|sub|mul|div, l, r } · { fn: pow|min|max|logbase|round|sqrt|ln|log10|exp|abs, args }. Las columnas van por su llave (no por letra): mover o quitar columnas no la desordena; "col" se escribe así a propósito
// para que el aviso de «la usan estas fórmulas» (que busca "col":"…") también la encuentre.
// «SI con muchas condiciones» (Daniel, 2026-12-09, «Sí a las recomendaciones»): el árbol también lleva textos, comparaciones, Y/O/NO, entre / fuera del rango, vacío y el SI:
//   { text } · { bool } · { cmp: lt|lte|gt|gte|eq|neq, l, r } · { and: [..] } · { or: [..] } · { not } · { between: [x, a, b] } · { outside: [x, a, b] } · { blank } · { when: condición, then, else }
// SI.CONJUNTO se escribe en la pantalla pero se guarda como SI dentro de SI. Una celda vacía no cumple ninguna comparación (como en las Reglas); solo «blank» (ESBLANCO) la atrapa. La fórmula no puede dar una condición sola: da un número o un texto.
const MAX_EXPR_NODES = 400;
const MAX_EXPR_DEPTH = 40;
const MAX_EXPR_CONDS = 20; // cuántos SI (condiciones) lleva una fórmula, igual que las reglas
const MAX_EXPR_LIST = 10; // cuántas condiciones caben dentro de un Y(…) / O(…)
const EXPR_OPS = new Set(['add', 'sub', 'mul', 'div']);
const EXPR_CMPS = new Set(['lt', 'lte', 'gt', 'gte', 'eq', 'neq']);
const EXPR_FNS = { pow: 2, min: 2, max: 2, logbase: 2, round: 2, sqrt: 1, ln: 1, log10: 1, exp: 1, abs: 1 };
const isBoolNode = (n) => !!n && (n.bool !== undefined || n.cmp !== undefined || n.and !== undefined || n.or !== undefined || n.not !== undefined || n.between !== undefined || n.outside !== undefined || n.blank !== undefined);
function normalizeExpr(raw) {
    let count = 0; let conds = 0;
    const walk = (node, depth) => {
        count += 1;
        if (!node || typeof node !== 'object' || count > MAX_EXPR_NODES || depth > MAX_EXPR_DEPTH) return null;
        if (typeof node.col === 'string') return COLUMN_KEY.test(node.col) ? { col: node.col } : null;
        if (typeof node.text === 'string') return { text: cleanText(node.text, MAX_TEXT) };
        if (node.bool === true || node.bool === false) return { bool: node.bool };
        if (typeof node.cmp === 'string') {
            if (!EXPR_CMPS.has(node.cmp)) return null;
            const l = walk(node.l, depth + 1); const r = walk(node.r, depth + 1);
            return l && r && !isBoolNode(l) && !isBoolNode(r) ? { cmp: node.cmp, l, r } : null;
        }
        if (Array.isArray(node.and) || Array.isArray(node.or)) {
            const key = Array.isArray(node.and) ? 'and' : 'or';
            if (node[key].length < 2 || node[key].length > MAX_EXPR_LIST) return null;
            const items = node[key].map((x) => walk(x, depth + 1));
            return items.every((x) => x && isBoolNode(x)) ? { [key]: items } : null;
        }
        if (node.not !== undefined) { const x = walk(node.not, depth + 1); return x && isBoolNode(x) ? { not: x } : null; }
        if (Array.isArray(node.between) || Array.isArray(node.outside)) {
            const key = Array.isArray(node.between) ? 'between' : 'outside';
            if (node[key].length !== 3) return null;
            const items = node[key].map((x) => walk(x, depth + 1));
            return items.every((x) => x && !isBoolNode(x)) ? { [key]: items } : null;
        }
        if (node.blank !== undefined) { const x = walk(node.blank, depth + 1); return x && !isBoolNode(x) ? { blank: x } : null; }
        if (node.when !== undefined) {
            conds += 1;
            if (conds > MAX_EXPR_CONDS) return null;
            const c = walk(node.when, depth + 1); const t = walk(node.then, depth + 1); const e = walk(node.else, depth + 1);
            return c && t && e && isBoolNode(c) && !isBoolNode(t) && !isBoolNode(e) ? { when: c, then: t, else: e } : null;
        }
        if (node.op === undefined && node.fn === undefined) return typeof node.value === 'number' && Number.isFinite(node.value) && Math.abs(node.value) <= 1e12 ? { value: node.value } : null;
        if (typeof node.op === 'string') {
            if (!EXPR_OPS.has(node.op)) return null;
            const l = walk(node.l, depth + 1); const r = walk(node.r, depth + 1);
            return l && r && !isBoolNode(l) && !isBoolNode(r) ? { op: node.op, l, r } : null;
        }
        if (typeof node.fn === 'string' && EXPR_FNS[node.fn] !== undefined && Array.isArray(node.args) && node.args.length === EXPR_FNS[node.fn]) {
            const args = node.args.map((a) => walk(a, depth + 1));
            return args.every((a) => a && !isBoolNode(a)) ? { fn: node.fn, args } : null;
        }
        return null;
    };
    const tree = walk(raw, 0);
    return tree && !isBoolNode(tree) ? tree : null; // la fórmula da un número o un texto, nunca una condición sola
}
// ¿la fórmula puede dar un TEXTO? (lleva algún texto escrito): su columna es de texto (a la izquierda, sin totales de números)
function exprIsText(node) {
    if (!node || typeof node !== 'object') return false;
    if (node.text !== undefined) return node.text !== ''; // el texto vacío ("") es «sin resultado», no vuelve de texto la columna
    return [node.l, node.r, node.when, node.then, node.else, node.not, node.blank, ...(node.args || []), ...(node.and || []), ...(node.or || []), ...(node.between || []), ...(node.outside || [])].some(exprIsText);
}
// ¿lleva SI o textos? Entonces el resultado pasa tal cual (texto o número); sin eso es la cuenta de siempre (solo número, o vacío)
const rawExprCache = new WeakMap();
function exprIsRaw(node) {
    let known = rawExprCache.get(node);
    if (known === undefined) { known = (function scan(n) { return !!n && typeof n === 'object' && (n.when !== undefined || n.text !== undefined || [n.l, n.r, ...(n.args || [])].some(scan)); }(node)); rawExprCache.set(node, known); }
    return known;
}
const numericOf = (v) => {
    if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) return null;
    const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
    return Number.isFinite(n) && Math.abs(n) <= 1e12 ? n : null;
};
// «Paso a paso con condiciones» (Daniel, 2026-12-09, pieza 2): al final de los pasos, «Según el resultado, pongo…» = reglas «si… entonces…» que pueden mirar el cálculo de arriba (CALC) además de las columnas.
// En esas reglas no hay «contiene» (no existe en la fórmula de SI que se ve en la pestaña «Fórmula» y en Excel).
const CALC = AnOpRules.CALC;
const MAX_FORMULA_CHARS = 8000;
function normalizeCondIn(raw, calc) {
    if (!raw || typeof raw !== 'object' || typeof raw.col !== 'string' || !(COLUMN_KEY.test(raw.col) || (calc && raw.col === CALC)) || !COND_OPS.has(raw.op) || (calc && raw.op === 'contains')) return null;
    const cond = { col: raw.col, op: raw.op };
    if (raw.op === 'empty' || raw.op === 'notEmpty' || raw.op === 'blankZero') return cond;
    if (raw.op === 'between') {
        const a = numericOf(raw.value); const b = numericOf(raw.value2);
        if (a === null || b === null) return null;
        return { ...cond, value: a, value2: b };
    }
    if (raw.op === 'notBetween') { // «está fuera de»: se guarda con el menor primero para que la fórmula de Excel (O(x<a;x>b)) diga lo mismo que el cálculo
        const a = numericOf(raw.value); const b = numericOf(raw.value2);
        if (a === null || b === null) return null;
        return { ...cond, value: Math.min(a, b), value2: Math.max(a, b) };
    }
    if (NUMERIC_COND_OPS.has(raw.op)) {
        const n = numericOf(raw.value);
        return n === null ? null : { ...cond, value: n };
    }
    // eq, neq, contains: un texto o un número tal como se escribió
    const v = typeof raw.value === 'number' ? (Number.isFinite(raw.value) ? raw.value : null) : cleanText(raw.value, MAX_TEXT);
    return v === null || v === '' ? null : { ...cond, value: v };
}
const normalizeCond = (raw) => normalizeCondIn(raw, false); // (no va directo en .map: el segundo argumento de .map sería el índice)
function normalizeResult(raw, scan, calc) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.empty === true) return { empty: true };
    if (calc && raw.calc === true) return { calc: true }; // el cálculo de arriba, tal cual
    if (scan && raw.name === true) return { name: true }; // el nombre de la columna que cumplió (solo en una regla de bloque)
    if (scan && raw.found === true) return { found: true }; // el valor de la columna que cumplió
    if (typeof raw.col === 'string' && COLUMN_KEY.test(raw.col)) return { col: raw.col };
    if (typeof raw.value === 'number' && Number.isFinite(raw.value) && Math.abs(raw.value) <= 1e12) return { value: raw.value };
    if (typeof raw.text === 'string') { const t = cleanText(raw.text, MAX_TEXT); return t === '' ? null : { text: t }; }
    return null;
}
function normalizeRules(raw) {
    if (!Array.isArray(raw) || !raw.length || raw.length > MAX_RULES) return null;
    const rules = [];
    for (const r of raw) {
        if (r && typeof r === 'object' && r.scan) {
            const s = r.scan;
            if (!s || typeof s !== 'object' || typeof s.from !== 'string' || !COLUMN_KEY.test(s.from)) return null;
            const to = typeof s.to === 'string' && s.to ? s.to : s.from;
            if (!COLUMN_KEY.test(to)) return null;
            const c = normalizeCond({ ...(s.cond && typeof s.cond === 'object' ? s.cond : {}), col: s.from });
            if (!c) return null;
            const { col, ...cond } = c;
            const sres = normalizeResult(r.result, true);
            if (!sres) return null;
            rules.push({ scan: { from: s.from, to, dir: s.dir === 'desc' ? 'desc' : 'asc', cond }, result: sres });
            continue;
        }
        if (!r || typeof r !== 'object' || !Array.isArray(r.conds) || !r.conds.length || r.conds.length > MAX_CONDS) return null;
        const conds = r.conds.map(normalizeCond);
        if (conds.some((c) => !c)) return null;
        const result = normalizeResult(r.result);
        if (!result) return null;
        rules.push({ conds, join: r.join === 'or' ? 'or' : 'and', result });
    }
    return rules;
}
// Las reglas de «Paso a paso con condiciones»: las mismas «si… entonces…» (hasta 20, cada una con hasta 5 condiciones unidas con «y» u «o»), sin reglas de bloque y con el cálculo de arriba como columna y como resultado.
function normalizeOpRules(raw) {
    if (!Array.isArray(raw) || !raw.length || raw.length > MAX_RULES) return null;
    const rules = [];
    for (const r of raw) {
        if (!r || typeof r !== 'object' || r.scan || !Array.isArray(r.conds) || !r.conds.length || r.conds.length > MAX_CONDS) return null;
        const conds = r.conds.map((c) => normalizeCondIn(c, true));
        if (conds.some((c) => !c)) return null;
        const result = normalizeResult(r.result, false, true);
        if (!result) return null;
        rules.push({ conds, join: r.join === 'or' ? 'or' : 'and', result });
    }
    return rules;
}
// Un bloque se guarda de TRES formas (Daniel, 2026-11-30, «por meses»): por posición { from, to } (como siempre: las dos puntas en el orden del archivo), por MESES { mode:'months', from:'AAAA-MM', to:'AAAA-MM' | null }
// (todas las columnas con ese mes en su nombre, en orden de fechas, esté donde esté cada una; to = null es «el último mes que haya») o por NOMBRE { mode:'names', keys:[…] } (esas columnas, estén donde estén).
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_NAME_KEYS = 60;
function normalizeBlocks(raw) {
    if (!Array.isArray(raw) || !raw.length || raw.length > MAX_BLOCKS) return null;
    const out = [];
    for (const b of raw) {
        if (b && typeof b === 'object' && b.mode === 'months') {
            if (typeof b.from !== 'string' || !PERIOD_RE.test(b.from)) return null;
            const to = b.to === null || b.to === undefined || b.to === '' ? null : b.to;
            if (to !== null && (typeof to !== 'string' || !PERIOD_RE.test(to))) return null;
            out.push({ mode: 'months', from: b.from, to });
            continue;
        }
        if (b && typeof b === 'object' && b.mode === 'names') {
            if (!Array.isArray(b.keys) || !b.keys.length || b.keys.length > MAX_NAME_KEYS || b.keys.some((k) => typeof k !== 'string' || !COLUMN_KEY.test(k)) || new Set(b.keys).size !== b.keys.length) return null;
            out.push({ mode: 'names', keys: b.keys.slice() });
            continue;
        }
        if (!b || typeof b !== 'object' || typeof b.from !== 'string' || !COLUMN_KEY.test(b.from)) return null;
        const to = typeof b.to === 'string' && b.to ? b.to : b.from;
        if (!COLUMN_KEY.test(to)) return null;
        out.push({ from: b.from, to });
    }
    return out;
}
// la condición de un bloque: { op, value } con un número; null si no sirve
function normalizeBlockCond(raw) {
    if (!raw || typeof raw !== 'object' || !BLOCK_COND_OPS.has(raw.op)) return null;
    const value = typeof raw.value === 'number' ? raw.value : Number(String(raw.value == null ? '' : raw.value).replace(',', '.'));
    if (String(raw.value == null ? '' : raw.value).trim() === '' || !Number.isFinite(value)) return null;
    return { op: raw.op, value };
}
// ---- «Fórmulas por filas» (Daniel, 2026-11-28, «Sí a las recomendadas»): una columna de bloque puede ser VARIAS piezas unidas con + − × ÷, de arriba hacia abajo (como «Operación paso a paso», sin la prioridad de Excel).
// Una pieza es { type: 'fn', fn, blocks, cond? } (un cálculo sobre columnas), { type: 'col', col } (otra columna) o { type: 'num', value } (un número). Se guarda { pieces, ops } con ops.length = pieces.length - 1.
// Una columna de UN solo cálculo (la de siempre) se sigue guardando como { fn, blocks, cond? }: nada de lo guardado cambia. piecesOf() las lee de las dos formas.
const MAX_PIECES = 10;
const PIECE_OPS = new Set(['add', 'sub', 'mul', 'div']);
// «Si queda vacío» (Daniel, 2026-12-08): { kind: 'num', value } | { kind: 'text', value } | { kind: 'col', col }; null si no es válida
function normalizeIfEmpty(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.kind === 'num') return typeof raw.value === 'number' && Number.isFinite(raw.value) && Math.abs(raw.value) <= 1e12 ? { kind: 'num', value: raw.value } : null;
    if (raw.kind === 'text') { const value = typeof raw.value === 'string' ? cleanText(raw.value, MAX_ALT_TEXT) : ''; return value ? { kind: 'text', value } : null; }
    if (raw.kind === 'col') return typeof raw.col === 'string' && COLUMN_KEY.test(raw.col) ? { kind: 'col', col: raw.col } : null;
    return null;
}
// ¿la pieza da un TEXTO? (el mes o la columna del primer consumo, o un texto cuando queda vacía): una columna de texto no se combina con + − × ÷
const isTextPiece = (p) => p && p.type === 'fn' && (p.fn === 'pcMes' || p.fn === 'pcCol' || (p.ifEmpty && p.ifEmpty.kind === 'text'));
function normalizeFnPiece(raw) {
    const blocks = normalizeBlocks(raw.blocks);
    if (!blocks || !BLOCK_FNS.has(raw.fn)) return null;
    let cond = null;
    if (raw.cond !== undefined && raw.cond !== null) { cond = BLOCK_COND_FNS.has(raw.fn) ? normalizeBlockCond(raw.cond) : null; if (!cond) return null; }
    if (raw.fn === 'meet' && !cond) return null;
    const out = cond ? { type: 'fn', fn: raw.fn, blocks, cond } : { type: 'fn', fn: raw.fn, blocks };
    if (raw.fromFirst === true && raw.fn !== 'months' && !FIRST_FNS.has(raw.fn)) out.fromFirst = true; // «desde su primer consumo»: cada renglón empieza en su primer mes mayor que 0 (los de antes no cuentan)
    if (raw.ifEmpty !== undefined && raw.ifEmpty !== null) { // «si queda vacío»: solo en las que pueden quedar vacías
        const alt = BLOCK_EMPTY_FNS.has(raw.fn) ? normalizeIfEmpty(raw.ifEmpty) : null;
        if (!alt) return null;
        out.ifEmpty = alt;
    }
    return out;
}
function normalizePieces(rawPieces, rawOps) {
    if (!Array.isArray(rawPieces) || !rawPieces.length || rawPieces.length > MAX_PIECES) return null;
    if (!Array.isArray(rawOps) || rawOps.length !== rawPieces.length - 1 || rawOps.some((o) => !PIECE_OPS.has(o))) return null;
    const pieces = [];
    for (const p of rawPieces) {
        if (!p || typeof p !== 'object') return null;
        if (p.type === 'col') { if (typeof p.col !== 'string' || !COLUMN_KEY.test(p.col)) return null; pieces.push({ type: 'col', col: p.col }); continue; }
        if (p.type === 'num') { if (typeof p.value !== 'number' || !Number.isFinite(p.value) || Math.abs(p.value) > 1e12) return null; pieces.push({ type: 'num', value: p.value }); continue; }
        if (p.type !== 'fn') return null;
        const fp = normalizeFnPiece(p);
        if (!fp) return null;
        pieces.push(fp);
    }
    if (pieces.length > 1 && pieces.some(isTextPiece)) return null; // un resultado de texto va solo en la columna
    return { pieces, ops: rawOps.slice() };
}
// { pieces, ops } de cualquier columna de bloque: la de un cálculo (fn + blocks + cond) es una sola pieza
function piecesOf(def) {
    if (Array.isArray(def.pieces)) return { pieces: def.pieces, ops: def.ops || [] };
    return { pieces: [{ type: 'fn', fn: def.fn, blocks: def.blocks, ...(def.cond ? { cond: def.cond } : {}), ...(def.fromFirst ? { fromFirst: true } : {}), ...(def.ifEmpty ? { ifEmpty: def.ifEmpty } : {}) }], ops: [] };
}
// ¿la columna de bloque da un TEXTO (el mes o la columna del primer consumo, o un texto de «si queda vacío»)? Entonces no es numérica: sin totales, a la izquierda y como texto en las relaciones.
const blockIsText = (c) => c.kind === 'block' && piecesOf(c).pieces.some(isTextPiece);
// Devuelve { added } o { error }. Los ids no se repiten; el color es el de la paleta de clasificaciones (0 a 5) o vacío.
// Las opciones de una columna de «Selección»: de 1 a 12, cada una con su texto (sin repetirse), su color y un id corto que no cambia aunque se le cambie el nombre.
const SELECT_COLORS = ['gris', 'azul', 'verde', 'ambar', 'rojo', 'morado'];
const MAX_OPTIONS = 12;
function normalizeOptions(raw) {
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_OPTIONS) return null;
    const out = [];
    const ids = new Set();
    const texts = new Set();
    for (const o of raw) {
        if (!o || typeof o !== 'object') return null;
        const text = cleanText(o.t, 30);
        if (!text || texts.has(text.toLowerCase())) return null;
        texts.add(text.toLowerCase());
        let id = cleanText(o.id, 8).replace(/[^a-zA-Z0-9]/g, '');
        if (!id || ids.has(id)) { let n = out.length + 1; id = `o${n}`; while (ids.has(id)) { n += 1; id = `o${n}`; } }
        ids.add(id);
        out.push({ id, t: text, c: SELECT_COLORS.includes(o.c) ? o.c : SELECT_COLORS[out.length % SELECT_COLORS.length] });
    }
    return out;
}
function normalizeAdded(raw) {
    const list = Array.isArray(raw) ? raw : [];
    if (list.length > MAX_ADDED) return { error: 'ADDED_TOO_MANY' };
    const added = [];
    const ids = new Set();
    for (const c of list) {
        if (!c || typeof c !== 'object') continue;
        if (c.kind !== 'op' && c.kind !== 'criterion' && c.kind !== 'comment' && c.kind !== 'block' && c.kind !== 'select') return { error: 'ADDED_KIND' };
        const name = cleanText(c.name, MAX_NAME);
        if (!name) return { error: 'ADDED_NAME' };
        let body;
        if (c.kind === 'comment') body = {}; // «Comentarios» (2026-11-27): no se calcula, la persona la escribe renglón por renglón (analysis_comments)
        else if (c.kind === 'select') { const options = normalizeOptions(c.options); if (!options) return { error: 'ADDED_OPTIONS' }; body = { options }; } // «Selección» (2026-11-28): no se calcula, la persona elige una opción por renglón (analysis_selections)
        else if (c.kind === 'op') {
            if (c.expr !== undefined && c.expr !== null) {
                const expr = normalizeExpr(c.expr);
                if (!expr) return { error: 'ADDED_STEPS' };
                body = { expr };
            } else {
                const steps = normalizeSteps(c.steps);
                if (!steps) return { error: 'ADDED_STEPS' };
                body = { steps };
                if (c.rules !== undefined && c.rules !== null) { // «Según el resultado, pongo…»: reglas sobre el cálculo de los pasos; si ninguna se cumple, por omisión queda el cálculo
                    const rules = normalizeOpRules(c.rules);
                    if (!rules) return { error: 'ADDED_RULES' };
                    let otherwise = { calc: true };
                    if (c.otherwise !== undefined && c.otherwise !== null) { otherwise = normalizeResult(c.otherwise, false, true); if (!otherwise) return { error: 'ADDED_RULES' }; }
                    body = { steps, rules, otherwise };
                    // Excel acepta fórmulas de hasta 8192 caracteres: el cálculo de arriba se repite en cada regla que lo mira; si no cabe, se pide quitar pasos o reglas (con letras de tres caracteres, el peor caso)
                    if (formulaOfExpr(opFullTree(body), () => 'AAA').length > MAX_FORMULA_CHARS) return { error: 'ADDED_FORMULA_LONG' };
                }
            }
        } else if (c.kind === 'block') {
            if (c.pieces !== undefined && c.pieces !== null) {
                const multi = normalizePieces(c.pieces, c.ops);
                if (!multi) return { error: 'ADDED_BLOCK' };
                // una sola pieza de cálculo se guarda como siempre (fn + blocks + cond): lo guardado de antes y lo nuevo se leen igual
                if (multi.pieces.length === 1 && multi.pieces[0].type === 'fn') { const { type, ...one } = multi.pieces[0]; body = one; } else body = multi;
            } else {
                const one = normalizeFnPiece(c);
                if (!one) return { error: 'ADDED_BLOCK' };
                const { type, ...rest } = one;
                body = rest;
            }
        } else {
            const rules = normalizeRules(c.rules);
            if (!rules) return { error: 'ADDED_RULES' };
            let otherwise = null;
            if (c.otherwise !== undefined && c.otherwise !== null) { otherwise = normalizeResult(c.otherwise); if (!otherwise) return { error: 'ADDED_RULES' }; }
            body = { rules, otherwise };
        }
        let id = cleanText(c.id, 20).replace(/[^a-zA-Z0-9_]/g, '');
        if (!id || ids.has(id)) id = `a${added.length + 1}`;
        while (ids.has(id)) id += '_';
        ids.add(id);
        const cls = cleanText(c.cls, MAX_CLASS);
        const decimals = c.kind !== 'comment' && c.kind !== 'select' && Number.isInteger(c.decimals) && c.decimals >= 0 && c.decimals <= 6 ? c.decimals : null;
        added.push({ id, kind: c.kind, name, cls, color: cls ? normalizeClassColor(c.color) : null, decimals, ...body });
    }
    return { added };
}

// ---- letras y fórmula de Excel ------------------------------------------------------------------------------------------------------------------------
// A, B, … Z, AA, AB… (la posición de la columna en el archivo, como en Excel)
function columnLetter(index) {
    let n = index + 1;
    let out = '';
    while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); }
    return out;
}
const numText = (n) => String(n);
// El orden de las columnas del archivo (las de siempre y, después, las agregadas) para resolver un bloque: las columnas ENTRE sus dos puntas, solo las anteriores a la columna que se está calculando (limit),
// sin las de referencia ni las de comentarios. Devuelve null si una punta ya no existe (la columna se quitó) o si el bloque no alcanza a una columna anterior.
function makeContext(added, baseColumns) {
    const order = baseColumns.map((c) => ({ key: c.key, group: c.group, kind: null, label: c.label || '' })).concat(added.map((c) => ({ key: `a_${c.id}`, group: 'added', kind: c.kind, label: c.name })));
    order.forEach((o) => { o.month = BlockFormula.monthOfLabel(o.label); }); // el mes que dice el nombre de la columna («Consumo jun-24» → 2024-06)
    const at = new Map(order.map((o, i) => [o.key, i]));
    const usable = (o) => o.group !== 'reference' && o.kind !== 'comment' && o.kind !== 'select';
    const memo = new Map();
    const rangeOf = (from, to, limit) => {
        const id = `${from}|${to}|${limit}`;
        if (memo.has(id)) return memo.get(id);
        let out = null;
        if (at.has(from) && at.has(to)) {
            const a = at.get(from); const b = at.get(to);
            const lo = Math.min(a, b); const hi = Math.max(a, b);
            if (hi < limit) {
                const items = [];
                for (let i = lo; i <= hi; i += 1) { const o = order[i]; if (o.group !== 'reference' && o.kind !== 'comment' && o.kind !== 'select') items.push(o); }
                if (items.length) out = { items, lo, hi };
            }
        }
        memo.set(id, out);
        return out;
    };
    // Las columnas de un bloque, en el orden en que se leen: por posición (rangeOf), por MESES (todas las columnas anteriores a esta con un mes en su nombre, en orden de fechas, de «from» a «to»; to null = el último mes que haya)
    // o por NOMBRE (las que se eligieron). null si no queda ninguna (la columna se quitó o ya no hay meses).
    const blockItems = (b, limit) => {
        const id = `${JSON.stringify(b)}|${limit}`;
        if (memo.has(id)) return memo.get(id);
        let out = null;
        if (b.mode === 'months') {
            const pool = [];
            order.forEach((o, i) => { if (i < limit && usable(o) && o.month) pool.push({ o, i }); });
            if (pool.length) {
                pool.sort((x, y) => (x.o.month < y.o.month ? -1 : (x.o.month > y.o.month ? 1 : x.i - y.i)));
                const last = pool[pool.length - 1].o.month;
                const to = b.to === null || b.to === undefined ? last : b.to;
                const swap = b.to !== null && b.to !== undefined && b.from > to; // «hasta» antes de «desde» se lee al revés; con «el último mes que haya», si «desde» ya pasó del último, no queda ninguno
                const lo = swap ? to : b.from; const hi = swap ? b.from : to;
                const items = pool.filter((x) => x.o.month >= lo && x.o.month <= hi).map((x) => x.o);
                if (items.length) out = { items };
            }
        } else if (b.mode === 'names') {
            const items = b.keys.filter((k) => at.has(k) && at.get(k) < limit).map((k) => order[at.get(k)]).filter(usable);
            if (items.length) out = { items };
        } else out = rangeOf(b.from, b.to, limit);
        memo.set(id, out);
        return out;
    };
    return { rangeOf, blockItems };
}
// ¿la expresión tiene una suma o resta fuera de paréntesis? Entonces va entre paréntesis antes de multiplicar o dividir.
function hasTopLevelSum(expr) {
    let depth = 0;
    for (let i = 0; i < expr.length; i += 1) {
        const ch = expr[i];
        if (ch === '(') depth += 1;
        else if (ch === ')') depth -= 1;
        else if (depth === 0 && i > 0 && (ch === '+' || ch === '-')) return true;
    }
    return false;
}
const wrap = (expr) => (hasTopLevelSum(expr) ? `(${expr})` : expr);
// letterOf(key) → letra de esa columna en el archivo (o '' si esa versión no la trae). La fila 2 es el primer renglón (la 1 son los títulos): la fórmula vale para todos.
function formulaOfSteps(steps, letterOf) {
    const ref = (arg) => {
        if (arg.col !== undefined) { const l = letterOf(arg.col); return l ? `${l}2` : '#REF!'; }
        return numText(arg.value);
    };
    let expr = '';
    steps.forEach((s) => {
        switch (s.op) {
            case 'start': expr = ref(s.arg); break;
            case 'add': expr = `${expr}+${ref(s.arg)}`; break;
            case 'sub': expr = `${expr}-${ref(s.arg)}`; break;
            case 'mul': expr = `${wrap(expr)}*${ref(s.arg)}`; break;
            case 'div': expr = `${wrap(expr)}/${ref(s.arg)}`; break;
            case 'pow': expr = `POTENCIA(${expr};${ref(s.arg)})`; break;
            case 'min': expr = `MIN(${expr};${ref(s.arg)})`; break;
            case 'max': expr = `MAX(${expr};${ref(s.arg)})`; break;
            case 'logbase': expr = `LOG(${expr};${ref(s.arg)})`; break;
            case 'round': expr = `REDONDEAR(${expr};${ref(s.arg)})`; break;
            case 'sqrt': expr = `RAIZ(${expr})`; break;
            case 'ln': expr = `LN(${expr})`; break;
            case 'log10': expr = `LOG10(${expr})`; break;
            case 'exp': expr = `EXP(${expr})`; break;
            case 'abs': expr = `ABS(${expr})`; break;
            default: break;
        }
    });
    return `=${expr}`;
}

const EXPR_PREC = { add: 1, sub: 1, mul: 2, div: 2 };
const EXPR_SIGN = { add: '+', sub: '-', mul: '*', div: '/' };
const EXPR_CMP_SIGN = { lt: '<', lte: '<=', gt: '>', gte: '>=', eq: '=', neq: '<>' };
const EXPR_FN_NAME = { pow: 'POTENCIA', min: 'MIN', max: 'MAX', logbase: 'LOG', round: 'REDONDEAR', sqrt: 'RAIZ', ln: 'LN', log10: 'LOG10', exp: 'EXP', abs: 'ABS' };
// El árbol como fórmula de Excel (la misma forma que formulaOfSteps: letra + 2, funciones en español, argumentos con ;). Va entre paréntesis solo lo que lo necesita para no cambiar la cuenta.
function formulaOfExpr(expr, letterOf) {
    const text = (node, parentOp, side) => {
        if (node.col !== undefined) { const l = letterOf(node.col); return l ? `${l}2` : '#REF!'; }
        if (node.value !== undefined) return numText(node.value);
        if (node.text !== undefined) return quote(node.text);
        if (node.bool !== undefined) return node.bool ? 'VERDADERO' : 'FALSO';
        if (node.fn) return `${EXPR_FN_NAME[node.fn]}(${node.args.map((a) => text(a, null, null)).join(';')})`;
        // el SI y las condiciones (Daniel, 2026-12-09): ENTRE y FUERA.DE no existen en Excel, así que se escriben como Y(x>=a;x<=b) y O(x<a;x>b); si los extremos no son números escritos, con MIN y MAX para que dé lo mismo que el cálculo
        if (node.when !== undefined) return `SI(${text(node.when, null, null)};${text(node.then, null, null)};${text(node.else, null, null)})`;
        if (node.cmp) { const cmp = `${text(node.l, 'cmp', 'l')}${EXPR_CMP_SIGN[node.cmp]}${text(node.r, 'cmp', 'r')}`; return parentOp ? `(${cmp})` : cmp; }
        if (node.and || node.or) return `${node.and ? 'Y' : 'O'}(${(node.and || node.or).map((a) => text(a, null, null)).join(';')})`;
        if (node.not !== undefined) return `NO(${text(node.not, null, null)})`;
        if (node.blank !== undefined) return `ESBLANCO(${text(node.blank, null, null)})`;
        if (node.between || node.outside) {
            const [x, a, b] = node.between || node.outside;
            const lo = a.value !== undefined && b.value !== undefined ? numText(Math.min(a.value, b.value)) : `MIN(${text(a, null, null)};${text(b, null, null)})`;
            const hi = a.value !== undefined && b.value !== undefined ? numText(Math.max(a.value, b.value)) : `MAX(${text(a, null, null)};${text(b, null, null)})`;
            const xt = text(x, 'cmp', 'l');
            return node.between ? `Y(${xt}>=${lo};${xt}<=${hi})` : `O(${xt}<${lo};${xt}>${hi})`;
        }
        const out = `${text(node.l, node.op, 'l')}${EXPR_SIGN[node.op]}${text(node.r, node.op, 'r')}`;
        if (!parentOp) return out;
        const mine = EXPR_PREC[node.op]; const theirs = EXPR_PREC[parentOp];
        return mine < theirs || (mine === theirs && side === 'r' && (parentOp === 'sub' || parentOp === 'div')) ? `(${out})` : out;
    };
    return `=${text(expr, null, null)}`;
}

const quote = (text) => `"${String(text).replace(/"/g, '""')}"`;
// un valor escrito en una regla: número si lo es, texto entre comillas si no
const valueText = (v) => (typeof v === 'number' ? numText(v) : (numericOf(v) !== null ? numText(numericOf(v)) : quote(v)));
function formulaOfCriterion(def, letterOf, ctx, limit) {
    const ref = (key) => { const l = letterOf(key); return l ? `${l}2` : '#REF!'; };
    const condText = (c) => {
        const r = ref(c.col);
        switch (c.op) {
            case 'lt': return `${r}<${numText(c.value)}`;
            case 'lte': return `${r}<=${numText(c.value)}`;
            case 'gt': return `${r}>${numText(c.value)}`;
            case 'gte': return `${r}>=${numText(c.value)}`;
            case 'between': return `Y(${r}>=${numText(c.value)};${r}<=${numText(c.value2)})`;
            case 'notBetween': return `O(${r}<${numText(c.value)};${r}>${numText(c.value2)})`;
            case 'eq': return `${r}=${valueText(c.value)}`;
            case 'neq': return `${r}<>${valueText(c.value)}`;
            case 'contains': return `ESNUMERO(HALLAR(${quote(c.value)};${r}))`;
            case 'empty': return `${r}=""`;
            case 'notEmpty': return `${r}<>""`;
            case 'blankZero': return `O(${r}="";${r}=0)`;
            default: return '';
        }
    };
    const resultText = (res) => (res.empty ? '""' : (res.col !== undefined ? ref(res.col) : (res.text !== undefined ? quote(res.text) : numText(res.value))));
    // una regla de bloque: «hay una columna del bloque donde se cumple» (SUMAPRODUCT) o, si el resultado es el nombre o el valor de esa columna, la primera/última que la cumple (SI.ERROR cae a lo que sigue)
    const scanText = (rule, rest) => {
        const rg = rangeFormulaOf(ctx, limit, rule.scan.from, rule.scan.to);
        if (!rg) return `SI(#REF!;"";${rest})`;
        const c = rule.scan.cond; const q = rg.row;
        let bool;
        switch (c.op) {
            case 'lt': bool = `${q}<${numText(c.value)}`; break;
            case 'lte': bool = `${q}<=${numText(c.value)}`; break;
            case 'gt': bool = `${q}>${numText(c.value)}`; break;
            case 'gte': bool = `${q}>=${numText(c.value)}`; break;
            case 'between': bool = `((${q}>=${numText(c.value)})*(${q}<=${numText(c.value2)}))=1`; break;
            case 'notBetween': bool = `((${q}<${numText(c.value)})+(${q}>${numText(c.value2)}))>0`; break;
            case 'eq': bool = `${q}=${valueText(c.value)}`; break;
            case 'neq': bool = `${q}<>${valueText(c.value)}`; break;
            case 'contains': bool = `ESNUMERO(HALLAR(${quote(c.value)};${q}))`; break;
            case 'empty': bool = `${q}=""`; break;
            case 'notEmpty': bool = `${q}<>""`; break;
            case 'blankZero': bool = `((${q}="")+(${q}=0))>0`; break;
            default: bool = 'FALSO';
        }
        if (rule.result.name || rule.result.found) {
            const target = rule.result.name ? rg.head : q;
            const pick = rule.scan.dir === 'desc' ? `BUSCAR(2;1/(${bool});${target})` : `INDICE(${target};COINCIDIR(VERDADERO;INDICE(${bool};0);0))`;
            return `SI.ERROR(${pick};${rest})`;
        }
        return `SI(SUMAPRODUCT(--(${bool}))>0;${resultText(rule.result)};${rest})`;
    };
    let expr = def.otherwise ? resultText(def.otherwise) : '""';
    for (let i = def.rules.length - 1; i >= 0; i -= 1) {
        const rule = def.rules[i];
        if (rule.scan) { expr = scanText(rule, expr); continue; }
        const cond = rule.conds.length === 1 ? condText(rule.conds[0]) : `${rule.join === 'or' ? 'O' : 'Y'}(${rule.conds.map(condText).join(';')})`;
        expr = `SI(${cond};${resultText(rule.result)};${expr})`;
    }
    return `=${expr}`;
}
// el bloque como en Excel: fila 2 de la primera a la última letra (F2:AM2), y sus títulos (fila 1, fijos). null si una punta ya no existe.
function rangeFormulaOf(ctx, limit, from, to) {
    const r = ctx ? ctx.rangeOf(from, to, limit) : null;
    if (!r) return null;
    const a = columnLetter(r.lo); const b = columnLetter(r.hi);
    return { row: r.lo === r.hi ? `${a}2` : `${a}2:${b}2`, head: r.lo === r.hi ? `$${a}$1` : `$${a}$1:$${b}$1` };
}
// Las partes de un bloque como se escriben en la fórmula: por posición «F2:AM2», por meses «[jun-24]:[oct-26]» («[último]» = el último mes que haya), por nombre «[Consumo jun-24]» (una por columna)
function blockPartsOf(ctx, limit, b) {
    if (b.mode === 'months') {
        const ok = ctx && ctx.blockItems(b, limit);
        return [ok ? `[${BlockFormula.monthText(b.from)}]:[${b.to === null || b.to === undefined ? 'último' : BlockFormula.monthText(b.to)}]` : '#REF!'];
    }
    if (b.mode === 'names') {
        const it = ctx ? ctx.blockItems(b, limit) : null;
        return b.keys.map((k) => { const o = it && it.items.find((x) => x.key === k); return o ? `[${String(o.label).replace(/\]/g, ')')}]` : '#REF!'; });
    }
    const rg = rangeFormulaOf(ctx, limit, b.from, b.to);
    return [rg ? rg.row : '#REF!'];
}
const BLOCK_FORMULA = { blank: 'CONTAR.BLANCO', filled: 'CONTARA', zero: 'CONTAR.SI', sum: 'SUMA', avg: 'PROMEDIO', min: 'MIN', max: 'MAX', median: 'MEDIANA', mode: 'MODA', pcMes: 'PRIMER.CONSUMO.MES', pcCol: 'PRIMER.CONSUMO.COLUMNA', pcVal: 'PRIMER.CONSUMO.VALOR' };
const CRIT_SYMBOL = { eq: '', neq: '<>', lt: '<', lte: '<=', gt: '>', gte: '>=' };
// el criterio como lo escribe Excel: el número solo si es «igual a»; si no, entre comillas con su signo
const critText = (cond) => (cond.op === 'eq' ? numText(cond.value) : `"${CRIT_SYMBOL[cond.op]}${numText(cond.value)}"`);
// «Fórmulas por filas»: cada pieza como texto de Excel y se van uniendo de arriba hacia abajo. Va entre paréntesis lo que lo necesita para que Excel haga LO MISMO que las filas: lo ya acumulado si trae una suma o resta
// y sigue × o ÷, y una pieza que trae su propia cuenta (varios bloques, un promedio con condición) cuando va a la derecha de un operador.
function formulaOfBlock(def, ctx, limit, letterOf) {
    if (!Array.isArray(def.pieces)) return formulaOfFnPiece(def, ctx, limit, letterOf);
    const SIGN = { add: '+', sub: '-', mul: '*', div: '/' };
    const textOf = (p) => {
        if (p.type === 'num') return numText(p.value);
        if (p.type === 'col') { const l = letterOf ? letterOf(p.col) : ''; return l ? `${l}2` : '#REF!'; }
        return formulaOfFnPiece(p, ctx, limit, letterOf).slice(1);
    };
    const hasOperator = (expr) => { let depth = 0; for (let i = 0; i < expr.length; i += 1) { const ch = expr[i]; if (ch === '(') depth += 1; else if (ch === ')') depth -= 1; else if (depth === 0 && i > 0 && '+-*/'.includes(ch)) return true; } return false; };
    let expr = textOf(def.pieces[0]);
    for (let i = 1; i < def.pieces.length; i += 1) {
        const op = def.ops[i - 1];
        let right = textOf(def.pieces[i]);
        if (hasOperator(right) || (def.pieces[i].type === 'num' && def.pieces[i].value < 0)) right = `(${right})`;
        const left = (op === 'mul' || op === 'div') ? wrap(expr) : expr;
        expr = `${left}${SIGN[op]}${right}`;
    }
    return `=${expr}`;
}
// «Si queda vacío»: =SI.VACIO(<fórmula>;<alterno>) (función de SGN, no de Excel); el texto va entre comillas (las comillas dobles se doblan) y otra columna como su letra y el renglón 2
function formulaOfFnPiece(def, ctx, limit, letterOf) {
    const base = formulaOfFnPieceBase(def, ctx, limit);
    if (!def.ifEmpty) return base;
    const alt = def.ifEmpty;
    let text;
    if (alt.kind === 'num') text = numText(alt.value);
    else if (alt.kind === 'text') text = `"${String(alt.value).replace(/"/g, '""')}"`;
    else { const l = letterOf ? letterOf(alt.col) : ''; text = l ? `${l}2` : '#REF!'; }
    return `=SI.VACIO(${base.slice(1)};${text})`;
}
function formulaOfFnPieceBase(def, ctx, limit) {
    let parts = def.blocks.flatMap((b) => blockPartsOf(ctx, limit, b));
    // «desde su primer consumo» recorta UNA secuencia (todas las columnas de la pieza, en orden): DESDE.CONSUMO(a;b) y la función se aplica una sola vez
    if (def.fromFirst || def.fn === 'months') parts = [`DESDE.CONSUMO(${parts.join(';')})`];
    if (def.fn === 'months') return `=COLUMNAS(${parts[0]})`;
    // CONTAR.BLANCO y CONTAR.SI reciben un solo rango: varios bloques se suman
    if (def.fn === 'blank') return `=${parts.map((p) => `CONTAR.BLANCO(${p})`).join('+')}`;
    if (def.fn === 'zero') return `=${parts.map((p) => `CONTAR.SI(${p};0)`).join('+')}`;
    if (def.fn === 'meet') {
        // «distinto de» cuenta solo las celdas con dato (CONTAR.SI con «<>» contaría también las vacías)
        const one = (p) => (def.cond.op === 'neq' ? `CONTARA(${p})-CONTAR.SI(${p};${numText(def.cond.value)})` : `CONTAR.SI(${p};${critText(def.cond)})`);
        return `=${parts.map(one).join('+')}`;
    }
    if (def.cond) {
        const c = critText(def.cond);
        if (def.fn === 'sum') return `=${parts.map((p) => `SUMAR.SI(${p};${c})`).join('+')}`;
        if (def.fn === 'avg') return parts.length === 1 ? `=PROMEDIO.SI(${parts[0]};${c})` : `=(${parts.map((p) => `SUMAR.SI(${p};${c})`).join('+')})/(${parts.map((p) => `CONTAR.SI(${p};${c})`).join('+')})`;
        const fn = def.fn === 'min' ? 'MIN' : 'MAX';
        const each = parts.map((p) => `${fn}.SI.CONJUNTO(${p};${p};${c})`);
        return each.length === 1 ? `=${each[0]}` : `=${fn}(${each.join(';')})`;
    }
    return `=${BLOCK_FORMULA[def.fn]}(${parts.join(';')})`;
}

// ---- calcular --------------------------------------------------------------------------------------------------------------------------------------------
const toNumber = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string' && v.trim() !== '') { const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? n : null; }
    return null;
};
// get(key) → lo que trae esa columna en este renglón (número, texto o null)
function runSteps(steps, get) {
    let acc = null;
    const argOf = (arg) => (arg.col !== undefined ? toNumber(get(arg.col)) : arg.value);
    for (const s of steps) {
        if (s.op === 'start') { acc = argOf(s.arg); if (acc === null) return null; continue; }
        if (acc === null) return null;
        let b = null;
        if (s.arg) { b = argOf(s.arg); if (b === null) return null; }
        switch (s.op) {
            case 'add': acc += b; break;
            case 'sub': acc -= b; break;
            case 'mul': acc *= b; break;
            case 'div': if (b === 0) return null; acc /= b; break;
            case 'pow': acc = Math.pow(acc, b); break;
            case 'min': acc = Math.min(acc, b); break;
            case 'max': acc = Math.max(acc, b); break;
            case 'logbase': if (!(acc > 0)) return null; acc = Math.log(acc) / Math.log(b); break;
            case 'round': { const f = 10 ** b; acc = Math.round(acc * f) / f; break; }
            case 'sqrt': if (acc < 0) return null; acc = Math.sqrt(acc); break;
            case 'ln': if (!(acc > 0)) return null; acc = Math.log(acc); break;
            case 'log10': if (!(acc > 0)) return null; acc = Math.log10(acc); break;
            case 'exp': if (acc > 700) return null; acc = Math.exp(acc); break;
            case 'abs': acc = Math.abs(acc); break;
            default: return null;
        }
        if (!Number.isFinite(acc)) return null;
    }
    return round6(acc);
}

// Lo mismo que runSteps pero sobre el árbol: vacío si falta algún dato, si se divide entre cero o si el resultado no es un número (raíz de un negativo, logaritmo de cero…).
// Con SI o textos (exprIsRaw) el resultado puede ser un texto: las columnas pasan tal cual y solo se vuelven número donde se hace una cuenta o se compara con < > <= >=.
function runExpr(expr, get) {
    const raw = exprIsRaw(expr);
    const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : null) : (typeof v === 'string' ? toNumber(v) : null));
    const same = (l, r) => { // = y <>: dos números se comparan como números; lo demás como texto sin mayúsculas ni acentos (igual que las Reglas)
        const a = num(l); const b = num(r);
        if (a !== null && b !== null) return a === b;
        return foldText(l) === foldText(r);
    };
    const go = (node) => {
        if (node.col !== undefined) { if (raw) { const v = get(node.col); return isBlank(v) ? null : v; } return toNumber(get(node.col)); }
        if (node.value !== undefined) return node.value;
        if (node.text !== undefined) return node.text;
        if (node.bool !== undefined) return node.bool;
        if (node.cmp) { // una celda vacía no cumple ninguna comparación: solo «es distinto de» (y vacío = vacío)
            const l = go(node.l); const r = go(node.r);
            if (typeof l === 'boolean' || typeof r === 'boolean') return false;
            const lb = l === null || l === ''; const rb = r === null || r === '';
            if (lb || rb) return node.cmp === 'neq' ? lb !== rb : (node.cmp === 'eq' && lb && rb);
            if (node.cmp === 'eq') return same(l, r);
            if (node.cmp === 'neq') return !same(l, r);
            const a = num(l); const b = num(r);
            if (a === null || b === null) return false;
            return node.cmp === 'lt' ? a < b : (node.cmp === 'lte' ? a <= b : (node.cmp === 'gt' ? a > b : a >= b));
        }
        if (node.and) return node.and.every((x) => go(x) === true);
        if (node.or) return node.or.some((x) => go(x) === true);
        if (node.not !== undefined) return go(node.not) !== true;
        if (node.between || node.outside) {
            const list = node.between || node.outside;
            const x = num(go(list[0])); const a = num(go(list[1])); const b = num(go(list[2]));
            if (x === null || a === null || b === null) return false; // sin dato no está ni dentro ni fuera
            const lo = Math.min(a, b); const hi = Math.max(a, b);
            return node.between ? x >= lo && x <= hi : x < lo || x > hi;
        }
        if (node.blank !== undefined) { const v = go(node.blank); return v === null || v === ''; }
        if (node.when !== undefined) return go(go(node.when) === true ? node.then : node.else);
        let out;
        if (node.fn) {
            const a = node.args.map((x) => num(go(x)));
            if (a.some((x) => x === null)) return null;
            const x = a[0]; const y = a[1];
            switch (node.fn) {
                case 'pow': out = Math.pow(x, y); break;
                case 'min': out = Math.min(x, y); break;
                case 'max': out = Math.max(x, y); break;
                case 'logbase': if (!(x > 0) || !(y > 0) || y === 1) return null; out = Math.log(x) / Math.log(y); break;
                case 'round': { if (!Number.isInteger(y) || y < 0 || y > 10) return null; const f = 10 ** y; out = Math.round(x * f) / f; break; }
                case 'sqrt': if (x < 0) return null; out = Math.sqrt(x); break;
                case 'ln': if (!(x > 0)) return null; out = Math.log(x); break;
                case 'log10': if (!(x > 0)) return null; out = Math.log10(x); break;
                case 'exp': if (x > 700) return null; out = Math.exp(x); break;
                case 'abs': out = Math.abs(x); break;
                default: return null;
            }
        } else {
            const l = num(go(node.l)); if (l === null) return null;
            const r = num(go(node.r)); if (r === null) return null;
            switch (node.op) {
                case 'add': out = l + r; break;
                case 'sub': out = l - r; break;
                case 'mul': out = l * r; break;
                default: if (r === 0) return null; out = l / r;
            }
        }
        return Number.isFinite(out) ? out : null;
    };
    const result = go(expr);
    if (result === null || typeof result === 'boolean') return null;
    if (typeof result === 'string') return result !== '' ? result : null; // un texto vacío ("") es una celda vacía
    return Number.isFinite(result) ? round6(result) : null;
}

const isBlank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
const foldText = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function testCond(c, v) {
    const empty = isBlank(v);
    if (c.op === 'blankZero') return empty || toNumber(v) === 0; // «no tiene valor»: vacío o cero
    if (c.op === 'empty') return empty;
    if (c.op === 'notEmpty') return !empty;
    if (empty) return c.op === 'neq'; // una celda vacía no cumple una comparación; solo «es distinto de»
    if (c.op === 'contains') return foldText(v).includes(foldText(c.value));
    const n = toNumber(v);
    if (NUMERIC_COND_OPS.has(c.op) || c.op === 'between' || c.op === 'notBetween') {
        if (n === null) return false;
        if (c.op === 'notBetween') return n < Math.min(c.value, c.value2) || n > Math.max(c.value, c.value2); // fuera del rango (sin dato no está ni dentro ni fuera)
        if (c.op === 'lt') return n < c.value;
        if (c.op === 'lte') return n <= c.value;
        if (c.op === 'gt') return n > c.value;
        if (c.op === 'gte') return n >= c.value;
        return n >= Math.min(c.value, c.value2) && n <= Math.max(c.value, c.value2);
    }
    const cn = numericOf(c.value);
    const same = n !== null && cn !== null ? n === cn : foldText(v) === foldText(c.value);
    return c.op === 'eq' ? same : !same;
}
// el valor de un resultado: texto, número, lo que trae otra columna, o vacío
function resultOf(res, get) {
    if (!res || res.empty) return null;
    if (res.col !== undefined) { const v = get(res.col); return typeof v === 'number' ? round6(v) : (v === undefined ? null : v); }
    if (res.text !== undefined) return res.text;
    return res.value;
}
// la regla de bloque: recorre las columnas del bloque (de izquierda a derecha o al revés) y devuelve la primera donde se cumple la condición; ctx/limit resuelven el bloque (sin ellos no encuentra nada)
function scanHit(rule, get, ctx, limit) {
    const r = ctx ? ctx.rangeOf(rule.scan.from, rule.scan.to, limit) : null;
    if (!r) return null;
    const items = rule.scan.dir === 'desc' ? r.items.slice().reverse() : r.items;
    return items.find((o) => testCond(rule.scan.cond, get(o.key))) || null;
}
function runCriterion(def, get, ctx, limit) {
    for (const rule of def.rules) {
        if (rule.scan) {
            const hit = scanHit(rule, get, ctx, limit);
            if (!hit) continue;
            if (rule.result.name) return hit.label || hit.key;
            if (rule.result.found) { const v = get(hit.key); return typeof v === 'number' ? round6(v) : (v === undefined ? null : v); }
            return resultOf(rule.result, get);
        }
        const results = rule.conds.map((c) => testCond(c, get(c.col)));
        if (rule.join === 'or' ? results.some(Boolean) : results.every(Boolean)) return resultOf(rule.result, get);
    }
    return def.otherwise ? resultOf(def.otherwise, get) : null;
}
// La columna de bloque: junta las celdas de todos sus bloques (como en Excel) y aplica la función. Vacías/con dato/ceros cuentan celdas; suma, promedio, menor y mayor usan solo las que son número (y quedan vacías si no hay ninguna).
// «Si queda vacío» (ifEmpty): lo que se pone cuando el cálculo no dio nada; la otra columna cuenta solo si trae un número (si no, sigue vacío)
const ifEmptyValue = (alt, get) => (alt.kind === 'col' ? toNumber(get(alt.col)) : alt.value);
function runFnPiece(def, get, ctx, limit) {
    const cells = [];
    const items = [];
    for (const b of def.blocks) {
        const r = ctx ? ctx.blockItems(b, limit) : null;
        if (!r) return null; // un bloque que ya no se puede leer sigue vacío: «si queda vacío» solo vale cuando el cálculo SÍ se hizo
        r.items.forEach((o) => { cells.push(get(o.key)); items.push(o); });
    }
    const out = fnPieceValue(def, cells, items);
    return out === null && def.ifEmpty ? ifEmptyValue(def.ifEmpty, get) : out;
}
function fnPieceValue(def, allCells, items) {
    let cells = allCells;
    // el primer consumo (específicas de SGN): el primer mes con valor mayor que 0 sobre las celdas COMPLETAS del bloque; sin consumo queda vacío. El mes sale del nombre de la columna («Consumo mar-26» → «mar-26»); si el nombre no trae mes, queda vacío.
    if (FIRST_FNS.has(def.fn)) {
        const at = cells.findIndex((v) => { const n = toNumber(v); return n !== null && n > 0; });
        if (at < 0) return null;
        if (def.fn === 'pcVal') return toNumber(cells[at]);
        const o = items[at];
        if (def.fn === 'pcMes') return o && o.month ? BlockFormula.monthText(o.month) : null;
        return o && o.label ? String(o.label) : null;
    }
    // «desde su primer consumo»: cada renglón empieza en su primer mes mayor que 0 (los ceros y vacíos de antes no cuentan; los de en medio y los del final sí) y llega hasta el último
    if (def.fromFirst || def.fn === 'months') {
        const at = cells.findIndex((v) => { const n = toNumber(v); return n !== null && n > 0; });
        if (def.fn === 'months') return at < 0 ? 0 : cells.length - at;
        cells = at < 0 ? [] : cells.slice(at);
    }
    const blanks = cells.filter(isBlank).length;
    if (def.fn === 'blank') return blanks;
    if (def.fn === 'filled') return cells.length - blanks;
    if (def.fn === 'zero') return cells.filter((v) => !isBlank(v) && toNumber(v) === 0).length;
    // la condición opcional (solo las que…): una celda con dato que no es número solo cumple «distinto de»; una vacía nunca cumple
    const meets = (v) => {
        if (isBlank(v)) return false;
        const n = toNumber(v);
        if (n === null) return def.cond.op === 'neq';
        switch (def.cond.op) { case 'eq': return n === def.cond.value; case 'neq': return n !== def.cond.value; case 'lt': return n < def.cond.value; case 'lte': return n <= def.cond.value; case 'gt': return n > def.cond.value; default: return n >= def.cond.value; }
    };
    if (def.fn === 'meet') return cells.filter(meets).length;
    const nums = (def.cond ? cells.filter(meets) : cells).map(toNumber).filter((n) => n !== null);
    if (!nums.length) return null;
    if (def.fn === 'median') { const sorted = nums.slice().sort((a, b) => a - b); const mid = sorted.length >> 1; return sorted.length % 2 ? sorted[mid] : round6((sorted[mid - 1] + sorted[mid]) / 2); }
    // la moda (como MODA de Excel): el número que más se repite; si dos se repiten igual, el que sale primero; si ninguno se repite, queda vacía
    if (def.fn === 'mode') {
        const counts = new Map();
        nums.forEach((n) => counts.set(n, (counts.get(n) || 0) + 1));
        let best = null; let top = 1;
        counts.forEach((c, n) => { if (c > top) { top = c; best = n; } });
        return best;
    }
    if (def.fn === 'sum') return round6(nums.reduce((a, b) => a + b, 0));
    if (def.fn === 'avg') return round6(nums.reduce((a, b) => a + b, 0) / nums.length);
    return def.fn === 'min' ? Math.min(...nums) : Math.max(...nums);
}
// El valor de una pieza: un cálculo sobre columnas, el número de otra columna o un número escrito (vacío si la columna no trae número)
function runPiece(p, get, ctx, limit) {
    if (p.type === 'num') return p.value;
    if (p.type === 'col') return toNumber(get(p.col));
    return runFnPiece(p, get, ctx, limit);
}
// Las piezas se hacen de arriba hacia abajo (sin la prioridad de Excel): vacío si alguna pieza no tiene valor o si se divide entre cero. Un solo cálculo (lo de siempre) devuelve lo suyo sin cambios.
function runBlock(def, get, ctx, limit) {
    if (!Array.isArray(def.pieces)) return runFnPiece(def, get, ctx, limit);
    let acc = runPiece(def.pieces[0], get, ctx, limit);
    for (let i = 1; i < def.pieces.length; i += 1) {
        if (typeof acc !== 'number') return null; // vacío o un texto: no se opera
        const v = runPiece(def.pieces[i], get, ctx, limit);
        if (typeof v !== 'number') return null;
        switch (def.ops[i - 1]) {
            case 'add': acc += v; break;
            case 'sub': acc -= v; break;
            case 'mul': acc *= v; break;
            default: if (v === 0) return null; acc /= v;
        }
        if (!Number.isFinite(acc)) return null;
    }
    return acc === null ? null : (def.pieces.length === 1 ? acc : round6(acc));
}
// ---- pasos + reglas («Según el resultado, pongo…») ----------------------------------------------------------------------------------------------------------
// Los pasos dan el cálculo de arriba (CALC); las reglas se arman como un SI dentro de SI sobre el mismo árbol de la fórmula libre (public/AnOpRules.js, el mismo que usa la pantalla):
// así lo que se ve en la pestaña «Fórmula» y en Excel es lo mismo que se calcula.
const opFullTree = AnOpRules.fullTree;
function runOpRules(c, get) {
    const calc = runSteps(c.steps, get); // el cálculo de arriba, ya redondeado como lo sería el resultado de los pasos
    return runExpr(AnOpRules.rulesTree(c), (key) => (key === CALC ? calc : get(key)));
}
const opRulesText = AnOpRules.hasText;
const runColumn = (c, get, ctx, limit) => {
    if (c.kind === 'comment' || c.kind === 'select') return null; // una columna de comentarios o de selección la llena el servidor con lo que se escribió o se eligió
    if (c.kind === 'criterion') return runCriterion(c, get, ctx, limit);
    if (c.kind === 'block') return runBlock(c, get, ctx, limit);
    if (c.rules) return runOpRules(c, get);
    return c.expr ? runExpr(c.expr, get) : runSteps(c.steps, get);
};
const formulaOfColumn = (c, letterOf, ctx, limit) => {
    if (c.kind === 'comment' || c.kind === 'select') return '';
    if (c.kind === 'criterion') return formulaOfCriterion(c, letterOf, ctx, limit);
    if (c.kind === 'block') return formulaOfBlock(c, ctx, limit, letterOf);
    if (c.rules) return formulaOfExpr(opFullTree(c), letterOf);
    return c.expr ? formulaOfExpr(c.expr, letterOf) : formulaOfSteps(c.steps, letterOf);
};

const addedKey = (c) => `a_${c.id}`;
// Las columnas que se agregan al final del archivo: [{ key, group: 'added', id, kind, label, cls, color, decimals, formula }]
function addedColumnDefs(added, baseColumns) {
    const keys = baseColumns.map((c) => c.key);
    const all = [...keys, ...added.map(addedKey)];
    const letterOf = (key) => { const i = all.indexOf(key); return i < 0 ? '' : columnLetter(i); };
    const ctx = makeContext(added, baseColumns);
    return added.map((c, i) => ({
        key: addedKey(c), group: 'added', id: c.id, kind: c.kind, label: c.name, cls: c.cls || '', color: c.cls ? c.color : null, decimals: c.decimals, ...(c.kind === 'select' ? { options: c.options } : {}), ...(blockIsText(c) || (c.kind === 'op' && ((c.expr && exprIsText(c.expr)) || (c.rules && opRulesText(c)))) ? { text: true } : {}),
        letter: columnLetter(baseColumns.length + i), formula: formulaOfColumn(c, (key) => (all.indexOf(key) < i + baseColumns.length ? letterOf(key) : ''), ctx, baseColumns.length + i),
    }));
}
// A cada renglón (arreglo de valores en el orden de baseColumns) le agrega lo calculado, en el orden de `added`; una columna agregada puede usar las anteriores.
function applyAdded(added, baseColumns, rows) {
    if (!added.length) return rows;
    const index = new Map(baseColumns.map((c, i) => [c.key, i]));
    const ctx = makeContext(added, baseColumns);
    return rows.map((row) => {
        const extra = [];
        const get = (key) => {
            if (index.has(key)) return row[index.get(key)];
            const at = added.findIndex((c) => addedKey(c) === key);
            return at >= 0 && at < extra.length ? extra[at] : null;
        };
        added.forEach((c, k) => { extra.push(runColumn(c, get, ctx, baseColumns.length + k)); });
        return row.concat(extra);
    });
}

module.exports = { SELECT_COLORS, MAX_OPTIONS, normalizeOptions, normalizeExpr, exprIsText, MAX_EXPR_CONDS, runExpr, formulaOfExpr, MAX_ADDED, MAX_STEPS, MAX_RULES, MAX_BLOCKS, MAX_PIECES, BLOCK_FNS, normalizePieces, piecesOf, normalizeClassColor, normalizeAdded, columnLetter, formulaOfSteps, formulaOfCriterion, formulaOfBlock, runSteps, runCriterion, runBlock, makeContext, addedColumnDefs, applyAdded, addedKey, testCond };
