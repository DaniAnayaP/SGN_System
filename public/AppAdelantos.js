// ---------------------------------------------------------------------------
// App · «Adelantos de quincena» (Daniel, 2026-12-12): la misma pantalla de la Web (Mis clientes › Atención a clientes › Mi negocio › Adelantos de quincena) hecha para el celular de la empresa.
//   · «Adelantos»: los que pidieron los trabajadores → Aprobar (anota el descuento de ESA quincena), Rechazar con motivo y, cuando la empresa ya lo descontó de su nómina, «Descuento aplicado»;
//   · «Quincenas»: la quincena (el NETO) que la empresa confirma de cada trabajador con cuenta ligada, cambiarla o quitarla, y agregar o desactivar trabajadores. Sin esa confirmación la persona no puede pedir.
//   SGN no mueve dinero: solo ANOTA. Mismos datos y mismas reglas que la Web: el servidor es el mismo (/api/business/adv/*), lo revisa todo igual y cada cambio queda en el historial de su tabla.
//   · cada botón es del árbol: sin su hoja se ve con candado (no escondido) y el servidor lo rechaza igual; con el servicio cerrado por SGN solo sale el aviso «todavía no está abierto».
//   · TODO sirve sin internet: cada acción lleva su clave, la hora real y el idioma, queda en la cola («En cola») y se manda sola al volver la señal; si ya no valía (otro la atendió primero) sale en «No se aplicó» y queda en el historial como «Sin efecto».
// Lo compartido (idioma, estilo, cola, avisos, candados, historial) vive en AppBizCommon.js.
// ---------------------------------------------------------------------------
(function () {
const { t, esc, showToast, el, money, whenText, dayText, pill, errorText, createScreen } = window.AppBiz;
const S = createScreen({
    api: '/api/business/adv', cachePrefix: 'sgn-am-adv-', recordPrefix: 'am-adv', titleKey: 'menu.cliAdelantos', offCode: 'ADV_OFF',
    closedTitleKey: 'main.advClosedTitle', closedTextKey: 'main.advClosedText',
});
const TABLE_Q = 'ec-adv-quincenas';
const TABLE_R = 'ec-adv-pedidos';
const STATUS_PILL = { requested: 'ag-st-pending', approved: 'ag-st-confirmed', deducted: 'ag-st-done', rejected: 'ag-st-cancelled', cancelled: 'am-pill-off' };
const STATE_PILL = { none: 'am-pill-off', inactive: 'am-pill-off', confirmed: 'ag-st-confirmed', used: 'ag-st-done', disputed: 'ag-st-pending' };
const NEW_STATUS = { approve: 'approved', reject: 'rejected', deduct: 'deducted' };
let view = 'list';      // 'list' | 'worker' | 'confirm' | 'reject' | 'history'
let tab = 'requests';   // 'requests' | 'pay'
let form = null;        // lo que se está capturando (sobrevive a repintar)

// --- Lo que ya se hizo pero sigue en la cola: se ve aplicado y marcado «En cola» ---------------------------------------------------------
function derived() {
    const d = S.data;
    if (!d) return null;
    const requests = d.requests.map((r) => ({ ...r, queued: false }));
    const rows = d.confirmations.map((r) => ({ ...r, queued: false, removed: false }));
    const newWorkers = [];
    S.queue.forEach((p) => {
        let m;
        if (p.method === 'POST' && (m = /^\/requests\/(\d+)\/(approve|reject|deduct)$/.exec(p.rel))) {
            const r = requests.find((x) => x.id === Number(m[1]));
            if (r) { r.queued = true; r.status = NEW_STATUS[m[2]]; if (m[2] === 'reject') r.rejectReason = p.body.reason || ''; }
        } else if (p.method === 'POST' && p.rel === '/workers') {
            const c = (d.candidates || []).find((x) => x.customerId === Number(p.body.customerId));
            newWorkers.push({ customerId: Number(p.body.customerId), name: c ? c.name : '…', phone: c ? c.phone : '' });
        } else if (p.method === 'PUT' && (m = /^\/workers\/(\d+)$/.exec(p.rel))) {
            const row = rows.find((x) => x.kind === 'worker' && x.workerId === Number(m[1]));
            if (row) { row.queued = true; row.state = p.body.active ? 'none' : 'inactive'; }
        } else if (p.method === 'PUT' && p.rel === '/confirmations') {
            const wid = Number(p.body.workerId);
            const same = rows.find((x) => x.kind === 'confirmation' && x.workerId === wid && x.payDate === p.body.payDate);
            const holder = rows.find((x) => x.kind === 'worker' && x.workerId === wid && x.state === 'none');
            const target = same || holder;
            if (target) { Object.assign(target, { kind: 'confirmation', state: 'confirmed', payDate: p.body.payDate, netPesos: Number(p.body.net), queued: true }); }
            else {
                const w = (d.workers || []).find((x) => x.id === wid);
                rows.push({ id: `q${wid}-${p.body.payDate}`, kind: 'confirmation', workerId: wid, workerName: w ? w.name : '…', payDate: p.body.payDate, netPesos: Number(p.body.net), state: 'confirmed', queued: true, removed: false, confirmedBy: '', confirmedAt: '' });
            }
        } else if (p.method === 'DELETE' && (m = /^\/confirmations\/(\d+)$/.exec(p.rel))) {
            const row = rows.find((x) => x.kind === 'confirmation' && x.id === Number(m[1]));
            if (row) { row.queued = true; row.removed = true; }
        }
    });
    const queuedIds = new Set(newWorkers.map((w) => w.customerId));
    return { requests, rows, newWorkers, candidates: (d.candidates || []).filter((c) => !queuedIds.has(c.customerId)) };
}

// --- Mandar una acción (el resultado: true si salió bien o quedó en la cola) -----------------------------------------------------------
async function run({ method, path, body, description, recordKey, doneKey }) {
    const r = await S.act({ method, path, body, description, recordKey });
    if (r.queued) { showToast(t('home.amSavedOffline')); return { ok: true, queued: true }; }
    if (!r.ok) return { ok: false, result: r };
    if (doneKey) showToast(t(doneKey));
    return { ok: true, queued: false };
}
const failToast = (out) => { if (out.result) showToast(errorText(out.result)); };
const desc = (name, key) => `${t('menu.cliAdelantos')} · ${name || ''} · ${t(key)}`;

// --- Acciones sobre un adelanto pedido ---------------------------------------------------------------------------------------------------
async function approve(r) {
    if (!window.confirm(t('main.advApproveAsk', { name: r.workerName, amount: money(r.amountPesos), total: money(r.totalPesos), date: dayText(r.payDate) }))) return;
    const out = await run({ method: 'POST', path: `/requests/${r.id}/approve`, body: {}, description: desc(r.workerName, 'main.advApprove'), recordKey: `r${r.id}`, doneKey: 'main.advApproved' });
    if (out.ok) render(); else { failToast(out); render(); }
}
async function deduct(r) {
    if (!window.confirm(t('main.advDeductAsk', { name: r.workerName, total: money(r.totalPesos), date: dayText(r.payDate) }))) return;
    const out = await run({ method: 'POST', path: `/requests/${r.id}/deduct`, body: {}, description: desc(r.workerName, 'main.advDeduct'), recordKey: `r${r.id}`, doneKey: 'main.advDeducted' });
    if (out.ok) render(); else { failToast(out); render(); }
}
// --- Acciones sobre trabajadores y quincenas ---------------------------------------------------------------------------------------------
async function setWorkerActive(row, active) {
    if (!active && !window.confirm(t('main.advWorkerOffAsk', { name: row.workerName }))) return;
    const out = await run({ method: 'PUT', path: `/workers/${row.workerId}`, body: { active }, description: desc(row.workerName, active ? 'main.advWorkerOn' : 'main.advWorkerOff'), recordKey: `w${row.workerId}`, doneKey: 'main.advWorkerSaved' });
    if (out.ok) render(); else { failToast(out); render(); }
}
async function removeConfirmation(row) {
    if (!window.confirm(t('main.advRemoveAsk', { name: row.workerName, date: dayText(row.payDate) }))) return;
    const out = await run({ method: 'DELETE', path: `/confirmations/${row.id}`, body: {}, description: desc(row.workerName, 'main.advRemoveConf'), recordKey: `c${row.id}`, doneKey: 'main.advConfRemoved' });
    if (out.ok) render(); else { failToast(out); render(); }
}

// --- Pantallas de captura ---------------------------------------------------------------------------------------------------------------
function go(next, data) { view = next; form = data || null; render(); }
function field(label, inner) { return `<label class="pm-app-lbl">${esc(label)}</label>${inner}`; }
function errorBox() { return el('p', 'pm-app-note am-error', ''); }
function showError(box, out) {
    if (out.result && out.result.body && out.result.body.code === 'ADV_OFF') { go('list'); return; }
    box.textContent = out.result ? errorText(out.result) : '';
    box.hidden = !box.textContent;
}
function formActions(onSave, saveLabel) {
    const two = el('div', 'pm-app-two');
    const save = S.button({ icon: 'bx-check', label: saveLabel, allowed: true, onClick: onSave });
    const cancel = S.button({ icon: 'bx-x', label: t('main.cliCancelDialog'), allowed: true, secondary: true, onClick: () => go('list') });
    two.append(save, cancel);
    return two;
}

function renderWorkerForm() {
    S.titleEl.textContent = t('main.advWorkerTitle');
    const d = derived();
    const box = el('div', 'pm-app-card');
    box.appendChild(el('p', 'pm-app-note', esc(t('main.advWorkerHint'))));
    if (!d.candidates.length) { box.appendChild(el('p', 'pm-app-note', esc(t('main.advWorkerNone')))); S.bodyEl.appendChild(box); return; }
    box.insertAdjacentHTML('beforeend', field(t('main.advWorkerPick'), `<select class="pm-app-input" id="am-worker-pick">${d.candidates.map((c) => `<option value="${esc(c.customerId)}">${esc(c.name)} · ${esc(c.phone)}</option>`).join('')}</select>`));
    const err = errorBox(); err.hidden = true; err.setAttribute('role', 'alert');
    box.appendChild(err);
    box.appendChild(formActions(async () => {
        const sel = box.querySelector('#am-worker-pick');
        const c = d.candidates.find((x) => String(x.customerId) === sel.value);
        const out = await run({ method: 'POST', path: '/workers', body: { customerId: Number(sel.value) }, description: desc(c ? c.name : '', 'main.advWorkerAdd'), recordKey: `n${sel.value}`, doneKey: 'main.advWorkerAdded' });
        if (out.ok) go('list'); else showError(err, out);
    }, t('main.advWorkerAdd')));
    S.bodyEl.appendChild(box);
}

const addDays = (iso, n) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n)).toISOString().slice(0, 10); };
// El día de pago que se propone: el 15 de este mes, o el último día si ya pasó
function suggestedDate(today) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today || '');
    if (!m) return '';
    const y = Number(m[1]); const mo = Number(m[2]); const day = Number(m[3]);
    const pad = (n) => String(n).padStart(2, '0');
    return day <= 15 ? `${y}-${pad(mo)}-15` : `${y}-${pad(mo)}-${pad(new Date(Date.UTC(y, mo, 0)).getUTCDate())}`;
}
function renderConfirmForm() {
    const f = form;
    S.titleEl.textContent = t('main.advConfirmTitle', { name: f.workerName });
    const s = S.data.settings; const lim = S.data.limits; const today = S.data.today;
    const box = el('div', 'pm-app-card');
    box.insertAdjacentHTML('beforeend', field(t('main.advPayDate'), `<input class="pm-app-input" type="date" id="am-conf-date" min="${esc(addDays(today, -1))}" max="${esc(addDays(today, lim.daysAhead))}" value="${esc(f.payDate || suggestedDate(today))}"${f.isEdit ? ' disabled' : ''}>`));
    box.insertAdjacentHTML('beforeend', field(t('main.advNetLabel'), `<input class="pm-app-input" type="number" id="am-conf-net" min="1" max="${esc(lim.netMax)}" step="1" inputmode="numeric" value="${esc(f.net)}">`));
    const hint = el('p', 'pm-app-note', esc(t('main.advNetHint', { cap: s.capPct, step: money(s.stepPesos) })));
    box.appendChild(hint);
    const net = box.querySelector('#am-conf-net');
    const showCap = () => {
        const n = Number(net.value);
        const max = Number.isInteger(n) && n > 0 ? Math.floor(Math.floor((n * s.capPct) / 100) / s.stepPesos) * s.stepPesos : 0;
        hint.textContent = max > 0 ? t('main.advNetHintMax', { cap: s.capPct, max: money(max), step: money(s.stepPesos) }) : t('main.advNetHint', { cap: s.capPct, step: money(s.stepPesos) });
        f.net = net.value;
    };
    net.addEventListener('input', showCap); showCap();
    const date = box.querySelector('#am-conf-date');
    date.addEventListener('change', () => { f.payDate = date.value; });
    const err = errorBox(); err.hidden = true; err.setAttribute('role', 'alert');
    box.appendChild(err);
    box.appendChild(formActions(async () => {
        const payDate = box.querySelector('#am-conf-date').value;
        const out = await run({ method: 'PUT', path: '/confirmations', body: { workerId: f.workerId, payDate, net: net.value }, description: desc(f.workerName, 'main.advConfirmBtn'), recordKey: `w${f.workerId}`, doneKey: 'main.advConfSaved' });
        if (out.ok) go('list'); else showError(err, out);
    }, t('main.advConfirmSave')));
    S.bodyEl.appendChild(box);
}
function renderRejectForm() {
    const f = form;
    S.titleEl.textContent = t('main.advRejectTitle', { name: f.workerName });
    const box = el('div', 'pm-app-card');
    box.insertAdjacentHTML('beforeend', field(t('main.advRejectReason'), `<input class="pm-app-input" type="text" id="am-reject-reason" maxlength="${esc(S.data.limits.reason)}" autocomplete="off" value="${esc(f.reason)}">`));
    box.appendChild(el('p', 'pm-app-note', esc(t('main.advRejectHint'))));
    const input = box.querySelector('#am-reject-reason');
    input.addEventListener('input', () => { f.reason = input.value; });
    const err = errorBox(); err.hidden = true; err.setAttribute('role', 'alert');
    box.appendChild(err);
    box.appendChild(formActions(async () => {
        const out = await run({ method: 'POST', path: `/requests/${f.id}/reject`, body: { reason: input.value }, description: desc(f.workerName, 'main.advReject'), recordKey: `r${f.id}`, doneKey: 'main.advRejected' });
        if (out.ok) go('list'); else showError(err, out);
    }, t('main.advReject')));
    S.bodyEl.appendChild(box);
}

// --- La lista ---------------------------------------------------------------------------------------------------------------------------
function metaRows(rows) { return `<div class="pm-app-meta pm-app-meta-flat">${rows.filter(Boolean).map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`; }
function card(name, pills, rows, note) {
    const c = el('div', 'pm-app-card');
    c.innerHTML = `<div class="pm-app-line"><div class="pm-app-line-main"><p>${esc(name)}</p></div><span class="inc-app-pills">${pills.join('')}</span></div>${metaRows(rows)}${note ? `<p class="pm-app-note">${esc(note)}</p>` : ''}`;
    return c;
}
function actionsRow(buttons) { const row = el('div', 'am-actions'); buttons.forEach((b) => row.appendChild(b)); return row; }
const historyBtn = (tableKey, id, label) => S.button({ helpKey: 'changeHistory', icon: 'bx-history', label: t('home.amHistory'), allowed: true, secondary: true, onClick: () => { view = 'history'; form = { tableKey, id, label }; return S.history(tableKey, id, label); } });

function requestCard(r) {
    const pills = [pill(STATUS_PILL[r.status], t(`main.advReqSt_${r.status}`))];
    if (r.queued) pills.push(pill('pm-app-pill-queued', t('home.agInQueue')));
    const c = card(r.workerName, pills, [
        [t('main.colAdvReqPeriod'), dayText(r.payDate)], [t('main.colAdvReqAmount'), money(r.amountPesos)], [t('main.colAdvReqCost'), money(r.costPesos)], [t('main.colAdvReqTotal'), money(r.totalPesos)],
        [t('main.colAdvReqAt'), whenText(r.requestedAt)], (r.deductedBy || r.decidedBy) ? [t('main.colAdvReqDecidedBy'), r.deductedBy || r.decidedBy] : null,
    ], r.status === 'rejected' && r.rejectReason ? `${t('main.advRejectReason')}: ${r.rejectReason}` : '');
    const ab = S.ab; const btns = [];
    if (r.status === 'requested' && !r.queued) {
        btns.push(S.button({ helpKey: 'advApprove', icon: 'bx-check', label: t('main.advApprove'), allowed: ab.canApprove, onClick: () => approve(r) }));
        btns.push(S.button({ helpKey: 'advReject', icon: 'bx-x', label: t('main.advReject'), allowed: ab.canReject, secondary: true, onClick: () => go('reject', { id: r.id, workerName: r.workerName, reason: '' }) }));
    }
    if (r.status === 'approved' && !r.queued) btns.push(S.button({ helpKey: 'advDeduct', icon: 'bx-check-double', label: t('main.advDeduct'), allowed: ab.canDeduct, onClick: () => deduct(r) }));
    if (!r.queued) btns.push(historyBtn(TABLE_R, r.id, `#${r.id} · ${r.workerName}`));
    c.appendChild(actionsRow(btns));
    return c;
}
function payCard(r) {
    const pills = [pill(STATE_PILL[r.state], r.removed ? t('home.amWillRemove') : t(`main.advSt_${r.state}`))];
    if (r.queued) pills.push(pill('pm-app-pill-queued', t('home.agInQueue')));
    const isRow = r.kind === 'confirmation';
    const c = card(r.workerName, pills, isRow ? [
        [t('main.colAdvPeriod'), dayText(r.payDate)], [t('main.colAdvNet'), money(r.netPesos)], r.confirmedBy ? [t('main.colAdvConfBy'), r.confirmedBy] : null, r.confirmedAt ? [t('main.colAdvConfAt'), whenText(r.confirmedAt)] : null,
    ] : [], r.state === 'disputed' && r.disputeNote ? r.disputeNote : '');
    const ab = S.ab; const btns = [];
    if (!r.queued) {
        if (isRow && r.state !== 'used') {
            btns.push(S.button({ helpKey: 'advConfirm', icon: 'bx-edit', label: t('main.advChangeConf'), allowed: ab.canConfirm, onClick: () => go('confirm', { workerId: r.workerId, workerName: r.workerName, payDate: r.payDate, net: String(r.netPesos), isEdit: true }) }));
            btns.push(S.button({ helpKey: 'advRemoveConf', icon: 'bx-trash', label: t('main.advRemoveConf'), allowed: ab.canConfirm, secondary: true, onClick: () => removeConfirmation(r) }));
        }
        if (!isRow && r.state === 'none') {
            btns.push(S.button({ helpKey: 'advConfirm', icon: 'bx-check-circle', label: t('main.advConfirmBtn'), allowed: ab.canConfirm, onClick: () => go('confirm', { workerId: r.workerId, workerName: r.workerName, payDate: '', net: '', isEdit: false }) }));
            btns.push(S.button({ helpKey: 'advWorkerOff', icon: 'bx-user-minus', label: t('main.advWorkerOff'), allowed: ab.canAddWorker, secondary: true, onClick: () => setWorkerActive(r, false) }));
        }
        if (!isRow && r.state === 'inactive') btns.push(S.button({ helpKey: 'advWorkerOn', icon: 'bx-user-check', label: t('main.advWorkerOn'), allowed: ab.canAddWorker, onClick: () => setWorkerActive(r, true) }));
        if (typeof r.id === 'number' || /^w\d+$/.test(String(r.id))) btns.push(historyBtn(TABLE_Q, r.id, r.workerName));
    }
    c.appendChild(actionsRow(btns));
    return c;
}

function renderList() {
    S.titleEl.textContent = t('menu.cliAdelantos');
    S.banners();
    if (S.gate()) return;
    const d = derived();
    if (!d) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); return; }
    const s = S.data.settings;
    S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.advSettingsLine', { cap: s.capPct, cost: s.costPct, min: money(s.minPesos), step: money(s.stepPesos) }))));
    const tabs = el('div', 'am-tabs');
    tabs.innerHTML = `<button type="button" class="am-tab${tab === 'requests' ? ' active' : ''}" data-tab="requests">${esc(t('home.amTabAdvances'))}</button><button type="button" class="am-tab${tab === 'pay' ? ' active' : ''}" data-tab="pay">${esc(t('home.amTabPay'))}</button>`;
    tabs.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
    S.bodyEl.appendChild(tabs);
    if (tab === 'requests') {
        if (!d.requests.length) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.advEmptyR')))); return; }
        d.requests.forEach((r) => S.bodyEl.appendChild(requestCard(r)));
        return;
    }
    S.bodyEl.appendChild(S.button({ helpKey: 'advNewWorker', icon: 'bx-user-plus', label: t('main.advNewWorker'), allowed: S.ab.canAddWorker, onClick: () => go('worker') }));
    d.newWorkers.forEach((w) => S.bodyEl.appendChild(card(w.name, [pill('pm-app-pill-queued', t('home.agInQueue'))], [[t('main.advWorkerPick'), w.phone || '—']])));
    if (!d.rows.length && !d.newWorkers.length) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.advEmptyQ')))); return; }
    d.rows.forEach((r) => S.bodyEl.appendChild(payCard(r)));
}

function render() {
    S.bodyEl.innerHTML = '';
    if (S.mode !== 'ok' || !S.data) { view = 'list'; }
    if (view === 'worker') renderWorkerForm();
    else if (view === 'confirm' && form) renderConfirmForm();
    else if (view === 'reject' && form) renderRejectForm();
    else if (view === 'history' && form) S.history(form.tableKey, form.id, form.label);
    else { view = 'list'; renderList(); }
}
S.onBack = () => { if (view !== 'list') { view = 'list'; form = null; render(); return true; } return false; };
S.boot(render);
})();
