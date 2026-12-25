// ---------------------------------------------------------------------------
// UMBRAL › «Base de datos» de cada servicio (Daniel, 2026-12-15, Detalle 6). UNA página para los 8 servicios (?servicio=support|finance|invoices|connect|gps|invest|loans|spaces), solo lectura: por cada tabla del
// servicio dice qué guarda, cuántas filas tiene, cuánto pesa (aproximado) y si tiene datos, está vacía o todavía no existe. Son SOLO conteos anónimos: nunca nombres, celulares, montos ni nada de lo que cada persona
// registra. Además dice el tamaño de toda la base y la fecha de la última copia de respaldo (la del Reinicio del Sistema; es de TODA la base, no hay una por servicio).
// Datos: GET /api/admin/umbral-db/:servicio (server.js → endUmbralDb.js). Cada servicio tiene su propia hoja en el árbol (saas-db-<servicio>); sin ella ni se abre (Dashboard.js la pide con el id de página admin-db-<servicio>).
// Sin botones y sin filas editables: no lleva historial de cambios. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const SERVICES = ['support', 'finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces', 'notes', 'calendar', 'tips', 'frases', 'training', 'checador', 'mercadito', 'library'];
const requested = new URLSearchParams(window.location.search).get('servicio');
const service = SERVICES.includes(requested) ? requested : null;
const TABLE_KEY = `db-${service || 'support'}`;
const SCREEN_LABEL_KEY = service ? `menu.saasDb${service[0].toUpperCase()}${service.slice(1)}` : 'menu.umbDb';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['what', 'table', 'state'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { loaded: false, hasDb: true, tables: [], totals: { tables: 0, rows: 0, bytes: null }, db: { totalBytes: null, lastBackupAt: null }, readAt: new Date() };

// La tabla de esta página lleva el id del servicio ANTES de que el tablero arme sus iconos y columnas (el id decide qué hojas del árbol la gobiernan), y el título y el saludo salen del nombre del servicio.
const wrapper = $('db-table-wrapper');
if (wrapper) wrapper.setAttribute('data-table-id', TABLE_KEY);
document.querySelector('title')?.setAttribute('data-i18n', SCREEN_LABEL_KEY);
document.querySelector('.welcome-text')?.setAttribute('data-i18n', SCREEN_LABEL_KEY);

async function call(path) {
    const res = await fetch(path, { credentials: 'include' });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    if (err.status === 429) return t('admin.umbDbErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.umbDbErr_FORBIDDEN');
    return t('admin.umbDbErr_default');
}
const showError = (message) => { const el = $('db-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n).toLocaleString(locale());
function fmtBytes(bytes) {
    if (bytes === null || bytes === undefined) return '';
    if (bytes < 1024) return `${fmtNumber(bytes)} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let value = bytes / 1024;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
    return `${value.toLocaleString(locale(), { maximumFractionDigits: 1, minimumFractionDigits: value < 10 ? 1 : 0 })} ${units[unit]}`;
}
// La fecha de la copia viene en UTC (ISO): se muestra en la hora local de quien mira.
const fmtDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los conteos valen para todos), la pantalla y el momento en que se leyó la base.
function systemCells(date) {
    const d = date;
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t(SCREEN_LABEL_KEY), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
const stateText = (s) => t(s === 'data' ? 'admin.umbDbStateData' : s === 'empty' ? 'admin.umbDbStateEmpty' : 'admin.umbDbStateMissing');
function buildRow(row) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = row.name;
    const known = Dashboard.t(`admin.umbDbTbl_${row.name}`);
    tr.append(
        ...systemCells(state.readAt),
        cell('what', known === `admin.umbDbTbl_${row.name}` ? '' : known), cell('table', row.name),
        cell('rows', row.rows === null ? '' : fmtNumber(row.rows)), cell('size', fmtBytes(row.bytes)), cell('state', stateText(row.state)),
    );
    return tr;
}
const getTbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
function ensureEmptyState(tbody) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.tables.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.tables.forEach((row) => fragment.appendChild(buildRow(row)));
    tbody.appendChild(fragment);
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        if (!text) { tr.hidden = false; return; }
        const haystack = SEARCH_COLUMNS.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}

// ---- el resumen (total del servicio, tamaño de toda la base y última copia de respaldo) ---------------------------------------------------
function renderSummary() {
    const hasDb = state.loaded && state.hasDb;
    $('db-summary').hidden = !hasDb;
    $('db-no-db').hidden = !(state.loaded && !state.hasDb);
    $('db-table-note').hidden = !hasDb;
    $('db-table-wrapper').hidden = !hasDb;
    if (!hasDb) return;
    $('db-summary-title').textContent = t(SCREEN_LABEL_KEY);
    const size = state.totals.bytes === null ? t('admin.umbDbSizeUnknown') : fmtBytes(state.totals.bytes);
    $('db-summary-line').textContent = t('admin.umbDbSummary', { tables: fmtNumber(state.totals.tables), rows: fmtNumber(state.totals.rows), size });
    $('db-total-size').textContent = state.db.totalBytes === null ? '' : t('admin.umbDbTotalSize', { size: fmtBytes(state.db.totalBytes) });
    $('db-backup').textContent = state.db.lastBackupAt ? t('admin.umbDbLastBackup', { date: fmtDate(state.db.lastBackupAt) }) : t('admin.umbDbNoBackup');
}
function renderAll() {
    renderSummary();
    renderTable();
    applyFilters();
    // la tabla pudo estar oculta al cargar: el tablero vuelve a medir sus columnas al mostrarla
    if (state.loaded && state.hasDb) window.dispatchEvent(new Event('resize'));
}

async function load() {
    try {
        const out = await call(`/api/admin/umbral-db/${service}`);
        state.hasDb = out.hasDb !== false;
        state.tables = out.tables || [];
        state.totals = out.totals || { tables: 0, rows: 0, bytes: null };
        state.db = out.db || { totalBytes: null, lastBackupAt: null };
        state.readAt = new Date();
        state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}

function wire() {
    $('db-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: service ? `admin-db-${service}` : undefined });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        if (!service) { showError(t('admin.umbDbErr_default')); renderAll(); return; }
        const ok = await load();
        if (!ok) { renderAll(); return; }
        renderAll();
    } catch (err) {
        console.error('Database screen failed to initialize:', err);
    }
})();
})();
