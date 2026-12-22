// ---------------------------------------------------------------------------
// «Todos mis botones» (Daniel, 2026-12-01, Configuración de Botones: «cada persona deja programado lo que siempre hace y se ahorra clics»).
// Diseño B «Tu día en el sistema» (Daniel, 2026-12-23): los botones se ordenan por MOMENTO del día (Cuando entro, Mientras trabajo, Cuando autorizo, Cuando salgo) y a la izquierda, fijo, cuántos clics se ahorra.
//   · Cada botón tiene su TIPO y cada tipo dice qué se puede programar: «Al entrar» (Departamento, Área y Centros de costo: el último que usé, uno fijo o preguntar al entrar), «Sesión» (Salir), «Descargar», «Crear» y «Acciones» (Autorizar).
//   · «Solo para mí»: manda sobre lo que la empresa deja para todos (TI › Configuración Compañía). Solo salen valores a los que la persona tiene acceso (los elige con los mismos selectores de Configuración botones).
//   · Se guarda en la cuenta (/api/me/defaults: modes), así que la sigue a cualquier navegador. Sin hoja nueva en el árbol: la abre quien ve el menú «Configuración botones».
//   · Las pantallas favoritas y «Los que más uso» ya NO viven aquí: están en el icono Marcadores de la barra de arriba (Dashboard.js › renderBookmarksMenu). Aquí solo queda un aviso que lo dice y el borrado del conteo de filtros repetidos.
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
// los momentos del día, en el orden en que pasan; cada uno junta los tipos de botón que le tocan
const MOMENTS = [
    { id: 'entrar', name: 'main.mbMomEntrar', sub: 'main.mbMomEntrarSub', types: ['entrar'] },
    { id: 'trabajo', name: 'main.mbMomTrabajo', sub: 'main.mbMomTrabajoSub', types: ['descargar', 'crear'] },
    { id: 'autorizo', name: 'main.mbMomAutorizo', sub: 'main.mbMomAutorizoSub', types: ['acciones'] },
    { id: 'salgo', name: 'main.mbMomSalgo', sub: 'main.mbMomSalgoSub', types: ['sesion'] },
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
const state = { defaults: null, modes: {}, labels: {}, saving: false, locks: [], rules: {} };
const USAGE_API = '/api/me/filter-usage';

async function load() {
    try {
        const defRes = await fetch('/api/me/defaults', { credentials: 'include', cache: 'no-store' });
        if (!defRes.ok) throw new Error(`defaults ${defRes.status}`);
        const body = await defRes.json();
        state.defaults = body.defaults || {};
        state.modes = body.modes || {};
        state.locks = body.locks || [];
        state.rules = body.rules || {};
        Dashboard.cacheButtonModes(state.modes, body.userId, state.locks); // lo leído aquí también deja al día lo que recuerda este navegador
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
// el nombre que la compañía le puso al botón (si le puso uno) y si la compañía lo fijó con candado
const nameOfButton = (b) => ((state.rules[b.k] || {}).label || t(b.name));
const isLocked = (k) => state.locks.includes(k);
// dentro de su tipo, primero los que la compañía ordenó (1, 2, 3…) y después los demás en su orden de siempre
function buttonsOfType(typeId) {
    const list = BUTTONS.filter((b) => b.type === typeId);
    const pos = (b) => { const o = (state.rules[b.k] || {}).order; return Number.isInteger(o) ? o : 1000 + list.indexOf(b); };
    return list.slice().sort((a, b) => pos(a) - pos(b));
}
const buttonsOfMoment = (moment) => moment.types.flatMap(buttonsOfType);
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
// y «Mi sitio ya puesto» evita elegir el sitio y el centro (2). MAX_CLICKS = lo más que ese botón puede ahorrar (para la barrita «n de max» de cada momento).
const MAX_CLICKS = { department: 2, area: 2, costCenters: 2, logout: 1, download: 2, createHr: 2 };
function clicksOf(b) {
    const mode = modeOf(b.k);
    if (b.type === 'entrar' && mode === 'fixed' && hasFixed(b.k)) return 2;
    if (b.k === 'logout' && mode === 'direct') return 1;
    if (b.k === 'download' && mode !== 'ask') return 2;
    if (b.k === 'createHr' && mode === 'mine') return 2;
    return 0;
}
const clicksSaved = () => BUTTONS.reduce((n, b) => n + clicksOf(b), 0);
function momentSaved(moment) {
    const list = buttonsOfMoment(moment);
    return { n: list.reduce((a, b) => a + clicksOf(b), 0), max: list.reduce((a, b) => a + (MAX_CLICKS[b.k] || 0), 0) };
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
// El icono Marcadores de la barra de arriba, ¿lo puede ver esta persona? (Si su hoja no lo da, el aviso de abajo no se muestra.)
const bookmarksIconVisible = () => { const menu = document.getElementById('bookmarks-menu'); return !!menu && !menu.classList.contains('top-bar-btn-hidden'); };

function render() {
    const root = $('mb-root');
    if (!state.defaults) { root.innerHTML = `<section class="sc-card"><p>${esc(t('main.mbLoadError'))}</p></section>`; return; }
    const n = clicksSaved();
    const day = MOMENTS.map((m) => `<li class="mb-moment" data-help-key="mbMomento"><h3>${esc(t(m.name))}</h3><p class="mb-moment-sub">${esc(t(m.sub))}</p><div class="mb-box">${buttonsOfMoment(m).map(rowHtml).join('')}</div></li>`).join('');
    const mini = MOMENTS.map((m) => {
        const s = momentSaved(m);
        return `<div class="mb-mini"><span><b>${esc(t(m.name))}</b><em>${s.max ? esc(t('main.mbGainOf', { n: s.n, max: s.max })) : esc(t('main.mbGainNone'))}</em></span><i aria-hidden="true"><s style="width:${s.max ? Math.round((s.n / s.max) * 100) : 0}%"></s></i></div>`;
    }).join('');
    const company = Dashboard.isClientAdmin ? `<a class="mb-company" href="OpTIConfigBotones.html" data-help-key="mbEmpresa">${esc(t('main.mbCompanyValues'))}</a>` : '';
    const pointer = bookmarksIconVisible()
        ? `<div class="mb-pointer" data-help-key="mbPuntero"><span><i class="bx bx-bookmarks" aria-hidden="true"></i><span>${t('main.mbPointer')}</span></span><button type="button" class="btn btn-secondary mb-mini-btn" data-mb-open-marks="1">${esc(t('main.mbPointerBtn'))}</button></div>`
        : '';
    root.innerHTML = `<section class="mb-top" data-help-key="mbPantalla">
        <div class="mb-head"><h2>${esc(t('main.mbDayTitle'))}</h2><p class="admin-hint">${esc(t('main.mbHint'))}</p></div>
        <div class="mb-bgrid">
            <aside class="mb-side">
                <div class="mb-gain" aria-live="polite" data-help-key="mbClics"><span>${esc(t('main.mbGainYouSave'))}</span><b>≈ ${n} ${esc(t(n === 1 ? 'main.mbClickOne' : 'main.mbClickMany'))}</b><span>${esc(t('main.mbGainPerDay'))}</span><small>${esc(t('main.mbEstimate'))}</small></div>
                <div class="mb-minis" data-help-key="mbBarritas">${mini}</div>
                <div class="mb-scope" data-help-key="mbAplica"><span class="mb-scope-lb">${esc(t('main.mbScopeTitle'))}</span><span class="mb-scope-pill">${esc(t('main.mbScopeMineShort'))}</span><small>${esc(t('main.mbScopeMineNote'))}</small>${company}</div>
            </aside>
            <ol class="mb-day">${day}</ol>
        </div>
        ${pointer}
        <p class="mb-filters" data-help-key="mbFiltros"><span>${esc(t('main.mbFiltersNote'))}</span> <button type="button" class="btn btn-secondary mb-mini-btn" data-mb-clear-filters="1">${esc(t('main.mbFiltersClear'))}</button></p>
    </section>`;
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
// «Borrar el conteo de filtros»: el sistema cuenta, solo para ella, los filtros que repite en cada pantalla (para sugerir «★ Guardar como favorito»); aquí lo borra
async function clearFilterUsage() {
    if (!(await Dashboard.confirm(t('main.recClearConfirm')))) return;
    try {
        const res = await fetch(USAGE_API, { method: 'DELETE', credentials: 'include' });
        if (!res.ok) throw new Error(`usage ${res.status}`);
        Dashboard.showToast(t('main.recCleared'), 'info');
    } catch (err) {
        console.error('Filtros repetidos: no se pudo borrar', err);
        Dashboard.showToast(t('main.mbSaveError'), 'error');
    }
}
$('mb-root').addEventListener('change', (event) => {
    const sel = event.target.closest('[data-mb]');
    if (sel) setMode(sel.dataset.mb, sel.value);
});
$('mb-root').addEventListener('click', (event) => {
    const pick = event.target.closest('[data-mb-pick]');
    if (pick && !isLocked(pick.dataset.mbPick)) { Dashboard.openDefaultPickerModal(pick.dataset.mbPick); return; }
    // «Abrir Marcadores»: sube y abre el icono de la barra de arriba, para que la persona lo vea donde está
    if (event.target.closest('[data-mb-open-marks]')) {
        $('page-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => document.getElementById('bookmarks-btn')?.click(), 0); // después de este clic: si no, el clic de ahora cerraría lo que se acaba de abrir
        return;
    }
    if (event.target.closest('[data-mb-clear-filters]')) clearFilterUsage();
});
// el valor fijo se guardó (desde el selector de aquí o desde Configuración botones): se vuelve a leer
document.addEventListener('sgn:defaults-saved', () => { load(); });
// cambió el idioma: se vuelve a dibujar con los textos nuevos
document.addEventListener('dashboard:language-changed', () => { if (state.defaults) render(); });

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
