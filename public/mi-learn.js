// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER, pieza 3 (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiLearn, y mi-app.js lo arma con lo que necesita (su estado, sus textos,
// el acceso a la API y el pintado). Las rutas están en endLearnRoutes.js (/api/public/mi/learn/*).
//   · Una pestaña «Aprender» en la barra de abajo, SOLO si el servidor dice learn.visible en /me (interruptor global abierto y al menos un negocio ligado y disponible). Apagado: ni se pinta (sin parpadeo).
//   · La lista trae los videos y guías de los negocios a los que la persona está ligada: «Visto: N de M» con su barra, filtro por negocio (solo si hay más de uno), etiqueta NUEVO (reciente y sin ver) y la hoja de cada video
//     con su negocio y servicio, «Ver el video» (el enlace se abre en una pestaña nueva: nada se incrusta, no se sube ni se guarda ningún video) y «Marcar como visto». Solo la persona sabe qué vio: el negocio recibe un número.
//   · Contenido educativo del negocio: sin «recomendado para ti», sin cruzar con tus finanzas y sin avisos push. No funciona sin internet (la cola offline es solo de la App del equipo).
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse; un enlace solo se pinta como enlace si empieza con https:// (el servidor ya lo revisó al guardarlo).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        navLearn: 'Aprender', l_title: 'Aprender', l_sub: 'Videos y guías que tu negocio publica para ti.',
        l_progress: 'Visto: {seen} de {total}', l_filter: 'Negocio', l_all: 'Todos mis negocios', l_new: 'Nuevo', l_seen: 'Visto', l_open: 'Ver', l_back: 'Volver',
        l_empty: 'Tu negocio todavía no publica videos. Cuando lo haga, aparecerán aquí.', l_empty_filter: 'Este negocio todavía no publica videos.', l_loading_err: 'No se pudo cargar. Revisa tu conexión.', l_retry: 'Reintentar',
        l_watch: 'Ver el video', l_guide: 'Ver la guía', l_mark: 'Marcar como visto', l_unmark: 'Quitar la marca de visto', l_seen_on: 'Lo marcaste como visto el {date}.',
        l_external: 'El video se abre en una pestaña nueva, en el sitio donde lo publicó el negocio. Esta app no lo guarda ni lo reproduce.',
        l_legal: 'Contenido educativo del negocio. No es asesoría financiera ni de inversión. [POR CONFIRMAR con abogado]',
        l_marked: 'Listo, lo marcaste como visto.', l_unmarked: 'Quitaste la marca.', l_home_new: 'Tienes {n} videos nuevos para aprender.', l_home_new1: 'Tienes 1 video nuevo para aprender.', l_home_go: 'Ver',
        l_by: '{business}', l_service: '{business} · {service}', e_LEARN_OFF: 'Aprender no está disponible por ahora.', e_NOT_FOUND: 'Ese video ya no está disponible.',
    },
    en: {
        navLearn: 'Learn', l_title: 'Learn', l_sub: 'Videos and guides your business publishes for you.',
        l_progress: 'Watched: {seen} of {total}', l_filter: 'Business', l_all: 'All my businesses', l_new: 'New', l_seen: 'Watched', l_open: 'View', l_back: 'Back',
        l_empty: 'Your business does not publish videos yet. When it does, they will show up here.', l_empty_filter: 'This business does not publish videos yet.', l_loading_err: 'Could not load. Check your connection.', l_retry: 'Try again',
        l_watch: 'Watch the video', l_guide: 'Open the guide', l_mark: 'Mark as watched', l_unmark: 'Remove the watched mark', l_seen_on: 'You marked it as watched on {date}.',
        l_external: 'The video opens in a new tab, on the site where the business published it. This app does not store or play it.',
        l_legal: 'Educational content from the business. It is not financial or investment advice. [POR CONFIRMAR con abogado]',
        l_marked: 'Done, you marked it as watched.', l_unmarked: 'You removed the mark.', l_home_new: 'You have {n} new videos to learn from.', l_home_new1: 'You have 1 new video to learn from.', l_home_go: 'View',
        l_by: '{business}', l_service: '{business} · {service}', e_LEARN_OFF: 'Learn is not available right now.', e_NOT_FOUND: 'That video is no longer available.',
    },
};

window.MiLearn = function MiLearn(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const L = { screen: 'list', data: null, filter: 'all', pf: '', selId: 0, error: '', busy: false, seq: 0 };
    const visible = () => !!(S.me && S.me.learn && S.me.learn.visible);
    const newCount = () => (visible() ? Number(S.me.learn.newCount) || 0 : 0);
    // Gráficos de inicio (2026-12-22, mi-learn-charts.js): se calculan aquí mismo con la lista que ya llegó (sin lectura nueva). Tocar una cifra, un negocio o un servicio deja abajo solo esos videos (L.pf = filtro del panel; L.filter = el negocio de siempre).
    const scrollToList = () => setTimeout(() => { const el = document.getElementById('mi-learn-list'); if (el) el.scrollIntoView({ block: 'start' }); }, 0);
    const CH = typeof window.MiLearnCharts === 'function' ? window.MiLearnCharts(H, {
        tz: () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } },
        goFilter: (kind) => { L.pf = kind; H.render(); scrollToList(); },
        goBiz: (linkId) => { L.filter = String(linkId); L.pf = ''; H.render(); scrollToList(); },
        goSvc: (name) => { L.pf = `svc:${name}`; H.render(); scrollToList(); },
    }) : null;

    // Si el servidor dice que Aprender ya no está (interruptor cerrado), se vuelve a Inicio y se vuelve a leer /me para que la pestaña desaparezca
    function bad(e, quiet) {
        if (e && e.code === 'LEARN_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; reset(); H.reloadMe(); return true; }
        return H.fail(e, quiet);
    }
    function reset() { if (CH) CH.reset(); L.pf = ''; L.screen = 'list'; L.data = null; L.filter = 'all'; L.selId = 0; L.error = ''; L.busy = false; L.seq += 1; }

    // ---- datos ----
    // El estado que manda el servidor reemplaza al de la pantalla; la cuenta de «nuevos» de Inicio se mantiene al día sin volver a leer /me
    function take(out) {
        L.data = { businesses: out.businesses || [], videos: out.videos || [], progress: out.progress || { seen: 0, total: 0 }, newCount: out.newCount || 0 };
        if (S.me && S.me.learn) S.me.learn.newCount = L.data.newCount;
        if (L.filter !== 'all' && !L.data.businesses.some((b) => String(b.linkId) === String(L.filter))) L.filter = 'all';
    }
    async function load() {
        const seq = ++L.seq;
        L.error = '';
        try {
            const out = await H.api('GET', '/learn');
            if (seq !== L.seq) return;
            take(out);
        } catch (e) {
            if (seq !== L.seq) return;
            if (bad(e, true)) return;
            if (L.data === null) L.data = { businesses: [], videos: [], progress: { seen: 0, total: 0 }, newCount: 0, failed: true };
            L.error = e && e.code === 'OFFLINE' ? T('offline') : T('l_loading_err');
        }
        if (S.tab === 'learn' && !S.view && !S.modal) H.render();
    }
    function enter() { L.screen = 'list'; L.pf = ''; load(); }
    // Aliados › «Ver sus videos»: Aprender se abre ya filtrado por ese negocio (si ya no tiene videos, `take` lo regresa a «todos»); sin número, muestra todos
    function setFilter(linkId) { L.filter = linkId ? String(linkId) : 'all'; L.pf = ''; L.screen = 'list'; }

    // ---- piezas ----
    // Un enlace solo se pinta como enlace si es https:// (el servidor ya lo revisó; aquí se vuelve a revisar por si acaso)
    const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//i.test(u) && u.length <= 500 ? u : '');
    const whereText = (v) => (v.serviceName ? T('l_service', { business: v.businessName, service: v.serviceName }) : T('l_by', { business: v.businessName }));
    const dateText = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
    function videoCard(v) {
        const chips = `${v.isNew ? `<span class="mi-learn-chip new">${esc(T('l_new'))}</span>` : ''}${v.seen ? `<span class="mi-learn-chip ok">${esc(T('l_seen'))}</span>` : ''}`;
        return `<button type="button" class="mi-learn-video${v.seen ? ' seen' : ''}" data-act="learn-open" data-id="${esc(v.id)}"><span class="mi-learn-by">${esc(whereText(v))}</span><b>${esc(v.title)}</b>${v.description ? `<span class="mi-learn-desc">${esc(v.description)}</span>` : ''}${chips ? `<span class="mi-learn-chips">${chips}</span>` : ''}</button>`;
    }
    function progressCard(p) {
        if (!p.total) return '';
        const pct = Math.round((p.seen / p.total) * 100);
        return `<section class="mi-card"><p class="mi-learn-progress"><strong>${esc(T('l_progress', { seen: p.seen, total: p.total }))}</strong></p><div class="mi-learn-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${esc(p.total)}" aria-valuenow="${esc(p.seen)}" aria-label="${esc(T('l_progress', { seen: p.seen, total: p.total }))}"><span style="width:${pct}%"></span></div></section>`;
    }
    function filterField(d) {
        if (d.businesses.length < 2) return '';
        return `<div class="mi-field"><label for="mi-learn-filter">${esc(T('l_filter'))}</label><select id="mi-learn-filter" data-learn="filter"><option value="all" ${L.filter === 'all' ? 'selected' : ''}>${esc(T('l_all'))}</option>${d.businesses.map((b) => `<option value="${esc(b.linkId)}" ${String(L.filter) === String(b.linkId) ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>`;
    }
    const byBusiness = (d) => (L.filter === 'all' ? d.videos : d.videos.filter((v) => String(v.linkId) === String(L.filter)));
    const shown = (d) => (CH && L.pf ? byBusiness(d).filter((v) => CH.pure.matches(v, L.pf)) : byBusiness(d));
    // «Mostrando: Por ver» + «Ver todos» (solo cuando el filtro viene del panel de arriba)
    function panelChip() {
        if (!CH || !L.pf) return '';
        const label = L.pf.startsWith('svc:') ? (L.pf.slice(4) || T('lrc_general')) : T(`lrc_f_${L.pf}`);
        return `<p class="sc-filter"><span>${esc(T('lrc_filter_on', { s: label }))}</span><button type="button" data-act="learn-ic-clear">${esc(T('lrc_filter_clear'))}</button></p>`;
    }

    function listView() {
        const d = L.data;
        let body;
        if (d === null) body = `<p class="mi-muted">${esc(T('loading'))}</p>`;
        else if (L.error && !d.videos.length) body = `<p class="mi-err" role="alert">${esc(L.error)}</p><button type="button" class="mi-btn block" data-act="learn-reload">${esc(T('l_retry'))}</button>`;
        else {
            const list = shown(d);
            const panel = CH ? CH.view(d) : '';
            const none = L.pf ? T('lrc_filter_none') : L.filter === 'all' ? T('l_empty') : T('l_empty_filter');
            // con el panel arriba, su anillo ya dice «visto N de M»: la barrita de siempre sobra
            body = `${panel || progressCard(d.progress)}<div id="mi-learn-list" class="sc-anchor">${filterField(d)}${panelChip()}${list.length ? `<div class="mi-list">${list.map(videoCard).join('')}</div>` : `<p class="mi-empty">${esc(none)}</p>`}</div>`;
        }
        return `<main class="mi-main mi-learn"><h1 class="mi-sr">${esc(T('l_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('l_sub'))}</p>${body}<p class="mi-learn-legal">${esc(T('l_legal'))}</p></main>`;
    }
    function detailView() {
        const v = L.data && L.data.videos.find((x) => x.id === L.selId);
        if (!v) return listView();
        const video = safeUrl(v.videoUrl); const guide = safeUrl(v.guideUrl);
        const link = (url, label, primary) => `<a class="mi-btn block${primary ? '' : ' ghost'}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
        return `<main class="mi-main mi-learn"><div class="mi-card-title"><h1>${esc(v.title)}</h1><button type="button" class="mi-btn ghost small" data-act="learn-back">${esc(T('l_back'))}</button></div>
            <p class="mi-learn-by" style="margin:0">${esc(whereText(v))}${v.isNew ? ` <span class="mi-learn-chip new">${esc(T('l_new'))}</span>` : ''}</p>
            <section class="mi-card">${v.description ? `<p class="mi-learn-text">${esc(v.description)}</p>` : ''}${video ? link(video, T('l_watch'), true) : ''}${guide ? link(guide, T('l_guide'), false) : ''}<p class="mi-muted" style="margin:0;font-size:.82rem">${esc(T('l_external'))}</p></section>
            <section class="mi-card">${v.seen
        ? `<p class="mi-learn-seen">${esc(T('l_seen_on', { date: dateText(v.seenAt) }))}</p><button type="button" class="mi-btn ghost block" data-act="learn-unmark" data-id="${esc(v.id)}" ${L.busy ? 'disabled' : ''}>${esc(T('l_unmark'))}</button>`
        : `<button type="button" class="mi-btn block" data-act="learn-mark" data-id="${esc(v.id)}" ${L.busy ? 'disabled' : ''}>${esc(T('l_mark'))}</button>`}</section>
            <p class="mi-learn-legal">${esc(T('l_legal'))}</p></main>`;
    }
    const view = () => (L.screen === 'detail' ? detailView() : listView());
    // Una tarjeta discreta en Inicio: solo si hay videos nuevos sin ver
    const homeCard = () => (newCount() > 0
        ? `<section class="mi-card mi-learn-home"><p style="margin:0">${esc(newCount() === 1 ? T('l_home_new1') : T('l_home_new', { n: newCount() }))}</p><button type="button" class="mi-btn small" data-act="learn-home">${esc(T('l_home_go'))}</button></section>` : '');
    const modal = () => '';

    // ---- acciones ----
    async function mark(id, on) {
        if (L.busy) return;
        L.busy = true; H.render();
        try {
            const out = await H.api(on ? 'POST' : 'DELETE', `/learn/${encodeURIComponent(id)}/seen`);
            take(out);
            H.toast(T(on ? 'l_marked' : 'l_unmarked'));
        } catch (e) {
            if (e && e.code === 'NOT_FOUND') { H.toast(T('e_NOT_FOUND')); L.screen = 'list'; await load(); }
            else if (!bad(e)) { /* el aviso ya salió */ }
        }
        L.busy = false;
        if (visible()) H.render();
    }
    async function click(act, el) {
        if (act === 'learn-open') { L.selId = Number(el.dataset.id); L.screen = 'detail'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'learn-back') { L.screen = 'list'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'learn-reload') { L.data = null; H.render(); await load(); }
        else if (act === 'learn-mark') await mark(el.dataset.id, true);
        else if (act === 'learn-unmark') await mark(el.dataset.id, false);
        else if (act === 'learn-home') { reset(); H.goTab('learn'); }
        else if (act === 'learn-ic-clear') { L.pf = ''; H.render(); }
        else if (CH && /^learn-ic-/.test(act)) await CH.click(act, el);
    }
    const submit = () => {};
    const input = () => false;
    function change(event) {
        const t = event.target;
        if (t.dataset && t.dataset.learn === 'filter') { L.filter = t.value; H.render(); return true; }
        return false;
    }
    const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5c3-1.2 6.5-.8 9 1 2.5-1.8 6-2.2 9-1V19c-3-1.2-6.5-.8-9 1-2.5-1.8-6-2.2-9-1z"/><path d="M12 6.5V20"/></svg>';
    return { visible, newCount, reset, enter, setFilter, view, modal, homeCard, click, submit, input, change, icon: ICON };
};
})();
