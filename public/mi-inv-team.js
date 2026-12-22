// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · PIEZA 5: «FACTURAS DEL EQUIPO» (2026-12-23), dentro de la página /mi (App 2, «Umbral»), en el inicio de Facturas.
// Este archivo NO hace nada al cargarse: solo define window.MiInvTeam, y mi-inv.js lo arma con lo que necesita (su estado, sus textos y sus ayudantes). Las rutas están en endInvoicesTeamRoutes.js (/api/public/mi/inv/team/*).
// La EMPRESA donde trabaja la persona (un negocio de SGN con el que ya tiene su vínculo) la invita a compartir SUS VIÁTICOS. Aquí la persona:
//   · ve la invitación y lo que la empresa vería y NO vería; elige cuál de sus razones sociales es la de esa empresa (o la crea con los datos que la empresa compartió) y acepta por escrito;
//   · puede ver EXACTAMENTE lo que su empresa ve («Qué ve mi empresa») y dejar de compartir cuando quiera (siempre se puede, aunque el servicio esté pausado);
//   · recibe los «Recordar» de su empresa como avisos dentro de la app (nunca un mensaje con montos).
// La tarjeta solo sale si la persona tiene una invitación, ya está en un equipo o tiene un aviso. Reglas de este archivo: todo texto del servidor o de la persona se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        itm_title: 'Mi empresa y mi equipo',
        itm_invited: '{business} te invitó a compartir tus viáticos. Tú decides si aceptas.',
        itm_active: 'Compartes tus viáticos con {business}.',
        itm_active_n: 'Tu empresa ve ahora {n} viáticos tuyos.', itm_active_0: 'Todavía no hay viáticos que tu empresa pueda ver.',
        itm_paused: 'En pausa: tu empresa o SGN apagó este servicio. No se comparte nada hasta que se vuelva a activar.',
        itm_btn_open: 'Revisar y aceptar', itm_btn_no: 'No, gracias', itm_btn_see: 'Qué ve mi empresa', itm_btn_leave: 'Dejar de compartir',
        itm_nudge: 'Tu empresa te recuerda pedir la factura de {merchant} ({amount}).', itm_nudge_view: 'Ver gasto', itm_nudge_ok: 'Entendido', itm_nudge_all: 'Entendido todo',
        itm_a_title: 'Compartir mis viáticos con {business}',
        itm_a_sees: 'Tu empresa vería, de cada gasto que marques como viático y compres con la razón social de tu empresa: quién eres, el comercio, la categoría, el monto, la fecha y cómo va su factura.',
        itm_a_not: 'No vería: tus gastos personales, tus otras razones sociales, los gastos que no marques como viático, tus notas, tarjetas, tickets ni fotos.',
        itm_a_note: 'Lo que ya tengas marcado como viático con esa razón social también se verá. Puedes ver exactamente qué ve tu empresa y dejar de compartir cuando quieras.',
        itm_a_company: 'Razón social de tu empresa (la compartió tu empresa): {name} · RFC {rfc} · CP {zip} · régimen {regime}.',
        itm_a_pick: 'Cuál de tus razones sociales es la de esta empresa',
        itm_a_no_match: 'no coincide con el RFC de tu empresa',
        itm_a_none: 'Todavía no tienes una razón social de tipo «Empresa donde trabajo» para esta empresa.',
        itm_a_create: 'Crear la razón social de mi empresa con estos datos', itm_a_rel: 'Cómo trabajas con esta empresa', itm_rel_payroll: 'Nómina', itm_rel_consulting: 'Consultoría', itm_a_creating: 'Creando…',
        itm_a_none_nodata: 'Agrégala tú en «Mis RFC» (tipo «Empresa donde trabajo») y vuelve aquí.', itm_a_created: 'Listo: ya tienes la razón social de tu empresa.',
        itm_a_consent: '[POR CONFIRMAR con abogado] Acepto que {business} vea los viáticos que yo marque, comprados con la razón social elegida, con los datos que dice arriba. Entiendo que puedo dejar de compartir cuando quiera y que SGN no emite facturas ni las valida ante el SAT.',
        itm_a_go: 'Aceptar y compartir', itm_a_busy: 'Guardando…', itm_a_need_pick: 'Elige una razón social.', itm_a_need_consent: 'Marca la casilla para aceptar.', itm_a_done: 'Listo: ahora compartes tus viáticos con tu empresa.',
        itm_loading: 'Cargando…', itm_load_fail: 'No se pudo cargar. Intenta de nuevo.',
        itm_p_title: 'Esto es lo que ve {business}', itm_p_intro: 'Exactamente estos viáticos tuyos. Nada más.', itm_p_empty: 'Todavía no hay viáticos que tu empresa pueda ver. Un gasto aparece aquí cuando lo marcas como «Viático» y lo compras con la razón social de tu empresa.',
        itm_p_more: 'Se muestran los primeros {n} de {total}.', itm_p_close: 'Cerrar',
        itm_l_title: '¿Dejar de compartir con {business}?', itm_l_text: 'Tu empresa deja de ver tus viáticos al instante y se borran sus recordatorios. No pierdes nada de lo tuyo.', itm_l_go: 'Dejar de compartir',
        itm_d_title: '¿Rechazar la invitación de {business}?', itm_d_text: 'No se comparte nada. Tu empresa no recibe más que el aviso de que dijiste que no.', itm_d_go: 'No, gracias',
        itm_left: 'Ya no compartes tus viáticos.', itm_declined: 'Invitación rechazada.',
        i_lg_team_invited: 'Tu empresa te invitó a compartir tus viáticos', i_lg_team_joined: 'Aceptaste compartir tus viáticos con tu empresa', i_lg_team_left: 'Dejaste de compartir tus viáticos con tu empresa',
        i_lg_team_declined: 'Rechazaste la invitación de tu empresa', i_lg_team_removed: 'Tu empresa te quitó de su equipo',
        i_e_TEAM_OFF: 'Este servicio está en pausa: tu empresa o SGN lo apagó.', i_e_TEAM_STATE: 'Ese cambio ya no aplica. Actualiza la pantalla.', i_e_TEAM_ENTITY_SCOPE: 'Esa razón social debe ser de tipo «Empresa donde trabajo».',
        i_e_TEAM_ENTITY_MISMATCH: 'El RFC de esa razón social no es el de tu empresa.', i_e_TEAM_ENTITY_IN_USE: 'Esa razón social ya se usa con otra empresa.', i_e_TEAM_CONSENT_VERSION: 'El texto cambió. Cierra y vuelve a abrir.',
        i_e_TEAM_COMPANY_DATA: 'Tu empresa todavía no capturó todos sus datos fiscales.', i_e_ACCEPT: 'Marca la casilla para aceptar.', i_e_ENTITY: 'Elige una razón social.',
        m_inv_team_open: 'Abre la invitación de tu empresa: ves qué vería y qué no, eliges cuál de tus razones sociales es la de tu empresa y, si quieres, aceptas.', m_inv_team_open_e: 'Tu empresa te invitó: revisas todo antes de decidir.',
        m_inv_team_decline_ask: 'Rechaza la invitación. No se comparte nada.', m_inv_team_decline_ask_e: 'No quieres que tu empresa vea tus gastos.',
        m_inv_team_preview: 'Te enseña exactamente los viáticos que tu empresa ve ahora de ti. Nada más.', m_inv_team_preview_e: 'Quieres comprobar qué ve tu empresa.',
        m_inv_team_leave_ask: 'Deja de compartir: tu empresa deja de ver tus viáticos al instante. Siempre puedes hacerlo.', m_inv_team_leave_ask_e: 'Cambiaste de trabajo.',
        m_inv_team_leave_do: 'Confirma que dejas de compartir.', m_inv_team_leave_do_e: 'Estás seguro.', m_inv_team_accept: 'Acepta compartir tus viáticos con tu empresa, con la razón social que elegiste.', m_inv_team_accept_e: 'Ya revisaste lo que verían y elegiste tu razón social.',
        m_inv_team_create: 'Crea tu razón social de «Empresa donde trabajo» con los datos que tu empresa compartió (nombre, RFC, CP y régimen).', m_inv_team_create_e: 'No tienes registrada la razón social de tu empresa.',
        m_inv_team_view: 'Abre el gasto del que tu empresa te recordó pedir la factura.', m_inv_team_view_e: 'Quieres pedir la factura ahora.', m_inv_team_seen: 'Marca el recordatorio como visto.', m_inv_team_seen_e: 'Ya lo viste.',
        m_inv_team_seen_all: 'Marca todos los recordatorios como vistos.', m_inv_team_seen_all_e: 'Ya los viste todos.',
    },
    en: {
        itm_title: 'My company and my team',
        itm_invited: '{business} invited you to share your per diem. You decide whether to accept.',
        itm_active: 'You share your per diem with {business}.',
        itm_active_n: 'Your company currently sees {n} of your per diem expenses.', itm_active_0: 'There is no per diem your company can see yet.',
        itm_paused: 'Paused: your company or SGN turned this service off. Nothing is shared until it is turned on again.',
        itm_btn_open: 'Review and accept', itm_btn_no: 'No, thanks', itm_btn_see: 'What my company sees', itm_btn_leave: 'Stop sharing',
        itm_nudge: 'Your company reminds you to request the invoice for {merchant} ({amount}).', itm_nudge_view: 'See expense', itm_nudge_ok: 'Got it', itm_nudge_all: 'Got it, all',
        itm_a_title: 'Share my per diem with {business}',
        itm_a_sees: 'Your company would see, for each expense you mark as per diem and buy with your company’s tax profile: who you are, the merchant, the category, the amount, the date and how its invoice is going.',
        itm_a_not: 'It would not see: your personal expenses, your other tax profiles, expenses you do not mark as per diem, your notes, cards, tickets or photos.',
        itm_a_note: 'What you already have marked as per diem with that tax profile will also be seen. You can see exactly what your company sees and stop sharing whenever you want.',
        itm_a_company: 'Your company’s tax profile (shared by your company): {name} · RFC {rfc} · ZIP {zip} · regime {regime}.',
        itm_a_pick: 'Which of your tax profiles is this company’s',
        itm_a_no_match: 'does not match your company’s RFC',
        itm_a_none: 'You do not have a “Company where I work” tax profile for this company yet.',
        itm_a_create: 'Create my company’s tax profile with this data', itm_a_rel: 'How you work with this company', itm_rel_payroll: 'Payroll', itm_rel_consulting: 'Consulting', itm_a_creating: 'Creating…',
        itm_a_none_nodata: 'Add it yourself in “My RFCs” (type “Company where I work”) and come back here.', itm_a_created: 'Done: you now have your company’s tax profile.',
        itm_a_consent: '[TO BE CONFIRMED with a lawyer] I accept that {business} sees the per diem I mark, bought with the chosen tax profile, with the data listed above. I understand I can stop sharing whenever I want and that SGN does not issue invoices or validate them with the tax authority.',
        itm_a_go: 'Accept and share', itm_a_busy: 'Saving…', itm_a_need_pick: 'Choose a tax profile.', itm_a_need_consent: 'Tick the box to accept.', itm_a_done: 'Done: you now share your per diem with your company.',
        itm_loading: 'Loading…', itm_load_fail: 'Could not load. Try again.',
        itm_p_title: 'This is what {business} sees', itm_p_intro: 'Exactly these per diem expenses of yours. Nothing else.', itm_p_empty: 'There is no per diem your company can see yet. An expense shows up here when you mark it as “Per diem” and buy it with your company’s tax profile.',
        itm_p_more: 'Showing the first {n} of {total}.', itm_p_close: 'Close',
        itm_l_title: 'Stop sharing with {business}?', itm_l_text: 'Your company stops seeing your per diem at once and its reminders are deleted. You lose nothing of your own.', itm_l_go: 'Stop sharing',
        itm_d_title: 'Decline the invitation from {business}?', itm_d_text: 'Nothing is shared. Your company only learns that you said no.', itm_d_go: 'No, thanks',
        itm_left: 'You no longer share your per diem.', itm_declined: 'Invitation declined.',
        i_lg_team_invited: 'Your company invited you to share your per diem', i_lg_team_joined: 'You agreed to share your per diem with your company', i_lg_team_left: 'You stopped sharing your per diem with your company',
        i_lg_team_declined: 'You declined your company’s invitation', i_lg_team_removed: 'Your company removed you from its team',
        i_e_TEAM_OFF: 'This service is paused: your company or SGN turned it off.', i_e_TEAM_STATE: 'That change no longer applies. Refresh the screen.', i_e_TEAM_ENTITY_SCOPE: 'That tax profile must be of type “Company where I work”.',
        i_e_TEAM_ENTITY_MISMATCH: 'That tax profile’s RFC is not your company’s.', i_e_TEAM_ENTITY_IN_USE: 'That tax profile is already used with another company.', i_e_TEAM_CONSENT_VERSION: 'The text changed. Close and open again.',
        i_e_TEAM_COMPANY_DATA: 'Your company has not entered all its tax data yet.', i_e_ACCEPT: 'Tick the box to accept.', i_e_ENTITY: 'Choose a tax profile.',
        m_inv_team_open: 'Opens your company’s invitation: you see what it would and would not see, choose which of your tax profiles is your company’s and, if you want, accept.', m_inv_team_open_e: 'Your company invited you: you review everything before deciding.',
        m_inv_team_decline_ask: 'Declines the invitation. Nothing is shared.', m_inv_team_decline_ask_e: 'You do not want your company to see your expenses.',
        m_inv_team_preview: 'Shows you exactly the per diem your company sees of you now. Nothing else.', m_inv_team_preview_e: 'You want to check what your company sees.',
        m_inv_team_leave_ask: 'Stops sharing: your company stops seeing your per diem at once. You can always do it.', m_inv_team_leave_ask_e: 'You changed jobs.',
        m_inv_team_leave_do: 'Confirms you stop sharing.', m_inv_team_leave_do_e: 'You are sure.', m_inv_team_accept: 'Accepts sharing your per diem with your company, with the tax profile you chose.', m_inv_team_accept_e: 'You reviewed what they would see and chose your tax profile.',
        m_inv_team_create: 'Creates your “Company where I work” tax profile with the data your company shared (name, RFC, ZIP and regime).', m_inv_team_create_e: 'You do not have your company’s tax profile saved.',
        m_inv_team_view: 'Opens the expense your company reminded you to request the invoice for.', m_inv_team_view_e: 'You want to request the invoice now.', m_inv_team_seen: 'Marks the reminder as seen.', m_inv_team_seen_e: 'You already saw it.',
        m_inv_team_seen_all: 'Marks every reminder as seen.', m_inv_team_seen_all_e: 'You saw them all.',
    },
};

window.MiInvTeam = function MiInvTeam(deps) {
    const { H, I, S, T, esc, entLabel, offline, err, bad, stamp, money, dayLabel, openDetail, reloadData } = deps;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // lo que se ve (solo en memoria de esta página): la lista del servidor y la ventana abierta
    const K = { data: null, form: null, prev: null };
    const line = (text) => `<p class="mi-muted" style="margin:0">${esc(text)}</p>`;
    const biz = (m) => m.businessName || '—';

    async function load() {
        try { K.data = await H.api('GET', '/inv/team'); } catch (e) { if (e && e.code === 'INV_OFF') throw e; K.data = null; }
        return K.data;
    }

    // ---- la tarjeta del inicio de Facturas ----
    function card() {
        const d = K.data; if (!d) return '';
        const members = d.members || []; const nudges = d.nudges || [];
        if (!members.length && !nudges.length) return '';
        let body = '';
        if (nudges.length) {
            body += nudges.map((n) => `<div class="inv-team-nudge">${line(T('itm_nudge', { merchant: n.merchant, amount: money(n.amountCents) }))}<div class="mi-actions"><button type="button" class="mi-btn small" data-act="inv-team-view" data-id="${esc(n.expenseId)}">${esc(T('itm_nudge_view'))}</button><button type="button" class="mi-btn small ghost" data-act="inv-team-seen" data-id="${esc(n.id)}">${esc(T('itm_nudge_ok'))}</button></div></div>`).join('');
            if (nudges.length > 1) body += `<button type="button" class="mi-btn small ghost" data-act="inv-team-seen-all">${esc(T('itm_nudge_all'))}</button>`;
        }
        for (const m of members) {
            const name = biz(m);
            if (m.state === 'invited') {
                body += `<h3 class="inv-wa-sub">${esc(name)}</h3>${line(T('itm_invited', { business: name }))}${m.paused ? line(T('itm_paused')) : ''}<div class="mi-actions"><button type="button" class="mi-btn" data-act="inv-team-open" data-id="${esc(m.id)}">${esc(T('itm_btn_open'))}</button><button type="button" class="mi-btn ghost" data-act="inv-team-decline-ask" data-id="${esc(m.id)}">${esc(T('itm_btn_no'))}</button></div>`;
            } else {
                body += `<h3 class="inv-wa-sub">${esc(name)}</h3>${line(T('itm_active', { business: name }))}${m.paused ? line(T('itm_paused')) : line(m.sharedCount ? T('itm_active_n', { n: m.sharedCount }) : T('itm_active_0'))}<div class="mi-actions"><button type="button" class="mi-btn ghost" data-act="inv-team-preview" data-id="${esc(m.id)}">${esc(T('itm_btn_see'))}</button><button type="button" class="mi-btn ghost" data-act="inv-team-leave-ask" data-id="${esc(m.id)}">${esc(T('itm_btn_leave'))}</button></div>`;
            }
        }
        return `<section class="mi-card" id="mi-inv-team"><h2>${esc(T('itm_title'))}</h2>${body}</section>`;
    }

    // ---- ventanas ----
    const shell = (html, formId) => (formId
        ? `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="${formId}" role="dialog" aria-modal="true" novalidate>${html}</form></div>`
        : `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${html}</div></div>`);
    const memberOf = (id) => ((K.data && K.data.members) || []).find((x) => x.id === Number(id)) || null;
    function modal(m) {
        const f = K.form;
        if (m.type === 'inv-team-accept') {
            const mem = f && memberOf(f.id); if (!mem) return '';
            const name = biz(mem);
            if (!f.choices) return shell(`<h2>${esc(T('itm_a_title', { business: name }))}</h2><div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('itm_loading'))}"></div></div>${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button></div>`);
            const co = f.company || {}; const hasData = !!(co.name || co.rfc);
            const okChoices = f.choices.filter((c) => c.matches);
            const pickBox = f.choices.length
                ? `<div class="mi-field"><label for="mi-inv-team-ent">${esc(T('itm_a_pick'))}</label><select id="mi-inv-team-ent"><option value="">—</option>${f.choices.map((c) => `<option value="${esc(c.id)}"${c.matches ? '' : ' disabled'}${Number(f.entityId) === c.id ? ' selected' : ''}>${esc(c.alias || c.name)} · ${esc(c.rfc)}${c.matches ? '' : ` (${esc(T('itm_a_no_match'))})`}</option>`).join('')}</select></div>`
                : `${line(T('itm_a_none'))}`;
            const full = !!(co.name && co.rfc && co.zip && co.regime);
            const createBox = !okChoices.length ? (full
                ? `<div class="mi-field"><label for="mi-inv-team-rel">${esc(T('itm_a_rel'))}</label><select id="mi-inv-team-rel"><option value="payroll"${f.workRel === 'payroll' ? ' selected' : ''}>${esc(T('itm_rel_payroll'))}</option><option value="consulting"${f.workRel === 'consulting' ? ' selected' : ''}>${esc(T('itm_rel_consulting'))}</option></select></div><button type="button" class="mi-btn ghost block" id="mi-inv-team-create" data-act="inv-team-create"${f.busy ? ' disabled' : ''}>${esc(f.busy ? T('itm_a_creating') : T('itm_a_create'))}</button>`
                : line(T('itm_a_none_nodata'))) : '';
            return shell(`<h2>${esc(T('itm_a_title', { business: name }))}</h2>
                ${line(T('itm_a_sees'))}${line(T('itm_a_not'))}${line(T('itm_a_note'))}
                ${hasData ? `<p style="margin:.4rem 0 0">${esc(T('itm_a_company', { name: co.name || '—', rfc: co.rfc || '—', zip: co.zip || '—', regime: co.regime || '—' }))}</p>` : ''}
                ${pickBox}${createBox}
                <div class="mi-field inv-check inv-mail-consent"><label for="mi-inv-team-ok"><input id="mi-inv-team-ok" type="checkbox"> ${esc(T('itm_a_consent', { business: name }))}</label></div>
                <p class="mi-err" id="mi-inv-team-err" role="alert"${f.error ? '' : ' hidden'}>${esc(f.error || '')}</p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn" id="mi-inv-team-go" data-act="inv-team-accept">${esc(T('itm_a_go'))}</button></div>`, 'mi-inv-team-form');
        }
        if (m.type === 'inv-team-preview') {
            const mem = K.prev && memberOf(K.prev.id); if (!mem) return '';
            const p = K.prev;
            let inner = `<h2>${esc(T('itm_p_title', { business: biz(mem) }))}</h2>${line(T('itm_p_intro'))}`;
            if (!p.out && !p.error) inner += `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('itm_loading'))}"></div></div>`;
            else if (p.error) inner += `<p class="mi-err" role="alert">${esc(p.error)}</p>`;
            else if (!p.out.rows.length) inner += line(T('itm_p_empty'));
            else {
                inner += `<ul class="inv-events">${p.out.rows.map((r) => `<li><span>${esc(dayLabel(r.purchasedOn))}</span><b>${esc(r.merchant)} · ${esc(money(r.amountCents))}</b></li>`).join('')}</ul>`;
                if (p.out.total > p.out.rows.length) inner += line(T('itm_p_more', { n: p.out.rows.length, total: p.out.total }));
            }
            return shell(`${inner}<div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('itm_p_close'))}</button></div>`);
        }
        if (m.type === 'inv-team-leave' || m.type === 'inv-team-decline') {
            const mem = memberOf(m.id); if (!mem) return '';
            const leave = m.type === 'inv-team-leave';
            return shell(`<h2>${esc(T(leave ? 'itm_l_title' : 'itm_d_title', { business: biz(mem) }))}</h2>${line(T(leave ? 'itm_l_text' : 'itm_d_text'))}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="inv-team-leave-do" data-id="${esc(m.id)}">${esc(T(leave ? 'itm_l_go' : 'itm_d_go'))}</button></div>`);
        }
        return '';
    }

    // ---- acciones ----
    async function loadChoices(id) {
        const f = K.form; if (!f || f.id !== id) return;
        try {
            const out = await H.api('GET', `/inv/team/${encodeURIComponent(id)}/choices`);
            if (K.form !== f) return;
            f.choices = out.choices || []; f.company = out.company || {}; f.error = '';
            if (!f.entityId) { const ok = f.choices.filter((c) => c.matches); if (ok.length === 1) f.entityId = ok[0].id; }
        } catch (e) { if (bad(e, true)) return; if (K.form !== f) return; f.error = T('itm_load_fail'); f.choices = null; }
        if (S.modal && S.modal.type === 'inv-team-accept') H.render();
    }
    async function createEntity() {
        const f = K.form; if (!f || f.busy) return;
        if (offline()) { f.error = T('itm_load_fail'); H.render(); return; }
        const rel = document.getElementById('mi-inv-team-rel'); f.workRel = rel && rel.value === 'consulting' ? 'consulting' : 'payroll';
        f.busy = true; f.error = ''; H.render();
        try {
            const out = await H.api('POST', `/inv/team/${encodeURIComponent(f.id)}/entity`, { workRel: f.workRel });
            f.entityId = out.entityId; f.busy = false; H.toast(T('itm_a_created'));
            if (reloadData) reloadData(true);
            await loadChoices(f.id);
        } catch (e) { f.busy = false; if (bad(e, true)) return; f.error = err(e); H.render(); }
    }
    async function submitAccept() {
        const f = K.form; if (!f) return;
        const go = document.getElementById('mi-inv-team-go'); const errEl = document.getElementById('mi-inv-team-err'); if (!go || !errEl) return;
        const show = (text) => { errEl.textContent = text; errEl.hidden = false; };
        errEl.hidden = true;
        const sel = document.getElementById('mi-inv-team-ent'); const ok = document.getElementById('mi-inv-team-ok');
        f.entityId = sel ? Number(sel.value) || 0 : Number(f.entityId) || 0;
        if (!f.entityId) { show(T('itm_a_need_pick')); return; }
        if (!(ok && ok.checked)) { show(T('itm_a_need_consent')); return; }
        if (offline()) { show(T('itm_load_fail')); return; }
        go.disabled = true; go.textContent = T('itm_a_busy');
        try {
            await H.api('POST', `/inv/team/${encodeURIComponent(f.id)}/accept`, { accept: true, version: (K.data && K.data.consentVersion) || '', entityId: f.entityId });
            S.modal = null; K.form = null; H.toast(T('itm_a_done'));
            await load(); if (reloadData) await reloadData(true); H.render();
        } catch (e) { if (bad(e, true)) return; go.disabled = false; go.textContent = T('itm_a_go'); show(err(e)); }
    }
    async function leaveNow(id) {
        const mem = memberOf(id); const wasInvited = mem && mem.state === 'invited';
        S.modal = null;
        try { await H.api('POST', `/inv/team/${encodeURIComponent(id)}/leave`, {}); H.toast(T(wasInvited ? 'itm_declined' : 'itm_left')); } catch (e) { if (bad(e)) return; H.toast(err(e)); }
        await load(); if (reloadData) await reloadData(true); H.render();
    }
    async function openPreview(id) {
        K.prev = { id: Number(id), out: null, error: '' }; S.modal = { type: 'inv-team-preview' }; H.render();
        const p = K.prev;
        try { p.out = await H.api('GET', `/inv/team/${encodeURIComponent(id)}/preview`); } catch (e) { if (bad(e, true)) return; p.error = err(e); }
        if (K.prev === p && S.modal && S.modal.type === 'inv-team-preview') H.render();
    }
    async function seen(id) {
        try { await H.api('POST', `/inv/team/nudges/${encodeURIComponent(id)}/seen`, {}); } catch (e) { if (bad(e, true)) return; }
        await load(); H.render();
    }

    async function click(act, el) {
        const id = el.dataset.id;
        switch (act) {
            case 'inv-team-open': K.form = { id: Number(id), choices: null, company: null, entityId: 0, workRel: 'payroll', error: '', busy: false }; S.modal = { type: 'inv-team-accept' }; H.render(); await loadChoices(Number(id)); break;
            case 'inv-team-create': await createEntity(); break;
            case 'inv-team-decline-ask': S.modal = { type: 'inv-team-decline', id: Number(id) }; H.render(); break;
            case 'inv-team-leave-ask': S.modal = { type: 'inv-team-leave', id: Number(id) }; H.render(); break;
            case 'inv-team-leave-do': await leaveNow(id); break;
            case 'inv-team-preview': await openPreview(id); break;
            case 'inv-team-view': if (openDetail) await openDetail(Number(id)); break;
            case 'inv-team-seen': await seen(id); break;
            case 'inv-team-seen-all': await seen('all'); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-inv-team-form') { submitAccept(); return true; }
        return false;
    }
    function reset() { K.data = null; K.form = null; K.prev = null; }
    return { load, card, modal, click, submit, reset, owns: (type) => /^inv-team/.test(String(type || '')) };
};
})();
