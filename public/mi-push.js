// «Notificaciones del teléfono» de la app móvil del cliente final (Daniel, 2026-12-14: «como las de tu pantalla de bloqueo: llegan aunque la app esté cerrada, y tú decides cuánto se ve… completa, solo un aviso o nada en la pantalla,
// para todo y por cada tipo; horario sin avisos; Seguridad siempre completa y fija; enviarme una prueba»).
//   · Cuenta › Notificaciones › arriba: «En este teléfono» (permiso del teléfono + interruptor «Recibir avisos aquí»), «Cuánto se ve en la pantalla» (Completa / Solo un aviso / Nada) con «Enviarme una prueba»,
//     «Por cada tipo de aviso» (cada uno puede verse distinto; Seguridad siempre completa y fija) y «Horario sin avisos». Debajo queda lo de siempre: qué avisos quiere ver en la campana.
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
        pu_level_h: 'Cuánto se ve en la pantalla', pu_level_hint: 'Elige qué ves en la pantalla de bloqueo cuando llega un aviso.',
        pu_full: 'Completa', pu_full_h: 'Qué pasó y de qué negocio. Nunca montos.', pu_one: 'Solo un aviso', pu_one_h: '«Tienes un aviso nuevo». Los detalles, ya dentro de la app.', pu_none: 'Nada en la pantalla', pu_none_h: 'Solo el número de la campana, dentro de la app.',
        pu_rec: 'recomendado', pu_test: 'Enviarme una prueba', pu_test_h: 'Con «Nada en la pantalla» la prueba sale como «Solo un aviso».',
        pu_test_ok: 'Listo: revisa la pantalla de tu teléfono.', pu_test_fail: 'No se pudo mandar la prueba. Revisa que los avisos estén permitidos para esta app en los ajustes del teléfono.', pu_test_none: 'Primero enciende los avisos en este teléfono.',
        pu_types_h: 'Por cada tipo de aviso', pu_types_hint: 'Cada uno puede verse distinto.', pu_same: 'Igual que arriba', pu_same_news: 'De fábrica: completo', pu_same_urgent: 'De fábrica: apagado', pu_same_chk: 'De fábrica',
        ac_n_chk: 'Checador', ac_n_chk_h: 'Lo que te falta (poner o marcar tu jornada) te llega como tus demás avisos. Los de olvido («¿Sigues trabajando?», «¿Ya checaste hoy?», descanso y extra) solo llegan si aquí escoges un nivel y los prendes en Mi jornada. Sin nombres ni dinero.',
        ac_n_urgent: 'Lo urgente', ac_n_urgent_h: 'Un resumen en la mañana y un aviso cuando algo urgente va a empezar. Sin nombres ni montos. De fábrica está apagado.', pu_sec: 'Seguridad de tu cuenta', pu_sec_h: 'PIN, otros aparatos, bloqueos', pu_sec_v: 'Completa · fija',
        pu_quiet_h: 'Horario sin avisos', pu_quiet_on: 'Juntar los avisos de noche', pu_quiet_hint: 'De {from} a {to} no suena nada; lo que llegue sale al terminar. Seguridad siempre sale.', pu_from: 'De', pu_to: 'A',
        pu_saved: 'Listo, guardado', pu_on_done: 'Listo: ya recibirás avisos en este teléfono.', pu_off_done: 'Apagados en este teléfono.', pu_retry: 'Reintentar', pu_busy: 'Un momento…',
        pu_e_denied: 'No diste el permiso. Si cambias de opinión, enciende «Recibir avisos aquí» otra vez.', pu_e_fail: 'No se pudieron encender los avisos en este teléfono. Intenta de nuevo.',
        e_MODE: 'Elige una de las tres opciones.', e_TYPE: 'Ese tipo de aviso no existe.', e_QUIET: 'Revisa el horario.', e_TIME: 'Escribe una hora válida.', e_NOTHING: 'No hay nada que guardar.',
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
        pu_level_h: 'How much shows on the screen', pu_level_hint: 'Choose what you see on the lock screen when a notice arrives.',
        pu_full: 'Full', pu_full_h: 'What happened and which business. Never amounts.', pu_one: 'Just a heads-up', pu_one_h: '“You have a new notice”. Details only inside the app.', pu_none: 'Nothing on the screen', pu_none_h: 'Only the bell number, inside the app.',
        pu_rec: 'recommended', pu_test: 'Send me a test', pu_test_h: 'With “Nothing on the screen” the test goes out as “Just a heads-up”.',
        pu_test_ok: 'Done: check your phone screen.', pu_test_fail: 'The test could not be sent. Check that notifications are allowed for this app in your phone settings.', pu_test_none: 'First turn on notifications on this phone.',
        pu_types_h: 'For each type of notice', pu_types_hint: 'Each one can look different.', pu_same: 'Same as above', pu_same_news: 'Default: full', pu_same_urgent: 'Default: off', pu_same_chk: 'Default',
        ac_n_chk: 'Time clock', ac_n_chk_h: 'What is pending (setting or marking your schedule) reaches you like your other notices. Forgot-to-clock reminders (“Are you still working?”, “Did you clock in today?”, break and overtime) only arrive if you pick a level here and turn them on in My schedule. No names or money.',
        ac_n_urgent: 'What is urgent', ac_n_urgent_h: 'A morning summary and an alert when something urgent is about to start. No names or amounts. It is off by default.', pu_sec: 'Account security', pu_sec_h: 'PIN, other devices, lockouts', pu_sec_v: 'Full · fixed',
        pu_quiet_h: 'Quiet hours', pu_quiet_on: 'Hold notices at night', pu_quiet_hint: 'From {from} to {to} nothing sounds; what arrives comes out when it ends. Security always comes out.', pu_from: 'From', pu_to: 'To',
        pu_saved: 'Done, saved', pu_on_done: 'Done: you will now get notifications on this phone.', pu_off_done: 'Turned off on this phone.', pu_retry: 'Try again', pu_busy: 'One moment…',
        pu_e_denied: 'Permission was not given. If you change your mind, turn on “Get notifications here” again.', pu_e_fail: 'Notifications could not be turned on for this phone. Try again.',
        e_MODE: 'Choose one of the three options.', e_TYPE: 'That type of notice does not exist.', e_QUIET: 'Check the hours.', e_TIME: 'Enter a valid time.', e_NOTHING: 'There is nothing to save.',
        e_PUSH_SUBSCRIPTION_INVALID: 'Your phone did not send a valid notification address. Try again.', e_PUSH_ENDPOINT_INVALID: 'This browser does not use an allowed notification service.', e_NO_DEVICE: 'First turn on notifications on this phone.',
    },
};
const MODES = ['full', 'one', 'none'];
const TYPES = ['pending', 'appt', 'shop', 'space', 'learn', 'offer', 'news', 'invoice', 'support', 'calendar', 'notes', 'training', 'connect', 'urgent', 'chk']; // «news» (Novedades) sale completa de fábrica: es lo mismo para todos, sin datos de la persona
const MODE_RECOMMENDED = 'one';
const SW_URL = '/mi-sw.js'; const SW_SCOPE = '/mi/';

window.MiPush = function MiPush(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ loaded: false, loading: false, error: false, sup: 'ok', perm: '', local: false, srv: null, busy: false, msg: '', synced: false, nudgeTried: false });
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
    function enter() { P.loaded = false; P.error = false; P.msg = ''; refresh(); }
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
    // keep = el campo que se tocó (horas, menú de «cada tipo de aviso») ya muestra lo guardado: NO se vuelve a dibujar la pantalla.
    // Si se dibujara, el selector del iPhone se cerraba a la mitad y la barra de abajo se quedaba flotando a media pantalla (Daniel, 2026-12-18).
    // Si el servidor no lo acepta, sí se dibuja: el campo regresa a lo que estaba guardado.
    async function save(patch, keep) {
        const before = P.srv; let ok = false;
        try { P.srv = await H.api('PUT', '/push/prefs', patch); P.msg = ''; ok = true; H.toast(T('pu_saved')); }
        catch (e) { P.srv = before; if (!H.fail(e, true)) { P.msg = H.errText(e); } }
        if (ok && keep) { quietHintFill(); return; }
        H.render();
    }
    // Las horas del selector del iPhone avisan en cada giro de la rueda: se espera a que se detenga y se guarda una sola vez
    let quietTimer = 0; let quietPatch = {};
    function quietLater(key, value) {
        quietPatch[key] = value; clearTimeout(quietTimer);
        quietTimer = setTimeout(() => { const q = quietPatch; quietPatch = {}; save({ quiet: q }, true); }, 700);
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

    // ---- lo que se ve ----
    const hm = (v) => { const [h, m] = String(v || '00:00').split(':').map(Number); try { return new Date(2000, 0, 1, h, m).toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }); } catch { return v; } };
    const radio = (act, value, title, hint, on, rec) => `<button type="button" class="mi-pu-opt${on ? ' on' : ''}" role="radio" aria-checked="${on ? 'true' : 'false'}" data-act="${act}" data-v="${value}"><i class="mi-pu-rd" aria-hidden="true"></i><span><b>${esc(title)}${rec ? ` <em>${esc(T('pu_rec'))}</em>` : ''}</b><small>${esc(hint)}</small></span></button>`;
    function hereCard() {
        let inner;
        if (P.loading && !P.loaded) inner = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        else if (P.error) inner = `<p class="mi-empty">${esc(T('e_ERROR'))}</p><button type="button" class="mi-btn block" data-act="pu-retry">${esc(T('pu_retry'))}</button>`;
        else if (P.sup !== 'ok') inner = `<p class="mi-muted" style="margin:0">${esc(T(P.sup === 'ios-install' ? 'pu_ios_install' : P.sup === 'ios-old' ? 'pu_ios_old' : 'pu_unsupported'))}</p>`;
        else if (P.perm === 'denied') inner = `<p class="mi-muted" style="margin:0">${esc(T('pu_denied'))}</p>`;
        else {
            const on = isOn();
            inner = `<label class="mi-switch"><span><strong>${esc(T('pu_toggle'))}</strong><br><span class="mi-muted">${esc(T('pu_toggle_h'))}</span></span><input type="checkbox" data-pu="toggle" ${on ? 'checked' : ''} ${P.busy ? 'disabled' : ''}></label>
                ${on ? `<p class="mi-pu-ok">${esc(T('pu_allowed'))}</p>` : `<p class="mi-muted" style="margin:0">${esc(T(hasAny() ? 'pu_other' : 'pu_off_h'))}</p>`}`;
        }
        return `<section class="mi-card mi-pu"><h2>${esc(T('pu_here_h'))}</h2>${inner}${P.msg ? `<p class="mi-err" role="alert">${esc(P.msg)}</p>` : ''}</section>`;
    }
    function levelCard() {
        const mode = P.srv.prefs.mode;
        const hints = { full: 'pu_full_h', one: 'pu_one_h', none: 'pu_none_h' };
        const canTest = isOn();
        return `<section class="mi-card mi-pu"><h2 id="mi-pu-h1">${esc(T('pu_level_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('pu_level_hint'))}</p>
            <div class="mi-pu-list" role="radiogroup" aria-labelledby="mi-pu-h1">${MODES.map((m) => radio('pu-mode', m, T(`pu_${m}`), T(hints[m]), mode === m, m === MODE_RECOMMENDED)).join('')}</div>
            ${canTest ? `<button type="button" class="mi-btn block ghost" data-act="pu-test" ${P.busy ? 'disabled' : ''}>${esc(T('pu_test'))}</button>${mode === 'none' ? `<p class="mi-muted" style="margin:0">${esc(T('pu_test_h'))}</p>` : ''}` : ''}</section>`;
    }
    function typesCard() {
        const prefs = P.srv.prefs;
        const rows = TYPES.map((k) => {
            const cur = prefs.types[k] || '';
            return `<div class="mi-pu-row"><span><strong>${esc(T(`ac_n_${k}`))}</strong><small>${esc(T(`ac_n_${k}_h`))}</small></span>
                <select data-pu="type" data-type="${k}" aria-label="${esc(T(`ac_n_${k}`))}"><option value=""${cur ? '' : ' selected'}>${esc(T(k === 'news' ? 'pu_same_news' : k === 'urgent' ? 'pu_same_urgent' : k === 'chk' ? 'pu_same_chk' : 'pu_same'))}</option>${MODES.map((m) => `<option value="${m}"${cur === m ? ' selected' : ''}>${esc(T(`pu_${m}`))}</option>`).join('')}</select></div>`;
        }).join('');
        return `<section class="mi-card mi-pu"><h2>${esc(T('pu_types_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('pu_types_hint'))}</p>${rows}
            <div class="mi-pu-row fixed"><span><strong>${esc(T('pu_sec'))}</strong><small>${esc(T('pu_sec_h'))}</small></span><span class="mi-pu-fixed">${esc(T('pu_sec_v'))}</span></div></section>`;
    }
    function quietCard() {
        const q = P.srv.prefs.quiet;
        return `<section class="mi-card mi-pu"><h2>${esc(T('pu_quiet_h'))}</h2>
            <label class="mi-switch"><span><strong>${esc(T('pu_quiet_on'))}</strong></span><input type="checkbox" data-pu="quiet-on" ${q.on ? 'checked' : ''}></label>
            <div class="mi-pu-times"><label>${esc(T('pu_from'))}<input type="time" data-pu="quiet-from" value="${esc(q.from)}" ${q.on ? '' : 'disabled'}></label><label>${esc(T('pu_to'))}<input type="time" data-pu="quiet-to" value="${esc(q.to)}" ${q.on ? '' : 'disabled'}></label></div>
            ${q.on ? `<p class="mi-muted mi-pu-qh" style="margin:0">${esc(quietHint(q))}</p>` : ''}</section>`;
    }
    const quietHint = (q) => T('pu_quiet_hint', { from: hm(q.from), to: hm(q.to) });
    function quietHintFill() { const p = document.querySelector('.mi-pu-qh'); if (p && P.srv) p.textContent = quietHint(P.srv.prefs.quiet); }
    // Lo que Cuenta › Notificaciones enseña ARRIBA (lo de siempre —qué avisos ver en la campana— queda debajo)
    function card() {
        let out = hereCard();
        if (P.loaded && !P.error && P.srv && hasAny()) out += levelCard() + typesCard() + quietCard();
        return out;
    }
    async function click(act, el) {
        switch (act) {
            case 'pu-retry': enter(); H.render(); break;
            case 'pu-mode': await save({ mode: el.dataset.v }); break;
            case 'pu-test': await sendTest(); break;
            default: break;
        }
    }
    function change(event) {
        const t = event.target; const k = t && t.dataset ? t.dataset.pu : '';
        if (!k) return false;
        if (k === 'toggle') { if (t.checked) enable(); else disable(); return true; }
        if (k === 'type') { save({ types: { [t.dataset.type]: t.value || null } }, true); return true; }
        if (k === 'quiet-on') { save({ quiet: { on: t.checked } }); return true; }
        if (k === 'quiet-from' || k === 'quiet-to') { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(t.value)) quietLater(k === 'quiet-from' ? 'from' : 'to', t.value); return true; }
        return false;
    }
    return { card, enter, afterMe, reset, click, change, gate };
};
})();
