// «Mi cartera» (App 2) · UMBRAL: las fichas de «Servicios de Umbral», «Probar mes de prueba» / «Contratar» y la hoja de cada servicio (Daniel, 2026-12-15).
//   · La sección ordena las SIETE fichas por estado: Activos (ya los usa), Disponibles (para probar o contratar), Próximamente (todavía no están listos) y Cerrados por ahora; arriba va un encabezado con el resumen
//     (cuántos activos, por confirmar y por probar) y el recordatorio de que aquí no se paga ni se guardan tarjetas.
//   · Cada ficha lleva UN botón principal («Abrir» o «Probar mes de prueba»; si la prueba ya se usó, «Contratar») y «Contratar» como enlace discreto; una etiqueta de estado y, en la prueba, una barra con los días que van.
//     Conecta y GPS todavía no tienen nada que abrir: sin botones, dicen «Próximamente».
//   · El botón «i» de cada ficha (y la hoja de Probar / Contratar) abre la hoja del servicio y empieza SIEMPRE por la explicación: qué es y qué puedes hacer (Daniel: «una explicación del servicio antes de cualquier prueba»).
//     Los textos están aquí (um_about_*) y solo cuentan lo que el servicio YA hace; de Conecta y GPS solo se dice que todavía no están listos.
//   · La hoja de cobro: plan, precio al mes (hasta que SGN lo capture dice «Sin definir»), días de prueba o «cómo se paga» (lo escribe SGN en la Web), tres pasos de lo que va a pasar y el botón de confirmar.
//     SGN no cobra ni guarda tarjetas aquí: «Contratar» solo manda una SOLICITUD que el equipo de SGN confirma a mano. Al enviarla, la persona pasa a la hoja de PAGO de mi-pay.js (cuenta de depósito, concepto y comprobante);
//     las fichas traen los botones para volver a ella (Ver cómo pagar, Ver mi comprobante, Subir otro comprobante). La hoja es una columna: cuerpo con desplazamiento y pie fijo (en el iPhone el pie «sticky» recortaba el contenido).
//   · La prueba se abre DE VERDAD (el servidor la reconoce como puerta del servicio) y vale UNA sola vez por servicio; al terminar el servicio se cierra sin borrar nada y «Mis datos» sigue funcionando.
// mi-umbral.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, la sección sale vacía).
(function () {
const TXT = {
    es: {
        um_try: 'Probar mes de prueba', um_sub: 'Contratar', um_info: 'Qué es este servicio',
        um_h_ov: 'Umbral', um_h_nc: 'Aquí no se paga ni se guardan tarjetas.',
        um_c_active1: '1 activo', um_c_active: '{n} activos', um_c_wait1: '1 por confirmar', um_c_wait: '{n} por confirmar', um_c_try1: '1 por probar', um_c_try: '{n} por probar',
        um_g_active: 'Activos', um_g_avail: 'Disponibles', um_g_soon: 'Próximamente', um_g_closed: 'Cerrados por ahora',
        um_p_trial: 'En prueba', um_p_left: 'Quedan {n} días', um_p_left1: 'Queda {n} día', um_p_contracted: 'Contratado', um_p_until: 'hasta {date}', um_p_open: 'Abierto para todas', um_p_contract_ended: 'Contrato vencido', um_p_ended_on: 'el {date}', um_p_soon: 'Próximamente',
        um_note_req: 'El equipo de SGN la está revisando.', um_note_req_trial: 'Pediste contratar: el equipo de SGN lo está revisando.',
        um_st_open_all: 'Abierto para todas las personas', um_st_trial: 'Prueba: quedan {n} días', um_st_trial1: 'Prueba: queda {n} día', um_st_contracted: 'Contratado hasta {date}', um_st_requested: 'Solicitud enviada',
        um_st_trial_ended: 'Prueba terminada', um_st_contract_ended: 'Contrato vencido el {date}', um_st_rejected: 'Solicitud no aceptada', um_st_closed: 'Cerrado por ahora', um_st_none: 'Prueba de {n} días', um_st_not_ready: 'Todavía no está listo',
        um_sheet_try: 'Probar mes de prueba', um_sheet_sub: 'Contratar', um_sheet_info: 'Conocer el servicio', um_sheet_close: 'Cerrar', um_sheet_loading: 'Cargando…', um_sheet_err: 'No pudimos cargar los datos de cobro. Intenta de nuevo.', um_retry: 'Intentar de nuevo',
        um_a_what: 'Qué es', um_a_do: 'Qué puedes hacer', um_a_note: 'Ojo',
        um_plan: 'Plan', um_price: 'Precio al mes', um_price_undef: 'Sin definir', um_price_month: '{price} al mes', um_trial_days: 'Días de prueba', um_days: '{n} días', um_how: 'Cómo se paga', um_how_undef: 'Por definir', um_status: 'Tu estado',
        um_nocard: 'SGN no cobra ni guarda tarjetas aquí. Solo lleva el registro de quién probó o pidió contratar, y cuándo.',
        um_btn_start: 'Empezar mi mes de prueba', um_btn_request: 'Solicitar contratación', um_busy: 'Un momento…',
        um_s_t1_h: 'Hoy', um_s_t1: 'Empieza tu mes de prueba y se abre el servicio.', um_s_t2_h: 'Al día {n}', um_s_t2: 'El servicio se cierra solo. No se cobra nada.', um_s_t3_h: 'Siempre', um_s_t3: 'Tus datos se conservan: puedes descargarlos o borrarlos desde «Mis datos».',
        um_s_r1_h: 'Hoy', um_s_r1: 'Envías tu solicitud. Esto no cobra nada.', um_s_r2_h: 'Después', um_s_r2: 'Te mostramos la cuenta para pagar desde tu banco y subes tu comprobante.', um_s_r3_h: 'Confirmada', um_s_r3: 'El equipo de SGN lo revisa y verás «Contratado» con la fecha hasta la que tienes el servicio.',
        um_not_ready: 'Este servicio todavía no está listo.', um_trial_used: 'Ya usaste tu mes de prueba de este servicio. Solo se puede una vez.', um_req_pending: 'Ya enviaste tu solicitud. El equipo de SGN la está revisando.',
        um_req_done: 'Listo: enviamos tu solicitud. Cuando el equipo de SGN la confirme, aquí verás «Contratado».', um_trial_done: 'Tu prueba empezó: tienes {n} días.', um_req_toast: 'Solicitud enviada.',
        um_has_access: 'Ya tienes acceso a este servicio.', um_closed_note: 'Este servicio está cerrado por ahora.',
        um_about_finance_w: 'Tu espacio privado para llevar tu dinero: lo que entra, lo que sale y a dónde va. Solo tú lo ves.',
        um_about_finance_1: 'Anota tus ingresos y egresos y míralos por categoría y por mes.', um_about_finance_2: 'Fija un presupuesto y metas, y ve cómo vas.', um_about_finance_3: 'Lleva al día tus deudas, tus inversiones y tus préstamos.',
        um_about_finance_n: 'No se conecta a tu banco ni guarda números de tarjeta: solo anotas montos.',
        um_about_invoices_w: 'Te ayuda a no perder tus facturas: anotas cada gasto y no se te pasa pedir su factura a tiempo.',
        um_about_invoices_1: 'Anota los gastos que quieres facturar.', um_about_invoices_2: 'Guarda tus razones sociales para tenerlas a la mano.', um_about_invoices_3: 'Ten tus facturas en un solo lugar.',
        um_about_connect_w: 'Mensajes dentro de Umbral. Todavía lo estamos preparando y por ahora no se puede usar.',
        um_about_gps_w: 'Ubicación dentro de Umbral. Todavía lo estamos preparando y por ahora no se puede usar.',
        um_about_invest_w: 'Un lugar para conocer oportunidades de inversión que publican emisores. Aquí solo ves información.',
        um_about_invest_1: 'Mira de cada oferta el monto mínimo, el plazo, el rendimiento objetivo y el riesgo.', um_about_invest_2: 'Avisa que te interesa una oferta.', um_about_invest_3: 'Sigue en qué va tu interés.',
        um_about_invest_n: 'El dinero no pasa por esta app: el emisor te contacta y el contrato se firma con él. El rendimiento es objetivo, no garantizado; puedes perder parte o todo tu dinero. No es asesoría financiera ni de inversión.',
        um_about_loans_w: 'Pide un préstamo pequeño a un prestamista autorizado que es aliado de SGN.',
        um_about_loans_1: 'Mira cuánto podrías pedir según tu nivel y los ingresos que has registrado.', um_about_loans_2: 'Ve el costo total antes de aceptar: tú decides.', um_about_loans_3: 'Sigue tu pedido y tus cuotas. Tú decides si el prestamista ve un resumen de tus ingresos, y puedes quitarle ese permiso cuando quieras.',
        um_about_loans_n: 'SGN no presta ni mueve dinero: el préstamo lo hace el prestamista aliado, con sus propias condiciones.',
        um_about_spaces_w: 'Espacios para llevar gastos y metas junto con tu pareja, tu familia o tu grupo.',
        um_about_spaces_1: 'Crea un espacio e invita a otras personas con un código.', um_about_spaces_2: 'Anota gastos compartidos y ve los saldos de cada quien.', um_about_spaces_3: 'Fija metas en grupo.',
        um_about_spaces_n: 'Tu «Solo yo» de Finanzas sigue siendo solo tuyo.',
        um_e_CLOSED: 'Este servicio está cerrado por ahora.', um_e_NOT_READY: 'Este servicio todavía no está listo.', um_e_ALREADY_OPEN: 'Este servicio ya está abierto para ti.', um_e_ALREADY_CONTRACTED: 'Ya tienes este servicio contratado.',
        um_e_RATE_LIMIT: 'Demasiados intentos. Espera unos minutos.', um_e_NOT_FOUND: 'Ese servicio no existe.', um_e_ERROR: 'No se pudo. Intenta de nuevo.',
    },
    en: {
        um_try: 'Start free trial', um_sub: 'Subscribe', um_info: 'What this service is',
        um_h_ov: 'Umbral', um_h_nc: 'Nothing is paid here and no cards are stored.',
        um_c_active1: '1 active', um_c_active: '{n} active', um_c_wait1: '1 to confirm', um_c_wait: '{n} to confirm', um_c_try1: '1 to try', um_c_try: '{n} to try',
        um_g_active: 'Active', um_g_avail: 'Available', um_g_soon: 'Coming soon', um_g_closed: 'Closed for now',
        um_p_trial: 'In trial', um_p_left: '{n} days left', um_p_left1: '{n} day left', um_p_contracted: 'Subscribed', um_p_until: 'until {date}', um_p_open: 'Open to everyone', um_p_contract_ended: 'Subscription ended', um_p_ended_on: 'on {date}', um_p_soon: 'Coming soon',
        um_note_req: 'The SGN team is reviewing it.', um_note_req_trial: 'You asked to subscribe: the SGN team is reviewing it.',
        um_st_open_all: 'Open to everyone', um_st_trial: 'Trial: {n} days left', um_st_trial1: 'Trial: {n} day left', um_st_contracted: 'Subscribed until {date}', um_st_requested: 'Request sent',
        um_st_trial_ended: 'Trial ended', um_st_contract_ended: 'Subscription ended {date}', um_st_rejected: 'Request not accepted', um_st_closed: 'Closed for now', um_st_none: '{n}-day trial', um_st_not_ready: 'Not ready yet',
        um_sheet_try: 'Start free trial', um_sheet_sub: 'Subscribe', um_sheet_info: 'About this service', um_sheet_close: 'Close', um_sheet_loading: 'Loading…', um_sheet_err: 'We could not load the billing details. Try again.', um_retry: 'Try again',
        um_a_what: 'What it is', um_a_do: 'What you can do', um_a_note: 'Keep in mind',
        um_plan: 'Plan', um_price: 'Price per month', um_price_undef: 'Not set yet', um_price_month: '{price} per month', um_trial_days: 'Trial days', um_days: '{n} days', um_how: 'How it is paid', um_how_undef: 'To be defined', um_status: 'Your status',
        um_nocard: 'SGN does not charge or store cards here. It only keeps a record of who tried or asked to subscribe, and when.',
        um_btn_start: 'Start my free trial', um_btn_request: 'Request subscription', um_busy: 'One moment…',
        um_s_t1_h: 'Today', um_s_t1: 'Your free trial starts and the service opens.', um_s_t2_h: 'On day {n}', um_s_t2: 'The service closes by itself. Nothing is charged.', um_s_t3_h: 'Always', um_s_t3: 'Your data is kept: you can download or delete it from “My data”.',
        um_s_r1_h: 'Today', um_s_r1: 'You send your request. This charges nothing.', um_s_r2_h: 'Next', um_s_r2: 'We show you the account to pay from your bank and you upload your receipt.', um_s_r3_h: 'Confirmed', um_s_r3: 'The SGN team reviews it and you will see “Subscribed” with the date until which you have the service.',
        um_not_ready: 'This service is not ready yet.', um_trial_used: 'You already used your free trial of this service. It only works once.', um_req_pending: 'You already sent your request. The SGN team is reviewing it.',
        um_req_done: 'Done: we sent your request. When the SGN team confirms it, you will see “Subscribed” here.', um_trial_done: 'Your trial started: you have {n} days.', um_req_toast: 'Request sent.',
        um_has_access: 'You already have access to this service.', um_closed_note: 'This service is closed for now.',
        um_about_finance_w: 'Your private space to track your money: what comes in, what goes out and where it goes. Only you see it.',
        um_about_finance_1: 'Note your income and expenses and see them by category and by month.', um_about_finance_2: 'Set a budget and goals, and see how you are doing.', um_about_finance_3: 'Keep your debts, investments and loans up to date.',
        um_about_finance_n: 'It does not connect to your bank or store card numbers: you only note amounts.',
        um_about_invoices_w: 'It helps you not to lose your invoices: you note each expense and you do not forget to ask for its invoice in time.',
        um_about_invoices_1: 'Note the expenses you want to invoice.', um_about_invoices_2: 'Save your tax profiles to have them at hand.', um_about_invoices_3: 'Keep your invoices in one place.',
        um_about_connect_w: 'Messages inside Umbral. We are still preparing it and it cannot be used yet.',
        um_about_gps_w: 'Location inside Umbral. We are still preparing it and it cannot be used yet.',
        um_about_invest_w: 'A place to learn about investment opportunities published by issuers. Here you only see information.',
        um_about_invest_1: 'See each offer’s minimum amount, term, target return and risk.', um_about_invest_2: 'Let them know you are interested in an offer.', um_about_invest_3: 'Follow how your interest is going.',
        um_about_invest_n: 'Money does not go through this app: the issuer contacts you and the contract is signed with them. The return is a target, not guaranteed; you can lose part or all of your money. This is not financial or investment advice.',
        um_about_loans_w: 'Ask for a small loan from an authorized lender that is an ally of SGN.',
        um_about_loans_1: 'See how much you could ask for based on your level and the income you have recorded.', um_about_loans_2: 'See the total cost before you accept: you decide.', um_about_loans_3: 'Follow your request and your payments. You decide whether the lender sees a summary of your income, and you can take that permission away whenever you want.',
        um_about_loans_n: 'SGN does not lend or move money: the loan is made by the allied lender, with its own conditions.',
        um_about_spaces_w: 'Spaces to keep expenses and goals together with your partner, your family or your group.',
        um_about_spaces_1: 'Create a space and invite other people with a code.', um_about_spaces_2: 'Note shared expenses and see everyone’s balance.', um_about_spaces_3: 'Set goals as a group.',
        um_about_spaces_n: 'Your “Just me” in Finances stays only yours.',
        um_e_CLOSED: 'This service is closed for now.', um_e_NOT_READY: 'This service is not ready yet.', um_e_ALREADY_OPEN: 'This service is already open for you.', um_e_ALREADY_CONTRACTED: 'You already subscribed to this service.',
        um_e_RATE_LIMIT: 'Too many attempts. Wait a few minutes.', um_e_NOT_FOUND: 'That service does not exist.', um_e_ERROR: 'It could not be done. Try again.',
    },
};
const ICON = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.6v.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15 10"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.4 2.4 4.6-5"/></svg>',
};
window.MiUmbral = function MiUmbral(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // Lo que mandó el servidor sobre la hoja de cobro de cada servicio (se vuelve a pedir cada vez que se abre la hoja: así el precio siempre es el de hoy)
    let list = null; let loading = false; let loadErr = false; let opener = null;
    const payOn = typeof H.openPay === 'function'; // la hoja de pago (mi-pay.js) es opcional: sin ella, «Contratar» termina como siempre
    const me = (svc) => (S.me && S.me.umbral && S.me.umbral[svc]) || null;
    const settings = (svc) => (list || []).find((x) => x.service === svc) || null;
    const fmtDate = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: 'MXN' }).format(cents / 100); } catch { return `$${(cents / 100).toFixed(2)} MXN`; } };

    // La línea de estado de una ficha (la que repite la hoja en «Tu estado»): [clase, texto]
    function statusOf(u) {
        if (!u) return ['', ''];
        switch (u.state) {
            case 'open_all': return ['ok', T('um_st_open_all')];
            case 'trial': return ['ok', T(u.daysLeft === 1 ? 'um_st_trial1' : 'um_st_trial', { n: u.daysLeft })];
            case 'contracted': return ['ok', T('um_st_contracted', { date: fmtDate(u.until) })];
            case 'requested': return ['info', payOn ? (u.proof === 'pending' ? T('py_p_sent') : `${T('um_st_requested')} · ${T('py_p_missing')}`) : T('um_st_requested')];
            case 'trial_ended': return ['warn', T('um_st_trial_ended')];
            case 'contract_ended': return ['warn', T('um_st_contract_ended', { date: fmtDate(u.until) })];
            case 'rejected': return ['warn', payOn && u.proof === 'rejected' ? T('py_p_rejected') : T('um_st_rejected')];
            case 'closed': return ['muted', T('um_st_closed')];
            case 'not_ready': return ['muted', T('um_st_not_ready')];
            default: return ['', T('um_st_none', { n: u.trialDays })];
        }
    }
    // La etiqueta de la ficha: { cls, icon, text, meta, note, bar (0 a 100, solo en la prueba) }
    function pillOf(u) {
        if (!u) return null;
        switch (u.state) {
            case 'open_all': return { cls: 'ok', text: T('um_p_open') };
            case 'trial': {
                const total = Math.max(1, Number(u.trialDays) || 30); const left = Math.max(0, Number(u.daysLeft) || 0);
                const trialNote = payOn && u.requested ? T(u.proof === 'pending' ? 'py_n_sent' : 'py_n_missing') : payOn && u.proof === 'rejected' ? `${T('py_n_rej')}${u.note ? ` ${T('py_n_why', { why: u.note })}` : ''}` : (u.requested ? T('um_note_req_trial') : '');
                return { cls: 'ok', text: T('um_p_trial'), meta: T(left === 1 ? 'um_p_left1' : 'um_p_left', { n: left }), bar: Math.min(100, Math.max(4, Math.round(((total - left) / total) * 100))), note: trialNote };
            }
            case 'contracted': return { cls: 'ok', icon: ICON.check, text: T('um_p_contracted'), meta: T('um_p_until', { date: fmtDate(u.until) }) };
            case 'requested': return payOn
                ? { cls: 'wt', icon: ICON.clock, text: T(u.proof === 'pending' ? 'py_p_sent' : 'py_p_missing'), note: T(u.proof === 'pending' ? 'py_n_sent' : 'py_n_missing') }
                : { cls: 'wt', icon: ICON.clock, text: T('um_st_requested'), note: T('um_note_req') };
            case 'trial_ended': return { cls: 'wn', text: T('um_st_trial_ended') };
            case 'contract_ended': return { cls: 'wn', text: T('um_p_contract_ended'), meta: T('um_p_ended_on', { date: fmtDate(u.until) }) };
            case 'rejected': return payOn && u.proof === 'rejected'
                ? { cls: 'wn', text: T('py_p_rejected'), note: `${T('py_n_rej')}${u.note ? ` ${T('py_n_why', { why: u.note })}` : ''}` }
                : { cls: 'wn', text: T('um_st_rejected'), note: payOn && u.note ? T('py_n_why', { why: u.note }) : '' };
            case 'closed': return { cls: 'so', text: T('um_st_closed') };
            case 'not_ready': return { cls: 'so', text: T('um_p_soon') };
            default: return { cls: 'av', text: T('um_st_none', { n: u.trialDays }) };
        }
    }
    // Qué botones lleva la ficha según el estado: UN principal (Abrir, o Probar mes de prueba, o Contratar si ya no queda otra) y lo demás como enlace discreto
    function buttonsOf(svc, u, openBtn) {
        const btn = (act, key, link) => `<button type="button" class="${link ? 'um-link' : 'mi-btn um-btn'}" data-act="${act}" data-svc="${esc(svc)}">${esc(T(key))}</button>`;
        // los botones que llevan a la hoja de PAGO (mi-pay.js): cómo pagar, mi comprobante o subir otro
        const payBtn = (step, key, link) => `<button type="button" class="${link ? 'um-link' : 'mi-btn um-btn'}" data-act="pay-open" data-svc="${esc(svc)}" data-step="${step}">${esc(T(key))}</button>`;
        const payNext = (link) => (u.proof === 'pending' ? payBtn('sent', 'py_b_view', link) : payBtn('how', 'py_b_how', link));
        if (!u) return openBtn || '';
        if (u.state === 'not_ready' || u.state === 'closed') return '';
        if (u.access) {
            let more = '';
            if (payOn && u.requested) more = payNext(true);
            else if (payOn && u.proof === 'rejected') more = payBtn('up', 'py_b_again', true);
            else if (u.state === 'trial' && !u.requested) more = btn('um-sub', 'um_sub', true);
            return (openBtn || '') + more;
        }
        if (u.requested) return payOn ? payNext(false) : ''; // «Solicitud enviada»: con el pago, la ficha lleva a «Cómo pagar» o a su comprobante; sin él solo espera al equipo de SGN (la prueba, si no se ha usado, sigue en la «i»)
        if (payOn && u.proof === 'rejected') return payBtn('up', 'py_b_again', false) + payBtn('how', 'py_b_data', true); // pago no confirmado: subir otro comprobante
        const acts = [];
        if (!u.trialUsed) acts.push(['um-try', 'um_try']);
        if (!u.requested) acts.push(['um-sub', 'um_sub']);
        return acts.map((a, i) => btn(a[0], a[1], i > 0)).join('');
    }
    // La ficha entera. def = { id (el servicio), tile (data-svc-tile), logo, title, sub, badge, open (el botón «Abrir» de siempre) }
    function tile(def) {
        const u = me(def.id);
        const p = pillOf(u);
        const state = u ? u.state : 'none';
        const row = p ? `<div class="um-sr"><span class="um-pill um-p-${p.cls}">${p.icon || '<i class="um-dot"></i>'}${esc(p.text)}</span>${p.meta ? `<span class="um-meta">${esc(p.meta)}</span>` : ''}</div>${p.bar != null ? `<div class="um-prog" aria-hidden="true"><i style="width:${p.bar}%"></i></div>` : ''}${p.note ? `<p class="um-note-sm">${esc(p.note)}</p>` : ''}` : '';
        const acts = buttonsOf(def.id, u, def.open);
        return `<article class="mi-svc mi-cart-tile um-tile" data-svc-tile="${esc(def.tile || def.id)}" data-um-state="${esc(state)}"><div class="um-th">${def.logo}<div class="um-tn"><strong>${esc(def.title)}${def.badge || ''}</strong><small>${esc(def.sub)}</small></div><button type="button" class="um-info" data-act="um-info" data-svc="${esc(def.id)}" aria-label="${esc(T('um_info'))}: ${esc(def.title)}" title="${esc(T('um_info'))}">${ICON.info}</button></div>${row}${acts ? `<div class="um-actions">${acts}</div>` : ''}</article>`;
    }
    // La sección completa: encabezado con el resumen y las fichas agrupadas por estado
    const groupOf = (u) => {
        const s = u ? u.state : 'none';
        if (s === 'open_all' || s === 'trial' || s === 'contracted') return 'active';
        if (s === 'not_ready') return 'soon';
        if (s === 'closed') return 'closed';
        return 'avail';
    };
    function listView(defs) {
        const groups = { active: [], avail: [], soon: [], closed: [] };
        let wait = 0; let toTry = 0;
        for (const d of defs) {
            const u = me(d.id);
            groups[groupOf(u)].push(d);
            if (u && u.state === 'requested') wait += 1;
            if (u && u.state === 'none' && !u.trialUsed) toTry += 1;
        }
        const chip = (cls, n, one, many) => (n ? `<span class="um-chip ${cls}"><i class="um-dot"></i>${esc(T(n === 1 ? one : many, { n }))}</span>` : '');
        const chips = chip('um-ok', groups.active.length, 'um_c_active1', 'um_c_active') + chip('um-inf', wait, 'um_c_wait1', 'um_c_wait') + chip('', toTry, 'um_c_try1', 'um_c_try');
        const hero = `<div class="um-hero"><span class="um-ov">${esc(T('um_h_ov'))}</span><h2>${esc(T('cartTitle'))}</h2><p class="um-hero-p">${esc(T('cartHint'))}</p>${chips ? `<div class="um-sum">${chips}</div>` : ''}<p class="um-nc">${ICON.shield}<span>${esc(T('um_h_nc'))}</span></p></div>`;
        const part = (key, label) => (groups[key].length ? `<div class="um-group" data-um-group="${key}"><div class="um-gl"><span>${esc(T(label))}</span><em>${groups[key].length}</em></div><div class="mi-list">${groups[key].map(tile).join('')}</div></div>` : '');
        return hero + part('active', 'um_g_active') + part('avail', 'um_g_avail') + part('soon', 'um_g_soon') + part('closed', 'um_g_closed');
    }

    async function load() {
        loading = true; loadErr = false;
        try { list = (await H.api('GET', '/umbral')).services; } catch (e) { if (!H.fail(e, true)) loadErr = true; }
        loading = false;
        if (S.modal && S.modal.type === 'um-sheet') H.render();
    }
    function openSheet(svc, mode, el) {
        opener = el || null;
        S.modal = { type: 'um-sheet', svc, mode, busy: false, error: '', done: '' };
        H.render();
        load();
    }
    function focus() { const dlg = document.querySelector('.um-sheet'); if (!dlg) return; const f = dlg.querySelector('[data-um-first]') || dlg.querySelector('button'); if (f && document.activeElement !== f && !dlg.contains(document.activeElement)) f.focus(); }
    function closeSheet() {
        S.modal = null; H.render();
        const back = opener; opener = null;
        if (back && back.dataset) { const again = document.querySelector(`[data-act="${back.dataset.act}"][data-svc="${back.dataset.svc}"]`); if (again && again.focus) again.focus(); }
    }
    const msg = (e) => { const code = e && e.code; return code && TXT.es[`um_e_${code}`] ? T(`um_e_${code}`) : T('um_e_ERROR'); };

    async function confirm() {
        const m = S.modal; if (!m || m.busy || m.mode === 'info') return;
        m.busy = true; m.error = ''; H.render();
        try {
            const out = await H.api('POST', `/umbral/${encodeURIComponent(m.svc)}/${m.mode === 'trial' ? 'trial' : 'request'}`, {});
            if (S.me) S.me.umbral = out.umbral;
            if (list) { const i = list.findIndex((x) => x.service === m.svc); if (i >= 0) list[i] = out.service; }
            if (m.mode === 'trial') {
                S.modal = null; H.render(); H.toast(T('um_trial_done', { n: out.service.daysLeft || out.service.trialDays }));
                H.reloadMe(); // el servicio ya está abierto: la ficha trae «Abrir» y las puertas de /me se vuelven a leer
            } else {
                m.busy = false; H.reloadMe();
                if (payOn) { S.modal = null; H.render(); H.openPay(m.svc, out.service && out.service.proof === 'pending' ? 'sent' : 'how'); return; } // la solicitud ya quedó: ahora se le muestra cómo pagar (la hoja ya marca «Solicitud» como hecha, sin aviso encima)
                m.done = out.already ? 'pending' : 'sent'; H.render(); H.toast(T('um_req_toast'));
            }
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false; m.error = msg(e); H.render();
            if (e && ['CLOSED', 'ALREADY_OPEN', 'ALREADY_CONTRACTED'].includes(e.code)) H.reloadMe();
        }
    }

    // «Qué es» y «Qué puedes hacer»: lo que el servicio YA hace (texto propio de cada servicio; si falta una línea, no se pinta)
    function about(svc) {
        const has = (k) => Object.prototype.hasOwnProperty.call(TXT.es, k);
        const what = `um_about_${svc}_w`;
        if (!has(what)) return '';
        const items = [1, 2, 3].map((n) => `um_about_${svc}_${n}`).filter(has);
        const note = `um_about_${svc}_n`;
        return `<section class="um-about" aria-label="${esc(T('um_sheet_info'))}"><h3>${esc(T('um_a_what'))}</h3><p>${esc(T(what))}</p>${items.length ? `<h3>${esc(T('um_a_do'))}</h3><ul>${items.map((k) => `<li>${esc(T(k))}</li>`).join('')}</ul>` : ''}${has(note) ? `<p class="um-about-n"><strong>${esc(T('um_a_note'))}:</strong> ${esc(T(note))}</p>` : ''}</section>`;
    }
    // Los tres pasos de lo que va a pasar
    function steps(trial, set) {
        const rows = trial
            ? [[ICON.flag, T('um_s_t1_h'), T('um_s_t1')], [ICON.clock, T('um_s_t2_h', { n: set.trialDays }), T('um_s_t2')], [ICON.shield, T('um_s_t3_h'), T('um_s_t3')]]
            : [[ICON.flag, T('um_s_r1_h'), T('um_s_r1')], [ICON.clock, T('um_s_r2_h'), T('um_s_r2')], [ICON.shield, T('um_s_r3_h'), T('um_s_r3')]];
        return `<div class="um-steps">${rows.map((r) => `<div class="um-step"><span class="um-ci">${r[0]}</span><div><b>${esc(r[1])}</b><span>${esc(r[2])}</span></div></div>`).join('')}</div>`;
    }

    // La hoja del servicio (role dialog; el fondo y la tecla Esc cierran como en las demás hojas de la app). Siempre empieza por la explicación del servicio.
    function modal(m) {
        const look = H.look(m.svc); const set = settings(m.svc); const u = me(m.svc);
        const info = m.mode === 'info'; const trial = m.mode === 'trial';
        const sub = T(info ? 'um_sheet_info' : trial ? 'um_sheet_try' : 'um_sheet_sub');
        const title = `<h2 id="um-sheet-t" class="um-sheet-hd"><span class="um-sheet-logo">${look.logo}</span><span>${esc(look.title)}<small class="mi-muted">${esc(sub)}</small></span></h2>`;
        const closeBtn = (first) => `<button type="button" class="um-link um-close" data-act="um-close" ${first ? 'data-um-first' : ''}>${esc(T('um_sheet_close'))}</button>`;
        // el pie va FUERA del cuerpo que se desplaza (foot() lleva una marca y wrap() lo separa): así los botones siempre se ven y nada queda debajo de ellos
        const FOOT = '<!--um-foot-->';
        const foot = (inner) => `${FOOT}<div class="um-foot">${inner}</div>`;
        const wrap = (inner, lead) => {
            const i = inner.indexOf(FOOT);
            const body = i < 0 ? inner : inner.slice(0, i); const ft = i < 0 ? '' : inner.slice(i + FOOT.length);
            return `<div class="mi-modal-bg um-bg" role="presentation"><div class="mi-modal um-sheet" role="dialog" aria-modal="true" aria-labelledby="um-sheet-t"><div class="um-body">${title}${lead || ''}${about(m.svc)}${body}</div>${ft}</div></div>`;
        };
        const note = `<p class="um-trust">${ICON.lock}<span>${esc(T('um_nocard'))}</span></p>`;
        if (u && u.state === 'not_ready') return wrap(`<p class="um-legend" role="status">${esc(T('um_not_ready'))}</p>${foot(closeBtn(true))}`);
        if (info) {
            // Solo la explicación: de aquí se pasa a probar o a contratar sin cerrar la hoja
            const [stCls, stText] = statusOf(u);
            const status = stText && !(u && u.state === 'none') ? `<p class="um-status um-st-${stCls || 'plain'}" role="status">${esc(T('um_status'))}: ${esc(stText)}</p>` : '';
            const go = [];
            if (payOn && u && u.state !== 'closed' && (u.requested || u.proof === 'rejected')) {
                const step = u.requested ? (u.proof === 'pending' ? 'sent' : 'how') : 'up';
                go.push(`<button type="button" class="mi-btn um-btn block" data-act="pay-open" data-svc="${esc(m.svc)}" data-step="${step}" data-um-first>${esc(T(step === 'sent' ? 'py_b_view' : step === 'up' ? 'py_b_again' : 'py_b_how'))}</button>`);
            }
            if (u && u.state !== 'closed') {
                if (!u.access && !u.trialUsed) go.push(`<button type="button" class="mi-btn um-btn block" data-act="um-to-try" data-um-first>${esc(T('um_try'))}</button>`);
                if (!u.requested && u.state !== 'open_all' && u.state !== 'contracted') go.push(`<button type="button" class="${go.length ? 'um-link' : 'mi-btn um-btn block'}" data-act="um-to-sub" ${go.length ? '' : 'data-um-first'}>${esc(T('um_sub'))}</button>`);
            }
            return wrap(`${status}${foot(go.join('') + closeBtn(!go.length))}`);
        }
        if (!set) {
            return wrap(loadErr
                ? `<p class="mi-err" role="alert">${esc(T('um_sheet_err'))}</p>${foot(`<button type="button" class="mi-btn um-btn block" data-act="um-retry" data-um-first>${esc(T('um_retry'))}</button>${closeBtn(false)}`)}`
                : `<p class="mi-muted" role="status">${esc(T('um_sheet_loading'))}</p>${foot(closeBtn(true))}`);
        }
        const row = (k, v, undef) => `<div class="um-row"><dt>${esc(k)}</dt><dd${undef ? ' class="um-undef"' : ''}>${esc(v)}</dd></div>`;
        const price = set.priceCents == null ? row(T('um_price'), T('um_price_undef'), true) : row(T('um_price'), T('um_price_month', { price: money(set.priceCents) }));
        const last = trial ? row(T('um_trial_days'), T('um_days', { n: set.trialDays })) : (set.howToPay ? row(T('um_how'), set.howToPay) : row(T('um_how'), T('um_how_undef'), true));
        const facts = `<dl class="um-facts">${row(T('um_plan'), set.planName || '')}${price}${last}</dl>`;
        const [stCls, stText] = statusOf(u);
        const status = stText && !(u && u.state === 'none') ? `<p class="um-status um-st-${stCls || 'plain'}" role="status">${esc(T('um_status'))}: ${esc(stText)}</p>` : '';
        if (m.done) return wrap(`${facts}${status}${note}${foot(closeBtn(true))}`, `<p class="um-done" role="status">${esc(T(m.done === 'sent' ? 'um_req_done' : 'um_req_pending'))}</p>`); // el aviso va ARRIBA: así se ve sin bajar
        // ¿Todavía se puede lo que pidió? (la ficha pudo cambiar mientras la hoja estaba abierta)
        let blocked = '';
        // durante la PRUEBA sí se puede pedir la contratación (el servidor lo acepta); solo «abierto para todas» y «contratado» ya no lo necesitan
        if (u && (trial ? u.access : (u.state === 'open_all' || u.state === 'contracted'))) blocked = T('um_has_access');
        else if (u && u.state === 'closed') blocked = T('um_closed_note');
        else if (trial && u && u.trialUsed) blocked = T('um_trial_used');
        else if (!trial && u && u.requested) blocked = T('um_req_pending');
        if (blocked) return wrap(`${facts}${status}<p class="um-legend" role="status">${esc(blocked)}</p>${note}${foot(closeBtn(true))}`);
        const go = `<button type="button" class="mi-btn um-btn block" data-act="um-confirm" data-um-first ${m.busy ? 'disabled' : ''}>${esc(m.busy ? T('um_busy') : T(trial ? 'um_btn_start' : 'um_btn_request'))}</button>`;
        return wrap(`${facts}${status}${steps(trial, set)}${note}${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}${foot(go + closeBtn(false))}`);
    }

    async function click(act, el) {
        switch (act) {
            case 'um-info': openSheet(el.dataset.svc, 'info', el); break;
            case 'um-try': openSheet(el.dataset.svc, 'trial', el); break;
            case 'um-sub': openSheet(el.dataset.svc, 'request', el); break;
            case 'um-to-try': if (S.modal && S.modal.type === 'um-sheet') { S.modal.mode = 'trial'; S.modal.error = ''; H.render(); if (!list) load(); } break;
            case 'um-to-sub': if (S.modal && S.modal.type === 'um-sheet') { S.modal.mode = 'request'; S.modal.error = ''; H.render(); if (!list) load(); } break;
            case 'um-close': closeSheet(); break;
            case 'um-confirm': await confirm(); break;
            case 'um-retry': list = null; load(); H.render(); break;
            default: break;
        }
    }
    // Esc cierra la hoja y devuelve el foco al botón que la abrió; Tab no se sale de la hoja mientras está abierta
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && S.modal && S.modal.type === 'um-sheet') { event.stopImmediatePropagation(); closeSheet(); return; }
        if (event.key !== 'Tab' || !S.modal || S.modal.type !== 'um-sheet') return;
        const dlg = document.querySelector('.um-sheet'); if (!dlg) return;
        const items = [...dlg.querySelectorAll('button:not([disabled])')]; if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!dlg.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    const reset = () => { list = null; loading = false; loadErr = false; opener = null; };
    return { tile, list: listView, modal, click, focus, reset, statusOf, state: (svc) => (me(svc) ? me(svc).state : '') };
};
})();
