// «Tiempo de inactividad» de la app móvil del cliente final (Daniel, 2026-12-14: «cada 6 horas, no 90 días… cada 5 minutos de inactividad que mande un mensaje de ¿desea inactivar?, que aparezca como una notificación…
// agrégalo en Cuenta, tiempo de inactividad… y que el usuario decida… como un personalizado: minutos, horas, días»).
//   · Cuenta › Seguridad › «Tiempo de inactividad»: la persona elige (a) a los cuántos minutos sin usar la app se le avisa y (b) cada cuánto se le pide el PIN de nuevo aunque la use. Cada lista trae sus opciones de siempre y «Personalizado».
//   · El aviso sale DENTRO de la app (como una notificación arriba de la pantalla) con «Seguir aquí» y «Cerrar ahora»; si no responde en el tiempo que dice el servidor (60 s) la sesión se BLOQUEA. Con la app en segundo plano o cerrada el iPhone
//     la congela y no puede avisar: al volver, si ya pasó el tiempo, se bloquea de una vez, sin aviso. La app no puede mandar una notificación del iPhone con la app cerrada (eso necesita otra pieza).
//   · BLOQUEAR no cierra la sesión: el aparato conserva su sesión pero el SERVIDOR deja de abrir cualquier dato hasta escribir el PIN (POST /lock, POST /unlock; toda ruta contesta 401 SESSION_LOCKED). Así no depende de que la pantalla
//     «se tape bien»: aunque alguien recargue la página o copie el token, sin el PIN no ve nada. El bloqueo también queda guardado en este aparato (por si se bloqueó sin conexión).
//   · «Pedir el PIN de nuevo cada X» lo cuenta el servidor desde la última vez que se escribió el PIN en ese aparato; al pasar, la sesión queda bloqueada igual (401 SESSION_LOCKED, why = ask_again).
// mi-lock.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita. Si el archivo no cargó, la app sigue como siempre (sin aviso ni pantalla de PIN; el servidor igual bloquea).
(function () {
const TXT = {
    es: {
        lk_title: 'Tiempo de inactividad', lk_sum: 'Aviso a los {idle} · PIN cada {again}', lk_sum_off: 'Sin aviso · PIN cada {again}',
        lk_idle_h: 'Avisarme si no uso la app', lk_idle_hint: 'Pasado este tiempo sin tocar nada, te pregunto si quieres cerrar.', lk_idle_off: 'No avisarme',
        lk_ask_h: 'Pedirme el PIN de nuevo cada', lk_ask_hint: 'Aunque la uses todo el tiempo.', lk_rec: 'recomendado', lk_custom: 'Personalizado', lk_custom_save: 'Guardar',
        lk_unit_min: 'minutos', lk_unit_h: 'horas', lk_unit_d: 'días', lk_range_idle: 'De 1 minuto a 24 horas.', lk_range_ask: 'De 5 minutos a 30 días.', lk_num: 'Cantidad',
        lk_note: 'El aviso sale dentro de la app. Si la dejas en segundo plano o la cierras, al volver te pide el PIN cuando ya pasó ese tiempo.', lk_saved: 'Guardado.',
        lk_mn: '{n} min', lk_h1: '1 hora', lk_hn: '{n} horas', lk_d1: '1 día', lk_dn: '{n} días',
        e_IDLE: 'Elige de 1 minuto a 24 horas.', e_ASK_AGAIN: 'Elige de 5 minutos a 30 días.', lk_e_num: 'Escribe un número entero.', lk_e_bad: 'El PIN no es correcto.', lk_e_bad_left: 'El PIN no es correcto. Te quedan {n} intentos.',
        lk_n_title: '¿Sigues ahí?', lk_n_body: 'Llevas {idle} sin usar la app. Por tu seguridad se cerrará en {left} si no respondes.', lk_n_stay: 'Seguir aquí', lk_n_close: 'Cerrar ahora', lk_n_now: 'ahora',
        lk_v_title: 'Sesión cerrada', lk_v_idle: 'Llevabas {idle} sin usar la app. Pon tu PIN para seguir.', lk_v_manual: 'Cerraste la sesión de aquí. Pon tu PIN para seguir.',
        lk_v_ask: 'Por tu seguridad te pedimos el PIN cada {again}. Pon tu PIN para seguir.', lk_v_plain: 'Pon tu PIN para seguir.', lk_v_phone: 'Tu celular', lk_v_pin: 'Tu PIN', lk_v_go: 'Entrar', lk_v_other: 'Entrar con otra cuenta', lk_v_busy: 'Entrando…',
    },
    en: {
        lk_title: 'Inactivity time', lk_sum: 'Warning at {idle} · PIN every {again}', lk_sum_off: 'No warning · PIN every {again}',
        lk_idle_h: 'Warn me if I do not use the app', lk_idle_hint: 'After this long without touching anything, I will ask if you want to close.', lk_idle_off: 'Do not warn me',
        lk_ask_h: 'Ask for my PIN again every', lk_ask_hint: 'Even if you use it all the time.', lk_rec: 'recommended', lk_custom: 'Custom', lk_custom_save: 'Save',
        lk_unit_min: 'minutes', lk_unit_h: 'hours', lk_unit_d: 'days', lk_range_idle: 'From 1 minute to 24 hours.', lk_range_ask: 'From 5 minutes to 30 days.', lk_num: 'Amount',
        lk_note: 'The warning appears inside the app. If you leave it in the background or close it, when you come back it asks for your PIN once that time has passed.', lk_saved: 'Saved.',
        lk_mn: '{n} min', lk_h1: '1 hour', lk_hn: '{n} hours', lk_d1: '1 day', lk_dn: '{n} days',
        e_IDLE: 'Choose from 1 minute to 24 hours.', e_ASK_AGAIN: 'Choose from 5 minutes to 30 days.', lk_e_num: 'Enter a whole number.', lk_e_bad: 'That PIN is not correct.', lk_e_bad_left: 'That PIN is not correct. {n} attempts left.',
        lk_n_title: 'Are you still there?', lk_n_body: 'You have not used the app for {idle}. For your security it will lock in {left} if you do not answer.', lk_n_stay: 'Stay here', lk_n_close: 'Close now', lk_n_now: 'now',
        lk_v_title: 'Session closed', lk_v_idle: 'You went {idle} without using the app. Enter your PIN to continue.', lk_v_manual: 'You closed the session here. Enter your PIN to continue.',
        lk_v_ask: 'For your security we ask for your PIN every {again}. Enter your PIN to continue.', lk_v_plain: 'Enter your PIN to continue.', lk_v_phone: 'Your mobile number', lk_v_pin: 'Your PIN', lk_v_go: 'Continue', lk_v_other: 'Use another account', lk_v_busy: 'Entering…',
    },
};
const ICON = {
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};
const IDLE_PRESETS = [2, 5, 15, 30, 60, 0]; const IDLE_RECOMMENDED = 5;     // minutos (0 = no avisar)
const ASK_PRESETS = [360, 1440, 10080, 43200]; const ASK_RECOMMENDED = 360; // minutos: 6 horas, 1 día, 7 días, 30 días

window.MiLock = function MiLock(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ locked: false, why: '', phone: '', busy: false, error: '', warn: null, last: Date.now(), started: false, hiddenAt: 0, sent: true, pick: { idle: false, ask: false, idleN: '', idleU: 'min', askN: '', askU: 'h', idleErr: '', askErr: '', busy: false }, dirty: true });
    let L = fresh();
    const cfg = () => (S.me && S.me.lock) || null;
    const active = () => !!(S.token && S.me && !S.me.mustChange && !L.locked && cfg());
    // «Quién soy» para la pantalla de PIN: el celular TAPADO que manda el servidor (••••5678); nunca el completo
    const KEY = 'lock'; const KEY_PHONE = 'lockphone';

    // ---- texto de una duración ----
    const dur = (m) => {
        const n = Number(m) || 0;
        if (n >= 1440 && n % 1440 === 0) return n / 1440 === 1 ? T('lk_d1') : T('lk_dn', { n: n / 1440 });
        if (n >= 60 && n % 60 === 0) return n / 60 === 1 ? T('lk_h1') : T('lk_hn', { n: n / 60 });
        return T('lk_mn', { n });
    };
    const summary = () => { const c = cfg(); if (!c) return ''; return c.idleMin > 0 ? T('lk_sum', { idle: dur(c.idleMin), again: dur(c.askAgainMin) }) : T('lk_sum_off', { again: dur(c.askAgainMin) }); };

    // ---- estado del bloqueo ----
    const locked = () => L.locked;
    function persist() { H.store.set(KEY, L.why || 'manual'); H.store.set(KEY_PHONE, L.phone || ''); }
    function forget() { H.store.del(KEY); H.store.del(KEY_PHONE); }
    function reset() { stopTick(); hideNotice(); forget(); L = fresh(); }
    // El servidor dijo que esta sesión está bloqueada (ya sea porque la bloqueamos o porque pasó el tiempo de «pedir el PIN»)
    function onServerLocked(info) {
        if (L.locked) { if (info && info.phone && !L.phone) { L.phone = info.phone; L.dirty = true; } return; }
        hideNotice(); L.warn = null;
        L.locked = true; L.busy = false; L.error = ''; L.dirty = true; L.sent = true;
        L.why = info && info.why === 'ask_again' ? 'ask_again' : (H.store.get(KEY, '') === 'idle' ? 'idle' : 'manual');
        L.phone = (info && info.phone) || H.store.get(KEY_PHONE, '') || '';
        persist();
        H.render();
    }
    // Bloquear esta sesión ahora (por inactividad o a propósito). La pantalla se tapa YA; el servidor se entera en cuanto hay conexión (si no la hay, el bloqueo queda guardado en este aparato y se reintenta al volver).
    async function lockNow(why) {
        if (L.locked || !S.token) return;
        hideNotice(); L.warn = null;
        L.locked = true; L.why = why; L.busy = false; L.error = ''; L.dirty = true; L.sent = false;
        L.phone = (S.me && S.me.person && S.me.person.phone ? '••••' + String(S.me.person.phone).replace(/\D+/g, '').slice(-4) : '') || H.store.get(KEY_PHONE, '');
        persist();
        H.render();
        await sendLock();
    }
    async function sendLock() {
        if (L.sent || !S.token) return;
        try { await H.api('POST', '/lock'); L.sent = true; } catch (e) { if (e && e.code === 'UNAUTHENTICATED') H.fail(e, true); /* sin conexión: se reintenta al volver */ }
    }

    // ---- lo que la persona hace: cualquier toque, tecla o desplazamiento cuenta como «usar la app» (menos mientras sale el aviso: ahí solo valen sus botones) ----
    const touch = () => { if (!L.warn && !L.locked) L.last = Date.now(); };
    ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll', 'input'].forEach((ev) => window.addEventListener(ev, touch, { capture: true, passive: true }));
    let timer = null;
    const startTick = () => { if (!timer) timer = setInterval(tick, 1000); };
    function stopTick() { if (timer) { clearInterval(timer); timer = null; } }
    function tick() {
        if (!active()) return;
        const c = cfg(); const now = Date.now();
        if (L.warn) { const left = Math.ceil((L.warn.until - now) / 1000); if (left <= 0) { lockNow('idle'); return; } paintCountdown(left); return; }
        if (c.idleMin > 0 && now - L.last >= c.idleMin * 60000) startWarn();
    }
    function startWarn() {
        const c = cfg(); if (!c || L.warn) return;
        L.warn = { until: Date.now() + (Number(c.warnSeconds) || 60) * 1000 };
        showNotice(Number(c.warnSeconds) || 60);
    }
    // Al volver a la app (iPhone: desde segundo plano o desde la pantalla de bloqueo): ¿cuánto pasó?
    function onResume() {
        if (!S.token) return;
        const away = L.hiddenAt ? Date.now() - L.hiddenAt : 0; L.hiddenAt = 0;
        if (L.locked) { sendLock(); return; }
        if (!active()) return;
        const c = cfg(); const now = Date.now();
        if (L.warn) { if (now >= L.warn.until) lockNow('idle'); return; }
        if (c.idleMin > 0 && now - L.last >= c.idleMin * 60000) { lockNow('idle'); return; } // se fue más tiempo que el suyo: el PIN de una vez, sin aviso
        if (away > 60000) H.reloadMe(); // un vistazo al servidor: si ya pasó el tiempo de «pedir el PIN», se entera ya y no hasta el próximo toque
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) { L.hiddenAt = Date.now(); } else onResume(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) onResume(); });
    window.addEventListener('online', () => { if (L.locked) sendLock(); });

    // ---- el aviso (una notificación dentro de la app, arriba, fuera de la pantalla que se repinta) ----
    const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    function hideNotice() { const el = document.getElementById('mi-lk-notice'); if (el) el.remove(); }
    function showNotice(left) {
        hideNotice();
        const c = cfg(); const name = (S.me && S.me.person && S.me.person.appName) || T('appDefault');
        const el = document.createElement('div');
        el.id = 'mi-lk-notice'; el.className = 'mi-lk-notice'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-labelledby', 'mi-lk-nt'); el.setAttribute('aria-describedby', 'mi-lk-nd');
        el.innerHTML = `<div class="mi-lk-nh"><span class="mi-lk-tile" aria-hidden="true">${ICON.lock}</span><small>${esc(name)}</small><small class="mi-lk-now">${esc(T('lk_n_now'))}</small></div>
            <b id="mi-lk-nt">${esc(T('lk_n_title'))}</b>
            <span id="mi-lk-nd">${esc(T('lk_n_body', { idle: dur(c.idleMin), left: '§' })).replace('§', `<b id="mi-lk-cd">${mmss(left)}</b>`)}</span>
            <div class="mi-lk-nb"><button type="button" class="mi-btn" data-lk="stay">${esc(T('lk_n_stay'))}</button><button type="button" class="mi-btn ghost" data-lk="close">${esc(T('lk_n_close'))}</button></div>`;
        document.body.appendChild(el);
        const stay = el.querySelector('[data-lk="stay"]'); if (stay) stay.focus();
    }
    function paintCountdown(left) { const el = document.getElementById('mi-lk-cd'); if (el) el.textContent = mmss(Math.max(0, left)); }
    document.addEventListener('click', (event) => {
        const b = event.target && event.target.closest ? event.target.closest('[data-lk]') : null;
        if (!b) return;
        if (b.dataset.lk === 'stay') { hideNotice(); L.warn = null; L.last = Date.now(); }
        else if (b.dataset.lk === 'close') lockNow('manual');
    });

    // ---- pantalla de «Pon tu PIN» ----
    function lockText() {
        const c = cfg();
        if (L.why === 'ask_again') return c ? T('lk_v_ask', { again: dur(c.askAgainMin) }) : T('lk_v_plain');
        if (L.why === 'idle') return c && c.idleMin > 0 ? T('lk_v_idle', { idle: dur(c.idleMin) }) : T('lk_v_plain');
        return T('lk_v_manual');
    }
    function lockView() {
        const name = (S.me && S.me.person && S.me.person.appName) || T('appDefault');
        return `<div class="mi-shell no-nav"><main class="mi-main mi-lk"><span class="mi-lk-ic" aria-hidden="true">${ICON.lock}</span><p class="mi-lk-app">${esc(name)}</p><h1>${esc(T('lk_v_title'))}</h1><p class="mi-muted">${esc(lockText())}</p>
            <form id="mi-lk-form" class="mi-lk-form" novalidate>
                ${L.phone ? `<div class="mi-field"><label for="mi-lk-phone">${esc(T('lk_v_phone'))}</label><input id="mi-lk-phone" type="text" value="${esc(L.phone)}" readonly tabindex="-1" aria-readonly="true"></div>` : ''}
                <div class="mi-field"><label for="mi-lk-pin">${esc(T('lk_v_pin'))}</label><input id="mi-lk-pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" maxlength="6" required></div>
                <p class="mi-err" id="mi-lk-err" role="alert"${L.error ? '' : ' hidden'}>${esc(L.error)}</p>
                <button type="submit" class="mi-btn block" id="mi-lk-go"${L.busy ? ' disabled' : ''}>${esc(L.busy ? T('lk_v_busy') : T('lk_v_go'))}</button>
            </form>
            <button type="button" class="mi-btn ghost block" data-act="lk-other">${esc(T('lk_v_other'))}</button></main></div>`;
    }
    // mi-app.js llama a esto en cada render(): si la pantalla de PIN ya está y no cambió nada, NO se repinta (así no se pierde lo que se está escribiendo)
    function paint(root) {
        if (!L.locked) return false;
        if (L.dirty || !root.querySelector('#mi-lk-form')) {
            root.innerHTML = lockView(); L.dirty = false;
            const f = document.getElementById('mi-lk-pin'); if (f) f.focus();
        }
        return true;
    }
    async function unlock() {
        const el = document.getElementById('mi-lk-pin'); const pin = el ? el.value : '';
        const show = (text) => { L.error = text; L.busy = false; L.dirty = true; H.render(); const f = document.getElementById('mi-lk-pin'); if (f) f.focus(); };
        if (!/^\d{4,6}$/.test(pin)) { show(T('lk_e_bad')); return; }
        L.busy = true; L.error = ''; L.dirty = true; H.render();
        try {
            const me = await H.api('POST', '/unlock', { pin });
            S.me = me; S.offline = false;
            L.locked = false; L.warn = null; L.error = ''; L.busy = false; L.last = Date.now(); L.why = ''; L.sent = true; forget();
            H.render(); H.reloadMe();
        } catch (e) {
            if (e && e.code === 'UNAUTHENTICATED') { H.fail(e); return; }
            show(e && e.code === 'BAD_PIN' ? (typeof e.attemptsLeft === 'number' ? T('lk_e_bad_left', { n: e.attemptsLeft }) : T('lk_e_bad')) : H.errText(e));
        }
    }
    async function otherAccount() {
        try { await H.api('POST', '/logout'); } catch { /* sin conexión: igual se sale de este aparato */ }
        H.endSession(T('loggedOut'));
    }

    // ---- Cuenta › Seguridad › Tiempo de inactividad ----
    const fit = (m, units) => { // la cantidad y la unidad más natural para un valor en minutos
        const n = Number(m) || 0;
        if (units.includes('d') && n >= 1440 && n % 1440 === 0) return { n: String(n / 1440), u: 'd' };
        if (units.includes('h') && n >= 60 && n % 60 === 0) return { n: String(n / 60), u: 'h' };
        return { n: String(n), u: 'min' };
    };
    function enter() {
        const c = cfg(); if (!c) return;
        const idleCustom = !IDLE_PRESETS.includes(c.idleMin); const askCustom = !ASK_PRESETS.includes(c.askAgainMin);
        const i = fit(c.idleMin, ['h']); const a = fit(c.askAgainMin, ['h', 'd']);
        L.pick = { idle: idleCustom, ask: askCustom, idleN: idleCustom ? i.n : '', idleU: idleCustom ? i.u : 'min', askN: askCustom ? a.n : '', askU: askCustom ? a.u : 'h', idleErr: '', askErr: '', busy: false };
    }
    const radio = (act, value, label, on, rec) => `<button type="button" class="mi-lk-opt${on ? ' on' : ''}" role="radio" aria-checked="${on ? 'true' : 'false'}" data-act="${act}" data-v="${value}"><i class="mi-lk-rd" aria-hidden="true"></i><span>${esc(label)}${rec ? ` <em>${esc(T('lk_rec'))}</em>` : ''}</span></button>`;
    function customBox(kind) { // kind = 'idle' | 'ask'
        const p = L.pick; const units = kind === 'idle' ? ['min', 'h'] : ['min', 'h', 'd'];
        const u = kind === 'idle' ? p.idleU : p.askU; const n = kind === 'idle' ? p.idleN : p.askN; const err = kind === 'idle' ? p.idleErr : p.askErr;
        return `<div class="mi-lk-custom"><div class="mi-lk-row"><input id="mi-lk-${kind}-n" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" aria-label="${esc(T('lk_num'))}" value="${esc(n)}">
            <select id="mi-lk-${kind}-u" aria-label="${esc(T('lk_num'))}">${units.map((x) => `<option value="${x}"${u === x ? ' selected' : ''}>${esc(T(`lk_unit_${x}`))}</option>`).join('')}</select>
            <button type="button" class="mi-btn" data-act="lk-${kind}-save"${p.busy ? ' disabled' : ''}>${esc(T('lk_custom_save'))}</button></div>
            <span class="mi-muted">${esc(T(kind === 'idle' ? 'lk_range_idle' : 'lk_range_ask'))}</span>${err ? `<p class="mi-err" role="alert">${esc(err)}</p>` : ''}</div>`;
    }
    function settingsView() {
        const c = cfg(); if (!c) return '';
        const p = L.pick;
        const idleList = `${IDLE_PRESETS.map((v) => radio('lk-idle', v, v === 0 ? T('lk_idle_off') : dur(v), !p.idle && c.idleMin === v, v === IDLE_RECOMMENDED)).join('')}${radio('lk-idle-custom', 'x', T('lk_custom'), p.idle)}${p.idle ? customBox('idle') : ''}`;
        const askList = `${ASK_PRESETS.map((v) => radio('lk-ask', v, dur(v), !p.ask && c.askAgainMin === v, v === ASK_RECOMMENDED)).join('')}${radio('lk-ask-custom', 'x', T('lk_custom'), p.ask)}${p.ask ? customBox('ask') : ''}`;
        return `<main class="mi-main"><div class="mi-backbar" style="padding:0 0 .1rem"><button type="button" class="mi-btn ghost small" data-act="lk-back">‹ ${esc(T('back'))}</button></div>
            <section class="mi-card"><h2 id="mi-lk-h1">${esc(T('lk_idle_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('lk_idle_hint'))}</p><div class="mi-lk-list" role="radiogroup" aria-labelledby="mi-lk-h1">${idleList}</div></section>
            <section class="mi-card"><h2 id="mi-lk-h2">${esc(T('lk_ask_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('lk_ask_hint'))}</p><div class="mi-lk-list" role="radiogroup" aria-labelledby="mi-lk-h2">${askList}</div></section>
            <p class="mi-muted">${esc(T('lk_note'))}</p></main>`;
    }
    async function save(fields) {
        L.pick.busy = true;
        try { S.me = await H.api('PUT', '/lock-settings', fields); L.pick.busy = false; enter(); H.render(); H.toast(T('lk_saved')); }
        catch (e) { L.pick.busy = false; if (e && e.code === 'UNAUTHENTICATED') { H.fail(e); return false; } if (e && e.code === 'SESSION_LOCKED') return false; return e; }
        return true;
    }
    const readCustom = (kind) => {
        const n = document.getElementById(`mi-lk-${kind}-n`); const u = document.getElementById(`mi-lk-${kind}-u`);
        const num = n ? n.value.trim() : ''; const unit = u ? u.value : 'min';
        if (!/^\d{1,5}$/.test(num)) return null;
        return Number(num) * (unit === 'd' ? 1440 : unit === 'h' ? 60 : 1);
    };
    async function click(act, el) {
        switch (act) {
            case 'lk-back': S.view = 'me-security'; H.render(); window.scrollTo(0, 0); break;
            case 'lk-other': await otherAccount(); break;
            case 'lk-idle': { L.pick.idle = false; L.pick.idleErr = ''; const r = await save({ idleMin: Number(el.dataset.v) }); if (r && r !== true) { H.toast(H.errText(r)); } break; }
            case 'lk-ask': { L.pick.ask = false; L.pick.askErr = ''; const r = await save({ askAgainMin: Number(el.dataset.v) }); if (r && r !== true) { H.toast(H.errText(r)); } break; }
            case 'lk-idle-custom': L.pick.idle = true; H.render(); { const f = document.getElementById('mi-lk-idle-n'); if (f) f.focus(); } break;
            case 'lk-ask-custom': L.pick.ask = true; H.render(); { const f = document.getElementById('mi-lk-ask-n'); if (f) f.focus(); } break;
            case 'lk-idle-save': case 'lk-ask-save': {
                const kind = act === 'lk-idle-save' ? 'idle' : 'ask';
                const minutes = readCustom(kind);
                const key = kind === 'idle' ? 'idleErr' : 'askErr';
                L.pick[key] = '';
                if (minutes === null) { L.pick[key] = T('lk_e_num'); H.render(); break; }
                const lo = kind === 'idle' ? 1 : 5; const hi = kind === 'idle' ? 1440 : 43200;
                if (minutes < lo || minutes > hi) { L.pick[key] = T(kind === 'idle' ? 'e_IDLE' : 'e_ASK_AGAIN'); H.render(); break; }
                const r = await save(kind === 'idle' ? { idleMin: minutes } : { askAgainMin: minutes });
                if (r && r !== true) { L.pick[key] = H.errText(r); H.render(); }
                break;
            }
            default: break;
        }
    }
    function submit(form) { if (form.id === 'mi-lk-form') unlock(); }
    // Al escribir: solo dígitos (el PIN y las cantidades); se recuerda lo escrito para que repintar no lo borre
    function input(event) {
        const t = event.target; if (!t || !t.id || !/^mi-lk-/.test(t.id)) return false;
        if (t.id === 'mi-lk-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (t.id === 'mi-lk-idle-n' || t.id === 'mi-lk-ask-n') { t.value = t.value.replace(/\D+/g, '').slice(0, 5); if (t.id === 'mi-lk-idle-n') L.pick.idleN = t.value; else L.pick.askN = t.value; return true; }
        return false;
    }
    function change(event) {
        const t = event.target; if (!t || !t.id) return false;
        if (t.id === 'mi-lk-idle-u') { L.pick.idleU = t.value; return true; }
        if (t.id === 'mi-lk-ask-u') { L.pick.askU = t.value; return true; }
        return false;
    }
    // mi-app.js la llama cada vez que la cuenta llega (al entrar y al volver): empieza a vigilar la inactividad
    function afterMe() { if (!active()) return; if (!L.started) { L.started = true; L.last = Date.now(); } startTick(); }
    // Arranque: si este aparato quedó bloqueado antes de recargar la página, sigue bloqueado hasta que escriba el PIN
    if (H.store.get(KEY, '') && H.store.get('session', '')) {
        L.locked = true; L.why = H.store.get(KEY, '') || 'manual'; L.phone = H.store.get(KEY_PHONE, ''); L.sent = false; L.dirty = true;
    } else { forget(); }
    startTick();
    if (L.locked) setTimeout(sendLock, 0); // quedó bloqueado sin conexión: se le avisa al servidor en cuanto se pueda
    return { locked, paint, onServerLocked, summary, settingsView, enter, afterMe, click, submit, input, change, reset };
};
})();
