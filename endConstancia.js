'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · lector de la CONSTANCIA DE SITUACIÓN FISCAL (Daniel, 2026-12-21: «que pida mejor la constancia, para no cometer errores»).
// Este archivo es PURO: recibe el TEXTO de la constancia (sacado del PDF o leído de una foto por el lector local) y devuelve los 4 datos de una razón social: RFC, nombre o razón social, código postal fiscal y régimen.
// No toca archivos, ni base de datos, ni red, y NO escribe el texto en ningún registro. Quien lo llama (endConstanciaReader.js) guarda SOLO los 4 datos; jamás el texto, el CURP ni el domicilio.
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

// ---- la sección «Regímenes» ----
function regimesOf(lines) {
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
            acc = '';
            if (name.length >= 4) out.push(name);
        } else acc = oneLine(`${acc} ${lines[i]}`);
    }
    // sin fechas (lectura de foto): lo que quedó acumulado cuenta como un régimen
    if (acc.length >= 8 && !out.length) out.push(acc);
    return out.filter((n, i) => out.findIndex((o) => sameText(o, n)) === i);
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
    const names = regimesOf(lines);
    const allowed = kind === 'company' ? REGIMES_COMPANY : kind === 'person' ? REGIMES_PERSON : null;
    const regimes = names.map((n) => { const code = regimeCode(n); return { name: n, code: code && (!allowed || allowed.includes(code)) ? code : '', known: !!code, supported: !!(code && (!allowed || allowed.includes(code))) }; });
    const usable = regimes.filter((r) => r.supported);
    let regime = { value: '', state: 'falta' };
    if (usable.length === 1) regime = { value: usable[0].code, state: photo ? 'dudoso' : 'ok' };
    else if (usable.length > 1) regime = { value: '', state: 'dudoso' }; // varios: elige la persona

    const issuedOn = emissionDate(lines);
    return { ok: true, source: photo ? 'foto' : 'pdf', kind, rfc, name, zip, regimes, regime, issuedOn, society, markers };
}

module.exports = { parseConstancia, textFromWords, rfcCheckDigit, rfcShape, rfcDigitOk, pickRfc, regimeCode, stripSociety, emissionDate, regimesOf, fold, REGIMES_PERSON, REGIMES_COMPANY };
