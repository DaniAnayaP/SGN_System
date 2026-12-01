// ---------------------------------------------------------------------------
// «Todos mis botones» (Daniel, 2026-12-01, Configuración de Botones: «cada persona deja programado lo que siempre hace y se ahorra clics»). Parte 1: Al entrar + Salir.
//   · Los botones se clasifican por TIPO y cada tipo dice qué se puede programar. Hoy: «Al entrar» (Departamento, Área y Centros de costo: el último que usé, uno fijo o preguntar al entrar) y «Sesión» (Salir: preguntar o salir directo).
//   · «Solo para mí»: manda sobre lo que la empresa deja para todos (TI › Configuración Compañía). Solo salen valores a los que la persona tiene acceso (los elige con los mismos selectores de Configuración botones).
//   · Se guarda en la cuenta (/api/me/defaults: modes), así que la sigue a cualquier navegador. Sin hoja nueva en el árbol: la abre quien ve el menú «Configuración botones».
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TYPES = [
    { id: 'entrar', name: 'main.mbTypeEntrar', sub: 'main.mbTypeEntrarSub', rule: 'main.mbRuleEntrar' },
    { id: 'sesion', name: 'main.mbTypeSesion', sub: 'main.mbTypeSesionSub', rule: 'main.mbRuleSesion' },
];
const BUTTONS = [
    { k: 'department', type: 'entrar', name: 'sidebar.department', where: 'main.mbWhereTop', label: 'main.mbLabelEntrar' },
    { k: 'area', type: 'entrar', name: 'sidebar.area', where: 'main.mbWhereTop', label: 'main.mbLabelEntrar' },
    { k: 'costCenters', type: 'entrar', name: 'sidebar.costCenters', where: 'main.mbWhereTop', label: 'main.mbLabelEntrar' },
    { k: 'logout', type: 'sesion', name: 'main.mbSalir', where: 'main.mbWhereUser', label: 'main.mbLabelSalir' },
];
const state = { tab: 'botones', type: 'entrar', defaults: null, modes: {}, labels: {}, saving: false, views: null, max: 12, renaming: null };
const VIEWS_API = '/api/me/favorite-views';

async function load() {
    try {
        const [defRes, viewsRes] = await Promise.all([
            fetch('/api/me/defaults', { credentials: 'include', cache: 'no-store' }),
            fetch(VIEWS_API, { credentials: 'include', cache: 'no-store' }),
        ]);
        if (!defRes.ok) throw new Error(`defaults ${defRes.status}`);
        const body = await defRes.json();
        state.defaults = body.defaults || {};
        state.modes = body.modes || {};
        state.labels = Dashboard.describeEntryDefaults(state.defaults);
        if (viewsRes.ok) { const v = await viewsRes.json(); state.views = v.views || []; state.max = v.max || 12; } else if (!state.views) state.views = [];
    } catch (err) {
        console.error('Todos mis botones: no se pudo leer', err);
        state.defaults = null;
    }
    render();
}
// lo que dice la pantalla de cada botón: lo que la persona programó; si no ha programado nada, lo que de hecho pasa hoy (fijo si ya hay un valor fijo, si no el último que usó)
// «hay valor fijo» = hay uno guardado Y la persona todavía tiene acceso a él (state.labels trae su nombre; un valor que ya no existe o ya no se le dio cuenta como sin valor)
function hasFixed(k) {
    return !!state.labels[k];
}
function modeOf(k) {
    if (state.modes[k]) return state.modes[k];
    if (k === 'logout') return Dashboard.getLogoutMode();
    return hasFixed(k) ? 'fixed' : 'last';
}
const optionsOf = (k) => (k === 'logout' ? ['confirm', 'direct'] : ['last', 'fixed', 'ask']);
const optionKey = (k, mode) => ({ last: 'main.mbOptLast', fixed: 'main.mbOptFixed', ask: 'main.mbOptAsk', confirm: 'main.mbOptConfirm', direct: 'main.mbOptDirect' }[mode]);
// cuántos clics se ahorra con lo que programó (estimado): cada botón de «Al entrar» fijo evita elegirlo (2 clics) y Salir directo evita la confirmación (1)
function clicksSaved() {
    let n = 0;
    BUTTONS.forEach((b) => {
        const mode = modeOf(b.k);
        if (b.type === 'entrar' && mode === 'fixed' && hasFixed(b.k)) n += 2;
        if (b.k === 'logout' && mode === 'direct') n += 1;
    });
    return n;
}
function rowHtml(b) {
    const mode = modeOf(b.k);
    const select = `<select class="so-fld mb-sel" data-mb="${b.k}" aria-label="${esc(t(b.name))}" data-help-key="mbModo">${optionsOf(b.k).map((m) => `<option value="${m}"${m === mode ? ' selected' : ''}>${esc(t(optionKey(b.k, m)))}</option>`).join('')}</select>`;
    let fixed = '';
    if (b.type === 'entrar' && mode === 'fixed') {
        const label = state.labels[b.k] || '';
        fixed = `<span class="mb-fixed">${label ? esc(t('main.mbFixedValue', { value: label })) : esc(t('main.mbFixedNone'))}</span><button type="button" class="btn btn-secondary mb-pick" data-mb-pick="${b.k}" data-help-key="mbElegir">${esc(t(label ? 'main.mbChange' : 'main.mbChoose'))}</button>`;
    }
    return `<div class="mb-row"><div class="mb-nm"><b>${esc(t(b.name))}</b><small>${esc(t(b.where))}</small></div><div class="mb-ctl"><span class="mb-lb">${esc(t(b.label))}</span>${select}${fixed}</div></div>`;
}
// las pestañas de la pantalla: Todos mis botones y Vistas favoritas (con cuántas lleva)
function tabsHtml() {
    const n = (state.views || []).length;
    return `<div class="mn-tabs mb-tabs" role="tablist" data-help-key="mbTabs">${[['botones', t('main.mbTabButtons')], ['vistas', `${t('main.mbTabViews')}${n ? `<span class="mn-tab-n">${n}</span>` : ''}`]]
        .map(([id, label]) => `<button type="button" class="mn-tab" role="tab" data-mb-tab="${id}" aria-selected="${id === state.tab}">${id === 'vistas' ? label : esc(label)}</button>`).join('')}</div>`;
}
// ---- Vistas favoritas: cada una es UNA PANTALLA con sus filtros (y su acomodo / centro de costos si los guardó) ----------------------------------------------------------------------------------------------
function viewRowHtml(view, i, total) {
    const summary = [view.filter && view.filter.meta && view.filter.meta.summary, view.filter && view.filter.meta && view.filter.meta.layoutName ? t('main.favNoteLayout', { name: view.filter.meta.layoutName }) : '', view.filter && view.filter.meta && view.filter.meta.ccLabel ? t('main.favNoteContext', { name: view.filter.meta.ccLabel }) : ''].filter(Boolean).join(' · ');
    const renaming = state.renaming === view.id;
    const title = renaming
        ? `<input class="so-fld mb-rename" type="text" maxlength="80" value="${esc(view.name)}" data-mb-rename-input="${view.id}" aria-label="${esc(t('main.favName'))}">`
        : `<b>${esc(view.screenLabel ? `${view.screenLabel} · ${view.name}` : view.name)}</b>`;
    const btn = (attr, label, extra = '') => `<button type="button" class="btn btn-secondary mb-mini" ${attr}="${view.id}"${extra}>${esc(label)}</button>`;
    return `<div class="mb-view${view.onBar ? '' : ' off'}" data-view-id="${view.id}">
        <div class="mb-view-nm">${title}<small>${esc(summary || t('main.favNoFilters'))}</small><small>${esc(t(view.onBar ? 'main.favOnBar' : 'main.favOffBar'))}</small></div>
        <div class="mb-view-acts">${renaming ? btn('data-mb-rename-ok', t('admin.save')) + btn('data-mb-rename-cancel', t('admin.cancel')) : `${btn('data-mb-open', t('main.favOpen'))}${btn('data-mb-up', '↑', i === 0 ? ' disabled' : '')}${btn('data-mb-down', '↓', i === total - 1 ? ' disabled' : '')}${btn('data-mb-bar', t(view.onBar ? 'main.favRemoveBar' : 'main.favPutBar'))}${btn('data-mb-rename', t('main.favRename'))}${btn('data-mb-del', t('admin.delete'))}`}</div></div>`;
}
function viewsHtml() {
    const list = state.views || [];
    return `<div class="mb-box mb-views" data-help-key="mbVistas"><p class="mb-rule">${t('main.favRule', { max: state.max })}</p>
        ${list.length ? list.map((v, i) => viewRowHtml(v, i, list.length)).join('') : `<p class="mb-empty">${esc(t('main.favEmpty'))}</p>`}
        <p class="mb-save">${esc(t('main.favHowTo'))}</p></div>`;
}
async function viewsCall(method, path, body) {
    try {
        const res = await fetch(`${VIEWS_API}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
        if (!res.ok) throw new Error(`views ${res.status}`);
        const data = await res.json();
        state.views = data.views || [];
        Dashboard.setFavoriteViews(state.views); // la barra «Mis vistas» se pone al día
    } catch (err) {
        console.error('Vistas favoritas: no se pudo guardar', err);
        Dashboard.showToast(t('main.mbSaveError'), 'error');
    }
    render();
}
async function viewsClick(event) {
    const get = (attr) => { const el = event.target.closest(`[${attr}]`); return el ? Number(el.getAttribute(attr)) : null; };
    const view = (id) => (state.views || []).find((v) => v.id === id);
    let id;
    if ((id = get('data-mb-open')) !== null) { if (view(id)) Dashboard.openFavoriteView(view(id)); return; }
    if ((id = get('data-mb-bar')) !== null) { const v = view(id); if (v) await viewsCall('PUT', `/${id}`, { onBar: !v.onBar }); return; }
    if ((id = get('data-mb-up')) !== null || (id = get('data-mb-down')) !== null) {
        const up = event.target.closest('[data-mb-up]') !== null;
        const ids = state.views.map((v) => v.id);
        const i = ids.indexOf(id);
        const j = up ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        await viewsCall('PUT', '/order', { order: ids });
        return;
    }
    if ((id = get('data-mb-rename')) !== null) { state.renaming = id; render(); const input = document.querySelector('[data-mb-rename-input]'); if (input) { input.focus(); input.select(); } return; }
    if ((id = get('data-mb-rename-cancel')) !== null) { state.renaming = null; render(); return; }
    if ((id = get('data-mb-rename-ok')) !== null) { await saveRename(id); return; }
    if ((id = get('data-mb-del')) !== null) {
        const v = view(id);
        if (v && await Dashboard.confirm(t('main.favDeleteConfirm', { name: v.name }))) await viewsCall('DELETE', `/${id}`);
    }
}
async function saveRename(id) {
    const input = document.querySelector(`[data-mb-rename-input="${id}"]`);
    const name = input ? input.value.trim() : '';
    if (!name) { Dashboard.showToast(t('main.favNameRequired'), 'warning'); return; }
    state.renaming = null;
    await viewsCall('PUT', `/${id}`, { name });
}

function render() {
    const root = $('mb-root');
    if (!state.defaults) { root.innerHTML = `<section class="sc-card"><p>${esc(t('main.mbLoadError'))}</p></section>`; return; }
    if (state.tab === 'vistas') {
        root.innerHTML = `<section class="mb-top" data-help-key="mbPantalla"><div class="mb-head"><h2>${esc(t('main.mbTitle'))}</h2><p class="admin-hint">${esc(t('main.mbHint'))}</p></div>${tabsHtml()}${viewsHtml()}</section>`;
        return;
    }
    const type = TYPES.find((x) => x.id === state.type) || TYPES[0];
    const count = (id) => BUTTONS.filter((b) => b.type === id).length;
    const n = clicksSaved();
    root.innerHTML = `<section class="mb-top" data-help-key="mbPantalla">
        <div class="mb-head"><h2>${esc(t('main.mbTitle'))}</h2><p class="admin-hint">${esc(t('main.mbHint'))}</p>
            <p class="admin-hint mb-scope"><b>${esc(t('main.mbScope'))}</b> ${esc(t('main.mbScopeMine'))}${Dashboard.isClientAdmin ? ` · ${esc(t('main.mbScopeAll'))}` : ''}</p></div>
        ${tabsHtml()}
        <div class="mb-wrap">
            <div class="mb-types" role="group" aria-label="${esc(t('main.mbTypes'))}" data-help-key="mbTipos">${TYPES.map((x) => `<button type="button" class="mb-ty" data-mb-type="${x.id}" aria-pressed="${x.id === state.type}"><b>${esc(t(x.name))}<span class="mb-n">${count(x.id)}</span></b><small>${esc(t(x.sub))}</small></button>`).join('')}</div>
            <div class="mb-box"><p class="mb-rule">${t(type.rule)}</p>
                ${BUTTONS.filter((b) => b.type === type.id).map(rowHtml).join('')}
                <p class="mb-save" data-help-key="mbClics">${esc(n ? t('main.mbSaved', { n }) : t('main.mbSavedNone'))} <span>${esc(t('main.mbEstimate'))}</span></p>
            </div>
        </div></section>`;
}
async function put(modes) {
    state.saving = true;
    try {
        const res = await fetch('/api/me/defaults', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modes }) });
        if (!res.ok) throw new Error(`put ${res.status}`);
        const body = await res.json();
        state.modes = body.modes || {};
        if (modes.logout) { try { localStorage.setItem('logoutMode', modes.logout); } catch { /* sin almacenamiento */ } } // el Botón Salir cambia al momento
        Dashboard.showToast(t('main.mbSavedToast'), 'success');
    } catch (err) {
        console.error('Todos mis botones: no se pudo guardar', err);
        Dashboard.showToast(t('main.mbSaveError'), 'error');
    } finally {
        state.saving = false;
    }
    render();
}
async function setMode(k, mode) {
    // «Fijo» sin un valor fijo todavía: se elige con el mismo selector de Configuración botones; al guardarlo el servidor lo deja en «Fijo»
    if (mode === 'fixed' && k !== 'logout' && !hasFixed(k)) { render(); Dashboard.openDefaultPickerModal(k); return; }
    await put({ [k]: mode });
}
$('mb-root').addEventListener('change', (event) => {
    const sel = event.target.closest('[data-mb]');
    if (sel) setMode(sel.dataset.mb, sel.value);
});
$('mb-root').addEventListener('keydown', (event) => {
    const input = event.target.closest('[data-mb-rename-input]');
    if (!input) return;
    if (event.key === 'Enter') { event.preventDefault(); saveRename(Number(input.dataset.mbRenameInput)); } else if (event.key === 'Escape') { state.renaming = null; render(); }
});
function setTab(tab) {
    state.tab = tab === 'vistas' ? 'vistas' : 'botones';
    state.renaming = null;
    if (location.hash !== (state.tab === 'vistas' ? '#vistas' : '')) history.replaceState(null, '', state.tab === 'vistas' ? '#vistas' : location.pathname + location.search);
    render();
}
window.addEventListener('hashchange', () => setTab(location.hash === '#vistas' ? 'vistas' : 'botones'));
$('mb-root').addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-mb-tab]');
    if (tabBtn) { setTab(tabBtn.dataset.mbTab); return; }
    if (state.tab === 'vistas') { viewsClick(event); return; }
    const type = event.target.closest('[data-mb-type]');
    if (type) { state.type = type.dataset.mbType; render(); return; }
    const pick = event.target.closest('[data-mb-pick]');
    if (pick) Dashboard.openDefaultPickerModal(pick.dataset.mbPick);
});
// el valor fijo se guardó (desde el selector de aquí o desde Configuración botones): se vuelve a leer
document.addEventListener('sgn:defaults-saved', () => { load(); });

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        if (location.hash === '#vistas') state.tab = 'vistas';
        await load();
    } catch (err) {
        console.error('Todos mis botones failed to initialize:', err);
    }
})();
})();
