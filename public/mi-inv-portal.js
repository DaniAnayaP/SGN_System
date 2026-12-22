// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · PIEZA 7: «PORTALES GUIADOS» (2026-12-23), dentro de la página /mi (App 2, «Umbral»), en el detalle de un gasto, en «Negocios» y en el directorio de comercios.
// Este archivo NO hace nada al cargarse: solo define window.MiInvPortal, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesPortalRoutes.js (/api/public/mi/inv/portal/*).
// Camino B de la factura: el comercio tiene SU PROPIO portal. SGN solo GUÍA: enseña la página del comercio, los pasos y los datos fiscales y del ticket listos para copiar (uno por uno o todos).
//   · SGN NO entra al portal por la persona, no guarda usuarios ni claves, no resuelve captchas, no abre ni lee la página del comercio (el enlace lo abre el navegador de la persona, en otra pestaña, sin mandar de dónde viene).
//   · Los datos para copiar salen de la razón social y del gasto que la página YA tiene; no se mandan a ningún lado ni se ponen en ninguna dirección. Lo copiado queda en el portapapeles del aparato: se avisa.
//   · «Ya la pedí» y «Ya tengo mi factura» usan lo de siempre del gasto: «Facturada» solo sale de subir un XML que coincida con lo capturado.
// Reglas de este archivo: todo texto del servidor o de la persona se escapa con esc() antes de pintarse; ningún dato fiscal viaja en un atributo del HTML (se busca en memoria al copiar).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        ipo_title: 'Pedir en el portal del comercio', ipo_card_text: 'Si el comercio tiene su propio portal de facturación, te guío paso a paso y te dejo tus datos listos para copiar. SGN no entra al portal por ti ni guarda tus claves.',
        ipo_card_off: 'Las guías de portales todavía no están abiertas. Mientras tanto puedes pedir la factura en la página del comercio, por correo o por WhatsApp.', ipo_card_btn: 'Ver la guía del portal',
        ipo_biz_btn: 'Guía paso a paso del portal', ipo_dir_btn: 'Guía paso a paso',
        ipo_s_title: 'Guía del portal de {name}', ipo_s_loading: 'Buscando la guía…', ipo_s_offline: 'Sin conexión: la guía necesita internet para abrirse.', ipo_s_closed: 'Las guías de portales todavía no están abiertas.',
        ipo_s_error: 'No pudimos abrir la guía. Intenta de nuevo en un momento.', ipo_s_none: 'Todavía no tenemos la página de facturación de este comercio. Búscalo en el directorio o guarda su página en «Negocios» y vuelve aquí.',
        ipo_s_find: 'Buscar en el directorio', ipo_close: 'Cerrar',
        ipo_warn: 'Vas a salir de SGN. El portal es del comercio ({host}): SGN no lo controla, no ve lo que captures ahí y nunca te pide ni guarda tus claves. Antes de escribir tus datos, revisa que la dirección sea la correcta.',
        ipo_insecure: 'Esta página no es segura (empieza con http). Piénsalo bien antes de escribir tus datos fiscales ahí.',
        ipo_src_curated: 'Pasos revisados por SGN el {date}.', ipo_src_stale: 'Estos pasos se revisaron el {date} y pueden estar desactualizados: si algo no coincide, avísanos abajo.',
        ipo_src_directory: 'SGN todavía no tiene una guía revisada de este portal: te damos los pasos generales con la página del directorio.', ipo_src_saved: 'Son pasos generales con la página que tú guardaste en «Negocios».',
        ipo_open_btn: 'Abrir el portal', ipo_open_hint: 'Se abre en otra pestaña. Regresa aquí para copiar tus datos.',
        ipo_f_title: 'Tus datos fiscales, listos para copiar', ipo_t_title: 'Los datos de tu ticket', ipo_ent_pick: 'Razón social con la que te facturan', ipo_ent_none: 'Todavía no tienes una razón social: agrégala primero en Facturas.',
        ipo_f_rfc: 'RFC', ipo_f_name: 'Nombre o razón social', ipo_f_zip: 'Código postal', ipo_f_regime: 'Régimen fiscal', ipo_f_use: 'Uso del CFDI', ipo_f_email: 'Correo', ipo_f_folio: 'Folio del ticket', ipo_f_date: 'Fecha de la compra', ipo_f_total: 'Total', ipo_f_payMethod: 'Forma de pago',
        ipo_copy: 'Copiar', ipo_copied: 'Copiado: {what}', ipo_copy_all: 'Copiar todo', ipo_copied_all: 'Copiaste todos tus datos', ipo_copy_fail: 'No se pudo copiar. Selecciona el dato y cópialo a mano.', ipo_empty: '—', ipo_no_email: 'Esta razón social no tiene correo: agrégalo si el portal lo pide.',
        ipo_clip: 'Lo que copias queda un rato en el portapapeles de tu aparato y otras aplicaciones pueden verlo. Al terminar, copia cualquier otra cosa.', ipo_no_expense: 'Los datos del ticket salen de tu gasto: abre esta guía desde el gasto para verlos.',
        ipo_check: 'Si el portal rechaza tus datos, compáralos con tu constancia de situación fiscal. [POR CONFIRMAR con contador]',
        ipo_p_title: 'Los pasos', ipo_p_done: '{n} de {total} listos', ipo_p_note: 'Nota de SGN: {note}',
        ipo_k_open: 'Abre el portal del comercio.', ipo_k_register: 'Si te lo pide, crea tu cuenta en el portal del comercio, con una clave solo tuya: SGN no la ve ni la guarda.',
        ipo_k_login: 'Entra con tu cuenta del comercio. Tu usuario y tu clave los escribes tú en su página: SGN no los ve ni los guarda.', ipo_k_ticket: 'Captura los datos de tu ticket que el portal pida (folio, fecha, total…). Cópialos de arriba.',
        ipo_k_fiscal: 'Captura tus datos fiscales. Cópialos uno por uno de arriba.', ipo_k_captcha: 'Cuando el portal pida la verificación («no soy un robot»), resuélvela tú. SGN no la resuelve por ti.',
        ipo_k_send: 'Revisa lo que escribiste y envía la solicitud en el portal.', ipo_k_wait: 'Espera: el comercio te manda la factura por correo o la deja para descargar. Puede tardar.',
        ipo_k_download: 'Descarga tu factura: el XML y el PDF.', ipo_k_attach: 'Súbelos aquí, en tu gasto, para que SGN revise que coincidan con lo capturado. Usa «Ya tengo mi factura».', ipo_k_other: 'Paso del comercio',
        ipo_a_asked: 'Ya la pedí', ipo_a_have: 'Ya tengo mi factura', ipo_asked_done: 'Listo: tu gasto quedó como «Pedida».',
        ipo_r_btn: 'Algo no coincide', ipo_r_title: '¿Qué no coincide?', ipo_r_link: 'La página ya no abre o no es esa', ipo_r_steps: 'Los pasos cambiaron', ipo_r_thanks: 'Gracias: ya avisamos a SGN para que la revise.', ipo_r_done: 'Ya avisaste de esto.', ipo_r_hint: 'Solo mandamos el nombre del comercio y lo que no coincide. Nada de tus datos.',
        i_e_PORTAL_OFF: 'Las guías de portales todavía no están abiertas.', i_e_PORTAL_REPORT_MAX: 'Ya avisaste de muchas guías. Gracias, SGN las está revisando.', i_e_PORTAL_KIND: 'No se pudo mandar el aviso.',
        m_inv_portal_open: 'Abre la guía del portal de este comercio: la página donde pedir la factura, los pasos y tus datos fiscales listos para copiar. SGN no entra al portal por ti ni guarda tus claves.', m_inv_portal_open_e: 'Compraste en una tienda que tiene su propio portal de facturación: abres la guía y vas copiando tu RFC y tu código postal.',
        m_inv_portal_biz: 'Abre la guía del portal de este negocio (con la página que guardaste o la del directorio).', m_inv_portal_biz_e: 'Quieres facturar en la gasolinera: abres la guía desde su ficha.',
        m_inv_portal_dir: 'Abre la guía paso a paso del portal de este comercio.', m_inv_portal_dir_e: 'Encontraste la tienda en el directorio y quieres ver cómo se pide su factura.',
        m_inv_portal_ent: 'Elige con qué razón social te facturan: los datos para copiar cambian a los de esa razón social.', m_inv_portal_ent_e: 'Tienes una razón social personal y otra de tu negocio: eliges la que vas a usar.',
        m_inv_portal_step: 'Marca el paso como hecho (solo para llevar tu cuenta; no se manda a ningún lado).', m_inv_portal_step_e: 'Ya abriste el portal y capturaste tu ticket: marcas esos dos.',
        m_inv_portal_copy: 'Copia este dato para pegarlo en el portal del comercio.', m_inv_portal_copy_e: 'Copias tu RFC y lo pegas en la casilla del portal.',
        m_inv_portal_copy_all: 'Copia todos los datos de la lista, uno por renglón, por si el portal deja pegar varios.', m_inv_portal_copy_all_e: 'Pegas todo en tus notas para ir tomando cada dato.',
        m_inv_portal_link: 'Abre la página del comercio en otra pestaña. SGN no la lee ni entra por ti.', m_inv_portal_link_e: 'Abres el portal de la tienda y regresas aquí para copiar tus datos.',
        m_inv_portal_asked: 'Marca tu gasto como «Pedida»: ya lo pediste en el portal y esperas la factura.', m_inv_portal_asked_e: 'Mandaste la solicitud en el portal: la marcas para que SGN te avise si se pasa el plazo.',
        m_inv_portal_have: 'Te lleva a subir el XML (y el PDF) de tu factura en este gasto. SGN revisa que coincida con lo capturado.', m_inv_portal_have_e: 'Descargaste tu factura del portal y la subes aquí.',
        m_inv_portal_report: 'Avisa a SGN que la guía no coincide con el portal: la página ya no abre o los pasos cambiaron.', m_inv_portal_report_e: 'El portal cambió y ya no pide lo que dice la guía: avisas para que la revisen.',
        m_inv_portal_report_link: 'Avisa que la página no abre o no es la del comercio.', m_inv_portal_report_link_e: 'El enlace lleva a una página que ya no existe.', m_inv_portal_report_steps: 'Avisa que los pasos del portal cambiaron.', m_inv_portal_report_steps_e: 'El portal ahora pide otro dato.',
    },
    en: {
        ipo_title: 'Request it on the business’s portal', ipo_card_text: 'If the business has its own invoicing portal, I guide you step by step and leave your tax data ready to copy. SGN does not enter the portal for you or keep your passwords.',
        ipo_card_off: 'Portal guides are not open yet. Meanwhile you can request the invoice on the business’s page, by email or by WhatsApp.', ipo_card_btn: 'See the portal guide',
        ipo_biz_btn: 'Step-by-step portal guide', ipo_dir_btn: 'Step-by-step guide',
        ipo_s_title: 'Portal guide for {name}', ipo_s_loading: 'Looking for the guide…', ipo_s_offline: 'No connection: the guide needs internet to open.', ipo_s_closed: 'Portal guides are not open yet.',
        ipo_s_error: 'We could not open the guide. Try again in a moment.', ipo_s_none: 'We do not have this business’s invoicing page yet. Look it up in the directory or save its page in “Businesses” and come back here.',
        ipo_s_find: 'Search the directory', ipo_close: 'Close',
        ipo_warn: 'You are about to leave SGN. The portal belongs to the business ({host}): SGN does not control it, cannot see what you type there and never asks for or keeps your passwords. Before typing your data, check that the address is the right one.',
        ipo_insecure: 'This page is not secure (it starts with http). Think twice before typing your tax data there.',
        ipo_src_curated: 'Steps reviewed by SGN on {date}.', ipo_src_stale: 'These steps were reviewed on {date} and may be out of date: if something does not match, let us know below.',
        ipo_src_directory: 'SGN does not have a reviewed guide for this portal yet: here are the general steps with the directory’s page.', ipo_src_saved: 'These are general steps with the page you saved in “Businesses”.',
        ipo_open_btn: 'Open the portal', ipo_open_hint: 'It opens in another tab. Come back here to copy your data.',
        ipo_f_title: 'Your tax data, ready to copy', ipo_t_title: 'Your ticket data', ipo_ent_pick: 'Tax profile to invoice', ipo_ent_none: 'You do not have a tax profile yet: add one first in Invoices.',
        ipo_f_rfc: 'RFC', ipo_f_name: 'Name or business name', ipo_f_zip: 'ZIP code', ipo_f_regime: 'Tax regime', ipo_f_use: 'CFDI use', ipo_f_email: 'Email', ipo_f_folio: 'Ticket number', ipo_f_date: 'Purchase date', ipo_f_total: 'Total', ipo_f_payMethod: 'Payment method',
        ipo_copy: 'Copy', ipo_copied: 'Copied: {what}', ipo_copy_all: 'Copy all', ipo_copied_all: 'You copied all your data', ipo_copy_fail: 'It could not be copied. Select the value and copy it by hand.', ipo_empty: '—', ipo_no_email: 'This tax profile has no email: add it if the portal asks for one.',
        ipo_clip: 'What you copy stays on your device’s clipboard for a while and other apps can see it. When you finish, copy anything else.', ipo_no_expense: 'Your ticket data comes from your expense: open this guide from the expense to see it.',
        ipo_check: 'If the portal rejects your data, compare it with your tax situation certificate. [TO BE CONFIRMED with an accountant]',
        ipo_p_title: 'The steps', ipo_p_done: '{n} of {total} done', ipo_p_note: 'SGN note: {note}',
        ipo_k_open: 'Open the business’s portal.', ipo_k_register: 'If it asks, create your account on the business’s portal, with a password only you know: SGN cannot see or keep it.',
        ipo_k_login: 'Sign in with your account at the business. You type your username and password on its page: SGN cannot see or keep them.', ipo_k_ticket: 'Enter the ticket data the portal asks for (number, date, total…). Copy it from above.',
        ipo_k_fiscal: 'Enter your tax data. Copy it one by one from above.', ipo_k_captcha: 'When the portal asks for the verification (“I am not a robot”), solve it yourself. SGN does not solve it for you.',
        ipo_k_send: 'Check what you typed and send the request on the portal.', ipo_k_wait: 'Wait: the business sends the invoice by email or leaves it to download. It can take a while.',
        ipo_k_download: 'Download your invoice: the XML and the PDF.', ipo_k_attach: 'Upload them here, in your expense, so SGN checks they match what you entered. Use “I have my invoice”.', ipo_k_other: 'Business step',
        ipo_a_asked: 'I requested it', ipo_a_have: 'I have my invoice', ipo_asked_done: 'Done: your expense is now “Requested”.',
        ipo_r_btn: 'Something does not match', ipo_r_title: 'What does not match?', ipo_r_link: 'The page no longer opens or is not that one', ipo_r_steps: 'The steps changed', ipo_r_thanks: 'Thanks: we let SGN know so they review it.', ipo_r_done: 'You already reported this.', ipo_r_hint: 'We only send the business name and what does not match. None of your data.',
        i_e_PORTAL_OFF: 'Portal guides are not open yet.', i_e_PORTAL_REPORT_MAX: 'You already reported many guides. Thanks, SGN is reviewing them.', i_e_PORTAL_KIND: 'The report could not be sent.',
        m_inv_portal_open: 'Opens this business’s portal guide: the page to request the invoice, the steps and your tax data ready to copy. SGN does not enter the portal for you or keep your passwords.', m_inv_portal_open_e: 'You bought at a store with its own invoicing portal: you open the guide and copy your RFC and ZIP code.',
        m_inv_portal_biz: 'Opens this business’s portal guide (with the page you saved or the directory’s).', m_inv_portal_biz_e: 'You want to invoice at the gas station: you open the guide from its card.',
        m_inv_portal_dir: 'Opens the step-by-step guide to this business’s portal.', m_inv_portal_dir_e: 'You found the store in the directory and want to see how its invoice is requested.',
        m_inv_portal_ent: 'Choose which tax profile is invoiced: the data to copy changes to that profile’s.', m_inv_portal_ent_e: 'You have a personal tax profile and one for your business: you pick the one to use.',
        m_inv_portal_step: 'Marks the step as done (only to keep your count; it is not sent anywhere).', m_inv_portal_step_e: 'You already opened the portal and entered your ticket: you mark those two.',
        m_inv_portal_copy: 'Copies this value to paste it on the business’s portal.', m_inv_portal_copy_e: 'You copy your RFC and paste it in the portal’s box.',
        m_inv_portal_copy_all: 'Copies every value in the list, one per line, in case the portal lets you paste several.', m_inv_portal_copy_all_e: 'You paste everything in your notes to take each value.',
        m_inv_portal_link: 'Opens the business’s page in another tab. SGN does not read it or enter for you.', m_inv_portal_link_e: 'You open the store’s portal and come back here to copy your data.',
        m_inv_portal_asked: 'Marks your expense as “Requested”: you already asked on the portal and are waiting for the invoice.', m_inv_portal_asked_e: 'You sent the request on the portal: you mark it so SGN warns you if the deadline passes.',
        m_inv_portal_have: 'Takes you to upload the XML (and the PDF) of your invoice in this expense. SGN checks it matches what you entered.', m_inv_portal_have_e: 'You downloaded your invoice from the portal and upload it here.',
        m_inv_portal_report: 'Tells SGN the guide does not match the portal: the page no longer opens or the steps changed.', m_inv_portal_report_e: 'The portal changed and no longer asks for what the guide says: you report it so they review it.',
        m_inv_portal_report_link: 'Reports that the page does not open or is not the business’s.', m_inv_portal_report_link_e: 'The link goes to a page that no longer exists.', m_inv_portal_report_steps: 'Reports that the portal’s steps changed.', m_inv_portal_report_steps_e: 'The portal now asks for another value.',
    },
};
const FISCAL = ['rfc', 'name', 'zip', 'regime', 'use', 'email'];
const TICKET = ['folio', 'date', 'total', 'payMethod'];
const OPEN_STATES = ['to_request', 'requested', 'problem'];
const MERCHANT_MAX = 80;

window.MiInvPortal = function MiInvPortal(deps) {
    const { H, I, S, T, esc, entById, entLabel, activeEntities, offline, err, bad, money, dayLabel, payName, regimeLabel, catalogName, doStatus, uploadOpen } = deps;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // lo que se ve (solo en memoria de esta página): la hoja de la guía abierta
    const P = { sheet: null };
    const line = (text, cls) => `<p class="mi-muted${cls ? ` ${cls}` : ''}" style="margin:0">${esc(text)}</p>`;
    const shell = (html) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal ipo-sheet" role="dialog" aria-modal="true">${html}</div></div>`;
    const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('ipo_s_loading'))}"></div></div>`;
    const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
    const status = () => (I.status && I.status.portal) || { on: false };
    const portalOn = () => !!status().on;
    const expenseOf = (sh) => (sh && sh.expenseId && I.detail && I.detail.expense && I.detail.expense.id === sh.expenseId ? I.detail.expense : null);

    // ---- el avance de los pasos: solo en esta pestaña (sessionStorage), nunca en el servidor ----
    const progKey = (sh) => `mi.ipo:${sh.expenseId || 0}:${(sh.data && sh.data.guide && sh.data.guide.host) || ''}`;
    function loadProg(sh) { try { const v = JSON.parse(sessionStorage.getItem(progKey(sh)) || '[]'); return Array.isArray(v) ? v.filter((n) => Number.isInteger(n) && n >= 0 && n < 40) : []; } catch { return []; } }
    function saveProg(sh) { try { sessionStorage.setItem(progKey(sh), JSON.stringify(sh.done)); } catch { /* sin almacenamiento: queda en memoria */ } }

    // ---- las tarjetas de entrada (detalle de un gasto, ficha de un negocio) y el botón del directorio ----
    function detailCard(e) {
        if (!e || e.incomplete || !OPEN_STATES.includes(e.status)) return '';
        const on = portalOn();
        return `<section class="mi-card" id="mi-inv-portal"><h2>${esc(T('ipo_title'))}</h2>${line(on ? T('ipo_card_text') : T('ipo_card_off'))}<button type="button" class="mi-btn ghost block" data-act="inv-portal-open" data-id="${esc(e.id)}"${on ? '' : ' disabled'}>${esc(T('ipo_card_btn'))}</button></section>`;
    }
    const bizButton = (name) => (name ? `<section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="inv-portal-biz" data-name="${esc(name)}"${portalOn() ? '' : ' disabled'}>${esc(T('ipo_biz_btn'))}</button></section>` : '');
    const dirButton = (name) => (name && portalOn() ? `<button type="button" class="mi-btn small ghost" data-act="inv-portal-dir" data-name="${esc(name)}">${esc(T('ipo_dir_btn'))}</button>` : '');

    // ---- abrir la guía de un comercio ----
    async function openGuide(merchant, expenseId) {
        const name = String(merchant || '').trim().slice(0, MERCHANT_MAX);
        const e = expenseId && I.detail && I.detail.expense && I.detail.expense.id === Number(expenseId) ? I.detail.expense : null;
        const ents = activeEntities();
        const entityId = e && ents.some((x) => x.id === e.entityId) ? e.entityId : ents.length ? ents[0].id : 0;
        const sh = { merchant: name, expenseId: e ? e.id : 0, entityId, phase: 'loading', data: null, error: '', done: [], reporting: false, busy: false };
        P.sheet = sh; S.modal = { type: 'inv-portal' }; H.render();
        if (offline()) { sh.phase = 'offline'; if (P.sheet === sh) H.render(); return; }
        try {
            sh.data = await H.api('GET', `/inv/portal/guide?merchant=${encodeURIComponent(name)}`);
            sh.phase = sh.data && sh.data.guide ? 'ready' : 'none';
            if (sh.phase === 'ready') sh.done = loadProg(sh);
        } catch (x) {
            if (bad(x, true)) return;
            sh.phase = x && x.code === 'PORTAL_OFF' ? 'closed' : x && x.code === 'OFFLINE' ? 'offline' : 'error'; sh.error = sh.phase === 'error' ? err(x) : '';
        }
        if (P.sheet === sh && S.modal && S.modal.type === 'inv-portal') H.render();
    }

    // ---- los datos para copiar (se arman en memoria; nunca van en un atributo del HTML) ----
    function valuesOf(sh) {
        const ent = entById(sh.entityId); const e = expenseOf(sh);
        const rows = {};
        if (ent) {
            rows.rfc = { show: ent.rfc, copy: ent.rfc }; rows.name = { show: ent.name, copy: ent.name }; rows.zip = { show: ent.zip, copy: ent.zip };
            rows.regime = { show: ent.regime ? regimeLabel(ent.regime) : '', copy: ent.regime || '' };
            rows.use = { show: ent.cfdiUse ? `${ent.cfdiUse} · ${catalogName(ent.cfdiUse)}` : '', copy: ent.cfdiUse || '' };
            rows.email = { show: ent.email || '', copy: ent.email || '' };
        }
        if (e) {
            rows.folio = { show: e.folio || '', copy: e.folio || '' }; rows.date = { show: dayLabel(e.purchasedOn), copy: dmy(e.purchasedOn) };
            rows.total = { show: money(e.amountCents), copy: (e.amountCents / 100).toFixed(2) }; rows.payMethod = { show: payName(e.payMethod), copy: payName(e.payMethod) };
        }
        return rows;
    }
    async function copyText(text) {
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch { /* sin permiso: se prueba el otro camino */ }
        try {
            const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
            const ok = document.execCommand('copy'); ta.remove(); return !!ok;
        } catch { return false; }
    }

    // ---- la hoja ----
    function dataRows(sh, keys, rows) {
        return keys.map((k) => {
            const r = rows[k]; const empty = !r || !r.copy;
            return `<div class="ipo-row"><div class="ipo-body"><span>${esc(T(`ipo_f_${k}`))}</span><b>${esc(empty ? T('ipo_empty') : r.show)}</b></div>${empty ? '' : `<button type="button" class="mi-btn ghost small" data-act="inv-portal-copy" data-key="${esc(k)}">${esc(T('ipo_copy'))}</button>`}</div>`;
        }).join('');
    }
    function sheetModal() {
        const sh = P.sheet; if (!sh) return '';
        const head = `<h2>${esc(T('ipo_s_title', { name: sh.merchant }))}</h2>`;
        const closeRow = `<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('ipo_close'))}</button></div>`;
        if (sh.phase === 'loading') return shell(`${head}${spin()}${closeRow}`);
        if (sh.phase === 'offline') return shell(`${head}${line(T('ipo_s_offline'))}${closeRow}`);
        if (sh.phase === 'closed') return shell(`${head}${line(T('ipo_s_closed'))}${closeRow}`);
        if (sh.phase === 'error') return shell(`${head}<p class="mi-err" role="alert">${esc(sh.error || T('ipo_s_error'))}</p>${closeRow}`);
        if (sh.phase === 'none') return shell(`${head}${line(T('ipo_s_none'))}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('ipo_close'))}</button><button type="button" class="mi-btn" data-act="inv-qr-dir">${esc(T('ipo_s_find'))}</button></div>`);
        const g = sh.data.guide;
        if (!/^https?:\/\//i.test(String(g.url || ''))) return shell(`${head}${line(T('ipo_s_none'))}${closeRow}`); // solo se enseña una liga http/https (el servidor ya la revisó; aquí otra vez)
        const e = expenseOf(sh); const ents = activeEntities(); const rows = valuesOf(sh);
        const needs = Array.isArray(g.needs) ? g.needs : [];
        const fiscal = FISCAL.filter((k) => needs.includes(k)); const ticket = TICKET.filter((k) => needs.includes(k));
        const srcLine = g.source === 'curated' ? (g.stale ? T('ipo_src_stale', { date: dayLabel(g.reviewedOn) }) : T('ipo_src_curated', { date: dayLabel(g.reviewedOn) })) : g.source === 'directory' ? T('ipo_src_directory') : T('ipo_src_saved');
        const link = `<a class="mi-btn block" data-act="inv-portal-link" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${esc(T('ipo_open_btn'))}</a>`;
        let body = `<div class="ipo-warn" role="note">${esc(T('ipo_warn', { host: g.host }))}</div>${g.secure ? '' : `<p class="mi-err" role="alert" style="margin:0">${esc(T('ipo_insecure'))}</p>`}${line(srcLine, g.stale ? 'ipo-stale' : '')}${link}${line(T('ipo_open_hint'))}`;
        if (ents.length > 1) body += `<h3 style="margin:.4rem 0 0">${esc(T('ipo_ent_pick'))}</h3><div class="inv-chips">${ents.map((x) => `<button type="button" data-act="inv-portal-ent" data-id="${esc(x.id)}" aria-pressed="${x.id === sh.entityId ? 'true' : 'false'}">${esc(entLabel(x))}</button>`).join('')}</div>`;
        if (!ents.length) body += line(T('ipo_ent_none'));
        else if (fiscal.length) body += `<h3 style="margin:.4rem 0 0">${esc(T('ipo_f_title'))}</h3>${dataRows(sh, fiscal, rows)}${rows.email && !rows.email.copy && fiscal.includes('email') ? line(T('ipo_no_email')) : ''}`;
        if (ticket.length) body += `<h3 style="margin:.4rem 0 0">${esc(T('ipo_t_title'))}</h3>${e ? dataRows(sh, ticket, rows) : line(T('ipo_no_expense'))}`;
        if (fiscal.length + (e ? ticket.length : 0) > 0 && ents.length) body += `<button type="button" class="mi-btn ghost block" data-act="inv-portal-copy-all">${esc(T('ipo_copy_all'))}</button>${line(T('ipo_clip'))}${line(T('ipo_check'))}`;
        const steps = g.steps || []; const doneN = steps.filter((_, i) => sh.done.includes(i)).length;
        body += `<h3 style="margin:.4rem 0 0">${esc(T('ipo_p_title'))}</h3>${line(T('ipo_p_done', { n: doneN, total: steps.length }))}<ol class="ipo-steps">${steps.map((s, i) => {
            const text = s.kind === 'other' ? '' : T(`ipo_k_${s.kind}`); const on = sh.done.includes(i);
            return `<li><button type="button" class="ipo-step" data-act="inv-portal-step" data-i="${i}" role="checkbox" aria-checked="${on ? 'true' : 'false'}"><span class="ipo-box" aria-hidden="true">${on ? '✓' : ''}</span><span class="ipo-txt"><b>${esc(s.kind === 'other' ? (s.note || T('ipo_k_other')) : text)}</b>${s.note && s.kind !== 'other' ? `<small>${esc(T('ipo_p_note', { note: s.note }))}</small>` : ''}</span></button></li>`;
        }).join('')}</ol>`;
        const open = e && OPEN_STATES.includes(e.status) && !e.incomplete;
        const acts = [];
        if (open && (e.status === 'to_request' || e.status === 'problem')) acts.push(`<button type="button" class="mi-btn block" data-act="inv-portal-asked"${sh.busy ? ' disabled' : ''}>${esc(T('ipo_a_asked'))}</button>`);
        if (open) acts.push(`<button type="button" class="mi-btn ${e.status === 'requested' ? '' : 'ghost'} block" data-act="inv-portal-have">${esc(T('ipo_a_have'))}</button>`);
        if (acts.length) body += `<div class="ipo-acts">${acts.join('')}</div>`;
        if (g.canReport) {
            const mine = sh.data.mine || {};
            if (sh.reporting) body += `<h3 style="margin:.4rem 0 0">${esc(T('ipo_r_title'))}</h3>${line(T('ipo_r_hint'))}<div class="ipo-acts"><button type="button" class="mi-btn ghost block" data-act="inv-portal-report-link"${mine.link || sh.busy ? ' disabled' : ''}>${esc(mine.link ? T('ipo_r_done') : T('ipo_r_link'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-portal-report-steps"${mine.steps || sh.busy ? ' disabled' : ''}>${esc(mine.steps ? T('ipo_r_done') : T('ipo_r_steps'))}</button></div>`;
            else body += `<button type="button" class="mi-btn ghost block" data-act="inv-portal-report">${esc(T('ipo_r_btn'))}</button>`;
        }
        return shell(`${head}${body}${closeRow}`);
    }
    function modal(m) { return m && m.type === 'inv-portal' ? sheetModal() : ''; }

    async function report(kind) {
        const sh = P.sheet; if (!sh || !sh.data || sh.busy) return;
        sh.busy = true; H.render();
        try { await H.api('POST', '/inv/portal/report', { merchant: sh.merchant, kind }); sh.data.mine = { ...(sh.data.mine || {}), [kind]: true }; H.toast(T('ipo_r_thanks')); }
        catch (x) { if (!bad(x, true)) H.toast(err(x)); }
        sh.busy = false; if (P.sheet === sh && S.modal && S.modal.type === 'inv-portal') H.render();
    }
    async function click(act, el) {
        const sh = P.sheet;
        switch (act) {
            case 'inv-portal-open': await openGuide(expenseNameOf(el.dataset.id), Number(el.dataset.id) || 0); break;
            case 'inv-portal-biz': case 'inv-portal-dir': await openGuide(el.dataset.name || '', 0); break;
            case 'inv-portal-ent': if (sh) { sh.entityId = Number(el.dataset.id) || sh.entityId; H.render(); } break;
            case 'inv-portal-step': if (sh) { const i = Number(el.dataset.i); sh.done = sh.done.includes(i) ? sh.done.filter((n) => n !== i) : [...sh.done, i]; saveProg(sh); H.render(); } break;
            case 'inv-portal-copy': {
                if (!sh) break; const k = String(el.dataset.key || ''); const r = valuesOf(sh)[k];
                if (!r || !r.copy) break;
                H.toast((await copyText(r.copy)) ? T('ipo_copied', { what: T(`ipo_f_${k}`) }) : T('ipo_copy_fail')); break;
            }
            case 'inv-portal-copy-all': {
                if (!sh || !sh.data || !sh.data.guide) break; const rows = valuesOf(sh); const needs = sh.data.guide.needs || [];
                const text = [...FISCAL, ...TICKET].filter((k) => needs.includes(k) && rows[k] && rows[k].copy).map((k) => `${T(`ipo_f_${k}`)}: ${rows[k].copy}`).join('\n');
                if (text) H.toast((await copyText(text)) ? T('ipo_copied_all') : T('ipo_copy_fail')); break;
            }
            case 'inv-portal-asked': {
                if (!sh || !sh.expenseId || sh.busy) break; const id = sh.expenseId; sh.busy = true; H.render();
                await doStatus(id, 'request'); sh.busy = false; S.modal = null; P.sheet = null; H.render(); break;
            }
            case 'inv-portal-have': S.modal = null; P.sheet = null; H.render(); uploadOpen(); break;
            case 'inv-portal-report': if (sh) { sh.reporting = true; H.render(); } break;
            case 'inv-portal-report-link': await report('link'); break;
            case 'inv-portal-report-steps': await report('steps'); break;
            default: break; // inv-portal-link: el enlace se abre solo, en otra pestaña
        }
    }
    // el nombre del comercio del gasto abierto (el detalle ya lo tiene en memoria)
    const expenseNameOf = (id) => (I.detail && I.detail.expense && String(I.detail.expense.id) === String(id) ? I.detail.expense.merchant : '');
    function reset() { P.sheet = null; }
    return { detailCard, bizButton, dirButton, modal, click, reset, owns: (type) => /^inv-portal/.test(String(type || '')), openGuide };
};
})();
