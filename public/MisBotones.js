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
    { id: 'descargar', name: 'main.mbTypeDescargar', sub: 'main.mbTypeDescargarSub', rule: 'main.mbRuleDescargar' },
    { id: 'crear', name: 'main.mbTypeCrear', sub: 'main.mbTypeCrearSub', rule: 'main.mbRuleCrear' },
    { id: 'acciones', name: 'main.mbTypeAcciones', sub: 'main.mbTypeAccionesSub', rule: 'main.mbRuleAcciones' },
];
const BUTTONS = [
    { k: 'department', type: 'entrar', name: 'sidebar.department', where: 'main.mbWhereTop', label: 'main.mbLabelEntrar' },
    { k: 'area', type: 'entrar', name: 'sidebar.area', where: 'main.mbWhereTop', label: 'main.mbLabelEntrar' },
    { k: 'costCenters', type: 'entrar', name: 'sidebar.costCenters', where: 'main.mbWhereTop', label: 'main.mbLabelEntrar' },
    { k: 'logout', type: 'sesion', name: 'main.mbSalir', where: 'main.mbWhereUser', label: 'main.mbLabelSalir' },
    { k: 'download', type: 'descargar', name: 'main.mbDownload', where: 'main.mbWhereTables', label: 'main.mbLabelDescargar' },
    { k: 'createHr', type: 'crear', name: 'main.mbCreateHr', where: 'main.mbWhereHr', label: 'main.mbLabelCrear' },
    { k: 'createSupport', type: 'crear', name: 'main.mbCreateSupport', where: 'main.mbWhereSupport', label: 'main.mbLabelCrear' },
    { k: 'authorize', type: 'acciones', name: 'main.mbAuthorize', where: 'main.mbWhereAuth', label: 'main.mbLabelConfirm' },
];
// lo que pasa hoy con cada botón mientras la persona no programe nada
const DEFAULT_MODE = { download: 'ask', createHr: 'empty', createSupport: 'screen', authorize: 'never' };
// locks / rules: lo que la compañía configuró para esta persona (TI › Configuración de botones, Detalle 4; ya resuelto por el servidor): candados, nombre y orden propios. El aviso «tu compañía cambió…» sale al entrar (Dashboard.js) y no aquí.
const state = { tab: 'botones', type: 'entrar', defaults: null, modes: {}, labels: {}, saving: false, views: null, max: 12, renaming: null, recurring: null, locks: [], rules: {} };
const VIEWS_API = '/api/me/favorite-views';
const USAGE_API = '/api/me/filter-usage';
const TABS = ['botones', 'vistas', 'recurrentes'];
const tabFromHash = () => { const h = location.hash.replace('#', ''); return TABS.includes(h) ? h : 'botones'; };

async function load() {
    try {
        const [defRes, viewsRes, recRes] = await Promise.all([
            fetch('/api/me/defaults', { credentials: 'include', cache: 'no-store' }),
            fetch(VIEWS_API, { credentials: 'include', cache: 'no-store' }),
            fetch(`${USAGE_API}/recurring`, { credentials: 'include', cache: 'no-store' }),
        ]);
        if (!defRes.ok) throw new Error(`defaults ${defRes.status}`);
        const body = await defRes.json();
        state.defaults = body.defaults || {};
        state.modes = body.modes || {};
        state.locks = body.locks || [];
        state.rules = body.rules || {};
        Dashboard.cacheButtonModes(state.modes, body.userId, state.locks); // lo leído aquí también deja al día lo que recuerda este navegador
        state.labels = Dashboard.describeEntryDefaults(state.defaults);
        if (viewsRes.ok) { const v = await viewsRes.json(); state.views = v.views || []; state.max = v.max || 12; } else if (!state.views) state.views = [];
        if (recRes.ok) state.recurring = (await recRes.json()).recurring || []; else if (!state.recurring) state.recurring = [];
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
// el nombre que la compañía le puso al botón (si le puso uno) y si la compañía lo fijó con candado
const nameOfButton = (b) => ((state.rules[b.k] || {}).label || t(b.name));
const isLocked = (k) => state.locks.includes(k);
// dentro de su tipo, primero los que la compañía ordenó (1, 2, 3…) y después los demás en su orden de siempre
function buttonsOfType(typeId) {
    const list = BUTTONS.filter((b) => b.type === typeId);
    const pos = (b) => { const o = (state.rules[b.k] || {}).order; return Number.isInteger(o) ? o : 1000 + list.indexOf(b); };
    return list.slice().sort((a, b) => pos(a) - pos(b));
}
function modeOf(k) {
    if (state.modes[k]) return state.modes[k];
    if (k === 'logout') return Dashboard.getLogoutMode();
    if (DEFAULT_MODE[k]) return DEFAULT_MODE[k];
    return hasFixed(k) ? 'fixed' : 'last';
}
const OPTIONS = { logout: ['confirm', 'direct'], download: ['ask', 'xlsx', 'csv', 'pdf'], createHr: ['empty', 'mine'], createSupport: ['screen', 'empty'], authorize: ['never', 'always'] };
const optionsOf = (k) => OPTIONS[k] || ['last', 'fixed', 'ask'];
// el texto de cada opción: «Preguntar» de Al entrar y «Preguntar siempre» de Descargar se llaman distinto aunque guarden lo mismo ('ask')
const optionKey = (k, mode) => (k === 'download' && mode === 'ask' ? 'main.mbOptAskAlways'
    : (k === 'createHr' || k === 'createSupport') && mode === 'empty' ? 'main.mbOptEmptyForm'
    : { last: 'main.mbOptLast', fixed: 'main.mbOptFixed', ask: 'main.mbOptAsk', confirm: 'main.mbOptConfirm', direct: 'main.mbOptDirect', xlsx: 'main.mbOptXlsx', csv: 'main.mbOptCsv', pdf: 'main.mbOptPdf', mine: 'main.mbOptMySite', screen: 'main.mbOptScreenHere', never: 'main.mbOptNever', always: 'main.mbOptAlways' }[mode]);
// cuántos clics se ahorra con lo que programó (estimado): cada botón de «Al entrar» fijo evita elegirlo (2 clics), Salir directo evita la confirmación (1), Descargar con formato por omisión evita el menú y el cuadro (2)
// y «Mi sitio ya puesto» evita elegir el sitio y el centro (2)
function clicksSaved() {
    let n = 0;
    BUTTONS.forEach((b) => {
        const mode = modeOf(b.k);
        if (b.type === 'entrar' && mode === 'fixed' && hasFixed(b.k)) n += 2;
        if (b.k === 'logout' && mode === 'direct') n += 1;
        if (b.k === 'download' && mode !== 'ask') n += 2;
        if (b.k === 'createHr' && mode === 'mine') n += 2;
    });
    return n;
}
function rowHtml(b) {
    const mode = modeOf(b.k);
    const locked = isLocked(b.k);
    const select = `<select class="so-fld mb-sel" data-mb="${b.k}" aria-label="${esc(nameOfButton(b))}" data-help-key="mbModo"${locked ? ' disabled' : ''}>${optionsOf(b.k).map((m) => `<option value="${m}"${m === mode ? ' selected' : ''}>${esc(t(optionKey(b.k, m)))}</option>`).join('')}</select>`;
    let fixed = '';
    if (b.type === 'entrar' && mode === 'fixed') {
        const label = state.labels[b.k] || '';
        fixed = `<span class="mb-fixed">${label ? esc(t('main.mbFixedValue', { value: label })) : esc(t('main.mbFixedNone'))}</span>${locked ? '' : `<button type="button" class="btn btn-secondary mb-pick" data-mb-pick="${b.k}" data-help-key="mbElegir">${esc(t(label ? 'main.mbChange' : 'main.mbChoose'))}</button>`}`;
    }
    // con candado (Detalle 4): la compañía lo fijó, se ve el candado y no se cambia
    const lock = locked ? `<span class="mb-lock" title="${esc(t('main.cbrMbLockedTitle'))}" data-help-key="mbCandado"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true" focusable="false"><rect x="2" y="5.5" width="8" height="5.5" rx="1.2"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg> ${esc(t('main.cbrMbLocked'))}</span>` : '';
    return `<div class="mb-row${locked ? ' mb-row-locked' : ''}"><div class="mb-nm"><b>${esc(nameOfButton(b))}</b><small>${esc(t(b.where))}</small></div><div class="mb-ctl"><span class="mb-lb">${esc(t(b.label))}</span>${select}${fixed}${lock}</div></div>`;
}
// las pestañas de la pantalla: Todos mis botones y Vistas favoritas (con cuántas lleva)
function tabsHtml() {
    const count = (n) => (n ? `<span class="mn-tab-n">${n}</span>` : '');
    const tabs = [['botones', esc(t('main.mbTabButtons'))], ['vistas', `${esc(t('main.mbTabViews'))}${count((state.views || []).length)}`], ['recurrentes', `${esc(t('main.mbTabRecurring'))}${count((state.recurring || []).length)}`]];
    return `<div class="mn-tabs mb-tabs" role="tablist" data-help-key="mbTabs">${tabs.map(([id, label]) => `<button type="button" class="mn-tab" role="tab" data-mb-tab="${id}" aria-selected="${id === state.tab}">${label}</button>`).join('')}</div>`;
}
// ---- Recurrentes: los filtros que repite en cada pantalla (últimos 30 días); el sistema los cuenta solo -----------------------------------------------------------------------------------------------------------
function recurringHtml() {
    const list = state.recurring || [];
    const max = Math.max(1, ...list.map((r) => r.count));
    const groups = [];
    list.forEach((r) => { const label = r.screenLabel || r.href; let g = groups.find((x) => x.label === label); if (!g) { g = { label, items: [] }; groups.push(g); } g.items.push(r); });
    const rows = groups.map((g) => `<div class="mb-group">${esc(g.label)}</div>${g.items.map((r) => {
        const idx = list.indexOf(r);
        const summary = (r.filter && r.filter.meta && r.filter.meta.summary) || '';
        return `<div class="mb-view mb-rec" data-rec-idx="${idx}"><div class="mb-view-nm"><b>${esc(t('main.recRepeated'))}</b><small>${esc(summary)}</small></div>
            <div class="mb-rec-bar" aria-hidden="true"><i style="width:${Math.round((r.count / max) * 100)}%"></i></div><span class="mb-rec-n">${esc(t('main.recTimes', { n: r.count }))}</span>
            <div class="mb-view-acts"><button type="button" class="btn btn-secondary mb-mini" data-rec-open="${idx}">${esc(t('main.favOpen'))}</button><button type="button" class="btn btn-secondary mb-mini" data-rec-pin="${idx}">${esc(t('main.recPin'))}</button><button type="button" class="btn btn-secondary mb-mini" data-rec-hide="${idx}">${esc(t('main.recHide'))}</button></div></div>`;
    }).join('')}`).join('');
    return `<div class="mb-box mb-views" data-help-key="mbRecurrentes"><p class="mb-rule">${t('main.recRule', { n: 3 })}</p>
        ${list.length ? rows : `<p class="mb-empty">${esc(t('main.recEmpty'))}</p>`}
        <p class="mb-save"><button type="button" class="btn btn-secondary mb-mini" data-rec-clear="1" data-help-key="recClear">${esc(t('main.recClear'))}</button></p></div>`;
}
async function recCall(method, path, body) {
    try {
        const res = await fetch(`${USAGE_API}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
        if (!res.ok) throw new Error(`usage ${res.status}`);
        state.recurring = (await res.json()).recurring || [];
        return true;
    } catch (err) {
        console.error('Recurrentes: no se pudo guardar', err);
        Dashboard.showToast(t('main.mbSaveError'), 'error');
        return false;
    }
}
async function recClick(event) {
    const idxOf = (attr) => { const el = event.target.closest(`[${attr}]`); return el ? Number(el.getAttribute(attr)) : null; };
    const item = (i) => (state.recurring || [])[i];
    let i;
    if ((i = idxOf('data-rec-open')) !== null) {
        const r = item(i);
        if (r) Dashboard.openFavoriteView({ id: `rec-${i}`, name: (r.filter.meta && r.filter.meta.summary) || '', href: r.href, tableKey: r.tableKey, screenLabel: r.screenLabel, filter: r.filter, layout: null, context: null });
        return;
    }
    if ((i = idxOf('data-rec-pin')) !== null) {
        const r = item(i);
        if (!r) return;
        const summary = (r.filter.meta && r.filter.meta.summary) || r.screenLabel || '';
        const res = await fetch(VIEWS_API, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: summary.slice(0, 80) || t('main.favNamePlaceholder'), href: r.href, tableKey: r.tableKey, screenLabel: r.screenLabel, filter: r.filter, layout: null, context: null }) });
        if (res.status === 409) { Dashboard.showToast(t('main.favMax'), 'warning'); return; }
        if (!res.ok) { Dashboard.showToast(t('main.mbSaveError'), 'error'); return; }
        const body = await res.json();
        state.views = body.views || [];
        Dashboard.setFavoriteViews(state.views); // la barra «Mis vistas» se pone al día
        Dashboard.showToast(t('main.recPinned', { name: body.view.name }), 'success');
        await load(); // el que se fijó deja de ser sugerencia
        return;
    }
    if ((i = idxOf('data-rec-hide')) !== null) {
        const r = item(i);
        if (r && await recCall('POST', '/hide', { href: r.href, tableKey: r.tableKey, sig: r.sig })) { Dashboard.showToast(t('main.recHidden'), 'info'); render(); }
        return;
    }
    if (event.target.closest('[data-rec-clear]')) {
        if (await Dashboard.confirm(t('main.recClearConfirm')) && await recCall('DELETE', '')) { Dashboard.showToast(t('main.recCleared'), 'info'); render(); }
    }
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
    if (state.tab === 'vistas' || state.tab === 'recurrentes') {
        root.innerHTML = `<section class="mb-top" data-help-key="mbPantalla"><div class="mb-head"><h2>${esc(t('main.mbTitle'))}</h2><p class="admin-hint">${esc(t('main.mbHint'))}</p></div>${tabsHtml()}${state.tab === 'vistas' ? viewsHtml() : recurringHtml()}</section>`;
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
                ${buttonsOfType(type.id).map(rowHtml).join('')}
                <p class="mb-save" data-help-key="mbClics">${esc(n ? t('main.mbSaved', { n }) : t('main.mbSavedNone'))} <span>${esc(t('main.mbEstimate'))}</span></p>
            </div>
        </div></section>`;
}
async function put(modes) {
    state.saving = true;
    try {
        const res = await fetch('/api/me/defaults', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modes }) });
        if (res.status === 403) {
            // la compañía lo fijó con candado (el servidor es quien manda): se avisa y se vuelve a leer lo que vale
            Dashboard.showToast(t('main.cbrLockedToast'), 'warning');
            state.saving = false;
            await load();
            return;
        }
        if (!res.ok) throw new Error(`put ${res.status}`);
        const body = await res.json();
        state.modes = body.modes || {};
        state.locks = body.locks || state.locks;
        if (modes.logout) { try { localStorage.setItem('logoutMode', modes.logout); } catch { /* sin almacenamiento */ } } // el Botón Salir cambia al momento
        Dashboard.cacheButtonModes(state.modes, undefined, state.locks); // Descargar y Crear lo leen en cualquier pantalla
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
    if (isLocked(k)) { render(); return; } // con candado de la compañía no se cambia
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
    state.tab = TABS.includes(tab) ? tab : 'botones';
    state.renaming = null;
    const wanted = state.tab === 'botones' ? '' : `#${state.tab}`;
    if (location.hash !== wanted) history.replaceState(null, '', wanted || location.pathname + location.search);
    render();
}
window.addEventListener('hashchange', () => setTab(tabFromHash()));
$('mb-root').addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-mb-tab]');
    if (tabBtn) { setTab(tabBtn.dataset.mbTab); return; }
    if (state.tab === 'vistas') { viewsClick(event); return; }
    if (state.tab === 'recurrentes') { recClick(event); return; }
    const type = event.target.closest('[data-mb-type]');
    if (type) { state.type = type.dataset.mbType; render(); return; }
    const pick = event.target.closest('[data-mb-pick]');
    if (pick && !isLocked(pick.dataset.mbPick)) Dashboard.openDefaultPickerModal(pick.dataset.mbPick);
});
// el valor fijo se guardó (desde el selector de aquí o desde Configuración botones): se vuelve a leer
document.addEventListener('sgn:defaults-saved', () => { load(); });

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        state.tab = tabFromHash();
        await load();
    } catch (err) {
        console.error('Todos mis botones failed to initialize:', err);
    }
})();
})();
