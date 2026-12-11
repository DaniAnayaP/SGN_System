// ---------------------------------------------------------------------------
// Análisis › Compartidos › Todos los compartidos (Daniel, 2026-12-11, «Sí a las recomendaciones»): la tabla de TODO lo que otras personas me compartieron —registros y análisis Específicos, a mi nombre o al de mi puesto—, un renglón por elemento:
// su nombre (abre el elemento), si es Registro o Análisis, quién lo compartió, desde cuándo, cómo me llegó (a mí / por mi puesto y cuál) y si ya lo abrí (Nuevo / Abierto).
// Es una lista DERIVADA de solo lectura (nada se captura ni se edita aquí; el historial de cada elemento vive en su propio registro o análisis, por eso la tabla no lleva «Historial»). Los datos salen de GET /api/business/shared (server.js),
// que ya entrega el recorte con las MISMAS reglas de siempre (árbol, listas de «Compartir», análisis armados con un registro que no veo): si me quitan el acceso, el renglón desaparece al volver a leer. No hay filtro de sitios.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/shared';
const TABLE = 'compartidos';
const t = (key, params) => Dashboard.t(key, params);
const st = { items: [], text: '', type: '', by: '' };
const wrapper = () => document.querySelector(`[data-table-id="${TABLE}"]`);
const table = () => wrapper().querySelector('table.data-table');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        // esta pantalla es de Análisis › Compartidos: al cambiar de área arriba se cierra (a Panel) como las demás
        if (Dashboard.setScreenArea) Dashboard.setScreenArea('an-compartidos');
        const bar = document.getElementById('filter-bar');
        bar?.addEventListener('data-table:filter-apply', readFilters);
        bar?.addEventListener('data-table:filter-clear', readFilters);
        document.addEventListener('dashboard:language-changed', () => { fillByOptions(); draw(); });
        await load();
    } catch (err) {
        console.error('Compartidos: failed to initialize', err);
    }
})();

async function load() {
    try {
        const res = await fetch(API, { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error('load failed');
        const body = await res.json();
        st.items = Array.isArray(body.items) ? body.items : [];
        fillByOptions();
        draw();
    } catch (err) {
        console.error('Compartidos: failed to load', err);
        Dashboard.showToast(t('main.shLoadError'), 'error');
    }
}
// lo que dicen los campos del panel de filtros (el motor de tablas los guarda y los repone en las búsquedas guardadas, por su id)
function readFilters() {
    st.text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
    st.type = document.getElementById('sh-filter-type')?.value || '';
    st.by = document.getElementById('sh-filter-by')?.value || '';
    draw();
}
// «Compartido por»: las personas que me compartieron algo, en orden alfabético; se conserva la que estaba elegida
function fillByOptions() {
    const select = document.getElementById('sh-filter-by');
    if (!select) return;
    const keep = select.value;
    const names = [...new Set(st.items.map((i) => i.by).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    select.textContent = '';
    const all = document.createElement('option');
    all.value = '';
    all.textContent = t('main.shFilterAll');
    select.appendChild(all);
    names.forEach((name) => { const o = document.createElement('option'); o.value = name; o.textContent = name; select.appendChild(o); });
    select.value = names.includes(keep) ? keep : '';
    st.by = select.value;
}
const hrefOf = (item) => (item.kind === 'analysis' ? `CmAnalisis.html?id=${encodeURIComponent(item.ref)}` : `CmRegistrosInformacion.html?registry=${encodeURIComponent(item.ref)}`);
// «A mí» / «Por mi puesto: Gerente de Almacén» / «A mí y por mi puesto: …»
function viaText(item) {
    if (item.via === 'position') return t('main.shVia_position', { name: (item.positions || []).join(', ') });
    if (item.via === 'both') return t('main.shVia_both', { name: (item.positions || []).join(', ') });
    return t('main.shVia_user');
}
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function buildRow(item) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = `${item.kind}:${item.ref}`;
    if (item.isNew) tr.classList.add('sh-row-new');
    const name = document.createElement('td');
    name.dataset.col = 'colShNombre';
    const link = document.createElement('a');
    link.href = hrefOf(item);
    link.textContent = item.name || '—';
    name.appendChild(link);
    const since = document.createElement('td');
    since.dataset.col = 'colShDesde';
    if (item.at) Dashboard.renderTimeStamp(since, item.at); else since.textContent = '—';
    const state = document.createElement('td');
    state.dataset.col = 'colShEstado';
    const pill = document.createElement('span');
    pill.className = `sh-state${item.isNew ? '' : ' sh-state-seen'}`;
    if (item.isNew) { const dot = document.createElement('i'); dot.className = 'sh-dot'; dot.setAttribute('aria-hidden', 'true'); pill.appendChild(dot); }
    pill.append(t(item.isNew ? 'main.shStatus_new' : 'main.shStatus_seen'));
    state.appendChild(pill);
    const actions = document.createElement('td');
    actions.dataset.col = 'actions';
    const open = document.createElement('a');
    open.href = hrefOf(item);
    open.className = 'admin-icon-btn';
    open.setAttribute('data-help-key', 'sharedTable');
    open.setAttribute('aria-label', t('main.shOpenOne', { name: item.name || '' }));
    open.title = t('main.shOpen');
    open.innerHTML = '<i class="bx bx-link-external" aria-hidden="true"></i>';
    actions.appendChild(open);
    tr.append(name, cell('colShTipo', t(`main.shType_${item.kind}`)), cell('colShPor', item.by), since, cell('colShComo', viaText(item)), state, actions);
    return tr;
}
function visible() {
    return st.items.filter((i) => (!st.type || i.kind === st.type) && (!st.by || i.by === st.by)
        && (!st.text || SearchSyntax.matches('contains', st.text, [i.name, i.by, t(`main.shType_${i.kind}`), viaText(i)].filter(Boolean).join(' ').toLowerCase())));
}
function draw() {
    const tbody = table().tBodies[0];
    tbody.textContent = '';
    const list = visible();
    list.forEach((item) => tbody.appendChild(buildRow(item)));
    if (!list.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.className = 'data-table-empty-cell';
        td.colSpan = table().querySelectorAll('thead th').length;
        const inner = document.createElement('div');
        inner.className = 'data-table-empty-inner';
        inner.textContent = t(st.items.length ? 'main.emptyStateText' : 'main.shEmptyText');
        td.appendChild(inner);
        tr.appendChild(td);
        tbody.appendChild(tr);
    }
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE);
}
})();
