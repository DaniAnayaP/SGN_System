// ---------------------------------------------------------------------------
// Lo que comparten las pantallas de Material de apoyo que explican otras pantallas (Por Pantalla, Por Acceso; Daniel, 2026-12-02): leer una pantalla y dibujar su explicación.
//   · read(href): abre la pantalla escondida (un iframe fuera de la vista, del mismo sitio y con la misma sesión), espera a que termine de dibujarse (el DOM se queda quieto) y lee sus elementos REALES con los MISMOS textos
//     del Modo ayuda (Dashboard.describeHelpElement): lo que el árbol de permisos no le dio a esa persona no existe en la pantalla y por eso no sale. Devuelve { groups, description } y guarda el resultado en memoria por pantalla.
//   · bodyHtml(info, { only }): los grupos de esa pantalla ya dibujados (Botones y acciones, Campos, Columnas, Búsqueda y filtros, Barra de herramientas de la tabla, Otros); `only` = solo un grupo.
//   · No guarda nada. Las claves de textos son main.pp* (es/en).
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// Primero lo propio de cada pantalla (sus botones, campos y columnas); la barra de herramientas de la tabla es la misma en todas y va al final.
const GROUPS = ['actions', 'fields', 'columns', 'filters', 'toolbar', 'other'];
const GROUP_ICON = { toolbar: 'bx-wrench', filters: 'bx-filter-alt', columns: 'bx-columns', actions: 'bx-pointer', fields: 'bx-edit-alt', other: 'bx-dots-horizontal-rounded' };
const SHELL_KEYS = ['breadcrumbRoute', 'breadcrumbToggle'];
const cache = new Map();

// Abre la pantalla escondida y espera a que termine de dibujarse (el DOM se queda quieto 1 s), o hasta el tope de tiempo.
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
// keepEl = guardar también el elemento (`el`): el recorrido por dentro de la pantalla (RecorridoPantalla.js) lo resalta en la pantalla de verdad; la lectura escondida no lo guarda (queda en memoria por pantalla).
function collectDoc(w, d, keepEl) {
    // En el recorrido por dentro (keepEl) una ventana abierta es lo que la persona está viendo (por ejemplo «＋ Agregar nuevo análisis» abre la pantalla con su ventana de alta): se explica ella y no la tabla que queda detrás.
    // (la pantalla trae otras ventanas escondidas en el DOM: solo cuenta la que se ve, y si hay varias, la de encima)
    const dialog = keepEl ? Array.from(d.querySelectorAll('[role="dialog"][aria-modal="true"]')).filter((m) => !m.closest('.sgn-tour') && m.getClientRects().length > 0).pop() || null : null;
    const root = dialog || d.querySelector('main') || d.body;
    const nodes = Array.from(root.querySelectorAll('[data-help-key], th, button, input:not([type="hidden"]), select, textarea, a.btn, [role="tab"]'));
    const seen = new Set();
    const groups = Object.fromEntries(GROUPS.map((g) => [g, []]));
    for (const el of nodes) {
        if (el.closest('.top-bar, .barra-arriba, nav, #top-bar-actions, .sgn-tour') || el.closest(SHELL_KEYS.map((k) => `[data-help-key="${k}"]`).join(','))) continue;
        const inToolbar = !!el.closest('.data-table-zoom'); // los iconos de un grupo cerrado de la barra existen aunque no se vean: son de esta persona
        if (!inToolbar && el.getClientRects().length === 0) continue;
        const key = el.getAttribute('data-help-key') || '';
        if (SHELL_KEYS.includes(key)) continue;
        if (keepEl && !key && el.tagName === 'INPUT' && /^(radio|checkbox)$/.test(el.type) && el.closest('label[data-help-key]')) continue; // en el recorrido, la casilla o el círculo de una etiqueta con explicación no va dos veces: lo explica su etiqueta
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
        groups[group].push({ name, what: clean(c.what), example: clean(c.example), generic, key, ...(keepEl ? { el } : {}) });
    }
    const description = (() => {
        const page = (w.location.pathname.split('/').pop() || '').toLowerCase();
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
// la pantalla escondida (iframe) / la pantalla en la que está la persona ahora mismo
const collect = (f) => collectDoc(f.contentWindow, f.contentDocument, false);
const collectLive = () => collectDoc(window, document, true);

async function read(href) {
    if (cache.has(href)) return cache.get(href);
    const f = await openHidden(href);
    try {
        const info = collect(f);
        cache.set(href, info);
        return info;
    } finally { f.remove(); }
}

const countOf = (info, g) => (g ? info.groups[g].length : GROUPS.reduce((n, k) => n + info.groups[k].length, 0));

function itemHtml(it) {
    return `<div class="pp-item"><b>${esc(it.name)}</b>${it.what ? `<p>${esc(it.what)}</p>` : ''}${it.example ? `<p class="pp-ex"><span class="pp-q">${esc(t('main.helpExampleLabel'))}</span> ${esc(it.example)}</p>` : ''}</div>`;
}
function groupHtml(g, items, open) {
    const full = items.filter((i) => i.what && !i.generic);
    const names = items.filter((i) => !i.what || i.generic);
    if (!full.length && !names.length) return '';
    return `<details class="pp-group"${open ? ' open' : ''} data-help-key="ppGrupo" data-group="${g}">
        <summary><i class="bx ${GROUP_ICON[g]}" aria-hidden="true"></i><span>${esc(t(`main.ppGroup_${g}`))}</span><span class="pp-count">${items.length}</span></summary>
        <p class="admin-hint pp-ghint">${esc(t(`main.ppGroupHint_${g}`))}</p>
        ${full.map(itemHtml).join('')}
        ${names.length ? `<div class="pp-names"><span class="pp-q">${esc(t(g === 'columns' ? 'main.ppOtherColumns' : 'main.ppOtherNames'))}</span>${names.map((n) => `<span class="pp-chip">${esc(n.name)}</span>`).join('')}</div>` : ''}
    </details>`;
}
// Los grupos de una pantalla. only = solo ese grupo (y abierto); si no, se abren los dos primeros que tengan algo (sin la barra de herramientas ni «Otros»).
function bodyHtml(info, opts = {}) {
    if (opts.only) return groupHtml(opts.only, info.groups[opts.only] || [], true);
    let opened = 0;
    return GROUPS.map((g) => {
        const wantOpen = info.groups[g].length > 0 && opened < 2 && g !== 'toolbar' && g !== 'other';
        const html = groupHtml(g, info.groups[g], wantOpen);
        if (wantOpen && html) opened += 1;
        return html;
    }).join('');
}

window.ScreenExplain = { GROUPS, GROUP_ICON, read, collectLive, countOf, bodyHtml, groupHtml };
})();
