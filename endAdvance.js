'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA (Daniel, 2026-12-12). Entre el trabajador y SU PROPIA EMPRESA: SIN prestamista y sin micro-préstamos.
// Aquí vive la lógica PURA (sin base de datos ni servidor): topes, múltiplos, costo, fechas, estados y la validación de lo que mandan las pantallas. Todo se vuelve a revisar en el servidor.
//   · La empresa confirma el NETO de la quincena de cada trabajador con cuenta ligada. Sin esa confirmación no se puede pedir nada.
//   · Tope = porcentaje del neto confirmado (30 % de ejemplo) redondeado hacia abajo a múltiplos de $50. El porcentaje, el costo (3 % de ejemplo) y el mínimo ($500 de ejemplo) los ajusta SGN: no están quemados.
//   · SGN NO mueve dinero: solo ANOTA. El descuento lo hace la empresa en su nómina y lo marca como «Descuento aplicado».
//   · El texto legal de la autorización lo escribe el abogado de Daniel después: aquí solo se guarda QUE la persona aceptó, qué versión del borrador y cuándo ([POR CONFIRMAR con abogado]).
// ---------------------------------------------------------------------------
const eo = require('./endOpportunities');

const STEP_PESOS = 50;                                      // el monto va en múltiplos de $50
const DEFAULTS = { capPct: 30, costBp: 300, minPesos: 500 }; // valores de EJEMPLO de la maqueta: el tope (% del neto), el costo (centésimas de % del adelanto, un solo pago) y el mínimo
const RANGES = { capPct: [1, 50], costBp: [0, 1000], minPesos: [STEP_PESOS, 5000] };
const NET_MAX_PESOS = 500000;                               // el neto de una quincena que la empresa puede confirmar
const CONFIRM_DAYS_AHEAD = 45;                              // la quincena confirmada no puede estar más lejos que esto
const REASON_MAX = 140;
const NOTE_MAX = 140;
const AUTH_VERSION = 'borrador-0';                          // [POR CONFIRMAR con abogado] el texto real lo publica Daniel después de revisarlo
const AUTH_MARKER = '[POR CONFIRMAR con abogado]';
const STATUSES = ['requested', 'approved', 'deducted', 'rejected', 'cancelled'];
const LIVE = ['requested', 'approved'];                     // adelanto vigente: solo uno a la vez por persona
const USED = ['requested', 'approved', 'deducted'];         // la quincena ya está usada por un adelanto
const STATUS_ES = { requested: 'Pedido', approved: 'Aprobado por la empresa', deducted: 'Descuento aplicado', rejected: 'Rechazado', cancelled: 'Cancelado' }; // como se escribe en el historial
const TRANSITIONS = {                                       // quién puede mover cada estado: la empresa (business) o la persona (person)
    approve: { from: ['requested'], to: 'approved', by: 'business' },
    reject: { from: ['requested'], to: 'rejected', by: 'business' },
    deduct: { from: ['approved'], to: 'deducted', by: 'business' },
    cancel: { from: ['requested'], to: 'cancelled', by: 'person' },
};
const BUSINESS_ACTIONS = ['approve', 'reject', 'deduct'];
const PERIOD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const oneLine = eo.oneLine;
const chars = eo.chars;

// ---- fechas (la quincena es un DÍA de pago, sin hora: «2026-12-15») ----
function validDate(text) {
    const m = PERIOD_RE.exec(typeof text === 'string' ? text : '');
    if (!m) return false;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}
const isoOf = (d) => d.toISOString().slice(0, 10);
const todayIso = (nowMs = Date.now()) => isoOf(new Date(nowMs));
function addDays(iso, days) {
    const m = PERIOD_RE.exec(iso);
    return isoOf(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days)));
}
// Una quincena que ya pasó (con un día de colchón por la zona horaria) no se puede confirmar ni pedir
const earliestUsable = (nowMs) => addDays(todayIso(nowMs), -1);

// ---- números ----
const maxPesos = (netPesos, capPct) => Math.floor(Math.floor((Number(netPesos) * Number(capPct)) / 100) / STEP_PESOS) * STEP_PESOS;
const costPesos = (amount, costBp) => Math.round((Number(amount) * Number(costBp)) / 10000);

// El costo en por ciento escrito como «3», «3.5» o «3,25» → centésimas de por ciento (300, 350, 325) o null
function parseCostBp(raw) {
    const text = typeof raw === 'number' ? (Number.isFinite(raw) ? String(raw) : '') : typeof raw === 'string' ? raw.replace(/[\s%]/g, '').replace(',', '.') : '';
    const m = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(text);
    if (!m) return null;
    const bp = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return bp >= RANGES.costBp[0] && bp <= RANGES.costBp[1] ? bp : null;
}
const wholeInRange = (raw, [min, max]) => {
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,6}$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

// Lo que SGN ajusta: tope (% del neto), costo y mínimo. body: lo que mandó la pantalla; solo se revisa lo que venga. → { fields } o { code }
function readSettings(body) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    if (b.capPct !== undefined) { const n = wholeInRange(b.capPct, RANGES.capPct); if (n === null) return { code: 'CAP_PCT' }; out.capPct = n; }
    if (b.costPct !== undefined) { const bp = parseCostBp(b.costPct); if (bp === null) return { code: 'COST_PCT' }; out.costBp = bp; }
    if (b.minPesos !== undefined) { const n = wholeInRange(b.minPesos, RANGES.minPesos); if (n === null || n % STEP_PESOS !== 0) return { code: 'MIN_PESOS' }; out.minPesos = n; }
    if (!Object.keys(out).length) return { code: 'NOTHING' };
    return { fields: out };
}

// La empresa confirma el NETO de la quincena de un trabajador. body: { workerId, payDate, net }. → { fields } o { code }
function readConfirmation(body, nowMs = Date.now()) {
    const b = body && typeof body === 'object' ? body : {};
    if (!validDate(b.payDate)) return { code: 'PERIOD' };
    if (b.payDate < earliestUsable(nowMs) || b.payDate > addDays(todayIso(nowMs), CONFIRM_DAYS_AHEAD)) return { code: 'PERIOD_RANGE' };
    const net = eo.parsePesos(b.net, NET_MAX_PESOS);
    if (net === null) return { code: 'NET' };
    return { fields: { payDate: b.payDate, netPesos: net } };
}

// El monto que pide la persona contra el neto confirmado y los ajustes de SGN. → { amount, cost, total } o { code, detail }
function checkAmount(raw, netPesos, settings) {
    const amount = eo.parsePesos(raw, NET_MAX_PESOS);
    if (amount === null) return { code: 'AMOUNT' };
    if (amount % STEP_PESOS !== 0) return { code: 'AMOUNT_STEP', detail: STEP_PESOS };
    const max = maxPesos(netPesos, settings.capPct);
    if (max < settings.minPesos) return { code: 'CAP_BELOW_MIN', detail: max };
    if (amount < settings.minPesos) return { code: 'AMOUNT_MIN', detail: settings.minPesos };
    if (amount > max) return { code: 'AMOUNT_CAP', detail: max };
    const cost = costPesos(amount, settings.costBp);
    return { amount, cost, total: amount + cost };
}

// Un texto corto de una línea (motivo del rechazo, aviso «mi quincena no es esa»). required: vacío es error.
function readShortText(raw, max, { required }) {
    if (raw === undefined || raw === null || raw === '') return required ? { code: 'REASON' } : { text: '' };
    if (typeof raw !== 'string') return { code: required ? 'REASON' : 'NOTE' };
    const text = oneLine(raw);
    if (required && !text) return { code: 'REASON' };
    if (chars(text) > max) return { code: required ? 'REASON' : 'NOTE' };
    return { text };
}

const canTransition = (action, status, by) => !!TRANSITIONS[action] && TRANSITIONS[action].by === by && TRANSITIONS[action].from.includes(status);

module.exports = {
    STEP_PESOS, DEFAULTS, RANGES, NET_MAX_PESOS, CONFIRM_DAYS_AHEAD, REASON_MAX, NOTE_MAX, AUTH_VERSION, AUTH_MARKER, STATUSES, LIVE, USED, STATUS_ES, TRANSITIONS, BUSINESS_ACTIONS,
    validDate, todayIso, addDays, earliestUsable, maxPesos, costPesos, parseCostBp, readSettings, readConfirmation, checkAmount, readShortText, canTransition,
};
