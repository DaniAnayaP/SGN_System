// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 1: INVERTIR (solo información + «Me interesa»; Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiOpp, y mi-app.js
// lo arma con lo que necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endOpportunitiesRoutes.js (/api/public/mi/opp/*).
//   · Una pestaña «Oportunidades» en la barra de abajo, SOLO si el servidor dice opportunities.visible en /me (interruptor global abierto). Apagado: ni se pinta (sin parpadeo).
//   · Lista de ofertas publicadas (emisor, mínimo, plazo, rendimiento OBJETIVO «no garantizado», riesgo, modalidad, cupo usado) → detalle (qué es, en qué se usa, cómo sales, aviso de riesgo, aviso si la oferta la hace
//     la misma empresa de la app) → mi perfil de inversionista (3 preguntas; solo yo veo mis respuestas) → «Me interesa» (monto entre el mínimo y el tope sugerido, riesgo permitido por mi perfil y dos casillas).
//   · La app NUNCA pide ni mueve dinero ni guarda tarjetas o cuentas: invertir aquí es información; el contrato y el dinero se manejan fuera, con el emisor. El servidor vuelve a revisar todo.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const RISK_RANK = { low: 1, medium: 2, high: 3 };
const PROFILE_RANK = { conservative: 1, moderate: 2, aggressive: 3 };
const CAPS = { a: 2000, b: 10000, c: 30000 };

const TXT = {
    es: {
        navOpp: 'Oportunidades', o_title: 'Oportunidades', o_invest: 'Invertir', o_info: 'Aquí solo ves información. El dinero no pasa por esta app: si te interesa, el emisor te contacta y el contrato se firma con él.',
        o_legal: '*Rendimiento objetivo, NO garantizado. Puedes perder parte o todo tu dinero. No es asesoría financiera ni de inversión.', o_example: 'ejemplo', o_min: 'Mínimo', o_term: 'Plazo', o_months: '{n} meses', o_return: 'Rendimiento objetivo*',
        o_return_year: '{n}% anual', o_return_plain: 'Rendimiento objetivo (no garantizado)', o_risk: 'Riesgo', o_risk_low: 'Bajo', o_risk_medium: 'Medio', o_risk_high: 'Alto', o_mode_open: 'Abierta', o_mode_invite: 'Por invitación', o_used: 'Cupo usado',
        o_empty: 'Por ahora no hay ofertas publicadas.', o_loading_err: 'No se pudo cargar. Revisa tu conexión.', o_retry: 'Reintentar', o_back: 'Volver', o_open: 'Ver oferta',
        o_st_interest: 'Interés enviado', o_st_invited: 'Te invitaron a conversar', o_st_invested: 'Inversión registrada', o_st_declined: 'No disponible', o_st_withdrawn: 'Interés retirado',
        o_what: 'Qué es', o_use: 'En qué se usa', o_exit: 'Cómo sales', o_doc: 'Ver documento de la oferta (PDF) [POR CONFIRMAR]', o_risk_warn: 'Riesgo: puedes perder parte o todo tu dinero.',
        o_same_company: 'Esta oferta la hace la misma empresa que te da esta app, por eso te lo avisamos.', o_my_part: 'Mi participación',
        o_mine_interest_note: 'El emisor te contactará. Puedes retirar tu interés sin costo durante {n} días.', o_mine_invited_note: 'El emisor te invitó a conversar. El contrato y el dinero se manejan con él, fuera de la app.',
        o_mine_invested_note: 'El emisor registró tu inversión. Tu contrato y tus pagos están con él.', o_mine_declined_note: 'El emisor te avisó que esta oferta ya no está disponible para ti.', o_withdraw_late: 'Ya pasaron los {n} días para retirar tu interés sin costo desde la app.',
        o_withdraw: 'Retirar mi interés', o_withdraw_ask: '¿Retirar tu interés en «{name}»?', o_withdraw_yes: 'Sí, retirar', o_withdrawn: 'Retiraste tu interés.', o_cancel: 'Cancelar',
        o_prof_title: 'Antes de participar: tu perfil', o_prof_sub: 'Tres preguntas para no ofrecerte algo que no es para ti. Solo tú ves tus respuestas.',
        o_q_h: '¿Por cuánto tiempo podrías dejar este dinero?', o_a_h1: 'Menos de 1 año', o_a_h2: 'De 1 a 3 años', o_a_h3: 'Más de 3 años',
        o_q_t: 'Si pierdes parte del dinero…', o_a_t1: 'No lo soportaría', o_a_t2: 'Me afectaría, pero lo superaría', o_a_t3: 'Lo entiendo y lo acepto',
        o_q_s: 'Mis ahorros aproximados', o_a_sa: 'Menos de $20,000', o_a_sb: 'De $20,000 a $100,000', o_a_sc: 'Más de $100,000',
        o_prof_save: 'Guardar mi perfil', o_prof_saved: 'Perfil guardado.', o_prof_card: 'Mi perfil de inversionista', o_prof_result: 'Tu perfil: {name}', o_prof_edit: 'Cambiar mi perfil', o_prof_make: 'Hacer mi perfil',
        o_prof_none: 'Aún no tienes perfil. Son tres preguntas y solo tú ves tus respuestas.', o_p_conservative: 'Conservador', o_p_moderate: 'Moderado', o_p_aggressive: 'Arriesgado', o_prof_cap: 'Máximo sugerido por oferta: {n} (10% de tus ahorros).',
        o_join: 'Quiero participar', o_amount: '¿Con cuánto? (en pesos)', o_amount_hint: 'Desde {min} hasta {cap}.',
        o_ack1: 'Entiendo que puedo perder parte o todo mi dinero y que el rendimiento no está garantizado.',
        o_ack2: 'Entiendo que esto es información y no asesoría, que el contrato y el dinero se manejan fuera de esta app, y que al enviar comparto con el emisor mi nombre, mi celular, el monto y el resultado de mi perfil.',
        o_consent: 'Al enviar, el emisor recibe solo tu nombre, tu celular, el monto y el resultado de tu perfil (nunca tus respuestas ni tus finanzas). [POR CONFIRMAR con abogado]', o_send: 'Enviar mi interés', o_sent: 'Interés enviado.',
        o_risk_block: 'Esta oferta es de riesgo {risk} y tu perfil es {profile}. No es para ti por ahora.', o_full: 'Esta oferta ya no tiene cupo.', o_below_min: 'Con tu perfil y tus ahorros, el máximo sugerido ({cap}) queda por debajo del mínimo de esta oferta ({min}). No es para ti por ahora.', o_closed_note: 'Esta oferta ya no recibe interés.', o_busy: 'Enviando…',
        e_OPP_OFF: 'Oportunidades no está disponible por ahora.', o_e_AMOUNT: 'Escribe un monto en pesos enteros, mayor a cero.', o_e_AMOUNT_MIN: 'El mínimo de esta oferta es {n}.', o_e_AMOUNT_CAP: 'Para tu perfil y tus ahorros, el máximo sugerido es {n}. Es para que no pongas en riesgo lo que necesitas.',
        e_RISK_BLOCK: 'Esta oferta es de más riesgo del que acepta tu perfil. No es para ti por ahora.', e_ACKS: 'Marca las dos casillas para continuar.', e_NO_PROFILE: 'Primero haz tu perfil de inversionista.', e_PROFILE: 'Elige una respuesta en las tres preguntas.',
        e_ALREADY: 'Ya mostraste interés en esta oferta.', e_OFFER_CLOSED: 'Esta oferta ya no recibe interés.', e_FULL: 'Esta oferta ya no tiene cupo.', e_TOO_MANY_INTERESTS: 'Llegaste al máximo de intereses enviados.',
        e_NOT_WITHDRAWABLE: 'Este interés ya no se puede retirar.', e_WITHDRAW_EXPIRED: 'Ya pasó el plazo para retirarlo sin costo desde la app.',
    },
    en: {
        navOpp: 'Opportunities', o_title: 'Opportunities', o_invest: 'Invest', o_info: 'Here you only see information. Money does not go through this app: if you are interested, the issuer contacts you and the contract is signed with them.',
        o_legal: '*Target return, NOT guaranteed. You can lose part or all of your money. This is not financial or investment advice.', o_example: 'example', o_min: 'Minimum', o_term: 'Term', o_months: '{n} months', o_return: 'Target return*',
        o_return_year: '{n}% per year', o_return_plain: 'Target return (not guaranteed)', o_risk: 'Risk', o_risk_low: 'Low', o_risk_medium: 'Medium', o_risk_high: 'High', o_mode_open: 'Open', o_mode_invite: 'By invitation', o_used: 'Capacity used',
        o_empty: 'There are no published offers right now.', o_loading_err: 'Could not load. Check your connection.', o_retry: 'Try again', o_back: 'Back', o_open: 'See offer',
        o_st_interest: 'Interest sent', o_st_invited: 'You were invited to talk', o_st_invested: 'Investment recorded', o_st_declined: 'Not available', o_st_withdrawn: 'Interest withdrawn',
        o_what: 'What it is', o_use: 'What the money is used for', o_exit: 'How you exit', o_doc: 'See the offer document (PDF) [POR CONFIRMAR]', o_risk_warn: 'Risk: you can lose part or all of your money.',
        o_same_company: 'This offer is made by the same company that gives you this app, so we are telling you.', o_my_part: 'My participation',
        o_mine_interest_note: 'The issuer will contact you. You can withdraw your interest at no cost for {n} days.', o_mine_invited_note: 'The issuer invited you to talk. The contract and the money are handled with them, outside the app.',
        o_mine_invested_note: 'The issuer recorded your investment. Your contract and your payments are with them.', o_mine_declined_note: 'The issuer told you this offer is no longer available to you.', o_withdraw_late: 'The {n} days to withdraw your interest at no cost from the app have passed.',
        o_withdraw: 'Withdraw my interest', o_withdraw_ask: 'Withdraw your interest in “{name}”?', o_withdraw_yes: 'Yes, withdraw', o_withdrawn: 'You withdrew your interest.', o_cancel: 'Cancel',
        o_prof_title: 'Before taking part: your profile', o_prof_sub: 'Three questions so we do not offer you something that is not for you. Only you see your answers.',
        o_q_h: 'For how long could you leave this money?', o_a_h1: 'Less than 1 year', o_a_h2: '1 to 3 years', o_a_h3: 'More than 3 years',
        o_q_t: 'If you lose part of the money…', o_a_t1: 'I could not bear it', o_a_t2: 'It would hurt, but I would get through it', o_a_t3: 'I understand and accept it',
        o_q_s: 'My approximate savings', o_a_sa: 'Less than $20,000', o_a_sb: '$20,000 to $100,000', o_a_sc: 'More than $100,000',
        o_prof_save: 'Save my profile', o_prof_saved: 'Profile saved.', o_prof_card: 'My investor profile', o_prof_result: 'Your profile: {name}', o_prof_edit: 'Change my profile', o_prof_make: 'Make my profile',
        o_prof_none: 'You do not have a profile yet. It is three questions and only you see your answers.', o_p_conservative: 'Conservative', o_p_moderate: 'Moderate', o_p_aggressive: 'Aggressive', o_prof_cap: 'Suggested maximum per offer: {n} (10% of your savings).',
        o_join: 'I want to take part', o_amount: 'How much? (in pesos)', o_amount_hint: 'From {min} up to {cap}.',
        o_ack1: 'I understand I can lose part or all of my money and that the return is not guaranteed.',
        o_ack2: 'I understand this is information and not advice, that the contract and the money are handled outside this app, and that by sending I share with the issuer my name, my cell phone, the amount and my profile result.',
        o_consent: 'When you send, the issuer receives only your name, your cell phone, the amount and your profile result (never your answers or your finances). [POR CONFIRMAR con abogado]', o_send: 'Send my interest', o_sent: 'Interest sent.',
        o_risk_block: 'This offer is {risk} risk and your profile is {profile}. It is not for you for now.', o_full: 'This offer has no capacity left.', o_below_min: 'With your profile and savings, the suggested maximum ({cap}) is below the minimum for this offer ({min}). It is not for you for now.', o_closed_note: 'This offer no longer receives interest.', o_busy: 'Sending…',
        e_OPP_OFF: 'Opportunities is not available right now.', o_e_AMOUNT: 'Enter an amount in whole pesos, greater than zero.', o_e_AMOUNT_MIN: 'The minimum for this offer is {n}.', o_e_AMOUNT_CAP: 'For your profile and your savings, the suggested maximum is {n}. It is so you do not put at risk what you need.',
        e_RISK_BLOCK: 'This offer is riskier than your profile accepts. It is not for you for now.', e_ACKS: 'Check both boxes to continue.', e_NO_PROFILE: 'First make your investor profile.', e_PROFILE: 'Choose an answer for the three questions.',
        e_ALREADY: 'You already showed interest in this offer.', e_OFFER_CLOSED: 'This offer no longer receives interest.', e_FULL: 'This offer has no capacity left.', e_TOO_MANY_INTERESTS: 'You reached the maximum number of interests sent.',
        e_NOT_WITHDRAWABLE: 'This interest can no longer be withdrawn.', e_WITHDRAW_EXPIRED: 'The period to withdraw it at no cost from the app has passed.',
    },
};
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>';

window.MiOpp = function MiOpp(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const freshForm = () => ({ amount: '', ack1: false, ack2: false, error: '', busy: false });
    const freshProfile = (p, back) => ({ horizon: p ? String(p.horizon) : '1', tolerance: p ? String(p.tolerance) : '1', savings: p ? p.savings : 'a', error: '', busy: false, back: back || 'list' });
    const O = { screen: 'list', offers: null, profile: null, limits: { withdrawDays: 5 }, selId: 0, form: freshForm(), pf: freshProfile(null), error: '', seq: 0 };
    const visible = () => !!(S.me && S.me.opportunities && S.me.opportunities.visible);
    const money = (n) => `$${Number(n).toLocaleString(H.locale())}`;
    const days = () => (O.limits && O.limits.withdrawDays) || 5;

    // Si el servidor dice que Oportunidades ya no está (interruptor cerrado), se vuelve a Inicio y se vuelve a leer /me para que la pestaña desaparezca
    function bad(e, quiet) {
        if (e && e.code === 'OPP_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; reset(); H.reloadMe(); return true; }
        return H.fail(e, quiet);
    }
    function errText(e) {
        const code = (e && e.code) || 'ERROR';
        if (code === 'AMOUNT_MIN') return T('o_e_AMOUNT_MIN', { n: money(e.detail) });
        if (code === 'AMOUNT_CAP') return T('o_e_AMOUNT_CAP', { n: money(e.detail) });
        if (code === 'AMOUNT') return T('o_e_AMOUNT');
        return H.errText(e);
    }
    function reset() { O.screen = 'list'; O.offers = null; O.profile = null; O.selId = 0; O.form = freshForm(); O.pf = freshProfile(null); O.error = ''; O.seq += 1; }

    // ---- datos ----
    async function load() {
        const seq = ++O.seq;
        O.error = '';
        try {
            const out = await H.api('GET', '/opp/offers');
            if (seq !== O.seq) return;
            O.offers = out.offers || []; O.profile = out.profile || null; O.limits = out.limits || O.limits;
        } catch (e) {
            if (seq !== O.seq) return;
            if (bad(e, true)) return;
            if (O.offers === null) O.offers = [];
            O.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err');
        }
        if (S.tab === 'opp' && !S.view && !S.modal) H.render();
    }
    function enter() { O.screen = 'list'; O.form = freshForm(); load(); }

    // ---- piezas ----
    const riskText = (risk) => T(`o_risk_${risk}`);
    const modeText = (mode) => T(`o_mode_${mode}`);
    const profileText = (p) => T(`o_p_${p}`);
    const issuerLine = (o) => `${esc(o.issuerName)}${o.isExample ? ` · ${esc(T('o_example'))}` : ''}`;
    const statusChip = (mine) => (mine && mine.status !== 'withdrawn' ? `<span class="mi-opp-chip mine">${esc(T(`o_st_${mine.status}`))}</span>` : '');
    const stat = (label, value) => `<span class="mi-opp-stat"><small>${esc(label)}</small><strong>${esc(value)}</strong></span>`;
    const numbers = (o) => `<span class="mi-opp-nums">${stat(T('o_min'), money(o.minPesos))}${stat(T('o_term'), T('o_months', { n: o.termMonths }))}${stat(T('o_return'), T('o_return_year', { n: o.returnPct }))}${stat(T('o_risk'), riskText(o.risk))}</span>`;
    function offerCard(o) {
        const used = o.usedPct == null ? '' : `<span class="mi-opp-chip">${esc(T('o_used'))} ${esc(o.usedPct)}%</span>`;
        return `<button type="button" class="mi-opp-offer" data-act="opp-open" data-id="${esc(o.id)}"><span class="mi-opp-by">${issuerLine(o)}</span><b>${esc(o.name)}</b>${numbers(o)}<span class="mi-opp-chips"><span class="mi-opp-chip ${o.mode === 'open' ? 'ok' : 'warn'}">${esc(modeText(o.mode))}</span>${used}${statusChip(o.mine)}</span></button>`;
    }
    const profileCard = () => (O.profile
        ? `<section class="mi-card"><h2>${esc(T('o_prof_card'))}</h2><p style="margin:0"><strong>${esc(T('o_prof_result', { name: profileText(O.profile.result) }))}</strong></p><p class="mi-muted" style="margin:0">${esc(T('o_prof_cap', { n: money(O.profile.capPesos) }))}</p><button type="button" class="mi-btn small ghost" data-act="opp-profile">${esc(T('o_prof_edit'))}</button></section>`
        : `<section class="mi-card"><h2>${esc(T('o_prof_card'))}</h2><p class="mi-muted" style="margin:0">${esc(T('o_prof_none'))}</p><button type="button" class="mi-btn small" data-act="opp-profile">${esc(T('o_prof_make'))}</button></section>`);

    function listView() {
        let body;
        if (O.offers === null) body = `<p class="mi-muted">${esc(T('loading'))}</p>`;
        else if (O.error && !O.offers.length) body = `<p class="mi-err" role="alert">${esc(O.error)}</p><button type="button" class="mi-btn block" data-act="opp-reload">${esc(T('o_retry'))}</button>`;
        else body = O.offers.length ? `<div class="mi-list">${O.offers.map(offerCard).join('')}</div>` : `<p class="mi-empty">${esc(T('o_empty'))}</p>`;
        // pieza 2 (Adelanto de quincena): cuando el servicio está abierto para esta persona, mi-app.js entrega la tira con las dos secciones; si no, la de siempre (solo «Invertir»)
        const strip = (H.sectionTabs && H.sectionTabs('invest')) || `<div class="mi-opp-tabs" role="group"><span class="mi-opp-tab on" aria-current="true">${esc(T('o_invest'))}</span></div>`;
        return `<main class="mi-main mi-opp"><h1>${esc(T('o_title'))}</h1>${strip}
            <p class="mi-note">${esc(T('o_info'))}</p>${O.offers === null ? '' : profileCard()}${body}<p class="mi-opp-legal">${esc(T('o_legal'))}</p></main>`;
    }
    const blocked = (o) => !!(O.profile && RISK_RANK[o.risk] > PROFILE_RANK[O.profile.result]);
    function participation(o) {
        const mine = o.mine;
        if (mine) {
            const notes = { interest: T('o_mine_interest_note', { n: days() }), invited: T('o_mine_invited_note'), invested: T('o_mine_invested_note'), declined: T('o_mine_declined_note') };
            const withdraw = mine.canWithdraw ? `<button type="button" class="mi-btn small danger" data-act="opp-withdraw-ask" data-id="${esc(mine.id)}">${esc(T('o_withdraw'))}</button>`
                : (['interest', 'invited'].includes(mine.status) ? `<p class="mi-muted" style="margin:0">${esc(T('o_withdraw_late', { n: days() }))}</p>` : '');
            return `<section class="mi-card"><h2>${esc(T('o_my_part'))}</h2><p style="margin:0"><strong>${esc(T(`o_st_${mine.status}`))}</strong> · ${esc(money(mine.amountPesos))}</p><p class="mi-muted" style="margin:0">${esc(notes[mine.status] || '')}</p>${withdraw}</section>`;
        }
        if (o.status !== 'published') return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('o_closed_note'))}</p></section>`;
        if (o.full) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('o_full'))}</p></section>`;
        if (!O.profile) return `<section class="mi-card"><h2>${esc(T('o_prof_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('o_prof_sub'))}</p><button type="button" class="mi-btn" data-act="opp-profile">${esc(T('o_prof_make'))}</button></section>`;
        if (blocked(o)) return `<section class="mi-card"><p class="mi-note" style="margin:0">${esc(T('o_risk_block', { risk: riskText(o.risk).toLowerCase(), profile: profileText(O.profile.result).toLowerCase() }))}</p><button type="button" class="mi-btn small ghost" data-act="opp-profile">${esc(T('o_prof_edit'))}</button></section>`;
        const f = O.form;
        const cap = O.profile.capPesos;
        if (cap < o.minPesos) return `<section class="mi-card"><p class="mi-note" style="margin:0">${esc(T('o_below_min', { cap: money(cap), min: money(o.minPesos) }))}</p><button type="button" class="mi-btn small ghost" data-act="opp-profile">${esc(T('o_prof_edit'))}</button></section>`;
        return `<form class="mi-card" id="mi-opp-interest-form" novalidate><h2>${esc(T('o_join'))}</h2>
            <p class="mi-muted" style="margin:0">${esc(T('o_prof_result', { name: profileText(O.profile.result) }))} · ${esc(T('o_prof_cap', { n: money(cap) }))}</p>
            <div class="mi-field"><label for="mi-opp-amount">${esc(T('o_amount'))}</label><input id="mi-opp-amount" class="mi-opp-big" type="text" inputmode="numeric" autocomplete="off" maxlength="10" value="${esc(f.amount)}"><span class="mi-muted">${esc(T('o_amount_hint', { min: money(o.minPesos), cap: money(cap) }))}</span></div>
            <label class="mi-opp-chk"><input type="checkbox" id="mi-opp-ack1" ${f.ack1 ? 'checked' : ''}><span>${esc(T('o_ack1'))}</span></label>
            <label class="mi-opp-chk"><input type="checkbox" id="mi-opp-ack2" ${f.ack2 ? 'checked' : ''}><span>${esc(T('o_ack2'))}</span></label>
            <p class="mi-muted" style="margin:0">${esc(T('o_consent'))}</p>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'o_busy' : 'o_send'))}</button></form>`;
    }
    function detailView() {
        const o = (O.offers || []).find((x) => x.id === O.selId);
        if (!o) return listView();
        const row = (label, value) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
        return `<main class="mi-main mi-opp"><div class="mi-card-title"><h1>${esc(o.name)}</h1><button type="button" class="mi-btn ghost small" data-act="opp-back">${esc(T('o_back'))}</button></div>
            <p class="mi-opp-by" style="margin:0">${issuerLine(o)}</p>
            <section class="mi-card"><div class="mi-sum">${row(T('o_min'), money(o.minPesos))}${row(T('o_term'), T('o_months', { n: o.termMonths }))}${row(T('o_return_plain'), T('o_return_year', { n: o.returnPct }))}${row(T('o_risk'), riskText(o.risk))}${o.usedPct == null ? '' : row(T('o_used'), `${o.usedPct}%`)}</div></section>
            <section class="mi-card"><h3>${esc(T('o_what'))}</h3><p class="mi-opp-text">${esc(o.what)}</p><h3>${esc(T('o_use'))}</h3><p class="mi-opp-text">${esc(o.use)}</p><h3>${esc(T('o_exit'))}</h3><p class="mi-opp-text">${esc(o.exit)}</p>
                <button type="button" class="mi-btn small ghost" disabled>${esc(T('o_doc'))}</button></section>
            <p class="mi-opp-warn" role="note"><b>${esc(T('o_risk_warn'))}</b>${o.sameCompany ? ` <b>${esc(T('o_same_company'))}</b>` : ''}</p>
            ${participation(o)}<p class="mi-opp-legal">${esc(T('o_legal'))}</p></main>`;
    }
    function profileView() {
        const p = O.pf;
        const sel = (field, id, label, values, prefix) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><select id="${id}" data-opp="${field}">${values.map((v) => `<option value="${v}" ${String(p[field]) === String(v) ? 'selected' : ''}>${esc(T(`${prefix}${v}`))}</option>`).join('')}</select></div>`;
        return `<main class="mi-main mi-opp"><div class="mi-card-title"><h1>${esc(T('o_prof_card'))}</h1><button type="button" class="mi-btn ghost small" data-act="opp-profile-back">${esc(T('o_back'))}</button></div>
            <form class="mi-card" id="mi-opp-profile-form" novalidate><p class="mi-muted" style="margin:0">${esc(T('o_prof_sub'))}</p>
                ${sel('horizon', 'mi-opp-pH', T('o_q_h'), ['1', '2', '3'], 'o_a_h')}${sel('tolerance', 'mi-opp-pT', T('o_q_t'), ['1', '2', '3'], 'o_a_t')}${sel('savings', 'mi-opp-pS', T('o_q_s'), ['a', 'b', 'c'], 'o_a_s')}
                ${p.error ? `<p class="mi-err" role="alert">${esc(p.error)}</p>` : ''}
                <button type="submit" class="mi-btn block" ${p.busy ? 'disabled' : ''}>${esc(T('o_prof_save'))}</button></form></main>`;
    }
    const view = () => (O.screen === 'profile' ? profileView() : O.screen === 'detail' ? detailView() : listView());
    function modal(m) {
        if (m.type !== 'opp-withdraw') return '';
        const mine = ((O.offers || []).map((o) => o.mine).filter(Boolean)).find((x) => String(x.id) === String(m.id));
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('o_withdraw_ask', { name: mine ? mine.offerName : '' }))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('o_cancel'))}</button><button type="button" class="mi-btn danger" data-act="opp-withdraw-do" data-id="${esc(m.id)}">${esc(T('o_withdraw_yes'))}</button></div></div></div>`;
    }

    // ---- acciones ----
    async function saveProfile() {
        const p = O.pf;
        p.busy = true; p.error = ''; H.render();
        try {
            const out = await H.api('PUT', '/opp/profile', { horizon: Number(p.horizon), tolerance: Number(p.tolerance), savings: p.savings });
            O.profile = out.profile; p.busy = false; O.screen = p.back === 'detail' ? 'detail' : 'list'; H.render(); H.toast(T('o_prof_saved')); window.scrollTo(0, 0);
        } catch (e) { p.busy = false; if (bad(e, true)) return; p.error = errText(e); H.render(); }
    }
    function checkInterest(o) {
        const f = O.form; const pesos = /^\d{1,10}$/.test(f.amount) ? Number(f.amount) : 0;
        if (!pesos) return T('o_e_AMOUNT');
        if (pesos < o.minPesos) return T('o_e_AMOUNT_MIN', { n: money(o.minPesos) });
        if (pesos > O.profile.capPesos) return T('o_e_AMOUNT_CAP', { n: money(O.profile.capPesos) });
        if (blocked(o)) return T('e_RISK_BLOCK');
        if (!f.ack1 || !f.ack2) return T('e_ACKS');
        return '';
    }
    async function sendInterest() {
        const o = (O.offers || []).find((x) => x.id === O.selId);
        if (!o || !O.profile) return;
        const f = O.form;
        f.error = checkInterest(o);
        if (f.error) { H.render(); return; }
        f.busy = true; H.render();
        try {
            await H.api('POST', `/opp/offers/${encodeURIComponent(o.id)}/interest`, { amount: f.amount, ack1: f.ack1, ack2: f.ack2 });
            O.form = freshForm(); H.toast(T('o_sent')); await load(); window.scrollTo(0, 0);
        } catch (e) { f.busy = false; if (bad(e, true)) return; f.error = errText(e); H.render(); }
    }
    async function withdraw(id) {
        S.modal = null;
        try { await H.api('POST', `/opp/interests/${encodeURIComponent(id)}/withdraw`); H.toast(T('o_withdrawn')); await load(); } catch (e) { if (!bad(e)) { H.render(); await load(); } }
    }
    async function click(act, el) {
        if (act === 'opp-open') { O.selId = Number(el.dataset.id); O.form = freshForm(); O.screen = 'detail'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-back') { O.screen = 'list'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-profile') { O.pf = freshProfile(O.profile, O.screen === 'detail' ? 'detail' : 'list'); O.screen = 'profile'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-profile-back') { O.screen = O.pf.back === 'detail' ? 'detail' : 'list'; H.render(); }
        else if (act === 'opp-withdraw-ask') { S.modal = { type: 'opp-withdraw', id: el.dataset.id }; H.render(); }
        else if (act === 'opp-withdraw-do') await withdraw(el.dataset.id);
        else if (act === 'opp-reload') { O.offers = null; H.render(); await load(); }
    }
    function submit(form) {
        if (form.id === 'mi-opp-profile-form') saveProfile();
        else if (form.id === 'mi-opp-interest-form') sendInterest();
    }
    // Al corregir el monto o marcar una casilla se quita el aviso rojo (sin repintar toda la pantalla)
    function clearError() {
        if (!O.form.error) return;
        O.form.error = '';
        const el = document.querySelector('#mi-opp-interest-form .mi-err');
        if (el) el.remove();
    }
    // Al escribir el monto solo entran dígitos (sin repintar, para no perder el cursor)
    function input(event) {
        const t = event.target;
        if (t.id !== 'mi-opp-amount') return false;
        t.value = t.value.replace(/\D+/g, '').slice(0, 10);
        O.form.amount = t.value;
        clearError();
        return true;
    }
    function change(event) {
        const t = event.target;
        if (t.id === 'mi-opp-ack1') { O.form.ack1 = t.checked; clearError(); return true; }
        if (t.id === 'mi-opp-ack2') { O.form.ack2 = t.checked; clearError(); return true; }
        if (t.dataset && t.dataset.opp) { O.pf[t.dataset.opp] = t.value; return true; }
        return false;
    }
    return { visible, reset, enter, view, modal, click, submit, input, change, icon: ICON };
};
})();
