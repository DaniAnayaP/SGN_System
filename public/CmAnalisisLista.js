// ---------------------------------------------------------------------------
// Cadena de Suministro › Centro de Distribución › Cargas Manuales › Análisis Registros Manuales (Daniel, 2026-11-25, «Sí, empieza el Análisis»): la lista de análisis y el botón «＋ Agregar nuevo análisis».
// Cada análisis nuevo es una pantalla más del menú (debajo de esta) con su diseño de columnas y sus versiones (archivos extraídos). Tabla estándar; los botones son del árbol (colAnCrearAuth).
// Un análisis nunca se borra: se desactiva (deja de salir en el menú).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const TABLE = 'analisis';
const COLUMNS = ['colAnNombre', 'colAnArea', 'colAnOrigen', 'colAnCreador', 'colAnQuienVe', 'colAnRegistros', 'colAnColumnas', 'colAnUltimaVersion', 'colAnVersiones', 'colAnEstado'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const regName = (r) => r.name || t(r.nameKey);
// los archivos que consulta el análisis; con lista propia (Daniel, 2026-12-03) va primero «Mi lista»
// «De otro análisis» (Daniel, 2026-12-04): los análisis de donde trae columnas (@an:<id> o @an:<id>:<versión>) salen al final, con su nombre
const anNamesOf = (a) => [...new Set(((a.design && a.design.columns) || []).map((c) => /^@an:(\d+)/.exec(String(c.registry || ''))).filter(Boolean).map((m) => Number(m[1])))].map((id) => { const o = st.analyses.find((x) => x.id === id); return o ? o.name : t('main.anRelGone'); });
const regsOf = (a) => [...(a.design.baseRegistry === '@lista' ? [t('main.anLlListMenu')] : []), ...(a.design.registries || []).map((k) => { const r = st.registries.find((x) => x.key === k); return r ? regName(r) : k; }), ...anNamesOf(a)];

// area: 'centralizado' | 'especifico' = la lista trae SOLO los análisis de esa área; '' = todos (st.analyses siempre trae todos: «De otro análisis», copiar y los nombres necesitan verlos aunque sean de la otra área)
const AREAS = ['centralizado', 'especifico'];
const st = { analyses: [], registries: [], canCreate: false, text: '', area: '' };
const wrapper = () => document.querySelector(`[data-table-id="${TABLE}"]`);
const table = () => wrapper().querySelector('table.data-table');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        const opened = new URLSearchParams(location.search); // la dirección con que se abrió (syncUrl la acomoda enseguida)
        st.area = resolveArea(opened);
        syncUrl();
        await load();
        openNewFromMenu(opened);
        // al cambiar de área arriba (Centralizados ⇄ Específicos) la lista se actualiza al momento, sin tener que elegir otra opción del menú
        // (solo cuenta un cambio de verdad del área de arriba: el evento sale también al cambiar el idioma o releer el menú, y no debe pisar el ?area= con que se abrió la pantalla)
        let topArea = Dashboard.activeAnalysisArea ? Dashboard.activeAnalysisArea() : '';
        document.addEventListener('dashboard:area-changed', () => {
            const active = Dashboard.activeAnalysisArea ? Dashboard.activeAnalysisArea() : '';
            if (active === topArea) return;
            topArea = active;
            if (!AREAS.includes(active) || active === st.area) return;
            st.area = active; syncUrl(); draw();
        });
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', () => { st.text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase(); draw(); });
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', () => { st.text = ''; draw(); });
    } catch (err) {
        console.error('Análisis Registros Manuales: failed to initialize', err);
    }
})();

async function load() {
    try {
        const res = await fetch(API, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const body = await res.json();
        st.analyses = body.analyses || []; st.registries = body.registries || []; st.canCreate = !!body.canCreate;
        draw();
    } catch (err) {
        console.error('Análisis: failed to load', err);
        Dashboard.showToast(t('main.anLoadError'), 'error');
    }
}
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function iconBtn(icon, key, helpKey, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey); btn.setAttribute('aria-label', t(key)); btn.title = t(key);
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
// Cada área lista SOLO sus análisis (Daniel, 2026-12-08, «¿por qué en Centralizados me aparece Análisis si no tengo ninguno ahí?»). El área llega en la dirección (?area=: la ponen «Todos los análisis» y «＋ Nuevo análisis» de cada área);
// sin ella, la que esté elegida en la barra de arriba (Panel, accesos viejos); sin ninguna de las dos (otra sección), la lista trae todos como antes.
function resolveArea(params) {
    const fromUrl = params.get('area');
    if (AREAS.includes(fromUrl)) return fromUrl;
    const active = Dashboard.activeAnalysisArea ? Dashboard.activeAnalysisArea() : '';
    return AREAS.includes(active) ? active : '';
}
// La dirección queda con ?area= del área que se ve (así recargar o volver a esta página mantiene el área, y el menú marca «Todos los análisis» de esa área) y sin ?nuevo=1 (la ventana de alta ya se pidió).
function syncUrl() {
    const params = new URLSearchParams(location.search);
    params.delete('nuevo');
    if (st.area) params.set('area', st.area); else params.delete('area');
    const query = params.toString();
    const next = `${location.pathname}${query ? `?${query}` : ''}`;
    if (next === `${location.pathname}${location.search}`) return;
    history.replaceState(null, '', next);
    if (Dashboard.refreshPageChrome) Dashboard.refreshPageChrome(); // el menú lateral marca su opción y la ruta de acceso se calcula con la dirección nueva
}
const areaOf = (a) => (a.area === 'centralizado' ? 'centralizado' : 'especifico');
const inArea = (a) => !st.area || areaOf(a) === st.area;
function visible() {
    const own = st.analyses.filter(inArea);
    if (!st.text) return own;
    return own.filter((a) => `${a.name} ${t(`main.anArea_${areaOf(a)}`)} ${seesText(a)} ${regsOf(a).join(' ')}`.toLowerCase().includes(st.text));
}
// «Quién lo ve»: un Centralizado se recorta por el Sitio (y el Centro de costos si lo liga); mientras no tenga el Sitio ligado, falta ligarlo.
// Un Específico (pieza 4) lo ve quien tenga el área en su árbol o, si se compartió con personas y puestos, solo ellos (AnCompartir.js arma el texto).
function seesText(a) {
    if (a.area !== 'centralizado') return window.AnCompartir ? window.AnCompartir.seesText(a) : t('main.anSees_especifico');
    const sf = a.design && a.design.systemFilters;
    return t(!sf ? 'main.anSees_centralUnlinked' : (sf.costCenter ? 'main.anSees_centralSiteCc' : 'main.anSees_centralSite'));
}
// «Origen» y «Quién lo creó» (Daniel, 2026-12-11, pieza c): de dónde le llegó el análisis a quien lo ve. Lo creó ella/él, se lo compartió alguien (con la fecha en que se lo compartieron), es del área (Centralizado, o Específico abierto a quien tenga el área)
// o lo ve por ser administración. El servidor manda isMine / sharedBy / sharedAt (solo en esta lista).
function originText(a) {
    if (a.isMine) return t('main.anOrigin_mine');
    if (a.sharedBy) return t('main.anOrigin_shared', { name: a.sharedBy, date: Dashboard.formatLocalDate(a.sharedAt, 'dmy') || '—' });
    if (a.area === 'centralizado' || a.shareMode !== 'personas') return t('main.anOrigin_area');
    return t('main.anOrigin_admin');
}
// «¿Quién lo ve?» (pieza c): a quien creó el análisis o lo administra se le suma el enlace «Matriz de accesos» (quién lo tiene y desde cuándo); a quien lo recibió compartido solo le sale el resumen «N personas · N puestos», sin nombres ni enlace
function seesCell(a) {
    const td = cell('colAnQuienVe', seesText(a));
    if (a.canMatrix) {
        const link = document.createElement('a');
        link.href = `CmMatrizAccesos.html?kind=analysis&ref=${encodeURIComponent(a.id)}`;
        link.className = 'an-link mx-open-link';
        link.dataset.helpKey = 'mxOpenLink';
        link.textContent = t('main.mxOpenLink');
        td.append(document.createTextNode(' · '), link);
    }
    return td;
}
function draw() {
    const tbl = table();
    if (!tbl.dataset.colInit) {
        const row = tbl.tHead.rows[0] || tbl.tHead.insertRow();
        row.textContent = '';
        const th = (col, group, key, cls) => { const el = document.createElement('th'); el.dataset.col = col; if (group) el.dataset.group = group; el.dataset.i18n = key; el.textContent = t(key); if (cls) el.className = cls; return el; };
        COLUMNS.forEach((k) => row.appendChild(th(k, 'menu.cmAnalisisRegistros', `main.${k}`)));
        row.appendChild(th('actions', null, 'main.colActions'));
    }
    const tbody = tbl.tBodies[0];
    tbody.innerHTML = '';
    visible().forEach((a) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = a.id;
        const name = document.createElement('td');
        name.dataset.col = 'colAnNombre';
        const link = document.createElement('a');
        link.href = `CmAnalisis.html?id=${a.id}`; link.textContent = a.name; link.className = 'an-link'; link.dataset.helpKey = 'anOpen';
        name.appendChild(link);
        const last = a.lastExtraction;
        const lastCell = document.createElement('td');
        lastCell.dataset.col = 'colAnUltimaVersion';
        if (last) { lastCell.appendChild(document.createTextNode(`v${last.version} · `)); const when = document.createElement('span'); Dashboard.renderTimeStamp(when, last.createdAt); lastCell.appendChild(when); } else lastCell.textContent = '—';
        const status = document.createElement('td');
        status.dataset.col = 'colAnEstado';
        status.innerHTML = `<span class="reg-pill reg-pill-${a.status === 'active' ? 'ok' : 'off'}">${esc(t(`main.anStatus_${a.status}`))}</span>`;
        const actions = document.createElement('td');
        actions.dataset.col = 'actions';
        actions.className = 'admin-table-actions';
        actions.appendChild(iconBtn('bx-right-arrow-alt', 'main.anOpen', 'anOpen', () => { location.href = `CmAnalisis.html?id=${a.id}`; }));
        const history = iconBtn('bx-history', 'main.changeHistoryTitleRecord', 'changeHistory', () => Dashboard.openChangeHistory(TABLE, a.id));
        actions.appendChild(history);
        // «Compartir» (pieza 4): solo para quien creó el análisis o un administrador, y solo en los Específicos (el servidor manda `canShare`)
        if ((a.canShare || a.canShareOut) && window.AnCompartir) actions.appendChild(iconBtn('bx-share-alt', 'main.anShareOpen', 'anShareBtn', () => openShare(a)));
        // «Cambiar de área» (pieza 5): solo para quien creó el análisis o un administrador; antes de guardar avisa a cuántas personas les cambia lo que ven
        if (a.canChangeArea && window.AnCambiarArea && window.AnCompartir) actions.appendChild(iconBtn('bx-transfer', 'main.anAreaOpen', 'anAreaBtn', () => openArea(a)));
        if (st.canCreate) {
            actions.appendChild(iconBtn('bx-edit', 'main.anRename', 'anRename', () => openRename(a)));
            actions.appendChild(iconBtn(a.status === 'active' ? 'bx-hide' : 'bx-show', a.status === 'active' ? 'main.anDeactivate' : 'main.anActivate', 'anToggle', () => toggle(a)));
        }
        // «Área» y «Quién lo ve» (Daniel, 2026-12-07, piezas 2, 3 y 4): Centralizado dice por qué se recorta (Sitio, Sitio y Centro de costos, o que falta ligarlo); Específico dice quien tenga el área o con cuántas personas y puestos se compartió
        tr.append(
            name,
            cell('colAnArea', t(`main.anArea_${a.area === 'centralizado' ? 'centralizado' : 'especifico'}`)),
            cell('colAnOrigen', originText(a)),
            cell('colAnCreador', a.createdBy),
            seesCell(a),
            cell('colAnRegistros', regsOf(a).join(' · ')),
            cell('colAnColumnas', ((a.design.legacy === false || !(a.design.consulted || []).length) && a.design.columns ? a.design.columns : (a.design.consulted || [])).length, 'col-num'), lastCell, cell('colAnVersiones', a.extractionsCount, 'col-num'), status, actions,
        );
        tbody.appendChild(tr);
    });
    if (!tbody.querySelector('tr')) {
        const tr = document.createElement('tr'); const td = document.createElement('td');
        td.className = 'data-table-empty-cell'; td.colSpan = COLUMNS.length + 1;
        const inner = document.createElement('div'); inner.className = 'data-table-empty-inner';
        // el área no tiene ningún análisis (no es que la búsqueda no encontró): lo dice y, con el botón «Crear análisis», deja a un clic el alta de su primer análisis
        const areaEmpty = !!st.area && !st.text && !st.analyses.some(inArea);
        inner.textContent = t(areaEmpty ? `main.anEmpty_${st.area}` : 'main.emptyStateText');
        if (areaEmpty && st.canCreate) {
            const add = document.createElement('button'); add.type = 'button'; add.className = 'btn'; add.dataset.helpKey = 'anNew'; add.style.marginTop = '12px';
            add.textContent = `＋ ${t('main.anNew')}`;
            add.addEventListener('click', () => openCreate(st.area));
            inner.appendChild(document.createElement('br')); inner.appendChild(add);
        }
        td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
    }
    if (!tbl.dataset.colInit && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper(), 0);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE);
    wrapper().setAttribute('data-help-key', 'anTable');
    if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(TABLE, { getTitle: () => `${t('menu.cmAnalisisRegistros')}_${Dashboard.fileStamp()}` });
}
// La opción «＋ Agregar nuevo análisis» del menú lateral abre esta pantalla con ?nuevo=1: se muestra la ventana de alta (solo con el botón «Crear análisis»); syncUrl ya quitó ?nuevo=1 de la dirección y dejó el ?area= del área.
function openNewFromMenu(params) {
    if (params.get('nuevo') !== '1') return;
    const area = params.get('area');
    if (st.canCreate) openCreate(AREAS.includes(area) ? area : '');
}
function errorText(body) {
    const code = body && body.code;
    return ['AN_NAME_REQUIRED', 'AN_NAME_TAKEN', 'AN_AREA', 'AN_CENTRAL_SPECIFIC', 'DESIGN_REGISTRIES', 'AN_FORBIDDEN', 'AN_INACTIVE', 'BASE_KEY', 'COL_NOT_FOUND', 'LIST_EMPTY', 'LIST_TOO_MANY_ROWS', 'LIST_TOO_MANY_COLS'].includes(code) ? t(`main.anErr_${code}`) : t('admin.saveError');
}
function modal(html, onReady) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}
// «＋ Agregar nuevo análisis»: la ventana de alta en tres pestañas (Crear · Datos de relación · Previsualización) vive en AnNuevo.js (Daniel, 2026-12-03). Las llaves salen de un archivo (como desde 2026-11-26) o de una lista propia que la persona carga.
function openCreate(area) { return window.AnNuevo.open({ analyses: st.analyses, modal, errorText, area }); }
function openShare(a) {
    window.AnCompartir.open({
        analysis: a,
        modal,
        onSaved: (saved) => {
            if (!saved) return;
            a.shareMode = saved.shareMode; a.share = saved.share; a.canShare = saved.canShare;
            draw();
        },
    });
}
function openArea(a) {
    window.AnCambiarArea.open({
        analysis: a,
        modal,
        onSaved: (saved) => {
            if (!saved) return;
            a.area = saved.area; a.shareMode = saved.shareMode; a.share = saved.share; a.canShare = saved.canShare; a.canChangeArea = saved.canChangeArea;
            draw();
            if (Dashboard.refreshAnalysesMenu) Dashboard.refreshAnalysesMenu(); // el análisis pasa de una área del menú a la otra
        },
    });
}
function openRename(a) {
    modal(`<h3>${esc(t('main.anRename'))}</h3><label for="an-r-name">${esc(t('main.anName'))}</label><input type="text" id="an-r-name" data-help-key="analisis_renameName" maxlength="80" value="${esc(a.name)}" autocomplete="off">
        <p class="admin-error" id="an-r-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_renameGo">${esc(t('main.anRename'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay) => {
        overlay.querySelector('[data-an-go]').addEventListener('click', async (event) => {
            const btn = event.currentTarget; btn.disabled = true;
            try {
                const res = await fetch(`${API}/${a.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: overlay.querySelector('#an-r-name').value }) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                location.reload(); // el menú trae el nombre nuevo
            } catch (e) { btn.disabled = false; const el = overlay.querySelector('#an-r-error'); el.textContent = errorText(e.body); el.hidden = false; }
        });
    });
}
async function toggle(a) {
    try {
        const res = await fetch(`${API}/${a.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: a.status === 'active' ? 'inactive' : 'active' }) });
        if (!res.ok) throw new Error('failed');
        location.reload(); // sale del menú (o vuelve a salir)
    } catch (err) { Dashboard.showToast(t('admin.saveError'), 'error'); }
}
})();
