// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Adelantos de quincena (Daniel, 2026-12-12; Oportunidades de Mi cartera, pieza 2).
// Lo que la EMPRESA hace con el adelanto de quincena de SU gente: da de alta a sus trabajadores (personas con cuenta de «Mi cartera» ligada al negocio), confirma el NETO de la quincena de cada uno y atiende los adelantos
// que piden (aprobar y anotar el descuento de esa quincena, rechazar con motivo, marcar «Descuento aplicado»). SGN no mueve dinero: solo anota; el descuento lo hace la empresa en su nómina.
// Dos tablas estándar (ec-adv-quincenas y ec-adv-pedidos, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// Rutas en endAdvanceBusinessRoutes.js (/api/business/adv/*). Con el servicio cerrado por SGN el servidor contesta 403 ADV_OFF y aquí solo se ve el aviso.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/adv';
const TQ = { table: 'ec-adv-quincenas', group: 'menu.cliAdelantos', columns: ['colAdvWorker', 'colAdvPeriod', 'colAdvNet', 'colAdvConfBy', 'colAdvConfAt', 'colAdvConfState'] };
const TR = { table: 'ec-adv-pedidos', group: 'menu.cliAdelantos', columns: ['colAdvReqWorker', 'colAdvReqPeriod', 'colAdvReqAmount', 'colAdvReqCost', 'colAdvReqTotal', 'colAdvReqStatus', 'colAdvReqAt', 'colAdvReqDecidedBy'] };
const st = { ab: {}, data: null, text: '', closed: false };
const $ = (id) => document.getElementById(id);
const money = (n) => (n === null || n === undefined || n === '' ? '' : `$${Number(n).toLocaleString(C.lang())}`);
// «2026-12-12 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
const STATE_CHIP = { none: 'cli-chip-off', inactive: 'cli-chip-off', confirmed: 'cli-chip-confirmed', used: 'cli-chip-done', disputed: 'cli-chip-pending' };
const STATUS_CHIP = { requested: 'cli-chip-pending', approved: 'cli-chip-confirmed', deducted: 'cli-chip-done', rejected: 'cli-chip-cancelled', cancelled: 'cli-chip-off' };

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTables(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTables(); });
    } catch (err) {
        console.error('Adelantos de quincena: failed to initialize', err);
    }
})();

function setClosed(closed) {
    st.closed = closed;
    $('adv-closed').hidden = !closed;
    $('adv-body').hidden = closed;
}
async function load() {
    try {
        const body = await C.api('GET', `${API}/overview`);
        apply(body);
    } catch (err) {
        if (err && err.body && err.body.code === 'ADV_OFF') { setClosed(true); return; }
        console.error('Adelantos de quincena: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    const s = body.settings || {};
    $('adv-settings-line').textContent = t('main.advSettingsLine', { cap: s.capPct, cost: s.costPct, min: money(s.minPesos), step: money(s.stepPesos) });
    drawTables(); mountButtons();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.advNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
const stateChip = (col, state) => { const td = document.createElement('td'); td.dataset.col = col; td.appendChild(C.chip(STATE_CHIP[state] || 'cli-chip-off', t(`main.advSt_${state}`))); return td; };
const statusChip = (col, row) => {
    const td = document.createElement('td'); td.dataset.col = col;
    const chip = C.chip(STATUS_CHIP[row.status] || 'cli-chip-off', t(`main.advReqSt_${row.status}`));
    if (row.status === 'rejected' && row.rejectReason) chip.title = row.rejectReason;
    td.appendChild(chip);
    return td;
};

function drawTables() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const qRows = d.confirmations.filter((r) => matches(st.text, r.workerName, t(`main.advSt_${r.state}`))).map((r) => {
        const actions = [];
        if (r.kind === 'confirmation' && r.state !== 'used') {
            actions.push(actionBtn('bx-edit', t('main.advChangeConf'), 'advConfirm', ab.canConfirm, () => openConfirm(r.workerId, r)));
            actions.push(actionBtn('bx-trash', t('main.advRemoveConf'), 'advRemoveConf', ab.canConfirm, () => removeConfirmation(r)));
        }
        if (r.kind === 'worker' && r.state === 'none') {
            actions.push(actionBtn('bx-check-circle', t('main.advConfirmBtn'), 'advConfirm', ab.canConfirm, () => openConfirm(r.workerId, null)));
            actions.push(actionBtn('bx-user-minus', t('main.advWorkerOff'), 'advWorkerOff', ab.canAddWorker, () => setWorkerActive(r, false)));
        }
        if (r.kind === 'worker' && r.state === 'inactive') actions.push(actionBtn('bx-user-check', t('main.advWorkerOn'), 'advWorkerOn', ab.canAddWorker, () => setWorkerActive(r, true)));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TQ.table, r.id)));
        const stateTd = stateChip('colAdvConfState', r.state);
        if (r.state === 'disputed' && r.disputeNote) stateTd.firstChild.title = r.disputeNote;
        return {
            record: r, actions,
            cells: [C.cell('colAdvWorker', r.workerName), C.cell('colAdvPeriod', C.dayText(r.payDate)), C.cell('colAdvNet', money(r.netPesos)), C.cell('colAdvConfBy', r.confirmedBy), C.cell('colAdvConfAt', whenText(r.confirmedAt)), stateTd],
        };
    });
    C.drawTable({ tableKey: TQ.table, group: TQ.group, columns: TQ.columns, rows: qRows, emptyText: t('main.advEmptyQ'), filteredText: t('main.emptyStateText'), hasAny: d.confirmations.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.advTitleQ')}` });

    const rRows = d.requests.filter((r) => matches(st.text, r.workerName, t(`main.advReqSt_${r.status}`))).map((r) => {
        const actions = [];
        if (r.status === 'requested') {
            actions.push(actionBtn('bx-check', t('main.advApprove'), 'advApprove', ab.canApprove, () => approve(r)));
            actions.push(actionBtn('bx-x', t('main.advReject'), 'advReject', ab.canReject, () => openReject(r)));
        }
        if (r.status === 'approved') actions.push(actionBtn('bx-check-double', t('main.advDeduct'), 'advDeduct', ab.canDeduct, () => deduct(r)));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TR.table, r.id)));
        return {
            record: r, actions,
            cells: [C.cell('colAdvReqWorker', r.workerName), C.cell('colAdvReqPeriod', C.dayText(r.payDate)), C.cell('colAdvReqAmount', money(r.amountPesos)), C.cell('colAdvReqCost', money(r.costPesos)), C.cell('colAdvReqTotal', money(r.totalPesos)),
                statusChip('colAdvReqStatus', r), C.cell('colAdvReqAt', whenText(r.requestedAt)), C.cell('colAdvReqDecidedBy', r.deductedBy || r.decidedBy)],
        };
    });
    C.drawTable({ tableKey: TR.table, group: TR.group, columns: TR.columns, rows: rRows, emptyText: t('main.advEmptyR'), filteredText: t('main.emptyStateText'), hasAny: d.requests.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.advTitleR')}` });
}
function mountButtons() {
    C.mountNewButton(TQ.table, 'adv-worker-new', 'main.advNewWorker', 'advNewWorker', () => openWorker());
    const btn = $('adv-worker-new');
    if (btn) { btn.disabled = !st.ab.canAddWorker; btn.title = st.ab.canAddWorker ? '' : lockedTitle(); }
}

// Lo que sale en un toast cuando algo falla: el código del servidor en el idioma de la pantalla
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        const out = await C.api(method, `${API}${path}`, body);
        apply(out);
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) {
        if (err && err.body && err.body.code === 'ADV_OFF') { setClosed(true); return false; }
        fail(err);
        return false;
    }
}

// ---- trabajadores ----
function openWorker() {
    const list = st.data ? st.data.candidates : [];
    const options = list.map((c) => `<option value="${esc(c.customerId)}">${esc(c.name)} · ${esc(c.phone)}</option>`).join('');
    C.modal(`<h3>${esc(t('main.advWorkerTitle'))}</h3>
        <p class="admin-hint">${esc(t('main.advWorkerHint'))}</p>
        ${list.length ? `<label for="adv-worker-pick">${esc(t('main.advWorkerPick'))}</label><select id="adv-worker-pick">${options}</select>` : `<p class="admin-hint">${esc(t('main.advWorkerNone'))}</p>`}
        <p class="admin-error" id="adv-worker-error" role="alert" hidden></p>
        <div class="admin-form-actions">${list.length ? `<button type="button" class="btn" data-cli-go>${esc(t('main.advWorkerAdd'))}</button>` : ''}<button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]');
        if (!go) return;
        go.addEventListener('click', async () => {
            go.disabled = true;
            const ok = await send('POST', '/workers', { customerId: Number(overlay.querySelector('#adv-worker-pick').value) }, 'main.advWorkerAdded');
            if (ok) close(); else go.disabled = false;
        });
        overlay.querySelector('#adv-worker-pick').focus();
    });
}
async function setWorkerActive(row, active) {
    if (!active && !(await Dashboard.confirm(t('main.advWorkerOffAsk', { name: row.workerName })))) return;
    await send('PUT', `/workers/${row.workerId}`, { active }, 'main.advWorkerSaved');
}

// ---- la quincena que se confirma ----
// El día de pago que se propone: el 15 de este mes, o el último día si ya pasó
function suggestedDate() {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((st.data && st.data.today) || '');
    if (!m) return '';
    const y = Number(m[1]); const mo = Number(m[2]); const day = Number(m[3]);
    const pad = (n) => String(n).padStart(2, '0');
    if (day <= 15) return `${y}-${pad(mo)}-15`;
    return `${y}-${pad(mo)}-${pad(new Date(Date.UTC(y, mo, 0)).getUTCDate())}`;
}
function openConfirm(workerId, row) {
    const worker = st.data.workers.find((w) => w.id === workerId);
    if (!worker) return;
    const s = st.data.settings;
    const isEdit = !!row;
    const addDays = (iso, n) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n)).toISOString().slice(0, 10); };
    const today = st.data.today;
    C.modal(`<h3>${esc(t('main.advConfirmTitle', { name: worker.name }))}</h3>
        <label for="adv-conf-date">${esc(t('main.advPayDate'))}</label>
        <input type="date" id="adv-conf-date" min="${esc(addDays(today, -1))}" max="${esc(addDays(today, st.data.limits.daysAhead))}" value="${esc(isEdit ? row.payDate : suggestedDate())}"${isEdit ? ' disabled' : ''}>
        <label for="adv-conf-net">${esc(t('main.advNetLabel'))}</label>
        <input type="number" id="adv-conf-net" min="1" max="${esc(st.data.limits.netMax)}" step="1" inputmode="numeric" value="${isEdit ? esc(row.netPesos) : ''}">
        <p class="admin-hint" id="adv-conf-hint">${esc(t('main.advNetHint', { cap: s.capPct, step: money(s.stepPesos) }))}</p>
        <p class="admin-error" id="adv-conf-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.advConfirmSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#adv-conf-error');
        const net = overlay.querySelector('#adv-conf-net');
        // «Podrá adelantar hasta …»: se calcula aquí solo para enseñarlo; el servidor lo vuelve a calcular
        const hint = overlay.querySelector('#adv-conf-hint');
        const showCap = () => {
            const n = Number(net.value);
            const max = Number.isInteger(n) && n > 0 ? Math.floor(Math.floor((n * s.capPct) / 100) / s.stepPesos) * s.stepPesos : 0;
            hint.textContent = max > 0 ? t('main.advNetHintMax', { cap: s.capPct, max: money(max), step: money(s.stepPesos) }) : t('main.advNetHint', { cap: s.capPct, step: money(s.stepPesos) });
        };
        net.addEventListener('input', showCap);
        const submit = async () => {
            err.hidden = true;
            go.disabled = true;
            try {
                apply(await C.api('PUT', `${API}/confirmations`, { workerId, payDate: overlay.querySelector('#adv-conf-date').value, net: net.value }));
                close(); Dashboard.showToast(t('main.advConfSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                if (e && e.body && e.body.code === 'ADV_OFF') { close(); setClosed(true); return; }
                err.textContent = C.errorText(e); err.hidden = false;
            }
        };
        go.addEventListener('click', submit);
        net.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } });
        (isEdit ? net : overlay.querySelector('#adv-conf-date')).focus();
    });
}
async function removeConfirmation(row) {
    if (!(await Dashboard.confirm(t('main.advRemoveAsk', { name: row.workerName, date: C.dayText(row.payDate) })))) return;
    await send('DELETE', `/confirmations/${row.id}`, undefined, 'main.advConfRemoved');
}

// ---- los adelantos que pidieron ----
async function approve(r) {
    if (!(await Dashboard.confirm(t('main.advApproveAsk', { name: r.workerName, amount: money(r.amountPesos), total: money(r.totalPesos), date: C.dayText(r.payDate) })))) return;
    await send('POST', `/requests/${r.id}/approve`, {}, 'main.advApproved');
}
async function deduct(r) {
    if (!(await Dashboard.confirm(t('main.advDeductAsk', { name: r.workerName, total: money(r.totalPesos), date: C.dayText(r.payDate) })))) return;
    await send('POST', `/requests/${r.id}/deduct`, {}, 'main.advDeducted');
}
function openReject(r) {
    C.modal(`<h3>${esc(t('main.advRejectTitle', { name: r.workerName }))}</h3>
        <label for="adv-reject-reason">${esc(t('main.advRejectReason'))}</label>
        <input type="text" id="adv-reject-reason" maxlength="${esc(st.data.limits.reason)}" autocomplete="off">
        <p class="admin-hint">${esc(t('main.advRejectHint'))}</p>
        <p class="admin-error" id="adv-reject-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.advReject'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#adv-reject-error');
        const input = overlay.querySelector('#adv-reject-reason');
        const submit = async () => {
            err.hidden = true;
            go.disabled = true;
            try {
                apply(await C.api('POST', `${API}/requests/${r.id}/reject`, { reason: input.value }));
                close(); Dashboard.showToast(t('main.advRejected'), 'success');
            } catch (e) {
                go.disabled = false;
                if (e && e.body && e.body.code === 'ADV_OFF') { close(); setClosed(true); return; }
                err.textContent = C.errorText(e); err.hidden = false;
            }
        };
        go.addEventListener('click', submit);
        input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } });
        input.focus();
    });
}
})();
