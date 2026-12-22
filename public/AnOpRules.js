// «Paso a paso con condiciones» (Daniel, 2026-12-09, pieza 2 de Análisis): al final de los pasos de una operación, «Según el resultado, pongo…» = reglas «si… entonces…» que pueden mirar
// el cálculo de arriba (CALC) además de las columnas. Este archivo es cálculo puro (sin pantalla): lo usan igual el servidor (analysisAdded.js: el motor y la fórmula de Excel) y la pantalla
// (CmAnalisis.js: la pestaña «Fórmula»), así lo que se ve es siempre lo mismo que se calcula.
// Las reglas se arman como un SI dentro de SI sobre el árbol de la fórmula libre ({ when, then, else }); el cálculo de arriba entra en cada lugar donde dice CALC.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AnOpRules = factory();
}(typeof self !== 'undefined' ? self : this, () => {
    const CALC = '@calc';
    const EXPR_OPS = new Set(['add', 'sub', 'mul', 'div']);
    const numericOf = (v) => { // lo mismo que numericOf de analysisAdded.js
        if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) return null;
        const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
        return Number.isFinite(n) && Math.abs(n) <= 1e12 ? n : null;
    };
    const argTree = (arg) => (arg.col !== undefined ? { col: arg.col } : { value: arg.value });
    // los pasos (start + operaciones) como árbol: lo mismo que se calcula paso por paso
    function stepsTree(steps) {
        let acc = null;
        steps.forEach((s) => {
            if (s.op === 'start') acc = argTree(s.arg);
            else if (EXPR_OPS.has(s.op)) acc = { op: s.op, l: acc, r: argTree(s.arg) };
            else acc = { fn: s.op, args: s.arg ? [acc, argTree(s.arg)] : [acc] };
        });
        return acc;
    }
    // una condición de una regla como árbol (la columna puede ser CALC)
    function condTree(c) {
        const x = { col: c.col };
        const vt = (v) => (typeof v === 'number' ? { value: v } : (numericOf(v) !== null ? { value: numericOf(v) } : { text: v }));
        switch (c.op) {
            case 'lt': case 'lte': case 'gt': case 'gte': return { cmp: c.op, l: x, r: { value: c.value } };
            case 'eq': case 'neq': return { cmp: c.op, l: x, r: vt(c.value) };
            case 'between': return { between: [x, { value: c.value }, { value: c.value2 }] };
            case 'notBetween': return { outside: [x, { value: c.value }, { value: c.value2 }] };
            case 'empty': return { blank: x };
            case 'notEmpty': return { not: { blank: x } };
            default: return { or: [{ blank: x }, { cmp: 'eq', l: x, r: { value: 0 } }] }; // blankZero: «no tiene valor» = vacío o cero
        }
    }
    const resultTree = (r) => (r.calc ? { col: CALC } : (r.empty ? { text: '' } : (r.col !== undefined ? { col: r.col } : (r.text !== undefined ? { text: r.text } : { value: r.value }))));
    const cache = new WeakMap();
    // las reglas como un SI dentro de SI (con CALC donde va el cálculo de arriba); si ninguna se cumple, `otherwise` (por omisión, el cálculo de arriba)
    function rulesTree(def) {
        let tree = cache.get(def);
        if (!tree) {
            tree = resultTree(def.otherwise || { calc: true });
            for (let i = def.rules.length - 1; i >= 0; i -= 1) {
                const rule = def.rules[i];
                const cond = rule.conds.length === 1 ? condTree(rule.conds[0]) : { [rule.join === 'or' ? 'or' : 'and']: rule.conds.map(condTree) };
                tree = { when: cond, then: resultTree(rule.result), else: tree };
            }
            cache.set(def, tree);
        }
        return tree;
    }
    // el árbol completo con el cálculo de arriba puesto donde dice CALC
    const withCalc = (node, calc) => {
        if (!node || typeof node !== 'object') return node;
        if (Array.isArray(node)) return node.map((x) => withCalc(x, calc));
        if (node.col === CALC) return calc;
        const out = {};
        Object.keys(node).forEach((k) => { out[k] = withCalc(node[k], calc); });
        return out;
    };
    const fullTree = (def) => withCalc(rulesTree(def), stepsTree(def.steps));
    // ¿alguna regla (o el «si ninguna») pone un texto escrito? Entonces la columna es de texto
    const hasText = (def) => [...(def.rules || []).map((r) => r.result), def.otherwise].some((r) => r && r.text !== undefined && r.text !== '');
    return { CALC, stepsTree, condTree, resultTree, rulesTree, withCalc, fullTree, hasText, numericOf };
}));
