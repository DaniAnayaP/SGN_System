// ---------------------------------------------------------------------------
// «Seguridad de mi cuenta» (Daniel, 2026-12-10): la doble verificación (2FA) voluntaria y «Mis sesiones». Lo comparten la Web (el menú de usuario de Dashboard.js) y la App (Datos de usuario de AppInicio.js);
// se carga solo cuando la persona toca el botón (window.SgnAccountSecurity.open()), así no hay que tocar las páginas.
//   · Verificación en dos pasos: estado, activar (QR + clave a mano + primer código + 8 códigos de recuperación que se ven UNA vez) y desactivar (contraseña + código).
//   · Mis sesiones: las sesiones abiertas de la propia cuenta (la Web y la App), «Esta sesión» marcada, y «Cerrar» en cada una.
//   · Últimos movimientos: los 10 más recientes del historial de seguridad de la cuenta.
// Reutiliza las piezas de pantalla y los textos de SessionGuard.js (window.SgnSession.ui); los textos viven en i18n/{es,en}.json (main.acct* / main.twofa*).
// ---------------------------------------------------------------------------
(function sgnAccountSecurity() {
    if (window.SgnAccountSecurity) return;

    let ui = null;
    let shade = null;
    let lockClose = false; // mientras se enseñan los códigos de recuperación no se cierra con Escape (se verían una sola vez)
    let focusAfter = null; // 'privacy' = al abrir, bajar hasta el bloque «Privacidad» (botón «Privacidad y términos» de la App del equipo)
    const tr = (key, params) => ui.tr(key, params);
    const el = (tag, className, text) => ui.el(tag, className, text);

    function ensureStyle() {
        if (document.getElementById('sgn-acct-style')) return;
        const css = `
.sgn-sess-dlg.sgn-acct-dlg{width:min(540px,100%)}
.sgn-acct-head{display:flex;align-items:center;gap:10px;margin-bottom:6px}
.sgn-acct-head .sgn-sess-ic{margin:0;flex-shrink:0}
.sgn-acct-head h4{margin:0}
.sgn-acct-sec{border-top:1px solid #e4d3e9;padding-top:12px;margin-top:14px}
.sgn-acct-sec:first-of-type{border-top:0;padding-top:0;margin-top:8px}
.sgn-acct-sec h5{margin:0 0 6px;font-size:14.5px;font-weight:600;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.sgn-acct-sec p{margin:0 0 10px}
.sgn-acct-badge{display:inline-block;font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:999px;background:#f6ddf9;color:#8d2f99}
.sgn-acct-badge.on{background:#ddf2e8;color:#1c7e54}
.sgn-acct-badge.off{background:#f1ecf4;color:#6a5f7c}
.sgn-acct-muted{color:#6a5f7c;font-size:13px}
.sgn-acct-row{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}
.sgn-acct-row .sgn-sess-who{margin:0}
.sgn-acct-row .sgn-sess-btns{justify-content:flex-start}
.sgn-sess-who b .sgn-acct-this{display:inline-block;margin-left:6px;font-size:11px;font-weight:600;line-height:1.5;padding:0 8px;border-radius:999px;background:#b83fc6;color:#fff;vertical-align:1px}
.sgn-acct-qr{display:block;width:200px;height:200px;margin:4px auto 10px;background:#fff;padding:6px;border-radius:12px;border:1px solid #e4d3e9;image-rendering:pixelated}
.sgn-acct-key{display:block;margin:0 0 12px;padding:8px 10px;border-radius:10px;background:#f6f0f8;font:600 14px/1.5 ui-monospace,Consolas,Menlo,monospace;letter-spacing:.06em;word-break:break-all;user-select:all;text-align:center}
.sgn-acct-codes{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px;padding:0;list-style:none}
.sgn-acct-codes li{padding:8px 6px;border-radius:10px;background:#f6f0f8;text-align:center;font:600 14px/1.3 ui-monospace,Consolas,Menlo,monospace;letter-spacing:.05em;user-select:all}
.sgn-acct-check{display:flex;gap:8px;align-items:flex-start;margin:0 0 12px;font-size:13.5px;line-height:1.4}
.sgn-acct-check input{margin-top:2px;flex-shrink:0}
.sgn-acct-events{margin:0;padding:0;list-style:none}
.sgn-acct-events li{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid #f0e6f3;font-size:12.5px;line-height:1.4}
.sgn-acct-events li:last-child{border-bottom:0}
.sgn-acct-events b{font-weight:600}
.sgn-acct-events span{color:#6a5f7c;text-align:right;flex-shrink:0}
.sgn-acct-ok{margin:0 0 10px;padding:8px 10px;border-radius:9px;background:#ddf2e8;color:#14603f;font-size:13px}
.sgn-acct-foot{display:flex;justify-content:flex-end;margin-top:16px}
.sgn-acct-priv-links{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 4px}
.sgn-acct-priv-links a{color:#8d2f99;font-weight:600;font-size:13.5px}
.sgn-acct-req{margin-top:12px;padding-top:10px;border-top:1px dashed #e4d3e9}
.sgn-acct-req-item{padding:7px 0;border-bottom:1px solid #f0e6f3;font-size:12.5px;line-height:1.4}
.sgn-acct-req-item:last-child{border-bottom:0}
.sgn-acct-req-item div{display:flex;justify-content:space-between;gap:12px}
.sgn-acct-req-item span{color:#6a5f7c;flex-shrink:0}
.sgn-acct-req-item p{margin:4px 0 0;color:#6a5f7c;white-space:pre-wrap}
.sgn-sess-field textarea{width:100%;border:1px solid #d9c7df;border-radius:10px;padding:9px 12px;font:inherit;font-size:14px;background:#fff;color:#2a2236;resize:vertical;min-height:72px}
@media (max-width:480px){.sgn-acct-req-item div{flex-direction:column;gap:0}.sgn-acct-events li{flex-direction:column;gap:0}.sgn-acct-events span{text-align:left}.sgn-acct-foot .sgn-sess-btn{flex:1 1 100%}}
@media (prefers-color-scheme:dark){
.sgn-acct-sec{border-top-color:#42334f}
.sgn-acct-badge{background:#3a2442;color:#d060dd}.sgn-acct-badge.on{background:#173528;color:#6fd3a6}.sgn-acct-badge.off{background:#2d2338;color:#b7a9c8}
.sgn-acct-muted,.sgn-acct-events span,.sgn-acct-req-item span,.sgn-acct-req-item p{color:#b7a9c8}
.sgn-acct-req{border-top-color:#42334f}.sgn-acct-req-item{border-bottom-color:#33283f}.sgn-sess-field textarea{background:#1a1420;border-color:#42334f;color:#f0e8f6}
.sgn-sess-who b .sgn-acct-this{background:#d060dd;color:#1a1420}
.sgn-acct-qr{border-color:#42334f}
.sgn-acct-key,.sgn-acct-codes li{background:#2d2338;color:#f0e8f6}
.sgn-acct-events li{border-bottom-color:#33283f}
.sgn-acct-ok{background:#173528;color:#6fd3a6}
.sgn-acct-priv-links a{color:#d060dd}
}`;
        const style = document.createElement('style');
        style.id = 'sgn-acct-style';
        style.textContent = css;
        document.head.appendChild(style);
    }

    // --- Red ------------------------------------------------------------------------------------------------------------
    async function api(method, path, body) {
        const res = await window.fetch(ui.apiUrl(path), {
            method, credentials: 'include', cache: 'no-store',
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined,
        });
        let data = null;
        try { data = await res.json(); } catch { /* sin cuerpo */ }
        return { ok: res.ok, status: res.status, data: data || {} };
    }
    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); return true; } catch { /* sigue con el respaldo */ }
        try {
            const area = document.createElement('textarea');
            area.value = text; area.setAttribute('readonly', ''); area.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
            document.body.appendChild(area); area.select();
            const done = document.execCommand('copy');
            area.remove();
            return !!done;
        } catch { return false; }
    }
    const close = () => { if (shade) { shade.remove(); shade = null; } lockClose = false; };

    // --- Piezas ---------------------------------------------------------------------------------------------------------
    function header(dlg, titleKey, icon) {
        const head = el('div', 'sgn-acct-head');
        head.appendChild(el('div', 'sgn-sess-ic info', icon || '🛡'));
        head.appendChild(el('h4', null, tr(titleKey)));
        dlg.appendChild(head);
    }
    function errorLine(dlg, text) {
        const err = el('p', 'sgn-sess-err', text || ''); err.hidden = !text; err.setAttribute('role', 'alert');
        dlg.appendChild(err);
        return err;
    }
    const setError = (err, text) => { err.textContent = text; err.hidden = !text; };
    function field(dlg, labelKey, { type = 'text', autocomplete = 'off', max = 200, inputMode = '', placeholder = '' } = {}) {
        const label = el('label', 'sgn-sess-field');
        label.appendChild(el('span', null, tr(labelKey)));
        const input = el('input');
        input.type = type; input.autocomplete = autocomplete; input.maxLength = max; input.autocapitalize = 'off'; input.spellcheck = false;
        if (inputMode) input.inputMode = inputMode;
        if (placeholder) input.placeholder = placeholder;
        label.appendChild(input);
        dlg.appendChild(label);
        return input;
    }
    const withHelp = (node, key) => { node.setAttribute('data-help-key', key); return node; };
    const submitOnEnter = (inputs, submit) => inputs.forEach((input) => input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submit.click(); } }));

    // --- Vista principal ------------------------------------------------------------------------------------------------
    async function renderMain(dlg, note) {
        lockClose = false;
        dlg.textContent = '';
        header(dlg, 'acctTitle');
        dlg.appendChild(el('p', 'sgn-acct-muted', tr('acctLoading')));
        let st; let ss; let legal = null; let mine = null; let reqs = null; // «legal» = qué textos legales ya publicó SGN (si no contesta, el bloque «Privacidad» simplemente no sale); «mine» = lo que esta persona ya aceptó y lo que le falta
        try { [st, ss, legal, mine, reqs] = await Promise.all([api('GET', '/api/me/2fa'), api('GET', '/api/me/sessions'), api('GET', '/api/public/legal').catch(() => null), api('GET', '/api/me/legal').catch(() => null), api('GET', '/api/me/privacy-requests').catch(() => null)]); } catch { st = null; ss = null; }
        if (!dlg.isConnected) return;
        dlg.textContent = '';
        header(dlg, 'acctTitle');
        if (!st || !ss || !st.ok || !ss.ok) {
            dlg.appendChild(el('p', 'sgn-sess-err', tr('acctLoadError')));
            const foot = el('div', 'sgn-acct-foot');
            foot.appendChild(ui.button(tr('acctClose'), 'pri', close));
            dlg.appendChild(foot);
            return;
        }
        if (note) dlg.appendChild(el('p', 'sgn-acct-ok', note));
        dlg.appendChild(twoFactorSection(dlg, st.data));
        dlg.appendChild(sessionsSection(dlg, ss.data));
        dlg.appendChild(eventsSection(ss.data));
        const priv = privacySection(dlg, legal, mine, reqs);
        if (priv) dlg.appendChild(priv);
        // Pieza 4: el botón «Privacidad y términos» de la App del equipo abre este mismo diálogo ya parado en el bloque «Privacidad»
        if (focusAfter === 'privacy') { focusAfter = null; if (priv) priv.scrollIntoView({ block: 'start' }); }
        const foot = el('div', 'sgn-acct-foot');
        foot.appendChild(ui.button(tr('acctClose'), 'pri', close));
        dlg.appendChild(foot);
    }

    function twoFactorSection(dlg, status) {
        const sec = withHelp(el('section', 'sgn-acct-sec'), 'acct2fa');
        const title = el('h5', null, tr('acct2faTitle'));
        title.appendChild(el('span', `sgn-acct-badge ${status.enabled ? 'on' : 'off'}`, tr(status.enabled ? 'acct2faOn' : 'acct2faOff')));
        sec.appendChild(title);
        if (status.enabled) {
            sec.appendChild(el('p', 'sgn-acct-muted', tr('acct2faOnText', { when: status.enabledAt ? ui.whenText(status.enabledAt) : '' })));
            sec.appendChild(el('p', 'sgn-acct-muted', tr(status.recoveryRemaining <= 2 ? 'acct2faRecoveryLow' : 'acct2faRecoveryLeft', { n: status.recoveryRemaining })));
        } else {
            sec.appendChild(el('p', 'sgn-acct-muted', tr(status.offered ? 'acct2faRecommended' : 'acct2faOffText')));
        }
        // Obligatoria para las cuentas administradoras: no se puede desactivar (el servidor tampoco lo permite); sí se pueden renovar los códigos de recuperación.
        if (status.required) sec.appendChild(el('p', 'sgn-acct-muted', tr('acct2faRequiredText')));
        const btns = el('div', 'sgn-sess-btns');
        if (status.enabled) {
            if (!status.required) btns.appendChild(withHelp(ui.button(tr('acct2faDisable'), '', () => renderDisable(dlg)), 'acct2faToggle'));
            btns.appendChild(withHelp(ui.button(tr('acct2faRenew'), '', () => renderRenew(dlg)), 'acct2faRenew'));
        } else {
            btns.appendChild(withHelp(ui.button(tr('acct2faEnable'), 'pri', () => renderEnroll(dlg)), 'acct2faToggle'));
        }
        sec.appendChild(btns);
        return sec;
    }

    // --- Activar: QR + primer código ------------------------------------------------------------------------------------
    // flow = qué hacer en cada paso. El de la sesión (por omisión) usa /api/me/2fa/* y vuelve a «Seguridad de mi cuenta»; el del inicio de sesión (obligatoria para administradoras, ver enrollAtLogin) usa
    // /api/auth/2fa/* con el desafío de activación y, al terminar, entrega el desafío para entrar.
    const sessionFlow = (dlg) => ({
        titleKey: 'acctEnrollTitle',
        introKey: '',
        cancelKey: 'sessionCancel',
        setup: () => api('POST', '/api/me/2fa/setup', {}),
        enable: (code) => api('POST', '/api/me/2fa/enable', { code }),
        back: () => renderMain(dlg),
        done: () => renderMain(dlg, tr('acct2faEnabledNote')),
        alreadyOn: () => renderMain(dlg),
        expired: () => renderMain(dlg),
    });
    async function renderEnroll(dlg, flow = sessionFlow(dlg)) {
        dlg.textContent = '';
        header(dlg, flow.titleKey, '🔐');
        dlg.appendChild(el('p', 'sgn-acct-muted', tr('acctLoading')));
        let setup;
        try { setup = await flow.setup(); } catch { setup = null; }
        if (!dlg.isConnected) return;
        if (!setup || !setup.ok) { if (setup && setup.status === 401) flow.expired(); else flow.back(); return; }
        dlg.textContent = '';
        header(dlg, flow.titleKey, '🔐');
        if (flow.introKey) dlg.appendChild(el('p', null, tr(flow.introKey)));
        dlg.appendChild(el('p', null, tr('acctEnrollStep1')));
        const qr = el('img', 'sgn-acct-qr');
        qr.src = setup.data.qr; qr.alt = tr('acctEnrollQrAlt'); qr.width = 200; qr.height = 200;
        dlg.appendChild(qr);
        dlg.appendChild(el('p', 'sgn-acct-muted', tr('acctEnrollManual')));
        dlg.appendChild(el('code', 'sgn-acct-key', String(setup.data.secret || '').replace(/(.{4})/g, '$1 ').trim()));
        dlg.appendChild(el('p', null, tr('acctEnrollStep2')));
        const input = field(dlg, 'acctEnrollCode', { autocomplete: 'one-time-code', max: 7, inputMode: 'numeric', placeholder: '123456' });
        const err = errorLine(dlg, '');
        const btns = el('div', 'sgn-sess-btns');
        const confirm = ui.button(tr('acctEnrollConfirm'), 'pri', async () => {
            const code = input.value.trim();
            if (!code) { setError(err, tr('twofaEmpty')); input.focus(); return; }
            confirm.disabled = true; confirm.textContent = tr('twofaVerifying'); setError(err, '');
            let out;
            try { out = await flow.enable(code); } catch { out = null; }
            if (out && out.ok && Array.isArray(out.data.recoveryCodes)) { renderRecovery(dlg, out.data.recoveryCodes, flow, out.data); return; }
            confirm.disabled = false; confirm.textContent = tr('acctEnrollConfirm');
            if (out && out.status === 409) { flow.alreadyOn(); return; }
            if (out && (out.status === 401 || (out.status === 400 && out.data.code === 'TWOFA_BAD_CODE' && out.data.attemptsLeft === 0))) { flow.expired(); return; } // el desafío venció o se gastaron sus intentos
            setError(err, !out ? tr('twofaNetwork') : out.status === 429 ? tr('twofaLocked') : out.status === 400 && out.data.code === 'TWOFA_BAD_CODE' ? tr('acctEnrollBad') : tr('twofaFailed'));
            input.select();
        });
        btns.append(confirm, ui.button(tr(flow.cancelKey), '', () => flow.back()));
        dlg.appendChild(btns);
        submitOnEnter([input], confirm);
        input.focus();
    }

    // --- Los 8 códigos de recuperación (se ven una sola vez) -------------------------------------------------------------
    function renderRecovery(dlg, codes, flow = sessionFlow(dlg), data = null) {
        lockClose = true;
        dlg.textContent = '';
        header(dlg, 'acctRecoveryTitle', '🔑');
        dlg.appendChild(el('p', null, tr('acctRecoveryBody')));
        const list = el('ul', 'sgn-acct-codes');
        codes.forEach((code) => list.appendChild(el('li', null, code)));
        dlg.appendChild(list);
        const btns = el('div', 'sgn-sess-btns');
        const copy = ui.button(tr('acctRecoveryCopy'), '', async () => {
            const done = await copyText(codes.join('\n'));
            copy.textContent = tr(done ? 'acctRecoveryCopied' : 'acctRecoveryCopyFail');
        });
        btns.appendChild(copy);
        dlg.appendChild(btns);
        const check = el('label', 'sgn-acct-check');
        const box = el('input'); box.type = 'checkbox';
        check.append(box, el('span', null, tr('acctRecoverySaved')));
        dlg.appendChild(check);
        const foot = el('div', 'sgn-acct-foot');
        const done = ui.button(tr('acctRecoveryDone'), 'pri', () => { lockClose = false; flow.done(data); });
        done.disabled = true;
        box.addEventListener('change', () => { done.disabled = !box.checked; });
        foot.appendChild(done);
        dlg.appendChild(foot);
        copy.focus();
    }

    // --- Desactivar: contraseña + código ---------------------------------------------------------------------------------
    function renderDisable(dlg, useRecovery = false) {
        dlg.textContent = '';
        header(dlg, 'acctDisableTitle', '🔓');
        dlg.appendChild(el('p', 'sgn-acct-muted', tr(useRecovery ? 'acctDisableBodyRecovery' : 'acctDisableBody')));
        const password = field(dlg, 'acctPasswordLabel', { type: 'password', autocomplete: 'current-password', max: 200 });
        const code = useRecovery
            ? field(dlg, 'twofaRecoveryLabel', { autocomplete: 'off', max: 14, placeholder: 'XXXXX-XXXXX' })
            : field(dlg, 'twofaCodeLabel', { autocomplete: 'one-time-code', max: 7, inputMode: 'numeric', placeholder: '123456' });
        const err = errorLine(dlg, '');
        const btns = el('div', 'sgn-sess-btns');
        const confirm = ui.button(tr('acctDisableConfirm'), 'pri', async () => {
            if (!password.value || !code.value.trim()) { setError(err, tr('acctDisableEmpty')); return; }
            confirm.disabled = true; confirm.textContent = tr('twofaVerifying'); setError(err, '');
            let out;
            try { out = await api('POST', '/api/me/2fa/disable', { password: password.value, ...(useRecovery ? { recoveryCode: code.value.trim() } : { code: code.value.trim() }) }); } catch { out = null; }
            if (out && out.ok) { renderMain(dlg, tr('acct2faDisabledNote')); return; }
            confirm.disabled = false; confirm.textContent = tr('acctDisableConfirm');
            const reason = out && out.data && out.data.code;
            setError(err, !out ? tr('twofaNetwork') : out.status === 429 ? tr('twofaLocked') : reason === 'BAD_CREDENTIALS' ? tr('acctDisableBadPassword') : reason === 'TWOFA_BAD_CODE' ? tr('twofaBad') : out.status === 409 ? tr('acctDisableNotOn') : tr('twofaFailed'));
            if (out && out.status === 409) renderMain(dlg);
        });
        btns.append(confirm, ui.button(tr('acctBack'), '', () => renderMain(dlg)));
        dlg.appendChild(btns);
        const toggle = el('button', 'sgn-sess-link', tr(useRecovery ? 'twofaUseApp' : 'twofaUseRecovery')); toggle.type = 'button';
        toggle.addEventListener('click', () => renderDisable(dlg, !useRecovery));
        dlg.appendChild(toggle);
        submitOnEnter([password, code], confirm);
        password.focus();
    }

    // --- Códigos de recuperación NUEVOS: contraseña + código (los 8 anteriores dejan de valer) ------------------------------------
    // Para cuentas con la doble verificación obligatoria es la única forma de renovarlos (no pueden desactivarla y volver a activarla).
    function renderRenew(dlg, useRecovery = false) {
        dlg.textContent = '';
        header(dlg, 'acct2faRenewTitle', '🔑');
        dlg.appendChild(el('p', 'sgn-acct-muted', tr(useRecovery ? 'acct2faRenewBodyRecovery' : 'acct2faRenewBody')));
        const password = field(dlg, 'acctPasswordLabel', { type: 'password', autocomplete: 'current-password', max: 200 });
        const code = useRecovery
            ? field(dlg, 'twofaRecoveryLabel', { autocomplete: 'off', max: 14, placeholder: 'XXXXX-XXXXX' })
            : field(dlg, 'twofaCodeLabel', { autocomplete: 'one-time-code', max: 7, inputMode: 'numeric', placeholder: '123456' });
        const err = errorLine(dlg, '');
        const btns = el('div', 'sgn-sess-btns');
        const confirm = ui.button(tr('acct2faRenewConfirm'), 'pri', async () => {
            if (!password.value || !code.value.trim()) { setError(err, tr('acctDisableEmpty')); return; }
            confirm.disabled = true; confirm.textContent = tr('twofaVerifying'); setError(err, '');
            let out;
            try { out = await api('POST', '/api/me/2fa/recovery-codes', { password: password.value, ...(useRecovery ? { recoveryCode: code.value.trim() } : { code: code.value.trim() }) }); } catch { out = null; }
            if (out && out.ok && Array.isArray(out.data.recoveryCodes)) {
                renderRecovery(dlg, out.data.recoveryCodes, { done: () => renderMain(dlg, tr('acct2faRenewedNote')) });
                return;
            }
            confirm.disabled = false; confirm.textContent = tr('acct2faRenewConfirm');
            const reason = out && out.data && out.data.code;
            setError(err, !out ? tr('twofaNetwork') : out.status === 429 ? tr('twofaLocked') : reason === 'BAD_CREDENTIALS' ? tr('acctDisableBadPassword') : reason === 'TWOFA_BAD_CODE' ? tr('twofaBad') : out.status === 409 ? tr('acctDisableNotOn') : tr('twofaFailed'));
            if (out && out.status === 409) renderMain(dlg);
        });
        btns.append(confirm, ui.button(tr('acctBack'), '', () => renderMain(dlg)));
        dlg.appendChild(btns);
        const toggle = el('button', 'sgn-sess-link', tr(useRecovery ? 'twofaUseApp' : 'twofaUseRecovery')); toggle.type = 'button';
        toggle.addEventListener('click', () => renderRenew(dlg, !useRecovery));
        dlg.appendChild(toggle);
        submitOnEnter([password, code], confirm);
        password.focus();
    }

    // --- Mis sesiones ---------------------------------------------------------------------------------------------------
    function sessionsSection(dlg, data) {
        const sec = withHelp(el('section', 'sgn-acct-sec'), 'acctSessions');
        sec.appendChild(el('h5', null, tr('acctSessionsTitle')));
        sec.appendChild(el('p', 'sgn-acct-muted', tr(data.singleSession === false ? 'acctSessionsTest' : 'acctSessionsBody')));
        if (!data.sessions.length && data.singleSession !== false) sec.appendChild(el('p', 'sgn-acct-muted', tr('acctSessionsNone')));
        const err = errorLine(sec, '');
        data.sessions.forEach((info) => {
            const row = el('div', 'sgn-acct-row');
            const card = ui.whoCard(info, { calm: true, showLast: true });
            if (info.current) {
                const head = card.querySelector('b');
                if (head) head.appendChild(el('span', 'sgn-acct-this', tr('acctThisSession')));
            }
            row.appendChild(card);
            const btns = el('div', 'sgn-sess-btns');
            const closeBtn = withHelp(ui.button(tr(info.current ? 'acctSessionCloseThis' : 'acctSessionClose'), '', async () => {
                closeBtn.disabled = true;
                let out;
                try { out = await api('DELETE', `/api/me/sessions/${encodeURIComponent(info.kind)}`); } catch { out = null; }
                if (out && out.ok && out.data.current) { window.location.replace('Login.html'); return; }
                if (out && (out.ok || out.status === 404)) { renderMain(dlg, tr('acctSessionClosedNote')); return; }
                closeBtn.disabled = false;
                setError(err, tr('acctSessionCloseFail'));
            }), 'acctSessionClose');
            btns.appendChild(closeBtn);
            row.appendChild(btns);
            sec.appendChild(row);
        });
        return sec;
    }

    // --- Últimos movimientos --------------------------------------------------------------------------------------------
    const EVENT_KEYS = {
        login: 'acctEvLogin', replace: 'acctEvReplace', logout: 'acctEvLogout', expired_seen: 'acctEvExpired', password_revoke: 'acctEvPasswordRevoke',
        '2fa_enabled': 'acctEv2faEnabled', '2fa_disabled': 'acctEv2faDisabled', '2fa_failed': 'acctEv2faFailed', '2fa_recovery_used': 'acctEv2faRecoveryUsed', session_closed: 'acctEvSessionClosed',
        '2fa_codes_renewed': 'acctEv2faCodesRenewed', '2fa_reset': 'acctEv2faReset',
    };
    function eventsSection(data) {
        const sec = withHelp(el('section', 'sgn-acct-sec'), 'acctEvents');
        sec.appendChild(el('h5', null, tr('acctEventsTitle')));
        if (!data.events.length) { sec.appendChild(el('p', 'sgn-acct-muted', tr('acctEventsNone'))); return sec; }
        const list = el('ul', 'sgn-acct-events');
        data.events.forEach((event) => {
            const li = el('li');
            const left = el('div');
            left.appendChild(el('b', null, EVENT_KEYS[event.event] ? tr(EVENT_KEYS[event.event]) : event.event));
            const where = event.device || (event.kind === 'app' ? tr('sessionDeviceAppOnly') : '');
            if (where || event.ipPartial) left.appendChild(el('div', 'sgn-acct-muted', [where, event.ipPartial].filter(Boolean).join(' · ')));
            li.append(left, el('span', null, ui.whenText(event.at)));
            list.appendChild(li);
        });
        sec.appendChild(list);
        return sec;
    }
    // «Privacidad» (Privacidad y términos, Pieza 1; Daniel, 2026-12-11): un texto corto y verdadero de qué guarda el sistema y los enlaces al Aviso de privacidad y a los Términos y condiciones, SOLO de los textos que SGN ya
    // publicó (GET /api/public/legal). Si no hay ninguno publicado (o no se pudo preguntar) el bloque no sale y el diálogo se ve igual que siempre.
    function privacySection(dlg, legal, mine, reqs) {
        const status = legal && legal.ok ? legal.data : null;
        if (!status || (!status.privacy && !status.terms)) return null;
        const sec = withHelp(el('section', 'sgn-acct-sec'), 'acctPrivacy');
        sec.appendChild(el('h5', null, tr('acctPrivTitle')));
        sec.appendChild(el('p', 'sgn-acct-muted', tr('acctPrivText')));
        const links = el('div', 'sgn-acct-priv-links');
        [['privacy', '/Privacidad.html', 'acctPrivLinkPrivacy'], ['terms', '/Terminos.html', 'acctPrivLinkTerms']].forEach(([kind, page, key]) => {
            if (!status[kind]) return;
            const link = el('a', null, tr(key));
            link.href = ui.apiUrl(page); link.target = '_blank'; link.rel = 'noopener noreferrer';
            links.appendChild(link);
        });
        sec.appendChild(links);
        // «Acepto» (Pieza 2): lo que esta cuenta ya aceptó (versión y fecha) y, si falta algo, el botón para leerlo y aceptarlo aquí mismo
        const state = mine && mine.ok ? mine.data : null;
        if (state && Array.isArray(state.accepted)) {
            const nameKey = { privacy: 'legalAccNamePrivacy', terms: 'legalAccNameTerms' };
            state.accepted.forEach((a) => {
                if (!nameKey[a.kind]) return;
                sec.appendChild(el('p', 'sgn-acct-muted', tr('acctPrivAccepted', { name: tr(nameKey[a.kind]), n: a.version, date: new Date(a.acceptedAt).toLocaleDateString(ui.locale(), { day: 'numeric', month: 'long', year: 'numeric' }) })));
            });
            if (Array.isArray(state.pending) && state.pending.length) {
                sec.appendChild(el('p', 'sgn-acct-muted', tr('acctPrivPendingText', { names: state.pending.map((p) => tr(nameKey[p.kind] || 'legalAccNamePrivacy')).join(' · ') })));
                const btn = withHelp(ui.button(tr('acctPrivReviewBtn'), 'pri', async () => {
                    const guard = window.SgnSessionReady ? await window.SgnSessionReady : window.SgnSession;
                    if (!guard || !guard.legalReview) return;
                    btn.disabled = true;
                    await guard.legalReview(); // la pantalla de aceptar toma el lugar de este diálogo (un aviso a la vez): al volver se abre «Seguridad de mi cuenta» de nuevo, ya con lo aceptado
                    open();
                }), 'acctPrivReview');
                sec.appendChild(btn);
            }
        }
        const requests = requestsBlock(dlg, reqs);
        if (requests) sec.appendChild(requests);
        return sec;
    }

    // «Pedir copia de mis datos» / «Pedir que eliminen mi cuenta» (Pieza 3): la petición le llega a la administración de la compañía, que la revisa y contesta aquí mismo. Solo sale con el Aviso de privacidad publicado y en cuentas de una compañía.
    const requestWhen = (iso) => (iso ? new Date(iso).toLocaleDateString(ui.locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    function requestsBlock(dlg, reqs) {
        const data = reqs && reqs.ok ? reqs.data : null;
        if (!data || !data.enabled) return null;
        const box = withHelp(el('div', 'sgn-acct-req'), 'acctPrivRequests');
        box.appendChild(el('p', 'sgn-acct-muted', tr('acctPrivReqText')));
        const items = Array.isArray(data.items) ? data.items : [];
        const btns = el('div', 'sgn-sess-btns');
        [['copy', 'acctPrivReqCopy', 'acctPrivReqCopyBtn'], ['delete', 'acctPrivReqDelete', 'acctPrivReqDeleteBtn']].forEach(([kind, key, help]) => {
            const b = withHelp(ui.button(tr(key), '', () => renderRequest(dlg, kind)), help);
            if (items.some((i) => i.kind === kind && i.status !== 'done')) { b.disabled = true; b.title = tr('acctPrivReqOpenHint'); }
            btns.appendChild(b);
        });
        box.appendChild(btns);
        if (items.length) {
            const list = el('div', 'sgn-acct-req-list');
            items.slice(0, 5).forEach((i) => {
                const row = el('div', 'sgn-acct-req-item');
                const line = el('div');
                line.appendChild(el('b', null, tr(i.kind === 'copy' ? 'acctPrivReqKindCopy' : 'acctPrivReqKindDelete')));
                line.appendChild(el('span', null, `${tr(`acctPrivReqStatus_${i.status}`)} · ${requestWhen(i.status === 'done' && i.answeredAt ? i.answeredAt : i.createdAt)}`));
                row.appendChild(line);
                if (i.status === 'done' && i.answer) row.appendChild(el('p', null, tr('acctPrivReqAnswer', { text: i.answer })));
                list.appendChild(row);
            });
            box.appendChild(list);
        }
        return box;
    }
    // La pantalla de una petición: se explica en una frase qué pasa, un mensaje opcional y un solo botón. En el celular sin señal la petición se guarda y se envía sola al volver la conexión (cola de la App).
    function renderRequest(dlg, kind) {
        dlg.textContent = '';
        header(dlg, kind === 'copy' ? 'acctPrivReqCopyTitle' : 'acctPrivReqDeleteTitle', kind === 'copy' ? '📄' : '🗂');
        dlg.appendChild(el('p', null, tr(kind === 'copy' ? 'acctPrivReqCopyBody' : 'acctPrivReqDeleteBody')));
        const label = el('label', 'sgn-sess-field');
        label.appendChild(el('span', null, tr('acctPrivReqNoteLabel')));
        const area = el('textarea'); area.maxLength = 400; area.rows = 3; area.placeholder = tr('acctPrivReqNoteHint');
        label.appendChild(area);
        dlg.appendChild(label);
        const err = errorLine(dlg, '');
        const btns = el('div', 'sgn-sess-btns');
        const send = withHelp(ui.button(tr('acctPrivReqSend'), 'pri', async () => {
            send.disabled = true; setError(err, '');
            const body = { kind, note: area.value.trim() };
            const sync = window.SgnOfflineSync;
            let out;
            try {
                if (sync && typeof sync.offlineAwareFetch === 'function') {
                    const queued = await sync.offlineAwareFetch(ui.apiUrl('/api/me/privacy-requests'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) }, tr(kind === 'copy' ? 'acctPrivReqKindCopy' : 'acctPrivReqKindDelete'), `privacy-request:${kind}`, null, { rejectable: true });
                    out = queued.queued ? { ok: true, queued: true, data: {} } : { ok: queued.ok, status: queued.status, data: queued.body || {} };
                } else out = await api('POST', '/api/me/privacy-requests', body);
            } catch { out = null; }
            if (out && out.ok) { renderMain(dlg, tr(out.queued ? 'acctPrivReqQueued' : 'acctPrivReqSent')); return; }
            send.disabled = false;
            const code = out && out.data && out.data.code;
            setError(err, !out ? tr('twofaNetwork') : code === 'ALREADY_OPEN' ? tr('acctPrivReqErrOpen') : code === 'NOT_ENABLED' || code === 'NOT_ELIGIBLE' ? tr('acctPrivReqErrOff') : out.status === 429 ? tr('twofaLocked') : tr('acctPrivReqErrGeneric'));
            if (code === 'ALREADY_OPEN' || code === 'NOT_ENABLED' || code === 'NOT_ELIGIBLE') renderMain(dlg);
        }), 'acctPrivReqSend');
        btns.append(send, ui.button(tr('acctBack'), '', () => renderMain(dlg)));
        dlg.appendChild(btns);
        area.focus();
    }

    // --- Abrir ------------------------------------------------------------------------------------------------------------
    // Devuelve false si no se pudo preparar (por ejemplo SessionGuard.js no cargó): quien llama enseña su propio aviso.
    async function open(opts) {
        focusAfter = opts && opts.focus === 'privacy' ? 'privacy' : null;
        const guard = window.SgnSessionReady ? await window.SgnSessionReady : window.SgnSession;
        if (!guard || !guard.ui) return false;
        ui = guard.ui;
        await ui.ready();
        ensureStyle();
        shade = ui.showDialog((dlg) => {
            dlg.classList.add('sgn-acct-dlg');
            dlg.setAttribute('role', 'dialog');
            renderMain(dlg);
        }, { onEscape: () => { if (!lockClose) close(); } });
        return true;
    }

    // --- Activar EN el inicio de sesión (la doble verificación es obligatoria para las cuentas administradoras) ------------------------
    // La llama SessionGuard.js cuando /api/auth/login contesta twoFactorSetupRequired con un desafío de activación (la contraseña ya se comprobó, todavía no hay sesión). Dibuja la misma activación de
    // «Seguridad de mi cuenta» (QR, primer código y los 8 códigos de recuperación) con /api/auth/2fa/setup y /enable. Devuelve el desafío ya verificado para entrar (POST /api/auth/2fa { challenge }) o null
    // si la persona canceló o la activación venció.
    function renderLoginExpired(dlg, finish) {
        lockClose = false;
        dlg.textContent = '';
        header(dlg, 'twofaSetupTitle', '🔐');
        errorLine(dlg, tr('twofaExpired'));
        const foot = el('div', 'sgn-acct-foot');
        foot.appendChild(ui.button(tr('twofaClose'), 'pri', () => finish(null)));
        dlg.appendChild(foot);
    }
    async function enrollAtLogin({ challenge }) {
        const guard = window.SgnSession;
        if (!guard || !guard.ui || !challenge) return null;
        ui = guard.ui;
        await ui.ready();
        ensureStyle();
        return new Promise((resolve) => {
            let loginShade = null;
            const finish = (value) => { lockClose = false; if (loginShade) { loginShade.remove(); loginShade = null; } resolve(value); };
            loginShade = ui.showDialog((dlg) => {
                dlg.classList.add('sgn-acct-dlg');
                dlg.setAttribute('role', 'dialog');
                renderEnroll(dlg, {
                    titleKey: 'twofaSetupTitle',
                    introKey: 'twofaSetupIntro',
                    cancelKey: 'twofaSetupCancel',
                    setup: () => api('POST', '/api/auth/2fa/setup', { challenge }),
                    enable: (code) => api('POST', '/api/auth/2fa/enable', { challenge, code }),
                    back: () => finish(null),
                    done: (data) => finish(data && data.challenge ? data.challenge : null),
                    alreadyOn: () => renderLoginExpired(dlg, finish),
                    expired: () => renderLoginExpired(dlg, finish),
                });
            }, { onEscape: () => { if (!lockClose) finish(null); } });
        });
    }

    window.SgnAccountSecurity = { open, enrollAtLogin };
})();
