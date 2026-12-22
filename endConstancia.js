'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · lector de la CONSTANCIA DE SITUACIÓN FISCAL (Daniel, 2026-12-21: «que pida mejor la constancia, para no cometer errores»).
// Este archivo es PURO: recibe el TEXTO de la constancia (sacado del PDF o leído de una foto por el lector local) y devuelve los 4 datos de una razón social (RFC, nombre o razón social, código postal fiscal y régimen)
// y, aparte, TODO lo demás que trae la constancia (`extra`, `regimes` con sus fechas): CURP, nombre comercial, inicio de operaciones, estatus en el padrón, domicilio completo, actividades económicas y obligaciones.
// No toca archivos, ni base de datos, ni red, y NO escribe el texto en ningún registro (Daniel, 2026-12-22: «guardar los regímenes fiscales, todos los datos… y un resguardo como registro, ya que se actualizan
// constantemente»: lo que se guarda lo decide endInvoicesCsfDb.js, CIFRADO; este módulo solo lee). Lo que no se pueda leer se queda VACÍO: jamás se inventa. De una FOTO, todo `extra` sale marcado «sin verificar».
//
//   parseConstancia(text, source) → { ok:true, ... } | { ok:false, code:'CS_NOT_CONSTANCIA' | 'CS_UNREADABLE' }
//   Cada dato sale con su estado: 'ok' (se leyó claro), 'dudoso' (se leyó, pero revísalo: foto, caracteres raros, dígito verificador que no cuadra…) o 'falta' (no se pudo leer: la persona lo escribe).
//
// Notas fiscales (todas [POR CONFIRMAR con contador]):
//   · El RFC se revisa también con el DÍGITO VERIFICADOR de la homoclave (algoritmo público del SAT). Si no cuadra, el dato sale «dudoso»; no se bloquea.
//   · Persona moral: en CFDI 4.0 el nombre va SIN el régimen de capital («S.A. de C.V.», «S. de R.L.»…). Si el nombre leído lo trae, se quita y el dato sale «dudoso» para que la persona lo confirme.
//   · El régimen sale con la clave del catálogo del SAT (c_RegimenFiscal) cuando el nombre se reconoce; si trae varios, la persona elige cuál usar.
// ---------------------------------------------------------------------------

const strip = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
// igual, pero la Ñ se conserva (el RFC y los nombres la llevan)
const stripKeepN = (s) => String(s || '').normalize('NFD').replace(/N\u0303/g, '\u0001').replace(/n\u0303/g, '\u0002').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'Ñ').replace(/\u0002/g, 'ñ');
// Para comparar etiquetas: sin acentos, en minúsculas y sin signos raros
const fold = (s) => strip(s).toLowerCase().replace(/[^a-z0-9ñ&/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const oneLine = (s) => String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

// ---- RFC ----
const RFC_PERSON = /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/;
const RFC_COMPANY = /^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/;
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DV_TABLE = (() => { const t = {}; '0123456789'.split('').forEach((c, i) => { t[c] = i; }); 'ABCDEFGHIJKLMN'.split('').forEach((c, i) => { t[c] = 10 + i; }); t['&'] = 24; 'OPQRSTUVWXYZ'.split('').forEach((c, i) => { t[c] = 25 + i; }); t[' '] = 37; t['Ñ'] = 38; return t; })();
// Dígito verificador del RFC (algoritmo público del SAT): suma de valor × peso (13…2) sobre los 12 primeros caracteres (a las personas morales se les antepone un espacio), 11 − (suma mod 11): 11 → «0», 10 → «A».
function rfcCheckDigit(rfc) {
    const r = String(rfc || '').toUpperCase();
    if (r.length !== 12 && r.length !== 13) return null;
    const padded = r.length === 12 ? ` ${r}` : r;
    let sum = 0;
    for (let i = 0; i < 12; i += 1) { const v = DV_TABLE[padded[i]]; if (v === undefined) return null; sum += v * (13 - i); }
    const dv = 11 - (sum % 11);
    return dv === 11 ? '0' : dv === 10 ? 'A' : String(dv);
}
const rfcShape = (rfc) => {
    const kind = RFC_PERSON.test(rfc) ? 'person' : RFC_COMPANY.test(rfc) ? 'company' : '';
    if (!kind) return null;
    const d = rfc.slice(kind === 'person' ? 4 : 3, kind === 'person' ? 10 : 9);
    const month = Number(d.slice(2, 4)); const day = Number(d.slice(4, 6));
    if (month < 1 || month > 12 || day < 1 || day > DAYS[month - 1]) return null;
    return { kind };
};
const rfcDigitOk = (rfc) => rfcCheckDigit(rfc) === rfc[rfc.length - 1];

// Errores comunes del lector de fotos: letras que son números en la parte de la fecha y números que son letras en la parte de las letras
const TO_DIGIT = { O: '0', Q: '0', D: '0', I: '1', L: '1', '|': '1', Z: '2', S: '5', B: '8', G: '6' };
const TO_LETTER = { 0: 'O', 1: 'I', 5: 'S', 8: 'B', 2: 'Z', 6: 'G' };
// Saca un RFC de un trozo de texto. Devuelve { value, repaired } con repaired = se corrigieron confusiones de lectura (solo vale como «dudoso»)
function pickRfc(chunk, { repair = false } = {}) {
    const raw = stripKeepN(String(chunk || '')).toUpperCase().replace(/[^A-Z0-9&Ñ|]/g, ' ');
    const cands = [];
    for (const piece of raw.split(/\s+/).filter(Boolean)) if (piece.length >= 12 && piece.length <= 13) cands.push(piece);
    // a veces el lector separa el RFC en dos o tres trozos («ABCD 800101 XY1»)
    const joined = raw.replace(/\s+/g, '');
    for (const len of [13, 12]) for (let i = 0; i + len <= joined.length && cands.length < 40; i += 1) { const s = joined.slice(i, i + len); if (/^[A-Z&Ñ|0-9]{3,4}[A-Z0-9|]{6}[A-Z0-9|]{3}$/.test(s)) cands.push(s); }
    for (const c of cands) {
        if (rfcShape(c)) return { value: c, repaired: false };
    }
    if (!repair) return null;
    for (const c of cands) {
        const letters = c.length === 13 ? 4 : 3;
        let fixed = '';
        for (let i = 0; i < c.length; i += 1) {
            const ch = c[i];
            if (i < letters) fixed += /[A-Z&Ñ]/.test(ch) ? ch : (TO_LETTER[ch] || ch);
            else if (i < letters + 6) fixed += /\d/.test(ch) ? ch : (TO_DIGIT[ch] || ch);
            else fixed += ch === '|' ? '1' : ch;
        }
        if (rfcShape(fixed)) return { value: fixed, repaired: true };
    }
    return null;
}

// ---- regímenes: nombre en la constancia → clave del catálogo c_RegimenFiscal ----
// El orden importa: lo más específico primero (p. ej. «plataformas tecnológicas» antes que «actividades empresariales»).
const REGIME_KEYS = [
    ['plataformas tecnologicas', '625'], ['simplificado de confianza', '626'], ['incorporacion fiscal', '621'], ['sueldos y salarios', '605'],
    ['actividades empresariales y profesionales', '612'], ['actividades empresariales', '612'], ['arrendamiento', '606'], ['enajenacion o adquisicion de bienes', '607'], ['demas ingresos', '608'],
    ['residentes en el extranjero', '610'], ['dividendos', '611'], ['intereses', '614'], ['premios', '615'], ['sin obligaciones fiscales', '616'],
    ['agricolas', '622'], ['ganaderas', '622'], ['silvicolas', '622'], ['pesqueras', '622'],
    ['general de ley personas morales', '601'], ['personas morales con fines no lucrativos', '603'], ['fines no lucrativos', '603'], ['cooperativas de produccion', '620'], ['grupos de sociedades', '623'], ['coordinados', '624'],
    ['hidrocarburos', '628'], ['regimenes fiscales preferentes', '629'], ['empresas multinacionales', '629'], ['enajenacion de acciones', '630'],
];
const regimeCode = (name) => { const f = fold(name); for (const [key, code] of REGIME_KEYS) if (f.includes(key)) return code; return ''; };
const REGIMES_PERSON = ['605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '621', '622', '625', '626', '629', '630'];
const REGIMES_COMPANY = ['601', '603', '610', '620', '622', '623', '624', '626', '628', '629', '630'];

// ---- el nombre de una persona moral SIN el régimen de capital ----
const SOCIETY_TAIL = /[\s,.]+(S\.?\s*A\.?\s*P\.?\s*I\.?(\s*B\.?)?\s*(DE\s+)?(C\.?\s*V\.?)?|S\.?\s*A\.?\s+DE\s+C\.?\s*V\.?|S\.?\s+DE\s+R\.?\s*L\.?(\s+DE\s+C\.?\s*V\.?)?|S\.?\s*A\.?\s*S\.?|S\.?\s*A\.?|S\.?\s*C\.?|A\.?\s*C\.?|S\.?\s+EN\s+C\.?(\s+POR\s+A\.?)?|S\.?\s+EN\s+N\.?\s*C\.?)\s*\.?$/i;
function stripSociety(name) {
    const n = oneLine(name);
    const m = SOCIETY_TAIL.exec(n);
    if (!m) return { name: n, stripped: false };
    const head = n.slice(0, m.index).replace(/[\s,.]+$/, '');
    // solo se quita si queda un nombre de verdad (no «S.A.» suelto)
    return head.length >= 3 ? { name: head, stripped: true } : { name: n, stripped: false };
}

// ---- las líneas: del texto o de las palabras del lector ----
function linesOf(text) { return String(text || '').normalize('NFC').replace(/\r/g, '\n').split('\n').map(oneLine).filter(Boolean); }
// El lector de fotos entrega palabras con el número de renglón: se juntan en renglones
function textFromWords(words) {
    const byLine = new Map();
    for (const w of words || []) { if (!w || typeof w.text !== 'string') continue; if (!byLine.has(w.line)) byLine.set(w.line, []); byLine.get(w.line).push(w); }
    return [...byLine.values()].map((ws) => ws.sort((a, b) => a.x0 - b.x0).map((w) => w.text).join(' ')).join('\n');
}

const MONTHS = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const pad2 = (n) => String(n).padStart(2, '0');
function emissionDate(lines) {
    for (const line of lines) {
        const f = fold(line);
        const m = /(?:^|\s)a\s+(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})/.exec(f);
        if (m && MONTHS[m[2]]) { const d = Number(m[1]); const y = Number(m[3]); if (d >= 1 && d <= 31 && y >= 2000 && y <= 2100) return `${y}-${pad2(MONTHS[m[2]])}-${pad2(d)}`; }
    }
    return '';
}

// Las etiquetas de la constancia (para saber dónde termina el valor de una etiqueta cuando el valor está en el renglón de abajo)
const KNOWN_LABELS = [
    'rfc', 'curp', 'nombre s', 'nombre', 'primer apellido', 'segundo apellido', 'denominacion razon social', 'denominacion/razon social', 'denominacion o razon social', 'regimen capital',
    'nombre comercial', 'fecha inicio de operaciones', 'fecha de inicio de operaciones', 'estatus en el padron', 'fecha de ultimo cambio de estado', 'codigo postal', 'tipo de vialidad', 'nombre de vialidad',
    'numero exterior', 'numero interior', 'nombre de la colonia', 'nombre de la localidad', 'nombre del municipio o demarcacion territorial', 'nombre de la entidad federativa', 'entre calle', 'y calle',
    'actividades economicas', 'regimenes', 'obligaciones', 'datos del domicilio registrado', 'datos de identificacion del contribuyente', 'lugar y fecha de emision', 'idcif', 'id cif',
];
const labelOf = (line) => { const f = fold(line); return KNOWN_LABELS.find((l) => f === l || f.startsWith(`${l} `) && /:/.test(line)) || ''; };
const isLabelLine = (line) => /:\s*$/.test(line) || !!labelOf(line) && /:/.test(line);

// Busca «Etiqueta: valor» (el valor puede estar en el mismo renglón o en el siguiente). labels = lista de regex sobre el texto SIN acentos.
function valueAfter(lines, labels, { from = 0, to = lines.length, multi = false } = {}) {
    for (let i = from; i < to; i += 1) {
        const plain = strip(lines[i]);
        for (const re of labels) {
            const m = re.exec(plain);
            if (!m) continue;
            let rest = plain.slice(m.index + m[0].length).replace(/^[\s:.\-–]+/, '').trim();
            // se usa el texto original (con acentos y Ñ) del mismo renglón: misma posición porque la normalización conserva la longitud salvo en caracteres compuestos
            const orig = lines[i];
            if (rest) { const idx = orig.length - (plain.length - (m.index + m[0].length)); rest = orig.slice(Math.max(0, idx)).replace(/^[\s:.\-–]+/, '').trim() || rest; }
            if (rest) return { value: rest, line: i };
            if (multi) {
                const out = [];
                for (let j = i + 1; j < Math.min(to, i + 4); j += 1) { if (isLabelLine(lines[j])) break; out.push(lines[j]); }
                if (out.length) return { value: out.join(' '), line: i + 1 };
            } else if (i + 1 < to && !isLabelLine(lines[i + 1])) return { value: lines[i + 1], line: i + 1 };
        }
    }
    return null;
}

const NAME_BAD = /[^A-ZÁÉÍÓÚÜÑ&0-9 .,'\-/()]/i;
const sameText = (a, b) => fold(a) === fold(b);

// ---- fechas de las tablas (dd/mm/aaaa → aaaa-mm-dd) y de los renglones («01 DE ENERO DE 2020») ----
const DATE_RE = /\b(\d{2})[/-](\d{2})[/-](\d{4})\b/g;
const isoOf = (y, m, d) => { const yy = Number(y); const mm = Number(m); const dd = Number(d); return yy >= 1900 && yy <= 2100 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= DAYS[mm - 1] ? `${yy}-${pad2(mm)}-${pad2(dd)}` : ''; };
const datesIn = (s) => { const out = []; String(s || '').replace(DATE_RE, (all, d, m, y) => { const iso = isoOf(y, m, d); if (iso) out.push(iso); return all; }); return out; };
const noDates = (s) => String(s || '').replace(DATE_RE, ' ');
// «01 DE ENERO DE 2020», «01/01/2020» o «2020-01-01» → aaaa-mm-dd ('' si no se entiende)
function dateOf(raw) {
    const t = oneLine(raw); if (!t) return '';
    const f = fold(t);
    let m = /\b(\d{1,2})\s+de\s+([a-z]+)\s+(?:de\s+|del\s+)?(\d{4})\b/.exec(f);
    if (m && MONTHS[m[2]]) return isoOf(m[3], MONTHS[m[2]], m[1]);
    m = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/.exec(t);
    if (m) return isoOf(m[3], m[2], m[1]);
    m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t);
    return m ? isoOf(m[1], m[2], m[3]) : '';
}
const isPageNoise = (f) => /^pagina\b/.test(f) || /^\[?\d+\]?\s+de\s+\[?\d+\]?$/.test(f);

// ---- la sección «Regímenes» (nombre y fechas de cada renglón) ----
function regimeRowsOf(lines) {
    let start = -1;
    for (let i = 0; i < lines.length; i += 1) { if (/^regimenes\s*:?\s*$/.test(fold(lines[i])) || /^regimenes\s*:?\s+regimen\b/.test(fold(lines[i]))) { start = i; break; } }
    if (start < 0) for (let i = 0; i < lines.length; i += 1) { if (/^regimenes\b/.test(fold(lines[i]))) { start = i; break; } }
    if (start < 0) return [];
    const DATE = /\b\d{2}[/-]\d{2}[/-]\d{4}\b/;
    const out = []; let acc = '';
    for (let i = start + 1; i < lines.length; i += 1) {
        const f = fold(lines[i]);
        if (/^obligaciones\b/.test(f) || /^sus datos personales/.test(f) || /^cadena original/.test(f) || /^pagina\b/.test(f) || /^actividades economicas\b/.test(f)) break;
        if (/^regimen\s+fecha\s+inicio/.test(f) || /^fecha\s+inicio\s+fecha\s+fin/.test(f)) continue; // el encabezado de la tabla
        if (DATE.test(lines[i])) {
            const name = oneLine(`${acc} ${lines[i].replace(/\b\d{2}[/-]\d{2}[/-]\d{4}\b/g, ' ')}`).trim();
            const dates = datesIn(lines[i]);
            acc = '';
            if (name.length >= 4) out.push({ name, from: dates[0] || '', to: dates[1] || '' });
        } else acc = oneLine(`${acc} ${lines[i]}`);
    }
    // sin fechas (lectura de foto): lo que quedó acumulado cuenta como un régimen
    if (acc.length >= 8 && !out.length) out.push({ name: acc, from: '', to: '' });
    return out.filter((r, i) => out.findIndex((o) => sameText(o.name, r.name)) === i);
}
const regimesOf = (lines) => regimeRowsOf(lines).map((r) => r.name);

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// TODO LO DEMÁS que trae la constancia (2026-12-22). Cada dato sale como texto (≤200 caracteres) y VACÍO si no se pudo leer; nada se inventa. Tablas con tope: ≤40 actividades, ≤20 regímenes, ≤60 obligaciones.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
const TXT_MAX = 200; const MAX_ACTIVITIES = 40; const MAX_REGIMES = 20; const MAX_OBLIGATIONS = 60;
const cut = (s, n = TXT_MAX) => Array.from(oneLine(s)).slice(0, n).join('');
// el mismo largo que el texto, sin acentos (para buscar etiquetas y cortar el texto original en esas mismas posiciones)
const plainOf = (text) => { let out = ''; for (let i = 0; i < text.length; i += 1) { const c = strip(text[i]); out += c.length === 1 ? c : ' '; } return out; };
// Parte unas líneas en «Etiqueta: valor»: cada valor llega hasta la etiqueta que sigue (conocida o de relleno «_»). Una etiqueta repetida solo cuenta la primera vez.
function fieldsIn(lines, defs) {
    const text = oneLine(lines.join(' ')); const plain = plainOf(text);
    const hits = [];
    for (const d of defs) {
        const re = new RegExp(d.re, 'ig'); let m; let guard = 0;
        while ((m = re.exec(plain)) && guard < 50) { guard += 1; if (!m[0].length) { re.lastIndex += 1; continue; } hits.push({ key: d.key, start: m.index, end: m.index + m[0].length }); }
    }
    hits.sort((a, b) => a.start - b.start || b.end - a.end);
    const clean = []; for (const h of hits) { const last = clean[clean.length - 1]; if (last && h.start < last.end) continue; clean.push(h); }
    const out = {};
    clean.forEach((h, i) => {
        if (h.key === '_' || out[h.key] !== undefined) return;
        const raw = text.slice(h.end, clean[i + 1] ? clean[i + 1].start : text.length);
        out[h.key] = oneLine(raw.replace(/^[\s:.\-–]+/, ''));
    });
    return out;
}
const IDENT_LABELS = [
    { key: 'curp', re: '\\bcurp\\s*:' }, { key: 'tradeName', re: '\\bnombre\\s+comercial\\s*:?' }, { key: 'startedOn', re: '\\bfecha\\s+(?:de\\s+)?inicio\\s+de\\s+operaciones\\s*:?' },
    { key: 'status', re: '\\bestatus\\s+en\\s+el\\s+padron\\s*:?' }, { key: 'statusChangedOn', re: '\\bfecha\\s+de\\s+ultimo\\s+cambio\\s+de\\s+estado\\s*:?' }, { key: 'capital', re: '\\bregimen\\s+capital\\s*:?' },
    { key: '_', re: '\\brfc\\s*:' }, { key: '_', re: '\\bnombre\\s*\\(\\s*s\\s*\\)\\s*:?' }, { key: '_', re: '\\bprimer\\s+apellido\\s*:?' }, { key: '_', re: '\\bsegundo\\s+apellido\\s*:?' },
    { key: '_', re: '\\bdenominacion\\s*\\/?\\s*(?:o\\s*)?razon\\s+social\\s*:?' }, { key: '_', re: '\\bdatos\\s+del\\s+domicilio\\s+registrado' }, { key: '_', re: '\\blugar\\s+y\\s+fecha\\s+de\\s+emision' },
    { key: '_', re: '\\bid\\s*cif\\s*:?' }, { key: '_', re: '\\bfecha\\s+(?:de\\s+)?constitucion\\s*:?' },
];
const ADDRESS_LABELS = [
    { key: 'zip', re: '\\bcodigo\\s+postal\\s*:?' }, { key: 'roadType', re: '\\btipo\\s+de\\s+vialidad\\s*:?' }, { key: 'roadName', re: '\\bnombre\\s+de\\s+vialidad\\s*:?' },
    { key: 'extNumber', re: '\\bnumero\\s+exterior\\s*:?' }, { key: 'intNumber', re: '\\bnumero\\s+interior\\s*:?' }, { key: 'neighborhood', re: '\\bnombre\\s+de\\s+la\\s+colonia\\s*:?' },
    { key: 'locality', re: '\\bnombre\\s+de\\s+la\\s+localidad\\s*:?' }, { key: 'municipality', re: '\\bnombre\\s+del\\s+municipio(?:\\s+o\\s+demarcacion\\s+territorial)?\\s*:?' },
    { key: 'state', re: '\\bnombre\\s+de\\s+la\\s+entidad\\s+federativa\\s*:?' }, { key: 'between1', re: '\\bentre\\s+calle\\s*:?' }, { key: 'between2', re: '\\by\\s+calle\\s*:' },
    { key: '_', re: '\\bcorreo\\s+electronico\\s*:?' }, { key: '_', re: '\\bal\\s*:' }, { key: '_', re: '\\bcaracteristicas\\s+del\\s+domicilio\\s*:?' },
];
const CURP_RE = /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HMX][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9]\d$/;
function curpOf(raw, photo) {
    const v = strip(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length !== 18) return '';
    return CURP_RE.test(v) || photo ? v : '';
}
// «CALLE (CALLE)» → «CALLE»: el SAT repite el nombre del tipo entre paréntesis
const dupParen = (s) => { const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(s); return m && sameText(m[1], m[2]) ? m[1] : s; };

// Secciones: dónde empieza cada una (o -1)
function sectionsOf(lines) {
    const at = (re) => lines.findIndex((l) => re.test(fold(l)));
    return { ident: at(/^datos de identificacion/), dom: at(/domicilio registrado/), act: at(/^actividades economicas\b/), reg: at(/^regimenes\b/), obl: at(/^obligaciones\b/), end: at(/^(sus datos personales|cadena original)/) };
}
const nextStart = (S, from, ...keys) => { const c = keys.map((k) => S[k]).filter((n) => n > from); return c.length ? Math.min(...c) : -1; };
const bodyBetween = (lines, from, to) => lines.slice(from + 1, to < 0 ? lines.length : to);

function rowsOf(body, skipRe) {
    const rows = []; let acc = '';
    for (const line of body) {
        const f = fold(line);
        if (isPageNoise(f) || skipRe.test(f)) continue;
        if (/^(sus datos personales|cadena original)/.test(f)) break;
        if (DATE_RE.test(line)) { DATE_RE.lastIndex = 0; rows.push({ text: oneLine(`${acc} ${noDates(line)}`), dates: datesIn(line) }); acc = ''; } else { DATE_RE.lastIndex = 0; acc = oneLine(`${acc} ${line}`); }
    }
    return rows;
}
// «1 Servicios de contabilidad 100 01/01/2020 [fin]» → { order, name, percent, from, to }
function activitiesOf(lines, S) {
    if (S.act < 0) return [];
    const stop = nextStart(S, S.act, 'reg', 'obl', 'end');
    const out = [];
    for (const r of rowsOf(bodyBetween(lines, S.act, stop), /^orden\s+actividad|^actividad economica\s+porcentaje|^fecha\s+inicio\s+fecha\s+fin/)) {
        const m = /^(\d{1,2})\s+(.+?)\s+(\d{1,3}(?:[.,]\d{1,2})?)\s*%?$/.exec(r.text);
        if (!m) continue;
        const percent = Number(m[3].replace(',', '.'));
        if (!(percent >= 0 && percent <= 100)) continue;
        out.push({ order: Number(m[1]), name: cut(m[2]), percent, from: r.dates[0] || '', to: r.dates[1] || '' });
        if (out.length >= MAX_ACTIVITIES) break;
    }
    return out;
}
// la «descripción» y el «vencimiento» van en el mismo renglón del texto: el vencimiento empieza donde dice «a más tardar», «dentro de»…
const DUE_AT = /\b(a mas tardar|dentro de los|dentro de|durante|a partir del|a partir de|anualmente|mensualmente|bimestralmente|trimestralmente|a mas tardar el)\b/i;
function obligationsOf(lines, S) {
    if (S.obl < 0) return [];
    const out = [];
    for (const r of rowsOf(bodyBetween(lines, S.obl, -1), /^descripcion de la obligacion|^descripcion vencimiento|^fecha\s+inicio\s+fecha\s+fin/)) {
        const text = r.text; if (text.length < 4) continue;
        const m = DUE_AT.exec(plainOf(text));
        const at = m && m.index >= 8 ? m.index : -1;
        out.push({ name: cut(at > 0 ? text.slice(0, at) : text), due: at > 0 ? cut(text.slice(at)) : '', from: r.dates[0] || '', to: r.dates[1] || '' });
        if (out.length >= MAX_OBLIGATIONS) break;
    }
    return out;
}

function extraOf(lines, photo, kind) {
    const S = sectionsOf(lines);
    const identEnd = nextStart(S, Math.max(S.ident, -1), 'dom', 'act', 'reg', 'obl', 'end');
    const ident = fieldsIn(S.ident >= 0 ? lines.slice(S.ident, identEnd < 0 ? lines.length : identEnd) : lines.slice(0, identEnd < 0 ? lines.length : identEnd), IDENT_LABELS);
    const domEnd = nextStart(S, S.dom, 'act', 'reg', 'obl', 'end');
    const dom = S.dom >= 0 ? fieldsIn(lines.slice(S.dom, domEnd < 0 ? lines.length : domEnd), ADDRESS_LABELS) : {};
    const joined = plainOf(oneLine(lines.join(' ')));
    const cif = /\bid\s*cif\s*:?\s*(\d{6,14})\b/i.exec(joined);
    const zip = /\b(\d{5})\b/.exec(String(dom.zip || ''));
    const fixedZip = zip ? zip[1] : '';
    return {
        unverified: !!photo,
        curp: curpOf(ident.curp || '', photo), tradeName: cut(ident.tradeName || ''), startedOn: dateOf(ident.startedOn), status: cut(ident.status || '', 60), statusChangedOn: dateOf(ident.statusChangedOn),
        idcif: cif ? cif[1] : '', capitalRegime: kind === 'company' ? cut(ident.capital || '') : '',
        address: {
            zip: fixedZip, roadType: cut(dupParen(oneLine(dom.roadType || ''))), roadName: cut(dom.roadName || ''), extNumber: cut(dom.extNumber || '', 30), intNumber: cut(dom.intNumber || '', 30), neighborhood: cut(dom.neighborhood || ''),
            locality: cut(dom.locality || ''), municipality: cut(dom.municipality || ''), state: cut(dom.state || ''), between1: cut(dom.between1 || ''), between2: cut(dom.between2 || ''),
        },
        activities: activitiesOf(lines, S), obligations: obligationsOf(lines, S),
    };
}

// ---- lo que entrega ----
function parseConstancia(rawText, source = 'pdf') {
    const text = String(rawText || '');
    const lines = linesOf(text);
    const joinedFold = fold(lines.join(' '));
    if (joinedFold.length < 40 || lines.length < 3) return { ok: false, code: 'CS_UNREADABLE' };
    const photo = source !== 'pdf';
    const markers = /constancia de situacion fiscal|datos de identificacion del contribuyente|datos del domicilio registrado|registro federal de contribuyentes|regimenes|obligaciones|estatus en el padron/.test(joinedFold);

    // RFC: junto a su etiqueta; si no, el primero que aparezca en todo el texto
    let rfc = { value: '', state: 'falta' }; let kind = '';
    const rfcLine = valueAfter(lines, [/^[^A-Za-z]*RFC\s*:?/i, /^[^A-Za-z]*Registro Federal de Contribuyentes\s*:?/i]);
    let picked = rfcLine ? pickRfc(rfcLine.value, { repair: photo }) : null;
    if (!picked) picked = pickRfc(lines.join(' '), { repair: false });
    if (!picked && photo) picked = pickRfc(lines.join(' '), { repair: true });
    if (picked) {
        const shape = rfcShape(picked.value);
        kind = shape.kind;
        const digit = rfcDigitOk(picked.value);
        rfc = { value: picked.value, state: !picked.repaired && digit ? 'ok' : 'dudoso', digit: digit ? 'ok' : 'bad' };
    }
    if (!picked && !markers) return { ok: false, code: 'CS_NOT_CONSTANCIA' };

    // nombre
    let name = { value: '', state: 'falta' }; let society = false;
    const razon = valueAfter(lines, [/^[^A-Za-z]*Denominacion\s*\/?\s*(?:o\s*)?Razon\s*Social\s*:?/i]);
    const nom = valueAfter(lines, [/^[^A-Za-z]*Nombre\s*\(\s*s\s*\)\s*:?/i, /^[^A-Za-z]*Nombres?\s*:/i]);
    const ap1 = valueAfter(lines, [/^[^A-Za-z]*Primer\s+Apellido\s*:?/i]);
    const ap2 = valueAfter(lines, [/^[^A-Za-z]*Segundo\s+Apellido\s*:?/i]);
    const boxName = valueAfter(lines, [/^[^A-Za-z]*Nombre,\s*denominacion\s*o\s*razon\s*social\s*:?/i], { multi: false });
    if (kind === 'company' && razon || (!kind && razon && !nom)) {
        const cleaned = stripSociety(razon.value.replace(/\s*R[eé]gimen\s+Capital\b.*$/i, ''));
        society = cleaned.stripped;
        name = { value: cleaned.name, state: cleaned.stripped ? 'dudoso' : 'ok' };
        if (!kind) kind = 'company';
    } else if (nom && (ap1 || ap2 || kind === 'person')) {
        const full = oneLine([nom.value, ap1 ? ap1.value : '', ap2 ? ap2.value : ''].join(' '));
        name = { value: full, state: ap1 ? 'ok' : 'dudoso' };
        if (!kind) kind = 'person';
    } else if (razon) {
        const cleaned = stripSociety(razon.value);
        society = cleaned.stripped;
        name = { value: cleaned.name, state: cleaned.stripped ? 'dudoso' : 'ok' };
    } else if (boxName) {
        const cleaned = kind === 'company' ? stripSociety(boxName.value) : { name: boxName.value, stripped: false };
        society = cleaned.stripped;
        name = { value: oneLine(cleaned.name), state: 'dudoso' };
    }
    if (name.value) {
        name.value = oneLine(name.value).toUpperCase().replace(/\s*[:;]\s*$/, '');
        if (NAME_BAD.test(name.value) || name.value.length < 3) name.state = 'dudoso';
        if (photo && name.state === 'ok') name.state = 'dudoso'; // de una foto, el nombre SIEMPRE se confirma (la Ñ y los acentos se leen mal)
        // el cuadro de arriba («Nombre, denominación o razón social») debe coincidir con lo armado; si no, se avisa
        if (boxName && name.state === 'ok' && !sameText(boxName.value.replace(/\s*Id\s*CIF.*$/i, ''), name.value) && kind === 'person') name.state = 'dudoso';
    }

    // código postal: el primero después del domicilio registrado; si no, el primero que tenga su etiqueta
    let zip = { value: '', state: 'falta' };
    const domAt = lines.findIndex((l) => /domicilio registrado/.test(fold(l)));
    const zipHit = valueAfter(lines, [/\bCodigo\s*Postal\s*:?/i], { from: domAt >= 0 ? domAt : 0 }) || valueAfter(lines, [/\bCodigo\s*Postal\s*:?/i]);
    if (zipHit) {
        const digits = /\b(\d{5})\b/.exec(zipHit.value.replace(/\bC\.?P\.?\b/gi, ' '));
        if (digits) zip = { value: digits[1], state: photo ? 'dudoso' : 'ok' };
    }

    // regímenes
    const rows = regimeRowsOf(lines).slice(0, MAX_REGIMES);
    const allowed = kind === 'company' ? REGIMES_COMPANY : kind === 'person' ? REGIMES_PERSON : null;
    const regimes = rows.map((r) => { const code = regimeCode(r.name); return { name: cut(r.name), code: code && (!allowed || allowed.includes(code)) ? code : '', known: !!code, supported: !!(code && (!allowed || allowed.includes(code))), from: r.from, to: r.to }; });
    const usable = regimes.filter((r) => r.supported);
    let regime = { value: '', state: 'falta' };
    if (usable.length === 1) regime = { value: usable[0].code, state: photo ? 'dudoso' : 'ok' };
    else if (usable.length > 1) regime = { value: '', state: 'dudoso' }; // varios: elige la persona

    const issuedOn = emissionDate(lines);
    let extra;
    try { extra = extraOf(lines, photo, kind); } catch { extra = { unverified: !!photo, curp: '', tradeName: '', startedOn: '', status: '', statusChangedOn: '', idcif: '', capitalRegime: '', address: {}, activities: [], obligations: [] }; }
    return { ok: true, source: photo ? 'foto' : 'pdf', kind, rfc, name, zip, regimes, regime, issuedOn, society, markers, extra };
}

module.exports = { parseConstancia, textFromWords, rfcCheckDigit, rfcShape, rfcDigitOk, pickRfc, regimeCode, stripSociety, emissionDate, regimesOf, regimeRowsOf, dateOf, fold, REGIMES_PERSON, REGIMES_COMPANY, LIMITS: { TXT_MAX, MAX_ACTIVITIES, MAX_REGIMES, MAX_OBLIGATIONS } };
