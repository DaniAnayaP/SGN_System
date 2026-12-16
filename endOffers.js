'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OFERTAS DE MIS ALIADOS (Daniel, 2026-12-15). Reglas puras y validación; la base vive en endOffersDb.js, las rutas del negocio en endOffersBusinessRoutes.js y lo que ve la
// persona sale en /api/public/mi/allies (endPersonsRoutes.js). La oferta lleva SU PROPIO PRECIO y ese precio es el que queda en la cita.
//
//   · Una oferta es de UN servicio del negocio (que tenga precio), con un precio de oferta ESCRITO por el negocio: un monto fijo MENOR al precio normal (0 = «Gratis»). Sin porcentajes, sin 2×1, sin cupones.
//   · Vigencia por el DÍA de la cita (en la zona horaria del negocio): desde–hasta (el «hasta» es opcional) y, si el negocio marca días, solo esos días de la semana (1 = lunes … 7 = domingo; ninguno marcado = todos).
//   · Reglas opcionales: «una vez por persona» y «cupo total de citas» (las citas canceladas devuelven su lugar).
//   · Quién la ve: «Solo mis aliados» (las personas ligadas al negocio) o «Mis aliados y Descubre» (también quien aún no está ligada, solo si el negocio tiene prendido «Aparecer en Mi cartera»).
//   · Los textos son TEXTO PLANO (las pantallas siempre los escapan). Aquí nunca se cobra ni se guardan tarjetas: el precio de oferta solo cambia el precio anotado de la cita.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const el = require('./endLearn');

const TITLE_MAX = 80;
const DESC_MAX = 280;
const MAX_OFFERS = 20; // tope fijo por negocio (no hay interruptor de SGN: las ofertas nacen prendidas)
const CUPO_MAX = 9999;
const PRICE_MAX = 10000000;
const NEW_DAYS = 14; // «NUEVA» y su aviso solo mientras la oferta sea reciente y la persona no la haya visto
const AUDIENCES = ['allies', 'discover'];

// Precio: número o texto con hasta 2 decimales (no negativo). Devuelve { price } o { code: 'PRICE' }.
function readPrice(raw) {
    let n = NaN;
    if (typeof raw === 'number') n = raw;
    else if (typeof raw === 'string' && /^\d{1,8}(\.\d{1,2})?$/.test(raw.trim())) n = Number(raw.trim());
    if (!Number.isFinite(n) || n < 0 || n > PRICE_MAX) return { code: 'PRICE' };
    return { price: Math.round(n * 100) / 100 };
}
// Días de la semana: lista de enteros 1..7 (o su texto «1,3,5»). Se guardan ordenados y sin repetir; vacío = todos los días.
function readDays(raw) {
    if (raw === undefined || raw === null || raw === '') return { days: '' };
    const list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? raw.split(',').map((x) => x.trim()).filter(Boolean) : null);
    if (!list || list.length > 7) return { code: 'DAYS' };
    const nums = [];
    for (const item of list) {
        const n = typeof item === 'number' ? item : (typeof item === 'string' && /^[1-7]$/.test(item) ? Number(item) : NaN);
        if (!Number.isInteger(n) || n < 1 || n > 7) return { code: 'DAYS' };
        if (!nums.includes(n)) nums.push(n);
    }
    nums.sort((a, b) => a - b);
    return { days: nums.length === 7 ? '' : nums.join(',') }; // los 7 días marcados = todos los días
}
const daysList = (text) => String(text || '').split(',').map((x) => Number(x)).filter((n) => n >= 1 && n <= 7);
// Día de la semana (1 = lunes … 7 = domingo) de una fecha local «AAAA-MM-DD»
const weekdayOf = (date) => { const d = new Date(`${date}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };
const dayOk = (daysText, date) => { const l = daysList(daysText); return !l.length || l.includes(weekdayOf(date)); };

function readCupo(raw) {
    if (raw === undefined || raw === null || raw === '') return { cupo: null };
    const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d{1,4}$/.test(raw.trim()) ? Number(raw.trim()) : NaN);
    return Number.isInteger(n) && n >= 1 && n <= CUPO_MAX ? { cupo: n } : { code: 'CUPO' };
}
const readDate = (raw, { optional = false } = {}) => {
    if (raw === undefined || raw === null || raw === '') return optional ? { date: '' } : { code: 'FROM' };
    return typeof raw === 'string' && ec.isValidDate(raw.trim()) ? { date: raw.trim() } : { code: optional ? 'TO' : 'FROM' };
};

// Lo que el negocio manda al dar de alta o cambiar una oferta. `partial`: en un cambio solo se revisan los campos que vienen.
// Devuelve { fields } o { code } con el código del PRIMER campo malo (TITLE, DESC, SERVICE, PRICE, FROM, TO, DAYS, CUPO, ONCE, AUDIENCE, HIDDEN, DATES).
function readOffer(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
    const fields = {};
    if (!partial || has('title')) { const r = el.cleanText(b.title, TITLE_MAX, { required: true }); if (r.code) return { code: 'TITLE' }; fields.title = r.text; }
    if (!partial || has('description')) { const r = el.cleanText(b.description, DESC_MAX); if (r.code) return { code: 'DESC' }; fields.description = r.text; }
    if (!partial || has('serviceId')) {
        const v = b.serviceId;
        const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d{1,12}$/.test(v) ? Number(v) : NaN);
        if (!Number.isInteger(n) || n <= 0 || n > 1e12) return { code: 'SERVICE' };
        fields.serviceId = n;
    }
    if (!partial || has('price')) { const r = readPrice(b.price); if (r.code) return { code: 'PRICE' }; fields.price = r.price; }
    if (has('from')) { const r = readDate(b.from); if (r.code) return { code: 'FROM' }; fields.from = r.date; }
    if (has('to')) { const r = readDate(b.to, { optional: true }); if (r.code) return { code: 'TO' }; fields.to = r.date; }
    if (has('days')) { const r = readDays(b.days); if (r.code) return { code: 'DAYS' }; fields.days = r.days; }
    if (has('cupo')) { const r = readCupo(b.cupo); if (r.code) return { code: 'CUPO' }; fields.cupo = r.cupo; }
    if (has('oncePerPerson')) { if (typeof b.oncePerPerson !== 'boolean') return { code: 'ONCE' }; fields.oncePerPerson = b.oncePerPerson; }
    if (has('audience')) { if (!AUDIENCES.includes(b.audience)) return { code: 'AUDIENCE' }; fields.audience = b.audience; }
    if (has('hidden')) { if (typeof b.hidden !== 'boolean') return { code: 'HIDDEN' }; fields.hidden = b.hidden; }
    if (fields.from && fields.to && fields.to < fields.from) return { code: 'DATES' };
    return { fields };
}

// Estado de una oferta ese día (hoy en la zona del negocio): oculta, programada (todavía no empieza), vencida o activa
function stateOf({ hidden, from, to }, today) {
    if (hidden) return 'hidden';
    if (from && today < from) return 'scheduled';
    if (to && today > to) return 'expired';
    return 'active';
}

module.exports = {
    TITLE_MAX, DESC_MAX, MAX_OFFERS, CUPO_MAX, PRICE_MAX, NEW_DAYS, AUDIENCES,
    readPrice, readDays, daysList, weekdayOf, dayOk, readCupo, readOffer, stateOf,
};
