// ---------------------------------------------------------------------------
// Sesión única por cuenta (Daniel, 2026-12-10, maqueta «Sesión única por cuenta»). Lo comparten la Web y la App del equipo (AppConfig.js y Dashboard.js lo cargan; Login.html lo usa por AppConfig.js):
//   · SgnSession.login(url, payload): el inicio de sesión de login.js y de access-screen.js. Si el servidor contesta 409 SESSION_EXISTS (la cuenta ya tiene otra sesión abierta del mismo tipo) enseña el aviso
//     «Tu cuenta ya tiene una sesión abierta»; «Continuar aquí y cerrar la otra» repite el inicio de sesión confirmando (replaceSession: true) y «Cancelar» no entra ni toca la otra. Devuelve la respuesta final
//     de /api/auth/login, o null si la persona canceló o cambió su contraseña.
//   · Cualquier petición que reciba 401 SESSION_REPLACED / SESSION_REVOKED (la sesión se cerró porque se entró desde otro lugar, o por un cambio de contraseña) enseña «Tu sesión se cerró» en vez de dejar
//     la pantalla con errores sueltos. Además, con la pantalla abierta y a la vista, se pregunta cada ~60 s (GET /api/auth/session-status, que no renueva la sesión ni cuenta como actividad).
//   · «¿No fuiste tú? Cambia tu contraseña»: POST /api/auth/change-password (cierra todas las sesiones de la cuenta).
//   · «Acepto» (Privacidad y términos, Pieza 2): justo después de entrar, si SGN publicó un texto legal que la persona todavía no aceptó, LegalAccept.js enseña «Antes de continuar» (legalGate). Sin textos publicados no pasa nada.
// Los textos viven en i18n/{es,en}.json (main.session*), que este archivo pide solo cuando los necesita. La cola sin conexión de la App (AppOfflineSync.js) NO se toca: un 401 no se encola ni se borra.
// ---------------------------------------------------------------------------
(function sgnSessionGuard() {
    if (window.SgnSession) return;

    const SCRIPT_BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : '/';
    const POLL_MS = 60 * 1000;
    const apiUrl = (p) => (typeof window.apiUrl === 'function' ? window.apiUrl(p) : p);
    const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

    // --- Textos ---------------------------------------------------------------------------------------------------------
    const getLang = () => { try { const s = localStorage.getItem('lang'); return s === 'es' || s === 'en' ? s : 'en'; } catch { return 'en'; } };
    // Un diccionario por idioma: la pantalla de acceso cambia EN/ES sin recargar la página, y el aviso tiene que salir en el idioma que la persona tiene en ese momento.
    const dictPromises = {};
    function loadDict() {
        const lang = getLang();
        if (!dictPromises[lang]) {
            dictPromises[lang] = fetch(`${SCRIPT_BASE}i18n/${lang}.json`)
                .then((r) => (r.ok ? r.json() : {}))
                .then((j) => (j && j.main) || {})
                .catch(() => ({}));
        }
        return dictPromises[lang];
    }
    let dict = {};
    function tr(key, params) {
        const v = dict[key];
        if (typeof v !== 'string') return key;
        return v.replace(/\{(\w+)\}/g, (_, n) => (params && params[n] != null ? params[n] : `{${n}}`));
    }

    // --- Estilos (propios: el aviso sale en la pantalla de acceso, en el sistema y en la App) --------------------------------------
    function ensureStyle() {
        if (document.getElementById('sgn-session-style')) return;
        const css = `
.sgn-sess-shade{position:fixed;inset:0;background:rgba(42,34,54,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:2147483000;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.sgn-sess-dlg{width:min(440px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow-y:auto;background:#fff;color:#2a2236;border:1px solid #e4d3e9;border-radius:18px;padding:22px 22px 18px;box-shadow:0 18px 50px rgba(30,10,40,.35);box-sizing:border-box}
.sgn-sess-dlg *{box-sizing:border-box}
.sgn-sess-ic{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:20px;font-weight:700;background:#fbf0d9;color:#8a5a12;margin-bottom:10px}
.sgn-sess-ic.info{background:#f6ddf9;color:#b83fc6}
.sgn-sess-ic.ok{background:#ddf2e8;color:#1c7e54}
.sgn-sess-dlg h4{margin:0 0 6px;font-size:17px;font-weight:600;line-height:1.3}
.sgn-sess-dlg p{font-size:13.5px;line-height:1.5;color:#6a5f7c;margin:0 0 12px}
.sgn-sess-who{border:1px solid #e8c98a;background:#fbf0d9;border-radius:12px;padding:10px 12px;margin:0 0 14px;display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:center}
.sgn-sess-who.calm{border-color:#e4d3e9;background:#fbf5fc}
.sgn-sess-pic{width:34px;height:34px;border-radius:9px;background:#fff;display:grid;place-items:center;font-size:17px;border:1px solid #e4d3e9}
.sgn-sess-who b{display:block;font-size:13.5px;font-weight:600;color:#2a2236}
.sgn-sess-who span{display:block;font-size:12.5px;color:#6a5f7c;line-height:1.45}
.sgn-sess-btns{display:flex;flex-wrap:wrap;gap:8px}
.sgn-sess-btn{border-radius:10px;padding:10px 14px;font:inherit;font-size:13.5px;font-weight:600;border:1px solid #e4d3e9;background:#fff;color:#2a2236;cursor:pointer}
.sgn-sess-btn.pri{background:#b83fc6;border-color:#b83fc6;color:#fff}
.sgn-sess-btn:disabled{opacity:.6;cursor:default}
.sgn-sess-link{display:block;margin-top:12px;padding:0;border:0;background:none;font:inherit;font-size:12.5px;font-weight:500;color:#b83fc6;text-decoration:underline;text-underline-offset:2px;cursor:pointer;text-align:left}
.sgn-sess-field{display:block;margin:0 0 10px}
.sgn-sess-field span{display:block;font-size:12.5px;font-weight:600;margin-bottom:3px;color:#2a2236}
.sgn-sess-field input{width:100%;border:1px solid #d9c7df;border-radius:10px;padding:9px 12px;font:inherit;font-size:14px;background:#fff;color:#2a2236}
.sgn-sess-err{margin:0 0 10px;padding:8px 10px;border-radius:9px;background:#fbe1db;color:#b3321f;font-size:13px}
.sgn-sess-field input[inputmode=numeric],.sgn-sess-field input[autocomplete=one-time-code]{letter-spacing:.14em;font-variant-numeric:tabular-nums}
@media (max-width:480px){.sgn-sess-dlg{padding:18px 16px 14px}.sgn-sess-btn{flex:1 1 100%;text-align:center}}
@media (prefers-color-scheme:dark){
.sgn-sess-shade{background:rgba(8,5,12,.7)}
.sgn-sess-dlg{background:#241c2c;color:#f0e8f6;border-color:#42334f}
.sgn-sess-dlg p,.sgn-sess-who span{color:#b7a9c8}
.sgn-sess-ic{background:#3a2e17;color:#f0c77a}.sgn-sess-ic.info{background:#3a2442;color:#d060dd}.sgn-sess-ic.ok{background:#173528;color:#6fd3a6}
.sgn-sess-who{background:#3a2e17;border-color:#6a5424}.sgn-sess-who.calm{background:#2d2338;border-color:#42334f}
.sgn-sess-who b,.sgn-sess-field span{color:#f0e8f6}.sgn-sess-pic{background:#241c2c;border-color:#42334f}
.sgn-sess-btn{background:#241c2c;border-color:#42334f;color:#f0e8f6}.sgn-sess-btn.pri{background:#d060dd;border-color:#d060dd;color:#1a1420}
.sgn-sess-link{color:#d060dd}.sgn-sess-field input{background:#1a1420;border-color:#42334f;color:#f0e8f6}.sgn-sess-err{background:#3f1f1a;color:#f29a8b}
}`;
        const style = document.createElement('style');
        style.id = 'sgn-session-style';
        style.textContent = css;
        document.head.appendChild(style);
    }

    // --- Piezas de pantalla ---------------------------------------------------------------------------------------------
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }
    function button(label, className, onClick) {
        const b = el('button', `sgn-sess-btn${className ? ` ${className}` : ''}`, label);
        b.type = 'button';
        b.addEventListener('click', onClick);
        return b;
    }
    // Un solo aviso a la vez: abrir otro quita el anterior.
    let current = null;
    function showDialog(build, { onEscape } = {}) {
        ensureStyle();
        if (current) current.remove();
        const shade = el('div', 'sgn-sess-shade');
        const dlg = el('div', 'sgn-sess-dlg');
        dlg.setAttribute('role', 'alertdialog');
        dlg.setAttribute('aria-modal', 'true');
        shade.appendChild(dlg);
        build(dlg);
        const onKey = (event) => { if (event.key === 'Escape' && onEscape) onEscape(); };
        document.addEventListener('keydown', onKey);
        const origRemove = shade.remove.bind(shade);
        shade.remove = () => { document.removeEventListener('keydown', onKey); origRemove(); if (current === shade) current = null; };
        document.body.appendChild(shade);
        current = shade;
        const first = dlg.querySelector('input, .sgn-sess-btn.pri, .sgn-sess-btn');
        if (first) { try { first.focus({ preventScroll: true }); } catch { /* sin foco */ } }
        return shade;
    }

    // «Chrome en Windows» / «App en Android»: el servidor manda navegador y sistema por separado, el «en» lo pone el idioma de la interfaz.
    function deviceText(info) {
        if (!info) return tr('sessionDeviceUnknown');
        if (info.kind === 'app') return info.os ? tr('sessionDeviceApp', { os: info.os }) : tr('sessionDeviceAppOnly');
        if (info.browser && info.os) return tr('sessionDeviceBrowser', { browser: info.browser, os: info.os });
        if (info.browser) return tr('sessionDeviceBrowserOnly', { browser: info.browser });
        if (info.os) return tr('sessionDeviceOsOnly', { os: info.os });
        return tr('sessionDeviceUnknown');
    }
    const locale = () => (getLang() === 'es' ? 'es-MX' : 'en-US');
    const clock = (d) => d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
    // Las horas llegan en UTC (ISO) y se muestran en la hora del aparato.
    function whenText(iso) {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        const today = new Date();
        const sameDay = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
        return sameDay ? tr('sessionWhenToday', { time: clock(d) }) : tr('sessionWhenOtherDay', { date: d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }), time: clock(d) });
    }
    function agoText(iso) {
        const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
        if (!(minutes >= 0)) return '';
        if (minutes < 1) return tr('sessionAgoNow');
        if (minutes < 60) return tr('sessionAgoMin', { n: minutes });
        const hours = Math.round(minutes / 60);
        if (hours < 24) return tr('sessionAgoHour', { n: hours });
        return tr('sessionAgoDay', { n: Math.round(hours / 24) });
    }
    // La tarjeta de «la otra sesión» (o de la que cerró esta): dispositivo, última actividad / hora de inicio y dirección de red parcial.
    function whoCard(info, { calm, showLast }) {
        const card = el('div', `sgn-sess-who${calm ? ' calm' : ''}`);
        card.appendChild(el('div', 'sgn-sess-pic', info && info.kind === 'app' ? '📱' : '🖥'));
        const text = el('div');
        text.appendChild(el('b', null, deviceText(info)));
        if (info) {
            if (showLast && info.lastSeenAt) {
                const started = info.startedAt ? `${tr('sessionStartedAt', { when: whenText(info.startedAt) })}` : '';
                text.appendChild(el('span', null, `${tr('sessionLastActivity', { ago: agoText(info.lastSeenAt), time: clock(new Date(info.lastSeenAt)) })}${started ? ` · ${started}` : ''}`));
            } else if (info.startedAt) {
                text.appendChild(el('span', null, tr('sessionStartedLine', { when: whenText(info.startedAt) })));
            }
            if (info.ipPartial) text.appendChild(el('span', null, tr('sessionNetwork', { ip: info.ipPartial })));
        }
        card.appendChild(text);
        return card;
    }

    // --- «¿No fuiste tú? Cambia tu contraseña» ---------------------------------------------------------------------------
    // known = { username, password } cuando la persona ya los escribió en el inicio de sesión (no se vuelven a pedir). Devuelve una promesa: 'changed' o 'back'.
    function changePasswordPanel(dlg, known, { backLabel }) {
        return new Promise((resolve) => {
            dlg.textContent = '';
            dlg.appendChild(el('div', 'sgn-sess-ic info', '🔒'));
            dlg.appendChild(el('h4', null, tr('sessionChangeTitle')));
            dlg.appendChild(el('p', null, tr('sessionChangeBody')));
            const err = el('p', 'sgn-sess-err'); err.hidden = true; err.setAttribute('role', 'alert');
            const field = (labelKey, type, autocomplete) => {
                const label = el('label', 'sgn-sess-field');
                label.appendChild(el('span', null, tr(labelKey)));
                const input = el('input'); input.type = type; input.autocomplete = autocomplete; input.maxLength = 200;
                label.appendChild(input);
                dlg.appendChild(label);
                return input;
            };
            const userInput = known && known.username ? null : field('sessionChangeUser', 'text', 'username');
            const currentInput = known && known.password ? null : field('sessionChangeCurrent', 'password', 'current-password');
            const newInput = field('sessionChangeNew', 'password', 'new-password');
            const repeatInput = field('sessionChangeRepeat', 'password', 'new-password');
            dlg.appendChild(err);
            const btns = el('div', 'sgn-sess-btns');
            const submit = button(tr('sessionChangeSubmit'), 'pri', async () => {
                err.hidden = true;
                const username = known && known.username ? known.username : (userInput.value || '').trim();
                const password = known && known.password ? known.password : currentInput.value;
                if (!username || !password) { err.textContent = tr('sessionChangeBad'); err.hidden = false; return; }
                if (newInput.value.length < 8) { err.textContent = tr('sessionChangeShort'); err.hidden = false; return; }
                if (newInput.value !== repeatInput.value) { err.textContent = tr('sessionChangeMismatch'); err.hidden = false; return; }
                submit.disabled = true; submit.textContent = tr('sessionChangeSaving');
                try {
                    const res = await window.fetch(apiUrl('/api/auth/change-password'), {
                        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, password, newPassword: newInput.value }),
                    });
                    const body = await res.json().catch(() => ({}));
                    if (res.ok) { resolve('changed'); return; }
                    const code = body && body.code;
                    err.textContent = res.status === 429 ? tr('sessionChangeLimit')
                        : res.status === 401 ? tr('sessionChangeBad')
                            : res.status === 403 ? tr('sessionChangeBlocked')
                                : code === 'PASSWORD_SAME' ? tr('sessionChangeSame')
                                    : code === 'PASSWORD_SHORT' ? tr('sessionChangeShort') : tr('sessionChangeFailed');
                } catch { err.textContent = tr('sessionChangeFailed'); }
                err.hidden = false;
                submit.disabled = false; submit.textContent = tr('sessionChangeSubmit');
            });
            btns.append(submit, button(backLabel || tr('sessionChangeBack'), '', () => resolve('back')));
            dlg.appendChild(btns);
            dlg.querySelectorAll('input').forEach((input) => input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submit.click(); } }));
            (userInput || currentInput || newInput).focus();
        });
    }
    function changedPanel(dlg, onOk) {
        dlg.textContent = '';
        dlg.appendChild(el('div', 'sgn-sess-ic ok', '✓'));
        dlg.appendChild(el('h4', null, tr('sessionChangeDoneTitle')));
        dlg.appendChild(el('p', null, tr('sessionChangeDone')));
        const btns = el('div', 'sgn-sess-btns');
        btns.appendChild(button(tr('sessionOk'), 'pri', onOk));
        dlg.appendChild(btns);
        const b = dlg.querySelector('.sgn-sess-btn'); if (b) b.focus();
    }

    // --- El aviso al iniciar sesión ----------------------------------------------------------------------------------------------
    // Devuelve 'continue' | 'cancel' | 'changed'.
    async function confirmReplace({ other, credentials }) {
        dict = await loadDict();
        return new Promise((resolve) => {
            const isApp = !!(other && other.kind === 'app');
            let shade;
            const finish = (value) => { shade.remove(); resolve(value); };
            const build = (dlg) => {
                dlg.textContent = '';
                dlg.appendChild(el('div', 'sgn-sess-ic', '!'));
                dlg.appendChild(el('h4', null, tr(isApp ? 'sessionExistsTitleApp' : 'sessionExistsTitle')));
                dlg.appendChild(el('p', null, tr(isApp ? 'sessionExistsBodyApp' : 'sessionExistsBody')));
                dlg.appendChild(whoCard(other, { calm: false, showLast: true }));
                const btns = el('div', 'sgn-sess-btns');
                btns.append(button(tr('sessionContinueHere'), 'pri', () => finish('continue')), button(tr('sessionCancel'), '', () => finish('cancel')));
                dlg.appendChild(btns);
                const link = el('button', 'sgn-sess-link', tr('sessionNotYou')); link.type = 'button';
                link.addEventListener('click', async () => {
                    const result = await changePasswordPanel(dlg, credentials || null, {});
                    if (result === 'changed') changedPanel(dlg, () => finish('changed'));
                    else build(dlg);
                });
                dlg.appendChild(link);
            };
            shade = showDialog(build, { onEscape: () => finish('cancel') });
        });
    }

    // --- Doble verificación (2026-12-10): el segundo paso del inicio de sesión ------------------------------------------------
    // El servidor contesta 200 { twoFactorRequired, challenge } (sin sesión todavía) cuando la cuenta activó la doble verificación. Aquí se pide el código de la aplicación (o un código de recuperación),
    // se manda a /api/auth/2fa y, si además hay otra sesión abierta, sigue el aviso de siempre (el servidor devuelve un desafío ya verificado para confirmarlo sin pedir otro código).
    // Devuelve la Response final de /api/auth/2fa (la misma forma que /api/auth/login) o null si la persona canceló.
    async function twoFactorStep(url2fa, challenge, credentials) {
        dict = await loadDict();
        const post = (body) => window.fetch(url2fa, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ sessionPrompt: true, ...body }),
        });
        return new Promise((resolve) => {
            let shade;
            let useRecovery = false;
            let busy = false;
            const finish = (value) => { shade.remove(); resolve(value); };
            const fatal = (dlg, messageKey) => {
                dlg.textContent = '';
                dlg.appendChild(el('div', 'sgn-sess-ic', '!'));
                dlg.appendChild(el('h4', null, tr('twofaTitle')));
                const err = el('p', 'sgn-sess-err', tr(messageKey)); err.setAttribute('role', 'alert');
                dlg.appendChild(err);
                const btns = el('div', 'sgn-sess-btns');
                btns.appendChild(button(tr('twofaClose'), 'pri', () => finish(null)));
                dlg.appendChild(btns);
                const b = dlg.querySelector('.sgn-sess-btn'); if (b) b.focus();
            };
            const build = (dlg, errorText) => {
                dlg.textContent = '';
                dlg.appendChild(el('div', 'sgn-sess-ic info', '🔐'));
                dlg.appendChild(el('h4', null, tr('twofaTitle')));
                dlg.appendChild(el('p', null, tr(useRecovery ? 'twofaBodyRecovery' : 'twofaBody')));
                const label = el('label', 'sgn-sess-field');
                label.appendChild(el('span', null, tr(useRecovery ? 'twofaRecoveryLabel' : 'twofaCodeLabel')));
                const input = el('input');
                input.type = 'text'; input.autocomplete = 'one-time-code'; input.autocapitalize = 'off'; input.spellcheck = false;
                input.maxLength = useRecovery ? 14 : 7;
                input.inputMode = useRecovery ? 'text' : 'numeric';
                input.placeholder = useRecovery ? 'XXXXX-XXXXX' : '123456';
                label.appendChild(input);
                dlg.appendChild(label);
                const err = el('p', 'sgn-sess-err', errorText || ''); err.hidden = !errorText; err.setAttribute('role', 'alert');
                dlg.appendChild(err);
                const btns = el('div', 'sgn-sess-btns');
                const submit = button(tr('twofaVerify'), 'pri', async () => {
                    const value = input.value.trim();
                    if (!value) { err.textContent = tr('twofaEmpty'); err.hidden = false; input.focus(); return; }
                    if (busy) return;
                    busy = true; submit.disabled = true; submit.textContent = tr('twofaVerifying'); err.hidden = true;
                    let res;
                    try { res = await post({ challenge, ...(useRecovery ? { recoveryCode: value } : { code: value }) }); } catch { busy = false; build(dlg, tr('twofaNetwork')); return; }
                    busy = false;
                    if (res.ok) { finish(res); return; }
                    const body = await res.clone().json().catch(() => null) || {};
                    if (res.status === 409 && body.code === 'SESSION_EXISTS' && body.challenge) {
                        const choice = await confirmReplace({ other: body.other, credentials });
                        if (choice === 'continue') { try { resolve(await post({ challenge: body.challenge, replaceSession: true })); } catch { resolve(null); } } else resolve(null);
                        return;
                    }
                    if (res.status === 401 && body.code === 'TWOFA_BAD_CODE') {
                        if (body.attemptsLeft === 0) { fatal(dlg, 'twofaTooMany'); return; }
                        build(dlg, body.attemptsLeft > 0 ? tr('twofaBadLeft', { n: body.attemptsLeft }) : tr('twofaBad'));
                        return;
                    }
                    fatal(dlg, res.status === 429 || body.code === 'TWOFA_LOCKED' ? 'twofaLocked' : body.code === 'TWOFA_CHALLENGE' ? 'twofaExpired' : 'twofaFailed');
                });
                btns.append(submit, button(tr('sessionCancel'), '', () => finish(null)));
                dlg.appendChild(btns);
                const toggle = el('button', 'sgn-sess-link', tr(useRecovery ? 'twofaUseApp' : 'twofaUseRecovery')); toggle.type = 'button';
                toggle.addEventListener('click', () => { useRecovery = !useRecovery; build(dlg); });
                dlg.appendChild(toggle);
                input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submit.click(); } });
                input.focus();
            };
            shade = showDialog((dlg) => build(dlg), { onEscape: () => finish(null) });
        });
    }

    // --- Doble verificación OBLIGATORIA para administradoras (2026-12-10): activarla en el propio inicio de sesión ----------------------------------------------
    // El servidor contesta 200 { twoFactorSetupRequired, challenge } (contraseña correcta, cuenta administradora sin la doble verificación, todavía sin sesión). Aquí se carga AccountSecurity.js (que dibuja la
    // activación: QR, primer código y códigos de recuperación) y, cuando termina, se entra con el desafío ya verificado que devuelve el servidor (con el aviso de «otra sesión abierta» de siempre).
    function loadAccountSecurity() {
        if (window.SgnAccountSecurity && window.SgnAccountSecurity.enrollAtLogin) return Promise.resolve(true);
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = `${SCRIPT_BASE}AccountSecurity.js`;
            script.onload = () => resolve(!!(window.SgnAccountSecurity && window.SgnAccountSecurity.enrollAtLogin));
            script.onerror = () => resolve(false);
            document.head.appendChild(script);
        });
    }
    function notice(messageKey) {
        return new Promise((resolve) => {
            let shade;
            const finish = () => { shade.remove(); resolve(); };
            shade = showDialog((dlg) => {
                dlg.appendChild(el('div', 'sgn-sess-ic', '!'));
                dlg.appendChild(el('h4', null, tr('twofaSetupTitle')));
                const err = el('p', 'sgn-sess-err', tr(messageKey)); err.setAttribute('role', 'alert');
                dlg.appendChild(err);
                const btns = el('div', 'sgn-sess-btns');
                btns.appendChild(button(tr('twofaClose'), 'pri', finish));
                dlg.appendChild(btns);
            }, { onEscape: finish });
        });
    }
    // Entra con un desafío ya verificado ('ok'). Devuelve la Response de /api/auth/2fa (la misma forma que /api/auth/login) o null si la persona no continuó.
    async function finishVerified(url2fa, challenge, credentials) {
        const post = (body) => window.fetch(url2fa, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ sessionPrompt: true, ...body }),
        });
        let res;
        try { res = await post({ challenge }); } catch { return null; }
        if (res.ok) return res;
        const body = await res.clone().json().catch(() => null) || {};
        if (res.status === 409 && body.code === 'SESSION_EXISTS' && body.challenge) {
            const choice = await confirmReplace({ other: body.other, credentials });
            if (choice !== 'continue') return null;
            try { return await post({ challenge: body.challenge, replaceSession: true }); } catch { return null; }
        }
        return res;
    }
    async function twoFactorSetupStep(url2fa, challenge, credentials) {
        dict = await loadDict();
        if (!(await loadAccountSecurity())) { await notice('twofaSetupLoadFailed'); return null; }
        const verified = await window.SgnAccountSecurity.enrollAtLogin({ challenge });
        if (!verified) return null;
        return finishVerified(url2fa, verified, credentials);
    }

    // El inicio de sesión con el aviso incluido. url = la de /auth/login ya resuelta (apiUrl / API_BASE); devuelve la Response final o null si la persona no continuó.
    async function loginCore(url, payload) {
        const send = (replaceSession) => window.fetch(url, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            // sessionPrompt: esta pantalla sabe enseñar el aviso (los clientes viejos no lo mandan y el servidor los deja entrar reemplazando). twoFactor: sabe pedir el código de la doble verificación (sin él, el servidor no deja entrar a una cuenta que la tenga activa).
            body: JSON.stringify({ ...payload, sessionPrompt: true, twoFactor: true, ...(replaceSession ? { replaceSession: true } : {}) }),
        });
        const res = await send(false);
        if (res.status === 200) {
            const data = await res.clone().json().catch(() => null);
            if (data && data.twoFactorRequired && data.challenge) return twoFactorStep(url.replace(/\/login(?=[?#]|$)/, '/2fa'), data.challenge, { username: payload.username, password: payload.password });
            if (data && data.twoFactorSetupRequired && data.challenge) return twoFactorSetupStep(url.replace(/\/login(?=[?#]|$)/, '/2fa'), data.challenge, { username: payload.username, password: payload.password });
            return res;
        }
        if (res.status !== 409) return res;
        const body = await res.clone().json().catch(() => null);
        if (!body || body.code !== 'SESSION_EXISTS') return res;
        const choice = await confirmReplace({ other: body.other, credentials: { username: payload.username, password: payload.password } });
        return choice === 'continue' ? send(true) : null;
    }

    // --- «Acepto» (Privacidad y términos, Pieza 2) ---------------------------------------------------------------------------------
    // Justo después de entrar (y también en la entrada con huella de la App) se pregunta qué textos legales faltan por aceptar. Sin textos publicados el servidor contesta «nada pendiente» y esto no hace nada
    // (sin pantalla, sin demora visible). Con algo pendiente, LegalAccept.js (se carga solo entonces) enseña «Antes de continuar»; si la persona elige «Salir» se cierra la sesión recién abierta.
    // Un fallo técnico (sin conexión, archivo que no carga, respuesta rara) NUNCA bloquea la entrada. Devuelve 'ok' (seguir) o 'out' (la persona salió: no se entra).
    function loadLegalAccept() {
        if (window.SgnLegalAccept) return Promise.resolve(true);
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = `${SCRIPT_BASE}LegalAccept.js`;
            script.onload = () => resolve(!!window.SgnLegalAccept);
            script.onerror = () => resolve(false);
            document.head.appendChild(script);
        });
    }
    // sessionStorage 'sgn_legal_ok': esta pestaña ya pasó por «Antes de continuar» (o no había nada pendiente). Las pantallas del sistema solo vuelven a preguntar si la pestaña NO lo trae (quien abre una pantalla escribiendo
    // la dirección a mano, sin pasar por el inicio de sesión); a media sesión, un texto nuevo no interrumpe: avisa la campana y se pide en el siguiente inicio de sesión.
    const LEGAL_FLAG = 'sgn_legal_ok';
    const markLegalOk = () => { try { sessionStorage.setItem(LEGAL_FLAG, '1'); } catch { /* ignorar */ } };
    async function legalGate(opts) {
        try {
            // fetch SIN la vigilancia de sesión (previousFetch): en la pantalla de acceso no debe arrancar la revisión de cada minuto
            const res = await previousFetch(apiUrl('/api/me/legal'), { credentials: 'include', cache: 'no-store' });
            if (!res.ok) return 'ok';
            const state = await res.json().catch(() => null);
            if (!state || !Array.isArray(state.pending)) return 'ok';
            if (!state.pending.length) { markLegalOk(); return 'ok'; }
            dict = await loadDict();
            if (!(await loadLegalAccept())) return 'ok';
            const csrf = opts && opts.csrf ? opts.csrf : '';
            const result = await window.SgnLegalAccept.ask({ mode: 'login', state, csrf });
            if (result !== 'out') { markLegalOk(); return 'ok'; }
            try { await previousFetch(apiUrl('/api/auth/logout'), { method: 'POST', credentials: 'include' }); } catch { /* sin conexión: la sesión vence sola */ }
            try { localStorage.removeItem('sgn_csrf_token'); sessionStorage.removeItem(LEGAL_FLAG); } catch { /* ignorar */ }
            return 'out';
        } catch { return 'ok'; }
    }
    // Una pantalla del sistema (Web o App) que se abre en una pestaña que no pasó por el inicio de sesión (la dirección escrita a mano, o una sesión que ya estaba abierta cuando SGN publicó el texto y se abre en pestaña nueva):
    // se hace la misma pregunta una vez. Nunca en la pantalla de acceso (ahí lo hace el inicio de sesión) ni sin sesión (el servidor contesta 401 y no pasa nada).
    function legalPageCheck() {
        try {
            if (/(^|\/)login\.html$/i.test(window.location.pathname) || window.SgnNoLegalGate) return;
            if (sessionStorage.getItem(LEGAL_FLAG)) return;
        } catch { return; }
        legalGate({}).then((result) => { if (result === 'out') window.location.replace('Login.html'); });
    }
    // Desde la campana y «Seguridad de mi cuenta»: la misma pantalla con «Ahora no». Devuelve 'accepted' o 'later'.
    async function legalReview() {
        try {
            dict = await loadDict();
            if (!(await loadLegalAccept())) return 'later';
            return await window.SgnLegalAccept.ask({ mode: 'review' });
        } catch { return 'later'; }
    }
    // login() = el inicio de sesión de siempre + «Acepto». Con la respuesta OK se lee el token CSRF de una copia (la Response original sigue intacta para login.js y access-screen.js).
    async function login(url, payload) {
        const res = await loginCore(url, payload);
        if (!res || !res.ok) return res;
        const data = await res.clone().json().catch(() => null);
        const gate = await legalGate({ csrf: data && data.csrfToken });
        return gate === 'out' ? null : res;
    }

    // --- «Tu sesión se cerró» ------------------------------------------------------------------------------------------------------
    let closedShown = false;
    async function showClosed(body) {
        if (closedShown) return;
        closedShown = true;
        stopPolling();
        dict = await loadDict();
        const replaced = body && body.code === 'SESSION_REPLACED';
        const by = replaced && body.by ? body.by : null;
        const isApp = !!(by && by.kind === 'app') || isNative();
        const goLogin = () => { window.Capacitor?.Plugins?.SgnWidget?.clear().catch(() => {}); window.location.replace('Login.html'); };
        showDialog((dlg) => {
            const draw = () => {
                dlg.textContent = '';
                dlg.appendChild(el('div', 'sgn-sess-ic info', '⎋'));
                dlg.appendChild(el('h4', null, tr(replaced ? 'sessionClosedTitle' : 'sessionRevokedTitle')));
                dlg.appendChild(el('p', null, tr(replaced ? (isApp ? 'sessionClosedBodyApp' : 'sessionClosedBody') : 'sessionRevokedBody')));
                if (by) dlg.appendChild(whoCard(by, { calm: true, showLast: false }));
                const btns = el('div', 'sgn-sess-btns');
                btns.appendChild(button(tr('sessionSignInAgain'), 'pri', goLogin));
                dlg.appendChild(btns);
                if (replaced) {
                    const link = el('button', 'sgn-sess-link', tr('sessionNotYou')); link.type = 'button';
                    link.addEventListener('click', async () => {
                        const result = await changePasswordPanel(dlg, null, {});
                        if (result === 'changed') changedPanel(dlg, goLogin); else draw();
                    });
                    dlg.appendChild(link);
                }
            };
            draw();
        });
    }

    // --- Vigilancia: cualquier 401 con motivo de sesión + la revisión de cada minuto -----------------------------------------------
    const isOwnApi = (url) => { try { return new URL(url, window.location.href).pathname.startsWith('/api/'); } catch { return false; } };
    let pollTimer = null;
    let lastCheck = 0;
    async function check() {
        if (closedShown || document.visibilityState !== 'visible') return;
        lastCheck = Date.now();
        try { await window.fetch(apiUrl('/api/auth/session-status'), { credentials: 'include', cache: 'no-store' }); } catch { /* sin conexión: se vuelve a intentar al minuto */ }
    }
    function startPolling() {
        if (pollTimer || closedShown) return;
        pollTimer = setInterval(check, POLL_MS);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && Date.now() - lastCheck > POLL_MS / 2) check();
        });
    }
    function stopPolling() {
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    }

    const previousFetch = window.fetch.bind(window);
    window.fetch = async function sgnSessionFetch(...args) {
        const res = await previousFetch(...args);
        try {
            const input = args[0];
            const url = typeof input === 'string' ? input : (input && input.url) || '';
            if (res.status === 401 && isOwnApi(url)) {
                const body = await res.clone().json().catch(() => null);
                // En la pantalla de acceso no se enseña «Tu sesión se cerró»: ahí la persona ya está a punto de iniciar sesión (y el botón de «Iniciar sesión de nuevo» recargaría la misma pantalla).
                const onLoginScreen = !!(document.getElementById('login-form') || document.getElementById('access-screen'));
                if (body && !onLoginScreen && (body.code === 'SESSION_REPLACED' || body.code === 'SESSION_REVOKED')) showClosed(body);
            } else if (res.ok && !pollTimer && isOwnApi(url) && !/\/api\/auth\//.test(url)) {
                startPolling(); // ya sabemos que esta pantalla tiene sesión
            }
        } catch { /* la vigilancia nunca rompe una petición */ }
        return res;
    };

    // ui: las piezas de pantalla y los textos que reutiliza AccountSecurity.js («Seguridad de mi cuenta»); ready() carga el diccionario del idioma de la pantalla.
    const ui = { el, button, showDialog, whoCard, deviceText, whenText, agoText, apiUrl, getLang, locale, tr: (key, params) => tr(key, params), ready: async () => { dict = await loadDict(); } };
    window.SgnSession = { login, confirmReplace, showClosed, ui, legalGate, legalReview };
    // (al final: legalGate usa previousFetch, que se define arriba) la revisión de «Acepto» de las pantallas abiertas sin pasar por el inicio de sesión
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', legalPageCheck); else legalPageCheck();
})();
