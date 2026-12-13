// ---------------------------------------------------------------------------
// Limpieza (Operaciones, C. Distribución): la BASE DE REGISTROS (con usuario) de todas las limpiezas que se hacen con el QR de cada activo del Layout: quién limpió, la hora de inicio y de fin
// (se guardan en UTC y aquí se ven en tu hora, con el UTC al pasar el cursor), cuánto tardó y las dos fotos (antes y después, tomadas con la cámara en vivo). Trae las columnas de Control Interno
// (empresa, área, módulo, pantalla y centro de costos…) para distinguir cuando se juntan varios sitios. Lo que llega del QR no se puede cambiar de hora, de foto ni de lugar; sí se puede CORREGIR quién
// limpió (si se escribió mal) con el lápiz de cada renglón, según el permiso Modificar de esa columna en el árbol (con autorización del jefe cuando toca): el registro queda marcado «Editado» y el nombre
// de antes queda en el historial de cambios. Con el permiso Eliminar se puede quitar un registro. Las filas salen del servidor (GET /api/business/cleanings, la corrección es PATCH /api/business/cleanings/:id)
// y las fotos de GET /api/business/cleanings/:id/photo/:kind.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const TABLE_KEY = 'limpieza';
const API = '/api/business/cleanings';
const DELETE_AUTH_COL = 'colLimDeleteAuth';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['colSysCentroCostos', 'colLimZona', 'colLimHuella', 'colLimActivo', 'colLimLocalizador', 'colLimQuien', 'colLimOrigen'];

const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const lang = () => (Dashboard.getLanguage ? Dashboard.getLanguage() : (localStorage.getItem('lang') || 'es'));
// Lo que el servidor dice que puede hacer quien ve la pantalla (viene con la lista): qué columnas puede corregir y si puede eliminar.
let editable = {};
let canDelete = false;

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await refreshTable();
    } catch (err) {
        console.error('Limpieza failed to initialize:', err);
    }
})();

// ---- tabla --------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Fecha y hora en la zona de quien la ve; al pasar el cursor, el UTC con el que se guardó.
function timeCell(col, iso) {
    const td = document.createElement('td');
    td.dataset.col = col;
    if (!iso) { td.textContent = '—'; return td; }
    const d = new Date(iso);
    td.textContent = d.toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    td.title = `UTC ${iso.replace('T', ' ').replace('Z', '')}`;
    return td;
}
function durationText(seconds) {
    const s = Math.max(0, Math.round(seconds));
    const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
    if (h) return `${h} h ${m} min ${r} s`;
    if (m) return `${m} min ${r} s`;
    return `${r} s`;
}
function photoCell(col, r, kind, has) {
    const td = document.createElement('td');
    td.dataset.col = col;
    if (!has) { td.textContent = '—'; return td; }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lim-photo';
    btn.setAttribute('data-help-key', 'limpieza_foto');
    btn.setAttribute('aria-label', t(kind === 'before' ? 'main.limFotoAntesVer' : 'main.limFotoDespuesVer'));
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = '';
    img.src = `${API}/${r.id}/photo/${kind}?thumb=1`; // la miniatura; el visor abre la foto completa
    btn.appendChild(img);
    btn.addEventListener('click', () => openViewer(r, kind));
    td.appendChild(btn);
    return td;
}
const footprintText = (r) => r.footprintCode || '';
const assetText = (r) => (r.spaceCode ? `${r.spaceCode} · ${t(`main.layoutType_space_${r.spaceType || 'rack'}`)}` : '');

// Lo que se puede corregir de una limpieza: quién la hizo (la hora, las fotos y el lugar nunca cambian). Apagado si el usuario no puede modificar esa columna según el árbol.
function editFields(r) {
    return [{ key: 'name', label: t('main.colLimQuien'), kind: 'text', value: r.name, enabled: !!editable.name, hint: editable.name ? '' : t('main.recEditSinPermiso') }];
}
// El origen de la limpieza; si ya se corrigió lleva la marca «Editado» (al pasar el cursor: quién y cuándo).
function originCell(col, text, r) {
    const td = cell(col, text);
    if (r.editedAt) {
        const tag = document.createElement('span');
        tag.className = 'rel-tag rec-edit-tag';
        tag.setAttribute('data-help-key', 'recEditTag');
        tag.textContent = t('main.recEditado');
        const when = new Date(r.editedAt).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        tag.title = `${t('main.recEditadoPor', { who: r.editedBy || '—', when })} (UTC ${r.editedAt.replace('T', ' ').replace('Z', '')})`;
        td.appendChild(tag);
    }
    return td;
}

function actionsCell(r, tr) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    // Historial de cambios de ESTE renglon (regla de Daniel: todas las filas editables lo traen; el servidor ya guarda lo que se corrige en data_table_changes con esta llave y el id del registro).
    const hist = document.createElement('button');
    hist.type = 'button';
    hist.className = 'admin-icon-btn';
    hist.setAttribute('data-help-key', 'changeHistory');
    hist.setAttribute('aria-label', t('main.changeHistoryTitleRecord'));
    hist.title = t('main.changeHistoryTitleRecord');
    hist.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    hist.addEventListener('click', () => Dashboard.openChangeHistory(TABLE_KEY, r.id));
    td.appendChild(hist);
    if (editFields(r).some((f) => f.enabled)) {
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'admin-icon-btn';
        edit.setAttribute('data-help-key', 'recEdit');
        edit.setAttribute('aria-label', t('main.recEditBoton'));
        edit.title = t('main.recEditBoton');
        edit.innerHTML = '<i class="bx bx-edit-alt" aria-hidden="true"></i>';
        edit.addEventListener('click', () => editRecord(r, tr));
        td.appendChild(edit);
    }
    if (canDelete || Dashboard.hasColumnDeleteGrant(TABLE_KEY, DELETE_AUTH_COL)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'admin-icon-btn admin-icon-btn-danger';
        btn.setAttribute('data-help-key', 'delete');
        btn.setAttribute('aria-label', t('admin.delete'));
        btn.title = t('admin.delete');
        btn.innerHTML = '<i class="bx bx-trash" aria-hidden="true"></i>';
        btn.addEventListener('click', () => deleteRecord(r, tr));
        td.appendChild(btn);
    }
    return td;
}

function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const system = r.system || {};
    tr.append(
        ...SYSTEM_COLUMN_KEYS.map((key) => cell(key, system[key], 'col-system')),
        cell('colCatRegistroUnico', `LIM-${r.id}`, 'col-system'),
        cell('colLimZona', r.zoneName), cell('colLimHuella', footprintText(r)), cell('colLimActivo', assetText(r)), cell('colLimLocalizador', r.locator, 'rel-locator'), cell('colLimQuien', r.name),
        timeCell('colLimInicio', r.startedAt), timeCell('colLimFin', r.finishedAt),
        r.finishedAt ? cell('colLimDuracion', durationText(r.seconds)) : (() => { const td = document.createElement('td'); td.dataset.col = 'colLimDuracion'; td.innerHTML = '<span class="rel-tag rel-tag-partial"></span>'; td.firstChild.textContent = t('main.limEnCurso'); return td; })(),
        photoCell('colLimFotoAntes', r, 'before', r.hasBefore), photoCell('colLimFotoDespues', r, 'after', r.hasAfter),
        originCell('colLimOrigen', t(r.source === 'qr' ? 'main.limOrigenQr' : (r.source === 'app' ? 'main.limOrigenApp' : 'main.limOrigenUsuario')), r),
    );
    tr.appendChild(actionsCell(r, tr));
    return tr;
}

function getTbody() {
    return document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
}
function ensureEmptyState() {
    const tbody = getTbody();
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll('table.data-table thead th').length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}

// Las filas se dibujan por tandas (con miles no se congela la pantalla) y una recarga que llega a la mitad cancela la anterior.
const ROW_CHUNK = 100;
let renderToken = 0;
const nextTurn = () => (window.scheduler && window.scheduler.yield ? window.scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0)));
function setNote(text) {
    const toolbar = document.querySelector(`[data-table-id="${TABLE_KEY}"]`)?.previousElementSibling;
    if (!toolbar) return;
    let el = toolbar.querySelector('.rel-loading-rows');
    if (!text) { if (el) el.remove(); return; }
    if (!el) {
        el = document.createElement('span');
        el.className = 'rel-loading-rows tpl-muted';
        el.setAttribute('aria-live', 'polite');
        toolbar.prepend(el);
    }
    el.textContent = text;
}

async function refreshTable() {
    const tbody = getTbody();
    const token = ++renderToken;
    try {
        const res = await fetch(API, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const body = await res.json();
        if (token !== renderToken) return;
        editable = body.editable || {};
        canDelete = !!body.canDelete;
        // Solo las limpiezas de los centros de costos marcados arriba.
        const selected = Dashboard.getSelectedCostCenterIds();
        const rows = body.cleanings.filter((r) => !selected || !r.cc || selected.includes(r.cc));
        tbody.innerHTML = '';
        const note = body.truncated ? t('main.limCortado', { n: body.max }) : '';
        if (!rows.length) { setNote(note); ensureEmptyState(); return; }
        for (let from = 0; from < rows.length; from += ROW_CHUNK) {
            if (token !== renderToken) return;
            const fragment = document.createDocumentFragment();
            rows.slice(from, from + ROW_CHUNK).forEach((r) => fragment.appendChild(buildRow(r)));
            tbody.appendChild(fragment);
            if (from + ROW_CHUNK < rows.length) {
                setNote(t('main.relLoadingRows', { done: Math.min(from + ROW_CHUNK, rows.length), total: rows.length }));
                await nextTurn();
            }
        }
        if (token !== renderToken) return;
        setNote(note);
        applyFilters();
    } catch (err) {
        if (token === renderToken) setNote('');
        console.error('Limpieza: failed to load records', err);
    }
}
document.addEventListener('sgn:cost-centers-changed', () => refreshTable());

function applyFilters() {
    const text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        if (!text) { tr.hidden = false; return; }
        const haystack = SEARCH_COLUMNS.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);

// Corregir quién hizo una limpieza: abre la ventanita y manda al servidor SOLO lo que cambió. El servidor decide: lo aplica, lo manda a autorizar o avisa que no hay permiso.
function editRecord(r, tr) {
    RecordEdit.open({ title: t('main.recEditTitulo'), subtitle: `LIM-${r.id} · ${r.spaceCode || ''}`, fields: editFields(r), save: (patch) => saveEdit(r, tr, patch) });
}
async function saveEdit(r, tr, patch) {
    const res = await fetch(`${API}/${r.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(patch) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, message: RecordEdit.errorText(body.code) };
    const names = (list) => list.map((fk) => t(fk)).join(', ');
    if (body.rejectedFields && body.rejectedFields.length) Dashboard.showToast(`${t('main.fieldLocked')}: ${names(body.rejectedFields)}`, 'warning');
    if (body.pendingFields && body.pendingFields.length) Dashboard.showToast(`${t('main.changePending')}: ${names(body.pendingFields)}`, 'info');
    if (!(body.rejectedFields && body.rejectedFields.length) && !(body.pendingFields && body.pendingFields.length)) Dashboard.showToast(t('main.recEditGuardado'), 'success');
    if (body.cleaning) {
        const next = buildRow(body.cleaning);
        next.hidden = tr.hidden;
        tr.replaceWith(next);
    }
    return { ok: true };
}

async function deleteRecord(r, tr) {
    if (!(await Dashboard.confirm(Dashboard.t('main.recordDeleteConfirm')))) return;
    try {
        const res = await fetch(`${API}/${r.id}`, { method: 'DELETE', credentials: 'include' });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            Dashboard.showToast(body.message || Dashboard.t('main.fieldLocked'), 'warning');
            return;
        }
        tr.remove();
        ensureEmptyState();
    } catch (err) {
        console.error('Limpieza: failed to delete record', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

// ---- visor de las fotos (antes y después de la misma limpieza) --------------------------------------------------------------------------
let viewerEl = null;
function openViewer(r, kind) {
    if (!viewerEl) {
        viewerEl = document.createElement('div');
        viewerEl.className = 'modal-overlay';
        viewerEl.hidden = true;
        viewerEl.innerHTML = '<div class="modal-panel lim-viewer" role="dialog" aria-modal="true"><h3 id="lim-viewer-title"></h3><div class="lim-viewer-tabs" role="tablist"></div><img id="lim-viewer-img" alt=""></div>';
        document.body.appendChild(viewerEl);
        viewerEl.addEventListener('click', (event) => { if (event.target === viewerEl) viewerEl.hidden = true; });
        document.addEventListener('keydown', (event) => { if (event.key === 'Escape') viewerEl.hidden = true; });
    }
    const show = (which) => {
        viewerEl.querySelector('#lim-viewer-img').src = `${API}/${r.id}/photo/${which}`;
        viewerEl.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === which)));
    };
    viewerEl.querySelector('#lim-viewer-title').textContent = `${r.spaceCode || ''} · ${r.name || ''}`;
    const tabs = viewerEl.querySelector('.lim-viewer-tabs');
    tabs.innerHTML = '';
    [['before', r.hasBefore, 'main.limFotoAntes'], ['after', r.hasAfter, 'main.limFotoDespues']].forEach(([which, has, key]) => {
        if (!has) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'layout-seg-btn';
        b.setAttribute('data-help-key', 'limpieza_fotoPestana');
        b.dataset.k = which;
        b.textContent = t(key);
        b.addEventListener('click', () => show(which));
        tabs.appendChild(b);
    });
    show(kind);
    viewerEl.hidden = false;
}
})();
