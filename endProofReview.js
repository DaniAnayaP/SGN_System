'use strict';
// ---------------------------------------------------------------------------
// REVISIÓN AUTOMÁTICA DEL COMPROBANTE (Daniel, 2026-12-21: «Sí, va así, constrúyelo»). Cuando la persona sube su comprobante, el servidor de SGN lee el texto de la imagen (endProofOcr.js, local, sin servicios externos)
// y compara 5 cosas; el resultado es un AVISO para quien decide en Cobro (Web): NUNCA confirma ni rechaza solo.
//
//   account  la cuenta de destino: una CLABE de 18 dígitos igual a la de depósito (ok); solo una parte coherente («012···5678») o un dígito dudoso (wn); otra CLABE (bad); nada parecido (un)
//   concept  el concepto que se le pidió a la persona («UMBRAL FACTURAS 0004»), con 1 letra mal leída tolerada fuera del número: igual (ok); otro «UMBRAL …» (bad); no aparece (un: algunos bancos no lo muestran)
//   amount   el monto contra el precio mensual de ESE servicio: igual (ok); hay montos y ninguno igual (bad); no se lee o el precio no está definido (un)
//   date     la fecha: de hoy a 3 días antes y no futura (ok); más vieja o futura (wn); no se ve (un)
//   repeat   comprobante repetido (de cualquier servicio): la misma imagen o la misma «clave de rastreo» en OTRA solicitud que sigue guardada (bad); hay clave y es nueva (ok); sin clave y sin imagen igual (un)
// El estado general es el PEOR (bad > wn > un > ok). Cada revisión se puede apagar en «Qué revisar» (Cuenta de depósito): una revisión apagada no se hace ni cuenta.
//
// LO QUE SE GUARDA (umbral_payment_proofs.ocr_*): un código por revisión, el monto y la fecha leídos, los hashes (imagen y clave de rastreo) y las posiciones normalizadas 0-1 de las marcas. JAMÁS el texto leído, ni en la base ni
// en los registros del servidor ni en una respuesta. Todo se borra junto con la imagen a los 60 días (mismo renglón).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ocrDefault = require('./endProofOcr');

const CHECKS = ['account', 'concept', 'amount', 'date', 'repeat'];
const RANK = { ok: 0, un: 1, wn: 2, bad: 3 };
const MX_OFFSET_MS = 6 * 3600 * 1000;
const DATE_WINDOW_DAYS = 3;
const VERSION = 1;

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
// Las letras que un lector de imágenes confunde con números: se igualan de los DOS lados antes de comparar (O/0, I/1, L/1, S/5, B/8, Z/2)
const conf = (s) => String(s || '').replace(/[OQ]/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
const compact = (s) => fold(s).replace(/[^A-Z0-9]/g, '');
const r3 = (v) => Math.round(v * 1000) / 1000;

const clabeOk = (digits) => {
    if (!/^\d{18}$/.test(digits)) return false;
    const weights = [3, 7, 1];
    let sum = 0;
    for (let i = 0; i < 17; i += 1) sum += (Number(digits[i]) * weights[i % 3]) % 10;
    return (10 - (sum % 10)) % 10 === Number(digits[17]);
};
const hamming = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) d += 1; return d; };
function editDistance(a, b) {
    const m = a.length; const n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i += 1) {
        const cur = [i];
        for (let j = 1; j <= n; j += 1) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = cur;
    }
    return prev[n];
}
// Busca `needle` dentro de `hay` con hasta `k` errores (Sellers): devuelve los finales posibles { end, dist }
function approxEnds(hay, needle, k) {
    const m = needle.length; const out = [];
    let prev = Array.from({ length: m + 1 }, (_, i) => i);
    for (let j = 1; j <= hay.length; j += 1) {
        const cur = [0];
        for (let i = 1; i <= m; i += 1) cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (needle[i - 1] === hay[j - 1] ? 0 : 1));
        if (cur[m] <= k) out.push({ end: j, dist: cur[m] });
        prev = cur;
    }
    return out;
}

// ---- las líneas de la imagen (con el lugar de cada palabra para dibujar las marcas) ----
function buildLines(words) {
    const by = new Map();
    for (const w of words || []) { if (!by.has(w.line)) by.set(w.line, []); by.get(w.line).push(w); }
    return [...by.values()].map((ws) => {
        ws.sort((a, b) => a.x0 - b.x0);
        let text = ''; const spans = [];
        ws.forEach((w, i) => { if (i) text += ' '; spans.push({ s: text.length, e: text.length + w.text.length, w }); text += w.text; });
        return { text, spans };
    });
}
const unionBox = (ws) => { if (!ws.length) return null; return [r3(Math.min(...ws.map((w) => w.x0))), r3(Math.min(...ws.map((w) => w.y0))), r3(Math.max(...ws.map((w) => w.x1))), r3(Math.max(...ws.map((w) => w.y1)))]; };
const boxOf = (line, s, e) => unionBox(line.spans.filter((sp) => sp.e > s && sp.s < e).map((sp) => sp.w));
// La línea sin espacios (para encontrar un texto aunque el lector lo haya partido) y de qué palabra viene cada letra
function compactOf(lines, from, to) {
    let str = ''; const owner = [];
    for (let i = from; i <= to && i < lines.length; i += 1) {
        for (const sp of lines[i].spans) { const c = compact(sp.w.text); for (let k = 0; k < c.length; k += 1) owner.push(sp.w); str += c; }
    }
    return { str, owner };
}

// ---- 1. cuenta de destino ----
const DIGIT_RUN = /[0-9OoIl|SsBZz](?:[\s\-.]?[0-9OoIl|SsBZz]){9,}/g;
const toDigit = (ch) => (/\d/.test(ch) ? ch : ({ O: '0', o: '0', I: '1', l: '1', '|': '1', S: '5', s: '5', B: '8', Z: '2', z: '2' }[ch] || ''));
function checkAccount(lines, clabe) {
    if (!/^\d{18}$/.test(clabe || '')) return { s: 'un', code: 'NO_ACCOUNT' };
    let wnHit = null; let badHit = null;
    for (const line of lines) {
        const t = line.text;
        DIGIT_RUN.lastIndex = 0;
        let m;
        while ((m = DIGIT_RUN.exec(t))) {
            const raw = m[0].replace(/[\s\-.]/g, '');
            const real = (raw.match(/\d/g) || []).length;
            if (real < raw.length * 0.6) continue;
            const digits = Array.from(raw).map(toDigit).join('');
            const box = boxOf(line, m.index, m.index + m[0].length);
            if (digits.length === 18) {
                if (digits === clabe) return { s: 'ok', code: 'MATCH', m: box };
                const close = !clabeOk(digits) && hamming(digits, clabe) <= 2; // una CLABE que no cierra su dígito verificador y casi igual = un número mal leído
                if (close) wnHit = wnHit || { s: 'wn', code: 'CLOSE', m: box };
                else badHit = badHit || { s: 'bad', code: 'OTHER', m: box };
            } else if ((digits.length === 17 || digits.length === 19) && editDistance(digits, clabe) <= 1) {
                wnHit = wnHit || { s: 'wn', code: 'CLOSE', m: box }; // se le cayó o le sobró un dígito al lector
            }
        }
        // Una parte tapada: «012 ··· 5678», «012*********5678», «···· 5678». Solo cuenta (como aviso) si lo visible coincide con la cuenta de depósito: lo que no coincide puede ser la cuenta de ORIGEN y no se marca.
        // El lector deforma los puntos y las bolitas (los lee como letras, rayas o ceros), así que entre el principio y el final visibles se acepta cualquier relleno que no sea un número, y un dígito dudoso en el final.
        const partial = (pre, suf, index, length) => {
            if (suf.length < 4) return;
            const tailOf = clabe.slice(-suf.length);
            const sufOk = tailOf === suf || (pre && hamming(tailOf, suf) <= 1);
            const preOk = !pre || clabe.startsWith(pre);
            if (sufOk && preOk) wnHit = wnHit || { s: 'wn', code: 'PART', m: boxOf(line, index, index + length) };
        };
        let p;
        const withPre = /(?<!\d)(\d{3,6})[^\d]{1,24}?(\d{4,6})(?!\d)/g;
        while ((p = withPre.exec(t))) partial(p[1], p[2], p.index, p[0].length);
        const onlySuf = /(?:[*xX•·●○…#.\-_]\s*){3,}(\d{4,6})(?!\d)|(?:0{4}\s+){2,}(\d{4,6})(?!\d)/g;
        while ((p = onlySuf.exec(t))) partial('', p[1] || p[2], p.index, p[0].length);
    }
    return wnHit || badHit || { s: 'un', code: 'NONE' };
}

// ---- 2. concepto ----
function checkConcept(lines, expected, prefix) {
    const exp = conf(compact(expected));
    if (!exp || exp.length < 6) return { s: 'un', code: 'NONE' };
    const numLen = 4;
    const tail = exp.slice(-numLen);
    for (let i = 0; i < lines.length; i += 1) {
        for (const span of [0, 1]) { // el concepto puede estar partido en dos renglones
            const { str, owner } = compactOf(lines, i, i + span);
            if (!str) continue;
            const hay = conf(str);
            const hits = approxEnds(hay, exp, 1).filter((h) => hay.slice(h.end - numLen, h.end) === tail); // el NÚMERO debe ser exacto: 0004 no es 0005
            if (hits.length) {
                const end = hits[0].end;
                return { s: 'ok', code: 'MATCH', m: unionBox(owner.slice(Math.max(0, end - exp.length - 1), end)) };
            }
        }
    }
    // «UMBRAL …» con otro número u otro servicio: es otro concepto
    const pre = conf(compact(prefix));
    if (pre.length >= 3) {
        const k = pre.length >= 5 ? 1 : 0;
        for (let i = 0; i < lines.length; i += 1) {
            const { str, owner } = compactOf(lines, i, i);
            const hay = conf(str);
            const hits = approxEnds(hay, pre, k);
            if (hits.length) {
                const rest = `${lines[i].text} ${lines[i + 1] ? lines[i + 1].text : ''}`;
                if (/\d{3,5}/.test(fold(rest).replace(/[^0-9A-Z ]/g, ''))) return { s: 'bad', code: 'OTHER', m: unionBox(owner.slice(Math.max(0, hits[0].end - pre.length - 1), hits[0].end + 12)) };
            }
        }
    }
    return { s: 'un', code: 'NONE' };
}

// ---- 3. monto ----
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+,\\d{2}(?!\\d)|\\d+(?:\\s?\\.\\s?\\d{2})?)';
const centsOf = (raw) => {
    let t = String(raw).replace(/\s+/g, '');
    if (/^\d+,\d{2}$/.test(t)) t = t.replace(',', '.'); // «149,00»
    else t = t.replace(/,/g, '');
    const v = Number(t);
    return Number.isFinite(v) && v >= 0 && v < 10000000 ? Math.round(v * 100) : null;
};
function findAmounts(lines) {
    const found = [];
    const add = (line, start, end, numText, strong) => { const c = centsOf(numText); if (c != null) found.push({ cents: c, strong, box: boxOf(line, start, end) }); };
    for (const line of lines) {
        const t = line.text;
        let m;
        const a = new RegExp(`\\$\\s*${NUM}`, 'g');
        while ((m = a.exec(t))) add(line, m.index, m.index + m[0].length, m[1], 2);
        const b = new RegExp(`${NUM}\\s*(?:MXN|M\\.?N\\.?|PESOS)\\b`, 'gi');
        while ((m = b.exec(t))) add(line, m.index, m.index + m[0].length, m[1], 2);
        const c = new RegExp(`(?:MONTO|IMPORTE|TOTAL|CANTIDAD|AMOUNT)\\D{0,14}?(\\d{1,3}(?:,\\d{3})+\\.\\d{2}|\\d+[.,]\\d{2}(?!\\d))`, 'gi'); // sin signo de pesos solo cuenta un número con centavos (un «Total 12 piezas» no es un monto)
        const f = fold(t);
        while ((m = c.exec(f))) add(line, m.index, m.index + m[0].length, m[1], 1);
    }
    return found;
}
function checkAmount(lines, priceCents) {
    const found = findAmounts(lines).filter((f) => f.cents > 0);
    if (!found.length) return { s: 'un', code: priceCents == null ? 'NO_PRICE' : 'NONE', cents: null };
    const hit = priceCents == null ? null : found.find((f) => f.cents === priceCents);
    if (priceCents == null) { const first = found.sort((x, y) => y.strong - x.strong)[0]; return { s: 'un', code: 'NO_PRICE', cents: first.cents, m: first.box }; }
    if (hit) return { s: 'ok', code: 'MATCH', cents: hit.cents, m: hit.box };
    const first = found.sort((x, y) => y.strong - x.strong)[0];
    return { s: 'bad', code: 'DIFF', cents: first.cents, m: first.box };
}

// ---- 4. fecha ----
const MONTHS = {
    ENE: 1, ENERO: 1, JAN: 1, JANUARY: 1, FEB: 2, FEBRERO: 2, FEBRUARY: 2, MAR: 3, MARZO: 3, MARCH: 3, ABR: 4, ABRIL: 4, APR: 4, APRIL: 4, MAY: 5, MAYO: 5, JUN: 6, JUNIO: 6, JUNE: 6, JUL: 7, JULIO: 7, JULY: 7,
    AGO: 8, AGOSTO: 8, AUG: 8, AUGUST: 8, SEP: 9, SEPT: 9, SET: 9, SEPTIEMBRE: 9, SEPTEMBER: 9, OCT: 10, OCTUBRE: 10, OCTOBER: 10, NOV: 11, NOVIEMBRE: 11, NOVEMBER: 11, DIC: 12, DICIEMBRE: 12, DEC: 12, DECEMBER: 12,
};
const daysOf = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
const validYmd = (y, m, d) => y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && new Date(Date.UTC(y, m - 1, d)).getUTCDate() === d;
const monthOf = (word) => MONTHS[fold(word).replace(/[^A-Z]/g, '')] || 0;
function findDates(lines, uploadYear) {
    const out = [];
    for (const line of lines) {
        const t = fold(line.text);
        const push = (m, y, mo, d, guess) => { if (validYmd(y, mo, d)) out.push({ y, mo, d, guess: !!guess, box: boxOf(line, m.index, m.index + m[0].length) }); };
        let m;
        const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
        while ((m = iso.exec(t))) push(m, Number(m[1]), Number(m[2]), Number(m[3]));
        const num = /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/g;
        while ((m = num.exec(t))) { let d = Number(m[1]); let mo = Number(m[2]); if (mo > 12 && d <= 12) [d, mo] = [mo, d]; push(m, Number(m[3]), mo, d); }
        const es = /\b(\d{1,2})\s*(?:DE\s+)?([A-Z]{3,10})\.?,?\s*(?:(?:DE|DEL)\s+)?(\d{4})?\b/g;
        while ((m = es.exec(t))) { const mo = monthOf(m[2]); if (mo) push(m, m[3] ? Number(m[3]) : uploadYear, mo, Number(m[1]), !m[3]); }
        const en = /\b([A-Z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g;
        while ((m = en.exec(t))) { const mo = monthOf(m[1]); if (mo) push(m, Number(m[3]), mo, Number(m[2])); }
    }
    return out;
}
function checkDate(lines, uploadedAt) {
    const up = new Date(Date.parse(uploadedAt) - MX_OFFSET_MS); // la fecha de subida en la Ciudad de México
    const upDays = daysOf(up.getUTCFullYear(), up.getUTCMonth() + 1, up.getUTCDate());
    const dates = findDates(lines, up.getUTCFullYear());
    if (!dates.length) return { s: 'un', code: 'NONE', date: '' };
    const scored = dates.map((d) => {
        let y = d.y;
        if (d.guess && daysOf(y, d.mo, d.d) - upDays > 2) y -= 1; // «21 dic» sin año: se toma el del año anterior si no, quedaría en el futuro
        return { ...d, y, diff: upDays - daysOf(y, d.mo, d.d) };
    });
    const ymd = (d) => `${String(d.y).padStart(4, '0')}-${String(d.mo).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    const good = scored.filter((d) => d.diff >= 0 && d.diff <= DATE_WINDOW_DAYS);
    if (good.length) { const d = good.sort((a, b) => a.diff - b.diff)[0]; return { s: 'ok', code: 'RECENT', date: ymd(d), m: d.box }; }
    const d = scored.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))[0];
    return { s: 'wn', code: d.diff < 0 ? 'FUTURE' : 'OLD', date: ymd(d), m: d.box };
}

// ---- 5. la «clave de rastreo» (solo su hash se guarda) ----
const KEY_LABEL = /RASTREO|FOLIO|REFERENCIA|CLAVE\s+DE|NO\.?\s*DE\s+OPERACION|NUM(?:ERO)?\.?\s*DE\s+OPERACION/;
const keyToken = (text) => { const t = String(text).match(/[A-Za-z0-9]{8,}/g) || []; return t.filter((x) => (x.match(/\d/g) || []).length >= 3).sort((a, b) => b.length - a.length)[0] || ''; };
function findKey(lines, clabe) {
    for (let i = 0; i < lines.length; i += 1) {
        const f = fold(lines[i].text);
        const label = KEY_LABEL.exec(f);
        if (!label) continue;
        for (const [ln, from] of [[i, label.index + label[0].length], [i + 1, 0], [i + 2, 0]]) {
            if (!lines[ln]) continue;
            const text = lines[ln].text.slice(from);
            const tok = keyToken(text);
            const norm = conf(fold(tok).replace(/[^A-Z0-9]/g, ''));
            if (tok && norm !== clabe) { const at = lines[ln].text.indexOf(tok, from); return { norm, box: boxOf(lines[ln], at, at + tok.length) }; }
        }
    }
    return null;
}

// ---- todo junto (función pura: la prueba la usa sin base de datos) ----
// input: { words, uploadedAt, expected:{ clabe, concept, prefix, priceCents }, checks:{ account, concept, amount, date, repeat } }
function analyze(input) {
    const lines = buildLines(input.words);
    const exp = input.expected || {}; const on = input.checks || {};
    const c = {};
    if (on.account !== false) c.account = checkAccount(lines, String(exp.clabe || ''));
    if (on.concept !== false) c.concept = checkConcept(lines, exp.concept || '', exp.prefix || '');
    if (on.amount !== false) c.amount = checkAmount(lines, exp.priceCents == null ? null : exp.priceCents);
    if (on.date !== false) c.date = checkDate(lines, input.uploadedAt || new Date().toISOString());
    const key = on.repeat !== false ? findKey(lines, String(exp.clabe || '')) : null;
    return { c, key };
}

const worst = (c) => { let w = null; for (const k of CHECKS) { if (c[k] && (w === null || RANK[c[k].s] > RANK[w])) w = c[k].s; } return w || ''; };
const checkSig = (clabe, prefix, priceCents, checksText, concept) => sha(`${clabe}|${prefix}|${priceCents == null ? '' : priceCents}|${checksText}|${concept}`).slice(0, 24);

module.exports = function createProofReview({ store, ocr = ocrDefault } = {}) {
    const inFlight = new Map(); // accessId → la promesa de su lectura (dos pedidos a la vez comparten UNA lectura)
    const checksTextOf = (checks) => CHECKS.map((k) => (checks && checks[k] === false ? '0' : '1')).join('');
    const sigNow = (service, requestId) => {
        const acc = store.getAccount();
        return checkSig(acc.clabe, acc.prefix, store.getSettings(service).priceCents, checksTextOf(acc.checks), store.conceptOf(service, requestId));
    };

    async function run(accessId) {
        const p = store.proofForReview(accessId);
        if (!p) return null;
        const acc = store.getAccount();
        const set = store.getSettings(p.service);
        const concept = store.conceptOf(p.service, p.id);
        const sig = checkSig(acc.clabe, acc.prefix, set.priceCents, checksTextOf(acc.checks), concept);
        const on = acc.checks || {};
        const read = ocr && typeof ocr.read === 'function' ? await ocr.read(p.photo) : { ok: false, reason: 'UNAVAILABLE' };
        let c = {}; let key = null; let st = 'done'; let why = '';
        if (read && read.ok) {
            const a = analyze({ words: read.words, uploadedAt: p.uploadedAt, expected: { clabe: acc.clabe, concept, prefix: acc.prefix, priceCents: set.priceCents }, checks: on });
            c = a.c; key = a.key;
        } else {
            st = 'na'; why = (read && read.reason) || 'FAILED';
            for (const k of CHECKS) if (on[k] !== false) c[k] = { s: 'un', code: 'NOT_READ' };
        }
        // «Comprobante repetido»: con la imagen igual se detecta aunque el lector no esté; con la clave, solo si se leyó
        const keyHash = key ? sha(`k:${key.norm}`) : '';
        if (on.repeat !== false) {
            const dup = store.findRepeats(p.id, p.imgHash, keyHash)[0];
            if (dup) c.repeat = { s: 'bad', code: dup.same === 'image' ? 'SAME_IMAGE' : 'SAME_KEY', ref: { service: dup.service, id: dup.id }, m: key ? key.box : undefined };
            else if (key) c.repeat = { s: 'ok', code: 'NEW', m: key.box };
            else c.repeat = { s: 'un', code: st === 'na' ? 'NOT_READ' : 'NO_KEY' };
        }
        const overall = worst(c);
        const body = { v: VERSION, st, why, overall, c, amountCents: c.amount && c.amount.cents != null ? c.amount.cents : null, priceCents: set.priceCents, date: c.date && c.date.date ? c.date.date : '', at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z') };
        for (const k of Object.keys(body.c)) { const x = body.c[k]; if (x && x.m === undefined) delete x.m; if (x && x.cents !== undefined) delete x.cents; if (x && x.date !== undefined) delete x.date; if (x && x.m === null) delete x.m; }
        store.saveReview(p.id, p.imgHash, { state: st === 'na' ? 'na' : overall || 'none', json: JSON.stringify(body), sig, keyHash });
        return viewOf(p.service, p.id, { state: st === 'na' ? 'na' : overall || 'none', json: JSON.stringify(body), sig });
    }
    // Revisa (o vuelve a revisar) una solicitud; nunca lanza
    function review(accessId) {
        const id = Number(accessId) || 0;
        if (inFlight.has(id)) return inFlight.get(id);
        const job = run(id).catch((e) => { console.error('[comprobantes-revision] no se pudo revisar:', e && e.message ? String(e.message).slice(0, 100) : 'error'); return { st: 'na', why: 'FAILED', overall: '', c: {}, stale: false, failed: true }; }).finally(() => inFlight.delete(id));
        inFlight.set(id, job);
        return job;
    }
    // En segundo plano justo después de que la persona sube su comprobante: la respuesta de la persona NO espera esto
    function queue(accessId) { setImmediate(() => { review(accessId); }); }

    // Lo que ve quien puede decidir: el resultado guardado + si está vencido (se revisó con otra cuenta, precio o interruptores)
    function viewOf(service, requestId, rv) {
        if (!rv || !rv.json) return null;
        let body; try { body = JSON.parse(rv.json); } catch { return null; }
        const out = { ...body, stale: rv.sig !== sigNow(service, requestId) };
        for (const k of Object.keys(out.c || {})) { const r = out.c[k]; if (r && r.ref) out.c[k] = { ...r, ref: { service: r.ref.service, concept: store.conceptOf(r.ref.service, r.ref.id) } }; }
        return out;
    }
    return { review, queue, viewOf, available: () => !!(ocr && ocr.available && ocr.available()), analyze, sigNow, CHECKS };
};
module.exports.analyze = analyze;
module.exports.CHECKS = CHECKS;
module.exports.checkSig = checkSig;
