// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Agenda › Agenda de citas (Daniel, 2026-12-10).
// Las citas que los clientes agendan desde su app (celular + PIN), una por renglón: cliente, servicio, quién atiende, día y hora (en la hora del negocio) y estatus.
// Botones del árbol: Confirmar cita, Cancelar cita y Marcar realizada (cada uno con su hoja). Cada cambio queda en el historial de la cita y el cliente lo ve al volver a abrir su app.
// Rutas en endCustomersRoutes.js (/api/business/ec/appointments).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/ec/appointments';
const TABLE = 'ec-citas';
const GROUP = 'menu.cliAgendaCitas';
const COLUMNS = ['colEcCitaCliente', 'colEcCitaCelular', 'colEcCitaServicio', 'colEcCitaAtiende', 'colEcCitaDia', 'colEcCitaHora', 'colEcCitaPrecio', 'colEcCitaEstatus'];
const STATUSES = ['pending', 'confirmed', 'done', 'cancelled'];
const st = { list: [], ab: {}, text: '', status: '', timer: null };
const $ = (id) => document.getElementById(id);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        fillStatusSelect();
        await load(false);
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { readFilters(); load(false); });
        bar?.addEventListener('data-table:filter-clear', () => { $('cli-f-status').value = ''; $('cli-f-from').value = ''; $('cli-f-to').value = ''; $('filter-search-text').value = ''; readFilters(); load(false); });
        st.timer = setInterval(() => { if (!C.anyModalOpen() && !document.hidden) load(true); }, 60000); // el estatus y las citas nuevas cambian solos: se vuelve a leer cada minuto
    } catch (err) {
        console.error('Agenda de citas: failed to initialize', err);
    }
})();

function fillStatusSelect() {
    const sel = $('cli-f-status');
    sel.innerHTML = `<option value="">${esc(t('main.cliStatusAll'))}</option>${STATUSES.map((s) => `<option value="${s}">${esc(t(`main.cliStatus_${s}`))}</option>`).join('')}`;
}
function readFilters() {
    st.text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    st.status = $('cli-f-status')?.value || '';
}
async function load(quiet) {
    try {
        const from = $('cli-f-from')?.value || ''; const to = $('cli-f-to')?.value || '';
        const body = await C.api('GET', `${API}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
        st.list = body.appointments || []; st.ab = body.abilities || {};
        draw();
    } catch (err) {
        console.error('Agenda de citas: failed to load', err);
        if (!quiet) Dashboard.showToast(t('main.cliLoadError'), 'error');
    }
}
const whenText = (a) => `${C.dayText(a.date)} ${a.time}`;
const hasStarted = (a) => !!a.startsAt && Date.parse(a.startsAt) <= Date.now();
function visible() {
    return st.list.filter((a) => {
        if (st.status && a.status !== st.status) return false;
        if (!st.text) return true;
        const hay = [a.customerName, a.customerPhone, a.serviceName, a.staffName, a.date, a.time, t(`main.cliStatus_${a.status}`)].join(' ').toLowerCase();
        return typeof SearchSyntax !== 'undefined' && SearchSyntax.matches ? SearchSyntax.matches('contains', st.text, hay) : hay.includes(st.text);
    });
}
function statusCell(a) {
    const td = document.createElement('td');
    td.dataset.col = 'colEcCitaEstatus';
    td.setAttribute('data-help-key', 'cliStatusCol');
    td.appendChild(C.chip(`cli-chip-${a.status}`, t(`main.cliStatus_${a.status}`)));
    return td;
}
function customerCell(a) {
    const td = C.cell('colEcCitaCliente', a.customerName);
    if (!a.customerName) { td.textContent = ''; const s = document.createElement('span'); s.className = 'cli-deleted'; s.textContent = t('main.cliDeletedCustomer'); td.appendChild(s); }
    return td;
}
function draw() {
    const rows = visible().map((a) => {
        const actions = [];
        if (st.ab.canConfirm && a.status === 'pending') actions.push(C.iconBtn('bx-check', t('main.cliConfirmBtn'), 'cliConfirm', () => change(a, 'confirmed')));
        if (st.ab.canDone && ['pending', 'confirmed'].includes(a.status) && hasStarted(a)) actions.push(C.iconBtn('bx-check-double', t('main.cliDoneBtn'), 'cliDone', () => change(a, 'done')));
        if (st.ab.canCancel && ['pending', 'confirmed'].includes(a.status)) actions.push(C.iconBtn('bx-x-circle', t('main.cliCancelBtn'), 'cliCancel', () => change(a, 'cancelled')));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TABLE, a.id)));
        return {
            record: a, actions,
            cells: [customerCell(a), C.cell('colEcCitaCelular', a.customerPhone), C.cell('colEcCitaServicio', a.serviceName), C.cell('colEcCitaAtiende', a.staffName),
                C.cell('colEcCitaDia', C.dayText(a.date)), C.cell('colEcCitaHora', a.time ? `${a.time}–${a.endTime}` : ''), C.cell('colEcCitaPrecio', C.priceText(a.price)), statusCell(a)],
        };
    });
    C.drawTable({ tableKey: TABLE, group: GROUP, columns: COLUMNS, rows, emptyText: t('main.cliNoAppts'), filteredText: t('main.emptyStateText'), hasAny: st.list.length > 0, downloadTitle: `${t('menu.catClientesAgenda')}_${t('menu.cliAgendaCitas')}` });
}
// Confirmar, cancelar o marcar realizada: se pregunta antes (cancelar y realizada no se deshacen)
async function change(a, status) {
    const ask = { confirmed: 'main.cliConfirmAsk', cancelled: 'main.cliCancelAsk', done: 'main.cliDoneAsk' }[status];
    const ok = await Dashboard.confirm(t(ask, { name: a.customerName || t('main.cliDeletedCustomer'), when: whenText(a) }));
    if (!ok) return;
    try {
        await C.api('POST', `${API}/${a.id}/status`, { status });
        Dashboard.showToast(t({ confirmed: 'main.cliConfirmed', cancelled: 'main.cliCancelled', done: 'main.cliDoneToast' }[status]), 'success');
        await load(true);
    } catch (err) {
        Dashboard.showToast(C.errorText(err), 'error');
        if (err.status === 409) load(true);
    }
}
})();
