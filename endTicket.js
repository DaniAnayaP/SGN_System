'use strict';
// ---------------------------------------------------------------------------
// «Por comprar» de Finanzas personales (Daniel, 2026-12-26): de lo leído de un ticket (texto del lector local de imágenes o de un PDF) o del XML de una factura, saca lo que se pueda para llenar la compra:
// total, lugar, fecha, hora, cómo se pagó, ÚLTIMOS 4 de la tarjeta y categoría. Funciones PURAS: no guardan nada, no salen a ningún servicio y nunca devuelven el texto leído ni un número completo de tarjeta.
// Lo que no se ve claro se deja VACÍO (la persona lo escribe): es mejor no adivinar. La persona siempre revisa y confirma antes de guardar.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const MERCHANT_MAX = 60;
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const linesOf = (text) => String(text || '').replace(/\r/g, '\n').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 400);

// ---- dinero: «1,234.50», «$ 450.00», «450,00» ----
const MONEY = /(\d{1,3}(?:,\d{3})+|\d{1,7})\s?[.,]\s?(\d{2})(?![\d/])/g;
function amountsIn(line) {
    const out = [];
    for (const m of String(line).matchAll(MONEY)) {
        const cents = Number(m[1].replace(/,/g, '')) * 100 + Number(m[2]);
        if (cents > 0 && cents <= 100000000000) out.push(cents);
    }
    return out;
}
// renglones que dicen «total» pero no son lo que se pagó
const NOT_TOTAL = /SUB\s*-?\s*TOTAL|ARTICUL|AHORR|DESCUENTO|\bI\.?V\.?A\b|\bIEPS\b|PUNTOS|\bITEMS?\b|PIEZAS|PRODUCTOS|UNIDADES/;
const TOTAL_WORDS = [/\bT[O0]TAL\b/, /\bA PAGAR\b/, /\bIMPORTE\b|\bMONTO\b/];
function totalOf(lines) {
    const folded = lines.map(fold);
    for (const word of TOTAL_WORDS) {
        const found = [];
        folded.forEach((line, i) => {
            if (!word.test(line) || NOT_TOTAL.test(line)) return;
            let amounts = amountsIn(line);
            // dos columnas: a veces el monto queda en el renglón de abajo
            if (!amounts.length && folded[i + 1] && !/[A-Z]{3}/.test(folded[i + 1].replace(/\b(MXN|MN|M\.N\.?|PESOS)\b/g, ''))) amounts = amountsIn(folded[i + 1]);
            if (amounts.length) found.push(amounts[amounts.length - 1]);
        });
        if (found.length) return Math.max(...found);
    }
    return null;
}

// ---- fecha y hora ----
const MONTHS = { ENE: 1, JAN: 1, FEB: 2, MAR: 3, ABR: 4, APR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, AUG: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12, DEC: 12 };
const pad = (n) => String(n).padStart(2, '0');
function dateOk(y, m, d, nowMs) {
    const year = y < 100 ? 2000 + y : y;
    if (m < 1 || m > 12 || d < 1 || d > 31) return '';
    const iso = `${year}-${pad(m)}-${pad(d)}`;
    return ef.dateInRange(iso, nowMs) ? iso : '';
}
function dateOf(lines, nowMs = Date.now()) {
    const folded = lines.map(fold);
    // primero los renglones que dicen «fecha»
    const order = folded.map((l, i) => i).sort((a, b) => Number(/FECHA/.test(folded[b])) - Number(/FECHA/.test(folded[a])) || a - b);
    for (const i of order) {
        const line = folded[i];
        if (/VIGEN|VENCE|CADUC|VALIDO HASTA/.test(line)) continue;
        let m = /(?<!\d)(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(line);
        if (m) { const out = dateOk(Number(m[1]), Number(m[2]), Number(m[3]), nowMs); if (out) return out; }
        m = /(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d|\d\d)(?!\d)/.exec(line);
        if (m) { const out = dateOk(Number(m[3]), Number(m[2]), Number(m[1]), nowMs); if (out) return out; }
        m = /(?<!\d)(\d{1,2})\s*(?:DE\s+|[-/.]\s*)?(ENE|JAN|FEB|MAR|ABR|APR|MAY|JUN|JUL|AGO|AUG|SEP|SET|OCT|NOV|DIC|DEC)[A-Z]*\.?\s*(?:DE\s+|DEL\s+|[-/.,]\s*)?(20\d\d|\d\d)(?!\d)/.exec(line);
        if (m) { const out = dateOk(Number(m[3]), MONTHS[m[2]], Number(m[1]), nowMs); if (out) return out; }
    }
    return '';
}
function timeOf(lines) {
    const folded = lines.map(fold);
    const order = folded.map((l, i) => i).sort((a, b) => Number(/HORA|FECHA/.test(folded[b])) - Number(/HORA|FECHA/.test(folded[a])) || a - b);
    for (const i of order) {
        if (/HORARIO|ABIERTO|ATENCION/.test(folded[i])) continue;
        const m = /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?!\d)\s*(A\.?\s?M\.?|P\.?\s?M\.?)?/.exec(folded[i]);
        if (!m) continue;
        let h = Number(m[1]);
        if (m[3]) { const pm = m[3].startsWith('P'); if (h === 12) h = 0; if (pm) h += 12; }
        return `${pad(h)}:${m[2]}`;
    }
    return '';
}

// ---- cómo se pagó ----
function accountOf(lines) {
    const all = fold(lines.join('\n'));
    if (/\bCREDITO\b|\bCREDIT\b|\bTDC\b/.test(all)) return 'credit';
    if (/\bDEBITO\b|\bDEBIT\b|\bTDD\b/.test(all)) return 'debit';
    if (/\bTARJETA\b|\bVISA\b|MASTERCARD|\bAMEX\b/.test(all)) return ''; // tarjeta, sin decir cuál: la persona lo escoge
    return /\bEFECTIVO\b|\bCASH\b/.test(all) ? 'cash' : '';
}
// SOLO los últimos 4, y solo cuando vienen tapados (****1234, XXXX1234, «terminación 1234»): un número completo nunca se toma
function last4Of(lines) {
    for (const raw of lines) {
        const line = fold(raw);
        const m = /(?:[*#•]{2,}|X{4,})[\s\-*#X•.]*(\d{4,6})(?![\d])/.exec(line) || /\bTERMINA(?:CION)?(?:\s+EN)?\s*[:#]?\s*(\d{4})(?!\d)/.exec(line);
        if (m) return m[1].slice(-4);
    }
    return '';
}

// ---- lugar ----
const NOT_NAME = /\bRFC\b|\bTEL\b|TELEFONO|\bCALLE\b|\bAV\b|\bAVE\b|AVENIDA|\bBLVD\b|\bCOL\b|COLONIA|\bC\.?P\b|SUCURSAL|TICKET|FOLIO|FECHA|HORA|BIENVENID|GRACIAS|\bCAJA\b|CAJERO|REGIMEN|LUGAR|EXPEDI|COPIA|CLIENTE|\bVENTA\b|COMPROBANTE|APROBAD|AUTORIZ|TARJETA|TERMINAL|AFILIACION|\bTOTAL\b|NOTA DE|FACTURA|\bCFDI\b|\bRECIBO\b|VOUCHER|WWW\.|HTTP|@|\bDEBITO\b|\bCREDITO\b|EFECTIVO|PROPINA|IMPORTE|SUBTOTAL|\bPAGO\b|CANTIDAD|DESCRIPCION|\bCANT\b/;
const SOCIETY = /,?\s+S\.?\s?(?:A\.?P?\.?I?\.?|DE\s+R\.?\s?L\.?|C\.?)(?:\s+DE\s+(?:C\.?\s?V\.?|R\.?\s?L\.?))?(?:\s+DE\s+C\.?\s?V\.?)?\s*\.?$/i;
const SMALL = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en']);
const titleCase = (s) => s.toLowerCase().split(' ').map((w, i) => (i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
function cleanName(raw) {
    let name = String(raw || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.)]+$/gu, '').replace(/\s+/g, ' ').trim();
    name = name.replace(SOCIETY, '').replace(/[,.\s]+$/, '').trim();
    if (name && name === name.toUpperCase()) name = titleCase(name);
    name = Array.from(name).slice(0, MERCHANT_MAX).join('').trim();
    return ef.looksLikeCardNumber(name) ? '' : name;
}
// en un voucher las primeras líneas son del banco o de la terminal, no de la tienda
const BANKS = /^(BBVA|BANCOMER|BANORTE|SANTANDER|HSBC|BANAMEX|CITIBANAMEX|SCOTIABANK|INBURSA|BANCOPPEL|BAN BAJIO|BANBAJIO|AFIRME|CLIP|MERCADO PAGO|GETNET|IZETTLE|ZETTLE)\b/;
function merchantOf(lines) {
    for (const line of lines.slice(0, 8)) {
        const f = fold(line);
        const letters = (f.match(/[A-Z]/g) || []).length; const solid = f.replace(/[^A-Z0-9]/g, '').length;
        if (letters < 3 || letters < solid * 0.7 || NOT_NAME.test(f) || BANKS.test(f.trim()) || /X{4}|\*{3}|\d{5}/.test(f) || amountsIn(line).length) continue;
        const name = cleanName(line);
        if ((name.match(/\p{L}/gu) || []).length >= 3) return name;
    }
    return '';
}

// ---- categoría de Finanzas ----
const CATS = [
    ['transport', /GASOLIN|COMBUSTIBLE|\bMAGNA\b|\bDIESEL\b|\bPEMEX\b|LLANT|REFACCION|AUTOPARTE|TALLER MECANIC|\bCASETA\b|\bPEAJE\b|ESTACIONAMIENTO/],
    ['health', /FARMACIA|\bBOTICA\b|CONSULTORIO|LABORATORIO|\bDENTAL\b|HOSPITAL|\bCLINICA\b|\bOPTICA\b/],
    ['eating_out', /RESTAURAN|\bCAFE\b|CAFETERIA|TAQUERIA|\bTACOS\b|PIZZ|HAMBURGUES|\bSUSHI\b|\bFONDA\b|PROPINA|\bMESERO\b/],
    ['food', /SUPERMERCADO|SUPERCENTER|ABARROTES|CARNICERIA|FRUTERIA|VERDULERIA|TORTILLERIA|PANADERIA|MINISUPER|DESPENSA/],
    ['home', /FERRETERIA|MUEBLER|TLAPALERIA|\bPINTURAS\b|ELECTRODOMESTIC|\bCFE\b|\bINTERNET\b|GAS LP/],
    ['clothes', /\bROPA\b|ZAPATER|\bCALZADO\b|BOUTIQUE|ESTETICA|BARBERIA/],
    ['fun', /\bCINE\b|CINEPOLIS|CINEMEX|BOLICHE/],
    ['education', /ESCUELA|COLEGIO|PAPELERIA|LIBRERIA|UNIVERSIDAD/],
];
function categoryOf(text) { const f = fold(text); const hit = CATS.find(([, re]) => re.test(f)); return hit ? hit[0] : ''; }

// Lo leído de un texto (foto o PDF). Solo los campos que sí se vieron.
function fromText(text, nowMs = Date.now()) {
    const lines = linesOf(text);
    const merchant = merchantOf(lines);
    const totalCents = totalOf(lines); const date = dateOf(lines, nowMs);
    if (!totalCents && !date) return {}; // sin total ni fecha, lo demás no es de fiar
    return compact({
        totalCents, merchant, date, time: timeOf(lines), account: accountOf(lines), last4: last4Of(lines),
        category: categoryOf(merchant) || categoryOf(lines.slice(0, 10).join('\n')),
    });
}
// Lo leído del XML de una factura (ya revisado por endInvoices.readCfdi): el total y el vendedor son exactos
function fromCfdi(cfdi, nowMs = Date.now()) {
    const d = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(cfdi.date || '');
    const merchant = cleanName(cfdi.issuerName);
    const account = { '01': 'cash', '04': 'credit', '28': 'debit' }[cfdi.payForm] || '';
    const pesos = !cfdi.currency || cfdi.currency === 'MXN';
    return compact({
        totalCents: pesos && cfdi.totalCents > 0 ? cfdi.totalCents : null, otherCurrency: pesos ? '' : cfdi.currency,
        merchant, date: d ? dateOk(Number(d[1]), Number(d[2]), Number(d[3]), nowMs) : '', time: d && d[4] ? `${d[4]}:${d[5]}` : '', account, category: categoryOf(merchant),
    });
}
function compact(o) { return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined)); }

module.exports = { fromText, fromCfdi, totalOf, dateOf, timeOf, accountOf, last4Of, merchantOf, categoryOf, cleanName, fold, MERCHANT_MAX };
