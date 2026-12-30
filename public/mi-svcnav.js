// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · BARRA DE ABAJO DENTRO DE CADA SERVICIO (Daniel, 2026-12-18: «Si su propia opción y el botón de Umbral»), dentro de la página /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiSvcNav, y mi-app.js lo arma con lo que necesita. Es la misma idea que ya tenía Notas:
//   · Ya DENTRO de Finanzas, Facturas, Espacios, Aprender u Oportunidades (Inversiones, Préstamos y Adelanto, cada uno aparte), la barra de abajo deja de ser Inicio · Servicios · … y enseña las opciones PROPIAS del servicio;
//     a la izquierda va «Umbral», que regresa al menú inicial (Inicio).
//   · Los botones reusan las acciones que cada servicio ya tenía (fin-sec, inv-alerts, sp-sub, adv-section, ln-section…): aquí no hay lógica de los servicios, solo la barra.
//   · Notas trae su propia barra (nt.nav()) y no pasa por aquí. Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        svn_umbral: 'Umbral', svn_umbral_aria: 'Volver a Umbral, el menú inicial', svn_fin_ana: 'Análisis', svn_fin_add: 'Anotar', svn_fin_buy: 'Compras', svn_fin_mov: 'Movimientos',
        h_s_svn_t: 'Volver a Umbral', h_s_svn_w: 'Este botón te regresa al menú inicial de la app, donde están todos tus servicios. Los demás botones de abajo son las secciones de este servicio.', h_s_svn_e: 'Terminas de revisar tus cosas y vuelves a Inicio.',
        svn_fin: 'Finanzas', svn_inv: 'Facturas', svn_inv_alerts: 'Avisos', svn_inv_ents: 'Negocios', svn_inv_rules: 'Reglas', svn_sp_list: 'Espacios', svn_learn: 'Aprender',
        svn_sp_exp: 'Gastos', svn_sp_buy: 'Comprar', svn_sp_pot: 'Cuenta', svn_sp_sum: 'Análisis', svn_sp_bal: 'Saldos', svn_sp_goals: 'Metas', svn_sp_people: 'Personas', svn_sp_log: 'Historial',
        m_svcnav_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_svcnav_umbral_e: 'Sales del servicio y regresas a Inicio.',
        m_inv_main: 'Vuelve a la lista de tus facturas.', m_inv_main_e: 'Para ver tus gastos y su estado.',
        m_inv_ents: 'Te lleva a Mi perfil, a «Mis RFC»: ahí das de alta o editas los demás RFC con los que pides factura (una empresa, un familiar…). El tuyo está en «Mi RFC».', m_inv_ents_e: 'Se llenan una sola vez; al terminar regresas aquí.',
        m_sp_sub: 'Cambia de sección del espacio: Gastos, Por comprar, Cuenta compartida, Saldos, Metas, Análisis, Personas o Historial.', m_sp_sub_e: 'Para pasar de los gastos a quién le debe a quién.',
        m_sp_list: 'Vuelve a la lista de tus espacios compartidos.', m_sp_list_e: 'Para abrir otro espacio.',
        m_opp_section: 'Es la sección donde estás. Para ir a otro servicio, toca «Umbral».', m_opp_section_e: 'Para pasar de Inversiones a Préstamos, primero toca «Umbral».',
        m_learn_back: 'Vuelve a la lista de videos y guías.', m_learn_back_e: 'Para ver todos tus videos.',
    },
    en: {
        svn_umbral: 'Umbral', svn_umbral_aria: 'Back to Umbral, the main menu', svn_fin_ana: 'Analysis', svn_fin_add: 'Add', svn_fin_buy: 'To buy', svn_fin_mov: 'Entries',
        h_s_svn_t: 'Back to Umbral', h_s_svn_w: 'This button takes you back to the main menu of the app, where all your services are. The other buttons below are the sections of this service.', h_s_svn_e: 'You finish checking your things and go back to Home.',
        svn_fin: 'Finances', svn_inv: 'Invoices', svn_inv_alerts: 'Alerts', svn_inv_ents: 'Merchants', svn_inv_rules: 'Rules', svn_sp_list: 'Spaces', svn_learn: 'Learn',
        svn_sp_exp: 'Expenses', svn_sp_buy: 'To buy', svn_sp_pot: 'Account', svn_sp_sum: 'Analysis', svn_sp_bal: 'Balances', svn_sp_goals: 'Goals', svn_sp_people: 'People', svn_sp_log: 'History',
        m_svcnav_umbral: 'Goes back to Umbral, the main menu of the app.', m_svcnav_umbral_e: 'You leave the service and return to Home.',
        m_inv_main: 'Goes back to the list of your invoices.', m_inv_main_e: 'To see your expenses and their status.',
        m_inv_ents: 'Takes you to My profile, to “My RFCs”: there you add or edit the other RFCs you ask invoices with (a company, a relative…). Yours is in “My RFC”.', m_inv_ents_e: 'You fill them in once; when you finish you come back here.',
        m_sp_sub: 'Changes the section of the space: Expenses, To buy, Shared account, Balances, Goals, Analysis, People or History.', m_sp_sub_e: 'To go from the expenses to who owes whom.',
        m_sp_list: 'Goes back to the list of your shared spaces.', m_sp_list_e: 'To open another space.',
        m_opp_section: 'This is the section you are in. To go to another service, tap “Umbral”.', m_opp_section_e: 'To go from Investments to Loans, tap “Umbral” first.',
        m_learn_back: 'Goes back to the list of videos and guides.', m_learn_back_e: 'To see all your videos.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const IC = {
    umbral: svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>'),
    summary: svg('<path d="M5 20V11"/><path d="M12 20V4"/><path d="M19 20v-7"/><path d="M3 20h18"/>'),
    list: svg('<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
    wallet: svg('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4"/><path d="M21 9h-5a2 2 0 0 0 0 4h5z"/>'),
    target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    plus: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    bag: svg('<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
    receipt: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    bell: svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    building: svg('<path d="M4 21V5l8-2v18"/><path d="M12 9h8v12"/><path d="M8 8h.01M8 12h.01M8 16h.01M16 13h.01M16 17h.01"/>'),
    sliders: svg('<path d="M4 6h8M16 6h4"/><circle cx="14" cy="6" r="2"/><path d="M4 12h2M10 12h10"/><circle cx="8" cy="12" r="2"/><path d="M4 18h10M18 18h2"/><circle cx="16" cy="18" r="2"/>'),
    scale: svg('<path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0z"/><path d="M19 7l-3 7a3 3 0 0 0 6 0z"/>'),
    people: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 5 5"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    home: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>'),
    play: svg('<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>'),
    trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    coin: svg('<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.4-2.5-1.2M12 6.5V8m0 8v1.5"/>'),
    hand: svg('<path d="M3 13l4-3 4 1 3-2 3 2 4-1v5l-4 3-3-1-2 1-4-1-5 2z"/>'),
};

window.MiSvcNav = function MiSvcNav(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const m = () => H.mods();

    // De qué servicio es la pantalla que se está viendo ('' = ninguno: ahí manda la barra de siempre)
    function which() {
        if (S.view === 'fin') return 'fin';
        if (S.view === 'inv') return 'inv';
        if (S.view === 'space') return 'space';
        if (!S.view && S.tab === 'opp') return 'opp';
        if (!S.view && S.tab === 'learn') return 'learn';
        return '';
    }

    // Cada opción: { act, data (atributos data-), label, icon, current, badge }. Siempre se usan las acciones que el servicio ya trae.
    function itemsFor(svc) {
        const x = m();
        if (svc === 'fin') {
            // Análisis · Anotar · Compras («Por comprar», 2026-12-26) · Movimientos (Daniel, 2026-12-25): lo que se llena una sola vez vive en Mi perfil, desde el botón de arriba
            const st = x.fin.navState();
            const sec = (id, key, icon) => ({ act: 'fin-sec', data: { value: id }, label: T(key), icon, current: (st.tab || st.sec) === id });
            if (!st.ready) return { name: T('svn_fin'), items: [{ ...sec('ana', 'svn_fin_ana', IC.summary), current: true }] };
            const items = [sec('ana', 'svn_fin_ana', IC.summary), sec('add', 'svn_fin_add', IC.plus), sec('buy', 'svn_fin_buy', IC.bag), sec('mov', 'svn_fin_mov', IC.list)];
            if (st.locked) items.forEach((i) => { if (i.data.value !== 'add') i.locked = true; }); // sin la proyección completa (mi-fin.js): se ve, con candado
            return { name: T('svn_fin'), items: x.buy ? items : items.filter((i) => i.data.value !== 'buy') };
        }
        if (svc === 'inv') {
            const st = x.inv.navState();
            const items = [{ act: 'inv-main', data: {}, label: T('svn_inv'), icon: IC.receipt, current: !st.biz && (st.page === 'main' || st.page === 'detail' || st.page === 'add') }];
            if (st.hasEntities) items.push({ act: 'inv-alerts', data: {}, label: T('svn_inv_alerts'), icon: IC.bell, current: st.page === 'alerts', badge: st.unseen });
            // «Negocios» (2026-12-22): ya no manda a Mi perfil; abre la lista de lugares de compra DENTRO de Facturas (las razones sociales siguen en el botón de la pantalla principal y en Cuenta › Mi perfil)
            items.push({ act: 'inv-biz', data: {}, label: T('svn_inv_ents'), icon: IC.building, current: !!st.biz });
            if (st.hasEntities) items.push({ act: 'inv-rules', data: {}, label: T('svn_inv_rules'), icon: IC.sliders, current: st.page === 'rules' });
            return { name: T('svn_inv'), items };
        }
        if (svc === 'space') {
            const st = x.sp.navState();
            if (st.page !== 'detail') return { name: T('svn_sp_list'), items: [{ act: 'sp-list', data: {}, label: T('svn_sp_list'), icon: IC.home, current: true }] };
            const sec = (id, icon) => ({ act: 'sp-sub', data: { value: id }, label: T(`svn_sp_${id}`), icon, current: st.sub === id });
            return { name: T('svn_sp_list'), items: [sec('exp', IC.receipt), sec('buy', IC.bag), sec('pot', IC.wallet), sec('bal', IC.scale), sec('sum', IC.summary)] };
        }
        if (svc === 'learn') return { name: T('svn_learn'), items: [{ act: 'learn-back', data: {}, label: T('svn_learn'), icon: IC.play, current: true }] };
        if (svc === 'opp') {
            // Cada servicio de Oportunidades es su propia pantalla (Daniel, 2026-12-19): la barra lleva solo lo suyo; para ir a otro se pasa por «Umbral»
            const loanOn = x.ln && x.ln.active(); const advOn = !loanOn && x.adv && x.adv.active();
            if (loanOn) return { name: T('svcLoanTitle'), items: [{ act: 'ln-section', data: { id: 'loan' }, label: T('l_tab'), icon: IC.hand, current: true }] };
            if (advOn) return { name: T('a_tab'), items: [{ act: 'adv-section', data: { id: 'adv' }, label: T('a_tab'), icon: IC.coin, current: true }] };
            return { name: T('svcInvTitle'), items: [{ act: 'adv-section', data: { id: 'invest' }, label: T('o_invest'), icon: IC.trend, current: true }] };
        }
        return { name: '', items: [] };
    }

    // El apartado arriba (Daniel, 2026-12-29: «en la pestaña que esté, sea arriba»): en Finanzas la barra de arriba dice la opción marcada abajo
    // y el nombre del servicio pasa a debajo del menú (en iPhone ocupa el hueco del indicador de inicio, la barra no crece).
    function section() {
        if (which() !== 'fin') return null;
        const st = m().fin.navState();
        if (!st.ready || !st.main) return null;
        const cur = itemsFor('fin').items.find((it) => it.current);
        return cur ? { title: cur.label, name: T('f_title') } : null;
    }

    // ---- «El apartado, arriba» en TODOS los servicios (Daniel, 2026-12-29) ----
    // Cada barra de servicio ya dice su nombre (aria-label) y marca la sección (aria-current): de ahí sale, sin tocar la lógica de ningún servicio. Finanzas lo hace por su cuenta (section()).
    // Arriba queda la sección; debajo del menú, el servicio; y «Reporte» sube junto a la campana. Si la sección se llama igual que el servicio no se repite (el renglón se reserva sin verse).
    const art = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
    const NAV_ART = { // los mismos dibujos de Actividad
        'cl-nav': art('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
        'chk-nav': art('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.2l2.6 1.6M9.5 3h5"/>'),
        'nt-nav': art('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
        'tr-nav': art('<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4.5c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8V11"/><path d="M21 9v5"/>'),
        'tp-nav': art('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
        'fr-nav': art('<path d="M7 7h4v4H9c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5zm7 0h4v4h-2c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5z"/>'),
        'mk-nav': art('<path d="M5 9h14l-1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>'),
        'cn-nav': art('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'),
        'lb-nav': '', // Mi biblioteca y Análisis comparten barra: se usa el dibujo de la pestaña en la que se está
    };
    const SVN_ART = { inv: IC.receipt, space: IC.people, learn: IC.play, opp: '' }; // Inversiones, Préstamos y Adelanto: el dibujo de su pestaña
    const same = (a, b) => { const n = (v) => String(v).trim().toLocaleLowerCase().replace(/^(mis|mi|my) /, ''); return n(a) === n(b); };
    const labelOf = (tab) => { const spans = [...tab.children].filter((c) => c.tagName === 'SPAN' && !c.className); return spans.length ? spans[spans.length - 1].textContent.trim() : ''; };
    let watch = null;
    // Acostado o en tableta, el nombre del servicio sube junto al título (mi-wide.css lo enseña solo ahí)
    function topName(root) {
        const under = root.querySelector(':scope > .mi-nav > .svn-name:not(.svn-blank) > span');
        const head = root.querySelector('.mi-shell > .mi-top > .mi-brand');
        if (!head) return;
        const old = head.querySelector(':scope > .mi-top-svc'); const text = under ? under.textContent : '';
        if (!text) { if (old) old.remove(); return; }
        if (old) { if (old.textContent !== text) old.textContent = text; return; }
        const small = document.createElement('small'); small.className = 'mi-top-svc'; small.textContent = text; head.appendChild(small);
    }
    function dress(root) { if (!root) return; dressSvc(root); topName(root); }
    function dressSvc(root) {
        if (!watch) { watch = new MutationObserver(() => dress(root)); watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] }); } // por si un servicio repinta solo un trozo
        const nav = root.querySelector(':scope > .mi-nav'); if (!nav || which() === 'fin') return;
        const key = Object.keys(NAV_ART).find((k) => nav.classList.contains(k));
        if (!key && !nav.classList.contains('svn-nav')) return; // la barra de siempre (Inicio, Servicios…)
        const main = root.querySelector('.mi-shell > .mi-main'); const brand = root.querySelector('.mi-shell > .mi-top > .mi-brand');
        const title = brand ? brand.querySelector('strong') : null;
        if (!main || !title || main.querySelector('.rep')) return; // con la hoja del «Reporte» abierta, arriba sigue el servicio
        const tab = nav.querySelector('.mi-tab[aria-current="page"]');
        const name = nav.getAttribute('aria-label') || ''; const sec = tab ? labelOf(tab) : '';
        if (!name || !sec) return;
        if (!title.dataset.svc) title.dataset.svc = title.textContent;
        const repeated = same(sec, name);
        const want = repeated ? title.dataset.svc : sec;
        if (title.textContent !== want) title.textContent = want;
        let chip = nav.querySelector(':scope > .svn-name');
        if (!chip) {
            const own = key ? NAV_ART[key] : SVN_ART[which()];
            const fromTab = tab.querySelector('svg');
            chip = document.createElement('span'); chip.className = 'svn-name';
            chip.innerHTML = `${own || (fromTab ? fromTab.outerHTML : '')}<span>${esc(name)}</span>`;
            nav.classList.add('svn-named'); nav.appendChild(chip);
        }
        chip.classList.toggle('svn-blank', repeated);
        const rep = main.querySelector('.rep-open');
        if (rep) {
            let tools = root.querySelector('.mi-shell > .mi-top > .mi-top-tools');
            if (!tools) { tools = document.createElement('div'); tools.className = 'mi-top-tools'; brand.after(tools); }
            tools.querySelectorAll('.rep-open').forEach((b) => b.remove());
            const bar = rep.parentElement; const text = rep.textContent.trim();
            rep.setAttribute('aria-label', text); rep.title = text; tools.appendChild(rep);
            if (bar && (bar.classList.contains('rep-bar') || bar.classList.contains('lb-repbar')) && !bar.children.length) bar.classList.add('mi-gone');
        }
        main.querySelectorAll('h1:not(.mi-sr)').forEach((h) => { if (same(h.textContent, want)) h.classList.add('mi-sr'); });
    }

    const attrs = (d) => Object.keys(d || {}).map((k) => ` data-${k}="${esc(d[k])}"`).join('');
    function nav(sec) {
        const svc = which(); if (!svc) return '';
        const { name, items } = itemsFor(svc);
        const tabs = items.map((it) => `<button type="button" class="mi-tab${it.locked ? ' svn-shut' : ''}" data-act="${it.act}"${attrs(it.data)}${it.current ? ' aria-current="page"' : ''}${it.haspopup ? ' aria-haspopup="dialog"' : ''}${it.badge ? ` aria-label="${esc(`${it.label} (${it.badge})`)}"` : it.locked ? ` aria-label="${esc(`${it.label} (${T('fpj_lock_aria')})`)}"` : ''}><span class="mi-ti">${it.icon}${it.locked ? `<em class="svn-lock" aria-hidden="true">${IC.lock}</em>` : ''}${it.badge ? `<em class="mi-tab-bd" aria-hidden="true">${it.badge > 9 ? '9+' : it.badge}</em>` : ''}</span><span>${esc(it.label)}</span></button>`).join('');
        const total = items.length + 1;
        const named = sec ? `<span class="svn-name">${IC.wallet}<span>${esc(sec.name)}</span></span>` : '';
        return `<nav class="mi-nav svn-nav${sec ? ' svn-named' : ''}" aria-label="${esc(name)}"><div class="mi-nav-in${total >= 5 ? ' svn-many' : ''}"><button type="button" class="mi-tab mi-umb svn-umbral" data-act="svcnav-umbral" aria-label="${esc(T('svn_umbral_aria'))}"><span class="mi-umb-c">${IC.umbral}</span><span>${esc(T('svn_umbral'))}</span></button>${tabs}</div>${named}</nav>`;
    }

    function click(act) { if (act === 'svcnav-umbral') { S.modal = null; H.goUmbral(); } }

    return { which, section, nav, click, dress };
};
})();
