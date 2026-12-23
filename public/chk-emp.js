// «MIS EMPLEOS» (Daniel, 2026-12-23): agregar en Umbral (App 2, /mi) el empleo donde la persona checa, con el QR o el código que le da Recursos Humanos de ese negocio. Este archivo solo define window.ChkEmp
// (mi-chk.js lo arma); lo único que hace al cargarse es guardar el código cuando la cámara del teléfono abrió Umbral desde el QR (/mi#emp=CÓDIGO). La liga, el aviso y las reglas los pone el servidor
// (endChecadorPersonRoutes.js): el código es de un solo uso y vale 15 minutos. La foto del QR se lee en el celular y no se manda a ningún lado. Todo lo que viene del servidor pasa por esc().
(function () {
'use strict';
const PEND = 'ec.emp.pending';
const CODE_RE = /^[A-Za-z0-9]{4}[- ]?[A-Za-z0-9]{4}$/;
// del texto de un QR (la dirección con «#emp=») o de lo que la persona escribe → el código, o ''
const codeFrom = (text) => { const s = String(text || '').trim(); const m = /#emp=([A-Za-z0-9-]{8,9})/.exec(s); const c = m ? m[1] : s; return CODE_RE.test(c) ? c.toUpperCase() : ''; };
try {
    const m = /^#emp=([A-Za-z0-9-]{8,9})$/.exec(window.location.hash || '');
    if (m) { window.sessionStorage.setItem(PEND, m[1]); window.history.replaceState(null, '', window.location.pathname + window.location.search); }
} catch { /* sin almacenamiento de sesión: la persona escribe el código */ }

const TEXTS = {
    es: {
        em_h: 'Agrega tu empleo', em_p: 'Si donde trabajas usan SGN, pide tu código QR en Recursos Humanos. Con él checas aquí mismo.', em_scan: 'Escanear el QR', em_type: 'Escribir el código',
        em_add: '＋ Agregar empleo', em_list_h: 'Mis empleos', em_rm: 'Quitar', em_rm_aria: 'Quitar tu empleo en {b}', em_none_h: 'Todavía no agregas un empleo', em_none_p: 'Se agrega una sola vez, en Mi perfil, con el código que te da Recursos Humanos.', em_none_b: 'Agregar mi empleo', em_card_h: '¿Tu trabajo usa SGN?', em_card_p: 'Agrega tu empleo con el QR que te den y checa desde tu celular.', em_card_b: 'Agregar mi empleo',
        em_add_h: 'Agregar empleo', em_code: 'Código de 8 letras y números', em_next: 'Continuar', em_cancel: 'Cancelar', em_reading: 'Leyendo el QR…', em_noread: 'No se pudo leer el QR. Toma la foto de frente y con luz, o escribe el código.',
        em_ok_h: 'Agregar tu empleo en {b}', em_ok_1: '{b} sabrá que enlazaste tu Umbral, y desde cuándo.', em_ok_2: 'Tus checadas quedan en el registro del negocio. El lugar solo si lo autorizas.', em_ok_3: 'Verás aquí las capacitaciones que te asignen.', em_ok_4: 'Tus demás cosas de Umbral no se comparten.',
        em_ok_do: 'Acepto y agrego', em_done: 'Listo. Ya puedes checar en {b}.',
        em_del_h: '¿Quitar tu empleo en {b}?', em_del_p: 'Ya no checarás ni verás sus capacitaciones desde Umbral. Lo registrado en el negocio se conserva.', em_del_do: 'Quitar', em_gone: 'Empleo quitado.',
        em_e_CODE_INVALID: 'Ese código ya no sirve. Pide uno nuevo en Recursos Humanos.', em_e_ALREADY_LINKED_HERE: 'Ya tienes agregado un empleo en ese negocio.', em_e_TOO_MANY_LINKS: 'Ya tienes 5 empleos. Quita uno para agregar otro.',
        em_e_CHK_OFF: 'Todavía no está abierto.', em_e_RATE_LIMIT: 'Fueron muchos intentos. Espera unos minutos.', em_e_BAD: 'Revisa el código: son 8 letras y números.',
        m_chk_e_scan: 'Abre la cámara para tomar una foto del QR de tu trabajo.', m_chk_e_scan_e: 'Recursos Humanos te lo enseña en su computadora.', m_chk_e_type: 'Para escribir el código en lugar de escanearlo.', m_chk_e_type_e: 'La cámara no lee el QR: escribes «ABCD-EFGH».',
        m_chk_e_add: 'Agrega otro trabajo (hasta 5).', m_chk_e_add_e: 'Entre semana en una tienda y el fin de semana en otra.', m_chk_e_del: 'Quita este empleo de tu Umbral (te pregunta antes).', m_chk_e_del_e: 'Ya no trabajas ahí.',
        m_chk_e_card: 'Agrega el empleo donde checas.', m_chk_e_card_e: 'En tu trabajo te dieron un QR.', m_chk_e_ok: 'Acepta el aviso y agrega el empleo.', m_chk_e_ok_e: 'Lees qué se comparte y tocas «Acepto y agrego».', m_chk_e_del_do: 'Confirma que quieres quitar el empleo.', m_chk_e_del_do_e: 'Cambiaste de trabajo.',
    },
    en: {
        em_h: 'Add your job', em_p: 'If your workplace uses SGN, ask Human Resources for your QR code. With it you clock in right here.', em_scan: 'Scan the QR', em_type: 'Type the code',
        em_add: '＋ Add job', em_list_h: 'My jobs', em_rm: 'Remove', em_rm_aria: 'Remove your job at {b}', em_none_h: 'You have not added a job yet', em_none_p: 'You add it once, in My profile, with the code Human Resources gives you.', em_none_b: 'Add my job', em_card_h: 'Does your workplace use SGN?', em_card_p: 'Add your job with the QR they give you and clock in from your phone.', em_card_b: 'Add my job',
        em_add_h: 'Add job', em_code: 'Code of 8 letters and numbers', em_next: 'Continue', em_cancel: 'Cancel', em_reading: 'Reading the QR…', em_noread: 'The QR could not be read. Take the photo straight on and with light, or type the code.',
        em_ok_h: 'Add your job at {b}', em_ok_1: '{b} will know you linked your Umbral, and since when.', em_ok_2: 'Your clock-ins stay in the business records. The place only if you allow it.', em_ok_3: 'You will see here the training they assign to you.', em_ok_4: 'The rest of your Umbral is not shared.',
        em_ok_do: 'I accept, add it', em_done: 'Done. You can now clock in at {b}.',
        em_del_h: 'Remove your job at {b}?', em_del_p: 'You will no longer clock in or see its training from Umbral. What the business recorded is kept.', em_del_do: 'Remove', em_gone: 'Job removed.',
        em_e_CODE_INVALID: 'That code no longer works. Ask Human Resources for a new one.', em_e_ALREADY_LINKED_HERE: 'You already added a job at that business.', em_e_TOO_MANY_LINKS: 'You already have 5 jobs. Remove one to add another.',
        em_e_CHK_OFF: 'It is not open yet.', em_e_RATE_LIMIT: 'Too many tries. Wait a few minutes.', em_e_BAD: 'Check the code: it has 8 letters and numbers.',
        m_chk_e_scan: 'Opens the camera to take a photo of the QR from your work.', m_chk_e_scan_e: 'Human Resources shows it on their computer.', m_chk_e_type: 'To type the code instead of scanning it.', m_chk_e_type_e: 'The camera cannot read the QR: you type “ABCD-EFGH”.',
        m_chk_e_add: 'Adds another job (up to 5).', m_chk_e_add_e: 'Weekdays at one shop and weekends at another.', m_chk_e_del: 'Removes this job from your Umbral (asks first).', m_chk_e_del_e: 'You no longer work there.',
        m_chk_e_card: 'Adds the job where you clock in.', m_chk_e_card_e: 'Your work gave you a QR.', m_chk_e_ok: 'Accept the notice and add the job.', m_chk_e_ok_e: 'You read what is shared and tap “I accept, add it”.', m_chk_e_del_do: 'Confirms you want to remove the job.', m_chk_e_del_do_e: 'You changed jobs.',
    },
};

// ctx: { open(), added(id), removed() } · H: el mismo de los demás módulos del Checador
function make(H, ctx) {
    const { S, T, esc } = H;
    H.addTexts('es', TEXTS.es); H.addTexts('en', TEXTS.en);
    const errText = (e) => { const k = `em_e_${(e && e.code) || ''}`; return e && e.code && T(k) !== k ? T(k) : H.errText(e); };

    const view = () => `<section class="mi-card chk-emp"><h2>${esc(T('em_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_p'))}</p>
        <button type="button" class="mi-btn block" data-act="chk-e-scan">${esc(T('em_scan'))}</button><button type="button" class="mi-btn ghost block" data-act="chk-e-type">${esc(T('em_type'))}</button></section>`;
    // Mi perfil › Mis empleos y grupos: aquí, y solo aquí, se agregan y se quitan (Daniel, 2026-12-23: lo que se hace una sola vez no sale en «Checar»)
    const list = (links, canAdd) => (links.length ? `<section class="mi-card"><h2>${esc(T('em_list_h'))}</h2><ul class="chkt-list">${links.map((l) => `<li class="chkt-row"><div><b>${esc(l.business)}</b></div><button type="button" class="mi-btn ghost small" data-act="chk-e-del" data-id="${esc(l.id)}" data-b="${esc(l.business)}" aria-label="${esc(T('em_rm_aria', { b: l.business }))}">${esc(T('em_rm'))}</button></li>`).join('')}</ul>${canAdd ? `<button type="button" class="mi-btn block" data-act="chk-e-add">${esc(T('em_add'))}</button>` : ''}</section>` : view());
    // «Checar · Empleos» sin ningún empleo: solo dice dónde se agrega
    const pointer = () => `<section class="mi-card chk-emp"><h2>${esc(T('em_none_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_none_p'))}</p><button type="button" class="mi-btn block" data-act="chk-pf-open" data-part="emps">${esc(T('em_none_b'))}</button></section>`;
    // en Servicios, para quien no tiene el Checador personal (su empleo no le cuesta: lo paga el negocio)
    const card = () => `<section class="mi-card chk-recv"><h2>${esc(T('em_card_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_card_p'))}</p><button type="button" class="mi-btn ghost" data-act="chk-e-card">${esc(T('em_card_b'))}</button></section>`;

    function modal(m) {
        const wrap = (inner, tag, attrs) => `<div class="mi-modal-bg" role="presentation"><${tag} class="mi-modal" role="dialog" aria-modal="true"${attrs || ''}>${inner}</${tag}></div>`;
        const errLine = `<p class="mi-err" id="mi-chk-e-err" role="alert"${m.error ? '' : ' hidden'}>${esc(m.error || '')}</p>`;
        const cancel = `<button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('em_cancel'))}</button>`;
        if (m.type === 'chk-e-add') return wrap(`<h2>${esc(T('em_add_h'))}</h2><button type="button" class="mi-btn block" data-act="chk-e-scan">${esc(T('em_scan'))}</button>
            <div class="mi-field"><label for="mi-chk-e-code">${esc(T('em_code'))}</label><input id="mi-chk-e-code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" placeholder="ABCD-EFGH"></div>${errLine}
            <div class="row">${cancel}<button type="submit" class="mi-btn">${esc(T('em_next'))}</button></div>`, 'form', ' id="mi-chk-e-form"');
        if (m.type === 'chk-e-ok') return wrap(`<h2>${esc(T('em_ok_h', { b: m.business }))}</h2><ul class="chk-emp-list">${['em_ok_1', 'em_ok_2', 'em_ok_3', 'em_ok_4'].map((k) => `<li>${esc(T(k, { b: m.business }))}</li>`).join('')}</ul>${errLine}
            <div class="row">${cancel}<button type="button" class="mi-btn" data-act="chk-e-ok">${esc(T('em_ok_do'))}</button></div>`, 'div');
        if (m.type === 'chk-e-del') return wrap(`<h2>${esc(T('em_del_h', { b: m.business }))}</h2><p class="mi-muted" style="margin:0">${esc(T('em_del_p'))}</p>${errLine}
            <div class="row">${cancel}<button type="button" class="mi-btn danger" data-act="chk-e-del-do">${esc(T('em_del_do'))}</button></div>`, 'div');
        return '';
    }

    const show = (m) => { S.modal = m; H.render(); };
    // ¿de qué negocio es? (no gasta el código): se enseña ANTES de aceptar
    async function preview(raw) {
        const code = codeFrom(raw);
        if (!code) { show({ type: 'chk-e-add', error: T('em_e_BAD') }); return; }
        try { const out = await H.api('POST', '/chk/link/preview', { code }); show({ type: 'chk-e-ok', code, business: out.business }); } catch (e) { if (!H.fail(e, true)) show({ type: 'chk-e-add', error: errText(e) }); }
    }
    // el lector del navegador, o el de reserva (iPhone) que se pide solo al usarlo
    function reader() {
        if (window.BarcodeDetector) return Promise.resolve();
        return new Promise((resolve, reject) => { const el = document.createElement('script'); el.src = '/BarcodeDetectorFallback.js'; el.onload = resolve; el.onerror = () => { el.remove(); reject(new Error('reader')); }; document.head.appendChild(el); });
    }
    // la foto se lee como «data:» (las reglas de seguridad de /mi no dejan cargar direcciones «blob:»)
    const asDataUrl = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(new Error('file')); r.readAsDataURL(file); });
    async function read(file) {
        H.toast(T('em_reading'));
        let text = '';
        try {
            await reader();
            const img = new Image(); img.src = await asDataUrl(file); await img.decode();
            const found = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(img);
            text = found && found[0] ? found[0].rawValue : '';
        } catch { text = ''; }
        if (!codeFrom(text)) { show({ type: 'chk-e-add', error: T('em_noread') }); return; }
        await preview(text);
    }
    // se pide la cámara dentro del mismo toque (si no, el iPhone no la abre)
    function scan() {
        const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', 'environment'); input.hidden = true;
        input.addEventListener('change', () => { const f = input.files && input.files[0]; input.remove(); if (f) read(f); });
        document.body.appendChild(input); input.click();
    }
    function submit() { const el = document.getElementById('mi-chk-e-code'); preview(el ? el.value : ''); }
    async function click(act, el) {
        if (act === 'chk-e-scan') { scan(); return; }
        if (act === 'chk-e-type' || act === 'chk-e-add') { show({ type: 'chk-e-add' }); return; }
        if (act === 'chk-e-card') { ctx.open(); return; }
        if (act === 'chk-e-del') { show({ type: 'chk-e-del', id: el.dataset.id, business: el.dataset.b }); return; }
        const m = S.modal; if (!m) return;
        if (act === 'chk-e-ok') {
            el.disabled = true;
            try { const out = await H.api('POST', '/chk/link', { code: m.code, consent: true }); S.modal = null; await ctx.added(out.id); H.toast(T('em_done', { b: m.business })); } catch (e) { if (!H.fail(e, true)) show({ ...m, error: errText(e) }); }
            return;
        }
        if (act === 'chk-e-del-do') {
            el.disabled = true;
            try { await H.api('DELETE', `/chk/link/${encodeURIComponent(m.id)}`); S.modal = null; await ctx.removed(); H.toast(T('em_gone')); } catch (e) { if (!H.fail(e, true)) show({ ...m, error: errText(e) }); }
        }
    }
    function focus() { const el = document.getElementById('mi-chk-e-code'); if (el) el.focus(); }
    // ¿la cámara del teléfono abrió Umbral con un código? Se toma una sola vez
    const hasPending = () => { try { return !!window.sessionStorage.getItem(PEND); } catch { return false; } };
    function usePending() { let code = ''; try { code = window.sessionStorage.getItem(PEND) || ''; window.sessionStorage.removeItem(PEND); } catch { /* nada */ } if (code) preview(code); }

    return { view, list, pointer, card, modal, click, submit, focus, hasPending, usePending };
}
if (typeof window !== 'undefined') window.ChkEmp = { make, codeFrom };
})();
