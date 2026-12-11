// ---------------------------------------------------------------------------
// Análisis › Específicos / Registros › Matriz de accesos (Daniel, 2026-12-11, pieza c, «Sí a las recomendaciones»): quién tiene —o tuvo— acceso a cada registro y análisis ESPECÍFICO, la misma pantalla para los dos.
// Arriba, la matriz: un renglón por elemento que la persona creó (la administración: todos) y una columna por cada persona o puesto con quien se compartió (solo las que lo tienen o lo tuvieron); cada celda dice «desde …», «quitado …» o «—».
// Abajo, el historial de altas y bajas de «Compartir» (tabla estándar de solo lectura: se arma del historial de accesos que guarda el servidor, por eso no lleva «Historial» propio).
// Todo lo decide el servidor (GET /api/business/access-matrix): quien no creó ni administra un elemento no lo ve aquí, y quien lo recibió compartido nunca ve los nombres de los demás.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/access-matrix';
const TABLE = 'matriz-accesos';
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const st = { data: null, type: '', text: '', only: '' };
const histWrapper = () => document.querySelector(`[data-table-id="${TABLE}"]`);
const histTable = () => histWrapper().querySelector('table.data-table');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        // ?kind=registry|analysis&ref=… (los enlaces de la lista de análisis y de la barra de cada registro): solo ese elemento, con un aviso para volver a ver todos
        const params = new URLSearchParams(location.search);
        const kind = params.get('kind');
        const ref = params.get('ref');
        st.only = (kind === 'registry' || kind === 'analysis') && ref ? `${kind}:${ref}` : '';
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', readFilters);
        bar?.addEventListener('data-table:filter-clear', readFilters);
        document.addEventListener('dashboard:language-changed', drawAll);
        await load();
    } catch (err) {
        console.error('Matriz de accesos: failed to initialize', err);
    }
})();

async function load() {
    try {
        const res = await fetch(API, { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error('load failed');
        st.data = await res.json();
        drawAll();
    } catch (err) {
        console.error('Matriz de accesos: failed to load', err);
        Dashboard.showToast(t('main.mxLoadError'), 'error');
    }
}
// lo que dicen los campos del panel de filtros (el motor de tablas los guarda y los repone en las búsquedas guardadas, por su id)
function readFilters() {
    st.text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    st.type = $('mx-filter-type')?.value || '';
    drawAll();
}

const itemKey = (item) => `${item.kind}:${item.ref}`;
const subjectName = (sub) => sub.name || t('main.mxUnknownSubject');
const fmtDate = (value) => Dashboard.formatLocalDate(value, 'dmy') || '—';
const hrefOf = (item) => (item.kind === 'analysis' ? `CmAnalisis.html?id=${encodeURIComponent(item.ref)}` : `CmRegistrosInformacion.html?registry=${encodeURIComponent(item.ref)}`);
const matches = (text, ...parts) => SearchSyntax.matches('contains', text, parts.filter(Boolean).join(' ').toLowerCase());
const stamp = (value, by) => [Dashboard.timeStampTitle(value), by ? t('main.mxBy', { name: by }) : ''].filter(Boolean).join(' · ');

// Los renglones y las columnas que se ven con los filtros de hoy. Una columna solo existe si alguno de los renglones que se ven tiene o tuvo a esa persona o puesto. Con texto: si coincide con alguna persona o puesto, solo esas
// columnas (y los renglones que las tienen o cuyo nombre coincide); si no, solo los renglones cuyo nombre (o quien lo creó) coincide.
function view() {
    const data = st.data;
    const byKey = new Map(data.subjects.map((s) => [s.key, s]));
    let items = data.items.filter((i) => (!st.type || i.kind === st.type) && (!st.only || itemKey(i) === st.only));
    const keys = new Set();
    items.forEach((i) => Object.keys(i.cells).forEach((k) => keys.add(k)));
    let cols = [...keys].map((k) => byKey.get(k)).filter(Boolean);
    if (st.text) {
        const hit = cols.filter((s) => matches(st.text, subjectName(s), s.kind === 'position' ? t('main.mxPosition') : ''));
        if (hit.length) {
            const hitKeys = new Set(hit.map((s) => s.key));
            cols = hit;
            items = items.filter((i) => matches(st.text, i.name) || Object.keys(i.cells).some((k) => hitKeys.has(k)));
        } else {
            items = items.filter((i) => matches(st.text, i.name, i.createdBy));
            const left = new Set();
            items.forEach((i) => Object.keys(i.cells).forEach((k) => left.add(k)));
            cols = cols.filter((s) => left.has(s.key)); // solo las columnas de los renglones que quedan
        }
    }
    cols.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'user' ? -1 : 1) || subjectName(a).localeCompare(subjectName(b)));
    items = items.slice().sort((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind));
    return { items, cols };
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

function drawAll() {
    if (!st.data) return;
    drawOnlyChip();
    drawPrivNotice();
    drawMatrix();
    drawHistory();
}

// «Privados por omisión» (Daniel, 2026-12-11, pieza b): solo la administración del cliente ve el aviso de cuántos análisis Específicos de antes siguen abiertos a toda persona con el área; el botón abre la lista (AnPasarPrivados.js)
// donde se revisa quién los ve y se pasan a privados los que se elijan. Nada se cambia solo.
function drawPrivNotice() {
    const box = $('mx-priv-notice');
    const n = st.data && st.data.canClosePrivate ? Number(st.data.openCount) || 0 : 0;
    box.hidden = !n;
    if (n) $('mx-priv-text').textContent = t(n === 1 ? 'main.mxPrivNotice1' : 'main.mxPrivNoticeN', { n });
}
// la misma ventana de las demás pantallas de Análisis (fondo oscuro, Esc y clic fuera la cierran)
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
$('mx-priv-btn')?.addEventListener('click', () => {
    if (window.AnPasarPrivados) window.AnPasarPrivados.open({ modal, onDone: () => { load(); } });
});

// «Solo: Conciliación de mermas ✕»: se llegó con ?kind=&ref=; la equis vuelve a mostrar todos
function drawOnlyChip() {
    const row = $('mx-only-row');
    const item = st.only ? st.data.items.find((i) => itemKey(i) === st.only) : null;
    row.textContent = '';
    row.hidden = !st.only;
    if (!st.only) return;
    const chip = el('span', 'mx-chip');
    chip.appendChild(el('span', '', t('main.mxOnly', { name: item ? item.name : t('main.mxUnknownItem') })));
    const clear = el('button', null, '✕');
    clear.type = 'button';
    clear.setAttribute('data-help-key', 'mxOnlyClear');
    clear.setAttribute('aria-label', t('main.mxOnlyClear'));
    clear.title = t('main.mxOnlyClear');
    clear.addEventListener('click', () => { st.only = ''; history.replaceState(null, '', location.pathname); drawAll(); });
    chip.appendChild(clear);
    row.appendChild(chip);
}

function subjectHead(sub) {
    const th = el('th', 'mx-subject-head');
    th.scope = 'col';
    th.appendChild(el('span', 'mx-subject-name', subjectName(sub)));
    th.appendChild(el('span', 'mx-subject-kind', sub.kind === 'position' ? t('main.mxPosition') : t('main.mxPerson')));
    return th;
}
function subjectCell(item, sub) {
    const td = el('td');
    const cell = item.cells[sub.key];
    if (!cell) { td.className = 'mx-never'; td.textContent = '—'; return td; }
    const has = cell.s === 'has';
    const span = el('span', `mx-cell ${has ? 'mx-has' : 'mx-removed'}`);
    const icon = el('i', has ? 'bx bxs-circle' : 'bx bx-x');
    icon.setAttribute('aria-hidden', 'true');
    span.append(icon, document.createTextNode(` ${t(has ? 'main.mxSince' : 'main.mxRemoved', { date: fmtDate(cell.at) })}`));
    span.title = stamp(cell.at, cell.by);
    td.appendChild(span);
    return td;
}
function creatorCell(item) {
    const td = el('td', 'mx-creator');
    const who = Number(item.creatorId) && Number(item.creatorId) === Number(st.data.me) ? t('main.mxMe') : (item.createdBy || '—');
    td.textContent = item.createdAt ? `${who} · ${t('main.mxCreated', { date: fmtDate(item.createdAt) })}` : who;
    if (item.createdAt) td.title = Dashboard.timeStampTitle(item.createdAt);
    return td;
}

function drawMatrix() {
    const { items, cols } = view();
    const grid = $('mx-grid');
    const thead = grid.tHead;
    const tbody = grid.tBodies[0];
    thead.textContent = '';
    tbody.textContent = '';
    const total = st.data.items.length;
    $('mx-wrap').hidden = !items.length;
    $('mx-legend').hidden = !items.length;
    const empty = $('mx-empty');
    empty.hidden = !!items.length;
    if (!items.length) empty.textContent = t(total ? 'main.emptyStateText' : 'main.mxEmpty');
    if (!items.length) return;
    const head = thead.insertRow();
    const nameTh = el('th', 'mx-col-name', t('main.colMxEspecifico'));
    nameTh.scope = 'col';
    head.appendChild(nameTh);
    ['colMxTipo', 'colMxCreador'].forEach((k) => { const th = el('th', null, t(`main.${k}`)); th.scope = 'col'; head.appendChild(th); });
    if (cols.length) cols.forEach((sub) => head.appendChild(subjectHead(sub)));
    else { const th = el('th', null, t('main.mxNoSubjects')); th.scope = 'col'; head.appendChild(th); }
    const adminTh = el('th', 'mx-col-admin', t('main.mxAdmin'));
    adminTh.scope = 'col';
    head.appendChild(adminTh);
    items.forEach((item) => {
        const tr = tbody.insertRow();
        tr.dataset.item = itemKey(item);
        const name = el('th', 'mx-col-name');
        name.scope = 'row';
        const link = el('a', 'mx-item-link', item.name);
        link.href = hrefOf(item);
        name.appendChild(link);
        if (item.status && item.status !== 'active') name.appendChild(el('span', 'reg-pill reg-pill-off mx-pill', t('main.mxInactive')));
        tr.appendChild(name);
        tr.appendChild(el('td', null, t(`main.shType_${item.kind}`)));
        tr.appendChild(creatorCell(item));
        if (item.mode === 'area') {
            // un análisis abierto a «quien tenga el área»: sin columnas de personas (lo ve toda persona con el área en su árbol)
            const td = el('td', 'mx-area-cell', item.areaSince ? t('main.mxAreaRowSince', { date: fmtDate(item.areaSince) }) : t('main.mxAreaRow'));
            td.colSpan = Math.max(cols.length, 1);
            tr.appendChild(td);
        } else if (cols.length) {
            cols.forEach((sub) => tr.appendChild(subjectCell(item, sub)));
        } else {
            tr.appendChild(el('td', 'mx-never', '—'));
        }
        tr.appendChild(el('td', 'mx-admin-cell', t('main.mxAlways')));
    });
}

function eventText(e) {
    if (e.subject === 'area') return t(e.action === 'give' ? 'main.mxEventAreaGive' : 'main.mxEventAreaRemove');
    return t(e.action === 'give' ? 'main.mxEventGive' : 'main.mxEventRemove');
}
function drawHistory() {
    const data = st.data;
    const byItem = new Map(data.items.map((i) => [itemKey(i), i]));
    const byKey = new Map(data.subjects.map((s) => [s.key, s]));
    const subjectLabel = (e) => {
        if (e.subject === 'area') return t('main.mxSubjectArea');
        const sub = byKey.get(e.subject);
        if (!sub) return t('main.mxUnknownSubject');
        return sub.kind === 'position' ? t('main.mxPositionTag', { name: subjectName(sub) }) : subjectName(sub);
    };
    const rows = data.events.filter((e) => {
        const item = byItem.get(`${e.kind}:${e.ref}`);
        if (!item) return false;
        if (st.type && e.kind !== st.type) return false;
        if (st.only && itemKey(item) !== st.only) return false;
        return !st.text || matches(st.text, item.name, subjectLabel(e), eventText(e), e.by);
    });
    const tbody = histTable().tBodies[0];
    tbody.textContent = '';
    rows.forEach((e) => {
        const item = byItem.get(`${e.kind}:${e.ref}`);
        const tr = document.createElement('tr');
        tr.dataset.recordId = String(e.id);
        const when = el('td');
        when.dataset.col = 'colMxFecha';
        Dashboard.renderTimeStamp(when, e.at);
        if (e.source === 'log' || e.source === 'backfill') when.title = t(`main.mxSource_${e.source}`);
        const what = el('td', e.action === 'give' ? 'mx-ev-give' : 'mx-ev-remove', eventText(e));
        what.dataset.col = 'colMxQue';
        const spec = el('td');
        spec.dataset.col = 'colMxEspecifico';
        const link = el('a', 'mx-item-link', item.name);
        link.href = hrefOf(item);
        spec.append(link, document.createTextNode(` · ${t(`main.shType_${e.kind}`)}`));
        const who = el('td', null, subjectLabel(e));
        who.dataset.col = 'colMxPersona';
        const by = el('td', null, e.by || '—');
        by.dataset.col = 'colMxLoHizo';
        tr.append(when, what, spec, who, by);
        tbody.appendChild(tr);
    });
    if (!rows.length) {
        const tr = document.createElement('tr');
        const td = el('td', 'data-table-empty-cell');
        td.colSpan = histTable().querySelectorAll('thead th').length;
        td.appendChild(el('div', 'data-table-empty-inner', t(data.events.length ? 'main.emptyStateText' : 'main.mxHistoryEmpty')));
        tr.appendChild(td);
        tbody.appendChild(tr);
    }
    const tracking = $('mx-tracking');
    tracking.hidden = !data.trackingSince;
    if (data.trackingSince) tracking.textContent = t('main.mxTracking', { date: fmtDate(data.trackingSince) });
    const cut = $('mx-truncated');
    cut.hidden = !(data.eventsTotal > data.events.length);
    if (!cut.hidden) cut.textContent = t('main.mxTruncated', { n: data.events.length, total: data.eventsTotal });
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE);
}
})();
