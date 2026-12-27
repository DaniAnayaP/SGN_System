'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS, pieza 4 (Daniel, 2026-12-12): gastos y metas compartidos entre varias personas, dentro de Finanzas en /mi. Aquí vive la lógica PURA (sin base de datos ni servidor):
// las listas permitidas, la lectura y validación de lo que llega de la pantalla, el reparto EXACTO de un gasto, los saldos, «Para quedar a mano» (el MENOR número de pagos posible) y el CSV seguro para Excel.
// Las tablas y los ajustes globales viven en endSpacesDb.js, las rutas de la persona en endSpacesRoutes.js y las del equipo de SGN en endSpacesAdmin.js.
//
//   Reglas de producto (todas decididas por Daniel):
//   · «Solo yo» (Finanzas) sigue siendo SOLO de la persona y NUNCA se comparte; un espacio tiene solo lo que se registre DENTRO de él.
//   · Hasta 5 espacios por persona y 10 personas por espacio (SGN puede cambiar los topes en su pantalla). Solo la DUEÑA invita, quita personas y cambia permisos («Ve y captura» o «Solo ve»).
//   · Invitar: un código de UN solo uso, vence en 24 horas y solo sirve con el celular invitado. Nada se envía desde el servidor: la persona lo comparte desde su propio WhatsApp.
//   · Repartir: dinero en centavos ENTEROS; si sobra o falta un centavo lo absorbe quien pagó. Quien entra después no paga lo anterior (cada gasto guarda quiénes participaban en ese momento).
//   · Saldar necesita que la OTRA persona lo confirme; la app NO mueve dinero, solo lleva la cuenta.
//   · Una sola moneda por espacio (la de Finanzas de quien lo crea; pesos al arrancar). Nunca números de tarjeta ni de cuenta.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const ef = require('./endFinance');
const ec = require('./endCustomers');

const NAME_MAX = 40;
const NOTE_MAX = ef.NOTE_MAX;                       // la descripción de un gasto
const GOAL_NAME_MAX = ef.GOAL_NAME_MAX;
const MAX_SPACES_DEFAULT = 5;                       // espacios por persona
const MAX_SPACES_CEIL = 20;
const MAX_MEMBERS_DEFAULT = 10;                     // personas por espacio
const MAX_MEMBERS_CEIL = 30;
const MAX_EXPENSES = 5000;                          // por espacio (tope fijo)
const MAX_GOALS = 20;                               // metas por espacio
const MAX_PAYMENTS = 2000;                          // pagos anotados por espacio
const MAX_OPEN_INVITES = 20;                        // invitaciones abiertas a la vez por espacio
const INVITE_HOURS = 24;
const ARCHIVE_DAYS = 30;                            // la única persona que sale: el espacio se archiva este tiempo antes de borrarse (con opción de recuperarlo)
const DUP_DAYS = 3;                                 // un gasto «parecido» = mismo monto en una ventana de días y la misma descripción o categoría
const PAGE_SIZE = 100;
const ROLES = ['owner', 'edit', 'view'];
const INVITE_ROLES = ['edit', 'view'];
const LEAVE_MODES = ['keep', 'anonymous'];
const CURRENCIES = ['MXN', 'USD'];
const UID_RE = ef.UID_RE;
const CODE_LEN = 8;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0, O, 1, I, L: no se confunden al dictarlas
const DP_MAX_PARTIES = 12;                          // hasta aquí se busca el MENOR número de pagos de forma exacta; con más personas con saldo se usa el método simple

const oneLine = ef.oneLine;
const chars = ef.chars;

const readName = (raw) => {
    if (typeof raw !== 'string') return { code: 'NAME' };
    const name = oneLine(raw);
    if (!name || chars(name) > NAME_MAX) return { code: 'NAME' };
    if (ef.looksLikeCardNumber(raw)) return { code: 'CARD_NUMBER' };
    return { name };
};
const readId = (raw) => (/^\d{1,12}$/.test(String(raw == null ? '' : raw)) ? Number(raw) : 0);

// ---- el código de invitación: se genera al azar, se muestra UNA vez y en la base solo se guarda su huella ----
function newCode() {
    let out = '';
    for (let i = 0; i < CODE_LEN; i += 1) out += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    return out;
}
// Lo que la persona escribe («ab3k-9xqm», con espacios o en minúsculas) → el código en mayúsculas, o null si no tiene la forma
function normalizeCode(raw) {
    if (typeof raw !== 'string' || raw.length > 40) return null;
    const code = raw.replace(/[\s-]+/g, '').toUpperCase();
    return code.length === CODE_LEN && Array.from(code).every((ch) => CODE_ALPHABET.includes(ch)) ? code : null;
}
const hashCode = (code) => crypto.createHash('sha256').update(`mi-space-invite:${code}`).digest('hex');

// ---- un gasto ----
// input = lo que mandó la pantalla; partial = en una edición solo se revisa lo que venía. → { fields } o { code }
function readExpense(input, { partial = false, nowMs = Date.now() } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    const need = (key) => !partial || b[key] !== undefined;
    if (!partial) {
        if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
        out.uid = b.uid;
    }
    if (need('amount')) { const cents = ef.parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' }; out.amountCents = cents; }
    if (need('category')) { if (typeof b.category !== 'string' || !ef.EXPENSE_CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; out.category = b.category; }
    if (need('date')) { if (typeof b.date !== 'string' || !ef.dateInRange(b.date, nowMs)) return { code: 'DATE' }; out.date = b.date; }
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        const note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (ef.looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
        out.note = note;
    } else if (!partial) out.note = '';
    if (b.paidBy !== undefined) { const id = readId(b.paidBy); if (!id) return { code: 'PAID_BY' }; out.paidBy = id; }
    if (b.participants !== undefined) {
        if (!Array.isArray(b.participants) || b.participants.length < 1 || b.participants.length > MAX_MEMBERS_CEIL) return { code: 'PARTICIPANTS' };
        const ids = b.participants.map(readId);
        if (ids.some((n) => !n) || new Set(ids).size !== ids.length) return { code: 'PARTICIPANTS' };
        out.participants = ids.sort((a, c) => a - c);
    }
    return { fields: out };
}

// ---- el reparto EXACTO de un gasto entre sus participantes ----
// Cada quien paga la parte entera de dividir en centavos; lo que sobre (menos de un centavo por persona) lo absorbe quien pagó. Si quien pagó no participa, los centavos sueltos se reparten de uno en uno
// entre los participantes de menor número, para que la suma sea SIEMPRE el total. → [{ personId, shareCents }] ordenado por persona; la suma de las partes es exactamente amountCents.
function splitShares(amountCents, participantIds, payerId) {
    const ids = Array.from(new Set(participantIds)).sort((a, b) => a - b);
    const n = ids.length;
    if (!n || !Number.isInteger(amountCents) || amountCents <= 0) return [];
    const base = Math.floor(amountCents / n);
    const rest = amountCents - base * n;               // 0 .. n-1 centavos sueltos
    const shares = ids.map((id) => ({ personId: id, shareCents: base }));
    if (rest) {
        const payer = shares.find((s) => s.personId === payerId);
        if (payer) payer.shareCents += rest;           // el pagador absorbe la diferencia
        else for (let i = 0; i < rest; i += 1) shares[i].shareCents += 1;
    }
    return shares;
}

// ---- saldos ----
// expenses: [{ paidBy, amountCents, parts: [{ personId, shareCents }] }] (solo los activos); payments: [{ fromPerson, toPerson, amountCents }] (solo los CONFIRMADOS).
// → Map personId → saldo en centavos: positivo = le deben, negativo = debe. La suma de todos los saldos es siempre 0.
function balances(expenses, payments) {
    const net = new Map();
    const add = (id, cents) => net.set(id, (net.get(id) || 0) + cents);
    for (const e of expenses) {
        add(e.paidBy, e.amountCents);
        for (const p of e.parts) add(p.personId, -p.shareCents);
    }
    for (const p of payments) { add(p.fromPerson, p.amountCents); add(p.toPerson, -p.amountCents); }
    return net;
}

// ---- «Para quedar a mano»: el MENOR número de pagos que deja todos los saldos en cero ----
// Cada grupo de personas cuyos saldos suman cero se arregla con (personas del grupo − 1) pagos; así que el menor número de pagos sale de partir a la gente en el MAYOR número de grupos que suman cero.
// Con hasta DP_MAX_PARTIES personas con saldo se busca ese reparto de forma exacta; con más se usa un solo grupo (igual deja todo en cero, solo que puede usar más pagos).
// El resultado es determinista: las personas se ordenan por número y dentro de cada grupo se empareja al que más debe con al que más se le debe.
function settle(netMap) {
    const parties = Array.from(netMap.entries()).filter(([, cents]) => cents !== 0).map(([personId, cents]) => ({ personId, cents })).sort((a, b) => a.personId - b.personId);
    const m = parties.length;
    if (!m) return [];
    let groups;
    if (m <= DP_MAX_PARTIES) {
        const full = (1 << m) - 1;
        const sums = new Array(full + 1).fill(0);
        for (let mask = 1; mask <= full; mask += 1) { const low = mask & -mask; sums[mask] = sums[mask ^ low] + parties[31 - Math.clz32(low)].cents; }
        const best = new Int16Array(full + 1).fill(-1);
        const pick = new Int32Array(full + 1);
        best[0] = 0;
        for (let mask = 1; mask <= full; mask += 1) {
            if (sums[mask] !== 0) continue;
            const low = mask & -mask;
            for (let sub = mask; sub > 0; sub = (sub - 1) & mask) {
                if (!(sub & low) || sums[sub] !== 0) continue;
                const rest = mask ^ sub;
                if (best[rest] < 0) continue;
                if (best[rest] + 1 > best[mask]) { best[mask] = best[rest] + 1; pick[mask] = sub; }
            }
        }
        groups = [];
        let mask = full;
        while (mask) {
            const sub = best[mask] > 0 ? pick[mask] : mask; // best[full] siempre existe porque todos los saldos suman cero
            groups.push(parties.filter((_, i) => (sub >> i) & 1));
            mask ^= sub;
        }
    } else groups = [parties];
    const payments = [];
    for (const group of groups) {
        const debtors = group.filter((p) => p.cents < 0).map((p) => ({ id: p.personId, left: -p.cents }));
        const creditors = group.filter((p) => p.cents > 0).map((p) => ({ id: p.personId, left: p.cents }));
        const byBig = (a, b) => b.left - a.left || a.id - b.id;
        while (debtors.length && creditors.length) {
            debtors.sort(byBig); creditors.sort(byBig);
            const d = debtors[0]; const c = creditors[0];
            const pay = Math.min(d.left, c.left);
            payments.push({ from: d.id, to: c.id, cents: pay });
            d.left -= pay; c.left -= pay;
            if (!d.left) debtors.shift();
            if (!c.left) creditors.shift();
        }
    }
    return payments.sort((a, b) => a.from - b.from || a.to - b.to || a.cents - b.cents);
}

// Un pago que una persona anota: solo de quien debe a quien se le debe y por no más de lo que a cada uno le toca saldar (con los saldos de ese momento)
function paymentAllowed(netMap, from, to, cents) {
    if (!Number.isInteger(cents) || cents <= 0 || from === to) return false;
    const owes = -(netMap.get(from) || 0);
    const owed = netMap.get(to) || 0;
    return owes > 0 && owed > 0 && cents <= Math.min(owes, owed);
}

// ---- gastos «parecidos» (para avisar antes de guardar un duplicado) ----
const fold = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function similarNote(a, b) {
    const x = fold(a); const y = fold(b);
    if (!x || !y) return false;
    if (x === y) return true;
    if (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) return true;
    const tx = new Set(x.split(' ')); const ty = new Set(y.split(' '));
    let inter = 0; tx.forEach((t) => { if (ty.has(t)) inter += 1; });
    return inter / (tx.size + ty.size - inter) >= 0.6;
}
const dayDistance = (a, b) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000;
// ¿Este gasto nuevo se parece a uno ya registrado? Mismo monto, fecha cercana y la misma descripción o (sin descripción en alguno) la misma categoría
function looksLikeDuplicate(candidate, existing) {
    if (existing.amountCents !== candidate.amountCents) return false;
    if (!(dayDistance(existing.date, candidate.date) <= DUP_DAYS)) return false;
    if (candidate.note && existing.note) return similarNote(candidate.note, existing.note);
    return existing.category === candidate.category;
}

// ---- una meta compartida y sus aportes ----
function readGoal(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'GOAL_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > GOAL_NAME_MAX) return { code: 'GOAL_NAME' };
        if (ef.looksLikeCardNumber(b.name)) return { code: 'CARD_NUMBER' };
        out.name = name;
    }
    if (!partial || b.target !== undefined) { const cents = ef.parseAmount(b.target); if (cents === null) return { code: 'AMOUNT' }; out.targetCents = cents; }
    return { fields: out };
}
function readContribution(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    const cents = ef.parseAmount(b.amount);
    if (cents === null) return { code: 'AMOUNT' };
    return { fields: { uid: b.uid, amountCents: cents } };
}
function readPayment(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    const cents = ef.parseAmount(b.amount);
    if (cents === null) return { code: 'AMOUNT' };
    const from = readId(b.from); const to = readId(b.to);
    if (!from || !to || from === to) return { code: 'PAYMENT_PARTIES' };
    return { fields: { uid: b.uid, amountCents: cents, from, to } };
}
function readInvite(input) {
    const b = input && typeof input === 'object' ? input : {};
    const phone = ec.cleanPhone(typeof b.phone === 'string' || typeof b.phone === 'number' ? String(b.phone) : '');
    if (!ec.validPhone(phone)) return { code: 'PHONE' };
    const role = b.role === undefined ? 'edit' : b.role;
    if (!INVITE_ROLES.includes(role)) return { code: 'ROLE' };
    return { fields: { phone, role } };
}

// ---- «Por comprar juntos» y la «Cuenta compartida» (parte 6 de «Finanzas completas»). La app solo lleva la cuenta: nadie mueve dinero aquí. ----
const MAX_WANTS = 200;
const MAX_POT = 2000;
function readWant(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial) { if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' }; out.uid = b.uid; }
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'WANT_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > GOAL_NAME_MAX) return { code: 'WANT_NAME' };
        if (ef.looksLikeCardNumber(b.name)) return { code: 'CARD_NUMBER' };
        out.name = name;
    }
    if (b.amount !== undefined) {
        if (b.amount === '' || b.amount === null) out.amountCents = null;
        else { const cents = ef.parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' }; out.amountCents = cents; }
    } else if (!partial) out.amountCents = null;
    if (!partial || b.category !== undefined) { if (typeof b.category !== 'string' || !ef.EXPENSE_CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; out.category = b.category; }
    if (b.buyer !== undefined) out.buyer = readId(b.buyer); else if (!partial) out.buyer = 0;
    return { fields: out };
}
// «Ya se compró»: cuánto costó, cuándo y de dónde salió (lo pagué yo = gasto del espacio; o de la cuenta compartida)
function readWantBuy(input, { nowMs = Date.now() } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    const cents = ef.parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' };
    if (typeof b.date !== 'string' || !ef.dateInRange(b.date, nowMs)) return { code: 'DATE' };
    if (b.from !== 'me' && b.from !== 'pot') return { code: 'ACCOUNT' };
    return { fields: { uid: b.uid, amountCents: cents, date: b.date, from: b.from } };
}
// Un movimiento de la cuenta compartida: alguien pone dinero ('in') o se paga algo de ahí ('out')
function readPot(input, { nowMs = Date.now() } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
    if (b.kind !== 'in' && b.kind !== 'out') return { code: 'ACCOUNT' };
    const cents = ef.parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' };
    if (typeof b.date !== 'string' || !ef.dateInRange(b.date, nowMs)) return { code: 'DATE' };
    let category = '';
    if (b.kind === 'out') { if (typeof b.category !== 'string' || !ef.EXPENSE_CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; category = b.category; }
    let note = '';
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (ef.looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
    }
    return { fields: { uid: b.uid, kind: b.kind, amountCents: cents, category, note, date: b.date } };
}

// ---- CSV para Excel: lo mío de un espacio (una fila por gasto en el que participé o que pagué) ----
const CSV_HEADERS = {
    es: ['Fecha', 'Descripción', 'Categoría', 'Quién pagó', 'Total', 'Mi parte', 'Yo pagué'],
    en: ['Date', 'Description', 'Category', 'Paid by', 'Total', 'My share', 'I paid'],
};
const CAT_WORDS = {
    es: { food: 'Mi súper', eating_out: 'Comida hecha', transport: 'Transporte', home: 'Casa y servicios', health: 'Salud', fun: 'Diversión', clothes: 'Ropa y cuidado', education: 'Educación', other_exp: 'Otros gastos' },
    en: { food: 'Groceries', eating_out: 'Ready-made food', transport: 'Transport', home: 'Home and bills', health: 'Health', fun: 'Fun', clothes: 'Clothes and care', education: 'Education', other_exp: 'Other expenses' },
};
const CSV_YES = { es: ['Sí', 'No'], en: ['Yes', 'No'] };
function buildCsv(rows, lang) {
    const L = lang === 'en' ? 'en' : 'es';
    const w = CAT_WORDS[L];
    const lines = [CSV_HEADERS[L].map(ef.csvCell).join(',')];
    for (const r of rows) lines.push([r.date, r.note, w[r.category] || r.category, r.paidByName, ef.centsText(r.amountCents), ef.centsText(r.myShareCents), CSV_YES[L][r.iPaid ? 0 : 1]].map(ef.csvCell).join(','));
    return `﻿${lines.join('\r\n')}\r\n`;
}

module.exports = {
    NAME_MAX, NOTE_MAX, GOAL_NAME_MAX, MAX_SPACES_DEFAULT, MAX_SPACES_CEIL, MAX_MEMBERS_DEFAULT, MAX_MEMBERS_CEIL, MAX_EXPENSES, MAX_GOALS, MAX_PAYMENTS, MAX_OPEN_INVITES, INVITE_HOURS, ARCHIVE_DAYS, DUP_DAYS, PAGE_SIZE,
    ROLES, INVITE_ROLES, LEAVE_MODES, CURRENCIES, UID_RE, CODE_LEN, CODE_ALPHABET, DP_MAX_PARTIES,
    readName, readId, newCode, normalizeCode, hashCode, readExpense, splitShares, balances, settle, paymentAllowed, similarNote, looksLikeDuplicate, readGoal, readContribution, readPayment, readInvite, buildCsv,
    MAX_WANTS, MAX_POT, readWant, readWantBuy, readPot,
};
