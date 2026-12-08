// «Fórmulas por filas» (Daniel, 2026-11-28): escribir la fórmula en vez de armar las filas. Este analizador lee una fórmula de Excel en español (=SUMA(H2:AK2)+PROMEDIO(P2:AA2)) y la convierte en las MISMAS piezas
// que guarda el análisis ({ pieces, ops }, ver analysisAdded.js): se hacen de arriba hacia abajo, así que solo acepta lo que las filas pueden mostrar (una cadena de izquierda a derecha); si la fórmula mezcla prioridades
// (A + B × C, donde el × se haría primero) o agrupa algo a la derecha, devuelve un aviso para que la persona la acomode. Es cálculo puro (sin DOM): se prueba en Node.
// parse(texto, cols) → { pieces, ops } o { err: [código, dato1, dato2] }; cols = las columnas del archivo en orden: [{ key, letter, usable }] (usable = puede entrar en una fórmula; las de referencia y comentarios no).
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.BlockFormula = factory();
}(typeof self !== 'undefined' ? self : this, () => {
    const MAX_PIECES = 10;
    // ---- los meses por NOMBRE (Daniel, 2026-11-30): «jun-24», «junio 2024», «2024-06»; una columna dice su mes al final de su nombre («Consumo jun-24») ----
    const MONTH_NAMES = { ene: 1, enero: 1, jan: 1, january: 1, feb: 2, febrero: 2, february: 2, mar: 3, marzo: 3, march: 3, abr: 4, abril: 4, apr: 4, april: 4, may: 5, mayo: 5, jun: 6, junio: 6, june: 6, jul: 7, julio: 7, july: 7, ago: 8, agosto: 8, aug: 8, august: 8, sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9, oct: 10, octubre: 10, october: 10, nov: 11, noviembre: 11, november: 11, dic: 12, diciembre: 12, dec: 12, december: 12 };
    const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const foldName = (s) => String(s === null || s === undefined ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s._\/-]+/g, ' ').trim();
    const periodOf = (y, m) => (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 ? `${y}-${String(m).padStart(2, '0')}` : null);
    const fullYear = (y) => (y < 100 ? 2000 + y : y);
    // un texto que ES un mes → 'AAAA-MM' (o null)
    function monthOfText(text) {
        const f = foldName(text);
        let m = /^(\d{4}) (\d{1,2})$/.exec(f); if (m) return periodOf(Number(m[1]), Number(m[2]));
        m = /^(\d{1,2}) (\d{4})$/.exec(f); if (m) return periodOf(Number(m[2]), Number(m[1]));
        m = /^([a-z]+) (\d{4}|\d{2})$/.exec(f); if (m && MONTH_NAMES[m[1]]) return periodOf(fullYear(Number(m[2])), MONTH_NAMES[m[1]]);
        m = /^(\d{4}) ([a-z]+)$/.exec(f); if (m && MONTH_NAMES[m[2]]) return periodOf(Number(m[1]), MONTH_NAMES[m[2]]);
        return null;
    }
    // el mes que dice el nombre de una columna al final («Consumo jun-24», «Cons. ene-25»); null si no dice uno
    function monthOfLabel(label) {
        const whole = monthOfText(label);
        if (whole) return whole;
        const f = foldName(label);
        let m = /(?:^| )([a-z]+) (\d{4}|\d{2})$/.exec(f); if (m && MONTH_NAMES[m[1]]) return periodOf(fullYear(Number(m[2])), MONTH_NAMES[m[1]]);
        m = /(?:^| )(\d{4}) (\d{1,2})$/.exec(f); if (m) return periodOf(Number(m[1]), Number(m[2]));
        return null;
    }
    // 'AAAA-MM' → «jun-24»
    const monthText = (period) => { const m = /^(\d{4})-(\d{2})$/.exec(String(period)); return m ? `${MONTH_SHORT[Number(m[2]) - 1]}-${m[1].slice(2)}` : String(period); };
    const LAST_WORDS = new Set(['ultimo', 'ultima', 'ultimo mes', 'ultima fecha', 'last']);
    // función de Excel → cálculo del análisis
    const FUNCS = { SUMA: 'sum', PROMEDIO: 'avg', MIN: 'min', MAX: 'max', MEDIANA: 'median', MODA: 'mode', 'MODA.UNO': 'mode', 'PRIMER.CONSUMO.MES': 'pcMes', 'PRIMER.CONSUMO.COLUMNA': 'pcCol', 'PRIMER.CONSUMO.VALOR': 'pcVal', CONTARA: 'filled', 'CONTAR.BLANCO': 'blank', 'CONTAR.SI': 'cs', 'SUMAR.SI': 'sumsi', 'PROMEDIO.SI': 'avgsi', 'MIN.SI.CONJUNTO': 'minsi', 'MAX.SI.CONJUNTO': 'maxsi' };
    const OP_NAME = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div' };
    const CRIT_OPS = { '>=': 'gte', '<=': 'lte', '<>': 'neq', '>': 'gt', '<': 'lt', '=': 'eq' };
    const fail = (code, a, b) => { throw { code, a, b }; };
    // ¿la pieza da un TEXTO? (el mes o la columna del primer consumo, o un texto cuando queda vacía)
    const isTextPiece = (p) => p && p.type === 'fn' && (p.fn === 'pcMes' || p.fn === 'pcCol' || (p.ifEmpty && p.ifEmpty.kind === 'text'));

    function tokenize(src) {
        const toks = [];
        let i = 0;
        while (i < src.length) {
            const c = src[i];
            if (/\s/.test(c)) { i += 1; continue; }
            if (c === '"') { // el texto entre comillas; dentro, dos comillas seguidas son una comilla (como en Excel)
                let j = i + 1; let v = '';
                for (;;) { const k = src.indexOf('"', j); if (k < 0) fail('QUOTE'); v += src.slice(j, k); if (src[k + 1] === '"') { v += '"'; j = k + 2; } else { j = k + 1; break; } }
                toks.push({ k: 'str', v }); i = j; continue;
            }
            const rest = src.slice(i);
            let m;
            if (c === '[') { const j = src.indexOf(']', i + 1); if (j < 0) fail('BRACKET'); toks.push({ k: 'name', v: src.slice(i + 1, j).trim() }); i = j + 1; continue; }
            if (c === ':' && toks.length && toks[toks.length - 1].k === 'name') { toks.push({ k: ':' }); i += 1; continue; }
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
            if (t.k === 'name') { p += 1; if (take(':')) { const t2 = take('name'); if (!t2) fail('COLON'); return { t: 'nrng', a: t.v, b: t2.v }; } return { t: 'nref', v: t.v }; }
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
        // por NOMBRE: «[jun-24]:[oct-26]» (meses, en orden de fechas; «[último]» = el último mes que haya), «[Consumo jun-24]» (una columna por su nombre) — no dependen del lugar de las columnas
        const monthOf = (c) => c.month || monthOfLabel(c.label);
        const colByLabel = (txt) => { const f = foldName(txt); const hits = usable.filter((c) => foldName(c.label) === f); if (hits.length > 1) fail('NAMEDUP', txt); return hits[0] || null; };
        const needMonth = (period, txt) => { if (!usable.some((c) => monthOf(c) === period)) fail('MONTHNONE', txt); return period; };
        const blockOf = (n) => {
            if (n.t === 'nref') {
                const m = monthOfText(n.v);
                if (m) return { mode: 'months', from: needMonth(m, n.v), to: m };
                const c = colByLabel(n.v); if (!c) fail('NAMENONE', n.v);
                return { mode: 'names', keys: [c.key] };
            }
            if (n.t === 'nrng') {
                const a = monthOfText(n.a); const last = LAST_WORDS.has(foldName(n.b)); const b = last ? null : monthOfText(n.b);
                if (a && (last || b)) { needMonth(a, n.a); if (b) needMonth(b, n.b); return { mode: 'months', from: a, to: last ? null : b }; }
                const ca = colByLabel(n.a); if (!ca) fail('NAMENONE', n.a);
                const cb = colByLabel(n.b); if (!cb) fail('NAMENONE', n.b);
                return { from: ca.key, to: cb.key };
            }
            if (n.t === 'ref') { const k = refCol(n.v); return { from: k, to: k }; }
            if (n.t !== 'rng') fail('RANGEONLY');
            const [a, b] = n.v.split(':');
            return { from: refCol(a), to: refCol(b) };
        };
        // DESDE.CONSUMO(rango; …): el recorte desde el primer valor mayor que 0 de cada renglón hasta el final; se usa DENTRO de una función (SUMA(DESDE.CONSUMO(…)))
        const isFrom = (x) => x && x.t === 'fn' && x.name === 'DESDE.CONSUMO';
        const unwrapFrom = (x) => { if (!x.args.length) fail('FNARGS', x.name); return x.args; };
        const critOf = (n) => {
            if (n.t === 'num') return { op: 'eq', value: n.v };
            if (n.t === 'str') {
                const m = /^\s*(>=|<=|<>|>|<|=)?\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(n.v);
                if (!m) fail('CRIT');
                return { op: CRIT_OPS[m[1] || '='], value: Number(m[2].replace(',', '.')) };
            }
            return fail('CRITQUOTE');
        };
        const sameRange = (x, y) => JSON.stringify(x) === JSON.stringify(y);
        const toPiece = (n) => {
            if (n.t === 'num') return { type: 'num', value: n.v };
            if (n.t === 'ref') return { type: 'col', col: refCol(n.v) };
            if (n.t === 'rng') fail('RANGEOUT', n.v);
            if (n.t !== 'fn') fail('UNKNOWN');
            if (n.name === 'DESDE.CONSUMO') fail('FROMOUT');
            if (n.name === 'COLUMNAS') {
                if (n.args.length !== 1 || !isFrom(n.args[0])) fail('COLSFROM');
                return { type: 'fn', fn: 'months', blocks: unwrapFrom(n.args[0]).map(blockOf) };
            }
            // SI.VACIO(cálculo; alterno): lo que se pone cuando el cálculo queda vacío; el alterno es un número, un texto entre comillas o una celda del renglón 2 (otra columna)
            if (n.name === 'SI.VACIO') {
                if (n.args.length !== 2) fail('IFEMPTY', n.name);
                const inner = toPiece(n.args[0]);
                if (inner.type !== 'fn') fail('IFEMPTY', n.name);
                const alt = n.args[1];
                let ifEmpty;
                if (alt.t === 'num') ifEmpty = { kind: 'num', value: alt.v };
                else if (alt.t === 'str') { if (!alt.v.trim()) fail('IFEMPTY', n.name); ifEmpty = { kind: 'text', value: alt.v }; }
                else if (alt.t === 'ref') ifEmpty = { kind: 'col', col: refCol(alt.v) };
                else fail('IFEMPTY', n.name);
                if (inner.ifEmpty) fail('IFEMPTY', n.name);
                return { ...inner, ifEmpty };
            }
            const kind = FUNCS[n.name];
            if (!kind) fail('FN', n.name);
            const a = n.args;
            if (!a.length) fail('FNARGS', n.name);
            // el primer argumento puede ser DESDE.CONSUMO(…): una sola secuencia de columnas (recortada por renglón), no varias por separado
            const flag = (p, wrapped) => (wrapped ? { ...p, fromFirst: true } : p);
            if (kind === 'cs' || kind === 'sumsi' || kind === 'avgsi') {
                if (a.length !== 2) fail('FNCOND', n.name);
                const wrapped = isFrom(a[0]);
                const blocks = wrapped ? unwrapFrom(a[0]).map(blockOf) : [blockOf(a[0])]; const c = critOf(a[1]);
                if (kind === 'cs') return flag(c.op === 'eq' && c.value === 0 ? { type: 'fn', fn: 'zero', blocks } : { type: 'fn', fn: 'meet', blocks, cond: c }, wrapped);
                return flag({ type: 'fn', fn: kind === 'sumsi' ? 'sum' : 'avg', blocks, cond: c }, wrapped);
            }
            if (kind === 'minsi' || kind === 'maxsi') {
                if (a.length !== 3 || !sameRange(a[0], a[1])) fail('FNCOND3', n.name);
                const wrapped = isFrom(a[0]);
                return flag({ type: 'fn', fn: kind === 'minsi' ? 'min' : 'max', blocks: wrapped ? unwrapFrom(a[0]).map(blockOf) : [blockOf(a[0])], cond: critOf(a[2]) }, wrapped);
            }
            if (a.some(isFrom)) {
                if (a.length !== 1) fail('FROMMIX');
                if (kind === 'pcMes' || kind === 'pcCol' || kind === 'pcVal') fail('FROMFIRSTFN', n.name); // ya buscan el primer consumo: no llevan DESDE.CONSUMO
                return { type: 'fn', fn: kind, blocks: unwrapFrom(a[0]).map(blockOf), fromFirst: true };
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
            if (!MERGE_FNS.includes(first.fn) || !ps.every((p) => p.type === 'fn' && p.fn === first.fn && !p.fromFirst && !first.fromFirst && !p.ifEmpty && !first.ifEmpty && JSON.stringify(p.cond || null) === JSON.stringify(first.cond || null))) return null;
            return { ...first, blocks: ps.flatMap((p) => p.blocks) };
        };
        // el promedio con condición de varios bloques: (SUMAR.SI(a)+SUMAR.SI(b))/(CONTAR.SI(a)+CONTAR.SI(b)) con la misma condición
        const avgRatio = (n) => {
            if (n.t !== 'bin' || n.op !== '/') return null;
            const side = (x) => (x.t === 'bin' ? mergeAdd(x) : (x.t === 'fn' ? toPiece(x) : null));
            const top = side(n.l); const bottom = side(n.r);
            if (!top || !bottom || top.fromFirst || bottom.fromFirst || top.ifEmpty || bottom.ifEmpty || top.fn !== 'sum' || bottom.fn !== 'meet' || !top.cond || JSON.stringify(top.cond) !== JSON.stringify(bottom.cond) || JSON.stringify(top.blocks) !== JSON.stringify(bottom.blocks)) return null;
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
            if (chain.pieces.length > 1 && chain.pieces.some(isTextPiece)) fail('TEXTALONE'); // el mes, la columna o un texto de «si queda vacío» van solos en la columna
            return chain;
        } catch (e) {
            if (e && e.code) return { err: [e.code, e.a, e.b] };
            throw e;
        }
    }
    return { parse, FUNCS, MAX_PIECES, monthOfText, monthOfLabel, monthText };
}));
