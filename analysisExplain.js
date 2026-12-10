'use strict';
// ---------------------------------------------------------------------------
// «Explicar este análisis» (Daniel, 2026-12-10, «Sí a las recomendaciones», pieza 2): convierte la DEFINICIÓN de un análisis (sus archivos, columnas, fórmulas y criterios, que el sistema ya guarda) en un modelo
// que se puede contar: de dónde salen los datos, qué trae cada columna, cómo se calcula cada fórmula y cada criterio y, con un renglón real, cada cuenta con sus números. Lógica pura, sin base de datos: lo que
// necesita llega por `input` (el servidor lo arma desde lo que la persona ya puede ver en la pantalla). Nada se inventa: el sentido de negocio («para qué sirve») lo escribe una persona y, si falta, esa lámina no sale.
// El dibujo de las láminas vive en analysisPptx.js.
// ---------------------------------------------------------------------------
const analysisAdded = require('./analysisAdded');

const MAX_TEXT = 600;
const cleanText = (value, max) => String(value == null ? '' : value).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// ---- textos de las láminas (español / inglés) -------------------------------------------------------------------------------------------------------------------
const S = {
    es: {
        howItWorks: 'Cómo funciona', purposeTitle: 'Para qué sirve', readingTitle: 'Cómo leerlo para decidir',
        flowTitle: 'De dónde salen los datos', flowBase: 'Los renglones', flowFiles: 'Los datos', flowCalc: 'Los cálculos', flowResult: 'El resultado',
        baseOne: 'Un renglón por cada llave del archivo «{file}».', baseList: 'Un renglón por cada código de la lista que se cargó para este análisis.',
        baseUnion: 'Un renglón por cada llave que esté en cualquiera de estos archivos (sin repetir):', baseIntersect: 'Un renglón por cada llave que esté en todos estos archivos:',
        keysAre: 'La llave de cada renglón: {keys}.', dedupeWith: 'Si una llave aparece varias veces en el archivo, sale una vez por cada aparición.', dedupeWithout: 'Si una llave aparece varias veces en el archivo, sale una sola vez.',
        fromFile: 'Trae de «{file}»', fromAnalysis: 'Trae de lo que ya calculó el análisis «{file}»', formulasLine: '{n} columnas con fórmula', criteriaLine: '{n} columnas con criterio', writtenLine: '{n} columnas que escribe la persona',
        resultLine: '{cols} columnas por cada renglón', resultRows: 'Con los datos de hoy: {n} renglones', resultRowsOne: 'Con los datos de hoy: 1 renglón',
        columnsTitle: 'Las {n} columnas de cada renglón, por grupo', colGroup: 'Grupo', colCount: 'Columnas', colWhich: 'Cuáles', andMore: '… y {n} más', moreFiles: '+ {n} archivos más',
        gRef: 'Del archivo (referencia y llave)', gConsulted: 'Consultadas de archivos', gFormula: 'Fórmulas', gCriterion: 'Criterios', gWritten: 'Las escribe la persona',
        filesTitle: 'Lo que trae de «{file}»', filesTitleAn: 'Lo que trae del análisis «{file}»', filesTitleMore: ' (continúa)', filesTitleAll: 'Lo que trae de los archivos', thFile: 'Archivo', analysisPrefix: 'Análisis',
        thColumn: 'Columna', thBrings: 'Qué trae', thHow: 'Cómo', thWhen: 'Solo cuando', thFormula: 'Cómo se calcula', thResult: 'Resultado', thCount: 'Cuenta', thIf: 'Si…', thThen: 'Resultado',
        aggsum: 'suma', aggavg: 'promedio', aggmin: 'el menor', aggmax: 'el mayor', aggcount: 'cuántos renglones', aggfirst: 'el primero', aggvalue: 'el valor',
        latestLoad: 'la carga más reciente', and: 'y', or: 'o', in: 'es', not: 'no es', allValues: 'todo menos',
        formulasTitle: 'Las {n} fórmulas', formulasTitleOne: 'La fórmula', formulasTitleMore: ' (continúa)',
        criterionTitle: 'Criterio · {name}', criterionTitleMore: ' (continúa)', criterionIntro: 'Se revisan las reglas de arriba hacia abajo y gana la primera que se cumple.',
        otherwise: 'Si ninguna se cumple', emptyResult: 'queda vacío', nameOfCol: 'el nombre de esa columna', valueOfCol: 'el valor de esa columna', valueOf: 'lo que trae «{col}»',
        scanAsc: 'Recorre de «{from}» a «{to}», de izquierda a derecha, y se queda con la primera columna que {cond}', scanDesc: 'Recorre de «{from}» a «{to}», de derecha a izquierda, y se queda con la primera columna que {cond}',
        writtenTitle: 'Lo que escribe la persona', writtenComment: 'Comentarios: la persona los escribe renglón por renglón; nunca se reescriben ni se borran.', writtenSelect: 'Selección: la persona elige una opción por renglón ({options}).',
        exampleTitle: 'Un ejemplo completo', exampleTitleMore: ' (continúa)', exampleRow: 'El renglón del ejemplo', exampleHidden: 'oculto', exampleNoteHidden: 'Los valores en pesos se ocultaron.', exampleNoteAlias: 'Los nombres y códigos son de ejemplo.',
        exampleRule: 'regla {n}', exampleOtherwise: 'ninguna regla se cumplió', exampleEmpty: 'vacío',
        insideTitle: 'Lo que pasa por dentro al abrirlo', insideStep1: 'Lee los archivos', insideStep1b: 'con lo último que se cargó.', insideStep2: 'Arma los renglones', insideStep2b: 'con las llaves del archivo base.',
        insideStep3: 'Trae las columnas', insideStep3b: 'de cada archivo, cada una con su condición.', insideStep4: 'Calcula', insideStep4b: 'las fórmulas y los criterios, de izquierda a derecha.', insideStep5: 'Lo muestra', insideStep5b: 'En vivo (con los datos de hoy) o de una versión guardada.',
        insideNote: '«En vivo» siempre usa los datos y el diseño de hoy. «Extraer» guarda una copia con fecha que ya no cambia.',
        coverTag: 'Cómo funciona · {when}', versionLive: 'En vivo', versionN: 'Versión {n}', footer: '{client}  ·  {name}  ·  Cómo funciona', ofN: '{n}',
        kindOp: 'Fórmula', kindCriterion: 'Criterio', kindBlock: 'Fórmula',
        howToOperate: 'Cómo se opera', opAgendaTitle: 'Qué vas a ver', opWhat: 'Para qué sirve', opExample: 'Ejemplo', opNoText: 'Esta parte todavía no tiene explicación.', opStepOf: '{n} de {total}',
        opCloseTitle: 'Cómo seguir', opCloseBody: 'Para recordar qué hace cualquier botón: activa el Modo ayuda (el signo de interrogación de arriba) y da clic en el botón. Aparece esta misma explicación, con su ejemplo.', footerOp: '{client}  ·  {name}  ·  Cómo se opera',
        secIndexTitle: 'Pantallas de esta sección', secScreenOf: 'Pantalla {n} de {total}', secParts: '{n} partes', secMissing: 'Falta armar: ábrela y usa «Explicar» › «Cómo se opera»', secStale: 'Desactualizada: ábrela y vuelve a armarla desde «Explicar» › «Cómo se opera»', secNoAccess: 'Sin acceso a esta pantalla',
        secMore: 'y {n} más', secCountScreens: '{n} pantallas',
        ifPrefix: 'Si', thenArrow: '→',
        fnPow: 'potencia', fnMin: 'mínimo', fnMax: 'máximo', fnLogbase: 'logaritmo base', fnRound: 'redondear', fnSqrt: 'raíz', fnLn: 'ln', fnLog10: 'log10', fnExp: 'exp', fnAbs: 'valor absoluto',
        whenIf: 'Si', whenThen: 'entonces', whenElse: 'si no', isBlank: 'está vacío', between: 'está entre {a} y {b}', outside: 'está fuera de {a} y {b}',
        opLt: 'es menor que', opLte: 'es menor o igual que', opGt: 'es mayor que', opGte: 'es mayor o igual que', opEq: 'es igual a', opNeq: 'es distinto de', opContains: 'contiene', opEmpty: 'está vacío', opNotEmpty: 'no está vacío', opBlankZero: 'está vacío o vale 0', opBetween: 'está entre {a} y {b}', opNotBetween: 'está fuera de {a} y {b}',
        stepStart: 'Empieza con', stepAdd: 'suma', stepSub: 'resta', stepMul: 'multiplica por', stepDiv: 'divide entre',
        bfBlank: 'cuántas columnas están vacías en', bfFilled: 'cuántas columnas tienen dato en', bfZero: 'cuántas columnas valen cero en', bfMeet: 'cuántas columnas de {range} {cond}', bfSum: 'la suma de', bfAvg: 'el promedio de', bfMin: 'el menor valor de', bfMax: 'el mayor valor de', bfMedian: 'la mediana de', bfMode: 'la moda de',
        bfMonths: 'cuántos meses hay desde el primer consumo hasta el final de', bfPcMes: 'el primer mes con consumo mayor que 0 en', bfPcCol: 'el nombre de la primera columna con consumo en', bfPcVal: 'el valor del primer mes con consumo en',
        rangeFromTo: 'las columnas de «{a}» a «{b}»', rangeMonths: 'los meses de {a} a {b}', rangeMonthsLast: 'los meses de {a} al último', rangeNames: 'las columnas {list}',
        onlyThose: 'solo las que {cond}', fromFirst: 'contando desde su primer consumo', ifEmptyNum: 'si no hay nada, pone {v}', ifEmptyText: 'si no hay nada, pone «{v}»', ifEmptyCol: 'si no hay nada, pone lo que trae «{v}»',
        cmpLt: 'es menor que', cmpLte: 'es menor o igual que', cmpGt: 'es mayor que', cmpGte: 'es mayor o igual que', cmpEq: 'es igual a', cmpNeq: 'es distinto de',
    },
    en: {
        howItWorks: 'How it works', purposeTitle: 'What it is for', readingTitle: 'How to read it to decide',
        flowTitle: 'Where the data comes from', flowBase: 'The rows', flowFiles: 'The data', flowCalc: 'The calculations', flowResult: 'The result',
        baseOne: 'One row for each key in the file “{file}”.', baseList: 'One row for each code in the list loaded for this analysis.',
        baseUnion: 'One row for each key found in any of these files (no repeats):', baseIntersect: 'One row for each key found in all of these files:',
        keysAre: 'The key of each row: {keys}.', dedupeWith: 'If a key shows up several times in the file, it comes out once per appearance.', dedupeWithout: 'If a key shows up several times in the file, it comes out only once.',
        fromFile: 'Brings from “{file}”', fromAnalysis: 'Brings what the analysis “{file}” already calculated', formulasLine: '{n} formula columns', criteriaLine: '{n} criterion columns', writtenLine: '{n} columns written by a person',
        resultLine: '{cols} columns for each row', resultRows: 'With today’s data: {n} rows', resultRowsOne: 'With today’s data: 1 row',
        columnsTitle: 'The {n} columns of each row, by group', colGroup: 'Group', colCount: 'Columns', colWhich: 'Which ones', andMore: '… and {n} more', moreFiles: '+ {n} more files',
        gRef: 'From the file (reference and key)', gConsulted: 'Looked up from files', gFormula: 'Formulas', gCriterion: 'Criteria', gWritten: 'Written by a person',
        filesTitle: 'What it brings from “{file}”', filesTitleAn: 'What it brings from the analysis “{file}”', filesTitleMore: ' (continued)', filesTitleAll: 'What it brings from the files', thFile: 'File', analysisPrefix: 'Analysis',
        thColumn: 'Column', thBrings: 'What it brings', thHow: 'How', thWhen: 'Only when', thFormula: 'How it is calculated', thResult: 'Result', thCount: 'Calculation', thIf: 'If…', thThen: 'Result',
        aggsum: 'sum', aggavg: 'average', aggmin: 'the lowest', aggmax: 'the highest', aggcount: 'how many rows', aggfirst: 'the first one', aggvalue: 'the value',
        latestLoad: 'the most recent load', and: 'and', or: 'or', in: 'is', not: 'is not', allValues: 'everything except',
        formulasTitle: 'The {n} formulas', formulasTitleOne: 'The formula', formulasTitleMore: ' (continued)',
        criterionTitle: 'Criterion · {name}', criterionTitleMore: ' (continued)', criterionIntro: 'The rules are checked from top to bottom and the first one that is met wins.',
        otherwise: 'If none is met', emptyResult: 'it stays empty', nameOfCol: 'the name of that column', valueOfCol: 'the value of that column', valueOf: 'what “{col}” brings',
        scanAsc: 'Goes from “{from}” to “{to}”, left to right, and keeps the first column that {cond}', scanDesc: 'Goes from “{from}” to “{to}”, right to left, and keeps the first column that {cond}',
        writtenTitle: 'What a person writes', writtenComment: 'Comments: a person writes them row by row; they are never rewritten or deleted.', writtenSelect: 'Selection: a person picks one option per row ({options}).',
        exampleTitle: 'A complete example', exampleTitleMore: ' (continued)', exampleRow: 'The example row', exampleHidden: 'hidden', exampleNoteHidden: 'Amounts in money were hidden.', exampleNoteAlias: 'Names and codes are examples.',
        exampleRule: 'rule {n}', exampleOtherwise: 'no rule was met', exampleEmpty: 'empty',
        insideTitle: 'What happens inside when you open it', insideStep1: 'Reads the files', insideStep1b: 'with the latest load.', insideStep2: 'Builds the rows', insideStep2b: 'from the keys of the base file.',
        insideStep3: 'Brings the columns', insideStep3b: 'from each file, each with its own condition.', insideStep4: 'Calculates', insideStep4b: 'the formulas and criteria, left to right.', insideStep5: 'Shows it', insideStep5b: 'Live (today’s data) or from a saved version.',
        insideNote: '“Live” always uses today’s data and design. “Extract” saves a dated copy that never changes again.',
        coverTag: 'How it works · {when}', versionLive: 'Live', versionN: 'Version {n}', footer: '{client}  ·  {name}  ·  How it works', ofN: '{n}',
        kindOp: 'Formula', kindCriterion: 'Criterion', kindBlock: 'Formula',
        howToOperate: 'How to operate it', opAgendaTitle: 'What you will see', opWhat: 'What it is for', opExample: 'Example', opNoText: 'This part has no explanation yet.', opStepOf: '{n} of {total}',
        opCloseTitle: 'What to do next', opCloseBody: 'To remember what any button does: turn on Help mode (the question mark at the top) and click the button. The same explanation appears, with its example.', footerOp: '{client}  ·  {name}  ·  How to operate it',
        secIndexTitle: 'Screens in this section', secScreenOf: 'Screen {n} of {total}', secParts: '{n} parts', secMissing: 'Not built yet: open it and use "Explain" › "How to operate it"', secStale: 'Out of date: open it and build it again from "Explain" › "How to operate it"', secNoAccess: 'No access to this screen',
        secMore: 'and {n} more', secCountScreens: '{n} screens',
        ifPrefix: 'If', thenArrow: '→',
        fnPow: 'power', fnMin: 'min', fnMax: 'max', fnLogbase: 'log base', fnRound: 'round', fnSqrt: 'sqrt', fnLn: 'ln', fnLog10: 'log10', fnExp: 'exp', fnAbs: 'absolute value',
        whenIf: 'If', whenThen: 'then', whenElse: 'otherwise', isBlank: 'is empty', between: 'is between {a} and {b}', outside: 'is outside {a} and {b}',
        opLt: 'is less than', opLte: 'is less than or equal to', opGt: 'is greater than', opGte: 'is greater than or equal to', opEq: 'equals', opNeq: 'is different from', opContains: 'contains', opEmpty: 'is empty', opNotEmpty: 'is not empty', opBlankZero: 'is empty or equals 0', opBetween: 'is between {a} and {b}', opNotBetween: 'is outside {a} and {b}',
        stepStart: 'Starts with', stepAdd: 'adds', stepSub: 'subtracts', stepMul: 'multiplies by', stepDiv: 'divides by',
        bfBlank: 'how many columns are empty in', bfFilled: 'how many columns have data in', bfZero: 'how many columns are zero in', bfMeet: 'how many columns of {range} {cond}', bfSum: 'the sum of', bfAvg: 'the average of', bfMin: 'the lowest of', bfMax: 'the highest of', bfMedian: 'the median of', bfMode: 'the mode of',
        bfMonths: 'how many months from the first consumption to the end of', bfPcMes: 'the first month with consumption above 0 in', bfPcCol: 'the name of the first column with consumption in', bfPcVal: 'the value of the first month with consumption in',
        rangeFromTo: 'the columns from “{a}” to “{b}”', rangeMonths: 'the months from {a} to {b}', rangeMonthsLast: 'the months from {a} to the last one', rangeNames: 'the columns {list}',
        onlyThose: 'only those that {cond}', fromFirst: 'counting from the first consumption', ifEmptyNum: 'if there is nothing, it puts {v}', ifEmptyText: 'if there is nothing, it puts “{v}”', ifEmptyCol: 'if there is nothing, it puts what “{v}” brings',
        cmpLt: 'is less than', cmpLte: 'is less than or equal to', cmpGt: 'is greater than', cmpGte: 'is greater than or equal to', cmpEq: 'equals', cmpNeq: 'is different from',
    },
};
const fill = (text, params) => String(text).replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? params[k] : m));
const MONTHS = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] };

// ---- números y valores ------------------------------------------------------------------------------------------------------------------------------------------
function makeFormat(lang, hiddenText) {
    const locale = lang === 'en' ? 'en-US' : 'es-MX';
    const num = (n, decimals) => {
        if (!Number.isFinite(n)) return '';
        const opts = Number.isInteger(decimals) ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals } : { maximumFractionDigits: 4 };
        return n.toLocaleString(locale, opts);
    };
    // en las cuentas del ejemplo los números van con toda su precisión (hasta 6 decimales): así la cuenta que se lee da lo que dice el resultado
    const precise = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v.toLocaleString(locale, { maximumFractionDigits: 6 }) : '') : (v === null || v === undefined ? '' : String(v)));
    const value = (v, decimals) => {
        if (v === null || v === undefined || v === '') return '';
        if (typeof v === 'number') return num(v, decimals);
        if (typeof v === 'boolean') return v ? 'sí' : 'no';
        return String(v);
    };
    return { num, value, precise, hidden: hiddenText };
}
const isBlank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

// ---- las columnas de las que depende una columna agregada (para saber si hereda un valor en pesos) -------------------------------------------------------------------------
function refsOf(def) {
    const out = new Set();
    const addKey = (k) => { if (typeof k === 'string') out.add(k); };
    const walk = (n) => {
        if (!n || typeof n !== 'object') return;
        if (typeof n.col === 'string') addKey(n.col);
        ['l', 'r', 'when', 'then', 'else', 'not', 'blank'].forEach((k) => { if (n[k] && typeof n[k] === 'object') walk(n[k]); });
        ['args', 'and', 'or', 'between', 'outside'].forEach((k) => { if (Array.isArray(n[k])) n[k].forEach(walk); });
    };
    if (def.expr) walk(def.expr);
    if (Array.isArray(def.steps)) def.steps.forEach((s) => { if (s.arg && typeof s.arg.col === 'string') addKey(s.arg.col); });
    if (Array.isArray(def.rules)) def.rules.forEach((r) => { (r.conds || []).forEach((c) => addKey(c.col)); if (r.result && r.result.col) addKey(r.result.col); });
    if (def.otherwise && def.otherwise.col) addKey(def.otherwise.col);
    if (Array.isArray(def.pieces)) def.pieces.forEach((p) => { if (p.type === 'col') addKey(p.col); if (p.ifEmpty && p.ifEmpty.kind === 'col') addKey(p.ifEmpty.col); });
    if (def.ifEmpty && def.ifEmpty.kind === 'col') addKey(def.ifEmpty.col);
    return out;
}

// ---- la explicación ---------------------------------------------------------------------------------------------------------------------------------------------
// input: { lang, analysis: { id, name, area, design }, columns (las del Análisis: group, key, label, cls, kind, isKey, id, registry, agg, valueCols, fmt, decimals), row (un renglón calculado, o null), rowRef,
//          registryName(key), fileColumns(key) → Map(clave → nombre) o null, clientName, version: { live, version } | null, rowsCount, options: { purpose, reading, hideMoney, alias }, now: Date }
function buildModel(input) {
    const lang = input.lang === 'en' ? 'en' : 'es';
    const T = S[lang];
    const t = (key, params) => fill(T[key] === undefined ? key : T[key], params);
    const analysis = input.analysis || {};
    const design = analysis.design || {};
    const columns = Array.isArray(input.columns) ? input.columns : [];
    const opts = input.options || {};
    const registryName = typeof input.registryName === 'function' ? input.registryName : (k) => String(k);
    const fileColumns = typeof input.fileColumns === 'function' ? input.fileColumns : () => null;
    const q = (s) => (lang === 'en' ? `“${s}”` : `«${s}»`);
    const labelOf = new Map(columns.map((c) => [c.key, c.label || c.key]));
    const indexOf = new Map(columns.map((c, i) => [c.key, i]));
    const row = Array.isArray(input.row) ? input.row : null;
    const lab = (key) => labelOf.get(key) || String(key);

    // ¿cuáles columnas son dinero? (formato «dinero») y las que se calculan con ellas: con «Ocultar costos» sus valores no salen
    const looks = design.looks || {};
    const consultedDefs = new Map((design.columns || design.consulted || []).map((c) => [c.id, c]));
    const addedDefs = new Map((design.added || []).map((a) => [analysisAdded.addedKey(a), a]));
    const isMoneyFmt = (f) => !!f && JSON.stringify(f).toLowerCase().includes('money');
    const hiddenKeys = new Set();
    if (opts.hideMoney) {
        columns.forEach((c) => {
            const def = c.group === 'consulted' ? consultedDefs.get(c.id) : null;
            if (c.fmt === 'money' || (def && def.fmt === 'money') || isMoneyFmt(looks[c.key])) hiddenKeys.add(c.key);
        });
        let grew = true;
        while (grew) {
            grew = false;
            addedDefs.forEach((def, key) => { if (!hiddenKeys.has(key) && [...refsOf(def)].some((r) => hiddenKeys.has(r))) { hiddenKeys.add(key); grew = true; } });
        }
    }
    const fmt = makeFormat(lang, T.exampleHidden);
    const colDecimals = (key) => { const c = columns[indexOf.get(key)]; return c && Number.isInteger(c.decimals) ? c.decimals : undefined; };
    const cell = (key) => { const i = indexOf.get(key); return row && i !== undefined ? row[i] : undefined; };
    const shownValue = (key) => (hiddenKeys.has(key) ? T.exampleHidden : fmt.value(cell(key), colDecimals(key)));

    // ---- texto de una expresión ----
    const FN_NAME = { pow: T.fnPow, min: T.fnMin, max: T.fnMax, logbase: T.fnLogbase, round: T.fnRound, sqrt: T.fnSqrt, ln: T.fnLn, log10: T.fnLog10, exp: T.fnExp, abs: T.fnAbs };
    const SYM = { add: '+', sub: '−', mul: '×', div: '÷' };
    const PREC = { add: 1, sub: 1, mul: 2, div: 2 };
    const CMP = { lt: T.cmpLt, lte: T.cmpLte, gt: T.cmpGt, gte: T.cmpGte, eq: T.cmpEq, neq: T.cmpNeq };
    // leaf(key) = cómo se escribe una columna (su nombre, o su valor en el ejemplo)
    function exprText(node, leaf, parentPrec = 0, isRight = false) {
        if (!node || typeof node !== 'object') return '';
        if (typeof node.col === 'string') return leaf(node.col);
        if (node.text !== undefined) return lang === 'en' ? `“${node.text}”` : `«${node.text}»`;
        if (node.value !== undefined && node.op === undefined && node.fn === undefined && node.cmp === undefined) return fmt.num(node.value);
        if (node.bool !== undefined) return node.bool ? (lang === 'en' ? 'true' : 'verdadero') : (lang === 'en' ? 'false' : 'falso');
        if (node.op) {
            const p = PREC[node.op];
            const s = `${exprText(node.l, leaf, p, false)} ${SYM[node.op]} ${exprText(node.r, leaf, p, true)}`;
            return p < parentPrec || (p === parentPrec && isRight && (node.op === 'sub' || node.op === 'div')) ? `(${s})` : s;
        }
        if (node.fn) return `${FN_NAME[node.fn] || node.fn}(${node.args.map((a) => exprText(a, leaf)).join('; ')})`;
        if (node.cmp) return `${exprText(node.l, leaf)} ${CMP[node.cmp] || node.cmp} ${exprText(node.r, leaf)}`;
        if (node.and) return `(${node.and.map((a) => exprText(a, leaf)).join(` ${T.and} `)})`;
        if (node.or) return `(${node.or.map((a) => exprText(a, leaf)).join(` ${T.or} `)})`;
        if (node.not !== undefined) return `${lang === 'en' ? 'not' : 'no'} (${exprText(node.not, leaf)})`;
        if (node.between) return `${exprText(node.between[0], leaf)} ${fill(T.between, { a: exprText(node.between[1], leaf), b: exprText(node.between[2], leaf) })}`;
        if (node.outside) return `${exprText(node.outside[0], leaf)} ${fill(T.outside, { a: exprText(node.outside[1], leaf), b: exprText(node.outside[2], leaf) })}`;
        if (node.blank !== undefined) return `${exprText(node.blank, leaf)} ${T.isBlank}`;
        if (node.when !== undefined) return `${T.whenIf} ${exprText(node.when, leaf)} ${T.whenThen} ${exprText(node.then, leaf)} ${T.whenElse} ${exprText(node.else, leaf)}`;
        return '';
    }
    // «Operación paso a paso»: de arriba hacia abajo sobre un acumulador
    function stepsText(steps, leaf) {
        let acc = '';
        steps.forEach((s, i) => {
            const arg = s.arg ? (s.arg.col !== undefined ? leaf(s.arg.col) : fmt.num(s.arg.value)) : '';
            if (i === 0) { acc = arg; return; }
            if (SYM[s.op]) acc = `(${acc} ${SYM[s.op]} ${arg})`;
            else acc = s.arg !== undefined ? `${FN_NAME[s.op] || s.op}(${acc}; ${arg})` : `${FN_NAME[s.op] || s.op}(${acc})`;
        });
        return acc.startsWith('(') && acc.endsWith(')') && !/^\(.*\).*\(/.test(acc) ? acc.slice(1, -1) : acc;
    }
    const valueText = (v) => (typeof v === 'number' ? fmt.num(v) : String(v));
    function condText(c) {
        const base = {
            lt: T.opLt, lte: T.opLte, gt: T.opGt, gte: T.opGte, eq: T.opEq, neq: T.opNeq, contains: T.opContains, empty: T.opEmpty, notEmpty: T.opNotEmpty, blankZero: T.opBlankZero,
        };
        if (c.op === 'between') return fill(T.opBetween, { a: valueText(c.value), b: valueText(c.value2) });
        if (c.op === 'notBetween') return fill(T.opNotBetween, { a: valueText(c.value), b: valueText(c.value2) });
        const word = base[c.op] || c.op;
        return c.value !== undefined ? `${word} ${typeof c.value === 'number' ? fmt.num(c.value) : q(c.value)}` : word;
    }
    const nameLeaf = (key) => q(lab(key));
    const resultText = (res) => {
        if (!res || res.empty) return T.emptyResult;
        if (res.name) return T.nameOfCol;
        if (res.found) return T.valueOfCol;
        if (res.col !== undefined) return fill(T.valueOf, { col: lab(res.col) });
        if (res.text !== undefined) return q(res.text);
        return fmt.num(res.value);
    };
    // un criterio: sus reglas en orden
    function criterionRules(def) {
        const rules = (def.rules || []).map((r) => {
            if (r.scan) {
                const cond = condText(r.scan.cond);
                const text = fill(r.scan.dir === 'desc' ? T.scanDesc : T.scanAsc, { from: lab(r.scan.from), to: lab(r.scan.to), cond });
                return { cond: text, result: resultText(r.result) };
            }
            const joiner = r.join === 'or' ? ` ${T.or} ` : ` ${T.and} `;
            return { cond: (r.conds || []).map((c) => `${nameLeaf(c.col)} ${condText(c)}`).join(joiner), result: resultText(r.result) };
        });
        return { rules, otherwise: def.otherwise ? resultText(def.otherwise) : null };
    }
    // un bloque: un cálculo sobre un grupo de columnas (como un rango de Excel)
    function blockRangeText(blocks) {
        const parts = (blocks || []).map((b) => {
            if (b.mode === 'months') {
                const fm = (p) => { const m = /^(\d{4})-(\d{2})$/.exec(p || ''); return m ? `${MONTHS[lang][Number(m[2]) - 1]}-${m[1].slice(2)}` : String(p || ''); };
                return b.to ? fill(T.rangeMonths, { a: fm(b.from), b: fm(b.to) }) : fill(T.rangeMonthsLast, { a: fm(b.from) });
            }
            if (b.mode === 'names') return fill(T.rangeNames, { list: b.keys.slice(0, 6).map((k) => q(lab(k))).join(', ') + (b.keys.length > 6 ? ` (+${b.keys.length - 6})` : '') });
            return fill(T.rangeFromTo, { a: lab(b.from), b: lab(b.to) });
        });
        return parts.join(` ${T.and} `);
    }
    function pieceText(p) {
        if (p.type === 'col') return nameLeaf(p.col);
        if (p.type === 'num') return fmt.num(p.value);
        const range = blockRangeText(p.blocks);
        const cond = p.cond ? condText({ op: p.cond.op, value: p.cond.value }) : '';
        const FNK = { blank: T.bfBlank, filled: T.bfFilled, zero: T.bfZero, sum: T.bfSum, avg: T.bfAvg, min: T.bfMin, max: T.bfMax, median: T.bfMedian, mode: T.bfMode, months: T.bfMonths, pcMes: T.bfPcMes, pcCol: T.bfPcCol, pcVal: T.bfPcVal };
        let out = p.fn === 'meet' ? fill(T.bfMeet, { range, cond }) : `${FNK[p.fn] || p.fn} ${range}`;
        if (p.fn !== 'meet' && cond) out += `, ${fill(T.onlyThose, { cond })}`;
        if (p.fromFirst) out += `, ${T.fromFirst}`;
        if (p.ifEmpty) out += `; ${p.ifEmpty.kind === 'num' ? fill(T.ifEmptyNum, { v: fmt.num(p.ifEmpty.value) }) : (p.ifEmpty.kind === 'text' ? fill(T.ifEmptyText, { v: p.ifEmpty.value }) : fill(T.ifEmptyCol, { v: lab(p.ifEmpty.col) }))}`;
        return out;
    }
    function blockText(def) {
        const { pieces, ops } = analysisAdded.piecesOf(def);
        let out = pieceText(pieces[0]);
        for (let i = 1; i < pieces.length; i += 1) out = `(${out}) ${SYM[ops[i - 1]]} (${pieceText(pieces[i])})`;
        return out;
    }

    // ---- clasificar las columnas ----
    const refCols = columns.filter((c) => c.group === 'reference');
    const consCols = columns.filter((c) => c.group === 'consulted');
    const addCols = columns.filter((c) => c.group === 'added');
    const kindOf = (c) => c.kind || (addedDefs.get(c.key) || {}).kind || '';
    const formulaCols = addCols.filter((c) => ['op', 'block'].includes(kindOf(c)));
    const criterionCols = addCols.filter((c) => kindOf(c) === 'criterion');
    const writtenCols = addCols.filter((c) => ['comment', 'select'].includes(kindOf(c)));
    const sizeOf = (list) => list.length;
    const listOf = (cols) => { const names = cols.map((c) => c.label || c.key); const shown = names.slice(0, 8); return shown.join(', ') + (names.length > shown.length ? ` ${t('andMore', { n: names.length - shown.length })}` : ''); };

    // ---- de dónde salen los datos ----
    const baseFiles = [];
    const isList = design.baseRegistry === '@lista';
    if (design.baseRegistry && !isList) baseFiles.push(registryName(design.baseRegistry));
    (design.baseFiles || []).forEach((f) => baseFiles.push(registryName(f.registry)));
    if (!design.baseRegistry && design.registries && design.registries.length) design.registries.forEach((r) => baseFiles.push(registryName(r)));
    const keyLabels = refCols.filter((c) => c.isKey).map((c) => c.label || c.key);
    const baseLines = [];
    if (isList) baseLines.push(t('baseList'));
    else if (baseFiles.length > 1) baseLines.push(t(design.baseMode === 'intersect' ? 'baseIntersect' : 'baseUnion'));
    else if (baseFiles.length === 1) baseLines.push(t('baseOne', { file: baseFiles[0] }));
    if (keyLabels.length) baseLines.push(t('keysAre', { keys: keyLabels.map(q).join(', ') }));
    if (design.baseRegistry && !isList && baseFiles.length === 1) baseLines.push(t(design.dedupe === 'con' ? 'dedupeWith' : 'dedupeWithout'));

    // lo que trae cada archivo
    const aggName = (a) => T[`agg${a}`] || a;
    const byFile = new Map();
    consCols.forEach((c) => {
        const def = consultedDefs.get(c.id) || {};
        const registry = c.registry || def.registry || '';
        if (!byFile.has(registry)) byFile.set(registry, []);
        const fc = fileColumns(registry);
        const fname = (k) => (fc && fc.get(k)) || k;
        const brings = [...(def.valueCols || c.valueCols || []).map(fname), ...((def.live || []).length ? [t('latestLoad')] : [])];
        const conds = (def.conds || []).map((cd, i) => {
            const lead = i ? ` ${cd.join === 'or' ? T.or : T.and} ` : '';
            const colName = cd.b ? lab(`ref_${cd.col}`) : fname(cd.col);
            if (cd.other) return `${lead}${q(colName)} ${cd.not ? T.cmpNeq : T.cmpEq} ${q(cd.ob ? lab(`ref_${cd.other}`) : fname(cd.other))}`;
            const vals = (cd.values || []).slice(0, 4).map(q).join(', ') + ((cd.values || []).length > 4 ? ` (+${cd.values.length - 4})` : '');
            return `${lead}${q(colName)} ${cd.not ? T.not : T.in} ${vals}`;
        });
        byFile.get(registry).push({ label: c.label || c.key, brings: brings.length ? brings.join(', ') : '', how: aggName(def.agg || c.agg || 'sum'), when: conds.join('') });
    });
    const files = [...byFile.entries()].map(([registry, cols]) => ({ registry, name: registryName(registry), fromAnalysis: /^@an:/.test(registry), columns: cols }));

    // ---- fórmulas y criterios ----
    const formulas = formulaCols.map((c) => {
        const def = addedDefs.get(c.key) || {};
        const text = def.kind === 'block' ? blockText(def) : (def.expr ? exprText(def.expr, nameLeaf) : stepsText(def.steps || [], nameLeaf));
        return { key: c.key, name: c.label, cls: c.cls || '', text };
    });
    const criteria = criterionCols.map((c) => {
        const def = addedDefs.get(c.key) || {};
        return { key: c.key, name: c.label, cls: c.cls || '', ...criterionRules(def) };
    });
    const written = writtenCols.map((c) => {
        const def = addedDefs.get(c.key) || {};
        return { name: c.label, kind: def.kind, text: def.kind === 'select' ? t('writtenSelect', { options: (def.options || []).map((o) => o.t).join(', ') }) : t('writtenComment') };
    });

    // ---- el ejemplo con cuentas ----
    let example = null;
    if (row) {
        const aliasOn = !!opts.alias;
        let n = 0;
        const refCells = refCols.filter((c) => !c.origin).slice(0, 6).map((c) => {
            let v = fmt.value(cell(c.key));
            if (aliasOn) { n += 1; v = c.isKey ? `${lang === 'en' ? 'Example' : 'Ejemplo'} ${n}` : (lang === 'en' ? 'Example name' : 'Nombre de ejemplo'); }
            return { label: c.label || c.key, value: v };
        });
        const rowsOut = [];
        // lo que ya trae el renglón de los archivos (solo las consultadas que usa alguna cuenta; el resto se ve en las láminas de columnas)
        const usedKeys = new Set();
        addedDefs.forEach((def) => refsOf(def).forEach((k) => usedKeys.add(k)));
        const leafValue = (key) => {
            if (hiddenKeys.has(key)) return T.exampleHidden;
            const v = cell(key);
            return isBlank(v) ? T.exampleEmpty : fmt.precise(v);
        };
        addCols.forEach((c) => {
            const def = addedDefs.get(c.key) || {};
            if (!['op', 'criterion', 'block'].includes(def.kind)) return;
            let sum = '';
            if (def.kind === 'op') {
                const hide = hiddenKeys.has(c.key);
                const leaf = hide ? nameLeaf : leafValue;
                sum = def.expr ? exprText(def.expr, leaf) : stepsText(def.steps || [], leaf);
            } else if (def.kind === 'criterion') {
                const hit = firedRule(def, cell, lab, condText, fmt, T);
                sum = hit;
            } else {
                sum = blockText(def);
            }
            rowsOut.push({ label: c.label, cls: c.cls || '', count: sum, result: hiddenKeys.has(c.key) ? T.exampleHidden : (isBlank(cell(c.key)) ? T.exampleEmpty : shownValue(c.key)) });
        });
        example = { ref: refCells, rows: rowsOut, hidden: hiddenKeys.size > 0, alias: aliasOn, used: usedKeys.size };
        if (!rowsOut.length) example = null;
    }

    const counts = { reference: sizeOf(refCols), consulted: sizeOf(consCols), formulas: sizeOf(formulaCols), criteria: sizeOf(criterionCols), written: sizeOf(writtenCols), total: columns.length };
    const groups = [
        { key: 'ref', name: T.gRef, count: counts.reference, list: listOf(refCols) },
        { key: 'consulted', name: T.gConsulted, count: counts.consulted, list: listOf(consCols) },
        { key: 'formula', name: T.gFormula, count: counts.formulas, list: listOf(formulaCols) },
        { key: 'criterion', name: T.gCriterion, count: counts.criteria, list: listOf(criterionCols) },
        { key: 'written', name: T.gWritten, count: counts.written, list: listOf(writtenCols) },
    ].filter((g) => g.count > 0);
    const version = input.version || null;
    const when = version ? (version.live ? T.versionLive : t('versionN', { n: version.version })) : T.versionLive;
    const dateText = (input.now instanceof Date ? input.now : new Date()).toISOString().slice(0, 10);
    return {
        lang, T, title: cleanText(analysis.name, 120) || 'Análisis', client: cleanText(input.clientName, 80), when, date: dateText,
        purpose: cleanText(opts.purpose, MAX_TEXT), reading: cleanText(opts.reading, MAX_TEXT),
        flow: { baseLines, baseFiles: baseFiles.length > 1 ? baseFiles : [], files: files.map((f) => ({ name: f.name, fromAnalysis: f.fromAnalysis, count: f.columns.length })) },
        counts, groups, files, formulas, criteria, written, example, rowsCount: Number.isInteger(input.rowsCount) ? input.rowsCount : null,
        t,
    };
}

// Qué regla de un criterio se cumplió con los datos del renglón (para contar la cuenta del ejemplo)
function firedRule(def, cell, lab, condText, fmt, T) {
    const get = (k) => cell(k);
    for (let i = 0; i < (def.rules || []).length; i += 1) {
        const r = def.rules[i];
        if (r.scan) continue; // las reglas de bloque se leen en la lámina del criterio
        const results = (r.conds || []).map((c) => analysisAdded.testCond(c, get(c.col)));
        if (r.join === 'or' ? results.some(Boolean) : results.every(Boolean)) {
            const parts = (r.conds || []).map((c) => `${lab(c.col)} = ${isBlank(cell(c.col)) ? T.exampleEmpty : fmt.precise(cell(c.col))}`);
            return `${fill(T.exampleRule, { n: i + 1 })}: ${parts.join(', ')}`;
        }
    }
    return T.exampleOtherwise;
}

// «Cómo se opera» (Daniel, 2026-12-10, pieza 2.2): una lámina por cada botón o zona de la pantalla del análisis, con su foto (la de la pantalla real, con esa parte señalada) y lo que dice el Modo ayuda.
// photos = [{ key, name, what, example, buf (JPEG), w, h }] ya validadas por el servidor; los textos salen del Modo ayuda del idioma de la persona (nada se inventa).
// subject: 'screen' = «Explicar esta pantalla» (pieza 3: Registros y Catálogos; analysis = { id: 0, name: nombre de la pantalla }); por omisión es la pantalla de un análisis.
function buildOperateModel(input) {
    const lang = input.lang === 'en' ? 'en' : 'es';
    const T = { ...S[lang], howItWorks: S[lang].howToOperate, footer: S[lang].footerOp };
    const analysis = input.analysis || {};
    const steps = (Array.isArray(input.photos) ? input.photos : []).map((p) => ({
        key: p.key, name: cleanText(p.name, 80), what: cleanText(p.what, 520), example: cleanText(p.example, 360), buf: p.buf, w: p.w, h: p.h,
    }));
    return {
        kind: 'operate', subject: input.subject === 'screen' ? 'screen' : 'analysis', lang, T, title: cleanText(analysis.name, 120) || (input.subject === 'screen' ? (lang === 'en' ? 'Screen' : 'Pantalla') : 'Análisis'), client: cleanText(input.clientName, 80), when: '', date: (input.now instanceof Date ? input.now : new Date()).toISOString().slice(0, 10),
        steps, t: (key, params) => fill(T[key] === undefined ? key : T[key], params),
    };
}

// «Explicar esta sección» (Daniel, 2026-12-10, pieza 4): una presentación o un video con las pantallas de una sección, una tras otra. No toma fotos nuevas: junta los documentos de «Cómo se opera» que ya se armaron de cada pantalla.
// input = { lang, sectionName, clientName, now, screens: [{ key, name, status: 'ok' | 'missing' | 'stale' | 'noaccess', photos: [{ key, name, what, example, buf (JPEG), w, h }] }] }; solo las de status 'ok' traen fotos.
function buildSectionModel(input) {
    const lang = input.lang === 'en' ? 'en' : 'es';
    const T = { ...S[lang], howItWorks: S[lang].howToOperate, footer: S[lang].footerOp };
    const screens = (Array.isArray(input.screens) ? input.screens : []).map((s) => {
        const status = ['ok', 'stale', 'noaccess'].includes(s.status) ? s.status : 'missing';
        const steps = status === 'ok' ? (Array.isArray(s.photos) ? s.photos : []).map((p) => ({ key: p.key, name: cleanText(p.name, 80), what: cleanText(p.what, 520), example: cleanText(p.example, 360), buf: p.buf, w: p.w, h: p.h })) : [];
        return { key: String(s.key), name: cleanText(s.name, 120) || String(s.key), status: status === 'ok' && !steps.length ? 'missing' : status, steps };
    });
    return {
        kind: 'section', subject: 'section', lang, T, title: cleanText(input.sectionName, 120) || (lang === 'en' ? 'Section' : 'Sección'), client: cleanText(input.clientName, 80), when: '', date: (input.now instanceof Date ? input.now : new Date()).toISOString().slice(0, 10),
        screens, t: (key, params) => fill(T[key] === undefined ? key : T[key], params),
    };
}

module.exports = { buildModel, buildOperateModel, buildSectionModel, S, fill, refsOf, cleanText };
