'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 1: INVERTIR (solo información + «Me interesa»; Daniel, 2026-12-12: «Sí a las recomendaciones»).
// Aquí vive la lógica PURA (sin base de datos ni servidor): las listas permitidas, la lectura y validación de una oferta, del perfil de inversionista y del «Me interesa», el tope sugerido,
// el bloqueo por riesgo y la ventana para retirar el interés. Todo lo que llega de la pantalla se vuelve a revisar aquí: la pantalla solo ayuda.
// SGN NO presta dinero, NO mueve dinero y NO guarda tarjetas ni cuentas: invertir aquí es información; el contrato y el dinero se manejan FUERA de la app, entre la persona y el emisor.
// Los montos del dinero de una oferta van en centavos enteros; lo que la persona pone en «Me interesa» son pesos enteros (se guardan en centavos).
// ---------------------------------------------------------------------------

const ISSUER_KINDS = ['geipsa', 'sgn', 'other'];           // quién hace la oferta: GEIPSA, SGN u «Otro» (con su nombre). Otros negocios como emisores NO se construyen todavía.
const RISKS = ['low', 'medium', 'high'];                    // bajo, medio, alto
const MODES = ['open', 'invite'];                           // abierta (cualquiera muestra interés) o por invitación (el emisor decide a quién invita a conversar)
const OFFER_STATUSES = ['draft', 'published', 'closed'];    // borrador (no se ve), publicada (se ve) y cerrada (ya no recibe interés)
const PROFILES = ['conservative', 'moderate', 'aggressive'];
const SAVINGS = ['a', 'b', 'c'];                            // a: menos de $20,000 · b: de $20,000 a $100,000 · c: más de $100,000
const INTEREST_STATUSES = ['interest', 'invited', 'invested', 'declined', 'withdrawn'];
const ACTIVE_INTEREST = ['interest', 'invited'];            // interés vivo: se puede retirar (dentro del plazo) y el emisor puede actuar
const STATUS_ES = { interest: 'Interés enviado', invited: 'Invitado a conversar', invested: 'Inversión registrada', declined: 'Sin cupo', withdrawn: 'Retirado' }; // cómo se escribe en el historial del equipo de SGN
const ACTIONS = ['invite', 'nocapacity', 'invest'];         // lo que hace el emisor: invitar a conversar, «Sin cupo» o registrar la inversión (solo registra: no mueve dinero)

const NAME_MAX = 80;
const ISSUER_NAME_MAX = 80;
const TEXT_MAX = 600;
const MAX_OFFERS = 200;
const MAX_INTERESTS_PER_PERSON = 50;
const MIN_PESOS_MIN = 100;                                  // el mínimo de una oferta va de $100 …
const MIN_PESOS_MAX = 10000000;                             // … a $10,000,000
const CAPACITY_PESOS_MAX = 1000000000;                      // el cupo total de una oferta, hasta $1,000,000,000
const TERM_MAX_MONTHS = 120;
const RETURN_MIN_BP = 1;                                    // rendimiento objetivo anual en centésimas de por ciento: de 0.01 % …
const RETURN_MAX_BP = 6000;                                 // … a 60.00 %
const WITHDRAW_DAYS = 5;                                    // retirar el interés es gratis dentro de estos días
const CONSENT_VERSION = 'borrador-0';                       // el texto legal real lo publica Daniel después de revisarlo con su abogado: aquí solo se guarda QUE aceptó y cuándo
const CONSENT_SHARED = 'name,phone,amount,profile';         // lo ÚNICO que ve el emisor de la persona
const HORIZONS = [1, 2, 3];                                 // pregunta 1: tiempo que podría dejar el dinero (menos de 1 año, de 1 a 3, más de 3)
const TOLERANCES = [1, 2, 3];                               // pregunta 2: qué tanto soportaría perder parte del dinero
const CAP_PESOS = { a: 2000, b: 10000, c: 30000 };          // el máximo sugerido por oferta: 10 % de sus ahorros (aproximado por tramo)
const RISK_RANK = { low: 1, medium: 2, high: 3 };
const PROFILE_RANK = { conservative: 1, moderate: 2, aggressive: 3 };
const INTEREST_PESOS_MAX = CAPACITY_PESOS_MAX;

const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
// Texto de varias líneas (qué es, en qué se usa, cómo sales): sin caracteres de control salvo el salto de línea
const multiLine = (raw) => String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const chars = (text) => Array.from(text).length;

// Pesos enteros como los escribe la persona o el equipo («5,000», «$ 2000») → entero o null. Sin decimales, ni cero ni negativos.
function parsePesos(raw, max = INTEREST_PESOS_MAX) {
    if (typeof raw === 'number') return Number.isSafeInteger(raw) && raw > 0 && raw <= max ? raw : null;
    if (typeof raw !== 'string') return null;
    const text = raw.replace(/[\s$]/g, '').replace(/,(?=\d{3}(\D|$))/g, '');
    if (!/^\d{1,10}$/.test(text)) return null;
    const n = Number(text);
    return n > 0 && n <= max ? n : null;
}
// El rendimiento objetivo anual en por ciento («11», «11.5», «11.25») → centésimas de por ciento (1100, 1150, 1125) o null
function parseReturnBp(raw) {
    const text = typeof raw === 'number' ? (Number.isFinite(raw) ? String(raw) : '') : typeof raw === 'string' ? raw.replace(/[\s%]/g, '') : '';
    const m = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(text);
    if (!m) return null;
    const bp = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return bp >= RETURN_MIN_BP && bp <= RETURN_MAX_BP ? bp : null;
}

// Una oferta: quién la hace, mínimo, plazo, rendimiento objetivo, riesgo, modalidad, cupo y sus tres textos. input = lo que mandó la pantalla de SGN; partial = en una edición solo se revisa lo que venía.
// → { fields } o { code }. Los códigos los explica la pantalla en su idioma.
function readOffer(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    const need = (key) => !partial || b[key] !== undefined;
    if (need('name')) {
        const name = oneLine(typeof b.name === 'string' ? b.name : '');
        if (!name || chars(name) > NAME_MAX) return { code: 'NAME' };
        out.name = name;
    }
    if (need('issuerKind')) { if (!ISSUER_KINDS.includes(b.issuerKind)) return { code: 'ISSUER' }; out.issuerKind = b.issuerKind; }
    if (need('issuerKind') || b.issuerName !== undefined) {
        const kind = out.issuerKind || b.issuerKind;
        if (kind === 'other') {
            const name = oneLine(typeof b.issuerName === 'string' ? b.issuerName : '');
            if (!name || chars(name) > ISSUER_NAME_MAX) return { code: 'ISSUER_NAME' };
            out.issuerName = name;
        } else if (kind === 'geipsa' || kind === 'sgn') out.issuerName = kind === 'geipsa' ? 'GEIPSA' : 'SGN';
        else if (!partial) return { code: 'ISSUER' };
    }
    if (need('min')) { const pesos = parsePesos(b.min, MIN_PESOS_MAX); if (pesos === null || pesos < MIN_PESOS_MIN) return { code: 'MIN' }; out.minCents = pesos * 100; }
    if (need('term')) {
        const n = typeof b.term === 'string' && /^\d{1,3}$/.test(b.term.trim()) ? Number(b.term) : b.term;
        if (!Number.isInteger(n) || n < 1 || n > TERM_MAX_MONTHS) return { code: 'TERM' };
        out.termMonths = n;
    }
    if (need('returnPct')) { const bp = parseReturnBp(b.returnPct); if (bp === null) return { code: 'RETURN' }; out.returnBp = bp; }
    if (need('risk')) { if (!RISKS.includes(b.risk)) return { code: 'RISK' }; out.risk = b.risk; }
    if (need('mode')) { if (!MODES.includes(b.mode)) return { code: 'MODE' }; out.mode = b.mode; }
    if (b.capacity !== undefined) {
        if (b.capacity === null || b.capacity === '' || b.capacity === 0 || b.capacity === '0') out.capacityCents = null; // sin cupo total definido
        else { const pesos = parsePesos(b.capacity, CAPACITY_PESOS_MAX); if (pesos === null) return { code: 'CAPACITY' }; out.capacityCents = pesos * 100; }
    } else if (!partial) out.capacityCents = null;
    for (const [key, field, code] of [['what', 'whatText', 'WHAT'], ['use', 'useText', 'USE'], ['exit', 'exitText', 'EXIT']]) {
        if (need(key)) {
            if (typeof b[key] !== 'string') return { code };
            const text = multiLine(b[key]);
            if (!text || chars(text) > TEXT_MAX) return { code };
            out[field] = text;
        }
    }
    if (b.isExample !== undefined) { if (typeof b.isExample !== 'boolean') return { code: 'EXAMPLE' }; out.isExample = b.isExample; }
    else if (!partial) out.isExample = true; // por omisión es una oferta de ejemplo (hoy solo son pruebas): quien la publica de verdad quita la marca a propósito
    if (out.minCents != null && out.capacityCents != null && out.capacityCents < out.minCents) return { code: 'CAPACITY' };
    return { fields: out };
}

// El perfil de inversionista: 3 preguntas. Se suman las dos primeras: 2-3 conservador, 4 moderado, 5-6 arriesgado. → { fields } o { code }
function profileOf(horizon, tolerance) {
    const sum = horizon + tolerance;
    return sum <= 3 ? 'conservative' : sum <= 4 ? 'moderate' : 'aggressive';
}
function readProfile(input) {
    const b = input && typeof input === 'object' ? input : {};
    const horizon = Number(b.horizon);
    const tolerance = Number(b.tolerance);
    if (!HORIZONS.includes(horizon) || !TOLERANCES.includes(tolerance) || !SAVINGS.includes(b.savings)) return { code: 'PROFILE' };
    return { fields: { horizon, tolerance, savings: b.savings, result: profileOf(horizon, tolerance) } };
}
const capPesos = (savings) => CAP_PESOS[savings] || 0;
// ¿Esta oferta es para este perfil? El riesgo de la oferta no puede pasar del perfil de la persona (conservador: solo riesgo bajo; moderado: hasta medio; arriesgado: todo).
const riskAllowed = (profile, risk) => !!PROFILE_RANK[profile] && !!RISK_RANK[risk] && RISK_RANK[risk] <= PROFILE_RANK[profile];

// El «Me interesa»: monto en pesos enteros (desde el mínimo de la oferta hasta el tope sugerido) y las dos casillas obligatorias. → { amountPesos } o { code, detail }
function readInterest(input, offer, profile) {
    const b = input && typeof input === 'object' ? input : {};
    const pesos = parsePesos(b.amount);
    if (pesos === null) return { code: 'AMOUNT' };
    const minPesos = Math.ceil(offer.minCents / 100);
    if (pesos < minPesos) return { code: 'AMOUNT_MIN', detail: minPesos };
    const cap = capPesos(profile.savings);
    if (pesos > cap) return { code: 'AMOUNT_CAP', detail: cap };
    if (!riskAllowed(profile.result, offer.risk)) return { code: 'RISK_BLOCK' };
    if (b.ack1 !== true || b.ack2 !== true) return { code: 'ACKS' };
    return { amountPesos: pesos };
}

// ¿Todavía se puede retirar el interés sin costo? Solo un interés vivo y dentro de los 5 días de haberlo enviado.
const withdrawUntil = (createdAtIso) => { const ms = Date.parse(createdAtIso); return Number.isNaN(ms) ? '' : new Date(ms + WITHDRAW_DAYS * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z'); };
function canWithdraw(interest, nowMs = Date.now()) {
    if (!interest || !ACTIVE_INTEREST.includes(interest.status)) return false;
    const until = Date.parse(withdrawUntil(interest.createdAt));
    return !Number.isNaN(until) && nowMs <= until;
}

// Lo que cada acción del emisor puede hacer y a qué estado lleva. Solo registra: nunca mueve dinero.
const TRANSITIONS = { invite: { from: ['interest'], to: 'invited' }, nocapacity: { from: ['interest', 'invited'], to: 'declined' }, invest: { from: ['interest', 'invited'], to: 'invested' } };

module.exports = {
    STATUS_ES, ISSUER_KINDS, RISKS, MODES, OFFER_STATUSES, PROFILES, SAVINGS, INTEREST_STATUSES, ACTIVE_INTEREST, ACTIONS, TRANSITIONS, HORIZONS, TOLERANCES, CAP_PESOS,
    NAME_MAX, ISSUER_NAME_MAX, TEXT_MAX, MAX_OFFERS, MAX_INTERESTS_PER_PERSON, MIN_PESOS_MIN, MIN_PESOS_MAX, CAPACITY_PESOS_MAX, TERM_MAX_MONTHS, WITHDRAW_DAYS, CONSENT_VERSION, CONSENT_SHARED,
    oneLine, multiLine, chars, parsePesos, parseReturnBp, readOffer, profileOf, readProfile, capPesos, riskAllowed, readInterest, withdrawUntil, canWithdraw,
};
