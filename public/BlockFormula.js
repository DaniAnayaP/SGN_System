// «Fórmulas por filas» (Daniel, 2026-11-28): escribir la fórmula en vez de armar las filas. Este analizador lee una fórmula de Excel en español (=SUMA(H2:AK2)+PROMEDIO(P2:AA2)) y la convierte en las MISMAS piezas
// que guarda el análisis ({ pieces, ops }, ver analysisAdded.js): se hacen de arriba hacia abajo, así que solo acepta lo que las filas pueden mostrar (una cadena de izquierda a derecha); si la fórmula mezcla prioridades
// (A + B × C, donde el × se haría primero) o agrupa algo a la derecha, devuelve un aviso para que la persona la acomode. Es cálculo puro (sin DOM): se prueba en Node.
// parse(texto, cols) → { pieces, ops } o { err: [código, dato1, dato2] }; cols = las columnas del archivo en orden: [{ key, letter, usable }] (usable = puede entrar en una fórmula; las de referencia y comentarios no).
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.BlockFormula = factory();
}(typeof self !== 'undefined' ? self : this, () => {
    const MAX_PIECES = 10;
    // función de Excel → cálculo del análisis
    const FUNCS = { SUMA: 'sum', PROMEDIO: 'avg', MIN: 'min', MAX: 'max', MEDIANA: 'median', CONTARA: 'filled', 'CONTAR.BLANCO': 'blank', 'CONTAR.SI': 'cs', 'SUMAR.SI': 'sumsi', 'PROMEDIO.SI': 'avgsi', 'MIN.SI.CONJUNTO': 'minsi', 'MAX.SI.CONJUNTO': 'maxsi' };
    const OP_NAME = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div' };
    const CRIT_OPS = { '>=': 'gte', '<=': 'lte', '<>': 'neq', '>': 'gt', '<': 'lt', '=': 'eq' };
    const fail = (code, a, b) => { throw { code, a, b }; };

    function tokenize(src) {
        const toks = [];
        let i = 0;
        while (i < src.length) {
            const c = src[i];
            if (/\s/.test(c)) { i += 1; continue; }
            if (c === '"') { const j = src.indexOf('"', i + 1); if (j < 0) fail('QUOTE'); toks.push({ k: 'str', v: src.slice(i + 1, j) }); i = j + 1; continue; }
            const rest = src.slice(i);
            let m;
            if ((m = /^\d+(?:[.,]\d+)?/.exec(rest))) { toks.push({ k: 'num', v: Number(m[0].replace(',', '.')) }); i += m[0].length; continue; }
            if ((m = /^[A-Za-z]{1,3}\d+:[A-Za-z]{1,3}\d+/.exec(rest))) { toks.push({ k: 'rng', v: m[0] }); i += m[0].length; continue; }
            if ((m = /^[A-Za-z]{1,3}\d+(?![\w.(])/.exec(rest))) { toks.push({ k: 'ref', v: m[0] }); i += m[0].length; continue; }
            if ((m = /^[A-Za-z]+(?:\.[A-Za-z]+)*/.exec(rest))) { toks.push({ k: 'id', v: m[0].toUpperCase() }); i += m[0].length; continue; }
            if ('()+-*/;,'.includes(c)) { toks.push({ k: c }); i += 1; continue; }
            if (c === '×') { toks.push({ k: '*' }); i += 1; continue; }
            if (c === '÷') { toks.push({ k: '/' }); i += 1; continue; }
            if (c === '−') { toks.push({ k: '-' }); i += 1; continue; }
            fail(c === ':' ? 'COLON' : 'CHAR', c);
        }
        return toks;
    }

    // el árbol con la prioridad de siempre (× ÷ antes que + −); después se revisa que sea una cadena de izquierda a derecha
    function parseTree(tokens) {
        let p = 0;
        const peek = () => tokens[p];
        const take = (k) => { const t = tokens[p]; if (!t || t.k !== k) return null; p += 1; return t; };
        const expr = () => {
            let l = term();
            for (let t = peek(); t && (t.k === '+' || t.k === '-'); t = peek()) { p += 1; l = { t: 'bin', op: t.k, l, r: term() }; }
            return l;
        };
        const term = () => {
            let l = factor();
            for (let t = peek(); t && (t.k === '*' || t.k === '/'); t = peek()) { p += 1; l = { t: 'bin', op: t.k, l, r: factor() }; }
            return l;
        };
        const factor = () => {
            const t = peek();
            if (!t) fail('INCOMPLETE');
            if (t.k === '-') { p += 1; const x = factor(); if (x.t !== 'num') fail('NEG'); return { t: 'num', v: -x.v }; }
            if (t.k === 'num') { p += 1; return { t: 'num', v: t.v }; }
            if (t.k === 'str') { p += 1; return { t: 'str', v: t.v }; }
            if (t.k === 'rng') { p += 1; return { t: 'rng', v: t.v }; }
            if (t.k === 'ref') { p += 1; return { t: 'ref', v: t.v }; }
            if (t.k === '(') { p += 1; const e = expr(); if (!take(')')) fail('PAREN'); return e; }
            if (t.k === 'id') {
                p += 1;
                if (!take('(')) { if (/^[A-Z]{1,3}$/.test(t.v)) fail('ROWMISS', t.v); fail('FNPAREN', t.v); }
                const args = [];
                if (!take(')')) { do { args.push(expr()); } while (take(';') || take(',')); if (!take(')')) fail('FNCLOSE', t.v); }
                return { t: 'fn', name: t.v, args };
            }
            return fail('UNEXPECTED', t.v !== undefined ? String(t.v) : t.k);
        };
        const tree = expr();
        if (p < tokens.length) { const t = tokens[p]; fail('EXTRA', t.v !== undefined ? String(t.v) : t.k); }
        return tree;
    }

    function parse(text, cols) {
        let src = String(text === null || text === undefined ? '' : text).trim();
        if (src[0] === '=') src = src.slice(1);
        if (!src.trim()) return { err: ['EMPTY'] };
        const byLetter = new Map((cols || []).map((c) => [String(c.letter).toUpperCase(), c]));
        const usable = (cols || []).filter((c) => c.usable);
        const refCol = (txt) => {
            const m = /^([A-Za-z]+)(\d+)$/.exec(txt);
            if (!m) fail('NOTCELL', txt);
            if (Number(m[2]) !== 2) fail('ROW');
            const col = byLetter.get(m[1].toUpperCase());
            if (!col) fail('COLNONE', m[1].toUpperCase(), usable.length ? `${usable[0].letter}→${usable[usable.length - 1].letter}` : '');
            if (!col.usable) fail('COLUNUSABLE', m[1].toUpperCase());
            return col.key;
        };
        const blockOf = (n) => {
            if (n.t === 'ref') { const k = refCol(n.v); return { from: k, to: k }; }
            if (n.t !== 'rng') fail('RANGEONLY');
            const [a, b] = n.v.split(':');
            return { from: refCol(a), to: refCol(b) };
        };
        const critOf = (n) => {
            if (n.t === 'num') return { op: 'eq', value: n.v };
            if (n.t === 'str') {
                const m = /^\s*(>=|<=|<>|>|<|=)?\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(n.v);
                if (!m) fail('CRIT');
                return { op: CRIT_OPS[m[1] || '='], value: Number(m[2].replace(',', '.')) };
            }
            return fail('CRITQUOTE');
        };
        const sameRange = (x, y) => x.t === y.t && x.v.toUpperCase() === y.v.toUpperCase();
        const toPiece = (n) => {
            if (n.t === 'num') return { type: 'num', value: n.v };
            if (n.t === 'ref') return { type: 'col', col: refCol(n.v) };
            if (n.t === 'rng') fail('RANGEOUT', n.v);
            if (n.t !== 'fn') fail('UNKNOWN');
            const kind = FUNCS[n.name];
            if (!kind) fail('FN', n.name);
            const a = n.args;
            if (!a.length) fail('FNARGS', n.name);
            if (kind === 'cs' || kind === 'sumsi' || kind === 'avgsi') {
                if (a.length !== 2) fail('FNCOND', n.name);
                const blocks = [blockOf(a[0])]; const c = critOf(a[1]);
                if (kind === 'cs') return c.op === 'eq' && c.value === 0 ? { type: 'fn', fn: 'zero', blocks } : { type: 'fn', fn: 'meet', blocks, cond: c };
                return { type: 'fn', fn: kind === 'sumsi' ? 'sum' : 'avg', blocks, cond: c };
            }
            if (kind === 'minsi' || kind === 'maxsi') {
                if (a.length !== 3 || !sameRange(a[0], a[1])) fail('FNCOND3', n.name);
                return { type: 'fn', fn: kind === 'minsi' ? 'min' : 'max', blocks: [blockOf(a[0])], cond: critOf(a[2]) };
            }
            return { type: 'fn', fn: kind, blocks: a.map(blockOf) };
        };
        // Una pieza con VARIOS bloques se escribe en Excel como una suma de cuentas iguales (CONTAR.BLANCO(C2:D2)+CONTAR.BLANCO(H2)); al leerla de nuevo vuelve a ser una sola pieza con sus bloques.
        const MERGE_FNS = ['blank', 'zero', 'meet', 'sum', 'filled'];
        const mergeAdd = (n) => {
            const leaves = [];
            const walk = (x) => { if (x.t === 'bin' && x.op === '+') { walk(x.l); walk(x.r); } else leaves.push(x); };
            walk(n);
            if (leaves.length < 2 || leaves.some((l) => l.t !== 'fn')) return null;
            const ps = leaves.map(toPiece);
            const first = ps[0];
            if (!MERGE_FNS.includes(first.fn) || !ps.every((p) => p.type === 'fn' && p.fn === first.fn && JSON.stringify(p.cond || null) === JSON.stringify(first.cond || null))) return null;
            return { ...first, blocks: ps.flatMap((p) => p.blocks) };
        };
        // el promedio con condición de varios bloques: (SUMAR.SI(a)+SUMAR.SI(b))/(CONTAR.SI(a)+CONTAR.SI(b)) con la misma condición
        const avgRatio = (n) => {
            if (n.t !== 'bin' || n.op !== '/') return null;
            const side = (x) => (x.t === 'bin' ? mergeAdd(x) : (x.t === 'fn' ? toPiece(x) : null));
            const top = side(n.l); const bottom = side(n.r);
            if (!top || !bottom || top.fn !== 'sum' || bottom.fn !== 'meet' || !top.cond || JSON.stringify(top.cond) !== JSON.stringify(bottom.cond) || JSON.stringify(top.blocks) !== JSON.stringify(bottom.blocks)) return null;
            return { type: 'fn', fn: 'avg', blocks: top.blocks, cond: top.cond };
        };
        // una cadena de izquierda a derecha: cada operación usa lo que ya se hizo (la izquierda) y una pieza suelta (la derecha)
        const chainOf = (n) => {
            const whole = avgRatio(n);
            if (whole) return { pieces: [whole], ops: [] };
            if (n.t !== 'bin') return { pieces: [toPiece(n)], ops: [] };
            const c = chainOf(n.l);
            let right;
            if (n.r.t === 'bin') { right = mergeAdd(n.r) || avgRatio(n.r); if (!right) fail('GROUP'); } else right = toPiece(n.r);
            c.pieces.push(right); c.ops.push(OP_NAME[n.op]);
            return c;
        };
        try {
            const chain = chainOf(parseTree(tokenize(src)));
            if (chain.pieces.length > MAX_PIECES) fail('TOOMANY', MAX_PIECES);
            return chain;
        } catch (e) {
            if (e && e.code) return { err: [e.code, e.a, e.b] };
            throw e;
        }
    }
    return { parse, FUNCS, MAX_PIECES };
}));
