'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 3: PRÉSTAMOS CON UN PRESTAMISTA ALIADO (Daniel, 2026-12-12; las 9 decisiones de la maqueta quedaron TOMADAS).
// Aquí vive la lógica PURA (sin base de datos ni servidor): niveles, costo, cuota, tope por ingreso, resumen de ingresos, estados y la validación de lo que mandan las pantallas.
// SGN NO presta, NO capta y NO mueve dinero: el préstamo lo hace un prestamista autorizado ALIADO y la app NO confirma pagos: el prestamista le dice al equipo de SGN cuándo depositó y cuándo le pagaron, y el equipo lo ANOTA.
// Todo es de EJEMPLO y lo ajusta SGN: 5 niveles ($500 a $8,000), 25 % de cuota sobre el ingreso mensual, 2 meses de ingresos registrados, 3 % por quincena de costo. Lo legal va marcado [POR CONFIRMAR con abogado].
// Toda decisión de negocio (nivel, tope, costo, cuota) se calcula en el servidor; la pantalla solo enseña lo que el servidor le da.
// ---------------------------------------------------------------------------
const eo = require('./endOpportunities');
const ea = require('./endAdvance');

const STEP_PESOS = 50;                                      // los montos van en múltiplos de $50
const LEVEL_COUNT = 5;
const DEFAULT_LEVELS = [500, 1000, 2000, 4000, 8000];       // de la maqueta; SGN los cambia
const DEFAULTS = { cuotaPct: 25, minMonths: 2 };            // cuota (dos quincenas) como máximo el 25 % del ingreso mensual; mínimo 2 meses de ingresos registrados
const RANGES = { cuotaPct: [5, 50], minMonths: [1, 12], levelPesos: [STEP_PESOS, 100000] };
const ALLY_DEFAULTS = { costBp: 300, terms: [2, 4, 6], maxPesos: 8000 }; // 3 % por quincena de ejemplo; 2, 4 o 6 quincenas
const ALLY_RANGES = { costBp: [0, 1000], term: [1, 12], termsCount: 6, maxPesos: [STEP_PESOS, 100000] };
const NAME_MAX = 80;
const MAX_ALLIES = 50;
const WINDOW_MONTHS = 6;                                    // los meses COMPLETOS que se miran hacia atrás para el ingreso
const DATA_DAYS = 7;                                        // el prestamista ve el resumen de ingresos solo 7 días desde la solicitud
const PERIOD_DAYS = 15;                                     // una quincena entre una cuota y la siguiente
const CONSENT_VERSION = 'borrador-0';                       // [POR CONFIRMAR con abogado] el texto real lo publica Daniel después de revisarlo
const CONSENT_MARKER = '[POR CONFIRMAR con abogado]';
const SHARED_FIELDS = 'name,phone,level,amount,terms,income_summary'; // lo ÚNICO que ve el prestamista de la persona
const REASON_MAX = 140;
const PAY_BACK_DAYS = 60;                                   // un depósito o un pago se anota como mucho 60 días atrás

const ALLY_STATUSES = ['draft', 'active', 'paused'];
const ALLY_FLOW = { draft: ['active'], active: ['paused'], paused: ['active'] };
const STATUSES = ['requested', 'review', 'approved', 'deposited', 'current', 'late', 'paid', 'rejected', 'cancelled'];
const LIVE = ['requested', 'review', 'approved', 'deposited', 'current', 'late']; // un préstamo vigente: solo uno a la vez por persona
const PRE = ['requested', 'review', 'approved'];            // todavía no hay dinero depositado
const OPEN_LOAN = ['deposited', 'current', 'late'];         // ya se depositó y falta pagar
const STATUS_ES = { requested: 'Pedido', review: 'En revisión', approved: 'Aprobado', deposited: 'Depositado', current: 'Al corriente', late: 'Con atraso', paid: 'Pagado', rejected: 'Rechazado', cancelled: 'Cancelado' };
const ALLY_STATUS_ES = { draft: 'Borrador', active: 'Activo', paused: 'En pausa' };
const LENDER_ACTIONS = ['review', 'approve', 'reject', 'deposit', 'pay', 'late'];
// Quién mueve cada estado: el aliado (lender, a través del equipo de SGN) o la persona (person)
const TRANSITIONS = {
    review: { from: ['requested'], to: 'review', by: 'lender' },
    approve: { from: ['requested', 'review'], to: 'approved', by: 'lender' },
    reject: { from: ['requested', 'review'], to: 'rejected', by: 'lender' },
    deposit: { from: ['approved'], to: 'deposited', by: 'lender' },
    late: { from: ['deposited', 'current'], to: 'late', by: 'lender' },
    pay: { from: OPEN_LOAN, to: 'current', by: 'lender' },     // el destino real (Al corriente o Pagado) lo decide el saldo
    cancel: { from: ['requested'], to: 'cancelled', by: 'person' },
};
const EVENT_KINDS = ['requested', 'review', 'approved', 'rejected', 'deposited', 'payment', 'late', 'paid', 'cancelled', 'revoked', 'human_review', 'expired', 'reopened'];

const oneLine = eo.oneLine;
const chars = eo.chars;
const money = (n) => `$${Number(n).toLocaleString('en-US')}`;

// ---- números ----
const costPesos = (amount, costBp, terms) => Math.round((Number(amount) * Number(costBp) * Number(terms)) / 10000); // la maqueta: costo = monto × % por quincena × quincenas, sin interés sobre interés
const cuotaPesos = (total, terms) => Math.ceil(Number(total) / Number(terms));                                      // la cuota MÁS ALTA: con ella se mide el tope contra el ingreso
const burdenPesos = (total, terms) => 2 * cuotaPesos(total, terms);                                                 // dos quincenas al mes
const incomeCapPesos = (incomeMonthly, cuotaPct) => Math.floor((Number(incomeMonthly) * Number(cuotaPct)) / 100);
// El calendario: cada cuota del mismo tamaño; lo que sobra del redondeo se reparte de a un peso en las primeras. La primera vence una quincena después del depósito.
function schedule(totalPesos, terms, depositOn) {
    const base = Math.floor(totalPesos / terms);
    const extra = totalPesos - base * terms;
    const out = [];
    for (let n = 1; n <= terms; n += 1) out.push({ n, dueOn: depositOn ? ea.addDays(depositOn, PERIOD_DAYS * n) : '', pesos: base + (n <= extra ? 1 : 0) });
    return out;
}
// El monto más grande (múltiplo de $50) que cabe en el límite y en el tope por ingreso, para ESAS quincenas y ESE costo. 0 si ni el mínimo cabe.
function maxAmountByIncome({ limitPesos, minPesos, incomeMonthly, cuotaPct, costBp, terms }) {
    const cap = incomeCapPesos(incomeMonthly, cuotaPct);
    for (let a = Math.floor(limitPesos / STEP_PESOS) * STEP_PESOS; a >= minPesos; a -= STEP_PESOS) {
        if (burdenPesos(a + costPesos(a, costBp, terms), terms) <= cap) return a;
    }
    return 0;
}

// ---- niveles ----
const clampLevel = (n) => Math.max(1, Math.min(LEVEL_COUNT, n));
// El nivel sale SIEMPRE del historial (nunca se guarda a mano): empieza en 1; la quincena confirmada por la empresa suma uno (una sola vez);
// cada préstamo PAGADO a tiempo suma uno, con un atraso no mueve el nivel (lo congela) y con dos o más lo baja uno.
function levelFrom({ bonus, loans }) {
    let level = clampLevel(1 + (bonus ? 1 : 0));
    for (const l of loans || []) {
        if (l.status !== 'paid') continue;
        level = clampLevel(level + (l.lateCount >= 2 ? -1 : l.lateCount === 1 ? 0 : 1));
    }
    return level;
}
const levelLimit = (levels, level) => levels[clampLevel(level) - 1];

// ---- resumen de ingresos ----
const pad = (n) => String(n).padStart(2, '0');
// «YYYY-MM» del mes que quedó `back` meses atrás del actual (back = 1: el mes pasado)
function monthBack(nowMs, back) {
    const d = new Date(nowMs);
    const total = d.getUTCFullYear() * 12 + d.getUTCMonth() - back;
    return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}
const windowMonths = (nowMs) => Array.from({ length: WINDOW_MONTHS }, (_, i) => monthBack(nowMs, i + 1));
// financeRows: [{ month: 'YYYY-MM', pesos }] de Finanzas (SOLO ingresos de la persona). employerNetPesos: el neto de la quincena que su empresa confirmó, o 0.
// El mes cuenta si tiene algún ingreso registrado; el ingreso mensual de referencia es el promedio de esos meses (la quincena confirmada por la empresa, dos al mes, lo respalda si es más alto).
function summarizeIncome({ financeRows, employerNetPesos, nowMs, minMonths }) {
    const win = new Set(windowMonths(nowMs));
    const perMonth = new Map();
    for (const r of financeRows || []) if (win.has(r.month) && r.pesos > 0) perMonth.set(r.month, (perMonth.get(r.month) || 0) + r.pesos);
    const values = [...perMonth.values()];
    const months = values.length;
    const sum = values.reduce((n, v) => n + v, 0);
    const avgPesos = months ? Math.round(sum / months) : 0;
    const employer = Math.max(0, Number(employerNetPesos) || 0);
    const enough = months >= minMonths;
    // `series` (los meses de la ventana, del más viejo al más nuevo, 0 = sin ingresos) es SOLO para que la persona vea sus propias barras; NO está en `shareable`, así que jamás se le manda al prestamista
    const series = windowMonths(nowMs).slice().reverse().map((m) => ({ month: m, pesos: perMonth.get(m) || 0 }));
    return {
        months, avgPesos, minPesos: months ? Math.min(...values) : 0, maxPesos: months ? Math.max(...values) : 0, employerConfirmed: employer > 0, employerNetPesos: employer,
        usedPesos: enough ? Math.max(avgPesos, employer * 2) : 0, enough, minMonths, window: WINDOW_MONTHS, series,
    };
}
// Lo que SE COPIA para el prestamista: solo números del resumen, jamás categorías, notas, fotos ni nada más
const shareable = (s) => ({ months: s.months, avgPesos: s.avgPesos, minPesos: s.minPesos, maxPesos: s.maxPesos, employerConfirmed: s.employerConfirmed, employerNetPesos: s.employerNetPesos, usedPesos: s.usedPesos });

// ---- lo que SGN ajusta ----
function readLevels(raw) {
    const list = Array.isArray(raw) ? raw : null;
    if (!list || list.length !== LEVEL_COUNT) return { code: 'LEVELS' };
    const out = [];
    for (const item of list) {
        const n = eo.parsePesos(item, RANGES.levelPesos[1]);
        if (n === null || n < RANGES.levelPesos[0] || n % STEP_PESOS !== 0) return { code: 'LEVELS' };
        if (out.length && n <= out[out.length - 1]) return { code: 'LEVELS' };
        out.push(n);
    }
    return { levels: out };
}
const wholeInRange = (raw, [min, max]) => {
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,3}$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
// body: { levels?, cuotaPct?, minMonths? }. Solo se revisa lo que venga. → { fields } o { code }
function readSettings(body) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    if (b.levels !== undefined) { const r = readLevels(b.levels); if (r.code) return r; out.levels = r.levels; }
    if (b.cuotaPct !== undefined) { const n = wholeInRange(b.cuotaPct, RANGES.cuotaPct); if (n === null) return { code: 'CUOTA_PCT' }; out.cuotaPct = n; }
    if (b.minMonths !== undefined) { const n = wholeInRange(b.minMonths, RANGES.minMonths); if (n === null) return { code: 'MIN_MONTHS' }; out.minMonths = n; }
    if (!Object.keys(out).length) return { code: 'NOTHING' };
    return { fields: out };
}

// ---- aliados ----
function readTerms(raw) {
    const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\s,;]+/).filter(Boolean) : null;
    if (!list || !list.length || list.length > ALLY_RANGES.termsCount) return null;
    const out = [];
    for (const item of list) {
        const n = typeof item === 'number' ? item : /^\d{1,2}$/.test(String(item).trim()) ? Number(String(item).trim()) : NaN;
        if (!Number.isInteger(n) || n < ALLY_RANGES.term[0] || n > ALLY_RANGES.term[1] || out.includes(n)) return null;
        out.push(n);
    }
    return out.sort((a, b) => a - b);
}
// Un aliado (prestamista): nombre, costo por quincena, plazos permitidos (en quincenas), el monto más alto que atiende y si es de ejemplo. partial = en una edición solo se revisa lo que venía.
function readAlly(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    const need = (key) => !partial || b[key] !== undefined;
    if (need('name')) {
        const name = oneLine(typeof b.name === 'string' ? b.name : '');
        if (!name || chars(name) > NAME_MAX) return { code: 'NAME' };
        out.name = name;
    }
    if (need('costPct')) { const bp = ea.parseCostBp(b.costPct === undefined ? ALLY_DEFAULTS.costBp / 100 : b.costPct); if (bp === null) return { code: 'COST_PCT' }; out.costBp = bp; }
    if (need('terms')) { const terms = readTerms(b.terms === undefined ? ALLY_DEFAULTS.terms : b.terms); if (!terms) return { code: 'TERMS' }; out.terms = terms; }
    if (need('maxPesos')) {
        const n = eo.parsePesos(b.maxPesos === undefined ? ALLY_DEFAULTS.maxPesos : b.maxPesos, ALLY_RANGES.maxPesos[1]);
        if (n === null || n < ALLY_RANGES.maxPesos[0] || n % STEP_PESOS !== 0) return { code: 'MAX_PESOS' };
        out.maxPesos = n;
    }
    if (b.isExample !== undefined) { if (typeof b.isExample !== 'boolean') return { code: 'EXAMPLE' }; out.isExample = b.isExample; } else if (!partial) out.isExample = true; // por omisión es un aliado de ejemplo
    if (partial && !Object.keys(out).length) return { code: 'NOTHING' };
    return { fields: out };
}

// ---- lo que pide la persona ----
// El monto contra el nivel, el aliado y el ingreso. Todo se calcula aquí con lo que hay en el servidor. → { amount, terms, cost, total, cuota, burden, cap } o { code, detail }
function checkRequest({ amountRaw, termsRaw, ally, levels, level, income, settings }) {
    const amount = eo.parsePesos(amountRaw, RANGES.levelPesos[1]);
    if (amount === null) return { code: 'AMOUNT' };
    if (amount % STEP_PESOS !== 0) return { code: 'AMOUNT_STEP', detail: STEP_PESOS };
    const minPesos = levels[0];
    if (amount < minPesos) return { code: 'AMOUNT_MIN', detail: minPesos };
    const limit = Math.min(levelLimit(levels, level), ally.maxPesos);
    if (limit < minPesos) return { code: 'ALLY_BELOW_MIN', detail: limit };
    if (amount > limit) return { code: 'AMOUNT_CAP', detail: limit };
    const terms = typeof termsRaw === 'number' ? termsRaw : /^\d{1,2}$/.test(String(termsRaw == null ? '' : termsRaw).trim()) ? Number(String(termsRaw).trim()) : NaN;
    if (!Number.isInteger(terms) || !ally.terms.includes(terms)) return { code: 'TERMS' };
    if (!income.enough) return { code: 'MONTHS', detail: income.minMonths };
    const cost = costPesos(amount, ally.costBp, terms);
    const total = amount + cost;
    const cap = incomeCapPesos(income.usedPesos, settings.cuotaPct);
    const burden = burdenPesos(total, terms);
    if (burden > cap) {
        const best = maxAmountByIncome({ limitPesos: limit, minPesos, incomeMonthly: income.usedPesos, cuotaPct: settings.cuotaPct, costBp: ally.costBp, terms });
        return { code: best ? 'INCOME_CAP' : 'INCOME_LOW', detail: best };
    }
    return { amount, terms, cost, total, cuota: cuotaPesos(total, terms), burden, cap };
}

// ---- lo que anota el equipo de SGN por el aliado ----
const dateOk = (iso) => ea.validDate(iso);
// Una fecha de depósito o de pago: «AAAA-MM-DD», no más de un día adelante (la zona horaria) ni más de 60 días atrás, y no antes de `notBefore`. → { date } o { code }
function readDate(raw, { nowMs = Date.now(), notBefore = '', code }) {
    const today = ea.todayIso(nowMs);
    const date = raw === undefined || raw === null || raw === '' ? today : raw;
    if (!dateOk(date)) return { code };
    if (date > ea.addDays(today, 1) || date < ea.addDays(today, -PAY_BACK_DAYS)) return { code };
    if (notBefore && date < notBefore) return { code: `${code}_BEFORE` };
    return { date };
}
// Un pago: monto en pesos enteros, no mayor al saldo. → { amount } o { code, detail }
function readPayment(raw, remainingPesos) {
    const amount = eo.parsePesos(raw, 1000000);
    if (amount === null) return { code: 'PAY_AMOUNT' };
    if (amount > remainingPesos) return { code: 'PAY_OVER', detail: remainingPesos };
    return { amount };
}
const readReason = (raw) => ea.readShortText(raw, REASON_MAX, { required: true });
const canTransition = (action, status, by) => !!TRANSITIONS[action] && TRANSITIONS[action].by === by && TRANSITIONS[action].from.includes(status);
// ¿La persona todavía puede quitar el permiso o pedir revisión? Solo mientras el resumen siga vigente (7 días y sin quitarse)
const dataStillShared = (req, nowMs = Date.now()) => !!req && !req.dataRevokedAt && !req.dataClearedAt && nowMs <= Date.parse(`${String(req.dataExpiresAt).replace(' ', 'T')}Z`);

module.exports = {
    STEP_PESOS, LEVEL_COUNT, DEFAULT_LEVELS, DEFAULTS, RANGES, ALLY_DEFAULTS, ALLY_RANGES, NAME_MAX, MAX_ALLIES, WINDOW_MONTHS, DATA_DAYS, PERIOD_DAYS, CONSENT_VERSION, CONSENT_MARKER, SHARED_FIELDS, REASON_MAX,
    ALLY_STATUSES, ALLY_FLOW, ALLY_STATUS_ES, STATUSES, LIVE, PRE, OPEN_LOAN, STATUS_ES, LENDER_ACTIONS, TRANSITIONS, EVENT_KINDS, money,
    costPesos, cuotaPesos, burdenPesos, incomeCapPesos, schedule, maxAmountByIncome, clampLevel, levelFrom, levelLimit, monthBack, windowMonths, summarizeIncome, shareable,
    readLevels, readSettings, readTerms, readAlly, checkRequest, readDate, readPayment, readReason, canTransition, dataStillShared,
};
