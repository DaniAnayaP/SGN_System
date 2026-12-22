'use strict';
// ---------------------------------------------------------------------------
// FACTURAS por WhatsApp · PIEZA 6: los TEXTOS (es/en). Son funciones puras: no tocan la base ni la red. Hay DOS maneras de pedir la factura por WhatsApp y cada una tiene su texto:
//
//   A) «ABRIR WHATSAPP CON EL MENSAJE LISTO» (manual(), SIN proveedor): el mensaje lo manda LA PERSONA, desde SU WhatsApp, y va en primera persona («compré…, ¿me pueden facturar?»). SGN solo lo redacta y abre el chat
//      (https://wa.me/<número>?text=…): no manda nada, no necesita consentimiento ni proveedor y no cuenta contra ningún tope. Lleva los datos de la razón social ELEGIDA de esa compra y nada más.
//   B) «QUE SGN SE LO MANDE» (build(), CON proveedor; APAGADO por omisión): SGN lo manda EN NOMBRE de la persona y SOLO si ella lo autorizó (consentimiento por razón social, versión del texto en CONSENT_VERSION).
//      Va en tercera persona, dice quién lo manda, que SGN no emite facturas ni es un proveedor de timbrado, y cómo dejar de recibir recordatorios. Lo que se manda como PLANTILLA (WhatsApp exige plantillas aprobadas
//      para el primer mensaje a un comercio) son los nombres de TEMPLATES y la lista ordenada VAR_ORDER; `text` es el mismo mensaje ya armado (lo que ve la persona de vista previa y lo que lee la prueba).
//
//   · Texto plano: lo que escribió la persona (comercio, folio, nombres) pasa por clean(): sin saltos de línea, sin < >, y si parece un enlace o un correo se cambia por «—» (así nadie usa a SGN para colar un anuncio).
//     Las variables de una plantilla de WhatsApp no pueden llevar saltos de línea: por eso `vars` sale ya limpia.
//   · Nunca lleva contraseñas, tarjetas, montos de otros gastos ni datos de otras razones sociales. Nada de «deducible» ni asesoría fiscal.
//   · [POR CONFIRMAR con abogado/contador] TODA la redacción de este archivo y del consentimiento (CONSENT_VERSION). [POR CONFIRMAR con el proveedor] los nombres de las plantillas (TEMPLATES, sugerencia mía*) y
//     que cada una quede aprobada. Mientras MSG_TEXTS_REVIEWED no sea «1» el servidor NO manda nada de la parte B (endInvoicesWaDb.readiness). La parte A no depende de eso: es un texto que la persona ve y manda ella.
// ---------------------------------------------------------------------------
const mailTpl = require('./endInvoicesMailTemplate');

const CONSENT_VERSION = 'w1-por-confirmar'; // cámbiala cuando cambie la redacción del consentimiento: obliga a pedirlo de nuevo
const LANGS = ['es', 'en'];
const REMINDER_DAYS = [3, 7];
const TEMPLATES = { request: 'sgn_factura_solicitud', reminder3: 'sgn_factura_recordatorio_3', reminder7: 'sgn_factura_recordatorio_7' }; // sugerencia mía*
const VAR_ORDER = ['sender', 'name', 'merchant', 'folio', 'purchasedOn', 'total', 'rfc', 'zip', 'regime', 'cfdiUse', 'replyEmail', 'ref', 'support', 'requestedOn'];
const { clean, dateText, moneyText } = mailTpl;

function fields(data) {
    const e = data.entity || {};
    return {
        name: clean(e.name, 150), rfc: clean(e.rfc, 13), zip: clean(e.zip, 5), regime: clean(e.regime, 3), cfdiUse: clean(e.cfdiUse, 3),
        merchant: clean(data.merchant, 80), folio: clean(data.folio, 40),
    };
}

// A) El mensaje de la persona, en primera persona. data: { lang, kind: 'request'|'reminder', merchant, folio, purchasedOn, amountCents, requestedOn?, entity: { name, rfc, zip, regime, cfdiUse } }
function manual(data) {
    const lang = LANGS.includes(data.lang) ? data.lang : 'es';
    const kind = data.kind === 'reminder' ? 'reminder' : 'request';
    const f = fields(data);
    const L = [];
    if (lang === 'en') {
        L.push('Hello,', '');
        if (kind === 'reminder') L.push(`I wrote to you on ${dateText(data.requestedOn, 'en')} asking for the invoice of my purchase below and I have not received it yet. Could you help me with it, please?`);
        else L.push(`I made a purchase at ${f.merchant}${f.folio ? ` (ticket ${f.folio})` : ''} on ${dateText(data.purchasedOn, 'en')} for ${moneyText(data.amountCents)}. Could you send me the invoice (CFDI), please?`);
        L.push('', 'My details for the invoice:', `Name or business name: ${f.name}`, `RFC: ${f.rfc}`, `Postal code of the tax address: ${f.zip}`, `Tax regime (SAT code): ${f.regime}`, `CFDI use (SAT code): ${f.cfdiUse}`, '');
        if (kind === 'reminder') L.push(`Purchase: ${f.merchant}${f.folio ? `, ticket ${f.folio}` : ''}, ${dateText(data.purchasedOn, 'en')}, ${moneyText(data.amountCents)}.`, '');
        L.push('You can send me the XML and PDF files in this same chat. Thank you!');
    } else {
        L.push('Hola:', '');
        if (kind === 'reminder') L.push(`Te escribí el ${dateText(data.requestedOn, 'es')} para pedirte la factura de mi compra de abajo y todavía no la recibo. ¿Me ayudas, por favor?`);
        else L.push(`Hice una compra en ${f.merchant}${f.folio ? ` (ticket ${f.folio})` : ''} el ${dateText(data.purchasedOn, 'es')} por ${moneyText(data.amountCents)}. ¿Me pueden mandar la factura (CFDI), por favor?`);
        L.push('', 'Mis datos para la factura:', `Nombre o razón social: ${f.name}`, `RFC: ${f.rfc}`, `Código postal del domicilio fiscal: ${f.zip}`, `Régimen fiscal (clave del SAT): ${f.regime}`, `Uso del CFDI (clave del SAT): ${f.cfdiUse}`, '');
        if (kind === 'reminder') L.push(`Compra: ${f.merchant}${f.folio ? `, ticket ${f.folio}` : ''}, ${dateText(data.purchasedOn, 'es')}, ${moneyText(data.amountCents)}.`, '');
        L.push('Me pueden mandar el XML y el PDF por este mismo chat. ¡Gracias!');
    }
    return { text: L.join('\n') };
}

// B) El mensaje que manda SGN en nombre de la persona (por plantilla). data: { lang, kind: 'request'|'reminder3'|'reminder7', ref, sender, support, replyEmail, requestedOn, merchant, folio, purchasedOn, amountCents, entity }
function build(data) {
    const lang = LANGS.includes(data.lang) ? data.lang : 'es';
    const kind = ['request', 'reminder3', 'reminder7'].includes(data.kind) ? data.kind : 'request';
    const f = fields(data);
    const sender = clean(data.sender, 60) || 'SGN';
    const days = kind === 'reminder3' ? 3 : kind === 'reminder7' ? 7 : 0;
    // el correo de la persona NO pasa por clean() (quitaría su «@»): se valida aparte y solo se le quitan espacios y caracteres de control
    const reply = String(data.replyEmail || '').replace(/[\u0000-\u001f\u007f<>\s]/g, '').slice(0, 120);
    const support = String(data.support || '').replace(/[\u0000-\u001f\u007f<>\s]/g, '').slice(0, 120);
    const vars = {
        sender, name: f.name, merchant: f.merchant, folio: f.folio || '—', purchasedOn: dateText(data.purchasedOn, lang), total: moneyText(data.amountCents),
        rfc: f.rfc, zip: f.zip, regime: f.regime, cfdiUse: f.cfdiUse, replyEmail: reply, ref: String(data.ref || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40), support,
        requestedOn: days ? dateText(data.requestedOn, lang) : '—',
    };
    const L = [];
    if (lang === 'en') {
        L.push('Hello,');
        if (days) L.push(`REMINDER: on ${vars.requestedOn} we asked you for the invoice below and we have not received it yet.`);
        L.push(`${sender} is writing to you on behalf of ${vars.name}, who made a purchase at ${vars.merchant} and asks for the invoice (CFDI) for it. ${sender} sends this message with that person’s express authorization. ${sender} does not issue invoices and is not an authorized invoicing provider.`);
        L.push(`Purchase: ${vars.merchant}, ticket ${vars.folio}, ${vars.purchasedOn}, ${vars.total}.`);
        L.push(`Data for the invoice: ${vars.name} · RFC ${vars.rfc} · postal code ${vars.zip} · regime ${vars.regime} · CFDI use ${vars.cfdiUse}.`);
        L.push(`Please send the invoice (XML and PDF files) to: ${vars.replyEmail}. Reference: ${vars.ref}.`);
        L.push(`If this message is not meant for you, or you do not want more reminders, write to ${vars.support}.`);
    } else {
        L.push('Hola:');
        if (days) L.push(`RECORDATORIO: el ${vars.requestedOn} les pedimos la factura de abajo y todavía no la recibimos.`);
        L.push(`${sender} les escribe en nombre de ${vars.name}, quien compró en ${vars.merchant} y les pide la factura (CFDI) de esa compra. ${sender} manda este mensaje con la autorización expresa de esa persona. ${sender} no emite facturas ni es un proveedor autorizado de facturación.`);
        L.push(`Compra: ${vars.merchant}, ticket ${vars.folio}, ${vars.purchasedOn}, ${vars.total}.`);
        L.push(`Datos para la factura: ${vars.name} · RFC ${vars.rfc} · código postal ${vars.zip} · régimen ${vars.regime} · uso del CFDI ${vars.cfdiUse}.`);
        L.push(`Por favor manden la factura (archivos XML y PDF) a: ${vars.replyEmail}. Referencia: ${vars.ref}.`);
        L.push(`Si este mensaje no es para ustedes, o ya no quieren recibir recordatorios, escriban a ${vars.support}.`);
    }
    return { template: TEMPLATES[kind], vars: VAR_ORDER.map((k) => vars[k]), text: L.join('\n\n'), lang };
}

module.exports = { build, manual, CONSENT_VERSION, LANGS, REMINDER_DAYS, TEMPLATES, VAR_ORDER };
