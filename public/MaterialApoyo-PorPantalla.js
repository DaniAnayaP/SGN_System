// ---------------------------------------------------------------------------
// Material de apoyo › «Por Pantalla» (Daniel, 2026-12-02: «arranca con Por Pantalla»; la explicación de TODO el sistema por acceso, por actividad y por pantalla):
//   · A la izquierda, las pantallas que ESA persona tiene en su menú (Dashboard.getPanelCategories: las mismas del Panel y de la barra lateral), agrupadas por categoría, con buscador.
//   · A la derecha, la ficha de la pantalla elegida: qué ELEMENTOS tiene y qué es cada uno, con los MISMOS textos del Modo ayuda (help.<clave>.what / .example): barra de herramientas de la tabla, búsqueda y filtros, columnas, botones y campos.
//   · La lectura de la pantalla (abrirla escondida y leer sus elementos reales) es de ScreenExplain.js, que comparte con «Por Acceso». Lo que sale es exactamente lo que esa persona tiene activo.
//   · No guarda nada. Primera pieza: las fichas escritas por SGN (para qué sirve, PDF, video) y los Documentos (las carpetas de archivos de hoy) vienen en otra pieza.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SELF = 'MaterialApoyo-PorPantalla.html';
const state = { q: '', href: '', token: 0, screens: [] };

// Las pantallas del menú de esta persona: [{ catId, catLabel, catIcon, href, label, icon }] (sin esta misma pantalla).
function loadScreens() {
    const out = [];
    const seenHref = new Set(); // dos entradas del menú pueden abrir la misma pantalla (p. ej. el grupo y su «Todos…»): se explica una sola vez
    (Dashboard.getPanelCategories() || []).forEach((cat) => {
        (cat.submenu || []).forEach((s) => {
            if (!s.href || s.href === '#' || s.href.split('?')[0] === SELF || seenHref.has(s.href)) return;
            seenHref.add(s.href);
            out.push({ catId: cat.id, catLabel: cat.label || t(cat.labelKey, cat.labelParams || {}), catIcon: cat.icon || 'bx-folder', href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt' });
        });
    });
    return out;
}

function fichaHtml(screen, info) {
    const total = ScreenExplain.countOf(info);
    return `<article class="pp-ficha" data-help-key="ppFicha">
        <header class="pp-fhead"><span class="pp-badge" aria-hidden="true"><i class="bx ${esc(screen.icon)}"></i></span>
            <div><h3>${esc(screen.label)}</h3><div class="pp-path">${esc(screen.catLabel)} › ${esc(screen.label)}</div></div>
            <button type="button" class="btn pp-tour" data-pp-tour="${esc(screen.href)}" data-help-key="ppRecorrer">${esc(t('main.rpTourScreen'))}</button>
            <a class="btn btn-secondary pp-open" href="${esc(screen.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a></header>
        ${info.description ? `<div class="pp-what"><div class="pp-q">${esc(t('main.tourWhat'))}</div><p>${esc(info.description)}</p></div>` : `<p class="admin-hint pp-nodesc">${esc(t('main.ppNoDescription'))}</p>`}
        ${total ? `<p class="admin-hint">${esc(t('main.ppActiveNote', { n: total }))}</p>${ScreenExplain.bodyHtml(info)}` : `<p class="pp-empty">${esc(t('main.ppNothing'))}</p>`}
    </article>`;
}

function listHtml() {
    const q = state.q.trim().toLowerCase();
    const shown = state.screens.filter((s) => !q || `${s.label} ${s.catLabel}`.toLowerCase().includes(q));
    if (!shown.length) return `<p class="pp-empty">${esc(t('main.ppNoScreens'))}</p>`;
    const byCat = new Map();
    shown.forEach((s) => { if (!byCat.has(s.catId)) byCat.set(s.catId, { label: s.catLabel, icon: s.catIcon, items: [] }); byCat.get(s.catId).items.push(s); });
    return Array.from(byCat.values()).map((c) => `<section class="pp-cat"><h4><i class="bx ${esc(c.icon)}" aria-hidden="true"></i>${esc(c.label)}</h4>
        ${c.items.map((s) => `<button type="button" class="pp-screen${s.href === state.href ? ' on' : ''}" data-href="${esc(s.href)}" data-help-key="ppPantalla"><i class="bx ${esc(s.icon)}" aria-hidden="true"></i><span>${esc(s.label)}</span></button>`).join('')}</section>`).join('');
}
function renderList() { $('pp-list').innerHTML = listHtml(); }

async function selectScreen(href) {
    const screen = state.screens.find((s) => s.href === href);
    if (!screen) return;
    state.href = href;
    const token = ++state.token;
    renderList();
    const box = $('pp-detail');
    box.innerHTML = `<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.ppReading', { name: screen.label }))}</p>`;
    try {
        const info = await ScreenExplain.read(href);
        if (token !== state.token) return; // eligió otra mientras tanto
        box.innerHTML = fichaHtml(screen, info);
    } catch (err) {
        if (token !== state.token) return;
        console.warn('Por Pantalla: no se pudo leer', href, err);
        box.innerHTML = `<article class="pp-ficha"><header class="pp-fhead"><span class="pp-badge" aria-hidden="true"><i class="bx ${esc(screen.icon)}"></i></span><div><h3>${esc(screen.label)}</h3><div class="pp-path">${esc(screen.catLabel)} › ${esc(screen.label)}</div></div><a class="btn btn-secondary pp-open" href="${esc(screen.href)}">${esc(t('main.ppOpen'))}</a></header><p class="pp-empty">${esc(t('main.ppReadFailed'))}</p></article>`;
    }
    try { history.replaceState(null, '', `#pantalla=${encodeURIComponent(href)}`); } catch { /* sin historial */ }
}

function render() {
    $('pp-root').innerHTML = `<section class="pp-top" data-help-key="ppPagina">
        <div class="pp-head"><h2>${esc(t('main.ppTitle'))}</h2><p class="admin-hint">${esc(t('main.ppLead'))}</p></div>
        <div class="pp-wrap">
            <aside class="pp-side"><input class="so-fld pp-q-input" type="search" id="pp-q" value="${esc(state.q)}" placeholder="${esc(t('main.ppSearch'))}" aria-label="${esc(t('main.ppSearch'))}" data-help-key="ppBuscar">
                <div class="pp-list" id="pp-list"></div></aside>
            <div class="pp-detail" id="pp-detail"><p class="pp-pick">${esc(t('main.ppPick'))}</p></div>
        </div></section>`;
    renderList();
}

document.addEventListener('click', (event) => {
    const root = $('pp-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const b = event.target.closest('.pp-screen');
    if (b) { selectScreen(b.dataset.href); return; }
    // «Recorrer esta pantalla»: la abre de verdad y la explica una cosa a la vez (RecorridoPantalla.js)
    const tour = event.target.closest('[data-pp-tour]');
    const s = tour && state.screens.find((x) => x.href === tour.dataset.ppTour);
    if (s) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0);
});
document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'pp-q') { state.q = event.target.value; renderList(); }
});

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        state.screens = loadScreens();
        render();
        const m = /^#pantalla=(.+)$/.exec(location.hash);
        if (m) { const href = decodeURIComponent(m[1]); if (state.screens.some((s) => s.href === href)) selectScreen(href); }
    } catch (err) {
        console.error('Por Pantalla failed to initialize:', err);
    }
})();
})();
