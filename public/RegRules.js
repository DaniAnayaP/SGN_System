// ---------------------------------------------------------------------------
// Color AUTOMÁTICO por regla de Registros Información (Daniel, 2026-12-10, «Sí a las recomendaciones» de la maqueta «Color automático por regla»).
// Una regla dice «si esta columna cumple esta condición, pinta la celda (o todo el renglón) de este color». El color NO se guarda en los datos: se calcula al ver la tabla, al filtrar por color y al bajar el Excel,
// y para eso los tres usan ESTE mismo archivo (servidor: require; pantalla: window.RegRules), así que dan siempre el mismo resultado.
// Las condiciones son las de las Reglas del Análisis (analysisAdded.js: un vacío no cumple ninguna comparación, solo «es distinto de»), más «empieza con», «termina con», fechas («hoy ± días») y comparar contra otra columna del MISMO renglón.
//   regla  = { col: <llave estable (sid) de la columna>, op, a, b, target: 'cell' | 'row', color: '#rrggbb', meaning }
//   operando = { k: 'n', n } número · { k: 's', s } texto · { k: 'd', d: 'AAAA-MM-DD' } fecha · { k: 't', n } hoy ± n días · { k: 'c', sid } otra columna del mismo renglón
// Lo que se compara es el valor ya leído de cada celda (el mismo que ve la tabla): get(i) = lo que trae la columna número i en ese renglón (número, texto o null).
// ---------------------------------------------------------------------------
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./FlexTypes.js'));
    else root.RegRules = factory(root.FlexTypes);
}(typeof self !== 'undefined' ? self : this, function (FT) {
    // group: en qué grupo se ofrece; args: cuántos valores lleva; kinds: qué clase de valor admite cada uno
    const OPS = {
        lt: { group: 'num', args: 1, kinds: ['n', 'c'] },
        lte: { group: 'num', args: 1, kinds: ['n', 'c'] },
        gt: { group: 'num', args: 1, kinds: ['n', 'c'] },
        gte: { group: 'num', args: 1, kinds: ['n', 'c'] },
        between: { group: 'num', args: 2, kinds: ['n'] },
        notBetween: { group: 'num', args: 2, kinds: ['n'] },
        eq: { group: 'text', args: 1, kinds: ['s', 'c'] },
        neq: { group: 'text', args: 1, kinds: ['s', 'c'] },
        contains: { group: 'text', args: 1, kinds: ['s'] },
        startsWith: { group: 'text', args: 1, kinds: ['s'] },
        endsWith: { group: 'text', args: 1, kinds: ['s'] },
        empty: { group: 'empty', args: 0, kinds: [] },
        notEmpty: { group: 'empty', args: 0, kinds: [] },
        blankZero: { group: 'empty', args: 0, kinds: [] },
        before: { group: 'date', args: 1, kinds: ['d', 't', 'c'] },
        after: { group: 'date', args: 1, kinds: ['d', 't', 'c'] },
        dbetween: { group: 'date', args: 2, kinds: ['d', 't'] },
    };
    const OP_IDS = Object.keys(OPS);
    const GROUPS = ['num', 'text', 'empty', 'date'];
    const TARGETS = ['cell', 'row'];
    const LIMITS = { perScope: 20, text: 100, days: 36500, meaning: 80 };
    const HEX = /^#[0-9a-f]{6}$/;
    const SID = /^[A-Za-z0-9_:.-]{1,100}$/;
    const YMD = /^\d{4}-\d{2}-\d{2}$/;

    const blank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
    const fold = (v) => String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const num = (v) => (blank(v) ? null : FT.readNumber(v));
    const ymd = (v) => { if (blank(v)) return null; const p = FT.parseDate(v); return p ? FT.dateText(p) : null; };
    function addDays(day, n) { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
    // el día de HOY de quien mira: tz = minutos que su hora va detrás de UTC (Date.getTimezoneOffset()); nowMs solo lo usan las pruebas
    function todayOf(tz, nowMs) { return new Date((nowMs === undefined ? Date.now() : nowMs) - (Number(tz) || 0) * 60000).toISOString().slice(0, 10); }
    const cleanMeaning = (value) => String(value === null || value === undefined ? '' : value).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.meaning);

    // Las condiciones que se ofrecen para una columna según su tipo de dato (number, text, date, datetime, time o ninguno = automático): el orden es el del selector.
    function opsFor(type) {
        const by = (...groups) => OP_IDS.filter((id) => groups.includes(OPS[id].group));
        if (type === 'number') return by('num', 'text').filter((id) => !['contains', 'startsWith', 'endsWith'].includes(id)).concat(by('empty'));
        if (type === 'date' || type === 'datetime') return by('date', 'empty');
        if (type === 'text') return by('text', 'empty');
        if (type === 'time') return by('text', 'empty');
        return by('num', 'text', 'date', 'empty');
    }

    // ---- validar lo que llega (el servidor) --------------------------------------------------------------------------------------------------------------------
    function cleanOperand(raw, kinds, sids) {
        if (!raw || typeof raw !== 'object' || !kinds.includes(raw.k)) return { error: 'COLOR_RULE_VALUE' };
        if (raw.k === 'n') { const n = typeof raw.n === 'number' ? raw.n : (typeof raw.n === 'string' && raw.n.trim() !== '' ? Number(raw.n) : NaN); return Number.isFinite(n) && Math.abs(n) <= 1e15 ? { value: { k: 'n', n } } : { error: 'COLOR_RULE_VALUE' }; }
        if (raw.k === 's') { const s = String(raw.s === undefined || raw.s === null ? '' : raw.s).replace(/[\u0000-\u001f]/g, ' ').trim(); return s && s.length <= LIMITS.text ? { value: { k: 's', s } } : { error: 'COLOR_RULE_VALUE' }; }
        if (raw.k === 'd') { const d = String(raw.d || ''); return YMD.test(d) && ymd(d) === d ? { value: { k: 'd', d } } : { error: 'COLOR_RULE_VALUE' }; }
        if (raw.k === 't') { const n = Number(raw.n); return Number.isInteger(n) && Math.abs(n) <= LIMITS.days ? { value: { k: 't', n } } : { error: 'COLOR_RULE_VALUE' }; }
        const sid = String(raw.sid || ''); // k: 'c'
        if (!SID.test(sid)) return { error: 'COLOR_RULE_VALUE' };
        return sids.has(sid) ? { value: { k: 'c', sid } } : { error: 'COLOR_RULE_COLUMN' };
    }
    // { rule } o { error: <código> }. columns = las columnas del registro ([{ sid }]).
    function clean(raw, columns) {
        const r = raw && typeof raw === 'object' ? raw : null;
        if (!r) return { error: 'COLOR_RULE_BAD' };
        const spec = OPS[r.op];
        if (!spec || !Object.prototype.hasOwnProperty.call(OPS, r.op)) return { error: 'COLOR_RULE_BAD' };
        if (!TARGETS.includes(r.target)) return { error: 'COLOR_RULE_BAD' };
        const color = String(r.color === undefined || r.color === null ? '' : r.color).trim().toLowerCase();
        if (!HEX.test(color)) return { error: 'COLOR_RULE_BAD' };
        const sids = new Set((columns || []).map((c) => c.sid).filter(Boolean));
        const col = String(r.col || '');
        if (!SID.test(col) || !sids.has(col)) return { error: 'COLOR_RULE_COLUMN' };
        const out = { col, op: r.op, a: null, b: null, target: r.target, color, meaning: cleanMeaning(r.meaning) };
        if (spec.args >= 1) { const x = cleanOperand(r.a, spec.kinds, sids); if (x.error) return { error: x.error }; out.a = x.value; }
        if (spec.args >= 2) { const x = cleanOperand(r.b, spec.kinds, sids); if (x.error) return { error: x.error }; out.b = x.value; }
        if (spec.args === 2 && out.a.k !== out.b.k) return { error: 'COLOR_RULE_VALUE' }; // «entre» lleva los dos valores de la misma clase (dos números, dos fechas, dos «hoy ± días»)
        return { rule: out };
    }

    // ---- armar la prueba de cada regla --------------------------------------------------------------------------------------------------------------------------
    const CMP = { lt: (x, y) => x < y, lte: (x, y) => x <= y, gt: (x, y) => x > y, gte: (x, y) => x >= y };
    function build(r, idxBySid, today) {
        const spec = OPS[r.op];
        if (!spec) return null;
        const idx = idxBySid.get(r.col);
        if (idx === undefined) return null;
        const cols = [idx];
        const other = (o) => { const j = idxBySid.get(o.sid); if (j !== undefined) cols.push(j); return j; }; // undefined = esa columna ya no existe
        const op = r.op;
        let test = null;
        if (op === 'empty') test = (get) => blank(get(idx));
        else if (op === 'notEmpty') test = (get) => !blank(get(idx));
        else if (op === 'blankZero') test = (get) => { const v = get(idx); return blank(v) || num(v) === 0; };
        else if (!r.a) return null;
        else if (op === 'between' || op === 'notBetween') {
            if (!r.b || r.a.k !== 'n' || r.b.k !== 'n') return null;
            const lo = Math.min(r.a.n, r.b.n); const hi = Math.max(r.a.n, r.b.n);
            test = (get) => { const x = num(get(idx)); if (x === null) return false; return op === 'between' ? (x >= lo && x <= hi) : (x < lo || x > hi); }; // sin dato no está ni dentro ni fuera
        } else if (CMP[op]) {
            const cmp = CMP[op];
            if (r.a.k === 'n') test = (get) => { const x = num(get(idx)); return x !== null && cmp(x, r.a.n); };
            else if (r.a.k === 'c') { const j = other(r.a); if (j === undefined) return null; test = (get) => { const x = num(get(idx)); const y = num(get(j)); return x !== null && y !== null && cmp(x, y); }; } else return null;
        } else if (op === 'eq' || op === 'neq') {
            const same = (v, w) => { const vn = num(v); const wn = num(w); return vn !== null && wn !== null ? vn === wn : fold(v) === fold(w); };
            if (r.a.k === 's') test = (get) => { const v = get(idx); if (blank(v)) return op === 'neq'; const s = same(v, r.a.s); return op === 'eq' ? s : !s; };
            else if (r.a.k === 'c') { const j = other(r.a); if (j === undefined) return null; test = (get) => { const v = get(idx); if (blank(v)) return op === 'neq'; const w = get(j); const s = blank(w) ? false : same(v, w); return op === 'eq' ? s : !s; }; } else return null;
        } else if (op === 'contains' || op === 'startsWith' || op === 'endsWith') {
            if (r.a.k !== 's') return null;
            const needle = fold(r.a.s);
            const fn = op === 'contains' ? (h) => h.includes(needle) : (op === 'startsWith' ? (h) => h.startsWith(needle) : (h) => h.endsWith(needle));
            test = (get) => { const v = get(idx); return !blank(v) && fn(fold(v)); };
        } else if (op === 'before' || op === 'after') {
            const less = op === 'before';
            const yOf = r.a.k === 'd' ? () => r.a.d : (r.a.k === 't' ? (() => { const s = addDays(today, r.a.n); return () => s; })() : null);
            if (yOf) test = (get) => { const x = ymd(get(idx)); if (x === null) return false; const y = yOf(); return less ? x < y : x > y; };
            else if (r.a.k === 'c') { const j = other(r.a); if (j === undefined) return null; test = (get) => { const x = ymd(get(idx)); const y = ymd(get(j)); return x !== null && y !== null && (less ? x < y : x > y); }; } else return null;
        } else if (op === 'dbetween') {
            if (!r.b) return null;
            const at = (o) => (o.k === 'd' ? o.d : (o.k === 't' ? addDays(today, o.n) : null));
            const p = at(r.a); const q = at(r.b);
            if (p === null || q === null) return null;
            const lo = p < q ? p : q; const hi = p < q ? q : p;
            test = (get) => { const x = ymd(get(idx)); return x !== null && x >= lo && x <= hi; };
        } else return null;
        return { idx, cols, test };
    }
    // rules = { mine: [regla…], all: [regla…] } (cada regla con id y en su orden); columns = [{ sid }]; opts.today = 'AAAA-MM-DD'.
    // Devuelve { list, used, broken }: list en orden de prioridad (primero las mías, luego las de todos; dentro de cada grupo, de arriba abajo), used = los números de columna que hay que leer para evaluarlas
    // y broken = los id de las reglas que apuntan a una columna que ya no existe (se ignoran, no rompen nada).
    function compile(rules, columns, opts) {
        const today = (opts && opts.today) || todayOf(0);
        const idxBySid = new Map();
        (columns || []).forEach((c, i) => { if (c && c.sid && !idxBySid.has(c.sid)) idxBySid.set(c.sid, i); });
        const list = []; const used = new Set(); const broken = new Set();
        [['me', rules && rules.mine], ['all', rules && rules.all]].forEach(([scope, arr]) => {
            (arr || []).forEach((r) => {
                const built = build(r, idxBySid, today);
                if (!built) { broken.add(r.id); return; }
                built.cols.forEach((i) => used.add(i));
                list.push({ id: r.id, scope, target: r.target, hex: r.color, meaning: r.meaning || '', idx: built.idx, sid: r.col, test: built.test });
            });
        });
        return { list, used, broken };
    }

    // ---- para escribir en el historial (el servidor; la pantalla usa sus propios textos traducidos) ---------------------------------------------------
    const WORDS = {
        es: { lt: 'es menor que', lte: 'es menor o igual a', gt: 'es mayor que', gte: 'es mayor o igual a', between: 'está entre', notBetween: 'está fuera de', eq: 'es igual a', neq: 'es distinto de', contains: 'contiene', startsWith: 'empieza con', endsWith: 'termina con', empty: 'está vacío', notEmpty: 'no está vacío', blankZero: 'no tiene valor (vacío o 0)', before: 'es anterior a', after: 'es posterior a', dbetween: 'está entre las fechas', and: 'y', today: 'hoy', cell: 'la celda', row: 'todo el renglón', paint: 'pinta' },
        en: { lt: 'is less than', lte: 'is at most', gt: 'is greater than', gte: 'is at least', between: 'is between', notBetween: 'is outside', eq: 'equals', neq: 'is not', contains: 'contains', startsWith: 'starts with', endsWith: 'ends with', empty: 'is empty', notEmpty: 'is not empty', blankZero: 'has no value (empty or 0)', before: 'is before', after: 'is after', dbetween: 'is between the dates', and: 'and', today: 'today', cell: 'the cell', row: 'the whole row', paint: 'paints' },
    };
    // La condición sola («Stock» es menor que «Mínimo»); la pantalla la usa en la lista de reglas y describe() la completa para el historial.
    function condition(rule, labelOf, lang) {
        const w = WORDS[lang === 'en' ? 'en' : 'es'];
        const opnd = (o) => {
            if (!o) return '';
            if (o.k === 'n') return String(o.n);
            if (o.k === 's') return `«${o.s}»`;
            if (o.k === 'd') return o.d;
            if (o.k === 't') return o.n === 0 ? w.today : `${w.today} ${o.n > 0 ? '+' : '−'} ${Math.abs(o.n)}`;
            return `«${labelOf(o.sid)}»`;
        };
        const spec = OPS[rule.op] || { args: 0 };
        return [`«${labelOf(rule.col)}»`, w[rule.op] || rule.op, spec.args >= 1 ? opnd(rule.a) : '', spec.args >= 2 ? `${w.and} ${opnd(rule.b)}` : ''].filter(Boolean).join(' ');
    }
    function describe(rule, labelOf, lang) {
        const w = WORDS[lang === 'en' ? 'en' : 'es'];
        return `${condition(rule, labelOf, lang)} → ${w.paint} ${w[rule.target] || rule.target} ${rule.color}${rule.meaning ? ` («${rule.meaning}»)` : ''}`;
    }

    return { OPS, OP_IDS, GROUPS, TARGETS, LIMITS, opsFor, clean, compile, condition, describe, todayOf, addDays, cleanMeaning };
}));
