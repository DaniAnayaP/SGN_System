// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · QUÉ ES URGENTE PARA MÍ (Daniel, 2026-12-22: «poder filtrar por urgente / importante / no importante» y, en la maqueta del Inicio, «la regla va en Mi perfil»), dentro de /mi (App 2, «Umbral»).
// Cuenta › Mi perfil › «Qué es urgente para mí»: SOLO tres reglas, cada una con opciones cortas (nada de números sueltos):
//   1) «Un pago o factura es urgente…»  el día que vence · 1 día antes · 3 días antes
//   2) «Una cita o evento con hora es urgente…»  1 hora antes · 3 horas antes · todo el día
//   3) «Mis fechas especiales son…»  importantes · no importantes
// Lo recomendado (lo de siempre) es: el día que vence · 3 horas antes · importantes. Las fechas festivas NO se ajustan (siempre No importantes) y el «⋮» de cada renglón del Inicio siempre manda sobre estas reglas.
//   · Cada cambio se guarda al instante (PUT /api/public/mi/priority/rules) y el Inicio se acomoda con la regla nueva. «Restablecer a lo recomendado» vuelve a lo de siempre. Solo ella la ve y la cambia.
//   · Las reglas que valen las usa public/mi-prio.js (MiPrio.setRules); este archivo solo es la pantalla. NO hace nada al cargarse: define `window.MiPrioRules`; mi-app.js lo arma y lo enseña como pantalla de Mi perfil
//     (sin este archivo, Mi perfil sale sin esa parte y el Inicio sigue con las reglas de siempre).
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse (aquí solo se pintan las opciones de una lista cerrada). Sin estilos ni scripts en línea.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const SVG = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    warn: SVG('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>'),
    bill: SVG('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    clock: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    gift: SVG('<rect x="3.5" y="9" width="17" height="11" rx="2"/><path d="M3.5 13h17M12 9v11"/><path d="M12 9c-1.2-3.2-5-3.4-5-1.1 0 1.6 2.6 1.1 5 1.1zM12 9c1.2-3.2 5-3.4 5-1.1 0 1.6-2.6 1.1-5 1.1z"/>'),
    check: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
};
// Las tres reglas, en el orden de la pantalla: cada opción es [valor, texto]. Los valores son los mismos de la lista cerrada del servidor (endPriorityDb.js) y de MiPrio.OPTIONS
const RULES = [
    { id: 'payDays', head: 'pr_pay_h', icon: 'bill', opts: [[0, 'pr_pay_0'], [1, 'pr_pay_1'], [3, 'pr_pay_3']] },
    { id: 'eventMinutes', head: 'pr_ev_h', icon: 'clock', opts: [[60, 'pr_ev_60'], [180, 'pr_ev_180'], [1440, 'pr_ev_day']] },
    { id: 'ownLevel', head: 'pr_own_h', icon: 'gift', opts: [['important', 'pr_own_important'], ['low', 'pr_own_low']] },
];

const TXT = {
    es: {
        pr_title: 'Qué es urgente para mí', pr_sub: 'Estas reglas deciden qué sale como {urgent} en tu Inicio. En cualquier renglón, el ⋮ manda sobre ellas.',
        pr_pay_h: 'Un pago o factura es urgente…', pr_pay_0: 'El día que vence', pr_pay_1: '1 día antes', pr_pay_3: '3 días antes',
        pr_ev_h: 'Una cita o evento con hora es urgente…', pr_ev_60: '1 hora antes', pr_ev_180: '3 horas antes', pr_ev_day: 'Todo el día',
        pr_own_h: 'Mis fechas especiales son…', pr_own_important: 'Importantes', pr_own_low: 'No importantes',
        pr_dflt: 'Recomendado', pr_note: 'Aquí cambias la regla para todo; con el ⋮ la cambias solo para un renglón.', pr_fest: 'Las fechas festivas no se cambian aquí: siempre son No importantes.',
        pr_reset: 'Restablecer a lo recomendado', pr_reset_done: 'Listo, volvió a lo recomendado.', pr_saved: 'Guardado', pr_err: 'No pudimos guardar el cambio. Intenta de nuevo.', pr_load_err: 'No pudimos cargar esta pantalla.', pr_retry: 'Reintentar',
        pf_prio: 'Qué es urgente para mí', pf_prio_sum: 'Tú decides qué se ve como urgente en tu Inicio', pf_use_prio: 'Inicio',
        m_pr_set: 'Elige esta opción para esa regla. Tu Inicio se acomoda con ella al instante.', m_pr_set_e: 'Eliges «3 días antes» y una factura que vence en 3 días ya sale como Urgente.',
        m_pr_reset: 'Vuelve las tres reglas a lo recomendado: el día que vence, 3 horas antes e importantes.', m_pr_reset_e: 'Si te confundiste y quieres empezar de nuevo.',
        m_pr_retry: 'Vuelve a cargar esta pantalla.', m_pr_retry_e: 'Cuando no cargó por mala señal.',
        m_pf_prio: 'Abre la pantalla donde eliges qué cuenta como urgente en tu Inicio.', m_pf_prio_e: 'Para que tus pagos o tus citas avisen más temprano.',
    },
    en: {
        pr_title: 'What is urgent for me', pr_sub: 'These rules decide what shows as {urgent} on your Home. On any line, the ⋮ wins over them.',
        pr_pay_h: 'A payment or invoice is urgent…', pr_pay_0: 'The day it is due', pr_pay_1: '1 day before', pr_pay_3: '3 days before',
        pr_ev_h: 'An appointment or event with a time is urgent…', pr_ev_60: '1 hour before', pr_ev_180: '3 hours before', pr_ev_day: 'All day',
        pr_own_h: 'My special dates are…', pr_own_important: 'Important', pr_own_low: 'Not important',
        pr_dflt: 'Recommended', pr_note: 'Here you change the rule for everything; with the ⋮ you change it for just one line.', pr_fest: 'Holidays cannot be changed here: they are always Not important.',
        pr_reset: 'Reset to recommended', pr_reset_done: 'Done, it is back to the recommended rules.', pr_saved: 'Saved', pr_err: 'We could not save the change. Please try again.', pr_load_err: 'We could not load this screen.', pr_retry: 'Try again',
        pf_prio: 'What is urgent for me', pf_prio_sum: 'You decide what shows as urgent on your Home', pf_use_prio: 'Home',
        m_pr_set: 'Pick this option for that rule. Your Home sorts itself with it right away.', m_pr_set_e: 'You pick “3 days before” and an invoice due in 3 days already shows as Urgent.',
        m_pr_reset: 'Puts the three rules back to recommended: the day it is due, 3 hours before and important.', m_pr_reset_e: 'If you got confused and want to start over.',
        m_pr_retry: 'Loads this screen again.', m_pr_retry_e: 'When it did not load because of a bad signal.',
        m_pf_prio: 'Opens the screen where you choose what counts as urgent on your Home.', m_pf_prio_e: 'So your payments or appointments warn you earlier.',
    },
};

window.MiPrioRules = function MiPrioRules(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // st: null (sin pedir) | 'loading' | 'error' | 'ready'. d = lo que dijo el servidor { rules, custom, defaults, options }
    const fresh = () => ({ st: null, d: null, seq: 0, busy: false });
    let R = fresh();
    const bad = (e) => !!(e && e.status === 403 && e.code === 'DEMO_LIMIT');
    function reset() { R = fresh(); }
    // Las reglas que valen ya están en el Inicio al instante: se las damos a mi-prio.js en cuanto cambian
    const share = (out) => { if (window.MiPrio && out && out.rules) window.MiPrio.setRules(out.rules); };

    async function load() {
        const seq = ++R.seq; R.st = 'loading'; R.d = null;
        try {
            const out = await H.api('GET', '/priority/rules');
            if (seq !== R.seq) return;
            R.d = out; R.st = 'ready'; share(out);
        } catch (e) {
            if (seq !== R.seq) return;
            if (H.fail(e, true)) return;
            R.st = 'error';
        }
        if (S.view === 'me-pf-prio') H.render();
    }
    // Se abre al entrar a la pantalla (siempre se vuelve a pedir: pudo cambiarlas desde otro aparato)
    function enter() { load(); }

    async function save(rule, value) {
        if (!R.d || R.busy) return;
        R.busy = true; const prev = JSON.parse(JSON.stringify(R.d));
        R.d.rules[rule] = value; H.render(); // se ve al instante; el servidor decide
        try {
            const out = await H.api('PUT', '/priority/rules', { [rule]: value });
            R.d = out; share(out); H.toast(T('pr_saved'));
        } catch (e) {
            R.d = prev;
            if (!H.fail(e, true)) H.toast(bad(e) ? H.errText(e) : T('pr_err'));
        }
        R.busy = false; H.render();
    }
    async function restore() {
        if (!R.d || R.busy) return;
        R.busy = true;
        try { const out = await H.api('DELETE', '/priority/rules'); R.d = out; share(out); H.toast(T('pr_reset_done')); } catch (e) { if (!H.fail(e, true)) H.toast(bad(e) ? H.errText(e) : T('pr_err')); }
        R.busy = false; H.render();
    }

    function optionBtn(rule, val, textKey) {
        const on = R.d.rules[rule.id] === val; const dflt = R.d.defaults && R.d.defaults[rule.id] === val;
        return `<button type="button" role="radio" aria-checked="${on ? 'true' : 'false'}" class="mi-pr-opt${on ? ' on' : ''}" data-act="prr-set" data-rule="${esc(rule.id)}" data-val="${esc(String(val))}" ${R.busy ? 'disabled' : ''}><i class="mi-pr-dot" aria-hidden="true">${on ? IC.check : ''}</i><span class="mi-pr-txt">${esc(T(textKey))}</span>${dflt ? `<small class="mi-pr-flag">${esc(T('pr_dflt'))}</small>` : ''}</button>`;
    }
    function ruleCard(rule) {
        const hid = `mi-pr-h-${rule.id}`;
        return `<section class="mi-card mi-pr-rule" role="radiogroup" aria-labelledby="${hid}"><h2 id="${hid}"><i aria-hidden="true">${IC[rule.icon]}</i>${esc(T(rule.head))}</h2><div class="mi-pr-opts">${rule.opts.map(([v, k]) => optionBtn(rule, v, k)).join('')}</div></section>`;
    }
    function body() {
        if (R.st === 'error') return `<p class="mi-err" role="alert">${esc(T('pr_load_err'))}</p><button type="button" class="mi-btn block" data-act="prr-retry">${esc(T('pr_retry'))}</button>`;
        if (R.st !== 'ready' || !R.d) return `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        return `${RULES.map(ruleCard).join('')}<p class="mi-note mi-pr-p">${esc(T('pr_note'))}</p><p class="mi-note mi-pr-p">${esc(T('pr_fest'))}</p><button type="button" class="mi-btn ghost block" data-act="prr-reset" aria-disabled="${R.d.custom && !R.busy ? 'false' : 'true'}">${esc(T('pr_reset'))}</button>`; // sin «disabled»: así el Modo ayuda también puede explicarlo cuando no hay nada que restablecer
    }
    function view() {
        const P = window.MiPrio;
        const tag = `<b class="mi-pr-tag"><i aria-hidden="true">${(P && P.ICON && P.ICON.urgent) || IC.warn}</i>${esc(P ? T('hp_lv_urgent') : 'Urgente')}</b>`;
        const sub = esc(T('pr_sub')).replace('{urgent}', tag); // el texto lo escribimos nosotros (no viene del servidor); la etiqueta lleva ícono + palabra, nunca solo color
        return H.meScreen(`<section class="mi-card mi-pr-intro"><h2><i aria-hidden="true">${IC.warn}</i>${esc(T('pr_title'))}</h2><p class="mi-muted" style="margin:0">${sub}</p></section>${body()}`, 'pf-back');
    }

    function click(act, el) {
        switch (act) {
            case 'prr-set': {
                const rule = RULES.find((x) => x.id === (el && el.dataset && el.dataset.rule));
                if (!rule || !R.d) return true;
                const opts = (R.d.options && R.d.options[rule.id]) || [];
                const value = opts.find((o) => String(o) === el.dataset.val);
                if (value !== undefined && R.d.rules[rule.id] !== value) save(rule.id, value);
                return true;
            }
            case 'prr-reset': if (R.d && R.d.custom) restore(); return true; // sin cambios hechos no hay nada que restablecer
            case 'prr-retry': load(); H.render(); return true;
            default: return false;
        }
    }
    return { view, enter, reset, click };
};
})();
