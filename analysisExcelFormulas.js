'use strict';
// ---------------------------------------------------------------------------
// Las columnas formuladas (ƒ) en el Excel del Análisis (maqueta «Descargar» de Cargas Manuales, 2026-11-25, decisión 6): el Excel puede bajar cada columna formulada
//   · como FÓRMULA VIVA de Excel (si cambias una celda, se recalcula) o
//   · como VALORES (números fijos, sin fórmulas),
// y una segunda hoja «Referencia» que dice qué es cada columna, de qué registro sale y cada fórmula.
// Una columna formulada baja como VALORES (con su motivo en la hoja Referencia) cuando:
//   · la persona pidió «solo valores»;
//   · su fórmula usa algo que Excel no tiene (PRIMER.CONSUMO.*, SI.VACIO, DESDE.CONSUMO, bloques por mes o por nombre «[jun-24]», textos con * ? ~ que Excel leería como comodín);
//   · depende de una columna que no se baja (oculta o difuminada) o las columnas de su rango ya no quedan seguidas en el archivo;
//   · su fórmula es demasiado larga para Excel.
// El texto de cada fórmula SIEMPRE lo arma el servidor con el diseño del análisis (analysisAdded.formulaOfColumn): lo que manda la pantalla solo dice QUÉ columnas se bajan y en qué orden.
// Este archivo no toca la base ni el servidor: solo convierte textos (la fórmula de SGN, con funciones en español y «;», en la de un archivo .xlsx, que va en inglés y con comas) y arma la hoja Referencia.
// ---------------------------------------------------------------------------
const PLACE = '\u0001'; // dónde va el número del renglón en una fórmula armada (cada renglón de datos lleva el suyo)
const HEAD = '\u0002'; // dónde va el número del renglón del encabezado ($F$1): depende de lo que lleve el Excel arriba (marca, título, franja), que se sabe al escribirlo
const MAX_FORMULA = 8000; // Excel admite 8,192 caracteres por fórmula
const REASONS = ['asked', 'sgn', 'missing', 'range', 'long'];

// las funciones de las fórmulas de SGN (analysisAdded.js) y su nombre en un archivo .xlsx (los archivos guardan siempre los nombres en inglés)
const FUNCTIONS = {
    POTENCIA: 'POWER', MIN: 'MIN', MAX: 'MAX', LOG: 'LOG', LOG10: 'LOG10', LN: 'LN', EXP: 'EXP', ABS: 'ABS', REDONDEAR: 'ROUND', RAIZ: 'SQRT',
    SI: 'IF', Y: 'AND', O: 'OR', NO: 'NOT', ESBLANCO: 'ISBLANK', ESNUMERO: 'ISNUMBER', HALLAR: 'SEARCH', 'SI.ERROR': 'IFERROR', BUSCAR: 'LOOKUP', INDICE: 'INDEX', COINCIDIR: 'MATCH',
    SUMAPRODUCT: 'SUMPRODUCT', SUMAPRODUCTO: 'SUMPRODUCT',
    'CONTAR.BLANCO': 'COUNTBLANK', CONTARA: 'COUNTA', 'CONTAR.SI': 'COUNTIF', SUMA: 'SUM', PROMEDIO: 'AVERAGE', MEDIANA: 'MEDIAN', MODA: 'MODE',
    'SUMAR.SI': 'SUMIF', 'PROMEDIO.SI': 'AVERAGEIF', 'MIN.SI.CONJUNTO': 'MINIFS', 'MAX.SI.CONJUNTO': 'MAXIFS', COLUMNAS: 'COLUMNS',
};
// las funciones que Excel agregó después de 2007 van con este prefijo dentro del archivo (sin él, Excel dice #¿NOMBRE?)
const NEWER = new Set(['MINIFS', 'MAXIFS']);
const WORDS = { VERDADERO: 'TRUE', FALSO: 'FALSE' };

// A, B, … Z, AA… (la posición de la columna, desde 0)
function columnLetter(index) {
    let n = index + 1; let out = '';
    while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); }
    return out;
}
const letterIndex = (letters) => letters.split('').reduce((acc, ch) => acc * 26 + (ch.charCodeAt(0) - 64), 0) - 1;

const REF_AT = /^(\$?)([A-Z]{1,3})(\$?)([12])(?![A-Za-z0-9_.$(])/;
const NUMBER_AT = /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/;
const NAME_AT = /^[A-Za-z_][A-Za-z0-9_.]*/;
const PLAIN = '+-*/^&<>=(),:%';

// Convierte la fórmula de SGN («=SUMA(F2:H2)», letras del análisis COMPLETO y renglón 2) en la de este archivo.
//   toSheet(índice de la columna en el análisis completo) → índice de esa columna en el Excel que se baja, o undefined si no se baja
// Devuelve { ok: true, en, es, used } (en = el texto de la fórmula dentro del archivo, sin «=»; es = la misma con las funciones de SGN y el «=»; los dos llevan PLACE donde va el renglón de datos y HEAD donde va el del encabezado; used = las columnas del Excel que lee) o { ok: false, reason }.
function translate(formula, { toSheet }) {
    const src = String(formula || '');
    if (src[0] !== '=') return { ok: false, reason: 'sgn' };
    const text = src.slice(1);
    const fail = (reason) => ({ ok: false, reason });
    let en = ''; let es = ''; let i = 0;
    const used = new Set();
    const rowOf = (row) => (row === '1' ? HEAD : PLACE);
    // una referencia o un rango (A2:C2) que empieza en pos: { end, en, es } o { fail }
    const readRef = (pos) => {
        const first = REF_AT.exec(text.slice(pos));
        if (!first) return null;
        let end = pos + first[0].length;
        const a = { dc: first[1], g: letterIndex(first[2]), dr: first[3], row: first[4] };
        let b = null;
        if (text[end] === ':') {
            const second = REF_AT.exec(text.slice(end + 1));
            if (second) { b = { dc: second[1], g: letterIndex(second[2]), dr: second[3], row: second[4] }; end += 1 + second[0].length; }
        }
        const lo = Math.min(a.g, b ? b.g : a.g); const hi = Math.max(a.g, b ? b.g : a.g);
        const start = toSheet(lo);
        for (let k = lo; k <= hi; k += 1) {
            const s = toSheet(k);
            if (s === undefined) return { fail: 'missing' };
            if (s !== start + (k - lo)) return { fail: 'range' }; // las columnas del rango ya no quedan seguidas en el archivo
            used.add(s);
        }
        const one = (r) => `${r.dc}${columnLetter(toSheet(r.g))}${r.dr}${rowOf(r.row)}`;
        const out = b ? `${one(a)}:${one(b)}` : one(a);
        return { end, en: out, es: out };
    };
    while (i < text.length) {
        const ch = text[i];
        if (ch === '"') { // un texto entre comillas: se copia igual (las comillas dobles dentro van dobles)
            let j = i + 1; let lit = '"';
            for (;;) {
                if (j >= text.length) return fail('sgn');
                if (text[j] === '"') { if (text[j + 1] === '"') { lit += '""'; j += 2; continue; } lit += '"'; j += 1; break; }
                lit += text[j]; j += 1;
            }
            if (/[*?~]/.test(lit)) return fail('sgn'); // Excel lo leería como comodín
            en += lit; es += lit; i = j; continue;
        }
        if (ch === ';') { en += ','; es += ';'; i += 1; continue; }
        if (ch === ' ' || PLAIN.includes(ch)) { en += ch; es += ch; i += 1; continue; }
        if (/\d/.test(ch)) { const m = NUMBER_AT.exec(text.slice(i)); en += m[0]; es += m[0]; i += m[0].length; continue; }
        if (ch === '$' || /[A-Z]/.test(ch)) {
            const ref = readRef(i);
            if (ref) { if (ref.fail) return fail(ref.fail); en += ref.en; es += ref.es; i = ref.end; continue; }
        }
        if (/[A-Za-z_]/.test(ch)) {
            const m = NAME_AT.exec(text.slice(i));
            const name = m[0].toUpperCase();
            if (text[i + m[0].length] === '(') {
                const fn = FUNCTIONS[name];
                if (!fn) return fail('sgn'); // una función que Excel no tiene (PRIMER.CONSUMO.MES, SI.VACIO, DESDE.CONSUMO…)
                en += `${NEWER.has(fn) ? '_xlfn.' : ''}${fn}(`; es += `${name}(`; i += m[0].length + 1; continue;
            }
            if (WORDS[name]) { en += WORDS[name]; es += name; i += m[0].length; continue; }
            return fail('sgn');
        }
        return fail('sgn'); // [jun-24], #REF!, comillas simples…: no es una fórmula que Excel entienda
    }
    if (en.length > MAX_FORMULA) return fail('long');
    return { ok: true, en, es: `=${es}`, used }; // en va SIN el «=» (así se guarda dentro del archivo); es lleva el «=» (es lo que se lee en la hoja Referencia)
}
const withRow = (template, row, headerRow) => String(template).split(HEAD).join(String(headerRow)).split(PLACE).join(String(row));

// Qué le pasa a cada columna que se baja.
//   columns: las columnas del Excel [{ key, … }] en su orden; defs: TODAS las columnas del análisis (con formula en las agregadas), en su orden de siempre (la posición manda: de ahí salen las letras de la fórmula)
//   mode: 'live' (fórmulas de Excel) o 'values'.
// → { cols: [null | { mode: 'live', template, es } | { mode: 'values', reason }], blank: Set (columnas del Excel que leen las fórmulas vivas: sus celdas sin dato van vacías, sin guion) }
function plan({ columns, defs, mode }) {
    const defAt = new Map((defs || []).map((d, g) => [d && d.key, g]));
    const toSheetMap = new Map();
    columns.forEach((c, s) => { const g = defAt.get(c.key); if (g !== undefined && !toSheetMap.has(g)) toSheetMap.set(g, s); });
    const toSheet = (g) => toSheetMap.get(g);
    const blank = new Set();
    const cols = columns.map((c) => {
        const g = defAt.get(c.key);
        const d = g === undefined ? null : defs[g];
        if (!d || d.group !== 'added' || typeof d.formula !== 'string' || !d.formula) return null; // no es una columna formulada (o es de comentarios o selección)
        if (mode !== 'live') return { mode: 'values', reason: 'asked', formula: d.formula };
        const made = translate(d.formula, { toSheet });
        if (!made.ok) return { mode: 'values', reason: made.reason, formula: d.formula };
        made.used.forEach((s) => blank.add(s));
        return { mode: 'live', template: made.en, es: made.es, formula: d.formula };
    });
    return { cols, blank };
}

// ---- la hoja «Referencia» --------------------------------------------------------------------------------------------------------------------------------------
const TEXT = {
    es: {
        sheet: 'Referencia',
        head: ['Letra', 'Columna', 'Tipo', 'Clasificación', 'Registro de origen', 'Cómo baja', 'Fórmula', 'Nota'],
        kinds: { reference: 'Referencia (identifica el renglón)', consulted: 'Consultada de un registro', formula: 'Formulada (ƒ)', comment: 'Comentarios', select: 'Selección', other: '' },
        live: 'Fórmula de Excel (viva)',
        values: 'Valores',
        reasons: {
            asked: 'Pediste solo los valores.',
            sgn: 'Su fórmula usa algo que Excel no tiene (una función propia de SGN, un mes o un nombre entre corchetes); baja como valores.',
            missing: 'Depende de una columna que no se bajó (oculta o difuminada); baja como valores. Las letras de su fórmula son las del análisis completo.',
            range: 'Las columnas de su rango ya no quedan seguidas en el archivo; baja como valores. Las letras de su fórmula son las del análisis completo.',
            long: 'Su fórmula es demasiado larga para Excel; baja como valores.',
        },
        notes: [
            'Las celdas sin dato de las columnas que leen las fórmulas quedan vacías (sin guion), para que Excel pueda calcular.',
            'En Excel una celda vacía cuenta como 0 y una división entre 0 da error; en SGN el resultado queda vacío cuando falta un dato. Con los datos completos dan lo mismo.',
        ],
        notesTitle: 'Notas',
    },
    en: {
        sheet: 'Reference',
        head: ['Letter', 'Column', 'Type', 'Classification', 'Source record', 'How it downloads', 'Formula', 'Note'],
        kinds: { reference: 'Reference (identifies the row)', consulted: 'Looked up from a record', formula: 'Formula (ƒ)', comment: 'Comments', select: 'Selection', other: '' },
        live: 'Excel formula (live)',
        values: 'Values',
        reasons: {
            asked: 'You asked for values only.',
            sgn: 'Its formula uses something Excel does not have (an SGN-only function, or a month or name in brackets); it downloads as values.',
            missing: 'It depends on a column that was not downloaded (hidden or blurred); it downloads as values. The letters in its formula are those of the full analysis.',
            range: 'The columns in its range are no longer next to each other in the file; it downloads as values. The letters in its formula are those of the full analysis.',
            long: 'Its formula is too long for Excel; it downloads as values.',
        },
        notes: [
            'Empty cells in the columns that formulas read are left empty (no dash), so Excel can calculate.',
            'In Excel an empty cell counts as 0 and dividing by 0 is an error; in SGN the result stays empty when a value is missing. With complete data they match.',
        ],
        notesTitle: 'Notes',
    },
};

// La hoja: { name, rows: [[…]] } con el encabezado primero. registryName(clave) → nombre del registro de origen.
function referenceSheet({ columns, defs, plans, lang, registryName, firstDataRow, headerRow }) {
    const T = TEXT[lang === 'en' ? 'en' : 'es'];
    const defAt = new Map((defs || []).map((d, g) => [d && d.key, d]));
    const name = T.sheet; // si el libro ya tiene una hoja con ese nombre, writeWorkbook le agrega un número
    const rows = [T.head];
    let anyLive = false;
    columns.forEach((c, s) => {
        const d = defAt.get(c.key) || null;
        const p = plans.cols[s];
        let kind = T.kinds.other;
        if (d) {
            if (d.group === 'reference') kind = T.kinds.reference;
            else if (d.group === 'consulted') kind = T.kinds.consulted;
            else if (d.group === 'added') kind = d.kind === 'comment' ? T.kinds.comment : d.kind === 'select' ? T.kinds.select : T.kinds.formula;
        }
        let how = ''; let formula = ''; let note = '';
        if (p && p.mode === 'live') { anyLive = true; how = T.live; formula = lang === 'en' ? `=${withRow(p.template, firstDataRow, headerRow)}` : withRow(p.es, firstDataRow, headerRow); }
        else if (p) { how = T.values; formula = p.formula || ''; note = T.reasons[p.reason] || ''; }
        const origin = d && d.group === 'consulted' && d.registry && registryName ? registryName(d.registry) : '';
        rows.push([columnLetter(s), String(c.label || ''), kind, d && d.cls ? String(d.cls) : '', origin, how, formula, note]);
    });
    let titleRow = -1;
    if (anyLive) { rows.push([]); titleRow = rows.length; rows.push([T.notesTitle]); T.notes.forEach((x) => rows.push([x])); }
    return { name, rows, titleRow };
}

module.exports = { translate, plan, referenceSheet, withRow, columnLetter, FUNCTIONS, PLACE, HEAD, REASONS };
