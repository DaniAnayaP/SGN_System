// ---------------------------------------------------------------------------
// Cadena de Suministro › Punto Venta › Gestión › Transacciones (Daniel, 2026-12-11, «Sí a las propuestas»): la vista de SOLO CONSULTA de los tickets que ya se cargaron en Ventas Manuales. Un renglón por ticket, con los mismos datos
// (nada se captura ni se edita aquí: para corregir un ticket o cargar más ventas se va a Ventas Manuales) y las 13 columnas de Control Interno. Arriba van tres totales (tickets, total vendido, ticket promedio) y dos barras (por sitio y
// por día) que SIGUEN LO QUE SE VE EN LA TABLA: lo que filtres es lo que suman y lo que baja la descarga. «Facturado» y «Calificación» quedan vacías («—», atenuadas) hasta que existan la factura en línea y la opinión del cliente.
// Los datos salen de GET /api/business/pos-transactions (server.js), que pide la hoja de esta pantalla y trae los 3000 tickets más recientes: si hay más, la pantalla lo dice y sus totales suman solo los que trae.
// ---------------------------------------------------------------------------
(function () {
const TABLE_KEY = 'transacciones';
const API = '/api/business/pos-transactions';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const t = (key, params) => Dashboard.t(key, params);
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const locale = () => (lang() === 'en' ? 'en-US' : 'es-MX');
const money = (n) => Number(n || 0).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = (n) => Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: 3 });
const cents = (n) => Math.round(Number(n || 0) * 100); // los importes se suman en centavos enteros: ni un centavo se pierde por los decimales
const fromCents = (c) => c / 100;

let transactions = [];
let byId = new Map();
let loadedTotal = 0;
let truncated = false;
let observer = null;
let scheduled = false;

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', redraw);
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', redraw);
        document.addEventListener('dashboard:language-changed', () => { redraw(); });
        watchTable();
        await refreshTable();
    } catch (err) {
        console.error('Transacciones: failed to initialize', err);
    }
})();

// ---- la tabla -----------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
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
    td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
const siteText = (tx) => (tx.siteName ? `${tx.siteCode} · ${tx.siteName}` : tx.siteCode);
function buildRow(tx) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(tx.id);
    const when = document.createElement('td');
    when.dataset.col = 'colTrxFechaHora';
    Dashboard.renderTimeStamp(when, tx.soldAt);
    const num = (col, value) => cell(col, money(value), 'col-num');
    tr.append(
        ...SYSTEM_COLUMN_KEYS.map((key) => cell(key, tx[key], 'col-system')),
        cell('colTrxFolio', tx.folio), when, cell('colTrxSitio', siteText(tx)), cell('colTrxCentro', tx.centerCode), cell('colTrxAtendio', tx.servedBy), cell('colTrxMesaCaja', tx.place),
        cell('colTrxArticulos', qty(tx.items), 'col-num'), num('colTrxSubtotal', tx.subtotal), num('colTrxIva', tx.tax), num('colTrxTotal', tx.total), cell('colTrxPago', tx.payment),
        cell('colTrxFacturado', '', 'trx-later'), cell('colTrxCalificacion', '', 'trx-later'),
    );
    return tr;
}
const searchText = () => (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
function searchableList() {
    const text = searchText();
    if (!text) return transactions;
    return transactions.filter((tx) => SearchSyntax.matches('contains', text, [tx.folio, tx.centerCode, tx.centerName, tx.siteCode, tx.siteName, tx.servedBy, tx.place, tx.payment].filter(Boolean).join(' ').toLowerCase()));
}
function redraw() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const list = searchableList();
    list.forEach((tx) => tbody.appendChild(buildRow(tx)));
    if (!list.length) ensureEmptyState();
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
    scheduleSummary();
}

// ---- los totales y las barras: siempre de los renglones que la tabla muestra en este momento ------------------------------------------------------------
// Los filtros por columna esconden renglones (no los quitan) y la búsqueda de arriba los vuelve a dibujar: cualquier cambio en el cuerpo de la tabla vuelve a sumar, una sola vez por tanda de cambios (con un temporizador y no con requestAnimationFrame, que una pestaña escondida no ejecuta).
function scheduleSummary() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; renderSummary(); }, 0);
}
function watchTable() {
    const table = document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`);
    if (!table || observer) return;
    observer = new MutationObserver(scheduleSummary);
    observer.observe(table.tBodies[0], { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
}
function visibleTransactions() {
    const snapshot = Dashboard.getVisibleTableSnapshot(TABLE_KEY);
    return (snapshot.trs || []).map((tr) => byId.get(Number(tr.dataset.recordId))).filter(Boolean);
}
// El día de cada ticket es el de la zona de quien mira (la misma de la columna «Fecha y hora»), como una fecha «AAAA-MM-DD».
let dayFormatter = null;
let dayFormatterZone = '';
function dayKeyOf(soldAt) {
    const date = Dashboard.parseUtcStamp(soldAt);
    if (!date) return '';
    const zone = Dashboard.getViewerTimeZone();
    if (!dayFormatter || dayFormatterZone !== zone) {
        dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
        dayFormatterZone = zone;
    }
    return dayFormatter.format(date);
}
const dayLabel = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
};
function summarize(list) {
    const sum = { count: list.length, total: 0, subtotal: 0, tax: 0, sites: new Map(), days: new Map() };
    list.forEach((tx) => {
        const total = cents(tx.total);
        sum.total += total;
        sum.subtotal += cents(tx.subtotal);
        sum.tax += cents(tx.tax);
        const site = sum.sites.get(tx.siteCode) || { code: tx.siteCode, name: tx.siteName, cents: 0 };
        site.cents += total;
        sum.sites.set(tx.siteCode, site);
        const day = dayKeyOf(tx.soldAt);
        if (day) sum.days.set(day, (sum.days.get(day) || 0) + total);
    });
    return sum;
}
function barRow(name, small, valueCents, maxCents) {
    const row = document.createElement('div');
    row.className = 'trx-row';
    const label = document.createElement('span');
    label.className = 'trx-row-name';
    label.textContent = name;
    if (small) { const s = document.createElement('small'); s.textContent = ` ${small}`; label.appendChild(s); }
    const track = document.createElement('span');
    track.className = 'trx-row-track';
    const fill = document.createElement('span');
    fill.className = 'trx-row-fill';
    fill.style.width = `${maxCents > 0 ? Math.max(0, Math.min(100, (valueCents / maxCents) * 100)).toFixed(1) : 0}%`;
    track.appendChild(fill);
    const value = document.createElement('span');
    value.className = 'trx-row-val';
    value.textContent = `$${money(fromCents(valueCents))}`;
    row.append(label, track, value);
    row.title = `${name}${small ? ` ${small}` : ''}: $${money(fromCents(valueCents))}`;
    return row;
}
function fillBars(container, rows) {
    container.textContent = '';
    if (!rows.length) {
        const none = document.createElement('p');
        none.className = 'trx-none';
        none.textContent = t('main.trxNoData');
        container.appendChild(none);
        return;
    }
    const max = Math.max(...rows.map((r) => r.cents));
    rows.forEach((r) => container.appendChild(barRow(r.name, r.small, r.cents, max)));
}
function renderSummary() {
    const list = visibleTransactions();
    const sum = summarize(list);
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('trx-count', String(sum.count));
    set('trx-total', `$${money(fromCents(sum.total))}`);
    set('trx-total-sub', t('main.trxSumTotalSub', { subtotal: `$${money(fromCents(sum.subtotal))}`, tax: `$${money(fromCents(sum.tax))}` }));
    set('trx-avg', `$${money(sum.count ? fromCents(Math.round(sum.total / sum.count)) : 0)}`);
    const bySite = document.getElementById('trx-by-site');
    const byDay = document.getElementById('trx-by-day');
    if (bySite) fillBars(bySite, [...sum.sites.values()].sort((a, b) => b.cents - a.cents || String(a.code).localeCompare(String(b.code))).map((s) => ({ name: s.code, small: s.name, cents: s.cents })));
    if (byDay) fillBars(byDay, [...sum.days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([key, c]) => ({ name: dayLabel(key), small: '', cents: c })));
    const foot = document.getElementById('trx-foot');
    if (foot) {
        const parts = [t('main.trxFoot', { shown: sum.count, total: transactions.length })];
        if (truncated) parts.push(t('main.trxTruncated', { shown: transactions.length, total: loadedTotal }));
        foot.textContent = parts.join(' ');
    }
}

async function refreshTable() {
    try {
        const res = await fetch(API, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const body = await res.json();
        transactions = body.transactions || [];
        byId = new Map(transactions.map((tx) => [tx.id, tx]));
        loadedTotal = Number(body.total) || transactions.length;
        truncated = !!body.truncated;
        redraw();
    } catch (err) {
        console.error('Transacciones: failed to load records', err);
        Dashboard.showToast(t('main.trxLoadError'), 'error');
    }
}
})();
