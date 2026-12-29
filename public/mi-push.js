// «Notificaciones del teléfono» de la app móvil del cliente final (Daniel, 2026-12-14: «como las de tu pantalla de bloqueo: llegan aunque la app esté cerrada, y tú decides cuánto se ve… completa, solo un aviso o nada en la pantalla,
// para todo y por cada tipo; horario sin avisos; Seguridad siempre completa y fija; enviarme una prueba»).
//   · Cuenta › Notificaciones (Daniel, 2026-12-28: «no me gusta la parte visible, no se ve intuitivo, solo se ve opciones por llenar; los horarios pueden ser diferentes, más de un criterio»): primero se VE el día
//     (anillo de 24 horas con «Ahora sí / en silencio»), «Cuándo sí | Cuándo no» con uno o varios horarios (con días), luego cómo se ve en la pantalla de bloqueo y al final «Qué te avisa», tema por tema
//     (junta lo que antes eran dos listas: cuánto se ve en el teléfono y qué sale en la campana). Seguridad siempre llega.
//   · El teléfono se suscribe con el service worker /mi-sw.js (solo en /mi/: recibe avisos y abre la app; no toca ninguna petición). El servidor (endPersonsPush.js) guarda el aparato de ESTA sesión y manda los avisos con el
//     mismo motor del equipo; cada aparato deja de recibir al cerrar su sesión.
//   · iPhone: los avisos solo funcionan desde iOS 16.4 y con la app agregada a la pantalla de inicio (desde Safari, en una pestaña, el iPhone no los permite): se le explica. El permiso se pide UNA vez por ícono, al tocar el interruptor.
//   · Todo esto es de la PERSONA (se guarda en su cuenta; vale para todos sus aparatos). mi-push.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (si no cargó, la pantalla queda como siempre).
(function () {
const TXT = {
    es: {
        pu_nz_h: 'Activa los avisos en este teléfono', pu_nz_b: 'Así te llegan tus citas, la frase del día y las celebraciones aunque la app esté cerrada.', pu_nz_on: 'Activar avisos', pu_nz_later: 'Seguir sin avisos', pu_nz_note: 'Elige una para continuar. La cambias cuando quieras en tu perfil › Notificaciones.', pu_nz_blocked: 'El teléfono los bloqueó. Actívalos en Ajustes › Notificaciones de esta app.',
        pu_here_h: 'En este teléfono', pu_toggle: 'Recibir avisos aquí', pu_toggle_h: 'Llegan aunque la app esté cerrada.', pu_allowed: '✓ Permitido en este teléfono',
        pu_off_h: 'Mientras esté apagado, los avisos solo salen en la campana, dentro de la app.',
        pu_denied: 'Los avisos están bloqueados para esta app en tu teléfono. Para activarlos, entra a los Ajustes del teléfono, busca esta app › Notificaciones y permítelas; luego vuelve aquí.',
        pu_ios_install: 'En iPhone, los avisos solo funcionan con la app agregada a la pantalla de inicio. Abre esta página en Safari, toca Compartir › «Agregar a pantalla de inicio» y ábrela desde ahí.',
        pu_ios_old: 'Para recibir avisos en este iPhone necesitas iOS 16.4 o más nuevo.',
        pu_unsupported: 'Este navegador no permite avisos en el teléfono. Seguirás viendo los avisos en la campana, dentro de la app.',
        pu_other: 'Tienes avisos activos en otro teléfono. Para recibirlos también en este, enciéndelos aquí.',
        pu_full: 'Completa', pu_one: 'Solo aviso', pu_none: 'Nada', pu_rec_t: 'Recomendado: Solo aviso', pu_test: 'Enviarme una prueba', pu_test_h: 'Con «Nada» la prueba sale como «Solo aviso».',
        pu_test_ok: 'Listo: revisa la pantalla de tu teléfono.', pu_test_fail: 'No se pudo mandar la prueba. Revisa que los avisos estén permitidos para esta app en los ajustes del teléfono.', pu_test_none: 'Primero enciende los avisos en este teléfono.',
        ac_n_chk: 'Checador', ac_n_chk_h: 'Lo que te falta (poner o marcar tu jornada) te llega como tus demás avisos. Los de olvido («¿Sigues trabajando?», «¿Ya checaste hoy?», descanso y extra) solo llegan si aquí escoges un nivel y los prendes en Mi jornada. Sin nombres ni dinero.',
        ac_n_urgent: 'Lo urgente', ac_n_urgent_h: 'Un resumen en la mañana y un aviso cuando algo urgente va a empezar. Sin nombres ni montos. De fábrica está apagado.',
        pu_now: 'Ahora', pu_rings: 'Sí te llegan', pu_silent: 'En silencio', pu_until: 'hasta las {t}', pu_until_1: 'hasta la {t}', pu_until_mid: 'hasta la medianoche', pu_until_tom: 'hasta mañana {t}', pu_until_day: 'hasta el {d} {t}', pu_always: 'a cualquier hora', pu_never: 'todo el tiempo',
        pu_h0: '12 a.m.', pu_h6: '6 a.m.', pu_h12: '12 p.m.', pu_h18: '6 p.m.', pu_when_si: 'Cuándo sí', pu_when_no: 'Cuándo no', pu_range: '{a} a {b}', pu_allday: 'Todo el día',
        pu_tag_sleep: 'Dormir', pu_tag_food: 'Comida', pu_tag_am: 'Mañana', pu_tag_pm: 'Tarde', pu_tag_day: 'Día', pu_tag_other: 'Otro', pu_wk: 'Lunes a viernes', pu_wkend: 'Fines de semana', pu_ws: 'Lunes a sábado',
        pu_add_no: 'Agregar horario sin avisos', pu_add_si: 'Agregar horario con avisos', pu_new_no: 'Nuevo horario sin avisos', pu_new_si: 'Nuevo horario con avisos', pu_edit: 'Cambiar horario', pu_max: 'Ya tienes 8 horarios. Toca uno para cambiarlo.',
        pu_note_no: 'En esos horarios nada suena: se guarda y llega al terminar. Seguridad siempre llega.', pu_note_si: 'Fuera de esos horarios nada suena: se guarda y llega al terminar. Seguridad siempre llega.',
        pu_note_none: 'Te llegan a cualquier hora.', pu_note_none_si: 'Te llegan a cualquier hora. Agrega un horario para que solo suenen en él.',
        pu_from: 'Desde', pu_to: 'Hasta', pu_days: '¿Qué días?', pu_save: 'Guardar', pu_remove: 'Quitar este horario', pu_close: 'Cerrar', pu_e_days: 'Escoge al menos un día.', pu_e_same: 'La hora de inicio y la de fin no pueden ser iguales.',
        pu_flipped: 'Listo: son tus mismos ratos, vistos al revés', pu_screen_h: 'Así se ve en tu pantalla', pu_app: 'Umbral', pu_ago: 'ahora', pu_prev_full: 'Qué pasó y de qué negocio. Nunca montos.', pu_prev_full_t: '{n}: qué pasó. Nunca montos.', pu_prev_urgent: 'Cuántas cosas urgentes tienes. Sin nombres ni montos.', pu_prev_one: 'Tienes un aviso nuevo', pu_prev_none: 'No aparece nada en la pantalla; solo el número de la campana.',
        pu_what_h: 'Qué te avisa', pu_general: 'General', pu_factory: 'De fábrica', pu_off_v: 'Apagado', pu_bell: 'Verlo en la campana', pu_bell_off: 'No sale en la campana', pu_on_screen: 'En la pantalla del teléfono', pu_sec: 'Seguridad', pu_sec_v: 'Siempre',
        pu_fac_news: 'De fábrica: completa.', pu_fac_urgent: 'De fábrica: apagado.', pu_fac_chk: 'De fábrica: lo que te falta llega como tus demás avisos.',
        pu_saved: 'Listo, guardado', pu_on_done: 'Listo: ya recibirás avisos en este teléfono.', pu_off_done: 'Apagados en este teléfono.', pu_retry: 'Reintentar', pu_busy: 'Un momento…',
        pu_e_denied: 'No diste el permiso. Si cambias de opinión, enciende «Recibir avisos aquí» otra vez.', pu_e_fail: 'No se pudieron encender los avisos en este teléfono. Intenta de nuevo.',
        pu_allow: 'Permitir sobrescribir', pu_allow_1: '1 tema pasa sobre este horario', pu_allow_n: '{n} temas pasan sobre este horario', pu_allow_0: 'Ningún tema pasa sobre este horario', pu_allow_off: 'Ningún tema puede pasar sobre este horario',
        pu_rings_1: '{n} sí suena', pu_rings_one: '1 tema sí suena', pu_rings_n: '{n} temas sí suenan', pu_note_pass: 'En esos horarios nada suena, salvo lo que tú dejes pasar. Seguridad siempre llega.',
        pu_any: 'A cualquier hora', pu_own_no: 'Silencio de {r}', pu_and: ' y ',
        pu_when_topic: '¿En qué horario te avisa?', pu_o_gen: 'El general', pu_o_any: 'Siempre', pu_o_own: 'Uno propio', pu_gen_note: 'Sigue tu horario general.', pu_add_other: 'Agregar otro horario', 
        pu_yes_ring: 'Que sí suene', pu_keep_gen: 'Respetar el general', pu_win_of: 'Horario de {n}',
        pu_ask_t: '{n} pasa sobre tu horario', pu_ask_b: 'Si aceptas, se quita el sobrescribir solo a {n}. Su horario se queda, pero ya no sonará de {r}.', pu_ask_b0: 'Si aceptas, se quita el sobrescribir solo a {n}. Su horario se queda y respeta el general.', pu_ask_step: '{i} de {t}', pu_ask_yes: 'Sí, quitárselo', pu_ask_no: 'Dejarlo así',
        pu_let_t: '¿Permitir que {n} suene en tu silencio?', pu_let_b: 'Tienes apagado «Permitir sobrescribir». Se prende solo para {n}; los demás siguen igual.', pu_let_yes: 'Sí, permitir', pu_let_no: 'No', pu_kept_1: 'El permiso sigue prendido: 1 tema todavía pasa', pu_kept_n: 'El permiso sigue prendido: {n} temas todavía pasan',
        pu_as_list: 'Ver como lista', pu_as_grid: 'Ver como iconos', pu_leg_own: 'Horario propio', pu_leg_over: 'En tu silencio', pu_leg_off: 'Apagado', pu_s_appt: 'Citas', pu_s_notes: 'Notas', pu_s_urgent: 'Urgente',
        pu_sounds: 'Sí suena', pu_kpi: 'Hoy suena', pu_kpi_none: 'Hoy no suena', pu_kpi_over: '{t} en tu silencio', pu_in_quiet: 'En tu silencio: {r}', pu_in_quiet_day: 'En tu silencio, el {d}: {r}',
        e_OVERRIDE: 'Primero prende «Permitir sobrescribir».', e_MODE: 'Elige una de las tres opciones.', e_TYPE: 'Ese tipo de aviso no existe.', e_QUIET: 'Revisa el horario.', e_QUIET_ALL: 'Con esos horarios nunca te llegaría nada. Quita alguno antes de cambiar.', e_TIME: 'Escribe una hora válida.', e_NOTHING: 'No hay nada que guardar.',
        e_PUSH_SUBSCRIPTION_INVALID: 'Tu teléfono no mandó una dirección de avisos válida. Intenta de nuevo.', e_PUSH_ENDPOINT_INVALID: 'Este navegador no usa un servicio de avisos permitido.', e_NO_DEVICE: 'Primero enciende los avisos en este teléfono.',
    },
    en: {
        pu_nz_h: 'Turn on notifications on this phone', pu_nz_b: 'So your appointments, the phrase of the day and the celebrations reach you even when the app is closed.', pu_nz_on: 'Turn on notifications', pu_nz_later: 'Continue without them', pu_nz_note: 'Pick one to continue. You can change it any time in your profile › Notifications.', pu_nz_blocked: 'The phone blocked them. Turn them on in Settings › Notifications for this app.',
        pu_here_h: 'On this phone', pu_toggle: 'Get notifications here', pu_toggle_h: 'They arrive even if the app is closed.', pu_allowed: '✓ Allowed on this phone',
        pu_off_h: 'While this is off, notices only show in the bell, inside the app.',
        pu_denied: 'Notifications are blocked for this app on your phone. To turn them on, open your phone Settings, find this app › Notifications and allow them; then come back here.',
        pu_ios_install: 'On iPhone, notifications only work with the app added to the Home Screen. Open this page in Safari, tap Share › “Add to Home Screen” and open it from there.',
        pu_ios_old: 'To get notifications on this iPhone you need iOS 16.4 or newer.',
        pu_unsupported: 'This browser does not allow phone notifications. You will keep seeing notices in the bell, inside the app.',
        pu_other: 'You have notifications on another phone. To get them on this one too, turn them on here.',
        pu_full: 'Full', pu_one: 'Heads-up', pu_none: 'Nothing', pu_rec_t: 'Recommended: Heads-up', pu_test: 'Send me a test', pu_test_h: 'With “Nothing” the test goes out as “Heads-up”.',
        pu_test_ok: 'Done: check your phone screen.', pu_test_fail: 'The test could not be sent. Check that notifications are allowed for this app in your phone settings.', pu_test_none: 'First turn on notifications on this phone.',
        ac_n_chk: 'Time clock', ac_n_chk_h: 'What is pending (setting or marking your schedule) reaches you like your other notices. Forgot-to-clock reminders (“Are you still working?”, “Did you clock in today?”, break and overtime) only arrive if you pick a level here and turn them on in My schedule. No names or money.',
        ac_n_urgent: 'What is urgent', ac_n_urgent_h: 'A morning summary and an alert when something urgent is about to start. No names or amounts. It is off by default.',
        pu_now: 'Now', pu_rings: 'Notices on', pu_silent: 'Silent', pu_until: 'until {t}', pu_until_1: 'until {t}', pu_until_mid: 'until midnight', pu_until_tom: 'until tomorrow {t}', pu_until_day: 'until {d} {t}', pu_always: 'any time', pu_never: 'all the time',
        pu_h0: '12 am', pu_h6: '6 am', pu_h12: '12 pm', pu_h18: '6 pm', pu_when_si: 'When yes', pu_when_no: 'When no', pu_range: '{a} to {b}', pu_allday: 'All day',
        pu_tag_sleep: 'Sleep', pu_tag_food: 'Meal', pu_tag_am: 'Morning', pu_tag_pm: 'Afternoon', pu_tag_day: 'Day', pu_tag_other: 'Other', pu_wk: 'Monday to Friday', pu_wkend: 'Weekends', pu_ws: 'Monday to Saturday',
        pu_add_no: 'Add quiet time', pu_add_si: 'Add notice time', pu_new_no: 'New quiet time', pu_new_si: 'New notice time', pu_edit: 'Change time', pu_max: 'You already have 8 times. Tap one to change it.',
        pu_note_no: 'During those times nothing sounds: it is kept and arrives when they end. Security always arrives.', pu_note_si: 'Outside those times nothing sounds: it is kept and arrives when they start. Security always arrives.',
        pu_note_none: 'They arrive at any time.', pu_note_none_si: 'They arrive at any time. Add a time so they only sound then.',
        pu_from: 'From', pu_to: 'To', pu_days: 'Which days?', pu_save: 'Save', pu_remove: 'Remove this time', pu_close: 'Close', pu_e_days: 'Pick at least one day.', pu_e_same: 'Start and end cannot be the same.',
        pu_flipped: 'Done: the same moments, seen the other way', pu_screen_h: 'How it looks on your screen', pu_app: 'Umbral', pu_ago: 'now', pu_prev_full: 'What happened and which business. Never amounts.', pu_prev_full_t: '{n}: what happened. Never amounts.', pu_prev_urgent: 'How many urgent things you have. No names or amounts.', pu_prev_one: 'You have a new notice', pu_prev_none: 'Nothing shows on the screen; only the bell number.',
        pu_what_h: 'What notifies you', pu_general: 'General', pu_factory: 'Default', pu_off_v: 'Off', pu_bell: 'Show it in the bell', pu_bell_off: 'Not shown in the bell', pu_on_screen: 'On the phone screen', pu_sec: 'Security', pu_sec_v: 'Always',
        pu_fac_news: 'Default: full.', pu_fac_urgent: 'Default: off.', pu_fac_chk: 'Default: what is pending arrives like your other notices.',
        pu_saved: 'Done, saved', pu_on_done: 'Done: you will now get notifications on this phone.', pu_off_done: 'Turned off on this phone.', pu_retry: 'Try again', pu_busy: 'One moment…',
        pu_e_denied: 'Permission was not given. If you change your mind, turn on “Get notifications here” again.', pu_e_fail: 'Notifications could not be turned on for this phone. Try again.',
        pu_allow: 'Allow overriding', pu_allow_1: '1 topic goes over these hours', pu_allow_n: '{n} topics go over these hours', pu_allow_0: 'No topic goes over these hours', pu_allow_off: 'No topic can go over these hours',
        pu_rings_1: '{n} still sounds', pu_rings_one: '1 topic still sounds', pu_rings_n: '{n} topics still sound', pu_note_pass: 'During those times nothing sounds, except what you let through. Security always arrives.',
        pu_any: 'Any time', pu_own_no: 'Quiet {r}', pu_and: ' and ',
        pu_when_topic: 'When does it notify you?', pu_o_gen: 'General', pu_o_any: 'Always', pu_o_own: 'Its own', pu_gen_note: 'It follows your general hours.', pu_add_other: 'Add another time', 
        pu_yes_ring: 'Let it sound', pu_keep_gen: 'Follow the general one', pu_win_of: 'Hours for {n}',
        pu_ask_t: '{n} goes over your hours', pu_ask_b: 'If you accept, overriding is removed only for {n}. Its hours stay, but it will no longer sound from {r}.', pu_ask_b0: 'If you accept, overriding is removed only for {n}. Its hours stay and follow the general ones.', pu_ask_step: '{i} of {t}', pu_ask_yes: 'Yes, remove it', pu_ask_no: 'Leave it',
        pu_let_t: 'Let {n} sound during your quiet time?', pu_let_b: '“Allow overriding” is off. It turns on only for {n}; the rest stay the same.', pu_let_yes: 'Yes, allow', pu_let_no: 'No', pu_kept_1: 'Still allowed: 1 topic goes over', pu_kept_n: 'Still allowed: {n} topics go over',
        pu_as_list: 'See as a list', pu_as_grid: 'See as icons', pu_leg_own: 'Own hours', pu_leg_over: 'In quiet time', pu_leg_off: 'Off', pu_s_appt: 'Appts', pu_s_notes: 'Notes', pu_s_urgent: 'Urgent',
        pu_sounds: 'Sounds', pu_kpi: 'Today it sounds', pu_kpi_none: 'It does not sound today', pu_kpi_over: '{t} in your quiet time', pu_in_quiet: 'In your quiet time: {r}', pu_in_quiet_day: 'In your quiet time, {d}: {r}',
        e_OVERRIDE: 'First turn on “Allow overriding”.', e_MODE: 'Choose one of the three options.', e_TYPE: 'That type of notice does not exist.', e_QUIET: 'Check the hours.', e_QUIET_ALL: 'With those times you would never get anything. Remove one before switching.', e_TIME: 'Enter a valid time.', e_NOTHING: 'There is nothing to save.',
        e_PUSH_SUBSCRIPTION_INVALID: 'Your phone did not send a valid notification address. Try again.', e_PUSH_ENDPOINT_INVALID: 'This browser does not use an allowed notification service.', e_NO_DEVICE: 'First turn on notifications on this phone.',
    },
};
const MODES = ['full', 'one', 'none'];
const TYPES = ['pending', 'appt', 'shop', 'space', 'learn', 'offer', 'news', 'invoice', 'support', 'calendar', 'notes', 'training', 'connect', 'urgent', 'chk']; // «news» (Novedades) sale completa de fábrica: es lo mismo para todos, sin datos de la persona
const MODE_RECOMMENDED = 'one';
const SW_URL = '/mi-sw.js'; const SW_SCOPE = '/mi/';
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const PRESET = { sleep: ['21:00', '08:00'], food: ['14:00', '15:00'], am: ['08:00', '14:00'], pm: ['15:00', '18:00'], other: ['12:00', '13:00'] };

window.MiPush = function MiPush(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ loaded: false, loading: false, error: false, sup: 'ok', perm: '', local: false, srv: null, busy: false, msg: '', synced: false, nudgeTried: false, list: null, sheet: null, scroll: {} });
    let P = fresh();

    // ---- ¿este teléfono puede recibir avisos? ----
    const standalone = () => window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    // 'ok' | 'ios-install' (iPhone en una pestaña de Safari) | 'ios-old' (iPhone con iOS menor a 16.4) | 'unsupported'
    function supportState() {
        if (canPush()) return 'ok';
        if (H.isIos()) return standalone() ? 'ios-old' : 'ios-install';
        return 'unsupported';
    }
    const b64ToBytes = (key) => { const pad = '='.repeat((4 - (key.length % 4)) % 4); const raw = atob((key + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
    // El service worker de /mi/ (otro ámbito que el del equipo: nunca se usa uno que no sea de /mi/)
    async function registration(create) {
        const regs = await navigator.serviceWorker.getRegistrations();
        let reg = regs.find((r) => { try { return new URL(r.scope).pathname === SW_SCOPE; } catch { return false; } });
        if (!reg && create) reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
        if (!reg) return null;
        if (reg.active) return reg;
        const sw = reg.installing || reg.waiting;
        if (!sw) throw new Error('no-sw');
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('timeout')), 12000);
            const check = () => { if (sw.state === 'activated') { clearTimeout(timer); resolve(); } else if (sw.state === 'redundant') { clearTimeout(timer); reject(new Error('redundant')); } };
            sw.addEventListener('statechange', check); check();
        });
        return reg;
    }
    const localSub = async () => { try { const reg = await registration(false); return reg ? await reg.pushManager.getSubscription() : null; } catch { return null; } };
    const body = (sub, extra) => ({ subscription: sub.toJSON(), tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })(), lang: H.lang(), ...extra });

    // ---- el estado de esta pantalla ----
    const isOn = () => P.sup === 'ok' && P.perm === 'granted' && P.local && !!(P.srv && P.srv.current);
    const hasAny = () => !!(P.srv && (P.srv.devices > 0 || isOn()));
    async function refresh() {
        P.loading = true; P.error = false; P.sup = supportState(); P.msg = '';
        try {
            P.srv = await H.api('GET', '/push');
            if (P.sup === 'ok') { P.perm = Notification.permission; P.local = !!(await localSub()); } else { P.perm = ''; P.local = false; }
            P.loaded = true;
        } catch (e) { if (H.fail(e, true)) return; P.error = true; }
        P.loading = false;
        if (S.view === 'me-notif') H.render();
    }
    function enter() { P.loaded = false; P.error = false; P.msg = ''; P.sheet = null; P.scroll = {}; refresh(); }
    // Al entrar a la app: si este teléfono ya tiene avisos, se refresca su suscripción (idioma, zona horaria y la dirección que el teléfono haya cambiado) sin pedir nada
    function afterMe() {
        nudgeLoad();
        if (P.synced || !S.token || !canPush() || Notification.permission !== 'granted') return;
        P.synced = true;
        (async () => {
            try {
                const srv = await H.api('GET', '/push');
                if (!srv.current) return; // este aparato no tiene avisos: solo se encienden con el interruptor
                const reg = await registration(true);
                let sub = await reg.pushManager.getSubscription();
                if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(srv.key) });
                await H.api('POST', '/push/subscribe', body(sub));
            } catch (e) { H.fail(e, true); /* sin conexión o sin permiso: se reintenta la próxima vez */ }
        })();
    }
    // Cerrar la sesión: el aparato deja de recibir (el servidor ya lo quita); aquí se suelta también la suscripción del teléfono
    function reset() {
        P = fresh(); hideGate();
        if (canPush()) localSub().then((s) => { if (s) s.unsubscribe().catch(() => {}); }).catch(() => {});
    }

    // ---- encender y apagar ----
    async function enable() {
        P.busy = true; P.msg = ''; H.render();
        try {
            const perm = await Notification.requestPermission(); // lo primero: tiene que salir directo del toque
            P.perm = perm;
            if (perm !== 'granted') { P.msg = perm === 'denied' ? '' : T('pu_e_denied'); P.busy = false; H.render(); return; }
            const srv = await H.api('GET', '/push');
            const reg = await registration(true);
            let sub = await reg.pushManager.getSubscription();
            if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(srv.key) });
            P.srv = await H.api('POST', '/push/subscribe', body(sub));
            P.local = true; P.busy = false; choose('on'); H.toast(T('pu_on_done')); H.render();
        } catch (e) {
            P.busy = false;
            if (!H.fail(e, true)) P.msg = e && e.code ? H.errText(e) : T('pu_e_fail');
            H.render();
        }
    }
    async function disable() {
        P.busy = true; P.msg = ''; H.render();
        try {
            P.srv = await H.api('DELETE', '/push');
            const sub = await localSub(); if (sub) { try { await sub.unsubscribe(); } catch { /* ya no estaba */ } }
            P.local = false; P.busy = false; choose('off'); H.toast(T('pu_off_done')); H.render(); // los apagó a propósito: ya eligió
        } catch (e) { P.busy = false; if (!H.fail(e, true)) P.msg = H.errText(e); H.render(); }
    }

    // ---- la elección al abrir la app (Daniel, 2026-12-28: «me debe llegar siempre al abrir la app; si no selecciono una opción debe seguir pidiendo… obligatorio elegir al inicio») ----
    // Sale SOLO en la app instalada en la pantalla de inicio (ahí es donde los avisos funcionan) y mientras la persona no haya elegido en ESTE teléfono: tapa la app y no tiene «cerrar».
    // Elegir «Seguir sin avisos» también es elegir; se cambia en su perfil › Notificaciones. Si el teléfono ya los bloqueó no se pregunta (eso lo explica esa pantalla).
    // Se decide con lo que ya se sabe del teléfono: mientras no se sepa, no sale (así no aparece y desaparece).
    const CHOICE_KEY = 'mi.puChoice';
    const me = () => (S.me && S.me.person ? String(S.me.person.createdAt || '') : ''); // para saber si eligió ESTA persona (en el mismo teléfono puede entrar otra)
    function choose(c) { try { localStorage.setItem(CHOICE_KEY, JSON.stringify({ p: me(), c })); } catch { /* sin memoria del teléfono: se vuelve a preguntar */ } }
    function chosen() {
        try {
            const v = JSON.parse(localStorage.getItem(CHOICE_KEY) || 'null');
            if (v && v.p === me()) return true;
            const old = JSON.parse(localStorage.getItem('mi.puNudge') || 'null'); // quien ya los había apagado a propósito no vuelve a elegir
            return !!(old && old.off);
        } catch { return false; }
    }
    const needsChoice = () => !!(S.token && S.me && !S.me.demo && !S.me.mustChange && S.me.person && S.me.person.onboarded && S.view !== 'wizard' && !S.modal && !H.blocked()
        && P.loaded && !P.error && P.sup === 'ok' && standalone() && P.perm !== 'denied' && !isOn() && !chosen());
    const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>';
    let box = null;
    function hideGate() { if (box) { box.remove(); box = null; } H.root.inert = false; }
    function gate() {
        keepScroll(); // corre al EMPEZAR cada dibujo: se anota dónde va la hoja de un tema y, al terminar, regresa ahí
        if (!needsChoice()) { hideGate(); return; }
        if (!box) {
            box = document.createElement('div');
            box.className = 'mi-gate';
            box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'mi-gate-h');
            box.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b && !b.disabled) pick(b.dataset.g); });
            document.body.appendChild(box);
        }
        const html = `<div class="mi-gate-card"><span class="mi-gate-i">${BELL}</span><h2 id="mi-gate-h">${esc(T('pu_nz_h'))}</h2><p>${esc(T('pu_nz_b'))}</p>${P.msg ? `<p class="mi-err" role="alert">${esc(P.msg)}</p>` : ''}
            <button type="button" class="mi-btn block" data-g="on"${P.busy ? ' disabled' : ''}>${esc(P.busy ? T('pu_busy') : T('pu_nz_on'))}</button>
            <button type="button" class="mi-btn ghost block" data-g="off"${P.busy ? ' disabled' : ''}>${esc(T('pu_nz_later'))}</button><small>${esc(T('pu_nz_note'))}</small></div>`;
        if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
        H.root.inert = true; // mientras no elija, la app de atrás no se toca
    }
    async function pick(what) {
        if (what === 'off') { choose('off'); P.msg = ''; hideGate(); H.render(); return; }
        await enable(); // el mismo camino del interruptor: pide el permiso al tocar y suscribe este teléfono
        if (P.perm === 'denied') { choose('denied'); P.msg = ''; hideGate(); H.toast(T('pu_nz_blocked')); H.render(); return; }
        gate(); // si no dio el permiso o falló, sigue ahí con su motivo
    }
    function nudgeLoad() {
        if (!S.token || P.nudgeTried || P.loaded || P.loading || !canPush() || !standalone()) return;
        P.nudgeTried = true;
        refresh().then(gate).catch(() => { /* sin conexión: no se puede encender, no se pregunta */ });
    }

    // ---- preferencias (se guardan al tocar; el servidor decide) ----
    async function save(patch, done) {
        const before = P.srv; let ok = false;
        try { P.srv = await H.api('PUT', '/push/prefs', patch); P.msg = ''; ok = true; H.toast(T(done || 'pu_saved')); }
        catch (e) { P.srv = before; if (!H.fail(e, true)) { if (P.sheet) H.toast(H.errText(e)); else P.msg = H.errText(e); } }
        H.render();
        return ok;
    }
    async function sendTest() {
        P.busy = true; P.msg = ''; H.render();
        try {
            const out = await H.api('POST', '/push/test');
            P.busy = false;
            if (out.ok) H.toast(T('pu_test_ok')); else P.msg = T('pu_test_fail');
        } catch (e) { P.busy = false; if (!H.fail(e, true)) P.msg = e && e.code === 'NO_DEVICE' ? T('pu_test_none') : H.errText(e); }
        H.render();
    }

    // ---- los horarios: la misma cuenta que hace el servidor (endPersons.js) ----
    const toMin = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
    function inWindows(windows, day, min) {
        const prev = (day + 6) % 7;
        return windows.some((w) => {
            const a = toMin(w.from); const b = toMin(w.to); const today = (w.days >> day) & 1;
            if (a === b) return !!today;
            if (a < b) return !!today && min >= a && min < b;
            return (!!today && min >= a) || (!!((w.days >> prev) & 1) && min < b);
        });
    }
    const quietAt = (q, day, min) => !!q.windows.length && (q.mode === 'si') !== inWindows(q.windows, day, min);
    const hm = (v) => { const [h, m] = String(v || '00:00').split(':').map(Number); try { return new Date(2000, 0, 1, h, m).toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }); } catch { return v; } };
    const toHm = (n) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
    const dayName = (d, width) => { try { return new Date(2023, 0, 1 + d).toLocaleDateString(H.locale(), { weekday: width }).replace(/\.$/, ''); } catch { return String(d); } }; // 2023-01-01 fue domingo
    const WEEK = [1, 2, 3, 4, 5, 6, 0]; // se enseña de lunes a domingo
    function daysText(days) {
        if (days === 127) return '';
        if (days === 62) return T('pu_wk');
        if (days === 65) return T('pu_wkend');
        if (days === 126) return T('pu_ws');
        const names = WEEK.filter((d) => (days >> d) & 1).map((d) => dayName(d, 'short'));
        const out = names.join(', ');
        return out.charAt(0).toUpperCase() + out.slice(1);
    }
    const ownOf = (k) => (P.srv && P.srv.prefs.own && P.srv.prefs.own[k]) || null;
    const allowOn = () => P.srv.prefs.allow !== false;
    const topicName = (k) => T(`ac_n_${k}`);
    const effMode = (k) => { const cur = P.srv.prefs.types[k]; if (cur) return cur; const all = P.srv.prefs.mode; return k === 'urgent' ? 'none' : k === 'news' && all !== 'none' ? 'full' : all; };
    const passing = () => TYPES.filter((k) => { const o = ownOf(k); return !!(o && o.over && allowOn()); });
    const sounding = () => passing().filter((k) => effMode(k) !== 'none'); // los que de verdad suenan aunque el general calle
    // ¿Suena este tema en ese momento? La misma cuenta que hace el servidor (ep.quietForAt)
    function soundsAt(k, day, min) {
        const general = quietAt(P.srv.prefs.quiet, day, min); const o = ownOf(k);
        if (!o) return !general;
        const mine = quietAt(o, day, min);
        return o.over && allowOn() ? !mine : !mine && !general;
    }
    const lasts = (n) => (n < 60 ? `${n} min` : n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n / 60} h`);
    // Tramos del día en los que se cumple algo; el de la noche se junta en uno solo
    function runsOf(test) {
        const runs = [];
        for (let m = 0; m < 1440; m += 1) { if (!test(m)) continue; const last = runs[runs.length - 1]; if (last && last.b === m) last.b = m + 1; else runs.push({ a: m, b: m + 1 }); }
        if (runs.length > 1 && runs[0].a === 0 && runs[runs.length - 1].b === 1440) { const first = runs.shift(); runs[runs.length - 1].b += first.b; }
        return runs;
    }
    // Cuándo el horario de un tema sonaría en el silencio del general: hoy y, si hoy no, el primer día de la semana en que pase
    function clashOf(o) {
        const q = P.srv.prefs.quiet; const today = new Date().getDay();
        for (let k = 0; k < 7; k += 1) {
            const day = (today + k) % 7;
            const runs = runsOf((m) => quietAt(q, day, m) && !quietAt(o, day, m));
            if (runs.length) return { day, ahead: k, runs };
        }
        return null;
    }
    const runsText = (runs) => runs.slice(0, 3).map((r) => T('pu_range', { a: hm(toHm(r.a % 1440)), b: hm(toHm(r.b % 1440)) })).join(T('pu_and')) + (runs.length > 3 ? ` +${runs.length - 3}` : '');
    const rangeText = (w) => (w.from === w.to ? T('pu_allday') : T('pu_range', { a: hm(w.from), b: hm(w.to) }));
    // El horario propio de un tema en una línea
    function ownText(o) {
        if (!o.windows.length) return T('pu_any');
        const list = o.windows.slice(0, 2).map((w) => { const d = daysText(w.days); return `${rangeText(w)}${d ? ` (${d})` : ''}`; }).join(T('pu_and')) + (o.windows.length > 2 ? ` +${o.windows.length - 2}` : '');
        return o.mode === 'si' ? list : T('pu_own_no', { r: list });
    }
    // «Ahora sí te llegan, hasta las 2:00 p.m.»
    function statusNow(isQuiet) {
        const now = new Date(); const day = now.getDay(); const min = now.getHours() * 60 + now.getMinutes();
        const quiet = isQuiet(day, min);
        for (let k = 1; k <= 7 * 1440; k += 1) {
            const t = min + k; const d = (day + Math.floor(t / 1440)) % 7; const m = t % 1440;
            if (isQuiet(d, m) === quiet) continue;
            const ahead = Math.floor(t / 1440); const time = hm(toHm(m));
            let until;
            if (ahead === 1 && m === 0) until = T('pu_until_mid');
            else if (ahead === 0) until = T([1, 13].includes(Math.floor(m / 60)) ? 'pu_until_1' : 'pu_until', { t: time });
            else if (ahead === 1) until = T('pu_until_tom', { t: time });
            else until = T('pu_until_day', { d: dayName(d, 'short'), t: time });
            return { quiet, until };
        }
        return { quiet, until: T(quiet ? 'pu_never' : 'pu_always') };
    }

    // ---- dibujos ----
    const svg = (p, size) => `<svg width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
    const PATH = {
        sleep: '<path d="M20 14.5A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/>',
        food: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16 3c-2 1.500-2 7 0 8.500V21"/>',
        am: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M19 5l-1.500 1.500M6.500 17.500 5 19"/>',
        pm: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M19 5l-1.500 1.500M6.500 17.500 5 19"/>',
        day: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M19 5l-1.500 1.500M6.500 17.500 5 19"/>',
        other: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
        bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/>',
        lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 7.500-2"/>',
        grid: '<rect x="4" y="4" width="6" height="6" rx="1.500"/><rect x="14" y="4" width="6" height="6" rx="1.500"/><rect x="4" y="14" width="6" height="6" rx="1.500"/><rect x="14" y="14" width="6" height="6" rx="1.500"/>',
        list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.500M4 12h.500M4 18h.500"/>',
        plus: '<path d="M12 5v14M5 12h14"/>', go: '<path d="m9 6 6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
        pending: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>',
        appt: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
        shop: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
        space: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10M10 20v-5h4v5"/>',
        learn: '<path d="M3 9l9-4 9 4-9 4-9-4Z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>',
        offer: '<path d="M4 12V4h8l8 8-8 8-8-8Z"/><circle cx="8.500" cy="8.500" r="1.200"/>',
        news: '<path d="m12 4 2.300 4.800 5.200.7-3.800 3.600.9 5.200L12 15.800l-4.600 2.500.9-5.200-3.800-3.600 5.200-.7L12 4Z"/>',
        invoice: '<path d="M7 3h7l4 4v14H7V3Z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>',
        support: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.500"/><path d="m6 6 3.500 3.500M18 6l-3.500 3.500M6 18l3.500-3.500M18 18l-3.500-3.500"/>',
        calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
        notes: '<path d="M5 4h14v11l-5 5H5V4Z"/><path d="M14 20v-5h5M9 9h6M9 13h3"/>',
        training: '<circle cx="12" cy="9" r="5"/><path d="m9 13-2 8 5-3 5 3-2-8"/>',
        connect: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
        urgent: '<path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v4M12 17v.500"/>',
        chk: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
        security: '<path d="M12 3 5 6v5c0 5 3.500 8.500 7 10 3.500-1.500 7-5 7-10V6l-7-3Z"/>',
    };
    // El anillo del día de HOY: en color lo que sí suena, en gris el silencio. topic = '' es el general (por dentro, en ámbar, los temas que suenan aunque calle);
    // con un tema es SU anillo, y en ámbar lo que suena aunque el general calle
    function ring(topic) {
        const q = P.srv.prefs.quiet; const R = 80; const now = new Date(); const day = now.getDay(); const min = now.getHours() * 60 + now.getMinutes();
        const isQuiet = topic ? (d, m) => !soundsAt(topic, d, m) : (d, m) => quietAt(q, d, m);
        const kind = (m) => (isQuiet(day, m) ? 'off' : topic && quietAt(q, day, m) ? 'over' : 'on');
        const runs = [];
        for (let m = 0; m < 1440; m += 1) {
            const k = kind(m); const last = runs[runs.length - 1];
            if (last && last.k === k) last.b = m + 1; else runs.push({ k, a: m, b: m + 1 });
        }
        const arc = (r, a, b, cls) => { const C = 2 * Math.PI * r; const len = ((b - a) / 1440) * C; return `<circle class="${cls}" cx="110" cy="110" r="${r}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-(a / 1440) * C).toFixed(2)}" transform="rotate(-90 110 110)"/>`; };
        const pos = (m) => ({ x: 110 + R * Math.sin((m / 1440) * 2 * Math.PI), y: 110 - R * Math.cos((m / 1440) * 2 * Math.PI) });
        const arcs = runs.filter((r) => r.k !== 'off').map((r) => arc(R, r.a, r.b, r.k)).join('');
        const silent = runs.filter((r) => r.k === 'off').map((r) => ({ a: r.a, b: r.b }));
        if (silent.length > 1 && silent[0].a === 0 && silent[silent.length - 1].b === 1440) { const first = silent.shift(); silent[silent.length - 1].b += first.b; } // la noche es un solo arco
        const marks = silent.map((r) => {
            const len = r.b - r.a; if (len < 45 || len >= 1440) return '';
            const night = (r.a <= 180 && r.b > 180) || (r.a <= 1620 && r.b > 1620);
            const food = !night && r.a >= 720 && r.a < 960 && len <= 180;
            if (!night && !food) return '';
            const p = pos((r.a + r.b) / 2);
            return `<g class="mk" transform="translate(${(p.x - 7).toFixed(1)} ${(p.y - 7).toFixed(1)})">${svg(PATH[night ? 'sleep' : 'food'], 14)}</g>`;
        }).join('');
        const dot = pos(min); const st = statusNow(isQuiet); const title = T(st.quiet ? 'pu_silent' : topic ? 'pu_sounds' : 'pu_rings');
        let inner = ''; let extra = '';
        if (!topic) {
            const loud = sounding().map((k) => ({ k, o: ownOf(k) }));
            if (loud.length) inner = runsOf((m) => quietAt(q, day, m) && loud.some((x) => !quietAt(x.o, day, m))).map((r) => arc(63, r.a, r.b, 'amb')).join('');
            const nowLoud = st.quiet ? loud.filter((x) => !quietAt(x.o, day, min)) : [];
            const one = nowLoud.length === 1 ? topicName(nowLoud[0].k) : '';
            extra = !nowLoud.length ? '' : one ? (one.length <= 11 ? T('pu_rings_1', { n: one }) : T('pu_rings_one')) : T('pu_rings_n', { n: nowLoud.length });
        }
        const labels = [[110, 12, 'middle', 'pu_h0'], [205, 113, 'start', 'pu_h6'], [110, 217, 'middle', 'pu_h12'], [15, 113, 'end', 'pu_h18']].map(([x, y, a, k]) => `<text class="tk" x="${x}" y="${y}" text-anchor="${a}">${esc(T(k))}</text>`).join('');
        return `<svg class="mi-nt-ring${inner ? ' amb' : ''}" viewBox="-24 0 268 222" role="img" aria-label="${esc(`${title} ${st.until}${extra ? `; ${extra}` : ''}`)}"><circle class="off" cx="110" cy="110" r="${R}"/>${arcs}${inner}${marks}
            <circle class="dot" cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="8"/>
            <text class="c1" x="110" y="${extra ? 92 : 96}" text-anchor="middle">${esc(T('pu_now'))}</text><text class="c2" x="110" y="${extra ? 112 : 118}" text-anchor="middle">${esc(title)}</text><text class="c3" x="110" y="${extra ? 128 : 136}" text-anchor="middle">${esc(st.until)}</text>${extra ? `<text class="c4" x="110" y="145" text-anchor="middle">${esc(extra)}</text>` : ''}${labels}</svg>`;
    }
    // Cuántas horas suena el tema HOY, y cuántas de esas con el general en silencio
    function ringCount(topic) {
        const day = new Date().getDay(); let on = 0; let over = 0;
        for (let m = 0; m < 1440; m += 1) if (soundsAt(topic, day, m)) { on += 1; if (quietAt(P.srv.prefs.quiet, day, m)) over += 1; }
        return `<p class="mi-nt-kpi">${on ? `${esc(T('pu_kpi'))} <b>${esc(lasts(on))}</b>` : esc(T('pu_kpi_none'))}${over ? ` · <em>${esc(T('pu_kpi_over', { t: lasts(over) }))}</em>` : ''}</p>`;
    }

    // ---- la pantalla ----
    const seg = (act, current, options, extra) => `<div class="mi-nt-seg${extra ? ` ${extra}` : ''}" role="group">${options.map(([v, label]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${current === v}">${esc(label)}</button>`).join('')}</div>`;
    const bubble = (text) => `<div class="mi-nt-lock"><i aria-hidden="true">${svg(PATH.bell, 16)}</i><span><b>${esc(T('pu_app'))} <small>${esc(T('pu_ago'))}</small></b>${esc(text)}</span></div>`;
    function schedule() {
        const q = P.srv.prefs.quiet;
        const rows = winRows(q, '');
        const n = passing().length;
        const note = !q.windows.length ? (q.mode === 'si' ? 'pu_note_none_si' : 'pu_note_none') : n ? 'pu_note_pass' : q.mode === 'si' ? 'pu_note_si' : 'pu_note_no';
        const allow = allowOn();
        const lock = q.windows.length ? `<label class="mi-nt-allow"><i aria-hidden="true">${svg(allow ? PATH.unlock : PATH.lock)}</i><span><b>${esc(T('pu_allow'))}</b><small>${esc(n === 1 ? T('pu_allow_1') : n ? T('pu_allow_n', { n }) : T(allow ? 'pu_allow_0' : 'pu_allow_off'))}</small></span><input type="checkbox" data-pu="allow" ${allow ? 'checked' : ''}></label>` : '';
        return `${ring('')}${seg('pu-seg', q.mode, [['si', T('pu_when_si')], ['no', T('pu_when_no')]])}
            ${rows ? `<div class="mi-nt-rows">${rows}</div>` : ''}
            ${q.windows.length >= 8 ? `<p class="mi-nt-note">${esc(T('pu_max'))}</p>` : `<button type="button" class="mi-btn mi-nt-add" data-act="pu-win-add">${svg(PATH.plus, 16)} ${esc(T(q.mode === 'si' ? 'pu_add_si' : 'pu_add_no'))}</button>`}
            ${lock}<p class="mi-nt-note">${esc(T(note))}</p>`;
    }
    // Los renglones de un horario (el general: k = ''; el de un tema: su clave)
    function winRows(q, k) {
        return q.windows.map((w, i) => {
            const days = daysText(w.days);
            return `<button type="button" class="mi-nt-row" data-act="pu-win" data-i="${i}"${k ? ` data-k="${k}"` : ''}><i aria-hidden="true">${svg(PATH[w.tag] || PATH.other)}</i><span><b>${esc(T(`pu_tag_${PATH[w.tag] ? w.tag : 'other'}`))}</b><small>${esc(rangeText(w))}</small>${days ? `<small>${esc(days)}</small>` : ''}</span><em aria-hidden="true">${svg(PATH.go, 16)}</em></button>`;
        }).join('');
    }
    function hereCard() {
        let inner;
        if (P.loading && !P.loaded) inner = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        else if (P.error) inner = `<p class="mi-empty">${esc(T('e_ERROR'))}</p><button type="button" class="mi-btn block" data-act="pu-retry">${esc(T('pu_retry'))}</button>`;
        else if (P.sup !== 'ok') inner = `<p class="mi-muted" style="margin:0">${esc(T(P.sup === 'ios-install' ? 'pu_ios_install' : P.sup === 'ios-old' ? 'pu_ios_old' : 'pu_unsupported'))}</p>`;
        else if (P.perm === 'denied') inner = `<p class="mi-muted" style="margin:0">${esc(T('pu_denied'))}</p>`;
        else {
            const on = isOn();
            inner = `<label class="mi-switch"><span><strong>${esc(T('pu_toggle'))}</strong></span><input type="checkbox" data-pu="toggle" ${on ? 'checked' : ''} ${P.busy ? 'disabled' : ''}></label>
                ${on ? '' : `<p class="mi-muted" style="margin:0">${esc(T(hasAny() ? 'pu_other' : 'pu_off_h'))}</p>`}`;
        }
        const times = P.loaded && !P.error && P.srv && hasAny() ? schedule() : '';
        return `<section class="mi-card mi-nt">${inner}${P.msg ? `<p class="mi-err" role="alert">${esc(P.msg)}</p>` : ''}${times}</section>`;
    }
    function screenCard() {
        const mode = P.srv.prefs.mode;
        return `<section class="mi-card mi-nt"><h2>${esc(T('pu_screen_h'))}</h2>
            ${mode === 'none' ? `<p class="mi-nt-note">${esc(T('pu_prev_none'))}</p>` : bubble(T(mode === 'full' ? 'pu_prev_full' : 'pu_prev_one'))}
            ${seg('pu-mode', mode, MODES.map((m) => [m, T(`pu_${m}`)]))}
            ${mode === MODE_RECOMMENDED ? '' : `<p class="mi-nt-note">${esc(T('pu_rec_t'))}</p>`}
            ${isOn() ? `<button type="button" class="mi-nt-link" data-act="pu-test" ${P.busy ? 'disabled' : ''}>${esc(T('pu_test'))}</button>${mode === 'none' ? `<p class="mi-nt-note">${esc(T('pu_test_h'))}</p>` : ''}` : ''}</section>`;
    }
    // Los temas: con avisos en algún teléfono, todos; sin ellos, los que se pueden ver o no en la campana
    const topics = () => (P.srv && hasAny() ? TYPES : TYPES.filter((k) => H.bellCats().includes(k)));
    const VIEW_KEY = 'mi.puView';
    function isList() {
        if (P.list === null) { try { P.list = localStorage.getItem(VIEW_KEY) === 'list'; } catch { P.list = false; } }
        return P.list;
    }
    function flipView() { P.list = !isList(); try { localStorage.setItem(VIEW_KEY, P.list ? 'list' : 'grid'); } catch { /* sin memoria del teléfono: dura mientras esté abierta */ } H.render(); }
    // Cómo está cada tema: apagado, o con horario propio ('own') o que suena en el silencio ('over')
    function stateOf(k, phone) {
        const off = phone ? effMode(k) === 'none' : bellOff(k);
        const o = phone ? ownOf(k) : null;
        return { off, o, over: !!(o && o.over && allowOn()) };
    }
    function topicGrid(phone) {
        const seen = new Set();
        const cells = topics().map((k) => {
            const st = stateOf(k, phone);
            const mark = st.off ? 'off' : st.over ? 'over' : st.o ? 'own' : '';
            if (mark) seen.add(mark);
            const short = ['appt', 'notes', 'urgent'].includes(k) ? T(`pu_s_${k}`) : T(`ac_n_${k}`);
            return `<button type="button" class="mi-nt-cell${st.off ? ' off' : ''}" data-act="pu-type" data-k="${k}" aria-label="${esc(`${T(`ac_n_${k}`)}${mark ? `, ${T(`pu_leg_${mark}`)}` : ''}`)}"><i aria-hidden="true">${svg(PATH[k] || PATH.bell, 22)}${mark && mark !== 'off' ? `<u class="${mark}">${svg(PATH.chk, 11)}</u>` : ''}</i><span>${esc(short)}</span></button>`;
        }).join('');
        const sec = phone ? `<div class="mi-nt-cell fixed"><i aria-hidden="true">${svg(PATH.security, 22)}</i><span>${esc(T('pu_sec'))}</span></div>` : '';
        const key = ['own', 'over', 'off'].filter((m) => seen.has(m)).map((m) => `<span><u class="${m}"></u>${esc(T(`pu_leg_${m}`))}</span>`).join('');
        return `<div class="mi-nt-grid">${cells}${sec}</div>${key ? `<p class="mi-nt-key">${key}</p>` : ''}`;
    }
    function topicList(phone) {
        const rows = topics().map((k) => {
            const st = stateOf(k, phone);
            return `<button type="button" class="mi-nt-row${st.off ? ' off' : ''}" data-act="pu-type" data-k="${k}"><i aria-hidden="true">${svg(PATH[k] || PATH.bell)}</i><span><b>${esc(T(`ac_n_${k}`))}</b>${st.o ? `<small${st.over ? ' class="over"' : ''}>${esc(ownText(st.o))}</small>` : ''}${bellOff(k) ? `<small>${esc(T('pu_bell_off'))}</small>` : ''}</span>${phone ? `<small class="val">${esc(levelText(k))}</small>` : ''}<em aria-hidden="true">${svg(PATH.go, 16)}</em></button>`;
        }).join('');
        const sec = phone ? `<div class="mi-nt-row fixed"><i aria-hidden="true">${svg(PATH.security)}</i><span><b>${esc(T('pu_sec'))}</b></span><small class="val">${esc(T('pu_sec_v'))}</small><em></em></div>` : '';
        return `<div class="mi-nt-rows">${rows}${sec}</div>`;
    }
    function whatCard() {
        const phone = !!(P.srv && hasAny()); const list = isList(); const to = T(list ? 'pu_as_grid' : 'pu_as_list');
        return `<section class="mi-card mi-nt"><div class="mi-nt-qh"><h2>${esc(T('pu_what_h'))}</h2><button type="button" class="mi-nt-swi" data-act="pu-view" aria-label="${esc(to)}" title="${esc(to)}">${svg(list ? PATH.grid : PATH.list, 20)}</button></div>${list ? topicList(phone) : topicGrid(phone)}</section>`;
    }
    const bellOff = (k) => H.bellCats().includes(k) && !!S.prefs && S.prefs[k] === false;
    function levelText(k) {
        const cur = P.srv.prefs.types[k];
        if (cur) return T(`pu_${cur}`);
        if (k === 'urgent') return T('pu_off_v');
        if (k === 'chk') return T('pu_factory');
        if (k === 'news') return T(P.srv.prefs.mode === 'none' ? 'pu_none' : 'pu_full');
        return T(`pu_${P.srv.prefs.mode}`);
    }
    // ---- las hojas de abajo ----
    const sheetBox = (title, inner, id) => `<div class="mi-modal-bg mi-nt-bg"><div class="mi-modal mi-nt-sheet" data-id="${esc(id || '')}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="mi-nt-shh"><h2>${esc(title)}</h2><button type="button" class="mi-nt-x" data-act="pu-close" aria-label="${esc(T('pu_close'))}">${svg(PATH.x)}</button></div>${inner}</div></div>`;
    function winSheet() {
        const d = P.sheet; const q = d.key ? ownOf(d.key) : P.srv.prefs.quiet; if (!q) return ''; const si = q.mode === 'si';
        const tags = si ? ['am', 'pm', ...(d.tag === 'day' ? ['day'] : []), 'other'] : ['sleep', 'food', 'other'];
        const time = (k, v) => `<label><span>${esc(T(k === 'w-from' ? 'pu_from' : 'pu_to'))}</span><input type="time" data-pu="${k}" value="${esc(v)}"></label>`;
        return sheetBox(d.key ? T('pu_win_of', { n: topicName(d.key) }) : T(d.i >= 0 ? 'pu_edit' : si ? 'pu_new_si' : 'pu_new_no'), `<div class="mi-nt-times">${time('w-from', d.from)}${time('w-to', d.to)}</div>
            <div class="mi-nt-chips" role="group">${tags.map((t) => `<button type="button" data-act="pu-win-tag" data-v="${t}" aria-pressed="${d.tag === t}">${svg(PATH[t], 14)} ${esc(T(`pu_tag_${t}`))}</button>`).join('')}</div>
            <p class="mi-nt-lbl">${esc(T('pu_days'))}</p>
            <div class="mi-nt-days" role="group" aria-label="${esc(T('pu_days'))}">${WEEK.map((n) => `<button type="button" data-act="pu-day" data-v="${n}" aria-pressed="${!!((d.days >> n) & 1)}" aria-label="${esc(dayName(n, 'long'))}">${esc(dayName(n, 'narrow').toUpperCase())}</button>`).join('')}</div>
            <p class="mi-err mi-nt-err" role="alert" hidden></p>
            <button type="button" class="mi-btn mi-nt-save" data-act="pu-win-save">${esc(T('pu_save'))}</button>
            ${d.i >= 0 ? `<button type="button" class="mi-nt-link danger" data-act="pu-win-del">${esc(T('pu_remove'))}</button>` : ''}`);
    }
    function typeSheet() {
        const k = P.sheet.key; const phone = !!(P.srv && hasAny());
        let inner = `<p class="mi-nt-note start">${esc(T(`ac_n_${k}_h`))}</p>`;
        if (phone && effMode(k) !== 'none') inner += ring(k) + ringCount(k) + topicTimes(k);
        if (phone) {
            const cur = P.srv.prefs.types[k] || '';
            const special = k === 'news' || k === 'urgent' || k === 'chk';
            const eff = cur || (k === 'urgent' ? 'none' : k === 'news' && P.srv.prefs.mode !== 'none' ? 'full' : P.srv.prefs.mode);
            const full = k === 'urgent' ? T('pu_prev_urgent') : T('pu_prev_full_t', { n: T(`ac_n_${k}`) });
            inner += `<p class="mi-nt-lbl">${esc(T('pu_on_screen'))}</p>${seg('pu-type-mode', cur, [['', T(special ? 'pu_factory' : 'pu_general')], ...MODES.map((m) => [m, T(`pu_${m}`)])], 'four')}
                ${!cur && special ? `<p class="mi-nt-note">${esc(T(`pu_fac_${k}`))}</p>` : ''}
                ${!cur && k === 'chk' ? '' : eff === 'none' ? `<p class="mi-nt-note">${esc(T('pu_prev_none'))}</p>` : bubble(eff === 'full' ? full : T('pu_prev_one'))}`;
        }
        if (H.bellCats().includes(k)) {
            inner += S.prefs ? `<label class="mi-switch"><span><strong>${esc(T('pu_bell'))}</strong></span><input type="checkbox" data-pu="bell" data-type="${k}" ${S.prefs[k] === false ? '' : 'checked'}></label>`
                : S.prefs === false ? `<p class="mi-empty">${esc(T('e_ERROR'))}</p><button type="button" class="mi-btn block" data-act="pu-bell-retry">${esc(T('pu_retry'))}</button>`
                    : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        }
        return sheetBox(T(`ac_n_${k}`), inner, `type-${k}`);
    }
    // «¿En qué horario te avisa?»: el general, siempre o uno propio; si suena en el silencio del general, ella decide
    function topicTimes(k) {
        const o = ownOf(k); const which = !o ? 'gen' : !o.windows.length ? 'any' : 'own';
        const q = P.srv.prefs.quiet;
        let out = `<p class="mi-nt-lbl">${esc(T('pu_when_topic'))}</p>${seg('pu-own', which, [['gen', T('pu_o_gen')], ['any', T('pu_o_any')], ['own', T('pu_o_own')]])}`;
        if (!o) return `${out}<p class="mi-nt-note">${esc(T('pu_gen_note'))}</p>`;
        if (which === 'own') {
            out += `${seg('pu-own-seg', o.mode, [['si', T('pu_when_si')], ['no', T('pu_when_no')]])}<div class="mi-nt-rows">${winRows(o, k)}</div>
                ${o.windows.length >= 8 ? `<p class="mi-nt-note">${esc(T('pu_max'))}</p>` : `<button type="button" class="mi-nt-link" data-act="pu-win-add" data-k="${k}">${esc(T('pu_add_other'))}</button>`}`;
        }
        const clash = q.windows.length ? clashOf(o) : null;
        if (!clash) return out;
        const over = o.over && allowOn(); const ranges = runsText(clash.runs);
        const when = clash.ahead === 0 ? T('pu_in_quiet', { r: ranges }) : T('pu_in_quiet_day', { d: dayName(clash.day, 'long'), r: ranges });
        return `${out}<div class="mi-nt-ask"><b>${esc(when)}</b>${seg('pu-over', over ? '1' : '0', [['1', T('pu_yes_ring')], ['0', T('pu_keep_gen')]])}</div>`;
    }
    // Las preguntas: al apagar el permiso, tema por tema; o al dejar pasar un tema con el permiso apagado
    function askSheet() {
        const d = P.sheet; const off = d.kind === 'ask-off'; const k = off ? d.queue[d.at] : d.key; const o = ownOf(k); const n = topicName(k);
        let title; let body; let step = '';
        if (off) {
            const clash = o && P.srv.prefs.quiet.windows.length ? clashOf(o) : null;
            title = T('pu_ask_t', { n }); body = clash ? T('pu_ask_b', { n, r: runsText(clash.runs) }).replace(/\.\.$/, '.') : T('pu_ask_b0', { n }); // «p.m.» ya trae su punto
            if (d.queue.length > 1) step = T('pu_ask_step', { i: d.at + 1, t: d.queue.length });
        } else { title = T('pu_let_t', { n }); body = T('pu_let_b', { n }); }
        return `<div class="mi-modal-bg mi-nt-bg center"><div class="mi-modal mi-nt-dlg" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><i aria-hidden="true">${svg(off ? PATH.lock : PATH.unlock, 24)}</i>
            ${step ? `<small>${esc(step)}</small>` : ''}<h2>${esc(title)}</h2><p>${esc(body)}</p>
            <button type="button" class="mi-btn mi-nt-save" data-act="pu-ask-yes">${esc(T(off ? 'pu_ask_yes' : 'pu_let_yes'))}</button><button type="button" class="mi-nt-link" data-act="pu-ask-no">${esc(T(off ? 'pu_ask_no' : 'pu_let_no'))}</button></div></div>`;
    }
    const sheetView = () => (!P.sheet || !P.srv ? '' : P.sheet.kind === 'win' ? winSheet() : P.sheet.kind === 'type' ? typeSheet() : askSheet());
    // La hoja de un tema no salta al inicio cuando se vuelve a dibujar
    function keepScroll() {
        const sheet = () => document.querySelector('.mi-nt-sheet[data-id]');
        const old = sheet(); if (old && old.dataset.id) P.scroll[old.dataset.id] = old.scrollTop;
        queueMicrotask(() => { const el = sheet(); if (el && el.dataset.id && P.scroll[el.dataset.id]) el.scrollTop = P.scroll[el.dataset.id]; });
    }

    // Lo que enseña Cuenta › Notificaciones: todo en una sola página
    function view() {
        const ready = P.loaded || P.error;
        let out = hereCard();
        if (P.loaded && !P.error && P.srv && hasAny()) out += screenCard();
        if (ready) out += whatCard();
        return out + sheetView();
    }

    // Un horario nuevo: propone el que falta
    function draftNew(key) {
        const q = key ? ownOf(key) : P.srv.prefs.quiet; const has = (t) => q.windows.some((w) => w.tag === t);
        const tag = q.mode === 'si' ? (!has('am') ? 'am' : !has('pm') ? 'pm' : 'other') : (!has('sleep') ? 'sleep' : !has('food') ? 'food' : 'other');
        return { kind: 'win', key: key || '', i: -1, tag, days: 127, touched: false, from: PRESET[tag][0], to: PRESET[tag][1] };
    }
    const sheetEl = () => document.querySelector('.mi-nt-sheet');
    function press(el) { el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); }
    // De la hoja de un horario de tema (o de su pregunta) se regresa a la hoja del tema
    function closeSheet() { const d = P.sheet; P.sheet = d && (d.kind === 'win' || d.kind === 'ask-over') && d.key ? { kind: 'type', key: d.key } : null; H.render(); }
    // Las respuestas al apagar el permiso: se guarda cada una; si todos aceptan, el permiso queda apagado
    async function answer(yes) {
        const d = P.sheet; if (!d) return;
        if (d.kind === 'ask-over') {
            P.sheet = { kind: 'type', key: d.key };
            if (yes) { await save({ allow: true, own: { [d.key]: { over: true } } }); } else H.render();
            return;
        }
        if (d.kind !== 'ask-off') return;
        const k = d.queue[d.at]; const last = d.at === d.queue.length - 1; const kept = d.kept + (yes ? 0 : 1);
        const next = last ? null : { ...d, at: d.at + 1, kept };
        const note = kept === 1 ? T('pu_kept_1') : T('pu_kept_n', { n: kept });
        P.sheet = next;
        if (!yes) { H.render(); if (last) H.toast(note); return; }
        const ok = await save(last && !kept ? { allow: false } : { own: { [k]: { over: false } } });
        if (!ok) { P.sheet = d; H.render(); } else if (last && kept) H.toast(note);
    }
    async function saveWindow() {
        const d = P.sheet; const box = sheetEl(); if (!d || !box) return;
        const from = box.querySelector('[data-pu="w-from"]').value; const to = box.querySelector('[data-pu="w-to"]').value;
        const bad = !HM.test(from) || !HM.test(to) ? 'e_TIME' : from === to && from !== '00:00' ? 'pu_e_same' : !d.days ? 'pu_e_days' : '';
        const err = box.querySelector('.mi-nt-err');
        if (bad) { err.textContent = T(bad); err.hidden = false; return; }
        const windows = (d.key ? ownOf(d.key) : P.srv.prefs.quiet).windows.slice();
        const w = { from, to, days: d.days, tag: d.tag };
        if (d.i >= 0) windows[d.i] = w; else windows.push(w);
        Object.assign(d, { from, to }); // si el servidor no lo acepta, la hoja sigue con lo que se escribió
        const keep = P.sheet; P.sheet = d.key ? { kind: 'type', key: d.key } : null;
        if (!(await save(d.key ? { own: { [d.key]: { windows } } } : { quiet: { windows } }))) { P.sheet = keep; H.render(); }
    }
    async function click(act, el) {
        const v = el.dataset.v;
        switch (act) {
            case 'pu-retry': enter(); H.render(); break;
            case 'pu-bell-retry': H.loadBell(); break;
            case 'pu-mode': await save({ mode: v }); break;
            case 'pu-test': await sendTest(); break;
            case 'pu-seg': if (P.srv.prefs.quiet.mode !== v) await save({ quiet: { mode: v } }, P.srv.prefs.quiet.windows.length ? 'pu_flipped' : 'pu_saved'); break;
            case 'pu-win-add': P.msg = ''; P.sheet = draftNew(el.dataset.k || ''); H.render(); break;
            case 'pu-win': {
                const key = el.dataset.k || ''; const q = key ? ownOf(key) : P.srv.prefs.quiet; const w = q && q.windows[Number(el.dataset.i)]; if (!w) break;
                P.msg = ''; P.sheet = { kind: 'win', key, i: Number(el.dataset.i), from: w.from, to: w.to, days: w.days, tag: w.tag, touched: true }; H.render(); break;
            }
            case 'pu-own': {
                if (!P.sheet) break; const k = P.sheet.key; const o = ownOf(k);
                if (v === 'gen') { if (o) await save({ own: { [k]: null } }); }
                else if (v === 'any') { if (!o || o.windows.length) await save({ own: { [k]: { mode: 'no', windows: [] } } }); }
                else if (!o || !o.windows.length) await save({ own: { [k]: { mode: 'si' } } });
                break;
            }
            case 'pu-own-seg': { if (!P.sheet) break; const k = P.sheet.key; const o = ownOf(k); if (o && o.mode !== v) await save({ own: { [k]: { mode: v } } }, 'pu_flipped'); break; }
            case 'pu-over': {
                if (!P.sheet) break; const k = P.sheet.key; const o = ownOf(k); if (!o) break;
                const over = o.over && allowOn();
                if (v === '0') { if (over) await save({ own: { [k]: { over: false } } }); break; }
                if (over) break;
                if (!allowOn()) { P.sheet = { kind: 'ask-over', key: k }; H.render(); break; }
                await save({ own: { [k]: { over: true } } }); break;
            }
            case 'pu-ask-yes': await answer(true); break;
            case 'pu-ask-no': await answer(false); break;
            case 'pu-win-tag': { // los botones de la hoja cambian en su lugar: no se vuelve a dibujar (el selector de horas del iPhone se cerraba)
                const d = P.sheet; if (!d) break; d.tag = v; press(el);
                if (!d.touched && PRESET[v]) { [d.from, d.to] = PRESET[v]; const box = sheetEl(); box.querySelector('[data-pu="w-from"]').value = d.from; box.querySelector('[data-pu="w-to"]').value = d.to; }
                break;
            }
            case 'pu-day': { const d = P.sheet; if (!d) break; d.days ^= 1 << Number(v); el.setAttribute('aria-pressed', String(!!((d.days >> Number(v)) & 1))); const err = sheetEl().querySelector('.mi-nt-err'); err.hidden = true; break; }
            case 'pu-win-save': await saveWindow(); break;
            case 'pu-win-del': {
                const d = P.sheet; if (!d || d.i < 0) break;
                const windows = (d.key ? ownOf(d.key) : P.srv.prefs.quiet).windows.filter((w, i) => i !== d.i);
                P.sheet = d.key ? { kind: 'type', key: d.key } : null;
                if (!(await save(d.key ? { own: { [d.key]: { windows } } } : { quiet: { windows } }))) { P.sheet = d; H.render(); }
                break;
            }
            case 'pu-close': closeSheet(); break;
            case 'pu-view': flipView(); break;
            case 'pu-type': delete P.scroll[`type-${el.dataset.k}`]; P.sheet = { kind: 'type', key: el.dataset.k }; H.render(); break;
            case 'pu-type-mode': if (P.sheet) await save({ types: { [P.sheet.key]: v || null } }); break;
            default: break;
        }
    }
    function change(event) {
        const t = event.target; const k = t && t.dataset ? t.dataset.pu : '';
        if (!k) return false;
        if (k === 'toggle') { if (t.checked) enable(); else disable(); return true; }
        if (k === 'bell') { H.saveBell(t.dataset.type, t.checked); return true; }
        if (k === 'allow') { // al apagarlo, se pregunta tema por tema a los que hoy pasan sobre el horario
            if (t.checked) { save({ allow: true }); return true; }
            const queue = passing();
            if (!queue.length) save({ allow: false }); else { P.sheet = { kind: 'ask-off', queue, at: 0, kept: 0 }; H.render(); }
            return true;
        }
        if (k === 'w-from' || k === 'w-to') { if (P.sheet && HM.test(t.value)) { P.sheet[k === 'w-from' ? 'from' : 'to'] = t.value; P.sheet.touched = true; const err = sheetEl().querySelector('.mi-nt-err'); err.hidden = true; } return true; }
        return false;
    }
    // La hoja se cierra al tocar afuera o con Escape
    document.addEventListener('click', (e) => { if (P.sheet && e.target && e.target.classList && e.target.classList.contains('mi-nt-bg')) closeSheet(); });
    document.addEventListener('keydown', (e) => { if (P.sheet && e.key === 'Escape' && S.view === 'me-notif') closeSheet(); });
    return { view, enter, afterMe, reset, click, change, gate };
};
})();
