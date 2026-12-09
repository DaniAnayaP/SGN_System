// «Dónde estoy en la fórmula» + avisos de rangos (Daniel, 2026-12-09, «Sí a las recomendaciones, hazlo todo junto»). Este archivo es cálculo puro (sin DOM): se prueba en Node.
//   · parseFormula(texto, letras, ctx): lee la fórmula escrita (=H*I, =SI(AM>180;"Mayor";"Menor")…) y devuelve { steps } (pasos de siempre), { expr, notes, maps } (fórmula libre + avisos de rangos) o
//     { err: [código, dato, número], at, params, fix }; at = el lugar exacto del problema en el texto { s, e } (para subrayarlo) y fix = el arreglo seguro (si lo hay) que la persona aplica con un clic.
//   · scan / contextAt / sigParts: el cuadrito del dato donde está el cursor (como el de Excel) y los paréntesis con su pareja.
//   · analyzeTree / analyzeItems: los rangos de una cadena de SI (o de las Reglas): se empalman, no se consideraron, nunca se cumplen. Solo analiza comparaciones de UNA columna contra números.
// Antes vivía en CmAnalisis.js (parseFormula de «SI con muchas condiciones»); el cálculo del servidor (analysisAdded.js) no cambia.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AnFormula = factory();
}(typeof self !== 'undefined' ? self : this, () => {
    // ---- las funciones que entiende la fórmula (el mismo nombre de Excel en español que escribe formulaOfSteps en el servidor) ----
    const FX_FUNCS = { ABS: ['abs', 1], RAIZ: ['sqrt', 1], LN: ['ln', 1], LOG10: ['log10', 1], EXP: ['exp', 1], REDONDEAR: ['round', 2], POTENCIA: ['pow', 2], MIN: ['min', 2], MAX: ['max', 2], LOG: ['logbase', 2] };
    const FX_NAME_OF = Object.fromEntries(Object.entries(FX_FUNCS).map(([name, [op]]) => [op, name]));
    const OPS_VALUE_ONLY = new Set(['logbase', 'round']); // llevan solo un número como segundo dato
    const FX_LOGIC = new Set(['SI', 'SI.CONJUNTO', 'Y', 'O', 'NO', 'ENTRE', 'FUERA.DE', 'ESBLANCO']);
    const FX_CMP = { '>': 'gt', '>=': 'gte', '=>': 'gte', '<': 'lt', '<=': 'lte', '=<': 'lte', '<>': 'neq', '!=': 'neq', '=': 'eq' };
    const FX_WORDS = new Set(['MAYOR', 'MENOR', 'IGUAL', 'DISTINTO', 'DIFERENTE', 'ENTRE', 'FUERA']); // palabras que se escriben en vez del signo (o de la función): se avisa cuál usar
    const FX_MAX_CONDS = 20;
    const FX_MAX_LIST = 10;
    const FX_MAX_NODES = 400;
    const FX_MAX_DEPTH = 40;
    const FX_KNOWN = ['SI', 'SI.CONJUNTO', 'Y', 'O', 'NO', 'ENTRE', 'FUERA.DE', 'ESBLANCO', 'REDONDEAR', 'MIN', 'MAX', 'POTENCIA', 'LOG', 'RAIZ', 'ABS', 'LN', 'LOG10', 'EXP']; // las que sí conoce, en el orden en que se muestran

    // los hijos de cada pieza (para contar el tamaño y las condiciones)
    function fxKids(n) {
        switch (n.t) {
            case 'bin': case 'cmp': return [n.l, n.r];
            case 'fn': return n.args;
            case 'and': case 'or': case 'between': case 'outside': return n.list;
            case 'not': case 'blank': return [n.x];
            case 'when': return [n.c, n.a, n.b];
            default: return [];
        }
    }

    // ---- el recorrido flojo del texto (sin avisar de errores): sirve para el cuadrito, los colores de los paréntesis y para ubicar el problema ----
    // Devuelve { toks, frames, strays, unclosed, semi }: cada «(» es un marco { open, fn, nameTok, seps, close } (índices de la lista de piezas); strays = «)» sin su «(»; unclosed = «(» sin su «)».
    function scan(text) {
        const src = String(text || '');
        const semi = src.replace(/"(?:[^"]|"")*"?/g, (m) => ' '.repeat(m.length)).includes(';');
        const toks = []; const frames = []; const stack = []; const strays = [];
        const lead = src.length - src.trimStart().length;
        let pos = lead;
        if (src[lead] === '=') { toks.push({ k: 'eq', v: '=', s: lead, e: lead + 1 }); pos = lead + 1; }
        const mk = (num) => new RegExp(`\\s*(?:(${num})|"((?:[^"]|"")*)"|([A-Za-zÑñ][A-Za-zÑñ0-9.]*)|(>=|<=|<>|!=|=>|=<|>|<|=)|([-+*/^();,]))`, 'y');
        const reComma = mk('\\d+(?:[.,]\\d+)?'); const reDot = mk('\\d+(?:\\.\\d+)?');
        while (pos < src.length) {
            const rest = src.slice(pos);
            if (!rest.trim()) break;
            const top = stack[stack.length - 1];
            const re = semi || !(top && top.fn) ? reComma : reDot; // sin «;», dentro de una función la coma separa y los decimales llevan punto
            re.lastIndex = pos;
            const m = re.exec(src);
            if (!m) {
                const s = pos + (rest.length - rest.trimStart().length);
                if (src[s] === '"') { toks.push({ k: 'str', v: src.slice(s + 1), s, e: src.length, open: true }); pos = src.length; } else { toks.push({ k: 'bad', v: src[s], s, e: s + 1 }); pos = s + 1; }
                continue;
            }
            const s = pos + (m[0].length - m[0].trimStart().length); const e = re.lastIndex;
            const idx = toks.length;
            if (m[1] !== undefined) toks.push({ k: 'num', v: m[1], s, e });
            else if (m[2] !== undefined) toks.push({ k: 'str', v: m[2].replace(/""/g, '"'), s, e });
            else if (m[3] !== undefined) toks.push({ k: 'id', v: m[3], s, e });
            else if (m[4] !== undefined) toks.push({ k: 'cmp', v: m[4], s, e });
            else if (m[5] === ',') {
                if (!semi && top && top.fn) { toks.push({ k: 'op', v: ';', s, e, comma: true }); top.seps.push(idx); } else toks.push({ k: 'bad', v: ',', s, e });
            } else if (m[5] === ';') {
                toks.push({ k: 'op', v: ';', s, e });
                if (top) top.seps.push(idx);
            } else if (m[5] === '(') {
                const prev = toks[idx - 1];
                const fr = { open: idx, fn: prev && prev.k === 'id' ? prev.v : null, nameTok: prev && prev.k === 'id' ? idx - 1 : -1, seps: [], close: -1 };
                toks.push({ k: 'op', v: '(', s, e });
                frames.push(fr); stack.push(fr);
            } else if (m[5] === ')') {
                toks.push({ k: 'op', v: ')', s, e });
                if (stack.length) stack.pop().close = idx; else strays.push(idx);
            } else toks.push({ k: 'op', v: m[5], s, e });
            pos = e;
        }
        return { toks, frames, strays, unclosed: stack.slice(), semi };
    }

    // las funciones que lleva la cadena donde está el cursor: de la de afuera a la de adentro, cada una con el número de dato (0, 1, 2…) donde está
    function contextAt(sc, caret) {
        const chain = [];
        for (const f of sc.frames) {
            if (!f.fn) continue;
            const open = sc.toks[f.open]; const close = f.close >= 0 ? sc.toks[f.close] : null;
            if (caret >= open.e && (!close || caret <= close.s)) chain.push({ name: f.fn.toUpperCase(), raw: f.fn, argIndex: f.seps.filter((i) => sc.toks[i].s < caret).length, frame: f });
        }
        return chain.sort((a, b) => sc.toks[a.frame.open].s - sc.toks[b.frame.open].s);
    }

    // el nombre de los datos de cada función, como los de Excel en español
    const SIGS = {
        SI: ['prueba_lógica', 'valor_si_verdadero', 'valor_si_falso'],
        Y: { base: ['lógico1', 'lógico2'], more: 'lógico' },
        O: { base: ['lógico1', 'lógico2'], more: 'lógico' },
        NO: ['lógico'],
        ENTRE: ['valor', 'mínimo', 'máximo'],
        'FUERA.DE': ['valor', 'mínimo', 'máximo'],
        ESBLANCO: ['valor'],
        REDONDEAR: ['número', 'decimales'],
        MIN: ['número1', 'número2'],
        MAX: ['número1', 'número2'],
        POTENCIA: ['número', 'exponente'],
        LOG: ['número', 'base'],
        RAIZ: ['número'], ABS: ['número'], LN: ['número'], LOG10: ['número'], EXP: ['número']
    };
    // Devuelve { name, parts: [{ text, bold }] } (la firma de la función con el dato de argIndex en negritas) o null si no la conoce; argIndex < 0 = sin dato resaltado
    function sigParts(name, argIndex) {
        const up = String(name || '').toUpperCase();
        const at = argIndex === undefined || argIndex === null ? -1 : argIndex;
        if (up === 'SI.CONJUNTO') {
            let names;
            let hit = at;
            if (at < 4) names = ['prueba1', 'valor1', 'prueba2', 'valor2', '…', 'VERDADERO', 'valor_final'];
            else { const k = Math.floor(at / 2) + 1; names = ['…', `prueba${k}`, `valor${k}`, '…', 'VERDADERO', 'valor_final']; hit = at % 2 === 0 ? 1 : 2; }
            return { name: up, parts: names.map((text, i) => ({ text, bold: i === hit && text !== '…' })) };
        }
        const def = SIGS[up];
        if (!def) return null;
        if (Array.isArray(def)) return { name: up, parts: def.map((text, i) => ({ text, bold: i === at })) };
        const list = def.base.slice();
        while (list.length <= at) list.push(`${def.more}${list.length + 1}`);
        const parts = list.map((text, i) => ({ text, bold: i === at }));
        if (at >= list.length - 1) parts.push({ text: '…', bold: false });
        return { name: up, parts };
    }

    // ---- lo que no se entendió: el arreglo más parecido de un nombre de función, y el número de veces que ya salió esa función ----
    function distance(a, b) {
        const m = a.length; const n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]);
        for (let j = 1; j <= n; j += 1) d[0][j] = j;
        for (let i = 1; i <= m; i += 1) for (let j = 1; j <= n; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return d[m][n];
    }
    function nearestFn(name) {
        const up = String(name || '').toUpperCase();
        let best = null;
        for (const k of FX_KNOWN) { const dist = distance(up, k); if (dist <= (up.length <= 3 ? 1 : 2) && (!best || dist < best.dist)) best = { k, dist }; }
        return best ? best.k : '';
    }

    // ---- la lectura de la fórmula ----
    // letters: Map letra de Excel → llave de la columna. ctx (opcional): { later: Set de letras de la columna que se crea y las que van después, skipped: Set de letras de columnas que no entran en una fórmula }.
    function parseCore(text, letters) {
        const raw = String(text || '');
        const lead = raw.length - raw.trimStart().length;
        const src = raw.trim();
        const endPos = lead + src.length;
        const fail0 = (code, x, n, at, extra) => ({ err: [code, x, n], at: at || null, ...(extra || {}) });
        if (src[0] !== '=') return fail0('START', '', '', { s: lead, e: lead + Math.min(1, src.length) });
        const body = src.slice(1);
        if (!body.trim()) return fail0('EMPTY', '', '', { s: endPos, e: endPos });
        const base = lead + 1;
        const semi = /;/.test(body.replace(/"(?:[^"]|"")*"/g, '""'));
        const toks = [];
        const mkRe = (num) => new RegExp(`\\s*(?:(${num})|"((?:[^"]|"")*)"|([A-Za-zÑñ][A-Za-zÑñ0-9.]*)|(>=|<=|<>|!=|=>|=<|>|<|=)|([-+*/^();,]))`, 'y');
        const reComma = mkRe('\\d+(?:[.,]\\d+)?'); const reDot = mkRe('\\d+(?:\\.\\d+)?');
        const stack = []; // por cada «(» abierto: 'fn' si es de una función, 'grp' si solo agrupa
        let pos = 0;
        while (pos < body.length) {
            const rest = body.slice(pos);
            if (!rest.trim()) break;
            const inFn = stack.length > 0 && stack[stack.length - 1] === 'fn';
            const re = semi || !inFn ? reComma : reDot; // sin «;», dentro de una función la coma separa y los decimales llevan punto; fuera de ellas la coma sigue siendo decimal (=H*1,5)
            re.lastIndex = pos;
            const m = re.exec(body);
            if (!m) {
                const s = base + pos + (rest.length - rest.trimStart().length);
                const trimmed = rest.trim();
                return trimmed[0] === '"' ? fail0('QUOTE', '', '', { s, e: endPos }) : fail0('CHAR', trimmed[0], '', { s, e: s + 1 });
            }
            const s = base + pos + (m[0].length - m[0].trimStart().length); const e = base + re.lastIndex;
            if (m[1] !== undefined) toks.push({ k: 'num', v: m[1], s, e });
            else if (m[2] !== undefined) toks.push({ k: 'str', v: m[2].replace(/""/g, '"'), s, e });
            else if (m[3] !== undefined) toks.push({ k: 'id', v: m[3], s, e });
            else if (m[4] !== undefined) toks.push({ k: 'cmp', v: m[4], s, e });
            else if (m[5] === ',') {
                if (semi || !inFn) return fail0('CHAR', ',', '', { s, e });
                toks.push({ k: 'op', v: ';', s, e });
            } else {
                if (m[5] === '(') stack.push(toks.length && toks[toks.length - 1].k === 'id' ? 'fn' : 'grp'); else if (m[5] === ')') stack.pop();
                toks.push({ k: 'op', v: m[5], s, e });
            }
            pos = re.lastIndex;
        }
        for (let k = 0; k < toks.length; k += 1) { // «mayor a», «entre»…: palabras en vez de signos
            const tk = toks[k];
            if (tk.k === 'id' && FX_WORDS.has(tk.v.toUpperCase()) && !(toks[k + 1] && toks[k + 1].k === 'op' && toks[k + 1].v === '(')) return fail0('WORDS', tk.v.toLowerCase(), '', { s: tk.s, e: tk.e });
        }
        let i = 0;
        const peekIs = (v) => !!toks[i] && toks[i].k === 'op' && toks[i].v === v;
        const curAt = () => (toks[i] ? { s: toks[i].s, e: toks[i].e } : { s: endPos, e: endPos });
        const fail = (code, x, n, at, extra) => { throw { code, x, n, at: at || null, extra: extra || null }; };
        const spanOf = (n) => ({ s: n.s, e: n.e });
        const needBool = (n, who) => { if (n.ty !== 'bool') fail('NEEDBOOL', who, '', spanOf(n)); return n; };
        const needVal = (n) => { if (n.ty === 'bool') fail('NEEDVAL', '', '', spanOf(n)); return n; };
        const needNum = (n) => { if (n.ty === 'bool' || n.ty === 'text') fail('NEEDNUM', '', '', spanOf(n)); return n; };
        const mk = (node, s, e) => { node.s = s; node.e = e; return node; };
        const expr = () => {
            const left = add();
            if (toks[i] && toks[i].k === 'cmp') { const sign = toks[i].v; i += 1; const right = add(); return mk({ t: 'cmp', op: FX_CMP[sign], l: needVal(left), r: needVal(right), ty: 'bool' }, left.s, right.e); }
            return left;
        };
        const add = () => {
            let left = term();
            while (peekIs('+') || peekIs('-')) { const op = toks[i].v === '+' ? 'add' : 'sub'; i += 1; const right = needNum(term()); left = mk({ t: 'bin', op, l: needNum(left), r: right, ty: 'num' }, left.s, right.e); }
            return left;
        };
        const term = () => {
            let left = power();
            while (peekIs('*') || peekIs('/')) { const op = toks[i].v === '*' ? 'mul' : 'div'; i += 1; const right = needNum(power()); left = mk({ t: 'bin', op, l: needNum(left), r: right, ty: 'num' }, left.s, right.e); }
            return left;
        };
        const power = () => {
            let left = unary();
            while (peekIs('^')) { i += 1; const right = needNum(unary()); left = mk({ t: 'bin', op: 'pow', l: needNum(left), r: right, ty: 'num' }, left.s, right.e); }
            return left;
        };
        const unary = () => {
            if (peekIs('-')) { const at = toks[i]; i += 1; const x = needNum(unary()); return x.t === 'num' ? mk({ t: 'num', v: -x.v, ty: 'num' }, at.s, x.e) : mk({ t: 'bin', op: 'mul', l: x, r: { t: 'num', v: -1, ty: 'num' }, ty: 'num' }, at.s, x.e); }
            if (peekIs('+')) { i += 1; return unary(); }
            return primary();
        };
        const args = () => { // lo que va entre paréntesis (el «(» ya se leyó): datos separados con ; (o coma). Devuelve { list, close } con la pieza del «)»
            const list = [];
            if (!peekIs(')')) { list.push(expr()); while (peekIs(';')) { i += 1; list.push(expr()); } }
            if (!peekIs(')')) fail('SYNTAX', '', '', curAt());
            const close = toks[i]; i += 1;
            return { list, close };
        };
        const whenType = (a, b) => (a.ty === 'text' || b.ty === 'text' ? 'text' : 'val');
        const logicCall = (id, idTok) => {
            const { list: a, close } = args();
            const call = { s: idTok.s, e: close.e };
            const info = { count: a.length, args: a.map(spanOf), close: { s: close.s, e: close.e }, name: id, callStart: idTok.s };
            const exact = (n) => { if (a.length !== n) fail('ARGS', id, n, call, info); };
            switch (id) {
                case 'SI': if (a.length !== 3) fail('SI3', '', 3, call, info); return mk({ t: 'when', c: needBool(a[0], 'SI'), a: needVal(a[1]), b: needVal(a[2]), ty: whenType(a[1], a[2]) }, call.s, call.e);
                case 'SI.CONJUNTO': {
                    if (a.length < 2 || a.length % 2 !== 0) fail('PAIRS', '', '', call, info);
                    let pairs = a.length / 2;
                    const last = a[a.length - 2];
                    let tail = mk({ t: 'empty', ty: 'val' }, call.e, call.e); // sin ninguna que se cumpla: vacío
                    if (last.t === 'bool' && last.v === true) { tail = needVal(a[a.length - 1]); pairs -= 1; } // VERDADERO al final = «en cualquier otro caso»
                    if (pairs < 1) fail('PAIRS', '', '', call, info);
                    for (let k = pairs - 1; k >= 0; k -= 1) tail = mk({ t: 'when', c: needBool(a[2 * k], 'SI.CONJUNTO'), a: needVal(a[2 * k + 1]), b: tail, ty: whenType(a[2 * k + 1], tail) }, a[2 * k].s, call.e);
                    tail.s = call.s; // la primera pareja arranca en el nombre de la función
                    return tail;
                }
                case 'Y': case 'O': if (a.length < 2) fail('ARGSMIN', id, 2, call, info); if (a.length > FX_MAX_LIST) fail('ARGSMAX', id, FX_MAX_LIST, call, info); return mk({ t: id === 'Y' ? 'and' : 'or', list: a.map((x) => needBool(x, id)), ty: 'bool' }, call.s, call.e);
                case 'NO': exact(1); return mk({ t: 'not', x: needBool(a[0], 'NO'), ty: 'bool' }, call.s, call.e);
                case 'ESBLANCO': exact(1); return mk({ t: 'blank', x: needVal(a[0]), ty: 'bool' }, call.s, call.e);
                default: exact(3); return mk({ t: id === 'ENTRE' ? 'between' : 'outside', list: [needVal(a[0]), needNum(a[1]), needNum(a[2])], ty: 'bool' }, call.s, call.e);
            }
        };
        const primary = () => {
            const tk = toks[i]; i += 1;
            if (!tk) fail('SYNTAX', '', '', { s: endPos, e: endPos });
            if (tk.k === 'num') return mk({ t: 'num', v: Number(tk.v.replace(',', '.')), ty: 'num' }, tk.s, tk.e);
            if (tk.k === 'str') return mk({ t: 'str', v: tk.v, ty: 'text' }, tk.s, tk.e);
            if (tk.k === 'op' && tk.v === '(') { const e = expr(); if (!peekIs(')')) fail('SYNTAX', '', '', curAt()); const close = toks[i]; i += 1; return mk({ ...e }, tk.s, close.e); }
            if (tk.k === 'id') {
                const id = tk.v.toUpperCase();
                if (peekIs('(')) {
                    i += 1;
                    if (FX_LOGIC.has(id)) return logicCall(id, tk);
                    const def = FX_FUNCS[id];
                    if (!def) fail('FN', id, '', { s: tk.s, e: tk.e });
                    if (peekIs(')')) { const close = toks[i]; fail('ARGS', id, def[1], { s: tk.s, e: close.e }, { count: 0, args: [], close: { s: close.s, e: close.e }, name: id, callStart: tk.s }); }
                    const list = [expr()];
                    while (peekIs(';')) { i += 1; list.push(expr()); }
                    if (!peekIs(')')) fail('SYNTAX', '', '', curAt());
                    const close = toks[i]; i += 1;
                    if (list.length !== def[1]) fail('ARGS', id, def[1], { s: tk.s, e: close.e }, { count: list.length, args: list.map(spanOf), close: { s: close.s, e: close.e }, name: id, callStart: tk.s });
                    return mk({ t: 'fn', op: def[0], name: id, args: list.map(needNum), ty: 'num' }, tk.s, close.e);
                }
                if (id === 'VERDADERO' || id === 'FALSO') return mk({ t: 'bool', v: id === 'VERDADERO', ty: 'bool' }, tk.s, tk.e);
                const m = /^([A-Z]{1,3})(\d*)$/.exec(id);
                if (!m) fail('COL', id, '', { s: tk.s, e: tk.e });
                if (m[2] && m[2] !== '2') fail('ROW', '', '', { s: tk.s, e: tk.e });
                const key = letters.get(m[1]);
                if (!key) fail('COL', m[1], '', { s: tk.s, e: tk.e });
                return mk({ t: 'col', key, letter: m[1], ty: 'val' }, tk.s, tk.e);
            }
            return fail('SYNTAX', '', '', { s: tk.s, e: tk.e });
        };
        const atomArg = (n) => (n.t === 'col' ? { col: n.key } : (n.t === 'num' ? { value: n.v } : null));
        const stepsOf = (n) => {
            if (n.t === 'col' || n.t === 'num') return [{ op: 'start', arg: atomArg(n) }];
            if (n.t === 'bin') { const a = atomArg(n.r); if (!a) fail('NOSTEPS'); return [...stepsOf(n.l), { op: n.op, arg: a }]; }
            if (n.t !== 'fn') fail('NOSTEPS'); // el SI, las condiciones y los textos no caben en pasos: se guardan como fórmula libre
            const baseSteps = stepsOf(n.args[0]);
            if (n.args.length === 1) return [...baseSteps, { op: n.op }];
            const a = atomArg(n.args[1]);
            if (!a) fail('NOSTEPS');
            if (OPS_VALUE_ONLY.has(n.op) && a.value === undefined) fail('VALUEONLY', n.name);
            return [...baseSteps, { op: n.op, arg: a }];
        };
        // la fórmula libre: el mismo árbol en la forma que guarda el servidor (una columna por su llave; el operador ^ es la función POTENCIA)
        const exprOf = (n) => {
            switch (n.t) {
                case 'col': return { col: n.key };
                case 'num': return { value: n.v };
                case 'str': return { text: n.v };
                case 'empty': return { text: '' };
                case 'bool': return { bool: n.v };
                case 'bin': return n.op === 'pow' ? { fn: 'pow', args: [exprOf(n.l), exprOf(n.r)] } : { op: n.op, l: exprOf(n.l), r: exprOf(n.r) };
                case 'fn': return { fn: n.op, args: n.args.map(exprOf) };
                case 'cmp': return { cmp: n.op, l: exprOf(n.l), r: exprOf(n.r) };
                case 'and': return { and: n.list.map(exprOf) };
                case 'or': return { or: n.list.map(exprOf) };
                case 'not': return { not: exprOf(n.x) };
                case 'blank': return { blank: exprOf(n.x) };
                case 'between': return { between: n.list.map(exprOf) };
                case 'outside': return { outside: n.list.map(exprOf) };
                default: return { when: exprOf(n.c), then: exprOf(n.a), else: exprOf(n.b) };
            }
        };
        const sizeOf = (n, depth) => fxKids(n).map((c) => sizeOf(c, depth + 1)).reduce((a, b) => ({ nodes: a.nodes + b.nodes, depth: Math.max(a.depth, b.depth), conds: a.conds + b.conds }), { nodes: 1, depth, conds: n.t === 'when' ? 1 : 0 });
        try {
            const tree = expr();
            if (i < toks.length) fail('SYNTAX', '', '', curAt());
            if (tree.ty === 'bool') fail('TOPBOOL', '', '', spanOf(tree));
            // cabe en pasos (de izquierda a derecha, una columna o un número en cada uno) → pasos, como siempre; si no (=H*(I+J), =H*I+J*K, el SI…) → fórmula libre
            let steps = null;
            try { steps = stepsOf(tree); } catch (e) { if (!(e && (e.code === 'NOSTEPS' || e.code === 'VALUEONLY'))) throw e; }
            if (steps && steps.length <= 20) return { steps };
            const size = sizeOf(tree, 0);
            if (size.conds > FX_MAX_CONDS) fail('TOOMANYCOND', '', FX_MAX_CONDS, null);
            if (size.nodes > FX_MAX_NODES || size.depth > FX_MAX_DEPTH) fail('TOOBIG', '', '', null);
            return { expr: exprOf(tree), tree };
        } catch (e) {
            if (e && e.code) return { err: [e.code, e.x, e.n], at: e.at, info: e.extra };
            throw e;
        }
    }

    // ---- el arreglo seguro: un SI que recibió menos datos porque sus paréntesis cierran antes de tiempo («...;"91 A 180 D"));"Revisar")»): se quitan esos cierres y se cierra al final ----
    // Solo se ofrece si, después del arreglo, la fórmula se lee completa. Devuelve { text, marks: [{s,e}] (los «)» que cierran antes de tiempo), next (el dato que sigue) } o null.
    function safeFix(text, r, letters) {
        const info = r.info;
        if (!info || !['SI3', 'ARGS'].includes(r.err[0]) || info.count >= (Number(r.err[2]) || 3)) return null;
        const sc = scan(text);
        const fr = sc.frames.find((f) => f.nameTok >= 0 && sc.toks[f.nameTok].s === info.callStart);
        if (!fr || fr.close < 0) return null;
        let j = 0;
        while (sc.toks[fr.close + 1 + j] && sc.toks[fr.close + 1 + j].k === 'op' && sc.toks[fr.close + 1 + j].v === ')') j += 1;
        const sep = sc.toks[fr.close + 1 + j];
        if (!sep || sep.k !== 'op' || sep.v !== ';') return null; // lo que sigue tiene que ser otro dato del mismo grupo
        const from = sc.toks[fr.close].s; const to = sc.toks[fr.close + j].e;
        const next = sc.toks[fr.close + 2 + j];
        const head = (text.slice(0, from) + text.slice(to)).replace(/\s+$/, '');
        let fixed = null; // se cierra al final tantas veces como haga falta para que la fórmula se lea completa (con j cierres de más, j; si los paréntesis cuadraban y solo falta un dato, uno más)
        for (const k of [j, j + 1]) { const cand = head + ')'.repeat(k); if (!parseCore(cand, letters).err) { fixed = cand; break; } }
        if (fixed === null) return null;
        const marks = [];
        if (j) { for (let k = 1; k <= j; k += 1) marks.push({ s: sc.toks[fr.close + k].s, e: sc.toks[fr.close + k].e }); } else marks.push({ s: sc.toks[fr.close].s, e: sc.toks[fr.close].e }); // sin cierres de más se marca el cierre del propio grupo
        let nextText = '';
        if (next) {
            let depth = 0; let end = String(text).length;
            for (let k = fr.close + 2 + j; k < sc.toks.length; k += 1) {
                const tk = sc.toks[k];
                if (tk.k === 'op' && tk.v === '(') depth += 1;
                else if (tk.k === 'op' && tk.v === ')') { if (depth === 0) { end = tk.s; break; } depth -= 1; } else if (tk.k === 'op' && tk.v === ';' && depth === 0) { end = tk.s; break; }
            }
            nextText = String(text).slice(next.s, end).replace(/\s+/g, ' ').trim();
        }
        return { text: fixed, marks, next: nextText, count: marks.length };
    }

    // Lo que ve la pantalla: la lectura + el lugar del problema, un mensaje más claro para lo que no se entendió y los avisos de rangos. ctx = { later, skipped } (ver arriba).
    function parseFormula(text, letters, ctx) {
        const r = parseCore(text, letters);
        const opts = ctx || {};
        if (!r.err) {
            if (r.tree) {
                const keyLetter = new Map([...letters].map(([l, k]) => [k, l]));
                const a = analyzeTree(r.tree, { src: String(text || ''), letterOf: (k) => keyLetter.get(k) || '' });
                r.notes = a.notes; r.maps = a.maps;
                delete r.tree;
            }
            return r;
        }
        const code = r.err[0];
        r.params = { x: r.err[1] || '', n: r.err[2] || '', c: '' };
        const sc = scan(text);
        if (code === 'SYNTAX') {
            if (sc.unclosed.length) { // falta cerrar un paréntesis: se marca el que se abrió sin pareja (el de adentro)
                const fr = sc.unclosed[sc.unclosed.length - 1];
                const open = sc.toks[fr.open]; const nameTok = fr.nameTok >= 0 ? sc.toks[fr.nameTok] : null;
                r.err = ['OPEN', fr.fn ? fr.fn.toUpperCase() : '', ''];
                r.params = { x: fr.fn ? fr.fn.toUpperCase() : '', n: '', c: '' };
                r.at = { s: nameTok ? nameTok.s : open.s, e: open.e };
            } else if (sc.strays.length) { // sobra un paréntesis de cierre
                const tk = sc.toks[sc.strays[0]];
                r.err = ['CLOSE', '', ''];
                r.at = { s: tk.s, e: tk.e };
            }
        } else if (code === 'COL') {
            const letter = r.err[1];
            const names = [...letters.keys()];
            r.params = { x: letter, n: names[names.length - 1] || '', c: names[0] || '' };
            if (opts.later && opts.later.has(letter)) r.err = ['COLLATER', letter, ''];
            else if (opts.skipped && opts.skipped.has(letter)) r.err = ['COLSKIP', letter, ''];
            else if (!names.length) r.err = ['COLNONE', letter, ''];
        } else if (code === 'FN') {
            const s = nearestFn(r.err[1]);
            r.params = { x: r.err[1], n: FX_KNOWN.join(', '), c: '', s };
            if (s) r.err = ['FNSUG', r.err[1], ''];
        } else if (code === 'SI3' || code === 'ARGS' || code === 'ARGSMIN' || code === 'ARGSMAX' || code === 'PAIRS') {
            const info = r.info || {};
            const same = sc.frames.filter((f) => f.nameTok >= 0 && sc.toks[f.nameTok].v.toUpperCase() === String(info.name || (code === 'SI3' ? 'SI' : '')).toUpperCase());
            const ord = same.findIndex((f) => sc.toks[f.nameTok].s === info.callStart) + 1;
            r.params = { x: r.err[1], n: r.err[2], c: info.count === undefined ? '' : info.count, name: info.name || (code === 'SI3' ? 'SI' : ''), ord: ord || 1, total: same.length, args: (info.args || []).map((a) => String(text).slice(a.s, a.e).replace(/\s+/g, ' ').trim()) };
            const fix = safeFix(text, r, letters);
            if (fix) r.fix = fix;
        }
        return r;
    }

    // =========================================================================================================================================================================================
    // ---- los rangos: conjuntos de números con extremos abiertos o cerrados; una celda vacía es aparte (una comparación no la cumple, salvo «es distinto de» y ESBLANCO) ----
    const INF = Infinity;
    const FULL = () => [{ lo: -INF, hi: INF, loC: false, hiC: false }];
    const validIv = (v) => v.lo < v.hi || (v.lo === v.hi && v.loC && v.hiC);
    function normIv(list) {
        const a = list.filter(validIv).sort((x, y) => (x.lo - y.lo) || ((y.loC ? 1 : 0) - (x.loC ? 1 : 0)));
        const out = [];
        for (const iv of a) {
            const cur = out[out.length - 1];
            if (cur && (iv.lo < cur.hi || (iv.lo === cur.hi && (cur.hiC || iv.loC)))) {
                if (iv.hi > cur.hi) { cur.hi = iv.hi; cur.hiC = iv.hiC; } else if (iv.hi === cur.hi) cur.hiC = cur.hiC || iv.hiC;
            } else out.push({ ...iv });
        }
        return out;
    }
    const unionIv = (a, b) => normIv([...a, ...b]);
    function interIv(a, b) {
        const out = [];
        for (const x of a) for (const y of b) {
            const lo = Math.max(x.lo, y.lo); const loC = x.lo > y.lo ? x.loC : (x.lo < y.lo ? y.loC : x.loC && y.loC);
            const hi = Math.min(x.hi, y.hi); const hiC = x.hi < y.hi ? x.hiC : (x.hi > y.hi ? y.hiC : x.hiC && y.hiC);
            out.push({ lo, hi, loC: lo === -INF ? false : loC, hiC: hi === INF ? false : hiC });
        }
        return normIv(out);
    }
    function compIv(list) {
        const out = []; let lo = -INF; let loC = false;
        for (const iv of normIv(list)) { out.push({ lo, hi: iv.lo, loC, hiC: !iv.loC }); lo = iv.hi; loC = !iv.hiC; }
        out.push({ lo, hi: INF, loC, hiC: false });
        return normIv(out.map((v) => ({ ...v, loC: v.lo === -INF ? false : v.loC, hiC: v.hi === INF ? false : v.hiC })));
    }
    const hasIv = (list, x) => list.some((v) => (x > v.lo || (x === v.lo && v.loC)) && (x < v.hi || (x === v.hi && v.hiC)));
    // un conjunto = { n: números, b: ¿las celdas vacías? }
    const S_EMPTY = () => ({ n: [], b: false });
    const S_FULL = () => ({ n: FULL(), b: true });
    const sAnd = (x, y) => ({ n: interIv(x.n, y.n), b: x.b && y.b });
    const sOr = (x, y) => ({ n: unionIv(x.n, y.n), b: x.b || y.b });
    const sNot = (x) => ({ n: compIv(x.n), b: !x.b });
    const sMinus = (x, y) => sAnd(x, sNot(y));
    const sIsEmpty = (x) => x.n.length === 0 && !x.b;
    const sSubset = (x, y) => sIsEmpty(sMinus(x, y));
    const sInter = (x, y) => sAnd(x, y);

    // la condición de una pieza del árbol como conjunto sobre UNA columna: { col, set } o null si no se puede (dos columnas, cuentas, textos…)
    function toSet(n) {
        if (!n) return null;
        const num = (x) => (x && x.t === 'num' ? x.v : null);
        switch (n.t) {
            case 'bool': return { col: null, set: n.v ? S_FULL() : S_EMPTY() };
            case 'cmp': {
                let col = null; let k = null; let op = n.op;
                if (n.l.t === 'col' && num(n.r) !== null) { col = n.l.key; k = num(n.r); } else if (n.r.t === 'col' && num(n.l) !== null) { col = n.r.key; k = num(n.l); op = { lt: 'gt', lte: 'gte', gt: 'lt', gte: 'lte' }[op] || op; } else return null;
                const iv = { gt: [{ lo: k, hi: INF, loC: false, hiC: false }], gte: [{ lo: k, hi: INF, loC: true, hiC: false }], lt: [{ lo: -INF, hi: k, loC: false, hiC: false }], lte: [{ lo: -INF, hi: k, loC: false, hiC: true }], eq: [{ lo: k, hi: k, loC: true, hiC: true }] }[op];
                if (op === 'neq') return { col, set: { n: compIv([{ lo: k, hi: k, loC: true, hiC: true }]), b: true } };
                return { col, set: { n: iv, b: false } };
            }
            case 'between': case 'outside': {
                const [x, a, b] = n.list;
                if (x.t !== 'col' || num(a) === null || num(b) === null) return null;
                const iv = [{ lo: Math.min(num(a), num(b)), hi: Math.max(num(a), num(b)), loC: true, hiC: true }];
                return { col: x.key, set: { n: n.t === 'between' ? iv : compIv(iv), b: false } };
            }
            case 'blank': return n.x.t === 'col' ? { col: n.x.key, set: { n: [], b: true } } : null;
            case 'not': { const s = toSet(n.x); return s ? { col: s.col, set: sNot(s.set) } : null; }
            case 'and': case 'or': {
                let col = null; let set = n.t === 'and' ? S_FULL() : S_EMPTY();
                for (const c of n.list) {
                    const s = toSet(c);
                    if (!s) return null;
                    if (s.col !== null) { if (col !== null && col !== s.col) return null; col = s.col; }
                    set = n.t === 'and' ? sAnd(set, s.set) : sOr(set, s.set);
                }
                return { col, set };
            }
            default: return null;
        }
    }
    // las condiciones de las Reglas («si… entonces…») como conjuntos: rule = { conds: [{ col, op, value, value2 }], join: 'and' | 'or' }; null si alguna no se puede analizar
    function ruleSet(rule, numOf) {
        if (!rule || rule.scan || !rule.conds || !rule.conds.length) return null;
        let col = null; let set = null;
        for (const c of rule.conds) {
            if (col !== null && col !== c.col) return null;
            col = c.col;
            const a = numOf(c.value); const b = numOf(c.value2);
            let s;
            switch (c.op) {
                case 'lt': if (a === null) return null; s = { n: [{ lo: -INF, hi: a, loC: false, hiC: false }], b: false }; break;
                case 'lte': if (a === null) return null; s = { n: [{ lo: -INF, hi: a, loC: false, hiC: true }], b: false }; break;
                case 'gt': if (a === null) return null; s = { n: [{ lo: a, hi: INF, loC: false, hiC: false }], b: false }; break;
                case 'gte': if (a === null) return null; s = { n: [{ lo: a, hi: INF, loC: true, hiC: false }], b: false }; break;
                case 'between': case 'notBetween': {
                    if (a === null || b === null) return null;
                    const iv = [{ lo: Math.min(a, b), hi: Math.max(a, b), loC: true, hiC: true }];
                    s = { n: c.op === 'between' ? iv : compIv(iv), b: false }; break;
                }
                case 'eq': if (a === null) return null; s = { n: [{ lo: a, hi: a, loC: true, hiC: true }], b: false }; break;
                case 'neq': if (a === null) return null; s = { n: compIv([{ lo: a, hi: a, loC: true, hiC: true }]), b: true }; break;
                case 'empty': s = { n: [], b: true }; break;
                case 'notEmpty': s = { n: FULL(), b: false }; break;
                case 'blankZero': s = { n: [{ lo: 0, hi: 0, loC: true, hiC: true }], b: true }; break;
                default: return null; // «contiene» (texto) y lo demás no se analiza
            }
            set = set === null ? s : (rule.join === 'or' ? sOr(set, s) : sAnd(set, s));
        }
        return { col, set };
    }

    // ---- el análisis de una cadena de condiciones (la fórmula con SI, o las Reglas) ----
    // items: [{ set, label (lo que pone, para el mapa), spans: [{s,e}] (dónde está en la fórmula), snip (el texto de la condición) }] en el orden en que se revisan; tail = { label } (lo que pone si ninguna se cumple).
    // Devuelve { notes, map }: notes = [{ lvl: 'warn' | 'info', code, p: {…}, spans }], map = los tramos del mapa de rangos (o null).
    const hasInteger = (v) => { const first = v.loC ? Math.ceil(v.lo) : Math.floor(v.lo) + 1; return v.hiC ? first <= v.hi : first < v.hi; };
    function analyzeItems(items, tail) {
        const notes = []; const sets = items.map((x) => x.set);
        const num = (k) => items[k].n || k + 1; // el número que se le dice a la persona (en las Reglas, el de la regla; si solo algunas se analizan, no es la posición en la lista)
        const n = items.length;
        const spansOf = (...ids) => ids.flatMap((i) => items[i].spans || []);
        const pair = new Set(); // los pares (i,j) que se empalman a medias (ninguna cabe dentro de la otra): para pintar el mapa
        const gone = new Set(); // las que nunca se cumplen: no se vuelven a nombrar
        for (let j = 0; j < n; j += 1) {
            if (sIsEmpty(sets[j])) { gone.add(j); notes.push({ lvl: 'warn', code: 'impossible', p: { j: num(j), sj: items[j].snip || '' }, spans: spansOf(j) }); continue; }
            let before = S_EMPTY();
            for (let i = 0; i < j; i += 1) if (!gone.has(i)) before = sOr(before, sets[i]);
            if (sIsEmpty(sMinus(sets[j], before))) {
                const covers = []; for (let i = 0; i < j; i += 1) if (!gone.has(i) && !sIsEmpty(sInter(sets[i], sets[j]))) covers.push(i);
                const one = covers.find((i) => sSubset(sets[j], sets[i]));
                gone.add(j);
                notes.push(one !== undefined
                    ? { lvl: 'warn', code: 'neverOne', p: { j: num(j), sj: items[j].snip || '', i: num(one), si: items[one].snip || '' }, spans: spansOf(one, j) }
                    : { lvl: 'warn', code: 'neverMany', p: { j: num(j), sj: items[j].snip || '' }, spans: spansOf(...covers, j) });
                continue;
            }
            for (let i = 0; i < j; i += 1) {
                if (gone.has(i)) continue;
                const inter = sInter(sets[i], sets[j]);
                if (sIsEmpty(inter) || sSubset(sets[i], sets[j])) continue; // la anterior cabe dentro de la siguiente: es lo normal en una escalera (>180, luego >90)
                pair.add(`${i}:${j}`);
                notes.push({ lvl: 'warn', code: 'overlap', p: { i: num(i), si: items[i].snip || '', j: num(j), sj: items[j].snip || '', region: inter.n.length ? inter.n : null, blankOnly: !inter.n.length }, spans: spansOf(i, j) });
            }
        }
        // lo que ninguna recoge
        let covered = S_EMPTY(); sets.forEach((x) => { covered = sOr(covered, x); });
        const left = compIv(covered.n);
        const holes = left.filter((v) => v.lo > -INF && v.hi < INF);
        const outer = left.filter((v) => !(v.lo > -INF && v.hi < INF));
        const points = holes.filter((v) => v.lo === v.hi);
        if (n >= 2 && points.length) notes.push({ lvl: 'warn', code: 'holePoints', p: { vals: points.map((v) => v.lo), tail: tail || null }, spans: [] });
        if (n >= 2) {
            for (const v of holes) {
                if (v.lo === v.hi) continue;
                notes.push(hasInteger(v)
                    ? { lvl: 'warn', code: 'holeInt', p: { region: [v], tail: tail || null }, spans: [] }
                    : { lvl: 'info', code: 'holeDec', p: { lo: v.lo, hi: v.hi, mid: (v.lo + v.hi) / 2, tail: tail || null }, spans: [] });
            }
            const blankLeft = !covered.b;
            if (outer.length || blankLeft) notes.push({ lvl: 'info', code: 'elseInfo', p: { region: outer.length ? outer : null, blank: blankLeft, tail: tail || null }, spans: [] });
            else notes.push({ lvl: 'info', code: 'elseNever', p: { tail: tail || null }, spans: [] });
        }
        // el mapa de rangos
        let map = null;
        if (n >= 2 && !sets.some((x, k) => gone.has(k) && sIsEmpty(x))) map = buildMap(items, sets, pair, gone, tail);
        notes.sort((a, b) => (a.lvl === b.lvl ? 0 : (a.lvl === 'warn' ? -1 : 1)));
        return { notes, map };
    }
    function buildMap(items, sets, pair, gone, tail) {
        const xs = [...new Set(sets.flatMap((s) => s.n.flatMap((v) => [v.lo, v.hi]).filter((x) => Number.isFinite(x))))].sort((a, b) => a - b);
        if (!xs.length || xs.length > 14) return null;
        let covered = []; sets.forEach((s) => { covered = unionIv(covered, s.n); });
        const holes = compIv(covered).filter((v) => v.lo > -INF && v.hi < INF); // solo es un hueco lo que queda ENTRE dos partes cubiertas; lo de los extremos es «lo que pone si ninguna se cumple»
        const pieces = [{ lo: -INF, hi: xs[0], loC: false, hiC: false }];
        xs.forEach((x, k) => { pieces.push({ lo: x, hi: x, loC: true, hiC: true }); if (k < xs.length - 1) pieces.push({ lo: x, hi: xs[k + 1], loC: false, hiC: false }); });
        pieces.push({ lo: xs[xs.length - 1], hi: INF, loC: false, hiC: false });
        const segs = [];
        for (const pc of pieces) {
            const sample = pc.lo === pc.hi ? pc.lo : (pc.lo === -INF ? pc.hi - 1 : (pc.hi === INF ? pc.lo + 1 : (pc.lo + pc.hi) / 2));
            const hits = sets.map((s, k) => (hasIv(s.n, sample) ? k : -1)).filter((k) => k >= 0);
            const win = hits.find((k) => !gone.has(k));
            const over = hits.some((a, ia) => hits.some((b, ib) => ib > ia && pair.has(`${a}:${b}`)));
            const kind = over ? 'ov' : (win !== undefined ? 'cond' : (hasIv(holes, sample) ? 'hole' : 'else'));
            const key = `${kind}:${win === undefined ? '-' : win}`;
            const last = segs[segs.length - 1];
            if (last && last.key === key) last.iv = unionIv(last.iv, [pc]); else segs.push({ key, kind, win: win === undefined ? -1 : win, iv: [pc] });
        }
        if (segs.length > 9) return null;
        return segs.map((sg) => ({ kind: sg.kind, label: sg.win >= 0 ? (items[sg.win].label || '') : (tail && sg.kind !== 'hole' ? (tail.label || '') : ''), iv: sg.iv, win: sg.win }));
    }

    // las cadenas de SI de un árbol: cada una es la lista de sus SI (uno dentro del «si no» del anterior) y lo que pone si ninguno se cumple
    function chainsOf(tree) {
        const out = []; const seen = new Set();
        const walk = (n) => {
            if (!n) return;
            if (n.t === 'when' && !seen.has(n)) {
                const whens = []; let cur = n;
                while (cur.t === 'when') { seen.add(cur); whens.push(cur); cur = cur.b; }
                out.push({ whens, tail: cur });
                whens.forEach((w) => { walk(w.c); walk(w.a); });
                walk(cur);
                return;
            }
            fxKids(n).forEach(walk);
        };
        walk(tree);
        return out;
    }
    const snipOf = (src, n) => { const s = String(src).slice(n.s, n.e).replace(/\s+/g, ' ').trim(); return s.length > 40 ? `${s.slice(0, 39)}…` : s; };
    // los rangos de cada cadena de SI de la fórmula; opts = { src, letterOf }
    function analyzeTree(tree, opts) {
        const notes = []; const maps = [];
        for (const ch of chainsOf(tree)) {
            const items = []; let ok = true; let col = null;
            for (const w of ch.whens) {
                const s = toSet(w.c);
                if (!s || s.col === null) { ok = false; break; }
                if (col !== null && col !== s.col) { ok = false; break; }
                col = s.col;
                items.push({ set: s.set, spans: [{ s: w.c.s, e: w.c.e }], snip: snipOf(opts.src, w.c), label: labelOf(w.a, opts.letterOf) });
            }
            if (!ok || !items.length) continue;
            const tailInfo = ch.tail.t === 'empty' ? { empty: true, label: '' } : { label: labelOf(ch.tail, opts.letterOf) };
            const a = analyzeItems(items, tailInfo);
            notes.push(...a.notes);
            if (a.map) maps.push(a.map);
        }
        return { notes, maps };
    }
    // lo que pone una rama, para nombrarla: un texto, un número, la letra de una columna, o nada
    function labelOf(n, letterOf) {
        if (!n) return '';
        if (n.t === 'str') return n.v;
        if (n.t === 'num') return String(n.v);
        if (n.t === 'col') return (letterOf && letterOf(n.key)) || '';
        if (n.t === 'empty') return '';
        return '';
    }

    // ---- las palabras: los rangos y los avisos con su texto (t = la función de traducción de la pantalla) ----
    const fmtNum = (x) => (Number.isInteger(x) ? String(x) : String(Number(x.toFixed(6))));
    function fmtIv(v, t) {
        if (v.lo === v.hi) return fmtNum(v.lo);
        if (v.lo === -INF) return t(v.hiC ? 'main.anFxR_lte' : 'main.anFxR_lt', { x: fmtNum(v.hi) });
        if (v.hi === INF) return t(v.loC ? 'main.anFxR_gte' : 'main.anFxR_gt', { x: fmtNum(v.lo) });
        if (v.loC && v.hiC) return t('main.anFxR_closed', { a: fmtNum(v.lo), b: fmtNum(v.hi) });
        if (v.loC) return t('main.anFxR_clopen', { a: fmtNum(v.lo), b: fmtNum(v.hi) });
        if (v.hiC) return t('main.anFxR_openclosed', { a: fmtNum(v.lo), b: fmtNum(v.hi) });
        return t('main.anFxR_open', { a: fmtNum(v.lo), b: fmtNum(v.hi) });
    }
    function joinList(list, t) { return list.length <= 1 ? (list[0] || '') : `${list.slice(0, -1).join(', ')} ${t('main.anFxAnd')} ${list[list.length - 1]}`; }
    const fmtSet = (iv, t) => joinList(iv.map((v) => fmtIv(v, t)), t);
    const tailText = (tail, t, kind) => {
        if (tail && tail.empty) return t('main.anFxElseEmpty');
        if (tail && tail.label !== undefined && tail.label !== null && tail.label !== '') return `«${tail.label}»`;
        return t(kind === 'r' ? 'main.anFxElseRule' : 'main.anFxElseOwn');
    };
    // el texto de un aviso; kind: 'c' (condiciones de la fórmula) o 'r' (reglas)
    function noteText(note, t, kind) {
        const noun = t(`main.anFxNoun_${kind}`); const nounPl = t(`main.anFxNounPl_${kind}`);
        const sn = (s) => (s ? ` (${s})` : '');
        const p = note.p;
        const tail = p.tail !== undefined ? tailText(p.tail, t, kind) : '';
        switch (note.code) {
            case 'impossible': return t('main.anFxNote_impossible', { noun, j: p.j, sj: sn(p.sj), hint: t(`main.anFxHint_impossible_${kind}`) });
            case 'neverOne': return t('main.anFxNote_neverOne', { noun, j: p.j, sj: sn(p.sj), i: p.i, si: sn(p.si) });
            case 'neverMany': return t('main.anFxNote_neverMany', { noun, nounPl, j: p.j, sj: sn(p.sj) });
            case 'overlap': {
                const iv = p.region || [];
                const point = iv.length === 1 && iv[0].lo === iv[0].hi;
                const region = p.blankOnly ? t('main.anFxRegion_blank') : (point ? t('main.anFxRegion_value', { x: fmtNum(iv[0].lo) }) : t(iv.length > 1 ? 'main.anFxRegion_ranges' : 'main.anFxRegion_range', { x: fmtSet(iv, t) }));
                return t('main.anFxNote_overlap', { nounPl, noun, i: p.i, si: sn(p.si), j: p.j, sj: sn(p.sj), region, hint: point ? t(`main.anFxHint_overlapPoint_${kind}`) : '' });
            }
            case 'holePoints': return t(p.vals.length === 1 ? 'main.anFxNote_holePoint' : 'main.anFxNote_holePoints', { noun, nounPl, list: joinList(p.vals.map(fmtNum), t), tail });
            case 'holeInt': return t('main.anFxNote_holeInt', { noun, region: fmtSet(p.region, t), tail });
            case 'holeDec': return t('main.anFxNote_holeDec', { nounPl, a: fmtNum(p.lo), b: fmtNum(p.hi), mid: fmtNum(p.mid), tail });
            case 'elseInfo': {
                const parts = []; if (p.region) parts.push(fmtSet(p.region, t)); if (p.blank) parts.push(t('main.anFxBlankCells'));
                return t('main.anFxNote_elseInfo', { noun, list: joinList(parts, t), tail });
            }
            default: return t('main.anFxNote_elseNever', { nounPl, tail });
        }
    }

    return { parseFormula, scan, contextAt, sigParts, analyzeItems, analyzeTree, ruleSet, noteText, fmtSet, toSet, chainsOf, hasIv, parseCore, FX_FUNCS, FX_NAME_OF, FX_LOGIC, FX_KNOWN, OPS_VALUE_ONLY, FX_CMP, fxKids };
}));
