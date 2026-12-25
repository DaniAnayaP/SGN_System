// «Mi cartera» (App 2) · PRÓXIMAMENTE con fichas y pantalla «Qué es» (Daniel, 2026-12-22: «Esto de próximamente me gustaría que apareciera el logo en pequeño y al dar clic te mande a qué es, beneficios, etc.»).
//   · En el Inicio, los servicios que aún no abren salen como fichas chicas (logo + nombre) en una fila que se desliza (las dibuja mi-home.js, solo su «soonLine»); en Servicios, la tarjeta «Próximamente» abre lo mismo (mi-umbral.js).
//     Las dos llevan aquí: acción «soon-open» con el servicio.
//   · La pantalla «Qué es»: el logo grande, el nombre, «Próximamente», UNA línea de qué es, hasta tres beneficios y «Cuándo» (solo «Próximamente» si SGN no promete fecha). Todo lo escribe SGN (SaaS › UMBRAL › Servicios próximos) en el idioma de
//     la persona y se pinta SIEMPRE como texto (nunca HTML). Si SGN aún no lo escribió, la pantalla lo dice con calma y NO inventa nada. No hay botones de probar ni de contratar: el servicio todavía no existe.
//   · «Avísame cuando esté»: guarda SOLO que esta persona quiere el aviso de ese servicio; cuando abre, la campana avisa una vez («ya abrió»). Se puede quitar cuando quiera; se borra con «Borrar mis datos» y con la cuenta.
//     Una persona de demo puede leer pero no pedir el aviso.
// Todo viene del servidor ya filtrado para ESTA persona (GET /api/public/mi/soon). mi-soon.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, las fichas y la tarjeta quedan como siempre).
(function () {
const TXT = {
    es: {
        soon_label: 'Próximamente', soon_chip_aria: 'Próximamente: {name}. Toca para ver qué es.', soon_tile_aria: 'Próximamente: {name}. Toca para ver qué es y para qué sirve.',
        soon_what_h: 'Qué es', soon_ben_h: 'Beneficios', soon_when_h: 'Cuándo', soon_when_none: 'Próximamente', soon_when_with: 'Próximamente · {text}',
        soon_empty: 'Estamos preparando esta pantalla. Pronto verás aquí qué es y para qué te servirá.', soon_nouse: 'Todavía no se puede probar ni contratar.',
        soon_loading: 'Un momento…', soon_err: 'No pudimos traer esta pantalla. Revisa tu conexión e intenta de nuevo.', soon_retry: 'Reintentar',
        soon_now_open: 'Este servicio ya está abierto. Búscalo en Servicios.',
        soon_notify: 'Avísame cuando esté', soon_busy: 'Un momento…', soon_notified: 'Listo, te avisaremos en la campana de Umbral cuando abra.', soon_unnotify: 'Quitar aviso',
        soon_privacy: 'Solo guardamos que quieres el aviso. Lo puedes quitar cuando quieras.', soon_close: 'Cerrar',
        soon_bell: 'Próximamente', soon_notice: '«{name}» ya está abierto. Búscalo en Servicios.',
        m_soon_open: 'Abre una pantalla que te cuenta qué es este servicio, para qué te servirá y cuándo llega.', m_soon_open_e: '«Checador»: ves que sirve para marcar tu entrada y tu salida, aunque todavía no se puede usar.',
        m_soon_notify: 'Pide que Umbral te avise en la campana cuando este servicio ya esté abierto.', m_soon_notify_e: 'Tocas «Avísame cuando esté» en GPS y el día que abra lo verás en tus avisos.',
        m_soon_unnotify: 'Quita el aviso que habías pedido; ya no se guarda.', m_soon_unnotify_e: 'Cambiaste de idea sobre Conecta: tocas «Quitar aviso».',
        m_soon_close: 'Cierra esta pantalla y regresa a donde estabas.', m_soon_close_e: 'Después de leer, tocas «Cerrar» y sigues en tu Inicio.',
        m_soon_retry: 'Vuelve a pedir la información de este servicio.', m_soon_retry_e: 'Sin internet no cargó: al volver la conexión, tocas «Reintentar».',
    },
    en: {
        soon_label: 'Coming soon', soon_chip_aria: 'Coming soon: {name}. Tap to see what it is.', soon_tile_aria: 'Coming soon: {name}. Tap to see what it is and what it is for.',
        soon_what_h: 'What it is', soon_ben_h: 'Benefits', soon_when_h: 'When', soon_when_none: 'Coming soon', soon_when_with: 'Coming soon · {text}',
        soon_empty: 'We are preparing this page. Soon you will see here what it is and what it will do for you.', soon_nouse: 'It cannot be tried or signed up for yet.',
        soon_loading: 'One moment…', soon_err: 'We could not load this page. Check your connection and try again.', soon_retry: 'Try again',
        soon_now_open: 'This service is already open. Look for it in Services.',
        soon_notify: 'Tell me when it is ready', soon_busy: 'One moment…', soon_notified: 'Done, we will tell you in the Umbral bell when it opens.', soon_unnotify: 'Remove alert',
        soon_privacy: 'We only keep that you want the alert. You can remove it any time.', soon_close: 'Close',
        soon_bell: 'Coming soon', soon_notice: '“{name}” is now open. Look for it in Services.',
        m_soon_open: 'Opens a page that tells you what this service is, what it will do for you and when it arrives.', m_soon_open_e: '“Time clock”: you see it is for clocking in and out, even though it cannot be used yet.',
        m_soon_notify: 'Asks Umbral to tell you in the bell when this service is open.', m_soon_notify_e: 'You tap “Tell me when it is ready” on GPS and the day it opens you will see it in your alerts.',
        m_soon_unnotify: 'Removes the alert you asked for; it is no longer kept.', m_soon_unnotify_e: 'You changed your mind about Connect: tap “Remove alert”.',
        m_soon_close: 'Closes this page and takes you back to where you were.', m_soon_close_e: 'After reading, tap “Close” and you are back on your Home.',
        m_soon_retry: 'Asks again for this service’s information.', m_soon_retry_e: 'It did not load without internet: when the connection is back, tap “Try again”.',
    },
};
const ICON = {
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
};
const COLOR = { finance: '#23744A', invoices: '#6B4FA0', spaces: '#4F46E5', notes: '#B7791F', calendar: '#2A62C9', training: '#0E7490', checador: '#1F6F78', tips: '#6B8E23', frases: '#4A5D7A', loans: '#9C3D6B', invest: '#A85F00', connect: '#0F8A7A', gps: '#C0392B', mercadito: '#B4532A', library: '#8A5A2B', analysis: '#31479E' };
const SERVICES = Object.keys(COLOR);

window.MiSoon = function MiSoon(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // Lo último que mandó el servidor ({ items, lang }); null = aún no se ha pedido. `loadedFor` = el S.me con el que se pidió (así no se vuelve a pedir en cada dibujo)
    let data = null; let loadedFor = null; let loading = false; let loadFailed = false; let opener = null;
    const svcOk = (svc) => SERVICES.includes(svc);
    const itemOf = (svc) => (data && data.items.find((x) => x.service === svc)) || null;

    // Las fichas que SGN ocultó del Inicio (mi-home.js las lee de S.soonHidden); sin datos todavía, todas se ven
    function publish() { S.soonHidden = data ? data.items.filter((x) => !x.shown).map((x) => x.service) : []; }
    async function load(force) {
        if (loading) return;
        const lang = H.lang();
        if (!force && data && data.lang === lang && loadedFor === S.me) return;
        loading = true; loadFailed = false;
        try {
            const out = await H.api('GET', `/soon?lang=${encodeURIComponent(lang)}`);
            data = { items: Array.isArray(out.items) ? out.items : [], lang }; loadedFor = S.me; publish();
        } catch (e) { loadFailed = true; loadedFor = S.me; H.fail(e, true); }
        loading = false;
        H.render();
    }
    // Después de cada dibujo: si la persona ya está dentro y aún no se ha pedido (o cambió de idioma o de cuenta), se pide una vez
    function after() {
        if (!S.me || loading || (loadFailed && loadedFor === S.me)) return;
        if (data && data.lang === H.lang() && loadedFor === S.me) return;
        load(false);
    }
    function reset() { data = null; loadedFor = null; loading = false; loadFailed = false; opener = null; S.soonHidden = []; }

    function open(svc, el) {
        if (!svcOk(svc)) return;
        opener = el || null;
        S.modal = { type: 'soon-what', svc, busy: false };
        H.render();
        load(true); // cada vez que se abre se pide de nuevo: así lo que SGN acaba de escribir (o que el servicio ya abrió) se ve al momento
    }
    function close() {
        S.modal = null; H.render();
        const back = opener; opener = null;
        if (back && back.dataset && back.dataset.svc) { const again = document.querySelector(`[data-act="soon-open"][data-svc="${back.dataset.svc}"]`); if (again && again.focus) again.focus(); }
    }
    async function setNotify(on) {
        const m = S.modal; if (!m || m.type !== 'soon-what' || m.busy) return;
        m.busy = true; H.render();
        try {
            await H.api(on ? 'POST' : 'DELETE', `/soon/${encodeURIComponent(m.svc)}/notify`, on ? {} : undefined);
            const it = itemOf(m.svc); if (it) it.notify = on;
        } catch (e) {
            if (e && e.code === 'OPEN') { load(true); } // el servicio ya abrió mientras ella leía: se vuelve a pedir y la pantalla lo dice
            else H.fail(e);
        }
        if (S.modal === m) { m.busy = false; H.render(); }
    }

    // La pantalla «Qué es»
    function modal(m) {
        const look = H.look(m.svc); const color = COLOR[m.svc] || '#4F46E5';
        const it = itemOf(m.svc);
        const head = `<div class="soon-hd"><span class="soon-logo" aria-hidden="true">${look.logo}</span><h2 id="soon-t">${esc(look.title)}</h2><p class="soon-tag">${ICON.clock}<span>${esc(T('soon_label'))}</span></p></div>`;
        const closeBtn = (first) => `<button type="button" class="soon-link" data-act="soon-close"${first ? ' data-soon-first' : ''}>${esc(T('soon_close'))}</button>`;
        const wrap = (body, foot) => `<div class="mi-modal-bg soon-bg" role="presentation"><div class="mi-modal soon-sheet" style="--svc:${color}" role="dialog" aria-modal="true" aria-labelledby="soon-t"><div class="soon-body">${head}${body}</div><div class="soon-foot">${foot}</div></div></div>`;
        if (!data) {
            if (loadFailed) return wrap(`<p class="mi-err" role="alert">${esc(T('soon_err'))}</p>`, `<button type="button" class="mi-btn soon-btn block" data-act="soon-retry" data-soon-first>${esc(T('soon_retry'))}</button>${closeBtn(false)}`);
            return wrap(`<p class="mi-muted" role="status">${esc(T('soon_loading'))}</p>`, closeBtn(true));
        }
        if (!it) return wrap(`<p class="soon-legend" role="status">${esc(T('soon_now_open'))}</p>`, closeBtn(true)); // ya no es «Próximamente» para ella
        const list = it.benefits.slice(0, 3).map((b) => `<li><span class="soon-bi" aria-hidden="true">${ICON.check}</span><span>${esc(b)}</span></li>`).join('');
        const sections = [
            it.what ? `<section class="soon-sec"><h3>${esc(T('soon_what_h'))}</h3><p class="soon-what">${esc(it.what)}</p></section>` : '',
            list ? `<section class="soon-sec"><h3>${esc(T('soon_ben_h'))}</h3><ul class="soon-ben">${list}</ul></section>` : '',
            `<section class="soon-sec"><h3>${esc(T('soon_when_h'))}</h3><p class="soon-when">${esc(it.when ? T('soon_when_with', { text: it.when }) : T('soon_when_none'))}</p></section>`,
        ].join('');
        const empty = !it.what && !list ? `<p class="soon-legend" role="status">${esc(T('soon_empty'))}</p>` : '';
        const body = `${empty}${sections}<p class="soon-nouse">${ICON.clock}<span>${esc(T('soon_nouse'))}</span></p>`;
        const busy = !!m.busy;
        const main = it.notify
            ? `<p class="soon-ok" role="status">${ICON.check}<span>${esc(T('soon_notified'))}</span></p><button type="button" class="soon-link" data-act="soon-unnotify" data-svc="${esc(m.svc)}" data-soon-first ${busy ? 'disabled' : ''}>${esc(T('soon_unnotify'))}</button>`
            : `<button type="button" class="mi-btn soon-btn block" data-act="soon-notify" data-svc="${esc(m.svc)}" data-soon-first ${busy ? 'disabled' : ''}>${ICON.bell}<span>${esc(busy ? T('soon_busy') : T('soon_notify'))}</span></button><p class="soon-privacy">${esc(T('soon_privacy'))}</p>`;
        return wrap(body, main + closeBtn(false));
    }
    async function click(act, el) {
        switch (act) {
            case 'soon-open': open(el.dataset.svc, el); break;
            case 'soon-close': close(); break;
            case 'soon-notify': await setNotify(true); break;
            case 'soon-unnotify': await setNotify(false); break;
            case 'soon-retry': load(true); break;
            default: break;
        }
    }
    function focus() {
        const dlg = document.querySelector('.soon-sheet'); if (!dlg) return;
        const f = dlg.querySelector('[data-soon-first]:not([disabled])') || dlg.querySelector('button:not([disabled])');
        if (f && document.activeElement !== f && !dlg.contains(document.activeElement)) f.focus({ preventScroll: true });
    }
    // Esc cierra y devuelve el foco al botón que la abrió; Tab no se sale de la pantalla mientras está abierta
    document.addEventListener('keydown', (event) => {
        if (!S.modal || S.modal.type !== 'soon-what') return;
        if (event.key === 'Escape') { event.stopImmediatePropagation(); close(); return; }
        if (event.key !== 'Tab') return;
        const dlg = document.querySelector('.soon-sheet'); if (!dlg) return;
        const items = [...dlg.querySelectorAll('button:not([disabled])')]; if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!dlg.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    // La campana: «ya abrió» lo que ella pidió (solo el nombre del servicio)
    const noticeText = (n) => T('soon_notice', { name: (H.lang() === 'en' ? n.nameEn || n.nameEs : n.nameEs || n.nameEn) || '' });
    return { open, click, modal, focus, after, reset, noticeText, load };
};
})();
