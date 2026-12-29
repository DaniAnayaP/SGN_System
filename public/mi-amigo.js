'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · INVITAR A UN AMIGO y DESCUBRE UMBRAL (Daniel, 2026-12-29: «se ve muy simple… qué beneficio tiene quien lo manda y quien lo recibe… cómo saber todo el potencial de la app»).
//   · Quien invita (Cuenta › Invitar a un amigo): ve cómo le llega, escoge qué presumir, manda su enlace o su QR y gana 1 MES GRATIS del servicio que ÉL ESCOJA por cada amigo que empiece.
//   · Quien llega (Daniel, 2026-12-29: «se ve muy anticuada… algo sorprendente»): en el chat ve una TARJETA-REGALO; al tocarla, una caja («Ana te mandó un regalo»), se abre y ya puede
//     tocar la app («Pruébala ya», sin guardar nada) antes de crear su cuenta. Después, «¿Qué quieres resolver primero?» con un botón «Empezar gratis».
//     La tarjeta del chat la dibuja el celular de quien invita (drawCard) y la guarda el servidor (PUT /invite/card); la liga es /i/CÓDIGO-variante.
//   · Descubre Umbral: una lista corta de primeros pasos que se palomean solos con lo que la persona ya hizo.
// No hace nada por su cuenta: mi-app.js lo arma (window.MiAmigo(H)). Las reglas y el tope viven en el servidor (endUmbralInviteDb.js).
// ---------------------------------------------------------------------------
(function () {
    const TEXTS = {
        es: {
            amg_title: 'Invita y gana', amg_h_all: 'Tu dinero, tus facturas y tus horas en un solo lugar.', amg_h_finance: 'Sabe en qué se va tu dinero.', amg_h_checador: 'Lleva tus horas de trabajo.', amg_h_invoices: 'Ten tus facturas juntas.', amg_h_notes: 'Que no se te olvide nada.',
            amg_g_all: 'Todo', amg_g_finance: 'Finanzas', amg_g_checador: 'Checador', amg_g_invoices: 'Facturas', amg_g_notes: 'Notas',
            amg_invites: '{name} te invita a Umbral', amg_someone: 'Te invitan a Umbral', amg_free: '{n} días gratis, sin tarjeta', amg_what: '¿Qué le quieres presumir?',
            amg_fr_k: 'Tu amigo gana', amg_fr_v: '{n} días gratis en cada servicio', amg_me_k: 'Tú ganas', amg_me_v: '1 mes gratis del servicio que tú escojas',
            amg_started1: '1 de tus invitados ya empezó', amg_started: '{n} de tus invitados ya empezaron', amg_joined: '{n} se registraron con tu enlace', amg_joined1: '1 se registró con tu enlace', amg_none: 'Aún nadie con tu enlace',
            amg_pick1: 'Escoger mi mes gratis', amg_pickN: 'Escoger mis meses gratis ({n})', amg_until: '{svc} · gratis hasta el {date}',
            amg_send: 'Enviar mi regalo', amg_copy: 'Copiar enlace', amg_qr: 'Mostrar QR', amg_rule: 'Cuenta cuando tu amigo crea su cuenta con tu enlace y activa un servicio. Hasta {n} meses gratis al año.',
            amg_copied: 'Enlace copiado', amg_manual: 'Copia este enlace: {url}', amg_demo: 'En la demo no se puede invitar. Crea tu cuenta para tener tu enlace.',
            amg_gift_h: '¿En qué lo usas?', amg_gift_p: 'Un mes gratis en el servicio que escojas. No gasta tu prueba.', amg_add_trial: 'Se suma a tus {n} días', amg_add_paid: 'Un mes más después de lo contratado', amg_month: '1 mes gratis',
            amg_sure: '¿Usar 1 mes gratis en {svc}?', amg_sure_p: 'Una vez activado no se puede cambiar de servicio.', amg_yes: 'Activar', amg_no: 'Cancelar', amg_close: 'Cerrar', amg_done: 'Listo: {svc} gratis por 1 mes', amg_nosvc: 'Por ahora no hay servicios donde usarlo.',
            amg_qr_h: 'Que lo escanee con su cámara', amg_qr_bad: 'No se pudo dibujar el código. Usa «Copiar enlace».',
            amg_w_title: '{name} te invitó', amg_w_hi: 'Te damos la bienvenida', amg_w_q: '¿Qué quieres resolver primero?', amg_w_start: 'Empezar gratis', amg_w_all: 'Ver todo lo que trae',
            amg_w_finance: 'Saber en qué se va mi dinero', amg_w_finance_1: 'Anotas un gasto en dos toques', amg_w_finance_2: 'Ves cuánto te queda este mes', amg_w_finance_3: 'Te avisa antes de tus pagos',
            amg_w_invoices: 'Tener mis facturas juntas', amg_w_invoices_1: 'Guardas ticket, factura y XML juntos', amg_w_invoices_2: 'Te avisa lo que falta facturar', amg_w_invoices_3: 'Las encuentras cuando las necesitas',
            amg_w_checador: 'Llevar mis horas de trabajo', amg_w_checador_1: 'Checas entrada, comida y salida', amg_w_checador_2: 'Ves tu semana y tu mes', amg_w_checador_3: 'Sacas tus reportes',
            amg_w_calendar: 'No olvidar nada', amg_w_calendar_1: 'Tus eventos con aviso antes', amg_w_calendar_2: 'Lo de tus servicios en un calendario', amg_w_calendar_3: 'Te avisa lo pendiente',
            amg_disc_title: 'Descubre', amg_new_trial: 'Activaste {n} días gratis de {svc}', amg_disc: 'Descubre Umbral', amg_disc_sub: 'Llevas {n} de {total}', amg_disc_of: 'Llevas {n} de {total}', amg_disc_p: 'Cada paso te toma un minuto.', amg_disc_all: '¡Ya conoces lo principal!', amg_try: 'Probar',
            amg_s_finance: 'Anota tu primer gasto', amg_s_checador: 'Haz tu primera checada', amg_s_invoices: 'Guarda una factura', amg_s_notes: 'Crea tu primera nota', amg_s_calendar: 'Apunta tu primer evento', amg_s_home: 'Ponla en la pantalla de tu celular', amg_s_home_k: 'Mi app en el celular',
            amg_k_finance: 'Finanzas', amg_k_checador: 'Checador', amg_k_invoices: 'Facturas', amg_k_notes: 'Notas', amg_k_calendar: 'Calendario',
            amg_row_sub: 'Gana 1 mes gratis', amg_err: 'No se pudo cargar.', amg_retry: 'Reintentar',
            amg_card_gave: '{name} te regaló', amg_card_gave_none: 'Te regalaron', amg_card_days: '{n} días', amg_card_free: 'gratis', amg_card_open: 'Abre tu regalo', amg_share_title: '🎁 {name} te invita a Umbral',
            amg_msg_lbl: 'Tu mensaje', amg_msg_def: '¡Te va a servir! 😉', amg_photo: 'Poner mi foto en la tarjeta', amg_photo_note: 'La verá quien tenga tu enlace.', amg_preview: 'Así le llega',
            amg_g1_h: '{name} te mandó un regalo', amg_g1_h_none: 'Te mandaron un regalo', amg_g1_open: 'Abrir mi regalo', amg_g2_k: 'Tu regalo', amg_g2_card: 'Sin tarjeta',
            amg_g2_try: 'Pruébala ya', amg_g2_note: 'Ejemplo: no se guarda nada todavía', amg_g2_keep: 'Quedármelo', amg_g2_look: 'Dar una vuelta sin crear cuenta', amg_g2_looking: 'Abriendo…',
            amg_tq_finance: '¿En qué gastaste hoy?', amg_tl_finance: 'Hoy llevas', amg_to_finance_0: '☕ Café', amg_to_finance_1: '⛽ Gasolina', amg_to_finance_2: '🛒 Súper',
            amg_tq_checador: '¿Cómo va tu día?', amg_tl_checador: 'Llevas', amg_to_checador_0: '▶ Entrada', amg_to_checador_1: '🍽 Comida', amg_to_checador_2: '🏁 Salida',
            amg_tq_invoices: '¿Qué quieres guardar?', amg_tl_invoices: 'Juntos', amg_to_invoices_0: '🧾 Ticket', amg_to_invoices_1: '📄 Factura', amg_to_invoices_2: '📎 XML',
            amg_tq_notes: '¿Qué no quieres olvidar?', amg_tl_notes: 'Anotado', amg_to_notes_0: '🛒 Súper', amg_to_notes_1: '📞 Llamar', amg_to_notes_2: '💡 Pagar',
            m_amg_photo: 'Pone o quita tu foto de la tarjeta que le llega. La verá quien tenga tu enlace.', m_amg_photo_e: 'La enciendes para que te reconozcan.',
            n_pd_gift: 'Tienes {n} meses gratis por usar. Escoge en qué servicio.', n_pd_gift1: 'Ganaste 1 mes gratis por invitar. Escoge en qué servicio.', n_go_gift: 'Escoger',
            m_amg_send: 'Abre las opciones de tu celular para mandar tu enlace.', m_amg_send_e: 'Mandárselo por mensaje a tu hermana.', m_amg_copy: 'Copia tu enlace para pegarlo donde quieras.', m_amg_copy_e: 'Lo pegas en un grupo.',
            m_amg_qr: 'Enseña un código para que lo escaneen con la cámara.', m_amg_qr_e: 'Tu compañero lo escanea en el momento.', m_amg_gift: 'Abre la lista de servicios donde puedes usar tu mes gratis.', m_amg_gift_e: 'Lo usas en Facturas.',
            m_amg_pick: 'Escoge este servicio; antes de activarlo te pregunta.', m_amg_pick_e: 'Tocas «Finanzas».', m_amg_redeem: 'Activa el mes gratis en ese servicio. No se puede cambiar después.', m_amg_redeem_e: 'Finanzas queda gratis un mes.',
            m_amg_start: 'Activa la prueba gratis de ese servicio y lo abre.', m_amg_start_e: 'Empiezas con Finanzas.', m_amg_all: 'Te lleva a la lista de todos los servicios.', m_amg_all_e: 'Para ver qué más trae.', m_amg_try: 'Abre ese servicio para hacer el paso.', m_amg_try_e: 'Anotar tu primer gasto.',
        },
        en: {
            amg_title: 'Invite & earn', amg_h_all: 'Your money, your invoices and your hours in one place.', amg_h_finance: 'Know where your money goes.', amg_h_checador: 'Keep track of your work hours.', amg_h_invoices: 'Keep your invoices together.', amg_h_notes: 'Never forget a thing.',
            amg_g_all: 'All', amg_g_finance: 'Finances', amg_g_checador: 'Time clock', amg_g_invoices: 'Invoices', amg_g_notes: 'Notes',
            amg_invites: '{name} invites you to Umbral', amg_someone: 'You are invited to Umbral', amg_free: '{n} days free, no card', amg_what: 'What do you want to show off?',
            amg_fr_k: 'Your friend gets', amg_fr_v: '{n} days free on every service', amg_me_k: 'You get', amg_me_v: '1 free month of the service you choose',
            amg_started1: '1 of your guests already started', amg_started: '{n} of your guests already started', amg_joined: '{n} signed up with your link', amg_joined1: '1 signed up with your link', amg_none: 'Nobody with your link yet',
            amg_pick1: 'Choose my free month', amg_pickN: 'Choose my free months ({n})', amg_until: '{svc} · free until {date}',
            amg_send: 'Send my gift', amg_copy: 'Copy link', amg_qr: 'Show QR', amg_rule: 'It counts when your friend creates an account with your link and activates a service. Up to {n} free months a year.',
            amg_copied: 'Link copied', amg_manual: 'Copy this link: {url}', amg_demo: 'You cannot invite from the demo. Create your account to get your link.',
            amg_gift_h: 'Where do you want it?', amg_gift_p: 'A free month on the service you choose. It does not use up your trial.', amg_add_trial: 'Added to your {n} days', amg_add_paid: 'One more month after what you paid', amg_month: '1 free month',
            amg_sure: 'Use 1 free month on {svc}?', amg_sure_p: 'Once activated you cannot switch services.', amg_yes: 'Activate', amg_no: 'Cancel', amg_close: 'Close', amg_done: 'Done: {svc} free for 1 month', amg_nosvc: 'There are no services to use it on yet.',
            amg_qr_h: 'Let them scan it with their camera', amg_qr_bad: 'We could not draw the code. Use “Copy link”.',
            amg_w_title: '{name} invited you', amg_w_hi: 'Welcome', amg_w_q: 'What do you want to solve first?', amg_w_start: 'Start free', amg_w_all: 'See everything it has',
            amg_w_finance: 'Know where my money goes', amg_w_finance_1: 'Add an expense in two taps', amg_w_finance_2: 'See what is left this month', amg_w_finance_3: 'It reminds you before your payments',
            amg_w_invoices: 'Keep my invoices together', amg_w_invoices_1: 'Save receipt, invoice and XML together', amg_w_invoices_2: 'It reminds you what still needs an invoice', amg_w_invoices_3: 'Find them when you need them',
            amg_w_checador: 'Keep my work hours', amg_w_checador_1: 'Clock in, lunch and out', amg_w_checador_2: 'See your week and month', amg_w_checador_3: 'Get your reports',
            amg_w_calendar: 'Never forget a thing', amg_w_calendar_1: 'Your events with a reminder', amg_w_calendar_2: 'Your services in one calendar', amg_w_calendar_3: 'It tells you what is pending',
            amg_disc_title: 'Discover', amg_new_trial: 'You started {n} free days of {svc}', amg_disc: 'Discover Umbral', amg_disc_sub: '{n} of {total} done', amg_disc_of: '{n} of {total} done', amg_disc_p: 'Each step takes a minute.', amg_disc_all: 'You know the essentials!', amg_try: 'Try it',
            amg_s_finance: 'Add your first expense', amg_s_checador: 'Clock in for the first time', amg_s_invoices: 'Save an invoice', amg_s_notes: 'Write your first note', amg_s_calendar: 'Add your first event', amg_s_home: 'Put it on your phone screen', amg_s_home_k: 'My app on the phone',
            amg_k_finance: 'Finances', amg_k_checador: 'Time clock', amg_k_invoices: 'Invoices', amg_k_notes: 'Notes', amg_k_calendar: 'Calendar',
            amg_row_sub: 'Get 1 free month', amg_err: 'Could not load.', amg_retry: 'Retry',
            amg_card_gave: '{name} gave you', amg_card_gave_none: 'You got', amg_card_days: '{n} days', amg_card_free: 'free', amg_card_open: 'Open your gift', amg_share_title: '🎁 {name} invites you to Umbral',
            amg_msg_lbl: 'Your message', amg_msg_def: 'You will like it! 😉', amg_photo: 'Put my photo on the card', amg_photo_note: 'Anyone with your link will see it.', amg_preview: 'This is what they get',
            amg_g1_h: '{name} sent you a gift', amg_g1_h_none: 'You got a gift', amg_g1_open: 'Open my gift', amg_g2_k: 'Your gift', amg_g2_card: 'No card',
            amg_g2_try: 'Try it now', amg_g2_note: 'Example: nothing is saved yet', amg_g2_keep: 'Keep it', amg_g2_look: 'Look around without an account', amg_g2_looking: 'Opening…',
            amg_tq_finance: 'What did you spend on today?', amg_tl_finance: 'Today', amg_to_finance_0: '☕ Coffee', amg_to_finance_1: '⛽ Gas', amg_to_finance_2: '🛒 Groceries',
            amg_tq_checador: 'How is your day going?', amg_tl_checador: 'Worked', amg_to_checador_0: '▶ Clock in', amg_to_checador_1: '🍽 Lunch', amg_to_checador_2: '🏁 Clock out',
            amg_tq_invoices: 'What do you want to keep?', amg_tl_invoices: 'Together', amg_to_invoices_0: '🧾 Receipt', amg_to_invoices_1: '📄 Invoice', amg_to_invoices_2: '📎 XML',
            amg_tq_notes: 'What must you not forget?', amg_tl_notes: 'Noted', amg_to_notes_0: '🛒 Groceries', amg_to_notes_1: '📞 Call', amg_to_notes_2: '💡 Pay',
            m_amg_photo: 'Adds or removes your photo on the card they get. Anyone with your link will see it.', m_amg_photo_e: 'Turn it on so they recognize you.',
            n_pd_gift: 'You have {n} free months to use. Pick the service.', n_pd_gift1: 'You earned 1 free month for inviting. Pick the service.', n_go_gift: 'Choose',
            m_amg_send: 'Opens your phone options to send your link.', m_amg_send_e: 'Send it to your sister by message.', m_amg_copy: 'Copies your link so you can paste it anywhere.', m_amg_copy_e: 'Paste it in a group.',
            m_amg_qr: 'Shows a code to scan with the camera.', m_amg_qr_e: 'A coworker scans it right there.', m_amg_gift: 'Opens the list of services where you can use your free month.', m_amg_gift_e: 'Use it on Invoices.',
            m_amg_pick: 'Picks this service; it asks before activating.', m_amg_pick_e: 'You tap “Finances”.', m_amg_redeem: 'Activates the free month on that service. It cannot be changed later.', m_amg_redeem_e: 'Finances is free for a month.',
            m_amg_start: 'Starts the free trial of that service and opens it.', m_amg_start_e: 'You start with Finances.', m_amg_all: 'Takes you to the list of all services.', m_amg_all_e: 'To see what else it has.', m_amg_try: 'Opens that service to do the step.', m_amg_try_e: 'Adding your first expense.',
        },
    };
    const GOALS = ['all', 'finance', 'checador', 'invoices', 'notes'];
    const WELCOME = ['finance', 'invoices', 'checador', 'calendar'];
    const OPEN = { finance: 'fin-open', invoices: 'inv-open', checador: 'chk-open', calendar: 'cal-open', notes: 'nt-open' };
    const ICON = {
        finance: ['#2E9E6B', '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M15 12.5h3"/>'], invoices: ['#3B7BE0', '<path d="M7 3h7l4 4v14H7V3Z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>'],
        checador: ['#D95A4E', '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'], calendar: ['#C9408A', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
    };
    const GIFT = '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 3 9.5 3S12 7 12 7Zm0 0c3 0 5-4 2.5-4S12 7 12 7Z"/>';
    const STAR = '<path d="m12 4 2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.7Z"/>';
    // «Pruébala ya»: cuánto se llena el anillo y qué dice al tocar cada botón (es un ejemplo: no se guarda nada)
    const TRY = { finance: { pct: [30, 55, 78], val: ['$45', '$500', '$850'] }, checador: { pct: [6, 50, 100], val: ['0 h', '4 h', '8 h'] }, invoices: { pct: [33, 66, 100], val: ['1/3', '2/3', '3/3'] }, notes: { pct: [100, 100, 100], val: null } };
    const CONFETTI = [[8, 14, '#ffc94a', 0], [19, 62, '#ff6b7a', 0.4], [30, 8, '#35d09a', 0.9], [69, 12, '#ff6b7a', 0.2], [80, 56, '#ffc94a', 0.7], [91, 24, '#8ecbff', 1.1], [12, 96, '#8ecbff', 0.6], [87, 98, '#35d09a', 0.3]];
    const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    const CODE_RE = /^[A-Z0-9]{8}$/;

    window.MiAmigo = function MiAmigo(H) {
        const { S, T, esc, store, api, fail, toast, render, addTexts, meScreen, aSvg, press, openMe, copy, standalone, locale, lang, gotoTab, reloadMe, tryDemo } = H;
        addTexts('es', TEXTS.es); addTexts('en', TEXTS.en);
        const A = { data: null, loading: false, goal: 'all', open: 'finance', from: '', qr: '', msg: null, photo: false, variant: '', job: '', latest: {}, queue: Promise.resolve(), timer: 0, preview: '', gift: null };
        const person = () => (S.me && S.me.person) || {};
        const first = () => String(person().nickname || person().name || '').trim().split(/\s+/)[0] || '';
        const svcName = (x) => (x ? (lang() === 'en' ? x.nameEn : x.nameEs) : '');
        const umbral = (s) => (S.me && S.me.umbral && S.me.umbral[s]) || null;
        const ready = (s) => { const u = umbral(s); return !!u && u.ready && u.state !== 'closed'; };
        const day = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }); };
        const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;

        // ---- el enlace con el que llegó: ?inv=CÓDIGO&s=tema (se guarda y se quita de la dirección) ----
        const stored = () => store.get('inv', '');
        async function askName() {
            const code = stored(); if (!code) return;
            try { const out = await api('GET', `/invite/peek?c=${encodeURIComponent(code)}`); A.from = String(out.name || ''); store.set('invName', A.from); store.set('invDays', String(out.days || '')); if (!S.token) render(); } catch (e) { if (e && e.code === 'NOT_FOUND') forget(); }
        }
        const forget = () => { store.set('inv', ''); store.set('invGoal', ''); store.set('invName', ''); store.set('invDays', ''); };
        // La liga nueva (/i/…) trae los datos del regalo en la cabecera de la página: se enseña la caja sin esperar nada (sin parpadeo)
        function fromGift() {
            const meta = document.querySelector('meta[name="mi-gift"]');
            if (!meta) return false;
            let g = null; try { g = JSON.parse(meta.getAttribute('content') || ''); } catch { g = null; }
            if (S.token || !g || !CODE_RE.test(String(g.code || ''))) { window.history.replaceState(null, '', '/mi'); return true; } // con cuenta abierta: la invitación es solo para cuentas nuevas
            const goal = GOALS.includes(g.goal) ? g.goal : 'all';
            const name = String(g.name || ''); const days = Number(g.days) || 30;
            store.set('inv', g.code); store.set('invGoal', goal); store.set('invName', name); store.set('invDays', String(days));
            A.from = name; S.authMode = 'register';
            A.gift = { stage: 'box', name, goal, days, message: String(g.message || ''), pick: 0, looking: false };
            return true;
        }
        function boot() {
            try {
                if (fromGift()) return;
                const url = new URL(window.location.href); const code = String(url.searchParams.get('inv') || '').trim().toUpperCase();
                if (!/^[A-Z0-9]{8}$/.test(code)) { A.from = store.get('invName', ''); return; }
                const goal = String(url.searchParams.get('s') || '');
                url.searchParams.delete('inv'); url.searchParams.delete('s');
                window.history.replaceState(null, '', url.pathname + url.search + url.hash);
                if (S.token) return; // ya tiene cuenta: la invitación es solo para cuentas nuevas
                store.set('inv', code); store.set('invGoal', GOALS.includes(goal) ? goal : 'all'); store.set('invName', ''); S.authMode = 'register';
                askName();
            } catch { /* sin URL que leer: nada que hacer */ }
        }
        const registerCode = () => stored() || undefined;
        // Se acaba de crear la cuenta: si venía invitada, la app enseña la bienvenida
        function welcomeAfterRegister() {
            if (!stored()) return false;
            A.from = store.get('invName', ''); const g = store.get('invGoal', ''); A.open = WELCOME.includes(g) ? g : (g === 'notes' ? 'calendar' : 'finance'); forget();
            return true;
        }
        const banner = () => {
            if (!stored() || S.authMode !== 'register') return '';
            const g = store.get('invGoal', 'all') || 'all';
            return `<section class="mi-amg-card"><i class="mi-amg-rg" aria-hidden="true"></i><b>${esc(A.from ? T('amg_invites', { name: A.from }) : T('amg_someone'))}</b><span>${esc(T(`amg_h_${GOALS.includes(g) ? g : 'all'}`))}</span>${Number(store.get('invDays', '')) ? `<em>${esc(T('amg_free', { n: Number(store.get('invDays', '')) }))}</em>` : ''}</section>`;
        };

        // ---- quien invita ----
        async function load() {
            if (A.loading) return; A.loading = true;
            try { A.data = await api('GET', '/invite'); } catch (e) { if (!fail(e, true)) A.data = A.data || false; }
            A.loading = false;
            if (S.view === 'me-invite') { render(); prepare(); }
        }
        const enter = () => { if (!A.data) A.data = null; load(); };
        const linkOf = () => `${window.location.origin}/i/${A.data.code}${A.variant ? `-${A.variant}` : ''}`;
        const message = () => String(A.msg === null ? store.get('invMsg', T('amg_msg_def')) : A.msg).replace(/\s+/g, ' ').trim();
        const rnd6 = () => { const a = new Uint8Array(6); window.crypto.getRandomValues(a); return Array.from(a, (n) => 'abcdefghijklmnopqrstuvwxyz0123456789'[n % 36]).join(''); };
        const lastCard = () => { try { const c = JSON.parse(store.get('invCard', '')); return c && /^[a-z0-9]{6}$/.test(c.v) ? c : null; } catch { return null; } };
        const markUsed = () => { const c = lastCard(); if (c) store.set('invCard', JSON.stringify({ ...c, used: true })); };
        const loadImg = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
        function shape(g, x, y, w, h, top, bottom) { // rectángulo con las esquinas de arriba y de abajo redondeadas por separado
            g.beginPath(); g.moveTo(x + top, y); g.lineTo(x + w - top, y); g.arcTo(x + w, y, x + w, y + top, top); g.lineTo(x + w, y + h - bottom); g.arcTo(x + w, y + h, x + w - bottom, y + h, bottom);
            g.lineTo(x + bottom, y + h); g.arcTo(x, y + h, x, y + h - bottom, bottom); g.lineTo(x, y + top); g.arcTo(x, y, x + top, y, top); g.closePath();
        }
        // La tarjeta que se ve en el chat: cuadrada de 1080, «Ana te regaló · 30 días gratis · Abre tu regalo», con su inicial o su foto en la puerta de luz
        async function drawCard(spec) {
            const photo = spec.photo ? await loadImg(S.photo) : null;
            const N = 1080; const cx = N / 2;
            const c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d');
            const bg = g.createRadialGradient(cx, 90, 30, cx, 90, 1180); bg.addColorStop(0, '#3f8ae0'); bg.addColorStop(0.55, '#1c3f73'); bg.addColorStop(1, '#0d1f3d');
            g.fillStyle = bg; g.fillRect(0, 0, N, N);
            [[120, 130, '#ffc94a', 0.5], [225, 330, '#ff6b7a', -0.6], [300, 90, '#35d09a', 0.9], [770, 105, '#ff6b7a', -0.3], [890, 300, '#ffc94a', 0.7], [990, 140, '#8ecbff', -0.9], [95, 470, '#8ecbff', 0.4], [975, 465, '#35d09a', -0.5]]
                .forEach(([x, y, color, turn]) => { g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = color; g.fillRect(-12, -22, 24, 44); g.restore(); });
            g.save(); g.shadowColor = 'rgba(255, 201, 74, .8)'; g.shadowBlur = 110;
            const light = g.createLinearGradient(0, 72, 0, 472); light.addColorStop(0, '#fff6d8'); light.addColorStop(0.7, '#ffc94a'); light.addColorStop(1, '#ff9f43');
            g.fillStyle = light; shape(g, cx - 165, 72, 330, 400, 165, 28); g.fill(); g.restore();
            const ring = () => { g.beginPath(); g.arc(cx, 345, 100, 0, Math.PI * 2); };
            ring(); g.fillStyle = '#1f6f78'; g.fill();
            g.textAlign = 'center';
            if (photo) {
                const side = Math.min(photo.width, photo.height);
                g.save(); ring(); g.clip(); g.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, cx - 100, 245, 200, 200); g.restore();
            } else {
                g.fillStyle = '#fff'; g.font = `800 104px ${FONT}`; g.textBaseline = 'middle'; g.fillText((Array.from(spec.name || 'U')[0] || 'U').toUpperCase(), cx, 350);
            }
            ring(); g.lineWidth = 10; g.strokeStyle = '#fff'; g.stroke();
            g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
            g.font = `500 56px ${FONT}`; g.fillText(spec.name ? T('amg_card_gave', { name: spec.name }) : T('amg_card_gave_none'), cx, 572, 960);
            g.font = `800 152px ${FONT}`; g.fillText(T('amg_card_days', { n: spec.days }), cx, 715, 980); g.fillText(T('amg_card_free'), cx, 852, 980);
            const extra = spec.goal !== 'all';
            if (extra) { g.font = `500 40px ${FONT}`; g.globalAlpha = 0.9; g.fillText(T(`amg_h_${spec.goal}`), cx, 924, 980); g.globalAlpha = 1; }
            const py = extra ? 956 : 920;
            g.fillStyle = 'rgba(255, 255, 255, .18)'; shape(g, cx - 250, py, 500, 92, 46, 46); g.fill();
            g.fillStyle = '#fff'; g.font = `700 44px ${FONT}`; g.textBaseline = 'middle'; g.fillText(T('amg_card_open'), cx, py + 48, 460);
            const out = c.toDataURL('image/jpeg', 0.86);
            return out.length > 340000 ? c.toDataURL('image/jpeg', 0.7) : out;
        }
        // Deja lista la tarjeta de lo que hay en pantalla: la dibuja, la enseña y la guarda. La variante de la liga se conoce al momento (para no hacer esperar al botón de enviar);
        // mientras no se haya mandado se reutiliza, y después de mandarla un cambio estrena otra (la que ya se envió no se toca).
        function prepare() {
            const d = A.data;
            if (!d || !d.code) return;
            const photo = A.photo && !!S.photo;
            const spec = { code: d.code, goal: A.goal, msg: message(), photo, photoVer: photo ? String(S.photoVer) : '', name: first(), days: d.trialDays, lang: lang() };
            const sig = JSON.stringify(spec);
            let card = lastCard();
            if (!card || (card.used && card.sig !== sig)) card = { v: rnd6(), used: false };
            card.sig = sig; store.set('invCard', JSON.stringify(card));
            A.variant = card.v;
            const job = `${card.v}|${sig}`;
            if (A.job === job) return;
            A.job = job; A.latest[card.v] = job;
            A.queue = A.queue.then(async () => {
                if (A.latest[card.v] !== job) return; // ya hay una más nueva en la fila para la misma liga
                const image = await drawCard(spec);
                A.preview = image;
                document.querySelectorAll('img.mi-gf-preview').forEach((el) => { el.src = image; });
                await api('PUT', '/invite/card', { variant: card.v, goal: spec.goal, lang: spec.lang, message: spec.msg, photo: spec.photo, image });
            }).catch(() => { if (A.job === job) A.job = ''; }); // sin conexión: la liga sirve igual (sin tarjeta) y se reintenta en el siguiente cambio
        }
        const later = () => { clearTimeout(A.timer); A.timer = setTimeout(prepare, 700); };
        function input(event) {
            const el = event.target;
            if (!el || el.id !== 'mi-amg-msg') return false;
            A.msg = el.value; store.set('invMsg', el.value); later();
            return true;
        }
        function view() {
            const d = A.data;
            if (d === null) return spin();
            if (d === false) return `<p class="mi-empty">${esc(T('amg_err'))}</p><button type="button" class="mi-btn block" data-act="amg-retry">${esc(T('amg_retry'))}</button>`;
            if (d.demo) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('amg_demo'))}</p></section>`;
            const goals = GOALS.filter((g) => g === 'all' || (d.ready || []).some((x) => x.service === g));
            if (!goals.includes(A.goal)) A.goal = 'all';
            const used = (d.gifts || []).filter((g) => g.usedAt && Date.parse(g.until) > Date.now());
            const names = new Map((d.ready || []).map((x) => [x.service, svcName(x)]));
            const withPhoto = A.photo && !!S.photo;
            return `${d.available ? `<button type="button" class="mi-amg-gift" data-act="amg-gift">${aSvg(GIFT)}<span>${esc(d.available === 1 ? T('amg_pick1') : T('amg_pickN', { n: d.available }))}</span></button>` : ''}
                <div class="mi-gf-mini"><img class="mi-gf-preview" alt="${esc(T('amg_preview'))}"${A.preview ? ` src="${A.preview}"` : ''}></div>
                <p class="mi-amg-lbl">${esc(T('amg_what'))}</p>
                <div class="mi-amg-chips" role="group">${goals.map((g) => `<button type="button" data-act="amg-chip" data-goal="${g}" aria-pressed="${A.goal === g}">${esc(T(`amg_g_${g}`))}</button>`).join('')}</div>
                <input id="mi-amg-msg" class="mi-gf-msg" type="text" maxlength="80" autocomplete="off" aria-label="${esc(T('amg_msg_lbl'))}" placeholder="${esc(T('amg_msg_lbl'))}" value="${esc(A.msg === null ? store.get('invMsg', T('amg_msg_def')) : A.msg)}">
                ${S.photo ? `<button type="button" class="mi-gf-sw" role="switch" aria-checked="${withPhoto}" data-act="amg-photo"><span><b>${esc(T('amg_photo'))}</b><small>${esc(T('amg_photo_note'))}</small></span><i aria-hidden="true"></i></button>` : ''}
                <button type="button" class="mi-amg-go" data-act="amg-send">${aSvg(GIFT)}<span>${esc(T('amg_send'))}</span></button>
                <div class="mi-amg-tools"><button type="button" class="mi-ap-pill" data-act="amg-copy">${esc(T('amg_copy'))}</button><button type="button" class="mi-ap-pill" data-act="amg-qr">${esc(T('amg_qr'))}</button></div>
                <div class="mi-amg-two"><div class="mi-amg-win"><i aria-hidden="true">${aSvg(GIFT)}</i><small>${esc(T('amg_fr_k'))}</small><b>${esc(T('amg_fr_v', { n: d.trialDays }))}</b></div>
                    <div class="mi-amg-win mine"><i aria-hidden="true">${aSvg(STAR)}</i><small>${esc(T('amg_me_k'))}</small><b>${esc(T('amg_me_v'))}</b></div></div>
                <section class="mi-amg-count"><span class="mi-amg-n${d.started ? ' on' : ''}">${d.started}</span><span><b>${esc(d.started === 1 ? T('amg_started1') : T('amg_started', { n: d.started }))}</b><small>${esc(d.joined ? T(d.joined === 1 ? 'amg_joined1' : 'amg_joined', { n: d.joined }) : T('amg_none'))}</small></span></section>
                ${used.map((g) => `<p class="mi-amg-used">${aSvg(GIFT)}<span>${esc(T('amg_until', { svc: names.get(g.service) || g.service, date: day(g.until) }))}</span></p>`).join('')}
                <p class="mi-muted mi-amg-rule">${esc(T('amg_rule', { n: d.cap }))}</p>`;
        }

        // ---- hojas ----
        const sheet = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        function modal(m) {
            const d = A.data || {};
            if (m.type === 'amg-gift') {
                const list = d.services || [];
                const sub = (x) => (x.state === 'contracted' ? T('amg_add_paid') : x.state === 'trial' ? T('amg_add_trial', { n: x.daysLeft }) : T('amg_month'));
                return sheet(`<h2>${esc(T('amg_gift_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('amg_gift_p'))}</p>
                    <div class="mi-amg-list">${list.length ? list.map((x) => `<button type="button" data-act="amg-pick" data-svc="${esc(x.service)}"><b>${esc(svcName(x))}</b><small>${esc(sub(x))}</small></button>`).join('') : `<p class="mi-muted" style="margin:0">${esc(T('amg_nosvc'))}</p>`}</div>
                    <button type="button" class="mi-btn ghost mi-amg-x" data-act="amg-close">${esc(T('amg_close'))}</button>`);
            }
            if (m.type === 'amg-sure') {
                const x = (d.services || []).find((s) => s.service === m.svc);
                return sheet(`<h2>${esc(T('amg_sure', { svc: svcName(x) }))}</h2><p class="mi-muted" style="margin:0">${esc(T('amg_sure_p'))}</p>
                    <div class="row"><button type="button" class="mi-btn ghost" data-act="amg-gift">${esc(T('amg_no'))}</button><button type="button" class="mi-btn" data-act="amg-redeem" data-svc="${esc(m.svc)}">${esc(T('amg_yes'))}</button></div>`);
            }
            if (m.type === 'amg-qr') {
                return sheet(`<h2>${esc(T('amg_qr_h'))}</h2>${A.qr === null ? `<p class="mi-muted" style="margin:0">${esc(T('amg_qr_bad'))}</p>` : A.qr ? `<img class="mi-amg-qr" src="${A.qr}" alt="QR">` : spin()}<button type="button" class="mi-btn ghost mi-amg-x" data-act="amg-close">${esc(T('amg_close'))}</button>`);
            }
            return '';
        }
        const loadLib = () => new Promise((ok, no) => {
            if (window.QRCode) return ok(window.QRCode);
            const s = document.createElement('script'); s.src = '/vendor/qrcode/qrcode.min.js';
            s.onload = () => (window.QRCode ? ok(window.QRCode) : no(new Error('qr'))); s.onerror = () => no(new Error('qr'));
            document.head.appendChild(s); return undefined;
        });
        async function showQr() {
            A.qr = ''; S.modal = { type: 'amg-qr' }; render();
            try { const lib = await loadLib(); A.qr = await lib.toDataURL(linkOf(), { width: 240, margin: 1, errorCorrectionLevel: 'M' }); } catch { A.qr = null; }
            if (S.modal && S.modal.type === 'amg-qr') render();
        }
        // Antes de sacar la liga (enviar, copiar, QR): la tarjeta queda al día y esa liga ya no se vuelve a cambiar
        function takeLink() { clearTimeout(A.timer); prepare(); markUsed(); return linkOf(); }
        async function send() {
            const url = takeLink(); const text = message(); // sin esperas antes de compartir: el iPhone solo abre las opciones justo al tocar
            if (typeof navigator.share === 'function') { try { await navigator.share({ title: T('amg_share_title', { name: first() }), ...(text ? { text } : {}), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
            toast((await copy(url)) ? T('amg_copied') : T('amg_manual', { url }));
        }

        // ---- quien recibe: la caja y el regalo abierto ----
        const giftOn = () => !!A.gift;
        const giftShown = (root) => { const el = root.querySelector('[data-gift-stage]'); return !!el && !!A.gift && el.dataset.giftStage === A.gift.stage && el.dataset.lang === lang(); }; // ya está dibujado: no se repinta (las animaciones no vuelven a empezar)
        const tryOf = (goal) => (TRY[goal] ? goal : 'finance');
        function giftView() {
            const x = A.gift;
            if (x.stage === 'box') {
                return `<main class="mi-gf mi-gf-closed" data-gift-stage="box" data-lang="${lang()}"><i class="mi-gf-rays" aria-hidden="true"></i>
                    <div class="mi-gf-box" aria-hidden="true"><i class="bow l"></i><i class="bow r"></i><i class="body"></i><i class="lid"></i><i class="tape"></i></div>
                    <h1>${esc(x.name ? T('amg_g1_h', { name: x.name }) : T('amg_g1_h_none'))}</h1>${x.message ? `<p>«${esc(x.message)}»</p>` : ''}
                    <button type="button" class="mi-gf-cta" data-act="amg-g-open">${esc(T('amg_g1_open'))}</button></main>`;
            }
            const k = tryOf(x.goal); const t = TRY[k]; const i = x.pick;
            return `<main class="mi-gf mi-gf-opened" data-gift-stage="open" data-lang="${lang()}">
                <header class="mi-gf-top"><div class="mi-gf-conf" aria-hidden="true">${CONFETTI.map(([l, top, c, d]) => `<i style="left:${l}%;top:${top}px;background:${c};animation-delay:${d}s"></i>`).join('')}</div>
                    <span>${esc(T('amg_g2_k'))}</span><h1>${esc(T('amg_card_days', { n: x.days }))}<br>${esc(T('amg_card_free'))}</h1><span>${esc(T('amg_g2_card'))}</span></header>
                <section class="mi-gf-try" data-try="${k}"><small>${esc(T('amg_g2_try'))}</small><h2>${esc(T(`amg_tq_${k}`))}</h2>
                    <div class="mi-gf-chips" role="group">${[0, 1, 2].map((n) => `<button type="button" data-act="amg-try-chip" data-i="${n}" aria-pressed="${n === i}">${esc(T(`amg_to_${k}_${n}`))}</button>`).join('')}</div>
                    <div class="mi-gf-ring" style="--p:${t.pct[i]}%"><div><small>${esc(T(`amg_tl_${k}`))}</small><b aria-live="polite">${esc(t.val ? t.val[i] : T(`amg_to_${k}_${i}`))}</b></div></div>
                    <small>${esc(T('amg_g2_note'))}</small></section>
                <footer class="mi-gf-foot"><button type="button" class="mi-gf-cta" data-act="amg-g-keep">${esc(T('amg_g2_keep'))}</button>
                    <button type="button" class="mi-gf-look" data-act="amg-g-look">${esc(T('amg_g2_look'))}</button></footer></main>`;
        }
        const leaveGift = () => { A.gift = null; window.history.replaceState(null, '', '/mi'); };
        // tocar un botón del ejemplo cambia solo el anillo (sin repintar)
        function pickTry(el) {
            const box = el.closest('.mi-gf-try'); if (!box || !A.gift) return;
            const i = Number(el.dataset.i) || 0; A.gift.pick = i;
            box.querySelectorAll('[data-act="amg-try-chip"]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
            const k = tryOf(box.dataset.try); const t = TRY[k];
            box.querySelector('.mi-gf-ring').style.setProperty('--p', `${t.pct[i]}%`);
            box.querySelector('.mi-gf-ring b').textContent = t.val ? t.val[i] : T(`amg_to_${k}_${i}`);
        }

        // ---- quien llega ----
        function welcome() {
            const goals = WELCOME.filter(ready);
            if (!goals.includes(A.open)) A.open = goals[0] || '';
            const goalCard = (s) => {
                const on = A.open === s; const [color, d] = ICON[s];
                return `<div class="mi-amg-goal${on ? ' open' : ''}"><button type="button" data-act="amg-goal" data-goal="${s}" aria-expanded="${on}"><i style="--c:${color}" aria-hidden="true">${aSvg(d)}</i><span><b>${esc(T(`amg_w_${s}`))}</b><small>${esc(T(`amg_k_${s}`))}</small></span></button>${on ? `<ul>${[1, 2, 3].map((n) => `<li>${esc(T(`amg_w_${s}_${n}`))}</li>`).join('')}</ul><button type="button" class="mi-btn" data-act="amg-start" data-svc="${s}">${esc(T('amg_w_start'))}</button>` : ''}</div>`;
            };
            return `<main class="mi-main"><h2>${esc(T('amg_w_q'))}</h2>${goals.map(goalCard).join('')}<button type="button" class="mi-linkbtn mi-amg-all" data-act="amg-all">${esc(T('amg_w_all'))}</button></main>`;
        }
        const welcomeTitle = () => (A.from ? T('amg_w_title', { name: A.from }) : T('amg_w_hi'));

        // ---- Descubre Umbral ----
        function steps() {
            const m = S.me || {};
            const has = { finance: !!(m.finance && m.finance.hasData), checador: !!(m.chkp && m.chkp.hasData), invoices: !!(m.invoices && m.invoices.hasData), notes: !!(m.notes && m.notes.hasData), calendar: !!(m.calendar && m.calendar.hasData) };
            const list = Object.keys(has).filter((s) => ready(s) || has[s]).map((s) => ({ id: s, done: has[s], sub: T(`amg_k_${s}`) }));
            list.push({ id: 'home', done: standalone(), sub: T('amg_s_home_k') });
            return list;
        }
        const progress = () => { const l = steps(); return { n: l.filter((x) => x.done).length, total: l.length }; };
        function discover() {
            const l = steps(); const p = progress();
            return `<section class="mi-card mi-amg-disc"><span class="mi-amg-pie" style="--p:${Math.round((p.n / p.total) * 100)}%"><b>${p.n}/${p.total}</b></span><span><strong>${esc(p.n === p.total ? T('amg_disc_all') : T('amg_disc_of', p))}</strong><small class="mi-muted">${esc(T('amg_disc_p'))}</small></span></section>
                <section class="mi-card">${l.map((x) => `<div class="mi-amg-step${x.done ? ' done' : ''}"><span><b>${esc(T(`amg_s_${x.id}`))}</b><small>${esc(x.sub)}</small></span>${x.done ? '<em aria-hidden="true">✓</em>' : `<button type="button" data-act="amg-try" data-svc="${x.id}">${esc(T('amg_try'))}</button>`}</div>`).join('')}</section>`;
        }

        // Empezar (o seguir) un servicio: si aún no lo tiene y no ha usado su prueba, se activa; luego se abre por el mismo botón de siempre
        async function startService(svc) {
            const before = umbral(svc);
            try {
                const out = await api('POST', '/invite/welcome', { service: svc });
                if (out.umbral && S.me) S.me.umbral = out.umbral;
                await reloadMe();
                const now = umbral(svc);
                if (before && !before.access && !before.trialUsed && now && now.state === 'trial') toast(T('amg_new_trial', { n: now.daysLeft, svc: T(`amg_k_${svc}`) }));
            } catch (e) { if (fail(e, true)) return; if (e && e.code !== 'NOT_READY') { toast(H.errText(e)); return; } }
            S.view = ''; S.tab = 'home'; render(); press(OPEN[svc]);
        }

        async function click(act, el) {
            switch (act) {
                case 'amg-retry': A.data = null; render(); load(); break;
                case 'amg-chip': A.goal = el.dataset.goal; render(); prepare(); break;
                case 'amg-photo': A.photo = !A.photo; el.setAttribute('aria-checked', String(A.photo)); prepare(); break;
                case 'amg-g-open': if (A.gift) { A.gift.stage = 'open'; render(); window.scrollTo(0, 0); } break;
                case 'amg-g-keep': leaveGift(); S.authMode = 'register'; render(); window.scrollTo(0, 0); break;
                case 'amg-g-look': {
                    if (!A.gift || A.gift.looking) break;
                    A.gift.looking = true; el.disabled = true; el.textContent = T('amg_g2_looking');
                    await tryDemo();
                    const inside = !!S.token; leaveGift();
                    if (!inside) { S.authMode = 'login'; render(); press('demo-open'); } // no abrió: queda la pantalla de entrada con las opciones de la demo (ahí se ve el porqué)
                    break;
                }
                case 'amg-try-chip': pickTry(el); break;
                case 'amg-send': if (A.data && A.data.code) await send(); break;
                case 'amg-copy': if (A.data && A.data.code) { const url = takeLink(); toast((await copy(url)) ? T('amg_copied') : T('amg_manual', { url })); } break;
                case 'amg-qr': if (A.data && A.data.code) { takeLink(); await showQr(); } break;
                case 'amg-gift': S.modal = { type: 'amg-gift' }; render(); break;
                case 'amg-pick': S.modal = { type: 'amg-sure', svc: el.dataset.svc }; render(); break;
                case 'amg-close': S.modal = null; render(); break;
                case 'amg-redeem': {
                    el.disabled = true;
                    const x = ((A.data && A.data.services) || []).find((s) => s.service === el.dataset.svc);
                    try {
                        const out = await api('POST', '/invite/redeem', { service: el.dataset.svc });
                        A.data = out.invite; if (out.umbral && S.me) S.me.umbral = out.umbral; S.modal = null; render(); toast(T('amg_done', { svc: svcName(x) })); await reloadMe();
                    } catch (e) { if (!fail(e, true)) { S.modal = null; toast(H.errText(e)); render(); load(); } }
                    break;
                }
                case 'amg-goal': A.open = el.dataset.goal; render(); break;
                case 'amg-start': el.disabled = true; await startService(el.dataset.svc); break;
                case 'amg-all': S.view = ''; gotoTab('services'); break;
                case 'amg-try': {
                    const svc = el.dataset.svc;
                    if (svc === 'home') { openMe('me-app'); break; }
                    const u = umbral(svc);
                    if (u && !u.access && u.trialUsed) { S.view = ''; gotoTab('services'); break; } // ya usó su prueba: ahí está su ficha para contratarlo
                    if (u && !u.access) await startService(svc); else { S.view = ''; S.tab = 'home'; render(); press(OPEN[svc]); }
                    break;
                }
                case 'amg-open': openMe('me-invite'); break;
                default: break;
            }
        }
        const reset = () => { clearTimeout(A.timer); A.data = null; A.goal = 'all'; A.qr = ''; A.msg = null; A.photo = false; A.variant = ''; A.job = ''; A.latest = {}; A.preview = ''; store.del('invMsg'); store.del('invCard'); }; // al cerrar sesión, lo escrito no se queda en el aparato
        return { boot, input, giftOn, giftShown, giftView, banner, registerCode, welcomeAfterRegister, forget, view: () => meScreen(view()), discover: () => meScreen(discover()), welcome, welcomeTitle, progress, modal, click, enter, reset };
    };
})();
