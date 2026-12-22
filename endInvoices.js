'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 1 (Daniel, 2026-12-12: «Sí, constrúyela y súbela»): razones sociales (varios RFC) + gastos + estados + subir la factura a mano con revisión del XML.
// Aquí vive la lógica PURA (sin base de datos ni servidor): las listas permitidas, la lectura y validación de una razón social y de un gasto, el plazo y el estado calculado, el LECTOR SEGURO del XML de una factura
// (CFDI 4.0), el CSV para Excel y el ZIP. Todo lo que llega de la pantalla se vuelve a revisar aquí: la pantalla solo ayuda.
//
//   · SGN NO emite facturas, NO las valida ante el SAT y NO da asesoría fiscal: guarda lo que la persona sube y revisa que COINCIDA con lo que ella capturó (RFC, código postal, régimen, total, tipo, moneda y timbre).
//   · Los datos son de la PERSONA (ec_persons): ninguna ruta de un negocio, de administración o de SaaS los lee; solo hay un agregado anónimo (conteos) para el equipo de SGN.
//   · El XML se lee con un lector PROPIO y estricto: sin DTD, sin entidades propias, sin red, con tope de tamaño, de profundidad y de elementos. Nada se «ejecuta» ni se descarga.
//   · Los montos son centavos enteros; las fechas son las que la persona elige (AAAA-MM-DD, sin zona); «hoy» se calcula en el servidor en la zona horaria de la persona.
// ---------------------------------------------------------------------------
const zlib = require('zlib');
const ec = require('./endCustomers');
const ef = require('./endFinance');

// ---- límites (el tope de razones y de gastos por mes lo puede cambiar el equipo de SGN en su pantalla; estos son los valores de fábrica y los techos) ----
const MAX_ENTITIES_DEFAULT = 20; const MAX_ENTITIES_CEIL = 50;
const MAX_MONTH_DEFAULT = 300; const MAX_MONTH_CEIL = 2000;
const MAX_EXPENSES_TOTAL = 6000;                    // por persona, de todo el tiempo
const STORAGE_MAX_BYTES = 500 * 1024 * 1024;        // TODOS los documentos guardados por persona (XML, PDF, tickets y fotos; antes 150 MB solo para XML y PDF)
const XML_MAX_BYTES = 1024 * 1024;
const PDF_MAX_BYTES = 3 * 1024 * 1024;
const PDF_B64_MAX = Math.ceil(PDF_MAX_BYTES * 4 / 3) + 8; // el PDF llega en base64: más largo que esto ya no cabe
const NAME_MAX = 150; const ALIAS_MAX = 30; const EMAIL_MAX = 100; const MERCHANT_MAX = 80; const FOLIO_MAX = 40; const NOTE_MAX = 120;
const YEARS_BACK = 2;                               // un gasto no puede ser de hace más de 2 años
const DEADLINE_MAX_DAYS = 400;                      // la fecha límite no pasa de 400 días después de la compra
const PAGE_SIZE_MAX = 100;
// ---- PIEZA 2 (reglas, plazos y avisos dentro de la app) ----
const MAX_RULES_DEFAULT = 30; const MAX_RULES_CEIL = 100;   // tope por persona, de reglas de razón social Y de plazos (cada lista por separado); lo cambia el equipo de SGN
const CARD_ALIAS_MAX = 30;
const REMIND_AFTER_DAYS = 2;                        // «falta pedirla»: el aviso sale cuando el ticket lleva 2 días o más sin pedirse
const NO_LIMIT_DATE = '9999-12-31';                 // «sin límite»: la fecha límite se guarda así (nunca vence, no sale en «por vencer» ni en los avisos de plazo)
const XML_MAX_DEPTH = 64; const XML_MAX_ELEMENTS = 20000; const XML_MAX_ATTRS = 100;

// ---- catálogos (llaves fijas; los nombres los pone la pantalla en español e inglés) ----
// Régimen fiscal (c_RegimenFiscal del SAT) según el tipo de RFC. [POR CONFIRMAR con contador]: el catálogo se copió de la lista pública del SAT; si el SAT lo cambia, se actualiza aquí.
const REGIMES_PERSON = ['605', '606', '607', '608', '610', '611', '612', '614', '615', '616', '621', '622', '625', '626', '629', '630'];
const REGIMES_COMPANY = ['601', '603', '610', '620', '622', '623', '624', '626', '628', '629', '630'];
const REGIMES = Array.from(new Set([...REGIMES_PERSON, ...REGIMES_COMPANY])).sort();
const USES = ['G01', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05', 'I06', 'I07', 'I08', 'D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'S01'];
const DEFAULT_USE = 'G03';
const CATEGORIES = ['food', 'transport', 'fuel', 'health', 'education', 'home', 'services', 'clothes', 'fun', 'work', 'other'];
const PAY_METHODS = ['cash', 'debit', 'credit', 'transfer', 'other'];
const STATUSES = ['to_request', 'requested', 'invoiced', 'problem', 'no_invoice'];
const FILTERS = ['all', 'open', 'overdue', 'invoiced', 'problem', 'no_invoice', 'incomplete']; // «incomplete» = «Por completar» (gasto rápido, 2026-12-22)
const SORTS = ['recent', 'due'];                    // «más recientes» o «por vencer» (lo abierto primero, el que vence antes arriba)
const ACTIONS = ['request', 'unrequest', 'no_invoice', 'reopen'];
// Reglas para elegir la razón social (PRIORIDAD FIJA y visible: la primera que aplique decide; si ninguna aplica, la predeterminada): 1 viático · 2 tarjeta · 3 categoría · 4 predeterminada
const RULE_KINDS = ['viatic', 'card', 'category'];
const RULE_VIA = ['viatic', 'card', 'category', 'default', 'project']; // «project»: la eligió el proyecto (2026-12-22)
// PROYECTOS, VIAJES Y EMPRESAS (2026-12-22): de quién es un gasto (ámbito), cómo se lo paga la empresa y de qué tipo es cada RFC. Cifras de SGN: lo que se REPORTA, no lo que cambia la persona.
const SCOPES = ['personal', 'business', 'company'];       // Personal · Mi negocio · Empresas (donde trabaja)
const RFC_SCOPES = ['business', 'work', 'other'];         // tipo de un RFC que no es «Mi RFC»: Mi negocio · Empresa donde trabajo · Otro (familiar…); '' = sin clasificar
const WORK_RELS = ['payroll', 'consulting'];              // cómo trabaja con una empresa: Nómina o Consultoría (solo una etiqueta; no cambia ningún cálculo)
const PAY_KINDS = ['own', 'reimburse', 'viatic'];         // cómo se lo paga la empresa: Es mío · Reembolso · Viático
const REIMB_STATES = ['pending', 'sent', 'paid'];         // Por reembolsar · Enviado a la empresa · Reembolsado
const MAX_PROJECTS = 100; const MAX_TRIPS_PER_PROJECT = 60; const PROJECTS_LIST_MAX = 500; // por persona; la lista de proyectos manda a lo más 500
// Plazos: por comercio (gana) o por categoría; «solo en el mes» (fin del mes de la compra), «N días» después de la compra o «sin límite»
const WINDOW_SCOPES = ['merchant', 'category'];
const WINDOW_MODES = ['month', 'days', 'none'];
// Avisos dentro de la app, del más urgente al menos (un gasto abierto tiene UNO de plazo a la vez: vencida, vence hoy, vence mañana, vence en 2-3 días o «falta pedirla»)
const ALERT_KINDS = ['overdue', 'due0', 'due1', 'due3', 'problem', 'to_request', 'duplicate'];
const ALERT_RANK = Object.fromEntries(ALERT_KINDS.map((k, i) => [k, i]));
const CARD_PAY = ['debit', 'credit'];               // solo estas formas de pago llevan los últimos 4 dígitos de la tarjeta
const GENERIC_RFCS = new Set(['XAXX010101000', 'XEXX010101000']);
const NS_CFDI4 = 'http://www.sat.gob.mx/cfd/4';
const NS_CFDI3 = 'http://www.sat.gob.mx/cfd/3';
const NS_TFD = 'http://www.sat.gob.mx/TimbreFiscalDigital';

const oneLine = ef.oneLine;
const chars = ef.chars;
const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

// ---- fechas (todo en texto AAAA-MM-DD, sin zona) ----
const endOfMonth = (date) => { const [y, m] = date.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const daysBetween = (from, to) => { const a = from.split('-').map(Number); const b = to.split('-').map(Number); return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000); };
// «Hoy» en la zona de la persona (se guarda en su estado; sin zona válida, la de México)
const todayIn = (tz, nowMs = Date.now()) => ec.utcMsToLocal(ec.safeZone(tz || ec.DEFAULT_TIME_ZONE), nowMs).date;
const TZ_RE = /^[A-Za-z0-9_+\-/]{1,64}$/;
const readTz = (raw) => { if (typeof raw !== 'string' || !TZ_RE.test(raw)) return null; return ec.safeZone(raw) === raw ? raw : null; };
const purchaseInRange = (date, today) => ec.isValidDate(date) && date <= ec.addDays(today, 1) && date >= ec.addDays(today, -365 * YEARS_BACK);

// El estado que ve la persona: «Vencida» no se guarda, se calcula: sigue sin factura y ya pasó su fecha límite
function effectiveStatus(status, deadline, today) {
    if ((status === 'to_request' || status === 'requested') && deadline && today > deadline) return 'overdue';
    return status;
}
const daysLeft = (deadline, today) => (deadline ? daysBetween(today, deadline) : null);

// ---- claves para encontrar duplicados: comercio y folio sin acentos, mayúsculas ni signos ----
const merchantKey = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const folioKey = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '');

// ---- RFC: 12 (persona moral) o 13 (persona física) con una fecha válida; los RFC genéricos no sirven para facturar a una persona ----
const RFC_PERSON = /^([A-ZÑ&]{4})(\d{2})(\d{2})(\d{2})([A-Z0-9]{3})$/;
const RFC_COMPANY = /^([A-ZÑ&]{3})(\d{2})(\d{2})(\d{2})([A-Z0-9]{3})$/;
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function parseRfc(raw) {
    if (typeof raw !== 'string') return null;
    const rfc = raw.replace(/[\s-]+/g, '').toUpperCase();
    if (!rfc || rfc.length > 13) return null;
    let kind = 'person'; let m = RFC_PERSON.exec(rfc);
    if (!m) { kind = 'company'; m = RFC_COMPANY.exec(rfc); }
    if (!m) return null;
    const month = Number(m[3]); const day = Number(m[4]);
    if (month < 1 || month > 12 || day < 1 || day > DAYS_IN_MONTH[month - 1]) return null;
    if (GENERIC_RFCS.has(rfc)) return { generic: true };
    return { rfc, kind };
}
const regimesFor = (kind) => (kind === 'company' ? REGIMES_COMPANY : REGIMES_PERSON);

// ---- una razón social ----
// input = lo que mandó la pantalla; partial = en una edición solo se revisa lo que venía (el RFC no se puede cambiar). → { fields } o { code }
function readEntity(input, { partial = false, existing = null } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    let kind = existing ? existing.kind : null;
    if (!partial) {
        const parsed = parseRfc(b.rfc);
        if (!parsed) return { code: 'RFC' };
        if (parsed.generic) return { code: 'RFC_GENERIC' };
        out.rfc = parsed.rfc; out.kind = parsed.kind; kind = parsed.kind;
    } else if (b.rfc !== undefined) {
        const parsed = parseRfc(b.rfc);
        if (!parsed || parsed.generic || !existing || parsed.rfc !== existing.rfc) return { code: 'RFC_LOCKED' };
    }
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > NAME_MAX || ef.looksLikeCardNumber(name)) return { code: 'NAME' };
        out.name = name;
    }
    if (!partial || b.zip !== undefined) { const zip = asText(b.zip).trim(); if (!/^\d{5}$/.test(zip)) return { code: 'ZIP' }; out.zip = zip; }
    if (!partial || b.regime !== undefined) { const regime = asText(b.regime).trim(); if (!regimesFor(kind).includes(regime)) return { code: 'REGIME' }; out.regime = regime; }
    if (!partial || b.cfdiUse !== undefined) {
        const use = b.cfdiUse === undefined || b.cfdiUse === '' ? DEFAULT_USE : asText(b.cfdiUse).trim().toUpperCase();
        if (!USES.includes(use)) return { code: 'USE' };
        out.cfdiUse = use;
    }
    if (b.alias !== undefined) { const alias = typeof b.alias === 'string' ? oneLine(b.alias) : null; if (alias === null || chars(alias) > ALIAS_MAX || ef.looksLikeCardNumber(alias)) return { code: 'ALIAS' }; out.alias = alias; } else if (!partial) out.alias = '';
    if (b.email !== undefined) {
        const email = typeof b.email === 'string' ? b.email.trim() : null;
        if (email === null || email.length > EMAIL_MAX || (email && !/^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[A-Za-z]{2,}$/.test(email))) return { code: 'EMAIL' };
        out.email = email;
    } else if (!partial) out.email = '';
    // un cambio de régimen puede quedar fuera de lo que permite el tipo de RFC: ya se revisó arriba con el tipo de la razón
    // «Mi RFC» (2026-12-22): al CREAR se puede marcar como el propio de la persona (isSelf: true); solo una persona física. Marcar o quitar la marca de uno ya creado tiene sus propias rutas (endInvoicesSelfRoutes.js)
    if (!partial && b.isSelf !== undefined && b.isSelf !== null) {
        if (typeof b.isSelf !== 'boolean') return { code: 'SELF_FLAG' };
        if (b.isSelf && kind !== 'person') return { code: 'SELF_KIND' };
        if (b.isSelf) out.isSelf = true;
    }
    return { fields: out };
}

// El TIPO de un RFC (2026-12-22): «Mi negocio», «Empresa donde trabajo» (con Nómina o Consultoría) u «Otro». Va aparte de readEntity porque también se puede cambiar en un RFC que ya existe.
// → { fields: { scope?, workRel? } } (vacío si el cuerpo no trae nada de esto) o { code }
function readEntityScope(input) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (b.scope === undefined && b.workRel === undefined) return { fields: out };
    if (b.scope !== undefined) { if (typeof b.scope !== 'string' || !(b.scope === '' || RFC_SCOPES.includes(b.scope))) return { code: 'RFC_SCOPE' }; out.scope = b.scope; }
    if (b.workRel !== undefined) { if (typeof b.workRel !== 'string' || !(b.workRel === '' || WORK_RELS.includes(b.workRel))) return { code: 'WORK_REL' }; out.workRel = b.workRel; }
    if (out.scope === 'work' && !out.workRel) return { code: 'WORK_REL' };            // una empresa donde trabaja necesita decir cómo: Nómina o Consultoría
    if (out.scope !== undefined && out.scope !== 'work') { if (out.workRel) return { code: 'WORK_REL' }; out.workRel = ''; } // Nómina o Consultoría solo van con «Empresa donde trabajo»
    if (out.scope === undefined && out.workRel !== undefined) return { code: 'RFC_SCOPE' };
    return { fields: out };
}

// ---- un gasto ----
// partial = en una edición solo se revisa lo que venía. today = «hoy» en la zona de la persona. → { fields } o { code }
function readExpense(input, { partial = false, today } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    const need = (key) => !partial || b[key] !== undefined;
    if (!partial) { if (typeof b.uid !== 'string' || !ef.UID_RE.test(b.uid)) return { code: 'UID' }; out.uid = b.uid; }
    if (need('entityId')) { const id = Number(b.entityId); if (!Number.isInteger(id) || id < 1 || id > 1e12) return { code: 'ENTITY' }; out.entityId = id; }
    if (need('merchant')) {
        if (typeof b.merchant !== 'string') return { code: 'MERCHANT' };
        const merchant = oneLine(b.merchant);
        if (!merchant || chars(merchant) > MERCHANT_MAX || ef.looksLikeCardNumber(merchant)) return { code: 'MERCHANT' };
        out.merchant = merchant;
    }
    if (b.folio !== undefined && b.folio !== null) {
        const raw = asText(b.folio); const folio = oneLine(raw);
        if (typeof b.folio !== 'string' && typeof b.folio !== 'number') return { code: 'FOLIO' };
        if (chars(folio) > FOLIO_MAX || (folio && !/^[\p{L}\p{N} #._/-]+$/u.test(folio))) return { code: 'FOLIO' };
        out.folio = folio;
    } else if (!partial || b.folio === null) out.folio = '';
    if (need('amount')) { const cents = ef.parseAmount(b.amount); if (cents === null) return { code: 'AMOUNT' }; out.amountCents = cents; }
    if (need('category')) { if (typeof b.category !== 'string' || !CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; out.category = b.category; }
    if (need('payMethod')) { if (typeof b.payMethod !== 'string' || !PAY_METHODS.includes(b.payMethod)) return { code: 'PAY' }; out.payMethod = b.payMethod; }
    // pieza 2: «es viático» (gasto de trabajo) y los ÚLTIMOS 4 dígitos de la tarjeta (solo eso; jamás el número completo). Solo sirven para que las reglas elijan la razón social.
    if (b.viatic !== undefined) { if (typeof b.viatic !== 'boolean') return { code: 'VIATIC' }; out.viatic = b.viatic; } else if (!partial) out.viatic = false;
    if (b.cardLast4 !== undefined && b.cardLast4 !== null) { const card = readCardLast4(b.cardLast4); if (card.code) return { code: card.code }; out.cardLast4 = card.value; } else if (!partial) out.cardLast4 = '';
    // PROYECTOS Y VIAJES: ámbito, proyecto, viaje y cómo se lo paga la empresa. Sin ellos el gasto es «Personal», sin proyecto ni viaje y «Es mío» (los gastos de antes quedan así). La coherencia entre todo esto la revisa la base (endInvoicesProjDb.js).
    if (b.scope !== undefined) { if (typeof b.scope !== 'string' || !SCOPES.includes(b.scope)) return { code: 'SCOPE' }; out.scope = b.scope; } else if (!partial) out.scope = 'personal';
    for (const [key, code] of [['projectId', 'PROJECT'], ['tripId', 'TRIP']]) {
        if (b[key] === undefined) { if (!partial) out[key] = null; continue; }
        if (b[key] === null) { out[key] = null; continue; }
        const n = Number(b[key]);
        if (typeof b[key] === 'boolean' || typeof b[key] === 'object' || !Number.isInteger(n) || n < 1 || n > 1e12) return { code };
        out[key] = n;
    }
    if (b.payKind !== undefined) { if (typeof b.payKind !== 'string' || !PAY_KINDS.includes(b.payKind)) return { code: 'PAY_KIND' }; out.payKind = b.payKind; }
    if (need('purchasedOn')) { if (typeof b.purchasedOn !== 'string' || !purchaseInRange(b.purchasedOn, today)) return { code: 'DATE' }; out.purchasedOn = b.purchasedOn; }
    // GASTO RÁPIDO (2026-12-22): «complete: true» = la persona ya revisó lo que se puso solo y quita la marca «Por completar» (solo al editar; no se puede volver a marcar)
    if (b.complete !== undefined) { if (!partial || b.complete !== true) return { code: 'COMPLETE' }; out.complete = true; }
    if (b.deadlineOn !== undefined && b.deadlineOn !== null && b.deadlineOn !== '') {
        if (typeof b.deadlineOn !== 'string' || !ec.isValidDate(b.deadlineOn)) return { code: 'DEADLINE' };
        out.deadlineOn = b.deadlineOn;
    }
    if (b.note !== undefined) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        const note = oneLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
        if (ef.looksLikeCardNumber(b.note)) return { code: 'CARD_NUMBER' };
        out.note = note;
    } else if (!partial) out.note = '';
    return { fields: out };
}
// GASTO RÁPIDO (2026-12-22): solo el total y el lugar son obligatorios. La fecha (hoy), la razón social, la categoría y la forma de pago se ponen solas en el servidor (endInvoicesDb.js quickPlan) y el gasto
// queda con la marca «Por completar». Si la persona manda razón social, categoría o forma de pago, se respetan. → { fields } o { code }
function readQuick(input, { today } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (typeof b.uid !== 'string' || !ef.UID_RE.test(b.uid)) return { code: 'UID' };
    out.uid = b.uid;
    if (typeof b.merchant !== 'string') return { code: 'MERCHANT' };
    const merchant = oneLine(b.merchant);
    if (!merchant || chars(merchant) > MERCHANT_MAX || ef.looksLikeCardNumber(merchant)) return { code: 'MERCHANT' };
    out.merchant = merchant;
    const cents = ef.parseAmount(b.amount);
    if (cents === null) return { code: 'AMOUNT' };
    out.amountCents = cents;
    if (b.purchasedOn !== undefined && b.purchasedOn !== null && b.purchasedOn !== '') { if (typeof b.purchasedOn !== 'string' || !purchaseInRange(b.purchasedOn, today)) return { code: 'DATE' }; out.purchasedOn = b.purchasedOn; }
    if (b.entityId !== undefined && b.entityId !== null) { const id = Number(b.entityId); if (typeof b.entityId === 'boolean' || typeof b.entityId === 'object' || !Number.isInteger(id) || id < 1 || id > 1e12) return { code: 'ENTITY' }; out.entityId = id; }
    if (b.category !== undefined && b.category !== null) { if (typeof b.category !== 'string' || !CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; out.category = b.category; }
    if (b.payMethod !== undefined && b.payMethod !== null) { if (typeof b.payMethod !== 'string' || !PAY_METHODS.includes(b.payMethod)) return { code: 'PAY' }; out.payMethod = b.payMethod; }
    return { fields: out };
}
// La fecha límite sola se revisa contra la compra (que puede venir o quedarse la de antes)
const deadlineOk = (deadline, purchasedOn) => ec.isValidDate(deadline) && deadline >= purchasedOn && deadline <= ec.addDays(purchasedOn, DEADLINE_MAX_DAYS);

// ---------------------------------------------------------------------------
// PIEZA 2 · reglas, plazos y avisos (todo puro: sin base de datos). El servidor vuelve a revisar todo; la pantalla solo ayuda.
// ---------------------------------------------------------------------------
const isNoLimit = (deadline) => deadline === NO_LIMIT_DATE;
// Los últimos 4 dígitos de una tarjeta: EXACTAMENTE 4 números. Si parece un número de tarjeta completo (13 o más dígitos) es CARD_NUMBER; cualquier otra cosa, CARD_LAST4. Vacío = sin tarjeta.
function readCardLast4(raw) {
    if (raw === null || raw === undefined || raw === '') return { value: '' };
    if (typeof raw !== 'string' && typeof raw !== 'number') return { code: 'CARD_LAST4' };
    const text = String(raw).trim();
    if (!text) return { value: '' };
    if (ef.looksLikeCardNumber(text)) return { code: 'CARD_NUMBER' };
    return /^\d{4}$/.test(text) ? { value: text } : { code: 'CARD_LAST4' };
}
const cardOf = (payMethod, last4) => (CARD_PAY.includes(payMethod) ? (last4 || '') : '');
// Una regla de razón social. create: kind + su llave (tarjeta o categoría) + razón social; partial (editar): solo razón social, apodo de la tarjeta y encendida/apagada (la llave NO cambia: se borra y se crea otra). → { fields } o { code }
function readRule(input, { partial = false, existing = null } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial) {
        if (typeof b.kind !== 'string' || !RULE_KINDS.includes(b.kind)) return { code: 'RULE_KIND' };
        out.kind = b.kind;
        if (b.kind === 'card') { const card = readCardLast4(b.cardLast4); if (card.code) return { code: card.code }; if (!card.value) return { code: 'CARD_LAST4' }; out.cardLast4 = card.value; } else out.cardLast4 = '';
        if (b.kind === 'category') { if (typeof b.category !== 'string' || !CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; out.category = b.category; } else out.category = '';
    } else if (existing) {
        if (b.kind !== undefined && b.kind !== existing.kind) return { code: 'RULE_LOCKED' };
        if (b.cardLast4 !== undefined && String(b.cardLast4) !== existing.cardLast4) return { code: 'RULE_LOCKED' };
        if (b.category !== undefined && b.category !== existing.category) return { code: 'RULE_LOCKED' };
    }
    if (!partial || b.entityId !== undefined) { const id = Number(b.entityId); if (!Number.isInteger(id) || id < 1 || id > 1e12) return { code: 'ENTITY' }; out.entityId = id; }
    if (b.cardAlias !== undefined) { const alias = typeof b.cardAlias === 'string' ? oneLine(b.cardAlias) : null; if (alias === null || chars(alias) > CARD_ALIAS_MAX || ef.looksLikeCardNumber(alias)) return { code: 'ALIAS' }; out.cardAlias = alias; } else if (!partial) out.cardAlias = '';
    if (b.enabled !== undefined) { if (typeof b.enabled !== 'boolean') return { code: 'ENABLED' }; out.enabled = b.enabled; }
    return { fields: out };
}
// Un plazo: por comercio o por categoría + «solo en el mes» / «N días» / «sin límite». Editar solo cambia el modo y los días (la llave se borra y se crea otra).
function readWindow(input, { partial = false, existing = null } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial) {
        if (typeof b.scope !== 'string' || !WINDOW_SCOPES.includes(b.scope)) return { code: 'WINDOW_SCOPE' };
        out.scope = b.scope;
        if (b.scope === 'merchant') {
            if (typeof b.merchant !== 'string') return { code: 'MERCHANT' };
            const merchant = oneLine(b.merchant);
            if (!merchant || chars(merchant) > MERCHANT_MAX || ef.looksLikeCardNumber(merchant) || !merchantKey(merchant)) return { code: 'MERCHANT' };
            out.merchant = merchant; out.category = '';
        } else { if (typeof b.category !== 'string' || !CATEGORIES.includes(b.category)) return { code: 'CATEGORY' }; out.category = b.category; out.merchant = ''; }
    } else if (existing) {
        if (b.scope !== undefined && b.scope !== existing.scope) return { code: 'RULE_LOCKED' };
        if (b.merchant !== undefined && merchantKey(b.merchant) !== merchantKey(existing.merchant)) return { code: 'RULE_LOCKED' };
        if (b.category !== undefined && b.category !== existing.category) return { code: 'RULE_LOCKED' };
    }
    if (!partial || b.mode !== undefined) {
        if (typeof b.mode !== 'string' || !WINDOW_MODES.includes(b.mode)) return { code: 'WINDOW_MODE' };
        out.mode = b.mode;
        if (b.mode === 'days') { const n = b.days; if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > DEADLINE_MAX_DAYS) return { code: 'WINDOW_DAYS' }; out.days = n; } else out.days = 0;
    } else if (b.days !== undefined) return { code: 'WINDOW_MODE' };
    return { fields: out };
}
// La fecha límite que sale de un plazo (sin plazo: el fin del mes de la compra, como en la pieza 1)
function windowDeadline(purchasedOn, win) {
    if (!win || win.mode === 'month') return endOfMonth(purchasedOn);
    if (win.mode === 'none') return NO_LIMIT_DATE;
    return ec.addDays(purchasedOn, Math.min(DEADLINE_MAX_DAYS, Math.max(1, win.days)));
}
// De los plazos de la persona, el que le toca a un gasto: el del COMERCIO gana al de la CATEGORÍA. → { window, via } (via: 'merchant' | 'category' | 'default')
function pickWindow(windows, { merchant, category }) {
    const key = merchantKey(merchant);
    const byMerchant = key ? windows.find((w) => w.scope === 'merchant' && merchantKey(w.merchant) === key) : null;
    if (byMerchant) return { window: byMerchant, via: 'merchant' };
    const byCategory = windows.find((w) => w.scope === 'category' && w.category === category);
    return byCategory ? { window: byCategory, via: 'category' } : { window: null, via: 'default' };
}
// De las reglas ENCENDIDAS de la persona, la que le toca a un gasto. Prioridad fija: viático > tarjeta > categoría > razón social predeterminada. → { entityId, via, rule } o null
function pickRule(rules, defaultEntityId, { viatic, cardLast4, category }) {
    const on = rules.filter((r) => r.enabled);
    if (viatic) { const r = on.find((x) => x.kind === 'viatic'); if (r) return { entityId: r.entityId, via: 'viatic', rule: r }; }
    if (cardLast4) { const r = on.find((x) => x.kind === 'card' && x.cardLast4 === cardLast4); if (r) return { entityId: r.entityId, via: 'card', rule: r }; }
    if (category) { const r = on.find((x) => x.kind === 'category' && x.category === category); if (r) return { entityId: r.entityId, via: 'category', rule: r }; }
    return defaultEntityId ? { entityId: defaultEntityId, via: 'default', rule: null } : null;
}
// El aviso que toca a un gasto (uno solo por gasto, salvo «posible duplicado», que se calcula aparte). null = ninguno.
function alertKind(status, deadline, purchasedOn, today) {
    if (status === 'problem') return 'problem';
    if (status !== 'to_request' && status !== 'requested') return null;
    if (deadline && !isNoLimit(deadline)) {
        const d = daysBetween(today, deadline);
        if (d < 0) return 'overdue';
        if (d === 0) return 'due0';
        if (d === 1) return 'due1';
        if (d <= 3) return 'due3';
    }
    if (status === 'to_request' && daysBetween(purchasedOn, today) >= REMIND_AFTER_DAYS) return 'to_request';
    return null;
}
// Preferencias de los avisos: cuáles apagar, las horas tranquilas (hora local de la persona) y la razón social predeterminada. → { fields } o { code }
function readPrefs(input) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (b.muted !== undefined) {
        if (!Array.isArray(b.muted) || b.muted.length > ALERT_KINDS.length || b.muted.some((k) => typeof k !== 'string' || !ALERT_KINDS.includes(k))) return { code: 'MUTED' };
        out.muted = Array.from(new Set(b.muted));
    }
    if (b.quietOn !== undefined) { if (typeof b.quietOn !== 'boolean') return { code: 'QUIET' }; out.quietOn = b.quietOn; }
    for (const key of ['quietFrom', 'quietTo']) if (b[key] !== undefined) { const n = b[key]; if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 23) return { code: 'QUIET' }; out[key] = n; }
    if (out.quietFrom !== undefined && out.quietTo !== undefined && out.quietFrom === out.quietTo) return { code: 'QUIET' };
    if (b.defaultEntityId !== undefined) {
        if (b.defaultEntityId === null) out.defaultEntityId = null;
        else { const id = Number(b.defaultEntityId); if (!Number.isInteger(id) || id < 1 || id > 1e12) return { code: 'ENTITY' }; out.defaultEntityId = id; }
    }
    return { fields: out };
}
// ¿Esta hora local (0-23) cae dentro de las horas tranquilas? (de «desde» hasta «hasta», puede cruzar la medianoche)
const inQuietHours = (prefs, hour) => !!prefs.quietOn && (prefs.quietFrom < prefs.quietTo ? hour >= prefs.quietFrom && hour < prefs.quietTo : hour >= prefs.quietFrom || hour < prefs.quietTo);

// ---------------------------------------------------------------------------
// LECTOR SEGURO DE XML. No es un lector general: solo sirve para leer una factura. Rechaza todo lo que pueda dar problemas (DTD, entidades, procesamiento raro), no abre archivos ni la red, y corta por tamaño, profundidad y número de elementos.
// ---------------------------------------------------------------------------
const NAME_START = /[A-Za-z_]/; const NAME_CHAR = /[A-Za-z0-9_.:-]/;
const PREDEFINED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
// Un texto con referencias: solo las cinco de siempre y las numéricas; cualquier otra («&entidad;») es un rechazo
function decodeRefs(text) {
    let out = ''; let i = 0;
    while (i < text.length) {
        const amp = text.indexOf('&', i);
        if (amp < 0) { out += text.slice(i); break; }
        out += text.slice(i, amp);
        const semi = text.indexOf(';', amp);
        if (semi < 0 || semi - amp > 12) return null;
        const ref = text.slice(amp + 1, semi);
        if (PREDEFINED[ref] !== undefined) out += PREDEFINED[ref];
        else {
            const m = /^#(?:(\d{1,7})|x([0-9A-Fa-f]{1,6}))$/.exec(ref);
            if (!m) return null;
            const cp = m[1] ? Number(m[1]) : parseInt(m[2], 16);
            if (!(cp > 0 && cp <= 0x10FFFF) || (cp >= 0xD800 && cp <= 0xDFFF)) return null;
            out += String.fromCodePoint(cp);
        }
        i = semi + 1;
    }
    return out;
}
function parseXml(text) {
    if (/<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)/i.test(text)) return { code: 'XML_DTD' };
    const n = text.length; let i = 0; let count = 0; let root = null;
    const stack = []; // elementos abiertos
    const scopes = [{ xml: 'http://www.w3.org/XML/1998/namespace' }]; // prefijo → URI; '' es el predeterminado
    const bad = { code: 'XML_BAD' };
    const skipWs = () => { while (i < n && /\s/.test(text[i])) i += 1; };
    const readName = () => { const start = i; if (i >= n || !NAME_START.test(text[i])) return ''; i += 1; while (i < n && NAME_CHAR.test(text[i])) i += 1; return text.slice(start, i); };
    while (i < n) {
        const lt = text.indexOf('<', i);
        const chunk = lt < 0 ? text.slice(i) : text.slice(i, lt);
        if (chunk) {
            if (!stack.length) { if (chunk.trim()) return bad; } else if (chunk.includes('&') && decodeRefs(chunk) === null) return { code: 'XML_ENTITY' };
        }
        if (lt < 0) break;
        i = lt;
        if (text.startsWith('<!--', i)) { const end = text.indexOf('-->', i + 4); if (end < 0) return bad; i = end + 3; continue; }
        if (text.startsWith('<![CDATA[', i)) { if (!stack.length) return bad; const end = text.indexOf(']]>', i + 9); if (end < 0) return bad; i = end + 3; continue; }
        if (text.startsWith('<?', i)) { const end = text.indexOf('?>', i + 2); if (end < 0) return bad; i = end + 2; continue; }
        if (text.startsWith('<!', i)) return bad;
        if (text.startsWith('</', i)) {
            i += 2; const name = readName(); skipWs();
            if (!name || text[i] !== '>' || !stack.length || stack[stack.length - 1].qname !== name) return bad;
            i += 1; stack.pop(); scopes.pop();
            continue;
        }
        i += 1;
        const qname = readName();
        if (!qname) return bad;
        const attrs = {}; let attrCount = 0; let selfClose = false;
        for (;;) {
            const before = i; skipWs();
            if (text[i] === '>') { i += 1; break; }
            if (text.startsWith('/>', i)) { i += 2; selfClose = true; break; }
            if (i === before) return bad; // los atributos van separados por espacio
            const an = readName();
            if (!an) return bad;
            skipWs();
            if (text[i] !== '=') return bad;
            i += 1; skipWs();
            const quote = text[i];
            if (quote !== '"' && quote !== "'") return bad;
            const end = text.indexOf(quote, i + 1);
            if (end < 0) return bad;
            const rawValue = text.slice(i + 1, end);
            if (rawValue.includes('<')) return bad;
            const value = decodeRefs(rawValue);
            if (value === null) return { code: 'XML_ENTITY' };
            if (Object.prototype.hasOwnProperty.call(attrs, an)) return bad;
            attrCount += 1;
            if (attrCount > XML_MAX_ATTRS) return { code: 'XML_LIMIT' };
            attrs[an] = value; i = end + 1;
        }
        count += 1;
        if (count > XML_MAX_ELEMENTS || stack.length >= XML_MAX_DEPTH) return { code: 'XML_LIMIT' };
        const scope = { ...scopes[scopes.length - 1] };
        for (const [k, v] of Object.entries(attrs)) { if (k === 'xmlns') scope[''] = v; else if (k.startsWith('xmlns:')) scope[k.slice(6)] = v; }
        const colon = qname.indexOf(':');
        const prefix = colon < 0 ? '' : qname.slice(0, colon); const local = colon < 0 ? qname : qname.slice(colon + 1);
        if (colon === 0 || local.includes(':')) return bad;
        const el = { qname, local, ns: scope[prefix] || '', attrs, children: [] };
        if (stack.length) stack[stack.length - 1].el.children.push(el);
        else { if (root) return bad; root = el; }
        if (!selfClose) { stack.push({ qname, el }); scopes.push(scope); }
    }
    if (stack.length || !root) return bad;
    return { root };
}
const child = (el, ns, local) => (el ? el.children.find((c) => c.ns === ns && c.local === local) || null : null);
const UUID_RE = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/;
// Lo que importa de una factura (CFDI) — o { code } si no es un XML de factura legible. No valida firmas ni consulta al SAT.
function readCfdi(buf) {
    if (!Buffer.isBuffer(buf) || !buf.length) return { code: 'XML_EMPTY' };
    if (buf.length > XML_MAX_BYTES) return { code: 'XML_TOO_BIG' };
    if (buf.includes(0)) return { code: 'XML_BAD' };
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return { code: 'XML_BAD' }; }
    text = text.replace(/^\uFEFF/, '');
    const parsed = parseXml(text);
    if (parsed.code) return parsed;
    const root = parsed.root;
    if (root.local !== 'Comprobante' || (root.ns !== NS_CFDI4 && root.ns !== NS_CFDI3)) return { code: 'XML_NOT_CFDI' };
    const ns = root.ns;
    const issuer = child(root, ns, 'Emisor'); const receiver = child(root, ns, 'Receptor');
    if (!issuer || !receiver) return { code: 'XML_NOT_CFDI' };
    const stamp = child(child(root, ns, 'Complemento'), NS_TFD, 'TimbreFiscalDigital');
    const uuidRaw = stamp ? String(stamp.attrs.UUID || '').trim().toUpperCase() : '';
    const totalText = String(root.attrs.Total || '').trim();
    const total = /^\d{1,12}(\.\d{1,6})?$/.test(totalText) ? Math.round(parseFloat(totalText) * 100) : null;
    const a = root.attrs;
    return {
        cfdi: {
            version: String(a.Version || ''), ns, date: String(a.Fecha || '').slice(0, 25), totalCents: total, currency: String(a.Moneda || '').toUpperCase(), type: String(a.TipoDeComprobante || '').toUpperCase(), payForm: String(a.FormaPago || ''),
            issuerRfc: String(issuer.attrs.Rfc || '').toUpperCase().slice(0, 13), issuerName: oneLine(issuer.attrs.Nombre || '').slice(0, NAME_MAX),
            receiverRfc: String(receiver.attrs.Rfc || '').toUpperCase().slice(0, 13), receiverName: oneLine(receiver.attrs.Nombre || '').slice(0, NAME_MAX),
            receiverZip: String(receiver.attrs.DomicilioFiscalReceptor || '').trim(), receiverRegime: String(receiver.attrs.RegimenFiscalReceptor || '').trim(), use: String(receiver.attrs.UsoCFDI || '').toUpperCase().slice(0, 4),
            uuid: UUID_RE.test(uuidRaw) ? uuidRaw : '',
        },
    };
}
// ¿La factura corresponde a lo que la persona capturó? Devuelve las RAZONES exactas (llaves fijas) por las que NO; vacío = coincide. La pantalla escribe cada razón en su idioma.
function checkCfdi(cfdi, entity, expense) {
    const problems = [];
    if (cfdi.version !== '4.0' || cfdi.ns !== NS_CFDI4) problems.push('VERSION');
    if (!cfdi.uuid) problems.push('NO_STAMP');
    if (cfdi.type !== 'I') problems.push('TYPE');
    if (cfdi.receiverRfc !== entity.rfc) problems.push('RECEIVER_RFC');
    if (cfdi.receiverZip !== entity.zip) problems.push('RECEIVER_ZIP');
    if (cfdi.receiverRegime !== entity.regime) problems.push('RECEIVER_REGIME');
    if (cfdi.totalCents === null || Math.abs(cfdi.totalCents - expense.amountCents) > 1) problems.push('TOTAL');
    if (cfdi.currency !== 'MXN') problems.push('CURRENCY');
    return problems;
}
// El PDF (opcional): solo se revisa que empiece como un PDF y no pase del tope; no se abre ni se interpreta
function checkPdf(buf) {
    if (!Buffer.isBuffer(buf) || !buf.length) return 'PDF_BAD';
    if (buf.length > PDF_MAX_BYTES) return 'PDF_TOO_BIG';
    return buf.subarray(0, 5).toString('latin1') === '%PDF-' ? '' : 'PDF_BAD';
}
// Un archivo que llega en el cuerpo JSON: el XML como texto y el PDF en base64 (con o sin el prefijo «data:application/pdf;base64,»). → Buffer o null
function xmlFromText(raw) { return typeof raw === 'string' && raw.length <= XML_MAX_BYTES ? Buffer.from(raw, 'utf8') : null; }
// El PDF que llega en el cuerpo JSON (base64, con o sin el prefijo «data:application/pdf;base64,»): → { buf } o { code } (PDF_BAD si no es un PDF, PDF_TOO_BIG si pasa de 3 MB)
function readPdf(raw) {
    if (typeof raw !== 'string') return { code: 'PDF_BAD' };
    const body = raw.replace(/^data:application\/pdf;base64,/i, '');
    if (!body) return { code: 'PDF_BAD' };
    if (body.length > PDF_B64_MAX) return { code: 'PDF_TOO_BIG' };
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return { code: 'PDF_BAD' };
    const buf = Buffer.from(body, 'base64');
    const code = checkPdf(buf);
    return code ? { code } : { buf };
}

// ---------------------------------------------------------------------------
// DOCUMENTOS DE CADA GASTO (2026-12-22): ticket de compra, ticket de pago, factura (PDF), XML y hasta 8 fotos. Aquí solo van las reglas PURAS (qué tipos hay, cuánto pesan, de qué tipo es un archivo por su CONTENIDO);
// la tabla y sus consultas viven en endInvoicesDocsDb.js y las rutas en endInvoicesDocsRoutes.js. Todo archivo subido es un dato NO confiable: jamás se ejecuta ni se interpreta.
// ---------------------------------------------------------------------------
const DOC_KINDS = ['ticket_buy', 'ticket_pay', 'pdf', 'xml', 'photo'];
const DOC_UPLOAD_KINDS = ['ticket_buy', 'ticket_pay', 'pdf', 'photo']; // el XML NO entra por aquí: solo por su revisión (PUT …/invoice)
const DOC_PHOTO_MAX = 8;                                    // fotos por gasto
const DOC_IMG_MAX_BYTES = 4 * 1024 * 1024;                  // una foto o un ticket en imagen (ya reducida en el teléfono; el servidor igual lo revisa)
const DOC_BODY_MAX_BYTES = DOC_IMG_MAX_BYTES + 64 * 1024;
const DOC_MIMES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', xml: 'application/xml' };
// El tipo REAL de un archivo por sus primeros bytes (nunca por su nombre ni por el tipo que dice el navegador): JPEG, PNG, WebP o PDF. Cualquier otra cosa (texto, ejecutable, SVG, HTML, HEIC) → ''.
function sniffDoc(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return '';
    if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return DOC_MIMES.jpg;
    if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) && buf.subarray(12, 16).toString('latin1') === 'IHDR') return DOC_MIMES.png;
    if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return DOC_MIMES.webp;
    if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return DOC_MIMES.pdf;
    return '';
}
// ¿Sirve este archivo para este espacio? → { mime } o { code }: DOC_KIND (espacio que no existe o que no se sube así), DOC_BAD (vacío o no es un archivo válido), DOC_TYPE (válido, pero no es de lo que va aquí), DOC_TOO_BIG
function checkDoc(kind, buf) {
    if (!DOC_UPLOAD_KINDS.includes(kind)) return { code: 'DOC_KIND' };
    if (!Buffer.isBuffer(buf) || !buf.length) return { code: 'DOC_BAD' };
    const mime = sniffDoc(buf);
    if (!mime) return { code: 'DOC_BAD' };
    const isPdf = mime === DOC_MIMES.pdf;
    if (kind === 'pdf' && !isPdf) return { code: 'DOC_TYPE' };
    if (kind === 'photo' && isPdf) return { code: 'DOC_TYPE' };
    if (buf.length > (isPdf ? PDF_MAX_BYTES : DOC_IMG_MAX_BYTES)) return { code: 'DOC_TOO_BIG' };
    return { mime };
}
// Lo que se usa como «dato asociado» al cifrar un archivo: el tipo y el NÚMERO (así una foto no se puede pasar por otra). El XML y el PDF son siempre el número 1 y conservan su valor de siempre (los archivos de antes se abren sin tocarlos).
const fileAad = (kind, number) => ((kind === 'xml' || kind === 'pdf') && Number(number) === 1 ? kind : `${kind}#${Number(number)}`);
// el nombre de un archivo al descargarlo: lo pone el SERVIDOR (tipo + número + extensión del tipo real), jamás el nombre que traía la persona
const docExt = (mime) => (mime === DOC_MIMES.jpg ? 'jpg' : mime === DOC_MIMES.png ? 'png' : mime === DOC_MIMES.webp ? 'webp' : mime === DOC_MIMES.pdf ? 'pdf' : 'xml');
const DOC_NAMES = {
    es: { ticket_buy: 'ticket-compra', ticket_pay: 'ticket-pago', pdf: 'factura', xml: 'factura', photo: 'foto' },
    en: { ticket_buy: 'purchase-receipt', ticket_pay: 'payment-receipt', pdf: 'invoice', xml: 'invoice', photo: 'photo' },
};
const docFileName = (kind, number, mime, lang) => `${(DOC_NAMES[lang === 'en' ? 'en' : 'es'][kind] || 'doc')}${kind === 'photo' ? `-${number}` : ''}.${docExt(mime)}`;

// ---------------------------------------------------------------------------
// Descargas: CSV para Excel (las celdas que empiezan con = + - @ van protegidas contra fórmulas) y ZIP (sin librerías: método «deflate» o «store»)
// ---------------------------------------------------------------------------
const CSV_HEADERS = {
    es: ['Fecha de compra', 'Comercio', 'Folio', 'Razón social', 'RFC', 'Importe', 'Categoría', 'Forma de pago', 'Estado', 'Fecha límite', 'Pedida el', 'Facturada el', 'UUID de la factura', 'Nota', 'Ámbito', 'Proyecto', 'Viaje', 'Cómo te lo pagan', 'Reembolso', 'Documentos'],
    en: ['Purchase date', 'Merchant', 'Folio', 'Legal entity', 'RFC', 'Amount', 'Category', 'Payment method', 'Status', 'Deadline', 'Requested on', 'Invoiced on', 'Invoice UUID', 'Note', 'Scope', 'Project', 'Trip', 'How it is paid', 'Reimbursement', 'Documents'],
};
const CSV_WORDS = {
    es: { to_request: 'Falta pedirla', requested: 'Pedida', invoiced: 'Facturada', problem: 'Con problema', no_invoice: 'Sin factura', overdue: 'Vencida',
        food: 'Comida', transport: 'Transporte', fuel: 'Gasolina', health: 'Salud', education: 'Educación', home: 'Casa', services: 'Servicios', clothes: 'Ropa', fun: 'Diversión', work: 'Trabajo', other: 'Otros',
        cash: 'Efectivo', debit: 'Tarjeta de débito', credit: 'Tarjeta de crédito', transfer: 'Transferencia',
        personal: 'Personal', business: 'Mi negocio', company: 'Empresa', own: 'Es mío', reimburse: 'Reembolso', viatic: 'Viático', pending: 'Por reembolsar', sent: 'Enviado a la empresa', paid: 'Reembolsado', doc_buy: 'Compra', doc_pay: 'Pago', doc_pdf: 'Factura', doc_xml: 'XML', doc_photo_one: '1 foto', doc_photos: '{n} fotos' },
    en: { to_request: 'Not requested yet', requested: 'Requested', invoiced: 'Invoiced', problem: 'Has a problem', no_invoice: 'No invoice', overdue: 'Overdue',
        food: 'Food', transport: 'Transport', fuel: 'Fuel', health: 'Health', education: 'Education', home: 'Home', services: 'Services', clothes: 'Clothes', fun: 'Fun', work: 'Work', other: 'Other',
        cash: 'Cash', debit: 'Debit card', credit: 'Credit card', transfer: 'Transfer',
        personal: 'Personal', business: 'My business', company: 'Company', own: 'Mine', reimburse: 'Reimbursement', viatic: 'Per diem', pending: 'To be reimbursed', sent: 'Sent to the company', paid: 'Reimbursed', doc_buy: 'Purchase', doc_pay: 'Payment', doc_pdf: 'Invoice', doc_xml: 'XML', doc_photo_one: '1 photo', doc_photos: '{n} photos' },
};
// los documentos de un gasto, en palabras («Compra · Pago · Factura · XML · 3 fotos»); vacío si no tiene ninguno
const docsText = (e, w) => [e.hasTicketBuy && w.doc_buy, e.hasTicketPay && w.doc_pay, e.hasPdf && w.doc_pdf, e.hasXml && w.doc_xml, e.photos > 0 && (e.photos === 1 ? w.doc_photo_one : w.doc_photos.replace('{n}', e.photos))].filter(Boolean).join(' · ');
function buildCsv(expenses, entitiesById, lang, today) {
    const L = lang === 'en' ? 'en' : 'es'; const w = CSV_WORDS[L];
    const lines = [CSV_HEADERS[L].map(ef.csvCell).join(',')];
    for (const e of expenses) {
        const ent = entitiesById[e.entityId] || { name: '', rfc: '' };
        const st = effectiveStatus(e.status, e.deadlineOn, today);
        lines.push([e.purchasedOn, e.merchant, e.folio, ent.name, ent.rfc, ef.centsText(e.amountCents), w[e.category] || e.category, w[e.payMethod] || w.other || e.payMethod, w[st] || st, isNoLimit(e.deadlineOn) ? '' : e.deadlineOn, (e.requestedAt || '').slice(0, 10), (e.invoicedAt || '').slice(0, 10), e.uuid, e.note,
            w[e.scope || 'personal'] || '', e.projectName || '', e.tripName || '', e.payKind && e.payKind !== 'own' ? w[e.payKind] : (e.viatic ? w.viatic : (e.scope === 'company' ? w.own : '')), e.payKind === 'reimburse' ? (w[e.reimbStatus] || '') : '', docsText(e, w)].map(ef.csvCell).join(','));
    }
    return `\uFEFF${lines.join('\r\n')}\r\n`;
}
let crcTable = null;
function crc32(buf) {
    if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}
const zipSeg = (seg) => String(seg || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '').slice(0, 80);
// un nombre dentro del .zip puede llevar carpetas («facturas/2026-12-12_5.xml»): cada tramo se limpia por separado (sin «..», sin letras raras)
const zipName = (name) => String(name || 'archivo').split('/').map(zipSeg).filter(Boolean).join('/') || 'archivo';
// Un .zip que se arma de a un archivo (así una descarga grande NO tiene que tener todo en memoria a la vez). `add` devuelve los trozos de ese archivo; `finish` devuelve el directorio central. Máximo 65 000 archivos (sin ZIP64).
const ZIP_MAX_ENTRIES = 65000;
function createZipWriter(nowMs = Date.now()) {
    const d = new Date(nowMs);
    const dosTime = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
    const dosDate = (Math.max(0, d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
    const central = []; const used = new Set(); let offset = 0; let count = 0;
    return {
        get count() { return count; },
        // store = true: sin comprimir (fotos y PDF ya vienen comprimidos: no se gasta tiempo intentándolo)
        add(rawName, rawData, { store = false } = {}) {
            if (count >= ZIP_MAX_ENTRIES) throw new Error('ZIP_TOO_MANY');
            let name = zipName(rawName); let n = 2;
            while (used.has(name)) { name = zipName(`${rawName}_${n}`); n += 1; }
            used.add(name);
            const nameBuf = Buffer.from(name, 'utf8'); const data = Buffer.isBuffer(rawData) ? rawData : Buffer.from(String(rawData || ''), 'utf8');
            const deflated = store ? null : zlib.deflateRawSync(data);
            const useDeflate = !!deflated && deflated.length < data.length; const body = useDeflate ? deflated : data; const method = useDeflate ? 8 : 0; const crc = crc32(data);
            const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(method, 8); local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12);
            local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
            const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(0x0800, 8); cd.writeUInt16LE(method, 10); cd.writeUInt16LE(dosTime, 12); cd.writeUInt16LE(dosDate, 14);
            cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(body.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nameBuf.length, 28); cd.writeUInt32LE(offset, 42);
            central.push(cd, nameBuf);
            offset += 30 + nameBuf.length + body.length; count += 1;
            return [local, nameBuf, body];
        },
        finish() {
            const cdBuf = Buffer.concat(central);
            const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
            return Buffer.concat([cdBuf, end]);
        },
    };
}
// files = [{ name, data: Buffer }] → Buffer del .zip
function buildZip(files, nowMs = Date.now()) {
    const z = createZipWriter(nowMs); const chunks = [];
    for (const f of files) chunks.push(...z.add(f.name, f.data));
    chunks.push(z.finish());
    return Buffer.concat(chunks);
}
// La ruta de un documento dentro del .zip: una CARPETA por gasto («gastos/2026-12-11_0842/ticket-compra.jpg», fotos en «fotos/foto-1.jpg»). Solo lleva la fecha y el número del gasto: nada de comercios ni de nombres.
function docZipPath(lang, expense, doc) {
    const L = lang === 'en' ? 'en' : 'es';
    const folder = `${L === 'en' ? 'expenses' : 'gastos'}/${expense.purchasedOn}_${String(expense.id).padStart(4, '0')}`;
    const file = docFileName(doc.kind, doc.number, doc.mime, L);
    return doc.kind === 'photo' ? `${folder}/${L === 'en' ? 'photos' : 'fotos'}/${file}` : `${folder}/${file}`;
}

module.exports = {
    MAX_ENTITIES_DEFAULT, MAX_ENTITIES_CEIL, MAX_MONTH_DEFAULT, MAX_MONTH_CEIL, MAX_EXPENSES_TOTAL, STORAGE_MAX_BYTES, XML_MAX_BYTES, PDF_MAX_BYTES, PDF_B64_MAX, NAME_MAX, ALIAS_MAX, EMAIL_MAX, MERCHANT_MAX, FOLIO_MAX, NOTE_MAX, YEARS_BACK,
    DEADLINE_MAX_DAYS, PAGE_SIZE_MAX, REGIMES, REGIMES_PERSON, REGIMES_COMPANY, USES, DEFAULT_USE, CATEGORIES, PAY_METHODS, STATUSES, FILTERS, ACTIONS, NS_CFDI4,
    SCOPES, RFC_SCOPES, WORK_RELS, PAY_KINDS, REIMB_STATES, MAX_PROJECTS, MAX_TRIPS_PER_PROJECT, PROJECTS_LIST_MAX, readEntityScope,
    MAX_RULES_DEFAULT, MAX_RULES_CEIL, CARD_ALIAS_MAX, REMIND_AFTER_DAYS, NO_LIMIT_DATE, SORTS, RULE_KINDS, RULE_VIA, WINDOW_SCOPES, WINDOW_MODES, ALERT_KINDS, ALERT_RANK, CARD_PAY,
    isNoLimit, readCardLast4, cardOf, readRule, readWindow, windowDeadline, pickWindow, pickRule, alertKind, readPrefs, inQuietHours,
    oneLine, chars, endOfMonth, daysBetween, todayIn, readTz, purchaseInRange, effectiveStatus, daysLeft, merchantKey, folioKey, parseRfc, regimesFor, readEntity, readExpense, readQuick, deadlineOk,
    parseXml, readCfdi, checkCfdi, checkPdf, xmlFromText, readPdf, buildCsv, buildZip, crc32, zipName, CSV_WORDS,
    createZipWriter, ZIP_MAX_ENTRIES, docZipPath, DOC_KINDS, DOC_UPLOAD_KINDS, DOC_PHOTO_MAX, DOC_IMG_MAX_BYTES, DOC_BODY_MAX_BYTES, DOC_MIMES, sniffDoc, checkDoc, fileAad, docExt, docFileName, docsText,
};
