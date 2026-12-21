// «Probar demo» de Umbral (App 2, /mi) · Daniel, 2026-12-21: «un usuario demo, para yo ver cómo lo veo desde entrar… sin ocupar el número de celular».
//   · En la pantalla de ENTRADA (donde se pone el celular y el PIN) hay un botón discreto «Probar demo»: abre un cuadro con dos opciones —«Con datos de ejemplo» y «Vacía (primer uso)»— y una frase que dice que es de mentiras y se borra en 24 horas.
//   · Ya adentro, una banda delgada fija arriba dice «Estás en la demo» con «Reiniciar demo» (solo la de datos) y «Salir de la demo». El resto de la app es la de siempre; lo que en la demo no se puede (fotos, soporte, invitar por celular, cambiar el PIN…) lo frena el servidor con un aviso claro.
//   · Todo lo de la demo vive en el servidor (endDemo.js, endDemoRules.js); este archivo solo dibuja el botón, el cuadro y la banda. mi-demo.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, la entrada queda como siempre).
(function () {
'use strict';
const TXT = {
    es: {
        dm_open: 'Probar demo', dm_open_hint: '¿Solo quieres ver cómo se ve?', dm_title: 'Probar demo',
        dm_note: 'Es solo para ver cómo se ve. No usa tu celular. Se borra en 24 horas.',
        dm_data: 'Con datos de ejemplo', dm_data_sub: 'Una cuenta ya llena: planes de Capacitación, notas, calendario y finanzas inventados.',
        dm_empty: 'Vacía (primer uso)', dm_empty_sub: 'Para ver cómo se ve la app la primera vez: sin nada guardado y con el asistente de bienvenida.',
        dm_cancel: 'Cancelar', dm_busy: 'Preparando tu demo…',
        e_DEMO_BUSY: 'Hay muchas demos abiertas ahora mismo. Intenta de nuevo en unos minutos.', e_DEMO_FAILED: 'No se pudo preparar la demo. Intenta de nuevo.', e_KIND: 'Elige una de las dos demos.',
        e_DEMO_LIMIT: 'Esto no se puede en la demo. Con tu cuenta de Umbral sí.', e_NOT_DEMO: 'Esto solo se puede en una demo.',
        dm_band: 'Estás en la demo', dm_band_sub: 'Se borra sola en 24 horas', dm_reset: 'Reiniciar demo', dm_reset_short: 'Reiniciar', dm_exit: 'Salir de la demo', dm_exit_short: 'Salir', dm_region: 'Aviso de demo',
        dm_left: 'Saliste de la demo. Se borró todo lo que hiciste en ella.', dm_expired: 'Tu demo terminó. Si quieres, abre otra.', dm_reset_done: 'Demo reiniciada.',
    },
    en: {
        dm_open: 'Try the demo', dm_open_hint: 'Just want to see how it looks?', dm_title: 'Try the demo',
        dm_note: 'It is only to see how it looks. It does not use your phone number. It is erased in 24 hours.',
        dm_data: 'With sample data', dm_data_sub: 'An account that is already full: made-up Training plans, notes, calendar and finances.',
        dm_empty: 'Empty (first use)', dm_empty_sub: 'To see how the app looks the first time: nothing saved and the welcome assistant.',
        dm_cancel: 'Cancel', dm_busy: 'Getting your demo ready…',
        e_DEMO_BUSY: 'There are many demos open right now. Please try again in a few minutes.', e_DEMO_FAILED: 'The demo could not be prepared. Please try again.', e_KIND: 'Choose one of the two demos.',
        e_DEMO_LIMIT: 'This can\'t be done in the demo. With your Umbral account it can.', e_NOT_DEMO: 'This can only be done in a demo.',
        dm_band: 'You\'re in the demo', dm_band_sub: 'Erases itself in 24 hours', dm_reset: 'Reset demo', dm_reset_short: 'Reset', dm_exit: 'Leave the demo', dm_exit_short: 'Leave', dm_region: 'Demo notice',
        dm_left: 'You left the demo. Everything you did in it was erased.', dm_expired: 'Your demo ended. Open another one if you like.', dm_reset_done: 'Demo reset.',
    },
};
// Modo ayuda: lo que dice cada botón y un ejemplo (mi-help.js los busca como m_<clave>)
const HELP = {
    es: {
        m_demo_reset: 'Borra todo lo que hiciste en esta demo y la deja como al principio, con sus datos de ejemplo.', m_demo_reset_e: 'Si cambiaste o borraste cosas y quieres volver a ver la demo como estaba.',
        m_demo_exit: 'Cierra la demo y borra todo lo que hiciste en ella. No guarda nada.', m_demo_exit_e: 'Cuando ya terminaste de verla y quieres volver a la pantalla de entrada.',
    },
    en: {
        m_demo_reset: 'Erases everything you did in this demo and leaves it as it was at the start, with its sample data.', m_demo_reset_e: 'If you changed or deleted things and want to see the demo as it was.',
        m_demo_exit: 'Closes the demo and erases everything you did in it. Nothing is saved.', m_demo_exit_e: 'When you are done looking at it and want to go back to the login screen.',
    },
};

window.MiDemo = function MiDemo(H) {
    const { S, T, esc, api, errText, toast, render, lang, enter, forget, endSession } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', HELP.es); H.addTexts('en', HELP.en);
    const st = { open: false, busy: '', error: '' };
    const isDemo = () => !!(S.me && S.me.demo);
    const kindOf = () => (S.me && S.me.demo && S.me.demo.kind) || '';

    // El botón discreto de la pantalla de entrada (debajo del formulario)
    function entry() {
        return `<p class="dm-entry"><span class="mi-muted">${esc(T('dm_open_hint'))}</span> <button type="button" class="dm-link" data-act="demo-open">${esc(T('dm_open'))}</button></p>`;
    }
    // El cuadro con las dos opciones (se dibuja encima de la pantalla de entrada)
    function dialog() {
        if (!st.open || S.token) return '';
        const busy = !!st.busy;
        const opt = (kind, title, sub) => `<button type="button" class="dm-opt${st.busy === kind ? ' on' : ''}" data-act="demo-kind" data-kind="${kind}"${busy ? ' disabled' : ''}><b>${esc(T(title))}</b><span>${esc(T(sub))}</span></button>`;
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal dm-dlg" role="dialog" aria-modal="true" aria-labelledby="dm-dlg-t"><h2 id="dm-dlg-t">${esc(T('dm_title'))}</h2>
            <p class="mi-note" style="margin:0">${esc(T('dm_note'))}</p>
            <div class="dm-opts">${opt('data', 'dm_data', 'dm_data_sub')}${opt('empty', 'dm_empty', 'dm_empty_sub')}</div>
            ${busy ? `<p class="mi-muted dm-busy" role="status">${esc(T('dm_busy'))}</p>` : ''}${st.error ? `<p class="mi-err" role="alert" style="margin:0">${esc(st.error)}</p>` : ''}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="demo-cancel"${busy ? ' disabled' : ''}>${esc(T('dm_cancel'))}</button></div></div></div>`;
    }
    // La banda fija de adentro (solo una persona demo la trae)
    function band() {
        if (!isDemo()) return '';
        const b = (act, long, short) => `<button type="button" class="dm-btn" data-act="${act}" aria-label="${esc(T(long))}"${st.busy ? ' disabled' : ''}><span class="dm-long">${esc(T(long))}</span><span class="dm-short" aria-hidden="true">${esc(T(short))}</span></button>`;
        return `<div class="dm-band" role="region" aria-label="${esc(T('dm_region'))}"><span class="dm-t"><b>${esc(T('dm_band'))}</b><small class="dm-long"> · ${esc(T('dm_band_sub'))}</small></span>${b('demo-reset', 'dm_reset', 'dm_reset_short')}${b('demo-exit', 'dm_exit', 'dm_exit_short')}</div>`;
    }
    // La banda es fija arriba y la barra de siempre se pega justo debajo: se mide su alto (cambia si el texto se parte en dos líneas)
    function measure() {
        const shell = document.querySelector('.mi-shell');
        const el = document.querySelector('.dm-band');
        if (!shell) return;
        if (!el) { shell.style.removeProperty('--mi-demo-h'); return; }
        shell.style.setProperty('--mi-demo-h', `${el.offsetHeight}px`);
    }
    window.addEventListener('resize', () => { if (isDemo()) measure(); });

    async function openKind(kind) {
        if (st.busy) return;
        st.busy = kind; st.error = ''; render();
        try {
            const out = await api('POST', '/demo', { kind, lang: lang() });
            st.open = false; st.busy = ''; st.error = '';
            await enter(out);
        } catch (e) { st.busy = ''; st.error = errText(e); render(); }
    }
    async function reset() {
        if (st.busy) return;
        st.busy = 'reset'; render();
        try {
            const out = await api('POST', '/demo/reset', { lang: lang() });
            st.busy = '';
            forget({ purge: true }); // lo que la pantalla tenía de la demo anterior se olvida (sin pasar por la pantalla de entrada)
            await enter(out);
            toast(T('dm_reset_done'));
        } catch (e) { st.busy = ''; render(); if (!H.fail(e)) { /* ya se avisó */ } }
    }
    async function exit() {
        if (st.busy) return;
        st.busy = 'exit'; render();
        try { await api('POST', '/demo/exit', {}); } catch (e) { if (e && e.code !== 'UNAUTHENTICATED' && e.code !== 'DEMO_EXPIRED' && e.code !== 'OFFLINE') { st.busy = ''; render(); H.fail(e); return; } }
        st.busy = '';
        endSession('', { purge: true });
        toast(T('dm_left')); // (un aviso que no se borra cuando la pantalla de entrada se vuelve a dibujar)
    }
    async function click(act, el) {
        if (act === 'demo-open') { st.open = true; st.error = ''; render(); const b = document.querySelector('.dm-opt'); if (b) b.focus(); return; }
        if (act === 'demo-cancel') { if (st.busy) return; st.open = false; st.error = ''; render(); return; }
        if (act === 'demo-kind') { await openKind(el.dataset.kind === 'empty' ? 'empty' : 'data'); return; }
        if (act === 'demo-reset') { await reset(); return; }
        if (act === 'demo-exit') { await exit(); }
    }
    function resetState() { st.open = false; st.busy = ''; st.error = ''; }
    return { entry, dialog, band, measure, click, isDemo, kindOf, reset: resetState, leave: exit };
};
})();
