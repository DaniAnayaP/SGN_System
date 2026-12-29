// «Mi cartera» (App 2) · ACTUALIZACIONES (Daniel, 2026-12-20; maqueta «Perfil único y Actualizaciones», sección 2): en Cuenta, la fila «Actualizaciones» («Qué hay de nuevo en el sistema») con la cuenta de las que la persona todavía no ha leído,
//     y su pantalla COMO ACTIVIDAD (Daniel, 2026-12-28): buscador, temas, «Filtros» y la fecha a un lado; cada cambio entra CERRADO y al tocarlo salen «Qué cambió», «Para qué te sirve» y cuándo se actualizó la app. La más nueva arriba.
//   · La persona SOLO lee: no hay nada que escribir. Lo que sale es lo que SGN puso EN PRODUCCIÓN y marcó para las personas (GET /api/public/mi/updates; la bitácora completa, con quién autorizó, es solo de SGN en la Web).
//   · El idioma es el de la app (el inglés vacío cae al español). Todo texto se escapa al pintarlo (el servidor manda texto plano).
//   · «NUEVO» solo se quita cuando la persona toca «Marcar como visto» (o «Marcar todas»); entrar a la pantalla ya no marca nada (Daniel, 2026-12-23). Se recuerda en ESTE aparato: «mi.updSeen» = hasta qué fecha está todo visto; «mi.updRead» = las marcadas una por una.
//   · «Tu app se actualizó»: al arrancar con una versión distinta (<meta name="mi-version">) se anota la hora en «mi.updApp»; la de cada cambio es la primera anotada después de que salió.
//   · La fila solo sale cuando ya hay al menos una actualización (sin nada que leer no hay fila). La lista se pide la primera vez que se pinta Cuenta y de nuevo, como mucho, cada 2 minutos.
// mi-upd.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, Cuenta queda como siempre).
(function () {
const TXT = {
    es: {
        upd_title: 'Actualizaciones', upd_sub: 'Qué hay de nuevo en el sistema', 
        upd_cnt: '{n} nuevas', upd_cnt1: '1 nueva',
        upd_all: 'Todas', upd_new_f: 'Nuevas · {n}', upd_chips: 'Filtrar actualizaciones',
        upd_nw: 'Nuevo', upd_what: 'Qué cambió', upd_why: 'Para qué te sirve', upd_ok: 'Marcar como visto', upd_got: 'Tu app se actualizó: {d}',
        upd_loading: 'Cargando las actualizaciones…', upd_empty: 'Todavía no hay actualizaciones.', upd_none_new: 'No tienes actualizaciones sin leer.',
        upd_find: 'Buscar actualización…', upd_qx: 'Borrar la búsqueda', upd_filters: 'Filtros', upd_filters_n: 'Filtros · {n}', upd_all_seen: 'Todas vistas', upd_close: 'Cerrar',
        upd_when: 'Cuándo', upd_w_all: 'Todo', upd_w_today: 'Hoy', upd_w_7d: '7 días', upd_w_month: 'Este mes', upd_w_3m: '3 meses', upd_w_range: 'Entre fechas', upd_from: 'Desde', upd_to: 'Hasta',
        upd_clear: 'Quitar filtros', upd_see: 'Ver {n}', upd_n1: '1 actualización', upd_n: '{n} actualizaciones', upd_with: '{n} con «{q}»', upd_none_found: 'No encontré ninguna. Prueba con otra palabra o quita los filtros.',
        upd_t_chk: 'Checador', upd_t_ale: 'Avisos', upd_t_fin: 'Finanzas', upd_t_fac: 'Facturas', upd_t_esp: 'Espacios', upd_t_cap: 'Capacitación', upd_t_cal: 'Calendario', upd_t_not: 'Notas', upd_t_app: 'La app',
        upd_e_load: 'No pudimos cargar las actualizaciones. Intenta de nuevo.', upd_retry: 'Intentar de nuevo',
    },
    en: {
        upd_title: 'Updates', upd_sub: 'What is new in the system', 
        upd_cnt: '{n} new', upd_cnt1: '1 new',
        upd_all: 'All', upd_new_f: 'New · {n}', upd_chips: 'Filter updates',
        upd_nw: 'New', upd_what: 'What changed', upd_why: 'What it is for', upd_ok: 'Mark as seen', upd_got: 'Your app updated: {d}',
        upd_loading: 'Loading the updates…', upd_empty: 'There are no updates yet.', upd_none_new: 'You have no unread updates.',
        upd_find: 'Search updates…', upd_qx: 'Clear the search', upd_filters: 'Filters', upd_filters_n: 'Filters · {n}', upd_all_seen: 'All seen', upd_close: 'Close',
        upd_when: 'When', upd_w_all: 'All', upd_w_today: 'Today', upd_w_7d: '7 days', upd_w_month: 'This month', upd_w_3m: '3 months', upd_w_range: 'Between dates', upd_from: 'From', upd_to: 'To',
        upd_clear: 'Clear filters', upd_see: 'See {n}', upd_n1: '1 update', upd_n: '{n} updates', upd_with: '{n} with “{q}”', upd_none_found: 'I found none. Try another word or clear the filters.',
        upd_t_chk: 'Time clock', upd_t_ale: 'Alerts', upd_t_fin: 'Finance', upd_t_fac: 'Invoices', upd_t_esp: 'Spaces', upd_t_cap: 'Training', upd_t_cal: 'Calendar', upd_t_not: 'Notes', upd_t_app: 'The app',
        upd_e_load: 'We could not load the updates. Try again.', upd_retry: 'Try again',
    },
};
const SEEN_KEY = 'updSeen';
const READ_KEY = 'updRead';
const APP_KEY = 'updApp';
const DAY_MS = 86400000;
const REFRESH_MS = 120000; // la lista se vuelve a pedir, como mucho, cada 2 minutos
const svg = (inner, n) => `<svg viewBox="0 0 24 24" width="${n || 20}" height="${n || 20}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    find: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', checks: '<path d="m2.5 12.5 4.5 4.5 8.5-9.5M12 16.5l.8.8 9-9.8"/>',
};
// [clave, color, dibujo, lo que dice su título (sin acentos, en minúsculas)]. Gana la primera que coincide; lo de Inicio, Actividad y Cuenta es «La app».
const TOPICS = [
    ['app', '#9aa5b3', '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>', /^(inicio|home|actividad|activity|actualizaciones|updates|cuenta|account)\b/],
    ['chk', '#ec6a5c', '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', /checador|checada|checar|jornada|mis trabajos|semana de trabajo|donde estuve|mi codigo|time clock|\bclock\b|punch|my jobs|work week|my schedule|my code/],
    ['ale', '#e0a42a', '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/>', /notificaci|notification|\bavisos\b|campana|\bbell\b|phone alerts/],
    ['fin', '#35b27a', '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M15 12.5h3"/>', /finanzas|finances?\b|compra|shopping|por comprar|to buy|tienda|store|carrito|\bcart\b|compartido|^shared|prestamo|loan|cuadra tu dinero|match your money|tu dinero|your money|tu lista|your list/],
    ['fac', '#4c8dff', '<path d="M7 3h7l4 4v14H7V3z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>', /factura|invoice|\brfc\b|constancia/],
    ['esp', '#2fb5b5', '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="11" r="2.5"/><path d="M3 20c0-3.5 3-5 6-5s6 1.500 6 5M15 16c3 0 6 1 6 4"/>', /espacios|spaces/],
    ['cap', '#8b6cf0', '<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>', /capacitacion|training/],
    ['cal', '#e0489a', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', /calendario|calendar/],
    ['not', '#f08a4b', '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M9 9h6M9 13h3"/>', /\bnotas?\b|\bnotes?\b/],
];
const APP_TOPIC = TOPICS[0];
const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const topicOf = (u) => { const t = fold(u.title); return TOPICS.find((x) => x[3].test(t)) || APP_TOPIC; };
const WHENS = ['all', 'today', '7d', 'month', '3m', 'range'];
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

window.MiUpdates = function MiUpdates(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es);
    H.addTexts('en', TXT.en);
    const Q = { list: [], latest: '', loaded: false, busy: false, error: false, at: 0, chip: 'all', q: '', when: 'all', from: '', to: '', open: [] };
    const tt = (key, params) => { let text = T(key); Object.entries(params || {}).forEach(([k, v]) => { text = text.split(`{${k}}`).join(String(v)); }); return text; };
    const seen = () => H.store.get(SEEN_KEY, '') || '';
    // las fechas son «AAAA-MM-DDTHH:mm:ssZ» (UTC): se comparan como texto y se pintan en la hora del teléfono
    const isNewer = (at, base) => !!at && at > base;
    const json = (key) => { try { const v = JSON.parse(H.store.get(key, '') || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
    const fresh = (u) => isNewer(u.at, seen()) && !json(READ_KEY).includes(u.id);
    const unread = () => Q.list.filter(fresh).length;
    const markRead = (id) => H.store.set(READ_KEY, JSON.stringify([...json(READ_KEY).filter((x) => x !== id), id].slice(-500)));
    const markAll = () => { if (Q.latest) H.store.set(SEEN_KEY, Q.latest); H.store.set(READ_KEY, '[]'); };
    const dateOf = (at) => { const d = new Date(at || ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
    const inView = () => S.view === 'me-updates';
    // cuándo se actualizó la app en este teléfono: cada vez que arranca con una versión distinta se anota la hora
    function noteVersion() {
        const v = (document.querySelector('meta[name="mi-version"]') || {}).content || ''; const log = json(APP_KEY);
        if (!v || (log.length && log[log.length - 1].v === v)) return;
        H.store.set(APP_KEY, JSON.stringify([...log, { v, at: new Date().toISOString(), ...(log.length ? {} : { first: true, base: seen() }) }].slice(-60))); // en la primera anotación se guarda lo que ya estaba visto
    }
    noteVersion();
    // de un cambio: la primera versión que arrancó después de que salió. De lo que ya estaba visto o salió más de un día antes de la primera anotación no se sabe, y no se inventa
    const gotAt = (u) => {
        const log = json(APP_KEY); const out = Date.parse(u.at || ''); if (!out) return '';
        const i = log.findIndex((e) => Date.parse(e.at) >= out);
        const e = log[i]; return !e || (i === 0 && (Date.parse(e.at) - out > DAY_MS || (e.first && (!e.base || !isNewer(u.at, e.base))))) ? '' : e.at;
    };
    const whenOf = (at) => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };

    async function load() {
        if (Q.busy) return;
        Q.busy = true;
        try {
            const out = await H.api('GET', `/updates?lang=${encodeURIComponent(H.lang())}`);
            Q.list = Array.isArray(out.updates) ? out.updates : [];
            Q.latest = typeof out.latest === 'string' ? out.latest : '';
            if (Q.latest && seen() > Q.latest) H.store.set(SEEN_KEY, Q.latest); // lo «visto» no puede ser más nuevo que la última actualización real (quedó así cuando unas salieron con fecha de un día que aún no llegaba): si no, las siguientes no saldrían como «Nuevo»
            Q.loaded = true; Q.error = false; Q.at = Date.now();
            if (!seen() && Q.latest) H.store.set(SEEN_KEY, Q.latest); // teléfono que entra por primera vez: lo de antes no es «nuevo»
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
    const clearFilters = () => { Q.chip = 'all'; Q.q = ''; Q.when = 'all'; Q.from = ''; Q.to = ''; };
    function enter() {
        clearFilters(); Q.open = []; // las tarjetas entran cerradas
        load();
    }

    // ---- lo que se ve según el tema, el «cuándo» y lo escrito (mismas reglas de búsqueda del resto: con coma se buscan dos cosas) ----
    function inWhen(u) {
        if (Q.when === 'all') return true;
        const d = new Date(u.at || ''); if (Number.isNaN(d.getTime())) return false;
        const k = dayKey(d); const now = new Date(); const back = (days, months) => dayKey(new Date(now.getFullYear(), now.getMonth() - months, now.getDate() - days));
        if (Q.when === 'today') return k === dayKey(now);
        if (Q.when === '7d') return k >= back(6, 0);
        if (Q.when === 'month') return k.slice(0, 7) === dayKey(now).slice(0, 7);
        if (Q.when === '3m') return k >= back(0, 3);
        return (!Q.from || k >= Q.from) && (!Q.to || k <= Q.to);
    }
    const textOf = (u) => `${u.title} ${u.what || ''} ${(Array.isArray(u.benefits) ? u.benefits : []).join(' ')}`;
    function shownList() {
        const q = Q.q.trim();
        const hit = !q ? null : window.SearchSyntax ? window.SearchSyntax.compile('contains', q) : (v) => fold(v).includes(fold(q));
        return Q.list.filter((u) => (Q.chip === 'all' || (Q.chip === 'new' ? fresh(u) : topicOf(u)[0] === Q.chip)) && inWhen(u) && (!hit || hit(textOf(u))));
    }
    function marked(title) {
        const q = Q.q.trim();
        if (!q || !window.SearchSyntax) return esc(title);
        let out = ''; let at = 0;
        window.SearchSyntax.ranges('contains', q, title).forEach((r) => { out += `${esc(title.slice(at, r.start))}<mark>${esc(title.slice(r.start, r.end))}</mark>`; at = r.end; });
        return out + esc(title.slice(at));
    }

    // la fecha a un lado, como en Actividad: solo en la primera de cada día
    function dateTile(u, prev) {
        const d = new Date(u.at || ''); const p = prev ? new Date(prev.at || '') : null;
        if (Number.isNaN(d.getTime()) || (p && dayKey(p) === dayKey(d))) return '<div class="mi-act-dt blank" aria-hidden="true"></div>';
        return `<div class="mi-act-dt" aria-hidden="true"><span>${esc(d.toLocaleDateString(H.locale(), { month: 'short' }).replace('.', ''))}</span><b>${d.getDate()}</b>${d.getFullYear() !== new Date().getFullYear() ? `<small>${d.getFullYear()}</small>` : ''}</div>`;
    }
    function card(u, prev) {
        const isNew = fresh(u); const open = Q.open.includes(u.id); const got = gotAt(u);
        const [topic, color, icon] = topicOf(u);
        const d = new Date(u.at || ''); const hour = Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' });
        const bens = Array.isArray(u.benefits) ? u.benefits : [];
        const why = bens.length > 1 ? `<ul>${bens.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : esc(bens[0] || '');
        const more = open ? `<div class="mi-upd-more"><div class="mi-upd-sec"><u>${esc(T('upd_what'))}</u>${esc(u.what)}</div>${bens.length ? `<div class="mi-upd-sec"><u>${esc(T('upd_why'))}</u>${why}</div>` : ''}${got ? `<small class="mi-upd-got">${esc(tt('upd_got', { d: whenOf(got) }))}</small>` : ''}
            ${isNew ? `<button type="button" class="mi-btn ghost small mi-upd-ok" data-act="upd-seen" data-id="${esc(u.id)}">✓ ${esc(T('upd_ok'))}</button>` : ''}</div>` : '';
        return `<div class="mi-upd-ev">${dateTile(u, prev)}<article class="mi-upd${isNew ? ' new' : ''}${open ? ' open' : ''}">
            <button type="button" class="mi-upd-head" data-act="upd-open" data-id="${esc(u.id)}" aria-expanded="${open}"><i class="mi-upd-ic" style="--c:${color}" aria-hidden="true">${svg(icon)}</i><span class="mi-upd-tx"><small>${esc(T(`upd_t_${topic}`))} · ${esc(hour)}<span class="mi-sr"> · ${esc(dateOf(u.at))}</span></small><strong>${marked(u.title)}</strong></span>${isNew ? `<i class="mi-upd-dot" aria-hidden="true"></i><span class="mi-sr">${esc(T('upd_nw'))}</span>` : ''}</button>
            ${more}</article></div>`;
    }
    const filtering = () => Q.chip !== 'all' || Q.when !== 'all' || !!Q.q.trim();
    const countText = (n) => (n === 1 ? T('upd_n1') : tt('upd_n', { n }));
    function results() {
        const shown = shownList();
        if (!shown.length) {
            if (Q.chip === 'new' && Q.when === 'all' && !Q.q.trim()) return `<p class="mi-muted mi-upd-msg">${esc(T('upd_none_new'))}</p>`;
            return `<p class="mi-muted mi-upd-msg" role="status">${esc(T('upd_none_found'))}</p><button type="button" class="mi-btn ghost mi-upd-reset" data-act="upd-clear">${esc(T('upd_clear'))}</button>`;
        }
        const line = !filtering() ? '' : `<p class="mi-muted mi-upd-count" role="status">${esc(Q.q.trim() ? tt('upd_with', { n: countText(shown.length), q: Q.q.trim() }) : countText(shown.length))}</p>`;
        return `${line}<div class="mi-upd-list">${shown.map((u, i) => card(u, shown[i - 1])).join('')}</div>`;
    }
    function view() {
        const back = `<div class="mi-backbar" style="padding:0 0 .1rem"><button type="button" class="mi-btn ghost small" data-act="me-back">‹ ${esc(T('back'))}</button></div>`;
        let body;
        if (!Q.loaded && !Q.error) body = `<p class="mi-muted mi-upd-msg" role="status">${esc(T('upd_loading'))}</p>`;
        else if (Q.error && !Q.list.length) body = `<p class="mi-err" role="alert">${esc(T('upd_e_load'))}</p><button type="button" class="mi-btn ghost" data-act="upd-retry">${esc(T('upd_retry'))}</button>`;
        else if (!Q.list.length) body = `<p class="mi-muted mi-upd-msg">${esc(T('upd_empty'))}</p>`;
        else {
            const news = unread();
            const seen1 = []; Q.list.forEach((u) => { const k = topicOf(u)[0]; if (!seen1.includes(k)) seen1.push(k); }); // los temas, del que cambió más reciente al más viejo
            const chip = (k, label, color) => `<button type="button" class="mi-upd-chip" data-act="upd-chip" data-v="${k}" aria-pressed="${Q.chip === k ? 'true' : 'false'}">${color ? `<i style="--c:${color}" aria-hidden="true"></i>` : ''}${esc(label)}</button>`;
            const on = Q.when === 'all' ? 0 : 1;
            body = `<div class="mi-upd-find">${svg(ICON.find, 18)}<input id="mi-upd-q" type="text" inputmode="search" enterkeyhint="search" data-upd="q" maxlength="60" autocomplete="off" autocapitalize="off" aria-label="${esc(T('upd_find'))}" placeholder="${esc(T('upd_find'))}" value="${esc(Q.q)}"><button type="button" data-act="upd-qx" aria-label="${esc(T('upd_qx'))}"${Q.q ? '' : ' hidden'}>${svg(ICON.x, 16)}</button></div>
                <div class="mi-upd-chips" role="group" aria-label="${esc(T('upd_chips'))}">${chip('all', T('upd_all'))}${news || Q.chip === 'new' ? chip('new', tt('upd_new_f', { n: news })) : ''}${seen1.map((k) => chip(k, T(`upd_t_${k}`), TOPICS.find((x) => x[0] === k)[1])).join('')}</div>
                <div class="mi-upd-tools"><button type="button" class="mi-actf-pill${on ? ' on' : ''}" data-act="upd-filters" aria-haspopup="dialog">${svg(ICON.filter, 17)}<span>${esc(on ? tt('upd_filters_n', { n: on }) : T('upd_filters'))}</span></button>${news ? `<button type="button" class="mi-actf-pill" data-act="upd-seen-all">${svg(ICON.checks, 17)}<span>${esc(T('upd_all_seen'))}</span></button>` : ''}</div>
                <div id="mi-upd-res">${results()}</div>`;
        }
        return `<main class="mi-main">${back}${body}</main>`;
    }
    // La hoja «Filtros»: cuándo salió (o entre dos fechas)
    function modal(m) {
        if (m.type !== 'upd-filters') return '';
        const chips = WHENS.map((k) => `<button type="button" class="mi-actf-c${Q.when === k ? ' on' : ''}" data-act="upd-when" data-v="${k}" aria-pressed="${Q.when === k ? 'true' : 'false'}"><span>${esc(T(`upd_w_${k}`))}</span></button>`).join('');
        const range = Q.when === 'range' ? `<div class="mi-actf-range"><label>${esc(T('upd_from'))}<input id="mi-upd-from" type="date" data-upd="from" value="${esc(Q.from)}"></label><label>${esc(T('upd_to'))}<input id="mi-upd-to" type="date" data-upd="to" value="${esc(Q.to)}"></label></div>` : '';
        return `<div class="mi-modal-bg mi-act-bg" role="presentation"><button type="button" class="mi-act-scrim" data-act="modal-close" aria-label="${esc(T('upd_close'))}"></button><div class="mi-modal mi-act-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('upd_filters'))}"><div class="mi-act-grab" aria-hidden="true"></div>
            <div class="mi-actf-head"><h2>${esc(T('upd_filters'))}</h2><button type="button" class="mi-actf-close" data-act="modal-close" aria-label="${esc(T('upd_close'))}">${svg(ICON.x, 18)}</button></div>
            <h3 class="mi-actf-h">${esc(T('upd_when'))}</h3><div class="mi-actf-cs">${chips}</div>${range}
            <div class="row mi-actf-foot"><button type="button" class="mi-btn ghost" data-act="upd-clear">${esc(T('upd_clear'))}</button><button type="button" class="mi-btn" data-act="modal-close">${esc(tt('upd_see', { n: shownList().length }))}</button></div></div></div>`;
    }
    // escribir en el buscador solo repinta los resultados: el teclado no se cierra
    function paintResults() {
        const box = document.getElementById('mi-upd-res'); if (box) box.innerHTML = results();
        const x = document.querySelector('[data-act="upd-qx"]'); if (x) x.hidden = !Q.q;
    }
    function input(event) {
        const t = event.target;
        if (!t.dataset || t.dataset.upd !== 'q') return false;
        Q.q = t.value; paintResults(); return true;
    }
    function change(event) {
        const t = event.target; const k = t.dataset ? t.dataset.upd : '';
        if (k !== 'from' && k !== 'to') return false;
        Q[k] = t.value; H.render(); return true;
    }
    function click(act, el) {
        if (act === 'upd-chip') { Q.chip = Q.chip === el.dataset.v ? 'all' : el.dataset.v; H.render(); return; }
        if (act === 'upd-filters') { S.modal = { type: 'upd-filters' }; H.render(); return; }
        if (act === 'upd-when') { if (WHENS.includes(el.dataset.v)) Q.when = el.dataset.v; H.render(); return; }
        if (act === 'upd-qx') { Q.q = ''; const i = document.getElementById('mi-upd-q'); if (i) { i.value = ''; i.focus({ preventScroll: true }); } paintResults(); return; }
        if (act === 'upd-clear') { clearFilters(); S.modal = null; H.render(); return; }
        if (act === 'upd-open') { const id = Number(el.dataset.id); Q.open = Q.open.includes(id) ? Q.open.filter((x) => x !== id) : [...Q.open, id]; H.render(); document.querySelector(`.mi-upd-head[data-id="${id}"]`)?.focus({ preventScroll: true }); return; }
        if (act === 'upd-seen') { markRead(Number(el.dataset.id)); H.render(); return; }
        if (act === 'upd-seen-all') { markAll(); H.render(); return; }
        if (act === 'upd-retry') { Q.error = false; Q.loaded = false; H.render(); load(); }
    }
    // al cerrar sesión se olvida lo leído de la lista (lo «visto» queda en el aparato)
    function reset() { Q.list = []; Q.latest = ''; Q.loaded = false; Q.busy = false; Q.error = false; Q.at = 0; clearFilters(); Q.open = []; }
    return { row, view, modal, input, change, enter, click, reset, unread };
};
})();
