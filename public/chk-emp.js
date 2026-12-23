// «MIS EMPLEOS» (Daniel, 2026-12-23: «en vez de un código, o esto, me gustaría que en perfil hagamos un código dinámico»). La persona enseña en Umbral (App 2, /mi) «Mi código», que cambia cada minuto;
// Recursos Humanos lo lee en su sistema y aquí llega la solicitud: sin su «Acepto y agrego» no se liga ni se comparte nada. Este archivo solo define window.ChkEmp (mi-chk.js lo arma). El código, la liga y las
// reglas los pone el servidor (endChecadorPersonRoutes.js). El QR se dibuja en el celular. Todo lo que viene del servidor pasa por esc().
(function () {
'use strict';
const QR_SRC = '/vendor/qrcode/qrcode.min.js';
const POLL_EVERY = 4; // segundos entre preguntas de «¿ya me agregaron?» mientras el código está a la vista

const TEXTS = {
    es: {
        em_code_h: 'Mi código', em_code_p: 'Enséñalo en Recursos Humanos para que te agreguen a tu trabajo.', em_code_left: 'Cambia en {t}', em_code_new: 'Cambiando…', em_code_alt: 'Tu código para que te agreguen a tu trabajo',
        em_show: 'Mostrar mi código', em_hide: 'Ocultar mi código', em_retry: 'Reintentar', em_full: 'Ya tienes 5 empleos. Quita uno para agregar otro.',
        em_list_h: 'Mis empleos', em_list_none: 'Cuando te agreguen, aparecen aquí.', em_since: 'Desde el {d}', em_rm: 'Quitar', em_rm_aria: 'Quitar tu empleo en {b}',
        em_none_h: 'Todavía no agregas un empleo', em_none_p: 'Se agrega una sola vez: enséñale «Mi código» a Recursos Humanos.', em_none_b: 'Ver mi código',
        em_card_h: '¿Tu trabajo usa SGN?', em_card_p: 'Enseña tu código en Recursos Humanos y checa desde tu celular.', em_card_b: 'Ver mi código',
        em_req_h: '{b} quiere agregarte', em_req_as: 'como «{n}»', em_req_see: 'Ver', em_req_hint: 'Si no lo esperabas, toca «No acepto»: no se comparte nada.',
        em_ok_1: '{b} sabrá que enlazaste tu Umbral, y desde cuándo.', em_ok_2: 'Tus checadas quedan en el registro del negocio. El lugar solo si lo autorizas.', em_ok_3: 'Verás aquí las capacitaciones que te asignen.', em_ok_4: 'Tus demás cosas de Umbral no se comparten.',
        em_ok_do: 'Acepto y agrego', em_no: 'No acepto', em_done: 'Listo. Ya puedes checar en {b}.', em_rejected: 'Listo. No se compartió nada.', em_cancel: 'Cancelar',
        em_del_h: '¿Quitar tu empleo en {b}?', em_del_p: 'Ya no checarás ni verás sus capacitaciones desde Umbral. Lo registrado en el negocio se conserva.', em_del_do: 'Quitar', em_gone: 'Empleo quitado.',
        em_e_REQUEST_GONE: 'Esa solicitud ya no está. Si todavía la quieres, vuelve a enseñar tu código.', em_e_ALREADY_LINKED_HERE: 'Ya tienes agregado un empleo en ese negocio.', em_e_TOO_MANY_LINKS: 'Ya tienes 5 empleos. Quita uno para agregar otro.',
        em_e_CHK_OFF: 'Todavía no está abierto.', em_e_RATE_LIMIT: 'Fueron muchos intentos. Espera unos minutos.',
        m_chk_e_show: 'Enseña tu código para que te agreguen a un trabajo.', m_chk_e_show_e: 'Te contrataron en otra tienda: lo muestras en Recursos Humanos.', m_chk_e_hide: 'Guarda tu código.', m_chk_e_hide_e: 'Ya te lo leyeron.',
        m_chk_e_retry: 'Vuelve a pedir tu código.', m_chk_e_retry_e: 'No había internet y ya volvió.', m_chk_e_see: 'Abre la solicitud del negocio para leer qué se comparte.', m_chk_e_see_e: 'Recursos Humanos leyó tu código.',
        m_chk_e_no: 'Rechaza la solicitud: no se comparte nada.', m_chk_e_no_e: 'No trabajas ahí.', m_chk_e_del: 'Quita este empleo de tu Umbral (te pregunta antes).', m_chk_e_del_e: 'Ya no trabajas ahí.',
        m_chk_e_card: 'Abre tu código para agregar el empleo donde checas.', m_chk_e_card_e: 'Empezaste a trabajar y ahí usan SGN.', m_chk_e_ok: 'Acepta el aviso y agrega el empleo.', m_chk_e_ok_e: 'Lees qué se comparte y tocas «Acepto y agrego».', m_chk_e_del_do: 'Confirma que quieres quitar el empleo.', m_chk_e_del_do_e: 'Cambiaste de trabajo.',
    },
    en: {
        em_code_h: 'My code', em_code_p: 'Show it at Human Resources so they can add you to your job.', em_code_left: 'Changes in {t}', em_code_new: 'Changing…', em_code_alt: 'Your code so they can add you to your job',
        em_show: 'Show my code', em_hide: 'Hide my code', em_retry: 'Try again', em_full: 'You already have 5 jobs. Remove one to add another.',
        em_list_h: 'My jobs', em_list_none: 'When they add you, they appear here.', em_since: 'Since {d}', em_rm: 'Remove', em_rm_aria: 'Remove your job at {b}',
        em_none_h: 'You have not added a job yet', em_none_p: 'You add it once: show “My code” to Human Resources.', em_none_b: 'See my code',
        em_card_h: 'Does your workplace use SGN?', em_card_p: 'Show your code at Human Resources and clock in from your phone.', em_card_b: 'See my code',
        em_req_h: '{b} wants to add you', em_req_as: 'as “{n}”', em_req_see: 'See', em_req_hint: 'If you were not expecting it, tap “I do not accept”: nothing is shared.',
        em_ok_1: '{b} will know you linked your Umbral, and since when.', em_ok_2: 'Your clock-ins stay in the business records. The place only if you allow it.', em_ok_3: 'You will see here the training they assign to you.', em_ok_4: 'The rest of your Umbral is not shared.',
        em_ok_do: 'I accept, add it', em_no: 'I do not accept', em_done: 'Done. You can now clock in at {b}.', em_rejected: 'Done. Nothing was shared.', em_cancel: 'Cancel',
        em_del_h: 'Remove your job at {b}?', em_del_p: 'You will no longer clock in or see its training from Umbral. What the business recorded is kept.', em_del_do: 'Remove', em_gone: 'Job removed.',
        em_e_REQUEST_GONE: 'That request is no longer there. If you still want it, show your code again.', em_e_ALREADY_LINKED_HERE: 'You already added a job at that business.', em_e_TOO_MANY_LINKS: 'You already have 5 jobs. Remove one to add another.',
        em_e_CHK_OFF: 'It is not open yet.', em_e_RATE_LIMIT: 'Too many tries. Wait a few minutes.',
        m_chk_e_show: 'Shows your code so they can add you to a job.', m_chk_e_show_e: 'Another shop hired you: you show it at Human Resources.', m_chk_e_hide: 'Puts your code away.', m_chk_e_hide_e: 'They already read it.',
        m_chk_e_retry: 'Asks for your code again.', m_chk_e_retry_e: 'There was no internet and now there is.', m_chk_e_see: 'Opens the request from the business to read what is shared.', m_chk_e_see_e: 'Human Resources read your code.',
        m_chk_e_no: 'Rejects the request: nothing is shared.', m_chk_e_no_e: 'You do not work there.', m_chk_e_del: 'Removes this job from your Umbral (asks first).', m_chk_e_del_e: 'You no longer work there.',
        m_chk_e_card: 'Opens your code to add the job where you clock in.', m_chk_e_card_e: 'You started a job that uses SGN.', m_chk_e_ok: 'Accept the notice and add the job.', m_chk_e_ok_e: 'You read what is shared and tap “I accept, add it”.', m_chk_e_del_do: 'Confirms you want to remove the job.', m_chk_e_del_do_e: 'You changed jobs.',
    },
};

const pretty = (code) => (code ? `${code.slice(0, 4)} ${code.slice(4)}` : '');
const clockText = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// ctx: { open(), added(id), removed(), info(), setInfo(info) } · H: el mismo de los demás módulos del Checador
function make(H, ctx) {
    const { S, T, esc } = H;
    H.addTexts('es', TEXTS.es); H.addTexts('en', TEXTS.en);
    const errText = (e) => { const k = `em_e_${(e && e.code) || ''}`; return e && e.code && T(k) !== k ? T(k) : H.errText(e); };
    // el código que está a la vista: cuál es, hasta cuándo, su dibujo; `show` = con empleos ya agregados, la persona pidió verlo; `seen` = solicitudes que ya se le enseñaron solas
    const X = { code: '', qr: '', until: 0, total: 60, busy: false, error: '', show: false, timer: 0, ticks: 0, polling: false, seen: new Set() };
    let qrLib = null;

    const left = () => (X.code ? Math.max(0, Math.ceil((X.until - Date.now()) / 1000)) : 0);
    const dayText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.lang() === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); };
    const leftText = (s) => (s ? T('em_code_left', { t: clockText(s) }) : T('em_code_new'));

    function codeCard(hasLinks) {
        if (hasLinks && !X.show) return `<button type="button" class="mi-btn ghost block" data-act="chk-e-show">${esc(T('em_show'))}</button>`;
        const s = left();
        const body = X.error
            ? `<p class="mi-err" role="alert">${esc(X.error)}</p><button type="button" class="mi-btn ghost" data-act="chk-e-retry">${esc(T('em_retry'))}</button>`
            : `<img class="chk-code-qr" id="chk-code-qr" width="192" height="192" alt="${esc(T('em_code_alt'))}"${s && X.qr ? ` src="${esc(X.qr)}"` : ''}>
                <p class="chk-code-txt" id="chk-code-txt">${s ? esc(pretty(X.code)) : '···· ····'}</p>
                <div class="chk-code-bar" aria-hidden="true"><i id="chk-code-bar" style="width:${(s / X.total) * 100}%"></i></div>
                <p class="mi-muted chk-code-left" id="chk-code-left">${esc(leftText(s))}</p>`;
        return `<section class="mi-card chk-code" data-chk-code><h2>${esc(T('em_code_h'))}</h2>${body}<p class="mi-muted chk-code-say">${esc(T('em_code_p'))}</p>${hasLinks ? `<button type="button" class="mi-btn ghost small" data-act="chk-e-hide">${esc(T('em_hide'))}</button>` : ''}</section>`;
    }
    const requestCards = (requests) => requests.map((r) => `<section class="mi-card chk-req-card"><h2>${esc(T('em_req_h', { b: r.business }))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_req_as', { n: r.as }))}</p>
        <button type="button" class="mi-btn block" data-act="chk-e-see" data-id="${esc(r.id)}">${esc(T('em_req_see'))}</button></section>`).join('');
    const jobsCard = (links) => `<section class="mi-card"><h2>${esc(T('em_list_h'))}</h2>${links.length ? `<ul class="chkt-list">${links.map((l) => `<li class="chkt-row"><div><b>${esc(l.business)}</b><span class="mi-muted chk-emp-since">${esc(T('em_since', { d: dayText(l.linkedAt) }))}</span></div><button type="button" class="mi-btn ghost small" data-act="chk-e-del" data-id="${esc(l.id)}" data-b="${esc(l.business)}" aria-label="${esc(T('em_rm_aria', { b: l.business }))}">${esc(T('em_rm'))}</button></li>`).join('')}</ul>` : `<p class="mi-muted" style="margin:0">${esc(T('em_list_none'))}</p>`}</section>`;

    // Mi perfil › Mis empleos y grupos: lo que pide un negocio, mi código y mis empleos. Sin empleo, el código va primero
    function screen(info) {
        const links = (info && info.links) || []; const requests = (info && info.requests) || []; const max = (info && info.max) || 5;
        const code = links.length >= max ? `<p class="mi-muted">${esc(T('em_full'))}</p>` : codeCard(!!links.length);
        return requestCards(requests) + (links.length ? jobsCard(links) + code : code + jobsCard(links));
    }
    // «Checar · Empleos» sin ningún empleo: solo dice dónde se agrega
    const pointer = () => `<section class="mi-card chk-emp"><h2>${esc(T('em_none_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_none_p'))}</p><button type="button" class="mi-btn block" data-act="chk-pf-open" data-part="emps">${esc(T('em_none_b'))}</button></section>`;
    // en Servicios, para quien no tiene el Checador personal (su empleo no le cuesta: lo paga el negocio)
    const card = () => `<section class="mi-card chk-recv"><h2>${esc(T('em_card_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_card_p'))}</p><button type="button" class="mi-btn ghost" data-act="chk-e-card">${esc(T('em_card_b'))}</button></section>`;

    function modal(m) {
        const wrap = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const errLine = `<p class="mi-err" role="alert"${m.error ? '' : ' hidden'}>${esc(m.error || '')}</p>`;
        if (m.type === 'chk-e-req') return wrap(`<h2>${esc(T('em_req_h', { b: m.business }))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_req_as', { n: m.as }))}</p>
            <ul class="chk-emp-list">${['em_ok_1', 'em_ok_2', 'em_ok_3', 'em_ok_4'].map((k) => `<li>${esc(T(k, { b: m.business }))}</li>`).join('')}</ul>${errLine}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="chk-e-no">${esc(T('em_no'))}</button><button type="button" class="mi-btn" data-act="chk-e-ok">${esc(T('em_ok_do'))}</button></div><p class="mi-muted chk-emp-hint">${esc(T('em_req_hint'))}</p>`);
        if (m.type === 'chk-e-del') return wrap(`<h2>${esc(T('em_del_h', { b: m.business }))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_del_p'))}</p>${errLine}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('em_cancel'))}</button><button type="button" class="mi-btn danger" data-act="chk-e-del-do">${esc(T('em_del_do'))}</button></div>`);
        return '';
    }

    const show = (m) => { S.modal = m; H.render(); };
    const ask = (r) => { X.seen.add(r.id); show({ type: 'chk-e-req', id: r.id, business: r.business, as: r.as }); };
    // una solicitud que todavía no ha visto se le enseña sola (una vez)
    function askPending(info) { const r = ((info && info.requests) || []).find((x) => !X.seen.has(x.id)); if (!r || S.modal) return false; ask(r); return true; }

    // ---------- el código a la vista ----------
    function loadQr() {
        if (window.QRCode) return Promise.resolve(window.QRCode);
        if (qrLib) return qrLib;
        qrLib = new Promise((ok, no) => {
            const s = document.createElement('script'); s.src = QR_SRC; s.async = true;
            s.onload = () => (window.QRCode ? ok(window.QRCode) : no(new Error('qr')));
            s.onerror = () => { qrLib = null; no(new Error('qr')); };
            document.head.appendChild(s);
        });
        return qrLib;
    }
    // solo cambia lo que se mueve: la pantalla no se vuelve a pintar cada segundo
    function paint() {
        const el = document.querySelector('[data-chk-code]'); if (!el) return;
        const s = left(); const q = (id) => el.querySelector(`#${id}`);
        const img = q('chk-code-qr'); if (img) { if (s && X.qr) { if (img.getAttribute('src') !== X.qr) img.setAttribute('src', X.qr); } else img.removeAttribute('src'); }
        const txt = q('chk-code-txt'); if (txt) txt.textContent = s ? pretty(X.code) : '···· ····';
        const bar = q('chk-code-bar'); if (bar) bar.style.width = `${(s / X.total) * 100}%`;
        const note = q('chk-code-left'); if (note) note.textContent = leftText(s);
    }
    async function fetchCode() {
        if (X.busy) return; X.busy = true;
        try {
            const out = await H.api('POST', '/chk/code', {});
            X.code = out.code; X.total = out.seconds || 60; X.until = Date.now() + X.total * 1000; X.qr = ''; X.error = ''; paint();
            try {
                const lib = await loadQr(); const data = await lib.toDataURL(`sgn-yo:${out.code}`, { width: 384, margin: 1, errorCorrectionLevel: 'M' });
                if (X.code === out.code) { X.qr = data; paint(); }
            } catch { /* sin el dibujo: las letras siguen sirviendo */ }
        } catch (e) { if (!H.fail(e, true)) { X.error = errText(e); X.code = ''; H.render(); } } finally { X.busy = false; }
    }
    const stop = () => { if (X.timer) clearInterval(X.timer); X.timer = 0; };
    async function poll() {
        if (X.polling) return; X.polling = true;
        try {
            const before = ((ctx.info() || {}).requests || []).map((r) => r.id).join();
            const info = await H.api('GET', `/chk?lang=${H.lang()}`);
            ctx.setInfo(info);
            if (!askPending(info) && before !== (info.requests || []).map((r) => r.id).join()) H.render();
        } catch { /* sin señal: se vuelve a preguntar en un momento */ } finally { X.polling = false; }
    }
    function tick() {
        if (!document.querySelector('[data-chk-code]')) { stop(); return; }
        if (document.visibilityState !== 'visible') return;
        paint();
        if (!left() && !X.error) fetchCode();
        X.ticks += 1;
        if (X.ticks % POLL_EVERY === 0 && !S.modal) poll();
    }
    // después de pintar «Mis empleos»: si el código está a la vista, se pide y se mueve
    function afterRender() {
        if (!document.querySelector('[data-chk-code]')) { stop(); return; }
        if (!X.error && !left()) fetchCode();
        if (!X.timer) X.timer = setInterval(tick, 1000);
    }
    function reset() { stop(); X.code = ''; X.qr = ''; X.until = 0; X.error = ''; X.show = false; X.seen.clear(); }

    async function click(act, el) {
        if (act === 'chk-e-card') { X.show = true; ctx.open(); return; }
        if (act === 'chk-e-show') { X.show = true; X.error = ''; H.render(); return; }
        if (act === 'chk-e-hide') { X.show = false; stop(); H.render(); return; }
        if (act === 'chk-e-retry') { X.error = ''; H.render(); return; }
        if (act === 'chk-e-see') { const r = ((ctx.info() || {}).requests || []).find((x) => String(x.id) === el.dataset.id); if (r) ask(r); return; }
        if (act === 'chk-e-del') { show({ type: 'chk-e-del', id: el.dataset.id, business: el.dataset.b }); return; }
        const m = S.modal; if (!m) return;
        if (act === 'chk-e-ok' || act === 'chk-e-no') {
            const accept = act === 'chk-e-ok'; el.disabled = true;
            try {
                const out = await H.api('POST', `/chk/requests/${encodeURIComponent(m.id)}`, { accept });
                S.modal = null; ctx.setInfo({ ...(ctx.info() || {}), links: out.links, requests: out.requests });
                if (accept) { X.show = false; X.code = ''; await ctx.added(out.id); H.toast(T('em_done', { b: m.business })); } else { H.render(); H.toast(T('em_rejected')); }
            } catch (e) { if (!H.fail(e, true)) show({ ...m, error: errText(e) }); }
            return;
        }
        if (act === 'chk-e-del-do') {
            el.disabled = true;
            try { await H.api('DELETE', `/chk/link/${encodeURIComponent(m.id)}`); S.modal = null; await ctx.removed(); H.toast(T('em_gone')); } catch (e) { if (!H.fail(e, true)) show({ ...m, error: errText(e) }); }
        }
    }

    return { screen, pointer, card, modal, click, askPending, afterRender, reset };
}
if (typeof window !== 'undefined') window.ChkEmp = { make };
})();
