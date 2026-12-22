// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · «GASTO RÁPIDO» y «POR COMPLETAR» (2026-12-22), dentro de la página /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiInvQuick, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesRoutes.js:
//   POST /api/public/mi/inv/expenses/quick (solo total + lugar; lo demás lo pone el servidor) y GET /api/public/mi/inv/quick/places (los últimos lugares). Completar = PUT /inv/expenses/:id con complete:true.
//   · «Gasto rápido»: una hoja con el total y el lugar (3 toques). La fecha es hoy; el RFC, la categoría y la forma de pago los pone el servidor con lo más probable y el gasto queda «Por completar».
//   · «Por completar»: se completa de DOS formas: abriendo el gasto (pantalla «Completar gasto» con un solo botón «Todo bien») o «uno por uno» (una pregunta por pantalla). Mientras esté así NO se puede pedir ni facturar.
//   · Sin internet el gasto rápido se guarda en este aparato (la cola de Facturas; sin archivos) y se manda solo al volver la conexión; el servidor no duplica si el id se repite.
//   · Todo texto del servidor o de la persona se escapa con esc() antes de pintarse. SGN solo anota: no pide la factura por la persona ni la valida ante el SAT.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const ICONS = {
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    edit: '<path d="M4 20h4l11-11-4-4L4 16z"/><path d="M13 7l4 4"/>',
};
const ic = (n) => `<svg class="iq-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;
const AUTO_ORDER = ['entity', 'category', 'pay']; // en este orden se dice qué se puso solo: RFC · categoría · pago
const STEPS = [{ key: 'category', auto: 'category' }, { key: 'payMethod', auto: 'pay' }, { key: 'entityId', auto: 'entity' }];

const TXT = {
    es: {
        iq_fab: 'Gasto rápido', iq_title: 'Gasto rápido', iq_close: 'Cerrar',
        iq_why: 'Solo el total y dónde fue. Lo demás se pone solo y lo revisas después.',
        iq_amount: 'Total pagado', iq_where: '¿Dónde fue?', iq_other: 'Otro lugar…', iq_place_ph: 'Nombre del lugar',
        iq_save: 'Guardar', iq_saving: 'Guardando…', iq_full: '¿Prefieres poner todos los datos?',
        iq_saved: 'Guardamos esto; lo demás lo completas cuando puedas.',
        iq_saved_offline: 'Sin conexión: el gasto quedó guardado en este aparato y se enviará solo. Lo demás lo completas después.',
        iq_e_ENTITY: 'Para guardar rápido necesitas un RFC personal. Agrega «Mi RFC» en Mi perfil, o toca «¿Prefieres poner todos los datos?».',
        iq_pill: 'Por completar', iq_a_entity: 'RFC', iq_a_category: 'categoría', iq_a_pay: 'pago', iq_auto_line: 'Se puso solo: {what}', iq_row_go: 'Completar ›',
        i_f_incomplete: 'Por completar', iq_chip: 'Por completar {n}',
        iq_list_hint: 'Cada gasto dice qué se puso solo. Toca uno para revisarlo y completarlo.', iq_empty: 'No tienes gastos por completar. ¡Todo al día!',
        iq_card_one: 'gasto por completar', iq_card_many: 'gastos por completar', iq_card_see: 'Ver',
        iq_card_hint: 'Se guardaron rápido y algunos datos se pusieron solos. Revísalos cuando puedas: tu plazo para pedir la factura ya está corriendo.',
        iq_card_note: 'Mientras tanto, las gráficas cuentan lo que se puso solo; esas cifras pueden cambiar.', iq_card_wiz: 'Completar uno por uno',
        iq_c_title: 'Completar gasto', iq_c_why: 'Estos datos se pusieron solos. Revísalos y toca «Todo bien».', iq_c_mine: 'el total y el lugar los escribiste tú',
        iq_f_entity: 'RFC con el que pedirás la factura', iq_auto: 'Se puso solo', iq_c_ok: 'Todo bien', iq_c_change: 'Cambiar algo y guardar', iq_c_done: 'Listo: el gasto quedó completo.',
        iq_d_title: 'Este gasto está por completar', iq_d_body: 'Revisa lo que se puso solo. Hasta entonces no se puede marcar como pedido ni subir su factura.', iq_d_go: 'Completar',
        iq_w_title: 'Gasto {i} de {n}', iq_w_s1: 'Qué fue', iq_w_s2: 'Cómo pagaste', iq_w_s3: 'Con qué RFC', iq_w_why: 'Una pregunta a la vez. Si ya está bien como se puso, solo toca «Sigue».',
        iq_w_q1: '¿Qué fue?', iq_w_q2: '¿Cómo pagaste?', iq_w_q3: '¿Con qué RFC lo pedirás?', iq_w_auto: 'Se puso solo. Cámbialo si no es.', iq_w_next: 'Sigue', iq_w_last: 'Listo',
        iq_w_skip: 'Saltar este gasto', iq_w_prev: '‹ Pregunta anterior', iq_w_end_one: 'Listo: completaste 1 gasto.', iq_w_end: 'Listo: completaste {n} gastos.', iq_w_none: 'No hay gastos por completar.',
        i_ev_quick_created: 'Gasto capturado rápido', i_ev_completed: 'Gasto completado',
        i_e_INCOMPLETE: 'Primero revisa este gasto: ábrelo y toca «Todo bien».', i_e_COMPLETE: 'Ese cambio no es válido.',
        m_iq_close: 'Cierra «Gasto rápido» sin guardar.', m_iq_close_e: 'Te arrepentiste: lo cierras y no se guarda nada.',
        m_iq_pick: 'Elige el lugar donde compraste. Son tus últimos lugares.', m_iq_pick_e: 'Tocas «Gasolinera El Pinar» y listo.',
        m_iq_other: 'Escribe un lugar que no está en la lista.', m_iq_other_e: 'Una tienda nueva.',
        m_iq_save: 'Guarda el gasto con el total y el lugar. La fecha, el RFC, la categoría y la forma de pago se ponen solos; después lo revisas.', m_iq_save_e: 'Pones $186 y la gasolinera, y guardas en 3 toques.',
        m_iq_full: 'Abre el formulario con todos los datos para llenarlos tú.', m_iq_full_e: 'Ya tienes el ticket y quieres dejarlo completo desde el inicio.',
        m_iq_wiz: 'Te lleva por tus gastos por completar, una pregunta a la vez.', m_iq_wiz_e: 'Tienes 3: respondes qué fue, cómo pagaste y con qué RFC.',
        m_iq_list: 'Muestra solo los gastos por completar.', m_iq_list_e: 'Ver cuáles faltan de revisar.',
        m_iq_complete: 'Abre el gasto para revisar lo que se puso solo.', m_iq_complete_e: 'Revisas que «Comida» sea correcto y tocas «Todo bien».',
        m_iq_back: 'Regresa sin guardar cambios.', m_iq_back_e: 'Quieres revisarlo en otro momento.',
        m_iq_ok: 'Confirma que los datos están bien y quita la marca «Por completar».', m_iq_ok_e: 'Todo se puso bien solo: un toque y listo.',
        m_iq_change: 'Abre el formulario completo para cambiar más datos. Al guardar, el gasto queda completo.', m_iq_change_e: 'Compraste ayer y quieres cambiar la fecha, o agregar una nota.',
        m_iq_wopt: 'Elige la respuesta para este gasto.', m_iq_wopt_e: 'Era una compra de gasolina.',
        m_iq_wnext: 'Pasa a la siguiente pregunta; en la última guarda el gasto como completo.', m_iq_wnext_e: 'Todo estaba bien como se puso: tocas «Sigue» tres veces.',
        m_iq_wskip: 'Deja este gasto para después y pasa al siguiente.', m_iq_wskip_e: 'No recuerdas qué fue ese gasto.',
        m_iq_wprev: 'Vuelve a la pregunta anterior.', m_iq_wprev_e: 'Te equivocaste de categoría.',
        m_iq_wback: 'Sale de «uno por uno». Lo que ya completaste se queda.', m_iq_wback_e: 'Completaste dos y quieres seguir otro día.',
    },
    en: {
        iq_fab: 'Quick expense', iq_title: 'Quick expense', iq_close: 'Close',
        iq_why: 'Just the total and where it was. The rest fills itself in and you review it later.',
        iq_amount: 'Total paid', iq_where: 'Where was it?', iq_other: 'Another place…', iq_place_ph: 'Name of the place',
        iq_save: 'Save', iq_saving: 'Saving…', iq_full: 'Prefer to enter all the details?',
        iq_saved: 'Saved. You can complete the rest whenever you can.',
        iq_saved_offline: 'No connection: the expense is saved on this device and will be sent automatically. You can complete the rest later.',
        iq_e_ENTITY: 'To save quickly you need a personal RFC. Add “My RFC” in My profile, or tap “Prefer to enter all the details?”.',
        iq_pill: 'To complete', iq_a_entity: 'RFC', iq_a_category: 'category', iq_a_pay: 'payment', iq_auto_line: 'Filled in for you: {what}', iq_row_go: 'Complete ›',
        i_f_incomplete: 'To complete', iq_chip: 'To complete {n}',
        iq_list_hint: 'Each expense says what was filled in for you. Tap one to review and complete it.', iq_empty: 'You have no expenses to complete. All caught up!',
        iq_card_one: 'expense to complete', iq_card_many: 'expenses to complete', iq_card_see: 'See',
        iq_card_hint: 'They were saved quickly and some details were filled in for you. Review them when you can: your time to request the invoice is already running.',
        iq_card_note: 'Meanwhile, the charts count what was filled in for you; those figures may change.', iq_card_wiz: 'Complete one by one',
        iq_c_title: 'Complete expense', iq_c_why: 'These details were filled in for you. Review them and tap “All good”.', iq_c_mine: 'you typed the total and the place',
        iq_f_entity: 'RFC you will request the invoice with', iq_auto: 'Filled in for you', iq_c_ok: 'All good', iq_c_change: 'Change something and save', iq_c_done: 'Done: the expense is complete.',
        iq_d_title: 'This expense is waiting to be completed', iq_d_body: 'Review what was filled in for you. Until then it cannot be marked as requested or have its invoice uploaded.', iq_d_go: 'Complete',
        iq_w_title: 'Expense {i} of {n}', iq_w_s1: 'What it was', iq_w_s2: 'How you paid', iq_w_s3: 'Which RFC', iq_w_why: 'One question at a time. If it is already right, just tap “Next”.',
        iq_w_q1: 'What was it?', iq_w_q2: 'How did you pay?', iq_w_q3: 'Which RFC will you request it with?', iq_w_auto: 'Filled in for you. Change it if it is wrong.', iq_w_next: 'Next', iq_w_last: 'Done',
        iq_w_skip: 'Skip this expense', iq_w_prev: '‹ Previous question', iq_w_end_one: 'Done: you completed 1 expense.', iq_w_end: 'Done: you completed {n} expenses.', iq_w_none: 'There are no expenses to complete.',
        i_ev_quick_created: 'Expense entered quickly', i_ev_completed: 'Expense completed',
        i_e_INCOMPLETE: 'Review this expense first: open it and tap “All good”.', i_e_COMPLETE: 'That change is not valid.',
        m_iq_close: 'Closes “Quick expense” without saving.', m_iq_close_e: 'You changed your mind: close it and nothing is saved.',
        m_iq_pick: 'Choose the place where you bought. These are your latest places.', m_iq_pick_e: 'You tap “Gasolinera El Pinar” and that is it.',
        m_iq_other: 'Type a place that is not in the list.', m_iq_other_e: 'A new store.',
        m_iq_save: 'Saves the expense with the total and the place. The date, RFC, category and payment method fill themselves in; you review them later.', m_iq_save_e: 'You enter $186 and the gas station, and save in 3 taps.',
        m_iq_full: 'Opens the form with all the details for you to fill in.', m_iq_full_e: 'You already have the receipt and want to leave it complete from the start.',
        m_iq_wiz: 'Takes you through your expenses to complete, one question at a time.', m_iq_wiz_e: 'You have 3: you answer what it was, how you paid and which RFC.',
        m_iq_list: 'Shows only the expenses to complete.', m_iq_list_e: 'See which ones are left to review.',
        m_iq_complete: 'Opens the expense so you can review what was filled in for you.', m_iq_complete_e: 'You check that “Food” is right and tap “All good”.',
        m_iq_back: 'Goes back without saving changes.', m_iq_back_e: 'You want to review it another time.',
        m_iq_ok: 'Confirms the details are right and removes the “To complete” mark.', m_iq_ok_e: 'Everything filled in right: one tap and done.',
        m_iq_change: 'Opens the full form to change more details. When you save, the expense is complete.', m_iq_change_e: 'You bought it yesterday and want to change the date, or add a note.',
        m_iq_wopt: 'Choose the answer for this expense.', m_iq_wopt_e: 'It was a gas purchase.',
        m_iq_wnext: 'Goes to the next question; on the last one it saves the expense as complete.', m_iq_wnext_e: 'Everything was right: you tap “Next” three times.',
        m_iq_wskip: 'Leaves this expense for later and goes to the next one.', m_iq_wskip_e: 'You do not remember what that expense was.',
        m_iq_wprev: 'Goes back to the previous question.', m_iq_wprev_e: 'You picked the wrong category.',
        m_iq_wback: 'Leaves “one by one”. What you already completed stays.', m_iq_wback_e: 'You completed two and want to continue another day.',
    },
};

window.MiInvQuick = function MiInvQuick(X) {
    const { H, I, T, esc } = X; const S = H.S;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const Q = { amount: '', merchant: '', pick: '', other: false, places: null, fetching: false, busy: false, error: '', uid: '', anim: false };
    const C = { id: 0, expense: null, loading: false, error: '', entityId: 0, category: '', payMethod: '', folio: '', busy: false, back: 'main', from: '', seq: 0 };
    const W = { list: null, i: 0, step: 0, sel: null, loading: false, error: '', done: 0, busy: false, seq: 0 };

    const count = () => Number(I.summary && I.summary.incomplete) || 0;
    const canQuick = () => (!I.scope || I.scope === 'all' || I.scope === 'personal') && !I.scopeEnt && X.personalEntities().length > 0; // solo en «Todo» o «Personal»: en «Mi negocio» o «Empresas», o viendo un solo RFC, el botón de siempre abre el formulario completo de ese ámbito
    const owns = () => I.page === 'qkc' || I.page === 'qkw';
    const typing = () => I.page === 'qkc';
    const focusId = (id) => { const el = document.getElementById(id); if (el) el.focus(); };
    // lo que dice «Se puso solo: RFC · categoría · pago» (en ese orden; solo lo que de verdad se puso solo)
    const autoWhat = (e) => AUTO_ORDER.filter((k) => (e.autoFields || []).includes(k)).map((k) => T(`iq_a_${k}`)).join(' · ');
    const pillHtml = () => `<span class="inv-pill iq-pend">${esc(T('iq_pill'))}</span>`;
    const autoLine = (e) => { const what = autoWhat(e); return `<span class="iq-auto-line">${what ? `${ic('bolt')}<span>${esc(T('iq_auto_line', { what }))}</span>` : ''}<b>${esc(T('iq_row_go'))}</b></span>`; };

    // ---- el botón de siempre y la tarjeta del inicio ----
    const fab = () => `<button type="button" class="mi-btn iq-fab" data-act="inv-add">${ic('bolt')}${esc(T('iq_fab'))}</button>`;
    function card() {
        const n = count(); if (!n) return '';
        const label = T(n === 1 ? 'iq_card_one' : 'iq_card_many');
        return `<section class="mi-card iq-card" aria-labelledby="iq-card-h"><button type="button" class="iq-cn" data-act="inv-qk-list" aria-label="${esc(`${n} ${label}. ${T('iq_card_see')}`)}"><b aria-hidden="true">${n}</b><span id="iq-card-h" aria-hidden="true">${esc(label)}</span><em aria-hidden="true">${esc(T('iq_card_see'))} ›</em></button>
            <p class="mi-muted" style="margin:0">${esc(T('iq_card_hint'))}</p><p class="iq-note">${esc(T('iq_card_note'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="inv-qk-wiz">${esc(T('iq_card_wiz'))}</button></section>`;
    }
    const showChip = () => count() > 0 || I.filter === 'incomplete';
    const chipLabel = () => T('iq_chip', { n: count() });
    const listHint = () => (I.filter === 'incomplete' ? `<p class="iq-why">${ic('info')}<span>${esc(T('iq_list_hint'))}</span></p>` : '');
    const banner = (e) => `<section class="mi-card iq-banner" role="status"><h2>${ic('edit')}${esc(T('iq_d_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('iq_d_body'))}</p>${autoWhat(e) ? `<p class="iq-auto-line">${ic('bolt')}<span>${esc(T('iq_auto_line', { what: autoWhat(e) }))}</span></p>` : ''}<button type="button" class="mi-btn block" data-act="inv-qk-complete" data-id="${esc(e.id)}" data-from="detail">${esc(T('iq_d_go'))}</button></section>`;

    // ---- la hoja «Gasto rápido» ----
    const kbStyle = () => { const vv = window.visualViewport; return vv && vv.height ? ` style="--iq-vvh:${Math.round(vv.height)}px;--iq-vvt:${Math.round(vv.offsetTop)}px"` : ''; };
    // cuando sale el teclado del teléfono la hoja se ajusta a la parte que de verdad se ve (así «Guardar» no queda tapado); sin visualViewport no se hace nada
    function syncKb() {
        const bg = document.querySelector('.iq-bg'); const vv = window.visualViewport; if (!bg || !vv || !vv.height) return;
        bg.style.setProperty('--iq-vvh', `${Math.round(vv.height)}px`); bg.style.setProperty('--iq-vvt', `${Math.round(vv.offsetTop)}px`);
    }
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', syncKb); window.visualViewport.addEventListener('scroll', syncKb); }
    const placesList = () => (Q.places && Q.places.length ? Q.places : []);
    const showInput = () => Q.other || !placesList().length || !!Q.merchant; // si ya se escribió el lugar, el cuadro se queda aunque lleguen los lugares después
    function whereHtml() {
        const places = placesList();
        const chips = places.length ? `<div class="iq-chips" role="group" aria-labelledby="iq-where-l">${places.map((p, i) => { const on = !Q.other && Q.pick === p.merchant; return `<button type="button" data-act="inv-qk-pick" data-value="${i}" aria-pressed="${on}">${on ? ic('check') : ''}<span>${esc(p.merchant)}</span></button>`; }).join('')}<button type="button" data-act="inv-qk-other" aria-pressed="${Q.other}">${esc(T('iq_other'))}</button></div>` : '';
        const input = showInput() ? `<input id="mi-inv-qk-merchant" type="text" data-iqf="merchant" maxlength="${X.MERCHANT_MAX}" autocomplete="off" enterkeyhint="done" placeholder="${esc(T('iq_place_ph'))}" aria-labelledby="iq-where-l" value="${esc(Q.merchant)}">` : '';
        return `<span class="mi-label" id="iq-where-l">${esc(T('iq_where'))}</span>${chips}${input}`;
    }
    // los lugares llegan en segundo plano: si todavía no se eligió nada, solo se cambia esa parte (así no se pierde el cursor del total)
    function paintWhere() {
        const el = document.getElementById('mi-iq-where'); if (!el || !S.modal || S.modal.type !== 'inv-qk' || Q.other || Q.pick || Q.merchant) return;
        el.innerHTML = whereHtml();
    }
    function prefetch() {
        if (Q.fetching || X.offline()) return;
        Q.fetching = true;
        H.api('GET', '/inv/quick/places').then((out) => { Q.places = Array.isArray(out && out.places) ? out.places.filter((p) => p && typeof p.merchant === 'string' && p.merchant) : []; paintWhere(); }).catch(() => { /* sin lugares: se escribe el nombre a mano */ }).then(() => { Q.fetching = false; });
    }
    function open() {
        Object.assign(Q, { amount: '', merchant: '', pick: '', other: false, busy: false, error: '', uid: X.newUid(), anim: true });
        S.modal = { type: 'inv-qk' }; H.render();
        focusId('mi-inv-qk-amount'); // en el mismo toque: así el teléfono saca el teclado de números
        prefetch();
    }
    function modal() {
        const anim = Q.anim; Q.anim = false; // la hoja sube con animación solo al abrirse, no en cada repintada
        return `<div class="mi-modal-bg iq-bg" role="presentation"${kbStyle()}><div class="iq-scrim" data-act="inv-qk-close" aria-hidden="true"></div>
            <form class="mi-modal iq-sheet${anim ? ' iq-in' : ''}" id="mi-inv-qk-form" role="dialog" aria-modal="true" aria-labelledby="iq-h" novalidate>
                <div class="iq-hd"><h2 id="iq-h">${ic('bolt')}${esc(T('iq_title'))}</h2><button type="button" class="mi-icon-btn iq-x" data-act="inv-qk-close" aria-label="${esc(T('iq_close'))}">${ic('x')}</button></div>
                <p class="iq-why">${ic('info')}<span>${esc(T('iq_why'))}</span></p>
                <div class="iq-amt"><label for="mi-inv-qk-amount">${esc(T('iq_amount'))}</label><input id="mi-inv-qk-amount" type="text" inputmode="decimal" data-iqf="amount" placeholder="$0" autocomplete="off" enterkeyhint="next" maxlength="20" value="${esc(Q.amount)}"></div>
                <div class="iq-where" id="mi-iq-where">${whereHtml()}</div>
                ${Q.error ? `<p class="mi-err" role="alert">${esc(Q.error)}</p>` : ''}
                <div class="iq-foot"><button type="submit" class="mi-btn block iq-go" data-act="inv-qk-save" ${Q.busy ? 'disabled' : ''}>${esc(T(Q.busy ? 'iq_saving' : 'iq_save'))}</button></div>
                <button type="button" class="iq-link" data-act="inv-qk-full">${esc(T('iq_full'))}</button>
            </form></div>`;
    }
    const closeSheet = () => { S.modal = null; H.render(); };
    const chosenMerchant = () => (showInput() ? Q.merchant : Q.pick).replace(/\s+/g, ' ').trim();
    async function save() {
        if (Q.busy) return;
        const cents = X.parseAmount(Q.amount);
        const merchant = chosenMerchant();
        if (cents === null) { Q.error = T('i_e_AMOUNT'); H.render(); focusId('mi-inv-qk-amount'); return; }
        if (!merchant || Array.from(merchant).length > X.MERCHANT_MAX || X.looksLikeCard(merchant)) { Q.error = T('i_e_MERCHANT'); H.render(); if (showInput()) focusId('mi-inv-qk-merchant'); return; }
        Q.error = '';
        const item = { uid: Q.uid, quick: true, merchant, amount: X.normAmount(Q.amount), purchasedOn: X.localDate() };
        if (X.offline()) { queueIt(item); return; }
        Q.busy = true; H.render();
        try {
            await H.api('POST', '/inv/expenses/quick', { uid: item.uid, merchant: item.merchant, amount: item.amount, purchasedOn: item.purchasedOn });
            if (Q.uid !== item.uid) { H.toast(T('iq_saved')); X.reload(true); return; } // se cerró la hoja y se abrió otra mientras se guardaba: la nueva no se toca
            Q.busy = false; Q.places = null; S.modal = null; H.toast(T('iq_saved')); H.render(); X.reload(true); // reload() ya vuelve a pedir los lugares
        } catch (e) {
            if (Q.uid !== item.uid) { if (e.code === 'OFFLINE') { X.queueAdd(item); H.toast(T('iq_saved_offline')); H.render(); } return; }
            if (e.code === 'OFFLINE') { Q.busy = false; queueIt(item); return; }
            if (X.bad(e, true)) return;
            Q.busy = false; Q.error = e.code === 'ENTITY' ? T('iq_e_ENTITY') : X.err(e); H.render();
        }
    }
    function queueIt(item) { Q.busy = false; X.queueAdd(item); S.modal = null; H.toast(T('iq_saved_offline')); H.render(); }

    // ---- «Completar gasto» (abrir un gasto de la lista o del detalle) ----
    const personalPlus = (id) => { const list = X.personalEntities().slice(); const cur = id ? X.entById(id) : null; if (cur && !list.some((e) => e.id === cur.id)) list.push(cur); return X.entsSorted(list); };
    async function openComplete(id, back) {
        const seq = ++C.seq;
        Object.assign(C, { id: Number(id), expense: null, loading: true, error: '', busy: false, back: back === 'detail' ? 'detail' : 'main', from: back === 'detail' ? (I.backTo || '') : '' }); // from: de dónde se abrió el gasto (Negocios, proyecto…), para que su «‹» regrese ahí
        S.modal = null; I.page = 'qkc'; H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/inv/expenses/${encodeURIComponent(id)}`);
            if (seq !== C.seq || I.page !== 'qkc') return;
            if (!out.expense.incomplete) { C.loading = false; await X.openDetail(out.expense.id, C.from); return; } // ya se completó (quizá en otro aparato): se muestra completo
            const e = out.expense; Object.assign(C, { expense: e, loading: false, entityId: e.entityId, category: e.category, payMethod: e.payMethod, folio: e.folio || '' });
        } catch (e) {
            if (seq !== C.seq) return;
            C.loading = false; if (X.bad(e, true)) return; C.error = e.status === 404 ? T('i_e_NOT_FOUND') : (e.code === 'OFFLINE' ? T('i_offline') : X.err(e));
        }
        if (I.page === 'qkc') H.render();
    }
    const selectField = (key, label, options, value, auto) => `<div class="mi-field${auto ? ' iq-hl' : ''}" data-iqk="${key}"><label for="mi-inv-qkc-${key}">${esc(label)}${auto ? `<span class="iq-auto">${ic('bolt')}${esc(T('iq_auto'))}</span>` : ''}</label><select id="mi-inv-qkc-${key}" data-iqf="${key}">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
    function completeView() {
        const back = X.head('inv-qk-back', T(C.back === 'detail' ? 'i_d_back' : 'i_title'));
        if (C.loading) return `<main class="mi-main">${back}<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        if (C.error || !C.expense) return `<main class="mi-main">${back}<p class="mi-err" role="alert">${esc(C.error || T('i_e_NOT_FOUND'))}</p></main>`;
        const e = C.expense; const auto = e.autoFields || [];
        const ents = personalPlus(e.entityId);
        return `<main class="mi-main">${back}<div class="iq-ttl"><h1>${esc(e.merchant)}</h1>${pillHtml()}</div>
            <p class="iq-why">${ic('info')}<span>${esc(T('iq_c_why'))}</span></p>
            <section class="mi-card"><div class="iq-sum"><b>${esc(X.money(e.amountCents))}</b><span>${esc(X.dayLabel(e.purchasedOn))} · ${esc(T('iq_c_mine'))}</span></div></section>
            <form class="mi-card" id="mi-inv-qkc-form" novalidate>
                ${selectField('entityId', T('iq_f_entity'), ents.map((x) => [x.id, `${X.entOptLabel(x)}${x.rfc ? ` · ${x.rfc}` : ''}`]), C.entityId, auto.includes('entity'))}
                ${selectField('category', T('i_exp_cat'), X.CATEGORIES.map((c) => [c, X.catName(c)]), C.category, auto.includes('category'))}
                ${selectField('payMethod', T('i_exp_pay'), X.PAY.map((c) => [c, X.payName(c)]), C.payMethod, auto.includes('pay'))}
                <div class="mi-field"><label for="mi-inv-qkc-folio">${esc(T('i_exp_folio'))}</label><input id="mi-inv-qkc-folio" type="text" data-iqf="folio" maxlength="${X.FOLIO_MAX}" autocomplete="off" autocapitalize="characters" value="${esc(C.folio)}"><span class="mi-muted">${esc(T('i_exp_folio_hint'))}</span></div>
                ${C.error ? `<p class="mi-err" role="alert">${esc(C.error)}</p>` : ''}
                <button type="submit" class="mi-btn block iq-go" data-act="inv-qk-ok" ${C.busy ? 'disabled' : ''}>${esc(T(C.busy ? 'iq_saving' : 'iq_c_ok'))}</button>
                <button type="button" class="iq-link" data-act="inv-qk-change">${esc(T('iq_c_change'))}</button>
            </form></main>`;
    }
    async function completeSave() {
        const e = C.expense; if (!e || C.busy) return;
        const body = { complete: true };
        if (C.entityId !== e.entityId) body.entityId = C.entityId;
        if (C.category !== e.category) body.category = C.category;
        if (C.payMethod !== e.payMethod) body.payMethod = C.payMethod;
        const folio = C.folio.trim(); if (folio !== (e.folio || '')) body.folio = folio;
        if (X.offline()) { C.error = T('i_offline'); H.render(); return; }
        C.busy = true; C.error = ''; H.render();
        try {
            await H.api('PUT', `/inv/expenses/${encodeURIComponent(C.id)}`, body);
            C.busy = false; H.toast(T('iq_c_done'));
            if (C.back === 'detail') await X.openDetail(C.id, C.from); else X.toMain();
        } catch (err) {
            C.busy = false; if (X.bad(err, true)) return; C.error = X.err(err); H.render();
        }
    }

    // ---- «Completar uno por uno» ----
    function loadSel() { const e = W.list[W.i]; W.sel = { category: e.category, payMethod: e.payMethod, entityId: e.entityId }; W.step = 0; }
    async function openWizard() {
        const seq = ++W.seq; Object.assign(W, { list: null, i: 0, step: 0, sel: null, loading: true, error: '', done: 0, busy: false });
        S.modal = null; I.page = 'qkw'; H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', '/inv/expenses?filter=incomplete&sort=recent&limit=100');
            if (seq !== W.seq || I.page !== 'qkw') return;
            W.list = Array.isArray(out.expenses) ? out.expenses : []; W.loading = false;
            if (!W.list.length) { H.toast(T('iq_w_none')); X.toMain(); return; }
            loadSel();
        } catch (e) {
            if (seq !== W.seq) return;
            W.loading = false; if (X.bad(e, true)) return; W.error = e.code === 'OFFLINE' ? T('i_offline') : X.err(e);
        }
        if (I.page === 'qkw') H.render();
    }
    function wizardView() {
        const back = X.head('inv-qk-wback', T('i_title'));
        if (W.loading) return `<main class="mi-main">${back}<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        if (!W.list || !W.list[W.i]) return `<main class="mi-main">${back}${W.error ? `<p class="mi-err" role="alert">${esc(W.error)}</p>` : ''}</main>`;
        const e = W.list[W.i]; const st = STEPS[W.step]; const auto = (e.autoFields || []).includes(st.auto); const last = W.step === 2;
        const cur = W.sel[st.key];
        const opts = st.key === 'category' ? X.CATEGORIES.map((c) => [c, X.catName(c), ''])
            : st.key === 'payMethod' ? X.PAY.map((c) => [c, X.payName(c), ''])
                : personalPlus(e.entityId).map((x) => [x.id, X.entOptLabel(x), x.rfc || '']);
        const btns = opts.map(([v, label, sub]) => { const on = String(v) === String(cur); return `<button type="button" data-act="inv-qk-wopt" data-value="${esc(v)}" aria-pressed="${on}">${on ? ic('check') : ''}<span><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`; }).join('');
        return `<main class="mi-main">${back}<div class="iq-ttl"><h1>${esc(T('iq_w_title', { i: W.i + 1, n: W.list.length }))}</h1></div>
            <div class="iq-prog" aria-hidden="true">${[0, 1, 2].map((n) => `<i${n <= W.step ? ' class="on"' : ''}></i>`).join('')}</div>
            <div class="iq-prl" aria-hidden="true">${[1, 2, 3].map((n) => `<span${n === W.step + 1 ? ' class="on"' : ''}>${esc(T(`iq_w_s${n}`))}</span>`).join('')}</div>
            <p class="iq-why">${ic('info')}<span>${esc(T('iq_w_why'))}</span></p>
            <section class="mi-card"><div class="iq-sum"><b>${esc(e.merchant)}</b><span>${esc(X.dayLabel(e.purchasedOn))} · ${esc(X.money(e.amountCents))}</span></div></section>
            <section class="mi-card"><h2 class="iq-q" id="iq-wq">${esc(T(`iq_w_q${W.step + 1}`))}</h2><div class="iq-opts${st.key === 'entityId' ? ' ent' : ''}" role="group" aria-labelledby="iq-wq">${btns}</div>${auto ? `<p class="iq-auto-line">${ic('bolt')}<span>${esc(T('iq_w_auto'))}</span></p>` : ''}</section>
            ${W.error ? `<p class="mi-err" role="alert">${esc(W.error)}</p>` : ''}
            <button type="button" class="mi-btn block iq-go" data-act="inv-qk-wnext" ${W.busy ? 'disabled' : ''}>${esc(T(W.busy ? 'iq_saving' : last ? 'iq_w_last' : 'iq_w_next'))}</button>
            ${W.step > 0 ? `<button type="button" class="iq-link" data-act="inv-qk-wprev">${esc(T('iq_w_prev'))}</button>` : ''}
            <button type="button" class="iq-link" data-act="inv-qk-wskip" ${W.busy ? 'disabled' : ''}>${esc(T('iq_w_skip'))}</button></main>`;
    }
    function wizAdvance() {
        W.i += 1; W.error = '';
        if (W.i >= W.list.length) { const n = W.done; if (n) H.toast(T(n === 1 ? 'iq_w_end_one' : 'iq_w_end', { n })); X.toMain(); return; }
        loadSel(); H.render(); window.scrollTo(0, 0);
    }
    async function wizNext() {
        if (W.busy || !W.list || !W.list[W.i]) return;
        if (W.step < 2) { W.step += 1; H.render(); window.scrollTo(0, 0); return; }
        const e = W.list[W.i]; const body = { complete: true };
        if (W.sel.category !== e.category) body.category = W.sel.category;
        if (W.sel.payMethod !== e.payMethod) body.payMethod = W.sel.payMethod;
        if (W.sel.entityId !== e.entityId) body.entityId = W.sel.entityId;
        if (X.offline()) { W.error = T('i_offline'); H.render(); return; }
        W.busy = true; W.error = ''; H.render();
        try {
            await H.api('PUT', `/inv/expenses/${encodeURIComponent(e.id)}`, body);
            W.busy = false; W.done += 1; wizAdvance();
        } catch (err) {
            W.busy = false; if (X.bad(err, true)) return; W.error = X.err(err); H.render();
        }
    }

    // ---- lo que mi-inv.js nos pasa ----
    const reset = () => { Object.assign(Q, { amount: '', merchant: '', pick: '', other: false, places: null, busy: false, error: '' }); C.seq += 1; W.seq += 1; Object.assign(C, { id: 0, expense: null, loading: false, error: '', busy: false }); Object.assign(W, { list: null, sel: null, loading: false, error: '', busy: false, done: 0 }); };
    async function click(act, el) {
        const v = el.dataset.value; const id = el.dataset.id;
        switch (act) {
            case 'inv-qk-close': closeSheet(); break;
            case 'inv-qk-pick': { const p = placesList()[Number(v)]; if (p) { Q.pick = p.merchant; Q.other = false; Q.merchant = ''; Q.error = ''; H.render(); } break; }
            case 'inv-qk-other': Q.other = true; Q.pick = ''; Q.error = ''; H.render(); focusId('mi-inv-qk-merchant'); break;
            case 'inv-qk-save': break; // el botón Guardar manda el formulario por sí solo (el data-act es para el Modo ayuda)
            case 'inv-qk-full': { const preset = {}; if (X.parseAmount(Q.amount) !== null) preset.amount = Q.amount; const m = chosenMerchant(); if (m) preset.merchant = m; S.modal = null; X.startFull(preset); break; }
            case 'inv-qk-list': await X.goList('incomplete'); break;
            case 'inv-qk-wiz': await openWizard(); break;
            case 'inv-qk-complete': await openComplete(id, el.dataset.from); break;
            case 'inv-qk-back': if (C.back === 'detail') await X.openDetail(C.id, C.from); else X.toMain(); break;
            case 'inv-qk-ok': break; // «Todo bien» manda el formulario por sí solo
            case 'inv-qk-change': if (C.expense) X.editFrom(C.expense, { entityId: C.entityId, category: C.category, payMethod: C.payMethod, folio: C.folio.trim() }, C.from); break; // lo que ya se cambió aquí viaja al formulario completo
            case 'inv-qk-wopt': if (W.sel && !W.busy) { const key = STEPS[W.step].key; W.sel[key] = key === 'entityId' ? Number(v) : v; H.render(); } break;
            case 'inv-qk-wnext': await wizNext(); break;
            case 'inv-qk-wskip': if (W.list && !W.busy) wizAdvance(); break;
            case 'inv-qk-wprev': if (W.step > 0 && !W.busy) { W.step -= 1; H.render(); window.scrollTo(0, 0); } break;
            case 'inv-qk-wback': W.seq += 1; X.toMain(); break;
            default: break;
        }
    }
    // al escribir solo se guarda lo escrito (sin repintar: así no se pierde el cursor)
    function input(el) {
        const f = el && el.dataset && el.dataset.iqf; if (!f) return false;
        if (f === 'amount') { el.value = el.value.replace(/[^\d.,$\s]/g, '').slice(0, 20); Q.amount = el.value; Q.error = ''; }
        else if (f === 'merchant') { Q.merchant = el.value; Q.error = ''; }
        else if (I.page === 'qkc') {
            if (f === 'entityId') C.entityId = Number(el.value); else if (f === 'category' || f === 'payMethod') C[f] = el.value; else if (f === 'folio') C.folio = el.value;
            if (f !== 'folio') { const box = el.closest('.mi-field'); if (box) box.classList.remove('iq-hl'); } // ya lo eligió la persona: deja de decir «Se puso solo»
        }
        return true;
    }
    function submit(form) {
        if (form.id === 'mi-inv-qk-form') { save(); return true; }
        if (form.id === 'mi-inv-qkc-form') { completeSave(); return true; }
        return false;
    }
    const view = () => (I.page === 'qkw' ? wizardView() : completeView());
    return { owns, typing, view, modal, click, submit, input, change: (event) => input(event.target), reset, open, canQuick, fab, card, showChip, chipLabel, listHint, banner, pill: pillHtml, autoLine, prefetch };
};
})();
