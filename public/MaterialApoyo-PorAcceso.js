// ---------------------------------------------------------------------------
// Material de apoyo › «Por Acceso» (Daniel, 2026-12-02: «por acceso, por actividad, por pantalla, donde siempre que le dé clic me explique todo lo que tengo activo, dependiendo qué seleccione»):
//   · A la izquierda, el menú de la persona TAL COMO LO TIENE: cada apartado (Catálogos, Operaciones, Gestión…) con sus pantallas (Dashboard.getAreaAccessTree). Las que no tiene salen bloqueadas (candado), no escondidas.
//   · A la derecha, la explicación de lo que elija, a cualquier nivel:
//       - un APARTADO: cuántas pantallas tiene de ese apartado, y cada una desplegable con su explicación (se lee al abrirla), más las bloqueadas con «Pedir este acceso»;
//       - una PANTALLA: sus elementos (barra de herramientas, filtros, columnas, botones, campos) con los textos del Modo ayuda, y debajo de la pantalla en el menú sus grupos para ver solo uno;
//       - una pantalla BLOQUEADA: dice que no la tiene y deja pedirla por Soporte (la Mesa de ayuda compara accesos y se lo pide a su administrador).
//   · La lectura de cada pantalla es de ScreenExplain.js (la misma de «Por Pantalla»): lo que su árbol no le dio no existe en la pantalla y por eso no sale. No guarda nada.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SELF = 'MaterialApoyo-PorAcceso.html';
const state = { q: '', showLocked: true, cats: [], sel: null, group: '', open: new Set(), groupsOf: new Map(), token: 0 };

// Los apartados del menú con sus pantallas: [{ id, label, icon, screens: [{ href, label, icon, allowed, catId, catLabel }] }] (sin esta misma pantalla y sin repetidas).
function loadTree() {
    const seen = new Set();
    return (Dashboard.getAreaAccessTree() || []).map((cat) => {
        // el nombre libre (un registro o análisis propio, un reporte guardado) viene en `label` y SIN clave de traducción: igual que el menú, gana el literal (t(undefined) tira un error y deja la pantalla en blanco)
        const catLabel = cat.label || t(cat.labelKey, cat.labelParams || {});
        const screens = [];
        (cat.submenu || []).forEach((s) => {
            if (s.href.split('?')[0] === SELF || seen.has(s.href)) return;
            seen.add(s.href);
            screens.push({ href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt', allowed: !!s.allowed, catId: cat.id, catLabel });
        });
        screens.sort((a, b) => Number(b.allowed) - Number(a.allowed)); // primero las que sí tiene (el orden del menú se conserva dentro de cada grupo)
        return { id: cat.id, label: catLabel, icon: cat.icon || 'bx-folder', screens };
    }).filter((c) => c.screens.length);
}
const findScreen = (href) => { for (const c of state.cats) { const s = c.screens.find((x) => x.href === href); if (s) return s; } return null; };
const findCat = (id) => state.cats.find((c) => c.id === id) || null;
const canAsk = () => !!(Dashboard.hasNotificationTabPermission && Dashboard.hasNotificationTabPermission('soporte') && Dashboard.openSupportRequest);

// ----------------------------------------------------------------------------------------------------------------------------------------------- izquierda
function treeHtml() {
    const q = state.q.trim().toLowerCase();
    const blocks = state.cats.map((cat) => {
        const have = cat.screens.filter((s) => s.allowed).length;
        const visible = cat.screens.filter((s) => (state.showLocked || s.allowed) && (!q || `${s.label} ${cat.label}`.toLowerCase().includes(q)));
        if (q && !visible.length) return '';          // con búsqueda solo salen los apartados que coinciden
        if (!state.showLocked && !have) return '';    // sin «mostrar lo que no tengo», un apartado sin nada activo no se dibuja (como en la barra lateral)
        const isOpen = state.open.has(cat.id) || !!q;
        const catOn = state.sel && state.sel.type === 'cat' && state.sel.id === cat.id;
        const screens = isOpen ? visible.map((s) => {
            const on = state.sel && state.sel.type === 'screen' && state.sel.href === s.href;
            const groups = on && s.allowed && state.groupsOf.get(s.href) ? state.groupsOf.get(s.href) : null;
            const groupsHtml = groups ? groups.map((g) => `<button type="button" class="pa-group${state.group === g.key ? ' on' : ''}" data-pa-group="${esc(g.key)}" data-help-key="paGrupo"><i class="bx ${esc(ScreenExplain.GROUP_ICON[g.key])}" aria-hidden="true"></i><span>${esc(t(`main.ppGroup_${g.key}`))}</span><small>${g.n}</small></button>`).join('') : '';
            return `<button type="button" class="pp-screen pa-screen${on ? ' on' : ''}${s.allowed ? '' : ' pa-locked'}" data-pa-screen="${esc(s.href)}" data-help-key="${s.allowed ? 'paPantalla' : 'paBloqueada'}" title="${s.allowed ? '' : esc(t('main.paLocked'))}"><i class="bx ${s.allowed ? esc(s.icon) : 'bx-lock-alt'}" aria-hidden="true"></i><span>${esc(s.label)}</span></button>${groupsHtml}`;
        }).join('') : '';
        return `<section class="pa-cat${isOpen ? ' open' : ''}"><button type="button" class="pa-cat-btn${catOn ? ' on' : ''}" data-pa-cat="${esc(cat.id)}" data-help-key="paApartado"><i class="bx ${esc(cat.icon)}" aria-hidden="true"></i><span>${esc(cat.label)}</span><small>${esc(t('main.paOf', { n: have, m: cat.screens.length }))}</small><i class="bx ${isOpen ? 'bx-chevron-up' : 'bx-chevron-down'} pa-chev" aria-hidden="true"></i></button>${screens}</section>`;
    }).join('');
    return blocks || `<p class="pp-empty">${esc(t('main.ppNoScreens'))}</p>`;
}
function renderTree() { const box = $('pa-list'); if (box) box.innerHTML = treeHtml(); }

// ------------------------------------------------------------------------------------------------------------------------------------------------ derecha
const headHtml = (icon, title, path, extra) => `<header class="pp-fhead"><span class="pp-badge" aria-hidden="true"><i class="bx ${esc(icon)}"></i></span><div><h3>${esc(title)}</h3><div class="pp-path">${esc(path)}</div></div>${extra || ''}</header>`;
const askButton = (s) => (canAsk() ? `<button type="button" class="btn btn-secondary pa-ask" data-pa-ask="${esc(s.href)}" data-help-key="paPedir">${esc(t('main.paAsk'))}</button>` : '');
const readFailed = (s) => `<article class="pp-ficha">${headHtml(s.icon, s.label, `${s.catLabel} › ${s.label}`, `<a class="btn btn-secondary pp-open" href="${esc(s.href)}">${esc(t('main.ppOpen'))}</a>`)}<p class="pp-empty">${esc(t('main.ppReadFailed'))}</p></article>`;

function lockedHtml(s) {
    return `<article class="pp-ficha pa-lockedcard" data-help-key="paBloqueada">${headHtml('bx-lock-alt', s.label, `${s.catLabel} › ${s.label}`, askButton(s) ? `<span class="pp-open">${askButton(s)}</span>` : '')}
        <p class="pa-lockmsg"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.paLockedMsg'))}</p></article>`;
}
const tourButton = (s) => `<button type="button" class="btn pp-tour" data-pa-tour="${esc(s.href)}" data-help-key="ppRecorrer">${esc(t('main.rpTourScreen'))}</button>`;
function screenBodyHtml(s, info) {
    const total = ScreenExplain.countOf(info);
    const only = state.group && info.groups[state.group] && info.groups[state.group].length ? state.group : '';
    const all = only ? `<p class="admin-hint"><button type="button" class="pa-link" data-pa-all>${esc(t('main.paSeeAll'))}</button></p>` : '';
    return `<article class="pp-ficha" data-help-key="ppFicha">${headHtml(s.icon, s.label, `${s.catLabel} › ${s.label}`, `${tourButton(s)}<a class="btn btn-secondary pp-open" href="${esc(s.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a>`)}
        ${info.description ? `<div class="pp-what"><div class="pp-q">${esc(t('main.tourWhat'))}</div><p>${esc(info.description)}</p></div>` : `<p class="admin-hint pp-nodesc">${esc(t('main.ppNoDescription'))}</p>`}
        ${total ? `<p class="admin-hint">${esc(t('main.ppActiveNote', { n: total }))}</p>${all}${ScreenExplain.bodyHtml(info, only ? { only } : {})}` : `<p class="pp-empty">${esc(t('main.ppNothing'))}</p>`}
    </article>`;
}
function catHtml(cat) {
    const have = cat.screens.filter((s) => s.allowed);
    const locked = cat.screens.filter((s) => !s.allowed);
    const rows = have.map((s) => `<details class="pp-group pa-scr" data-pa-href="${esc(s.href)}"><summary><i class="bx ${esc(s.icon)}" aria-hidden="true"></i><span>${esc(s.label)}</span><span class="pa-see">${esc(t('main.paShowOne'))}</span></summary><div class="pa-scr-body"><p class="pp-loading"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.ppReading', { name: s.label }))}</p></div></details>`).join('');
    const lockRows = state.showLocked ? locked.map((s) => `<div class="pa-lockrow"><i class="bx bx-lock-alt" aria-hidden="true"></i><span>${esc(s.label)}</span><small>${esc(t('main.paLocked'))}</small>${askButton(s)}</div>`).join('') : '';
    // «Recorrer este apartado»: las pantallas que tiene activas de él, en el orden del menú (las de Material de apoyo no entran: son la explicación misma)
    const tourN = Dashboard.tourScreenList(cat.id).length;
    const tourCat = tourN ? `<button type="button" class="btn pp-tour" data-pa-tour-cat="${esc(cat.id)}" data-help-key="rpRecorrerApartado">${esc(t('main.rpTourCat', { n: tourN }))}</button>` : '';
    return `<article class="pp-ficha" data-help-key="paApartado">${headHtml(cat.icon, cat.label, t('main.paCatSummary', { n: have.length, m: cat.screens.length }), tourCat)}
        ${have.length ? `<p class="admin-hint">${esc(t('main.paCatHint'))}</p>${rows}` : `<p class="pp-empty">${esc(t('main.paNoneHave'))}</p>`}
        ${lockRows ? `<div class="pa-locks"><div class="pp-q">${esc(t('main.paLockedTitle'))}</div>${lockRows}</div>` : ''}</article>`;
}

async function showScreen(href) {
    const s = findScreen(href);
    if (!s) return;
    const box = $('pa-detail');
    if (!s.allowed) { box.innerHTML = lockedHtml(s); return; }
    const token = ++state.token;
    box.innerHTML = `<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.ppReading', { name: s.label }))}</p>`;
    try {
        const info = await ScreenExplain.read(href);
        if (token !== state.token) return;
        state.groupsOf.set(href, ScreenExplain.GROUPS.filter((g) => info.groups[g].length).map((g) => ({ key: g, n: info.groups[g].length })));
        box.innerHTML = screenBodyHtml(s, info);
        renderTree();
    } catch (err) {
        if (token !== state.token) return;
        console.warn('Por Acceso: no se pudo leer', href, err);
        box.innerHTML = readFailed(s);
    }
}
function showCat(id) {
    const cat = findCat(id);
    if (!cat) return;
    state.token += 1;
    $('pa-detail').innerHTML = catHtml(cat);
}
function select(sel) {
    state.sel = sel; state.group = '';
    if (sel && sel.type === 'cat') { if (state.open.has(sel.id)) state.open.delete(sel.id); else state.open.add(sel.id); }
    if (sel && sel.type === 'screen') { const s = findScreen(sel.href); if (s) state.open.add(s.catId); }
    renderTree();
    if (!sel) return;
    if (sel.type === 'cat') showCat(sel.id); else showScreen(sel.href);
    try { history.replaceState(null, '', sel.type === 'screen' ? `#pantalla=${encodeURIComponent(sel.href)}` : `#apartado=${encodeURIComponent(sel.id)}`); } catch { /* sin historial */ }
}

function render() {
    $('pa-root').innerHTML = `<section class="pp-top" data-help-key="paPagina">
        <div class="pp-head"><h2>${esc(t('main.paTitle'))}</h2><p class="admin-hint">${esc(t('main.paLead'))}</p></div>
        <div class="pp-wrap">
            <aside class="pp-side"><input class="so-fld pp-q-input" type="search" id="pa-q" value="${esc(state.q)}" placeholder="${esc(t('main.ppSearch'))}" aria-label="${esc(t('main.ppSearch'))}" data-help-key="ppBuscar">
                <label class="pa-lockchk" data-help-key="paBloqueados"><input type="checkbox" id="pa-showlocked"${state.showLocked ? ' checked' : ''}> <span>${esc(t('main.paShowLocked'))}</span></label>
                <div class="pp-list" id="pa-list"></div></aside>
            <div class="pp-detail" id="pa-detail"><p class="pp-pick">${esc(t('main.paPick'))}</p></div>
        </div></section>`;
    renderTree();
}

document.addEventListener('click', (event) => {
    const root = $('pa-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const cat = event.target.closest('[data-pa-cat]'); if (cat) { select({ type: 'cat', id: cat.dataset.paCat }); return; }
    const scr = event.target.closest('[data-pa-screen]'); if (scr) { select({ type: 'screen', href: scr.dataset.paScreen }); return; }
    const grp = event.target.closest('[data-pa-group]');
    if (grp && state.sel && state.sel.type === 'screen') {
        state.group = state.group === grp.dataset.paGroup ? '' : grp.dataset.paGroup;
        renderTree();
        ScreenExplain.read(state.sel.href).then((info) => { const s = findScreen(state.sel.href); if (s && state.sel && state.sel.href === s.href) $('pa-detail').innerHTML = screenBodyHtml(s, info); }).catch(() => {});
        return;
    }
    if (event.target.closest('[data-pa-all]') && state.sel && state.sel.type === 'screen') { state.group = ''; renderTree(); showScreen(state.sel.href); return; }
    const tour = event.target.closest('[data-pa-tour]');
    if (tour) { const s = findScreen(tour.dataset.paTour); if (s) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0); return; }
    const tourCat = event.target.closest('[data-pa-tour-cat]');
    if (tourCat) { Dashboard.startScreenTour(Dashboard.tourScreenList(tourCat.dataset.paTourCat), 0); return; }
    const ask = event.target.closest('[data-pa-ask]');
    if (ask) { const s = findScreen(ask.dataset.paAsk); if (s) Dashboard.openSupportRequest({ summary: t('main.paAskSummary', { name: s.label, cat: s.catLabel }) }); }
});
document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'pa-q') { state.q = event.target.value; renderTree(); }
});
document.addEventListener('change', (event) => {
    if (event.target && event.target.id === 'pa-showlocked') { state.showLocked = event.target.checked; renderTree(); if (state.sel && state.sel.type === 'cat') showCat(state.sel.id); }
});
// Cada pantalla de un apartado se lee al abrirla (no todas a la vez)
document.addEventListener('toggle', async (event) => {
    const d = event.target;
    if (!d || !d.classList || !d.classList.contains('pa-scr') || !d.open || d.dataset.loaded) return;
    d.dataset.loaded = '1';
    const s = findScreen(d.dataset.paHref);
    const body = d.querySelector('.pa-scr-body');
    if (!s || !body) return;
    try {
        const info = await ScreenExplain.read(s.href);
        const total = ScreenExplain.countOf(info);
        body.innerHTML = `${info.description ? `<div class="pp-what"><div class="pp-q">${esc(t('main.tourWhat'))}</div><p>${esc(info.description)}</p></div>` : ''}${total ? `<p class="admin-hint">${esc(t('main.ppActiveNote', { n: total }))}</p>${ScreenExplain.bodyHtml(info)}` : `<p class="pp-empty">${esc(t('main.ppNothing'))}</p>`}<p><button type="button" class="pa-link" data-pa-screen="${esc(s.href)}">${esc(t('main.paOnlyThis'))}</button> · <a class="pa-link" href="${esc(s.href)}">${esc(t('main.ppOpen'))}</a></p>`;
    } catch (err) {
        console.warn('Por Acceso: no se pudo leer', s.href, err);
        body.innerHTML = `<p class="pp-empty">${esc(t('main.ppReadFailed'))}</p>`;
    }
}, true);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        state.cats = loadTree();
        render();
        const m = /^#(pantalla|apartado)=(.+)$/.exec(location.hash);
        if (m) {
            const val = decodeURIComponent(m[2]);
            if (m[1] === 'pantalla' && findScreen(val)) select({ type: 'screen', href: val });
            else if (m[1] === 'apartado' && findCat(val)) select({ type: 'cat', id: val });
        }
    } catch (err) {
        console.error('Por Acceso failed to initialize:', err);
    }
})();
})();
