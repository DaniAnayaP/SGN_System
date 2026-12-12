// ---------------------------------------------------------------------------
// Análisis › Registros › «Todos mis registros» (Daniel, 2026-12-11): UNA lista con todos los registros y todos los análisis que esta persona puede ver o creó. Un renglón por elemento: nombre (abre el elemento), si es Registro o Análisis, el área
// (Centralizado / Específico), el origen (lo creé yo / me lo compartió… / del área / administración), quién lo creó, quién lo ve, si se recorta por Sitio y cuándo se creó, más las 13 columnas de Control Interno.
// Es una lista DERIVADA de solo lectura: nada se captura aquí y el historial de cada elemento vive en el propio registro o análisis (por eso la tabla no lleva «Historial»). Los datos salen de GET /api/business/all-items (server.js), que ya trae
// SOLO lo que esta persona puede ver con las reglas de siempre (árbol, listas de «Compartir», análisis armados con un registro que no ve): lo privado de otra persona no llega a esta página. Los renglones se arman con TodosRegistrosRows.js.
// Los botones de cada renglón son los de siempre de cada elemento (Compartir, Cambiar de área, Matriz de accesos) y los muestra el servidor según el permiso; aquí solo abren las mismas ventanas de AnCompartir / RegCompartir / AnCambiarArea / RegCambiarArea.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/all-items';
const TABLE = 'todos-registros';
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = { rows: [], text: '', type: '', area: '', origin: '' };
const wrapper = () => document.querySelector(`[data-table-id="${TABLE}"]`);
const table = () => wrapper().querySelector('table.data-table');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        // esta pantalla es de Análisis › Registros: al cambiar de área arriba se cierra (a Panel) como las demás
        if (Dashboard.setScreenArea) Dashboard.setScreenArea('an-registros');
        const bar = document.getElementById('filter-bar');
        bar?.addEventListener('data-table:filter-apply', readFilters);
        bar?.addEventListener('data-table:filter-clear', readFilters);
        document.addEventListener('dashboard:language-changed', draw);
        await load();
    } catch (err) {
        console.error('Todos mis registros: failed to initialize', err);
    }
})();

const nameOf = (row) => row.name || (row.nameKey ? t(row.nameKey) : '') || '';
async function load() {
    try {
        const res = await fetch(API, { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error('load failed');
        const body = await res.json();
        st.rows = window.TodosRegistrosRows.build(body.items);
        draw();
    } catch (err) {
        console.error('Todos mis registros: failed to load', err);
        Dashboard.showToast(t('main.tmLoadError'), 'error');
    }
}
// lo que dicen los campos del panel de filtros (el motor de tablas los guarda y los repone en las búsquedas guardadas, por su id)
function readFilters() {
    st.text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
    st.type = document.getElementById('tm-filter-type')?.value || '';
    st.area = document.getElementById('tm-filter-area')?.value || '';
    st.origin = document.getElementById('tm-filter-origin')?.value || '';
    draw();
}
// ---- los textos de cada renglón (el servidor manda datos; aquí se dicen en el idioma de la pantalla) ----
const typeText = (row) => t(`main.shType_${row.kind}`);
const areaText = (row) => t(`main.regArea_${row.area}`);
function originText(row) {
    const o = row.origin;
    if (o.type === 'mine') return t('main.anOrigin_mine');
    if (o.type === 'shared') return t('main.anOrigin_shared', { name: o.by || '—', date: (o.at && Dashboard.formatLocalDate(o.at, 'dmy')) || '—' });
    return t(o.type === 'admin' ? 'main.anOrigin_admin' : 'main.anOrigin_area');
}
function creatorText(row) { return row.createdBy || (row.isBuiltin ? t('main.tmCreatorSystem') : ''); }
function seesText(row) {
    const s = row.sees;
    if (s.type === 'central') return t('main.regSees_centralizado');
    if (s.type === 'central-site') return t('main.anSees_centralSite');
    if (s.type === 'central-site-cc') return t('main.anSees_centralSiteCc');
    if (s.type === 'central-unlinked') return t('main.anSees_centralUnlinked');
    if (s.type === 'open') return t('main.anSees_especifico');
    if (s.type === 'private') return t('main.anSees_soloCreador');
    return [s.users ? t(s.users === 1 ? 'main.anSees_u1' : 'main.anSees_uN', { n: s.users }) : '', s.positions ? t(s.positions === 1 ? 'main.anSees_p1' : 'main.anSees_pN', { n: s.positions }) : ''].filter(Boolean).join(' · ');
}
const siteText = (row) => (row.site === 'site' ? t('main.anSees_centralSite') : row.site === 'site-cc' ? t('main.anSees_centralSiteCc') : '');
function haystack(row) {
    return [nameOf(row), typeText(row), areaText(row), originText(row), creatorText(row), seesText(row), siteText(row)].filter(Boolean).join(' ').toLowerCase();
}
function visible() {
    return st.rows.filter((r) => (!st.type || r.kind === st.type) && (!st.area || r.area === st.area) && (!st.origin || r.origin.type === st.origin)
        && (!st.text || SearchSyntax.matches('contains', st.text, haystack(r))))
        .sort((x, y) => nameOf(x).localeCompare(nameOf(y), undefined, { sensitivity: 'base' }) || (x.kind < y.kind ? -1 : 1));
}
// ---- el renglón ----
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function iconBtn(icon, label, helpKey, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey); btn.setAttribute('aria-label', label); btn.title = label;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
function buildRow(row) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = row.id;
    const label = nameOf(row) || '—';
    const sys = row.sys || {};
    window.TodosRegistrosRows.SYSTEM_KEYS.forEach((k) => tr.appendChild(cell(k, sys[k], 'col-system')));
    const name = document.createElement('td');
    name.dataset.col = 'colTmNombre';
    const link = document.createElement('a');
    link.href = row.href; link.textContent = label; link.className = 'an-link'; link.dataset.helpKey = 'tmOpen';
    name.appendChild(link);
    if (row.status !== 'active' || row.obsolete) { const pill = document.createElement('span'); pill.className = 'reg-pill reg-pill-off'; pill.textContent = t(row.obsolete ? 'main.tmStatus_obsolete' : 'main.tmStatus_inactive'); name.append(' ', pill); }
    tr.appendChild(name);
    tr.appendChild(cell('colTmTipo', typeText(row)));
    tr.appendChild(cell('colTmArea', areaText(row)));
    tr.appendChild(cell('colTmOrigen', originText(row)));
    tr.appendChild(cell('colTmCreador', creatorText(row)));
    const sees = cell('colTmQuienVe', seesText(row));
    // a quien creó el Específico o lo administra se le suma el enlace a la Matriz de accesos; quien lo recibió compartido solo ve el resumen (sin nombres ni enlace)
    if (row.canMatrix) {
        const m = document.createElement('a');
        m.href = `CmMatrizAccesos.html?kind=${row.kind}&ref=${encodeURIComponent(row.ref)}`; m.className = 'an-link mx-open-link'; m.dataset.helpKey = 'tmMatrix'; m.textContent = t('main.mxOpenLink');
        m.setAttribute('aria-label', t('main.tmMatrixOne', { name: label }));
        sees.append(document.createTextNode(' · '), m);
    }
    tr.appendChild(sees);
    tr.appendChild(cell('colTmSitio', siteText(row)));
    const created = document.createElement('td');
    created.dataset.col = 'colTmCreado';
    if (row.createdAt) Dashboard.renderTimeStamp(created, row.createdAt); else created.textContent = '—';
    tr.appendChild(created);
    const actions = document.createElement('td');
    actions.dataset.col = 'actions'; actions.className = 'admin-table-actions';
    const open = document.createElement('a');
    open.href = row.href; open.className = 'admin-icon-btn'; open.setAttribute('data-help-key', 'tmOpen');
    open.setAttribute('aria-label', t('main.tmOpenOne', { name: label })); open.title = t('main.tmOpenOne', { name: label });
    open.innerHTML = '<i class="bx bx-right-arrow-alt" aria-hidden="true"></i>';
    actions.appendChild(open);
    // «Compartir» y «Cambiar de área»: solo quien creó el elemento o la administración (el servidor manda canShare / canChangeArea); con las mismas ventanas de siempre
    if (row.canShare && row.area === 'especifico') actions.appendChild(iconBtn('bx-share-alt', t('main.tmShareOne', { name: label }), 'tmShare', () => openShare(row)));
    if (row.canChangeArea) actions.appendChild(iconBtn('bx-shuffle', t('main.tmAreaOne', { name: label }), 'tmArea', () => openArea(row)));
    tr.appendChild(actions);
    return tr;
}
function draw() {
    const tbody = table().tBodies[0];
    tbody.textContent = '';
    const list = visible();
    list.forEach((row) => tbody.appendChild(buildRow(row)));
    if (!list.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.className = 'data-table-empty-cell';
        td.colSpan = table().querySelectorAll('thead th').length;
        const inner = document.createElement('div');
        inner.className = 'data-table-empty-inner';
        inner.textContent = t(st.rows.length ? 'main.emptyStateText' : 'main.tmEmptyText');
        td.appendChild(inner);
        tr.appendChild(td);
        tbody.appendChild(tr);
    }
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE);
}
// ---- las ventanas de siempre ----
function modal(html, onReady) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-an-close],[data-reg-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}
// al guardar se vuelve a pedir la lista al servidor (cambia quién lo ve y, en un cambio de área, qué botones le tocan)
const refresh = async () => { try { await load(); } catch (err) { console.error('Todos mis registros: no se pudo refrescar', err); } };
function openShare(row) {
    if (row.kind === 'registry') { if (window.RegCompartir) window.RegCompartir.open({ registry: row.item, modal, onSaved: refresh }); return; }
    if (window.AnCompartir) window.AnCompartir.open({ analysis: row.item, modal, onSaved: refresh });
}
function openArea(row) {
    if (row.kind === 'registry') { if (window.RegCambiarArea) window.RegCambiarArea.open({ registry: row.item, modal, onSaved: () => { refresh(); if (Dashboard.refreshRegistriesMenu) Dashboard.refreshRegistriesMenu(); } }); return; }
    if (window.AnCambiarArea && window.AnCompartir) window.AnCambiarArea.open({ analysis: row.item, modal, onSaved: () => { refresh(); if (Dashboard.refreshAnalysesMenu) Dashboard.refreshAnalysesMenu(); } });
}
})();
