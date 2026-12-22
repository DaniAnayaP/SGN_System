// ---------------------------------------------------------------------------
// «Acepto» (Privacidad y términos, Pieza 2; Daniel, 2026-12-11, decisiones 2 y 4). La pantalla que pide aceptar los textos legales que SGN publicó. La comparten la Web y la App del equipo (SGN, el APK):
//   · Al iniciar sesión (SessionGuard.js → legalGate): «Antes de continuar», una casilla VACÍA por cada texto que falta aceptar (Aviso de privacidad / Términos y condiciones), un enlace «Leer» para cada uno
//     y un solo botón principal («Continuar»), que no se enciende hasta marcar todas. «Salir» cierra la sesión (no se entra sin aceptar).
//   · Desde la campana (Dashboard.js → renderLegalNoticeRow) y desde «Seguridad de mi cuenta» (AccountSecurity.js): la MISMA pantalla, pero con «Ahora no» (la sesión ya está abierta; el aviso sigue en la
//     campana y se vuelve a pedir en el siguiente inicio de sesión).
// Todo es INERTE mientras SGN no publique un texto: el servidor contesta { pending: [] } y esta pantalla nunca sale. La constancia (persona, versión, fecha UTC) la escribe el servidor
// (POST /api/me/legal/accept); aquí solo se envían las versiones que la persona vio. Si SGN publicó otra versión mientras leía, el servidor contesta 409 STALE y la pantalla se arma de nuevo con lo vigente.
// Usa las piezas de pantalla y los textos de SessionGuard.js (window.SgnSession.ui; diccionario main.*). Si algo falla (sin conexión, sin diccionario) NUNCA bloquea: sigue como si no hubiera nada.
// ---------------------------------------------------------------------------
(function sgnLegalAccept() {
    if (window.SgnLegalAccept) return;

    const guardUi = () => (window.SgnSession && window.SgnSession.ui) || null;
    const NAME_KEY = { privacy: 'legalAccNamePrivacy', terms: 'legalAccNameTerms' };
    const CHECK_KEY = { privacy: 'legalAccCheckPrivacy', terms: 'legalAccCheckTerms' };
    const PAGE = { privacy: '/Privacidad.html', terms: '/Terminos.html' };

    function ensureStyle() {
        if (document.getElementById('sgn-legal-style')) return;
        const css = `
.sgn-lg-list{display:grid;gap:8px;margin:0 0 12px;padding:0;list-style:none}
.sgn-lg-row{display:flex;align-items:center;gap:10px;min-height:52px;border:1px solid #e4d3e9;border-radius:12px;padding:8px 12px;background:#fbf5fc}
.sgn-lg-row label{display:flex;align-items:center;gap:10px;flex:1 1 auto;min-width:0;cursor:pointer;font-size:14px;font-weight:600;color:#2a2236;line-height:1.35}
.sgn-lg-row input[type=checkbox]{width:22px;height:22px;flex:none;margin:0;accent-color:#b83fc6;cursor:pointer}
.sgn-lg-row small{display:block;font-size:12px;font-weight:400;color:#6a5f7c}
.sgn-lg-read{flex:none;padding:8px 4px;font-size:13px;font-weight:600;color:#b83fc6;text-decoration:underline;text-underline-offset:2px}
.sgn-lg-hint{margin:0 0 12px;font-size:12.5px;color:#6a5f7c}
@media (prefers-color-scheme:dark){
.sgn-lg-row{background:#2d2338;border-color:#42334f}
.sgn-lg-row label{color:#f0e8f6}
.sgn-lg-row small,.sgn-lg-hint{color:#b7a9c8}
.sgn-lg-read{color:#d060dd}
}`;
        const style = document.createElement('style');
        style.id = 'sgn-legal-style';
        style.textContent = css;
        document.head.appendChild(style);
    }

    async function getState(ui) {
        const res = await window.fetch(ui.apiUrl('/api/me/legal'), { credentials: 'include', cache: 'no-store' });
        if (!res.ok) return null;
        const body = await res.json().catch(() => null);
        return body && Array.isArray(body.pending) ? body : null;
    }
    // El token CSRF: al iniciar sesión viene en la respuesta del login y login.js todavía no lo guarda (lo hace al terminar), así que aquí se guarda ya (el mismo valor que guardará después) para que el parche de fetch de
    // AppConfig.js / Dashboard.js lo mande; y se manda también con el MISMO nombre de encabezado que usan ellos (X-CSRF-Token) para que, si pisan el valor, no queden dos distintos.
    const csrfHeader = (csrf) => {
        if (csrf) { try { localStorage.setItem('sgn_csrf_token', csrf); } catch { /* ignorar */ } }
        let token = csrf || '';
        if (!token) { try { token = localStorage.getItem('sgn_csrf_token') || ''; } catch { token = ''; } }
        return token ? { 'X-CSRF-Token': token } : {};
    };

    // La pantalla. opts = { mode: 'login' | 'review', state (lo que contestó GET /api/me/legal), csrf }.
    // Devuelve: 'accepted' (ya consta), 'out' (eligió «Salir»; solo en 'login') o 'later' (eligió «Ahora no»; solo en 'review').
    async function ask(opts) {
        const ui = guardUi();
        if (!ui) return 'accepted';
        const mode = opts && opts.mode === 'review' ? 'review' : 'login';
        try {
            await ui.ready();
            ensureStyle();
            let state = (opts && opts.state) || await getState(ui);
            if (!state || !state.pending.length) return 'accepted';
            return await new Promise((resolve) => {
                let shade;
                const finish = (value) => { if (shade) shade.remove(); resolve(value); };
                const tr = ui.tr;
                const nameOf = (kind) => tr(NAME_KEY[kind] || 'legalAccNamePrivacy');
                const draw = (dlg, errorText) => {
                    dlg.textContent = '';
                    dlg.setAttribute('data-help-key', 'legalAcceptDialog');
                    const pending = state.pending;
                    // «Actualizamos» solo si la persona ya había aceptado ANTES una versión de cada uno de estos textos; si no, es la primera vez
                    const before = new Set((state.accepted || []).map((a) => a.kind));
                    const updated = pending.every((p) => before.has(p.kind));
                    dlg.appendChild(ui.el('div', 'sgn-sess-ic info', '📄'));
                    dlg.appendChild(ui.el('h4', null, tr(updated ? 'legalAccTitleUpdate' : 'legalAccTitleFirst')));
                    dlg.appendChild(ui.el('p', null, tr(updated ? 'legalAccBodyUpdate' : 'legalAccBodyFirst')));
                    const list = ui.el('ul', 'sgn-lg-list');
                    const boxes = [];
                    pending.forEach((p, i) => {
                        const item = ui.el('li', 'sgn-lg-row');
                        const label = ui.el('label');
                        label.setAttribute('data-help-key', 'legalAcceptBox');
                        const box = ui.el('input');
                        box.type = 'checkbox'; box.id = `sgn-lg-box-${i}`; box.checked = false; // las casillas SIEMPRE empiezan vacías
                        label.htmlFor = box.id;
                        const text = ui.el('span');
                        text.appendChild(document.createTextNode(tr(CHECK_KEY[p.kind] || 'legalAccCheckPrivacy')));
                        text.appendChild(ui.el('small', null, tr('legalAccVersion', { n: p.version })));
                        label.append(box, text);
                        const read = ui.el('a', 'sgn-lg-read', tr('legalAccRead'));
                        read.href = ui.apiUrl(PAGE[p.kind] || PAGE.privacy);
                        read.target = '_blank'; read.rel = 'noopener noreferrer';
                        read.setAttribute('data-help-key', 'legalAcceptRead');
                        read.setAttribute('aria-label', tr('legalAccReadLabel', { name: nameOf(p.kind) }));
                        item.append(label, read);
                        list.appendChild(item);
                        boxes.push(box);
                    });
                    dlg.appendChild(list);
                    const hint = ui.el('p', 'sgn-lg-hint', tr(pending.length > 1 ? 'legalAccHintMany' : 'legalAccHintOne'));
                    dlg.appendChild(hint);
                    const err = ui.el('p', 'sgn-sess-err', errorText || ''); err.hidden = !errorText; err.setAttribute('role', 'alert');
                    dlg.appendChild(err);
                    const btns = ui.el('div', 'sgn-sess-btns');
                    const go = ui.button(tr('legalAccContinue'), 'pri', async () => {
                        if (boxes.some((b) => !b.checked)) return;
                        go.disabled = true; go.textContent = tr('legalAccSaving'); err.hidden = true;
                        try {
                            const res = await window.fetch(ui.apiUrl('/api/me/legal/accept'), {
                                method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...csrfHeader(opts && opts.csrf) },
                                body: JSON.stringify({ accept: pending.map((p) => ({ kind: p.kind, version: p.version })) }),
                            });
                            if (res.ok) {
                                if (mode === 'review') { done(dlg); return; }
                                finish('accepted');
                                return;
                            }
                            const body = await res.json().catch(() => ({}));
                            if (res.status === 409 && Array.isArray(body.pending)) {
                                if (!body.pending.length) { finish('accepted'); return; } // ya constaba (otra pestaña o aparato)
                                state = { ...state, pending: body.pending };
                                draw(dlg, tr('legalAccStale')); // SGN publicó otra versión mientras leía: se arma de nuevo con lo vigente y las casillas vacías
                                return;
                            }
                        } catch { /* sin conexión: abajo */ }
                        go.disabled = boxes.some((b) => !b.checked); go.textContent = tr('legalAccContinue');
                        err.textContent = tr('legalAccFail'); err.hidden = false;
                    });
                    go.setAttribute('data-help-key', 'legalAcceptContinue');
                    const refresh = () => { go.disabled = boxes.some((b) => !b.checked); hint.hidden = !go.disabled; };
                    boxes.forEach((b) => b.addEventListener('change', refresh));
                    go.disabled = true;
                    const leave = ui.button(tr(mode === 'review' ? 'legalAccLater' : 'legalAccExit'), '', () => finish(mode === 'review' ? 'later' : 'out'));
                    leave.setAttribute('data-help-key', mode === 'review' ? 'legalAcceptLater' : 'legalAcceptExit');
                    btns.append(go, leave);
                    dlg.appendChild(btns);
                    if (boxes[0]) { try { boxes[0].focus({ preventScroll: true }); } catch { /* sin foco */ } }
                };
                // «Listo»: solo cuando se abrió desde la campana o desde «Seguridad de mi cuenta» (al iniciar sesión se sigue de largo, sin otro toque)
                const done = (dlg) => {
                    dlg.textContent = '';
                    dlg.appendChild(ui.el('div', 'sgn-sess-ic ok', '✓'));
                    dlg.appendChild(ui.el('h4', null, tr('legalAccDoneTitle')));
                    dlg.appendChild(ui.el('p', null, tr('legalAccDoneBody')));
                    const btns = ui.el('div', 'sgn-sess-btns');
                    btns.appendChild(ui.button(tr('sessionOk'), 'pri', () => finish('accepted')));
                    dlg.appendChild(btns);
                    const b = dlg.querySelector('.sgn-sess-btn'); if (b) b.focus();
                };
                // En 'login' no se cierra con Escape (hay que aceptar o salir); en 'review' sí («Ahora no»)
                shade = ui.showDialog((dlg) => draw(dlg), { onEscape: mode === 'review' ? () => finish('later') : undefined });
            });
        } catch {
            return mode === 'login' ? 'accepted' : 'later'; // un fallo técnico nunca deja a nadie afuera
        }
    }

    window.SgnLegalAccept = { ask, getState: async () => { const ui = guardUi(); if (!ui) return null; try { return await getState(ui); } catch { return null; } } };
})();
