// ---------------------------------------------------------------------------
// Cadena de Suministro › Centro de Distribución › Cargas Manuales › Registros Información (Daniel, 2026-11-25, «Sí a las propuestas, con la opción B»): el histórico de lo que se carga a mano.
// Un registro es un tipo de dato con su plantilla y su periodicidad: «Cargos por sitio mensuales» (un mes por columna) y «Existencias actuales diarias» (una foto por día). Las cargas SOLO AGREGAN:
// un mes nuevo entra como columna nueva, un código nuevo como renglón nuevo y nada de lo ya cargado se modifica; una carga equivocada se anula (no se borra).
// Dos tablas estándar: «Datos» (un renglón por unidad y código, con un mes —o un día— por columna) y «Cargas» (el historial). «Cargar registro» abre la ventana de carga: con la plantilla (las columnas se reconocen solas)
// o con mi Excel (tal como sale del otro sistema; se emparejan sus columnas una vez); las dos terminan en la misma revisión. Los botones son del árbol (colRegCargarPlantillaAuth, colRegCargarExcelAuth, colRegAnularAuth).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-registries';
const DATA_TABLE = 'registros';
const LOADS_TABLE = 'registros-cargas';
const DIM_COLUMNS = [
    { col: 'colRegUnidad', field: 'unidad', dim: 'unidad' }, { col: 'colRegUnidadNombre', field: 'unidadNombre', dim: 'unidadNombre' }, { col: 'colRegCodigo', field: 'codigo', dim: 'codigo' },
    { col: 'colRegDescripcion', field: 'descripcion', dim: 'descripcion' }, { col: 'colRegCategoria', field: 'categoria', dim: 'categoria' }, { col: 'colRegUdm', field: 'udm', dim: 'udm' },
];
const LOAD_COLUMNS = ['colRegCargaArchivo', 'colRegCargaOrigen', 'colRegCargaFechaHora', 'colRegCargaPor', 'colRegCargaPeriodos', 'colRegCargaRenglones', 'colRegCargaNuevos', 'colRegCargaAgregados', 'colRegCargaYaEstaba', 'colRegCargaDistintos', 'colRegCargaErrores', 'colRegCargaEstado'];
const ISSUES_SHOWN = 200;
const CHANGES_SHOWN = 50; // los datos que cambian que se enseñan antes de cargar (el resto solo se cuenta)
// la paleta de las clasificaciones de columnas (el color de la banda de cada clasificación y los círculos de la ventana de cargar)
const CLASS_COLORS = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a'];
const FIRST_ROWS = 100; // los renglones que se dibujan al entrar
const NEXT_ROWS = 200; // los que se agregan al bajar o con «Mostrar más»
const t = (key, params) => Dashboard.t(key, params);
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// un solo formateador por idioma: toLocaleString con opciones arma uno nuevo en cada llamada, y la tabla de datos formatea decenas de miles de celdas
const NUM_FORMATS = {};
const num = (n) => {
    const l = lang() === 'en' ? 'en-US' : 'es-MX';
    return (NUM_FORMATS[l] || (NUM_FORMATS[l] = new Intl.NumberFormat(l, { maximumFractionDigits: 3 }))).format(Number(n || 0));
};
const MONTH_ABBR = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] };
function periodLabel(period) {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(period || '');
    if (!m) return String(period || '');
    const abbr = MONTH_ABBR[lang()][Number(m[2]) - 1];
    return m[3] ? `${m[3]}/${abbr}/${m[1]}` : `${abbr}-${m[1].slice(2)}`;
}
const periodKey = (period) => `p_${String(period).replace(/-/g, '_')}`;
const todayStamp = () => { const d = new Date(); return `${Dashboard.fileStamp(d)}`; };

const st = { drawn: 0, cf: null, seq: 0, lastLoadId: null, registries: [], key: null, tab: 'data', data: null, loads: null, canTemplate: false, canExcel: false, canAnnul: false, canAddRow: false, canEditRow: false, editing: null, canCreateRegistry: false, text: '', loadsInit: false, loadPick: new Set(), numCols: new Set() };
// El nombre de un registro: los dos de siempre se traducen; los que agregó el cliente llevan el nombre que él les puso.
const regName = (reg) => (reg && (reg.name || (reg.nameKey ? t(reg.nameKey) : ''))) || t('menu.cmRegistrosInformacion');
const currentRegistry = () => st.registries.find((r) => r.key === st.key) || null;
// ¿Puede ADMINISTRAR el registro que se ve? (su botón del árbol, y en un Específico ajeno —compartido— el servidor dice manageLocked: solo lo administran quien lo creó y los administradores)
const canManageCurrent = () => { const r = currentRegistry(); return !!st.canCreateRegistry && !(r && r.manageLocked); };
const wrapperOf = (tableId) => document.querySelector(`[data-table-id="${tableId}"]`);
const tableOf = (tableId) => wrapperOf(tableId)?.querySelector('table.data-table');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        if (window.TableFill) window.TableFill.start(); // la tabla llena el alto libre de la pantalla y la página no tiene barra propia (TableFill.js)
        if (window.RegistryColorUi) window.RegistryColorUi.attach({
            t: (key, params) => Dashboard.t(key, params),
            wrapper: () => wrapperOf(DATA_TABLE),
            tbody: () => { const table = tableOf(DATA_TABLE); return table ? table.tBodies[0] : null; },
            usable: () => !!(st.data && isFlex(st.data)),
            canAll: () => !!(st.data && st.data.canColorAll),
            rowLabel: (tr) => { const b = tr.querySelector('[data-reg-hist]'); return b ? rowLabelAt(Number(b.dataset.regHist)) : ''; },
            send: (method, path, body) => sendManual(method, path, body),
            openModal,
            toast: (text, kind) => Dashboard.showToast(text, kind),
            lang: () => lang(),
            tz: () => tzOffset(),
            getFilter: () => (Dashboard.getTableColorFilter ? Dashboard.getTableColorFilter(DATA_TABLE) : null), // «Filtrar por color» (el filtro vive en el motor de tablas)
            setFilter: (spec) => { if (Dashboard.setTableColorFilter) Dashboard.setTableColorFilter(DATA_TABLE, spec); },
        });
        await loadRegistries();
        // «＋ Agregar nuevo registro» (?nuevo=1): solo la ventana de alta, sin pedir ni dibujar otro registro detrás; al cancelar se abre el registro que se estaba viendo
        if (new URLSearchParams(location.search).get('nuevo') === '1' && st.canCreateRegistry) {
            const page = document.querySelector('.page-content');
            if (page) page.hidden = true;
            openCreateRegistry(() => location.replace(location.pathname), areaFromUrl());
            return;
        }
        // cada registro agregado tiene su propia pantalla en el menú (?registry=); sin él, el último que se vio
        const wanted = new URLSearchParams(location.search).get('registry') || sessionStorage.getItem('regCurrent');
        st.key = (st.registries.find((r) => r.key === wanted) || st.registries[0] || {}).key || null;
        if (st.key) { try { sessionStorage.setItem('regCurrent', st.key); } catch { /* sin almacenamiento */ } }
        // Compartidos (Daniel, 2026-12-11): si este registro me lo compartió otra persona, abrirlo quita su punto de «nuevo» (el servidor solo lo marca si de verdad me lo comparten)
        if (st.key && Dashboard.markSharedSeen) Dashboard.markSharedSeen('registry', st.key);
        renderManage();
        await refreshData();
        wireStatic();
        openNewFromMenu();
    } catch (err) {
        console.error('Registros Información: failed to initialize', err);
    }
})();

async function loadRegistries() {
    const res = await fetch(API, { credentials: 'include' });
    if (!res.ok) throw new Error('load failed');
    const body = await res.json();
    st.registries = body.registries || [];
    st.canTemplate = !!body.canTemplate; st.canExcel = !!body.canExcel; st.canAnnul = !!body.canAnnul; st.canCreateRegistry = !!body.canCreateRegistry; st.canObsolete = !!body.canObsolete;
}

// Cambiar nombre y desactivar/activar: solo para los registros que agregó el cliente (los dos de siempre no se tocan) y para quien tiene el botón «Crear registro».
function renderManage() {
    let bar = document.getElementById('reg-manage');
    // «Última actualización» va justo debajo del nombre del registro (Daniel, 2026-11-29): se mete en la caja del título; antes de reconstruir la barra (o de quitarla) vuelve a su sitio de siempre, la fila de las pestañas, para no perderla.
    const upd = document.getElementById('reg-updated');
    const regRow = document.querySelector('.reg-row');
    if (upd && regRow && !regRow.contains(upd)) regRow.appendChild(upd);
    const reg = currentRegistry();
    if (!reg) { if (bar) bar.remove(); return; }
    const canManage = !!st.canCreateRegistry; // cambiar nombre, convertir y desactivar (solo los agregados), de «Agregar nuevo registro»; «Pasar a obsoletos» (todos), de su propio botón del árbol
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'reg-manage';
        bar.className = 'reg-manage';
        bar.setAttribute('data-help-key', 'regManage');
        const row = document.querySelector('.reg-row');
        if (row) row.before(bar); else document.querySelector('.page-content').prepend(bar);
    }
    bar.textContent = '';
    // el nombre del registro al inicio de la fila, antes de «Cambiar nombre» (Daniel, 2026-11-27), como el título de un análisis; lo ve todo el que abre el registro
    const titleBox = document.createElement('div'); titleBox.className = 'reg-titlebox';
    const title = document.createElement('h2'); title.className = 'an-title'; title.textContent = regName(reg); titleBox.appendChild(title);
    if (upd) titleBox.appendChild(upd); // la fecha de la última actualización, bajo el nombre
    bar.appendChild(titleBox);
    // Centralizado o Específico (Daniel, 2026-12-11, pieza R1): la etiqueta, y en un Específico quién lo ve y de dónde le llegó a quien mira
    const areaKind = reg.area === 'especifico' ? 'especifico' : 'centralizado';
    const areaPill = document.createElement('span'); areaPill.className = `reg-pill reg-area-pill reg-area-${areaKind}`; areaPill.dataset.helpKey = 'regAreaPill'; areaPill.textContent = t(`main.regArea_${areaKind}`); bar.appendChild(areaPill);
    if (areaKind === 'especifico') {
        const info = document.createElement('span'); info.className = 'reg-area-info'; info.dataset.helpKey = 'regAreaInfo';
        const seen = window.RegCompartir ? window.RegCompartir.seesText(reg) : '';
        info.append(`${t('main.regSeesLabel')}: ${seen}`);
        if (reg.mine) info.append(` · ${t('main.regOrigin_mine')}`);
        else if (reg.sharedBy || reg.createdBy) {
            info.append(` · ${reg.sharedBy ? t('main.regOrigin_shared', { name: reg.sharedBy }) : t('main.regCreatedBy', { name: reg.createdBy })}`);
            if (reg.sharedBy && reg.sharedAt) { const when = document.createElement('span'); info.append(' · '); Dashboard.renderTimeStamp(when, reg.sharedAt); info.appendChild(when); }
        }
        bar.appendChild(info);
    }
    // Recorte por Sitio (pieza R2): en un Centralizado, si una columna de Sitio decide qué renglones ve cada quien. Sin columna designada lo ven todos con el permiso (lo dice la etiqueta, para que nadie lo dé por recortado).
    if (areaKind === 'centralizado' && st.data && st.dataKey === reg.key && st.data.siteClip !== undefined) {
        const sc = st.data.siteClip;
        const mode = !sc ? 'none' : (sc.mode === 'blocked' ? 'blocked' : (sc.broken ? 'broken' : sc.mode));
        const col = sc ? [sc.site, sc.cc].filter(Boolean).join(' · ') : '';
        const pill = document.createElement('span'); pill.className = `reg-pill reg-site-pill${mode === 'none' ? ' is-none' : (mode === 'blocked' || mode === 'broken' ? ' is-warn' : '')}`; pill.dataset.helpKey = 'regSitePill';
        pill.textContent = t(`main.regSitePill_${mode}`, { col }); bar.appendChild(pill);
        if (sc && sc.unsited) { const un = document.createElement('span'); un.className = 'reg-site-unsited'; un.dataset.helpKey = 'regSiteUnsited'; un.textContent = t(sc.unsited === 1 ? 'main.regSiteUnsited1' : 'main.regSiteUnsitedN', { n: num(sc.unsited) }); bar.appendChild(un); }
    }
    if (reg.status !== 'active') { const off = document.createElement('span'); off.className = 'reg-pill reg-pill-off'; off.textContent = t('main.regStatus_inactive'); bar.appendChild(off); }
    if (reg.obsolete) { const ob = document.createElement('span'); ob.className = 'reg-pill reg-pill-off'; ob.textContent = t('main.regStatus_obsolete'); bar.appendChild(ob); }
    // Los botones de manejo van juntos en UN renglón (Daniel, 2026-11-29): al achicarse la página se abrevian solos («Cambiar nombre» → «Renombrar» → «Renom.») y al final queda solo el icono (el nombre completo sigue en title y aria-label).
    const btns = document.createElement('div'); btns.className = 'reg-manage-btns';
    const make = (icon, key, onClick, helpKey, shortKey, locked) => {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'btn btn-secondary reg-manage-btn';
        if (helpKey) btn.dataset.helpKey = helpKey;
        const full = t(key);
        btn.title = locked ? `${full} · ${t('main.regErr_REG_MANAGE_FORBIDDEN')}` : full; btn.setAttribute('aria-label', full);
        // un Específico que te compartieron: ves los botones de administrar pero con candado (bloqueado, no oculto); el servidor también los rechaza
        if (locked) { btn.classList.add('is-locked'); btn.setAttribute('aria-disabled', 'true'); btn.dataset.helpKey = 'regManageLocked'; }
        const ic = document.createElement('i'); ic.className = `bx ${locked ? 'bx-lock-alt' : icon}`; ic.setAttribute('aria-hidden', 'true');
        const lbl = document.createElement('span'); lbl.className = 'reg-manage-lbl'; lbl.textContent = full;
        const steps = [full]; // la escalera de este botón: el nombre completo → su abreviatura (si tiene) → las abreviaturas automáticas (Desactivar → Desac.) → solo el icono
        if (shortKey) { const short = t(shortKey); if (short && short !== shortKey && short.length < full.length) steps.push(short); }
        if (Dashboard.autoAbbrLadder) {
            const last = steps[steps.length - 1];
            Dashboard.autoAbbrLadder(last).slice(1).forEach((text) => { if (text.length < steps[steps.length - 1].length && text.replace(/[\s.·]/g, '').length >= 3) steps.push(text); });
        }
        lbl.dataset.steps = JSON.stringify(steps);
        btn.append(ic, lbl);
        btn.addEventListener('click', locked ? () => Dashboard.showToast(t('main.regErr_REG_MANAGE_FORBIDDEN'), 'error') : onClick);
        btns.appendChild(btn);
        return btn;
    };
    if (!canManage && !st.canObsolete && !reg.canShare) return; // sin ningún permiso de administrar registros solo se ve el nombre
    if (reg.canShare && window.RegCompartir) make('bx-share-alt', 'main.regShare', () => openShareRegistry(reg), 'regShareBtn'); // «Compartir»: solo en un Específico y solo quien lo creó o un administrador
    if (reg.canShare) make('bx-grid-alt', 'main.mxOpenBtn', () => { location.href = `CmMatrizAccesos.html?kind=registry&ref=${encodeURIComponent(reg.key)}`; }, 'mxOpenBtn', 'main.mxOpenShort'); // «Matriz de accesos» (pieza c): quién lo tiene y desde cuándo; mismo criterio que «Compartir» (quien lo creó o la administración)
    const lockMgr = !!reg.manageLocked; // este Específico no es mío ni soy administrador
    if (canManage && reg.custom) make('bx-edit', 'main.regRename', () => openRenameRegistry(reg), 'regInfo_btnRename', 'main.regRenameShort', lockMgr);
    if (reg.custom && window.RegCambiarArea && (reg.canChangeArea || reg.areaLocked)) make('bx-shuffle', 'main.regAreaBtn', () => openChangeAreaRegistry(reg), 'regAreaBtn', 'main.regAreaBtnShort', !reg.canChangeArea); // «Cambiar de área» (pieza d1): solo quien lo creó y los administradores; con candado para quien tiene el botón del árbol pero no lo creó
    if (areaKind === 'centralizado' && window.RegColumnaSitio && (reg.canSiteColumn || reg.siteColumnLocked)) make('bx-map-pin', 'main.regSiteBtn', () => openSiteColumnRegistry(reg), 'regSiteBtn', 'main.regSiteBtnShort', !reg.canSiteColumn); // «Columna de Sitio» (pieza R2): la administración y quien creó el registro; con candado para quien tiene el botón del árbol pero no es ninguno de los dos
    if (canManage && reg.custom && reg.kind !== 'tabla' && !reg.lastLoad && !reg.obsolete) make('bx-table', 'main.regToTabla', () => openConvertRegistry(reg), 'regInfo_btnToTabla', 'main.regToTablaShort', lockMgr); // solo mientras no tenga cargas
    if (canManage && reg.kind !== 'tabla' && !reg.obsolete && reg.periods && reg.periods.length) make('bx-transfer', 'main.regMigrate', () => openMigrateRegistry(reg), 'regMigrateBtn', 'main.regMigrateShort', lockMgr); // pasar a tabla única (Daniel, 2026-11-27)
    if (st.canObsolete) make(reg.obsolete ? 'bx-archive-out' : 'bx-archive-in', reg.obsolete ? 'main.regRestoreObsolete' : 'main.regMakeObsolete', () => toggleObsolete(reg), reg.obsolete ? 'regInfo_btnRestoreObsolete' : 'regInfo_btnMakeObsolete', reg.obsolete ? 'main.regRestoreObsoleteShort' : 'main.regMakeObsoleteShort', lockMgr);
    if (canManage && reg.custom) make(reg.status === 'active' ? 'bx-hide' : 'bx-show', reg.status === 'active' ? 'main.regDeactivate' : 'main.regActivate', () => toggleRegistry(reg), reg.status === 'active' ? 'regInfo_btnDeactivate' : 'regInfo_btnActivate', undefined, lockMgr);
    if (btns.children.length) { bar.appendChild(btns); watchManageButtons(bar, btns); }
}
// Los botones de manejo caben en UN renglón: si no caben, el más ancho pasa a su abreviatura, luego el siguiente más ancho, y al final quedan solo los iconos (el nombre completo sigue en title y aria-label).
// Se parte siempre del nombre completo y se avanza de uno en uno, así que con más ancho vuelve todo a como era. La medida es el contenedor de los botones (nowrap, sin encogerlos): si su contenido pasa de su ancho, no caben.
function fitManageButtons(btns) {
    const items = [...btns.querySelectorAll('.reg-manage-btn')].map((b) => { const l = b.querySelector('.reg-manage-lbl'); return { b, l, steps: JSON.parse(l.dataset.steps || '[]'), at: 0 }; });
    const apply = (it) => {
        const icon = it.at >= it.steps.length;
        it.l.hidden = icon;
        if (!icon) it.l.textContent = it.steps[it.at];
        it.b.classList.toggle('reg-icon-only', icon);
    };
    items.forEach(apply);
    const overflow = () => btns.scrollWidth > btns.clientWidth + 1;
    while (overflow()) {
        const next = items.filter((it) => it.at < it.steps.length).sort((a, c) => c.l.offsetWidth - a.l.offsetWidth)[0]; // el de la etiqueta más ancha que todavía puede achicarse
        if (!next) break;
        next.at += 1;
        apply(next);
    }
}
let manageObserver = null;
function watchManageButtons(bar, btns) {
    if (manageObserver) manageObserver.disconnect();
    const run = () => { if (btns.isConnected) fitManageButtons(btns); };
    run();
    if (typeof ResizeObserver === 'function') { manageObserver = new ResizeObserver(() => run()); manageObserver.observe(bar); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
}
// La opción «＋ Agregar nuevo registro» del menú lateral abre esta pantalla con ?nuevo=1: se muestra la ventana de alta (solo con el botón «Crear registro») y se limpia la dirección.
function openNewFromMenu() {
    const params = new URLSearchParams(location.search);
    if (params.get('nuevo') !== '1') return;
    const area = areaFromUrl();
    params.delete('nuevo'); params.delete('area');
    history.replaceState(null, '', params.toString() ? `${location.pathname}?${params}` : location.pathname);
    if (st.canCreateRegistry) openCreateRegistry(undefined, area);
}
function regErrorText(body) {
    const code = body && body.code;
    return ['REG_NAME_REQUIRED', 'REG_NAME_TAKEN', 'REG_KIND', 'REG_FORBIDDEN', 'REG_STATUS', 'REG_BUILTIN', 'REG_HAS_DATA', 'REG_OBSOLETE', 'REG_MIGRATE_KIND', 'REG_NO_DATA', 'REG_MIGRATION_EXISTS', 'REG_MIGRATION_STATE', 'REG_MIGRATION_UNVERIFIED', 'REG_BUSY', 'REG_MANAGE_FORBIDDEN', 'REG_AREA', 'REG_SHARE_FORBIDDEN', 'REG_NOT_SPECIFIC', 'REG_SHARE_TARGET', 'REG_SHARE_LIMIT'].includes(code) ? t(`main.regErr_${code}`) : t('admin.saveError');
}
function openModal(html, helpKey, onReady, afterClose) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true" data-help-key="${helpKey}">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); if (afterClose) afterClose(); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-reg-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}
async function sendRegistry(method, url, body) {
    const res = await fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
    return out;
}
// Registro nuevo: nombre, cada cuánto se carga y qué mide. Siempre lleva las mismas columnas de referencia (Unidad, Descripción Unidad, Código, Descripción, Categoría y UDM); al crearlo se abre su pantalla.
// El «＋ Agregar nuevo registro» de cada grupo de la barra (Centralizados / Específicos) trae `&area=`: la ventana de alta abre con esa opción ya marcada (se puede cambiar)
const areaFromUrl = () => { const a = new URLSearchParams(location.search).get('area'); return a === 'centralizado' || a === 'especifico' ? a : ''; };
function openCreateRegistry(afterClose, preArea) {
    openModal(`<h3>${esc(t('main.regNewTitle'))}</h3>
        <label for="reg-n-name">${esc(t('main.regNewName'))}</label><input type="text" id="reg-n-name" maxlength="80" autocomplete="off" data-help-key="regInfo_regName">
        <div class="an-share-modes reg-area-choice" role="radiogroup" aria-label="${esc(t('main.regNewArea'))}" data-help-key="regAreaChoice">
            <label class="an-share-mode"><input type="radio" name="reg-n-area" value="centralizado"><span><b>${esc(t('main.regArea_centralizado'))}</b><small>${esc(t('main.regAreaHint_centralizado'))}</small></span></label>
            <label class="an-share-mode"><input type="radio" name="reg-n-area" value="especifico"><span><b>${esc(t('main.regArea_especifico'))}</b><small>${esc(t('main.regAreaHint_especifico'))}</small></span></label>
        </div>
        <p class="admin-hint" data-help-key="regAreaSite"><i class="bx bx-map-pin" aria-hidden="true"></i> ${esc(t('main.regNewSiteHint'))}</p>
        <p class="admin-error" id="reg-n-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-go data-help-key="regInfo_createGo">${esc(t('main.regNewCreate'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regCancel'))}</button></div>`, 'regNewDialog', (overlay) => {
        if (preArea) { const radio = overlay.querySelector(`input[name="reg-n-area"][value="${preArea}"]`); if (radio) radio.checked = true; }
        overlay.querySelector('#reg-n-name').focus();
        overlay.querySelector('#reg-n-name').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); overlay.querySelector('[data-reg-go]').click(); } });
        overlay.querySelector('[data-reg-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget;
            const el = overlay.querySelector('#reg-n-error');
            btn.disabled = true; el.hidden = true;
            try {
                const area = (overlay.querySelector('input[name="reg-n-area"]:checked') || {}).value || ''; // sin elegir no se crea: el servidor pide el área (REG_AREA)
                const out = await sendRegistry('POST', API, { name: overlay.querySelector('#reg-n-name').value, area });
                sessionStorage.setItem('regCurrent', out.registry.key);
                location.href = `CmRegistrosInformacion.html?registry=${encodeURIComponent(out.registry.key)}`; // el menú ya la trae como pantalla nueva
            } catch (e) { btn.disabled = false; el.textContent = regErrorText(e.body); el.hidden = false; }
        });
    }, afterClose);
}
// «Compartir» un registro Específico (RegCompartir.js): al guardar se vuelve a pedir la lista para que la barra diga a cuántos se comparte.
function openShareRegistry(reg) {
    if (!window.RegCompartir) return;
    window.RegCompartir.open({
        registry: reg,
        modal: (html, onReady) => openModal(html, 'regShareDialog', onReady),
        onSaved: async () => { try { await loadRegistries(); renderManage(); } catch (err) { console.error('Registros: no se pudo refrescar la lista', err); } },
    });
}
// «Cambiar de área» (RegCambiarArea.js): al guardar la pantalla se abre otra vez en este registro (cambian la etiqueta, la barra y quién lo ve)
function openChangeAreaRegistry(reg) {
    if (!window.RegCambiarArea) return;
    window.RegCambiarArea.open({
        registry: reg,
        modal: (html, onReady) => openModal(html, 'regAreaDialog', onReady),
        onSaved: (saved) => { sessionStorage.setItem('regCurrent', (saved && saved.key) || reg.key); location.href = `CmRegistrosInformacion.html?registry=${encodeURIComponent((saved && saved.key) || reg.key)}`; },
    });
}
// «Columna de Sitio» (RegColumnaSitio.js): al guardar se refresca la lista de registros y se vuelven a pedir los renglones (cambia lo que ve cada quien)
function openSiteColumnRegistry(reg) {
    if (!window.RegColumnaSitio) return;
    window.RegColumnaSitio.open({
        registry: reg,
        modal: (html, onReady) => openModal(html, 'regSiteDialog', onReady),
        onSaved: async () => { try { await loadRegistries(); if (Dashboard.resetServerFilterValues) Dashboard.resetServerFilterValues(DATA_TABLE); await refreshData(); renderManage(); } catch (err) { console.error('Registros: no se pudo refrescar tras elegir la columna de Sitio', err); } },
    });
}
function openRenameRegistry(reg) {
    openModal(`<h3>${esc(t('main.regRename'))}</h3><label for="reg-r-name">${esc(t('main.regNewName'))}</label><input type="text" id="reg-r-name" maxlength="80" value="${esc(reg.name)}" autocomplete="off" data-help-key="regInfo_regName">
        <p class="admin-error" id="reg-r-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-go data-help-key="regInfo_renameGo">${esc(t('main.regRename'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regCancel'))}</button></div>`, 'regRenameDialog', (overlay) => {
        overlay.querySelector('#reg-r-name').focus();
        overlay.querySelector('[data-reg-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget; btn.disabled = true;
            try {
                await sendRegistry('PATCH', `${API}/${encodeURIComponent(reg.key)}`, { name: overlay.querySelector('#reg-r-name').value });
                location.reload(); // el menú trae el nombre nuevo
            } catch (e) { btn.disabled = false; const el = overlay.querySelector('#reg-r-error'); el.textContent = regErrorText(e.body); el.hidden = false; }
        });
    });
}
// Pasar un registro Mensual o Diaria al tipo único (la tabla libre; Daniel, 2026-11-27, «tú pasa los datos y pégalos como deben de estar»): copiar → comprobar → confirmar. El servidor hace la copia en segundo plano (ver registryMigrate.js);
// aquí se elige el nombre, se ve el avance y, al terminar, la comprobación contra lo anterior. Solo con las cifras iguales se puede confirmar; lo anterior no se toca hasta entonces.
function openMigrateRegistry(reg) {
    let timer = null;
    let lastStatus = '';
    openModal(`<h3>${esc(t('main.regMigrateTitle', { name: regName(reg) }))}</h3><div id="reg-mg-body"></div>`, 'regMigrateDialog', (overlay, close) => {
        const body = overlay.querySelector('#reg-mg-body');
        const base = `${API}/${encodeURIComponent(reg.key)}`;
        const fmtN = (n) => Number(n).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { maximumFractionDigits: 2 });
        const get = async () => { const res = await fetch(`${base}/migration?lang=${lang()}`, { credentials: 'include' }); if (!res.ok) throw new Error('failed'); return res.json(); };
        const send = async (path, payload) => {
            const res = await fetch(`${base}${path}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
            return out;
        };
        const showError = (e) => { const el = body.querySelector('#reg-mg-error'); if (!el) return; el.textContent = regErrorText(e && e.body); el.hidden = false; };
        const buttons = (...list) => `<div class="admin-form-actions">${list.join('')}</div>`;
        const MG_HELP = { go: 'regInfo_migGo', confirm: 'regInfo_migConfirm', discard: 'regInfo_migDiscard', open: 'regInfo_migOpen' }; // «Cancelar» y «Cerrar» ya se explican solos
        const btn = (id, key, cls = '') => `<button type="button" class="btn ${cls}" data-mg="${id}"${MG_HELP[id] ? ` data-help-key="${MG_HELP[id]}"` : ''}>${esc(t(key))}</button>`;
        const stopTimer = () => { clearInterval(timer); timer = null; };
        const startTimer = () => { if (!timer) timer = setInterval(refresh, 1500); };
        const bind = (id, fn) => { const b = body.querySelector(`[data-mg="${id}"]`); if (b) b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (e) { b.disabled = false; showError(e); } }); };
        // el final: el anterior pasó a Obsoletos, cuántos análisis ya leen la tabla nueva y cuántos se quedaron leyendo el anterior
        const doneHtml = (mg) => {
            const rep = (mg && mg.report) || {};
            const moved = rep.applied ? rep.applied.moved : 0;
            const kept = (Array.isArray(rep.analyses) ? rep.analyses.length : 0) - moved;
            return `<p class="reg-mg-ok">${esc(t('main.regMigrateDone', { name: regName(reg) }))}</p>${moved ? `<p class="reg-mg-ok">${esc(t(moved === 1 ? 'main.regMigrateDoneAnalysesOne' : 'main.regMigrateDoneAnalyses', { count: String(moved) }))}</p>` : ''}${kept > 0 ? `<p class="note">${esc(t(kept === 1 ? 'main.regMigrateDoneKeptOne' : 'main.regMigrateDoneKept', { count: String(kept) }))}</p>` : ''}${buttons(btn('open', 'main.regMigrateOpen'))}`;
        };
        const draw = (info) => {
            const mg = info.migration;
            const status = mg ? mg.status : 'none';
            if (status === 'copiando') {
                const p = mg.progress || {};
                const pct = p.total ? Math.min(100, Math.round((p.done / p.total) * 100)) : 0;
                body.innerHTML = `<p>${esc(p.phase === 'analisis' ? t('main.regMigrateAnalysisChecking') : (p.phase === 'comprobando' ? t('main.regMigrateChecking') : t('main.regMigrateRunning', { done: fmtN(p.done || 0), total: fmtN(p.total || 0) })))}</p><div class="reg-mg-bar"><span style="width:${pct}%"></span></div><p class="note">${esc(t('main.regMigrateWait'))}</p>`;
                startTimer();
                return;
            }
            stopTimer();
            if (status === 'none') {
                body.innerHTML = `<p>${esc(t('main.regMigrateIntro', { name: regName(reg) }))}</p>
                    <label for="reg-mg-name">${esc(t('main.regMigrateName'))}</label><input type="text" id="reg-mg-name" maxlength="80" autocomplete="off" value="${esc(`${regName(reg)} (tabla)`)}" data-help-key="regInfo_migName">
                    <p class="admin-error" id="reg-mg-error" role="alert" hidden></p>
                    ${buttons(btn('go', 'main.regMigrateGo'), btn('cancel', 'main.regCancel', 'btn-secondary'))}`;
                bind('go', async () => { await send('/migrate?lang=' + lang(), { name: body.querySelector('#reg-mg-name').value }); await refresh(); });
                bind('cancel', async () => close());
            } else if (status === 'copiado') {
                const rep = mg.report || { ok: false, rows: { old: 0, new: 0 }, periods: [], data: [], values: { old: 0, new: 0 } };
                const mark = (ok) => `<span class="${ok ? 'reg-mg-ok' : 'reg-mg-bad'}">${ok ? '✓' : '✗'}</span>`;
                // los análisis que leen este registro: cuáles pasan solos a la tabla nueva (salen idénticos) y cuáles se quedan leyendo el anterior, con el motivo
                const analyses = Array.isArray(rep.analyses) ? rep.analyses : [];
                const anOk = analyses.filter((a) => a.status === 'ok');
                const anSkip = analyses.filter((a) => a.status !== 'ok');
                const analysesHtml = rep.analysesFailed ? `<p class="note">${esc(t('main.regMigrateAnalysesFailed'))}</p>`
                    : (!analyses.length ? `<p class="note">${esc(t('main.regMigrateAnalysesNone'))}</p>`
                        : `<p class="note"><b>${esc(t('main.regMigrateAnalysesTitle'))}</b>${anOk.length ? `: ${mark(true)} ${esc(t('main.regMigrateAnalysesOk', { names: anOk.map((a) => a.name).join(', ') }))}` : ''}</p>${anSkip.length ? `<p class="note">${mark(false)} ${esc(t('main.regMigrateAnalysesSkip'))}: ${anSkip.map((a) => `${esc(a.name)} (${esc(t(`main.regMigrateWhy_${a.reason}`))})`).join(' · ')}</p>` : ''}`);
                body.innerHTML = `<p class="${rep.ok ? 'reg-mg-ok' : 'reg-mg-bad'}">${esc(t(rep.ok ? 'main.regMigrateOk' : 'main.regMigrateBad'))}</p>
                    <p>${esc(t('main.regMigrateRowsLine', { old: fmtN(rep.rows.old), new: fmtN(rep.rows.new) }))} ${mark(rep.rows.ok)}<br>${esc(t('main.regMigrateValuesLine', { old: fmtN(rep.values.old), new: fmtN(rep.values.new) }))}</p>
                    <div class="reg-mg-scroll"><table class="reg-mg-table"><thead><tr><th>${esc(t('main.regMigrateColPeriod'))}</th><th>${esc(t('main.regMigrateColBefore'))}</th><th>${esc(t('main.regMigrateColAfter'))}</th><th>${esc(t('main.regMigrateSumBefore'))}</th><th>${esc(t('main.regMigrateSumAfter'))}</th><th></th></tr></thead><tbody>${rep.periods.map((p) => `<tr><td>${esc(p.label)}</td><td>${fmtN(p.oldCount)}</td><td>${fmtN(p.newCount)}</td><td>${fmtN(p.oldSum)}</td><td>${fmtN(p.newSum)}</td><td>${mark(p.ok)}</td></tr>`).join('')}</tbody></table></div>
                    <p class="note">${esc(t('main.regMigrateDataTitle'))}: ${rep.data.map((d) => `${esc(d.name)} ${fmtN(d.old)} → ${fmtN(d.new)} ${mark(d.ok)}`).join(' · ')}</p>
                    ${analysesHtml}
                    <p class="admin-error" id="reg-mg-error" role="alert" hidden></p>
                    ${buttons(...(rep.ok && st.canObsolete ? [btn('confirm', 'main.regMigrateConfirm')] : []), btn('discard', 'main.regMigrateDiscard', 'btn-secondary'), btn('close', 'main.regClose', 'btn-secondary'))}`;
                bind('confirm', async () => {
                    const out = await send('/migrate/confirm');
                    body.innerHTML = doneHtml(out.migration);
                    bind('open', async () => { sessionStorage.setItem('regCurrent', out.newKey); location.href = `CmRegistrosInformacion.html?registry=${encodeURIComponent(out.newKey)}`; });
                });
                bind('discard', async () => { await send('/migrate/discard'); await refresh(); });
                bind('close', async () => close());
            } else if (status === 'error') {
                body.innerHTML = `<p class="reg-mg-bad">${esc(t('main.regMigrateErr_' + (['INTERRUPTED', 'DISK_FULL', 'NO_DATA'].includes(mg.error) ? mg.error : 'ERROR')))}</p>
                    <p class="admin-error" id="reg-mg-error" role="alert" hidden></p>
                    ${buttons(btn('discard', 'main.regMigrateDiscard'), btn('close', 'main.regClose', 'btn-secondary'))}`;
                bind('discard', async () => { await send('/migrate/discard'); await refresh(); });
                bind('close', async () => close());
            } else if (status === 'confirmado') {
                body.innerHTML = doneHtml(mg);
                bind('open', async () => { sessionStorage.setItem('regCurrent', mg.newKey); location.href = `CmRegistrosInformacion.html?registry=${encodeURIComponent(mg.newKey)}`; });
            }
            lastStatus = status;
        };
        const refresh = async () => { try { draw(await get()); } catch { /* sin conexión: la próxima vuelta lo reintenta */ } };
        refresh();
    }, () => { clearInterval(timer); });
}
// Convertir un registro vacío (mensual o diario) en tabla libre: cualquier Excel, eligiendo el papel de sus columnas en cada carga. Solo se puede mientras no tenga cargas.
function openConvertRegistry(reg) {
    openModal(`<h3>${esc(t('main.regToTablaTitle'))}</h3><p>${esc(t('main.regToTablaText', { name: regName(reg) }))}</p>
        <p class="admin-error" id="reg-c-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-go data-help-key="regInfo_convertGo">${esc(t('main.regToTablaGo'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regCancel'))}</button></div>`, 'regToTablaDialog', (overlay) => {
        overlay.querySelector('[data-reg-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget; btn.disabled = true;
            try {
                await sendRegistry('PATCH', `${API}/${encodeURIComponent(reg.key)}`, { kind: 'tabla' });
                location.reload();
            } catch (e) { btn.disabled = false; const el = overlay.querySelector('#reg-c-error'); el.textContent = regErrorText(e.body); el.hidden = false; }
        });
    });
}
// Pasar a «Obsoletos» (o sacarlo de ahí): sus datos y cargas se conservan, ya no recibe cargas y sale en el apartado Obsoletos del menú.
async function toggleObsolete(reg) {
    try {
        await sendRegistry('PATCH', `${API}/${encodeURIComponent(reg.key)}`, { obsolete: !reg.obsolete });
        location.reload(); // el menú lo cambia de apartado
    } catch (e) { Dashboard.showToast(regErrorText(e.body), 'error'); }
}
async function toggleRegistry(reg) {
    try {
        await sendRegistry('PATCH', `${API}/${encodeURIComponent(reg.key)}`, { status: reg.status === 'active' ? 'inactive' : 'active' });
        location.reload(); // sale del menú (o vuelve a salir)
    } catch (e) { Dashboard.showToast(regErrorText(e.body), 'error'); }
}

// ---- la fecha de la última actualización: en la fila de las pestañas, a la derecha; el detalle (quién y de qué archivo) está en la pestaña Cargas ---------------------------------------
function renderUpdated() {
    const box = document.getElementById('reg-updated');
    if (!box) return;
    box.textContent = '';
    const reg = currentRegistry();
    const load = reg && reg.lastLoad;
    box.hidden = !load;
    if (!load) return;
    const label = document.createElement('b');
    label.textContent = `${t('main.regUpdated')} `;
    const when = document.createElement('span');
    Dashboard.renderTimeStamp(when, load.createdAt);
    box.append(label, when);
}

// ---- las tablas ----------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function stampCell(col, value) {
    const td = document.createElement('td');
    td.dataset.col = col;
    if (value) { const span = document.createElement('span'); Dashboard.renderTimeStamp(span, value); td.appendChild(span); } else td.textContent = '—';
    return td;
}
function headerCell(col, group, label, labelKey, extraClass, groupTable, noDownload) {
    const th = document.createElement('th');
    th.dataset.col = col;
    if (group) th.dataset.group = group;
    if (groupTable) th.dataset.groupTable = groupTable; // la clasificación que le puso la persona (banda de arriba, con su color)
    if (labelKey) { th.dataset.i18n = labelKey; th.textContent = t(labelKey); } else th.textContent = label;
    if (extraClass) th.className = extraClass;
    if (noDownload) th.setAttribute('data-no-download', ''); // solo trae íconos: no baja en las descargas (Dashboard.noDownloadColumnKeys)
    return th;
}
// La fila de títulos se arma al cargar (los meses cambian con los datos) y recién entonces se le entrega al motor de tablas; una tabla que ya se inició no cambia sus columnas.
function buildHeader(tableId, columns) {
    const table = tableOf(tableId);
    if (!table || table.dataset.colInit) return false;
    const row = table.tHead.rows[0] || table.tHead.insertRow();
    row.textContent = '';
    columns.forEach((c) => row.appendChild(headerCell(c.col, c.group, c.label, c.labelKey, c.cls, c.groupTable, c.noDownload)));
    return true;
}
function ensureEmpty(tableId, span) {
    const tbody = tableOf(tableId).tBodies[0];
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = span;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = t('main.emptyStateText');
    td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
}
// Un registro de tabla libre trae sus columnas del servidor (las de su Excel, en su orden, cada una con su papel); los demás tienen las de siempre.
const isFlex = (body) => !!(body && Array.isArray(body.columns));
const FLEX_GROUPS = { key: 'main.regGroupKey', data: 'main.regGroupData', value: 'main.regGroupNew', load: 'main.regGroupLoad', link: 'main.regGroupLink' };
const flexColumns = (body) => { st.classGroups = new Map(); st.classText = body.classText && typeof body.classText === 'object' ? { ...body.classText } : {}; return body.columns.map((c) => {
    let groupTable;
    if (c.cls) { groupTable = `regcls:${c.cls.toLowerCase().replace(/\s+/g, '-')}`; if (Dashboard.setColumnClassMeta) Dashboard.setColumnClassMeta(groupTable, c.cls, CLASS_COLORS[c.color] || CLASS_COLORS[0], st.classText[foldClassName(c.cls)] || null); if (!st.classGroups.has(groupTable)) st.classGroups.set(groupTable, c.cls); }
    return { col: c.key, group: FLEX_GROUPS[c.group] || FLEX_GROUPS.data, groupTable, label: c.label, cls: [c.num ? 'col-num' : '', c.kind === 'link' ? 'reg-link-col' : ''].filter(Boolean).join(' ') };
}); };
const tzOffset = () => new Date().getTimezoneOffset(); // minutos que la hora de quien mira va detrás de UTC: las etiquetas de día y hora de las cargas salen en su hora
function dataColumns(periods) {
    return [
        ...DIM_COLUMNS.map((c) => ({ col: c.col, group: 'menu.cmRegistrosInformacion', labelKey: `main.${c.col}` })),
        ...periods.map((p) => ({ col: periodKey(p), group: 'menu.cmRegistrosInformacion', label: periodLabel(p), cls: 'col-num' })),
    ];
}
// ---- el formato de cada columna en pantalla (menú ⋮ del encabezado; ver FlexFormat.js): vale para todas las cargas de esa columna (se empareja por el nombre) y el Excel que se descarga sale igual ----
const fmtKey = (name) => String(name == null ? '' : name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);
const fmtSaveTimers = new Map();
const fmtNeedsReload = new Set(); // columnas cuyo tipo de dato cambió y esperan a guardarse para volver a leer los datos
function saveColumnFormat(col, f, typeChanged) {
    const key = fmtKey(col.name);
    if (typeChanged) fmtNeedsReload.add(key);
    clearTimeout(fmtSaveTimers.get(key));
    fmtSaveTimers.set(key, setTimeout(async () => {
        try {
            const res = await fetch(`${API}/${encodeURIComponent(st.key)}/format/column`, { method: window.FlexFormat.hasFormat(f) ? 'PUT' : 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: col.name, format: f }) });
            if (!res.ok) throw new Error('save failed');
            if (fmtNeedsReload.delete(key)) refreshData(); // el tipo cambió: los datos se leen con el tipo nuevo
        } catch (err) { fmtNeedsReload.delete(key); Dashboard.showToast(t('main.fmtSaveError'), 'error'); }
    }, 350));
}
// ---- el CONTORNO de cada clasificación (Daniel, 2026-11-30, «igual por categoría»): el ⋮ de su franja abre el panel de bordes del bloque completo (con «Aplicar también a…» otras clasificaciones); se guarda con el formato del registro y baja al Excel ----
const foldClassName = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
function flexBordersCfg(body) {
    const cols = (st.data && st.data.columns) || body.columns || [];
    const out = { wrap: true, cols: cols.filter((c) => c.fmt && c.fmt.bd).map((c) => ({ key: c.key, bd: c.fmt.bd })), classes: [] }; // wrap: el contorno de una clasificación rodea también su franja y la fila de totales; los bordes de cada columna (el ▦ de su ⋮), como un rango
    const cb = st.classBorders || {};
    Object.keys(cb).forEach((name) => {
        const members = cols.filter((c) => c.cls && foldClassName(c.cls) === name);
        if (members.length) out.classes.push({ keys: members.map((c) => c.key), bd: cb[name], color: CLASS_COLORS[members[0].color] || CLASS_COLORS[0] });
    });
    return out;
}
const clsSaveTimers = new Map();
function saveClassBorders(name, bd) {
    const key = foldClassName(name);
    clearTimeout(clsSaveTimers.get(key));
    clsSaveTimers.set(key, setTimeout(async () => {
        try {
            const res = await fetch(`${API}/${encodeURIComponent(st.key)}/format/class`, { method: bd ? 'PUT' : 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, bd }) });
            if (!res.ok) throw new Error('save failed');
        } catch (err) { Dashboard.showToast(t('main.fmtSaveError'), 'error'); }
    }, 350));
}
// ---- el COLOR y la LETRA de cada clasificación (Daniel, 2026-12-09, «hazlo también en Registros Información»): desde el ⋮ de su franja. El color (de la paleta) va en las columnas de todas las cargas; la letra se guarda con el formato del registro ----
const clsLookTimers = new Map();
function saveClassLook(name, patch) {
    const key = foldClassName(name);
    const prev = clsLookTimers.get(key);
    if (prev) clearTimeout(prev.timer);
    const merged = { ...((prev && prev.patch) || {}), ...patch }; // varios cambios seguidos (color y letra) viajan juntos
    clsLookTimers.set(key, { patch: merged, timer: setTimeout(async () => {
        clsLookTimers.delete(key);
        try {
            const res = await fetch(`${API}/${encodeURIComponent(st.key)}/format/class-look`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, ...merged }) });
            if (!res.ok) throw new Error('save failed');
        } catch (err) { Dashboard.showToast(t('main.fmtSaveError'), 'error'); }
    }, 350) });
}
// pone el color y/o la letra en lo que ya está en pantalla (columnas, lista de clasificaciones, franja) sin volver a leer el registro
function setClassLookLocal(name, patch, table) {
    const key = foldClassName(name);
    const cols = (st.data && st.data.columns) || [];
    if (patch.color !== undefined) {
        cols.forEach((c) => { if (c.cls && foldClassName(c.cls) === key) c.color = patch.color; });
        ((st.data && st.data.classes) || []).forEach((x) => { if (foldClassName(x.name) === key) x.color = patch.color; });
    }
    if (patch.tc !== undefined) { st.classText = st.classText || {}; if (patch.tc) st.classText[key] = patch.tc; else delete st.classText[key]; }
    (st.classGroups || new Map()).forEach((n, groupKey) => {
        if (foldClassName(n) !== key || !Dashboard.setColumnClassMeta) return;
        const own = cols.find((c) => c.cls && foldClassName(c.cls) === key);
        Dashboard.setColumnClassMeta(groupKey, n, CLASS_COLORS[own ? own.color : 0] || CLASS_COLORS[0], (st.classText || {})[key] || null);
    });
    if (Dashboard.restyleClassBands) Dashboard.restyleClassBands(table);
}
function openClassBorders(anchor, name, table) {
    const FF = window.FlexFormat;
    const key = foldClassName(name);
    const cols = (st.data && st.data.columns) || [];
    const colorOf = (n) => { const m = cols.find((c) => c.cls && foldClassName(c.cls) === foldClassName(n)); return CLASS_COLORS[m ? m.color : 0] || CLASS_COLORS[0]; };
    const members = cols.filter((c) => c.cls && foldClassName(c.cls) === key);
    const names = [];
    cols.forEach((c) => { if (c.cls && !names.some((n) => foldClassName(n) === foldClassName(c.cls))) names.push(String(c.cls).trim()); });
    const items = names.filter((n) => foldClassName(n) !== key).map((n) => ({ key: foldClassName(n), name: n, label: n, color: colorOf(n), on: false }));
    const refresh = () => { if (table && table.__fmBd) table.__fmBd.refresh(); };
    const apply = (n, bd) => { st.classBorders = st.classBorders || {}; if (bd) st.classBorders[foldClassName(n)] = bd; else delete st.classBorders[foldClassName(n)]; saveClassBorders(n, bd); };
    let latest = st.classBorders && st.classBorders[key] ? st.classBorders[key] : null;
    const targets = () => [name, ...items.filter((i) => i.on).map((i) => i.name)]; // esta clasificación y las marcadas en «Aplicar también a…»
    const look = {
        color: colorOf(name),
        tc: (st.classText || {})[key] || null,
        palette: CLASS_COLORS,
        noCustom: true, // el color de una clasificación de un registro es de la paleta; «otro color» solo lo tiene la letra
        onColor: (hex) => {
            const idx = CLASS_COLORS.indexOf(String(hex).toLowerCase());
            if (idx < 0) return;
            targets().forEach((n) => { setClassLookLocal(n, { color: idx }, table); saveClassLook(n, { color: idx }); });
            items.forEach((it) => { if (it.on) it.color = CLASS_COLORS[idx]; });
            refresh(); // los bordes «Color de la clasificación» siguen al color nuevo
        },
        onText: (hex) => { targets().forEach((n) => { setClassLookLocal(n, { tc: hex }, table); saveClassLook(n, { tc: hex }); }); },
    };
    FF.openMenu({
        mode: 'borders', anchor, helpKey: 'regFormatoClaseRegLook', title: t('main.fmtLookClsTitle', { name }), note: t('main.fmtLookRegNote', { n: members.length }),
        f: latest ? { bd: latest } : {}, clsColor: colorOf(name), look,
        also: items.length ? { items, onToggle: (k, on) => { const it = items.find((i) => i.key === k); if (on && it && latest) { apply(it.name, latest); refresh(); } } } : null, // al marcar otra clasificación recibe lo que ya está puesto; después, cada cambio va a todas las marcadas
        onChange: (f) => {
            latest = f && f.bd ? f.bd : null;
            apply(name, latest);
            items.filter((i) => i.on).forEach((i) => apply(i.name, latest));
            refresh();
        },
    });
}
// el ⋮ de cada franja de clasificación (junto al [−])
function setupClassBands(table) {
    const ensure = () => {
        table.tHead.querySelectorAll('th[data-group-key^="regcls:"]').forEach((th) => {
            const name = st.classGroups && st.classGroups.get(th.dataset.groupKey);
            if (!name || th.querySelector('.reg-fm-band')) return;
            const btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'reg-fm-btn reg-fm-band'; btn.textContent = '⋮';
            btn.dataset.helpKey = 'regFormatoClaseRegLook';
            btn.title = t('main.fmtOpenClassLook', { name }); btn.setAttribute('aria-label', t('main.fmtOpenClassLook', { name }));
            ['mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach((ev) => btn.addEventListener(ev, (event) => event.stopPropagation())); // tocar el ⋮ no mueve ni contrae la franja
            btn.addEventListener('click', (event) => { event.stopPropagation(); openClassBorders(btn, name, table); });
            th.appendChild(btn);
        });
    };
    if (!table.tHead.__regClsBands) { table.tHead.__regClsBands = new MutationObserver(ensure); table.tHead.__regClsBands.observe(table.tHead, { childList: true, subtree: true }); }
    ensure();
}
function setupFlexFormat(table, body) {
    const FF = window.FlexFormat;
    if (!FF || !table || !table.tHead) return;
    st.classBorders = body.classBorders && typeof body.classBorders === 'object' ? { ...body.classBorders } : (st.classBorders || {});
    body.columns.forEach((c) => { const th = table.querySelector(`thead th[data-col="${c.key}"]`); if (th) { FF.applyHeader(th, c.fmt); if (c.kind === 'link') th.setAttribute('data-help-key', 'regLinkColumna'); } });
    FF.watchBorders(table, () => flexBordersCfg(body)); // los bordes de cada columna y el contorno de cada clasificación
    if (!canManageCurrent()) return;
    setupClassBands(table);
    body.columns.forEach((c) => {
        if (c.kind === 'carga') return;
        const th = table.querySelector(`thead th[data-col="${c.key}"]`);
        if (!th || th.querySelector('.reg-fm-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'reg-fm-btn';
        btn.dataset.helpKey = 'regFormatoColumna';
        btn.textContent = '⋮';
        btn.title = t('main.fmtOpen', { name: c.label });
        btn.setAttribute('aria-label', t('main.fmtOpen', { name: c.label }));
        ['mousedown', 'mouseup', 'pointerdown', 'pointerup'].forEach((ev) => btn.addEventListener(ev, (event) => event.stopPropagation())); // tocar el ⋮ no ordena ni mueve la columna
        btn.addEventListener('click', (event) => {
            event.stopPropagation();
            const current = (st.data && st.data.columns.find((x) => x.key === c.key)) || c;
            const boxCtl = {}; // lo que el cuadro le da al recuadro propio (cambiar el formato, leer el de ahora)
            const box = current.id ? columnBoxNode(current, boxCtl) : null; // «Esta columna»: clasificación, papel y tipo de dato (Daniel, 2026-12-03)
            FF.openMenu({
                anchor: btn,
                title: current.kind === 'link' ? current.label : t('main.fmtTitle', { name: current.label }),
                subtitle: box ? [t(`main.flexRoleS_${current.group === 'key' ? 'key' : (current.group === 'data' ? 'data' : 'value')}`), current.cls || ''].filter(Boolean).join(' · ') : '',
                extra: box ? (ctl) => { Object.assign(boxCtl, ctl); return box.node; } : (current.kind === 'link' && st.canLinkCols ? (ctl) => linkColumnMenuNode(current, ctl) : null),
                onClose: box ? box.release : null,
                f: current.fmt,
                typed: true, // «Número» pasa a «Formato» y sus opciones siguen al tipo de dato de la columna
                onCollapse: Dashboard.collapseColumn ? () => Dashboard.collapseColumn(DATA_TABLE, c.key) : null, // «Contraer columna»: la tira angosta (Dashboard.js)
                onChange: (f) => {
                    if (current.kind === 'link') return; // lo traído de otro registro no lleva formato propio (queda como lo ve el registro de origen)
                    const key = fmtKey(current.name);
                    const typeWas = (st.data.columns.find((x) => fmtKey(x.name) === key && x.fmt) || { fmt: {} }).fmt.type || '';
                    st.data.columns.forEach((x) => { if (fmtKey(x.name) === key) { if (FF.hasFormat(f)) x.fmt = { ...f }; else delete x.fmt; FF.restyleColumn(table, x, lang()); } });
                    saveColumnFormat(current, f, (f.type || '') !== typeWas);
                },
            });
            if (current.kind === 'link') { const pop = document.querySelector('.reg-fm-pop'); if (pop) pop.classList.add('reg-lk-pop'); } // esconde formato, sombreado y letra: solo «Quitar esta columna» y «Contraer»
        });
        th.appendChild(btn);
    });
}
// ---- el acomodo ORIGINAL de las columnas (Daniel, 2026-11-28, «sí, hazlo así»): uno por registro, con el que se abre para quien no se haya acomodado nada; lo cambia quien puede cambiar el registro. Se guarda con la llave ESTABLE de cada columna
// (en una tabla libre, su sid; en los demás, la misma de siempre) porque la llave de la pantalla de una tabla libre es su posición y cambia cuando llegan columnas nuevas. ----
const layoutKeyMaps = () => {
    const body = st.data;
    if (!body || !isFlex(body)) return { toStable: (k) => k, toScreen: (k) => k };
    const sidOf = new Map(body.columns.map((c) => [c.key, c.sid]));
    const keyOf = new Map(body.columns.map((c) => [c.sid, c.key]));
    return { toStable: (k) => sidOf.get(k) || null, toScreen: (k) => keyOf.get(k) || null };
};
function mapLayout(layout, convert) {
    if (!layout) return null;
    const list = (v) => (Array.isArray(v) ? v.map(convert).filter(Boolean) : []);
    const widths = {};
    Object.entries(layout.widths || {}).forEach(([k, w]) => { const key = convert(k); if (key) widths[key] = w; });
    return { order: list(layout.order), hidden: list(layout.hidden), pinned: list(layout.pinned), widths };
}
async function saveOriginalLayout(layout) {
    const stable = layout ? mapLayout(layout, layoutKeyMaps().toStable) : null;
    const res = await fetch(`${API}/${encodeURIComponent(st.key)}/layout`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ layout: stable }) });
    if (!res.ok) throw new Error('layout failed');
    const out = await res.json();
    st.layout = out.layout || null;
}
function drawData() {
    const body = st.data;
    if (!body) return;
    st.editing = null; // al volver a dibujar la tabla se cierra la edición que estuviera abierta
    st.layout = body.layout || null;
    const wrapper = wrapperOf(DATA_TABLE);
    const flex = isFlex(body);
    st.numCols = new Set(flex ? body.columns.filter((c) => c.num).map((c) => c.key) : body.periods.map(periodKey)); // las columnas con números (los cálculos de suma, promedio… de la fila de totales)
    const first = buildHeader(DATA_TABLE, [...(flex ? flexColumns(body) : dataColumns(body.periods)), HIST_COLUMN]);
    const table = tableOf(DATA_TABLE);
    const tbody = table.tBodies[0];
    tbody.innerHTML = '';
    st.drawn = 0;
    if (window.RegistryColorUi) window.RegistryColorUi.setData(body); // los colores del registro (pieza 3): antes de dibujar, para que cada renglón nazca pintado
    drawRows(FIRST_ROWS);
    ensureEmpty(DATA_TABLE, (flex ? body.columns.length : DIM_COLUMNS.length + body.periods.length) + 1);
    // el acomodo de columnas es POR REGISTRO (antes todos los registros compartían el mismo) y trae su acomodo ORIGINAL: va antes de iniciar las columnas, que es cuando se aplica
    if (first) {
        wrapper.dataset.layoutScope = String(st.key || '');
        if (Dashboard.registerOriginalLayout) Dashboard.registerOriginalLayout(DATA_TABLE, { get: () => mapLayout(st.layout, layoutKeyMaps().toScreen), canEdit: () => canManageCurrent(), save: saveOriginalLayout });
    }
    if (first && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper, 0);
    if (window.RegistryColorUi && Dashboard.registerCellColor) Dashboard.registerCellColor(DATA_TABLE, { open: (btn) => window.RegistryColorUi.toggle(btn) }); // «Color de celdas», en Diseño (pieza 3)
    if (window.RegistryColorUi && Dashboard.registerColorFilter) Dashboard.registerColorFilter(DATA_TABLE, { open: (btn) => window.RegistryColorUi.toggleFilter(btn), describe: (spec) => window.RegistryColorUi.describeFilter(spec) }); // «Filtrar por color», en Búsqueda
    // el tipo de columna (Llave, Dato, Columna nueva) va ARRIBA y la clasificación que puso la persona (nombre y color) debajo, pegada al encabezado (Daniel, 2026-11-28; antes era al revés): es el orden natural de las dos bandas del motor de tablas
    if (first && Dashboard.registerServerFilteredTable) Dashboard.registerServerFilteredTable(DATA_TABLE, { onChange: (spec) => { st.cf = spec; refreshData(); }, getValues: fetchColumnValues, counts: () => ({ shown: st.data ? st.data.total : null }) }); // counts: lo que dice la franja «Filtros activos» (cuántos renglones dejan los filtros)
    if (first && Dashboard.registerPartialTable) Dashboard.registerPartialTable(DATA_TABLE, { isComplete: () => !st.data || st.drawn >= st.data.rows.length, loadAll: drawAllRows });
    // la fila de totales (Daniel, 2026-11-27): el servidor suma y cuenta TODOS los renglones que pasan el texto y el filtro, no solo los dibujados
    if (first && Dashboard.registerTotalsRow) Dashboard.registerTotalsRow(DATA_TABLE, { scope: () => st.key || '', canUse: () => !!(st.data && st.data.canTotals), isNumeric: (key) => st.numCols.has(key), rowsInfo: () => { const n = st.data ? st.data.total : 0; return { count: n, total: n, filtered: !!(st.cf || st.text) }; }, compute: fetchTotals });
    watchScroll(wrapper);
    if (flex) setupFlexFormat(table, body); // el encabezado con el formato de cada columna y su menú ⋮
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(DATA_TABLE);
    if (Dashboard.refreshTotalsRow) Dashboard.refreshTotalsRow(DATA_TABLE);
    wrapper.setAttribute('data-help-key', flex ? 'regTableLibre' : 'regTable');
    if (Dashboard.attachTableDownloadButton) {
        Dashboard.attachTableDownloadButton(DATA_TABLE, { getKind: () => (st.data && isFlex(st.data) ? 'flex' : 'fixed'), getRegistryKey: () => st.key, getTitle: () => `${regName(currentRegistry())}_${todayStamp()}`, getNotice: () => (st.data && st.data.truncated ? t('main.regDownloadTruncated', { shown: st.data.rows.length, total: st.data.total }) : ''),
            getFullDownload: (format) => (st.data && (st.data.truncated || isFlex(st.data)) ? `${API}/${encodeURIComponent(st.key)}/export?format=${format}&lang=${lang()}&tz=${tzOffset()}&text=${encodeURIComponent(st.text || '')}${st.cf ? `&cf=${encodeURIComponent(JSON.stringify(st.cf))}` : ''}${visibleColsParam()}${decParam()}${totalsParam()}&file=${encodeURIComponent(`${regName(currentRegistry())}_${todayStamp()}`)}` : null) });
    }
    updateNote();
    renderButtons();
    renderLinksNote();
}
// los cálculos de la franja Σ (suma, contar…): el Excel completo los lleva como último renglón (Daniel, 2026-11-30)
function totalsParam() {
    const calcs = Dashboard.getTotalsCalcs ? Dashboard.getTotalsCalcs(DATA_TABLE) : null;
    return calcs ? `&calcs=${encodeURIComponent(JSON.stringify(calcs))}` : '';
}
// los decimales que la persona ve («Encabezados y celdas» › Celdas): la descarga completa del servidor baja lo que se ve
function decParam() {
    const look = Dashboard.getDataTableLook && Dashboard.getDataTableLook(DATA_TABLE);
    return look && look.dec !== undefined ? `&dec=${look.dec}` : '';
}
// las columnas que la persona dejó visibles (las ocultas o difuminadas no se bajan), para que la descarga completa del servidor traiga las mismas que la pantalla
function visibleColsParam() {
    const keys = Dashboard.getVisibleColumnKeys ? Dashboard.getVisibleColumnKeys(DATA_TABLE) : null;
    const real = keys ? keys.filter((k) => k !== HIST_COLUMN.col) : [];
    return real.length ? `&cols=${encodeURIComponent(real.join(','))}` : '';
}
// Los renglones de la tabla de datos se dibujan por partes: dibujarlos todos de un golpe (hasta 2,000 x 36 columnas) congelaba el navegador varios segundos. Cada parte se arma como UN bloque de HTML.
// «Registro de cambios» de cada renglón (Daniel, 2026-12-10, «en todas las tablas debe haber una columna de registro de cambios»): una columna final con el ícono; lo que le pasó al renglón sale de las cargas (ruta row-history)
const HIST_COLUMN = { col: 'actions', labelKey: 'main.regColChanges', noDownload: true };
function rowHistoryCellHtml(at, flex) {
    const label = esc(t('main.regRowHistoryTitle'));
    return `<td data-col="actions" class="admin-table-actions">${flex ? manualRowIconsHtml(at) : ''}<button type="button" class="admin-icon-btn" data-reg-hist="${at}" data-help-key="regRowHistory" aria-label="${label}" title="${label}"><i class="bx bx-history" aria-hidden="true"></i></button></td>`;
}
function rowsHtml(body, from, to) {
    const periodKeys = body.periods.map(periodKey);
    const td = (col, value, cls) => `<td data-col="${col}"${cls ? ` class="${cls}"` : ''}>${value === null || value === undefined || value === '' ? '—' : esc(value)}</td>`;
    const html = [];
    if (isFlex(body)) {
        // tabla libre: cada renglón es una lista de celdas en el orden de las columnas (texto, número o nada)
        for (let i = from; i < to; i += 1) {
            const row = body.rows[i];
            let tr = body.rowKeys && body.rowKeys[i] ? `<tr data-rid="${esc(body.rowKeys[i])}">` : '<tr>'; // el rid es el nombre del renglón: el color de celdas y renglones lo usa (CmRegistrosColor.js)
            body.columns.forEach((c, k) => { const base = `${c.num ? 'col-num' : ''}${c.kind === 'link' ? ' reg-link-cell' : ''}`.trim(); tr += window.FlexFormat ? window.FlexFormat.cellHtml(c, row[k], esc, base, lang()) : td(c.key, row[k], base); }); // con el formato que la persona le puso a la columna
            html.push(`${tr}${rowHistoryCellHtml(i, true)}</tr>`);
        }
        return html.join('');
    }
    for (let i = from; i < to; i += 1) {
        const row = body.rows[i];
        let tr = `<tr data-record-id="${row.id}">`;
        DIM_COLUMNS.forEach((c) => { tr += td(c.col, row[c.field]); });
        body.periods.forEach((p, k) => { tr += td(periodKeys[k], row.values[p] === undefined ? '' : num(row.values[p]), 'col-num'); });
        html.push(`${tr}${rowHistoryCellHtml(i)}</tr>`);
    }
    return html.join('');
}
function drawRows(count) {
    const body = st.data;
    const table = tableOf(DATA_TABLE);
    if (!body || !table) return 0;
    const to = Math.min(body.rows.length, st.drawn + count);
    if (to <= st.drawn) return 0;
    table.tBodies[0].insertAdjacentHTML('beforeend', rowsHtml(body, st.drawn, to));
    if (window.RegistryColorUi) window.RegistryColorUi.paintNew(); // el color de celdas, renglones y columnas (pieza 3)
    const added = to - st.drawn;
    st.drawn = to;
    updateNote();
    return added;
}
// Dibuja todo lo que falta (para ordenar, filtrar por columna o descargar lo que se ve).
function drawAllRows() { drawRows(Infinity); return Promise.resolve(true); }
function watchScroll(wrapper) {
    if (!wrapper || wrapper.dataset.regScroll) return;
    wrapper.dataset.regScroll = '1';
    wrapper.addEventListener('scroll', () => {
        if (st.data && st.drawn < st.data.rows.length && wrapper.scrollTop + wrapper.clientHeight >= wrapper.scrollHeight - 800) drawRows(NEXT_ROWS);
    }, { passive: true });
}
// El aviso de abajo: «Mostrando X de Y» con los botones para dibujar más mientras falten renglones por dibujar; si ya están todos los que llegaron pero el registro tiene más, avisa que se acote con el Filtro.
function updateNote() {
    const body = st.data;
    const wrapper = wrapperOf(DATA_TABLE);
    let note = document.getElementById('reg-truncated');
    const partial = !!body && st.drawn < body.rows.length;
    if (!body || !wrapper || (!partial && !body.truncated)) { if (note) note.remove(); return; }
    if (!note) { note = document.createElement('p'); note.id = 'reg-truncated'; note.className = 'admin-hint reg-more'; note.hidden = st.tab !== 'data'; wrapper.after(note); }
    note.textContent = '';
    const text = document.createElement('span');
    text.textContent = partial ? t('main.regShowing', { shown: num(st.drawn), total: num(body.total) }) : t('main.regTruncated', { shown: num(body.rows.length), total: num(body.total) });
    note.appendChild(text);
    if (partial) {
        [['main.regShowMore', () => drawRows(NEXT_ROWS)], ['main.regShowAll', () => drawAllRows()]].forEach(([key, action]) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-secondary reg-more-btn';
            btn.setAttribute('data-help-key', 'regShowMore');
            btn.textContent = t(key);
            btn.addEventListener('click', action);
            note.appendChild(btn);
        });
    }
}
// ---- Cargas de una tabla libre: «Sí considerar / No considerar» (la carga que no se considera se ve sombreada), elegir varias a la vez y eliminar los DATOS de las que ya no se ocupan ----
const isFlexReg = () => !!(currentRegistry() && currentRegistry().kind === 'tabla');
// on = se considera; off = una persona dejó de considerarla (sus datos siguen ahí); failed = se cayó (no tiene datos); deleted = sus datos se eliminaron (la línea queda en el historial)
const loadState = (l) => (l.dataDeleted ? 'deleted' : (l.status === 'vigente' ? 'on' : (l.annulledBy === 'sistema' ? 'failed' : 'off')));
async function postLoadAction(loadId, action, body) {
    const res = await fetch(`${API}/${st.key}/loads/${loadId}/${action}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; throw err; }
    return out;
}
const loadActionError = (err) => {
    const code = err && err.body && err.body.code;
    return ['LOAD_ACTIVE', 'LOAD_DATA_DELETED', 'LOAD_FAILED', 'LOAD_NOT_ACTIVE', 'LOAD_NOT_FOUND', 'REG_BUSY', 'DELETE_ERROR', 'REG_FORBIDDEN'].includes(code) ? t(`main.regLoadErr_${code}`) : t('admin.saveError');
};
async function reloadAfterLoadAction() {
    st.loadPick.clear();
    await loadRegistries();
    await Promise.all([refreshData(), refreshLoads()]);
}
// «Sí considerar»: no pide nada, se puede deshacer con «No considerar»
async function considerLoads(loads) {
    let done = 0;
    try {
        for (const l of loads) { await postLoadAction(l.id, 'reconsider'); done += 1; }
        Dashboard.showToast(t('main.regConsiderDone', { n: num(done) }), 'success');
    } catch (err) { Dashboard.showToast(loadActionError(err), 'error'); }
    await reloadAfterLoadAction();
}
// «No considerar» y «Eliminar datos»: una ventana que explica lo que pasa y lo hace carga por carga
function openLoadActionModal({ loads, kind }) {
    const del = kind === 'delete';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    const rowsTotal = loads.reduce((n, l) => n + Number(l.newRows || 0), 0);
    const valuesTotal = loads.reduce((n, l) => n + Number(l.valuesAdded || 0), 0);
    const title = loads.length === 1 ? t(del ? 'main.regDeleteTitle1' : 'main.regNoConsiderTitle1', { file: loads[0].fileName || '' }) : t(del ? 'main.regDeleteTitleN' : 'main.regNoConsiderTitleN', { n: num(loads.length) });
    const files = loads.length > 1 ? `<ul class="reg-lam-files">${loads.slice(0, 8).map((l) => `<li>${esc(l.fileName || '')}</li>`).join('')}${loads.length > 8 ? `<li>…</li>` : ''}</ul>` : '';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true" aria-labelledby="reg-lam-title" data-help-key="${del ? 'regDeleteData' : 'regNoConsider'}">
        <h3 id="reg-lam-title">${esc(title)}</h3>
        ${files}
        <p class="admin-hint">${esc(t(del ? 'main.regDeleteHint' : 'main.regNoConsiderHint'))}</p>
        ${del ? `<p class="reg-lam-sum">${esc(t('main.regDeleteSummary', { rows: num(rowsTotal), values: num(valuesTotal) }))}</p>` : `<label for="reg-lam-note">${esc(t('main.regAnnulNote'))}</label><textarea id="reg-lam-note" rows="3" maxlength="300" data-help-key="regInfo_noteBox"></textarea>`}
        <p class="admin-error" id="reg-lam-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn${del ? ' reg-btn-danger' : ''}" data-reg-lam="ok" data-help-key="${del ? 'regDeleteData' : 'regNoConsider'}">${esc(t(del ? 'main.regDeleteConfirm' : 'main.regNoConsider'))}</button><button type="button" class="btn btn-secondary" data-reg-lam="cancel">${esc(t('main.regCancel'))}</button></div></div>`;
    document.body.appendChild(overlay);
    let busy = false;
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape' && !busy) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay && !busy) close(); });
    overlay.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-reg-lam]');
        if (!btn || busy) return;
        if (btn.dataset.regLam === 'cancel') { close(); return; }
        busy = true;
        const ok = overlay.querySelector('[data-reg-lam="ok"]');
        ok.disabled = true;
        const err = overlay.querySelector('#reg-lam-error');
        const note = del ? '' : String((overlay.querySelector('#reg-lam-note') || {}).value || '');
        let done = 0;
        try {
            for (const l of loads) {
                ok.textContent = t('main.regLoadWorking', { done: num(done + 1), total: num(loads.length) });
                await postLoadAction(l.id, del ? 'delete-data' : 'annul', del ? {} : { note });
                done += 1;
            }
            close();
            Dashboard.showToast(t(del ? 'main.regDeleteDone' : 'main.regNoConsiderDone', { n: num(done) }), 'success');
            await reloadAfterLoadAction();
        } catch (e) {
            busy = false; ok.disabled = false; ok.textContent = t(del ? 'main.regDeleteConfirm' : 'main.regNoConsider');
            err.textContent = loadActionError(e); err.hidden = false;
            if (done) await reloadAfterLoadAction();
        }
    });
}
// la barra de las cargas elegidas (arriba de la tabla de Cargas): una captura a mano no se elige en bloque (se anula de una en una, solo si es lo último de su renglón)
const bulkOk = (l) => l.source !== 'manual' && ['on', 'off'].includes(loadState(l));
function renderLoadsBulk() {
    const wrapper = wrapperOf(LOADS_TABLE);
    if (!wrapper) return;
    let bar = document.getElementById('reg-loads-bulk');
    const usable = st.loads ? st.loads.loads.filter(bulkOk) : [];
    if (!isFlexReg() || !st.canAnnul || !usable.length) { if (bar) bar.remove(); return; }
    const chosen = usable.filter((l) => st.loadPick.has(l.id));
    const on = chosen.filter((l) => loadState(l) === 'on');
    const off = chosen.filter((l) => loadState(l) === 'off');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'reg-loads-bulk';
        bar.className = 'reg-loads-bulk';
        bar.setAttribute('data-help-key', 'regLoadsBulk');
        const zoom = wrapper.previousElementSibling;
        (zoom && zoom.classList.contains('data-table-zoom') ? zoom : wrapper).before(bar);
        bar.addEventListener('click', (event) => {
            const b = event.target.closest('[data-bulk]');
            if (!b) return;
            const usableNow = st.loads ? st.loads.loads.filter(bulkOk) : [];
            const pickedNow = usableNow.filter((l) => st.loadPick.has(l.id));
            const v = b.dataset.bulk;
            if (v === 'all') { usableNow.forEach((l) => st.loadPick.add(l.id)); drawLoads(); }
            else if (v === 'none') { st.loadPick.clear(); drawLoads(); }
            else if (v === 'no') openLoadActionModal({ loads: pickedNow.filter((l) => loadState(l) === 'on'), kind: 'no' });
            else if (v === 'yes') considerLoads(pickedNow.filter((l) => loadState(l) === 'off'));
            else if (v === 'delete') openLoadActionModal({ loads: pickedNow.filter((l) => loadState(l) === 'off'), kind: 'delete' });
        });
    }
    bar.hidden = st.tab !== 'loads';
    const BULK_HELP = { no: 'regNoConsider', yes: 'regConsider', delete: 'regDeleteData' };
    const btn = (v, label, n, danger) => `<button type="button" data-bulk="${v}" data-help-key="${BULK_HELP[v]}"${n ? '' : ' disabled'}${danger ? ' class="reg-bulk-danger"' : ''}>${esc(label)}${n ? ` (${num(n)})` : ''}</button>`;
    bar.innerHTML = `<span class="reg-loads-bulk-n">${esc(t('main.regLoadsBulkCount', { n: num(chosen.length) }))}</span><button type="button" class="reg-cd-link-btn" data-bulk="all" data-help-key="regInfo_bulkAll">${esc(t('main.regLoadsBulkAll'))}</button><button type="button" class="reg-cd-link-btn" data-bulk="none" data-help-key="regInfo_bulkNone">${esc(t('main.regLoadsBulkNone'))}</button>${chosen.length ? `<span class="reg-seg" role="group">${btn('no', t('main.regNoConsider'), on.length)}${btn('yes', t('main.regConsider'), off.length)}${btn('delete', t('main.regDeleteData'), off.length, true)}</span>` : ''}`;
}
function drawLoads() {
    const body = st.loads;
    if (!body) return;
    const wrapper = wrapperOf(LOADS_TABLE);
    const columns = [
        ...LOAD_COLUMNS.map((c) => ({ col: c, group: 'menu.cmRegistrosInformacion', labelKey: `main.${c}` })),
        { col: 'actions', labelKey: 'main.colActions' },
    ];
    const first = buildHeader(LOADS_TABLE, columns);
    const tbody = tableOf(LOADS_TABLE).tBodies[0];
    tbody.innerHTML = '';
    body.loads.forEach((l) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = l.id;
        // en una tabla libre: «Sí se considera» / «No se considera» (sombreada) / «Falló» / «Datos eliminados»
        const flexReg = isFlexReg();
        const state = flexReg ? loadState(l) : null;
        const isManual = l.source === 'manual' && !!l.manual; // una captura a mano: se ve con su renglón y su antes → después, y solo tiene «Anular»
        if (flexReg && state !== 'on') tr.classList.add('reg-load-off');
        const status = document.createElement('td');
        status.dataset.col = 'colRegCargaEstado';
        if (flexReg) status.innerHTML = `<span class="reg-pill reg-pill-${state === 'on' ? 'ok' : 'off'}">${esc(t(`main.regLoadState_${isManual && state === 'off' ? 'manualOff' : state}`))}</span>${l.annulNote && state === 'off' ? ` <small>${esc(l.annulNote)}</small>` : ''}`;
        else status.innerHTML = `<span class="reg-pill reg-pill-${l.status === 'vigente' ? 'ok' : 'off'}">${esc(t(l.status === 'vigente' ? 'main.regStatus_vigente' : 'main.regStatus_anulada'))}</span>${l.annulNote ? ` <small>${esc(l.annulNote)}</small>` : ''}`;
        const actions = document.createElement('td');
        actions.dataset.col = 'actions';
        actions.className = 'admin-table-actions';
        const iconBtn = (icon, helpKey, label, onClick, extra) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `admin-icon-btn${extra ? ` ${extra}` : ''}`;
            b.setAttribute('data-help-key', helpKey);
            b.setAttribute('aria-label', label);
            b.title = label;
            b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
            b.addEventListener('click', onClick);
            return b;
        };
        if (flexReg && st.canAnnul && !isManual && (state === 'on' || state === 'off')) {
            const pick = document.createElement('input');
            pick.type = 'checkbox';
            pick.className = 'reg-load-pick';
            pick.checked = st.loadPick.has(l.id);
            pick.setAttribute('data-help-key', 'regLoadsBulk');
            pick.setAttribute('aria-label', t('main.regLoadPick', { file: l.fileName || '' }));
            pick.addEventListener('change', () => { if (pick.checked) st.loadPick.add(l.id); else st.loadPick.delete(l.id); renderLoadsBulk(); });
            // la casilla lleva su palabra («Elegir») para que se entienda sin conocerla
            const pickLabel = document.createElement('label');
            pickLabel.className = 'reg-load-pick-l';
            pickLabel.setAttribute('data-help-key', 'regLoadsBulk');
            const pickText = document.createElement('span');
            pickText.textContent = t('main.regLoadPickShort');
            pickLabel.append(pick, pickText);
            actions.appendChild(pickLabel);
        }
        actions.appendChild(iconBtn('bx-history', 'changeHistory', t('main.changeHistoryTitleRecord'), () => Dashboard.openChangeHistory(LOADS_TABLE, l.id)));
        if (isManual) {
            if (state === 'on' && (st.canAnnul || (l.manual.action === 'alta' ? st.canAddRow : (l.manual.action === 'cols' ? st.canLinkCols : st.canEditRow)))) actions.appendChild(iconBtn('bx-undo', 'regManualAnnul', t('main.regManualAnnul'), () => openManualAnnulModal(l)));
        } else if (flexReg && st.canAnnul) {
            if (state === 'on') actions.appendChild(iconBtn('bx-block', 'regNoConsider', t('main.regNoConsider'), () => openLoadActionModal({ loads: [l], kind: 'no' })));
            if (state === 'off') {
                actions.appendChild(iconBtn('bx-check-circle', 'regConsider', t('main.regConsider'), () => considerLoads([l])));
                actions.appendChild(iconBtn('bx-trash', 'regDeleteData', t('main.regDeleteData'), () => openLoadActionModal({ loads: [l], kind: 'delete' }), 'reg-icon-danger'));
            }
        } else if (st.canAnnul && l.status === 'vigente') {
            actions.appendChild(iconBtn('bx-block', 'regAnnul', t('main.regAnnul'), () => openAnnulModal(l)));
        }
        tr.append(
            isManual ? manualFileCell(l) : cell('colRegCargaArchivo', l.fileName), cell('colRegCargaOrigen', isManual ? `${t('main.regSource_manual')} · ${t(`main.regManualAction_${l.manual.action}`)}` : t(`main.regSource_${l.source}`)), stampCell('colRegCargaFechaHora', l.createdAt), cell('colRegCargaPor', l.loadedBy),
            cell('colRegCargaPeriodos', l.newPeriods.map(periodLabel).join(', ')), cell('colRegCargaRenglones', num(l.rowsInFile), 'col-num'), cell('colRegCargaNuevos', num(l.newRows), 'col-num'),
            cell('colRegCargaAgregados', num(l.valuesAdded), 'col-num'), cell('colRegCargaYaEstaba', num(l.untouched), 'col-num'), cell('colRegCargaDistintos', num(l.different), 'col-num'), cell('colRegCargaErrores', num(l.errors), 'col-num'),
            status, actions,
        );
        tbody.appendChild(tr);
    });
    ensureEmpty(LOADS_TABLE, LOAD_COLUMNS.length + 1);
    if (first && st.tab === 'loads' && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper, 1);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(LOADS_TABLE);
    wrapper.setAttribute('data-help-key', 'regLoadsTable');
    if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(LOADS_TABLE, { getTitle: () => `${regName(currentRegistry())}_${t('main.regTabLoads')}_${todayStamp()}` });
    renderLoadsBulk();
}
// Los filtros por columna (st.cf) los resuelve el servidor sobre TODOS los renglones: la tabla solo dibuja los primeros. Cada petición lleva un número: si llega una más nueva, la vieja se descarta.
async function refreshData() {
    if (!st.key) return;
    const seq = ++st.seq;
    const wrapper = wrapperOf(DATA_TABLE);
    wrapper?.classList.add('reg-busy');
    // la primera vez (todavía no hay datos dibujados) la tabla vacía diría «no hay nada»: se dice que se está cargando
    let loadingNote = document.getElementById('reg-loading-note');
    if (!st.data && wrapper && !loadingNote) {
        loadingNote = document.createElement('p');
        loadingNote.id = 'reg-loading-note'; loadingNote.className = 'reg-loading-note'; loadingNote.setAttribute('role', 'status');
        loadingNote.innerHTML = '<i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ';
        loadingNote.append(t('main.regLoadingData'));
        wrapper.after(loadingNote); // debajo de la tabla: la barra de iconos y los botones se buscan en el elemento que está ANTES de la tabla
    }
    try {
        const params = new URLSearchParams({ lang: lang(), tz: String(tzOffset()) });
        if (st.text) params.set('text', st.text);
        if (st.cf) params.set('cf', JSON.stringify(st.cf));
        const res = await fetch(`${API}/${st.key}/data?${params}`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const body = await res.json();
        if (seq !== st.seq) return; // llegó una búsqueda más nueva
        st.data = body; st.dataKey = st.key; // de qué registro es lo que llegó (la barra dice su recorte por sitio)
        const lastId = body.lastLoad ? body.lastLoad.id : null;
        if (lastId !== st.lastLoadId) { st.lastLoadId = lastId; if (Dashboard.resetServerFilterValues) Dashboard.resetServerFilterValues(DATA_TABLE); } // llegaron datos nuevos: las listas de valores ya no valen
        const reg = currentRegistry();
        if (reg) { reg.periods = st.data.periods; reg.lastLoad = st.data.lastLoad; }
        st.canTemplate = st.data.canTemplate; st.canExcel = st.data.canExcel; st.canAnnul = st.data.canAnnul; st.canAddRow = !!st.data.canAddRow; st.canEditRow = !!st.data.canEditRow; st.canLinkCols = !!st.data.canLinkCols;
        renderManage();
        renderUpdated();
        drawData();
        if (Dashboard.refreshColumnFilterIndicators) Dashboard.refreshColumnFilterIndicators(DATA_TABLE, { fresh: true }); // llegaron los renglones: la franja de filtros vuelve a decir cuántos son
    } catch (err) {
        console.error('Registros: failed to load data', err);
        Dashboard.showToast(t('main.regLoadError'), 'error');
    } finally {
        if (seq === st.seq) { wrapper?.classList.remove('reg-busy'); const note = document.getElementById('reg-loading-note'); if (note) note.remove(); }
    }
}
// La lista de valores de una columna para su filtro: los de TODO el registro (no los dibujados).
// Los cálculos de la fila de totales (specs = { columna: cálculo }) sobre todo lo que pasa el texto de arriba y el filtro por columna.
async function fetchTotals(specs) {
    const params = new URLSearchParams({ lang: lang(), tz: String(tzOffset()), calcs: JSON.stringify(specs) });
    if (st.text) params.set('text', st.text);
    if (st.cf) params.set('cf', JSON.stringify(st.cf));
    const res = await fetch(`${API}/${encodeURIComponent(st.key)}/totals?${params}`, { credentials: 'include' });
    if (!res.ok) throw new Error('totals failed');
    return res.json();
}
async function fetchColumnValues(col, opts) {
    const typed = opts && opts.q ? `&q=${encodeURIComponent(opts.q)}&mode=${encodeURIComponent(opts.mode || 'contains')}` : ''; // lo escrito en el buscador del filtro: los valores que coinciden de TODO el registro
    // filtros encadenados: cf = los filtros de LAS DEMÁS columnas (la lista ofrece solo lo que queda con ellos) y, con ellos, también el texto de la búsqueda de arriba
    const chained = opts && opts.cf ? `&cf=${encodeURIComponent(JSON.stringify(opts.cf))}${st.text ? `&text=${encodeURIComponent(st.text)}` : ''}` : '';
    const res = await fetch(`${API}/${encodeURIComponent(st.key)}/values?col=${encodeURIComponent(col)}&lang=${lang()}&tz=${tzOffset()}${typed}${chained}`, { credentials: 'include' });
    if (!res.ok) throw new Error('values failed');
    return res.json();
}
async function refreshLoads() {
    if (!st.key) return;
    try {
        const res = await fetch(`${API}/${st.key}/loads`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        st.loads = await res.json();
        st.canAnnul = st.loads.canAnnul;
        drawLoads();
    } catch (err) {
        console.error('Registros: failed to load the loads list', err);
        Dashboard.showToast(t('main.regLoadError'), 'error');
    }
}
function showTab(tab) {
    st.tab = tab;
    document.querySelectorAll('[data-reg-tab]').forEach((btn) => { const on = btn.dataset.regTab === tab; btn.classList.toggle('reg-tab-on', on); btn.setAttribute('aria-selected', on ? 'true' : 'false'); });
    const dataWrapper = wrapperOf(DATA_TABLE); const loadsWrapper = wrapperOf(LOADS_TABLE);
    const dataBar = dataWrapper.previousElementSibling; const loadsBar = loadsWrapper.previousElementSibling;
    [dataWrapper, document.getElementById('filter-bar'), document.getElementById('reg-truncated'), document.getElementById('reg-links-note')].forEach((el) => { if (el) el.hidden = tab !== 'data'; });
    if (dataBar && dataBar.classList.contains('data-table-zoom')) dataBar.hidden = tab !== 'data';
    loadsWrapper.hidden = tab !== 'loads';
    const bulkBar = document.getElementById('reg-loads-bulk'); if (bulkBar) bulkBar.hidden = tab !== 'loads';
    if (loadsBar && loadsBar.classList.contains('data-table-zoom')) loadsBar.hidden = tab !== 'loads';
    if (tab === 'loads') refreshLoads().then(() => window.dispatchEvent(new Event('resize')));
    else window.dispatchEvent(new Event('resize'));
}
// «Cargar registro», «Columnas del registro» y «Descargar plantilla» (Daniel, 2026-11-27: «en una sola fila»): van en la misma fila de las pestañas, a la derecha, y se ven en Datos y en Cargas.
// Del botón del árbol; el servidor también lo exige. Se vuelven a armar cada vez (el registro puede haber cambiado de estado).
function renderButtons() {
    const box = document.getElementById('reg-actions');
    if (!box) return;
    box.textContent = '';
    const reg = currentRegistry();
    if (reg && (reg.status !== 'active' || reg.obsolete)) return; // un obsoleto ya no recibe cargas
    const make = (id, icon, key, helpKey, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'data-table-new-record-btn';
        btn.id = id;
        btn.setAttribute('data-help-key', helpKey);
        btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i><span>${esc(t(key))}</span>`;
        btn.addEventListener('click', onClick);
        return btn;
    };
    if (st.canTemplate || st.canExcel) box.appendChild(make('reg-import-btn', 'bx-upload', 'main.regImport', 'regImport', openLoadModal));
    // «＋ Nuevo renglón» junto a «Cargar registro»: sin la hoja «Agregar renglón» (o si el registro no tiene llave) sale BLOQUEADO con el motivo, no escondido
    if (reg && st.data) {
        const { addWhy } = manualState();
        const newRow = make('reg-newrow-btn', addWhy ? 'bx-lock-alt' : 'bx-plus', 'main.regNewRow', 'regNewRow', openNewRowModal);
        if (addWhy) { newRow.classList.add('reg-locked'); newRow.setAttribute('aria-disabled', 'true'); newRow.title = addWhy; }
        box.appendChild(newRow);
        // «Columnas de otros registros» (Registros pieza 2): al lado de «Nuevo renglón»; sin la hoja del árbol sale BLOQUEADO con el motivo, no escondido
        const linkWhyText = linkWhy();
        const linkBtn = make('reg-links-btn', linkWhyText ? 'bx-lock-alt' : 'bx-link', 'main.regLinkBtn', 'regLinkCols', openLinksModal);
        if (linkWhyText) { linkBtn.classList.add('reg-locked'); linkBtn.setAttribute('aria-disabled', 'true'); linkBtn.title = linkWhyText; }
        box.appendChild(linkBtn);
    }
    if (!(st.canTemplate || st.canExcel)) return;
    if (!reg || reg.kind !== 'tabla') box.appendChild(make('reg-template-btn', 'bx-download', 'main.regTemplate', 'regTemplate', downloadTemplate)); // un registro libre no tiene plantilla: se carga tu propio Excel
    if (reg && reg.kind === 'tabla' && st.canExcel) box.appendChild(make('reg-columns-btn', 'bx-columns', 'main.regColsBtn', 'regColumnas', openFlexColumnsModal)); // las columnas que ya existen: nombre y clasificación
}
// ---- el registro de cambios de un renglón: el servidor manda los hechos (la carga que lo creó, lo que cada carga le puso o le completó, y si a una carga se le dejó de considerar) y aquí se escriben con las palabras de la pantalla ----
function rowRefAt(i) {
    const body = st.data;
    if (!body) return '';
    if (isFlex(body)) return (body.rowKeys && body.rowKeys[i]) || '';
    return body.rows[i] ? `r:${body.rows[i].id}` : '';
}
// el nombre del renglón en la historia: los valores de sus columnas llave tal como se ven
function rowLabelAt(i) {
    const body = st.data;
    const row = body && body.rows[i];
    if (!row) return '';
    if (isFlex(body)) return body.columns.map((c, k) => (c.group === 'key' ? row[k] : null)).filter((v) => v !== null && v !== undefined && v !== '').join(' · ');
    return [row.unidad, row.codigo].filter(Boolean).join(' · ');
}
function rowEventText(ev) {
    const file = ev.file || '—';
    const shown = (v) => (typeof v === 'number' ? num(v) : String(v));
    const list = () => {
        const items = ev.items || [];
        const named = items.map((it) => `“${ev.periods ? periodLabel(it.col) : it.col}” = ${shown(it.value)}`).join('; ');
        return ev.n > items.length ? `${named}${t('main.regRhMore', { n: num(ev.n - items.length) })}` : named;
    };
    if (ev.kind === 'manual') {
        const blank = (v) => (v === '' || v === null || v === undefined ? '—' : String(v));
        const named = (ev.items || []).map((it) => (ev.action === 'alta' ? `“${it.col}” = ${blank(it.after)}` : `“${it.col}”: ${blank(it.before)} → ${blank(it.after)}`)).join('; ');
        const listText = ev.n > (ev.items || []).length ? `${named}${t('main.regRhMore', { n: num(ev.n - ev.items.length) })}` : named;
        const noteText = ev.note ? ` · ${t('main.regManualNoteLabel')}: ${ev.note}` : '';
        return t(`main.regRhManual_${['alta', 'edit', 'baja', 'reactivar'].includes(ev.action) ? ev.action : 'edit'}`, { n: num(ev.n), list: listText, note: noteText });
    }
    if (ev.kind === 'color') { const shown = (h) => { const base = h && window.RegColors ? window.RegColors.BASE.find((b) => b.hex === h) : null; return h ? (base ? `${t(`main.regColorName_${base.id}`)} (${h})` : h) : t('main.regColorNone'); }; return t(ev.target === 'cell' ? 'main.regRhColor_cell' : 'main.regRhColor_row', { col: ev.col || '', from: shown(ev.from), to: shown(ev.to) }); } // el color que «todos» le pusieron (pieza 3)
    if (ev.kind === 'row') return t('main.regRhRow', { file });
    if (ev.kind === 'asis') return t('main.regRhAsis', { file });
    if (ev.kind === 'values') return t('main.regRhValues', { file, n: num(ev.n), list: list() });
    if (ev.kind === 'fill') return t('main.regRhFill', { file, n: num(ev.n), list: list() });
    if (ev.kind === 'update') return t('main.regRhUpdate', { file, n: num(ev.n), list: list() });
    return t('main.regRhState', { file, from: ev.from || '—', to: ev.to || '—' });
}
async function loadRowHistory(ref, label) {
    const res = await fetch(`${API}/${encodeURIComponent(st.key)}/row-history?row=${encodeURIComponent(ref)}&lang=${lang()}&tz=${tzOffset()}`, { credentials: 'include', cache: 'no-store' });
    if (!res.ok) throw new Error('history failed');
    const body = await res.json();
    return (body.events || []).map((ev) => [ev.at, ev.by || '—', label || ref, rowEventText(ev), '—', '—']);
}
document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-reg-hist]');
    if (!btn || btn.disabled) return;
    const at = Number(btn.dataset.regHist);
    const ref = rowRefAt(at);
    if (!ref || !Dashboard.openChangeHistoryWithRows) return;
    const label = rowLabelAt(at);
    Dashboard.openChangeHistoryWithRows(t('main.regRowHistoryTitle'), () => loadRowHistory(ref, label));
});
function wireStatic() {
    document.querySelectorAll('[data-reg-tab]').forEach((btn) => btn.addEventListener('click', () => showTab(btn.dataset.regTab)));
    const bar = document.getElementById('filter-bar');
    const apply = () => { st.text = (document.getElementById('filter-search-text')?.value || '').trim(); refreshData(); };
    bar?.addEventListener('data-table:filter-apply', apply);
    bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; refreshData(); });
    showTab('data');
    document.addEventListener('dashboard:language-changed', () => { renderManage(); renderUpdated(); if (st.data) renderButtons(); });
}

// Lo pegado de Excel (celdas separadas por tabulador) se vuelve un .xlsx de una hoja: el servidor lo lee igual que un archivo elegido.
function pastedFile(text) {
    const T = window.SkuTemplate;
    const X = window.SimpleXlsx;
    if (!T || !X) return null;
    const rows = T.parseDelimited(text);
    if (!rows.length) return null;
    return new File([X.writeXlsx([{ name: t('main.regPastedName'), rows }])], `${t('main.regPastedName')}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function saveFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}
async function downloadTemplate() {
    try {
        const res = await fetch(`${API}/${st.key}/template?lang=${lang()}`, { credentials: 'include' });
        if (!res.ok) throw new Error('template failed');
        saveFile(await res.blob(), `${lang() === 'en' ? 'Template' : 'Plantilla'}-${st.key}.xlsx`);
    } catch (err) {
        console.error('Registros: la plantilla no se pudo bajar', err);
        Dashboard.showToast(t('main.regTplError'), 'error');
    }
}

// ---- Captura a mano: agregar, editar y dar de baja renglones (Daniel, 2026-12-10, «Registros: captura manual», pieza 1) ----
// Todo pasa por el servidor, que guarda cada acción como una «captura manual» en Cargas (quién, cuándo, antes → después) y en el reloj del renglón; «Anular» regresa lo de antes (solo lo último que le pasó al renglón).
// Aquí: el botón «＋ Nuevo renglón», el lápiz y la baja de cada renglón (la edición es en la misma tabla) y «Anular captura» en Cargas. Sin la hoja del árbol (o sin llave en el registro) los botones salen BLOQUEADOS con el motivo, no escondidos.
const MANUAL_CODES = ['REG_LINK_FORBIDDEN', 'REG_LINK_READONLY', 'REG_LINK_KIND', 'REG_LINK_SPECIFIC_CENTRAL', 'REG_LINK_SPECIFIC_CREATOR', 'REG_LINK_SPECIFIC_LIST', 'LINK_ORIGIN', 'LINK_BAD', 'LINK_NO_COLS', 'LINK_LIMIT', 'LINK_NOT_FOUND', 'LINK_ALREADY', 'LINK_NOT_LAST', 'LINK_ERROR', 'REG_ROW_FORBIDDEN', 'REG_MANUAL_NO_KEY', 'REG_MANUAL_KIND', 'KEY_REQUIRED', 'ROW_EXISTS', 'ROW_DE_BAJA', 'ROW_NOT_DE_BAJA', 'ROW_NOT_FOUND', 'KEY_LOCKED', 'BAD_NUMBER', 'VALUE_CLEAR', 'CELL_TOO_LONG', 'BAD_BODY', 'MANUAL_NOT_LAST', 'MANUAL_ERROR', 'LOAD_NOT_ACTIVE', 'LOAD_MANUAL', 'REG_SITE_OUT', 'REG_SITE_BROKEN'];
function manualErrorText(err) {
    const body = (err && err.body) || {};
    if (MANUAL_CODES.includes(body.code)) return t(`main.regManualErr_${body.code}`, { column: body.column || '' });
    if (['REG_BUSY', 'COST_CENTER_REQUIRED'].includes(body.code)) return t(`main.regErr_${body.code}`);
    return loadActionError(err);
}
async function sendManual(method, path, body) {
    const res = await fetch(`${API}/${encodeURIComponent(st.key)}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
    return out;
}
// Por qué está bloqueado agregar / editar (vacío = se puede): primero la hoja del árbol, luego lo que le falta al registro (ser tabla, tener llave)
function manualState() {
    const m = st.data && st.data.manual;
    let why = '';
    if (m && m.ok === false) why = t(m.reason === 'legacy' ? 'main.regManualLockedKind' : (m.reason === 'empty' ? 'main.regManualLockedEmpty' : 'main.regManualLockedAsis'));
    return {
        addWhy: !st.canAddRow ? t('main.regManualLocked', { name: t('main.colRegAgregarRenglonAuth') }) : why,
        editWhy: !st.canEditRow ? t('main.regManualLocked', { name: t('main.colRegEditarRenglonAuth') }) : why,
    };
}
// los íconos de cada renglón (lápiz y baja) van en la celda de «Cambios», antes del reloj; sin permiso sale UN candado con el motivo
function manualRowIconsHtml(at) {
    const { editWhy } = manualState();
    if (editWhy) return `<button type="button" class="admin-icon-btn reg-locked" data-reg-locked="${esc(editWhy)}" data-help-key="regRowEdit" aria-disabled="true" aria-label="${esc(editWhy)}" title="${esc(editWhy)}"><i class="bx bx-lock-alt" aria-hidden="true"></i></button>`;
    const one = (attr, icon, key, help, cls) => `<button type="button" class="admin-icon-btn${cls ? ` ${cls}` : ''}" ${attr}="${at}" data-help-key="${help}" aria-label="${esc(t(key))}" title="${esc(t(key))}"><i class="bx ${icon}" aria-hidden="true"></i></button>`;
    return one('data-reg-edit', 'bx-pencil', 'main.regRowEdit', 'regRowEdit') + one('data-reg-baja', 'bx-minus-circle', 'main.regRowBaja', 'regRowBaja', 'reg-icon-danger');
}
const rowEl = (i) => { const b = document.querySelector(`[data-table-id="${DATA_TABLE}"] [data-reg-hist="${i}"]`); return b ? b.closest('tr') : null; };
// Después de agregar o editar: se vuelve a leer todo y se lleva al renglón a la vista (si ya no sale en esta vista por un filtro, se avisa)
async function afterManualChange(rid) {
    await loadRegistries();
    await Promise.all([refreshData(), st.loads || st.tab === 'loads' ? refreshLoads() : Promise.resolve()]);
    if (rid) revealRow(rid, true);
}
function revealRow(rid, flash) {
    const body = st.data;
    const i = body && body.rowKeys ? body.rowKeys.indexOf(rid) : -1;
    if (i < 0) { Dashboard.showToast(t('main.regManualFarRow'), 'info'); return null; }
    if (i >= st.drawn) drawRows(i + 1 - st.drawn);
    const tr = rowEl(i);
    if (tr) {
        tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (flash) { tr.classList.add('reg-row-flash'); setTimeout(() => tr.classList.remove('reg-row-flash'), 2600); }
    }
    return tr ? i : null;
}
// ---- editar en la misma tabla: lápiz → cajas en las celdas de dato y de número (la llave y Carga/Cambios no se tocan) → ✓ Guardar / ✕ Cancelar ----
async function startEdit(at) {
    if (st.editing) { Dashboard.showToast(t('main.regManualOneAtATime'), 'info'); return; }
    const rid = rowRefAt(at);
    const tr = rowEl(at);
    if (!rid || !tr) return;
    let raw;
    try { raw = await sendManual('GET', `/rows/${encodeURIComponent(rid)}`); } catch (err) {
        Dashboard.showToast(manualErrorText(err), 'error');
        if (['ROW_DE_BAJA', 'ROW_NOT_FOUND'].includes(err.body && err.body.code)) await afterManualChange();
        return;
    }
    if (st.editing || !tr.isConnected) return; // mientras llegaba, se abrió otro o se volvió a dibujar la tabla
    const orig = new Map();
    let first = null;
    st.data.columns.forEach((c) => {
        if (c.kind === 'carga' || c.kind === 'link' || c.group === 'key') return; // la llave, Carga y las columnas traídas de otro registro no se editan aquí
        const td = tr.querySelector(`td[data-col="${CSS.escape(c.key)}"]`);
        if (!td) return;
        orig.set(td, td.innerHTML);
        const isNum = c.kind === 'value';
        const val = isNum ? (raw.values && raw.values[c.sid] !== undefined ? String(raw.values[c.sid]) : '') : String((raw.cells && raw.cells[c.sid]) || '');
        td.innerHTML = `<input type="text" class="reg-edit-input${isNum ? ' col-num' : ''}" data-sid="${esc(c.sid)}" data-kind="${isNum ? 'value' : 'cell'}" value="${esc(val)}" maxlength="500" autocomplete="off" aria-label="${esc(c.label)}"${isNum ? ' inputmode="decimal"' : ''}>`;
        td.classList.add('reg-edit-cell');
        if (!first) first = td.querySelector('input');
    });
    const actions = tr.querySelector('td[data-col="actions"]');
    const actionsHtml = actions ? actions.innerHTML : '';
    if (actions) actions.innerHTML = `<button type="button" class="admin-icon-btn" data-reg-save data-help-key="regRowSaveBtn" aria-label="${esc(t('main.regRowSave'))}" title="${esc(t('main.regRowSave'))}"><i class="bx bx-check" aria-hidden="true"></i></button><button type="button" class="admin-icon-btn" data-reg-cancel data-help-key="regRowCancelBtn" aria-label="${esc(t('main.regRowCancelEdit'))}" title="${esc(t('main.regRowCancelEdit'))}"><i class="bx bx-x" aria-hidden="true"></i></button>`;
    tr.classList.add('reg-row-editing');
    st.editing = { at, rid, tr, orig, raw, actions, actionsHtml, busy: false };
    if (first) first.focus();
}
function cancelEdit() {
    const e = st.editing;
    if (!e || e.busy) return;
    e.orig.forEach((html, td) => { td.innerHTML = html; td.classList.remove('reg-edit-cell'); });
    if (e.actions) e.actions.innerHTML = e.actionsHtml;
    e.tr.classList.remove('reg-row-editing');
    st.editing = null;
}
async function saveEdit() {
    const e = st.editing;
    if (!e || e.busy) return;
    const cells = {};
    e.tr.querySelectorAll('input.reg-edit-input').forEach((inp) => {
        const sid = inp.dataset.sid;
        const before = inp.dataset.kind === 'value' ? (e.raw.values && e.raw.values[sid] !== undefined ? String(e.raw.values[sid]) : '') : String((e.raw.cells && e.raw.cells[sid]) || '');
        if (inp.value.trim() !== before.trim()) cells[sid] = inp.value;
    });
    if (!Object.keys(cells).length) { cancelEdit(); Dashboard.showToast(t('main.regManualNoChange'), 'info'); return; }
    e.busy = true;
    e.tr.querySelectorAll('[data-reg-save], [data-reg-cancel]').forEach((b) => { b.disabled = true; });
    try {
        const out = await sendManual('PATCH', `/rows/${encodeURIComponent(e.rid)}`, { cells });
        st.editing = null;
        Dashboard.showToast(t(out.unchanged ? 'main.regManualNoChange' : 'main.regManualEdited'), out.unchanged ? 'info' : 'success');
        await afterManualChange(e.rid);
    } catch (err) {
        e.busy = false;
        e.tr.querySelectorAll('[data-reg-save], [data-reg-cancel]').forEach((b) => { b.disabled = false; });
        Dashboard.showToast(manualErrorText(err), 'error');
        if (['ROW_DE_BAJA', 'ROW_NOT_FOUND'].includes(err.body && err.body.code)) { st.editing = null; await afterManualChange(); }
    }
}
// ---- «＋ Nuevo renglón»: un formulario con las columnas del registro (la llave primero, obligatoria y sin repetirse) ----
function openNewRowModal() {
    const { addWhy } = manualState();
    if (addWhy) { Dashboard.showToast(addWhy, 'info'); return; }
    const reg = currentRegistry();
    const cols = st.data.columns.filter((c) => c.kind !== 'carga' && c.kind !== 'link');
    const ordered = [...cols.filter((c) => c.group === 'key'), ...cols.filter((c) => c.group !== 'key')];
    const field = (c, i) => `<label for="reg-nr-${i}">${esc(c.label)}${c.group === 'key' ? ' *' : ''}</label><input type="text" id="reg-nr-${i}" data-sid="${esc(c.sid)}" maxlength="500" autocomplete="off"${c.kind === 'value' ? ' inputmode="decimal"' : ''}>`;
    openModal(`<h3 id="reg-nr-title">${esc(t('main.regNewRowTitle', { name: regName(reg) }))}</h3>
        <p class="admin-hint">${esc(t('main.regNewRowHint'))}</p>
        ${ordered.map(field).join('')}
        <div class="reg-nr-dup" id="reg-nr-dup" role="alert" hidden></div>
        <p class="admin-error" id="reg-nr-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-go data-help-key="regNewRowSave">${esc(t('main.regNewRowSave'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regCancel'))}</button></div>`, 'regNewRowForm', (overlay, close) => {
        const go = overlay.querySelector('[data-reg-go]');
        const errBox = overlay.querySelector('#reg-nr-error');
        const dupBox = overlay.querySelector('#reg-nr-dup');
        const first = overlay.querySelector('input[data-sid]');
        if (first) first.focus();
        overlay.addEventListener('keydown', (event) => { if (event.key === 'Enter' && event.target.matches('input[data-sid]')) { event.preventDefault(); go.click(); } });
        const showDup = (code, rid) => {
            dupBox.textContent = '';
            const msg = document.createElement('span');
            msg.textContent = t(code === 'ROW_EXISTS' ? 'main.regManualDup' : 'main.regManualDeBaja');
            const btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'btn btn-secondary';
            btn.textContent = t(code === 'ROW_EXISTS' ? 'main.regManualDupEdit' : 'main.regManualReactivate');
            btn.addEventListener('click', async () => {
                btn.disabled = true;
                if (code === 'ROW_EXISTS') {
                    close();
                    const at = revealRow(rid, true);
                    if (at !== null) startEdit(at);
                    return;
                }
                try {
                    await sendManual('POST', `/rows/${encodeURIComponent(rid)}/reactivate`, {});
                    close();
                    Dashboard.showToast(t('main.regManualReactivated'), 'success');
                    await afterManualChange(rid);
                } catch (err) { btn.disabled = false; errBox.textContent = manualErrorText(err); errBox.hidden = false; }
            });
            dupBox.append(msg, btn);
            dupBox.hidden = false;
        };
        go.addEventListener('click', async () => {
            const cells = {};
            overlay.querySelectorAll('input[data-sid]').forEach((inp) => { if (inp.value.trim() !== '') cells[inp.dataset.sid] = inp.value; });
            errBox.hidden = true; dupBox.hidden = true;
            go.disabled = true;
            try {
                const out = await sendManual('POST', '/rows', { cells });
                close();
                Dashboard.showToast(t('main.regManualAdded'), 'success');
                await afterManualChange(out.rid);
            } catch (err) {
                go.disabled = false;
                const code = err.body && err.body.code;
                if ((code === 'ROW_EXISTS' || code === 'ROW_DE_BAJA') && err.body.rid) showDup(code, err.body.rid);
                else { errBox.textContent = manualErrorText(err); errBox.hidden = false; }
            }
        });
    });
}
// ---- «Dar de baja»: el renglón no se borra; deja de verse en Datos y de leerse en los análisis, y queda en el historial ----
function openBajaModal(at) {
    const rid = rowRefAt(at);
    if (!rid) return;
    openModal(`<h3 id="reg-bj-title">${esc(t('main.regBajaTitle', { label: rowLabelAt(at) || rid }))}</h3>
        <p class="admin-hint">${esc(t('main.regBajaHint'))}</p>
        <label for="reg-bj-note">${esc(t('main.regBajaNote'))}</label><textarea id="reg-bj-note" rows="3" maxlength="300" data-help-key="regInfo_noteBox"></textarea>
        <p class="admin-error" id="reg-bj-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn reg-btn-danger" data-reg-go>${esc(t('main.regBajaConfirm'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regCancel'))}</button></div>`, 'regBajaDialog', (overlay, close) => {
        const go = overlay.querySelector('[data-reg-go]');
        const err = overlay.querySelector('#reg-bj-error');
        go.addEventListener('click', async () => {
            go.disabled = true; err.hidden = true;
            try {
                await sendManual('POST', `/rows/${encodeURIComponent(rid)}/baja`, { note: overlay.querySelector('#reg-bj-note').value });
                close();
                Dashboard.showToast(t('main.regManualBajaDone'), 'success');
                await afterManualChange();
            } catch (e) {
                go.disabled = false; err.textContent = manualErrorText(e); err.hidden = false;
                if (['ROW_DE_BAJA', 'ROW_NOT_FOUND'].includes(e.body && e.body.code)) await afterManualChange();
            }
        });
    });
}
// ---- «Anular captura» (en Cargas): vuelve el renglón a como estaba antes de esa captura; el servidor solo lo permite si es lo último que le pasó al renglón ----
function openManualAnnulModal(load) {
    const isCols = !!(load.manual && load.manual.action === 'cols'); // un cambio de columnas traídas: vuelve a las de antes
    openModal(`<h3 id="reg-ma-title">${esc(t(isCols ? 'main.regLinkAnnulTitle' : 'main.regManualAnnulTitle', { label: (load.manual && load.manual.label) || load.fileName || '' }))}</h3>
        <p class="admin-hint">${esc(t(isCols ? 'main.regLinkAnnulHint' : 'main.regManualAnnulHint'))}</p>
        <label for="reg-ma-note">${esc(t('main.regAnnulNote'))}</label><textarea id="reg-ma-note" rows="3" maxlength="300" data-help-key="regInfo_noteBox"></textarea>
        <p class="admin-error" id="reg-ma-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-go data-help-key="regManualAnnul">${esc(t('main.regManualAnnul'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regCancel'))}</button></div>`, 'regManualAnnul', (overlay, close) => {
        const go = overlay.querySelector('[data-reg-go]');
        const err = overlay.querySelector('#reg-ma-error');
        go.addEventListener('click', async () => {
            go.disabled = true; err.hidden = true;
            try {
                await postLoadAction(load.id, 'annul', { note: overlay.querySelector('#reg-ma-note').value });
                close();
                Dashboard.showToast(t('main.regManualAnnulled'), 'success');
                if (isCols) { setTimeout(() => location.reload(), 500); return; } // las columnas de la tabla cambiaron: se arma de nuevo
                await reloadAfterLoadAction();
            } catch (e) { go.disabled = false; err.textContent = manualErrorText(e); err.hidden = false; }
        });
    });
}
// ---- «Columnas de otros registros» (Daniel, 2026-12-10, «Sí a todo», Registros pieza 2) ----
// Trae a esta tabla columnas de OTRO registro, unidas por una columna de cada lado (Código ↔ Código por omisión). Son vivas (siempre el valor de hoy del origen), de solo lectura y no tocan al origen; salen sombreadas y con la franja del registro de origen.
// Si la llave se repite en el origen se trae el renglón más reciente y aquí se avisa. Cada cambio queda en Cargas como «cambio de columnas» y se anula ahí. Sin la hoja del árbol (o sin Excel cargado) el botón sale BLOQUEADO con el motivo, no escondido.
function linkWhy() {
    const reg = currentRegistry();
    if (!reg || reg.kind !== 'tabla') return t('main.regLinkLockedKind');
    if (!st.canLinkCols) return t('main.regManualLocked', { name: t('main.colRegTraerColumnasAuth') });
    const m = st.data && st.data.manual;
    return m && m.ok === false && m.reason === 'empty' ? t('main.regLinkLockedEmpty') : '';
}
const linkQuery = (extra) => new URLSearchParams({ lang: lang(), tz: String(tzOffset()), ...(extra || {}) }).toString();
function linkDupText(l) {
    if (!l.dupKeys) return '';
    return t(l.dupKeys === 1 ? 'main.regLinkDupWarn1' : 'main.regLinkDupWarn', { source: l.sourceName, remote: (l.remote && l.remote.label) || '', n: num(l.dupKeys), examples: (l.dupExamples || []).map((x) => `«${x}»`).join(', ') });
}
const linkStateText = (l) => (l.state && l.state !== 'ok' ? t(`main.regLinkState_${l.state}`) : '');
// El aviso de arriba de la tabla: llaves repetidas en un origen (se trae el renglón más reciente) o un origen que ya no se puede leer
function renderLinksNote() {
    const body = st.data;
    const lines = [];
    ((body && body.links) || []).forEach((l) => {
        const state = linkStateText(l);
        if (state) lines.push(['bx-error-circle', `«${l.sourceName || ''}»: ${state}`]);
        const dup = linkDupText(l);
        if (dup) lines.push(['bx-error', dup]);
    });
    let note = document.getElementById('reg-links-note');
    if (!lines.length) { if (note) note.remove(); return; }
    if (!note) {
        const row = document.querySelector('.reg-row');
        if (!row) return;
        note = document.createElement('div');
        note.id = 'reg-links-note'; note.className = 'reg-links-note'; note.setAttribute('role', 'status'); note.setAttribute('data-help-key', 'regLinkDupNote');
        row.after(note);
    }
    note.hidden = st.tab !== 'data';
    note.textContent = '';
    lines.forEach(([icon, text]) => { const p = document.createElement('p'); const i = document.createElement('i'); i.className = `bx ${icon}`; i.setAttribute('aria-hidden', 'true'); p.append(i, ' ', text); note.appendChild(p); });
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn-secondary'; btn.setAttribute('data-help-key', 'regLinkCols');
    btn.textContent = t('main.regLinkNoteBtn');
    btn.addEventListener('click', openLinksModal);
    note.appendChild(btn);
}
async function openLinksModal() {
    const why = linkWhy();
    if (why) { Dashboard.showToast(why, 'info'); return; }
    let data;
    try { data = await sendManual('GET', `/links?${linkQuery()}`); } catch (err) { Dashboard.showToast(manualErrorText(err), 'error'); return; }
    const reg = currentRegistry();
    const s = { data, origin: null, changed: false, seq: 0 };
    openModal(`<h3 id="reg-lk-title">${esc(t('main.regLinkTitle', { name: regName(reg) }))}</h3>
        <p class="admin-hint">${esc(t('main.regLinkHint'))}</p>
        <h4 class="reg-lk-h">${esc(t('main.regLinkNowTitle'))}</h4>
        <div id="reg-lk-now" data-help-key="regLinkNow"></div>
        <h4 class="reg-lk-h">${esc(t('main.regLinkNewTitle'))}</h4>
        <label for="reg-lk-source">${esc(t('main.regLinkSource'))}</label>
        <select id="reg-lk-source" data-help-key="regLinkSource"></select>
        <p class="admin-hint reg-lk-blocked" id="reg-lk-blocked" role="note" data-help-key="regLinkBlocked" hidden></p>
        <div id="reg-lk-new" hidden>
            <label>${esc(t('main.regLinkJoin'))}</label>
            <div class="reg-lk-join" data-help-key="regLinkJoin">
                <div><small>${esc(t('main.regLinkJoinLocal'))}</small><select id="reg-lk-local" aria-label="${esc(t('main.regLinkJoinLocal'))}"></select></div>
                <span class="reg-lk-arrow" aria-hidden="true">↔</span>
                <div><small>${esc(t('main.regLinkJoinRemote'))}</small><select id="reg-lk-remote" aria-label="${esc(t('main.regLinkJoinRemote'))}"></select></div>
            </div>
            <p class="admin-hint" id="reg-lk-suggest"></p>
            <p class="reg-lk-preview" id="reg-lk-preview" role="status"></p>
            <div class="reg-lk-pick-h"><label>${esc(t('main.regLinkPickCols'))}</label><span><button type="button" class="btn btn-secondary" data-lk-all>${esc(t('main.regLinkPickAll'))}</button> <button type="button" class="btn btn-secondary" data-lk-none>${esc(t('main.regLinkPickNone'))}</button></span></div>
            <div class="reg-lk-pick" id="reg-lk-cols" data-help-key="regLinkPickCols"></div>
        </div>
        <p class="admin-error" id="reg-lk-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-go data-help-key="regLinkCols" disabled>${esc(t('main.regLinkGo'))}</button><button type="button" class="btn btn-secondary" data-reg-close>${esc(t('main.regLinkClose'))}</button></div>`, 'regLinkWindow', (overlay, close) => {
        const $ = (sel) => overlay.querySelector(sel);
        const go = $('[data-reg-go]');
        const showError = (msg) => { const box = $('#reg-lk-error'); box.textContent = msg || ''; box.hidden = !msg; };
        const option = (value, label, selected) => `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
        const refreshGo = () => { go.disabled = !(s.origin && $('#reg-lk-local').value && $('#reg-lk-remote').value && overlay.querySelector('#reg-lk-cols input:checked')); };
        // lo que ya se trae, por registro de origen: con ✕ se quita una columna y «Quitar todas» el bloque; quitar no toca al otro registro
        function drawNow() {
            const box = $('#reg-lk-now');
            box.textContent = '';
            if (!s.data.links.length) { const p = document.createElement('p'); p.className = 'admin-hint'; p.textContent = t('main.regLinkNone'); box.appendChild(p); return; }
            s.data.links.forEach((l) => {
                const block = document.createElement('div');
                block.className = 'reg-lk-block';
                const head = document.createElement('div');
                head.className = 'reg-lk-block-h';
                const title = document.createElement('span');
                title.textContent = t('main.regLinkFrom', { source: l.sourceName, local: l.local.label, remote: l.remote.label });
                head.appendChild(title);
                const all = document.createElement('button');
                all.type = 'button'; all.className = 'btn btn-secondary'; all.textContent = t('main.regLinkRemoveAll');
                all.addEventListener('click', async () => {
                    all.disabled = true; showError('');
                    try { await sendManual('DELETE', `/links/${encodeURIComponent(l.id)}`); s.changed = true; Dashboard.showToast(t('main.regLinkRemoved'), 'success'); await reloadList(); } catch (e) { all.disabled = false; showError(manualErrorText(e)); }
                });
                head.appendChild(all);
                block.appendChild(head);
                const warn = (text) => { const p = document.createElement('p'); p.className = 'reg-lk-warn'; p.setAttribute('role', 'alert'); p.textContent = text; block.appendChild(p); };
                if (l.state !== 'ok') warn(linkStateText(l));
                if (l.dupKeys) warn(linkDupText(l));
                if (l.missing && l.missing.length) warn(t('main.regLinkMissing', { list: l.missing.map((x) => `«${x}»`).join(', ') }));
                const list = document.createElement('ul');
                list.className = 'reg-lk-cols';
                l.cols.forEach((c) => {
                    const li = document.createElement('li');
                    li.className = 'reg-lk-chip';
                    li.append(c.label);
                    const del = document.createElement('button');
                    del.type = 'button'; del.className = 'admin-icon-btn'; del.title = t('main.regLinkRemoveCol', { label: c.label }); del.setAttribute('aria-label', del.title);
                    del.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
                    del.addEventListener('click', async () => {
                        del.disabled = true; showError('');
                        try { await sendManual('PATCH', `/links/${encodeURIComponent(l.id)}`, { cols: l.cols.map((x) => x.sid).filter((sid) => sid !== c.sid) }); s.changed = true; Dashboard.showToast(t('main.regLinkRemoved'), 'success'); await reloadList(); } catch (e) { del.disabled = false; showError(manualErrorText(e)); }
                    });
                    li.appendChild(del);
                    list.appendChild(li);
                });
                block.appendChild(list);
                box.appendChild(block);
            });
        }
        async function reloadList() { s.data = await sendManual('GET', `/links?${linkQuery()}`); drawNow(); }
        const sel = $('#reg-lk-source');
        // los registros ESPECÍFICOS que no se pueden traer a este (R1): salen bloqueados y, debajo, por qué (no escondidos)
        const usable = s.data.origins.filter((o) => !o.blocked);
        const blockedOnes = s.data.origins.filter((o) => o.blocked);
        sel.innerHTML = option('', usable.length ? t('main.regLinkSourcePick') : t('main.regLinkNoOrigins'), true) + usable.map((o) => option(o.key, o.name)).join('')
            + blockedOnes.map((o) => `<option value="" disabled>${esc(t('main.regLinkBlockedOption', { name: o.name }))}</option>`).join('');
        sel.disabled = !usable.length;
        const blockedNote = $('#reg-lk-blocked');
        if (blockedOnes.length) {
            blockedNote.textContent = [...new Set(blockedOnes.map((o) => o.blocked))].map((code) => t(`main.regLinkBlocked_${code}`)).join(' ');
            blockedNote.hidden = false;
        }
        // la vista previa: cuántos renglones de este registro encuentran pareja con esa unión y si la llave se repite en el origen
        let timer = null;
        function preview() {
            clearTimeout(timer);
            const box = $('#reg-lk-preview');
            const local = $('#reg-lk-local').value;
            const remote = $('#reg-lk-remote').value;
            box.textContent = '';
            if (!s.origin || !local || !remote) return;
            box.textContent = t('main.regLinkPreviewLoading');
            const seq = ++s.seq;
            timer = setTimeout(async () => {
                try {
                    const p = await sendManual('GET', `/links/preview?${linkQuery({ source: s.origin.source.key, local, remote })}`);
                    if (seq !== s.seq) return;
                    box.textContent = `${t('main.regLinkPreview', { matched: num(p.matched), rows: num(p.rows) })}${p.capped ? ` ${t('main.regLinkPreviewCapped', { rows: num(p.rows) })}` : ''}`;
                    if (p.dupKeys) {
                        const warn = document.createElement('span');
                        warn.className = 'reg-lk-warn';
                        warn.textContent = ` ${linkDupText({ dupKeys: p.dupKeys, dupExamples: p.dupExamples, sourceName: s.origin.source.name, remote: { label: ($('#reg-lk-remote').selectedOptions[0] || {}).textContent || '' } })}`;
                        box.appendChild(warn);
                    }
                } catch (e) { if (seq === s.seq) box.textContent = ''; }
            }, 200);
        }
        async function pickOrigin(key) {
            s.origin = null; s.seq += 1;
            $('#reg-lk-new').hidden = !key;
            showError('');
            refreshGo();
            if (!key) return;
            let info;
            try { info = await sendManual('GET', `/links/origin?${linkQuery({ source: key })}`); } catch (e) { $('#reg-lk-new').hidden = true; showError(manualErrorText(e)); return; }
            if (sel.value !== key) return; // se eligió otro registro mientras llegaba
            s.origin = info;
            const locals = [...s.data.local].sort((a, b) => (b.group === 'key') - (a.group === 'key'));
            const remotes = info.columns.filter((c) => c.kind === 'text').sort((a, b) => (b.group === 'key') - (a.group === 'key'));
            $('#reg-lk-local').innerHTML = option('', '—', !info.suggest) + locals.map((c) => option(c.sid, `${c.label}${c.group === 'key' ? ' *' : ''}`, info.suggest && info.suggest.local === c.sid)).join('');
            $('#reg-lk-remote').innerHTML = option('', '—', !info.suggest) + remotes.map((c) => option(c.sid, `${c.label}${c.group === 'key' ? ' *' : ''}`, info.suggest && info.suggest.remote === c.sid)).join('');
            const sug = info.suggest ? remotes.find((c) => c.sid === info.suggest.remote) : null;
            $('#reg-lk-suggest').textContent = sug ? t('main.regLinkSuggested', { label: sug.label }) : '';
            $('#reg-lk-cols').innerHTML = info.columns.map((c, i) => `<label class="reg-lk-opt"><input type="checkbox" data-sid="${esc(c.sid)}" id="reg-lk-c${i}"> <span>${esc(c.label)}</span></label>`).join('');
            refreshGo();
            preview();
        }
        sel.addEventListener('change', () => pickOrigin(sel.value));
        ['#reg-lk-local', '#reg-lk-remote'].forEach((id) => $(id).addEventListener('change', () => { $('#reg-lk-suggest').textContent = ''; refreshGo(); preview(); }));
        $('#reg-lk-cols').addEventListener('change', refreshGo);
        const markAll = (on) => { overlay.querySelectorAll('#reg-lk-cols input').forEach((i) => { i.checked = on; }); refreshGo(); };
        $('[data-lk-all]').addEventListener('click', () => markAll(true));
        $('[data-lk-none]').addEventListener('click', () => markAll(false));
        go.addEventListener('click', async () => {
            go.disabled = true; showError('');
            const cols = [...overlay.querySelectorAll('#reg-lk-cols input:checked')].map((i) => i.dataset.sid);
            try {
                await sendManual('POST', '/links', { source: s.origin.source.key, local: $('#reg-lk-local').value, remote: $('#reg-lk-remote').value, cols, lang: lang() });
                s.changed = true;
                Dashboard.showToast(t('main.regLinkDone'), 'success');
                await reloadList();
                sel.value = '';
                await pickOrigin('');
            } catch (e) { showError(manualErrorText(e)); refreshGo(); }
        });
        drawNow();
    }, () => { if (s.changed) location.reload(); }); // con algo cambiado, la tabla se arma de nuevo con las columnas nuevas
}
// «Quitar esta columna» en el ⋮ del encabezado de una columna traída (solo para quien tiene la hoja «Traer columnas de otros registros»)
function linkColumnMenuNode(col, ctl) {
    const wrap = document.createElement('div');
    wrap.className = 'reg-lk-menu';
    const hint = document.createElement('p');
    hint.className = 'admin-hint';
    hint.textContent = t('main.regLinkMenuHint', { source: col.cls || '' });
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn-secondary'; btn.setAttribute('data-help-key', 'regLinkNow');
    btn.textContent = t('main.regLinkMenuRemove');
    btn.addEventListener('click', () => { if (ctl && ctl.close) ctl.close(); removeLinkColumn(col); });
    wrap.append(hint, btn);
    return wrap;
}
async function removeLinkColumn(col) {
    try {
        const data = await sendManual('GET', `/links?${linkQuery()}`);
        const link = data.links.find((l) => l.id === (col.link && col.link.id));
        const prefix = `l_${col.link && col.link.id}_`;
        const sid = String(col.sid || '').startsWith(prefix) ? col.sid.slice(prefix.length) : '';
        if (!link || !sid) { Dashboard.showToast(t('main.regManualErr_LINK_NOT_FOUND'), 'error'); return; }
        await sendManual('PATCH', `/links/${encodeURIComponent(link.id)}`, { cols: link.cols.map((c) => c.sid).filter((x) => x !== sid) });
        Dashboard.showToast(t('main.regLinkRemoved'), 'success');
        setTimeout(() => location.reload(), 500);
    } catch (err) { Dashboard.showToast(manualErrorText(err), 'error'); }
}
// la celda «Archivo» de una captura: el renglón y, abajo en chico, qué cambió (antes → después)
function manualFileCell(l) {
    const m = l.manual || {};
    const td = document.createElement('td');
    td.dataset.col = 'colRegCargaArchivo';
    const name = document.createElement('strong');
    name.textContent = m.label || l.fileName || '—';
    td.appendChild(name);
    const line = (text) => { td.appendChild(document.createTextNode(' ')); const s = document.createElement('small'); s.className = 'reg-manual-line'; s.textContent = text; td.appendChild(s); };
    const shown = (v) => (v === '' || v === null || v === undefined ? '—' : String(v));
    if (m.action === 'cols' && m.link) {
        const lk = m.link;
        if (lk.added && lk.added.length) line(t('main.regLinkLine_added', { list: lk.added.join(', ') }));
        if (lk.removed && lk.removed.length) line(t('main.regLinkLine_removed', { list: lk.removed.join(', ') }));
        line(t('main.regLinkLine_join', { local: lk.local, remote: lk.remote }));
        return td;
    }
    const items = (m.changes || []).slice(0, 4);
    items.forEach((c) => line(m.action === 'alta' ? `${c.col}: ${shown(c.after)}` : `${c.col}: ${shown(c.before)} → ${shown(c.after)}`));
    const more = Number(m.changesTotal || 0) - items.length;
    if (more > 0) line(t('main.regRhMore', { n: num(more) }).trim());
    if (m.note) line(`${t('main.regManualNoteLabel')}: ${m.note}`);
    return td;
}
document.addEventListener('click', (event) => {
    const lock = event.target.closest('[data-reg-locked]');
    if (lock) { Dashboard.showToast(lock.dataset.regLocked, 'info'); return; }
    const edit = event.target.closest('[data-reg-edit]');
    if (edit && !edit.disabled) { startEdit(Number(edit.dataset.regEdit)); return; }
    const baja = event.target.closest('[data-reg-baja]');
    if (baja && !baja.disabled) { openBajaModal(Number(baja.dataset.regBaja)); return; }
    if (event.target.closest('[data-reg-save]')) { saveEdit(); return; }
    if (event.target.closest('[data-reg-cancel]')) cancelEdit();
});
document.addEventListener('keydown', (event) => {
    if (!st.editing || !event.target.closest || !event.target.closest('input.reg-edit-input')) return;
    if (event.key === 'Enter') { event.preventDefault(); saveEdit(); } else if (event.key === 'Escape') { event.preventDefault(); cancelEdit(); }
});

// ---- anular una carga -----------------------------------------------------------------------------------------------------------------------------
function openAnnulModal(load) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true" aria-labelledby="reg-a-title" data-help-key="regAnnul">
        <h3 id="reg-a-title">${esc(t('main.regAnnulTitle', { file: load.fileName || '' }))}</h3>
        <p class="admin-hint">${esc(t('main.regAnnulHint'))}</p>
        <label for="reg-a-note">${esc(t('main.regAnnulNote'))}</label><textarea id="reg-a-note" rows="3" maxlength="300" data-help-key="regInfo_noteBox"></textarea>
        <p class="admin-error" id="reg-a-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-a="ok" data-help-key="regAnnul">${esc(t('main.regAnnul'))}</button><button type="button" class="btn btn-secondary" data-reg-a="cancel">${esc(t('main.regCancel'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-reg-a]');
        if (!btn) return;
        if (btn.dataset.regA === 'cancel') { close(); return; }
        btn.disabled = true;
        try {
            const res = await fetch(`${API}/${st.key}/loads/${load.id}/annul`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: overlay.querySelector('#reg-a-note').value }) });
            if (!res.ok) throw new Error('annul failed');
            close();
            await loadRegistries();
            await Promise.all([refreshData(), refreshLoads()]);
            Dashboard.showToast(t('main.regAnnulled'), 'success');
        } catch (err) {
            btn.disabled = false;
            const el = overlay.querySelector('#reg-a-error'); el.textContent = t('admin.saveError'); el.hidden = false;
        }
    });
}

// ---- ventana «Cargar registro» -----------------------------------------------------------------------------------------------------------------------
// st2.step: 'start' (elegir la forma y el archivo) → 'map' (solo «con mi Excel»: emparejar columnas) → 'day' (solo existencias con plantilla: el día) → 'preview' (la revisión, sin guardar nada) → 'done'.
function problemText(issue) { return t(`main.regProb_${issue.problem}`); }
// «Qué pasa» de una diferencia o un error de una tabla libre, con los datos del renglón (Daniel, 2026-11-30: «ver con más claridad qué pasa»): un título corto y la explicación completa
function flexIssueTexts(issue) {
    const f = (v) => (v === undefined || v === null || v === '' ? '—' : (typeof v === 'number' ? num(v) : String(v)));
    const vars = { column: issue.column || '', file: f(issue.file), saved: f(issue.saved), first: issue.first === undefined ? issue.line : issue.first };
    return { title: t(`main.flexProbT_${issue.problem}`, vars), detail: t(`main.flexProb_${issue.problem}`, vars) };
}
function errorTextOf(err) {
    const body = (err && err.body) || {};
    if (body.code === 'IMPORT_HEADERS') return t('main.regErr_IMPORT_HEADERS', { missing: (body.missing || []).map((k) => (k === 'value' ? t('main.regValueColumn') : t(`main.regDim_${k}`))).join(', ') });
    if (body.code === 'DISK_FULL' && Number.isFinite(body.freeMb)) return t('main.regErr_DISK_FULL_N', { free: body.freeMb, reusable: body.reusableMb || 0 });
    return ['IMPORT_FILE', 'IMPORT_EMPTY', 'IMPORT_TOO_BIG', 'IMPORT_DAY', 'IMPORT_DAY_FUTURE', 'REG_FORBIDDEN', 'REG_BUSY', 'COST_CENTER_REQUIRED', 'IMPORT_ERROR', 'DISK_FULL', 'FLEX_CONFIG', 'FLEX_DUP_NAME', 'FLEX_NO_KEY', 'IMPORT_STAMP', 'IMPORT_TOO_MANY_COLUMNS'].includes(body.code) ? t(`main.regErr_${body.code}`) : t('admin.saveError');
}
// ---- El panel que REVISA un cambio de papel (llave o dato) lo comparten la ventana «Columnas del registro» y el ⋮ de la columna (Daniel, 2026-12-03). c = { id, name, role }, r = { to, step, chk, err }. No cambia nada: solo cuenta lo que pasaría. ----
const roleNameOf = (r) => t(r === 'key' ? 'main.regRoleKey' : 'main.regRoleData');
const plural = (key, n, params) => t(n === 1 ? `${key}1` : key, params); // singular («1 renglón») o plural
// «Cómo la usa» un análisis una columna: lo comparten el aviso del tipo de dato (el ⋮) y el del cambio de papel (la revisión de abajo).
const USE_NAMES_MAX = 3;
const useQuoted = (names) => { const list = names.slice(0, USE_NAMES_MAX).map((x) => `«${x}»`).join(', '); return names.length > USE_NAMES_MAX ? `${list} ${t('main.regUseMore', { n: names.length - USE_NAMES_MAX })}` : list; };
const useText = (u) => {
    if (u.kind === 'desc') return t('main.regUseK_desc');
    const names = u.names || [];
    return t(u.kind === 'cond' ? (names.length === 1 ? 'main.regUseK_cond1' : 'main.regUseK_cond') : `main.regUseK_${u.kind}`, { names: useQuoted(names) });
};
// «Aviso al cambiar el papel» (Daniel, 2026-12-04, «Sí a las recomendaciones»): dos bloques de la revisión, antes del botón de confirmar. Solo informan; no cambian lo que se guarda.
// 1) los análisis ACTIVOS que usan ESA columna (k.usage; sin nombres si la cuenta no tiene el Análisis): leen la misma columna con los mismos valores, así que no cambian; solo la propuesta de un análisis NUEVO sigue al papel.
function roleUseHtml(c, k, toKey) {
    const u = k.usage;
    if (!u || !u.count) return '';
    const head = `<div class="reg-use-head"><b>${esc(plural('main.regUseHead', u.count, { n: num(u.count) }))}</b><span>${esc(t('main.regRoleUseHeadNote'))}</span></div>`;
    const wrap = (inner) => `<div class="reg-colbox-use reg-role-use" role="status" aria-label="${esc(t('main.regUseAria'))}" data-help-key="regRoleUso">${head}${inner}</div>`;
    if (!u.names) return wrap(`<p class="reg-use-note reg-use-alone">${esc(t('main.regRoleUseNoNames'))}</p>`);
    const name = (k.column && k.column.name) || c.name;
    const items = (u.analyses || []).map((a) => `<div class="reg-use-a"><b>${esc(a.name)}</b>${a.uses.map((x) => `<span>${esc(useText(x))}</span>`).join('')}<div class="reg-use-effs"><span class="reg-use-eff e-lo">${esc(t('main.regRoleUseSame'))}</span></div></div>`).join('');
    return wrap(`${items}<p class="reg-use-note">${esc(t(toKey ? 'main.regRoleUseNoteKey' : 'main.regRoleUseNoteData', { name }))}</p>`);
}
// 2) «Antes de la próxima carga»: la llave que quedará en el registro (k.keyAfter, en el orden de la tabla). Una carga con otras columnas de llave no empata con los renglones de hoy y los agrega como nuevos.
// Si el registro no tiene renglones todavía no hay nada que empatar y no sale.
function roleNextHtml(c, k, toKey) {
    const n = Number(k.rows) || 0;
    const keys = Array.isArray(k.keyAfter) ? k.keyAfter : [];
    if (!n || !keys.length) return '';
    const name = (k.column && k.column.name) || c.name;
    const chips = keys.map((x) => `<span class="reg-role-key${toKey && x === name ? ' is-new' : ''}">${esc(x)}</span>`).join('') + (toKey ? '' : `<span class="reg-role-key is-gone" title="${esc(t('main.regRoleNextGone'))}">${esc(name)}</span>`);
    return `<div class="reg-role-next" role="note" data-help-key="regRoleProxima"><b>${esc(t('main.regRoleNextTitle'))}</b><span>${esc(t('main.regRoleNextKeys'))}</span><div class="reg-role-keys">${chips}</div><span>${esc(plural(toKey ? 'main.regRoleNextTextKey' : 'main.regRoleNextTextData', n, { name, n: num(n) }))}</span></div>`;
}
function roleReviewHtml(c, r) {
    const toKey = r.to === 'key';
    const head = `<h4>${esc(t('main.regRoleTitle', { name: c.name, from: roleNameOf(c.role), to: roleNameOf(r.to) }))}</h4>`;
    const box = (kind, title, text) => `<div class="reg-cm-res${kind ? ` is-${kind}` : ''}"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>`;
    const cancel = `<button type="button" class="btn btn-secondary" data-cm="role-cancel">${esc(t('main.regCancel'))}</button>`;
    let inner;
    if (r.step === 'check') inner = box('', t('main.regRoleChecking'), t('main.regRoleCheckingNote'));
    else if (r.step === 'work') inner = `${box('', t('main.regRoleWorking'), t('main.regRoleWorkingNote'))}<div class="reg-cm-prog" aria-hidden="true"><i></i></div>`;
    else if (r.step === 'error') inner = `${box('bad', r.err, '')}<div class="reg-cm-rev-act"><button type="button" class="btn btn-secondary" data-cm="role-cancel" data-help-key="regInfo_understood">${esc(t('main.regRoleUnderstood'))}</button></div>`;
    else {
        const k = r.chk;
        const lines = `<ul><li>${esc(plural(toKey ? 'main.regRoleRowsKey' : 'main.regRoleRowsData', k.changing, { n: num(k.changing), name: c.name }))}</li><li>${esc(t('main.regRoleNoMerge'))}</li></ul>`;
        const aviso = `${roleUseHtml(c, k, toKey)}${roleNextHtml(c, k, toKey)}`; // «Aviso al cambiar el papel»: solo cuando se puede cambiar (si se bloquea no hay nada que avisar)
        if (k.clash > 0) {
            const exRows = (k.examples || []).map((x) => `<tr><td class="reg-cm-mono">${esc(x.key)}</td><td>${esc(x.values.map((v) => (v === '' ? '—' : v)).join(' · '))}</td></tr>`).join('');
            inner = `<div class="reg-cm-res is-bad"><b>${esc(plural('main.regRoleClashTitle', k.clash, { n: num(k.clash) }))}</b><span>${esc(t('main.regRoleClashText', { name: c.name }))}</span></div>`
                + `<table class="reg-cm-ex"><thead><tr><th>${esc(t('main.regRoleClashKey'))}</th><th>${esc(t('main.regRoleClashVals', { name: c.name }))}</th></tr></thead><tbody>${exRows}</tbody></table>`
                + `<p class="reg-cm-note">${esc(t('main.regRoleClashNote', { shown: num((k.examples || []).length), n: num(k.clash) }))}</p>`
                + `<div class="reg-cm-rev-act"><button type="button" class="btn btn-secondary" data-cm="role-xl" data-help-key="regInfo_roleXl">${esc(t('main.regRoleDownload'))}</button>${cancel}</div>`;
        } else if (k.noKey > 0) inner = `${box('bad', t('main.regRoleErr_FLEX_LAST_KEY'), '')}<div class="reg-cm-rev-act"><button type="button" class="btn btn-secondary" data-cm="role-cancel" data-help-key="regInfo_understood">${esc(t('main.regRoleUnderstood'))}</button></div>`;
        else if (k.empty > 0) inner = `<div class="reg-cm-res is-warn"><b>${esc(plural('main.regRoleEmptyTitle', k.empty, { n: num(k.empty), name: c.name }))}</b><span>${esc(t('main.regRoleEmptyText'))}</span>${lines}</div>${aviso}<div class="reg-cm-rev-act"><button type="button" class="btn" data-cm="role-go-anyway" data-help-key="regInfo_roleGoAnyway">${esc(t('main.regRoleGoAnyway'))}</button>${cancel}</div>`;
        else inner = `<div class="reg-cm-res is-ok"><b>${esc(t('main.regRoleOkTitle'))}</b>${lines}</div>${aviso}<div class="reg-cm-rev-act"><button type="button" class="btn" data-cm="role-go" data-help-key="regInfo_roleGo">${esc(t(toKey ? 'main.regRoleGoKey' : 'main.regRoleGoData'))}</button>${cancel}<span class="reg-cm-note">${esc(t('main.regRoleTakes'))}</span></div>`;
    }
    return `<div class="reg-cm-rev" id="reg-cm-rev" role="region" aria-label="${esc(t('main.regRoleRegion'))}">${head}${inner}</div>`;
}
const roleErrorText = (e) => { const code = e && e.body && e.body.code; return ['FLEX_LAST_KEY', 'FLEX_ROLE_LOCKED', 'FLEX_ROLE_SAME', 'FLEX_KEY_CLASH', 'REG_BUSY', 'BAD_COLUMN'].includes(code) ? t(`main.regRoleErr_${code}`) : t('admin.saveError'); };

// ---- «Esta columna» en el ⋮ del encabezado (Daniel, 2026-12-03, «Sí a las recomendaciones»): cambiar la CLASIFICACIÓN y el PAPEL (llave o dato) de una columna sin salir de la tabla. Es lo mismo que ya hace «Columnas del registro»
// (mismas rutas, mismo revisor del cambio de papel, mismo permiso: quien puede cargar un Excel); aquí solo se llama desde el ⋮. Vale para todos y en todas las cargas; no toca ningún dato. Una clasificación o un papel nuevos cambian
// la estructura de la tabla (bandas, llaves): al guardar, la pantalla se arma de nuevo, como al cerrar «Columnas del registro». Las columnas de valor (Columna nueva) no cambian de papel: se define al cargar. ----
function regBoxClassCtx(box) {
    const body = st.data;
    const reserved = {};
    const known = () => (body && body.classes) || [];
    const stats = () => {
        const m = new Map();
        known().forEach((x) => { const f = foldClassName(x.name); if (f) m.set(f, { name: String(x.name).trim(), n: 0, color: CLASS_COLORS[x.color] || null }); });
        ((body && body.columns) || []).forEach((c) => { const g = c.kind === 'carga' || !c.cls ? null : m.get(foldClassName(c.cls)); if (g) g.n += 1; });
        return [...m.values()];
    };
    const nextColor = () => { const used = new Set([...known().map((x) => x.color), ...Object.values(reserved)]); for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i; return 0; };
    const colorOf = (name) => { const f = foldClassName(name); if (!f) return null; const k = known().find((x) => foldClassName(x.name) === f); if (k && Number.isInteger(k.color)) return k.color; return reserved[f] !== undefined ? reserved[f] : nextColor(); };
    return { ctx: { t, esc, CLASS_COLORS, classStats: stats, nextClassColor: nextColor, reserveClassColor: (name, idx) => { if (Number.isInteger(idx)) reserved[foldClassName(name)] = idx; } }, colorOf, el: box };
}
function columnBoxNode(current, ctl) {
    const canEdit = !!st.canExcel;
    const FT = window.FlexTypes;
    const typeList = FT ? FT.typesFor(current.kind) : [];
    const typeNow = () => (ctl && ctl.get && ctl.get().type) || (current.fmt && current.fmt.type) || '';
    const group = current.group === 'key' ? 'key' : (current.group === 'data' ? 'data' : 'value');
    const roleBtn = canEdit && String(current.id).startsWith('c:') && group !== 'value';
    const wrap = document.createElement('div');
    wrap.className = 'reg-fm-g reg-colbox';
    wrap.setAttribute('data-help-key', 'regColumnaEsta');
    const useOn = typeList.length > 0 && current.kind === 'cell' && !!current.sid; // el aviso de uso: solo llaves y datos (celdas); el tipo no cambia las columnas de valor
    const roleLabel = t(`main.flexRoleS_${group}`);
    const roleCell = roleBtn
        ? `<button type="button" class="reg-cm-role reg-cm-role-${group}" data-cb="role" title="${esc(t('main.regRoleBtnTitle'))}" data-help-key="regColumnasPapel">${esc(roleLabel)} ▾</button>`
        : `<span class="reg-tb-role" data-help-key="regColumnasPapel">${esc(roleLabel)}</span>${group === 'value' ? `<span class="reg-colbox-note">${esc(t('main.regBoxRoleValue'))}</span>` : ''}`;
    wrap.innerHTML = `<small>${esc(t('main.regBoxTitle'))}</small>
        <div class="reg-colbox-r"><label for="reg-cb-cls">${esc(t('main.regColClass'))}</label><div class="reg-colbox-cl"><input type="text" id="reg-cb-cls" class="reg-cm-in" list="reg-cb-cls-list" maxlength="40" value="${esc(current.cls || '')}" placeholder="${esc(t('main.flexClsNone'))}" data-help-key="regColumnasClasificacion"${canEdit ? '' : ' disabled'}><span class="reg-colbox-dot" aria-hidden="true"></span></div></div>
        <div class="reg-colbox-r"><span class="reg-colbox-lab">${esc(t('main.regBoxRole'))}</span><div class="reg-colbox-cl">${roleCell}</div></div>
        ${typeList.length ? `<div class="reg-colbox-r"><label for="reg-cb-type">${esc(t('main.regBoxType'))}</label><div class="reg-colbox-cl"><select id="reg-cb-type" class="reg-cm-in" data-help-key="regColumnaTipo">${['', ...typeList].map((x) => `<option value="${x}"${typeNow() === x ? ' selected' : ''}>${esc(t(x ? `main.regType_${x}` : 'main.regType_auto'))}</option>`).join('')}</select></div></div><p class="reg-colbox-note reg-colbox-typenote" role="status" hidden></p>${useOn ? `<div class="reg-colbox-use" role="status" aria-label="${esc(t('main.regUseAria'))}" data-help-key="regColumnaUso" hidden></div>` : ''}` : ''}
        ${canEdit ? '' : `<p class="reg-colbox-note">${esc(t('main.regBoxNoEdit'))}</p>`}<p class="reg-colbox-note reg-colbox-state" role="status" hidden></p>`;
    const input = wrap.querySelector('#reg-cb-cls');
    const dot = wrap.querySelector('.reg-colbox-dot');
    const state = wrap.querySelector('.reg-colbox-state');
    const picker = regBoxClassCtx(wrap);
    const paintDot = () => { const idx = picker.colorOf(input.value); dot.style.background = idx === null || idx === undefined ? 'transparent' : CLASS_COLORS[idx]; dot.hidden = idx === null || idx === undefined; };
    paintDot();
    if (window.AnClassPicker && canEdit) window.AnClassPicker.setContext(picker.ctx, wrap);
    const say = (text) => { state.textContent = text; state.hidden = !text; };
    input.addEventListener('change', async () => {
        const cls = input.value.trim();
        if ((current.cls || '') === cls) { paintDot(); return; }
        const color = cls ? picker.colorOf(cls) : null;
        paintDot();
        wrap.classList.add('reg-colbox-busy'); say(t('main.regBoxSaving'));
        try {
            await sendRegistry('PUT', `${API}/${encodeURIComponent(st.key)}/columns`, { changes: [{ id: current.id, cls, color }] });
            location.reload(); // las bandas y los colores se arman de nuevo
        } catch (e) {
            const code = e && e.body && e.body.code;
            input.value = current.cls || ''; paintDot();
            wrap.classList.remove('reg-colbox-busy');
            say(['FLEX_DUP_NAME', 'FLEX_NO_NAME', 'FLEX_NAME_LOCKED', 'REG_BUSY'].includes(code) ? t(`main.regColsErr_${code}`) : t('admin.saveError'));
        }
    });
    const rb = wrap.querySelector('[data-cb="role"]');
    if (rb) rb.addEventListener('click', () => { if (window.FlexFormat) window.FlexFormat.closeMenu(); openRoleDialog(current); });
    // «Tipo de dato» (Daniel, 2026-12-03): cómo se LEE lo que trae la columna (Automático, Texto, Número, Fecha, Fecha y hora, Hora). No reescribe nada de lo guardado; lo que no se puede leer queda como venía, en gris y sin sumarse.
    // Se guarda con el formato de la columna (para todos, y el Excel lo respeta); aquí se revisa cuántas celdas no se leen con el tipo elegido.
    const typeSel = wrap.querySelector('#reg-cb-type');
    const typeNote = wrap.querySelector('.reg-colbox-typenote');
    let typeSeq = 0;
    const checkType = async (type) => {
        const seq = ++typeSeq;
        if (!typeNote) return;
        if (!type) { typeNote.hidden = true; return; }
        typeNote.hidden = false; typeNote.textContent = t('main.regTypeChecking');
        try {
            const res = await fetch(`${API}/${encodeURIComponent(st.key)}/columns/type-check?col=${encodeURIComponent(current.key)}&type=${encodeURIComponent(type)}&lang=${lang()}&tz=${tzOffset()}`, { credentials: 'include' });
            if (!res.ok) throw new Error('check failed');
            const out = await res.json();
            if (seq !== typeSeq) return;
            const typeName = t(`main.regType_${type}`);
            typeNote.classList.toggle('reg-colbox-warn', out.unreadable > 0);
            typeNote.textContent = out.unreadable > 0
                ? `${plural('main.regTypeUnreadable', out.unreadable, { n: num(out.unreadable), type: typeName })}${out.samples && out.samples.length ? ` ${t('main.regTypeExamples', { list: out.samples.map((x) => `«${x}»`).join(', ') })}` : ''}`
                : (out.filled ? t('main.regTypeAllRead', { type: typeName }) : t('main.regTypeNoData'));
        } catch (err) { if (seq === typeSeq) typeNote.hidden = true; }
    };
    if (typeSel) {
        if (typeNow()) checkType(typeNow());
        typeSel.addEventListener('change', () => {
            const type = typeSel.value;
            const f = ctl && ctl.get ? ctl.get() : (current.fmt || {});
            // los formatos de número que no valen para el tipo nuevo se quitan (un «Moneda» sobre una fecha no tiene sentido); el color, la letra y los bordes se quedan
            const keep = !type || !window.FlexFormat || !window.FlexFormat.NF_BY_TYPE[type] || !f.nf || window.FlexFormat.NF_BY_TYPE[type].includes(f.nf);
            const patch = { type: type || null };
            if (!keep || type === 'text') Object.assign(patch, { nf: null, dec: null, miles: null, cur: null, neg: null });
            if (ctl && ctl.patch) ctl.patch(patch);
            checkType(type);
        });
    }
    // «Aviso al cambiar el tipo de dato» (Daniel, 2026-12-03): al abrir el ⋮ se dice qué análisis ACTIVOS usan la columna y cómo, antes de cambiar nada (solo informa: el tipo se guarda igual). Si nadie la usa no sale nada;
    // quien no tiene el Análisis en su árbol ve solo cuántos son. Cada manera de usarla trae su etiqueta: ámbar (puede cambiar qué llaves ligan, qué renglones se suman o lo que se suma) o verde (solo cómo se ve u ordena).
    const useBox = wrap.querySelector('.reg-colbox-use');
    if (useBox) {
        const EFF = { key: 'keys', link: 'keys', cond: 'rows', value: 'sum', desc: 'look' };
        const paintUsage = (out) => {
            const n = Number(out && out.count) || 0;
            if (!n) { useBox.hidden = true; return; }
            const head = `<div class="reg-use-head"><b>${esc(plural('main.regUseHead', n, { n: num(n) }))}</b><span>${esc(t('main.regUseHeadNote'))}</span></div>`;
            if (!out.names) { useBox.innerHTML = `${head}<p class="reg-use-note reg-use-alone">${esc(t('main.regUseNoNames'))}</p>`; useBox.hidden = false; return; }
            const items = (out.analyses || []).map((a) => {
                const effs = [...new Set(a.uses.map((u) => EFF[u.kind]).filter(Boolean))];
                return `<div class="reg-use-a"><b>${esc(a.name)}</b>${a.uses.map((u) => `<span>${esc(useText(u))}</span>`).join('')}<div class="reg-use-effs">${effs.map((e) => `<span class="reg-use-eff ${e === 'look' ? 'e-lo' : 'e-hi'}">${esc(t(`main.regUseE_${e}`))}</span>`).join('')}</div></div>`;
            }).join('');
            useBox.innerHTML = `${head}${items}<p class="reg-use-note">${esc(t('main.regUseNote'))}</p>`;
            useBox.hidden = false;
        };
        fetch(`${API}/${encodeURIComponent(st.key)}/columns/usage?col=${encodeURIComponent(current.sid)}&lang=${lang()}`, { credentials: 'include' })
            .then((res) => { if (!res.ok) throw new Error('usage failed'); return res.json(); })
            .then(paintUsage)
            .catch(() => { useBox.hidden = true; }); // si no se pudo revisar, el menú queda como siempre
    }
    return { node: wrap, release: () => { if (window.AnClassPicker) window.AnClassPicker.clearContext(picker.ctx); } };
}
// El cambio de papel desde el ⋮: una ventana con la MISMA revisión de «Columnas del registro» (revisa primero, se bloquea si dos renglones quedarían iguales, siempre queda una llave) y, con confirmación, lo cambia.
function openRoleDialog(col) {
    const url = `${API}/${encodeURIComponent(st.key)}/columns`;
    const c = { id: col.id, name: col.name, role: col.group };
    const s = { r: { to: col.group === 'key' ? 'data' : 'key', step: 'check', chk: null, err: '' }, changed: false, busy: false, flash: '' };
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); if (s.changed) location.reload(); };
    const onKey = (event) => { if (event.key === 'Escape' && !s.busy) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay && !s.busy) close(); });
    const paint = () => {
        overlay.innerHTML = `<div class="modal-panel exp-panel wp-modal wp-imp reg-cm" role="dialog" aria-modal="true" aria-labelledby="reg-rd-title" data-help-key="regColumnasPapel"><h3 id="reg-rd-title">${esc(t('main.regBoxRoleTitle', { name: c.name }))}</h3>${s.flash ? `<p class="reg-cm-flash" role="status">${esc(s.flash)}</p>` : roleReviewHtml(c, s.r)}${s.flash || s.r.step === 'check' ? `<div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-cm="close">${esc(t(s.changed ? 'main.regColsClose' : 'main.regCancel'))}</button></div>` : ''}</div>`;
    };
    const apply = async (acceptEmpty) => {
        const r = s.r;
        if (r.step !== 'result') return;
        r.step = 'work'; s.busy = true; paint();
        try {
            const res = await sendRegistry('POST', `${url}/role`, { id: c.id, to: r.to, apply: true, acceptEmpty: !!acceptEmpty });
            s.changed = true; s.flash = plural('main.regRoleDone', res.changing, { n: num(res.changing), name: res.column.name, role: roleNameOf(res.column.to) });
        } catch (e) {
            if (e.body && e.body.rows !== undefined) { r.chk = e.body; r.step = 'result'; } // la revisión de ahora ya no dice lo mismo (algo cambió): se muestra de nuevo
            else { r.step = 'error'; r.err = roleErrorText(e); }
        }
        s.busy = false; paint();
    };
    const downloadClashes = async (btn) => {
        btn.disabled = true;
        try {
            const res = await fetch(`${url}/role/clashes?lang=${lang()}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, to: s.r.to }) });
            if (!res.ok) throw new Error('failed');
            const blob = await res.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = `${t('main.regRoleXlFile')}-${c.name}.xlsx`.replace(/[\\/:*?"<>|]+/g, ' ');
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        } catch (e) { s.r.step = 'error'; s.r.err = t('admin.saveError'); paint(); return; }
        btn.disabled = false;
    };
    overlay.addEventListener('click', (event) => {
        const el = event.target.closest('[data-cm]');
        if (!el) return;
        const op = el.dataset.cm;
        if (op === 'close' || op === 'role-cancel') { if (!s.busy) close(); return; }
        if (s.busy) return;
        if (op === 'role-go') apply(false);
        else if (op === 'role-go-anyway') apply(true);
        else if (op === 'role-xl') downloadClashes(el);
    });
    paint();
    sendRegistry('POST', `${url}/role`, { id: c.id, to: s.r.to }).then((chk) => { s.r.chk = chk; s.r.step = 'result'; }).catch((e) => { s.r.step = 'error'; s.r.err = roleErrorText(e); }).then(() => { if (document.body.contains(overlay)) paint(); });
}

// ---- Registros de TABLA LIBRE: cada carga lleva su propia elección de columnas (no se recuerda de una carga a otra) ------------------------------------------------------------------------------
// «Guardar tal cual» (todas las columnas del Excel, con su orden y nombres) o «Elegir el papel de cada columna»: llave (va hacia abajo), dato del renglón, columna nueva en cada carga (se suma o se toma uno) o no se carga.
// Cada columna se puede renombrar. El día y la hora de la carga se eligen aquí (el archivo no los trae); cada carga es su propia columna aunque tenga el mismo día y hora.
// «Columnas del registro» (Daniel, 2026-11-26, opción B): cambiar el nombre y la clasificación de las columnas que YA existen, una sola vez y para todas las cargas. El nombre solo se cambia en los valores con día y hora;
// en las llaves, los datos y los valores de nombre fijo está fijo. El color es de la clasificación (todas las columnas que la llevan lo comparten). No toca ningún dato.
function openFlexColumnsModal() {
    const reg = currentRegistry();
    if (!reg || reg.kind !== 'tabla') return;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    document.body.appendChild(overlay);
    const s = { data: null, draft: new Map(), clsColor: {}, busy: false, error: "", saved: "", changed: false, role: null, strip: null };
    const foldCls = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    const url = `${API}/${encodeURIComponent(reg.key)}/columns`;
    const close = () => { if (window.AnClassPicker) window.AnClassPicker.clearContext(pickerCtx); overlay.remove(); document.removeEventListener('keydown', onKey); if (s.changed) location.reload(); }; // con algo guardado, la tabla se arma de nuevo con los nombres y colores nuevos
    const onKey = (event) => { if (event.key === 'Escape' && !s.busy) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay && !s.busy) close(); });
    const eff = (c) => { const d = s.draft.get(c.id); return { name: d ? d.name : c.name, cls: d ? d.cls : (c.cls || '') }; };
    // el color de una clasificación: el que se eligió aquí, el que ya tiene, o el primero libre
    const colorOfClass = (cls) => {
        const f = foldCls(cls);
        if (!f) return null;
        if (s.clsColor[f] !== undefined) return s.clsColor[f];
        const known = (s.data.classes || []).find((x) => foldCls(x.name) === f);
        if (known && Number.isInteger(known.color)) return known.color;
        const used = new Set([...(s.data.classes || []).map((x) => x.color), ...Object.values(s.clsColor)]);
        for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i;
        return 0;
    };
    const isDirty = (c) => {
        const e = eff(c);
        const cls = e.cls.trim();
        if (c.editName && e.name.trim() !== c.name) return true;
        if (cls !== (c.cls || '')) return true;
        return !!cls && colorOfClass(cls) !== c.color;
    };
    const dotsHtml = (c) => {
        const cls = eff(c).cls.trim();
        if (!cls) return '';
        const color = colorOfClass(cls);
        return CLASS_COLORS.map((hex, i) => `<button type="button" class="reg-fx-dot" data-cm="color" data-id="${esc(c.id)}" data-k="${i}" data-help-key="regInfo_colorDot" style="background:${hex}" aria-pressed="${color === i ? 'true' : 'false'}" aria-label="${esc(t(`main.flexColor_${i}`))}"></button>`).join('');
    };
    // El selector de clasificación (AnClassPicker.js, Daniel, 2026-11-28, «Sí, pásalo a Registros Información»): de dónde saca esta ventana las clasificaciones (las del registro, con lo que se escribió sin guardar),
    // el primer color libre y el color que se elige al CREAR una nueva (s.clsColor, que colorOfClass ya respeta).
    const pickerCtx = {
        t, esc, CLASS_COLORS,
        classStats: () => {
            const m = new Map();
            const add = (name) => { const f = foldCls(name); if (!f) return null; if (!m.has(f)) m.set(f, { name: String(name).trim(), n: 0, color: null }); return m.get(f); };
            ((s.data && s.data.classes) || []).forEach((x) => add(x.name));
            ((s.data && s.data.columns) || []).forEach((c) => { const g = add(eff(c).cls); if (g) g.n += 1; });
            m.forEach((g) => { g.color = CLASS_COLORS[colorOfClass(g.name)] || null; });
            return [...m.values()];
        },
        nextClassColor: () => { const used = new Set([...((s.data && s.data.classes) || []).map((x) => x.color), ...Object.values(s.clsColor)]); for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i; return 0; },
        reserveClassColor: (name, idx) => { if (Number.isInteger(idx)) s.clsColor[foldCls(name)] = idx; },
    };
    if (window.AnClassPicker) window.AnClassPicker.setContext(pickerCtx, overlay);
    const roleName = (r) => t(r === 'key' ? 'main.regRoleKey' : 'main.regRoleData');
    const pl = (key, n, params) => t(n === 1 ? `${key}1` : key, params); // singular («1 renglón») o plural
    // el panel de revisión del cambio de papel, justo debajo de la columna (Daniel, 2026-11-28, «Sí a las recomendadas»)
    const rolePanel = (c) => (s.role ? roleReviewHtml(c, s.role) : '');
    // «Quitar la fecha de los nombres» (Daniel, 2026-11-28, «Sí a las recomendadas»): un aviso arriba de la lista cuando hay columnas de valor con la fecha escrita en el nombre, y la revisión «Antes → Después» antes de cambiar nada
    const datedCols = () => (s.data ? s.data.columns.filter((c) => c.id.startsWith('v:') && c.nameNoDate) : []);
    const stripTop = () => {
        if (!s.data || !s.data.canEdit) return '';
        const r = s.strip;
        if (!r) {
            const n = datedCols().length;
            if (!n) return '';
            return `<div class="reg-cm-banner" data-help-key="regColumnasFecha"><span>⚠ ${esc(pl('main.regStripBanner', n, { n: num(n) }))}</span><button type="button" class="btn" data-cm="strip-open" data-help-key="regColumnasFecha">${esc(t('main.regStripBtn'))}</button></div>`;
        }
        const box = (kind, title, text) => `<div class="reg-cm-res${kind ? ` is-${kind}` : ''}"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>`;
        const cancel = `<button type="button" class="btn btn-secondary" data-cm="strip-cancel">${esc(t('main.regCancel'))}</button>`;
        let inner;
        if (r.step === 'check') inner = `${box('', t('main.regStripChecking'), t('main.regStripCheckingNote'))}<div class="reg-cm-prog" aria-hidden="true"><i></i></div>`;
        else if (r.step === 'work') inner = `${box('', t('main.regStripWorking'), t('main.regStripWorkingNote'))}<div class="reg-cm-prog" aria-hidden="true"><i></i></div>`;
        else if (r.step === 'error') inner = `${box('bad', r.err, '')}<div class="reg-cm-rev-act"><button type="button" class="btn btn-secondary" data-cm="strip-cancel" data-help-key="regInfo_understood">${esc(t('main.regStripUnderstood'))}</button></div>`;
        else {
            const k = r.chk;
            const opts = k.optionsBefore !== k.optionsAfter ? `<li>${esc(t(k.optionsAfter === 1 ? 'main.regStripOptions1' : 'main.regStripOptions', { a: num(k.optionsBefore), b: num(k.optionsAfter) }))}</li>` : '';
            const rows = (k.groups || []).map((g) => `<tr><td>${g.from.map((x) => `<span class="reg-cm-from">${esc(x)}</span>`).join('')}</td><td class="reg-cm-arr">→</td><td><b>${esc(g.name)}</b><br><span class="reg-cm-note">${esc(g.joins ? t('main.regStripJoins', { name: g.name }) : (g.from.length > 1 ? t('main.regStripGroupN', { n: num(g.from.length) }) : t('main.regStripGroupOne')))}</span></td></tr>`).join('')
                + (k.skipped || []).map((x) => `<tr><td><span class="reg-cm-from">${esc(x)}</span></td><td class="reg-cm-arr">✕</td><td><span class="reg-cm-note">${esc(t('main.regStripSkipRow'))}</span></td></tr>`).join('');
            const anNames = (k.analyses || []).slice(0, 4).join(', ') + ((k.analyses || []).length > 4 ? ' …' : '');
            inner = `<div class="reg-cm-res is-ok"><b>${esc(pl('main.regStripOkTitle', k.count, { n: num(k.count), m: num(k.resulting) }))}</b><ul>${opts}<li>${esc(t('main.regStripNoData'))}</li></ul></div>`
                + `<table class="reg-cm-ex"><thead><tr><th>${esc(t('main.regStripColBefore'))}</th><th></th><th>${esc(t('main.regStripColAfter'))}</th></tr></thead><tbody>${rows}</tbody></table>`
                + ((k.analyses || []).length ? `<div class="reg-cm-res is-warn"><b>${esc(pl('main.regStripAnalyses', k.analyses.length, { n: num(k.analyses.length), names: anNames }))}</b><span>${esc(t('main.regStripAnalysesNote'))}</span></div>` : '')
                + ((k.skipped || []).length ? `<div class="reg-cm-res is-bad"><b>${esc(pl('main.regStripSkipped', k.skipped.length, { n: num(k.skipped.length) }))}</b><span>${esc(t('main.regStripSkippedNote'))}</span></div>` : '')
                + `<div class="reg-cm-rev-act"><button type="button" class="btn" data-cm="strip-go" data-help-key="regInfo_stripGo">${esc(pl('main.regStripGo', k.count, { n: num(k.count) }))}</button>${cancel}<span class="reg-cm-note">${esc(t('main.regStripTakes'))}</span></div>`;
        }
        return `<div class="reg-cm-rev" id="reg-cm-strip" role="region" aria-label="${esc(t('main.regStripRegion'))}" data-help-key="regColumnasFecha"><h4>${esc(t('main.regStripTitle'))}</h4>${inner}</div>`;
    };
    const rowHtml = (c) => rowOnly(c) + (s.role && s.role.id === c.id ? rolePanel(c) : '');
    const rowOnly = (c) => {
        const e = eff(c);
        const canEdit = !!s.data.canEdit;
        const nameCell = c.editName && canEdit
            ? `<div class="reg-cm-nm"><input type="text" class="reg-cm-in" data-cm="name" data-id="${esc(c.id)}" data-help-key="regColumnasNombre" maxlength="60" value="${esc(e.name)}" aria-label="${esc(t('main.regColName'))}">${c.nameNoDate && e.name.trim() !== c.nameNoDate ? `<button type="button" class="reg-cm-chip" data-cm="strip" data-id="${esc(c.id)}" data-help-key="regInfo_colStrip">${esc(t('main.regColStrip'))}</button>` : ''}</div>`
            : `<div class="reg-cm-nmf"><span class="reg-tb-ro"><span>${esc(c.name)}</span></span>${c.editName ? '' : `<span class="reg-cm-lock" data-help-key="regColumnasFijo"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.regColFixed'))}</span>`}</div>`;
        const roleLabel = `${esc(t(`main.flexRoleS_${c.role}`))}${c.role === 'value' && c.agg ? ` · ${esc(t(`main.flexAgg_${c.agg}`))}` : ''}`;
        // «Llave o dato» (Daniel, 2026-11-28): el papel de una llave o un dato ya es un botón que abre la REVISIÓN del cambio (no cambia nada hasta confirmar); el de una columna de valor se define al cargar
        const how = canEdit && c.id.startsWith('c:') && (c.role === 'key' || c.role === 'data')
            ? `<button type="button" class="reg-cm-role reg-cm-role-${c.role}" data-cm="role" data-id="${esc(c.id)}" aria-expanded="${s.role && s.role.id === c.id ? 'true' : 'false'}" title="${esc(t('main.regRoleBtnTitle'))}" data-help-key="regColumnasPapel">${roleLabel} ▾</button>`
            : `<span class="reg-tb-role">${roleLabel}</span>`;
        const inn = esc(c.loads === 1 ? t('main.regColLoad1') : t('main.regColLoads', { n: num(c.loads) }));
        const clsCell = `<div class="reg-cm-cl"><input type="text" class="reg-cm-in" data-cm="cls" data-id="${esc(c.id)}" data-help-key="regColumnasClasificacion" list="cm-cls-list" maxlength="40" value="${esc(e.cls)}" placeholder="${esc(t('main.flexClsNone'))}" aria-label="${esc(t('main.regColClass'))}"${canEdit ? '' : ' disabled'}><div class="reg-fx-dots" data-dots="${esc(c.id)}">${dotsHtml(c)}</div></div>`;
        return `<div class="reg-cm-row${isDirty(c) ? ' reg-cm-dirty' : ''}" data-row="${esc(c.id)}"><div class="reg-cm-c-nm">${nameCell}</div><div>${how}</div><div class="reg-cm-in-n">${inn}</div><div>${clsCell}</div><div class="reg-cm-state" data-state="${esc(c.id)}">${isDirty(c) ? esc(t('main.regColChanged')) : ''}</div></div>`;
    };
    const classList = () => {
        const names = new Map();
        ((s.data && s.data.classes) || []).forEach((x) => names.set(foldCls(x.name), x.name));
        s.draft.forEach((d) => { const f = foldCls(d.cls); if (f && !names.has(f)) names.set(f, d.cls.trim()); });
        return `<datalist id="cm-cls-list">${[...names.values()].map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>`;
    };
    const dirtyCount = () => (s.data ? s.data.columns.filter(isDirty).length : 0);
    const saveLabel = () => { const n = dirtyCount(); return n === 0 ? t('main.regColsSave') : (n === 1 ? t('main.regColsSave1') : t('main.regColsSaveN', { n: num(n) })); };
    // lo que cambia al escribir o elegir sin volver a dibujar la lista (así no se pierde el cursor): la marca «cambió» de cada fila, los puntos de color y el botón Guardar
    const refreshState = () => {
        if (!s.data) return;
        s.data.columns.forEach((c) => {
            const row = overlay.querySelector(`[data-row="${CSS.escape(c.id)}"]`);
            if (!row) return;
            row.classList.toggle('reg-cm-dirty', isDirty(c));
            const st2 = row.querySelector('[data-state]');
            if (st2) st2.textContent = isDirty(c) ? t('main.regColChanged') : '';
            const dots = row.querySelector('[data-dots]');
            if (dots) dots.innerHTML = dotsHtml(c);
        });
        const save = overlay.querySelector('[data-cm="save"]');
        if (save) { save.textContent = saveLabel(); save.disabled = s.busy || dirtyCount() === 0; }
        const discard = overlay.querySelector('[data-cm="discard"]');
        if (discard) discard.disabled = s.busy || dirtyCount() === 0;
    };
    const meta = () => (s.data.loads === 1 ? t('main.regColsMeta1', { rows: num(s.data.rows) }) : t('main.regColsMeta', { loads: num(s.data.loads), rows: num(s.data.rows) }));
    const paint = () => {
        const prevPanel = overlay.querySelector('.reg-cm'); const prevWrap = overlay.querySelector('.reg-cm-wrap');
        const keepPanel = prevPanel ? prevPanel.scrollTop : 0; const keepWrap = prevWrap ? prevWrap.scrollTop : 0; // al volver a dibujar (revisar un cambio de papel, guardar) la lista no salta al principio
        const body = !s.data
            ? `<p>${esc(t('main.regColsLoading'))}</p>`
            : (!s.data.columns.length
                ? `<p>${esc(t('main.regColsEmpty'))}</p>`
                : `${stripTop()}<div class="reg-cm-wrap" data-help-key="regColumnasVentana"><div class="reg-cm-head"><div data-help-key="regColumnasNombre">${esc(t('main.regColName'))}</div><div>${esc(t('main.regColHow'))}</div><div>${esc(t('main.regColIn'))}</div><div data-help-key="regColumnasClasificacion">${esc(t('main.regColClass'))}</div><div></div></div>${s.data.columns.map(rowHtml).join('')}</div>${classList()}`);
        overlay.innerHTML = `<div class="modal-panel exp-panel wp-modal wp-imp wp-imp-wide reg-cm" role="dialog" aria-modal="true" aria-labelledby="reg-cm-title" data-help-key="regColumnasVentana"><h3 id="reg-cm-title">${esc(t('main.regColsTitle', { name: regName(reg) }))}${s.data ? ` <small>${esc(meta())}</small>` : ''}</h3>${s.saved ? `<p class="reg-cm-flash" role="status">${esc(s.saved)}</p>` : ''}<p class="admin-error" role="alert"${s.error ? '' : ' hidden'}>${esc(s.error)}</p>${body}<div class="admin-form-actions">${s.data && s.data.canEdit && s.data.columns.length ? `<button type="button" class="btn" data-cm="save" data-help-key="regInfo_colsSave">${esc(saveLabel())}</button><button type="button" class="btn btn-secondary" data-cm="discard" data-help-key="regInfo_colsDiscard">${esc(t('main.regColsDiscard'))}</button>` : ''}<button type="button" class="btn btn-secondary" data-cm="close">${esc(t('main.regColsClose'))}</button></div></div>`;
        const nextPanel = overlay.querySelector('.reg-cm'); const nextWrap = overlay.querySelector('.reg-cm-wrap');
        if (nextPanel) nextPanel.scrollTop = keepPanel;
        if (nextWrap) nextWrap.scrollTop = keepWrap;
        refreshState();
        const review = overlay.querySelector('#reg-cm-rev');
        if (review && s.role && s.role.step !== 'check' && review.scrollIntoView) review.scrollIntoView({ block: 'nearest' });
        const stripBox = overlay.querySelector('#reg-cm-strip');
        if (stripBox && s.strip && s.strip.step !== 'check' && stripBox.scrollIntoView) stripBox.scrollIntoView({ block: 'nearest' });
    };
    // ---- «Llave o dato»: revisar y, si todo está bien y la persona confirma, cambiar el papel de una columna ----
    const roleError = (e) => { const code = e && e.body && e.body.code; return ['FLEX_LAST_KEY', 'FLEX_ROLE_LOCKED', 'FLEX_ROLE_SAME', 'FLEX_KEY_CLASH', 'REG_BUSY', 'BAD_COLUMN'].includes(code) ? t(`main.regRoleErr_${code}`) : t('admin.saveError'); };
    const startRole = async (c) => {
        if (s.role && s.role.id === c.id) { s.role = null; paint(); return; } // un segundo toque cierra la revisión
        s.error = ''; s.saved = '';
        const mine = { id: c.id, to: c.role === 'key' ? 'data' : 'key', step: 'check', chk: null, err: '' };
        s.role = mine; paint();
        try { mine.chk = await sendRegistry('POST', `${url}/role`, { id: mine.id, to: mine.to }); mine.step = 'result'; } catch (e) { mine.step = 'error'; mine.err = roleError(e); }
        if (s.role === mine) paint();
    };
    const applyRole = async (acceptEmpty) => {
        const mine = s.role;
        if (!mine || mine.step !== 'result') return;
        mine.step = 'work'; s.busy = true; paint();
        try {
            const res = await sendRegistry('POST', `${url}/role`, { id: mine.id, to: mine.to, apply: true, acceptEmpty: !!acceptEmpty });
            s.changed = true; s.role = null;
            s.saved = pl('main.regRoleDone', res.changing, { n: num(res.changing), name: res.column.name, role: roleName(res.column.to) });
            const fresh = await fetch(`${url}?lang=${lang()}`, { credentials: 'include' });
            if (fresh.ok) s.data = await fresh.json();
        } catch (e) {
            if (e.body && e.body.rows !== undefined) { mine.chk = e.body; mine.step = 'result'; } // la revisión de ahora ya no dice lo mismo (algo cambió): se muestra de nuevo
            else { mine.step = 'error'; mine.err = roleError(e); }
        }
        s.busy = false; paint();
    };
    const downloadClashes = async (btn) => {
        const mine = s.role;
        if (!mine) return;
        btn.disabled = true;
        try {
            const res = await fetch(`${url}/role/clashes?lang=${lang()}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: mine.id, to: mine.to }) });
            if (!res.ok) throw new Error('failed');
            const blob = await res.blob();
            const a = document.createElement('a');
            const col = s.data.columns.find((x) => x.id === mine.id);
            a.href = URL.createObjectURL(blob); a.download = `${t('main.regRoleXlFile')}-${col ? col.name : 'columna'}.xlsx`.replace(/[\\/:*?"<>|]+/g, ' ');
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        } catch (e) { s.error = t('admin.saveError'); paint(); }
        btn.disabled = false;
    };
    // ---- «Quitar la fecha de los nombres»: revisar (no escribe nada) y, si la persona confirma, cambiar el nombre de todas de una vez ----
    const stripError = (e) => { const code = e && e.body && e.body.code; return ['FLEX_NO_DATES', 'REG_BUSY', 'BAD_COLUMN'].includes(code) ? t(`main.regStripErr_${code}`) : (code === 'FLEX_DUP_NAME' ? t('main.regStripErr_FLEX_DUP_NAME', { name: (e.body && e.body.detail) || '' }) : t('admin.saveError')); };
    const startStrip = async () => {
        s.error = ''; s.saved = '';
        const mine = { step: 'check', chk: null, err: '' };
        s.strip = mine; paint();
        try { mine.chk = await sendRegistry('POST', `${url}/strip-dates`, {}); mine.step = 'result'; } catch (e) { mine.step = 'error'; mine.err = stripError(e); }
        if (s.strip === mine) paint();
    };
    const applyStrip = async () => {
        const mine = s.strip;
        if (!mine || mine.step !== 'result') return;
        mine.step = 'work'; s.busy = true; paint();
        try {
            const res = await sendRegistry('POST', `${url}/strip-dates`, { apply: true });
            s.changed = true; s.strip = null;
            s.saved = pl('main.regStripDone', res.count, { n: num(res.count), m: num(res.resulting) });
            const fresh = await fetch(`${url}?lang=${lang()}`, { credentials: 'include' });
            if (fresh.ok) s.data = await fresh.json();
            [...s.draft.keys()].forEach((id) => { if (!s.data.columns.some((c) => c.id === id)) s.draft.delete(id); }); // lo escrito sobre una columna que ya se juntó con otra se descarta
        } catch (e) { mine.step = 'error'; mine.err = stripError(e); }
        s.busy = false; paint();
    };
    const save = async () => {
        const changes = [];
        for (const c of s.data.columns) {
            if (!isDirty(c)) continue;
            const e = eff(c);
            const name = e.name.trim();
            if (c.editName && !name) { s.error = t('main.regColsErr_FLEX_NO_NAME'); s.saved = ''; paint(); return; }
            const cls = e.cls.trim();
            const change = { id: c.id, cls, color: cls ? colorOfClass(cls) : null };
            if (c.editName && name !== c.name) change.name = name;
            changes.push(change);
        }
        if (!changes.length) return;
        s.busy = true; s.error = ''; s.saved = ''; refreshState();
        try {
            const res = await sendRegistry('PUT', url, { changes });
            s.data = res; s.draft.clear(); s.clsColor = {}; s.changed = true;
            s.saved = res.changed === 1 ? t('main.regColsSaved1') : t('main.regColsSaved', { n: num(res.changed) });
        } catch (e) {
            const code = e.body && e.body.code;
            s.error = ['FLEX_DUP_NAME', 'FLEX_NO_NAME', 'FLEX_NAME_LOCKED', 'REG_BUSY'].includes(code) ? t(`main.regColsErr_${code}`) : t('admin.saveError');
        }
        s.busy = false; paint();
    };
    overlay.addEventListener('input', (event) => {
        const el = event.target.closest('[data-cm]');
        if (!el || !s.data) return;
        const id = el.dataset.id;
        const c = s.data.columns.find((x) => x.id === id);
        if (!c) return;
        const cur = eff(c);
        if (el.dataset.cm === 'name') s.draft.set(id, { name: el.value, cls: cur.cls });
        else if (el.dataset.cm === 'cls') s.draft.set(id, { name: cur.name, cls: el.value });
        else return;
        s.error = ''; s.saved = '';
        refreshState();
    });
    // al terminar de escribir una clasificación nueva se le guarda su color (así no cambia sola al seguir escribiendo otras)
    overlay.addEventListener('change', (event) => {
        const el = event.target.closest('[data-cm="cls"]');
        if (!el || !s.data) return;
        const f = foldCls(el.value);
        if (f && s.clsColor[f] === undefined) s.clsColor[f] = colorOfClass(el.value);
        refreshState();
    });
    overlay.addEventListener('click', (event) => {
        const el = event.target.closest('[data-cm]');
        if (!el) return;
        const op = el.dataset.cm;
        if (op === 'close') { if (!s.busy) close(); return; }
        if (s.busy || !s.data) return;
        if (op === 'save') { save(); return; }
        if (op === 'discard') { s.draft.clear(); s.clsColor = {}; s.error = ''; paint(); return; }
        if (op === 'strip-open') { startStrip(); return; }
        if (op === 'strip-cancel') { s.strip = null; paint(); return; }
        if (op === 'strip-go') { applyStrip(); return; }
        if (op === 'role-cancel') { s.role = null; paint(); return; }
        if (op === 'role-go') { applyRole(false); return; }
        if (op === 'role-go-anyway') { applyRole(true); return; }
        if (op === 'role-xl') { downloadClashes(el); return; }
        const c = s.data.columns.find((x) => x.id === el.dataset.id);
        if (!c) return;
        if (op === 'role') { startRole(c); return; }
        if (op === 'strip') { const cur = eff(c); s.draft.set(c.id, { name: c.nameNoDate, cls: cur.cls }); s.error = ''; s.saved = ''; const row = overlay.querySelector(`[data-row="${CSS.escape(c.id)}"]`); if (row) row.outerHTML = rowOnly(c); refreshState(); return; }
        if (op === 'color') { const cls = eff(c).cls.trim(); if (cls) { s.clsColor[foldCls(cls)] = Number(el.dataset.k); s.saved = ''; refreshState(); } }
    });
    paint();
    fetch(`${url}?lang=${lang()}`, { credentials: 'include' }).then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed')))).then((data) => { s.data = data; paint(); }).catch(() => { s.error = t('admin.saveError'); paint(); });
}
function openFlexLoadModal() {
    const reg = currentRegistry();
    if (!reg) return;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    document.body.appendChild(overlay);
    const now = new Date();
    const p2 = (n) => String(n).padStart(2, '0');
    const todayText = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
    const s = { step: 'start', file: null, buffer: null, info: null, sheet: null, mode: 'asis', cols: [], day: todayText, time: `${p2(now.getHours())}:${p2(now.getMinutes())}`, preview: null, result: null, busy: false, error: '', inputMode: 'file', pasteText: '', classColors: {}, view: 'all', open: {} };
    // las clasificaciones que ya tiene el registro (con su color): al escribir una igual se toma el mismo color
    const foldCls = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    ((st.data && st.data.classes) || []).forEach((x) => { s.classColors[foldCls(x.name)] = x.color; });
    const close = () => { if (window.AnClassPicker) window.AnClassPicker.clearContext(pickerCtx); overlay.remove(); document.removeEventListener('keydown', onKey); if (s.result) location.reload(); }; // con una carga guardada, la tabla se arma de nuevo (un registro libre puede traer columnas nuevas y uno vacío no tenía ninguna)
    const onKey = (event) => { if (event.key === 'Escape' && !s.busy) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay && !s.busy) close(); });
    const errBox = () => `<p class="admin-error" id="reg-i-error" role="alert"${s.error ? '' : ' hidden'}>${esc(s.error)}</p>`;
    const nextClassColor = () => { const used = new Set(Object.values(s.classColors)); for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i; return Object.keys(s.classColors).length % CLASS_COLORS.length; };
    const ensureClassColor = (c) => { const f = foldCls(c.cls); if (f && s.classColors[f] === undefined) s.classColors[f] = nextClassColor(); };
    // El selector de clasificación (AnClassPicker.js): las del registro (con su color) más las que traen las columnas de esta carga; cuántas columnas la usan; el color que se elige al CREAR una nueva se reserva en s.classColors.
    const pickerCtx = {
        t, esc, CLASS_COLORS,
        classStats: () => {
            // cuántas columnas la usan = nombres de columna distintos (la tabla trae una por carga: «Exist» en tres cargas es UNA columna del registro)
            const m = new Map();
            const add = (cls, colName) => { const f = foldCls(cls); if (!f) return; if (!m.has(f)) m.set(f, { name: String(cls).trim(), names: new Set(), color: null }); if (colName !== undefined) m.get(f).names.add(foldCls(colName)); };
            ((st.data && st.data.classes) || []).forEach((x) => add(x.name));
            ((st.data && st.data.columns) || []).forEach((c) => add(c.cls, c.name || c.label || c.key));
            (s.cols || []).forEach((c) => { if (s.mode === 'asis' || c.st === 'new') add(c.cls, c.name || String(c.i)); });
            return [...m.entries()].map(([f, g]) => ({ name: g.name, n: g.names.size, color: CLASS_COLORS[s.classColors[f]] || null }));
        },
        nextClassColor,
        reserveClassColor: (name, idx) => { if (Number.isInteger(idx)) s.classColors[foldCls(name)] = idx; },
    };
    if (window.AnClassPicker) window.AnClassPicker.setContext(pickerCtx, overlay);
    const classList = () => {
        const names = new Map();
        ((st.data && st.data.classes) || []).forEach((x) => names.set(foldCls(x.name), x.name));
        s.cols.forEach((c) => { if (c.cls && !names.has(foldCls(c.cls))) names.set(foldCls(c.cls), c.cls); });
        return `<datalist id="fx-cls-list">${[...names.values()].map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>`;
    };
    const startHtml = () => `<h3 id="reg-i-title">${esc(t('main.flexImpTitle', { name: regName(reg) }))}</h3> ${st.canExcel && st.data && (st.data.columns || []).some((c) => c.kind !== 'carga') ? `<p class="reg-cm-link"><button type="button" class="reg-cd-link-btn" data-reg-i="open-columns" data-help-key="regColumnas">${esc(t('main.regColsLink'))}</button></p>` : ''}
        <div class="tpl-seg" role="group"><button type="button" data-reg-i="mode-file" aria-pressed="${s.inputMode === 'file'}" data-help-key="tplUpload"${s.busy ? ' disabled' : ''}>${esc(t('main.tplModeFile'))}</button><button type="button" data-reg-i="mode-paste" aria-pressed="${s.inputMode === 'paste'}" data-help-key="tplPaste"${s.busy ? ' disabled' : ''}>${esc(t('main.tplModePaste'))}</button></div>
        ${s.inputMode === 'paste' ? `<div class="reg-paste"><textarea id="reg-i-paste" data-help-key="regInfo_pasteBox" spellcheck="false" placeholder="${esc(t('main.tplPastePlaceholder'))}"${s.busy ? ' disabled' : ''}>${esc(s.pasteText)}</textarea><button type="button" class="btn btn-secondary" data-reg-i="paste-go" data-help-key="regInfo_pasteGo"${s.busy ? ' disabled' : ''}>${esc(s.busy ? t('main.regReading') : t('main.tplPasteGo'))}</button></div>` : `<label class="wp-imp-drop" id="reg-i-drop" for="reg-i-file" data-help-key="regDrop"><b>${esc(s.busy ? t('main.regReading') : t('main.regDrop'))}</b><span>${esc(t('main.regDropOr'))}</span></label>
        <input type="file" id="reg-i-file" class="wp-imp-file" data-help-key="regDrop" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"${s.busy ? ' disabled' : ''}>`}
        ${errBox()}<div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-reg-i="cancel"${s.busy ? ' disabled' : ''}>${esc(t('main.regCancel'))}</button></div>`;
    // ---- la ventana de columnas (desde 2026-11-26): una fila por columna del Excel con UNA decisión (ya existe / nueva adicional / no se carga); ver la tabla más abajo (tableHtml) ----
    const foldName = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const exMap = () => new Map(((s.info && s.info.existing) || []).map((e) => [e.name, e]));
    const hasExisting = () => !!(s.info && s.info.existing && s.info.existing.length);
    const colOf = (i) => s.cols.find((c) => String(c.i) === String(i));
    // Una columna que era Llave en las cargas anteriores y en esta ya no lo es (se pone «No se carga» o pasa a Dato o Valor): renglones distintos pueden juntarse en uno (Daniel, 2026-11-27). Solo se avisa.
    const wasKey = (c) => { if (c.wasKey) return true; const e = c.link ? exMap().get(c.link) : null; return !!(e && e.role === 'key'); };
    const keyLost = (c) => s.mode === 'roles' && wasKey(c) && (c.st === 'skip' || (c.st === 'new' && c.role !== 'key'));
    // ¿esta columna que «ya existe» actualiza la que hay? (undefined = no aplica: la llave no se actualiza)
    const updOf = (c, e) => (e.role === 'value' ? (e.stampName ? c.upd !== false : true) : (e.role === 'data' ? true : undefined));
    // lo que de verdad se manda de una columna: lo ya definido si «ya existe», lo que se escribió si es nueva
    const effective = (c) => {
        if (s.mode === 'asis') return { name: c.name, role: 'data', agg: 'sum', stampName: true, cls: c.cls || '', color: c.cls ? s.classColors[foldCls(c.cls)] : null };
        if (c.st === 'skip') return { name: c.text, role: 'skip', agg: 'sum', stampName: true, cls: '', color: null };
        if (c.st === 'exist') {
            const e = exMap().get(c.link);
            // upd (Daniel, 2026-12-09): una columna de Valor con día y hora que ya existe puede ACTUALIZAR la que hay (omisión) o AGREGAR una nueva con día y hora (upd falso); una de Valor de nombre fijo o de Dato siempre actualiza lo que cambió
            if (e) return { name: e.name, role: e.role, agg: e.agg, stampName: e.stampName, cls: e.cls || '', color: Number.isInteger(e.color) ? e.color : null, upd: updOf(c, e) };
        }
        return { name: c.name, role: c.role, agg: c.agg, stampName: c.stampName, cls: c.cls || '', color: c.cls ? s.classColors[foldCls(c.cls)] : null };
    };
    const classBox = (c) => {
        const color = c.cls ? s.classColors[foldCls(c.cls)] : undefined;
        const dots = c.cls ? CLASS_COLORS.map((hex, i) => `<button type="button" class="reg-fx-dot" data-fx-color="${i}" data-fx-for="${c.i}" data-help-key="regInfo_fxDot" style="background:${hex}" aria-pressed="${color === i ? 'true' : 'false'}" aria-label="${esc(t(`main.flexColor_${i}`))}"></button>`).join('') : '';
        return `<div class="reg-fx-clsbox"><input type="text" class="reg-fx-cls" list="fx-cls-list" data-fx-cls="${c.i}" data-help-key="regInfo_fxCls" maxlength="40" value="${esc(c.cls || '')}" placeholder="${esc(t('main.flexClsNone'))}" aria-label="${esc(t('main.flexColClass'))}">${c.cls ? `<button type="button" class="reg-fx-down" data-fx-down="${c.i}" data-help-key="regInfo_fxDown" title="${esc(t('main.flexClsDown'))}" aria-label="${esc(t('main.flexClsDown'))}"><i class="bx bx-down-arrow-alt" aria-hidden="true"></i></button>` : ''}</div><div class="reg-fx-dots">${dots}</div>`;
    };
    // ---- la tabla de columnas (Daniel, 2026-11-26, «La opción A, hazlo!»): UNA TABLA con una fila por columna del Excel, en el orden del archivo y todo a la vista (antes eran tarjetas en grupos cerrados que había que abrir uno por uno) ----
    // Cada fila lleva UNA decisión (ya existe / nueva adicional / no se carga) y, a su lado, el resultado: a cuál columna se une, o los campos de una columna nueva (cómo se carga, cómo se junta, nombre y clasificación). En «tal cual» no hay decisión: solo nombre y clasificación.
    const rowHtml = (c) => {
        const roles = s.mode === 'roles';
        const ex = exMap();
        const segBtn = (st, key) => `<button type="button" data-fx-st="${st}" data-fx-for="${c.i}" data-help-key="regInfo_fxSt_${st}" aria-pressed="${c.st === st ? 'true' : 'false'}">${esc(t(key))}</button>`;
        const pending = roles && c.st === 'new' && c.sugState === 'pending';
        const isNewCol = roles && c.isNew && c.st === 'new';
        const nameInput = `<input type="text" class="reg-fx-name" data-fx-name="${c.i}" data-help-key="regInfo_fxName" maxlength="60" value="${esc(c.name)}" placeholder="${esc(t('main.flexNamePh'))}" aria-label="${esc(t('main.flexColName'))}">`;
        const classEdit = `<span class="reg-tb-clsw">${classBox(c)}</span>`;
        const lost = roles && keyLost(c);
        const cls = ['reg-tb-row', roles ? `reg-tb-${c.st}` : 'reg-tb-asis', isNewCol ? 'reg-tb-newcol' : '', pending ? 'reg-tb-pending' : '', lost ? 'reg-tb-keylost' : ''].filter(Boolean).join(' ');
        const pick = `<div class="reg-tb-pick"><label class="reg-cd-pick"><input type="checkbox" data-fx-pick="${c.i}" data-help-key="regInfo_fxPick"${c.sel ? ' checked' : ''} aria-label="${esc(t('main.flexPick', { name: c.text }))}"></label></div>`;
        const colCell = `<div class="reg-tb-col"><b>${esc(c.text)}</b>${isNewCol ? `<span class="reg-fx-new">${esc(t('main.flexNewCol'))}</span>` : ''}<small>${c.example === undefined || c.example === null || c.example === '' ? '' : esc(c.example)}</small></div>`;
        if (!roles) return `<div class="${cls}">${pick}${colCell}<div class="reg-tb-name">${nameInput}</div><div class="reg-tb-cls">${classEdit}</div></div>`;
        const choice = `<div class="reg-tb-st"><span class="reg-seg reg-tb-seg" role="group" aria-label="${esc(c.text)}">${hasExisting() ? segBtn('exist', 'main.flexStExist') : ''}${segBtn('new', 'main.flexStNew')}${segBtn('skip', 'main.flexStSkip')}</span></div>`;
        // Las cuatro celdas de la derecha (Daniel, 2026-11-26, «La opción 1, hazlo!»): cómo se carga, nombre (o a cuál se une) y clasificación, SIEMPRE a la vista:
        // «ya existe» los muestra solo para leer con lo ya definido; «nueva adicional» los escribe ahí mismo; «no se carga» lleva un guion.
        let how; let nm; let cl;
        if (c.st === 'exist') {
            const opts = [...ex.values()].map((e) => `<option value="${esc(e.name)}"${e.name === c.link ? ' selected' : ''}>${esc(e.name)}</option>`).join('');
            const cur = ex.get(c.link);
            // Una columna de Valor con día y hora que ya existe: «Actualizar la que ya existe» (omisión) o «Agregar una nueva con día y hora (foto del día)». Las demás (Valor de nombre fijo, Dato) siempre actualizan lo que cambió; la Llave no se toca (Daniel, 2026-12-09).
            const roleSpan = cur ? `<span class="reg-tb-role" title="${esc(t(`main.flexRole_${cur.role}`))}">${esc(t(`main.flexRoleS_${cur.role}`))}${cur.role === 'value' && cur.agg ? ` · ${esc(t(`main.flexAgg_${cur.agg}`))}` : ''}</span>` : '';
            const updSeg = cur && cur.role === 'value' && cur.stampName
                ? `<span class="reg-seg reg-fx-upd" role="group" aria-label="${esc(t('main.flexUpdTitle'))}">${[['1', 'yes'], ['0', 'no']].map(([v, k]) => `<button type="button" data-fx-upd="${v}" data-fx-for="${c.i}" data-help-key="regInfo_fxUpd_${k}" title="${esc(t(`main.flexUpd_${k}_tip`))}" aria-pressed="${(c.upd !== false) === (v === '1') ? 'true' : 'false'}">${esc(t(`main.flexUpd_${k}`))}</button>`).join('')}</span>`
                : (cur && (cur.role === 'value' || cur.role === 'data') ? `<small class="reg-fx-updnote" data-help-key="regInfo_fxUpdNote">${esc(t('main.flexUpdNote'))}</small>` : '');
            how = cur ? `<div class="reg-tb-stack">${roleSpan}${updSeg}</div>` : '<span class="reg-fx-dash">—</span>';
            nm = `<select data-fx-link="${c.i}" data-help-key="regInfo_fxLink" aria-label="${esc(t('main.flexLinkTo'))}">${c.link ? '' : `<option value="" selected>${esc(t('main.flexLinkPick'))}</option>`}${opts}<option value="__new">${esc(t('main.flexWriteName'))}</option></select>`;
            const dot = cur && Number.isInteger(cur.color) ? CLASS_COLORS[cur.color] : '';
            cl = cur && cur.cls ? `<span class="reg-tb-ro">${dot ? `<i class="reg-tb-dot" style="background:${dot}"></i>` : ''}<span>${esc(cur.cls)}</span></span>` : `<span class="reg-tb-ro reg-tb-ro-none">${esc(t('main.flexClsNone'))}</span>`;
        } else if (c.st === 'new') {
            const roleSeg = `<span class="reg-seg" role="group">${['key', 'data', 'value'].map((r) => `<button type="button" data-fx-rolebtn="${r}" data-fx-for="${c.i}" data-help-key="regInfo_fxRole_${r}" title="${esc(t(`main.flexRole_${r}`))}" aria-pressed="${c.role === r ? 'true' : 'false'}">${esc(t(`main.flexRoleS_${r}`))}</button>`).join('')}</span>`;
            const aggSeg = `<span class="reg-seg" role="group" title="${esc(t('main.flexColJoin'))}">${['sum', 'one'].map((a) => `<button type="button" data-fx-aggbtn="${a}" data-fx-for="${c.i}" data-help-key="regInfo_fxAgg_${a}" aria-pressed="${c.agg === a ? 'true' : 'false'}">${esc(t(`main.flexAgg_${a}`))}</button>`).join('')}</span><label class="reg-fx-stamp"><input type="checkbox" data-fx-stamp="${c.i}" data-help-key="regInfo_fxStamp"${c.stampName ? ' checked' : ''}> <span>${esc(t('main.flexStampName'))}</span></label>`;
            how = `<div class="reg-tb-stack">${roleSeg}${c.role === 'value' ? aggSeg : ''}</div>`;
            nm = nameInput;
            cl = classEdit;
        } else how = nm = cl = '<span class="reg-fx-dash">—</span>';
        const sug = pending ? `<div class="reg-cd-sug"><span>${esc(t('main.flexSugAsk', { name: c.sug }))}</span><button type="button" class="btn btn-secondary" data-fx-sug="yes" data-help-key="regInfo_fxSugYes" data-fx-for="${c.i}">${esc(t('main.flexSugYes'))}</button><button type="button" class="btn btn-secondary" data-fx-sug="no" data-help-key="regInfo_fxSugNo" data-fx-for="${c.i}">${esc(t('main.flexSugNo'))}</button></div>` : '';
        const keyWarn = lost ? `<div class="reg-fx-keywarn" role="note">${esc(t('main.flexKeyLostRow'))}</div>` : '';
        return `<div class="${cls}">${pick}${colCell}${choice}<div class="reg-tb-how">${how}</div><div class="reg-tb-nm">${nm}</div><div class="reg-tb-cl">${cl}</div>${sug}${keyWarn}</div>`;
    };
    const inView = (c) => s.view === 'all' || (s.mode === 'roles' && ((s.view === 'new' && c.st === 'new') || (s.view === 'skip' && c.st === 'skip')));
    const tableHtml = () => {
        const roles = s.mode === 'roles';
        const list = s.cols.filter(inView);
        const head = roles ? ['', t('main.flexTbCol'), t('main.flexTbDo'), t('main.flexTbHow'), t('main.flexTbName'), t('main.flexColClass')] : ['', t('main.flexTbCol'), t('main.flexColName'), t('main.flexColClass')];
        return `<div class="reg-tb reg-tb-m-${roles ? 'roles' : 'asis'}"><div class="reg-tb-head">${head.map((h) => `<span>${esc(h)}</span>`).join('')}</div>${list.map(rowHtml).join('') || `<p class="admin-hint reg-tb-empty">${esc(t('main.emptyStateText'))}</p>`}</div>`;
    };
    const mapHtml = () => {
        const info = s.info;
        const roles = s.mode === 'roles';
        const count = (st) => s.cols.filter((c) => c.st === st).length;
        const pend = s.cols.filter((c) => c.st === 'new' && c.sugState === 'pending').length;
        const pills = roles ? `<div class="reg-cd-sum" aria-live="polite">${hasExisting() ? `<span class="wp-imp-pv wp-imp-pv-ok">${esc(t('main.flexSumExist', { n: num(count('exist')) }))}</span>` : ''}<span class="wp-imp-pv wp-imp-pv-warn">${esc(t('main.flexSumNew', { n: num(count('new') - pend) }))}</span>${pend ? `<span class="wp-imp-pv wp-imp-pv-error">${esc(t('main.flexSumPending', { n: num(pend) }))}</span>` : ''}<span class="wp-imp-pv wp-imp-pv-keep">${esc(t('main.flexSumSkip', { n: num(count('skip')) }))}</span></div>` : '';
        const views = roles && hasExisting() ? `<div class="reg-cd-views" role="group">${[['all', 'main.flexViewAll'], ['new', 'main.flexViewNew'], ['skip', 'main.flexViewSkip']].map(([v, k]) => `<button type="button" data-fx-view="${v}" data-help-key="regInfo_fxView" aria-pressed="${s.view === v ? 'true' : 'false'}">${esc(t(k))}</button>`).join('')}</div>` : '';
        const nSel = s.cols.filter((c) => c.sel).length;
        const bulkBtn = (v, label) => `<button type="button" data-fx-bulk="${v}" data-help-key="${v === 'cls' ? 'regInfo_fxBulkApply' : 'regInfo_fxBulkSet'}">${esc(label)}</button>`;
        const bulk = `<div class="reg-cd-bulk"><span class="reg-cd-bulk-n">${esc(t('main.flexBulkCount', { n: num(nSel) }))}</span><button type="button" class="reg-cd-link-btn" data-fx-bulk="all" data-help-key="regInfo_fxBulkAll">${esc(t('main.flexBulkAll'))}</button><button type="button" class="reg-cd-link-btn" data-fx-bulk="none" data-help-key="regInfo_fxBulkNone">${esc(t('main.flexBulkNone'))}</button>${nSel ? `<span class="reg-seg" role="group" aria-label="${esc(t('main.flexBulkTitle'))}">${roles ? `${bulkBtn('new', t('main.flexStNew'))}${bulkBtn('skip', t('main.flexStSkip'))}${['key', 'data', 'value'].map((r) => bulkBtn(`role:${r}`, t(`main.flexRole_${r}`))).join('')}` : ''}</span><span class="reg-cd-bulk-cls"><input type="text" id="fx-bulk-cls" data-help-key="regInfo_fxBulkCls" list="fx-cls-list" maxlength="40" placeholder="${esc(t('main.flexClsNone'))}" aria-label="${esc(t('main.flexColClass'))}">${bulkBtn('cls', t('main.flexBulkApply'))}</span>` : ''}</div>`;
        const lostKeys = roles ? s.cols.filter(keyLost) : [];
        const keyBanner = lostKeys.length ? `<p class="reg-fx-keybanner" role="note"><b>${esc(t('main.flexKeyLostTitle'))}</b> ${esc(t('main.flexKeyLostText', { list: lostKeys.map((c) => `«${c.text}»`).join(', ') }))}</p>` : '';
        return `<h3 id="reg-i-title">${esc(t('main.flexImpTitle', { name: regName(reg) }))}</h3>
            <div class="reg-fx-modes" role="radiogroup" data-help-key="regFlexMode"><label class="reg-fx-mode${roles ? '' : ' reg-fx-mode-on'}" data-help-key="regFlexMode"><input type="radio" name="fx-mode" value="asis"${roles ? '' : ' checked'}> <span>${esc(t('main.flexModeAsis'))}</span></label><label class="reg-fx-mode${roles ? ' reg-fx-mode-on' : ''}" data-help-key="regFlexMode"><input type="radio" name="fx-mode" value="roles"${roles ? ' checked' : ''}> <span>${esc(t('main.flexModeRoles'))}</span></label></div>
            <p class="admin-hint">${esc(t('main.flexRead', { cols: info.headers.length, rows: num(info.rowsDeclared) }))}</p>
            ${info.sheets.length > 1 ? `<div class="reg-sheet"><label for="reg-i-sheet">${esc(t('main.regSheet'))}</label><select id="reg-i-sheet" data-help-key="regInfo_sheet">${info.sheets.map((sh) => `<option value="${esc(sh.name)}"${sh.name === s.sheet ? ' selected' : ''}>${esc(sh.name)}</option>`).join('')}</select></div>` : ''}
            ${pills}${views}${bulk}${keyBanner}
            <div class="wp-imp-table-wrap reg-cd-wrap" data-help-key="regFlexMap">${tableHtml()}</div>${classList()}
            <div class="reg-day" data-help-key="regFlexWhen"><label for="fx-day">${esc(t('main.flexWhen'))}</label><input type="date" id="fx-day" value="${esc(s.day)}" max="${esc(todayText)}"><input type="time" id="fx-time" value="${esc(s.time)}" aria-label="${esc(t('main.flexWhenTime'))}"></div>
            ${errBox()}<div class="admin-form-actions"><button type="button" class="btn" data-reg-i="review" data-help-key="regInfo_review"${s.busy ? ' disabled' : ''}>${esc(t('main.regReview'))}</button><button type="button" class="btn btn-secondary" data-reg-i="again" data-help-key="regInfo_again"${s.busy ? ' disabled' : ''}>${esc(t('main.regChooseAnother'))}</button><button type="button" class="btn btn-secondary" data-reg-i="cancel"${s.busy ? ' disabled' : ''}>${esc(t('main.regCancel'))}</button></div>`;
    };
    const pill = (cls, text) => `<span class="wp-imp-pv wp-imp-pv-${cls}">${esc(text)}</span>`;
    // Qué pasa con cada columna ANTES de cargar (Daniel, 2026-12-09): a cuáles se actualiza lo que cambió, cuáles agregan o llenan y cuántas celdas ya estaban igual
    const byColumnHtml = (sum) => {
        const list = sum.mode === 'roles' && Array.isArray(sum.byColumn) ? sum.byColumn.filter((c) => c.mode === 'into' || c.mode === 'update' || c.updated || c.added || c.same) : [];
        if (!list.length) return '';
        const rows = list.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(t(`main.flexByColMode_${c.mode}`))}</td><td class="wp-imp-num">${num(c.updated)}</td><td class="wp-imp-num">${num(c.added)}</td><td class="wp-imp-num">${num(c.same)}</td></tr>`).join('');
        return `<div class="reg-fx-bycol" data-help-key="regInfo_byColumn"><p class="admin-hint"><b>${esc(t('main.flexByColTitle'))}</b></p><div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.flexIssueCol'))}</th><th>${esc(t('main.flexByColDo'))}</th><th>${esc(t('main.flexByColUpd'))}</th><th>${esc(t('main.flexByColAdd'))}</th><th>${esc(t('main.flexByColSame'))}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    };
    // Los datos que cambian (antes → ahora), con la llave para encontrarlos; se muestran los primeros y se dice cuántos más hay
    const changesHtml = (sum, changes) => {
        if (!changes.length) return '';
        const keyNames = Array.isArray(sum.keyColumns) ? sum.keyColumns : [];
        const shown = changes.slice(0, CHANGES_SHOWN);
        const rows = shown.map((c) => { const k = (Array.isArray(c.key) ? c.key : []).map((v) => (v === '' ? '—' : v)); return `<tr><td class="wp-imp-num">${c.line}</td><td class="wp-imp-key" title="${esc(k.map((v, n) => `${keyNames[n] || ''}: ${v}`).join('\n'))}">${esc(k.join(' · '))}</td><td>${esc(c.column)}</td><td>${esc(c.before)}</td><td>${esc(c.after)}</td></tr>`; }).join('');
        const total = sum.changesTotal || changes.length;
        return `<div class="reg-fx-changes" data-help-key="regInfo_changes"><p class="admin-hint"><b>${esc(t('main.flexChangesTitle'))}</b></p><div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regIssueRow'))}</th><th>${esc(t('main.flexIssueKey'))}</th><th>${esc(t('main.flexIssueCol'))}</th><th>${esc(t('main.flexChangeBefore'))}</th><th>${esc(t('main.flexChangeAfter'))}</th></tr></thead><tbody>${rows}</tbody></table></div>${total > shown.length ? `<p class="admin-hint">${esc(t('main.flexChangesMore', { shown: shown.length, total: num(total) }))}</p>` : ''}</div>`;
    };
    const previewHtml = () => {
        const sum = s.preview.summary;
        const issues = s.preview.issues || [];
        const shown = issues.slice(0, ISSUES_SHOWN);
        const nothing = !sum.added;
        const roles = sum.mode === 'roles';
        const updatedCells = (sum.valuesUpdated || 0) + (sum.cellsUpdated || 0);
        const pills = [
            nothing ? pill('warn', t('main.regSumNothing')) : '',
            sum.newRows ? pill('ok', t('main.flexSumNewRows', { n: num(sum.newRows) })) : '',
            roles && sum.filledCells ? pill('ok', t('main.flexSumFilled', { cells: num(sum.filledCells), rows: num(sum.filledRows) })) : '',
            roles && sum.valuesAdded ? pill('ok', t('main.regSumAdded', { n: num(sum.valuesAdded) })) : '',
            roles && updatedCells ? pill('ok', t('main.flexSumUpdated', { n: num(updatedCells) })) : '',
            roles && sum.merged ? pill('keep', t('main.flexSumMerged', { n: num(sum.merged) })) : '',
            sum.untouched || sum.cellsSame ? pill('keep', t('main.regSumUntouched', { n: num((sum.untouched || 0) + (sum.cellsSame || 0)) })) : '',
            roles && sum.newColumns && sum.newColumns.length ? pill('warn', t('main.flexSumNewCols', { n: num(sum.newColumns.length), list: sum.newColumns.join(', ') })) : '',
            roles && sum.newColumns && !sum.newColumns.length && (sum.byColumn || []).some((c) => c.mode === 'into') ? pill('ok', t('main.flexSumNoNewCols')) : '',
            sum.different ? pill('warn', t('main.regSumDifferent', { n: num(sum.different) })) : '',
            sum.errors ? pill('error', t(sum.errors === 1 ? 'main.regSumErrorOne' : 'main.regSumError', { n: num(sum.errors) })) : '',
            sum.blank ? pill('keep', t('main.flexSumBlank', { n: num(sum.blank) })) : '',
        ].join('');
        // la llave de cada renglón con diferencia (Daniel, 2026-11-30): los valores de las columnas llave, juntos; al pasar el ratón, columna por columna
        const keyNames = roles && Array.isArray(sum.keyColumns) ? sum.keyColumns : [];
        const keyCell = (i) => { const k = Array.isArray(i.key) ? i.key : []; const shownKey = k.map((v) => (v === '' ? '—' : v)); return `<td class="wp-imp-key" title="${esc(shownKey.map((v, n) => `${keyNames[n] || ''}: ${v}`).join('\n'))}">${esc(shownKey.join(' · '))}</td>`; };
        const issueRows = shown.map((i) => `<tr class="wp-imp-row wp-imp-row-${i.kind === 'error' ? 'error' : 'warn'}"><td class="wp-imp-num">${i.line}</td>${keyNames.length ? keyCell(i) : ''}<td>${esc(i.column)}</td><td class="wp-imp-num">${i.file === undefined ? '' : esc(i.file)}</td><td class="wp-imp-num">${i.saved === undefined ? '' : esc(i.saved)}</td><td class="wp-imp-what">${(() => { const x = flexIssueTexts(i); return `<b>${esc(x.title)}</b><span>${esc(x.detail)}</span>`; })()}</td></tr>`).join('');
        // Casi todos los renglones comparten la misma llave (Daniel, 2026-11-27): lo más probable es que la llave no distinga un renglón de otro. Solo se avisa.
        const mergedWarn = roles && sum.merged >= 5 && sum.rowsInFile > 0 && sum.merged / sum.rowsInFile >= 0.5 ? `<p class="reg-fx-mergedwarn" role="alert"><b>${esc(t('main.flexMergedTitle'))}</b> ${esc(t('main.flexMergedText', { merged: num(sum.merged), rows: num(sum.rowsInFile), groups: num(sum.groups || (sum.rowsInFile - sum.merged)), back: t('main.flexBack') }))}</p>` : '';
        return `<h3 id="reg-i-title">${esc(s.file ? s.file.name : t('main.flexImpTitle', { name: regName(reg) }))}</h3>
            <p class="admin-hint">${esc(t('main.regRowsRead', { rows: num(sum.rowsInFile), sheet: sum.sheet || '' }))}</p>
            <div class="wp-imp-sum" data-help-key="regPreview">${pills}</div>${mergedWarn}${byColumnHtml(sum)}${changesHtml(sum, s.preview.changes || [])}
            ${shown.length && keyNames.length ? `<p class="admin-hint reg-fx-keyis" data-help-key="regInfo_issueKey">${esc(t('main.flexKeyIs', { cols: keyNames.join(' · ') }))}</p>` : ''}
            ${shown.length ? `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regIssueRow'))}</th>${keyNames.length ? `<th>${esc(t('main.flexIssueKey'))}</th>` : ''}<th>${esc(t('main.flexIssueCol'))}</th><th>${esc(t('main.regIssueFile'))}</th><th>${esc(t('main.flexIssueStays'))}</th><th>${esc(t('main.regIssueWhat'))}</th></tr></thead><tbody>${issueRows}</tbody></table></div>
            ${sum.issuesTotal > shown.length ? `<p class="admin-hint">${esc(t('main.regIssuesMore', { shown: shown.length, total: num(sum.issuesTotal) }))}</p>` : ''}` : ''}
            ${errBox()}<div class="admin-form-actions"><button type="button" class="btn" data-reg-i="load" data-help-key="regInfo_load"${nothing || s.busy ? ' disabled' : ''}><i class="bx bx-upload" aria-hidden="true"></i> ${esc(nothing ? t('main.regLoadNothing') : t('main.regLoadGo'))}</button>
            ${issues.length ? `<button type="button" class="btn btn-secondary" data-reg-i="issues" data-help-key="regInfo_issues"${s.busy ? ' disabled' : ''}><i class="bx bx-download" aria-hidden="true"></i> ${esc(t('main.regIssuesDownload'))}</button>` : ''}
            <button type="button" class="btn btn-secondary" data-reg-i="back" data-help-key="regInfo_back"${s.busy ? ' disabled' : ''}>${esc(t('main.flexBack'))}</button><button type="button" class="btn btn-secondary" data-reg-i="again" data-help-key="regInfo_again"${s.busy ? ' disabled' : ''}>${esc(t('main.regChooseAnother'))}</button><button type="button" class="btn btn-secondary" data-reg-i="cancel"${s.busy ? ' disabled' : ''}>${esc(t('main.regCancel'))}</button></div>`;
    };
    const doneHtml = () => {
        const sum = s.result.summary;
        return `<h3 id="reg-i-title">${esc(t('main.regDoneTitle'))}</h3>
            <p>${esc(t('main.flexDoneText', { rows: num(sum.newRows), values: num(sum.mode === 'roles' ? sum.valuesAdded : 0) }))}</p>
            ${sum.filledCells ? `<p>${esc(t('main.flexDoneFilled', { cells: num(sum.filledCells), rows: num(sum.filledRows) }))}</p>` : ''}
            ${(sum.valuesUpdated || 0) + (sum.cellsUpdated || 0) ? `<p>${esc(t('main.flexDoneUpdated', { n: num((sum.valuesUpdated || 0) + (sum.cellsUpdated || 0)) }))}</p>` : ''}
            ${sum.different || sum.errors ? `<p class="admin-hint">${esc(t('main.regDoneKept', { n: num(sum.different + sum.errors) }))}</p>` : ''}
            <div class="admin-form-actions"><button type="button" class="btn" data-reg-i="done">${esc(t('main.regDone'))}</button></div>`;
    };
    let paintedStep = null;
    const paint = () => {
        const wide = s.step === 'preview' || s.step === 'map';
        // al volver a dibujar el MISMO paso (por ejemplo al elegir una opción de una columna) la lista de columnas se queda donde iba y el foco en el mismo control: antes regresaba hasta arriba
        const same = paintedStep === s.step;
        const wrapOld = same ? overlay.querySelector('.wp-imp-table-wrap') : null;
        const panelOld = same ? overlay.querySelector('.modal-panel') : null;
        const keep = { wt: wrapOld ? wrapOld.scrollTop : 0, wl: wrapOld ? wrapOld.scrollLeft : 0, pt: panelOld ? panelOld.scrollTop : 0 };
        const active = same && document.activeElement && overlay.contains(document.activeElement) ? document.activeElement : null;
        let focusSel = '';
        if (active) {
            const attrs = [...active.attributes].filter((a) => a.name.startsWith('data-fx-') && a.value !== '');
            if (attrs.length) focusSel = attrs.map((a) => `[${a.name}="${a.value}"]`).join(''); else if (active.id) focusSel = `#${active.id}`;
        }
        overlay.innerHTML = `<div class="modal-panel exp-panel wp-modal wp-imp${wide ? ' wp-imp-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="reg-i-title" aria-label="${esc(t('main.regImport'))}" data-help-key="regFlexImport">${s.step === 'preview' ? previewHtml() : s.step === 'map' ? mapHtml() : s.step === 'done' ? doneHtml() : startHtml()}</div>`;
        if (same) {
            const wrapNew = overlay.querySelector('.wp-imp-table-wrap');
            if (wrapNew) { wrapNew.scrollTop = keep.wt; wrapNew.scrollLeft = keep.wl; }
            const panelNew = overlay.querySelector('.modal-panel');
            if (panelNew) panelNew.scrollTop = keep.pt;
            if (focusSel) { const again = overlay.querySelector(focusSel); if (again && typeof again.focus === 'function') again.focus({ preventScroll: true }); }
        }
        paintedStep = s.step;
    };
    const showError = (text) => { s.error = text; const el = overlay.querySelector('#reg-i-error'); if (el) { el.textContent = text; el.hidden = !text; } };
    const setBusy = (busy) => { s.busy = busy; paint(); if (s.error) showError(s.error); };
    const post = async (path, query, body) => {
        const res = await fetch(`${API}/${st.key}/${path}?${new URLSearchParams(query).toString()}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/octet-stream' }, body });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
        return out;
    };
    const inspect = async (sheet) => {
        const q = {}; if (sheet) q.sheet = sheet;
        s.info = await post('inspect', q, s.buffer);
        s.sheet = s.info.sheet;
        // si el registro ya tuvo cargas, cada título se reconoce solo (por el título que traía en una carga anterior) y toma lo ya definido: «ya existe». Uno que trae otro nombre pero se parece a una columna que ya existe
        // queda «por confirmar» (la persona decide si es esa o una nueva adicional); lo demás es una nueva adicional con la marca «Nueva».
        const prevRoles = s.info.prevMode === 'roles';
        const known = exMap();
        s.cols = s.info.headers.map((h, k) => {
            const p = h.prefill;
            if (p && p.cls && Number.isInteger(p.color) && s.classColors[foldCls(p.cls)] === undefined) s.classColors[foldCls(p.cls)] = p.color;
            const c = { i: h.index, text: h.text, example: s.info.sample[0] ? s.info.sample[0].values[k] : '', st: 'new', link: '', sug: '', sugState: '', isNew: !!s.info.prevMode,
                role: p && prevRoles ? p.role : (prevRoles && h.suggest.role === 'key' ? 'data' : h.suggest.role), agg: p && prevRoles && p.agg ? p.agg : h.suggest.agg, stampName: p && prevRoles ? p.stampName !== false : h.suggest.stampName === true,
                name: (p && p.name) || h.text, cls: (p && p.cls) || '', wasKey: !!(prevRoles && p && p.role === 'key'),
                upd: p && prevRoles ? p.upd !== false : true }; // «ya existe»: Actualizar la que ya existe (omisión), o Agregar una nueva con día y hora si así se eligió la última vez
            if (prevRoles && p && p.role === 'skip') { c.st = 'skip'; c.isNew = false; c.role = h.suggest.role; c.name = h.text; }
            else if (prevRoles && p && known.has(p.name)) { c.st = 'exist'; c.link = p.name; c.isNew = false; }
            else if (prevRoles && p) c.isNew = false;
            else if (prevRoles && h.link && known.has(h.link.name)) {
                if (h.link.score >= 1) { c.st = 'exist'; c.link = h.link.name; c.isNew = false; } else { c.sug = h.link.name; c.sugState = 'pending'; }
            }
            return c;
        });
        if (s.info.prevMode && !s.prevApplied) { s.prevApplied = true; s.mode = s.info.prevMode; }
    };
    const stampIso = () => { const d = new Date(`${s.day}T${s.time || '00:00'}`); return Number.isNaN(d.getTime()) ? '' : d.toISOString(); };
    const readWhen = () => { const d = overlay.querySelector('#fx-day'); const tm = overlay.querySelector('#fx-time'); if (d) s.day = d.value; if (tm) s.time = tm.value; };
    // la elección de esta carga: «tal cual» lleva todas las columnas; con papeles, lo ya definido si «ya existe», lo que se escribió si es nueva, y las que no se cargan van marcadas
    const config = () => ({ mode: s.mode, columns: s.cols.map((c) => { const e = effective(c); return { i: c.i, src: c.text, name: e.name, role: e.role, agg: e.agg, stampName: e.stampName, cls: e.cls, color: e.color, ...(s.mode === 'roles' && typeof e.upd === 'boolean' ? { upd: e.upd } : {}) }; }) });
    const importQuery = (mode) => ({ mode, header: String(s.info.headerRow), sheet: s.sheet || '', file: s.file ? s.file.name : '', cfg: JSON.stringify(config()), stamp: stampIso() });
    // lo que se puede revisar sin ir al servidor: columnas por confirmar, una llave al menos, nombres sin repetir y un día válido
    const problem = () => {
        readWhen();
        if (!stampIso()) return t('main.regErr_IMPORT_STAMP');
        if (s.mode === 'roles') {
            const pend = s.cols.filter((c) => c.st === 'new' && c.sugState === 'pending');
            if (pend.length) return t('main.flexErrPending', { list: pend.map((c) => `«${c.text}» → «${c.sug}»`).join(', ') });
            const noLink = s.cols.find((c) => c.st === 'exist' && !c.link);
            if (noLink) return t('main.flexErrNoLink', { name: noLink.text });
        }
        const noName = s.cols.find((c) => (s.mode === 'asis' || c.st === 'new') && !String(c.name || '').trim());
        if (noName) return t('main.flexErrNoName', { name: noName.text });
        const used = s.cols.filter((c) => s.mode === 'asis' || c.st !== 'skip').map(effective);
        if (s.mode === 'roles' && !used.some((c) => c.role === 'key')) return t('main.regErr_FLEX_NO_KEY');
        const seen = new Set();
        for (const c of used) { const f = foldName(c.name); if (seen.has(f)) return t('main.regErr_FLEX_DUP_NAME'); seen.add(f); }
        return '';
    };
    const review = async () => {
        const bad = problem();
        if (bad) { showError(bad); return; }
        setBusy(true); s.error = '';
        try {
            s.preview = await post('import', importQuery('preview'), s.buffer);
            s.step = 'preview'; s.busy = false; paint();
        } catch (err) { s.error = errorTextOf(err); s.busy = false; paint(); }
    };
    const chooseFile = async (file) => {
        if (!file) return;
        s.error = '';
        if (file.size > 60 * 1024 * 1024) { s.error = t('main.regErr_IMPORT_TOO_BIG'); paint(); return; }
        s.file = file;
        setBusy(true);
        try { s.buffer = await file.arrayBuffer(); } catch { s.busy = false; s.error = t('main.regErr_IMPORT_FILE'); paint(); return; }
        try { await inspect(null); s.step = 'map'; s.busy = false; paint(); } catch (err) { s.error = errorTextOf(err); s.busy = false; s.step = 'start'; s.file = null; s.buffer = null; paint(); }
    };
    const load = async () => {
        setBusy(true); s.error = '';
        try {
            s.result = await post('import', importQuery('commit'), s.buffer);
            s.step = 'done'; s.busy = false; paint();
        } catch (err) { s.error = errorTextOf(err); s.busy = false; paint(); }
    };
    const pasteGo = () => {
        const box = overlay.querySelector('#reg-i-paste');
        if (box) s.pasteText = box.value;
        const file = pastedFile(s.pasteText);
        if (!file) { s.error = t('main.tplNoRows'); paint(); return; }
        chooseFile(file);
    };
    // El Excel de errores y diferencias de una tabla libre (hasta las primeras 2,000; en pantalla salen 200): Fila, una columna por cada columna de la llave (para filtrar y buscar en Excel), Columna, En el archivo, Se queda con y Qué pasa
    const downloadIssues = async () => {
        const keys = s.preview && s.preview.summary && Array.isArray(s.preview.summary.keyColumns) ? s.preview.summary.keyColumns : [];
        const heads = [t('main.regIssueRow'), ...keys, t('main.flexIssueCol'), t('main.regIssueFile'), t('main.flexIssueStays'), t('main.regIssueWhat')];
        const rows = (s.preview ? s.preview.issues : []).map((i) => [i.line, ...keys.map((_, n) => (Array.isArray(i.key) && i.key[n] !== undefined && i.key[n] !== null ? i.key[n] : '')), i.column || '', i.file === undefined ? '' : i.file, i.saved === undefined ? '' : i.saved, (() => { const x = flexIssueTexts(i); return `${x.title}. ${x.detail}`; })()]);
        try {
            const d = new Date();
            const filename = `${t('main.regIssuesFile')}_${Dashboard.fileStamp(d)}`;
            const res = await fetch('/api/business/export/xlsx', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: t('main.regIssuesFile'), filename, columns: heads.map((label) => ({ label })), rows }) });
            if (!res.ok) throw new Error('export failed');
            saveFile(await res.blob(), `${filename}.xlsx`);
        } catch (err) { console.error('Registros: errores y diferencias no se pudieron bajar', err); showError(t('main.regTplError')); }
    };
    overlay.addEventListener('click', (event) => {
        // el color de una clasificación y «aplicar a las siguientes columnas sin clasificación»
        const dot = event.target.closest('[data-fx-color]');
        if (dot && !s.busy) { const c = s.cols.find((x) => String(x.i) === dot.dataset.fxFor); if (c && c.cls) { readWhen(); s.classColors[foldCls(c.cls)] = Number(dot.dataset.fxColor); paint(); } return; }
        const down = event.target.closest('[data-fx-down]');
        if (down && !s.busy) {
            const at = s.cols.findIndex((x) => String(x.i) === down.dataset.fxDown);
            const from = s.cols[at];
            if (from && from.cls) {
                readWhen();
                for (let k = at + 1; k < s.cols.length; k += 1) { const c = s.cols[k]; if (c.cls || (s.mode === 'roles' && c.role === 'skip')) break; c.cls = from.cls; }
                paint();
            }
            return;
        }
        const col = (i) => s.cols.find((x) => String(x.i) === String(i));
        const pick = event.target.closest('[data-fx-pick]');
        if (pick && !s.busy) {
            const at = s.cols.findIndex((x) => String(x.i) === pick.dataset.fxPick);
            if (at >= 0) {
                if (event.shiftKey && s.lastPick !== undefined) { const lo = Math.min(s.lastPick, at); const hi = Math.max(s.lastPick, at); for (let k = lo; k <= hi; k += 1) if (inView(s.cols[k])) s.cols[k].sel = pick.checked; } else s.cols[at].sel = pick.checked;
                s.lastPick = at; readWhen(); paint();
            }
            return;
        }
        const bulk = event.target.closest('[data-fx-bulk]');
        if (bulk && !s.busy) {
            readWhen();
            const v = bulk.dataset.fxBulk;
            const chosen = s.cols.filter((c) => c.sel);
            if (v === 'all') s.cols.filter(inView).forEach((c) => { c.sel = true; });
            else if (v === 'none') s.cols.forEach((c) => { c.sel = false; });
            else if (v === 'new' || v === 'skip') chosen.forEach((c) => { if (c.sugState === 'pending') c.sugState = 'rejected'; c.st = v; if (v === 'new' && s.info.prevMode) c.isNew = true; });
            else if (v.startsWith('role:')) chosen.forEach((c) => { if (c.sugState === 'pending') c.sugState = 'rejected'; c.st = 'new'; c.role = v.slice(5); if (s.info.prevMode) c.isNew = true; });
            else if (v === 'cls') { const val = String((overlay.querySelector('#fx-bulk-cls') || {}).value || '').replace(/\s+/g, ' ').trim(); chosen.forEach((c) => { if (s.mode === 'asis' || c.st === 'new') { c.cls = val; ensureClassColor(c); } }); }
            s.error = '';
            paint(); return;
        }
        const stBtn = event.target.closest('[data-fx-st]');
        if (stBtn && !s.busy) {
            readWhen();
            const c = col(stBtn.dataset.fxFor); const to = stBtn.dataset.fxSt;
            if (c) {
                if (to === 'exist') { c.st = 'exist'; if (!c.link) c.link = c.sug && exMap().has(c.sug) ? c.sug : ''; if (c.link && c.link === c.sug) c.sugState = 'accepted'; c.isNew = false; }
                else { if (c.sugState === 'pending') c.sugState = 'rejected'; c.st = to; if (to === 'new' && s.info.prevMode) c.isNew = true; }
                s.error = '';
            }
            paint(); return;
        }
        const sugBtn = event.target.closest('[data-fx-sug]');
        if (sugBtn && !s.busy) {
            const c = col(sugBtn.dataset.fxFor);
            if (c) { readWhen(); if (sugBtn.dataset.fxSug === 'yes') { c.st = 'exist'; c.link = c.sug; c.sugState = 'accepted'; c.isNew = false; } else c.sugState = 'rejected'; s.error = ''; paint(); }
            return;
        }
        const roleBtn = event.target.closest('[data-fx-rolebtn]');
        if (roleBtn && !s.busy) { const c = col(roleBtn.dataset.fxFor); if (c) { readWhen(); c.role = roleBtn.dataset.fxRolebtn; paint(); } return; }
        const aggBtn = event.target.closest('[data-fx-aggbtn]');
        if (aggBtn && !s.busy) { const c = col(aggBtn.dataset.fxFor); if (c) { readWhen(); c.agg = aggBtn.dataset.fxAggbtn; paint(); } return; }
        const updBtn = event.target.closest('[data-fx-upd]');
        if (updBtn && !s.busy) { const c = col(updBtn.dataset.fxFor); if (c) { readWhen(); c.upd = updBtn.dataset.fxUpd === '1'; s.error = ''; paint(); } return; }
        const viewBtn = event.target.closest('[data-fx-view]');
        if (viewBtn && !s.busy) { readWhen(); s.view = viewBtn.dataset.fxView; paint(); return; }
        const btn = event.target.closest('[data-reg-i]');
        if (!btn || s.busy) return;
        const op = btn.dataset.regI;
        if (op === 'cancel') close();
        else if (op === 'open-columns') openFlexColumnsModal();
        else if (op === 'mode-file' || op === 'mode-paste') { s.inputMode = op === 'mode-paste' ? 'paste' : 'file'; s.error = ''; paint(); }
        else if (op === 'paste-go') pasteGo();
        else if (op === 'review') review();
        else if (op === 'back') { s.step = 'map'; s.error = ''; paint(); }
        else if (op === 'issues') downloadIssues();
        else if (op === 'load') load();
        else if (op === 'again') { s.step = 'start'; s.file = null; s.buffer = null; s.info = null; s.preview = null; s.error = ''; paint(); }
        else if (op === 'done') close(); // cerrar con una carga guardada recarga la tabla
    });
    overlay.addEventListener('change', async (event) => {
        const el = event.target;
        const col = (attr) => s.cols.find((c) => String(c.i) === el.dataset[attr]);
        if (el.id === 'reg-i-file') chooseFile(el.files && el.files[0]);
        else if (el.name === 'fx-mode') { readWhen(); s.mode = el.value; s.error = ''; paint(); }
        else if (el.id === 'fx-day' || el.id === 'fx-time') readWhen();
        else if (el.id === 'reg-i-sheet') { setBusy(true); try { await inspect(el.value); s.busy = false; paint(); } catch (err) { s.error = errorTextOf(err); s.busy = false; paint(); } }
        else if (el.dataset.fxLink !== undefined) {
            const c = col('fxLink');
            if (c) {
                readWhen();
                if (el.value === '__new') {
                    // «＋ Escribir otro nombre»: la fila pasa a «nueva adicional» con el papel, cómo se junta y la clasificación de la columna a la que estaba unida, y el nombre en blanco para escribirlo
                    const e = exMap().get(c.link);
                    if (c.sugState === 'pending') c.sugState = 'rejected';
                    c.st = 'new'; if (s.info.prevMode) c.isNew = true;
                    if (e) { c.role = e.role; c.agg = e.agg; c.stampName = e.stampName; c.cls = e.cls || ''; if (c.cls && s.classColors[foldCls(c.cls)] === undefined && Number.isInteger(e.color)) s.classColors[foldCls(c.cls)] = e.color; }
                    c.name = ''; s.error = ''; paint();
                    const inp = overlay.querySelector(`[data-fx-name="${c.i}"]`); if (inp) inp.focus();
                } else { c.link = el.value; if (c.link && c.link === c.sug) c.sugState = 'accepted'; s.error = ''; paint(); }
            }
        }
        else if (el.dataset.fxStamp !== undefined) { const c = col('fxStamp'); if (c) c.stampName = el.checked; }
        else if (el.dataset.fxCls !== undefined) { const c = col('fxCls'); if (c) { readWhen(); c.cls = el.value.replace(/\s+/g, ' ').trim(); ensureClassColor(c); paint(); } } // al terminar de escribir: toma el color de la clasificación (el de una que ya existe o el siguiente de la paleta)
    });
    overlay.addEventListener('input', (event) => {
        const el = event.target;
        if (el.id === 'reg-i-paste') s.pasteText = el.value;
        else if (el.dataset && el.dataset.fxName !== undefined) { const c = s.cols.find((x) => String(x.i) === el.dataset.fxName); if (c) c.name = el.value; }
        else if (el.dataset && el.dataset.fxCls !== undefined) { const c = s.cols.find((x) => String(x.i) === el.dataset.fxCls); if (c) c.cls = el.value; }
    });
    overlay.addEventListener('paste', (event) => { if (event.target.id !== 'reg-i-paste') return; setTimeout(() => { s.pasteText = event.target.value; if (s.pasteText.trim() && !s.busy) pasteGo(); }, 50); });
    overlay.addEventListener('dragover', (event) => { const zone = event.target.closest && event.target.closest('#reg-i-drop'); if (zone) { event.preventDefault(); zone.classList.add('wp-imp-drop-over'); } });
    overlay.addEventListener('dragleave', (event) => { const zone = event.target.closest && event.target.closest('#reg-i-drop'); if (zone) zone.classList.remove('wp-imp-drop-over'); });
    overlay.addEventListener('drop', (event) => {
        const zone = event.target.closest && event.target.closest('#reg-i-drop');
        if (!zone) return;
        event.preventDefault();
        zone.classList.remove('wp-imp-drop-over');
        chooseFile(event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]);
    });
    overlay.addEventListener('toggle', (event) => { const d = event.target; if (d && d.dataset && d.dataset.grp) s.open[d.dataset.grp] = d.open; }, true);
    paint();
}
function openLoadModal() {
    const reg = currentRegistry();
    if (!reg) return;
    if (reg.kind === 'tabla') { openFlexLoadModal(); return; }
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    document.body.appendChild(overlay);
    const today = new Date();
    const todayText = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const s = { step: 'start', source: st.canTemplate && !st.canExcel ? 'plantilla' : 'excel', file: null, buffer: null, info: null, sheet: null, include: null, picks: null, day: todayText, preview: null, result: null, busy: false, error: '', reload: false, mode: 'file', pasteText: '' };
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape' && !s.busy) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay && !s.busy) close(); });
    const errBox = () => `<p class="admin-error" id="reg-i-error" role="alert"${s.error ? '' : ' hidden'}>${esc(s.error)}</p>`;
    const dayField = () => `<div class="reg-day" data-help-key="regInfo_dayField"><label for="reg-i-day">${esc(t('main.regDayLabel'))}</label><input type="date" id="reg-i-day" value="${esc(s.day)}" max="${esc(todayText)}"></div>`;
    const wayCard = (id, titleKey, steps, on, enabled) => `<label class="reg-way${on ? ' reg-way-on' : ''}${enabled ? '' : ' reg-way-off'}" data-help-key="regInfo_way_${id}"><input type="radio" name="reg-way" value="${id}"${on ? ' checked' : ''}${enabled ? '' : ' disabled'}><b>${esc(t(titleKey))}</b><ol>${steps.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ol></label>`;
    const startHtml = () => `<h3 id="reg-i-title">${esc(t('main.regImpTitle', { name: regName(reg) }))}</h3>
        <p class="admin-hint">${esc(t('main.regImpHint'))}</p>
        <div class="reg-ways" data-help-key="regWays">${wayCard('plantilla', 'main.regWayTemplate', ['main.regWayTemplate1', reg.kind === 'month' ? 'main.regWayTemplate2' : 'main.regWayTemplate2Day', 'main.regWayTemplate3'], s.source === 'plantilla', st.canTemplate)}${wayCard('excel', 'main.regWayExcel', ['main.regWayExcel1', 'main.regWayExcel2', 'main.regWayExcel3'], s.source === 'excel', st.canExcel)}</div>
        ${s.source === 'plantilla' ? `<p><button type="button" class="btn btn-secondary" data-reg-i="template" data-help-key="regTemplate"${s.busy ? ' disabled' : ''}><i class="bx bx-download" aria-hidden="true"></i> ${esc(t('main.regTemplate'))}</button></p>` : ''}
        ${reg.kind === 'day' && s.source === 'plantilla' ? dayField() : ''}
        <div class="tpl-seg" role="group"><button type="button" data-reg-i="mode-file" aria-pressed="${s.mode === 'file'}" data-help-key="tplUpload"${s.busy ? ' disabled' : ''}>${esc(t('main.tplModeFile'))}</button><button type="button" data-reg-i="mode-paste" aria-pressed="${s.mode === 'paste'}" data-help-key="tplPaste"${s.busy ? ' disabled' : ''}>${esc(t('main.tplModePaste'))}</button></div>
        ${s.mode === 'paste' ? `<div class="reg-paste"><textarea id="reg-i-paste" data-help-key="regInfo_pasteBox" spellcheck="false" placeholder="${esc(t('main.tplPastePlaceholder'))}"${s.busy ? ' disabled' : ''}>${esc(s.pasteText)}</textarea><button type="button" class="btn btn-secondary" data-reg-i="paste-go" data-help-key="regInfo_pasteGo"${s.busy ? ' disabled' : ''}>${esc(s.busy ? t('main.regReading') : t('main.tplPasteGo'))}</button></div>` : `<label class="wp-imp-drop" id="reg-i-drop" for="reg-i-file" data-help-key="regDrop"><b>${esc(s.busy ? t('main.regReading') : t('main.regDrop'))}</b><span>${esc(t('main.regDropOr'))}</span></label>
        <input type="file" id="reg-i-file" class="wp-imp-file" data-help-key="regDrop" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"${s.busy ? ' disabled' : ''}>`}
        ${errBox()}<div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-reg-i="cancel"${s.busy ? ' disabled' : ''}>${esc(t('main.regCancel'))}</button></div>`;
    const dimOptions = (selected, includeValue) => `<option value=""${selected === '' ? ' selected' : ''}>${esc(t('main.regNotLoaded'))}</option>${['unidad', 'unidadNombre', 'codigo', 'descripcion', 'categoria', 'udm'].map((d) => `<option value="${d}"${selected === d ? ' selected' : ''}>${esc(t(`main.regDim_${d}`))}</option>`).join('')}${includeValue ? `<option value="value"${selected === 'value' ? ' selected' : ''}>${esc(t('main.regValueColumn'))}</option>` : ''}`;
    const mapHtml = () => {
        const info = s.info;
        const monthCols = new Map((info.mapping.valueCols || []).map((v) => [v.col, v.period]));
        const rows = info.headers.map((h) => {
            if (reg.kind === 'month' && monthCols.has(h.index)) {
                const period = monthCols.get(h.index);
                return `<tr><td>${esc(h.text)}</td><td class="reg-map-ex">${esc(info.sample[0] ? info.sample[0].values[info.headers.indexOf(h)] : '')}</td><td><label class="reg-map-month"><input type="checkbox" data-reg-month="${h.index}" data-help-key="regInfo_monthPick"${s.include.has(h.index) ? ' checked' : ''}> ${esc(t('main.regAsMonth', { period: periodLabel(period) }))}</label></td></tr>`;
            }
            return `<tr><td>${esc(h.text)}</td><td class="reg-map-ex">${esc(info.sample[0] ? info.sample[0].values[info.headers.indexOf(h)] : '')}</td><td><select data-reg-pick="${h.index}" data-help-key="regInfo_colPick" aria-label="${esc(`${t('main.regMapLoadAs')}: ${h.text}`)}">${dimOptions(s.picks[h.index] || '', reg.kind === 'day')}</select></td></tr>`;
        }).join('');
        const nMonths = monthCols.size;
        return `<h3 id="reg-i-title">${esc(t('main.regMapTitle'))}</h3>
            <p class="admin-hint">${esc(t(reg.kind === 'month' ? 'main.regMapRead' : 'main.regMapReadDay', { cols: info.headers.length, months: nMonths, rows: num(info.rowsDeclared) }))}</p>
            ${info.sheets.length > 1 ? `<div class="reg-sheet"><label for="reg-i-sheet">${esc(t('main.regSheet'))}</label><select id="reg-i-sheet" data-help-key="regInfo_sheet">${info.sheets.map((sh) => `<option value="${esc(sh.name)}"${sh.name === s.sheet ? ' selected' : ''}>${esc(sh.name)}</option>`).join('')}</select></div>` : ''}
            <div class="wp-imp-table-wrap"><table class="wp-imp-table reg-map-table"><thead><tr><th>${esc(t('main.regMapYourCol'))}</th><th>${esc(t('main.regMapExample'))}</th><th>${esc(t('main.regMapLoadAs'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
            ${reg.kind === 'day' ? dayField() : ''}
            ${errBox()}<div class="admin-form-actions"><button type="button" class="btn" data-reg-i="review" data-help-key="regInfo_review"${s.busy ? ' disabled' : ''}>${esc(t('main.regReview'))}</button><button type="button" class="btn btn-secondary" data-reg-i="again" data-help-key="regInfo_again"${s.busy ? ' disabled' : ''}>${esc(t('main.regChooseAnother'))}</button><button type="button" class="btn btn-secondary" data-reg-i="cancel"${s.busy ? ' disabled' : ''}>${esc(t('main.regCancel'))}</button></div>`;
    };
    const pill = (cls, text) => `<span class="wp-imp-pv wp-imp-pv-${cls}">${esc(text)}</span>`;
    const previewHtml = () => {
        const sum = s.preview.summary;
        const issues = s.preview.issues;
        const shown = issues.slice(0, ISSUES_SHOWN);
        const nothing = !sum.valuesAdded;
        const pills = [
            sum.valuesAdded ? pill('ok', t('main.regSumAdded', { n: num(sum.valuesAdded) })) : pill('warn', t('main.regSumNothing')),
            sum.newPeriods && sum.newPeriods.length ? pill('ok', t('main.regSumNewPeriods', { periods: sum.newPeriods.map(periodLabel).join(', ') })) : '',
            sum.newRows ? pill('ok', t(sum.newRows === 1 ? 'main.regSumNewRowsOne' : 'main.regSumNewRows', { n: num(sum.newRows) })) : '',
            sum.untouched ? pill('keep', t('main.regSumUntouched', { n: num(sum.untouched) })) : '',
            sum.different ? pill('warn', t('main.regSumDifferent', { n: num(sum.different) })) : '',
            sum.errors ? pill('error', t(sum.errors === 1 ? 'main.regSumErrorOne' : 'main.regSumError', { n: num(sum.errors) })) : '',
            sum.skippedFuture && sum.skippedFuture.length ? pill('warn', t('main.regSumFuture', { periods: sum.skippedFuture.map(periodLabel).join(', ') })) : '',
        ].join('');
        const periodRows = sum.periods.map((p) => `<tr><td>${esc(periodLabel(p.period))}</td><td>${esc(t(p.status === 'new' ? 'main.regPeriodNew' : 'main.regPeriodExisting'))}</td><td class="wp-imp-num">${num(p.added)}</td><td class="wp-imp-num">${num(p.untouched)}</td><td class="wp-imp-num">${num(p.different)}</td></tr>`).join('');
        const issueRows = shown.map((i) => `<tr class="wp-imp-row wp-imp-row-${i.kind === 'error' ? 'error' : 'warn'}"><td class="wp-imp-num">${i.line}</td><td>${esc(i.unidad)}</td><td>${esc(i.codigo)}</td><td>${esc(i.period ? periodLabel(i.period) : '')}</td><td class="wp-imp-num">${i.file === undefined ? '' : esc(typeof i.file === 'number' ? num(i.file) : i.file)}</td><td class="wp-imp-num">${i.saved === undefined ? '' : esc(num(i.saved))}</td><td>${esc(problemText(i))}</td></tr>`).join('');
        return `<h3 id="reg-i-title">${esc(s.file ? s.file.name : t('main.regImpTitle', { name: regName(reg) }))}</h3>
            <p class="admin-hint">${esc(t('main.regRowsRead', { rows: num(sum.rowsInFile), sheet: sum.sheet }))}</p>
            <div class="wp-imp-sum" data-help-key="regPreview">${pills}</div>
            ${periodRows ? `<div class="wp-imp-table-wrap reg-periods"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regPeriodCol'))}</th><th>${esc(t('main.regPeriodState'))}</th><th>${esc(t('main.regPeriodAdded'))}</th><th>${esc(t('main.regPeriodUntouched'))}</th><th>${esc(t('main.regPeriodDifferent'))}</th></tr></thead><tbody>${periodRows}</tbody></table></div>` : ''}
            ${shown.length ? `<div class="wp-imp-table-wrap"><table class="wp-imp-table"><thead><tr><th>${esc(t('main.regIssueRow'))}</th><th>${esc(t('main.regDim_unidad'))}</th><th>${esc(t('main.regDim_codigo'))}</th><th>${esc(t('main.regIssuePeriod'))}</th><th>${esc(t('main.regIssueFile'))}</th><th>${esc(t('main.regIssueSaved'))}</th><th>${esc(t('main.regIssueWhat'))}</th></tr></thead><tbody>${issueRows}</tbody></table></div>
            ${sum.issuesTotal > shown.length ? `<p class="admin-hint">${esc(t('main.regIssuesMore', { shown: shown.length, total: num(sum.issuesTotal) }))}</p>` : ''}` : ''}
            <p class="admin-hint">${esc(t('main.regOnlyAdds'))}</p>
            ${errBox()}<div class="admin-form-actions"><button type="button" class="btn" data-reg-i="load" data-help-key="regInfo_load"${nothing || s.busy ? ' disabled' : ''}><i class="bx bx-upload" aria-hidden="true"></i> ${esc(nothing ? t('main.regLoadNothing') : t('main.regLoadGo'))}</button>
            ${issues.length ? `<button type="button" class="btn btn-secondary" data-reg-i="issues" data-help-key="regInfo_issues"${s.busy ? ' disabled' : ''}><i class="bx bx-download" aria-hidden="true"></i> ${esc(t('main.regIssuesDownload'))}</button>` : ''}
            <button type="button" class="btn btn-secondary" data-reg-i="again" data-help-key="regInfo_again"${s.busy ? ' disabled' : ''}>${esc(t('main.regChooseAnother'))}</button><button type="button" class="btn btn-secondary" data-reg-i="cancel"${s.busy ? ' disabled' : ''}>${esc(t('main.regCancel'))}</button></div>`;
    };
    const doneHtml = () => {
        const sum = s.result.summary;
        return `<h3 id="reg-i-title">${esc(t('main.regDoneTitle'))}</h3>
            <p>${esc(t('main.regDoneText', { n: num(sum.valuesAdded), rows: num(sum.newRows) }))}</p>
            ${sum.newPeriods && sum.newPeriods.length ? `<p class="admin-hint">${esc(t('main.regDoneNewPeriods', { periods: sum.newPeriods.map(periodLabel).join(', ') }))}</p>` : ''}
            ${sum.different || sum.errors ? `<p class="admin-hint">${esc(t('main.regDoneKept', { n: num(sum.different + sum.errors) }))}</p>` : ''}
            <div class="admin-form-actions"><button type="button" class="btn" data-reg-i="done">${esc(t('main.regDone'))}</button></div>`;
    };
    let paintedStep = null;
    const paint = () => {
        const wide = s.step === 'preview' || s.step === 'map';
        // al volver a dibujar el MISMO paso (por ejemplo al elegir una opción de una columna) la lista de columnas se queda donde iba y el foco en el mismo control: antes regresaba hasta arriba
        const same = paintedStep === s.step;
        const wrapOld = same ? overlay.querySelector('.wp-imp-table-wrap') : null;
        const panelOld = same ? overlay.querySelector('.modal-panel') : null;
        const keep = { wt: wrapOld ? wrapOld.scrollTop : 0, wl: wrapOld ? wrapOld.scrollLeft : 0, pt: panelOld ? panelOld.scrollTop : 0 };
        const active = same && document.activeElement && overlay.contains(document.activeElement) ? document.activeElement : null;
        let focusSel = '';
        if (active) {
            const attr = [...active.attributes].find((a) => a.name.startsWith('data-') && a.name !== 'data-help-key' && a.value !== '');
            if (attr) focusSel = `[${attr.name}="${attr.value}"]`; else if (active.id) focusSel = `#${active.id}`;
        }
        overlay.innerHTML = `<div class="modal-panel exp-panel wp-modal wp-imp${wide ? ' wp-imp-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="reg-i-title" aria-label="${esc(t('main.regImport'))}" data-help-key="regImport">${s.step === 'preview' ? previewHtml() : s.step === 'map' ? mapHtml() : s.step === 'done' ? doneHtml() : startHtml()}</div>`;
        if (same) {
            const wrapNew = overlay.querySelector('.wp-imp-table-wrap');
            if (wrapNew) { wrapNew.scrollTop = keep.wt; wrapNew.scrollLeft = keep.wl; }
            const panelNew = overlay.querySelector('.modal-panel');
            if (panelNew) panelNew.scrollTop = keep.pt;
            if (focusSel) { const again = overlay.querySelector(focusSel); if (again && typeof again.focus === 'function') again.focus({ preventScroll: true }); }
        }
        paintedStep = s.step;
    };
    const showError = (text) => { s.error = text; const el = overlay.querySelector('#reg-i-error'); if (el) { el.textContent = text; el.hidden = !text; } };
    const setBusy = (busy) => { s.busy = busy; paint(); if (s.error) showError(s.error); };
    const post = async (path, query, body) => {
        const res = await fetch(`${API}/${st.key}/${path}?${new URLSearchParams(query).toString()}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/octet-stream' }, body });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
        return out;
    };
    const currentMapping = () => {
        const dims = {};
        Object.entries(s.picks).forEach(([col, dim]) => { if (dim && dim !== 'value' && dims[dim] === undefined) dims[dim] = Number(col); });
        const mapping = { dims, valueCols: [], valueCol: null };
        if (reg.kind === 'month') (s.info.mapping.valueCols || []).forEach((v) => { if (s.include.has(v.col)) mapping.valueCols.push(v); });
        else { const at = Object.entries(s.picks).find(([, dim]) => dim === 'value'); if (at) mapping.valueCol = Number(at[0]); }
        return mapping;
    };
    const importQuery = (mode) => {
        const q = { mode, source: s.source, file: s.file ? s.file.name : '' };
        if (s.sheet) q.sheet = s.sheet;
        if (reg.kind === 'day') q.day = s.day;
        if (s.source === 'excel') { q.mapping = JSON.stringify(currentMapping()); q.header = String(s.info.headerRow); }
        return q;
    };
    const inspect = async (sheet) => {
        const q = {}; if (sheet) q.sheet = sheet;
        s.info = await post('inspect', q, s.buffer);
        s.sheet = s.info.sheet;
        s.include = new Set((s.info.mapping.valueCols || []).map((v) => v.col));
        s.picks = {};
        Object.entries(s.info.mapping.dims || {}).forEach(([dim, col]) => { s.picks[col] = dim; });
        if (reg.kind === 'day' && s.info.mapping.valueCol !== null && s.info.mapping.valueCol !== undefined) s.picks[s.info.mapping.valueCol] = 'value';
    };
    const review = async () => {
        if (reg.kind === 'day') { const el = overlay.querySelector('#reg-i-day'); if (el) s.day = el.value; if (!s.day) { showError(t('main.regErr_IMPORT_DAY')); return; } }
        if (s.source === 'excel') {
            const m = currentMapping();
            if (m.dims.unidad === undefined || m.dims.codigo === undefined || (reg.kind === 'month' ? !m.valueCols.length : m.valueCol === null)) {
                showError(t('main.regErr_IMPORT_HEADERS', { missing: [m.dims.unidad === undefined ? t('main.regDim_unidad') : '', m.dims.codigo === undefined ? t('main.regDim_codigo') : '', (reg.kind === 'month' ? !m.valueCols.length : m.valueCol === null) ? t('main.regValueColumn') : ''].filter(Boolean).join(', ') }));
                return;
            }
        }
        setBusy(true); s.error = '';
        try {
            s.preview = await post('import', importQuery('preview'), s.buffer);
            s.step = 'preview'; s.busy = false; paint();
        } catch (err) { s.error = errorTextOf(err); s.busy = false; paint(); }
    };
    const chooseFile = async (file) => {
        if (!file) return;
        s.error = '';
        if (file.size > 60 * 1024 * 1024) { s.error = t('main.regErr_IMPORT_TOO_BIG'); paint(); return; }
        s.file = file;
        setBusy(true);
        try { s.buffer = await file.arrayBuffer(); } catch { s.busy = false; s.error = t('main.regErr_IMPORT_FILE'); paint(); return; }
        try {
            await inspect(null);
            if (s.info.missing && s.info.missing.length && s.source === 'plantilla') { const err = new Error('headers'); err.body = { code: 'IMPORT_HEADERS', missing: s.info.missing }; throw err; }
            if (s.source === 'excel') { s.step = 'map'; s.busy = false; paint(); return; }
            if (reg.kind === 'day') { const el = overlay.querySelector('#reg-i-day'); if (el) s.day = el.value; }
            await review();
        } catch (err) { s.error = errorTextOf(err); s.busy = false; s.step = 'start'; s.file = null; s.buffer = null; paint(); }
    };
    const downloadIssues = async () => {
        const L = lang();
        const heads = L === 'en' ? ['Row', 'Unit', 'Code', 'Period', 'In the file', 'Saved', 'What happens'] : ['Fila', 'Unidad', 'Código', 'Periodo', 'En el archivo', 'Guardado', 'Qué pasa'];
        const rows = s.preview.issues.map((i) => [i.line, i.unidad, i.codigo, i.period ? periodLabel(i.period) : '', i.file === undefined ? '' : i.file, i.saved === undefined ? '' : i.saved, problemText(i)]);
        try {
            const d = new Date();
            const filename = `${t('main.regIssuesFile')}_${Dashboard.fileStamp(d)}`;
            const res = await fetch('/api/business/export/xlsx', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: t('main.regIssuesFile'), filename, columns: heads.map((label) => ({ label })), rows }) });
            if (!res.ok) throw new Error('export failed');
            saveFile(await res.blob(), `${filename}.xlsx`);
        } catch (err) { console.error('Registros: errores y diferencias no se pudieron bajar', err); showError(t('main.regTplError')); }
    };
    const load = async () => {
        setBusy(true); s.error = '';
        try {
            const before = (currentRegistry() || { periods: [] }).periods.join();
            s.result = await post('import', importQuery('commit'), s.buffer);
            await loadRegistries();
            const after = (currentRegistry() || { periods: [] }).periods.join();
            s.reload = before !== after; // un mes (o día) nuevo es una columna nueva: la tabla se arma de nuevo
            s.step = 'done'; s.busy = false; paint();
        } catch (err) { s.error = errorTextOf(err); s.busy = false; paint(); }
    };
    // lo pegado de Excel se vuelve un archivo y sigue el mismo camino que uno elegido
    const pasteGo = () => {
        const box = overlay.querySelector('#reg-i-paste');
        if (box) s.pasteText = box.value;
        const file = pastedFile(s.pasteText);
        if (!file) { s.error = t('main.tplNoRows'); paint(); return; }
        chooseFile(file);
    };
    overlay.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-reg-i]');
        if (!btn || s.busy) return;
        const op = btn.dataset.regI;
        if (op === 'cancel') close();
        else if (op === 'template') downloadTemplate();
        else if (op === 'mode-file' || op === 'mode-paste') { s.mode = op === 'mode-paste' ? 'paste' : 'file'; s.error = ''; paint(); }
        else if (op === 'paste-go') pasteGo();
        else if (op === 'review') review();
        else if (op === 'issues') downloadIssues();
        else if (op === 'load') load();
        else if (op === 'again') { s.step = 'start'; s.file = null; s.buffer = null; s.info = null; s.preview = null; s.error = ''; paint(); }
        else if (op === 'done') { close(); if (s.reload) location.reload(); else { refreshData(); if (st.tab === 'loads') refreshLoads(); else st.loads = null; Dashboard.showToast(t('main.regDoneToast'), 'success'); } }
    });
    overlay.addEventListener('change', async (event) => {
        const el = event.target;
        if (el.id === 'reg-i-file') chooseFile(el.files && el.files[0]);
        else if (el.name === 'reg-way') { s.source = el.value; s.error = ''; paint(); }
        else if (el.id === 'reg-i-day') s.day = el.value;
        else if (el.id === 'reg-i-sheet') { setBusy(true); try { await inspect(el.value); s.busy = false; paint(); } catch (err) { s.error = errorTextOf(err); s.busy = false; paint(); } }
        else if (el.dataset && el.dataset.regPick !== undefined) s.picks[el.dataset.regPick] = el.value;
        else if (el.dataset && el.dataset.regMonth !== undefined) { const col = Number(el.dataset.regMonth); if (el.checked) s.include.add(col); else s.include.delete(col); }
    });
    overlay.addEventListener('input', (event) => { if (event.target.id === 'reg-i-paste') s.pasteText = event.target.value; });
    overlay.addEventListener('paste', (event) => { if (event.target.id !== 'reg-i-paste') return; setTimeout(() => { s.pasteText = event.target.value; if (s.pasteText.trim() && !s.busy) pasteGo(); }, 50); });
    overlay.addEventListener('dragover', (event) => { const zone = event.target.closest && event.target.closest('#reg-i-drop'); if (zone) { event.preventDefault(); zone.classList.add('wp-imp-drop-over'); } });
    overlay.addEventListener('dragleave', (event) => { const zone = event.target.closest && event.target.closest('#reg-i-drop'); if (zone) zone.classList.remove('wp-imp-drop-over'); });
    overlay.addEventListener('drop', (event) => {
        const zone = event.target.closest && event.target.closest('#reg-i-drop');
        if (!zone) return;
        event.preventDefault();
        zone.classList.remove('wp-imp-drop-over');
        chooseFile(event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]);
    });
    paint();
}
})();
