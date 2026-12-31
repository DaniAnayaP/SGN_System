// ---------------------------------------------------------------------------
// «Mi cartera» (App 2) · LA HOJA DE CADA SERVICIO en Inicio (Daniel, 2026-12-26; rehecha el 2026-12-28: «poner 2 botones, ir y el otro registro rápido»)
//   La hoja es SOLO para anotar o hacer (Finanzas: gasto, ingreso o abonar; Checador: checar; Facturas, Calendario, Notas…: su botón de agregar) y arriba lleva «Ir», que entra directo al servicio.
//   Ya no hay vista de tablero (el tablero está dentro del servicio) ni «Mi perfil» (vive en el perfil de la persona).
// Aquí no hay reglas de ningún servicio: guardar usa lo mismo que «Anotar» (fin.quickSave: validación, «¿Es el mismo?», cola sin internet) y lo demás aprieta los botones que ya existen (H.press).
// mi-home.js lo arma (window.MiSheet) y le pasa sus datos ya leídos; todo texto que viene de la persona o del servidor se escapa con esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        sh_quick: 'Registro rápido', sh_go: 'Ir', sh_go_aria: 'Ir a {svc}',
        sh_in: 'Entró', sh_out: 'Salió', sh_left: 'Me queda', sh_left_in: 'Me queda en {month}',
        sh_kind_q: 'Qué vas a anotar', sh_exp: 'Gasto', sh_inc: 'Ingreso', sh_amount: 'Monto', sh_save: 'Guardar', sh_saving: 'Guardando…', sh_cat_exp: 'En qué', sh_cat_inc: 'De dónde', sh_acc_exp: 'Con qué pagaste', sh_acc_inc: 'Dónde entró',
        sh_saved: 'Guardado: {amt} en {cat}.', sh_saved_h: 'Guardado en {cat}.', sh_pend1: '1 movimiento guardado en este teléfono, falta enviarlo.', sh_pend: '{n} movimientos guardados en este teléfono, falta enviarlos.',
        sh_pay: 'Abonar', sh_plan_q: '¿Es de tu proyección?', sh_plan_on: 'Queda como «{name}» de tu proyección.', sh_plan_ask: '¿Es «{name}» de tu proyección?', sh_plan_yes: 'Sí, es ese', sh_plan_no: 'No, es otro',
        m_home_sh_plan: 'Si lo que anotas ya estaba en tu proyección, tócalo: se llena el monto, queda con su nombre y no se cuenta dos veces.', m_home_sh_plan_e: 'Pagaste la renta: tocas «Renta» y luego «Guardar».',
        m_home_sh_ask: 'Lo que escribiste es igual a algo de tu proyección: di si es eso mismo para no anotarlo dos veces.', m_home_sh_ask_e: 'Anotas 6,000 y tu renta es de 6,000: «Sí, es ese».',
        sh_i_toask: 'Por pedir', sh_i_late: 'Vencidas', sh_i_done: 'Facturadas', sh_i_next: 'La primera vence el {date}.', sh_i_ok: 'No te falta pedir ninguna factura.', sh_i_add: 'Gasto a facturar',
        sh_c_today: 'Hoy', sh_c_tom: 'Mañana', sh_c_week: '7 días', sh_c_add: 'Evento', sh_c_late1: '1 cosa por atender.', sh_c_late: '{n} cosas por atender.',
        sh_n_add: 'Nota', sh_n_todo: 'Por hacer', sh_n_notes: 'Notas', sh_n_cats: 'Categorías',
        sh_s_add: 'Nuevo espacio', sh_s_list: 'Mis espacios', sh_s_spaces: 'Espacios', sh_s_notices: 'Avisos nuevos',
        sh_t_add: 'Armar un plan', sh_t_active: 'Planes activos', sh_t_inv: 'Invitaciones',
        sh_m_list: 'Mis publicaciones',
        sh_td1: 'Te toca 1 cosa', sh_td: 'Te tocan {n} cosas', sh_td0: 'Al día', sh_td_load: 'Leyendo…', sh_td_none: 'Aquí ya no te toca nada', sh_td_err: 'No pude leer tus pendientes.', sh_of: '{i} de {n}', sh_later1: 'Dejaste 1 para después', sh_later: 'Dejaste {n} para después', sh_again1: 'Verla ahora', sh_again: 'Verlas ahora',
        sh_due_today: 'Vence hoy', sh_due_late: 'Venció el {date}', sh_amt: 'Monto', sh_paid_with: 'Pagué con', sh_pay_yes: 'Sí, ya lo pagué', sh_amt_change: 'Cambiar monto', sh_not_yet: 'Todavía no', sh_paid: 'Pago anotado: {amt}', sh_paid_h: 'Pago anotado',
        sh_v_when: 'Se acaba el mes', sh_v_last: 'Hoy es el último día', sh_v_q: '¿{month} queda igual?', sh_v_in: 'Entra', sh_v_out: 'Sale', sh_v_left: 'Te quedan', sh_v_short: 'Te faltan', sh_v_yes: 'Sí, queda igual', sh_v_adjust: 'Ajustar', sh_v_done: '{month} queda validado',
        sh_inv_t: 'Factura de «{name}»', sh_inv_t0: 'Factura de un gasto', sh_inv_late: 'Ya venció', sh_inv_due: 'Pídela antes del {date}', sh_inv_todo: 'Por pedir', sh_inv_bought: 'Comprado', sh_inv_up: 'Subir factura', sh_inv_review: 'Revisar gasto', sh_inv_quick: 'Lo anotaste rápido: revísalo antes de pedirla.', sh_inv_asked: 'Ya la pedí', sh_inv_none: 'No hay factura', sh_inv_asked_ok: 'Anotado: ya la pediste', sh_inv_none_ok: 'Anotado: no hay factura',
        sh_row_today: 'Hoy', sh_row_late: 'Atrasado', sh_go_invite: 'Ver invitaciones', sh_go_trn: 'Ver capacitación', sh_go_spaces: 'Ver avisos', sh_go_event: 'Ver en el calendario', sh_go_trial: 'Ver cómo seguir',
        sh_next: 'Siguiente', sh_other: 'Anotar otra cosa', sh_rest: 'Ver lo demás', sh_undo: 'Deshacer', sh_undone: 'Deshecho',
        m_home_sh_pay: 'Anota que ya pagaste: queda en Finanzas con la fecha de hoy. Umbral solo lo apunta; no mueve dinero.', m_home_sh_pay_e: 'Pagaste la tarjeta de la tienda: eliges «Débito» y tocas «Sí, ya lo pagué».',
        m_home_sh_edit: 'Para anotar otra cantidad, por ejemplo si diste solo un abono.', m_home_sh_edit_e: 'Debías $1,800 y diste $500: escribes 500.',
        m_home_sh_skip: 'Lo deja pendiente y pasa al siguiente. No cambia nada.', m_home_sh_skip_e: 'Tocas «Todavía no» y el pago sigue ahí.',
        m_home_sh_valid: 'Dices que el plan del mes que viene queda como está. Lo puedes ajustar después.', m_home_sh_valid_e: 'Ganas lo mismo y pagas lo mismo: «Sí, queda igual».',
        m_home_sh_adjust: 'Abre la proyección del mes que viene para cambiar lo que no va a ser igual.', m_home_sh_adjust_e: 'En enero la renta sube: la ajustas solo ahí.',
        m_home_sh_up: 'Abre ese gasto para subir el XML de su factura, o para revisarlo si lo anotaste rápido.', m_home_sh_up_e: 'Ya te llegó por correo: la subes desde aquí.',
        m_home_sh_inv: '«Ya la pedí» lo deja esperando al negocio; «No hay factura» lo cierra. Los dos quitan el número.', m_home_sh_inv_e: 'La pediste en la caja: tocas «Ya la pedí».',
        m_home_sh_undo: 'Regresa lo último que confirmaste, por si te equivocaste.', m_home_sh_undo_e: 'Tocaste «Sí, ya lo pagué» de más: «Deshacer».',
        m_home_sh_more: 'Deja los pendientes y abre la hoja de siempre de este servicio.', m_home_sh_more_e: 'Ibas a anotar un gasto: «Anotar otra cosa».',
        m_home_sh_row: 'Te lleva a donde se atiende ese pendiente.', m_home_sh_row_e: 'Una invitación de capacitación: «Ver invitaciones».',
    },
    en: {
        sh_quick: 'Quick add', sh_go: 'Go', sh_go_aria: 'Go to {svc}',
        sh_in: 'In', sh_out: 'Out', sh_left: 'Left', sh_left_in: 'Left in {month}',
        sh_kind_q: 'What are you adding', sh_exp: 'Expense', sh_inc: 'Income', sh_amount: 'Amount', sh_save: 'Save', sh_saving: 'Saving…', sh_cat_exp: 'On what', sh_cat_inc: 'From', sh_acc_exp: 'Paid with', sh_acc_inc: 'Went to',
        sh_saved: 'Saved: {amt} in {cat}.', sh_saved_h: 'Saved in {cat}.', sh_pend1: '1 entry saved on this phone, not sent yet.', sh_pend: '{n} entries saved on this phone, not sent yet.',
        sh_pay: 'Pay', sh_plan_q: 'Is it from your projection?', sh_plan_on: 'It stays as “{name}” from your projection.', sh_plan_ask: 'Is it “{name}” from your projection?', sh_plan_yes: 'Yes, that one', sh_plan_no: 'No, another',
        m_home_sh_plan: 'If what you are adding was already in your projection, tap it: the amount is filled in, it keeps its name and is not counted twice.', m_home_sh_plan_e: 'You paid the rent: tap “Rent”, then “Save”.',
        m_home_sh_ask: 'What you typed matches something in your projection: say whether it is that one so it is not added twice.', m_home_sh_ask_e: 'You add 6,000 and your rent is 6,000: “Yes, that one”.',
        sh_i_toask: 'To request', sh_i_late: 'Overdue', sh_i_done: 'Invoiced', sh_i_next: 'The first is due {date}.', sh_i_ok: 'You have no invoice left to request.', sh_i_add: 'Expense to invoice',
        sh_c_today: 'Today', sh_c_tom: 'Tomorrow', sh_c_week: '7 days', sh_c_add: 'Event', sh_c_late1: '1 thing to handle.', sh_c_late: '{n} things to handle.',
        sh_n_add: 'Note', sh_n_todo: 'To do', sh_n_notes: 'Notes', sh_n_cats: 'Categories',
        sh_s_add: 'New space', sh_s_list: 'My spaces', sh_s_spaces: 'Spaces', sh_s_notices: 'New notices',
        sh_t_add: 'Make a plan', sh_t_active: 'Active plans', sh_t_inv: 'Invitations',
        sh_m_list: 'My posts',
        sh_td1: 'You have 1 thing to do', sh_td: 'You have {n} things to do', sh_td0: 'All caught up', sh_td_load: 'Loading…', sh_td_none: 'Nothing left for you here', sh_td_err: 'I could not read what is pending.', sh_of: '{i} of {n}', sh_later1: 'You left 1 for later', sh_later: 'You left {n} for later', sh_again1: 'See it now', sh_again: 'See them now',
        sh_due_today: 'Due today', sh_due_late: 'Was due {date}', sh_amt: 'Amount', sh_paid_with: 'Paid with', sh_pay_yes: 'Yes, I paid it', sh_amt_change: 'Change amount', sh_not_yet: 'Not yet', sh_paid: 'Payment recorded: {amt}', sh_paid_h: 'Payment recorded',
        sh_v_when: 'The month is ending', sh_v_last: 'Today is the last day', sh_v_q: 'Does {month} stay the same?', sh_v_in: 'In', sh_v_out: 'Out', sh_v_left: 'You keep', sh_v_short: 'You are short', sh_v_yes: 'Yes, same as planned', sh_v_adjust: 'Adjust', sh_v_done: '{month} is confirmed',
        sh_inv_t: 'Invoice from “{name}”', sh_inv_t0: 'Invoice for an expense', sh_inv_late: 'Overdue', sh_inv_due: 'Request it before {date}', sh_inv_todo: 'To request', sh_inv_bought: 'Bought', sh_inv_up: 'Upload invoice', sh_inv_review: 'Review expense', sh_inv_quick: 'You saved it quickly: review it before asking for the invoice.', sh_inv_asked: 'I asked for it', sh_inv_none: 'No invoice', sh_inv_asked_ok: 'Noted: you asked for it', sh_inv_none_ok: 'Noted: there is no invoice',
        sh_row_today: 'Today', sh_row_late: 'Overdue', sh_go_invite: 'See invitations', sh_go_trn: 'See training', sh_go_spaces: 'See notices', sh_go_event: 'See in the calendar', sh_go_trial: 'See how to continue',
        sh_next: 'Next', sh_other: 'Add something else', sh_rest: 'See the rest', sh_undo: 'Undo', sh_undone: 'Undone',
        m_home_sh_pay: 'Records that you paid: it stays in Finances with today’s date. Umbral only writes it down; it moves no money.', m_home_sh_pay_e: 'You paid the store card: pick “Debit” and tap “Yes, I paid it”.',
        m_home_sh_edit: 'To record a different amount, for example if you only paid part of it.', m_home_sh_edit_e: 'You owed $1,800 and paid $500: type 500.',
        m_home_sh_skip: 'Leaves it pending and moves to the next one. Nothing changes.', m_home_sh_skip_e: 'Tap “Not yet” and the payment stays there.',
        m_home_sh_valid: 'You say next month’s plan stays as it is. You can adjust it later.', m_home_sh_valid_e: 'Same income, same bills: “Yes, same as planned”.',
        m_home_sh_adjust: 'Opens next month’s projection to change what will be different.', m_home_sh_adjust_e: 'Rent goes up in January: adjust it only there.',
        m_home_sh_up: 'Opens that expense to upload its invoice XML, or to review it if you saved it quickly.', m_home_sh_up_e: 'It arrived by email: upload it from here.',
        m_home_sh_inv: '“I asked for it” leaves it waiting for the business; “No invoice” closes it. Both remove the number.', m_home_sh_inv_e: 'You asked at the register: tap “I asked for it”.',
        m_home_sh_undo: 'Takes back the last thing you confirmed, in case of a mistake.', m_home_sh_undo_e: 'You tapped “Yes, I paid it” by mistake: “Undo”.',
        m_home_sh_more: 'Leaves the pending items and opens this service’s usual sheet.', m_home_sh_more_e: 'You came to add an expense: “Add something else”.',
        m_home_sh_row: 'Takes you where that pending item is handled.', m_home_sh_row_e: 'A training invitation: “See invitations”.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    chart: svg('<path d="M5 20V11M12 20V4M19 20v-7M3 20h18"/>'),
    list: svg('<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    chev: svg('<path d="M9 6l6 6-6 6"/>'),
    receipt: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    bell: svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    shop: svg('<path d="M4 21V5l8-2v18"/><path d="M12 9h8v12"/><path d="M8 8h.01M8 12h.01M8 16h.01M16 13h.01M16 17h.01"/>'),
    cal: svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    layers: svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
    note: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    tag: svg('<path d="M3 12V4h8l10 10-8 8z"/><path d="M7.5 8h.01"/>'),
    people: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 5 5"/>'),
    target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    star: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    bulb: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>'),
};

// lo que se escribió ya se entiende como un monto mayor que cero (la revisión fina la hace fin.quickSave con las reglas de «Anotar»)
const okAmount = (raw) => { const t = String(raw || '').replace(/[\s$,]/g, ''); return /^(\d+(\.\d*)?|\.\d+)$/.test(t) && Number(t) > 0; };

window.MiSheet = function MiSheet(C) {
    const { H, S, T, esc, HM } = C;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // lo que se lleva escrito en la hoja abierta (se reinicia al abrir otra); la cuenta elegida se queda mientras la app está abierta
    const Q = { modal: null, kind: 'expense', cat: { expense: 'food', income: 'salary' }, account: 'cash', amount: '', plan: '', auto: '', said: false, ask: '', uid: '', busy: false, dup: null, error: '', refocus: false, caret: null, wantAmount: false, drawn: false, scroll: {} };

    const dialog = () => document.querySelector('.hm-sheet.sh');
    const amountEl = () => document.getElementById('mi-sh-amt');
    const payEl = () => document.getElementById('mi-sh-pamt');
    const typing = () => !!(document.activeElement && ['mi-sh-amt', 'mi-sh-pamt'].includes(document.activeElement.id));

    // ---------- piezas ----------
    const kpi = (label, value, dot) => `<span class="sh-kpi"><small>${dot ? `<i class="sh-d-${dot}" aria-hidden="true"></i>` : ''}${esc(label)}</small><b>${value}</b></span>`;
    const kpis = (list) => `<div class="sh-kpis">${list.join('')}</div>`;
    const line = (text) => (text ? `<p class="sh-line">${esc(text)}</p>` : '');
    const act = (go, data) => `data-act="home-sh-go" data-go="${go}"${data || ''}`;
    const tile = (go, icon, title, sub) => `<button type="button" ${act(go)}>${icon}<b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
    const tiles = (list) => { const l = list.filter(Boolean); return l.length ? `<div class="sh-tiles">${l.map((x) => tile(...x)).join('')}</div>` : ''; };
    const row = ([go, icon, title, sub]) => `<button type="button" ${act(go)}>${icon}<span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><i class="sh-chev" aria-hidden="true">${IC.chev}</i></button>`;
    const rows = (list) => { const l = list.filter(Boolean); return l.length ? `<div class="sh-rows">${l.map(row).join('')}</div>` : ''; };
    const main = (go, label) => `<button type="button" class="sh-main" data-act="home-sh-do" data-go="${go}">${IC.plus}<span>${esc(label)}</span></button>`;

    // el marco de todas las hojas: asa, logo + nombre + estado (o «Registro rápido»), «Ir», × y, abajo, «Qué es este servicio»
    function shell(d, u, body, sub) {
        const ir = d.openAttrs ? `<button type="button" class="sh-ir" data-act="home-go" data-go="${esc(C.goAct(d.openAttrs))}" data-gsvc="${esc(C.goSvc(d.openAttrs))}" aria-label="${esc(T('sh_go_aria', { svc: d.title }))}"><span>${esc(T('sh_go'))}</span>${IC.chev}</button>` : '';
        return `<div class="mi-modal-bg hm-bg" role="presentation"><div class="mi-modal hm-sheet sh${C.hidden() ? ' hm-hide' : ''}" data-svc="${d.id}" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="hm-sheet-t" style="--svc:${C.color(d.id)}">`
            + `<div class="hm-cks-top"><span class="hm-grab" aria-hidden="true"></span><div class="hm-cks-head">${d.logo}<div class="sh-tt"><h2 id="hm-sheet-t">${esc(d.title)}</h2>${sub ? `<small class="sh-sub">${esc(sub)}</small>` : `<small class="sh-st sh-s-${C.pillCls(u)}">${esc(C.pillText(u))}</small>`}</div>`
            + ir + `<button type="button" class="hm-x" data-act="home-close" data-hm-first aria-label="${esc(T('hm_sheet_close'))}">${IC.x}</button></div></div>`
            + `<div class="sh-body">${body}</div>`
            + `<button type="button" class="hm-link" data-act="um-info" data-svc="${d.id}">${esc(T('hm_sheet_info'))} ›</button></div></div>`;
    }

    // ---------- Finanzas ----------
    const short = (cents) => Math.abs(cents) >= 10000000; // de $100,000 en adelante va acortado, para que quepan las tres cifras
    const cash = (cents, cur) => C.amt(cents, cur, short(cents));
    const MORE_KINDS = ['loan_in', 'loan_out', 'invest', 'card', 'debt', 'tanda'];
    const finKpis = (f) => [kpi(T('sh_in'), cash(f.income, f.cur), 'in'), kpi(T('sh_out'), cash(f.expense, f.cur), 'out'), kpi(T('sh_left'), cash(f.balance, f.cur))].join('');
    // ---------- «¿Es de tu proyección?»: lo abierto de este tipo, sin lo que ya va por enviar ----------
    const keyOf = (x) => `${x.id}:${x.base}`;
    function openOf(f) {
        const queued = new Set(H.fin.queuedPlans()); const dir = Q.kind === 'income' ? 'in' : 'out';
        return ((f && f.open) || []).filter((x) => x.dir === dir && !queued.has(keyOf(x)));
    }
    const pickedOf = (f) => (Q.plan ? openOf(f).find((x) => keyOf(x) === Q.plan) || null : null);
    const centsOf = (raw) => Math.round(Number(String(raw || '').replace(/[\s$,]/g, '')) * 100);
    function planRow(f) {
        const list = openOf(f); if (!list.length) return '';
        const asked = Q.ask ? list.find((x) => keyOf(x) === Q.ask) : null;
        if (asked) return `<div class="sh-warn" role="alert"><p><b>${esc(T('sh_plan_ask', { name: asked.name }))}</b></p><div><button type="button" data-act="home-sh-ask" data-v="no">${esc(T('sh_plan_no'))}</button><button type="button" class="on" data-act="home-sh-ask" data-v="yes">${esc(T('sh_plan_yes'))}</button></div></div>`;
        const chips = list.map((x) => `<button type="button" data-act="home-sh-plan" data-v="${esc(keyOf(x))}" aria-pressed="${Q.plan === keyOf(x)}"><span>${esc(x.name)}</span>${C.amt(x.cents, f.cur)}<small>${esc(C.shortDate(x.date))}</small></button>`).join('');
        return `<p class="sh-lbl sh-plan-q">${esc(T('sh_plan_q'))}</p><div class="sh-chips sh-plan" role="group" aria-label="${esc(T('sh_plan_q'))}">${chips}</div>`;
    }
    function finForm(f) {
        const kit = H.fin.quickKit; const income = Q.kind === 'income'; const cat = Q.cat[Q.kind];
        const seg = (v, key) => `<button type="button" data-act="home-sh-kind" data-v="${v}" aria-pressed="${Q.kind === v}">${esc(T(key))}</button>`;
        const cats = kit.cats(Q.kind).map((c) => `<button type="button" data-act="home-sh-cat" data-v="${c}" aria-pressed="${cat === c}">${kit.icon(c)}<span>${esc(H.fin.catName(c))}</span></button>`).join('');
        const accounts = kit.accounts().map((a) => `<button type="button" data-act="home-sh-acc" data-v="${a}" aria-pressed="${Q.account === a}">${esc(kit.accName(a))}</button>`).join('');
        const dup = Q.dup ? `<div class="sh-warn" role="alert"><p><b>${esc(T('f_dup_title'))}</b> ${esc(T('f_dup_text', { amount: C.money(Q.dup.amountCents, f.cur), cat: H.fin.catName(Q.dup.category) }))}</p><div><button type="button" data-act="home-sh-dup" data-v="same">${esc(T('f_dup_same'))}</button><button type="button" class="on" data-act="home-sh-dup" data-v="other">${esc(T('f_dup_other'))}</button></div></div>` : '';
        const n = H.fin.pendingCount(); const picked = pickedOf(f);
        return `<form class="sh-form" id="mi-sh-form" novalidate><div class="sh-seg many" role="group" aria-label="${esc(T('sh_kind_q'))}">${seg('expense', 'sh_exp')}${seg('income', 'sh_inc')}<button type="button" data-act="home-sh-go" data-go="fin-pay">${esc(T('sh_pay'))}</button>${MORE_KINDS.map((k) => `<button type="button" data-act="home-sh-go" data-go="fin-add-${k}">${esc(T(`fpj_t_${k}`))}</button>`).join('')}</div>`
            + `<div class="sh-amt"><label for="mi-sh-amt"><span aria-hidden="true">$</span><input id="mi-sh-amt" type="text" inputmode="decimal" data-money="bare" enterkeyhint="done" autocomplete="off" maxlength="20" placeholder="0" value="${esc(Q.amount)}" aria-label="${esc(T('sh_amount'))}"></label>`
            + `<button type="submit" class="sh-save" data-act="home-sh-save"${!Q.busy && okAmount(Q.amount) ? '' : ' disabled'}>${IC.check}<span>${esc(T(Q.busy ? 'sh_saving' : 'sh_save'))}</span></button></div>`
            + planRow(f) + (picked ? `<p class="sh-plan-on">${IC.check}<span>${esc(T('sh_plan_on', { name: picked.name }))}</span></p>` : `<div class="sh-chips" role="group" aria-label="${esc(T(income ? 'sh_cat_inc' : 'sh_cat_exp'))}">${cats}</div>`) + `<div class="sh-chips sh-accs" role="group" aria-label="${esc(T(income ? 'sh_acc_inc' : 'sh_acc_exp'))}">${accounts}</div>`
            + dup + (Q.error ? `<p class="mi-err" role="alert">${esc(Q.error)}</p>` : '') + (n ? line(T(n === 1 ? 'sh_pend1' : 'sh_pend', { n })) : '') + '</form>';
    }
    const leftLine = (f) => `<p class="sh-line sh-left">${esc(T('sh_left_in', { month: C.monthName(`${f.month}-01`) }))}: <b>${C.amt(f.balance, f.cur)}</b></p>`;
    // sin la proyección completa no hay registro rápido ni pagos desde aquí (candado de mi-fin.js)
    const finShut = () => !!(HM.fin && HM.fin.plan && !HM.fin.plan.ready);
    function finance(d, u) {
        const f = HM.fin; const paused = !!(S.me.finance && S.me.finance.paused);
        if (!f || !f.ok || paused || !H.fin) { // leyendo, sin aceptar el aviso, con error o en pausa: lo que se sepa y, arriba, «Ir»
            const msg = f === undefined ? T('hm_f_loading') : f && f.consent === false ? T('hm_f_consent') : !f || !f.ok ? T('hm_f_err') : '';
            return shell(d, u, f && f.ok ? kpis([finKpis(f)]) : line(msg));
        }
        if (finShut()) return shell(d, u, `<div class="sh-conf"><p class="sh-det">${esc(T('fpj_lock_sheet'))}</p>${btn('home-sh-do', esc(T('fpj_lock_go')), 'sh-main', ' data-go="fin-plan"')}</div>`);
        return shell(d, u, finForm(f) + leftLine(f), T('sh_quick'));
    }

    // ---------- Facturas ----------
    function invoices(d, u) {
        const i = HM.inv;
        if (!i || !i.ok) return simple(d, u);
        const c = i.counts || {}; const nav = H.inv && H.inv.navState ? H.inv.navState() : {};
        const alerts = !!(nav.hasEntities || i.billed || Object.keys(c).some((k) => c[k]));
        const parts = [['inv-main', IC.receipt, T('svn_inv'), ''], alerts ? ['inv-alerts', IC.bell, T('svn_inv_alerts'), ''] : null, ['inv-biz', IC.shop, T('svn_inv_ents'), '']];
        const a = kpis([kpi(T('sh_i_toask'), String(i.toAsk), i.toAsk ? 'out' : ''), kpi(T('sh_i_late'), String(c.late || 0), c.late ? 'bad' : ''), kpi(T('sh_i_done'), String(c.done || 0), c.done ? 'in' : '')])
            + line(i.toAsk ? (i.toAskNext ? T('sh_i_next', { date: C.shortDate(i.toAskNext) }) : '') : T('sh_i_ok')) + main('inv-add', T('sh_i_add')) + tiles(parts);
        return shell(d, u, a);
    }

    // ---------- Checador (su hoja rápida de siempre es la vista A; la pinta mi-chk.js en .hm-cks-slot) ----------
    function checador(d, u) {
        const c = HM.ck && HM.ck.ok ? HM.ck : null;
        const week = c ? c.days.reduce((a, x) => a + (Number(x.v.personal) || 0), 0) : 0;
        const n = Number((S.me.chkp && S.me.chkp.punches) || 0);
        const ckTile = (tab, icon, title, sub) => `<button type="button" data-act="home-ck" data-tab="${tab}">${icon}<b>${esc(title)}</b><small>${esc(sub)}</small></button>`;
        const sumSub = week ? T('hm_cks_week', { t: C.hmWords(week) }) : T('hm_cks_week0'); const logSub = T(n === 1 ? 'hm_cks_n1' : 'hm_cks_n', { n });
        const a = `<div class="hm-cks-slot"></div><div class="sh-tiles">${ckTile('sum', IC.chart, T('chk_nav_sum'), sumSub)}${ckTile('log', IC.list, T('chk_nav_days'), logSub)}</div>`;
        return shell(d, u, a, T('sh_quick'));
    }

    // ---------- Calendario, Notas, Plan Equipo, Capacitación, Mercadito, Consejos y Frases ----------
    function calendar(d, u) {
        const w = HM.wk && HM.wk.ok ? HM.wk : null; const c = w ? w.counts : null;
        const parts = [['cal-month', IC.cal, T('c_navMonth'), ''], ['cal-agenda', IC.list, T('c_navAgenda'), ''], ['cal-layers', IC.layers, T('c_navLayers'), '']];
        const a = (c ? kpis([kpi(T('sh_c_today'), String(c.today), c.today ? 'in' : ''), kpi(T('sh_c_tom'), String(c.tomorrow)), kpi(T('sh_c_week'), String(c.week))]) + line(c.late ? T(c.late === 1 ? 'sh_c_late1' : 'sh_c_late', { n: c.late }) : '') : metric(d.id)) + main('cal-new', T('sh_c_add')) + tiles(parts);
        return shell(d, u, a);
    }
    function notes(d, u) {
        const nt = S.me.notes || {}; const tr = nt.track || null; const n = Number(nt.notes) || 0; const cats = Number(nt.cats) || 0;
        const parts = [['nt-list', IC.note, T('sh_n_notes'), ''], ['nt-cats', IC.tag, T('sh_n_cats'), '']];
        const a = kpis([kpi(T('sh_n_notes'), String(n)), kpi(T('sh_n_cats'), String(cats)), tr ? kpi(T('sh_n_todo'), String(Number(tr.todo) || 0), tr.todo ? 'out' : '') : '']) + main('nt-new', T('sh_n_add')) + tiles(parts);
        return shell(d, u, a);
    }
    function spaces(d, u) {
        const sp = S.me.spaces || {};
        if (sp.needsConsent) return simple(d, u);
        const n = Number(sp.count) || 0; const nt = Number(sp.notices) || 0;
        const parts = [['sp-list', IC.people, T('sh_s_list'), '']];
        const a = kpis([kpi(T('sh_s_spaces'), String(n)), kpi(T('sh_s_notices'), String(nt), nt ? 'out' : '')]) + (C.has('spaces') ? main('sp-new', T('sh_s_add')) : '') + rows(parts);
        return shell(d, u, a);
    }
    function training(d, u) {
        const tr = S.me.training; if (!tr) return simple(d, u);
        const canMake = !!tr.open;
        const parts = [['tr-mine', IC.target, T('tr_navMine'), ''], canMake ? ['tr-assigned', IC.people, T('tr_navAssigned'), ''] : null, ['tr-certs', IC.star, T('tr_navCerts'), '']];
        const a = kpis([kpi(T('sh_t_active'), String(Number(tr.active) || 0)), kpi(T('sh_t_inv'), String(Number(tr.invites) || 0), tr.invites ? 'out' : '')]) + (canMake ? main('tr-new', T('sh_t_add')) : '') + tiles(parts);
        return shell(d, u, a);
    }
    function mercadito(d, u) {
        if (!C.has('mercadito')) return simple(d, u);
        const first = u.state === 'trial' && !(S.me.mkt && S.me.mkt.items);
        return shell(d, u, (first ? line(T('hm_k_mkt_run')) : metric(d.id)) + main('mk-new', T('mk_new')) + rows([['mk-list', IC.shop, T('sh_m_list'), '']]));
    }
    const daily = (d, u, list) => (C.has(d.id) ? shell(d, u, metric(d.id) + tiles(list)) : simple(d, u)); // Consejos y Frases: no hay nada que anotar; sus secciones, a un toque

    // ---------- solo su cifra (arriba, «Ir») ----------
    function metric(svc) {
        const x = C.metricOf(svc);
        const html = (x.big ? `<span class="hm-big${x.small ? ' hm-bs' : ''}">${esc(x.big)}${x.unit ? `<small>${esc(x.unit)}</small>` : ''}</span>` : '') + (x.sub ? `<span class="hm-sub">${esc(x.sub)}</span>` : '');
        return html ? `<div class="hm-sheet-m">${html}</div>` : '';
    }
    function simple(d, u) {
        const note = d.openAttrs ? '' : `<p class="hv-hint">${esc(T('hm_k_noopen'))}</p>`;
        return shell(d, u, metric(d.id) + note);
    }

    // ---------- lo pendiente: primero se confirma (Daniel, 2026-12-29: «que le picas y aparece la pantalla de confirmación») ----------
    // Sale en lugar de la hoja de siempre cuando el color tiene número. De a uno: se confirma (o se deja para después) y pasa al siguiente; «Deshacer» regresa lo último.
    const okPay = () => okAmount(Q.amount);
    const plain = (cents) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
    const btn = (act_, label, cls, extra) => `<button type="button" class="${cls}" data-act="${act_}"${extra || ''}${Q.busy ? ' disabled' : ''}>${label}</button>`;
    const fact = (label, value, cls) => `<div class="sh-fact${cls ? ` ${cls}` : ''}"><span>${esc(label)}</span>${value}</div>`;
    const monthCap = (month) => { const m = C.monthName(`${month}-01`); return m.charAt(0).toUpperCase() + m.slice(1); };
    const other = (d) => btn('home-sh-more', `<span>${esc(T(C.canAdd(d.id) ? 'sh_other' : 'sh_rest'))}</span>${IC.chev}`, 'sh-more');
    const whenOf = (it) => {
        if (it.type === 'pay') return it.late ? T('sh_due_late', { date: C.shortDate(it.due) }) : T('sh_due_today');
        if (it.type === 'valid') return T(it.daysLeft === 1 ? 'sh_v_last' : 'sh_v_when');
        if (it.type === 'inv') return it.late ? T('sh_inv_late') : it.deadline ? T('sh_inv_due', { date: C.shortDate(it.deadline) }) : T('sh_inv_todo');
        return T(it.late ? 'sh_row_late' : 'sh_row_today');
    };
    function card(it, many) {
        const err = Q.error ? `<p class="mi-err" role="alert">${esc(Q.error)}</p>` : '';
        const skip = (label) => btn('home-sh-skip', esc(T(label)), 'sh-ghost');
        if (it.type === 'pay') {
            const accounts = H.fin.quickKit.accounts().map((a) => `<button type="button" data-act="home-sh-acc" data-v="${a}" aria-pressed="${Q.account === a}">${esc(H.fin.quickKit.accName(a))}</button>`).join('');
            const amount = Q.edit
                ? `<label class="sh-pamt"><span aria-hidden="true">$</span><input id="mi-sh-pamt" type="text" inputmode="decimal" data-money="bare" enterkeyhint="done" autocomplete="off" maxlength="20" value="${esc(Q.amount)}" aria-label="${esc(T('sh_amt'))}"></label>`
                : `<b>${C.amt(it.cents, it.cur)}</b>`;
            return `<h3>${esc(T('hm_t_debt', { name: it.name }))}</h3>${fact(T('sh_amt'), amount)}<p class="sh-lbl">${esc(T('sh_paid_with'))}</p><div class="sh-chips sh-accs" role="group" aria-label="${esc(T('sh_paid_with'))}">${accounts}</div>${err}`
                + `<form id="mi-sh-pform" class="sh-pform" novalidate><button type="submit" class="sh-yes" data-act="home-sh-pay"${Q.busy || (Q.edit && !okPay()) ? ' disabled' : ''}>${esc(T(Q.busy ? 'sh_saving' : 'sh_pay_yes'))}</button></form>`
                + `<div class="sh-two">${Q.edit ? '' : btn('home-sh-edit', esc(T('sh_amt_change')), 'sh-ghost')}${skip('sh_not_yet')}</div>`;
        }
        if (it.type === 'valid') {
            const left = it.inCents - it.outCents;
            return `<h3>${esc(T('sh_v_q', { month: monthCap(it.month) }))}</h3>${fact(T('sh_v_in'), `<b class="in">${C.amt(it.inCents, it.cur)}</b>`)}${fact(T('sh_v_out'), `<b class="out">${C.amt(it.outCents, it.cur)}</b>`)}${fact(T(left < 0 ? 'sh_v_short' : 'sh_v_left'), `<b>${C.amt(Math.abs(left), it.cur)}</b>`, 'big')}${err}`
                + btn('home-sh-valid', esc(T(Q.busy ? 'sh_saving' : 'sh_v_yes')), 'sh-yes')
                + `<div class="sh-two">${btn('home-sh-adjust', esc(T('sh_v_adjust')), 'sh-ghost')}${skip('sh_not_yet')}</div>`;
        }
        if (it.type === 'inv') {
            // un gasto del registro rápido se revisa primero: hasta entonces no se puede marcar como pedida ni subirle factura
            return `<h3>${esc(it.merchant ? T('sh_inv_t', { name: it.merchant }) : T('sh_inv_t0'))}</h3>${fact(T('sh_amt'), `<b>${C.amt(it.cents, 'MXN')}</b>`)}${it.bought ? fact(T('sh_inv_bought'), `<em>${esc(C.shortDate(it.bought))}</em>`) : ''}${it.quick ? `<p class="sh-det">${esc(T('sh_inv_quick'))}</p>` : ''}${err}`
                + btn('home-sh-up', esc(T(it.quick ? 'sh_inv_review' : 'sh_inv_up')), 'sh-yes')
                + `<div class="sh-two">${it.quick ? '' : btn('home-sh-inv', esc(T('sh_inv_asked')), 'sh-ghost', ' data-v="request"')}${btn('home-sh-inv', esc(T('sh_inv_none')), 'sh-ghost', ' data-v="no_invoice"')}${it.quick && many ? btn('home-sh-skip', esc(T('sh_next')), 'sh-ghost', ' data-v="next"') : ''}</div>`;
        }
        const go = `sh_go_${it.kind === 'invite' || it.kind === 'trn' || it.kind === 'spaces' || it.kind === 'trial' ? it.kind : 'event'}`;
        const sub = [it.detail, it.time].filter(Boolean).join(' · ');
        return `<h3>${esc(it.title)}</h3>${sub ? `<p class="sh-det">${esc(sub)}</p>` : ''}${err}${btn('home-sh-row', esc(T(go)), 'sh-yes')}${many ? `<div class="sh-two">${skip('sh_not_yet')}</div>` : ''}`;
    }
    function todoSheet(d, u) {
        const list = C.todo(d.id);
        if (list === null) return shell(d, u, '<div class="sh-wait"><div class="mi-spin" role="status"></div></div>', T('sh_td_load'));
        const left = list.filter((x) => !Q.gone.has(x.key) && !Q.skip.has(x.key));
        const done = Q.done ? `<p class="sh-done" role="status">${IC.check}<span>${esc(Q.done.text)}</span>${Q.done.undo ? btn('home-sh-undo', esc(T('sh_undo')), 'sh-undo') : ''}</p>` : '';
        const failed = d.id === 'invoices' && HM.invList && HM.invList.err;
        const open = list.filter((x) => !Q.gone.has(x.key)); const total = open.reduce((s, x) => s + x.n, 0); // lo que sigue pendiente, aunque se haya dejado para después (es lo que dice el número del color)
        const head = total ? T(total === 1 ? 'sh_td1' : 'sh_td', { n: total }) : T('sh_td0');
        if (!left.length) {
            const later = open.length; // nada de «Al día» si dejó algo para después
            const msg = failed ? T('sh_td_err') : later ? T(later === 1 ? 'sh_later1' : 'sh_later', { n: later }) : T('sh_td_none');
            const again = later ? btn('home-sh-skip', esc(T(later === 1 ? 'sh_again1' : 'sh_again')), 'sh-yes', ' data-v="again"') : '';
            return shell(d, u, `<div class="sh-conf">${done}<div class="sh-allok">${failed || later ? '' : IC.check}<b>${esc(msg)}</b></div>${again}${other(d)}</div>`, failed ? '' : head);
        }
        const it = left[0]; Q.item = it;
        const seen = Q.gone.size + Q.skip.size;
        const pos = seen + left.length > 1 ? ` · ${T('sh_of', { i: seen + 1, n: seen + left.length })}` : '';
        const fresh = Q.shown !== it.key; Q.shown = it.key; // solo entra con movimiento cuando cambia de pendiente, no cada que se repinta
        const next = it.type === 'inv' && !it.quick && left.length > 1 ? btn('home-sh-skip', esc(T('sh_next')), 'sh-more', ' data-v="next"') : '';
        const body = `<div class="sh-conf">${done}<div class="sh-item${fresh ? ' sh-in' : ''}"><span class="sh-when${it.late ? ' late' : ''}">${esc(whenOf(it))}${esc(pos)}</span>${card(it, left.length > 1)}</div>${next}${other(d)}</div>`;
        return shell(d, u, body, head);
    }

    // corre una confirmación: se bloquea mientras viaja, y si salió bien ese pendiente ya no vuelve a salir en esta hoja
    async function settle(run, done) {
        const m = Q.modal; const it = Q.item; if (Q.busy || !it) return;
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        Q.busy = true; Q.error = ''; H.render();
        const r = await run(it);
        if (Q.modal !== m) { if (r && r.ok) C.reload(); return; }
        Q.busy = false;
        if (!r || r.gone) return;
        if (r.ok) { Q.done = { key: it.key, ...done(it, r) }; if (!Q.done.keep) Q.gone.add(it.key); Q.edit = false; Q.uid = ''; Q.amount = ''; C.reload(); } else Q.error = r.error || '';
        if (S.modal === m) H.render();
    }
    function pay() {
        const it = Q.item; if (!it || it.type !== 'pay') return;
        if (Q.edit && !okPay()) return;
        if (!Q.uid) Q.uid = H.fin.quickKit.newUid();
        settle((x) => H.fin.payItem({ id: x.id, uid: Q.uid, amount: Q.edit ? Q.amount : plain(x.cents), account: Q.account }),
            (x, r) => { // si solo fue una parte, el mismo pendiente sigue ahí con lo que falta
                const restore = C.paid(x.id, r.cents);
                return { text: C.hidden() ? T('sh_paid_h') : T('sh_paid', { amt: C.money(r.cents, x.cur) }), keep: r.cents < x.cents, undo: () => H.fin.undoPay(x.id, r.eventId).then((u) => { if (u && u.ok) restore(); return u; }) };
            });
    }
    async function undo() {
        const m = Q.modal; const done = Q.done; if (Q.busy || !done || !done.undo) return;
        Q.busy = true; Q.error = ''; H.render();
        const r = await done.undo();
        if (Q.modal !== m) { if (r && r.ok) C.reload(); return; }
        Q.busy = false;
        if (!r || r.gone) return;
        if (r.ok) { Q.gone.delete(done.key); Q.done = null; Q.shown = ''; H.toast(T('sh_undone')); C.reload(); } else Q.error = r.error || '';
        if (S.modal === m) H.render();
    }
    // lo que abre otra pantalla: se cierra la hoja y se va por el camino de siempre
    const leave = (go) => { S.modal = null; H.render(); go(); };
    const pressAttrs = (attrs) => { let act_ = ''; const data = {}; String(attrs || '').replace(/data-([a-z-]+)="([^"]*)"/g, (all, k, v) => { if (k === 'act') act_ = v; else data[k.replace(/-([a-z])/g, (x, c) => c.toUpperCase())] = v; return all; }); if (act_) H.press(act_, data); };

    function build(d, u) {
        const svc = d.id;
        if (svc === 'finance') return finance(d, u);
        if (svc === 'checador') return C.ckQuick() ? checador(d, u) : simple(d, u);
        if (!d.openAttrs) return simple(d, u); // sin pantalla propia todavía
        if (svc === 'invoices') return invoices(d, u);
        if (svc === 'calendar' && C.has(svc)) return calendar(d, u);
        if (svc === 'notes' && C.has(svc)) return notes(d, u);
        if (svc === 'spaces') return spaces(d, u);
        if (svc === 'training') return training(d, u);
        if (svc === 'mercadito') return mercadito(d, u);
        if (svc === 'tips') return daily(d, u, [['tp-today', IC.bulb, T('tp_navToday'), ''], ['tp-topics', IC.tag, T('tp_navTopics'), ''], ['tp-saved', IC.star, T('tp_navSaved'), '']]);
        if (svc === 'frases') return daily(d, u, [['fr-today', IC.bulb, T('fr_navToday'), ''], ['fr-explore', IC.tag, T('fr_navExplore'), ''], ['fr-saved', IC.star, T('fr_navSaved'), '']]);
        return simple(d, u);
    }

    function modal(m, d, u) {
        if (Q.modal !== m) Object.assign(Q, { modal: m, kind: 'expense', cat: { expense: 'food', income: 'salary' }, amount: '', plan: '', auto: '', said: false, ask: '', uid: '', busy: false, dup: null, error: '', refocus: false, wantAmount: !!m.amount, drawn: false, scroll: {}, gone: new Set(), skip: new Set(), done: null, edit: false, wantPay: false, item: null, shown: '' });
        else { // se vuelve a pintar la misma hoja: se recuerda dónde iba el cursor y cuánto se habían deslizado las filas (la hoja vieja todavía está en la página)
            if (typing()) { Q.refocus = document.activeElement.id; Q.caret = document.activeElement.selectionStart; }
            Q.scroll = Object.fromEntries([...document.querySelectorAll('.hm-sheet.sh .sh-chips')].map((x) => [x.getAttribute('aria-label'), x.scrollLeft])); // por nombre: la fila de categorías puede quitarse
        }
        const onlyShut = d.id === 'finance' && finShut(); // con candado no se paga ni se valida desde aquí
        return m.todo && !onlyShut ? todoSheet(d, u) : build(d, u);
    }

    // después de pintar: las filas vuelven a donde estaban y, si se estaba escribiendo, el cursor regresa al monto. true = el foco ya quedó puesto
    function focus() {
        const dlg = dialog(); if (!dlg) return false;
        dlg.querySelectorAll('.sh-chips').forEach((x) => {
            x.scrollLeft = Q.scroll[x.getAttribute('aria-label')] || 0;
            const on = x.querySelector('[aria-pressed="true"]'); if (!on) return; // la elegida siempre se ve completa
            const box = x.getBoundingClientRect(); const chip = on.getBoundingClientRect();
            if (chip.right > box.right - 2) x.scrollLeft += chip.right - box.right + 12; else if (chip.left < box.left) x.scrollLeft -= box.left - chip.left + 12;
        });
        if (Q.wantPay) { // «Cambiar monto»: el cursor cae en la cantidad, ya seleccionada
            Q.wantPay = false; Q.drawn = true; const p = payEl(); if (p) { p.focus({ preventScroll: true }); p.select(); return true; }
        }
        if (!Q.refocus && !Q.wantAmount) {
            if (!Q.drawn) { Q.drawn = true; return false; } // recién abierta: el foco va a la ×, como en las demás hojas
            if (!dlg.contains(document.activeElement)) dlg.focus({ preventScroll: true }); // se volvió a pintar: el foco se queda en la hoja (sin marco alrededor de la ×)
            return true;
        }
        Q.drawn = true;
        const keep = Q.refocus; const input = keep === 'mi-sh-pamt' ? payEl() : amountEl(); Q.refocus = false; Q.wantAmount = false;
        if (!input) return false;
        input.focus({ preventScroll: true });
        if (keep && Q.caret !== null) { try { input.setSelectionRange(Q.caret, Q.caret); } catch { /* sin cursor */ } }
        return true;
    }
    // llegaron datos nuevos mientras la persona escribe: se cambian solo las cifras, sin volver a pintar (así no se le cierra el teclado)
    function patch() {
        const dlg = dialog(); const f = HM.fin;
        if (!dlg || dlg.dataset.svc !== 'finance' || !f || !f.ok) return;
        const k = dlg.querySelector('.sh-kpis'); if (k) k.innerHTML = finKpis(f);
        const left = dlg.querySelector('.sh-left b'); if (left) left.innerHTML = C.amt(f.balance, f.cur);
    }

    const press = (open, then, data) => { H.press(open); if (then) H.press(then, data); };
    const GO = {
        'fin-pay': () => H.fin.open({ sec: 'add', tab: 'pay' }),
        'fin-plan': () => H.fin.open({ sec: 'add', mode: 'plan' }),
        ...Object.fromEntries(MORE_KINDS.map((k) => [`fin-add-${k}`, () => H.fin.open({ sec: 'add', tab: k })])), // lo demás de «Anotar» (mi-proj.js)
        'inv-main': () => press('inv-open'), 'inv-alerts': () => press('inv-open', 'inv-alerts'), 'inv-biz': () => press('inv-open', 'inv-biz'), 'inv-add': () => H.inv.quickAdd(),
        'cal-month': () => press('cal-open', 'cal-tab', { screen: 'month' }), 'cal-agenda': () => press('cal-open', 'cal-tab', { screen: 'agenda' }), 'cal-layers': () => press('cal-open', 'cal-tab', { screen: 'layers' }), 'cal-new': () => press('cal-open', 'cal-new'),
        'nt-list': () => press('nt-open'), 'nt-cats': () => press('nt-open', 'nt-tab', { screen: 'cats' }), 'nt-new': () => press('nt-open', 'nt-new'),
        'sp-list': () => press('sp-open'), 'sp-new': () => press('sp-open', 'sp-new'),
        'tr-mine': () => press('tr-open'), 'tr-assigned': () => press('tr-open', 'tr-tab', { screen: 'assigned' }), 'tr-certs': () => press('tr-open', 'tr-tab', { screen: 'certs' }), 'tr-new': () => press('tr-open', 'tr-new'),
        'mk-list': () => press('mkt-open'), 'mk-new': () => press('mkt-open', 'mk-new'),
        'tp-today': () => press('tp-open'), 'tp-topics': () => press('tp-open', 'tp-tab', { screen: 'topics' }), 'tp-saved': () => press('tp-open', 'tp-tab', { screen: 'saved' }),
        'fr-today': () => press('fr-open'), 'fr-explore': () => press('fr-open', 'fr-tab', { screen: 'explore' }), 'fr-saved': () => press('fr-open', 'fr-tab', { screen: 'saved' }),
    };

    // ---------- «Anotar» desde la hoja ----------
    async function save(force) {
        const m = Q.modal; if (Q.busy || !H.fin || !okAmount(Q.amount)) return;
        const picked = pickedOf(HM.fin);
        if (!picked && !Q.said) { // el monto es igual a algo abierto de la proyección y no dijo si es eso: se pregunta una vez, para no anotarlo dos veces
            const same = openOf(HM.fin).find((x) => x.cents === centsOf(Q.amount));
            if (same) { Q.ask = keyOf(same); const el = amountEl(); if (el) el.blur(); H.render(); return; }
        }
        if (!Q.uid) Q.uid = H.fin.quickKit.newUid();
        const sent = { kind: Q.kind, category: Q.cat[Q.kind], account: Q.account, amount: Q.amount, uid: Q.uid, force };
        if (picked) { // con la clasificación de la proyección (el servidor pone la exacta)
            sent.category = H.fin.quickKit.cats(Q.kind).includes(picked.cat) ? picked.cat : Q.kind === 'income' ? 'other_inc' : 'other_exp';
            sent.plan = { id: picked.id, base: picked.base, take: true };
        }
        const input = amountEl(); if (input) input.blur(); // se cierra el teclado: así se ven las cifras nuevas
        Q.busy = true; Q.error = ''; Q.dup = null; H.render();
        const r = await H.fin.quickSave(sent);
        if (Q.modal === m) Q.busy = false;
        if (r.gone) return;
        if (r.ok || r.queued) {
            if (Q.modal === m) { Q.amount = ''; Q.uid = ''; Q.plan = ''; Q.auto = ''; Q.said = false; Q.ask = ''; }
            if (picked && r.ok && HM.fin && HM.fin.open) HM.fin.open = HM.fin.open.filter((x) => keyOf(x) !== keyOf(picked));
            const cat = picked ? picked.name : H.fin.catName(sent.category);
            H.toast(r.queued ? T('f_saved_offline') : C.hidden() || !HM.fin ? T('sh_saved_h', { cat }) : T('sh_saved', { amt: C.money(r.cents, HM.fin.cur), cat }));
        } else if (Q.modal === m) { Q.dup = r.dup || null; Q.error = r.error || ''; }
        if (S.modal === m) H.render();
        if (r.ok) { C.reload(); H.fin.sync(); }
    }

    function click(act_, el) {
        const v = el.dataset.v;
        switch (act_) {
            case 'home-sh-kind': if ((v === 'expense' || v === 'income') && v !== Q.kind) { Q.kind = v; if (Q.auto && Q.amount === Q.auto) Q.amount = ''; Q.plan = ''; Q.auto = ''; Q.said = false; Q.ask = ''; Q.dup = null; Q.error = ''; Q.uid = ''; H.render(); const b = document.querySelector(`.sh-seg [data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); } break;
            case 'home-sh-cat': Q.cat[Q.kind] = v; Q.dup = null; Q.uid = ''; el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); break;
            case 'home-sh-acc': Q.account = v; el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); break;
            case 'home-sh-dup': if (v === 'other') save(true); else { Q.dup = null; Q.amount = ''; Q.plan = ''; Q.auto = ''; Q.uid = ''; H.render(); } break;
            case 'home-sh-plan': { // tocar uno llena su monto (si no escribió otro); tocarlo otra vez lo suelta
                const off = Q.plan === v; const it = openOf(HM.fin).find((x) => keyOf(x) === v); const own = Q.amount && Q.amount !== Q.auto;
                Q.plan = off || !it ? '' : v;
                if (!own) { Q.amount = Q.plan && !C.hidden() ? plain(it.cents) : ''; Q.auto = Q.amount; }
                Q.dup = null; Q.error = ''; Q.ask = ''; Q.uid = ''; H.render(); break;
            }
            case 'home-sh-ask': if (!Q.ask) break; if (v === 'yes') Q.plan = Q.ask; else Q.said = true; Q.ask = ''; save(false); break;
            case 'home-sh-go': case 'home-sh-do': { const go = GO[el.dataset.go]; if (!go) break; S.modal = null; H.render(); go(); break; }
            case 'home-sh-edit': if (Q.item && !Q.busy) { Q.edit = true; Q.amount = C.hidden() ? '' : plain(Q.item.cents); Q.uid = ''; Q.error = ''; Q.wantPay = true; H.render(); } break;
            case 'home-sh-skip': if (v === 'again') { if (!Q.busy) { Q.skip.clear(); Q.shown = ''; Q.done = null; H.render(); } } else if (Q.item && !Q.busy) { if (v === 'next' && C.todo(Q.modal.svc).filter((x) => !Q.gone.has(x.key) && !Q.skip.has(x.key)).length < 2) break; Q.skip.add(Q.item.key); Q.done = null; Q.edit = false; Q.amount = ''; Q.uid = ''; Q.error = ''; if (!C.todo(Q.modal.svc).some((x) => !Q.gone.has(x.key) && !Q.skip.has(x.key))) { S.modal = null; } H.render(); } break;
            case 'home-sh-valid': settle((x) => H.fin.validateNext(x.month), (x) => ({ text: T('sh_v_done', { month: monthCap(x.month) }) })); break;
            case 'home-sh-adjust': { const it = Q.item; if (it && it.month) leave(() => H.fin.openAdjust(it.month)); break; }
            case 'home-sh-inv': if (v === 'request' || v === 'no_invoice') settle((x) => H.inv.mark(x.id, v), (x) => ({ text: T(v === 'request' ? 'sh_inv_asked_ok' : 'sh_inv_none_ok'), undo: () => H.inv.mark(x.id, v === 'request' ? 'unrequest' : 'reopen') })); break;
            case 'home-sh-up': { const it = Q.item; if (it && it.id) leave(() => H.inv.openUpload(it.id)); break; }
            case 'home-sh-row': { const it = Q.item; if (it && it.attrs) leave(() => pressAttrs(it.attrs)); break; }
            case 'home-sh-undo': undo(); break;
            case 'home-sh-more': { const svc = Q.modal.svc; S.modal = { type: 'home-svc', svc }; H.render(); break; }
            default: break;
        }
    }
    // lo que se escribe en el monto: se guarda y prende «Guardar», sin volver a pintar
    function input(event) {
        const t = event.target;
        if (t && t.id === 'mi-sh-pamt') { Q.amount = t.value; Q.uid = ''; if (Q.error) { Q.error = ''; document.querySelectorAll('.sh-conf .mi-err').forEach((x) => x.remove()); } const b = document.querySelector('.sh-yes'); if (b) b.disabled = Q.busy || !okPay(); return true; }
        if (!t || t.id !== 'mi-sh-amt') return false;
        Q.amount = t.value; Q.uid = ''; Q.said = false;
        if (Q.ask) { Q.ask = ''; Q.refocus = 'mi-sh-amt'; Q.caret = t.selectionStart; H.render(); return true; } // la pregunta se quita y vuelven los de la proyección
        if (Q.dup || Q.error) { Q.dup = null; Q.error = ''; document.querySelectorAll('.sh-form .sh-warn, .sh-form .mi-err').forEach((x) => x.remove()); }
        const b = document.querySelector('.sh-save'); if (b) b.disabled = Q.busy || !okAmount(Q.amount);
        return true;
    }
    const submit = () => { if (Q.modal && Q.modal.todo) pay(); else save(false); }; // Enter en la cantidad

    return { modal, focus, click, input, submit, patch, typing };
};
})();
