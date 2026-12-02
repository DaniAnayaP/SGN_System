// ---------------------------------------------------------------------------
// Material de apoyo › «Por Pantalla» (Daniel, 2026-12-02: «arranca con Por Pantalla»; la explicación de TODO el sistema por acceso, por actividad y por pantalla):
//   · A la izquierda, las pantallas que ESA persona tiene en su menú (Dashboard.getPanelCategories: las mismas del Panel y de la barra lateral), agrupadas por categoría, con buscador.
//   · A la derecha, la ficha de la pantalla elegida: qué ELEMENTOS tiene y qué es cada uno, con los MISMOS textos del Modo ayuda (help.<clave>.what / .example): barra de herramientas de la tabla, búsqueda y filtros, columnas, botones y campos.
//   · Para saber qué tiene activo esa persona en la pantalla, la pantalla se abre escondida (un iframe fuera de la vista, del mismo sitio y con la misma sesión) y se leen sus elementos reales: lo que su árbol de permisos no le dio no
//     existe en esa pantalla y por eso no sale. Lo que sale es, entonces, exactamente lo que ella tiene activo. Los renglones de la tabla (y sus acciones) salen solo si hay datos en ese momento.
//   · No guarda nada. Primera pieza: las fichas escritas por SGN (para qué sirve, PDF, video) y los Documentos (las carpetas de archivos de hoy) vienen en otra pieza.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SELF = 'MaterialApoyo-PorPantalla.html';
const state = { q: '', href: '', token: 0, cache: new Map(), screens: [] };

// Las pantallas del menú de esta persona: [{ catId, catLabel, catIcon, href, label, icon }] (sin esta misma pantalla).
function loadScreens() {
    const out = [];
    const seenHref = new Set(); // dos entradas del menú pueden abrir la misma pantalla (p. ej. el grupo y su «Todos…»): se explica una sola vez
    (Dashboard.getPanelCategories() || []).forEach((cat) => {
        (cat.submenu || []).forEach((s) => {
            if (!s.href || s.href === '#' || s.href.split('?')[0] === SELF || seenHref.has(s.href)) return;
            seenHref.add(s.href);
            out.push({ catId: cat.id, catLabel: t(cat.labelKey, cat.labelParams || {}), catIcon: cat.icon || 'bx-folder', href: s.href, label: t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt' });
        });
    });
    return out;
}

// ----------------------------------------------------------------------------------------------------------------------------------------- leer la pantalla
// Primero lo propio de cada pantalla (sus botones, campos y columnas); la barra de herramientas de la tabla es la misma en todas y va al final.
const GROUPS = ['actions', 'fields', 'columns', 'filters', 'toolbar', 'other'];
const SHELL_KEYS = ['breadcrumbRoute', 'breadcrumbToggle'];
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// Abre la pantalla escondida y espera a que termine de dibujarse (el DOM se queda quieto), o hasta el tope de tiempo.
function openHidden(href) {
    return new Promise((resolve, reject) => {
        const f = document.createElement('iframe');
        f.setAttribute('aria-hidden', 'true');
        f.tabIndex = -1;
        f.style.cssText = 'position:fixed;left:-12000px;top:0;width:1400px;height:900px;border:0;visibility:hidden;pointer-events:none';
        let finished = false;
        const done = (ok, err) => { if (finished) return; finished = true; clearTimeout(hard); ok ? resolve(f) : (f.remove(), reject(err || new Error('timeout'))); };
        const hard = setTimeout(() => done(false, new Error('timeout')), 20000);
        f.onload = () => {
            try {
                const w = f.contentWindow; const d = f.contentDocument;
                if (!w || !d || !w.Dashboard || typeof w.Dashboard.describeHelpElement !== 'function') { done(false, new Error('shell')); return; }
                let quiet; const mo = new w.MutationObserver(() => { clearTimeout(quiet); quiet = setTimeout(finish, 1000); });
                const finish = () => { mo.disconnect(); done(true); };
                mo.observe(d.body, { childList: true, subtree: true, attributes: false });
                quiet = setTimeout(finish, 1500);
            } catch (e) { done(false, e); }
        };
        f.src = href;
        document.body.appendChild(f);
    });
}

function groupOf(el, key) {
    if (el.closest('.data-table-zoom')) return 'toolbar';
    if (key === 'filterColumn' || key === 'filterSearchText' || el.closest('[class*="filter-bar"]')) return 'filters';
    if (el.tagName === 'TH') return 'columns';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return 'fields';
    if (el.tagName === 'BUTTON' || el.tagName === 'A') return 'actions';
    return 'other';
}

// Los elementos de la pantalla con su «nombre / qué es / ejemplo» (los del Modo ayuda), sin lo del marco del sistema (barra de arriba, menú, ruta).
function collect(f) {
    const w = f.contentWindow; const d = f.contentDocument;
    const root = d.querySelector('main') || d.body;
    const nodes = Array.from(root.querySelectorAll('[data-help-key], th, button, input:not([type="hidden"]), select, textarea, a.btn, [role="tab"]'));
    const seen = new Set();
    const groups = Object.fromEntries(GROUPS.map((g) => [g, []]));
    for (const el of nodes) {
        if (el.closest('.top-bar, .barra-arriba, nav, #top-bar-actions') || el.closest(SHELL_KEYS.map((k) => `[data-help-key="${k}"]`).join(','))) continue;
        const inToolbar = !!el.closest('.data-table-zoom'); // los iconos de un grupo cerrado de la barra existen aunque no se vean: son de esta persona
        if (!inToolbar && el.getClientRects().length === 0) continue;
        const key = el.getAttribute('data-help-key') || '';
        if (SHELL_KEYS.includes(key)) continue;
        let c = null;
        try { c = w.Dashboard.describeHelpElement(el); } catch { c = null; }
        // el nombre de una columna con su botón de contraer lleva un «−» delante; un contenedor entero (una tabla) trae todo su texto como nombre y no es un elemento que se explique
        const name = c ? clean(c.name).replace(/^[−+]\s*/, '') : '';
        if (!name || name.length > 80) continue;
        const id = key ? `k:${key}` : `n:${name}|${clean(c.what)}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const group = groupOf(el, key);
        // el texto genérico de una columna cualquiera («Es la columna X») no aporta: solo se lista su nombre
        const generic = el.tagName === 'TH' && !key && clean(c.what) === clean(w.Dashboard.t('help.genericColumnHeader.what', { name: c.name }));
        groups[group].push({ name, what: clean(c.what), example: clean(c.example), generic, key });
    }
    // lo que no tiene explicación propia va como una lista de nombres, no como renglones vacíos
    const description = (() => {
        const page = (f.contentWindow.location.pathname.split('/').pop() || '').toLowerCase();
        const link = Array.from(d.querySelectorAll('#menu-mount a[href]')).find((a) => (a.getAttribute('href') || '').split('?')[0].toLowerCase() === page);
        if (!link) return '';
        try {
            const c = w.Dashboard.describeHelpElement(link);
            const generic = clean(w.Dashboard.t('help.sidebarNavigation.what'));
            return c && clean(c.what) && clean(c.what) !== generic ? clean(c.what) : '';
        } catch { return ''; }
    })();
    return { groups, description };
}

async function readScreen(href) {
    if (state.cache.has(href)) return state.cache.get(href);
    const f = await openHidden(href);
    try {
        const info = collect(f);
        state.cache.set(href, info);
        return info;
    } finally { f.remove(); }
}

// ------------------------------------------------------------------------------------------------------------------------------------------------ dibujo
const GROUP_ICON = { toolbar: 'bx-wrench', filters: 'bx-filter-alt', columns: 'bx-columns', actions: 'bx-pointer', fields: 'bx-edit-alt', other: 'bx-dots-horizontal-rounded' };
function itemHtml(it) {
    return `<div class="pp-item"><b>${esc(it.name)}</b>${it.what ? `<p>${esc(it.what)}</p>` : ''}${it.example ? `<p class="pp-ex"><span class="pp-q">${esc(t('main.helpExampleLabel'))}</span> ${esc(it.example)}</p>` : ''}</div>`;
}
function groupHtml(g, items, open) {
    const full = items.filter((i) => i.what && !i.generic);
    const names = items.filter((i) => !i.what || i.generic);
    if (!full.length && !names.length) return '';
    return `<details class="pp-group"${open ? ' open' : ''} data-help-key="ppGrupo">
        <summary><i class="bx ${GROUP_ICON[g]}" aria-hidden="true"></i><span>${esc(t(`main.ppGroup_${g}`))}</span><span class="pp-count">${items.length}</span></summary>
        <p class="admin-hint pp-ghint">${esc(t(`main.ppGroupHint_${g}`))}</p>
        ${full.map(itemHtml).join('')}
        ${names.length ? `<div class="pp-names"><span class="pp-q">${esc(t(g === 'columns' ? 'main.ppOtherColumns' : 'main.ppOtherNames'))}</span>${names.map((n) => `<span class="pp-chip">${esc(n.name)}</span>`).join('')}</div>` : ''}
    </details>`;
}
function fichaHtml(screen, info) {
    const total = GROUPS.reduce((n, g) => n + info.groups[g].length, 0);
    let opened = 0; // se abren los dos primeros grupos que tengan algo
    const body = GROUPS.map((g) => { const has = info.groups[g].length > 0; const html = groupHtml(g, info.groups[g], has && opened < 2 && g !== 'toolbar' && g !== 'other'); if (has && html && opened < 2 && g !== 'toolbar' && g !== 'other') opened += 1; return html; }).join('');
    return `<article class="pp-ficha" data-help-key="ppFicha">
        <header class="pp-fhead"><span class="pp-badge" aria-hidden="true"><i class="bx ${esc(screen.icon)}"></i></span>
            <div><h3>${esc(screen.label)}</h3><div class="pp-path">${esc(screen.catLabel)} › ${esc(screen.label)}</div></div>
            <a class="btn btn-secondary pp-open" href="${esc(screen.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a></header>
        ${info.description ? `<div class="pp-what"><div class="pp-q">${esc(t('main.tourWhat'))}</div><p>${esc(info.description)}</p></div>` : `<p class="admin-hint pp-nodesc">${esc(t('main.ppNoDescription'))}</p>`}
        ${total ? `<p class="admin-hint">${esc(t('main.ppActiveNote', { n: total }))}</p>${body}` : `<p class="pp-empty">${esc(t('main.ppNothing'))}</p>`}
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
        const info = await readScreen(href);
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
    const b = event.target.closest && event.target.closest('.pp-screen');
    if (b && $('pp-root') && $('pp-root').contains(b)) selectScreen(b.dataset.href);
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
