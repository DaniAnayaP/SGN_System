'use strict';
// ---------------------------------------------------------------------------
// FACTURAS por correo · PIEZA 3: el TEXTO del correo «solicitud de factura al comercio» (es/en) y su recordatorio. Es una función pura: no toca la base ni la red.
//   · SGN manda el correo EN NOMBRE de la persona, y SOLO si ella lo autorizó (consentimiento por razón social, guardado en el servidor). El texto lo dice con todas sus letras.
//   · Lleva los datos de la razón social ELEGIDA (nombre, RFC, código postal, régimen y uso). Nunca lleva contraseñas, tarjetas ni datos de otras razones sociales.
//   · El ASUNTO no lleva montos ni nombres: solo una referencia corta al azar (con ella se reconocerá la respuesta cuando exista el buzón de recepción).
//   · Texto plano (sin HTML): lo que escribió la persona (comercio, folio, nombres) pasa por clean(): sin saltos de línea, sin < >, y si parece un enlace o un correo se cambia por «—» (así nadie usa a SGN para colar un anuncio).
//   · SGN no emite facturas ni es un PAC: se dice en el texto. Nada de «deducible» ni asesoría fiscal.
//   · [POR CONFIRMAR con abogado/contador] TODA la redacción de este archivo y del consentimiento (versión CONSENT_VERSION). Mientras MAIL_TEXTS_REVIEWED no sea «1» el servidor NO manda nada (endInvoicesMailDb.availability).
// ---------------------------------------------------------------------------
const CONSENT_VERSION = 'c1-por-confirmar'; // cámbiala cuando cambie la redacción del consentimiento: obliga a pedirlo de nuevo
const LANGS = ['es', 'en'];
const REMINDER_DAYS = [3, 7];

const MONTHS = {
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const URLISH = /(https?:|www\.|@|\/\/)/i;
function clean(value, max) {
    const s = String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
    return URLISH.test(s) ? '—' : s;
}
function dateText(date, lang) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!m) return '—';
    const month = MONTHS[lang][Number(m[2]) - 1];
    return lang === 'en' ? `${month} ${Number(m[3])}, ${m[1]}` : `${Number(m[3])} de ${month} de ${m[1]}`;
}
function moneyText(cents) {
    const n = Math.max(0, Math.round(Number(cents) || 0));
    const whole = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `$${whole}.${String(n % 100).padStart(2, '0')} MXN`;
}
const subjectOf = (lang, kind, ref) => {
    const base = lang === 'en' ? `Invoice request (CFDI) · ref. ${ref}` : `Solicitud de factura (CFDI) · ref. ${ref}`;
    return kind === 'request' ? base : `${lang === 'en' ? 'Reminder' : 'Recordatorio'} · ${base}`;
};

// data: { lang, kind: 'request'|'reminder3'|'reminder7', ref, sender, support, replyEmail, requestedOn, merchant, folio, purchasedOn, amountCents, entity: { name, rfc, zip, regime, cfdiUse } }
function build(data) {
    const lang = LANGS.includes(data.lang) ? data.lang : 'es';
    const kind = ['request', 'reminder3', 'reminder7'].includes(data.kind) ? data.kind : 'request';
    const sender = clean(data.sender, 60) || 'SGN';
    const e = data.entity || {};
    const name = clean(e.name, 150); const merchant = clean(data.merchant, 80); const folio = clean(data.folio, 40);
    const days = kind === 'reminder3' ? 3 : kind === 'reminder7' ? 7 : 0;
    const L = [];
    if (lang === 'en') {
        L.push('Hello,', '');
        if (days) L.push(`REMINDER: on ${dateText(data.requestedOn, 'en')} we asked you for the invoice below and we have not received it yet.`, '');
        L.push(`${sender} is writing to you on behalf of ${name}, who made a purchase at ${merchant} and asks for the invoice (CFDI) for it. ${sender} sends this message with that person’s express authorization. ${sender} does not issue invoices and is not an authorized certification provider (PAC): it only helps to request them.`, '');
        L.push('PURCHASE', `Merchant: ${merchant}`);
        if (folio) L.push(`Ticket or folio: ${folio}`);
        L.push(`Purchase date: ${dateText(data.purchasedOn, 'en')}`, `Total: ${moneyText(data.amountCents)}`, '');
        L.push('DATA FOR THE INVOICE', `Name or business name: ${name}`, `RFC: ${clean(e.rfc, 13)}`, `Postal code of the tax address: ${clean(e.zip, 5)}`, `Tax regime (SAT code): ${clean(e.regime, 3)}`, `CFDI use (SAT code): ${clean(e.cfdiUse, 3)}`, '');
        L.push(`Please send the invoice (XML and PDF files) to: ${data.replyEmail}`, `Reference of this request: ${data.ref}`, '');
        L.push(`If this message is not meant for you, or you do not want more reminders about this request, write to ${data.support}.`);
    } else {
        L.push('Hola:', '');
        if (days) L.push(`RECORDATORIO: el ${dateText(data.requestedOn, 'es')} les pedimos la factura de abajo y todavía no la recibimos.`, '');
        L.push(`${sender} les escribe en nombre de ${name}, quien compró en ${merchant} y les pide la factura (CFDI) de esa compra. ${sender} manda este mensaje con la autorización expresa de esa persona. ${sender} no emite facturas ni es un proveedor autorizado de certificación (PAC): solo ayuda a pedirlas.`, '');
        L.push('DATOS DE LA COMPRA', `Comercio: ${merchant}`);
        if (folio) L.push(`Ticket o folio: ${folio}`);
        L.push(`Fecha de compra: ${dateText(data.purchasedOn, 'es')}`, `Total: ${moneyText(data.amountCents)}`, '');
        L.push('DATOS PARA LA FACTURA', `Nombre o razón social: ${name}`, `RFC: ${clean(e.rfc, 13)}`, `Código postal del domicilio fiscal: ${clean(e.zip, 5)}`, `Régimen fiscal (clave del SAT): ${clean(e.regime, 3)}`, `Uso del CFDI (clave del SAT): ${clean(e.cfdiUse, 3)}`, '');
        L.push(`Por favor manden la factura (archivos XML y PDF) a: ${data.replyEmail}`, `Referencia de esta solicitud: ${data.ref}`, '');
        L.push(`Si este mensaje no es para ustedes, o ya no quieren recibir recordatorios de esta solicitud, escriban a ${data.support}.`);
    }
    return { subject: subjectOf(lang, kind, data.ref), text: L.join('\n') };
}

module.exports = { build, clean, dateText, moneyText, subjectOf, CONSENT_VERSION, LANGS, REMINDER_DAYS };
