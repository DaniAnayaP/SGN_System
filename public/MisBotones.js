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
const state = { type: 'entrar', defaults: null, modes: {}, labels: {}, saving: false };

async function load() {
    try {
        const res = await fetch('/api/me/defaults', { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error(`defaults ${res.status}`);
        const body = await res.json();
        state.defaults = body.defaults || {};
        state.modes = body.modes || {};
        state.labels = Dashboard.describeEntryDefaults(state.defaults);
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
function render() {
    const root = $('mb-root');
    if (!state.defaults) { root.innerHTML = `<section class="sc-card"><p>${esc(t('main.mbLoadError'))}</p></section>`; return; }
    const type = TYPES.find((x) => x.id === state.type) || TYPES[0];
    const count = (id) => BUTTONS.filter((b) => b.type === id).length;
    const n = clicksSaved();
    root.innerHTML = `<section class="mb-top" data-help-key="mbPantalla">
        <div class="mb-head"><h2>${esc(t('main.mbTitle'))}</h2><p class="admin-hint">${esc(t('main.mbHint'))}</p>
            <p class="admin-hint mb-scope"><b>${esc(t('main.mbScope'))}</b> ${esc(t('main.mbScopeMine'))}${Dashboard.isClientAdmin ? ` · ${esc(t('main.mbScopeAll'))}` : ''}</p></div>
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
$('mb-root').addEventListener('click', (event) => {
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
        await load();
    } catch (err) {
        console.error('Todos mis botones failed to initialize:', err);
    }
})();
})();
