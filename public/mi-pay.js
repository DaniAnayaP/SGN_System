// «Mi cartera» (App 2) · UMBRAL · PAGO POR TRANSFERENCIA Y COMPROBANTE (Daniel, 2026-12-15: «que se muestre la cuenta de depósito, con los datos que debe colocar, concepto definido, y subir la captura o foto de pago»).
//   Después de «Contratar», la persona ve DÓNDE depositar (banco, titular y CLABE, cada dato con su botón «Copiar»), CUÁNTO y con qué CONCEPTO (lo arma el sistema: «UMBRAL» + el servicio + el número de su solicitud). Paga desde su propio
//   banco, vuelve aquí y sube la captura o la foto de su comprobante; el equipo de SGN la revisa en la Web y la confirma o la rechaza con un motivo. SGN NO cobra ni mueve dinero: solo enseña la cuenta y recibe la imagen.
//   · Tres pasos dentro de una misma hoja: «Cómo pagar» → «Sube tu comprobante» → «Comprobante enviado». La ficha de cada servicio (mi-umbral.js) trae los botones para volver a cualquiera de los tres.
//   · La cuenta la captura el equipo en la Web (una sola para todos los servicios). Mientras falte, la hoja dice «Todavía no está lista» y NO deja subir comprobante; nunca se inventa un dato de pago.
//   · La imagen se reduce en el aparato (máx. 1600 px, JPEG) antes de enviarse y el servidor la revisa y la reduce otra vez, sin los datos ocultos de la cámara. Se borra 60 días después de que el equipo confirma o rechaza.
//   · Sin internet el comprobante NO se guarda para después: se queda en la pantalla y se envía al tocar «Enviar comprobante» cuando haya conexión (si se cierra la app, hay que elegirlo otra vez).
// mi-pay.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, «Contratar» termina con el aviso de siempre).
(function () {
const TXT = {
    es: {
        py_sub: 'Contratar · paso {n} de 3', py_st_req: 'Solicitud', py_st_pay: 'Pago', py_st_conf: 'Confirmación',
        py_t_how: 'Cómo pagar', py_t_up: 'Sube tu comprobante', py_t_sent: 'Comprobante enviado', py_t_view: 'Tu comprobante',
        py_plan: 'Plan {name}', py_to_pay: 'A pagar', py_per_month: 'al mes', py_price_undef: 'Sin definir', py_price_note: 'El equipo de SGN todavía no define el precio de este servicio.',
        py_acc_miss_h: 'Todavía no está lista', py_acc_miss: 'El equipo de SGN aún no captura la cuenta de depósito. Tu solicitud ya quedó guardada: en cuanto la cuenta esté lista, aquí verás cómo pagar.',
        py_bank: 'Banco', py_holder: 'A nombre de', py_clabe: 'CLABE · 18 dígitos', py_concept: 'Concepto · ponlo tal cual',
        py_copy: 'Copiar', py_copied: 'Copiado', py_copy_aria: 'Copiar: {what}',
        py_tip_how: 'Con ese concepto el equipo encuentra tu pago. Cuando lo hagas, regresa aquí y sube tu comprobante.',
        py_how_h: 'Indicaciones del equipo', py_nocard: 'SGN no cobra ni mueve dinero: tú pagas desde tu banco y aquí solo subes tu comprobante.',
        py_btn_paid: 'Ya pagué: subir mi comprobante', py_btn_later: 'Pagar después', py_later_toast: 'Tu solicitud quedó guardada. Cuando pagues, sube tu comprobante desde Servicios.',
        py_no_request: 'Primero pide contratar este servicio.', py_close: 'Cerrar', py_back: 'Volver',
        py_rej_h: 'Pago no confirmado', py_rej: 'No pudimos ver tu pago en la cuenta.', py_rej_why: 'Motivo del equipo: «{why}».', py_rej_next: 'Revisa los datos y vuelve a subir tu comprobante.',
        py_up_sub: '{svc} · {concept}', py_take: 'Tomar foto', py_pick: 'Elegir captura', py_ready: 'Listo para enviar · {kb} KB', py_change: 'Cambiar', py_none: 'Aún no eliges ninguna imagen.',
        py_tip_data: 'Solo necesitamos ver el monto, la fecha, el concepto y la clave de rastreo. Si sale otro dato tuyo, puedes taparlo antes de subirlo.',
        py_tip_priv: 'Solo lo ve el equipo de SGN que confirma pagos. Se borra {days} días después de que lo revisen.',
        py_btn_send: 'Enviar comprobante', py_btn_sending: 'Enviando…', py_btn_cancel: 'Cancelar',
        py_sent_msg: 'Recibimos tu comprobante. El equipo lo revisa y te avisamos aquí y en Avisos.',
        py_tl_req: 'Solicitud enviada', py_tl_pay: 'Pago · comprobante enviado', py_tl_conf: 'Confirmación del equipo', py_tl_conf_w: 'En revisión. Te avisamos cuando el equipo la confirme.',
        py_replace: 'Subir otro comprobante', py_wait_tip: 'Si pasan varios días y sigue aquí, pide ayuda en Cuenta › Ayuda y soporte.',
        py_p_sent: 'Comprobante enviado', py_p_missing: 'Falta tu pago', py_p_rejected: 'Pago no confirmado',
        py_n_sent: 'El equipo de SGN lo está revisando.', py_n_missing: 'Pediste contratar, pero aún no subes tu comprobante.', py_n_rej: 'No pudimos ver tu pago en la cuenta.', py_n_why: 'Motivo del equipo: «{why}».',
        py_b_how: 'Ver cómo pagar', py_b_view: 'Ver mi comprobante', py_b_again: 'Subir otro comprobante', py_b_data: 'Ver los datos para pagar',
        py_loading: 'Cargando…', py_retry: 'Intentar de nuevo', py_e_load: 'No pudimos cargar los datos de pago. Intenta de nuevo.',
        py_e_PROOF: 'No pudimos leer esa imagen. Elige otra captura o foto (JPG, PNG o WebP, hasta 5 MB).', py_e_NO_REQUEST: 'Primero pide contratar este servicio.', py_e_ACCOUNT_UNDEFINED: 'La cuenta de depósito todavía no está lista.',
        py_e_ALREADY_CONTRACTED: 'Este servicio ya está contratado.', py_e_ALREADY_OPEN: 'Este servicio ya está abierto para ti.', py_e_CLOSED: 'Este servicio está cerrado por ahora.', py_e_NOT_READY: 'Este servicio todavía no está listo.',
        py_e_RATE_LIMIT: 'Demasiados intentos. Espera unos minutos.', py_e_OFFLINE: 'No hay internet. Tu comprobante sigue aquí: toca «Enviar comprobante» cuando tengas conexión.', py_e_ERROR: 'No se pudo enviar. Intenta de nuevo.',
        py_n_confirmed: '¡Listo! Tu pago de {svc} quedó confirmado: tienes el servicio hasta el {date}.', py_n_rejected: 'No pudimos confirmar tu pago de {svc}. {why}', py_bell: 'Umbral',
    },
    en: {
        py_sub: 'Subscribe · step {n} of 3', py_st_req: 'Request', py_st_pay: 'Payment', py_st_conf: 'Confirmation',
        py_t_how: 'How to pay', py_t_up: 'Upload your receipt', py_t_sent: 'Receipt sent', py_t_view: 'Your receipt',
        py_plan: '{name} plan', py_to_pay: 'To pay', py_per_month: 'per month', py_price_undef: 'Not set yet', py_price_note: 'The SGN team has not set the price of this service yet.',
        py_acc_miss_h: 'Not ready yet', py_acc_miss: 'The SGN team has not set up the deposit account yet. Your request is already saved: as soon as the account is ready, you will see how to pay here.',
        py_bank: 'Bank', py_holder: 'Account holder', py_clabe: 'CLABE · 18 digits', py_concept: 'Concept · write it exactly',
        py_copy: 'Copy', py_copied: 'Copied', py_copy_aria: 'Copy: {what}',
        py_tip_how: 'With that concept the team finds your payment. When you have paid, come back here and upload your receipt.',
        py_how_h: 'Notes from the team', py_nocard: 'SGN does not charge or move money: you pay from your own bank and here you only upload your receipt.',
        py_btn_paid: 'I paid: upload my receipt', py_btn_later: 'Pay later', py_later_toast: 'Your request is saved. When you pay, upload your receipt from Services.',
        py_no_request: 'First ask to subscribe to this service.', py_close: 'Close', py_back: 'Back',
        py_rej_h: 'Payment not confirmed', py_rej: 'We could not see your payment in the account.', py_rej_why: 'Team’s reason: “{why}”.', py_rej_next: 'Check the details and upload your receipt again.',
        py_up_sub: '{svc} · {concept}', py_take: 'Take photo', py_pick: 'Choose screenshot', py_ready: 'Ready to send · {kb} KB', py_change: 'Change', py_none: 'You have not chosen an image yet.',
        py_tip_data: 'We only need to see the amount, the date, the concept and the tracking key. If any other personal detail shows, you can cover it before uploading.',
        py_tip_priv: 'Only the SGN team that confirms payments sees it. It is deleted {days} days after they review it.',
        py_btn_send: 'Send receipt', py_btn_sending: 'Sending…', py_btn_cancel: 'Cancel',
        py_sent_msg: 'We received your receipt. The team reviews it and we will let you know here and in Notices.',
        py_tl_req: 'Request sent', py_tl_pay: 'Payment · receipt sent', py_tl_conf: 'Team confirmation', py_tl_conf_w: 'Under review. We will let you know when the team confirms it.',
        py_replace: 'Upload another receipt', py_wait_tip: 'If several days pass and it is still here, ask for help in Account › Help and support.',
        py_p_sent: 'Receipt sent', py_p_missing: 'Payment missing', py_p_rejected: 'Payment not confirmed',
        py_n_sent: 'The SGN team is reviewing it.', py_n_missing: 'You asked to subscribe, but you have not uploaded your receipt yet.', py_n_rej: 'We could not see your payment in the account.', py_n_why: 'Team’s reason: “{why}”.',
        py_b_how: 'See how to pay', py_b_view: 'View my receipt', py_b_again: 'Upload another receipt', py_b_data: 'See the payment details',
        py_loading: 'Loading…', py_retry: 'Try again', py_e_load: 'We could not load the payment details. Try again.',
        py_e_PROOF: 'We could not read that image. Choose another screenshot or photo (JPG, PNG or WebP, up to 5 MB).', py_e_NO_REQUEST: 'First ask to subscribe to this service.', py_e_ACCOUNT_UNDEFINED: 'The deposit account is not ready yet.',
        py_e_ALREADY_CONTRACTED: 'You already subscribed to this service.', py_e_ALREADY_OPEN: 'This service is already open for you.', py_e_CLOSED: 'This service is closed for now.', py_e_NOT_READY: 'This service is not ready yet.',
        py_e_RATE_LIMIT: 'Too many attempts. Wait a few minutes.', py_e_OFFLINE: 'No internet. Your receipt is still here: tap “Send receipt” when you are connected.', py_e_ERROR: 'It could not be sent. Try again.',
        py_n_confirmed: 'Done! Your payment for {svc} is confirmed: you have the service until {date}.', py_n_rejected: 'We could not confirm your payment for {svc}. {why}', py_bell: 'Umbral',
    },
};
const ICON = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.6v.2"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.4l2.6 1.6"/></svg>',
};
window.MiPay = function MiPay(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // Lo que sabe la hoja abierta: el servicio, el paso (how | up | sent | view), lo que contó el servidor (data = pago, svc = plan y precio) y lo que la persona va eligiendo
    let P = null; let opener = null; let copiedTimer = 0;
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: 'MXN', maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100); } catch { return `$${(cents / 100).toFixed(2)} MXN`; } };
    const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
    const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const code = (e) => { const c = e && e.code; return c && TXT.es[`py_e_${c}`] ? T(`py_e_${c}`) : T('py_e_ERROR'); };

    // ---- abrir y cargar ----
    async function load() {
        if (!P) return;
        P.loading = true; P.loadErr = false;
        try {
            const out = await H.api('GET', `/umbral/${encodeURIComponent(P.svc)}/payment`);
            if (!P) return;
            P.data = out.payment; P.plan = out.service;
            // sin solicitud o sin cuenta no hay nada que subir: el paso pedido se baja a «Cómo pagar»
            if ((P.step === 'up' && (!P.data.defined || !P.data.concept)) || (P.step === 'sent' && !P.data.proof)) P.step = 'how';
        } catch (e) { if (H.fail(e, true)) return; if (P) P.loadErr = true; }
        if (P) P.loading = false;
        if (S.modal && S.modal.type === 'pay-sheet') H.render();
    }
    function open(svc, step, el) {
        opener = el || null;
        P = { svc, step: step === 'up' || step === 'sent' ? step : 'how', data: null, plan: null, loading: true, loadErr: false, file: null, busy: false, error: '', copied: '', proofImg: '', proofErr: false };
        S.modal = { type: 'pay-sheet' };
        H.render();
        load();
    }
    function closeSheet() {
        P = null; S.modal = null; H.render();
        const back = opener; opener = null;
        if (back && back.dataset && back.dataset.act) { const again = document.querySelector(`[data-act="${back.dataset.act}"][data-svc="${back.dataset.svc}"]`); if (again && again.focus) again.focus(); }
    }
    const reset = () => { P = null; opener = null; clearTimeout(copiedTimer); };

    // ---- copiar un dato ----
    function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
        return new Promise((resolve, reject) => {
            const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-100px;opacity:0';
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy') ? resolve() : reject(new Error('copy')); } catch (err) { reject(err); } finally { ta.remove(); }
        });
    }
    async function copy(key) {
        if (!P || !P.data || !P.data.account) return;
        const a = P.data.account;
        const value = key === 'clabe' ? a.clabe : key === 'bank' ? a.bank : key === 'holder' ? a.holder : P.data.concept; // la CLABE se copia sin espacios: así la acepta cualquier app de banco
        try { await copyText(value); } catch { return; }
        P.copied = key; H.render();
        clearTimeout(copiedTimer); copiedTimer = setTimeout(() => { if (P) { P.copied = ''; if (S.modal && S.modal.type === 'pay-sheet') H.render(); } }, 2200);
    }

    // ---- elegir y reducir la imagen ----
    function pickFile(camera) {
        const el = document.createElement('input'); el.type = 'file'; el.accept = 'image/*'; el.hidden = true;
        if (camera) el.setAttribute('capture', 'environment');
        el.addEventListener('change', () => { const file = el.files && el.files[0]; el.remove(); if (file) readFile(file); });
        document.body.appendChild(el); el.click();
    }
    // La imagen se reduce en el aparato (máx. 1600 px, JPEG) y el servidor la revisa otra vez
    function readFile(file) {
        if (!P) return;
        if (!/^image\//.test(file.type || '')) { P.error = T('py_e_PROOF'); H.render(); return; }
        const fr = new FileReader();
        fr.onload = () => {
            const img = new Image();
            img.onload = () => {
                if (!P) return;
                const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)); const cv = document.createElement('canvas');
                cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
                const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height);
                const dataUrl = cv.toDataURL('image/jpeg', 0.82);
                P.file = { dataUrl, kb: Math.max(1, Math.round(((dataUrl.length - 23) * 3 / 4) / 1024)), name: (file.name || '').slice(0, 60) }; P.error = '';
                H.render();
            };
            img.onerror = () => { if (P) { P.error = T('py_e_PROOF'); H.render(); } };
            img.src = fr.result; // data: (la página no deja blob:)
        };
        fr.onerror = () => { if (P) { P.error = T('py_e_PROOF'); H.render(); } };
        fr.readAsDataURL(file);
    }
    async function send() {
        if (!P || P.busy || !P.file) return;
        P.busy = true; P.error = ''; H.render();
        try {
            const out = await H.api('PUT', `/umbral/${encodeURIComponent(P.svc)}/proof`, { image: P.file.dataUrl });
            if (S.me) S.me.umbral = out.umbral;
            if (!P) return;
            P.data = out.payment; P.plan = out.service; P.file = null; P.busy = false; P.step = 'sent'; P.proofImg = '';
            H.render(); H.reloadMe();
        } catch (e) {
            if (H.fail(e, true)) return;
            if (!P) return;
            P.busy = false; P.error = code(e); H.render();
            if (e && ['CLOSED', 'ALREADY_OPEN', 'ALREADY_CONTRACTED', 'NO_REQUEST', 'ACCOUNT_UNDEFINED'].includes(e.code)) { H.reloadMe(); load(); }
        }
    }
    async function viewProof() {
        if (!P) return;
        P.step = 'view'; P.proofImg = ''; P.proofErr = false; H.render();
        try { const out = await H.api('GET', `/umbral/${encodeURIComponent(P.svc)}/proof`); if (P && P.step === 'view') { P.proofImg = out.image; H.render(); } } catch (e) { if (H.fail(e, true)) return; if (P) { P.proofErr = true; H.render(); } }
    }

    // ---- pintar ----
    const stepper = (n) => {
        const names = [T('py_st_req'), T('py_st_pay'), T('py_st_conf')];
        return `<ol class="py-steps" aria-label="${esc(T('py_sub', { n }))}">${names.map((name, i) => {
            const k = i + 1; const cls = k < n ? 'done' : k === n ? 'now' : '';
            return `<li class="${cls}"${k === n ? ' aria-current="step"' : ''}><i>${k < n ? ICON.check : k}</i><span>${esc(name)}</span></li>`;
        }).join('')}</ol>`;
    };
    const head = (look, title, n) => `<h2 id="py-t" class="um-sheet-hd"><span class="um-sheet-logo">${look.logo}</span><span>${esc(look.title)}<small class="mi-muted">${esc(title)}${n ? ` · ${esc(T('py_sub', { n }))}` : ''}</small></span></h2>`;
    const shell = (body, foot) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal py-sheet" role="dialog" aria-modal="true" aria-labelledby="py-t"><div class="py-body">${body}</div><div class="py-foot">${foot}</div></div></div>`;
    const closeBtn = (first) => `<button type="button" class="um-link py-close" data-act="pay-close"${first ? ' data-py-first' : ''}>${esc(T('py_close'))}</button>`;
    const primary = (act, label, opts = {}) => `<button type="button" class="mi-btn um-btn block" data-act="${act}"${opts.first ? ' data-py-first' : ''}${opts.disabled ? ' disabled' : ''}>${esc(label)}</button>`;
    const note = (icon, text) => `<p class="py-tip">${icon}<span>${esc(text)}</span></p>`;

    // Un renglón de la cuenta con su botón «Copiar»
    function accRow(key, label, shown, extra) {
        const done = P.copied === key;
        return `<div class="py-row${extra ? ` ${extra}` : ''}"><small>${esc(label)}</small><b${key === 'clabe' ? ' class="py-mono"' : ''}>${esc(shown)}</b><button type="button" class="py-cp${done ? ' ok' : ''}" data-act="pay-copy" data-k="${key}" aria-label="${esc(T('py_copy_aria', { what: label }))}">${done ? ICON.check : ICON.copy}<span>${esc(T(done ? 'py_copied' : 'py_copy'))}</span></button></div>`;
    }
    function howStep(look) {
        const d = P.data; const plan = P.plan || {};
        const price = plan.priceCents == null ? `<b class="py-undef">${esc(T('py_price_undef'))}</b>` : `<b>${esc(money(plan.priceCents))} <small>${esc(T('py_per_month'))}</small></b>`;
        const amount = `<div class="py-amt"><span>${esc(T('py_plan', { name: plan.planName || '' }))}<br>${esc(T('py_to_pay'))}</span>${price}</div>${plan.priceCents == null ? `<p class="py-hint">${esc(T('py_price_note'))}</p>` : ''}`;
        const rejected = d.rejected || (d.proof && d.proof.status === 'rejected');
        const rej = rejected ? `<div class="py-msg wn" role="status"><b>${esc(T('py_rej_h'))}</b><span>${esc(T('py_rej'))}${d.note ? ` ${esc(T('py_rej_why', { why: d.note }))}` : ''} ${esc(T('py_rej_next'))}</span></div>` : '';
        let inner;
        let foot;
        if (!d.concept) {
            inner = `<p class="py-legend" role="status">${esc(T('py_no_request'))}</p>`; foot = closeBtn(true);
        } else if (!d.defined || !d.account) {
            inner = `${rej}<div class="py-msg" role="status"><b>${esc(T('py_acc_miss_h'))}</b><span>${esc(T('py_acc_miss'))}</span></div>`; foot = closeBtn(true);
        } else {
            const a = d.account;
            const how = plan.howToPay ? `<div class="py-how"><small>${esc(T('py_how_h'))}</small><p>${esc(plan.howToPay)}</p></div>` : '';
            inner = `${rej}${amount}<div class="py-acct" role="group" aria-label="${esc(T('py_t_how'))}">${accRow('bank', T('py_bank'), a.bank)}${accRow('holder', T('py_holder'), a.holder)}${accRow('clabe', T('py_clabe'), a.clabeText || a.clabe)}${accRow('concept', T('py_concept'), d.concept, 'key')}</div>${how}${note(ICON.info, T('py_tip_how'))}${note(ICON.lock, T('py_nocard'))}`;
            const hasProof = d.proof && d.proof.status === 'pending';
            foot = (hasProof ? primary('pay-sent', T('py_b_view'), { first: true }) + `<button type="button" class="um-link" data-act="pay-up">${esc(T('py_b_again'))}</button>` : primary('pay-up', T('py_btn_paid'), { first: true }) + `<button type="button" class="um-link" data-act="pay-later">${esc(T('py_btn_later'))}</button>`);
        }
        return shell(`${head(look, T('py_t_how'), d.concept ? 2 : 0)}${d.concept ? stepper(2) : ''}${inner}`, foot);
    }
    function upStep(look) {
        const d = P.data; const f = P.file;
        const picks = `<div class="py-pick"><button type="button" class="py-p" data-act="pay-take"${f ? '' : ' data-py-first'}>${ICON.camera}<span>${esc(T('py_take'))}</span></button><button type="button" class="py-p" data-act="pay-pick">${ICON.image}<span>${esc(T('py_pick'))}</span></button></div>`;
        const preview = f
            ? `<div class="py-proof"><img src="${esc(f.dataUrl)}" alt="${esc(T('py_t_up'))}"><div><b>${esc(f.name || T('py_t_up'))}</b><span>${esc(T('py_ready', { kb: f.kb }))}</span><button type="button" class="um-link py-chg" data-act="pay-pick">${esc(T('py_change'))}</button></div></div>`
            : `<p class="py-hint" role="status">${esc(T('py_none'))}</p>`;
        const body = `<h2 id="py-t" class="um-sheet-hd"><span class="um-sheet-logo">${look.logo}</span><span>${esc(T('py_t_up'))}<small class="mi-muted">${esc(T('py_up_sub', { svc: look.title, concept: d.concept }))}</small></span></h2>${picks}${preview}${note(ICON.info, T('py_tip_data'))}${note(ICON.lock, T('py_tip_priv', { days: d.keepDays || 60 }))}${P.error ? `<p class="mi-err" role="alert">${esc(P.error)}</p>` : ''}`;
        const foot = `<button type="button" class="mi-btn um-btn block" data-act="pay-send"${f ? ' data-py-first' : ''}${f && !P.busy ? '' : ' disabled'}>${esc(T(P.busy ? 'py_btn_sending' : 'py_btn_send'))}</button><button type="button" class="um-link" data-act="pay-how">${esc(T('py_btn_cancel'))}</button>`;
        return shell(body, foot);
    }
    function sentStep(look) {
        const d = P.data; const proof = d.proof || {};
        const row = (cls, icon, title, sub, extra) => `<li class="${cls}"><i>${icon}</i><div><b>${esc(title)}</b><span>${esc(sub)}</span>${extra || ''}</div></li>`;
        const tl = `<ol class="py-tl">${row('done', ICON.check, T('py_tl_req'), when(d.requestedAt))}${row('done', ICON.check, T('py_tl_pay'), `${when(proof.uploadedAt)}${d.concept ? ` · ${d.concept}` : ''}`, `<button type="button" class="um-link py-view" data-act="pay-view">${esc(T('py_b_view'))}</button>`)}${row('now', ICON.clock, T('py_tl_conf'), T('py_tl_conf_w'))}</ol>`;
        const body = `${head(look, T('py_t_sent'), 3)}${stepper(3)}<div class="py-msg ok" role="status"><span>${esc(T('py_sent_msg'))}</span></div>${tl}${note(ICON.info, T('py_wait_tip'))}`;
        return shell(body, `${closeBtn(true)}<button type="button" class="um-link" data-act="pay-up">${esc(T('py_replace'))}</button>`);
    }
    function viewStep(look) {
        const body = `${head(look, T('py_t_view'), 0)}${P.proofImg ? `<img class="py-big" src="${esc(P.proofImg)}" alt="${esc(T('py_t_view'))}">` : P.proofErr ? `<p class="mi-err" role="alert">${esc(T('py_e_load'))}</p>` : `<p class="mi-muted" role="status">${esc(T('py_loading'))}</p>`}`;
        return shell(body, `<button type="button" class="mi-btn um-btn block" data-act="pay-sent" data-py-first>${esc(T('py_back'))}</button>`);
    }
    function modal() {
        if (!P) return '';
        const look = H.look(P.svc);
        if (P.loading && !P.data) return shell(`${head(look, T('py_t_how'), 0)}<p class="mi-muted" role="status">${esc(T('py_loading'))}</p>`, closeBtn(true));
        if (!P.data) return shell(`${head(look, T('py_t_how'), 0)}<p class="mi-err" role="alert">${esc(T('py_e_load'))}</p>`, `${primary('pay-retry', T('py_retry'), { first: true })}${closeBtn(false)}`);
        if (P.step === 'up') return upStep(look);
        if (P.step === 'sent') return sentStep(look);
        if (P.step === 'view') return viewStep(look);
        return howStep(look);
    }

    function click(act, el) {
        switch (act) {
            case 'pay-open': open(el.dataset.svc, el.dataset.step, el); break;
            case 'pay-close': closeSheet(); break;
            case 'pay-retry': if (P) { P.data = null; H.render(); load(); } break;
            case 'pay-copy': copy(el.dataset.k); break;
            case 'pay-up': if (P && P.data && P.data.defined && P.data.concept) { P.step = 'up'; P.file = null; P.error = ''; H.render(); } break;
            case 'pay-how': if (P) { P.step = 'how'; P.error = ''; H.render(); } break;
            case 'pay-sent': if (P) { P.step = 'sent'; H.render(); } break;
            case 'pay-later': closeSheet(); H.toast(T('py_later_toast')); H.reloadMe(); break;
            case 'pay-take': pickFile(true); break;
            case 'pay-pick': pickFile(false); break;
            case 'pay-send': send(); break;
            case 'pay-view': viewProof(); break;
            default: break;
        }
    }
    function focus() { const dlg = document.querySelector('.py-sheet'); if (!dlg) return; const f = dlg.querySelector('[data-py-first]:not([disabled])') || dlg.querySelector('button:not([disabled])'); if (f && document.activeElement !== f && !dlg.contains(document.activeElement)) f.focus(); }
    // Tab no se sale de la hoja mientras está abierta (Esc ya cierra cualquier hoja en mi-app.js)
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab' || !S.modal || S.modal.type !== 'pay-sheet') return;
        const dlg = document.querySelector('.py-sheet'); if (!dlg) return;
        const items = [...dlg.querySelectorAll('button:not([disabled])')]; if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!dlg.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    // La campana: lo que el equipo decidió de su pago (sin cifras ni datos de la cuenta)
    function noticeText(n) {
        const svc = H.look(n.service).title;
        if (n.kind === 'confirmed') return T('py_n_confirmed', { svc, date: fmtYmd(n.until) });
        if (n.kind === 'rejected') return T('py_n_rejected', { svc, why: n.note ? T('py_n_why', { why: n.note }) : '' }).trim();
        return '';
    }
    return { open, modal, click, focus, reset, noticeText };
};
})();
