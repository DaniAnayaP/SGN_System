// «Mi cartera» (App 2) · ACTUALIZACIONES (Daniel, 2026-12-20; maqueta «Perfil único y Actualizaciones», sección 2): en Cuenta, la fila «Actualizaciones» («Qué hay de nuevo en el sistema») con la cuenta de las que la persona todavía no ha leído,
// y su pantalla con una tarjeta por cambio: «Qué cambió» y «Para qué te sirve», la más nueva arriba, con «NUEVO» en las que no había leído.
//   · La persona SOLO lee: no hay nada que escribir. Lo que sale es lo que SGN puso EN PRODUCCIÓN y marcó para las personas (GET /api/public/mi/updates; la bitácora completa, con quién autorizó, es solo de SGN en la Web).
//   · El idioma es el de la app (el inglés vacío cae al español). Todo texto se escapa al pintarlo (el servidor manda texto plano).
//   · Lo «nuevo» se recuerda en ESTE aparato: localStorage «mi.updSeen» = la fecha de la última actualización vista. Al abrir la pantalla todo queda visto, pero las «NUEVO» se siguen marcando mientras sigues dentro.
//   · La fila solo sale cuando ya hay al menos una actualización (sin nada que leer no hay fila). La lista se pide la primera vez que se pinta Cuenta y de nuevo, como mucho, cada 2 minutos.
// mi-upd.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, Cuenta queda como siempre).
(function () {
const TXT = {
    es: {
        upd_title: 'Actualizaciones', upd_sub: 'Qué hay de nuevo en el sistema', upd_hint: 'Lo que cambió en la app y para qué te sirve.',
        upd_cnt: '{n} nuevas', upd_cnt1: '1 nueva',
        upd_all: 'Todas', upd_new_f: 'Nuevas · {n}', upd_chips: 'Filtrar actualizaciones',
        upd_nw: 'Nuevo', upd_what: 'Qué cambió', upd_why: 'Para qué te sirve',
        upd_loading: 'Cargando las actualizaciones…', upd_empty: 'Todavía no hay actualizaciones.', upd_none_new: 'No tienes actualizaciones sin leer.',
        upd_e_load: 'No pudimos cargar las actualizaciones. Intenta de nuevo.', upd_retry: 'Intentar de nuevo',
    },
    en: {
        upd_title: 'Updates', upd_sub: 'What is new in the system', upd_hint: 'What changed in the app and what it is for.',
        upd_cnt: '{n} new', upd_cnt1: '1 new',
        upd_all: 'All', upd_new_f: 'New · {n}', upd_chips: 'Filter updates',
        upd_nw: 'New', upd_what: 'What changed', upd_why: 'What it is for',
        upd_loading: 'Loading the updates…', upd_empty: 'There are no updates yet.', upd_none_new: 'You have no unread updates.',
        upd_e_load: 'We could not load the updates. Try again.', upd_retry: 'Try again',
    },
};
const SEEN_KEY = 'updSeen';
const REFRESH_MS = 120000; // la lista se vuelve a pedir, como mucho, cada 2 minutos
window.MiUpdates = function MiUpdates(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es);
    H.addTexts('en', TXT.en);
    const Q = { list: [], latest: '', loaded: false, busy: false, error: false, at: 0, filter: 'all', baseline: '' };
    const tt = (key, params) => { let text = T(key); Object.entries(params || {}).forEach(([k, v]) => { text = text.split(`{${k}}`).join(String(v)); }); return text; };
    const seen = () => H.store.get(SEEN_KEY, '') || '';
    // las fechas son «AAAA-MM-DDTHH:mm:ssZ» (UTC): se comparan como texto y se pintan en la hora del teléfono
    const isNewer = (at, base) => !!at && at > base;
    const unread = () => Q.list.filter((u) => isNewer(u.at, seen())).length;
    const fresh = (u) => isNewer(u.at, Q.baseline);
    const dateOf = (at) => { const d = new Date(at || ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
    const inView = () => S.view === 'me-updates';
    const markSeen = () => { if (Q.latest && Q.latest > seen()) H.store.set(SEEN_KEY, Q.latest); };

    async function load() {
        if (Q.busy) return;
        Q.busy = true;
        try {
            const out = await H.api('GET', `/updates?lang=${encodeURIComponent(H.lang())}`);
            Q.list = Array.isArray(out.updates) ? out.updates : [];
            Q.latest = typeof out.latest === 'string' ? out.latest : '';
            if (Q.latest && seen() > Q.latest) H.store.set(SEEN_KEY, Q.latest); // lo «visto» no puede ser más nuevo que la última actualización real (quedó así cuando unas salieron con fecha de un día que aún no llegaba): si no, las siguientes no saldrían como «Nuevo»
            Q.loaded = true; Q.error = false; Q.at = Date.now();
            if (inView()) markSeen(); // dentro de la pantalla todo queda visto (las «NUEVO» siguen marcadas hasta que salgas)
        } catch (e) {
            Q.busy = false;
            if (H.fail(e, true)) return; // la sesión terminó o se bloqueó: ya se está enseñando la pantalla que toca
            Q.error = true; Q.at = Date.now();
        }
        Q.busy = false;
        if (S.tab === 'me' && (!S.view || inView()) && !S.modal) H.render();
    }
    // La fila de Cuenta: un bloque propio entre los ajustes y «Ayuda»; ya con la cuenta de las nuevas. Pide la lista la primera vez (y cada 2 minutos como mucho).
    function row(acRow) {
        if (!Q.busy && (!Q.loaded || Date.now() - Q.at > REFRESH_MS)) load();
        if (!Q.list.length) return '';
        const n = unread();
        return `<div class="mi-wl mi-upd-wl">${acRow({ act: 'me-open', attrs: 'data-view="me-updates"', icon: 'spark', title: T('upd_title'), sub: T('upd_sub'), value: n ? (n === 1 ? T('upd_cnt1') : tt('upd_cnt', { n })) : '' })}</div>`;
    }
    function enter() {
        Q.baseline = seen(); // lo que ya habías visto antes de entrar: lo demás se marca «NUEVO»
        Q.filter = 'all';
        if (Q.loaded) markSeen();
        load();
    }
    function card(u) {
        const isNew = fresh(u);
        const bens = Array.isArray(u.benefits) ? u.benefits : [];
        const why = bens.length > 1 ? `<ul>${bens.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : esc(bens[0] || '');
        return `<article class="mi-upd${isNew ? ' new' : ''}">${isNew ? `<span class="mi-upd-nw">${esc(T('upd_nw'))}</span>` : ''}<small class="mi-upd-dt">${esc(dateOf(u.at))}</small><b>${esc(u.title)}</b>
            <div class="mi-upd-sec"><u>${esc(T('upd_what'))}</u>${esc(u.what)}</div>${bens.length ? `<div class="mi-upd-sec"><u>${esc(T('upd_why'))}</u>${why}</div>` : ''}</article>`;
    }
    function view() {
        const back = `<div class="mi-backbar" style="padding:0 0 .1rem"><button type="button" class="mi-btn ghost small" data-act="me-back">‹ ${esc(T('back'))}</button></div>`;
        const fresh1 = Q.list.filter(fresh);
        let body;
        if (!Q.loaded && !Q.error) body = `<p class="mi-muted mi-upd-msg" role="status">${esc(T('upd_loading'))}</p>`;
        else if (Q.error && !Q.list.length) body = `<p class="mi-err" role="alert">${esc(T('upd_e_load'))}</p><button type="button" class="mi-btn ghost" data-act="upd-retry">${esc(T('upd_retry'))}</button>`;
        else if (!Q.list.length) body = `<p class="mi-muted mi-upd-msg">${esc(T('upd_empty'))}</p>`;
        else {
            const shown = Q.filter === 'new' ? fresh1 : Q.list;
            body = `<div class="mi-upd-chips" role="group" aria-label="${esc(T('upd_chips'))}">
                    <button type="button" class="mi-upd-chip" data-act="upd-filter" data-f="all" aria-pressed="${Q.filter === 'all' ? 'true' : 'false'}">${esc(T('upd_all'))}</button>
                    <button type="button" class="mi-upd-chip" data-act="upd-filter" data-f="new" aria-pressed="${Q.filter === 'new' ? 'true' : 'false'}">${esc(tt('upd_new_f', { n: fresh1.length }))}</button></div>
                <div class="mi-upd-list">${shown.length ? shown.map(card).join('') : `<p class="mi-muted mi-upd-msg">${esc(T('upd_none_new'))}</p>`}</div>`;
        }
        return `<main class="mi-main">${back}<p class="mi-muted mi-upd-hint">${esc(T('upd_hint'))}</p>${body}</main>`;
    }
    function click(act, el) {
        if (act === 'upd-filter') { Q.filter = el.dataset.f === 'new' ? 'new' : 'all'; H.render(); return; }
        if (act === 'upd-retry') { Q.error = false; Q.loaded = false; H.render(); load(); }
    }
    // al cerrar sesión se olvida lo leído de la lista (lo «visto» queda en el aparato)
    function reset() { Q.list = []; Q.latest = ''; Q.loaded = false; Q.busy = false; Q.error = false; Q.at = 0; Q.filter = 'all'; Q.baseline = ''; }
    return { row, view, enter, click, reset, unread };
};
})();
