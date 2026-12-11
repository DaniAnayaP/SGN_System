// ---------------------------------------------------------------------------
// Mis clientes · app del cliente final (Daniel, 2026-12-10): lo que comparten las tres pantallas del negocio (Agenda de citas, Servicios y equipo y Código QR).
// Tablas estándar (Control Interno de 13 columnas, filtros, formato, descarga, historial por renglón); lo que se puede hacer lo dice el servidor según el árbol (abilities).
// ---------------------------------------------------------------------------
window.CliCommon = (function () {
const SYSTEM_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');

async function api(method, url, data) {
    const res = await fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body, status: res.status });
    return body;
}
// El servidor manda un código (EC_…) y aquí se dice en el idioma de la pantalla
function errorText(err) {
    const code = err && err.body && err.body.code;
    const key = `main.cliErr_${code}`;
    return code && t(key) !== key ? t(key) : t('main.cliSaveError');
}

// ---- la tabla ----
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
const systemCells = (record) => SYSTEM_KEYS.map((key) => cell(key, record[key], 'col-system'));
function iconBtn(icon, title, helpKey, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'admin-icon-btn';
    if (helpKey) btn.setAttribute('data-help-key', helpKey);
    btn.setAttribute('aria-label', title); btn.title = title;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
const chip = (cls, text) => { const s = document.createElement('span'); s.className = `cli-chip ${cls}`; s.textContent = text; return s; };
// Arma el encabezado una sola vez: 13 de Control Interno, las propias y «Acciones»
function buildHead(table, group, columns) {
    if (table.dataset.cliHead) return;
    const row = table.tHead.rows[0] || table.tHead.insertRow();
    row.textContent = '';
    const th = (col, grp, key, cls) => { const el = document.createElement('th'); el.dataset.col = col; if (grp) el.dataset.group = grp; if (cls) el.className = cls; el.dataset.i18n = key; el.textContent = t(key); return el; };
    SYSTEM_KEYS.forEach((k) => row.appendChild(th(k, 'menu.classControlInterno', `main.${k}`, 'col-system')));
    columns.forEach((k) => row.appendChild(th(k, group, `main.${k}`)));
    row.appendChild(th('actions', null, 'main.colActions'));
    table.dataset.cliHead = '1';
}
function emptyRow(tbody, colCount, text) {
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.className = 'data-table-empty-cell'; td.colSpan = colCount;
    const inner = document.createElement('div'); inner.className = 'data-table-empty-inner'; inner.textContent = text;
    td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
}
// Pinta una tabla estándar. rows = [{ record, cells: [td…], actions: [button…] }]. La primera vez le da a Dashboard sus columnas (filtros, formato, descarga).
function drawTable({ tableKey, group, columns, rows, emptyText, filteredText, hasAny, downloadTitle }) {
    const wrapper = document.querySelector(`[data-table-id="${tableKey}"]`);
    const table = wrapper.querySelector('table.data-table');
    const firstTime = !table.dataset.colInit;
    buildHead(table, group, columns);
    const tbody = table.tBodies[0];
    tbody.innerHTML = '';
    rows.forEach((r) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = r.record.id;
        const actions = document.createElement('td');
        actions.dataset.col = 'actions'; actions.className = 'admin-table-actions';
        r.actions.forEach((b) => actions.appendChild(b));
        tr.append(...systemCells(r.record), ...r.cells, actions);
        tbody.appendChild(tr);
    });
    if (!rows.length) emptyRow(tbody, SYSTEM_KEYS.length + columns.length + 1, hasAny ? filteredText : emptyText);
    if (firstTime && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper, 0);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(tableKey);
    if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(tableKey, { getTitle: () => `${downloadTitle}_${Dashboard.fileStamp()}` });
    return wrapper;
}
// «＋ Agregar …» en la barra de la tabla (solo quien tiene el botón en el árbol)
function mountNewButton(tableKey, id, labelKey, helpKey, onClick) {
    const wrapper = document.querySelector(`[data-table-id="${tableKey}"]`);
    const toolbar = wrapper && wrapper.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom') || toolbar.querySelector(`#${id}`)) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'data-table-new-record-btn'; btn.id = id; btn.setAttribute('data-help-key', helpKey);
    btn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span>${esc(t(labelKey))}</span>`;
    btn.addEventListener('click', onClick);
    toolbar.prepend(btn);
}

// ---- ventanas ----
function modal(html, onReady) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel cli-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-cli-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}
const anyModalOpen = () => !!document.querySelector('.exp-overlay');

// «2026-12-12» → «sáb 12 dic 2026» (la fecha ya viene en la zona del negocio: se escribe tal cual, sin convertir)
function dayText(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!m) return '';
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(lang(), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
// El precio en la moneda del plan del negocio (MXN o USD). Cada cita guarda la moneda del momento en que se agendó: un cambio de plan no le cambia el signo a lo que ya se agendó.
const priceText = (price, currency) => {
    if (price === null || price === undefined || price === '') return '';
    const n = Number(price);
    try { return new Intl.NumberFormat(lang(), { style: 'currency', currency: currency || 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n); } catch { return `$${n.toFixed(2)}`; }
};

return { SYSTEM_KEYS, t, esc, lang, api, errorText, cell, systemCells, iconBtn, chip, buildHead, drawTable, mountNewButton, modal, anyModalOpen, dayText, priceText };
})();
