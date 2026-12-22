// ---------------------------------------------------------------------------
// App 1 (la del equipo) · «Marcadores»: el espejo, en el celular, del icono Marcadores de la Web (Dashboard.js › «Mis accesos»). Una sola persona, los MISMOS datos y las mismas rutas
// que la Web (/api/me/favorite-views y /api/me/screen-visits); lo único aparte es que cada lugar ve solo lo que puede abrir: la Web lista las pantallas de la Web y la App lista las
// suyas (los archivos AppXxx.html). El servidor las separa con ?surface=app (las visitas) y aquí se filtran los favoritos por el nombre del archivo.
//
// Lo carga AppConfig.js en cada pantalla AppXxx.html (igual que SessionGuard.js), así que NO hay que tocar las 42 pantallas. Hace tres cosas:
//   1. En una pantalla suelta (AppSeguridad, AppRegistros…): cuenta la visita (una vez cada 10 minutos por pantalla) y, si la persona tiene el icono Marcadores en su árbol, pone una ★ en el
//      encabezado para guardar / quitar ESA pantalla de sus favoritos («★ Guardar esta pantalla» de la Web).
//   2. En Inicio: AppInicio.js llama a AppBookmarks.open() desde «Marcadores» del menú ☰ y sale la hoja «Mis accesos»: «Los que más uso» (las 5 que más abre, últimos 30 días, cada una con
//      su ★), «Mis favoritos» (buscador si hay más de 6; «Editar» con ↑ ↓ ✎ ✕) y «Borrar mi historial».
//   3. Sin señal: lo último que se supo se guarda en este celular (por persona) y se muestra al instante; guardar / quitar / ordenar / renombrar / borrar el historial pasan por la cola sin
//      internet (AppOfflineSync.offlineAwareFetch) y se suben solos al volver la señal. CONTAR una visita NO se encola a propósito: perder un conteo no importa y así no se llena de
//      «cambios pendientes» la lista de lo que espera señal.
//
// Quién lo ve: la hoja «Marcadores» del árbol (btn-marcadores). Inicio calcula si la persona la tiene (con contrato, Estatus y «bloqueado, no oculto» incluidos) y lo recuerda en
// localStorage (sgn_bm_gate) para que las pantallas sueltas sepan si pintan la ★ sin volver a calcularlo.
//
// Va en public/ y en FILES de mobile-app/sync-web-assets.js (el build del APK lo copia a mobile-app/www). Los estilos (.abm-*) están en AppInicio.css.
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    if (window.AppBookmarks) return;

    const FAV_API = '/api/me/favorite-views';
    const VISIT_API = '/api/me/screen-visits';
    const CACHE_KEY = 'sgn_bm_cache';
    const GATE_KEY = 'sgn_bm_gate';
    const SEEN_KEY = 'sgn_screen_visits_seen'; // por persona: si otra cuenta entra en este mismo celular, sus visitas se cuentan aparte
    const SEEN_GAP_MS = 10 * 60 * 1000;
    const SEARCH_OVER = 6; // buscador solo si hay más de 6 favoritos
    const APP_FILE = /^App[A-Z0-9][A-Za-z0-9_]*\.html$/; // las pantallas de la App 1 (la Web usa los demás archivos)
    const HOME_FILES = ['AppInicio.html', 'AppAdminInicio.html', 'AppLlamada.html']; // Inicio y la llamada no son pantallas para guardar
    const page = (location.pathname.split('/').pop() || '').split('?')[0];

    const url = (path) => (typeof window.apiUrl === 'function' ? window.apiUrl(path) : path);
    const lang = () => (localStorage.getItem('lang') === 'es' ? 'es' : 'en');
    const isAppHref = (href) => APP_FILE.test(String(href || '').split(/[?#]/)[0]);
    const norm = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const seenKey = () => `${SEEN_KEY}:${ownerId()}`;
    const ownerId = () => { try { const o = JSON.parse(localStorage.getItem('sgn_offline_owner') || 'null'); return o && o.userId ? String(o.userId) : ''; } catch { return ''; } };

    // ---- textos: el traductor de la pantalla (t) y, si a esa pantalla le falta alguna clave, el diccionario cargado aquí ----
    let tFn = null;
    let notifyFn = null;
    let labelFn = null;
    let extraDict = null;
    const lookup = (dict, key) => key.split('.').reduce((obj, part) => (obj ? obj[part] : undefined), dict);
    function tr(key, params) {
        let value;
        const fn = typeof tFn === 'function' ? tFn : (typeof window.t === 'function' ? window.t : null);
        if (fn) { try { value = fn(key, params || {}); } catch { value = undefined; } }
        if (typeof value !== 'string' || value === key) {
            value = extraDict ? lookup(extraDict, key) : undefined;
            if (typeof value === 'string' && params) value = value.replace(/\{(\w+)\}/g, (m, name) => (params[name] !== undefined ? params[name] : m));
        }
        return typeof value === 'string' ? value : key;
    }
    async function ensureDict(force) {
        if (extraDict || (!force && tr('main.bmStarOn') !== 'main.bmStarOn')) return;
        try {
            const res = await fetch(`i18n/${lang()}.json`);
            if (res.ok) extraDict = await res.json();
        } catch { /* sin el archivo: los textos salen como la clave y nada se rompe */ }
    }
    function notify(message) {
        if (typeof notifyFn === 'function') { notifyFn(message); return; }
        if (typeof window.showToast === 'function') { try { window.showToast(message); return; } catch { /* sigue con el aviso propio */ } }
        const node = document.createElement('div');
        node.className = 'abm-toast';
        node.setAttribute('role', 'status');
        node.textContent = message;
        document.body.appendChild(node);
        setTimeout(() => node.remove(), 3500);
    }

    // ---- lo último que se supo, por persona (para abrir sin señal) ----
    const S = { views: null, top: null, offline: false, editing: false, query: '', confirmId: null, confirmClear: false, renamingId: null };
    function readCache() {
        try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && ownerId() && c.u === ownerId() ? c : null; } catch { return null; }
    }
    function writeCache(patch) {
        const u = ownerId();
        if (!u) return;
        const base = readCache() || { u, views: [], top: [] };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...base, ...patch, u, at: Date.now() })); } catch { /* sin almacenamiento: solo se pierde el «sin señal» */ }
    }
    function gateOk() {
        try { const g = JSON.parse(localStorage.getItem(GATE_KEY) || 'null'); return !!(g && g.ok && ownerId() && g.u === ownerId()); } catch { return false; }
    }

    // ---- los datos ----
    const appViews = () => (S.views || []).filter((v) => !v.tableKey && isAppHref(v.href));
    const favFor = (href) => appViews().find((v) => v.href === href) || null;
    async function getJson(path) {
        const res = await fetch(url(path), { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }
    async function loadViews() {
        try {
            const data = await getJson(FAV_API);
            S.views = Array.isArray(data.views) ? data.views : [];
            S.offline = false;
            writeCache({ views: S.views });
        } catch {
            if (S.views === null) { const c = readCache(); S.views = c && Array.isArray(c.views) ? c.views : []; }
            S.offline = true;
        }
    }
    async function loadTop() {
        try {
            const data = await getJson(`${VISIT_API}?limit=5&surface=app`);
            S.top = Array.isArray(data.top) ? data.top : [];
            writeCache({ top: S.top });
        } catch {
            if (S.top === null) { const c = readCache(); S.top = c && Array.isArray(c.top) ? c.top : []; }
            S.offline = true;
        }
    }
    // Una escritura: con la cola sin internet si existe en la pantalla (todas las de la App la cargan); si no, un fetch normal.
    async function write(method, path, body, description, recordKey) {
        const options = { method, credentials: 'include', headers: { 'Content-Type': 'application/json' } };
        if (body !== undefined) options.body = JSON.stringify(body);
        const sync = window.SgnOfflineSync;
        if (sync && typeof sync.offlineAwareFetch === 'function') return sync.offlineAwareFetch(path, options, description, recordKey, null, { rejectable: true });
        const res = await fetch(url(path), options);
        return { ok: res.ok, status: res.status, body: await res.json().catch(() => ({})), queued: false };
    }
    const describe = (name) => `${tr('main.bookmarks')} · ${name}`;
    function afterChange() {
        writeCache({ views: S.views, top: S.top || [] });
        if (sheet) render();
        paintStar();
    }
    function screenName(href, stored) {
        const file = String(href || '').split(/[?#]/)[0];
        let label = '';
        if (typeof labelFn === 'function') { try { label = labelFn(file) || ''; } catch { label = ''; } }
        return label || stored || file.replace(/\.html$/, '');
    }

    // ---- guardar / quitar / ordenar / renombrar / borrar el historial ----
    async function saveScreen(href, label) {
        const name = String(label || '').trim().slice(0, 80) || href.replace(/\.html$/, '');
        let result;
        try { result = await write('POST', FAV_API, { name, href, tableKey: '', screenLabel: name, onBar: false }, describe(name), `bm:${href}`); } catch { notify(tr('admin.saveError')); return; }
        if (result.queued) {
            S.views = [...(S.views || []), { id: -Date.now(), pending: true, name, href, tableKey: '', screenLabel: name, onBar: false }];
            notify(tr('main.bmQueued'));
        } else if (result.ok) {
            S.views = Array.isArray(result.body.views) ? result.body.views : S.views;
            notify(result.status === 200 ? tr('main.bmAlready') : tr('main.bmAdded', { name }));
        } else {
            notify(result.status === 409 ? tr('main.favMax') : tr('admin.saveError'));
            return;
        }
        afterChange();
    }
    async function removeFav(view) {
        if (view.pending) { notify(tr('main.bmWaitSync')); return; }
        const before = S.views;
        S.confirmId = null;
        S.views = (before || []).filter((v) => v.id !== view.id);
        afterChange();
        let result;
        try { result = await write('DELETE', `${FAV_API}/${view.id}`, undefined, describe(view.name), `bm:${view.href}`); } catch { S.views = before; afterChange(); notify(tr('admin.saveError')); return; }
        if (result.queued) { notify(tr('main.bmQueued')); return; }
        if (result.ok || result.status === 404) {
            if (Array.isArray(result.body.views)) S.views = result.body.views;
            afterChange();
            notify(tr('main.bmRemoved', { name: view.name }));
            return;
        }
        S.views = before;
        afterChange();
        notify(tr('admin.saveError'));
    }
    const toggleStar = (href, label) => { const fav = favFor(href); return fav ? removeFav(fav) : saveScreen(href, label); };
    async function moveFav(view, delta, shown) {
        const at = shown.findIndex((v) => v.id === view.id);
        const other = shown[at + delta];
        if (!other) return;
        if (view.pending || other.pending) { notify(tr('main.bmWaitSync')); return; }
        const before = S.views || [];
        const ids = before.filter((v) => !v.pending).map((v) => v.id);
        const a = ids.indexOf(view.id);
        const b = ids.indexOf(other.id);
        [ids[a], ids[b]] = [ids[b], ids[a]];
        S.views = ids.map((id) => before.find((v) => v.id === id)).concat(before.filter((v) => v.pending));
        afterChange();
        let result;
        try { result = await write('PUT', `${FAV_API}/order`, { order: ids }, describe(view.name), 'bm:order'); } catch { S.views = before; afterChange(); notify(tr('admin.saveError')); return; }
        if (result.queued) { notify(tr('main.bmQueued')); return; }
        if (result.ok) { if (Array.isArray(result.body.views)) S.views = result.body.views; afterChange(); return; }
        S.views = before;
        afterChange();
        notify(tr('admin.saveError'));
    }
    async function renameFav(view, name) {
        S.renamingId = null;
        const clean = String(name || '').trim().slice(0, 80);
        if (!clean || clean === view.name) { render(); return; }
        if (view.pending) { notify(tr('main.bmWaitSync')); render(); return; }
        const before = S.views || [];
        S.views = before.map((v) => (v.id === view.id ? { ...v, name: clean } : v));
        afterChange();
        let result;
        try { result = await write('PUT', `${FAV_API}/${view.id}`, { name: clean }, describe(clean), `bm:${view.href}`); } catch { S.views = before; afterChange(); notify(tr('admin.saveError')); return; }
        if (result.queued) { notify(tr('main.bmQueued')); return; }
        if (result.ok) { if (Array.isArray(result.body.views)) S.views = result.body.views; afterChange(); notify(tr('main.bmRenamed')); return; }
        S.views = before;
        afterChange();
        notify(tr('admin.saveError'));
    }
    async function clearTop() {
        S.confirmClear = false;
        const before = S.top;
        S.top = [];
        try { sessionStorage.removeItem(seenKey()); } catch { /* ignore */ }
        afterChange();
        let result;
        try { result = await write('DELETE', `${VISIT_API}?surface=app`, undefined, describe(tr('main.bmClear')), 'bm:visits'); } catch { S.top = before; afterChange(); notify(tr('admin.saveError')); return; }
        if (result.queued) { notify(tr('main.bmQueued')); return; }
        if (result.ok) { notify(tr('main.bmCleared')); return; }
        S.top = before;
        afterChange();
        notify(tr('admin.saveError'));
    }

    // ---- pantallas sueltas: contar la visita y la ★ del encabezado ----
    // El título de la pantalla en el idioma de AHORA: si el encabezado trae su clave (data-i18n) se traduce aquí; así no se guarda el texto en inglés que trae el HTML antes de que la pantalla cargue su idioma.
    function screenLabel() {
        const head = document.querySelector('.home-subscreen-header h2, .home-subscreen-header h1');
        const key = head && head.dataset ? head.dataset.i18n : '';
        const translated = key ? tr(key) : '';
        const text = translated && translated !== key ? translated : (head && head.textContent.trim()) || document.title || page.replace(/\.html$/, '');
        return String(text).replace(/\s+/g, ' ').trim().slice(0, 120);
    }
    async function noteVisit() {
        let seen = {};
        try { seen = JSON.parse(sessionStorage.getItem(seenKey()) || '{}') || {}; } catch { seen = {}; }
        if (seen[page] && Date.now() - seen[page] < SEEN_GAP_MS) return;
        seen[page] = Date.now();
        try { sessionStorage.setItem(seenKey(), JSON.stringify(seen)); } catch { /* sin almacenamiento: el servidor igual cuenta una cada 10 minutos */ }
        const headKey = (document.querySelector('.home-subscreen-header h2, .home-subscreen-header h1') || {}).dataset;
        if (headKey && headKey.i18n && tr(headKey.i18n) === headKey.i18n) await ensureDict(true); // la pantalla aún no cargó su idioma: se pide aquí el diccionario
        fetch(url(VISIT_API), {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ href: page, screenLabel: screenLabel(), pathLabel: '' }),
        }).catch(() => { /* sin red: esta visita no se cuenta y no pasa nada */ });
    }
    let starBtn = null;
    function paintStar() {
        if (!starBtn) return;
        const fav = favFor(page);
        const text = tr(fav ? 'main.bmStarOff' : 'main.bmStarOn');
        starBtn.classList.toggle('on', !!fav);
        starBtn.setAttribute('aria-pressed', String(!!fav));
        starBtn.setAttribute('aria-label', text);
        starBtn.title = text;
        const icon = starBtn.querySelector('i');
        if (icon) icon.className = `bx ${fav ? 'bxs-star' : 'bx-star'}`;
    }
    function injectStar() {
        if (starBtn && document.contains(starBtn)) return;
        let host = document.querySelector('.home-carga-header-top');
        if (!host) {
            host = [...document.querySelectorAll('.home-subscreen-header:not(.home-carga-header)')].find((h) => h.querySelector('.home-subscreen-back')) || null;
        }
        if (!host) return;
        starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'home-subscreen-back abm-star-btn';
        starBtn.dataset.helpKey = 'appBmStar';
        starBtn.innerHTML = '<i class="bx bx-star" aria-hidden="true"></i>';
        starBtn.addEventListener('click', () => toggleStar(page, screenLabel()));
        host.appendChild(starBtn);
        const c = readCache();
        if (S.views === null && c) S.views = c.views || []; // se pinta ya con lo último que se supo
        paintStar();
    }
    async function initScreen() {
        if (!APP_FILE.test(page) || HOME_FILES.includes(page) || document.querySelector('.home-header')) return;
        if (location.search) return; // una pantalla abierta con datos (?caso=…) ni se cuenta ni se guarda sin ellos
        setTimeout(noteVisit, 1800);
        await ensureDict();
        const start = async () => {
            if (!gateOk() || !document.querySelector('.home-subscreen-header')) return;
            injectStar();
            await loadViews();
            paintStar();
        };
        setTimeout(start, 600);
    }

    // ---- Inicio: la hoja «Mis accesos» ----
    let overlay = null;
    let sheet = null;
    let body = null;
    let askTimer = null;
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    const icon = (name) => { const i = el('i', `bx ${name}`); i.setAttribute('aria-hidden', 'true'); return i; };
    function txt(main, sub) {
        const box = el('span', 'abm-txt');
        box.appendChild(el('b', '', main));
        if (sub) box.appendChild(el('small', '', sub));
        return box;
    }
    function iconButton(className, iconName, label, helpKey, onClick) {
        const btn = el('button', className);
        btn.type = 'button';
        btn.setAttribute('aria-label', label);
        btn.title = label;
        if (helpKey) btn.dataset.helpKey = helpKey;
        btn.appendChild(icon(iconName));
        btn.addEventListener('click', (event) => { event.stopPropagation(); onClick(event); });
        return btn;
    }
    function goTo(href) {
        close();
        window.location.href = href;
    }
    function armAsk(set) { // «¿Quitar?»: el segundo toque confirma; si no, a los 3 s vuelve a lo de antes
        clearTimeout(askTimer);
        askTimer = setTimeout(() => { set(); render(); }, 3000);
    }

    function topSection() {
        const sec = el('section', 'abm-sec');
        sec.dataset.helpKey = 'bmTop';
        const head = el('h4', 'abm-h');
        head.append(el('span', '', tr('main.bmTopTitle')), el('small', '', tr('main.bmTopDays', { n: 30 })));
        sec.appendChild(head);
        if (S.top === null) { sec.appendChild(el('p', 'abm-empty', tr('main.bmLoading'))); return sec; }
        if (!S.top.length) { sec.appendChild(el('p', 'abm-empty', tr('main.bmTopEmpty'))); return sec; }
        const list = el('ul', 'abm-list');
        S.top.forEach((item) => {
            const name = screenName(item.href, item.screenLabel);
            const fav = favFor(item.href);
            const li = el('li', 'abm-row');
            const go = el('button', 'abm-go');
            go.type = 'button';
            go.append(icon('bx-window-alt'), txt(name, tr(item.count === 1 ? 'main.bmTimesOne' : 'main.bmTimes', { n: item.count })));
            go.addEventListener('click', () => goTo(item.href));
            const star = iconButton(`abm-star${fav ? ' on' : ''}`, fav ? 'bxs-star' : 'bx-star', tr(fav ? 'main.bmStarOff' : 'main.bmStarOn'), 'bmStar', () => toggleStar(item.href, name));
            star.setAttribute('aria-pressed', String(!!fav));
            li.append(go, star);
            list.appendChild(li);
        });
        sec.appendChild(list);
        const clear = el('button', `abm-link${S.confirmClear ? ' abm-ask' : ''}`, tr(S.confirmClear ? 'main.bmClearAsk' : 'main.bmClear'));
        clear.type = 'button';
        clear.dataset.helpKey = 'bmClear';
        clear.addEventListener('click', () => {
            if (!S.confirmClear) { S.confirmClear = true; armAsk(() => { S.confirmClear = false; }); render(); return; }
            clearTimeout(askTimer);
            clearTop();
        });
        sec.appendChild(clear);
        return sec;
    }

    function favRow(view, shown) {
        const li = el('li', `abm-row${S.editing ? ' editing' : ''}${view.pending ? ' pending' : ''}`);
        const name = view.name || screenName(view.href, view.screenLabel);
        const stored = screenName(view.href, view.screenLabel);
        const sub = view.pending ? tr('main.bmPending') : (stored && stored !== name ? stored : '');
        if (!S.editing) {
            const go = el('button', 'abm-go');
            go.type = 'button';
            go.append(icon('bxs-star'), txt(name, sub));
            go.addEventListener('click', () => goTo(view.href));
            li.appendChild(go);
            return li;
        }
        if (S.renamingId === view.id) {
            const input = el('input', 'abm-rename');
            input.type = 'text';
            input.maxLength = 80;
            input.value = view.name;
            input.setAttribute('aria-label', tr('main.bmRename'));
            let done = false;
            const commit = () => { if (done) return; done = true; renameFav(view, input.value); };
            input.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') { event.preventDefault(); commit(); }
                if (event.key === 'Escape') { done = true; S.renamingId = null; render(); }
            });
            input.addEventListener('blur', commit);
            li.appendChild(input);
            setTimeout(() => { input.focus(); input.select(); }, 0);
            return li;
        }
        const at = shown.findIndex((v) => v.id === view.id);
        const ctl = el('span', 'abm-ctl');
        const up = iconButton('abm-ico', 'bx-chevron-up', tr('main.bmUp'), 'bmMove', () => moveFav(view, -1, shown));
        up.disabled = at <= 0;
        const down = iconButton('abm-ico', 'bx-chevron-down', tr('main.bmDown'), 'bmMove', () => moveFav(view, 1, shown));
        down.disabled = at >= shown.length - 1;
        const rename = iconButton('abm-ico', 'bx-pencil', tr('main.bmRename'), 'bmRename', () => { S.renamingId = view.id; S.confirmId = null; render(); });
        const asking = S.confirmId === view.id;
        const del = iconButton(`abm-ico${asking ? ' abm-ask' : ''}`, asking ? 'bx-check' : 'bx-x', tr(asking ? 'main.bmRemoveAsk' : 'main.bmRemove'), 'bmRemove', () => {
            if (!asking) { S.confirmId = view.id; armAsk(() => { S.confirmId = null; }); render(); return; }
            clearTimeout(askTimer);
            removeFav(view);
        });
        ctl.append(up, down, rename, del);
        li.append(el('span', 'abm-edit-name', name), ctl);
        return li;
    }

    function favsSection() {
        const sec = el('section', 'abm-sec');
        sec.dataset.helpKey = 'appBmFavs';
        const list = appViews();
        const head = el('h4', 'abm-h');
        head.appendChild(el('span', '', `${tr('main.bmFavsTitle')}${list.length ? ` (${list.length})` : ''}`));
        if (list.length) {
            const edit = el('button', 'abm-edit', tr(S.editing ? 'main.bmDone' : 'main.bmEdit'));
            edit.type = 'button';
            edit.dataset.helpKey = 'appBmEdit';
            edit.setAttribute('aria-pressed', String(S.editing));
            edit.addEventListener('click', () => { S.editing = !S.editing; S.confirmId = null; S.renamingId = null; render(); });
            head.appendChild(edit);
        }
        sec.appendChild(head);
        if (S.views === null) { sec.appendChild(el('p', 'abm-empty', tr('main.bmLoading'))); return sec; }
        if (!list.length) { sec.appendChild(el('p', 'abm-empty', tr('main.bmAppFavsEmpty'))); return sec; }
        if (list.length > SEARCH_OVER) {
            const label = el('label', 'abm-search');
            label.dataset.helpKey = 'bmSearch';
            const input = el('input', 'abm-search-input');
            input.type = 'search';
            input.value = S.query;
            input.placeholder = tr('main.bmSearch');
            input.setAttribute('aria-label', tr('main.bmSearch'));
            input.addEventListener('input', () => { S.query = input.value; render(true); });
            label.append(icon('bx-search'), input);
            sec.appendChild(label);
        }
        const q = norm(S.query.trim());
        const shown = q ? list.filter((v) => norm(`${v.name} ${v.screenLabel}`).includes(q)) : list;
        if (!shown.length) { sec.appendChild(el('p', 'abm-empty', tr('main.bmNoMatch'))); return sec; }
        const ul = el('ul', 'abm-list');
        shown.forEach((view) => ul.appendChild(favRow(view, shown)));
        sec.appendChild(ul);
        return sec;
    }

    function render(keepSearchFocus) {
        if (!body) return;
        const keep = body.scrollTop;
        body.textContent = '';
        if (S.offline) body.appendChild(el('p', 'abm-note', tr('main.bmOfflineShown')));
        body.append(topSection(), favsSection());
        body.scrollTop = keep;
        if (keepSearchFocus) {
            const input = body.querySelector('.abm-search-input');
            if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
        }
    }
    function close() {
        clearTimeout(askTimer);
        if (overlay) overlay.remove();
        overlay = null; sheet = null; body = null;
        S.editing = false; S.query = ''; S.confirmId = null; S.confirmClear = false; S.renamingId = null;
    }
    function open(options) {
        const opts = options || {};
        if (typeof opts.t === 'function') tFn = opts.t;
        if (typeof opts.notify === 'function') notifyFn = opts.notify;
        if (typeof opts.labelFor === 'function') labelFn = opts.labelFor;
        close();
        const c = readCache();
        if (S.views === null && c) S.views = c.views || [];
        if (S.top === null && c) S.top = c.top || [];
        overlay = el('div', 'home-sheet-overlay abm-overlay');
        overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
        sheet = el('div', 'home-sheet abm-sheet');
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        sheet.setAttribute('aria-labelledby', 'abm-title');
        const title = el('h3', 'home-sheet-title', tr('main.bmTitle'));
        title.id = 'abm-title';
        const closeBtn = iconButton('abm-close', 'bx-x', tr('main.bmClose'), null, close);
        body = el('div', 'abm-scroll');
        sheet.append(el('div', 'home-sheet-handle'), closeBtn, title, el('p', 'home-sheet-subtitle', tr('main.bmSub')), body);
        overlay.appendChild(sheet);
        document.body.appendChild(overlay);
        render();
        Promise.all([loadViews(), loadTop()]).then(() => { if (overlay) render(); });
    }

    // Cuando la cola sin internet cambia (se encoló algo o se subió todo al volver la señal): se vuelve a leer lo del servidor para que lo «pendiente» pase a ser lo guardado de verdad.
    document.addEventListener('sgn:offline-queue-changed', () => {
        if (sheet) Promise.all([loadViews(), loadTop()]).then(() => { if (sheet) render(); });
        else if (starBtn && gateOk()) loadViews().then(paintStar);
    });
    window.AppBookmarks = { open, close, noteVisit, isAppHref };
    const boot = () => { initScreen(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
