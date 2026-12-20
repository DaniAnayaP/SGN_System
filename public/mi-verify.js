// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · VERIFICACIÓN DEL CELULAR (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiVerify, y mi-app.js lo arma con lo que necesita (su estado,
// sus textos, el acceso a la API y el pintado). Las rutas están en endVerifyRoutes.js (/api/public/mi/verify/*).
//   · «Yo»: una tarjeta «Verificar mi celular», SOLO si el servidor dice verify.enabled en /me (interruptor global abierto). Apagado: no se pinta nada (sin parpadeo) y la app se ve como siempre.
//   · Abierto pero SIN proveedor de mensajes (verify.available=false): la tarjeta lo dice con claridad y no ofrece botones; nadie puede verificar hasta que SGN contrate un proveedor.
//   · Verificar: «Enviarme el código» → llega un mensaje con 6 números (vence en 10 min) → se escribe y se confirma. Se puede pedir otro cada 60 s.
//   · «Olvidé mi PIN» (antes de entrar): el celular → un código → el código y el PIN nuevo. Solo sale si el servidor lo permite (/verify/status: abierto Y con proveedor). La respuesta es la misma exista o no la cuenta:
//     el texto nunca confirma que ese celular tenga cuenta. Solo funciona si el celular ya estaba verificado; si no, queda el camino de siempre (el soporte de SGN).
//   · Préstamos: un aviso con el botón para ir a verificar (el servidor es quien exige la verificación).
//   · Todo texto que viene del servidor se escapa con esc(); el código y los PIN nunca se guardan en el aparato (solo viven en la pantalla mientras se escriben).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        vf_title: 'Verificar mi celular', vf_ok_title: 'Celular verificado', vf_ok_chip: 'Verificado', vf_off_chip: 'Sin verificar',
        vf_ok_text: 'Tu celular {phone} quedó verificado el {date}. Con él puedes recuperar tu PIN con un código y usar los servicios que lo piden.',
        vf_text: 'Verifica tu celular con un código que te llega por mensaje. Así podrás recuperar tu PIN tú mismo y usar los servicios que piden el celular verificado (como Respaldo).',
        vf_unavailable: 'La verificación del celular todavía no está disponible. Cuando lo esté, aquí podrás verificar tu celular. Mientras tanto, nada cambia en tu cuenta.',
        vf_send: 'Enviarme el código', vf_sent: 'Te mandamos un código de 6 números al {phone}. Vence en 10 minutos.', vf_code: 'Código de 6 números', vf_confirm: 'Verificar mi celular',
        vf_resend: 'Pedir otro código', vf_resend_in: 'Pedir otro código ({n} s)', vf_done: 'Listo: tu celular quedó verificado.', vf_attempts: 'El código no es correcto. Te quedan {n} intentos.',
        vf_noattempts: 'Ya usaste todos los intentos. Pide otro código.', vf_sending: 'Enviando…',
        vf_norecover: 'Si olvidas tu PIN y ya verificaste tu celular, puedes recuperarlo con un código desde «Entrar». Si no lo verificaste, solo el equipo de soporte de SGN puede restablecerlo, después de verificar que eres tú; ningún negocio puede. Guárdalo en un lugar seguro.',
        vf_fg_link: 'Olvidé mi PIN: recuperarlo con un código', vf_fg_hint: 'Solo funciona si ya verificaste tu celular dentro de la app. Si no, el soporte de SGN puede ayudarte.',
        vf_fg_title: 'Recuperar mi PIN', vf_fg_sub1: 'Escribe el celular de tu cuenta. Si ya lo verificaste, te mandamos un código de 6 números.', vf_fg_phone: 'Tu celular',
        vf_fg_send: 'Mandarme el código', vf_fg_sub2: 'Si ese celular tiene una cuenta con el celular verificado, te mandamos un código (puede tardar un minuto). Escríbelo y elige tu PIN nuevo.',
        vf_fg_pin: 'PIN nuevo (4 a 6 números)', vf_fg_pin2: 'Repite tu PIN nuevo', vf_fg_go: 'Cambiar mi PIN', vf_fg_back: 'Volver a entrar', vf_fg_other: 'Usar otro celular',
        vf_fg_done: 'Listo: ya puedes entrar con tu PIN nuevo. Cerramos tus otras sesiones por seguridad.', vf_fg_nomsg: '¿No te llegó nada? Puede ser que tu celular no esté verificado. Entonces solo el soporte de SGN puede ayudarte.',
        vfb_title: 'Verifica tu celular para pedir un préstamo', vfb_text: 'Para pedir un préstamo necesitamos tu celular verificado. Es un código por mensaje y toma un minuto.', vfb_go: 'Verificar mi celular',
        vfb_unavailable: 'Por ahora no se pueden pedir préstamos: la verificación del celular todavía no está lista.',
        e_BAD_CODE: 'El código no es correcto o ya venció. Revisa el mensaje o pide otro.', e_NO_CODE: 'Ese código ya venció o ya se usó. Pide otro.', e_TOO_SOON: 'Espera {n} segundos para pedir otro código.',
        e_SEND_LIMIT: 'Pediste muchos códigos. Intenta de nuevo en una hora.', e_VERIFY_BUSY: 'El servicio de códigos está muy ocupado. Intenta más tarde.', e_SEND_FAILED: 'No pudimos mandar el mensaje. Intenta de nuevo en un momento.',
        e_VERIFY_NO_PROVIDER: 'La verificación del celular todavía no está disponible.', e_VERIFY_OFF: 'La verificación del celular no está disponible por ahora.', e_ALREADY_VERIFIED: 'Tu celular ya está verificado.',
        e_PHONE_NOT_VERIFIED: 'Verifica tu celular para continuar.',
    },
    en: {
        vf_title: 'Verify my mobile number', vf_ok_title: 'Mobile number verified', vf_ok_chip: 'Verified', vf_off_chip: 'Not verified',
        vf_ok_text: 'Your mobile number {phone} was verified on {date}. With it you can recover your PIN with a code and use the services that ask for it.',
        vf_text: 'Verify your mobile number with a code sent to you by message. That way you can recover your PIN yourself and use the services that ask for a verified number (like Respaldo).',
        vf_unavailable: 'Mobile number verification is not available yet. When it is, you will be able to verify your number here. Meanwhile, nothing changes in your account.',
        vf_send: 'Send me the code', vf_sent: 'We sent a 6-digit code to {phone}. It expires in 10 minutes.', vf_code: '6-digit code', vf_confirm: 'Verify my number',
        vf_resend: 'Ask for another code', vf_resend_in: 'Ask for another code ({n} s)', vf_done: 'Done: your mobile number is verified.', vf_attempts: 'The code is not correct. {n} attempts left.',
        vf_noattempts: 'You used all the attempts. Ask for another code.', vf_sending: 'Sending…',
        vf_norecover: 'If you forget your PIN and you already verified your mobile number, you can recover it with a code from “Log in”. If you did not verify it, only the SGN support team can reset it, after checking that it is you; no business can. Keep it in a safe place.',
        vf_fg_link: 'I forgot my PIN: recover it with a code', vf_fg_hint: 'It only works if you already verified your mobile number inside the app. If not, SGN support can help you.',
        vf_fg_title: 'Recover my PIN', vf_fg_sub1: 'Enter the mobile number of your account. If you already verified it, we send you a 6-digit code.', vf_fg_phone: 'Your mobile number',
        vf_fg_send: 'Send me the code', vf_fg_sub2: 'If that number has an account with a verified mobile number, we sent you a code (it can take a minute). Enter it and choose your new PIN.',
        vf_fg_pin: 'New PIN (4 to 6 digits)', vf_fg_pin2: 'Repeat your new PIN', vf_fg_go: 'Change my PIN', vf_fg_back: 'Back to log in', vf_fg_other: 'Use another number',
        vf_fg_done: 'Done: you can log in with your new PIN. We closed your other sessions for safety.', vf_fg_nomsg: 'Nothing arrived? Your mobile number may not be verified. In that case only SGN support can help you.',
        vfb_title: 'Verify your mobile number to ask for a loan', vfb_text: 'To ask for a loan we need your verified mobile number. It is a code by message and takes a minute.', vfb_go: 'Verify my number',
        vfb_unavailable: 'Loans cannot be requested for now: mobile number verification is not ready yet.',
        e_BAD_CODE: 'The code is not correct or it expired. Check the message or ask for another.', e_NO_CODE: 'That code expired or was already used. Ask for another.', e_TOO_SOON: 'Wait {n} seconds to ask for another code.',
        e_SEND_LIMIT: 'You asked for too many codes. Try again in an hour.', e_VERIFY_BUSY: 'The code service is very busy. Try again later.', e_SEND_FAILED: 'We could not send the message. Try again in a moment.',
        e_VERIFY_NO_PROVIDER: 'Mobile number verification is not available yet.', e_VERIFY_OFF: 'Mobile number verification is not available right now.', e_ALREADY_VERIFIED: 'Your mobile number is already verified.',
        e_PHONE_NOT_VERIFIED: 'Verify your mobile number to continue.',
    },
};

window.MiVerify = function MiVerify(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ step: 'idle', code: '', busy: false, error: '', note: '', resendAt: 0 });
    const freshForgot = () => ({ step: 'phone', phone: '', country: '', national: '', code: '', pin: '', pin2: '', busy: false, error: '', resendAt: 0 });
    const V = { ...fresh(), status: null, forgot: freshForgot() };
    if (H.phone) H.phone.register('forgot', () => V.forgot); // el celular con lada por país (mi-phone.js): lo escrito vive en V.forgot y un repintado no lo borra
    const info = () => (S.me && S.me.verify) || null;
    const visible = () => !!(info() && info().enabled);
    const dateText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'long', year: 'numeric' }); };
    const digits = (v, max) => String(v || '').replace(/\D+/g, '').slice(0, max);

    function reset() { Object.assign(V, fresh()); V.forgot = freshForgot(); }
    // Un error: la sesión que terminó la cierra mi-app.js; si el interruptor se cerró o ya no hay proveedor se vuelve a leer /me para que la tarjeta cambie sola
    function errText(e) {
        const code = (e && e.code) || 'ERROR';
        if (code === 'TOO_SOON') return T('e_TOO_SOON', { n: Math.max(1, Number(e.retryIn) || 60) });
        if (code === 'BAD_CODE' && typeof e.attemptsLeft === 'number') return e.attemptsLeft > 0 ? T('vf_attempts', { n: e.attemptsLeft }) : T('vf_noattempts');
        return TXT.es[`e_${code}`] ? T(`e_${code}`) : H.errText(e);
    }
    const sessionGone = (e) => e && e.code === 'UNAUTHENTICATED';

    // ---- sin sesión: ¿está disponible «Olvidé mi PIN»? ----
    async function loadStatus() {
        try { V.status = await H.api('GET', '/verify/status'); } catch { V.status = null; }
    }
    const forgotAvailable = () => !!(V.status && V.status.enabled && V.status.available);

    // ---- Yo: la tarjeta ----
    function card() {
        const v = info();
        if (!v || !v.enabled) return '';
        if (v.verified) {
            return `<section class="mi-card mi-vf"><div class="mi-card-title"><h2>${esc(T('vf_ok_title'))}</h2><span class="mi-vf-chip ok">${esc(T('vf_ok_chip'))}</span></div>
                <p class="mi-muted" style="margin:0">${esc(T('vf_ok_text', { phone: v.phoneMasked, date: dateText(v.verifiedAt) }))}</p></section>`;
        }
        const head = `<div class="mi-card-title"><h2>${esc(T('vf_title'))}</h2><span class="mi-vf-chip">${esc(T('vf_off_chip'))}</span></div>`;
        if (!v.available) return `<section class="mi-card mi-vf">${head}<p class="mi-note" style="margin:0" data-vf="unavailable">${esc(T('vf_unavailable'))}</p></section>`;
        const err = V.error ? `<p class="mi-err" role="alert">${esc(V.error)}</p>` : '';
        if (V.step !== 'code') {
            return `<section class="mi-card mi-vf">${head}<p class="mi-muted" style="margin:0">${esc(T('vf_text'))}</p>${err}
                <button type="button" class="mi-btn block" data-act="vf-send" ${V.busy ? 'disabled' : ''}>${esc(T(V.busy ? 'vf_sending' : 'vf_send'))}</button></section>`;
        }
        return `<section class="mi-card mi-vf">${head}<p class="mi-note" style="margin:0">${esc(T('vf_sent', { phone: v.phoneMasked }))}</p>
            <form id="mi-vf-form" class="mi-vf-form" novalidate>
                <div class="mi-field"><label for="mi-vf-code">${esc(T('vf_code'))}</label><input id="mi-vf-code" class="mi-vf-code" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" value="${esc(V.code)}" data-vf-field="code" required></div>
                ${err}
                <button type="submit" class="mi-btn block" ${V.busy ? 'disabled' : ''}>${esc(T('vf_confirm'))}</button>
                <button type="button" class="mi-btn ghost block" data-act="vf-resend" data-vf-resend="card" disabled>${esc(T('vf_resend'))}</button>
            </form></section>`;
    }

    // En «Yo»: el aviso de «si olvidas tu PIN» cambia cuando se puede recuperar con un código (verificación abierta Y con proveedor); si no, queda el de siempre
    const recoverNote = () => { const v = info(); return v && v.enabled && v.available ? T('vf_norecover') : ''; };

    // ---- Préstamos: un aviso con el botón para ir a verificar ----
    function banner(vinfo) {
        if (!vinfo || !vinfo.enabled || vinfo.verified) return '';
        if (!vinfo.available) return `<section class="mi-card mi-vf"><p class="mi-note" style="margin:0" data-vf="loan-unavailable">${esc(T('vfb_unavailable'))}</p></section>`;
        return `<section class="mi-card mi-vf"><h2>${esc(T('vfb_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('vfb_text'))}</p><button type="button" class="mi-btn block" data-act="vf-go-me">${esc(T('vfb_go'))}</button></section>`;
    }

    // ---- Olvidé mi PIN: el enlace en «Entrar» y la pantalla ----
    function forgotLink() {
        if (!forgotAvailable()) return '';
        return `<button type="button" class="mi-btn ghost block" data-act="vf-forgot">${esc(T('vf_fg_link'))}</button><p class="mi-muted" style="margin:0">${esc(T('vf_fg_hint'))}</p>`;
    }
    function forgotView() {
        const F = V.forgot;
        const err = F.error ? `<p class="mi-err" role="alert">${esc(F.error)}</p>` : '';
        const back = `<button type="button" class="mi-btn ghost block" data-act="vf-forgot-back">${esc(T('vf_fg_back'))}</button>`;
        if (F.step === 'phone') {
            return `<main class="mi-main mi-vf"><h1>${esc(T('vf_fg_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('vf_fg_sub1'))}</p>
                <form class="mi-card mi-auth" id="mi-vf-fg1" novalidate>
                    ${H.phone ? H.phone.field({ scope: 'forgot', id: 'mi-vf-phone', label: T('vf_fg_phone') }) : `<div class="mi-field"><label for="mi-vf-phone">${esc(T('vf_fg_phone'))}</label><input id="mi-vf-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(F.phone)}" data-vf-field="fgPhone" required></div>`}
                    ${err}<button type="submit" class="mi-btn block" ${F.busy ? 'disabled' : ''}>${esc(T('vf_fg_send'))}</button>
                </form>${back}${H.langSwitch(true)}</main>`;
        }
        return `<main class="mi-main mi-vf"><h1>${esc(T('vf_fg_title'))}</h1><p class="mi-note" style="margin:0">${esc(T('vf_fg_sub2'))}</p>
            <form class="mi-card mi-auth" id="mi-vf-fg2" novalidate>
                <div class="mi-field"><label for="mi-vf-fgcode">${esc(T('vf_code'))}</label><input id="mi-vf-fgcode" class="mi-vf-code" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" value="${esc(F.code)}" data-vf-field="fgCode" required></div>
                <div class="mi-field"><label for="mi-vf-fgpin">${esc(T('vf_fg_pin'))}</label><input id="mi-vf-fgpin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="6" value="${esc(F.pin)}" data-vf-field="fgPin" required></div>
                <div class="mi-field"><label for="mi-vf-fgpin2">${esc(T('vf_fg_pin2'))}</label><input id="mi-vf-fgpin2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" maxlength="6" value="${esc(F.pin2)}" data-vf-field="fgPin2" required></div>
                ${err}<button type="submit" class="mi-btn block" ${F.busy ? 'disabled' : ''}>${esc(T('vf_fg_go'))}</button>
                <button type="button" class="mi-btn ghost block" data-act="vf-fg-resend" data-vf-resend="forgot" disabled>${esc(T('vf_resend'))}</button>
                <p class="mi-muted" style="margin:0">${esc(T('vf_fg_nomsg'))}</p>
            </form>
            <button type="button" class="mi-btn ghost block" data-act="vf-fg-other">${esc(T('vf_fg_other'))}</button>${back}${H.langSwitch(true)}</main>`;
    }

    // ---- acciones ----
    function focusLater(id) { setTimeout(() => { const el = document.getElementById(id); if (el) el.focus(); }, 0); }
    async function sendCode() {
        if (V.busy) return;
        V.busy = true; V.error = ''; H.render();
        try {
            const out = await H.api('POST', '/verify/phone/send', { lang: H.lang() });
            V.step = 'code'; V.code = ''; V.resendAt = Date.now() + (Number(out.resendIn) || 60) * 1000;
            focusLater('mi-vf-code');
        } catch (e) {
            if (sessionGone(e)) { H.fail(e); V.busy = false; return; }
            if (e && e.code === 'TOO_SOON') { V.step = 'code'; V.resendAt = Date.now() + (Number(e.retryIn) || 60) * 1000; }
            V.error = errText(e);
            if (e && ['VERIFY_OFF', 'VERIFY_NO_PROVIDER', 'ALREADY_VERIFIED'].includes(e.code)) H.reloadMe();
        }
        V.busy = false; H.render(); tick();
    }
    async function confirmCode() {
        if (V.busy) return;
        if (!/^\d{6}$/.test(V.code)) { V.error = T('e_BAD_CODE'); H.render(); tick(); return; }
        V.busy = true; V.error = ''; H.render();
        try {
            await H.api('POST', '/verify/phone/confirm', { code: V.code });
            Object.assign(V, fresh());
            H.toast(T('vf_done'));
            H.reloadMe();
            return;
        } catch (e) {
            if (sessionGone(e)) { H.fail(e); V.busy = false; return; }
            V.error = errText(e); V.code = '';
            if (e && e.code === 'NO_CODE') V.step = 'idle';
            if (e && e.code === 'BAD_CODE' && e.attemptsLeft === 0) V.step = 'idle';
            if (e && ['VERIFY_OFF', 'VERIFY_NO_PROVIDER', 'ALREADY_VERIFIED'].includes(e.code)) H.reloadMe();
        }
        V.busy = false; H.render(); tick();
    }
    async function forgotRequest() {
        const F = V.forgot;
        if (F.busy) return;
        let phone = digits(F.phone, 20);
        if (F.step === 'phone' && H.phone) { // primer paso: el número con los dígitos de su país (en «Pedir otro código» ya va armado en F.phone)
            const box = document.getElementById('mi-vf-phone'); const r = H.phone.resolve('forgot', box ? box.value : null);
            if (!r.ok) { F.error = r.message; H.render(); return; }
            phone = r.phone;
        }
        if (phone.length < 8) { F.error = T('e_PHONE'); H.render(); return; }
        F.busy = true; F.error = ''; H.render();
        try {
            const out = await H.api('POST', '/verify/reset/request', { phone, lang: H.lang() });
            F.phone = phone; F.step = 'code'; F.resendAt = Date.now() + (Number(out.resendIn) || 60) * 1000; F.code = ''; F.pin = ''; F.pin2 = '';
            focusLater('mi-vf-fgcode');
        } catch (e) {
            if (e && e.code === 'TOO_SOON') { F.phone = phone; F.step = 'code'; F.resendAt = Date.now() + (Number(e.retryIn) || 60) * 1000; focusLater('mi-vf-fgcode'); } else F.error = errText(e);
            if (e && ['VERIFY_OFF', 'VERIFY_NO_PROVIDER'].includes(e.code)) { await loadStatus(); S.authMode = 'login'; }
        }
        F.busy = false; H.render(); tick();
    }
    async function forgotConfirm() {
        const F = V.forgot;
        if (F.busy) return;
        if (!/^\d{6}$/.test(F.code)) { F.error = T('e_BAD_CODE'); H.render(); return; }
        if (!/^\d{4,6}$/.test(F.pin)) { F.error = T('e_PIN'); H.render(); return; }
        if (F.pin !== F.pin2) { F.error = T('e_PIN_MISMATCH'); H.render(); return; }
        F.busy = true; F.error = ''; H.render();
        try {
            await H.api('POST', '/verify/reset/confirm', { phone: F.phone, code: F.code, newPin: F.pin });
            V.forgot = freshForgot();
            S.authMode = 'login'; S.notice = T('vf_fg_done');
            H.render();
            return;
        } catch (e) {
            F.error = errText(e); F.code = ''; F.pin = ''; F.pin2 = '';
            if (e && ['VERIFY_OFF', 'VERIFY_NO_PROVIDER'].includes(e.code)) { await loadStatus(); S.authMode = 'login'; }
        }
        F.busy = false; H.render(); tick();
    }
    async function click(act) {
        if (act === 'vf-send' || act === 'vf-resend') await sendCode();
        else if (act === 'vf-forgot') { V.forgot = freshForgot(); S.authMode = 'forgot'; H.render(); focusLater('mi-vf-phone'); }
        else if (act === 'vf-forgot-back') { V.forgot = freshForgot(); S.authMode = 'login'; H.render(); }
        else if (act === 'vf-fg-other') { const keep = V.forgot; V.forgot = freshForgot(); V.forgot.phone = keep.phone; V.forgot.country = keep.country; V.forgot.national = keep.national; H.render(); focusLater('mi-vf-phone'); }
        else if (act === 'vf-fg-resend') await forgotRequest();
        else if (act === 'vf-go-me') { H.goMe(); }
    }
    function submit(form) {
        if (form.id === 'mi-vf-form') confirmCode();
        else if (form.id === 'mi-vf-fg1') forgotRequest();
        else if (form.id === 'mi-vf-fg2') forgotConfirm();
    }
    // Al escribir: solo números, y lo escrito se recuerda en la página (no en el aparato) para que un repintado no lo borre
    function input(event) {
        const t = event.target; const f = t.dataset ? t.dataset.vfField : '';
        if (!f) return false;
        if (f === 'code') { t.value = digits(t.value, 6); V.code = t.value; } else if (f === 'fgCode') { t.value = digits(t.value, 6); V.forgot.code = t.value; } else if (f === 'fgPin') { t.value = digits(t.value, 6); V.forgot.pin = t.value; } else if (f === 'fgPin2') { t.value = digits(t.value, 6); V.forgot.pin2 = t.value; } else if (f === 'fgPhone') { t.value = t.value.replace(/[^\d+\s()-]/g, ''); V.forgot.phone = t.value; }
        return true;
    }
    // La cuenta regresiva de «Pedir otro código»: se actualiza el botón sin repintar la pantalla (así no se pierde lo que se escribe)
    function tick() {
        document.querySelectorAll('[data-vf-resend]').forEach((btn) => {
            const at = btn.dataset.vfResend === 'forgot' ? V.forgot.resendAt : V.resendAt;
            const left = Math.max(0, Math.ceil((at - Date.now()) / 1000));
            btn.disabled = left > 0 || V.busy || V.forgot.busy;
            btn.textContent = left > 0 ? T('vf_resend_in', { n: left }) : T('vf_resend');
        });
    }
    setInterval(tick, 1000);

    return { visible, card, banner, recoverNote, forgotLink, forgotView, forgotAvailable, loadStatus, reset, click, submit, input, tick };
};
})();
