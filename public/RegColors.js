// ---------------------------------------------------------------------------
// Color de celda, renglón y columna de Registros Información (Daniel, 2026-12-10, Registros pieza 3: «Diseño › Color»).
// Es SOLO apariencia: no cambia valores, filtros, búsqueda ni totales. Un color se pone en una celda, en un renglón completo o en una columna completa, «Solo para mí» o «Para todos»;
// gana lo más específico (celda › renglón › columna) y, a igual nivel, el personal sobre el de todos.
// Color AUTOMÁTICO por regla (Daniel, 2026-12-10): además de lo puesto a mano, el resolver recibe las reglas ya compiladas (public/RegRules.js) y, a igual nivel, lo pintado a mano gana a la regla:
// celda: a mano personal › a mano de todos › regla personal › regla de todos; luego renglón (igual) y por último columna (solo a mano). Entre reglas del mismo grupo, la primera de arriba abajo que se cumple.
// Un solo archivo para el servidor (require: valida lo que llega y arma el Excel) y para la pantalla (window.RegColors).
//   rid = el renglón como lo nombra el registro («r:12» el que tiene llave, «a:3:7» el de una carga «tal cual»); sid = la llave ESTABLE de la columna (no su posición).
// Lo que manda el servidor: colors = { mine: { cells: [[rid, sid, #hex]], rows: [[rid, #hex]], cols: [[sid, #hex]] }, all: { igual }, legend: { mine: [[#hex, significado]], all: [[#hex, significado]] } }
// ---------------------------------------------------------------------------
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.RegColors = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    // Los 8 colores de siempre (el nombre de cada uno está en main.regColorName_<id>); además la persona puede sumar los suyos con «＋ Otro color»
    const BASE = [
        { id: 'yellow', hex: '#fde68a' }, { id: 'green', hex: '#bbf7d0' }, { id: 'red', hex: '#fecaca' }, { id: 'blue', hex: '#bfdbfe' },
        { id: 'orange', hex: '#fed7aa' }, { id: 'purple', hex: '#ddd6fe' }, { id: 'pink', hex: '#fbcfe8' }, { id: 'gray', hex: '#e5e7eb' },
    ];
    const TARGETS = ['cell', 'row', 'col'];
    const SCOPES = ['me', 'all'];
    const LIMITS = { perScope: 5000, customColors: 24, meaning: 80 };
    const HEX = /^#[0-9a-f]{6}$/;
    const ROW_REF = /^(?:r:\d{1,12}|a:\d{1,12}:\d{1,9})$/;
    const COL_REF = /^[A-Za-z0-9_:.-]{1,100}$/;
    const SEP = '\u0001';

    // «#RRGGBB» en minúsculas, o null si no es un color válido
    const clean = (value) => { const s = String(value === null || value === undefined ? '' : value).trim().toLowerCase(); return HEX.test(s) ? s : null; };
    const cleanRow = (value) => { const s = String(value === null || value === undefined ? '' : value).trim(); return ROW_REF.test(s) ? s : null; };
    const cleanCol = (value) => { const s = String(value === null || value === undefined ? '' : value).trim(); return COL_REF.test(s) ? s : null; };
    const cleanMeaning = (value) => String(value === null || value === undefined ? '' : value).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.meaning);
    const isBase = (hex) => BASE.some((b) => b.hex === hex);
    // La letra que se lee sobre ese relleno: oscura sobre colores claros y blanca sobre los oscuros (en pantalla y en el Excel)
    function inkFor(hex) {
        const h = clean(hex) || '#ffffff';
        const r = parseInt(h.slice(1, 3), 16); const g = parseInt(h.slice(3, 5), 16); const b = parseInt(h.slice(5, 7), 16);
        return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? '#1f2937' : '#ffffff';
    }
    // Qué color lleva cada celda: celda › renglón › columna; a igual nivel, el de la persona sobre el de todos. rules = lo que devuelve RegRules.compile (o nada).
    function resolver(colors, rules) {
        const cell = new Map(); const row = new Map(); const col = new Map(); const cellRows = new Set();
        const c = colors || {};
        [c.all, c.mine].forEach((set) => {
            if (!set) return;
            (set.cells || []).forEach((x) => { cell.set(x[0] + SEP + x[1], x[2]); cellRows.add(x[0]); });
            (set.rows || []).forEach((x) => { row.set(x[0], x[1]); });
            (set.cols || []).forEach((x) => { col.set(x[0], x[1]); });
        });
        const ruleList = rules && Array.isArray(rules.list) ? rules.list : [];
        return {
            any: cell.size + row.size + col.size + ruleList.length > 0,
            hasRules: ruleList.length > 0,
            // Los colores de UN renglón con sus reglas: get(i) = lo que trae la columna número i en ese renglón (el mismo valor que ve la tabla). at(sid) = el color de esa celda; tipAt(sid) = el significado
            // de la regla que la pintó (si la pintó una regla con significado); ruleAt(sid) = esa regla.
            forRow: (rid, get) => {
                let rowRule = null; let cellRules = null;
                if (ruleList.length && get) {
                    for (const r of ruleList) {
                        if (r.target === 'row') { if (!rowRule && r.test(get)) rowRule = r; } else if (!cellRules || !cellRules.has(r.sid)) { if (r.test(get)) { if (!cellRules) cellRules = new Map(); cellRules.set(r.sid, r); } }
                    }
                }
                const rowHex = rid ? (row.get(rid) || null) : null;
                const cellsHere = !!rid && cellRows.has(rid);
                const pick = (sid) => {
                    const m = cellsHere ? cell.get(rid + SEP + sid) : null;
                    if (m) return { hex: m, rule: null };
                    const cr = cellRules && cellRules.get(sid);
                    if (cr) return { hex: cr.hex, rule: cr };
                    if (rowHex) return { hex: rowHex, rule: null };
                    if (rowRule) return { hex: rowRule.hex, rule: rowRule };
                    return { hex: col.get(sid) || null, rule: null };
                };
                return { at: (sid) => pick(sid).hex, tipAt: (sid) => { const p = pick(sid); return p.rule ? p.rule.meaning : ''; }, ruleAt: (sid) => pick(sid).rule };
            },
            cell: (rid, sid) => cell.get(rid + SEP + sid) || null,
            row: (rid) => row.get(rid) || null,
            col: (sid) => col.get(sid) || null,
            hasCells: (rid) => cellRows.has(rid),
            at: (rid, sid) => cell.get(rid + SEP + sid) || row.get(rid) || col.get(sid) || null,
        };
    }
    // El significado de cada color (el que escribió la persona manda sobre el de todos): Map(#hex → texto)
    function meanings(legend) {
        const out = new Map();
        const l = legend || {};
        [l.all, l.mine].forEach((list) => (list || []).forEach((x) => { if (x[1]) out.set(x[0], x[1]); })); // una fila personal sin significado es solo un color de su paleta: no borra el de todos
        return out;
    }
    return { BASE, TARGETS, SCOPES, LIMITS, clean, cleanRow, cleanCol, cleanMeaning, isBase, inkFor, resolver, meanings };
}));
