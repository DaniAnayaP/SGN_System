// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · PIEZA 4: «COMERCIOS CON SGN» (2026-12-23), dentro de la página /mi (App 2, «Umbral»), en el inicio de Facturas.
// Este archivo NO hace nada al cargarse: solo define window.MiInvQr, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesQrRoutes.js (/api/public/mi/inv/qr/*).
// Dos cosas, las dos APAGADAS hasta que SGN y el comercio las abran:
//   · «Facturar un ticket con QR»: la persona pega el enlace del QR de su ticket (o llega con «#factura=<código>» desde la página del QR), escribe el total, elige su razón social y pide. SGN crea su gasto «Pedida» y, cuando el comercio entrega,
//     queda «Facturada» con su XML y su PDF. Jamás se manda nada fuera de SGN y el servidor revisa todo otra vez.
//   · «Buscar un comercio»: el directorio compartido (solo datos públicos del comercio) y proponer uno nuevo (solo nombre y página https; nada de quien lo propone).
// La tarjeta sale siempre que Facturas esté abierto y la persona tenga una razón social. Reglas de este archivo: todo texto del servidor o de la persona se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        iqr_title: 'Facturar un ticket con QR',
        iqr_text: 'Si el ticket trae un QR de un comercio que usa SGN, pídele aquí su factura: llega en segundos, sin llenar su portal.',
        iqr_btn: 'Facturar un ticket', iqr_btn_dir: 'Buscar un comercio',
        iqr_c_title: 'Facturar un ticket con QR', iqr_c_link: 'Enlace o código del QR del ticket', iqr_c_link_ph: 'Pega aquí el enlace (…/tk/…)', iqr_c_hint: 'Es la dirección que sale al escanear el QR de tu ticket. Con el código corto no se puede.',
        iqr_c_look: 'Ver el ticket', iqr_c_busy: 'Buscando…', iqr_c_bad: 'No reconocimos ese enlace. Pega la dirección completa del QR (la que termina en 32 letras y números).',
        iqr_c_notfound: 'No encontramos ese ticket.', iqr_c_ticket: '{brand}{branch} · ticket {folio}', iqr_c_until: 'Se puede pedir hasta el {date}.',
        iqr_c_closed: 'Este comercio todavía no tiene la factura por QR. Pídela en su portal o en caja.', iqr_c_expired: 'Ya pasó el mes de este ticket: ya no se puede pedir su factura.', iqr_c_taken: 'Ya se pidió la factura de este ticket.',
        iqr_c_mine_pending: 'Ya pediste esta factura: el comercio la está preparando.', iqr_c_mine_delivered: 'Ya te la entregaron: búscala en tus gastos.', iqr_c_mine_rejected: 'El comercio rechazó tu pedido. Corrige tus datos y vuelve a pedir ({n} de {max}).',
        iqr_c_total: 'Total del ticket', iqr_c_total_hint: 'Escríbelo como sale en el ticket. Así sabemos que lo tienes en la mano.', iqr_c_ent: 'Razón social con la que te facturan', iqr_c_pay: 'Cómo pagaste',
        iqr_c_consent: 'Se le mandarán al comercio los datos de esta razón social (RFC, nombre, código postal, régimen y uso) para que emita la factura. SGN los borra a los 30 días. SGN no emite la factura ni la valida ante el SAT. [POR CONFIRMAR con abogado/contador]',
        iqr_c_go: 'Pedir la factura', iqr_c_go_again: 'Volver a pedir', iqr_c_asking: 'Pidiendo…', iqr_c_need_total: 'Escribe el total del ticket.', iqr_c_need_ent: 'Elige una razón social.', iqr_c_done: 'Listo: pedimos tu factura. Te avisamos aquí cuando llegue.',
        iqr_d_title: 'Buscar un comercio', iqr_d_hint: 'Escribe el nombre (al menos 2 letras). Aquí solo hay datos públicos del comercio.', iqr_d_q: 'Nombre del comercio', iqr_d_go: 'Buscar', iqr_d_none: 'No hay ese comercio en el directorio todavía.',
        iqr_d_sgn: 'Usa SGN: escanea el QR de su ticket y pide aquí la factura.', iqr_d_win_month: 'Se puede pedir en el mismo mes de la compra.', iqr_d_win_days: 'Se puede pedir hasta {n} días después.', iqr_d_open: 'Abrir su página',
        iqr_d_suggest: '¿No está? Propón un comercio', iqr_s_title: 'Proponer un comercio', iqr_s_hint: 'Solo mandamos el nombre y la página. No va tu nombre ni nada tuyo, y SGN lo revisa antes de publicarlo.', iqr_s_name: 'Nombre del comercio', iqr_s_url: 'Página para pedir la factura (https://…, opcional)',
        iqr_s_go: 'Proponer', iqr_s_busy: 'Mandando…', iqr_s_done: 'Gracias: SGN lo revisará.', iqr_s_bad_name: 'Escribe solo el nombre del lugar (sin correos, teléfonos ni ligas).', iqr_s_bad_url: 'La página debe empezar con https:// y no llevar usuario, clave ni números de IP.',
        iqr_close: 'Cerrar', iqr_loading: 'Cargando…',
        i_e_QR_CLOSED: 'La factura por QR todavía no está abierta para este comercio.', i_e_QR_EXPIRED: 'Ya pasó el mes de este ticket.', i_e_QR_TAKEN: 'Ya se pidió la factura de este ticket.', i_e_QR_TOTAL: 'El total no coincide con el del ticket.',
        i_e_QR_RETRY_MAX: 'Ya llegaste al máximo de intentos. Habla con el comercio.', i_e_QR_TOO_MANY: 'El comercio tiene demasiadas solicitudes por atender. Intenta más tarde.', i_e_QR_RATE: 'Demasiados intentos. Espera un rato.', i_e_QR_STATE: 'Ese cambio ya no aplica. Actualiza la pantalla.',
        i_e_QR_DIR_NAME: 'Escribe solo el nombre del lugar (sin correos, teléfonos ni ligas).', i_e_QR_DIR_URL: 'La página debe empezar con https:// y no llevar usuario, clave ni números de IP.', i_e_QR_DIR_FULL: 'El directorio llegó a su tope. Intenta más adelante.',
        i_pr_QR_REJECTED_DATA: 'El comercio dice que tus datos no están bien. Revisa tu razón social y vuelve a pedirla.', i_pr_QR_REJECTED_NOT_FOUND: 'El comercio no encontró tu compra. Revisa con ellos.', i_pr_QR_REJECTED_TOTAL: 'El comercio dice que el total no coincide.', i_pr_QR_REJECTED_OTHER: 'El comercio no pudo emitir esta factura.',
        i_lg_qr_asked: 'Pediste esta factura por el QR del ticket',
        m_inv_qr_open: 'Abre la hoja para pedir la factura de un ticket con QR: pegas el enlace del QR, escribes el total y eliges tu razón social.', m_inv_qr_open_e: 'Compraste en una cafetería que usa SGN y quieres tu factura sin ir a su portal.',
        m_inv_qr_look: 'Busca el ticket por el enlace del QR y te dice de qué comercio es y hasta cuándo se puede pedir. No pide nada todavía.', m_inv_qr_look_e: 'Pegas el enlace y ves que es de la cafetería y que puedes pedirla hasta fin de mes.',
        m_inv_qr_go: 'Pide la factura: SGN crea tu gasto «Pedida» y le manda al comercio los datos de la razón social que elegiste. Cuando el comercio la entrega, queda «Facturada».', m_inv_qr_go_e: 'Eliges tu razón social, tocas «Pedir la factura» y esperas unos segundos.',
        m_inv_qr_dir: 'Abre el directorio: busca un comercio por su nombre y te dice si usa SGN o cómo se pide su factura. Solo datos públicos del comercio.', m_inv_qr_dir_e: 'Quieres saber si la farmacia de tu colonia factura por QR.',
        m_inv_qr_search: 'Busca ese nombre en el directorio.', m_inv_qr_search_e: 'Escribes «farmacia» y ves los que hay.', m_inv_qr_suggest: 'Abre la hoja para proponer un comercio que no está. Solo mandas su nombre y su página; SGN lo revisa antes de publicarlo.', m_inv_qr_suggest_e: 'Tu papelería no sale: la propones.',
        m_inv_qr_suggest_go: 'Manda el comercio a SGN para que lo revise. No va ningún dato tuyo.', m_inv_qr_suggest_go_e: 'Ya escribiste el nombre y la página.',
    },
    en: {
        iqr_title: 'Invoice a ticket with QR',
        iqr_text: 'If the ticket has a QR from a business that uses SGN, request its invoice here: it arrives in seconds, no portal to fill in.',
        iqr_btn: 'Invoice a ticket', iqr_btn_dir: 'Find a business',
        iqr_c_title: 'Invoice a ticket with QR', iqr_c_link: 'Link or code of the ticket’s QR', iqr_c_link_ph: 'Paste the link here (…/tk/…)', iqr_c_hint: 'It is the address you get when you scan your ticket’s QR. The short code does not work.',
        iqr_c_look: 'See the ticket', iqr_c_busy: 'Looking…', iqr_c_bad: 'We did not recognize that link. Paste the full QR address (it ends in 32 letters and numbers).',
        iqr_c_notfound: 'We could not find that ticket.', iqr_c_ticket: '{brand}{branch} · ticket {folio}', iqr_c_until: 'It can be requested until {date}.',
        iqr_c_closed: 'This business does not have QR invoicing yet. Request it on its portal or at the counter.', iqr_c_expired: 'This ticket’s month has passed: its invoice can no longer be requested.', iqr_c_taken: 'The invoice for this ticket was already requested.',
        iqr_c_mine_pending: 'You already requested this invoice: the business is preparing it.', iqr_c_mine_delivered: 'It was already delivered: find it in your expenses.', iqr_c_mine_rejected: 'The business rejected your request. Fix your data and request again ({n} of {max}).',
        iqr_c_total: 'Ticket total', iqr_c_total_hint: 'Type it as printed on the ticket. That is how we know you have it in hand.', iqr_c_ent: 'Tax profile to invoice', iqr_c_pay: 'How you paid',
        iqr_c_consent: 'The business will receive this tax profile’s data (RFC, name, ZIP, regime and use) to issue the invoice. SGN deletes it after 30 days. SGN does not issue the invoice or validate it with the SAT. [TO BE CONFIRMED with lawyer/accountant]',
        iqr_c_go: 'Request the invoice', iqr_c_go_again: 'Request again', iqr_c_asking: 'Requesting…', iqr_c_need_total: 'Type the ticket total.', iqr_c_need_ent: 'Choose a tax profile.', iqr_c_done: 'Done: we requested your invoice. We will tell you here when it arrives.',
        iqr_d_title: 'Find a business', iqr_d_hint: 'Type the name (at least 2 letters). There is only public data about the business here.', iqr_d_q: 'Business name', iqr_d_go: 'Search', iqr_d_none: 'That business is not in the directory yet.',
        iqr_d_sgn: 'Uses SGN: scan the QR on its ticket and request the invoice here.', iqr_d_win_month: 'It can be requested within the month of the purchase.', iqr_d_win_days: 'It can be requested up to {n} days later.', iqr_d_open: 'Open its page',
        iqr_d_suggest: 'Not there? Suggest a business', iqr_s_title: 'Suggest a business', iqr_s_hint: 'We only send the name and the page. Your name or anything of yours does not go, and SGN reviews it before publishing.', iqr_s_name: 'Business name', iqr_s_url: 'Page to request the invoice (https://…, optional)',
        iqr_s_go: 'Suggest', iqr_s_busy: 'Sending…', iqr_s_done: 'Thanks: SGN will review it.', iqr_s_bad_name: 'Type only the name of the place (no emails, phones or links).', iqr_s_bad_url: 'The page must start with https:// and carry no user, password or IP numbers.',
        iqr_close: 'Close', iqr_loading: 'Loading…',
        i_e_QR_CLOSED: 'QR invoicing is not open for this business yet.', i_e_QR_EXPIRED: 'This ticket’s month has passed.', i_e_QR_TAKEN: 'The invoice for this ticket was already requested.', i_e_QR_TOTAL: 'The total does not match the ticket.',
        i_e_QR_RETRY_MAX: 'You reached the maximum attempts. Talk to the business.', i_e_QR_TOO_MANY: 'The business has too many requests to handle. Try again later.', i_e_QR_RATE: 'Too many attempts. Wait a while.', i_e_QR_STATE: 'That change no longer applies. Refresh the screen.',
        i_e_QR_DIR_NAME: 'Type only the name of the place (no emails, phones or links).', i_e_QR_DIR_URL: 'The page must start with https:// and carry no user, password or IP numbers.', i_e_QR_DIR_FULL: 'The directory reached its limit. Try again later.',
        i_pr_QR_REJECTED_DATA: 'The business says your data is not right. Check your tax profile and request it again.', i_pr_QR_REJECTED_NOT_FOUND: 'The business did not find your purchase. Check with them.', i_pr_QR_REJECTED_TOTAL: 'The business says the total does not match.', i_pr_QR_REJECTED_OTHER: 'The business could not issue this invoice.',
        i_lg_qr_asked: 'You requested this invoice with the ticket’s QR',
        m_inv_qr_open: 'Opens the sheet to request the invoice of a ticket with QR: you paste the QR link, type the total and choose your tax profile.', m_inv_qr_open_e: 'You bought at a café that uses SGN and want your invoice without going to its portal.',
        m_inv_qr_look: 'Looks the ticket up by the QR link and tells you which business it is from and until when it can be requested. It requests nothing yet.', m_inv_qr_look_e: 'You paste the link and see it is from the café and can be requested until month end.',
        m_inv_qr_go: 'Requests the invoice: SGN creates your “Requested” expense and sends the business the data of the tax profile you chose. When the business delivers it, it becomes “Invoiced”.', m_inv_qr_go_e: 'You pick your tax profile, tap “Request the invoice” and wait a few seconds.',
        m_inv_qr_dir: 'Opens the directory: look up a business by name and see whether it uses SGN or how its invoice is requested. Only public data about the business.', m_inv_qr_dir_e: 'You want to know whether your neighborhood pharmacy invoices by QR.',
        m_inv_qr_search: 'Looks that name up in the directory.', m_inv_qr_search_e: 'You type “pharmacy” and see which ones there are.', m_inv_qr_suggest: 'Opens the sheet to suggest a business that is not there. You only send its name and page; SGN reviews it before publishing.', m_inv_qr_suggest_e: 'Your stationery shop is missing: you suggest it.',
        m_inv_qr_suggest_go: 'Sends the business to SGN for review. No data of yours goes.', m_inv_qr_suggest_go_e: 'You already typed the name and the page.',
    },
};
const PAY = ['cash', 'debit', 'credit', 'transfer', 'other'];
const TOKEN_IN = /([a-f0-9]{32})/i;

window.MiInvQr = function MiInvQr(deps) {
    const { H, I, S, T, esc, entLabel, activeEntities, offline, err, bad, reloadData, portalBtn } = deps;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // lo que se ve (solo en memoria de esta página): la hoja de pedir, la del directorio y la de proponer
    const Q = { form: null, dir: null, sug: null };
    const line = (text) => `<p class="mi-muted" style="margin:0">${esc(text)}</p>`;
    const shell = (html, formId) => (formId
        ? `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="${formId}" role="dialog" aria-modal="true" novalidate>${html}</form></div>`
        : `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${html}</div></div>`);
    const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('iqr_loading'))}"></div></div>`;
    const tokenOf = (raw) => { const m = TOKEN_IN.exec(String(raw || '')); return m ? m[1].toLowerCase() : ''; };
    const dateText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

    // ---- la tarjeta del inicio de Facturas ----
    function card() {
        if (!activeEntities().length) return '';
        return `<section class="mi-card" id="mi-inv-qr"><h2>${esc(T('iqr_title'))}</h2>${line(T('iqr_text'))}<div class="mi-actions"><button type="button" class="mi-btn" data-act="inv-qr-open">${esc(T('iqr_btn'))}</button><button type="button" class="mi-btn ghost" data-act="inv-qr-dir">${esc(T('iqr_btn_dir'))}</button></div></section>`;
    }

    // ---- pedir la factura de un ticket ----
    const blank = (token) => ({ token: token || '', link: token ? `…/tk/${token}` : '', phase: 'link', info: null, total: '', entityId: 0, payMethod: 'cash', error: '', busy: false });
    function openClaim(token) { Q.form = blank(token); S.modal = { type: 'inv-qr-claim' }; H.render(); if (token) lookup(); }
    async function lookup() {
        const f = Q.form; if (!f || f.busy) return;
        const input = document.getElementById('mi-inv-qr-link'); const raw = input ? input.value : f.link;
        f.link = raw; const token = tokenOf(raw);
        if (!token) { f.error = T('iqr_c_bad'); H.render(); return; }
        if (offline()) { f.error = T('iqr_c_notfound'); H.render(); return; }
        f.busy = true; f.error = ''; f.token = token; H.render();
        try {
            f.info = await H.api('GET', `/inv/qr/lookup?token=${encodeURIComponent(token)}`);
            f.phase = 'ask'; f.busy = false;
            const ents = activeEntities(); if (!f.entityId && ents.length === 1) f.entityId = ents[0].id;
        } catch (e) { f.busy = false; if (bad(e, true)) return; f.error = e && e.code === 'NOT_FOUND' ? T('iqr_c_notfound') : err(e); }
        if (Q.form === f && S.modal && S.modal.type === 'inv-qr-claim') H.render();
    }
    function claimModal() {
        const f = Q.form; if (!f) return '';
        if (f.phase === 'link') {
            return shell(`<h2>${esc(T('iqr_c_title'))}</h2>${line(T('iqr_c_hint'))}<div class="mi-field"><label for="mi-inv-qr-link">${esc(T('iqr_c_link'))}</label><input id="mi-inv-qr-link" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(T('iqr_c_link_ph'))}" value="${esc(f.link)}"></div>
                <p class="mi-err" role="alert"${f.error ? '' : ' hidden'}>${esc(f.error)}</p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" data-act="inv-qr-lookup"${f.busy ? ' disabled' : ''}>${esc(T(f.busy ? 'iqr_c_busy' : 'iqr_c_look'))}</button></div>`, 'mi-inv-qr-form');
        }
        const info = f.info || {}; const mine = info.request || null;
        const head = `<h2>${esc(T('iqr_c_title'))}</h2><p style="margin:0"><b>${esc(T('iqr_c_ticket', { brand: info.brand || '—', branch: info.branch ? ` · ${info.branch}` : '', folio: info.folio || '—' }))}</b></p>`;
        const stop = (key) => shell(`${head}${line(T(key))}<div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('iqr_close'))}</button></div>`);
        if (info.state === 'closed') return stop('iqr_c_closed');
        if (info.state === 'expired') return stop('iqr_c_expired');
        const canRetry = mine && mine.state === 'rejected' && mine.attempts < (info.maxAttempts || 3);
        if (mine && !canRetry) return stop(mine.state === 'delivered' ? 'iqr_c_mine_delivered' : mine.state === 'rejected' ? 'iqr_c_taken' : 'iqr_c_mine_pending');
        if (!mine && info.taken) return stop('iqr_c_taken');
        const ents = activeEntities();
        const entSel = `<div class="mi-field"><label for="mi-inv-qr-ent">${esc(T('iqr_c_ent'))}</label><select id="mi-inv-qr-ent"><option value="">—</option>${ents.map((e) => `<option value="${esc(e.id)}"${Number(f.entityId) === e.id ? ' selected' : ''}>${esc(entLabel(e))}</option>`).join('')}</select></div>`;
        const paySel = `<div class="mi-field"><label for="mi-inv-qr-pay">${esc(T('iqr_c_pay'))}</label><select id="mi-inv-qr-pay">${PAY.map((p) => `<option value="${p}"${f.payMethod === p ? ' selected' : ''}>${esc(T(`i_p_${p}`))}</option>`).join('')}</select></div>`;
        return shell(`${head}${line(T('iqr_c_until', { date: dateText(info.expiresOn) }))}${canRetry ? `<p class="mi-muted" style="margin:.3rem 0 0">${esc(T('iqr_c_mine_rejected', { n: mine.attempts, max: info.maxAttempts || 3 }))}</p>` : ''}
            <div class="mi-field"><label for="mi-inv-qr-total">${esc(T('iqr_c_total'))}</label><input id="mi-inv-qr-total" type="text" inputmode="decimal" autocomplete="off" value="${esc(f.total)}"><small class="mi-muted">${esc(T('iqr_c_total_hint'))}</small></div>
            ${entSel}${paySel}<p class="mi-muted" style="margin:.3rem 0 0">${esc(T('iqr_c_consent'))}</p>
            <p class="mi-err" id="mi-inv-qr-err" role="alert"${f.error ? '' : ' hidden'}>${esc(f.error)}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" id="mi-inv-qr-go" data-act="inv-qr-go">${esc(T(canRetry ? 'iqr_c_go_again' : 'iqr_c_go'))}</button></div>`, 'mi-inv-qr-form');
    }
    async function submitClaim() {
        const f = Q.form; if (!f) return;
        if (f.phase === 'link') { await lookup(); return; }
        const go = document.getElementById('mi-inv-qr-go'); const errEl = document.getElementById('mi-inv-qr-err'); if (!go || !errEl) return;
        const show = (text) => { errEl.textContent = text; errEl.hidden = false; };
        errEl.hidden = true;
        f.total = (document.getElementById('mi-inv-qr-total') || {}).value || ''; f.entityId = Number((document.getElementById('mi-inv-qr-ent') || {}).value) || 0; f.payMethod = (document.getElementById('mi-inv-qr-pay') || {}).value || 'cash';
        if (!String(f.total).trim()) { show(T('iqr_c_need_total')); return; }
        if (!f.entityId) { show(T('iqr_c_need_ent')); return; }
        if (offline()) { show(T('iqr_c_notfound')); return; }
        go.disabled = true; go.textContent = T('iqr_c_asking');
        try {
            await H.api('POST', '/inv/qr/claim', { token: f.token, total: f.total, entityId: f.entityId, payMethod: f.payMethod });
            S.modal = null; Q.form = null; H.toast(T('iqr_c_done'));
            if (reloadData) await reloadData(true); H.render();
        } catch (e) { if (bad(e, true)) return; go.disabled = false; go.textContent = T('iqr_c_go'); show(e && e.code === 'QR_TOTAL' ? T('i_e_QR_TOTAL') : err(e)); }
    }

    // ---- el directorio ----
    async function search() {
        const d = Q.dir; if (!d || d.busy) return;
        const input = document.getElementById('mi-inv-qr-q'); d.q = input ? input.value : d.q;
        if (String(d.q).trim().length < 2) { d.items = null; H.render(); return; }
        d.busy = true; d.error = ''; H.render();
        try { d.items = (await H.api('GET', `/inv/qr/directory?q=${encodeURIComponent(d.q.trim().slice(0, 80))}`)).items || []; } catch (e) { if (bad(e, true)) return; d.error = err(e); d.items = null; }
        d.busy = false; if (Q.dir === d && S.modal && S.modal.type === 'inv-qr-dir') H.render();
    }
    function winText(it) { return it.windowKind === 'month' ? T('iqr_d_win_month') : it.windowKind === 'days' && it.windowDays ? T('iqr_d_win_days', { n: it.windowDays }) : ''; }
    function dirModal() {
        const d = Q.dir; if (!d) return '';
        let results = '';
        if (d.busy) results = spin();
        else if (d.items) {
            results = d.items.length
                ? `<ul class="inv-events">${d.items.map((it) => `<li><b>${esc(it.name)}</b>${it.kind === 'sgn' ? `<span>${esc(T('iqr_d_sgn'))}</span>` : `${winText(it) ? `<span>${esc(winText(it))}</span>` : ''}${it.url ? `<a class="mi-btn small ghost" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(T('iqr_d_open'))}</a>` : ''}${it.url && portalBtn ? portalBtn(it.name) : ''}`}</li>`).join('')}</ul>`
                : line(T('iqr_d_none'));
        }
        return shell(`<h2>${esc(T('iqr_d_title'))}</h2>${line(T('iqr_d_hint'))}<div class="mi-field"><label for="mi-inv-qr-q">${esc(T('iqr_d_q'))}</label><input id="mi-inv-qr-q" type="text" autocomplete="off" maxlength="80" value="${esc(d.q)}"></div>
            <p class="mi-err" role="alert"${d.error ? '' : ' hidden'}>${esc(d.error)}</p>${results}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="inv-qr-suggest">${esc(T('iqr_d_suggest'))}</button><button type="submit" class="mi-btn" data-act="inv-qr-search">${esc(T('iqr_d_go'))}</button></div>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('iqr_close'))}</button></div>`, 'mi-inv-qr-dform');
    }
    function suggestModal() {
        const s = Q.sug; if (!s) return '';
        return shell(`<h2>${esc(T('iqr_s_title'))}</h2>${line(T('iqr_s_hint'))}<div class="mi-field"><label for="mi-inv-qr-sn">${esc(T('iqr_s_name'))}</label><input id="mi-inv-qr-sn" type="text" autocomplete="off" maxlength="80" value="${esc(s.name)}"></div>
            <div class="mi-field"><label for="mi-inv-qr-su">${esc(T('iqr_s_url'))}</label><input id="mi-inv-qr-su" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" value="${esc(s.url)}"></div>
            <p class="mi-err" id="mi-inv-qr-serr" role="alert"${s.error ? '' : ' hidden'}>${esc(s.error)}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" id="mi-inv-qr-sgo" data-act="inv-qr-suggest-go">${esc(T('iqr_s_go'))}</button></div>`, 'mi-inv-qr-sform');
    }
    async function submitSuggest() {
        const s = Q.sug; if (!s) return;
        const go = document.getElementById('mi-inv-qr-sgo'); const errEl = document.getElementById('mi-inv-qr-serr'); if (!go || !errEl) return;
        const show = (text) => { errEl.textContent = text; errEl.hidden = false; };
        errEl.hidden = true;
        s.name = (document.getElementById('mi-inv-qr-sn') || {}).value || ''; s.url = (document.getElementById('mi-inv-qr-su') || {}).value || '';
        if (offline()) { show(T('iqr_c_notfound')); return; }
        go.disabled = true; go.textContent = T('iqr_s_busy');
        try { await H.api('POST', '/inv/qr/directory/suggest', { name: s.name, url: s.url }); S.modal = null; Q.sug = null; H.toast(T('iqr_s_done')); H.render(); }
        catch (e) { if (bad(e, true)) return; go.disabled = false; go.textContent = T('iqr_s_go'); show(e && e.code === 'QR_DIR_NAME' ? T('iqr_s_bad_name') : e && e.code === 'QR_DIR_URL' ? T('iqr_s_bad_url') : err(e)); }
    }

    function modal(m) {
        if (m.type === 'inv-qr-claim') return claimModal();
        if (m.type === 'inv-qr-dir') return dirModal();
        if (m.type === 'inv-qr-suggest') return suggestModal();
        return '';
    }
    async function click(act) {
        switch (act) {
            case 'inv-qr-open': openClaim(''); break;
            case 'inv-qr-lookup': await lookup(); break;
            case 'inv-qr-go': await submitClaim(); break;
            case 'inv-qr-dir': Q.dir = { q: '', items: null, busy: false, error: '' }; S.modal = { type: 'inv-qr-dir' }; H.render(); break;
            case 'inv-qr-search': await search(); break;
            case 'inv-qr-suggest': Q.sug = { name: (Q.dir && Q.dir.q) || '', url: '', error: '' }; S.modal = { type: 'inv-qr-suggest' }; H.render(); break;
            case 'inv-qr-suggest-go': await submitSuggest(); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-qr-form') { submitClaim(); return true; }
        if (form.id === 'mi-inv-qr-dform') { search(); return true; }
        if (form.id === 'mi-inv-qr-sform') { submitSuggest(); return true; }
        return false;
    }
    // La página del QR manda a /mi#factura=<código>: se quita de la barra de direcciones (para que no se quede ahí) y se abre la hoja de pedir con el ticket ya buscado
    function afterMe() {
        const m = /^#factura=([a-f0-9]{32})$/i.exec(location.hash || '');
        if (!m) return false;
        try { history.replaceState(null, '', location.pathname + location.search); } catch { /* sin historial */ }
        return m[1].toLowerCase();
    }
    function reset() { Q.form = null; Q.dir = null; Q.sug = null; }
    return { card, modal, click, submit, reset, afterMe, openClaim, owns: (type) => /^inv-qr/.test(String(type || '')) };
};
})();
