// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · «NEGOCIOS» (Daniel, 2026-12-22: «Negocios son la infinidad de posibles lugares donde se compra»), dentro de la página /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiInvBiz, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesBizRoutes.js (/api/public/mi/inv/merchants*).
//   · La lista se arma sola con los comercios de los gastos (y suma lo que la persona guarda y los plazos propios). Cada negocio dice cuántos gastos tiene y cuántos faltan por pedir, vencidos, con problema y facturados (mismas cuentas del Resumen).
//   · En cada negocio la persona puede guardar CÓMO PEDIR SU FACTURA (página, WhatsApp, correo y una nota) y cambiar su PLAZO (el mismo mecanismo de «Mis reglas y plazos»). Es su libreta de apoyo: SGN no se comunica con el negocio.
//   · Se pide en vivo (sin copia en el aparato) y hace falta internet. Todo texto del servidor o de la persona se escapa con esc() antes de pintarse; los enlaces solo son http(s), wa.me o mailto.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const NOTE_MAX = 300; const NAME_MAX = 80; const PAGE = 30; const LIST_STEP = 50;
const WINDOW_MODES = ['month', 'days', 'none'];

const TXT = {
    es: {
        biz_title: 'Negocios', biz_btn: 'Mis negocios', biz_intro: 'Los lugares donde compras. Aparecen solos cuando capturas un gasto; también puedes agregarlos tú.',
        biz_add: '＋ Agregar negocio', biz_search: 'Buscar un negocio', biz_search_ph: 'Escribe el nombre', biz_more: 'Ver más negocios',
        biz_empty: 'Aún no hay negocios. Aparecen solos cuando capturas un gasto, o los puedes agregar tú.', biz_empty_search: 'Ningún negocio se llama así.',
        biz_offline: 'Sin conexión. Para ver tus negocios hace falta internet.', biz_load_err: 'No se pudieron cargar tus negocios. Intenta de nuevo.', biz_gone: 'Este negocio ya no está.',
        biz_n_exp: '{n} gastos', biz_n_exp_one: '1 gasto', biz_no_exp: 'Sin gastos todavía', biz_last: 'Última compra: {date}', biz_limit: 'Tienes {n} de {max} negocios guardados.',
        biz_p_open: '{n} por pedir', biz_p_overdue_one: '1 vencido', biz_p_overdue: '{n} vencidos', biz_p_problem: '{n} con problema', biz_p_invoiced_one: '1 facturado', biz_p_invoiced: '{n} facturados', biz_p_noinv: '{n} sin factura',
        biz_c_web: 'Página', biz_c_wa: 'WhatsApp', biz_c_mail: 'Correo', biz_c_note: 'Nota', biz_win_line: 'Plazo: {rule}', biz_win_usual: 'el de siempre',
        biz_add_title: 'Agregar un negocio', biz_add_intro: 'Para un lugar donde todavía no compras. Solo el nombre es obligatorio; lo demás lo puedes llenar después.',
        biz_f_name: 'Nombre del negocio', biz_f_web: 'Página web', biz_f_web_ph: 'tienda.com/facturas', biz_f_wa: 'WhatsApp', biz_f_wa_ph: '52 55 1234 5678', biz_f_wa_hint: 'Solo el número, con código de país. Si escribes 10 dígitos se toma como número de México (+52).',
        biz_f_mail: 'Correo', biz_f_mail_ph: 'facturas@tienda.com', biz_f_note: 'Nota', biz_f_note_ph: 'Por ejemplo: pedirla en caja con tu ticket', biz_f_note_hint: 'Máximo 300 letras. No escribas números de tarjeta.',
        biz_save: 'Guardar', biz_saving: 'Guardando…', biz_cancel: 'Cancelar',
        biz_how_title: 'Cómo pedir su factura', biz_how_hint: 'Anota dónde o cómo se pide la factura en este negocio. Son tus datos de apoyo; SGN no se comunica con el negocio.',
        biz_how_empty: 'Aún no guardas nada de este negocio.', biz_how_save_btn: 'Guardar cómo pedir su factura', biz_edit: 'Editar', biz_open: 'Abrir', biz_rm: 'Quitar lo guardado',
        biz_saved: 'Guardado.', biz_added: 'Negocio guardado.', biz_exists: 'Ya lo tenías: aquí está.', biz_removed: 'Se quitó lo guardado.',
        biz_rm_ask: '¿Quitar lo que guardaste de este negocio? Tus gastos y su plazo se quedan como están.', biz_rm_do: 'Quitar',
        biz_win_title: 'Plazo para pedir la factura', biz_win_own: 'Plazo de este negocio: {rule}.', biz_win_none: 'Usa el de siempre: el de su categoría o, si no hay, el último día del mes de la compra.',
        biz_win_change: 'Cambiar plazo para este negocio', biz_win_default: 'Usar el de siempre', biz_win_hint: 'Se aplica a los gastos nuevos de este negocio; los que ya capturaste conservan su fecha límite.',
        biz_win_mode: 'Plazo', biz_win_days: 'Días después de la compra (1 a 400)', biz_win_save: 'Guardar el plazo', biz_win_saved: 'Plazo guardado.', biz_win_reset: 'Ahora usa el plazo de siempre.',
        biz_exp_title: 'Sus gastos ({n})', biz_exp_none: 'Aún no hay gastos de este negocio.', biz_exp_more: 'Ver más gastos', biz_capture: '＋ Capturar un gasto aquí', biz_capture_noent: 'Para capturar un gasto primero registra un RFC, en «Mi RFC» o en «Mis RFC».',
        i_e_BIZ_WEB: 'Escribe una página que empiece con http o https (por ejemplo, tienda.com/facturas).', i_e_BIZ_PHONE: 'El WhatsApp debe llevar solo el número, de 8 a 15 dígitos.', i_e_BIZ_NOTE: 'La nota es muy larga (máximo 300 letras) o no es texto.',
        i_e_BIZ_FIELDS: 'Hay datos que no se pueden guardar.', i_e_TOO_MANY_BIZ: 'Llegaste al máximo de negocios guardados (200). Quita alguno para agregar otro.',
        i_lg_biz_added: 'Negocio guardado', i_lg_biz_changed: 'Cambió lo guardado de un negocio', i_lg_biz_removed: 'Se quitó lo guardado de un negocio',
        m_inv_biz: 'Abre la lista de los lugares donde compras: ahí ves cuántos gastos tienes en cada uno, guardas cómo pedir su factura y cambias su plazo.', m_inv_biz_e: 'Para saber en qué negocios te falta pedir factura.',
        m_inv_biz_open: 'Abre este negocio: sus gastos, cómo pedir su factura y su plazo.', m_inv_biz_open_e: 'Para ver todo lo de una gasolinera o una tienda en un solo lugar.',
        m_inv_biz_add: 'Agrega un negocio donde todavía no compras, para dejar anotado cómo pedir su factura.', m_inv_biz_add_e: 'Una tienda nueva a la que vas a ir.',
        m_inv_biz_more: 'Muestra más.', m_inv_biz_more_e: 'Cuando la lista es larga.',
        m_inv_biz_back: 'Regresa a la pantalla anterior.', m_inv_biz_back_e: 'Para volver a la lista de negocios.',
        m_inv_biz_edit: 'Abre los datos para escribirlos o cambiarlos: página, WhatsApp, correo y nota.', m_inv_biz_edit_e: 'Anotar que la factura se pide por WhatsApp.',
        m_inv_biz_cancel: 'Cierra sin guardar lo que escribiste.', m_inv_biz_cancel_e: 'Si te equivocaste de negocio.',
        m_inv_biz_save: 'Guarda lo que escribiste de este negocio: nombre, página, WhatsApp, correo y nota.', m_inv_biz_save_e: 'Dejar anotado el WhatsApp de la gasolinera.',
        m_inv_biz_win_save: 'Guarda el plazo de este negocio. Vale para los gastos nuevos; los que ya capturaste conservan su fecha límite.', m_inv_biz_win_save_e: 'Treinta días para esta tienda.',
        m_inv_biz_rm: 'Quita lo que guardaste de este negocio (página, WhatsApp, correo y nota). No borra tus gastos ni su plazo.', m_inv_biz_rm_e: 'Cuando el negocio cambió de página.',
        m_inv_biz_win: 'Cambia el plazo para pedir la factura en este negocio (solo en el mes, cierto número de días o sin límite).', m_inv_biz_win_e: 'Una tienda que te deja pedirla 30 días después.',
        m_inv_biz_win_default: 'Quita el plazo propio de este negocio: vuelve a valer el de siempre.', m_inv_biz_win_default_e: 'Ya no quieres un plazo especial.',
        m_inv_biz_exp: 'Abre este gasto para ver su detalle, pedir o subir la factura.', m_inv_biz_exp_e: 'Revisar un ticket de este negocio.',
        m_inv_biz_capture: 'Captura un gasto nuevo con el nombre de este negocio ya puesto.', m_inv_biz_capture_e: 'Compraste otra vez en el mismo lugar.',
        m_inv_biz_link: 'Abre este dato en otra pestaña: la página, el chat de WhatsApp o tu app de correo. SGN no envía nada por ti.', m_inv_biz_link_e: 'Ir a la página donde se pide la factura.',
    },
    en: {
        biz_title: 'Merchants', biz_btn: 'My merchants', biz_intro: 'The places where you buy. They show up on their own when you log an expense; you can also add them yourself.',
        biz_add: '＋ Add a merchant', biz_search: 'Search a merchant', biz_search_ph: 'Type the name', biz_more: 'Show more merchants',
        biz_empty: 'There are no merchants yet. They show up on their own when you log an expense, or you can add them yourself.', biz_empty_search: 'No merchant has that name.',
        biz_offline: 'No connection. You need internet to see your merchants.', biz_load_err: 'Your merchants could not be loaded. Try again.', biz_gone: 'This merchant is no longer there.',
        biz_n_exp: '{n} expenses', biz_n_exp_one: '1 expense', biz_no_exp: 'No expenses yet', biz_last: 'Last purchase: {date}', biz_limit: 'You have {n} of {max} saved merchants.',
        biz_p_open: '{n} to request', biz_p_overdue_one: '1 overdue', biz_p_overdue: '{n} overdue', biz_p_problem: '{n} with a problem', biz_p_invoiced_one: '1 invoiced', biz_p_invoiced: '{n} invoiced', biz_p_noinv: '{n} without invoice',
        biz_c_web: 'Website', biz_c_wa: 'WhatsApp', biz_c_mail: 'Email', biz_c_note: 'Note', biz_win_line: 'Deadline: {rule}', biz_win_usual: 'the usual one',
        biz_add_title: 'Add a merchant', biz_add_intro: 'For a place where you have not bought yet. Only the name is required; you can fill in the rest later.',
        biz_f_name: 'Merchant name', biz_f_web: 'Website', biz_f_web_ph: 'store.com/invoices', biz_f_wa: 'WhatsApp', biz_f_wa_ph: '52 55 1234 5678', biz_f_wa_hint: 'Only the number, with country code. If you type 10 digits it is taken as a Mexican number (+52).',
        biz_f_mail: 'Email', biz_f_mail_ph: 'invoices@store.com', biz_f_note: 'Note', biz_f_note_ph: 'For example: ask for it at the register with your receipt', biz_f_note_hint: 'Up to 300 letters. Do not write card numbers.',
        biz_save: 'Save', biz_saving: 'Saving…', biz_cancel: 'Cancel',
        biz_how_title: 'How to ask for its invoice', biz_how_hint: 'Write down where or how the invoice is requested at this merchant. This is your own support data; SGN does not contact the merchant.',
        biz_how_empty: 'You have not saved anything for this merchant yet.', biz_how_save_btn: 'Save how to ask for its invoice', biz_edit: 'Edit', biz_open: 'Open', biz_rm: 'Remove what is saved',
        biz_saved: 'Saved.', biz_added: 'Merchant saved.', biz_exists: 'You already had it: here it is.', biz_removed: 'What was saved has been removed.',
        biz_rm_ask: 'Remove what you saved for this merchant? Your expenses and its deadline stay as they are.', biz_rm_do: 'Remove',
        biz_win_title: 'Deadline to ask for the invoice', biz_win_own: 'Deadline for this merchant: {rule}.', biz_win_none: 'Uses the usual one: the one for its category or, if there is none, the last day of the purchase month.',
        biz_win_change: 'Change the deadline for this merchant', biz_win_default: 'Use the usual one', biz_win_hint: 'It applies to the new expenses of this merchant; the ones you already logged keep their deadline.',
        biz_win_mode: 'Deadline', biz_win_days: 'Days after the purchase (1 to 400)', biz_win_save: 'Save the deadline', biz_win_saved: 'Deadline saved.', biz_win_reset: 'It now uses the usual deadline.',
        biz_exp_title: 'Its expenses ({n})', biz_exp_none: 'There are no expenses for this merchant yet.', biz_exp_more: 'Show more expenses', biz_capture: '＋ Log an expense here', biz_capture_noent: 'To log an expense, first add an RFC in “My RFC” or “My RFCs”.',
        i_e_BIZ_WEB: 'Write a website that starts with http or https (for example, store.com/invoices).', i_e_BIZ_PHONE: 'The WhatsApp must be only the number, 8 to 15 digits.', i_e_BIZ_NOTE: 'The note is too long (300 letters at most) or is not text.',
        i_e_BIZ_FIELDS: 'Some data cannot be saved.', i_e_TOO_MANY_BIZ: 'You reached the maximum of saved merchants (200). Remove one to add another.',
        i_lg_biz_added: 'Merchant saved', i_lg_biz_changed: 'What was saved for a merchant changed', i_lg_biz_removed: 'What was saved for a merchant was removed',
        m_inv_biz: 'Opens the list of the places where you buy: there you see how many expenses you have at each one, save how to ask for its invoice and change its deadline.', m_inv_biz_e: 'To know at which merchants you still have to ask for an invoice.',
        m_inv_biz_open: 'Opens this merchant: its expenses, how to ask for its invoice and its deadline.', m_inv_biz_open_e: 'To see everything about one gas station or store in one place.',
        m_inv_biz_add: 'Adds a merchant where you have not bought yet, to note down how to ask for its invoice.', m_inv_biz_add_e: 'A new store you are going to visit.',
        m_inv_biz_more: 'Shows more.', m_inv_biz_more_e: 'When the list is long.',
        m_inv_biz_back: 'Goes back to the previous screen.', m_inv_biz_back_e: 'To return to the list of merchants.',
        m_inv_biz_edit: 'Opens the data so you can write or change it: website, WhatsApp, email and note.', m_inv_biz_edit_e: 'Note that the invoice is requested by WhatsApp.',
        m_inv_biz_cancel: 'Closes without saving what you wrote.', m_inv_biz_cancel_e: 'If you picked the wrong merchant.',
        m_inv_biz_save: 'Saves what you wrote for this merchant: name, website, WhatsApp, email and note.', m_inv_biz_save_e: 'Note down the gas station’s WhatsApp.',
        m_inv_biz_win_save: 'Saves the deadline of this merchant. It applies to new expenses; the ones you already logged keep their deadline.', m_inv_biz_win_save_e: 'Thirty days for this store.',
        m_inv_biz_rm: 'Removes what you saved for this merchant (website, WhatsApp, email and note). It does not delete your expenses or its deadline.', m_inv_biz_rm_e: 'When the merchant changed its website.',
        m_inv_biz_win: 'Changes the deadline to ask for the invoice at this merchant (only in the month, a number of days or no limit).', m_inv_biz_win_e: 'A store that lets you ask for it 30 days later.',
        m_inv_biz_win_default: 'Removes the own deadline of this merchant: the usual one applies again.', m_inv_biz_win_default_e: 'You no longer want a special deadline.',
        m_inv_biz_exp: 'Opens this expense to see its detail and to request or upload the invoice.', m_inv_biz_exp_e: 'Review a receipt from this merchant.',
        m_inv_biz_capture: 'Logs a new expense with the name of this merchant already filled in.', m_inv_biz_capture_e: 'You bought at the same place again.',
        m_inv_biz_link: 'Opens this in another tab: the website, the WhatsApp chat or your email app. SGN sends nothing for you.', m_inv_biz_link_e: 'Go to the page where the invoice is requested.',
    },
};

window.MiInvBiz = function MiInvBiz(X) {
    const { H, I, T, esc } = X; const S = H.S;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const B = { list: null, loading: false, error: '', q: '', shown: LIST_STEP, detail: null, add: null, edit: null, win: null, rmId: null, seq: 0, from: '' }; // from = 'main': se llegó desde los gráficos del inicio de Facturas (el «‹» regresa ahí)
    const PAGES = ['biz', 'bizd', 'biza'];
    const blankHow = (m) => ({ name: m ? m.name : '', web: m ? m.web : '', whatsapp: m ? m.whatsapp : '', email: m ? m.email : '', note: m ? m.note : '', error: '', busy: false });
    const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const waDigits = (d) => (/^\d{10}$/.test(d) ? `52${d}` : d); // 10 dígitos = número de México (+52); si no, tal cual

    function reset() { B.from = ''; B.list = null; B.loading = false; B.error = ''; B.q = ''; B.shown = LIST_STEP; B.detail = null; B.add = null; B.edit = null; B.win = null; B.rmId = null; B.seq += 1; }
    const owns = () => PAGES.includes(I.page);
    const typing = () => I.page === 'biza' || (I.page === 'bizd' && !!(B.edit || B.win));
    const failText = (e) => (e && e.code === 'OFFLINE' ? T('biz_offline') : X.err(e));

    // ---- la lista ----
    async function loadList() {
        const seq = ++B.seq; B.loading = true; B.error = '';
        if (X.offline()) { B.loading = false; if (!B.list) B.error = T('biz_offline'); if (I.page === 'biz') H.render(); return; } // sin internet: no hay copia en el aparato, se avisa
        try { const out = await H.api('GET', '/inv/merchants'); if (seq !== B.seq) return; B.list = out; } catch (e) {
            if (seq !== B.seq) return;
            if (!X.bad(e, true)) B.error = e.code === 'OFFLINE' ? T('biz_offline') : X.err(e);
        } finally { if (seq === B.seq) { B.loading = false; if (I.page === 'biz') H.render(); } }
    }
    function openList() {
        B.from = ''; I.page = 'biz'; I.backTo = ''; I.detail = null; I.form = null; I.up = null; B.detail = null; B.add = null; B.edit = null; B.win = null; B.shown = LIST_STEP;
        H.render(); window.scrollTo(0, 0);
        return loadList();
    }
    const dateText = (iso) => X.dayLabel(iso);
    const pillsOf = (m) => {
        const p = [];
        if (m.overdue) p.push(`<span class="inv-pill overdue">${esc(m.overdue === 1 ? T('biz_p_overdue_one') : T('biz_p_overdue', { n: m.overdue }))}</span>`);
        if (m.open) p.push(`<span class="inv-pill to_request">${esc(T('biz_p_open', { n: m.open }))}</span>`);
        if (m.problem) p.push(`<span class="inv-pill problem">${esc(T('biz_p_problem', { n: m.problem }))}</span>`);
        if (m.invoiced) p.push(`<span class="inv-pill invoiced">${esc(m.invoiced === 1 ? T('biz_p_invoiced_one') : T('biz_p_invoiced', { n: m.invoiced }))}</span>`);
        if (m.noInvoice) p.push(`<span class="inv-pill no_invoice">${esc(T('biz_p_noinv', { n: m.noInvoice }))}</span>`);
        return p.join('');
    };
    const ruleText = (w) => (w ? X.windowRule(w.mode, w.days) : T('biz_win_usual'));
    const cardOf = (m) => {
        const chips = [['web', 'biz_c_web'], ['whatsapp', 'biz_c_wa'], ['email', 'biz_c_mail'], ['note', 'biz_c_note']].filter(([k]) => m.how[k]).map(([, key]) => `<span class="biz-chip">${esc(T(key))}</span>`).join('');
        const sub = [m.total ? (m.total === 1 ? T('biz_n_exp_one') : T('biz_n_exp', { n: m.total })) : T('biz_no_exp'), m.lastOn ? T('biz_last', { date: dateText(m.lastOn) }) : ''].filter(Boolean).join(' · ');
        const pills = pillsOf(m);
        return `<article class="fin-mov"><button type="button" class="inv-rowbtn" data-act="inv-biz-open" data-key="${esc(m.key)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(m.name)}</b><span>${esc(sub)}</span>${pills ? `<span class="biz-pills">${pills}</span>` : ''}<span class="biz-meta">${chips}<span class="biz-win">${esc(T('biz_win_line', { rule: ruleText(m.window) }))}</span></span></span></span></button></article>`;
    };
    const matches = () => { const q = norm(B.q).trim(); const all = (B.list && B.list.merchants) || []; return q ? all.filter((m) => norm(m.name).includes(q)) : all; };
    function listHtml() {
        const all = matches();
        if (!all.length) return `<p class="mi-muted" style="margin:0">${esc(T(B.q.trim() ? 'biz_empty_search' : 'biz_empty'))}</p>`;
        return all.slice(0, B.shown).map(cardOf).join('') + (all.length > B.shown ? `<button type="button" class="mi-btn small ghost" data-act="inv-biz-more">${esc(T('biz_more'))}</button>` : '');
    }
    function listView() {
        const top = `${X.head('inv-main', T('i_title'))}<h1>${esc(T('biz_title'))}</h1>`;
        if (!B.list) return `<main class="mi-main">${top}${B.error ? `<p class="mi-err" role="alert">${esc(B.error)}</p><button type="button" class="mi-btn block" data-act="inv-biz">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</main>`;
        const lim = B.list.savedCount >= B.list.maxSaved ? `<p class="mi-note" role="status">${esc(T('biz_limit', { n: B.list.savedCount, max: B.list.maxSaved }))}</p>` : '';
        return `<main class="mi-main">${top}<p class="mi-muted" style="margin:0">${esc(T('biz_intro'))}</p>${X.offline() ? `<p class="mi-note" role="status">${esc(T('biz_offline'))}</p>` : ''}
            <div class="mi-field"><label for="mi-inv-biz-q">${esc(T('biz_search'))}</label><input id="mi-inv-biz-q" type="search" data-iff="bz.q" autocomplete="off" spellcheck="false" maxlength="${NAME_MAX}" placeholder="${esc(T('biz_search_ph'))}" value="${esc(B.q)}"></div>
            <button type="button" class="mi-btn block fin-add" data-act="inv-biz-add">${esc(T('biz_add'))}</button>${lim}
            <section class="mi-card" id="mi-inv-biz-list">${listHtml()}</section></main>`;
    }

    // ---- agregar un negocio ----
    function openAdd() { B.add = blankHow(null); I.page = 'biza'; H.render(); window.scrollTo(0, 0); }
    function howFields(f, prefix, withName) {
        const fld = (id, key, label, input, hint) => `<div class="mi-field"><label for="mi-inv-biz-${id}">${esc(T(label))}</label>${input}${hint ? `<span class="mi-muted">${esc(T(hint))}</span>` : ''}</div>`;
        return `${withName ? fld('name', 'name', 'biz_f_name', `<input id="mi-inv-biz-name" type="text" data-iff="bz.${prefix}.name" maxlength="${NAME_MAX}" autocomplete="off" required value="${esc(f.name)}">`) : ''}
            ${fld('web', 'web', 'biz_f_web', `<input id="mi-inv-biz-web" type="text" inputmode="url" data-iff="bz.${prefix}.web" maxlength="300" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(T('biz_f_web_ph'))}" value="${esc(f.web)}">`)}
            ${fld('wa', 'whatsapp', 'biz_f_wa', `<input id="mi-inv-biz-wa" type="tel" inputmode="tel" data-iff="bz.${prefix}.whatsapp" maxlength="24" autocomplete="off" placeholder="${esc(T('biz_f_wa_ph'))}" value="${esc(f.whatsapp)}">`, 'biz_f_wa_hint')}
            ${fld('mail', 'email', 'biz_f_mail', `<input id="mi-inv-biz-mail" type="email" inputmode="email" data-iff="bz.${prefix}.email" maxlength="100" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(T('biz_f_mail_ph'))}" value="${esc(f.email)}">`)}
            ${fld('note', 'note', 'biz_f_note', `<textarea id="mi-inv-biz-note" rows="3" data-iff="bz.${prefix}.note" maxlength="${NOTE_MAX}" placeholder="${esc(T('biz_f_note_ph'))}">${esc(f.note)}</textarea>`, 'biz_f_note_hint')}`;
    }
    function addView() {
        const f = B.add || blankHow(null);
        return `<main class="mi-main">${X.head('inv-biz-back', T('biz_title'))}<h1>${esc(T('biz_add_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('biz_add_intro'))}</p>
            <form id="mi-inv-biz-add-form" novalidate><section class="mi-card">${howFields(f, 'add', true)}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" data-act="inv-biz-save" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'biz_saving' : 'biz_save'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-biz-back">${esc(T('biz_cancel'))}</button></section></form></main>`;
    }
    const bodyOf = (f, withName) => { const b = { web: f.web.trim(), whatsapp: f.whatsapp.trim(), email: f.email.trim(), note: f.note.trim() }; if (withName) b.name = f.name.trim(); return b; };
    async function submitAdd() {
        const f = B.add; if (!f || f.busy) return;
        if (!f.name.trim()) { f.error = T('i_e_MERCHANT'); H.render(); return; }
        if (X.offline()) { f.error = T('biz_offline'); H.render(); return; }
        f.error = ''; f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/inv/merchants', bodyOf(f, true));
            B.add = null; H.toast(T(out.created ? 'biz_added' : 'biz_exists'));
            await openDetail(out.merchant.key);
        } catch (e) { if (X.bad(e, true)) return; f.busy = false; f.error = failText(e); H.render(); }
    }

    // ---- el detalle de un negocio ----
    async function openDetail(key) {
        I.page = 'bizd'; B.detail = { key, data: null, loading: true, error: '', moreBusy: false }; B.edit = null; B.win = null; I.backTo = '';
        H.render(); window.scrollTo(0, 0);
        await loadDetail();
    }
    async function loadDetail(more) {
        const d = B.detail; if (!d) return;
        if (X.offline()) { d.loading = false; d.moreBusy = false; if (!d.data) d.error = T('biz_offline'); if (I.page === 'bizd') H.render(); return; }
        try {
            const off = more && d.data ? d.data.expenses.length : 0;
            const out = await H.api('GET', `/inv/merchants/${encodeURIComponent(d.key)}?offset=${off}&limit=${PAGE}`);
            if (B.detail !== d) return;
            d.data = more && d.data ? { ...out, expenses: d.data.expenses.concat(out.expenses) } : out; d.loading = false; d.error = '';
        } catch (e) {
            if (B.detail !== d) return;
            if (X.bad(e, true)) return;
            if (e.status === 404) { H.toast(T('biz_gone')); B.detail = null; await openList(); return; } // ya no hay nada de ese negocio (sin gastos, sin datos y sin plazo): se regresa a la lista
            d.loading = false; d.error = failText(e);
        }
        d.moreBusy = false;
        if (S.view === 'inv' && !S.modal && I.page === 'bizd') H.render();
    }
    // Al volver de un gasto abierto desde un negocio: se vuelve a leer (lo que se hizo allá cambia sus cuentas)
    function reopen() { if (!B.detail) { openList(); return; } I.page = 'bizd'; B.detail.loading = !B.detail.data; H.render(); window.scrollTo(0, 0); loadDetail(); }
    const expRow = (e) => {
        const ent = X.entById(e.entityId);
        const sub = [X.dayLabel(e.purchasedOn), ent ? X.entLabel(ent) : '', X.daysText(e)].filter(Boolean).join(' · ');
        return `<article class="fin-mov"><button type="button" class="inv-rowbtn" data-act="inv-biz-exp" data-id="${esc(e.id)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(e.merchant)}</b><span>${esc(sub)}</span></span><span class="inv-right"><span class="fin-amt">${esc(X.money(e.amountCents))}</span>${X.pill(e.state)}</span></span></button></article>`;
    };
    const linkRow = (label, text, href, key) => `<div class="biz-how-row"><div class="biz-how-body"><span>${esc(label)}</span><b>${esc(text)}</b></div>${href ? `<a class="mi-btn ghost small" data-act="inv-biz-link" data-kind="${key}" href="${esc(href)}"${/^mailto:/.test(href) ? '' : ' target="_blank"'} rel="noopener noreferrer">${esc(T('biz_open'))}</a>` : ''}</div>`;
    function howCard(m) {
        if (B.edit) {
            const f = B.edit;
            return `<form id="mi-inv-biz-edit-form" novalidate><section class="mi-card"><h2>${esc(T('biz_how_title'))}</h2>${howFields(f, 'edit', false)}${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" data-act="inv-biz-save" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'biz_saving' : 'biz_save'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-biz-cancel">${esc(T('biz_cancel'))}</button></section></form>`;
        }
        const has = m.web || m.whatsapp || m.email || m.note;
        const webHref = /^https?:\/\//i.test(m.web) ? m.web : '';
        const waHref = /^\d{8,15}$/.test(m.whatsapp) ? `https://wa.me/${waDigits(m.whatsapp)}` : '';
        const mailHref = m.email ? `mailto:${m.email}` : '';
        const rows = has ? `${m.web ? linkRow(T('biz_f_web'), m.web, webHref, 'web') : ''}${m.whatsapp ? linkRow(T('biz_f_wa'), `+${waDigits(m.whatsapp)}`, waHref, 'wa') : ''}${m.email ? linkRow(T('biz_f_mail'), m.email, mailHref, 'mail') : ''}${m.note ? `<div class="biz-how-row"><div class="biz-how-body"><span>${esc(T('biz_f_note'))}</span><b>${esc(m.note)}</b></div></div>` : ''}` : `<p class="mi-muted" style="margin:0">${esc(T('biz_how_empty'))}</p>`;
        const btns = has ? `<button type="button" class="mi-btn ghost block" data-act="inv-biz-edit">${esc(T('biz_edit'))}</button>${m.id ? `<button type="button" class="mi-btn danger block" data-act="inv-biz-rm-ask">${esc(T('biz_rm'))}</button>` : ''}` : `<button type="button" class="mi-btn block" data-act="inv-biz-edit">${esc(T('biz_how_save_btn'))}</button>`;
        return `<section class="mi-card"><h2>${esc(T('biz_how_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('biz_how_hint'))}</p>${rows}${btns}</section>`;
    }
    function winCard(m) {
        const w = B.win;
        const own = m.window ? `<p style="margin:0">${esc(T('biz_win_own', { rule: ruleText(m.window) }))}</p>` : `<p class="mi-muted" style="margin:0">${esc(T('biz_win_none'))}</p>`;
        if (w) {
            return `<form id="mi-inv-biz-win-form" novalidate><section class="mi-card"><h2>${esc(T('biz_win_title'))}</h2>${own}
                <div class="mi-field"><label for="mi-inv-biz-wmode">${esc(T('biz_win_mode'))}</label><select id="mi-inv-biz-wmode" data-iff="bz.win.mode">${WINDOW_MODES.map((k) => `<option value="${k}" ${k === w.mode ? 'selected' : ''}>${esc(T(`i_wm_${k}`))}</option>`).join('')}</select></div>
                ${w.mode === 'days' ? `<div class="mi-field"><label for="mi-inv-biz-wdays">${esc(T('biz_win_days'))}</label><input id="mi-inv-biz-wdays" type="text" inputmode="numeric" data-iff="bz.win.days" maxlength="3" autocomplete="off" value="${esc(w.days)}"></div>` : ''}
                <p class="mi-muted" style="margin:0">${esc(T('biz_win_hint'))}</p>${w.error ? `<p class="mi-err" role="alert">${esc(w.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" data-act="inv-biz-win-save" ${w.busy ? 'disabled' : ''}>${esc(T(w.busy ? 'biz_saving' : 'biz_win_save'))}</button><button type="button" class="mi-btn ghost block" data-act="inv-biz-cancel">${esc(T('biz_cancel'))}</button></section></form>`;
        }
        return `<section class="mi-card"><h2>${esc(T('biz_win_title'))}</h2>${own}<button type="button" class="mi-btn ghost block" data-act="inv-biz-win">${esc(T('biz_win_change'))}</button>${m.window ? `<button type="button" class="mi-btn ghost block" data-act="inv-biz-win-default">${esc(T('biz_win_default'))}</button>` : ''}</section>`;
    }
    function detailView() {
        const d = B.detail; const back = X.head('inv-biz-back', B.from === 'main' ? T('i_title') : T('biz_title'));
        if (!d || d.loading) return `<main class="mi-main">${back}<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        if (d.error || !d.data) return `<main class="mi-main">${back}<p class="mi-err" role="alert">${esc(d.error || T('biz_gone'))}</p></main>`;
        const m = d.data.merchant; const pills = pillsOf(m);
        const exps = d.data.expenses; const hasEnt = X.activeEntities().length > 0;
        const more = exps.length < d.data.total ? `<button type="button" class="mi-btn small ghost" data-act="inv-biz-exp-more" ${d.moreBusy ? 'disabled' : ''}>${esc(T('biz_exp_more'))}</button>` : '';
        return `<main class="mi-main">${back}<h1>${esc(m.name)}</h1>${pills ? `<p class="biz-pills" style="margin:0">${pills}</p>` : ''}
            ${howCard(m)}${winCard(m)}${X.portalBtn ? X.portalBtn(m.name) : ''}
            <section class="mi-card"><h2>${esc(T('biz_exp_title', { n: d.data.total }))}</h2>${exps.length ? exps.map(expRow).join('') + more : `<p class="mi-muted" style="margin:0">${esc(T('biz_exp_none'))}</p>`}
            ${hasEnt ? `<button type="button" class="mi-btn block fin-add" data-act="inv-biz-capture">${esc(T('biz_capture'))}</button>` : `<p class="mi-muted" style="margin:0">${esc(T('biz_capture_noent'))}</p>`}</section></main>`;
    }
    // «Cómo pedir su factura»: guardar lo escrito (si el negocio ya tenía registro se edita; si solo existía por sus gastos se crea con su nombre)
    async function submitEdit() {
        const f = B.edit; const d = B.detail; if (!f || !d || !d.data || f.busy) return;
        if (X.offline()) { f.error = T('biz_offline'); H.render(); return; }
        const m = d.data.merchant;
        if (!m.id && !f.web.trim() && !f.whatsapp.trim() && !f.email.trim() && !f.note.trim()) { B.edit = null; H.render(); return; } // nada que guardar: no se crea un registro vacío
        f.error = ''; f.busy = true; H.render();
        try {
            if (m.id) await H.api('PUT', `/inv/merchants/${encodeURIComponent(m.id)}`, bodyOf(f, false));
            else await H.api('POST', '/inv/merchants', { name: m.name, ...bodyOf(f, false) });
            B.edit = null; H.toast(T('biz_saved')); await loadDetail();
        } catch (e) { if (X.bad(e, true)) return; f.busy = false; f.error = failText(e); H.render(); }
    }
    async function removeSaved() {
        const d = B.detail; if (!d || !d.data || !d.data.merchant.id) return;
        S.modal = null;
        const m = d.data.merchant; const gone = !m.total && !m.window; // sin gastos ni plazo propio, el negocio deja de existir: se regresa a la lista
        try {
            await H.api('DELETE', `/inv/merchants/${encodeURIComponent(m.id)}`); B.edit = null; H.toast(T('biz_removed'));
            if (gone) await openList(); else await loadDetail();
        } catch (e) { if (!X.bad(e)) H.render(); }
    }
    // El plazo: el mismo mecanismo de «Mis reglas y plazos» (/inv/windows)
    async function submitWin() {
        const w = B.win; const d = B.detail; if (!w || !d || !d.data || w.busy) return;
        const m = d.data.merchant; const days = Number(w.days);
        if (w.mode === 'days' && !(/^\d{1,3}$/.test(w.days) && days >= 1 && days <= 400)) { w.error = T('i_e_WINDOW_DAYS'); H.render(); return; }
        if (X.offline()) { w.error = T('biz_offline'); H.render(); return; }
        w.error = ''; w.busy = true; H.render();
        const mode = { mode: w.mode, ...(w.mode === 'days' ? { days } : {}) };
        try {
            if (m.window) await H.api('PUT', `/inv/windows/${encodeURIComponent(m.window.id)}`, mode);
            else await H.api('POST', '/inv/windows', { scope: 'merchant', merchant: m.name, ...mode });
            B.win = null; H.toast(T('biz_win_saved')); await loadDetail();
        } catch (e) { if (X.bad(e, true)) return; w.busy = false; w.error = failText(e); H.render(); }
    }
    async function winDefault() {
        const d = B.detail; if (!d || !d.data || !d.data.merchant.window) return;
        const m = d.data.merchant; const gone = !m.total && !m.id; // sin gastos ni nada guardado, el plazo era lo único que lo hacía aparecer: se regresa a la lista
        try {
            await H.api('DELETE', `/inv/windows/${encodeURIComponent(m.window.id)}`); B.win = null; H.toast(T('biz_win_reset'));
            if (gone) await openList(); else await loadDetail();
        } catch (e) { if (!X.bad(e)) loadDetail(); }
    }

    // ---- lo que mi-inv.js le pasa a esta pantalla ----
    function view() { return I.page === 'biza' ? addView() : I.page === 'bizd' ? detailView() : listView(); }
    function modal(m) {
        if (m.type !== 'inv-bizrm') return '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('biz_rm_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="inv-biz-rm-do">${esc(T('biz_rm_do'))}</button></div></div></div>`;
    }
    async function click(act, el) {
        switch (act) {
            case 'inv-biz': await openList(); break;
            case 'inv-biz-open': await openDetail(el.dataset.key); break;
            case 'inv-biz-back': if (B.from === 'main') { B.from = ''; B.detail = null; I.page = 'main'; H.render(); window.scrollTo(0, 0); } else await openList(); break;
            case 'inv-biz-add': openAdd(); break;
            case 'inv-biz-more': B.shown += LIST_STEP; H.render(); break;
            case 'inv-biz-edit': if (B.detail && B.detail.data) { B.edit = blankHow(B.detail.data.merchant); H.render(); } break;
            case 'inv-biz-cancel': B.edit = null; B.win = null; H.render(); break;
            case 'inv-biz-rm-ask': S.modal = { type: 'inv-bizrm' }; H.render(); break;
            case 'inv-biz-rm-do': await removeSaved(); break;
            case 'inv-biz-win': if (B.detail && B.detail.data) { const w = B.detail.data.merchant.window; B.win = { mode: w ? w.mode : 'days', days: w && w.mode === 'days' ? String(w.days) : '5', error: '', busy: false }; H.render(); } break;
            case 'inv-biz-win-default': await winDefault(); break;
            case 'inv-biz-exp': I.backTo = 'bizd'; await X.openDetail(el.dataset.id, 'bizd'); break;
            case 'inv-biz-exp-more': if (B.detail && !B.detail.moreBusy) { B.detail.moreBusy = true; H.render(); await loadDetail(true); } break;
            case 'inv-biz-capture': if (B.detail && B.detail.data) { I.backTo = 'bizd'; X.startForm(null, { merchant: B.detail.data.merchant.name }); } break;
            default: break; // inv-biz-link: el enlace se abre solo
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-biz-add-form') submitAdd();
        else if (form.id === 'mi-inv-biz-edit-form') submitEdit();
        else if (form.id === 'mi-inv-biz-win-form') submitWin();
        else return false;
        return true;
    }
    // al escribir solo se guarda lo escrito (sin repintar, así no se pierde el cursor); el buscador sí pinta la lista (es lo único que cambia)
    function input(el) {
        const ff = el.dataset && el.dataset.iff; if (!ff || !ff.startsWith('bz.')) return false;
        const [, form, field] = ff.split('.');
        if (ff === 'bz.q') {
            B.q = el.value.slice(0, NAME_MAX); B.shown = LIST_STEP;
            const box = document.getElementById('mi-inv-biz-list'); if (box) box.innerHTML = listHtml();
            return true;
        }
        const f = form === 'add' ? B.add : form === 'edit' ? B.edit : form === 'win' ? B.win : null; if (!f || !(field in f)) return true;
        if (form === 'win' && field === 'days') { el.value = el.value.replace(/\D+/g, '').slice(0, 3); f.days = el.value; return true; }
        if (field === 'whatsapp') { el.value = el.value.replace(/[^\d\s+().-]/g, '').slice(0, 24); f.whatsapp = el.value; return true; }
        f[field] = el.value;
        return true;
    }
    function change(event) {
        const el = event.target; if (!input(el)) return false;
        if (el.dataset.iff === 'bz.win.mode') H.render(); // según el plazo cambia el campo de días
        return true;
    }
    // Los gráficos del inicio (mi-inv-charts.js) abren el detalle de un negocio por su clave: el «‹» regresa al inicio de Facturas
    const openFrom = (key, from) => { B.from = from || ''; return openDetail(key); };
    return { owns, typing, view, modal, click, submit, input, change, reset, reopen, openList, openDetail: openFrom };
};
})();
