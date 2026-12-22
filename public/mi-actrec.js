// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ACTIVIDAD RECURRENTE (Daniel, 2026-12-22: «la regla de que es recurrente debe de ir desde el apartado de perfil»), dentro de la página /mi (App 2, «Umbral»).
// Cuenta › Mi perfil › «Actividad recurrente»: la persona elige (1) cuántas veces cuenta como «recurrente» (2 a 10; de inicio 2) y (2) qué TIPOS de actividad quiere ver UNA sola vez con un contador
// («Cambiaste tu foto · 5 veces») en vez de un renglón por cada vez. De inicio se juntan solo los de ruido (Mi perfil y cuenta, App en el celular y avisos); lo demás se prende aquí.
//   · La lista de tipos sale de lo que ELLA ya hizo (el servidor cuenta los kinds reales de su actividad, sin dinero): nada de una lista enorme de cosas que nunca hizo.
//   · Cada cambio se guarda al instante (PUT /api/public/mi/activity/recurrence) y se ve al volver a Actividad. «Restablecer» vuelve a lo de inicio. Solo ella la ve y la cambia.
//   · Este archivo NO hace nada al cargarse: solo define `window.MiActRec`; mi-act.js lo arma con lo que necesita y lo enseña como pantalla de Mi perfil (sin él, Mi perfil sale sin esa parte).
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Sin estilos ni scripts en línea.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        ar_title: 'Actividad recurrente', ar_sub: 'Si algo se repite, aquí eliges verlo una sola vez.',
        ar_example: 'Así, en vez de cinco renglones de «Cambiaste tu foto», ves uno solo: «5 veces».',
        ar_min_h: '¿Desde cuántas veces?', ar_min_hint: 'Si algo pasa menos veces que eso, sale una por una.', ar_min_val: '{n} veces', ar_min_dec: 'Una vez menos', ar_min_inc: 'Una vez más',
        ar_types_h: 'Qué ver una sola vez', ar_types_hint: 'Enciende los tipos que quieras ver juntos en un solo renglón.', ar_once: 'Mostrar solo una vez', ar_n: '{n} veces', ar_n1: '1 vez', ar_n0: 'Aún no lo has hecho',
        ar_none: 'Todavía no hay nada que se repita. Cuando hagas cosas en la app, sus tipos aparecen aquí.', ar_money: 'Lo que lleva dinero nunca se junta: cada gasto o préstamo se ve siempre completo.',
        ar_reset: 'Restablecer', ar_reset_done: 'Listo, volvió a como venía.', ar_saved: 'Guardado', ar_err: 'No pudimos guardar el cambio. Intenta de nuevo.', ar_load_err: 'No pudimos cargar esta pantalla.', ar_retry: 'Reintentar',
        pf_rec: 'Actividad recurrente', pf_rec_sum: 'Si algo se repite, lo ves una sola vez', pf_use_rec: 'Actividad',
        m_ar_inc: 'Sube en uno cuántas veces tiene que repetirse algo para verlo en un solo renglón.', m_ar_inc_e: 'De 2 a 3 si no quieres que dos veces ya cuente.',
        m_ar_dec: 'Baja en uno cuántas veces tiene que repetirse algo para verlo en un solo renglón.', m_ar_dec_e: 'De 3 a 2 para que dos veces ya cuente.',
        m_ar_kind: 'Enciéndelo para ver ese tipo de actividad una sola vez, con un contador. Apagado, sale una por una.', m_ar_kind_e: 'Enciendes «Cambiaste tu foto» y ves «5 veces» en un solo renglón.',
        m_ar_reset: 'Vuelve todo a como venía: cuenta desde 2 veces y solo se juntan lo de tu cuenta, la app y los avisos.', m_ar_reset_e: 'Si te confundiste y quieres empezar de nuevo.',
        m_ar_retry: 'Vuelve a cargar esta pantalla.', m_ar_retry_e: 'Cuando no cargó por mala señal.',
        m_ar_open: 'Te lleva a Mi perfil, donde eliges qué se junta en un solo renglón.', m_ar_open_e: 'Para dejar de ver junto un tipo de actividad.',
        m_pf_rec: 'Abre la pantalla donde eliges qué actividad ver una sola vez.', m_pf_rec_e: 'Para que no se llene tu Actividad de lo mismo.',
        // Nombres cortos de los tipos que no tienen un título propio o cuyo título lleva un dato en medio (el resto se arma con el título de la tarjeta, sin el dato)
        act_tn_notes_item: 'Crear o cambiar notas, listas y planes', act_tn_cal_event: 'Crear o cambiar eventos del Calendario', act_tn_chk_punch: 'Checadas: entradas, salidas y descansos', act_tn_tip_useful: 'Marcar «Me sirvió» en un consejo',
        act_tn_learn_seen: 'Videos que marcaste como vistos', act_tn_biz_linked: 'Ligar tu cuenta con un negocio', act_tn_service_trial: 'Empezar la prueba de un servicio', act_tn_service_contact: 'Dejar tu contacto para un servicio',
        act_tn_service_contact_removed: 'Quitar tu contacto de un servicio', act_tn_service_proof: 'Mandar el comprobante de pago de un servicio', act_tn_service_soon_notify: 'Pedir que te avisen cuando abra un servicio', act_tn_service_soon_unnotify: 'Quitar el aviso de cuando abra un servicio', act_tn_support_sent: 'Mandar una solicitud a soporte', act_tn_support_reply: 'Contestar a soporte',
        act_tn_support_resolved: 'Marcar una solicitud de soporte como resuelta', act_tn_support_reopened: 'Volver a abrir una solicitud de soporte', act_tn_chk_team_invite: 'Invitar a alguien a un grupo del Checador', act_tn_chk_team_removed: 'Quitar a alguien de un grupo del Checador',
        act_tn_conn_thread: 'Conversaciones con un negocio', act_tn_conn_ack: 'Dar «Enterado» a un comunicado', act_tn_chk_team_group: 'Crear o cambiar un grupo del Checador',
    },
    en: {
        ar_title: 'Recurring activity', ar_sub: 'If something repeats, here you choose to see it just once.',
        ar_example: 'So instead of five lines of “You changed your photo”, you see just one: “5 times”.',
        ar_min_h: 'From how many times?', ar_min_hint: 'If something happens fewer times than that, it shows one by one.', ar_min_val: '{n} times', ar_min_dec: 'One time less', ar_min_inc: 'One time more',
        ar_types_h: 'What to see just once', ar_types_hint: 'Turn on the kinds you want to see together on a single line.', ar_once: 'Show just once', ar_n: '{n} times', ar_n1: '1 time', ar_n0: 'You have not done it yet',
        ar_none: 'Nothing repeats yet. When you do things in the app, their kinds will appear here.', ar_money: 'Anything with money is never put together: every expense or loan always shows in full.',
        ar_reset: 'Reset', ar_reset_done: 'Done, it is back to how it came.', ar_saved: 'Saved', ar_err: 'We could not save the change. Please try again.', ar_load_err: 'We could not load this screen.', ar_retry: 'Try again',
        pf_rec: 'Recurring activity', pf_rec_sum: 'If something repeats, you see it just once', pf_use_rec: 'Activity',
        m_ar_inc: 'Raises by one how many times something has to repeat to show on a single line.', m_ar_inc_e: 'From 2 to 3 if you do not want two times to count yet.',
        m_ar_dec: 'Lowers by one how many times something has to repeat to show on a single line.', m_ar_dec_e: 'From 3 to 2 so that two times already count.',
        m_ar_kind: 'Turn it on to see that kind of activity just once, with a counter. Off, it shows one by one.', m_ar_kind_e: 'You turn on “You changed your photo” and see “5 times” on a single line.',
        m_ar_reset: 'Puts everything back as it came: counts from 2 times and only your account, the app and notices are put together.', m_ar_reset_e: 'If you got confused and want to start over.',
        m_ar_retry: 'Loads this screen again.', m_ar_retry_e: 'When it did not load because of a bad signal.',
        m_ar_open: 'Takes you to My profile, where you choose what is put on a single line.', m_ar_open_e: 'To stop seeing a kind of activity together.',
        m_pf_rec: 'Opens the screen where you choose which activity to see just once.', m_pf_rec_e: 'So your Activity does not fill up with the same thing.',
        act_tn_notes_item: 'Create or change notes, lists and plans', act_tn_cal_event: 'Create or change Calendar events', act_tn_chk_punch: 'Time clock: in, out and breaks', act_tn_tip_useful: 'Mark “It helped me” on a tip',
        act_tn_learn_seen: 'Videos you marked as watched', act_tn_biz_linked: 'Link your account with a business', act_tn_service_trial: 'Start the trial of a service', act_tn_service_contact: 'Leave your contact for a service',
        act_tn_service_contact_removed: 'Remove your contact from a service', act_tn_service_proof: 'Send the payment receipt of a service', act_tn_service_soon_notify: 'Ask to be told when a service opens', act_tn_service_soon_unnotify: 'Remove the alert for when a service opens', act_tn_support_sent: 'Send a request to support', act_tn_support_reply: 'Reply to support',
        act_tn_support_resolved: 'Mark a support request as solved', act_tn_support_reopened: 'Reopen a support request', act_tn_chk_team_invite: 'Invite someone to a Time clock group', act_tn_chk_team_removed: 'Remove someone from a Time clock group',
        act_tn_conn_thread: 'Conversations with a business', act_tn_conn_ack: 'Tap “Noted” on an announcement', act_tn_chk_team_group: 'Create or change a Time clock group',
    },
};

window.MiActRec = function MiActRec(H, o) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // st: null (sin pedir) | 'loading' | 'error' | 'ready'. d = lo que dijo el servidor { minCount, custom, kinds (lo que ella cambió), types: [{ kind, cat, n, dflt, on }], minMin, minMax }
    const fresh = () => ({ st: null, d: null, seq: 0, busy: false });
    let R = fresh();
    // El nombre corto de un tipo: el suyo si lo tiene (act_tn_*) o el título de la tarjeta SIN el dato que lleva («Cambiaste la meta «{name}»» → «Cambiaste la meta»)
    function kindName(kind, cat) {
        const own = `act_tn_${kind}`; if (T(own) !== own) return T(own);
        const key = `act_k_${kind}`; const raw = T(key);
        if (raw === key) return o.catText(cat);
        const out = raw.replace(/\s*[«“"]?\{\w+\}[»”"]?/g, '').replace(/\s+/g, ' ').replace(/[:,;\s]+$/, '').trim();
        return out || o.catText(cat);
    }
    const has = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
    const bad = (e) => !!(e && e.status === 403 && e.code === 'DEMO_LIMIT');
    function reset() { R = fresh(); }

    async function load() {
        const seq = ++R.seq; R.st = 'loading'; R.d = null;
        try {
            const out = await H.api('GET', '/activity/recurrence');
            if (seq !== R.seq) return;
            R.d = out; R.st = 'ready';
        } catch (e) {
            if (seq !== R.seq) return;
            if (H.fail(e, true)) return;
            R.st = 'error';
        }
        if (S.view === 'me-pf-rec') H.render();
    }
    // Se abre al entrar a la pantalla (siempre se vuelve a pedir: lo que ella hizo cambia)
    function enter() { load(); }

    // Pone lo que contestó el servidor al guardar (las elecciones y el mínimo) sin volver a contar todo
    function adopt(out) {
        if (!R.d) return;
        R.d.minCount = out.minCount; R.d.custom = out.custom; R.d.kinds = out.kinds || {};
        for (const t of R.d.types) t.on = has(R.d.kinds, t.kind) ? R.d.kinds[t.kind] === true : !!t.dflt;
    }
    async function save(body, msgKey) {
        if (!R.d || R.busy) return;
        R.busy = true; const prev = JSON.parse(JSON.stringify(R.d));
        try {
            const out = await H.api('PUT', '/activity/recurrence', body);
            adopt(out); H.toast(T(msgKey || 'ar_saved'));
        } catch (e) {
            R.d = prev;
            if (!H.fail(e, true)) H.toast(bad(e) ? H.errText(e) : T('ar_err'));
        }
        R.busy = false; H.render();
    }
    async function reload() {
        if (R.busy) return;
        R.busy = true;
        try { const out = await H.api('DELETE', '/activity/recurrence'); adopt(out); H.toast(T('ar_reset_done')); } catch (e) { if (!H.fail(e, true)) H.toast(bad(e) ? H.errText(e) : T('ar_err')); }
        R.busy = false; H.render();
    }

    const nText = (n) => (n === 0 ? T('ar_n0') : n === 1 ? T('ar_n1') : T('ar_n', { n }));
    function typeRow(t) {
        const id = `mi-ar-${esc(t.kind)}`;
        return `<label class="mi-switch mi-ar-row" for="${id}"><span><strong>${esc(kindName(t.kind, t.cat))}</strong><br><span class="mi-muted">${esc(nText(t.n))} · ${esc(T('ar_once'))}</span></span><input id="${id}" type="checkbox" data-act="act-rec-kind" data-kind="${esc(t.kind)}" ${t.on ? 'checked' : ''} ${R.busy ? 'disabled' : ''}></label>`;
    }
    function body() {
        if (R.st === 'error') return `<p class="mi-err" role="alert">${esc(T('ar_load_err'))}</p><button type="button" class="mi-btn block" data-act="act-rec-retry">${esc(T('ar_retry'))}</button>`;
        if (R.st !== 'ready' || !R.d) return `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        const d = R.d; const lo = d.minMin || 2; const hi = d.minMax || 10;
        const stepper = `<section class="mi-card mi-ar-min"><h2>${esc(T('ar_min_h'))}</h2>
            <div class="mi-ar-step" role="group" aria-label="${esc(T('ar_min_h'))}"><button type="button" class="mi-ar-btn" data-act="act-rec-dec" aria-label="${esc(T('ar_min_dec'))}" ${d.minCount <= lo || R.busy ? 'disabled' : ''}>−</button><output class="mi-ar-val" aria-live="polite">${esc(T('ar_min_val', { n: d.minCount }))}</output><button type="button" class="mi-ar-btn" data-act="act-rec-inc" aria-label="${esc(T('ar_min_inc'))}" ${d.minCount >= hi || R.busy ? 'disabled' : ''}>+</button></div>
            <p class="mi-muted" style="margin:0">${esc(T('ar_min_hint'))}</p></section>`;
        // Los tipos, por categoría (en el orden de Actividad), cada categoría con su ícono y su nombre
        const order = []; const by = {};
        for (const t of d.types || []) { if (!by[t.cat]) { by[t.cat] = []; order.push(t.cat); } by[t.cat].push(t); }
        const groups = order.map((cat) => `<section class="mi-card mi-ar-cat"><h2><i aria-hidden="true">${o.icon(cat)}</i>${esc(o.catText(cat))}</h2>${by[cat].map(typeRow).join('')}</section>`).join('');
        const types = order.length ? `<h2 class="mi-ar-h">${esc(T('ar_types_h'))}</h2><p class="mi-muted mi-ar-p">${esc(T('ar_types_hint'))}</p>${groups}` : `<p class="mi-empty">${esc(T('ar_none'))}</p>`;
        return `${stepper}${types}<p class="mi-note mi-ar-money">${esc(T('ar_money'))}</p><button type="button" class="mi-btn ghost block" data-act="act-rec-reset" ${d.custom && !R.busy ? '' : 'disabled'}>${esc(T('ar_reset'))}</button>`;
    }
    function view() {
        return H.meScreen(`<section class="mi-card mi-ar-intro"><h2><i aria-hidden="true">${o.icon('repeat')}</i>${esc(T('ar_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('ar_sub'))}</p><p class="mi-muted" style="margin:0">${esc(T('ar_example'))}</p></section>${body()}`, 'pf-back');
    }

    function click(act) {
        switch (act) {
            case 'act-rec-kind': return true; // el interruptor se guarda en el evento «change»
            case 'act-rec-inc': if (R.d && R.d.minCount < (R.d.minMax || 10)) save({ minCount: R.d.minCount + 1 }); return true;
            case 'act-rec-dec': if (R.d && R.d.minCount > (R.d.minMin || 2)) save({ minCount: R.d.minCount - 1 }); return true;
            case 'act-rec-reset': reload(); return true;
            case 'act-rec-retry': load(); H.render(); return true;
            default: return false;
        }
    }
    function change(event) {
        const t = event.target;
        if (t && t.dataset && t.dataset.act === 'act-rec-kind' && /^[a-z][a-z0-9_]{0,40}$/.test(t.dataset.kind || '')) {
            const on = !!t.checked; const row = R.d && R.d.types.find((x) => x.kind === t.dataset.kind);
            if (row) row.on = on; // se ve al instante; el servidor decide
            save({ kinds: { [t.dataset.kind]: on } });
            return true;
        }
        return false;
    }
    return { view, enter, reset, click, change };
};
})();
