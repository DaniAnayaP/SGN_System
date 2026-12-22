// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · PIEZA 6: «PEDIR POR WHATSAPP» (2026-12-23), dentro de la página /mi (App 2, «Umbral»), en el detalle de un gasto.
// Este archivo NO hace nada al cargarse: solo define window.MiInvWa, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesWaRoutes.js (/api/public/mi/inv/wa/*).
// DOS maneras, y la primera NO necesita proveedor ni interruptor:
//   A) «ABRIR WHATSAPP» (la persona lo manda ELLA): SGN redacta el mensaje con los datos de la razón social del gasto, se lo ENSEÑA, y abre el chat de WhatsApp de la persona con el mensaje ya escrito (https://wa.me/…).
//      SGN no manda nada ni guarda el número (salvo que la persona marque «guardarlo en Negocios»). Al volver, «Ya lo mandé» pasa el gasto a «Pedida» y deja una línea en su historial.
//      Un recordatorio es el mismo camino con otro texto; la tarjeta sugiere mandarlo a partir de los 3 días.
//   B) «QUE SGN LO MANDE» (apagado hoy: SGN no tiene proveedor de WhatsApp): solo EXPLICA el estado; si algún día se enciende, pide el WhatsApp del comercio, el correo de la persona y su autorización por razón social.
// Reglas de este archivo: todo texto del servidor o de la persona se escapa con esc() antes de pintarse; el número y el mensaje van por POST (nunca en una dirección propia); el enlace a WhatsApp solo se pinta si cumple la forma
// https://wa.me/<8 a 15 números>?text=…; se abre con rel="noopener noreferrer" (WhatsApp no recibe la dirección de esta página). Sin conexión no se prepara nada (con la red apagada tampoco se podría abrir WhatsApp).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const URL_RE = /^https:\/\/wa\.me\/\d{8,15}\?text=[A-Za-z0-9%._~!*'()-]+$/;

const TXT = {
    es: {
        iwa_title: 'Pedir por WhatsApp',
        iwa_intro: 'Abre tu WhatsApp con el mensaje ya escrito, con los datos de {entity}. Lo mandas tú, desde tu propio WhatsApp: SGN no manda nada.',
        iwa_btn: 'Abrir WhatsApp', iwa_btn_remind: 'Mandar un recordatorio',
        iwa_sent: 'Pediste esta factura por WhatsApp el {at} ({ago}).', iwa_nudge: 'Si todavía no te contestan, manda un recordatorio.',
        iwa_ago_0: 'hoy', iwa_ago_1: 'ayer', iwa_ago_n: 'hace {n} días',
        iwa_remind_last: 'Último recordatorio: {at}.',
        iwa_why_INCOMPLETE: 'Antes de pedirla, completa los datos de este gasto (RFC, categoría o forma de pago).', iwa_why_EXPIRED: 'Ya pasó el plazo para pedir esta factura.', iwa_why_ENTITY_ARCHIVED: 'El RFC de este gasto está archivado. Reactívalo para pedirla.',
        iwa_f_title: 'Pedir por WhatsApp', iwa_f_title_remind: 'Recordatorio por WhatsApp', iwa_f_intro: 'Escribe el WhatsApp del comercio. Antes de abrir WhatsApp verás el mensaje completo.',
        iwa_f_phone: 'WhatsApp del comercio', iwa_f_phone_hint: 'Con lada. Si escribes 10 números, se agrega el 52 de México.', iwa_f_lang: 'Idioma del mensaje',
        iwa_f_save: 'Guardar este número en «Negocios» para la próxima vez', iwa_f_go: 'Ver el mensaje', iwa_f_busy: 'Preparando…',
        iwa_bad_phone: 'Escribe un WhatsApp válido: de 8 a 15 números, con lada.', iwa_offline: 'Necesitas conexión para preparar el mensaje.',
        iwa_p_title: 'Tu mensaje', iwa_p_to: 'Para: +{phone}', iwa_p_edit: 'Cambiar número',
        iwa_p_hint: 'Se abre en WhatsApp para que lo revises y lo mandes tú. SGN no guarda ni lee lo que escribas allí.', iwa_p_went: 'Cuando lo hayas mandado, toca «Ya lo mandé».',
        iwa_p_open: 'Abrir WhatsApp', iwa_p_copy: 'Copiar mensaje', iwa_p_copied: 'Mensaje copiado.', iwa_p_copy_fail: 'No se pudo copiar. Selecciona el texto y cópialo.', iwa_p_done: 'Ya lo mandé', iwa_p_later: 'Todavía no',
        iwa_done: 'Anotado: pediste esta factura por WhatsApp.', iwa_done_remind: 'Anotado: mandaste un recordatorio por WhatsApp.', iwa_saved: 'Número guardado en «Negocios».', iwa_nosave: 'No se pudo guardar el número en «Negocios».',
        iwa_auto_title: 'Que SGN lo mande', iwa_auto_btn: 'Que SGN lo mande', iwa_auto_btn_again: 'Que SGN lo mande otra vez',
        iwa_auto_off: 'Que SGN lo mande por ti todavía no está disponible: SGN aún no tiene un servicio de WhatsApp. Mientras tanto, abre WhatsApp tú.',
        iwa_auto_no_consent: 'SGN le escribe al comercio en tu nombre, con los datos de {entity}. Antes del primer mensaje te pedimos tu autorización para ese RFC.',
        iwa_auto_ready: 'SGN puede mandar el mensaje al WhatsApp del comercio en tu nombre, con los datos de {entity}, y recordárselo a los 3 y a los 7 días si no llega la factura.',
        iwa_auto_queued: 'Tu solicitud está en cola: sale en unos minutos a {to}. La factura se la piden al correo {reply}.', iwa_auto_sent: 'Enviado el {at} a {to}. La factura se la piden al correo {reply}.',
        iwa_auto_failed: 'No se pudo entregar el mensaje a {to}. Revisa el número y vuelve a intentarlo.', iwa_auto_paused: 'El WhatsApp de SGN está apagado por ahora: tu solicitud espera, y no se manda ni se insiste, hasta que se encienda.',
        iwa_rem_title: 'Recordatorios', iwa_rem_day: 'A los {n} días', iwa_rs_pending: 'programado (si no llega la factura)', iwa_rs_queued: 'en cola', iwa_rs_sending: 'enviándose', iwa_rs_sent: 'enviado', iwa_rs_failed: 'no se pudo enviar', iwa_rs_cancelled: 'cancelado', iwa_rs_none: '—',
        iwa_stop_invoiced: 'La solicitud anterior se detuvo porque ya llegó la factura.', iwa_stop_no_invoice: 'La solicitud anterior se detuvo porque marcaste «No me dan factura».', iwa_stop_problem: 'La solicitud anterior se detuvo porque la factura traía un problema.', iwa_stop_deadline: 'La solicitud anterior se detuvo porque venció el plazo.', iwa_stop_consent_revoked: 'La solicitud anterior se detuvo porque quitaste tu autorización.', iwa_stop_cancelled: 'Cancelaste la solicitud anterior: no se mandan más recordatorios.', iwa_stop_send_failed: 'La solicitud anterior se detuvo porque no se pudo entregar el mensaje.',
        iwa_left: 'Solicitudes por WhatsApp de SGN que quedan para este gasto: {n}.', iwa_cancel: 'Cancelar y dejar de insistir', iwa_revoke: 'Quitar mi autorización', iwa_revoke_ask: '¿Quitar tu autorización para {entity}? Ya no se mandarán mensajes en su nombre y se cancelan los pendientes.',
        iwa_a_title: 'Que SGN lo mande por WhatsApp', iwa_a_intro: 'SGN manda el mensaje en tu nombre. Escribe a qué WhatsApp mandarlo y a qué correo quieres que el comercio te mande la factura.', iwa_a_phone: 'WhatsApp del comercio', iwa_a_reply: 'Tu correo (donde quieres recibir la factura)',
        iwa_a_consent: '[POR CONFIRMAR con abogado] Autorizo a SGN a mandar, en mi nombre, un mensaje de WhatsApp al comercio con los datos fiscales de {entity} (RFC, nombre, código postal y régimen) para pedir mi factura. Entiendo que el mensaje pasa por WhatsApp (Meta) y por el proveedor que SGN use para mandarlo. SGN no emite facturas ni guarda contraseñas de portales. Puedo quitar esta autorización cuando quiera.',
        iwa_a_go: 'Mandar', iwa_a_busy: 'Mandando…', iwa_a_need_consent: 'Marca la casilla para autorizar el envío.', iwa_a_bad_mail: 'Escribe un correo válido (uno solo).', iwa_a_done: 'Listo: tu solicitud quedó en cola.', iwa_a_cancelled: 'Solicitud cancelada.', iwa_a_revoked: 'Autorización quitada.',
        i_ev_wa_manual: 'Pedida por WhatsApp (la mandaste tú)', i_ev_wa_manual_reminder: 'Recordatorio por WhatsApp (lo mandaste tú)', i_ev_wa_queued: 'Solicitud por WhatsApp en cola', i_ev_wa_sent: 'WhatsApp enviado al comercio', i_ev_wa_stopped: 'Se detuvo la solicitud por WhatsApp', i_ev_wa_failed: 'No se pudo entregar el WhatsApp',
        i_e_WA_TO: 'Escribe un WhatsApp válido: de 8 a 15 números, con lada.', i_e_MSG_OFF: 'El WhatsApp de SGN está apagado por ahora.', i_e_MSG_CAP_PERSON: 'Llegaste al máximo de solicitudes por WhatsApp de hoy. Inténtalo mañana.', i_e_MSG_CAP_GLOBAL: 'El WhatsApp está muy ocupado hoy. Inténtalo mañana.',
        m_inv_wa_open: 'Abre una ventana para pedir esta factura por WhatsApp. Escribes el número del comercio, ves el mensaje ya escrito y lo mandas tú desde tu propio WhatsApp.', m_inv_wa_open_e: 'Compraste en una tienda y su WhatsApp está en el ticket: lo escribes, revisas el mensaje y lo mandas.',
        m_inv_wa_go: 'Escribe el mensaje con los datos de tu razón social y te lo enseña antes de abrir WhatsApp. Todavía no manda nada.', m_inv_wa_go_e: 'Ves tu RFC, tu código postal y el ticket en el mensaje antes de mandarlo.',
        m_inv_wa_went: 'Abre WhatsApp con el mensaje ya escrito. Si WhatsApp no se abre, copia el mensaje y pégalo tú.', m_inv_wa_went_e: 'En el teléfono abre la app de WhatsApp en el chat del comercio.',
        m_inv_wa_copy: 'Copia el mensaje para pegarlo donde tú quieras (WhatsApp Web, un correo o un formulario del comercio).', m_inv_wa_copy_e: 'El comercio solo recibe pedidos por su página: pegas el texto ahí.',
        m_inv_wa_edit: 'Regresa para cambiar el número o el idioma del mensaje.', m_inv_wa_edit_e: 'Te equivocaste de número.',
        m_inv_wa_done: 'Anota que ya mandaste el mensaje: el gasto pasa a «Pedida» y queda una línea en su historial. Si marcaste guardar el número, también queda en «Negocios».', m_inv_wa_done_e: 'Después de mandarlo en WhatsApp, vuelves aquí y lo anotas.',
        m_inv_wa_auto_open: 'Abre la ventana para que SGN mande el mensaje por ti (solo cuando SGN tenga servicio de WhatsApp). Pide tu autorización la primera vez.', m_inv_wa_auto_open_e: 'Quieres que SGN lo mande y también los recordatorios.',
        m_inv_wa_auto_cancel: 'Cancela la solicitud y los recordatorios pendientes. Lo que ya salió no se puede recoger.', m_inv_wa_auto_cancel_e: 'Ya te mandaron la factura por otro lado.',
        m_inv_wa_revoke_ask: 'Quita tu autorización para esta razón social: ya no se mandan mensajes en tu nombre y se cancelan los pendientes.', m_inv_wa_revoke_ask_e: 'Ya no quieres que SGN escriba por ti con ese RFC.', m_inv_wa_revoke_do: 'Confirma que quitas tu autorización.', m_inv_wa_revoke_do_e: 'Se cancelan los recordatorios que estaban programados.',
        m_inv_wa_auto_save: 'Manda la solicitud: SGN la envía en tu nombre al WhatsApp del comercio.', m_inv_wa_auto_save_e: 'Se manda en unos minutos y se te recuerda el avance aquí.',
    },
    en: {
        iwa_title: 'Ask by WhatsApp',
        iwa_intro: 'Open your WhatsApp with the message already written, with the data of {entity}. You send it yourself, from your own WhatsApp: SGN sends nothing.',
        iwa_btn: 'Open WhatsApp', iwa_btn_remind: 'Send a reminder',
        iwa_sent: 'You asked for this invoice by WhatsApp on {at} ({ago}).', iwa_nudge: 'If they have not answered yet, send a reminder.',
        iwa_ago_0: 'today', iwa_ago_1: 'yesterday', iwa_ago_n: '{n} days ago',
        iwa_remind_last: 'Last reminder: {at}.',
        iwa_why_INCOMPLETE: 'Before asking for it, complete the details of this expense (RFC, category or payment method).', iwa_why_EXPIRED: 'The deadline to ask for this invoice has passed.', iwa_why_ENTITY_ARCHIVED: 'The RFC of this expense is archived. Reactivate it to ask for the invoice.',
        iwa_f_title: 'Ask by WhatsApp', iwa_f_title_remind: 'Reminder by WhatsApp', iwa_f_intro: 'Type the merchant’s WhatsApp. You will see the whole message before WhatsApp opens.',
        iwa_f_phone: 'Merchant’s WhatsApp', iwa_f_phone_hint: 'With area code. If you type 10 digits, Mexico’s 52 is added.', iwa_f_lang: 'Message language',
        iwa_f_save: 'Save this number in “Merchants” for next time', iwa_f_go: 'See the message', iwa_f_busy: 'Preparing…',
        iwa_bad_phone: 'Type a valid WhatsApp number: 8 to 15 digits, with area code.', iwa_offline: 'You need a connection to prepare the message.',
        iwa_p_title: 'Your message', iwa_p_to: 'To: +{phone}', iwa_p_edit: 'Change number',
        iwa_p_hint: 'It opens in WhatsApp so you can review it and send it yourself. SGN does not store or read what you write there.', iwa_p_went: 'When you have sent it, tap “I sent it”.',
        iwa_p_open: 'Open WhatsApp', iwa_p_copy: 'Copy message', iwa_p_copied: 'Message copied.', iwa_p_copy_fail: 'It could not be copied. Select the text and copy it.', iwa_p_done: 'I sent it', iwa_p_later: 'Not yet',
        iwa_done: 'Noted: you asked for this invoice by WhatsApp.', iwa_done_remind: 'Noted: you sent a reminder by WhatsApp.', iwa_saved: 'Number saved in “Merchants”.', iwa_nosave: 'The number could not be saved in “Merchants”.',
        iwa_auto_title: 'Let SGN send it', iwa_auto_btn: 'Let SGN send it', iwa_auto_btn_again: 'Let SGN send it again',
        iwa_auto_off: 'Letting SGN send it for you is not available yet: SGN does not have a WhatsApp service yet. Meanwhile, open WhatsApp yourself.',
        iwa_auto_no_consent: 'SGN writes to the merchant on your behalf, with the data of {entity}. Before the first message we ask for your authorization for that RFC.',
        iwa_auto_ready: 'SGN can send the message to the merchant’s WhatsApp on your behalf, with the data of {entity}, and remind them at 3 and 7 days if the invoice does not arrive.',
        iwa_auto_queued: 'Your request is queued: it goes out in a few minutes to {to}. They are asked to send the invoice to {reply}.', iwa_auto_sent: 'Sent on {at} to {to}. They are asked to send the invoice to {reply}.',
        iwa_auto_failed: 'The message could not be delivered to {to}. Check the number and try again.', iwa_auto_paused: 'SGN’s WhatsApp is off for now: your request waits, and nothing is sent or repeated, until it is turned on.',
        iwa_rem_title: 'Reminders', iwa_rem_day: 'At {n} days', iwa_rs_pending: 'scheduled (if the invoice does not arrive)', iwa_rs_queued: 'queued', iwa_rs_sending: 'sending', iwa_rs_sent: 'sent', iwa_rs_failed: 'could not be sent', iwa_rs_cancelled: 'cancelled', iwa_rs_none: '—',
        iwa_stop_invoiced: 'The previous request stopped because the invoice arrived.', iwa_stop_no_invoice: 'The previous request stopped because you marked “They will not give me an invoice”.', iwa_stop_problem: 'The previous request stopped because the invoice had a problem.', iwa_stop_deadline: 'The previous request stopped because the deadline passed.', iwa_stop_consent_revoked: 'The previous request stopped because you withdrew your authorization.', iwa_stop_cancelled: 'You cancelled the previous request: no more reminders are sent.', iwa_stop_send_failed: 'The previous request stopped because the message could not be delivered.',
        iwa_left: 'SGN WhatsApp requests left for this expense: {n}.', iwa_cancel: 'Cancel and stop reminding', iwa_revoke: 'Withdraw my authorization', iwa_revoke_ask: 'Withdraw your authorization for {entity}? No more messages will be sent in its name and pending ones are cancelled.',
        iwa_a_title: 'Let SGN send it by WhatsApp', iwa_a_intro: 'SGN sends the message on your behalf. Type which WhatsApp to send it to and which email you want the merchant to send the invoice to.', iwa_a_phone: 'Merchant’s WhatsApp', iwa_a_reply: 'Your email (where you want to receive the invoice)',
        iwa_a_consent: '[TO CONFIRM with lawyer] I authorize SGN to send, on my behalf, a WhatsApp message to the merchant with the tax data of {entity} (RFC, name, postal code and regime) to ask for my invoice. I understand the message goes through WhatsApp (Meta) and through the provider SGN uses to send it. SGN does not issue invoices or store portal passwords. I can withdraw this authorization at any time.',
        iwa_a_go: 'Send', iwa_a_busy: 'Sending…', iwa_a_need_consent: 'Tick the box to authorize sending.', iwa_a_bad_mail: 'Type a valid email (just one).', iwa_a_done: 'Done: your request is queued.', iwa_a_cancelled: 'Request cancelled.', iwa_a_revoked: 'Authorization withdrawn.',
        i_ev_wa_manual: 'Asked by WhatsApp (you sent it)', i_ev_wa_manual_reminder: 'Reminder by WhatsApp (you sent it)', i_ev_wa_queued: 'WhatsApp request queued', i_ev_wa_sent: 'WhatsApp sent to the merchant', i_ev_wa_stopped: 'The WhatsApp request was stopped', i_ev_wa_failed: 'The WhatsApp could not be delivered',
        i_e_WA_TO: 'Type a valid WhatsApp number: 8 to 15 digits, with area code.', i_e_MSG_OFF: 'SGN’s WhatsApp is off for now.', i_e_MSG_CAP_PERSON: 'You reached today’s maximum of WhatsApp requests. Try again tomorrow.', i_e_MSG_CAP_GLOBAL: 'WhatsApp is very busy today. Try again tomorrow.',
        m_inv_wa_open: 'Opens a window to ask for this invoice by WhatsApp. You type the merchant’s number, see the message already written and send it yourself from your own WhatsApp.', m_inv_wa_open_e: 'You bought at a store and its WhatsApp is on the receipt: you type it, review the message and send it.',
        m_inv_wa_go: 'Writes the message with the data of your tax profile and shows it to you before opening WhatsApp. It sends nothing yet.', m_inv_wa_go_e: 'You see your RFC, your postal code and the receipt in the message before sending it.',
        m_inv_wa_went: 'Opens WhatsApp with the message already written. If WhatsApp does not open, copy the message and paste it yourself.', m_inv_wa_went_e: 'On your phone it opens the WhatsApp app in the merchant’s chat.',
        m_inv_wa_copy: 'Copies the message so you can paste it wherever you want (WhatsApp Web, an email or a merchant form).', m_inv_wa_copy_e: 'The merchant only takes requests on its website: you paste the text there.',
        m_inv_wa_edit: 'Goes back to change the number or the language of the message.', m_inv_wa_edit_e: 'You typed the wrong number.',
        m_inv_wa_done: 'Notes that you sent the message: the expense becomes “Requested” and a line is added to its history. If you ticked save the number, it is also saved in “Merchants”.', m_inv_wa_done_e: 'After sending it on WhatsApp, you come back here and note it.',
        m_inv_wa_auto_open: 'Opens the window for SGN to send the message for you (only once SGN has a WhatsApp service). It asks for your authorization the first time.', m_inv_wa_auto_open_e: 'You want SGN to send it and the reminders too.',
        m_inv_wa_auto_cancel: 'Cancels the request and the pending reminders. What already went out cannot be taken back.', m_inv_wa_auto_cancel_e: 'They already sent you the invoice some other way.',
        m_inv_wa_revoke_ask: 'Withdraws your authorization for this tax profile: no more messages are sent in your name and pending ones are cancelled.', m_inv_wa_revoke_ask_e: 'You no longer want SGN to write for you with that RFC.', m_inv_wa_revoke_do: 'Confirms you withdraw your authorization.', m_inv_wa_revoke_do_e: 'The reminders that were scheduled are cancelled.',
        m_inv_wa_auto_save: 'Sends the request: SGN sends it on your behalf to the merchant’s WhatsApp.', m_inv_wa_auto_save_e: 'It goes out in a few minutes and you see the progress here.',
    },
};

window.MiInvWa = function MiInvWa(deps) {
    const { H, I, S, T, esc, entById, entLabel, offline, err, bad, stamp, loadDetail, reloadData } = deps;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // lo que se escribe en la ventana (solo en memoria de esta página: nada de esto se guarda en el teléfono)
    const W = { form: null, prep: null, last: {}, authForm: null };
    const lang = () => (H.lang() === 'en' ? 'en' : 'es');
    const has = (key) => T(key) !== key;
    // Lo que escribe la persona → solo números con clave de país (igual que el servidor: 8 a 15; 10 números = México, se agrega 52). '' si no sirve.
    function cleanPhone(raw) {
        const s = String(raw == null ? '' : raw).trim();
        if (!s || s.length > 30 || /[^\d\s().+-]/.test(s)) return '';
        const digits = s.replace(/\D/g, ''); const full = digits.length === 10 ? `52${digits}` : digits;
        return /^\d{8,15}$/.test(full) ? full : '';
    }
    const days = (iso) => { const t = Date.parse(iso || ''); return Number.isNaN(t) ? 0 : Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
    const ago = (n) => (n === 0 ? T('iwa_ago_0') : n === 1 ? T('iwa_ago_1') : T('iwa_ago_n', { n }));
    const line = (text) => `<p class="mi-muted" style="margin:0">${esc(text)}</p>`;

    async function load(d) {
        try { const out = await H.api('GET', `/inv/wa/expenses/${encodeURIComponent(d.id)}`); return out.wa || null; } catch { return null; } // si no contesta, la tarjeta simplemente no sale: el gasto se sigue viendo igual
    }

    // ---- la tarjeta del detalle de un gasto ----
    function card(d) {
        const w = d && d.wa; const e = d && d.expense; if (!w || !e) return '';
        const m = w.manual || {}; const a = w.auto || {}; const rq = a.request;
        const ent = entById(e.entityId); const entity = ent ? entLabel(ent) : '';
        const showManual = !!(m.open || m.firstAt || (m.why && m.why !== 'STATE'));
        if (!showManual && !rq) return '';
        let body = ''; let acts = '';
        // A) «Abrir WhatsApp» (lo manda la persona)
        if (m.firstAt) {
            const n = days(m.firstAt);
            body += line(T('iwa_sent', { at: stamp(m.firstAt), ago: ago(n) }));
            if (m.lastKind === 'wa_manual_reminder' && m.lastAt) body += line(T('iwa_remind_last', { at: stamp(m.lastAt) }));
            if (m.open && n >= 3) body += line(T('iwa_nudge'));
            if (m.open) acts += `<button type="button" class="mi-btn block" data-act="inv-wa-open" data-id="${esc(e.id)}" data-value="reminder">${esc(T('iwa_btn_remind'))}</button>`;
        } else if (m.open) {
            body += line(T('iwa_intro', { entity }));
            acts += `<button type="button" class="mi-btn block" data-act="inv-wa-open" data-id="${esc(e.id)}" data-value="request">${esc(T('iwa_btn'))}</button>`;
        } else if (m.why && has(`iwa_why_${m.why}`)) body += line(T(`iwa_why_${m.why}`));
        // B) «Que SGN lo mande» (apagado hoy: solo se explica)
        let auto = ''; let autoActs = '';
        if (a.state === 'queued' || a.state === 'sent') {
            auto += line(T(a.state === 'queued' ? 'iwa_auto_queued' : 'iwa_auto_sent', { to: rq.to, reply: rq.reply, at: stamp(rq.firstSentAt) }));
            if (a.paused) auto += line(T('iwa_auto_paused'));
            if (rq.reminders && rq.reminders.planned) {
                const rem = (n, status) => `<li><span>${esc(T('iwa_rem_day', { n }))}</span><b>${esc(T(`iwa_rs_${status || 'none'}`))}</b></li>`;
                auto += `<h3 style="margin:.6rem 0 .2rem">${esc(T('iwa_rem_title'))}</h3><ul class="inv-events">${rem(3, rq.reminders.rem3)}${rem(7, rq.reminders.rem7)}</ul>`;
            }
            autoActs = `<button type="button" class="mi-btn ghost block" data-act="inv-wa-auto-cancel" data-id="${esc(e.id)}">${esc(T('iwa_cancel'))}</button>`;
        } else if (a.state === 'off') auto = line(T('iwa_auto_off'));
        else if (a.state === 'failed') { auto = line(T('iwa_auto_failed', { to: rq ? rq.to : '' })); autoActs = `<button type="button" class="mi-btn ghost block" data-act="inv-wa-auto-open" data-id="${esc(e.id)}">${esc(T('iwa_auto_btn_again'))}</button>`; }
        else if (a.state === 'no_consent') { auto = line(T('iwa_auto_no_consent', { entity })); autoActs = `<button type="button" class="mi-btn ghost block" data-act="inv-wa-auto-open" data-id="${esc(e.id)}">${esc(T('iwa_auto_btn'))}</button>`; }
        else if (a.state === 'ready') { auto = line(T('iwa_auto_ready', { entity })); autoActs = `<button type="button" class="mi-btn ghost block" data-act="inv-wa-auto-open" data-id="${esc(e.id)}">${esc(rq ? T('iwa_auto_btn_again') : T('iwa_auto_btn'))}</button>`; }
        if (rq && rq.state === 'stopped' && rq.stopReason && has(`iwa_stop_${rq.stopReason}`)) auto += line(T(`iwa_stop_${rq.stopReason}`));
        if (a.requestsLeft < 3 && (a.state === 'ready' || a.state === 'failed' || a.state === 'no_consent')) auto += line(T('iwa_left', { n: a.requestsLeft }));
        const revoke = a.consent && a.consent.granted ? `<button type="button" class="mi-btn ghost block" data-act="inv-wa-revoke-ask" data-id="${esc(e.id)}">${esc(T('iwa_revoke'))}</button>` : '';
        const autoBlock = auto || autoActs || revoke ? `<h3 class="inv-wa-sub">${esc(T('iwa_auto_title'))}</h3>${auto}<div class="mi-actions">${autoActs}${revoke}</div>` : '';
        return `<section class="mi-card" id="mi-inv-wa"><h2>${esc(T('iwa_title'))}</h2>${body}${acts ? `<div class="mi-actions">${acts}</div>` : ''}${autoBlock}</section>`;
    }

    // ---- ventanas ----
    function modal(m) {
        const d = I.detail; const w = d && d.wa; const ex = d && d.expense; if (!w || !ex) return '';
        const en = entById(ex.entityId);
        const shell = (inner, tag) => (tag === 'form'
            ? `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="${inner.id}" role="dialog" aria-modal="true" novalidate>${inner.html}</form></div>`
            : `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`);
        if (m.type === 'inv-wa-revoke') return shell(`<h2>${esc(T('iwa_revoke_ask', { entity: en ? entLabel(en) : '' }))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="inv-wa-revoke-do">${esc(T('iwa_revoke'))}</button></div>`);
        if (m.type === 'inv-wa-auto') {
            const f = W.authForm || { phone: '', lang: lang() };
            return shell({ id: 'mi-inv-wa-auto-form', html: `<h2>${esc(T('iwa_a_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('iwa_a_intro'))}</p>
                <div class="mi-field"><label for="mi-inv-wa-a-phone">${esc(T('iwa_a_phone'))}</label><input id="mi-inv-wa-a-phone" type="tel" inputmode="tel" autocomplete="off" maxlength="30" value="${esc(f.phone)}" required></div>
                <div class="mi-field"><label for="mi-inv-wa-a-reply">${esc(T('iwa_a_reply'))}</label><input id="mi-inv-wa-a-reply" type="email" inputmode="email" autocomplete="email" maxlength="120" value="${esc((en && en.email) || '')}" required></div>
                <div class="mi-field"><label for="mi-inv-wa-a-lang">${esc(T('iwa_f_lang'))}</label><select id="mi-inv-wa-a-lang"><option value="es" ${f.lang === 'es' ? 'selected' : ''}>Español</option><option value="en" ${f.lang === 'en' ? 'selected' : ''}>English</option></select></div>
                ${w.auto && w.auto.consent && w.auto.consent.granted ? '' : `<div class="mi-field inv-check inv-mail-consent"><label for="mi-inv-wa-a-ok"><input id="mi-inv-wa-a-ok" type="checkbox"> ${esc(T('iwa_a_consent', { entity: en ? `${entLabel(en)} (${en.rfc})` : '' }))}</label></div>`}
                <p class="mi-err" id="mi-inv-wa-a-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" id="mi-inv-wa-a-go" data-act="inv-wa-auto-save">${esc(T('iwa_a_go'))}</button></div>` }, 'form');
        }
        if (m.type !== 'inv-wa') return '';
        const f = W.form || { phone: '', lang: lang(), save: false, kind: 'request' };
        const remind = f.kind === 'reminder';
        const p = W.prep;
        if (p && URL_RE.test(String(p.url || ''))) { // paso 2: el mensaje y el botón que abre WhatsApp
            return shell(`<h2>${esc(T('iwa_p_title'))}</h2>
                <p class="mi-muted" style="margin:0">${esc(T('iwa_p_to', { phone: p.phone }))} · <button type="button" class="mi-btn ghost small" data-act="inv-wa-edit">${esc(T('iwa_p_edit'))}</button></p>
                <pre class="inv-wa-msg" id="mi-inv-wa-msg" tabindex="0">${esc(p.text)}</pre>
                <a class="mi-btn block" id="mi-inv-wa-link" data-act="inv-wa-went" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(T('iwa_p_open'))}</a>
                <button type="button" class="mi-btn ghost block" data-act="inv-wa-copy">${esc(T('iwa_p_copy'))}</button>
                <p class="mi-muted" id="mi-inv-wa-hint" style="margin:0">${esc(T('iwa_p_hint'))}</p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('iwa_p_later'))}</button><button type="button" class="mi-btn" id="mi-inv-wa-done" data-act="inv-wa-done">${esc(T('iwa_p_done'))}</button></div>`);
        }
        return shell({ id: 'mi-inv-wa-form', html: `<h2>${esc(T(remind ? 'iwa_f_title_remind' : 'iwa_f_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('iwa_f_intro'))}</p>
            <div class="mi-field"><label for="mi-inv-wa-phone">${esc(T('iwa_f_phone'))}</label><input id="mi-inv-wa-phone" type="tel" inputmode="tel" autocomplete="off" maxlength="30" value="${esc(f.phone)}" required><p class="mi-muted" style="margin:.25rem 0 0;font-size:.85rem">${esc(T('iwa_f_phone_hint'))}</p></div>
            <div class="mi-field"><label for="mi-inv-wa-lang">${esc(T('iwa_f_lang'))}</label><select id="mi-inv-wa-lang"><option value="es" ${f.lang === 'es' ? 'selected' : ''}>Español</option><option value="en" ${f.lang === 'en' ? 'selected' : ''}>English</option></select></div>
            ${w.manual && w.manual.savedPhone && cleanPhone(f.phone) === w.manual.savedPhone ? '' : `<div class="mi-field inv-check"><label for="mi-inv-wa-save"><input id="mi-inv-wa-save" type="checkbox" ${f.save ? 'checked' : ''}> ${esc(T('iwa_f_save'))}</label></div>`}
            <p class="mi-err" id="mi-inv-wa-err" role="alert" hidden></p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" id="mi-inv-wa-go" data-act="inv-wa-go">${esc(T('iwa_f_go'))}</button></div>` }, 'form');
    }

    // ---- «Ver el mensaje»: el servidor lo redacta con los datos de la razón social del gasto ----
    async function submitManual() {
        const d = I.detail; if (!d || !d.expense || !d.wa) return;
        const errEl = document.getElementById('mi-inv-wa-err'); const go = document.getElementById('mi-inv-wa-go'); if (!errEl || !go) return;
        const show = (text) => { errEl.textContent = text; errEl.hidden = false; };
        errEl.hidden = true;
        const raw = document.getElementById('mi-inv-wa-phone').value; const phone = cleanPhone(raw);
        const lg = document.getElementById('mi-inv-wa-lang').value === 'en' ? 'en' : 'es'; const saveEl = document.getElementById('mi-inv-wa-save');
        const kind = W.form && W.form.kind === 'reminder' ? 'reminder' : 'request';
        W.form = { phone: raw.trim(), lang: lg, save: !!(saveEl && saveEl.checked), kind };
        if (!phone) { show(T('iwa_bad_phone')); return; }
        if (offline()) { show(T('iwa_offline')); return; }
        go.disabled = true; go.textContent = T('iwa_f_busy');
        try {
            const out = await H.api('POST', `/inv/wa/expenses/${encodeURIComponent(d.id)}/manual`, { phone, lang: lg, kind });
            W.prep = { url: out.url, text: out.text, phone: out.phone, kind: out.kind || kind };
            H.render();
        } catch (e) { if (bad(e, true)) return; go.disabled = false; go.textContent = T('iwa_f_go'); show(err(e)); }
    }
    // «Ya lo mandé»
    async function done() {
        const d = I.detail; const p = W.prep; if (!d || !d.expense || !p) return;
        const btn = document.getElementById('mi-inv-wa-done'); if (btn) btn.disabled = true;
        if (offline()) { if (btn) btn.disabled = false; H.toast(T('iwa_offline')); return; }
        try {
            const out = await H.api('POST', `/inv/wa/expenses/${encodeURIComponent(d.id)}/manual/done`, { kind: p.kind, saveNumber: !!(W.form && W.form.save), phone: p.phone });
            W.last[d.id] = p.phone; S.modal = null; W.prep = null;
            H.toast(T(p.kind === 'reminder' ? 'iwa_done_remind' : 'iwa_done'));
            if (out.saved === 'yes') setTimeout(() => H.toast(T('iwa_saved')), 1800); else if (out.saved === 'no') setTimeout(() => H.toast(T('iwa_nosave')), 1800);
            await loadDetail(); reloadData(true);
        } catch (e) { if (btn) btn.disabled = false; if (!bad(e)) H.render(); }
    }
    async function copyMessage() {
        const p = W.prep; if (!p) return;
        try { await navigator.clipboard.writeText(p.text); H.toast(T('iwa_p_copied')); } catch { H.toast(T('iwa_p_copy_fail')); }
    }

    // ---- B) «Que SGN lo mande» ----
    async function submitAuto() {
        const d = I.detail; const w = d && d.wa; if (!d || !d.expense || !w) return;
        const errEl = document.getElementById('mi-inv-wa-a-err'); const go = document.getElementById('mi-inv-wa-a-go'); if (!errEl || !go) return;
        const show = (text) => { errEl.textContent = text; errEl.hidden = false; };
        errEl.hidden = true;
        const rawPhone = document.getElementById('mi-inv-wa-a-phone').value; const toPhone = cleanPhone(rawPhone); const replyEmail = document.getElementById('mi-inv-wa-a-reply').value.trim();
        const lg = document.getElementById('mi-inv-wa-a-lang').value === 'en' ? 'en' : 'es'; const ok = document.getElementById('mi-inv-wa-a-ok');
        W.authForm = { phone: rawPhone.trim(), lang: lg };
        if (!toPhone) { show(T('iwa_bad_phone')); return; }
        if (!/^[^\s@,;<>"']+@[^\s@,;<>"']+\.[^\s@,;<>"']+$/.test(replyEmail)) { show(T('iwa_a_bad_mail')); return; }
        const consent = w.auto && w.auto.consent;
        if (consent && !consent.granted && !(ok && ok.checked)) { show(T('iwa_a_need_consent')); return; }
        if (offline()) { show(T('iwa_offline')); return; }
        go.disabled = true; go.textContent = T('iwa_a_busy');
        try {
            if (consent && !consent.granted) { await H.api('POST', '/inv/wa/consent', { entityId: consent.entityId, version: consent.version, accept: true }); consent.granted = true; }
            await H.api('POST', `/inv/wa/expenses/${encodeURIComponent(d.id)}/request`, { toPhone, replyEmail, lang: lg });
            S.modal = null; H.toast(T('iwa_a_done')); await loadDetail(); reloadData(true);
        } catch (e) { if (bad(e, true)) return; go.disabled = false; go.textContent = T('iwa_a_go'); show(err(e)); }
    }
    async function autoCancel(id) {
        try { await H.api('POST', `/inv/wa/expenses/${encodeURIComponent(id)}/cancel`, {}); H.toast(T('iwa_a_cancelled')); await loadDetail(); } catch (e) { if (!bad(e)) loadDetail(); }
    }
    async function revoke() {
        const d = I.detail; const w = d && d.wa; S.modal = null; if (!d || !w || !w.auto) { H.render(); return; }
        try { await H.api('DELETE', `/inv/wa/consent/${encodeURIComponent(w.auto.consent.entityId)}`); H.toast(T('iwa_a_revoked')); } catch (e) { if (bad(e)) return; }
        await loadDetail();
    }

    // ---- clics y formularios que mi-inv.js nos pasa ----
    async function click(act, el) {
        const d = I.detail; const id = el.dataset.id; const v = el.dataset.value;
        switch (act) {
            case 'inv-wa-open': {
                if (!d || !d.wa) break;
                W.form = { phone: W.last[d.id] || (d.wa.manual && d.wa.manual.savedPhone) || '', lang: lang(), save: false, kind: v === 'reminder' ? 'reminder' : 'request' }; W.prep = null;
                S.modal = { type: 'inv-wa' }; H.render(); { const f = document.getElementById('mi-inv-wa-phone'); if (f) f.focus(); } break;
            }
            case 'inv-wa-edit': W.prep = null; H.render(); { const f = document.getElementById('mi-inv-wa-phone'); if (f) f.focus(); } break;
            case 'inv-wa-went': { const hint = document.getElementById('mi-inv-wa-hint'); if (hint) hint.textContent = T('iwa_p_went'); const b = document.getElementById('mi-inv-wa-done'); if (b) b.focus({ preventScroll: true }); break; } // el enlace se abre solo (sin preventDefault)
            case 'inv-wa-copy': await copyMessage(); break;
            case 'inv-wa-done': await done(); break;
            case 'inv-wa-auto-open': if (d && d.wa) { W.authForm = { phone: '', lang: lang() }; S.modal = { type: 'inv-wa-auto' }; H.render(); { const f = document.getElementById('mi-inv-wa-a-phone'); if (f) f.focus(); } } break;
            case 'inv-wa-auto-cancel': await autoCancel(id); break;
            case 'inv-wa-revoke-ask': S.modal = { type: 'inv-wa-revoke' }; H.render(); break;
            case 'inv-wa-revoke-do': await revoke(); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-wa-form') { submitManual(); return true; }
        if (form.id === 'mi-inv-wa-auto-form') { submitAuto(); return true; }
        return false;
    }
    function reset() { W.form = null; W.prep = null; W.last = {}; W.authForm = null; }
    return { load, card, modal, click, submit, reset, owns: (type) => /^inv-wa/.test(String(type || '')) };
};
})();
