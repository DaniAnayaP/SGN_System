// «Mi cartera» (App 2) · UMBRAL: «Probar mes de prueba» y «Contratar» en cada una de las SIETE fichas de «Servicios de Umbral» (Daniel, 2026-12-15).
//   · Cada ficha dice en una línea cómo va la persona con ese servicio (Prueba: quedan N días · Contratado hasta … · Solicitud enviada · Prueba terminada…) y trae los botones «Probar mes de prueba» y «Contratar»
//     (o «Abrir» si ya tiene acceso). Al tocar uno se abre una HOJA de cobro: nombre, plan, precio al mes (hasta que SGN lo capture dice «Sin definir»), días de prueba, «cómo se paga» (lo escribe SGN; sin eso, «Por definir»)
//     y el botón de confirmar. SGN no cobra ni guarda tarjetas aquí: «Contratar» solo manda una SOLICITUD que el equipo de SGN confirma a mano.
//   · La prueba se abre DE VERDAD (el servidor la reconoce como puerta del servicio) y vale UNA sola vez por servicio; al terminar el servicio se cierra sin borrar nada y «Mis datos» sigue funcionando.
//   · Conecta y GPS todavía no tienen nada que abrir: sus botones abren la hoja con «Este servicio todavía no está listo» y solo «Cerrar».
// mi-umbral.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, las fichas salen sin los botones nuevos).
(function () {
const TXT = {
    es: {
        um_try: 'Probar mes de prueba', um_sub: 'Contratar',
        um_st_open_all: 'Abierto para todas las personas', um_st_trial: 'Prueba: quedan {n} días', um_st_trial1: 'Prueba: queda {n} día', um_st_contracted: 'Contratado hasta {date}', um_st_requested: 'Solicitud enviada',
        um_st_trial_ended: 'Prueba terminada', um_st_contract_ended: 'Contrato vencido el {date}', um_st_rejected: 'Solicitud no aceptada', um_st_closed: 'Cerrado por ahora', um_st_none: 'Prueba de {n} días', um_st_not_ready: 'Todavía no está listo',
        um_sheet_try: 'Probar mes de prueba', um_sheet_sub: 'Contratar', um_sheet_close: 'Cerrar', um_sheet_loading: 'Cargando…', um_sheet_err: 'No pudimos cargar los datos de cobro. Intenta de nuevo.', um_retry: 'Intentar de nuevo',
        um_plan: 'Plan', um_price: 'Precio al mes', um_price_undef: 'Sin definir', um_price_month: '{price} al mes', um_trial_days: 'Días de prueba', um_days: '{n} días', um_how: 'Cómo se paga', um_how_undef: 'Por definir', um_status: 'Tu estado',
        um_nocard: 'SGN no cobra ni guarda tarjetas aquí. Solo lleva el registro de quién probó o pidió contratar, y cuándo.',
        um_btn_start: 'Empezar mi mes de prueba', um_btn_request: 'Solicitar contratación', um_busy: 'Un momento…',
        um_trial_note: 'La prueba dura {n} días y empieza al confirmar. Al terminar, el servicio se cierra, pero tus datos se conservan y puedes descargarlos o borrarlos desde «Mis datos».',
        um_req_note: 'Esto solo envía una solicitud. El equipo de SGN la revisa y la confirma; mientras tanto verás «Solicitud enviada».',
        um_not_ready: 'Este servicio todavía no está listo.', um_trial_used: 'Ya usaste tu mes de prueba de este servicio. Solo se puede una vez.', um_req_pending: 'Ya enviaste tu solicitud. El equipo de SGN la está revisando.',
        um_req_done: 'Listo: enviamos tu solicitud. Cuando el equipo de SGN la confirme, aquí verás «Contratado».', um_trial_done: 'Tu prueba empezó: tienes {n} días.', um_req_toast: 'Solicitud enviada.',
        um_has_access: 'Ya tienes acceso a este servicio.', um_closed_note: 'Este servicio está cerrado por ahora.',
        um_e_CLOSED: 'Este servicio está cerrado por ahora.', um_e_NOT_READY: 'Este servicio todavía no está listo.', um_e_ALREADY_OPEN: 'Este servicio ya está abierto para ti.', um_e_ALREADY_CONTRACTED: 'Ya tienes este servicio contratado.',
        um_e_RATE_LIMIT: 'Demasiados intentos. Espera unos minutos.', um_e_NOT_FOUND: 'Ese servicio no existe.', um_e_ERROR: 'No se pudo. Intenta de nuevo.',
    },
    en: {
        um_try: 'Start free trial', um_sub: 'Subscribe',
        um_st_open_all: 'Open to everyone', um_st_trial: 'Trial: {n} days left', um_st_trial1: 'Trial: {n} day left', um_st_contracted: 'Subscribed until {date}', um_st_requested: 'Request sent',
        um_st_trial_ended: 'Trial ended', um_st_contract_ended: 'Subscription ended {date}', um_st_rejected: 'Request not accepted', um_st_closed: 'Closed for now', um_st_none: '{n}-day trial', um_st_not_ready: 'Not ready yet',
        um_sheet_try: 'Start free trial', um_sheet_sub: 'Subscribe', um_sheet_close: 'Close', um_sheet_loading: 'Loading…', um_sheet_err: 'We could not load the billing details. Try again.', um_retry: 'Try again',
        um_plan: 'Plan', um_price: 'Price per month', um_price_undef: 'Not set yet', um_price_month: '{price} per month', um_trial_days: 'Trial days', um_days: '{n} days', um_how: 'How it is paid', um_how_undef: 'To be defined', um_status: 'Your status',
        um_nocard: 'SGN does not charge or store cards here. It only keeps a record of who tried or asked to subscribe, and when.',
        um_btn_start: 'Start my free trial', um_btn_request: 'Request subscription', um_busy: 'One moment…',
        um_trial_note: 'The trial lasts {n} days and starts when you confirm. When it ends, the service closes, but your data is kept and you can download or delete it from “My data”.',
        um_req_note: 'This only sends a request. The SGN team reviews and confirms it; meanwhile you will see “Request sent”.',
        um_not_ready: 'This service is not ready yet.', um_trial_used: 'You already used your free trial of this service. It only works once.', um_req_pending: 'You already sent your request. The SGN team is reviewing it.',
        um_req_done: 'Done: we sent your request. When the SGN team confirms it, you will see “Subscribed” here.', um_trial_done: 'Your trial started: you have {n} days.', um_req_toast: 'Request sent.',
        um_has_access: 'You already have access to this service.', um_closed_note: 'This service is closed for now.',
        um_e_CLOSED: 'This service is closed for now.', um_e_NOT_READY: 'This service is not ready yet.', um_e_ALREADY_OPEN: 'This service is already open for you.', um_e_ALREADY_CONTRACTED: 'You already subscribed to this service.',
        um_e_RATE_LIMIT: 'Too many attempts. Wait a few minutes.', um_e_NOT_FOUND: 'That service does not exist.', um_e_ERROR: 'It could not be done. Try again.',
    },
};
window.MiUmbral = function MiUmbral(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // Lo que mandó el servidor sobre la hoja de cobro de cada servicio (se vuelve a pedir cada vez que se abre la hoja: así el precio siempre es el de hoy)
    let list = null; let loading = false; let loadErr = false; let opener = null;
    const me = (svc) => (S.me && S.me.umbral && S.me.umbral[svc]) || null;
    const settings = (svc) => (list || []).find((x) => x.service === svc) || null;
    const fmtDate = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: 'MXN' }).format(cents / 100); } catch { return `$${(cents / 100).toFixed(2)} MXN`; } };

    // La línea de estado de una ficha: [clase, texto]
    function statusOf(u) {
        if (!u) return ['', ''];
        switch (u.state) {
            case 'open_all': return ['ok', T('um_st_open_all')];
            case 'trial': return ['ok', T(u.daysLeft === 1 ? 'um_st_trial1' : 'um_st_trial', { n: u.daysLeft })];
            case 'contracted': return ['ok', T('um_st_contracted', { date: fmtDate(u.until) })];
            case 'requested': return ['info', T('um_st_requested')];
            case 'trial_ended': return ['warn', T('um_st_trial_ended')];
            case 'contract_ended': return ['warn', T('um_st_contract_ended', { date: fmtDate(u.until) })];
            case 'rejected': return ['warn', T('um_st_rejected')];
            case 'closed': return ['muted', T('um_st_closed')];
            case 'not_ready': return ['muted', T('um_st_not_ready')];
            default: return ['', T('um_st_none', { n: u.trialDays })];
        }
    }
    // Qué botones lleva la ficha según el estado
    function buttonsOf(svc, u, openBtn) {
        const btn = (act, key, ghost) => `<button type="button" class="mi-btn um-btn${ghost ? ' ghost' : ''}" data-act="${act}" data-svc="${esc(svc)}">${esc(T(key))}</button>`;
        if (!u) return openBtn || '';
        if (u.state === 'not_ready') return btn('um-try', 'um_try') + btn('um-sub', 'um_sub', true);
        if (u.access) return (openBtn || '') + (u.state === 'trial' && !u.requested ? btn('um-sub', 'um_sub', true) : '');
        if (u.state === 'closed') return '';
        const out = [];
        if (!u.trialUsed) out.push(btn('um-try', 'um_try'));
        if (!u.requested) out.push(btn('um-sub', 'um_sub', out.length > 0));
        return out.join('');
    }
    // La ficha entera. def = { id (el servicio), tile (data-svc-tile), logo, title, sub, badge, open (el botón «Abrir» de siempre) }
    function tile(def) {
        const u = me(def.id);
        const [cls, text] = statusOf(u);
        const state = u ? u.state : 'none';
        return `<article class="mi-svc mi-cart-tile um-tile" data-svc-tile="${esc(def.tile || def.id)}" data-um-state="${esc(state)}">${def.logo}<div class="mi-svc-body"><strong>${esc(def.title)}${def.badge || ''}</strong><small>${esc(def.sub)}</small>${text ? `<span class="um-status um-${cls || 'plain'}">${esc(text)}</span>` : ''}</div><div class="mi-svc-actions um-actions">${buttonsOf(def.id, u, def.open)}</div></article>`;
    }

    async function load() {
        loading = true; loadErr = false;
        try { list = (await H.api('GET', '/umbral')).services; } catch (e) { if (!H.fail(e, true)) loadErr = true; }
        loading = false;
        if (S.modal && S.modal.type === 'um-sheet') H.render();
    }
    function openSheet(svc, mode, el) {
        opener = el || null;
        S.modal = { type: 'um-sheet', svc, mode, busy: false, error: '', done: '' };
        H.render();
        load();
    }
    function focus() { const dlg = document.querySelector('.um-sheet'); if (!dlg) return; const f = dlg.querySelector('[data-um-first]') || dlg.querySelector('button'); if (f && document.activeElement !== f && !dlg.contains(document.activeElement)) f.focus(); }
    function closeSheet() {
        S.modal = null; H.render();
        const back = opener; opener = null;
        if (back && back.dataset) { const again = document.querySelector(`[data-act="${back.dataset.act}"][data-svc="${back.dataset.svc}"]`); if (again && again.focus) again.focus(); }
    }
    const msg = (e) => { const code = e && e.code; return code && TXT.es[`um_e_${code}`] ? T(`um_e_${code}`) : T('um_e_ERROR'); };

    async function confirm() {
        const m = S.modal; if (!m || m.busy) return;
        m.busy = true; m.error = ''; H.render();
        try {
            const out = await H.api('POST', `/umbral/${encodeURIComponent(m.svc)}/${m.mode === 'trial' ? 'trial' : 'request'}`, {});
            if (S.me) S.me.umbral = out.umbral;
            if (list) { const i = list.findIndex((x) => x.service === m.svc); if (i >= 0) list[i] = out.service; }
            if (m.mode === 'trial') {
                S.modal = null; H.render(); H.toast(T('um_trial_done', { n: out.service.daysLeft || out.service.trialDays }));
                H.reloadMe(); // el servicio ya está abierto: la ficha trae «Abrir» y las puertas de /me se vuelven a leer
            } else {
                m.busy = false; m.done = out.already ? 'pending' : 'sent'; H.render(); H.toast(T('um_req_toast')); H.reloadMe();
            }
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false; m.error = msg(e); H.render();
            if (e && ['CLOSED', 'ALREADY_OPEN', 'ALREADY_CONTRACTED'].includes(e.code)) H.reloadMe();
        }
    }

    // La hoja de cobro (role dialog; el fondo y la tecla Esc cierran como en las demás hojas de la app)
    function modal(m) {
        const look = H.look(m.svc); const set = settings(m.svc); const u = me(m.svc);
        const trial = m.mode === 'trial';
        const title = `<h2 id="um-sheet-t" class="um-sheet-hd"><span class="um-sheet-logo">${look.logo}</span><span>${esc(look.title)}<small class="mi-muted">${esc(T(trial ? 'um_sheet_try' : 'um_sheet_sub'))}</small></span></h2>`;
        const closeBtn = (first) => `<button type="button" class="mi-btn ghost um-btn block" data-act="um-close" ${first ? 'data-um-first' : ''}>${esc(T('um_sheet_close'))}</button>`;
        const wrap = (inner) => `<div class="mi-modal-bg um-bg" role="presentation"><div class="mi-modal um-sheet" role="dialog" aria-modal="true" aria-labelledby="um-sheet-t">${title}${inner}</div></div>`;
        if (u && u.state === 'not_ready') return wrap(`<p class="um-legend" role="status">${esc(T('um_not_ready'))}</p>${closeBtn(true)}`);
        if (!set) {
            return wrap(loadErr
                ? `<p class="mi-err" role="alert">${esc(T('um_sheet_err'))}</p><button type="button" class="mi-btn um-btn block" data-act="um-retry" data-um-first>${esc(T('um_retry'))}</button>${closeBtn(false)}`
                : `<p class="mi-muted" role="status">${esc(T('um_sheet_loading'))}</p>${closeBtn(true)}`);
        }
        const row = (k, v, undef) => `<div class="um-row"><dt>${esc(k)}</dt><dd${undef ? ' class="um-undef"' : ''}>${esc(v)}</dd></div>`;
        const facts = `<dl class="um-facts">${row(T('um_plan'), set.planName || '')}${set.priceCents == null ? row(T('um_price'), T('um_price_undef'), true) : row(T('um_price'), T('um_price_month', { price: money(set.priceCents) }))}
            ${row(T('um_trial_days'), T('um_days', { n: set.trialDays }))}${set.howToPay ? row(T('um_how'), set.howToPay) : row(T('um_how'), T('um_how_undef'), true)}</dl>`;
        const [stCls, stText] = statusOf(u);
        const status = stText && !(u && u.state === 'none') ? `<p class="um-status um-${stCls || 'plain'}" role="status">${esc(T('um_status'))}: ${esc(stText)}</p>` : '';
        const note = `<p class="mi-muted um-note">${esc(T('um_nocard'))}</p>`;
        if (m.done) return wrap(`${facts}${status}<p class="um-done" role="status">${esc(T(m.done === 'sent' ? 'um_req_done' : 'um_req_pending'))}</p>${note}${closeBtn(true)}`);
        // ¿Todavía se puede lo que pidió? (la ficha pudo cambiar mientras la hoja estaba abierta)
        let blocked = '';
        if (u && u.access) blocked = T('um_has_access');
        else if (u && u.state === 'closed') blocked = T('um_closed_note');
        else if (trial && u && u.trialUsed) blocked = T('um_trial_used');
        else if (!trial && u && u.requested) blocked = T('um_req_pending');
        if (blocked) return wrap(`${facts}${status}<p class="um-legend" role="status">${esc(blocked)}</p>${note}${closeBtn(true)}`);
        const explain = trial ? T('um_trial_note', { n: set.trialDays }) : T('um_req_note');
        const go = `<button type="button" class="mi-btn um-btn block" data-act="um-confirm" data-um-first ${m.busy ? 'disabled' : ''}>${esc(m.busy ? T('um_busy') : T(trial ? 'um_btn_start' : 'um_btn_request'))}</button>`;
        return wrap(`${facts}${status}<p class="mi-muted um-note">${esc(explain)}</p>${note}${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}${go}${closeBtn(false)}`);
    }

    async function click(act, el) {
        switch (act) {
            case 'um-try': openSheet(el.dataset.svc, 'trial', el); break;
            case 'um-sub': openSheet(el.dataset.svc, 'request', el); break;
            case 'um-close': closeSheet(); break;
            case 'um-confirm': await confirm(); break;
            case 'um-retry': list = null; load(); H.render(); break;
            default: break;
        }
    }
    // Esc cierra la hoja y devuelve el foco al botón que la abrió; Tab no se sale de la hoja mientras está abierta
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && S.modal && S.modal.type === 'um-sheet') { event.stopImmediatePropagation(); closeSheet(); return; }
        if (event.key !== 'Tab' || !S.modal || S.modal.type !== 'um-sheet') return;
        const dlg = document.querySelector('.um-sheet'); if (!dlg) return;
        const items = [...dlg.querySelectorAll('button:not([disabled])')]; if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!dlg.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    const reset = () => { list = null; loading = false; loadErr = false; opener = null; };
    return { tile, modal, click, focus, reset, statusOf, state: (svc) => (me(svc) ? me(svc).state : '') };
};
})();
