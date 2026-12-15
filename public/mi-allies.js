// «Mi cartera» (App 2) · ALIADOS (Daniel, 2026-12-15): «una opción de Aliados, donde se vea qué clientes de SGN ofrecen el servicio y la persona lo pueda adquirir, así como Servicios».
//   · Es una pestaña de la barra de abajo (Inicio · Servicios · Aliados · Actividad · Cuenta). Lista a los negocios de SGN que prendieron «Aparecer en Mi cartera» (Web › Código QR) y que tienen servicios activos,
//     con lo MISMO que ya ve cualquiera que abre su página: nombre del servicio, duración y precio (si el negocio no puso precio, no se dice nada de precio).
//   · «Pedir» un servicio: una hoja explica qué pasa (el negocio recibe su nombre y su celular, se agrega a sus servicios y escoge día y hora en la agenda del negocio, que la confirma). Al continuar se liga el negocio con el
//     vínculo de siempre (POST /links: sin PIN si el negocio todavía no tiene ese celular) y se abre la agenda del negocio con el servicio ya escogido. Si el negocio ya tenía ese celular, la hoja manda a «Servicios › Agregar un negocio» con el código puesto (ahí se pide el PIN que usaba).
//   · Aquí no se cobra ni se guardan tarjetas, y lo que ofrece cada negocio lo decide cada negocio. Este archivo no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, la pestaña no sale).
(function () {
const TXT = {
    es: {
        navAllies: 'Aliados',
        al_ov: 'Aliados', al_h: 'Negocios que ofrecen sus servicios', al_p: 'Son negocios que usan SGN. Elige uno, mira lo que ofrece y pídelo.', al_nc: 'Aquí no se paga ni se guardan tarjetas.',
        al_region: 'Aliados: negocios que ofrecen sus servicios', al_search: 'Buscar un negocio o un servicio', al_giro: 'Tipo de negocio', al_all: 'Todos',
        al_mine: 'Ya eres cliente', al_ask: 'Pedir', al_ask_for: 'Pedir {svc} a {biz}', al_more: 'Ver los {n} servicios', al_less: 'Ver menos',
        al_min: '{n} min', al_hour: '{n} h', al_hour_min: '{h} h {m} min',
        al_loading: 'Cargando…', al_err: 'No pudimos cargar los aliados. Revisa tu internet e intenta de nuevo.', al_retry: 'Intentar de nuevo',
        al_empty: 'Todavía no hay aliados disponibles.', al_empty_p: 'Cuando un negocio de SGN ofrezca sus servicios, lo verás aquí.', al_none: 'Ningún aliado coincide con tu búsqueda.',
        al_sh_t: 'Pedir {svc}', al_sh_new: '{biz} recibirá tu nombre y tu celular para atenderte, y se agregará a tus servicios. Después eliges el día y la hora en su agenda y el negocio la confirma.',
        al_sh_old: 'Abriremos la agenda de {biz} con este servicio ya escogido. Tú eliges el día y la hora y el negocio la confirma.',
        al_sh_go: 'Continuar', al_sh_busy: 'Un momento…', al_sh_cancel: 'Cancelar', al_sh_pin: 'Agregarlo con mi PIN',
        al_e_link: 'No pudimos agregar este negocio. Si ya eras cliente suyo, agrégalo desde «Servicios» con el PIN que usabas allí.', al_e_gone: 'Este negocio ya no está disponible.',
    },
    en: {
        navAllies: 'Allies',
        al_ov: 'Allies', al_h: 'Businesses that offer their services', al_p: 'These are businesses that use SGN. Pick one, see what it offers and ask for it.', al_nc: 'Nothing is paid here and no cards are stored.',
        al_region: 'Allies: businesses that offer their services', al_search: 'Search a business or a service', al_giro: 'Type of business', al_all: 'All',
        al_mine: 'You are a customer', al_ask: 'Ask for it', al_ask_for: 'Ask {biz} for {svc}', al_more: 'See all {n} services', al_less: 'See less',
        al_min: '{n} min', al_hour: '{n} h', al_hour_min: '{h} h {m} min',
        al_loading: 'Loading…', al_err: 'We could not load the allies. Check your internet and try again.', al_retry: 'Try again',
        al_empty: 'There are no allies available yet.', al_empty_p: 'When an SGN business offers its services, you will see it here.', al_none: 'No ally matches your search.',
        al_sh_t: 'Ask for {svc}', al_sh_new: '{biz} will receive your name and your phone number to serve you, and it will be added to your services. Then you pick the day and time in its schedule and the business confirms it.',
        al_sh_old: 'We will open the schedule of {biz} with this service already chosen. You pick the day and time and the business confirms it.',
        al_sh_go: 'Continue', al_sh_busy: 'One moment…', al_sh_cancel: 'Cancel', al_sh_pin: 'Add it with my PIN',
        al_e_link: 'We could not add this business. If you were already its customer, add it from “Services” with the PIN you used there.', al_e_gone: 'This business is no longer available.',
    },
};
const SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15 10"/></svg>';
window.MiAllies = function MiAllies(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const fresh = () => ({ data: null, loading: false, error: false, q: '', giro: 'all', open: {} });
    let A = fresh();
    const visible = () => !!(S.token && S.me && !S.me.mustChange);
    const shown = () => !!document.querySelector('.al-main'); // mi pantalla está en pantalla (así un dato que llega tarde no repinta otra)
    const reset = () => { A = fresh(); };

    // ---- formato ----
    const money = (price, currency) => { const n = Number(price) || 0; if (n <= 0) return ''; try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: currency || 'MXN', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n); } catch { return `$${n}`; } };
    const dur = (min) => { const n = Math.round(Number(min) || 0); if (n <= 0) return ''; if (n < 60) return T('al_min', { n }); return n % 60 ? T('al_hour_min', { h: Math.floor(n / 60), m: n % 60 }) : T('al_hour', { n: n / 60 }); };
    const meta = (s, currency) => [dur(s.durationMin), money(s.price, currency)].filter(Boolean).join(' · ');
    const giroText = (a) => (a.giroLabel && a.giroLabel[H.lang()]) || '';

    // ---- carga: cada vez que se abre la pestaña se vuelve a pedir (así «Ya eres cliente» y los servicios son los de hoy) ----
    async function load() {
        if (A.loading) return;
        A.loading = true; A.error = false;
        try { A.data = (await H.api('GET', '/allies')).allies || []; } catch (e) { if (!H.fail(e, true)) A.error = true; }
        A.loading = false;
        if (shown()) H.render();
    }
    const enter = () => { load(); };

    // ---- la lista ----
    const matches = (a) => {
        if (A.giro !== 'all' && a.giro !== A.giro) return false;
        const q = A.q.trim().toLowerCase(); if (!q) return true;
        return a.name.toLowerCase().includes(q) || a.services.some((s) => s.name.toLowerCase().includes(q));
    };
    function card(a, i) {
        const q = A.q.trim().toLowerCase();
        const open = !!A.open[i]; const many = a.services.length > 3;
        // con una búsqueda, los servicios que coinciden van primero; así se ve lo que se buscó aunque el negocio tenga muchos
        const svcs = q ? a.services.slice().sort((x, y) => Number(y.name.toLowerCase().includes(q)) - Number(x.name.toLowerCase().includes(q))) : a.services;
        const list = open || !many ? svcs : svcs.slice(0, 3);
        const row = (s) => `<li><div class="al-st"><b>${esc(s.name)}</b>${meta(s, a.currency) ? `<small>${esc(meta(s, a.currency))}</small>` : ''}</div><button type="button" class="mi-btn al-ask" data-act="al-ask" data-ally="${i}" data-svc="${s.id}" aria-label="${esc(T('al_ask_for', { svc: s.name, biz: a.name }))}">${esc(T('al_ask'))}</button></li>`;
        return `<article class="al-card"><div class="al-head">${H.svcLogo(a)}<div class="al-tn"><strong>${esc(a.name)}</strong>${giroText(a) ? `<small>${esc(giroText(a))}</small>` : ''}</div>${a.linkId ? `<span class="al-tag">${esc(T('al_mine'))}</span>` : ''}</div>`
            + `<ul class="al-svcs">${list.map(row).join('')}</ul>${many ? `<button type="button" class="al-link" data-act="al-more" data-ally="${i}" aria-expanded="${open}">${esc(open ? T('al_less') : T('al_more', { n: a.services.length }))}</button>` : ''}</article>`;
    }
    function listHtml() {
        if (A.error && !A.data) return `<div class="al-state"><p class="mi-empty">${esc(T('al_err'))}</p><button type="button" class="mi-btn block" data-act="al-retry">${esc(T('al_retry'))}</button></div>`;
        if (A.data === null) return `<p class="mi-muted" style="margin:0" role="status">${esc(T('al_loading'))}</p>`;
        if (!A.data.length) return `<div class="al-state"><p class="mi-empty"><b>${esc(T('al_empty'))}</b><br>${esc(T('al_empty_p'))}</p></div>`;
        const shownAllies = A.data.map((a, i) => ({ a, i })).filter((x) => matches(x.a));
        if (!shownAllies.length) return `<p class="mi-empty">${esc(T('al_none'))}</p>`;
        return `<div class="al-list">${shownAllies.map((x) => card(x.a, x.i)).join('')}</div>`;
    }
    function view() {
        const data = A.data || [];
        const giros = []; data.forEach((a) => { if (!giros.some((g) => g.id === a.giro)) giros.push({ id: a.giro, label: giroText(a) }); });
        const search = data.length >= 6 ? `<div class="mi-field"><input id="mi-al-q" type="search" data-al="q" placeholder="${esc(T('al_search'))}" aria-label="${esc(T('al_search'))}" maxlength="40" value="${esc(A.q)}"></div>` : '';
        const chips = giros.length >= 2 ? `<div class="al-fil" role="group" aria-label="${esc(T('al_giro'))}"><button type="button" class="al-chip${A.giro === 'all' ? ' on' : ''}" data-act="al-giro" data-g="all" aria-pressed="${A.giro === 'all'}">${esc(T('al_all'))}</button>${giros.map((g) => `<button type="button" class="al-chip${A.giro === g.id ? ' on' : ''}" data-act="al-giro" data-g="${esc(g.id)}" aria-pressed="${A.giro === g.id}">${esc(g.label || g.id)}</button>`).join('')}</div>` : '';
        const hero = `<div class="al-hero"><span class="al-ov">${esc(T('al_ov'))}</span><h2>${esc(T('al_h'))}</h2><p class="al-hp">${esc(T('al_p'))}</p><p class="al-nc">${SHIELD}<span>${esc(T('al_nc'))}</span></p></div>`;
        return `<main class="mi-main al-main" aria-label="${esc(T('al_region'))}">${hero}${search}${chips}<div id="al-list">${listHtml()}</div></main>`;
    }

    // ---- la hoja de «Pedir» ----
    function modal(m) {
        const a = A.data && A.data[m.ally]; const s = a && a.services.find((x) => x.id === m.svc);
        if (!a || !s) return '';
        const info = meta(s, a.currency);
        const body = T(a.linkId ? 'al_sh_old' : 'al_sh_new', { biz: a.name });
        const pin = m.needPin ? `<button type="button" class="mi-btn ghost block" data-act="al-pin" data-ally="${m.ally}">${esc(T('al_sh_pin'))}</button>` : '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal al-sheet" role="dialog" aria-modal="true" aria-labelledby="al-sh-t"><h2 id="al-sh-t">${esc(T('al_sh_t', { svc: s.name }))}</h2>`
            + `<p class="al-sh-biz"><b>${esc(a.name)}</b>${info ? ` · ${esc(info)}` : ''}</p><p class="mi-muted" style="margin:0">${esc(body)}</p><p class="al-nc">${SHIELD}<span>${esc(T('al_nc'))}</span></p>`
            + `${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}${pin}`
            + `<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close"${m.busy ? ' disabled' : ''}>${esc(T('al_sh_cancel'))}</button><button type="button" class="mi-btn" data-act="al-go" data-al-first${m.busy ? ' disabled' : ''}>${esc(T(m.busy ? 'al_sh_busy' : 'al_sh_go'))}</button></div></div></div>`;
    }
    const focus = () => { const f = document.querySelector('.al-sheet [data-al-first]'); if (f && !document.querySelector('.al-sheet').contains(document.activeElement)) f.focus(); };
    async function go() {
        const m = S.modal; if (!m || m.busy) return;
        const a = A.data && A.data[m.ally]; if (!a) return;
        m.busy = true; m.error = ''; m.needPin = false; H.render();
        try {
            let linkId = a.linkId;
            if (!linkId) linkId = (await H.link(a.code)).link.id; // el negocio todavía no la tiene: se liga con el vínculo de siempre
            await H.openBiz(linkId, m.svc); // abre la agenda del negocio con el servicio escogido (sale de esta página)
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false;
            if (e && e.code === 'LINK_FAILED') { m.error = T('al_e_link'); m.needPin = true; } else if (e && (e.code === 'NOT_AVAILABLE' || e.code === 'NOT_FOUND')) m.error = T('al_e_gone'); else m.error = H.errText(e);
            if (S.modal === m) H.render();
        }
    }

    // ---- clics y búsqueda ----
    // al repintar, el cursor vuelve al mismo botón (así quien usa teclado o lector de pantalla no pierde el lugar)
    const keep = (match) => { const b = [...document.querySelectorAll('.al-main button')].find(match); if (b) b.focus(); };
    async function click(act, el) {
        switch (act) {
            case 'al-ask': { const i = Number(el.dataset.ally); const a = A.data && A.data[i]; if (!a) break; S.modal = { type: 'al-sheet', ally: i, svc: Number(el.dataset.svc), busy: false, error: '', needPin: false }; H.render(); break; }
            case 'al-go': await go(); break;
            case 'al-pin': { const a = A.data && A.data[Number(el.dataset.ally)]; S.modal = null; if (a && a.code) H.goAdd(a.code); else H.render(); break; }
            case 'al-more': { const i = Number(el.dataset.ally); A.open[i] = !A.open[i]; H.render(); keep((b) => b.dataset.act === 'al-more' && Number(b.dataset.ally) === i); break; }
            case 'al-giro': { A.giro = el.dataset.g || 'all'; H.render(); const g = A.giro; keep((b) => b.dataset.act === 'al-giro' && (b.dataset.g || 'all') === g); break; }
            case 'al-retry': A.error = false; load(); H.render(); break;
            default: break;
        }
    }
    function input(event) {
        const t = event.target;
        if (!t || t.dataset.al !== 'q') return false;
        A.q = t.value; const box = document.getElementById('al-list'); if (box) box.innerHTML = listHtml();
        return true;
    }
    return { visible, view, enter, modal, focus, click, input, reset };
};
})();
