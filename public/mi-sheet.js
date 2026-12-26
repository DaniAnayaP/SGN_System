// ---------------------------------------------------------------------------
// «Mi cartera» (App 2) · LA HOJA DE CADA SERVICIO en Inicio (Daniel, 2026-12-26: «Potencialicemos este apartado! Más ejecutivo, práctico y dinámico» → «Se puede ambas?... y solo el icono de cambiar?» → «Me gusta, constrúyelo!»)
//   Al tocar un servicio sale su hoja, con DOS vistas y UN icono junto a la × para cambiar entre ellas (la que se elige se recuerda en este teléfono):
//     A «Anotar / hacer»: lo principal se hace ahí mismo (Finanzas: gasto o ingreso; Checador: checar; Facturas, Calendario, Notas…: su botón de agregar) y cuadros que llevan directo a cada parte.
//     B «Tablero»: la cifra o el gráfico general del servicio y filas a cada parte.
//   Los que no tienen nada que hacer al vuelo se quedan con una sola vista (sin icono). Las dos vistas ocupan el mismo alto, así que cambiar no mueve la hoja.
// Aquí no hay reglas de ningún servicio: guardar usa lo mismo que «Anotar» (fin.quickSave: validación, «¿Es el mismo?», cola sin internet) y lo demás aprieta los botones que ya existen (H.press).
// mi-home.js lo arma (window.MiSheet) y le pasa sus datos ya leídos; todo texto que viene de la persona o del servidor se escapa con esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        sh_board: 'Ver como tablero', sh_todo: 'Ver para anotar', sh_todo_ck: 'Ver para checar',
        sh_in: 'Entró', sh_out: 'Salió', sh_left: 'Me queda', sh_left_in: 'Me queda en {month}',
        sh_kind_q: 'Qué vas a anotar', sh_exp: 'Gasto', sh_inc: 'Ingreso', sh_amount: 'Monto', sh_save: 'Guardar', sh_saving: 'Guardando…', sh_cat_exp: 'En qué', sh_cat_inc: 'De dónde', sh_acc_exp: 'Con qué pagaste', sh_acc_inc: 'Dónde entró',
        sh_saved: 'Guardado: {amt} en {cat}.', sh_saved_h: 'Guardado en {cat}.', sh_pend1: '1 movimiento guardado en este teléfono, falta enviarlo.', sh_pend: '{n} movimientos guardados en este teléfono, falta enviarlos.',
        sh_ana: 'Análisis', sh_ana_s: 'Gráficas', sh_ana_b: 'En qué gasto · Tengo y debo', sh_mov: 'Movimientos', sh_mov_n: '{n} este mes', sh_mov_0: 'Nada aún', sh_mov_0b: 'Nada anotado este mes',
        sh_pay: 'Abonar', sh_debt1: '1 deuda', sh_debt: '{n} deudas', sh_goal1: '1 meta', sh_goal: '{n} metas', sh_owed1: '1 me debe', sh_owed: '{n} me deben', sh_invest1: '1 inversión', sh_invest: '{n} inversiones',
        sh_prof: 'Mi perfil', sh_prof_s: 'Presupuesto, metas y deudas', sh_cap_of: 'del tope', sh_cap_no: 'sin tope', sh_cap_aria: 'Llevas {p}% de tu presupuesto del mes',
        sh_i_toask: 'Por pedir', sh_i_late: 'Vencidas', sh_i_done: 'Facturadas', sh_i_next: 'La primera vence el {date}.', sh_i_ok: 'No te falta pedir ninguna factura.', sh_i_add: 'Gasto a facturar',
        sh_c_today: 'Hoy', sh_c_tom: 'Mañana', sh_c_week: '7 días', sh_c_add: 'Evento', sh_c_late1: '1 cosa por atender.', sh_c_late: '{n} cosas por atender.',
        sh_n_add: 'Nota', sh_n_todo: 'Por hacer', sh_n_notes: 'Notas', sh_n_cats: 'Categorías',
        sh_s_add: 'Nuevo espacio', sh_s_list: 'Mis espacios', sh_s_spaces: 'Espacios', sh_s_notices: 'Avisos nuevos',
        sh_t_add: 'Armar un plan', sh_t_active: 'Planes activos', sh_t_inv: 'Invitaciones',
        sh_m_list: 'Mis publicaciones',
    },
    en: {
        sh_board: 'View as dashboard', sh_todo: 'View to add', sh_todo_ck: 'View to clock in',
        sh_in: 'In', sh_out: 'Out', sh_left: 'Left', sh_left_in: 'Left in {month}',
        sh_kind_q: 'What are you adding', sh_exp: 'Expense', sh_inc: 'Income', sh_amount: 'Amount', sh_save: 'Save', sh_saving: 'Saving…', sh_cat_exp: 'On what', sh_cat_inc: 'From', sh_acc_exp: 'Paid with', sh_acc_inc: 'Went to',
        sh_saved: 'Saved: {amt} in {cat}.', sh_saved_h: 'Saved in {cat}.', sh_pend1: '1 entry saved on this phone, not sent yet.', sh_pend: '{n} entries saved on this phone, not sent yet.',
        sh_ana: 'Analysis', sh_ana_s: 'Charts', sh_ana_b: 'Where I spend · I have and owe', sh_mov: 'Entries', sh_mov_n: '{n} this month', sh_mov_0: 'Nothing yet', sh_mov_0b: 'Nothing noted this month',
        sh_pay: 'Pay', sh_debt1: '1 debt', sh_debt: '{n} debts', sh_goal1: '1 goal', sh_goal: '{n} goals', sh_owed1: '1 owes me', sh_owed: '{n} owe me', sh_invest1: '1 investment', sh_invest: '{n} investments',
        sh_prof: 'My profile', sh_prof_s: 'Budget, goals and debts', sh_cap_of: 'of budget', sh_cap_no: 'no budget', sh_cap_aria: 'You have used {p}% of this month’s budget',
        sh_i_toask: 'To request', sh_i_late: 'Overdue', sh_i_done: 'Invoiced', sh_i_next: 'The first is due {date}.', sh_i_ok: 'You have no invoice left to request.', sh_i_add: 'Expense to invoice',
        sh_c_today: 'Today', sh_c_tom: 'Tomorrow', sh_c_week: '7 days', sh_c_add: 'Event', sh_c_late1: '1 thing to handle.', sh_c_late: '{n} things to handle.',
        sh_n_add: 'Note', sh_n_todo: 'To do', sh_n_notes: 'Notes', sh_n_cats: 'Categories',
        sh_s_add: 'New space', sh_s_list: 'My spaces', sh_s_spaces: 'Spaces', sh_s_notices: 'New notices',
        sh_t_add: 'Make a plan', sh_t_active: 'Active plans', sh_t_inv: 'Invitations',
        sh_m_list: 'My posts',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    board: svg('<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>'),
    pen: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    chart: svg('<path d="M5 20V11M12 20V4M19 20v-7M3 20h18"/>'),
    list: svg('<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    wallet: svg('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4M21 9h-5a2 2 0 0 0 0 4h5z"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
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
    const Q = { modal: null, kind: 'expense', cat: { expense: 'food', income: 'salary' }, account: 'cash', amount: '', uid: '', busy: false, dup: null, error: '', refocus: false, caret: null, wantAmount: false, drawn: false, scroll: [] };

    const view = () => (H.store.get('homeSheetView', 'a') === 'b' ? 'b' : 'a');
    const dialog = () => document.querySelector('.hm-sheet.sh');
    const amountEl = () => document.getElementById('mi-sh-amt');
    const typing = () => !!(document.activeElement && document.activeElement.id === 'mi-sh-amt');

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
    const chart = (html) => (html ? `<div class="sh-card">${html}</div>` : '');
    const openBtn = (d) => (d.openAttrs ? `<button type="button" class="sh-main" data-act="home-go" data-go="${esc(C.goAct(d.openAttrs))}" data-gsvc="${esc(C.goSvc(d.openAttrs))}" data-hm-first><span>${esc(T('hm_sheet_open'))}</span></button>` : '');

    // el marco de todas las hojas: asa, logo + nombre + estado, el icono de las dos vistas (solo si hay dos), × y, abajo, «Qué es este servicio»
    function shell(d, u, a, b) {
        const two = !!b; const v = two ? view() : 'a';
        const pane = (id, html) => `<div class="sh-pane${v === id ? ' on' : ''}" data-pane="${id}"${v === id ? '' : ' inert aria-hidden="true"'}>${html}</div>`;
        return `<div class="mi-modal-bg hm-bg" role="presentation"><div class="mi-modal hm-sheet sh${C.hidden() ? ' hm-hide' : ''}" data-svc="${d.id}" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="hm-sheet-t" style="--svc:${C.color(d.id)}">`
            + `<div class="hm-cks-top"><span class="hm-grab" aria-hidden="true"></span><div class="hm-cks-head">${d.logo}<div class="sh-tt"><h2 id="hm-sheet-t">${esc(d.title)}</h2><small class="sh-st sh-s-${C.pillCls(u)}">${esc(C.pillText(u))}</small></div>`
            + (two ? `<button type="button" class="hm-x hm-sw" data-act="home-sh-view" aria-label="${esc(swLabel(d.id, v))}">${v === 'a' ? IC.board : IC.pen}</button>` : '')
            + `<button type="button" class="hm-x" data-act="home-close" data-hm-first aria-label="${esc(T('hm_sheet_close'))}">${IC.x}</button></div></div>`
            + `<div class="sh-body">${pane('a', a)}${two ? pane('b', b) : ''}</div>`
            + `<button type="button" class="hm-link" data-act="um-info" data-svc="${d.id}">${esc(T('hm_sheet_info'))} ›</button></div></div>`;
    }
    const swLabel = (svc, v) => T(v === 'a' ? 'sh_board' : svc === 'checador' ? 'sh_todo_ck' : 'sh_todo');

    // ---------- Finanzas ----------
    const short = (cents) => Math.abs(cents) >= 10000000; // de $100,000 en adelante va acortado, para que quepan las tres cifras
    const cash = (cents, cur) => C.amt(cents, cur, short(cents));
    const finKpis = (f) => [kpi(T('sh_in'), cash(f.income, f.cur), 'in'), kpi(T('sh_out'), cash(f.expense, f.cur), 'out'), kpi(T('sh_left'), cash(f.balance, f.cur))].join('');
    const movText = (f, empty) => (f.monthCount ? T('sh_mov_n', { n: f.monthCount }) : T(empty));
    const paySub = (f) => {
        const p = f.pay || {};
        const part = (n, one, many) => (n ? T(n === 1 ? one : many, { n }) : '');
        return [part(p.debt, 'sh_debt1', 'sh_debt'), part(p.goals, 'sh_goal1', 'sh_goal'), part(p.owed, 'sh_owed1', 'sh_owed'), part(p.invest, 'sh_invest1', 'sh_invest')].filter(Boolean).slice(0, 2).join(' · ');
    };
    function finForm(f) {
        const kit = H.fin.quickKit; const income = Q.kind === 'income'; const cat = Q.cat[Q.kind];
        const seg = (v, key) => `<button type="button" data-act="home-sh-kind" data-v="${v}" aria-pressed="${Q.kind === v}">${esc(T(key))}</button>`;
        const cats = kit.cats(Q.kind).map((c) => `<button type="button" data-act="home-sh-cat" data-v="${c}" aria-pressed="${cat === c}">${kit.icon(c)}<span>${esc(H.fin.catName(c))}</span></button>`).join('');
        const accounts = kit.accounts().map((a) => `<button type="button" data-act="home-sh-acc" data-v="${a}" aria-pressed="${Q.account === a}">${esc(kit.accName(a))}</button>`).join('');
        const dup = Q.dup ? `<div class="sh-warn" role="alert"><p><b>${esc(T('f_dup_title'))}</b> ${esc(T('f_dup_text', { amount: C.money(Q.dup.amountCents, f.cur), cat: H.fin.catName(Q.dup.category) }))}</p><div><button type="button" data-act="home-sh-dup" data-v="same">${esc(T('f_dup_same'))}</button><button type="button" class="on" data-act="home-sh-dup" data-v="other">${esc(T('f_dup_other'))}</button></div></div>` : '';
        const n = H.fin.pendingCount();
        return `<form class="sh-form" id="mi-sh-form" novalidate><div class="sh-seg" role="group" aria-label="${esc(T('sh_kind_q'))}">${seg('expense', 'sh_exp')}${seg('income', 'sh_inc')}</div>`
            + `<div class="sh-amt"><label for="mi-sh-amt"><span aria-hidden="true">$</span><input id="mi-sh-amt" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="20" placeholder="0" value="${esc(Q.amount)}" aria-label="${esc(T('sh_amount'))}"></label>`
            + `<button type="submit" class="sh-save" data-act="home-sh-save"${!Q.busy && okAmount(Q.amount) ? '' : ' disabled'}>${IC.check}<span>${esc(T(Q.busy ? 'sh_saving' : 'sh_save'))}</span></button></div>`
            + `<div class="sh-chips" role="group" aria-label="${esc(T(income ? 'sh_cat_inc' : 'sh_cat_exp'))}">${cats}</div><div class="sh-chips sh-accs" role="group" aria-label="${esc(T(income ? 'sh_acc_inc' : 'sh_acc_exp'))}">${accounts}</div>`
            + dup + (Q.error ? `<p class="mi-err" role="alert">${esc(Q.error)}</p>` : '') + (n ? line(T(n === 1 ? 'sh_pend1' : 'sh_pend', { n })) : '') + '</form>';
    }
    function finBoard(f) {
        const cap = f.budgetTotal > 0; const pct = cap ? Math.max(0, Math.round(((f.budgetTotal - f.budgetLeft) / f.budgetTotal) * 100)) : 0;
        return `<div class="sh-board"><span class="sh-ring${pct > 100 ? ' over' : ''}" style="--p:${Math.min(100, pct)}" role="img" aria-label="${esc(cap ? T('sh_cap_aria', { p: pct }) : T('sh_cap_no'))}"><span><b>${cap ? `${pct}%` : '—'}</b><small>${esc(T(cap ? 'sh_cap_of' : 'sh_cap_no'))}</small></span></span>`
            + `<span class="sh-bt"><small>${esc(T('sh_left_in', { month: C.monthName(`${f.month}-01`) }))}</small><b>${C.amt(f.balance, f.cur)}</b><span>${esc(T('sh_in'))} ${C.amt(f.income, f.cur)}</span><span>${esc(T('sh_out'))} ${C.amt(f.expense, f.cur)}</span></span></div>`;
    }
    function finance(d, u) {
        const f = HM.fin; const paused = !!(S.me.finance && S.me.finance.paused);
        if (!f || !f.ok || paused || !H.fin) { // leyendo, sin aceptar el aviso, con error o en pausa: lo de siempre, con «Abrir»
            const msg = f === undefined ? T('hm_f_loading') : f && f.consent === false ? T('hm_f_consent') : !f || !f.ok ? T('hm_f_err') : '';
            return shell(d, u, (f && f.ok ? kpis([finKpis(f)]) : line(msg)) + openBtn(d), '');
        }
        const sub = paySub(f);
        const a = `<div class="sh-kpis">${finKpis(f)}</div>${finForm(f)}${tiles([['fin-ana', IC.chart, T('sh_ana'), T('sh_ana_s')], ['fin-mov', IC.list, T('sh_mov'), movText(f, 'sh_mov_0')], sub ? ['fin-pay', IC.wallet, T('sh_pay'), sub] : null])}`;
        const round = (attrs, icon, label) => `<button type="button" ${attrs}><i>${icon}</i><span>${esc(label)}</span></button>`;
        const b = finBoard(f)
            + `<div class="sh-rounds">${round('data-act="home-sh-quick" data-v="expense"', IC.plus, T('sh_exp'))}${round('data-act="home-sh-quick" data-v="income"', IC.down, T('sh_inc'))}${round(act('fin-pay'), IC.wallet, T('sh_pay'))}</div>`
            + rows([['fin-ana', IC.chart, T('sh_ana'), T('sh_ana_b')], ['fin-mov', IC.list, T('sh_mov'), movText(f, 'sh_mov_0b')], ['fin-prof', IC.user, T('sh_prof'), T('sh_prof_s')]]);
        return shell(d, u, a, b);
    }

    // ---------- Facturas ----------
    function invoices(d, u) {
        const i = HM.inv;
        if (!i || !i.ok) return simple(d, u);
        const c = i.counts || {}; const nav = H.inv && H.inv.navState ? H.inv.navState() : {};
        const alerts = !!(nav.hasEntities || i.billed || Object.keys(c).some((k) => c[k]));
        const parts = [['inv-main', IC.receipt, T('svn_inv'), ''], alerts ? ['inv-alerts', IC.bell, T('svn_inv_alerts'), ''] : null, ['inv-biz', IC.shop, T('svn_inv_ents'), '']];
        const a = kpis([kpi(T('sh_i_toask'), String(i.open), i.open ? 'out' : ''), kpi(T('sh_i_late'), String(c.late || 0), c.late ? 'bad' : ''), kpi(T('sh_i_done'), String(c.done || 0), c.done ? 'in' : '')])
            + line(i.open ? (i.next ? T('sh_i_next', { date: C.shortDate(i.next) }) : '') : T('sh_i_ok')) + main('inv-add', T('sh_i_add')) + tiles(parts);
        const k = chart(C.chart('invoices'));
        return shell(d, u, a, k ? k + rows(parts) : '');
    }

    // ---------- Checador (su hoja rápida de siempre es la vista A; la pinta mi-chk.js en .hm-cks-slot) ----------
    function checador(d, u) {
        const c = HM.ck && HM.ck.ok ? HM.ck : null;
        const week = c ? c.days.reduce((a, x) => a + (Number(x.v.personal) || 0), 0) : 0;
        const n = Number((S.me.chkp && S.me.chkp.punches) || 0);
        const ckTile = (tab, icon, title, sub) => `<button type="button" data-act="home-ck" data-tab="${tab}">${icon}<b>${esc(title)}</b><small>${esc(sub)}</small></button>`;
        const sumSub = week ? T('hm_cks_week', { t: C.hmWords(week) }) : T('hm_cks_week0'); const logSub = T(n === 1 ? 'hm_cks_n1' : 'hm_cks_n', { n });
        const a = `<div class="hm-cks-slot"></div><div class="sh-tiles">${ckTile('sum', IC.chart, T('chk_nav_sum'), sumSub)}${ckTile('log', IC.list, T('chk_nav_days'), logSub)}</div>`;
        const k = chart(C.chart('checador'));
        const ckRow = (tab, icon, title, sub) => `<button type="button" data-act="home-ck" data-tab="${tab}">${icon}<span><b>${esc(title)}</b><small>${esc(sub)}</small></span><i class="sh-chev" aria-hidden="true">${IC.chev}</i></button>`;
        return shell(d, u, a, k ? `${k}<div class="sh-rows">${ckRow('sum', IC.chart, T('chk_nav_sum'), sumSub)}${ckRow('log', IC.list, T('chk_nav_days'), logSub)}</div>` : '');
    }

    // ---------- Calendario, Notas, Plan Equipo, Capacitación, Mercadito, Consejos y Frases ----------
    function calendar(d, u) {
        const w = HM.wk && HM.wk.ok ? HM.wk : null; const c = w ? w.counts : null;
        const parts = [['cal-month', IC.cal, T('c_navMonth'), ''], ['cal-agenda', IC.list, T('c_navAgenda'), ''], ['cal-layers', IC.layers, T('c_navLayers'), '']];
        const a = (c ? kpis([kpi(T('sh_c_today'), String(c.today), c.today ? 'in' : ''), kpi(T('sh_c_tom'), String(c.tomorrow)), kpi(T('sh_c_week'), String(c.week))]) + line(c.late ? T(c.late === 1 ? 'sh_c_late1' : 'sh_c_late', { n: c.late }) : '') : metric(d.id)) + main('cal-new', T('sh_c_add')) + tiles(parts);
        const k = chart(C.chart('calendar'));
        return shell(d, u, a, k ? k + rows(parts) : '');
    }
    function notes(d, u) {
        const nt = S.me.notes || {}; const tr = nt.track || null; const n = Number(nt.notes) || 0; const cats = Number(nt.cats) || 0;
        const parts = [['nt-list', IC.note, T('sh_n_notes'), ''], ['nt-cats', IC.tag, T('sh_n_cats'), '']];
        const a = kpis([kpi(T('sh_n_notes'), String(n)), kpi(T('sh_n_cats'), String(cats)), tr ? kpi(T('sh_n_todo'), String(Number(tr.todo) || 0), tr.todo ? 'out' : '') : '']) + main('nt-new', T('sh_n_add')) + tiles(parts);
        const k = chart(C.chart('notes'));
        return shell(d, u, a, k ? k + rows(parts) : '');
    }
    function spaces(d, u) {
        const sp = S.me.spaces || {};
        if (sp.needsConsent) return simple(d, u);
        const n = Number(sp.count) || 0; const nt = Number(sp.notices) || 0;
        const parts = [['sp-list', IC.people, T('sh_s_list'), '']];
        const a = kpis([kpi(T('sh_s_spaces'), String(n)), kpi(T('sh_s_notices'), String(nt), nt ? 'out' : '')]) + (C.has('spaces') ? main('sp-new', T('sh_s_add')) : '') + rows(parts);
        const k = chart(C.chart('spaces'));
        return shell(d, u, a, k ? k + rows(parts) : '');
    }
    function training(d, u) {
        const tr = S.me.training; if (!tr) return simple(d, u);
        const canMake = !!tr.open;
        const parts = [['tr-mine', IC.target, T('tr_navMine'), ''], canMake ? ['tr-assigned', IC.people, T('tr_navAssigned'), ''] : null, ['tr-certs', IC.star, T('tr_navCerts'), '']];
        const a = kpis([kpi(T('sh_t_active'), String(Number(tr.active) || 0)), kpi(T('sh_t_inv'), String(Number(tr.invites) || 0), tr.invites ? 'out' : '')]) + (canMake ? main('tr-new', T('sh_t_add')) : '') + tiles(parts);
        const k = chart(C.chart('training'));
        return shell(d, u, a, k ? k + rows(parts) : '');
    }
    function mercadito(d, u) {
        if (!C.has('mercadito')) return simple(d, u);
        const first = u.state === 'trial' && !(S.me.mkt && S.me.mkt.items);
        return shell(d, u, (first ? line(T('hm_k_mkt_run')) : metric(d.id)) + main('mk-new', T('mk_new')) + rows([['mk-list', IC.shop, T('sh_m_list'), '']]), '');
    }
    const daily = (d, u, list) => (C.has(d.id) ? shell(d, u, metric(d.id) + tiles(list), '') : simple(d, u)); // Consejos y Frases: no hay nada que anotar; sus secciones, a un toque

    // ---------- una sola vista: su cifra y «Abrir» ----------
    function metric(svc) {
        const x = C.metricOf(svc);
        const html = (x.big ? `<span class="hm-big${x.small ? ' hm-bs' : ''}">${esc(x.big)}${x.unit ? `<small>${esc(x.unit)}</small>` : ''}</span>` : '') + (x.sub ? `<span class="hm-sub">${esc(x.sub)}</span>` : '');
        return html ? `<div class="hm-sheet-m">${html}</div>` : '';
    }
    function simple(d, u) {
        const note = d.openAttrs ? '' : `<p class="hv-hint">${esc(T('hm_k_noopen'))}</p>`;
        return shell(d, u, metric(d.id) + note + openBtn(d), '');
    }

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
        if (Q.modal !== m) Object.assign(Q, { modal: m, kind: 'expense', cat: { expense: 'food', income: 'salary' }, amount: '', uid: '', busy: false, dup: null, error: '', refocus: false, wantAmount: false, drawn: false, scroll: [] });
        else { // se vuelve a pintar la misma hoja: se recuerda dónde iba el cursor y cuánto se habían deslizado las filas (la hoja vieja todavía está en la página)
            if (typing()) { Q.refocus = true; Q.caret = document.activeElement.selectionStart; }
            Q.scroll = [...document.querySelectorAll('.hm-sheet.sh .sh-chips')].map((x) => x.scrollLeft);
        }
        return build(d, u);
    }

    // después de pintar: las filas vuelven a donde estaban y, si se estaba escribiendo, el cursor regresa al monto. true = el foco ya quedó puesto
    function focus() {
        const dlg = dialog(); if (!dlg) return false;
        dlg.querySelectorAll('.sh-chips').forEach((x, i) => {
            x.scrollLeft = Q.scroll[i] || 0;
            const on = x.querySelector('[aria-pressed="true"]'); if (!on) return; // la elegida siempre se ve completa
            const box = x.getBoundingClientRect(); const chip = on.getBoundingClientRect();
            if (chip.right > box.right - 2) x.scrollLeft += chip.right - box.right + 12; else if (chip.left < box.left) x.scrollLeft -= box.left - chip.left + 12;
        });
        if (!Q.refocus && !Q.wantAmount) {
            if (!Q.drawn) { Q.drawn = true; return false; } // recién abierta: el foco va a la ×, como en las demás hojas
            if (!dlg.contains(document.activeElement)) dlg.focus({ preventScroll: true }); // se volvió a pintar: el foco se queda en la hoja (sin marco alrededor de la ×)
            return true;
        }
        Q.drawn = true;
        const input = amountEl(); const keep = Q.refocus; Q.refocus = false; Q.wantAmount = false;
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
        const board = dlg.querySelector('.sh-board'); if (board) board.outerHTML = finBoard(f);
    }

    // cambiar de vista NO vuelve a pintar: las dos ya están en la hoja, una sobre otra
    function setView(v) {
        H.store.set('homeSheetView', v);
        const dlg = dialog(); if (!dlg) return;
        dlg.querySelectorAll('.sh-pane').forEach((p) => { const on = p.dataset.pane === v; p.classList.toggle('on', on); p.inert = !on; if (on) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden', 'true'); });
        const sw = dlg.querySelector('.hm-sw'); if (sw) { sw.innerHTML = v === 'a' ? IC.board : IC.pen; sw.setAttribute('aria-label', swLabel(dlg.dataset.svc, v)); }
    }

    const press = (open, then, data) => { H.press(open); if (then) H.press(then, data); };
    const GO = {
        'fin-ana': () => H.fin.open({ sec: 'ana' }), 'fin-mov': () => H.fin.open({ sec: 'mov' }), 'fin-pay': () => H.fin.open({ sec: 'add', tab: 'pay' }), 'fin-prof': () => H.fin.open({ sec: 'prof' }),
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
        if (!Q.uid) Q.uid = H.fin.quickKit.newUid();
        const sent = { kind: Q.kind, category: Q.cat[Q.kind], account: Q.account, amount: Q.amount, uid: Q.uid, force };
        const input = amountEl(); if (input) input.blur(); // se cierra el teclado: así se ven las cifras nuevas
        Q.busy = true; Q.error = ''; Q.dup = null; H.render();
        const r = await H.fin.quickSave(sent);
        if (Q.modal === m) Q.busy = false;
        if (r.gone) return;
        if (r.ok || r.queued) {
            if (Q.modal === m) { Q.amount = ''; Q.uid = ''; }
            const cat = H.fin.catName(sent.category);
            H.toast(r.queued ? T('f_saved_offline') : C.hidden() || !HM.fin ? T('sh_saved_h', { cat }) : T('sh_saved', { amt: C.money(r.cents, HM.fin.cur), cat }));
        } else if (Q.modal === m) { Q.dup = r.dup || null; Q.error = r.error || ''; }
        if (S.modal === m) H.render();
        if (r.ok) { C.reload(); H.fin.sync(); }
    }

    function click(act_, el) {
        const v = el.dataset.v;
        switch (act_) {
            case 'home-sh-view': setView(view() === 'a' ? 'b' : 'a'); break;
            case 'home-sh-kind': if ((v === 'expense' || v === 'income') && v !== Q.kind) { Q.kind = v; Q.dup = null; Q.error = ''; Q.uid = ''; H.render(); const b = document.querySelector(`.sh-seg [data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); } break;
            case 'home-sh-quick': Q.kind = v === 'income' ? 'income' : 'expense'; Q.dup = null; Q.error = ''; Q.uid = ''; Q.wantAmount = true; H.store.set('homeSheetView', 'a'); H.render(); break; // desde el tablero: a «Anotar», con el monto listo para escribir
            case 'home-sh-cat': Q.cat[Q.kind] = v; Q.dup = null; Q.uid = ''; el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); break;
            case 'home-sh-acc': Q.account = v; el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); break;
            case 'home-sh-dup': if (v === 'other') save(true); else { Q.dup = null; Q.amount = ''; Q.uid = ''; H.render(); } break;
            case 'home-sh-go': case 'home-sh-do': { const go = GO[el.dataset.go]; if (!go) break; S.modal = null; H.render(); go(); break; }
            default: break;
        }
    }
    // lo que se escribe en el monto: se guarda y prende «Guardar», sin volver a pintar
    function input(event) {
        const t = event.target; if (!t || t.id !== 'mi-sh-amt') return false;
        Q.amount = t.value; Q.uid = ''; if (Q.dup || Q.error) { Q.dup = null; Q.error = ''; document.querySelectorAll('.sh-form .sh-warn, .sh-form .mi-err').forEach((x) => x.remove()); }
        const b = document.querySelector('.sh-save'); if (b) b.disabled = Q.busy || !okAmount(Q.amount);
        return true;
    }
    const submit = () => { save(false); };

    return { modal, focus, click, input, submit, patch, typing };
};
})();
