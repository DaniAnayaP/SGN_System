// «Mi cartera» · PEDIR SOPORTE (Daniel, 2026-12-14): dentro de Cuenta › Ayuda y soporte, la persona le cuenta a soporte de SGN qué pasó y sigue su solicitud aquí mismo.
//   · NUEVA SOLICITUD: «¿Qué pasó?», «¿Qué tanto te frena?» (4 opciones), «¿Dónde pasó?» (ya viene con la última pantalla que visitó; se puede cambiar) y hasta 3 capturas (se reducen aquí, en el teléfono, antes de mandarse).
//   · MIS SOLICITUDES: Recibida → En revisión → En trabajo → Por confirmar; lo que contesta soporte («Soporte de SGN», nunca quién fue) y «¿Ya quedó resuelto?» (Sí, quedó / Todavía no, con una nota opcional).
//   · Solo se manda lo que la persona escribe, la pantalla que dice y las fotos que agrega. Nadie de soporte abre su cuenta ni ve sus montos. No se inventa ningún teléfono, correo ni WhatsApp.
//   · Es una pantalla más de Cuenta (S.view = 'me-support'); el borrador vive en la memoria de la página: repintar la pantalla o salir y volver no lo borra; cerrar sesión sí.
// mi-sup.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, Ayuda y soporte queda como siempre).
(function () {
const IMPACTS = ['blocked', 'trouble', 'annoying', 'question'];
const STEPS = ['received', 'review', 'working', 'confirm'];
const TXT = {
    es: {
        sup_title: 'Pedir soporte', sup_bell: 'Soporte', sup_hint: 'Si algo no funciona o tienes una duda, cuéntanos. Te contestamos aquí mismo.', sup_new_btn: 'Nueva solicitud', sup_mine_btn: 'Mis solicitudes', sup_mine_open: 'Mis solicitudes · {n} abierta(s)',
        sup_list_h: 'Mis solicitudes', sup_empty: 'Todavía no has pedido soporte.', sup_loading: 'Cargando tus solicitudes…', sup_retry: 'Intentar de nuevo', sup_back: 'Atrás',
        sup_f_what: '¿Qué pasó?', sup_f_what_ph: 'Cuéntanos qué hacías y qué viste en la pantalla.', sup_f_what_hint: 'Mínimo {min} letras.', sup_f_impact: '¿Qué tanto te frena?', sup_f_where: '¿Dónde pasó?', sup_f_where_opt: 'Opcional', sup_f_where_ph: 'Por ejemplo: Finanzas personales',
        sup_i_blocked: 'No puedo usar la app', sup_i_blocked_h: 'Algo me impide seguir.', sup_i_trouble: 'Puedo seguir, pero con problemas', sup_i_trouble_h: 'Funciona mal o a medias.', sup_i_annoying: 'Me estorba, pero puede esperar', sup_i_annoying_h: 'No me detiene.', sup_i_question: 'Es una duda o una mejora', sup_i_question_h: 'Quiero saber cómo se hace o proponer algo.',
        sup_i_s_blocked: 'No puedo usar la app', sup_i_s_trouble: 'Con problemas', sup_i_s_annoying: 'Me estorba', sup_i_s_question: 'Duda o mejora',
        sup_f_shots: 'Capturas', sup_f_shots_hint: 'Opcional, hasta {n}. Se reducen antes de mandarse.', sup_f_add: 'Agregar captura', sup_f_del: 'Quitar captura',
        sup_privacy: 'Solo mandamos lo que escribes, la pantalla y las fotos que agregues. Nadie de soporte abre tu cuenta ni ve tus montos.', sup_nopin: 'No escribas tu PIN ni datos de tarjetas.',
        sup_send: 'Enviar solicitud', sup_sending: 'Enviando…', sup_cancel: 'Cancelar', sup_sent: 'Listo, mandamos tu solicitud.', sup_shot_fail: 'Tu solicitud se mandó, pero una captura no se pudo subir.',
        sup_s_received: 'Recibida', sup_s_review: 'En revisión', sup_s_working: 'En trabajo', sup_s_confirm: 'Por confirmar', sup_s_closed: 'Cerrada',
        sup_closed_person: 'Tú la cerraste: ya quedó resuelta.', sup_closed_sgn: 'Soporte cerró esta solicitud.', sup_closed_on: 'Cerrada el {date}', sup_sent_on: 'Enviada el {date}',
        sup_d_yours: 'Tu solicitud', sup_d_where: 'Dónde: {where}', sup_d_shots: 'Tus capturas', sup_d_talk: 'Conversación', sup_d_none: 'Soporte todavía no ha contestado. Te avisamos aquí y en tus avisos cuando haya algo.', sup_d_sgn: 'Soporte de SGN', sup_d_you: 'Tú',
        sup_ev_resolved: 'Marcaste que ya quedó resuelto.', sup_ev_reopened: 'Dijiste que todavía no.',
        sup_c_h: '¿Ya quedó resuelto?', sup_c_hint: 'Soporte dice que ya está listo. Cuéntanos si te funcionó.', sup_c_yes: 'Sí, quedó', sup_c_no: 'Todavía no', sup_c_note: 'Cuéntanos qué sigue pasando', sup_c_note_opt: 'Opcional', sup_c_note_send: 'Enviar', sup_resolved_toast: 'Gracias, cerramos tu solicitud.', sup_reopened_toast: 'Gracias, soporte la va a revisar otra vez.',
        sup_n_reply: 'Soporte respondió tu solicitud.', sup_n_confirm: 'Tu solicitud está por confirmar: ¿ya quedó resuelto?', sup_n_closed: 'Tu solicitud se cerró.',
        act_k_support_sent: 'Pediste soporte', act_k_support_reply: 'Soporte respondió tu solicitud', act_k_support_resolved: 'Confirmaste que ya quedó resuelto', act_k_support_reopened: 'Dijiste que todavía no estaba resuelto',
        ac_n_support: 'Soporte', ac_n_support_h: 'Respuestas a tus solicitudes',
        sup_e_IMPACT: 'Elige qué tanto te frena.', sup_e_TEXT: 'Cuéntanos qué pasó (al menos {min} letras).', sup_e_TEXT_LONG: 'Es muy largo: máximo {max} letras.', sup_e_WHERE: 'Ese lugar es muy largo: máximo {max} letras.', sup_e_NOTE: 'La nota es muy larga: máximo {max} letras.',
        sup_e_TOO_MANY_OPEN: 'Ya tienes {n} solicitudes abiertas. Cuando se cierre una, puedes mandar otra.', sup_e_TOO_MANY_NEW: 'Mandaste varias en poco tiempo. Intenta más tarde.', sup_e_IMAGE: 'Esa imagen no se pudo usar. Prueba con otra.', sup_e_FILES_MAX: 'Máximo {n} capturas.', sup_e_CLOSED: 'Esta solicitud ya está cerrada.', sup_e_NOT_CONFIRM: 'Por ahora no se puede responder esto.',
    },
    en: {
        sup_title: 'Get support', sup_bell: 'Support', sup_hint: 'If something does not work or you have a question, tell us. We will answer you right here.', sup_new_btn: 'New request', sup_mine_btn: 'My requests', sup_mine_open: 'My requests · {n} open',
        sup_list_h: 'My requests', sup_empty: 'You have not asked for support yet.', sup_loading: 'Loading your requests…', sup_retry: 'Try again', sup_back: 'Back',
        sup_f_what: 'What happened?', sup_f_what_ph: 'Tell us what you were doing and what you saw on the screen.', sup_f_what_hint: 'At least {min} letters.', sup_f_impact: 'How much does it stop you?', sup_f_where: 'Where did it happen?', sup_f_where_opt: 'Optional', sup_f_where_ph: 'For example: Personal finances',
        sup_i_blocked: 'I cannot use the app', sup_i_blocked_h: 'Something keeps me from going on.', sup_i_trouble: 'I can go on, but with problems', sup_i_trouble_h: 'It works badly or halfway.', sup_i_annoying: 'It bothers me, but it can wait', sup_i_annoying_h: 'It does not stop me.', sup_i_question: 'A question or an idea', sup_i_question_h: 'I want to know how to do something or suggest something.',
        sup_i_s_blocked: 'Cannot use the app', sup_i_s_trouble: 'With problems', sup_i_s_annoying: 'Bothers me', sup_i_s_question: 'Question or idea',
        sup_f_shots: 'Screenshots', sup_f_shots_hint: 'Optional, up to {n}. They are made smaller before they are sent.', sup_f_add: 'Add a screenshot', sup_f_del: 'Remove screenshot',
        sup_privacy: 'We only send what you write, the screen you name and the photos you add. Nobody in support opens your account or sees your amounts.', sup_nopin: 'Do not write your PIN or card details.',
        sup_send: 'Send request', sup_sending: 'Sending…', sup_cancel: 'Cancel', sup_sent: 'Done, we sent your request.', sup_shot_fail: 'Your request was sent, but one screenshot could not be uploaded.',
        sup_s_received: 'Received', sup_s_review: 'In review', sup_s_working: 'Being worked on', sup_s_confirm: 'To confirm', sup_s_closed: 'Closed',
        sup_closed_person: 'You closed it: it is solved.', sup_closed_sgn: 'Support closed this request.', sup_closed_on: 'Closed on {date}', sup_sent_on: 'Sent on {date}',
        sup_d_yours: 'Your request', sup_d_where: 'Where: {where}', sup_d_shots: 'Your screenshots', sup_d_talk: 'Conversation', sup_d_none: 'Support has not answered yet. We will let you know here and in your notices when there is something.', sup_d_sgn: 'SGN support', sup_d_you: 'You',
        sup_ev_resolved: 'You marked it as solved.', sup_ev_reopened: 'You said it was not solved yet.',
        sup_c_h: 'Is it solved now?', sup_c_hint: 'Support says it is ready. Tell us if it worked for you.', sup_c_yes: 'Yes, it is solved', sup_c_no: 'Not yet', sup_c_note: 'Tell us what is still happening', sup_c_note_opt: 'Optional', sup_c_note_send: 'Send', sup_resolved_toast: 'Thanks, we closed your request.', sup_reopened_toast: 'Thanks, support will look at it again.',
        sup_n_reply: 'Support answered your request.', sup_n_confirm: 'Your request is waiting for you: is it solved now?', sup_n_closed: 'Your request was closed.',
        act_k_support_sent: 'You asked for support', act_k_support_reply: 'Support answered your request', act_k_support_resolved: 'You confirmed it was solved', act_k_support_reopened: 'You said it was not solved yet',
        ac_n_support: 'Support', ac_n_support_h: 'Answers to your requests',
        sup_e_IMPACT: 'Choose how much it stops you.', sup_e_TEXT: 'Tell us what happened (at least {min} letters).', sup_e_TEXT_LONG: 'It is too long: {max} letters at most.', sup_e_WHERE: 'That place is too long: {max} letters at most.', sup_e_NOTE: 'The note is too long: {max} letters at most.',
        sup_e_TOO_MANY_OPEN: 'You already have {n} open requests. When one is closed, you can send another.', sup_e_TOO_MANY_NEW: 'You sent several in a short time. Try again later.', sup_e_IMAGE: 'That image could not be used. Try another one.', sup_e_FILES_MAX: '{n} screenshots at most.', sup_e_CLOSED: 'This request is already closed.', sup_e_NOT_CONFIRM: 'This cannot be answered right now.',
    },
};
const CHEV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
const SHOT_SIDE = 1280;
const BASE = '/api/public/mi';

window.MiSupport = function MiSupport(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const LIM = { textMin: 10, textMax: 1000, whereMax: 60, noteMax: 500, files: 3, openMax: 5 };
    let lastWhere = ''; // el nombre de la última pantalla que la persona visitó (sin contar Cuenta, Ayuda ni esta pantalla)
    const blank = () => ({ impact: '', where: lastWhere, text: '', files: [] });
    const fresh = () => ({ loaded: false, loading: false, error: false, list: [], open: 0, limits: { ...LIM }, step: 'list', id: 0, draft: blank(), sending: false, err: '', thumbs: {}, thumbBusy: {}, noOpen: false, note: '', busy: false });
    let Q = fresh();
    const lim = () => Q.limits || LIM;
    const here = () => S.view === 'me-support';
    const redraw = () => { if (S.token && S.me && (S.view === 'me-support' || S.view === 'me-help')) H.render(); };

    // ---- lo que la app le avisa ----
    function noteScreen(title, view, tab) {
        if (view === 'me-support' || view === 'me-help' || (tab === 'me' && !view)) return; // Cuenta, Ayuda y esta pantalla no cuentan como «dónde pasó»
        const t = String(title || '').trim(); if (t) lastWhere = Array.from(t).slice(0, LIM.whereMax).join('');
    }
    function reset() { Q = fresh(); lastWhere = ''; }
    function afterMe() { /* las solicitudes se piden cuando se abre Ayuda o esta pantalla */ }

    // ---- datos ----
    const errOf = (e) => {
        const code = e && e.code; const key = `sup_e_${code}`;
        const L = lim();
        const hasKey = !!(code && TXT.es[key]);
        return hasKey ? T(key, { min: L.textMin, max: code === 'WHERE' ? L.whereMax : code === 'NOTE' ? L.noteMax : L.textMax, n: code === 'TOO_MANY_OPEN' ? L.openMax : L.files }) : H.errText(e);
    };
    function take(out) {
        if (!out) return;
        if (Array.isArray(out.tickets)) Q.list = out.tickets;
        if (Number.isFinite(out.open)) Q.open = out.open;
        if (out.limits && typeof out.limits === 'object') Q.limits = { ...LIM, ...out.limits };
    }
    function putTicket(t) { if (!t) return; const i = Q.list.findIndex((x) => x.id === t.id); if (i >= 0) Q.list[i] = t; else Q.list.unshift(t); }
    async function load() {
        if (Q.loading || !S.token) return;
        Q.loading = true; Q.error = false;
        try { take(await H.api('GET', '/support')); Q.loaded = true; } catch (e) { if (!H.fail(e, true)) Q.error = true; }
        Q.loading = false;
        if (Q.step === 'detail' && Q.id) loadThumbs(byId(Q.id));
        redraw();
    }
    const byId = (id) => Q.list.find((t) => t.id === id) || null;
    // Las capturas se piden con la sesión (no son un enlace público) y se enseñan como data: (la página no deja blob:)
    function loadThumbs(t) {
        if (!t) return;
        for (const f of t.files || []) {
            const key = `${t.id}:${f.id}`;
            if (Q.thumbs[key] || Q.thumbBusy[key]) continue;
            Q.thumbBusy[key] = true;
            fetch(`${BASE}/support/${t.id}/files/${f.id}`, { headers: { Authorization: `Bearer ${S.token}` }, cache: 'no-store' })
                .then((res) => (res.ok ? res.blob() : null))
                .then((blob) => (blob ? new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result || '')); fr.onerror = () => ok(''); fr.readAsDataURL(blob); }) : ''))
                .then((url) => { if (url) { Q.thumbs[key] = url; if (Q.step === 'detail' && Q.id === t.id) redraw(); } })
                .catch(() => { /* sin la captura por ahora: se ve el espacio vacío */ })
                .finally(() => { delete Q.thumbBusy[key]; });
        }
    }

    // ---- vistas ----
    const fmtAt = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
    const fmtDay = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
    const back = () => `<div class="mi-backbar" style="padding:0 0 .1rem"><button type="button" class="mi-btn ghost small" data-act="sup-back">‹ ${esc(T('sup_back'))}</button></div>`;
    const spin = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
    const chip = (status) => `<span class="mis-chip s-${esc(status)}">${esc(T(`sup_s_${status}`))}</span>`;

    // La tarjeta de Ayuda y soporte: dos botones
    function card() {
        if (!Q.loaded && !Q.loading && !Q.error) setTimeout(load, 0);
        const mine = Q.open > 0 ? T('sup_mine_open', { n: Q.open }) : T('sup_mine_btn');
        return `<section class="mi-card mis-card"><h2>${esc(T('sup_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sup_hint'))}</p>
            <button type="button" class="mi-btn block" data-act="sup-open">${esc(T('sup_new_btn'))}</button>
            <button type="button" class="mi-btn ghost block" data-act="sup-list">${esc(mine)}</button></section>`;
    }
    function listBody() {
        if (Q.loading && !Q.loaded) return spin();
        if (Q.error && !Q.loaded) return `<section class="mi-card"><p class="mi-empty">${esc(T('e_ERROR'))}</p><button type="button" class="mi-btn block" data-act="sup-retry">${esc(T('sup_retry'))}</button></section>`;
        const rows = Q.list.map((t) => {
            const first = Array.from(String(t.text || '').replace(/\s+/g, ' ')).slice(0, 70).join('');
            return `<button type="button" class="mis-row" data-act="sup-detail" data-id="${t.id}"><span class="mis-rt"><b>${esc(first)}</b><span class="mis-meta">${chip(t.status)}<small>${esc([T(`sup_i_s_${t.impact}`), fmtDay(t.createdAt)].filter(Boolean).join(' · '))}</small></span></span><i class="mis-chv" aria-hidden="true">${CHEV}</i></button>`;
        }).join('');
        return `<section class="mi-card mis-card"><div class="mi-card-title"><h2>${esc(T('sup_list_h'))}</h2></div>${rows ? `<div class="mis-list">${rows}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('sup_empty'))}</p>`}
            <button type="button" class="mi-btn block" data-act="sup-open">${esc(T('sup_new_btn'))}</button></section>`;
    }
    function newBody() {
        const d = Q.draft; const L = lim();
        const opts = IMPACTS.map((k) => `<button type="button" class="mis-opt${d.impact === k ? ' on' : ''}" role="radio" aria-checked="${d.impact === k ? 'true' : 'false'}" data-act="sup-impact" data-v="${k}"><i class="mis-rd" aria-hidden="true"></i><span><b>${esc(T(`sup_i_${k}`))}</b><small>${esc(T(`sup_i_${k}_h`))}</small></span></button>`).join('');
        const shots = d.files.map((f, i) => `<div class="mis-shot"><img src="${esc(f.url)}" alt=""><button type="button" class="mis-x" data-act="sup-del-file" data-i="${i}" aria-label="${esc(T('sup_f_del'))}">×</button></div>`).join('');
        const room = d.files.length < L.files;
        return `<section class="mi-card mis-card"><h2>${esc(T('sup_title'))}</h2>
            <div class="mi-field"><label for="mi-sup-text">${esc(T('sup_f_what'))}</label><textarea id="mi-sup-text" class="mis-ta" data-sup="text" rows="5" maxlength="${L.textMax}" placeholder="${esc(T('sup_f_what_ph'))}"${Q.sending ? ' disabled' : ''}>${esc(d.text)}</textarea>
                <small class="mi-muted mis-count"><span>${esc(T('sup_f_what_hint', { min: L.textMin }))}</span><span id="mi-sup-count">${Array.from(d.text).length} / ${L.textMax}</span></small></div>
            <div class="mi-field" role="radiogroup" aria-labelledby="mi-sup-imp-h"><span class="mi-label" id="mi-sup-imp-h">${esc(T('sup_f_impact'))}</span><div class="mis-opts">${opts}</div></div>
            <div class="mi-field"><label for="mi-sup-where">${esc(T('sup_f_where'))} <em class="mis-opt-tag">${esc(T('sup_f_where_opt'))}</em></label><input type="text" id="mi-sup-where" data-sup="where" maxlength="${L.whereMax}" value="${esc(d.where)}" placeholder="${esc(T('sup_f_where_ph'))}" autocomplete="off"${Q.sending ? ' disabled' : ''}></div>
            <div class="mi-field"><span class="mi-label">${esc(T('sup_f_shots'))} <em class="mis-opt-tag">${esc(T('sup_f_where_opt'))}</em></span><small class="mi-muted">${esc(T('sup_f_shots_hint', { n: L.files }))}</small>
                ${shots ? `<div class="mis-shots">${shots}</div>` : ''}${room ? `<button type="button" class="mi-btn ghost" data-act="sup-add-file"${Q.sending ? ' disabled' : ''}>${esc(T('sup_f_add'))}</button>` : ''}</div>
            <p class="mi-muted mis-priv">${esc(T('sup_privacy'))} ${esc(T('sup_nopin'))}</p>
            <p class="mi-err" role="alert" id="mi-sup-err"${Q.err ? '' : ' hidden'}>${esc(Q.err)}</p>
            <button type="button" class="mi-btn block" data-act="sup-send"${Q.sending ? ' disabled' : ''}>${esc(T(Q.sending ? 'sup_sending' : 'sup_send'))}</button>
            <button type="button" class="mi-btn ghost block" data-act="sup-cancel"${Q.sending ? ' disabled' : ''}>${esc(T('sup_cancel'))}</button></section>`;
    }
    function stepsHtml(t) {
        const at = STEPS.indexOf(t.status);
        return `<ol class="mis-steps" aria-label="${esc(T(`sup_s_${t.status}`))}">${STEPS.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}><i aria-hidden="true"></i><span>${esc(T(`sup_s_${s}`))}</span></li>`).join('')}</ol>`;
    }
    function confirmHtml(t) {
        if (t.status !== 'confirm') return '';
        const L = lim();
        if (Q.noOpen) {
            return `<section class="mi-card mis-card mis-confirm"><h2>${esc(T('sup_c_h'))}</h2><div class="mi-field"><label for="mi-sup-note">${esc(T('sup_c_note'))} <em class="mis-opt-tag">${esc(T('sup_c_note_opt'))}</em></label>
                <textarea id="mi-sup-note" class="mis-ta" data-sup="note" rows="3" maxlength="${L.noteMax}"${Q.busy ? ' disabled' : ''}>${esc(Q.note)}</textarea></div>
                <p class="mi-err" role="alert" id="mi-sup-err"${Q.err ? '' : ' hidden'}>${esc(Q.err)}</p>
                <button type="button" class="mi-btn block" data-act="sup-no-send"${Q.busy ? ' disabled' : ''}>${esc(T('sup_c_note_send'))}</button><button type="button" class="mi-btn ghost block" data-act="sup-no-cancel"${Q.busy ? ' disabled' : ''}>${esc(T('sup_cancel'))}</button></section>`;
        }
        return `<section class="mi-card mis-card mis-confirm"><h2>${esc(T('sup_c_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sup_c_hint'))}</p>
            <p class="mi-err" role="alert" id="mi-sup-err"${Q.err ? '' : ' hidden'}>${esc(Q.err)}</p>
            <div class="mis-two"><button type="button" class="mi-btn" data-act="sup-yes"${Q.busy ? ' disabled' : ''}>${esc(T('sup_c_yes'))}</button><button type="button" class="mi-btn ghost" data-act="sup-no"${Q.busy ? ' disabled' : ''}>${esc(T('sup_c_no'))}</button></div></section>`;
    }
    function detailBody() {
        const t = byId(Q.id);
        if (!t) return Q.loading ? spin() : `<section class="mi-card"><p class="mi-empty">${esc(T('sup_empty'))}</p></section>`;
        loadThumbs(t);
        const shots = (t.files || []).map((f) => { const url = Q.thumbs[`${t.id}:${f.id}`]; return url ? `<img class="mis-thumb" src="${esc(url)}" alt="">` : '<span class="mis-thumb ph" aria-hidden="true"></span>'; }).join('');
        const talk = (t.messages || []).map((m) => {
            if (m.kind === 'event') return `<p class="mis-ev">${esc(T(m.body === 'resolved' ? 'sup_ev_resolved' : m.body === 'reopened' ? 'sup_ev_reopened' : 'sup_ev_resolved'))} <small>${esc(fmtAt(m.at))}</small></p>`;
            const mine = m.kind === 'person';
            return `<div class="mis-msg${mine ? ' me' : ''}"><b>${esc(T(mine ? 'sup_d_you' : 'sup_d_sgn'))}</b><p>${esc(m.body)}</p><small>${esc(fmtAt(m.at))}</small></div>`;
        }).join('');
        const closed = t.status === 'closed';
        return `<section class="mi-card mis-card"><div class="mi-card-title"><h2>${esc(T('sup_d_yours'))}</h2>${chip(t.status)}</div>
            <p class="mi-muted" style="margin:0">${esc([T(`sup_i_s_${t.impact}`), t.where ? T('sup_d_where', { where: t.where }) : '', T('sup_sent_on', { date: fmtDay(t.createdAt) })].filter(Boolean).join(' · '))}</p>
            <p class="mis-body">${esc(t.text)}</p>${shots ? `<div class="mis-thumbs" aria-label="${esc(T('sup_d_shots'))}">${shots}</div>` : ''}
            ${closed ? `<p class="mis-closed">${esc(T(t.closedBy === 'person' ? 'sup_closed_person' : 'sup_closed_sgn'))}${t.closedAt ? ` <small>${esc(T('sup_closed_on', { date: fmtDay(t.closedAt) }))}</small>` : ''}</p>` : stepsHtml(t)}</section>
            ${confirmHtml(t)}
            <section class="mi-card mis-card"><h2>${esc(T('sup_d_talk'))}</h2>${talk || `<p class="mi-muted" style="margin:0">${esc(T('sup_d_none'))}</p>`}</section>`;
    }
    function view() {
        const body = Q.step === 'new' ? newBody() : Q.step === 'detail' ? detailBody() : listBody();
        return `<main class="mi-main">${back()}${body}</main>`;
    }

    // ---- las capturas: se reducen aquí, en el teléfono ----
    let picker = null;
    function shrink(file) {
        return new Promise((ok) => {
            if (!/^image\//.test(file.type || '')) { ok(''); return; }
            const fr = new FileReader();
            fr.onerror = () => ok('');
            fr.onload = () => {
                const img = new Image();
                img.onerror = () => ok('');
                img.onload = () => {
                    try {
                        const k = Math.min(1, SHOT_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
                        const w = Math.max(1, Math.round(img.naturalWidth * k)); const h = Math.max(1, Math.round(img.naturalHeight * k));
                        const c = document.createElement('canvas'); c.width = w; c.height = h;
                        const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
                        ok(c.toDataURL('image/jpeg', 0.82));
                    } catch { ok(''); }
                };
                img.src = String(fr.result || '');
            };
            fr.readAsDataURL(file);
        });
    }
    function ensurePicker() {
        if (picker) return picker;
        picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*'; picker.multiple = true; picker.hidden = true; picker.setAttribute('aria-hidden', 'true');
        picker.addEventListener('change', async () => {
            const files = Array.from(picker.files || []); picker.value = '';
            let bad = false;
            for (const f of files) {
                if (Q.draft.files.length >= lim().files) break;
                const url = await shrink(f);
                if (url) Q.draft.files.push({ url }); else bad = true;
            }
            if (bad) H.toast(T('sup_e_IMAGE'));
            if (here() && Q.step === 'new') H.render();
        });
        document.body.appendChild(picker);
        return picker;
    }

    // ---- acciones ----
    function check(d) {
        const L = lim();
        if (!IMPACTS.includes(d.impact)) return T('sup_e_IMPACT');
        const n = Array.from(d.text.trim()).length;
        if (n < L.textMin) return T('sup_e_TEXT', { min: L.textMin });
        if (n > L.textMax) return T('sup_e_TEXT_LONG', { max: L.textMax });
        if (Array.from(d.where.trim()).length > L.whereMax) return T('sup_e_WHERE', { max: L.whereMax });
        return '';
    }
    const showErr = (text) => { Q.err = text || ''; const el = document.getElementById('mi-sup-err'); if (el) { el.textContent = Q.err; el.hidden = !Q.err; if (Q.err && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'auto' }); } }; // el aviso queda a la vista aunque el botón esté hasta abajo
    async function send() {
        if (Q.sending) return;
        const d = Q.draft; const bad = check(d);
        if (bad) { showErr(bad); const f = document.getElementById(IMPACTS.includes(d.impact) ? 'mi-sup-text' : 'mi-sup-imp-h'); if (f && f.focus) f.focus(); return; }
        Q.sending = true; showErr(''); H.render();
        let out;
        try { out = await H.api('POST', '/support', { impact: d.impact, where: d.where.trim(), text: d.text }); } catch (e) { Q.sending = false; if (!H.fail(e, true)) Q.err = errOf(e); H.render(); return; }
        let failed = 0;
        for (const f of d.files) {
            try { await H.api('POST', `/support/${out.ticket.id}/files`, { image: f.url }); } catch (e) { if (H.fail(e, true)) { Q.sending = false; return; } failed += 1; }
        }
        Q.sending = false; Q.draft = blank(); Q.err = ''; Q.id = out.ticket.id; Q.step = 'detail'; Q.noOpen = false; Q.note = '';
        putTicket(out.ticket); if (Number.isFinite(out.open)) Q.open = out.open;
        H.toast(T(failed ? 'sup_shot_fail' : 'sup_sent'));
        H.render(); window.scrollTo(0, 0);
        Q.loaded = false; load(); // las capturas y la cuenta de abiertas ya al día
    }
    async function resolve(resolved) {
        const t = byId(Q.id); if (!t || Q.busy) return;
        Q.busy = true; showErr(''); H.render();
        try {
            const out = await H.api('POST', `/support/${t.id}/resolve`, resolved ? { resolved: true } : { resolved: false, ...(Q.note.trim() ? { note: Q.note.trim() } : {}) });
            putTicket(out.ticket); if (Number.isFinite(out.open)) Q.open = out.open;
            Q.noOpen = false; Q.note = ''; Q.busy = false;
            H.toast(T(resolved ? 'sup_resolved_toast' : 'sup_reopened_toast'));
        } catch (e) {
            Q.busy = false; if (!H.fail(e, true)) { Q.err = errOf(e); if (e && (e.code === 'CLOSED' || e.code === 'NOT_CONFIRM')) { Q.noOpen = false; Q.err = errOf(e); Q.loaded = false; load(); } }
        }
        H.render();
    }
    const go = (step, id) => { Q.step = step; if (id !== undefined) Q.id = id; Q.err = ''; Q.noOpen = false; Q.note = ''; S.tab = 'me'; S.view = 'me-support'; H.render(); window.scrollTo(0, 0); };
    async function click(act, el) {
        switch (act) {
            case 'sup-open': if (!Q.draft.text && !Q.draft.impact && !Q.draft.files.length) Q.draft = blank(); go('new'); setTimeout(() => { const f = document.getElementById('mi-sup-text'); if (f && f.focus) f.focus(); }, 0); break;
            case 'sup-list': go('list'); Q.loaded = false; load(); break;
            case 'sup-retry': Q.error = false; Q.loaded = false; load(); H.render(); break;
            case 'sup-detail': go('detail', Number(el.dataset.id) || 0); loadThumbs(byId(Q.id)); break;
            case 'sup-back':
                if (Q.step === 'detail') go('list'); else if (Q.step === 'new') go('list'); else { Q.step = 'list'; S.view = 'me-help'; H.render(); window.scrollTo(0, 0); }
                break;
            case 'sup-impact': {
                Q.draft.impact = el.dataset.v; showErr('');
                document.querySelectorAll('.mis-opt').forEach((b) => { const on = b.dataset.v === Q.draft.impact; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
                break;
            }
            case 'sup-add-file': ensurePicker().click(); break;
            case 'sup-del-file': Q.draft.files.splice(Number(el.dataset.i) || 0, 1); H.render(); break;
            case 'sup-send': await send(); break;
            case 'sup-cancel': Q.draft = blank(); Q.err = ''; go('list'); break;
            case 'sup-yes': await resolve(true); break;
            case 'sup-no': Q.noOpen = true; Q.err = ''; H.render(); setTimeout(() => { const f = document.getElementById('mi-sup-note'); if (f && f.focus) f.focus(); }, 0); break;
            case 'sup-no-send': await resolve(false); break;
            case 'sup-no-cancel': Q.noOpen = false; Q.note = ''; Q.err = ''; H.render(); break;
            default: break;
        }
    }
    // Al escribir no se repinta la pantalla (así no se pierde el cursor): solo se anota en el borrador
    function input(event) {
        const t = event.target; const k = t && t.dataset ? t.dataset.sup : '';
        if (!k) return false;
        if (k === 'text') { Q.draft.text = t.value; const c = document.getElementById('mi-sup-count'); if (c) c.textContent = `${Array.from(t.value).length} / ${lim().textMax}`; if (Q.err) showErr(''); }
        else if (k === 'where') Q.draft.where = t.value;
        else if (k === 'note') Q.note = t.value;
        return true;
    }
    return { card, view, click, input, noteScreen, reset, afterMe, load, count: () => Q.open };
};
})();
