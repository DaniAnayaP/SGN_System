'use strict';
// ---------------------------------------------------------------------------
// FACTURAS por correo · PIEZA 3: el BUZÓN DE RECEPCIÓN (correo ENTRANTE) por razón social. NO ESTÁ CONSTRUIDO: necesita un dominio y un proveedor de correo que decide Daniel. Este archivo solo deja
// DOCUMENTADO cómo será, para que construirlo después no cambie nada de lo que ya existe, y contesta «no hay buzón» a quien pregunte.
//
//   DIRECCIÓN ESPERADA (por solicitud):   facturas+<ref>@<MAIL_INBOUND_DOMAIN>      <ref> = la referencia corta que lleva el asunto y el cuerpo del correo (ec_inv_mail_req.ref)
//   VARIABLE:   MAIL_INBOUND_DOMAIN (el dominio ya con su registro MX; sin ella, expectedAddress() devuelve null). Mientras no exista el receptor, el Reply-To del correo es el correo que la PERSONA escribió.
//
//   INTERFAZ DEL ADAPTADOR DE ENTRADA (la que tendrá que cumplir el receptor que se construya; un proveedor por webhook o un lector IMAP):
//       receive(message) -> Promise<{ ref, attachments: [{ filename, contentType, data: Buffer }] }>
//         · `message` es el correo entrante crudo o ya separado por el proveedor; `ref` sale de la dirección de destino (facturas+<ref>@dominio) o del encabezado X-SGN-Ref.
//         · Solo se aceptan archivos .xml y .pdf, con los mismos topes de endInvoices.js (XML_MAX_BYTES, PDF_MAX_BYTES); lo demás se descarta.
//         · El XML pasa por la MISMA revisión de la pieza 1 (iv.readCfdi + iv.checkCfdi contra la razón social y el gasto de esa solicitud) y se archiva con inv.attachInvoice: si no coincide, el gasto queda «Con problema»; si
//           coincide, queda «Facturada» y los recordatorios se detienen solos (endInvoicesMailDb.reconcile). Nada se guarda sin pasar esa revisión.
//         · Un correo cuya referencia no existe, ya está detenida o es de otra persona se descarta sin respuesta (para no confirmar a nadie qué referencias existen).
//       Seguridad pendiente de decidir con el proveedor: SPF/DKIM/DMARC del correo entrante y tope de tamaño por mensaje.
// ---------------------------------------------------------------------------
const REF_RE = /^[A-Z2-7]{8}$/;

function expectedAddress(ref, env = process.env) {
    const domain = String(env.MAIL_INBOUND_DOMAIN || '').trim().toLowerCase();
    if (!REF_RE.test(String(ref || '')) || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return null;
    return `facturas+${ref}@${domain}`;
}
// El estado que se cuenta en la pantalla del equipo de SGN: siempre «no construido»
const status = (env = process.env) => ({ built: false, domainSet: /^[a-z0-9.-]+\.[a-z]{2,}$/.test(String(env.MAIL_INBOUND_DOMAIN || '').trim().toLowerCase()) });
// El receptor todavía no existe: quien lo llame recibe un error claro en vez de un silencio
async function receive() { const err = new Error('INBOUND_NOT_BUILT'); err.code = 'INBOUND_NOT_BUILT'; throw err; }

module.exports = { expectedAddress, status, receive, REF_RE };
