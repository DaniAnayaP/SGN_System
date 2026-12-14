// ---------------------------------------------------------------------------
// «Soporte de Mi cartera» (Servicio a Cliente, lado SaaS; Pulido de Mi cartera de servicios, Daniel, 2026-12-12): aquí, y SOLO aquí, se restablece el PIN de una persona que lo perdió. Ni el administrador de un
// negocio ni nadie de una compañía puede: la cuenta es de la persona y guarda sus finanzas. Flujo: soporte escribe el celular completo → ve el nombre y el celular ENMASCARADO (••••1234) → marca la casilla
// OBLIGATORIA «Verifiqué su identidad» → «Generar PIN temporal»: 6 números, un solo uso, vence en 24 horas. Se muestra UNA vez en una ventana que no se cierra sola; al cerrarla desaparece de la pantalla (no se
// guarda en ningún lado de este navegador). La persona entra con él y la app le pide elegir un PIN nuevo antes de usar nada. Abajo, el historial: a quién (su número de persona, nunca su celular), quién de soporte y cuándo.
// Pestaña «Solicitudes» (Pedir soporte, 2026-12-14): lo que las personas piden desde su app (Cuenta › Ayuda y soporte). Soporte ve a la persona con su nombre y su celular ENMASCARADO, el texto, las capturas y la conversación;
// contesta y cambia el estado (Recibida → En revisión → En trabajo → Por confirmar → Cerrada). La persona ve la respuesta como «Soporte de SGN» (sin quién fue). Necesita el botón «Atender las solicitudes de las personas» del árbol.
// Datos: GET /api/admin/wallet-support (lista + permisos), POST …/lookup y POST …/reset; GET …/tickets, GET …/tickets/:id, POST …/tickets/:id/reply; historial de cambios en /api/admin/saas-table-changes/soporte-mi-cartera y …/solicitudes-mi-cartera. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const TABLE_KEY = 'soporte-mi-cartera';
const API = '/api/admin/wallet-support';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['person', 'state', 'agent', 'createdAt', 'expiresAt', 'usedAt'];
const TICKETS_KEY = 'solicitudes-mi-cartera';
const TICKET_SEARCH = ['person', 'impact', 'where', 'state', 'createdAt', 'lastSgnAt'];
const TICKET_STATES = ['received', 'review', 'working', 'confirm', 'closed'];
const TICKET_IMPACTS = ['blocked', 'trouble', 'annoying', 'question'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const state = { canReset: false, hours: 24, perDay: 3, resets: [], found: null, person: null, pending: null, used24: 0, busy: false, verify: null, tab: 'pin', canTickets: false, ticketsOpen: 0, scope: 'open', tickets: [] };

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
// persistent = no se cierra con Esc ni tocando afuera (la ventana del PIN: se muestra una sola vez, no debe perderse por un toque sin querer)
function makeModal(html, persistent) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape' && !persistent) close(); };
    document.addEventListener('keydown', onKey);
    if (!persistent) overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, $: (sel) => overlay.querySelector(sel) };
}
function confirmBox(title, text, yesLabel) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ws-no">${esc(t('admin.walletCancel'))}</button><button type="button" class="btn" id="ws-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ws-yes').addEventListener('click', () => finish(true));
        modal.$('#ws-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#ws-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla (el servidor manda un código; el texto sale de aquí).
function explain(err) {
    const code = err.body && err.body.code;
    const key = `admin.walletErr_${code}`;
    const text = Dashboard.t(key);
    if (code && text !== key) return text;
    if (err.status === 403) return t('admin.walletErr_NO_ACCESS');
    if (err.status === 429) return t('admin.walletErr_RATE_LIMIT');
    return t('admin.walletErr_default');
}
const showError = (message) => { const el = $('ws-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.canTickets = !!out.canTickets; state.ticketsOpen = Number(out.ticketsOpen) || 0; state.canReset = !!out.canReset; state.hours = out.hours || 24; state.perDay = out.perDay || 3; state.resets = out.resets || []; state.verify = out.verify || null;
        showError('');
    } catch (err) { showError(explain(err)); return false; }
    return true;
}

// ---- la persona encontrada ------------------------------------------------------------------------------------------------------------------------
function renderLookup() {
    $('ws-locked').hidden = state.canReset;
    $('ws-search').disabled = !state.canReset || state.busy;
    $('ws-phone').disabled = !state.canReset;
}
function renderPerson() {
    const box = $('ws-person');
    if (state.found === null) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    if (state.found === false) { box.innerHTML = `<p class="admin-hint">${esc(t('admin.walletNotFound'))}</p>`; return; }
    const p = state.person;
    const facts = [t('admin.walletFactServices', { n: p.services })];
    if (p.lastLoginAt) facts.push(t('admin.walletFactLastLogin', { date: whenText(p.lastLoginAt) }));
    if (p.locked) facts.push(t('admin.walletFactLocked'));
    if (p.mustChangePin) facts.push(t('admin.walletFactMustChange'));
    if (state.pending && state.pending.state === 'pending') facts.push(t('admin.walletFactPending', { date: whenText(state.pending.expiresAt) }));
    facts.push(t('admin.walletFactResets', { n: state.used24, max: state.perDay }));
    const atLimit = state.used24 >= state.perDay;
    box.innerHTML = `<div class="ws-card">
        <div class="ws-card-head"><strong class="ws-name">${esc(p.name)}</strong><span class="ws-masked" data-help-key="wallet_masked">${esc(p.phoneMasked)}</span></div>
        <ul class="ws-facts">${facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        ${atLimit ? `<p class="admin-error" role="alert">${esc(t('admin.walletErr_TOO_MANY_RESETS'))}</p>` : ''}
        <label class="ws-check" data-help-key="wallet_identity"><input type="checkbox" id="ws-identity"${atLimit ? ' disabled' : ''}> <span>${esc(t('admin.walletIdentity'))}</span></label>
        <p class="admin-hint">${esc(t('admin.walletIdentityHint'))}</p>
        <div class="admin-form-actions"><button type="button" class="btn" id="ws-generate" data-help-key="wallet_generate" disabled>${esc(t('admin.walletGenerate'))}</button></div>
    </div>`;
    $('ws-identity').addEventListener('change', syncGenerate);
    $('ws-generate').addEventListener('click', generate);
    syncGenerate();
}
function syncGenerate() {
    const btn = $('ws-generate'); const check = $('ws-identity');
    if (btn && check) btn.disabled = !state.canReset || !check.checked || state.busy;
}
async function search() {
    const phone = $('ws-phone').value.replace(/\D+/g, '');
    showError('');
    state.found = null; state.person = null; state.pending = null; renderPerson();
    if (phone.length < 8) { showError(t('admin.walletErr_PHONE')); return; }
    state.busy = true; renderLookup();
    try {
        const out = await call('POST', `${API}/lookup`, { phone });
        state.found = !!out.found;
        if (out.found) { state.person = out.person; state.pending = out.pending || null; state.used24 = out.resetsLast24h || 0; }
        renderPerson();
    } catch (err) { showError(explain(err)); } finally { state.busy = false; renderLookup(); }
}
// El PIN temporal se enseña UNA vez; al cerrar la ventana se borra de la pantalla y de la memoria de esta página.
function showPin(out) {
    let pin = out.pin;
    const modal = makeModal(`<h3>${esc(t('admin.walletPinTitle', { name: out.person.name }))}</h3>
        <p class="exp-note">${esc(t('admin.walletPinNote', { hours: out.hours, date: whenText(out.expiresAt) }))}</p>
        <div class="ws-pin" id="ws-pin-value" data-help-key="wallet_pin" aria-live="polite">${esc(pin)}</div>
        <p class="admin-hint">${esc(t('admin.walletPinOnce'))}</p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ws-pin-copy">${esc(t('admin.walletPinCopy'))}</button><button type="button" class="btn" id="ws-pin-done">${esc(t('admin.walletPinDone'))}</button></div>`, true);
    modal.$('#ws-pin-copy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(pin); Dashboard.showToast(t('admin.walletPinCopied'), 'success'); } catch { /* sin portapapeles: el PIN está a la vista */ }
    });
    modal.$('#ws-pin-done').addEventListener('click', () => { pin = ''; modal.$('#ws-pin-value').textContent = ''; modal.close(); });
    modal.$('#ws-pin-done').focus();
}
async function generate() {
    const check = $('ws-identity');
    if (!state.person || !check || !check.checked || state.busy) return;
    if (!(await confirmBox(t('admin.walletConfirmTitle'), t('admin.walletConfirmText', { name: state.person.name, hours: state.hours }), t('admin.walletGenerate')))) return;
    showError('');
    state.busy = true; syncGenerate();
    try {
        const out = await call('POST', `${API}/reset`, { personId: state.person.id, identityChecked: check.checked === true });
        state.found = null; state.person = null; state.pending = null;
        $('ws-phone').value = '';
        renderPerson();
        showPin(out);
        Dashboard.showToast(t('admin.walletGenerated'), 'success');
        await load();
        renderRows();
    } catch (err) { showError(explain(err)); } finally { state.busy = false; syncGenerate(); }
}

// ---- la verificación del celular (al final de la pantalla): el interruptor, el proveedor de mensajes y totales anónimos ------------------------------------------------
function renderVerify() {
    const v = state.verify;
    if (!v) return;
    const badge = $('ws-verify-state');
    badge.textContent = t(v.enabled ? 'admin.walletVerifyStateOpen' : 'admin.walletVerifyStateClosed');
    badge.classList.toggle('on', !!v.enabled);
    const btn = $('ws-verify-btn');
    btn.textContent = t(v.enabled ? 'admin.walletVerifyClose' : 'admin.walletVerifyOpen');
    btn.disabled = !v.canToggle || state.busy;
    $('ws-verify-locked').hidden = !!v.canToggle;
    const p = v.provider || {};
    $('ws-verify-provider-text').textContent = p.ready ? (p.testOnly ? t('admin.walletVerifyProviderTest') : t('admin.walletVerifyProviderReady', { name: p.name })) : t('admin.walletVerifyProviderNone');
    const tot = v.totals || {};
    $('ws-verify-totals-list').innerHTML = [['walletVerifyTotalPeople', tot.people], ['walletVerifyTotalVerified', tot.verified], ['walletVerifyTotalDay', tot.sentDay], ['walletVerifyTotalMonth', tot.sentMonth]]
        .map(([key, n]) => `<li>${esc(t(`admin.${key}`))}: <strong>${esc(String(Number(n) || 0))}</strong></li>`).join('');
}
async function toggleVerify() {
    const v = state.verify;
    if (!v || !v.canToggle || state.busy) return;
    const opening = !v.enabled;
    const text = opening ? t(v.provider && v.provider.ready ? 'admin.walletVerifyConfirmOpenText' : 'admin.walletVerifyConfirmOpenNoProvider') : t('admin.walletVerifyConfirmCloseText');
    if (!(await confirmBox(t(opening ? 'admin.walletVerifyConfirmOpenTitle' : 'admin.walletVerifyConfirmCloseTitle'), text, t(opening ? 'admin.walletVerifyOpen' : 'admin.walletVerifyClose')))) return;
    showError('');
    state.busy = true; renderVerify();
    try {
        const out = await call('PUT', `${API}/verify`, { enabled: opening });
        state.verify = out.verify;
        Dashboard.showToast(t(state.verify.enabled ? 'admin.walletVerifyOpened' : 'admin.walletVerifyClosed'), 'success');
        await load();
    } catch (err) { showError(explain(err)); } finally { state.busy = false; renderVerify(); }
}

// ---- la pestaña «Solicitudes» -------------------------------------------------------------------------------------------------------------------------
const stateText = (st) => t(`admin.walletTkState_${TICKET_STATES.includes(st) ? st : 'received'}`);
const impactText = (k) => t(`admin.walletTkImpact_${TICKET_IMPACTS.includes(k) ? k : 'question'}`);
async function loadTickets() {
    if (!state.canTickets) { state.tickets = []; return; }
    try {
        const out = await call('GET', `${API}/tickets?scope=${state.scope === 'all' ? 'all' : 'open'}`);
        state.tickets = out.tickets || []; state.ticketsOpen = Number(out.open) || 0;
        showError('');
    } catch (err) { state.tickets = []; showError(explain(err)); }
}
function ticketActionsCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'admin-icon-btn';
    open.setAttribute('data-help-key', 'wallet_tk_open');
    open.setAttribute('aria-label', t('admin.walletTkOpen'));
    open.title = t('admin.walletTkOpen');
    open.innerHTML = '<i class="bx bx-message-square-detail" aria-hidden="true"></i>';
    open.addEventListener('click', () => openTicket(r.id));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(TICKETS_KEY, r.id)));
    td.append(open, history);
    return td;
}
function buildTicketRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    tr.append(
        ...systemCells(r),
        cell('person', [r.name, r.phoneMasked].filter(Boolean).join(' · ') || t('admin.walletPersonCell', { id: r.personId })), cell('impact', impactText(r.impact)), cell('where', r.where),
        cell('state', stateText(r.status)), cell('createdAt', whenText(r.createdAt)), cell('lastSgnAt', r.lastSgnAt ? whenText(r.lastSgnAt) : ''),
        ticketActionsCell(r),
    );
    return tr;
}
function renderTickets() {
    $('ws-tk-locked').hidden = state.canTickets;
    $('ws-tk-scope').disabled = !state.canTickets;
    $('ws-count-tickets').textContent = String(state.ticketsOpen);
    const tbody = getTbody(TICKETS_KEY);
    tbody.innerHTML = '';
    if (!state.tickets.length) { ensureEmptyState(tbody, TICKETS_KEY); return; }
    const fragment = document.createDocumentFragment();
    state.tickets.forEach((r) => fragment.appendChild(buildTicketRow(r)));
    tbody.appendChild(fragment);
    applyFilters();
}
function renderTabs() {
    document.querySelectorAll('[data-ws-tab]').forEach((btn) => {
        const on = btn.dataset.wsTab === state.tab;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
    });
    $('ws-pane-pin').hidden = state.tab !== 'pin';
    $('ws-pane-tickets').hidden = state.tab !== 'tickets';
}
// La solicitud completa en una ventana: lo que escribió la persona, sus capturas, la conversación y la respuesta de soporte
async function openTicket(id) {
    let t0;
    try { t0 = (await call('GET', `${API}/tickets/${id}`)).ticket; } catch (err) { showError(explain(err)); return; }
    let ticket = t0;
    const modal = makeModal('');
    const panel = modal.overlay.querySelector('.modal-panel');
    panel.classList.add('ws-tk-panel');
    const draw = () => {
        const shots = (ticket.files || []).map((f) => `<a href="${API}/tickets/${ticket.id}/files/${f.id}" target="_blank" rel="noopener" class="ws-tk-shot"><img src="${API}/tickets/${ticket.id}/files/${f.id}" alt="${esc(t('admin.walletTkShot'))}" loading="lazy"></a>`).join('');
        const talk = (ticket.messages || []).map((m) => {
            if (m.kind === 'event') return `<p class="ws-tk-ev">${esc(t(m.body === 'reopened' ? 'admin.walletTkEvReopened' : 'admin.walletTkEvResolved'))} <small>${esc(whenText(m.at))}</small></p>`;
            const sgn = m.kind === 'sgn';
            return `<div class="ws-tk-msg${sgn ? ' sgn' : ''}"><b>${esc(sgn ? (m.agent || t('admin.walletTkSgn')) : t('admin.walletTkPersonSays'))}</b><p>${esc(m.body)}</p><small>${esc(whenText(m.at))}</small></div>`;
        }).join('');
        const closed = ticket.status === 'closed';
        panel.innerHTML = `<h3>${esc(t('admin.walletTkTitle', { id: ticket.id }))}</h3>
            <ul class="ws-facts"><li>${esc(t('admin.walletTkWho'))}: <strong>${esc([ticket.name, ticket.phoneMasked].filter(Boolean).join(' · '))}</strong></li>
                <li>${esc(t('admin.walletTkImpactLabel'))}: <strong>${esc(impactText(ticket.impact))}</strong></li>${ticket.where ? `<li>${esc(t('admin.walletTkWhere'))}: <strong>${esc(ticket.where)}</strong></li>` : ''}
                <li>${esc(t('admin.walletTkReceived'))}: ${esc(whenText(ticket.createdAt))}</li><li>${esc(t('admin.walletTkStatus'))}: <strong>${esc(stateText(ticket.status))}</strong>${closed ? ` · ${esc(t(ticket.closedBy === 'person' ? 'admin.walletTkClosedByPerson' : 'admin.walletTkClosedBySgn'))}` : ''}</li></ul>
            <h4 class="ws-tk-h">${esc(t('admin.walletTkText'))}</h4><p class="ws-tk-body">${esc(ticket.text)}</p>
            ${shots ? `<h4 class="ws-tk-h">${esc(t('admin.walletTkShots'))}</h4><div class="ws-tk-shots">${shots}</div>` : ''}
            <h4 class="ws-tk-h">${esc(t('admin.walletTkTalk'))}</h4>${talk || `<p class="admin-hint">${esc(t('admin.walletTkNoTalk'))}</p>`}
            <div class="ws-tk-reply"><label class="lg-field"><span>${esc(t('admin.walletTkReplyLabel'))}</span><textarea class="lg-input" id="ws-tk-reply" rows="4" maxlength="1000"></textarea></label>
                <label class="lg-field"><span>${esc(t('admin.walletTkStateLabel'))}</span><select class="lg-input" id="ws-tk-state">${TICKET_STATES.map((st) => `<option value="${st}"${st === ticket.status ? ' selected' : ''}>${esc(stateText(st))}</option>`).join('')}</select></label>
                <p class="admin-hint">${esc(t('admin.walletTkWarn'))}</p><p class="admin-error" id="ws-tk-err" role="alert" hidden></p></div>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ws-tk-close">${esc(t('admin.walletTkCloseWin'))}</button><button type="button" class="btn" id="ws-tk-send">${esc(t('admin.walletTkSend'))}</button></div>`;
        panel.querySelector('#ws-tk-close').addEventListener('click', () => modal.close());
        panel.querySelector('#ws-tk-send').addEventListener('click', send);
        panel.querySelector('#ws-tk-reply').focus({ preventScroll: true });
    };
    let sending = false;
    async function send() {
        if (sending) return;
        const body = panel.querySelector('#ws-tk-reply').value.trim(); const status = panel.querySelector('#ws-tk-state').value;
        const err = panel.querySelector('#ws-tk-err');
        const show = (text) => { err.textContent = text || ''; err.hidden = !text; };
        if (!body && status === ticket.status) { show(t('admin.walletTkNeedSomething')); return; }
        sending = true; show('');
        try {
            const out = await call('POST', `${API}/tickets/${ticket.id}/reply`, { ...(body ? { body } : {}), ...(status !== ticket.status ? { status } : {}) });
            ticket = out.ticket; state.ticketsOpen = Number(out.open) || 0;
            Dashboard.showToast(t('admin.walletTkSentToast'), 'success');
            await loadTickets(); renderTickets();
            draw();
        } catch (e) { show(explain(e)); } finally { sending = false; }
    }
    draw();
}

// ---- la tabla de restablecimientos --------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (esta cuenta no es de ninguna compañía), la pantalla y el momento en que se generó el PIN temporal.
function systemCells(r) {
    const d = new Date(r.createdAt);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasWalletSupport'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
function actionsCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(TABLE_KEY, r.id)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    tr.append(
        ...systemCells(r),
        cell('person', t('admin.walletPersonCell', { id: r.personId })), cell('state', t(`admin.walletState_${r.state}`)), cell('agent', r.agent),
        cell('createdAt', whenText(r.createdAt)), cell('expiresAt', whenText(r.expiresAt)), cell('usedAt', r.usedAt ? whenText(r.usedAt) : ''),
        actionsCell(r),
    );
    return tr;
}
function getTbody(key = TABLE_KEY) { return document.querySelector(`[data-table-id="${key}"] table.data-table`).tBodies[0]; }
function ensureEmptyState(tbody, key = TABLE_KEY) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${key}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderRows() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.resets.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.resets.forEach((r) => fragment.appendChild(buildRow(r)));
    tbody.appendChild(fragment);
    applyFilters();
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    [[TABLE_KEY, SEARCH_COLUMNS], [TICKETS_KEY, TICKET_SEARCH]].forEach(([key, columns]) => {
        getTbody(key).querySelectorAll('tr').forEach((tr) => {
            if (tr.querySelector('td.data-table-empty-cell')) return;
            if (!text) { tr.hidden = false; return; }
            const haystack = columns.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
            tr.hidden = !SearchSyntax.matches('contains', text, haystack);
        });
    });
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));
Dashboard.registerSaasTableHistory(TICKETS_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TICKETS_KEY));

function wire() {
    $('ws-search').addEventListener('click', search);
    $('ws-verify-btn').addEventListener('click', toggleVerify);
    $('ws-phone').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); search(); } });
    // el celular se escribe solo con números (se aceptan espacios y guiones al pegar: se quitan)
    $('ws-phone').addEventListener('input', (event) => { event.target.value = event.target.value.replace(/[^\d\s-]/g, ''); });
    document.querySelector('.ss-tabs').addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-ws-tab]');
        if (!btn || btn.dataset.wsTab === state.tab) return;
        state.tab = btn.dataset.wsTab;
        renderTabs();
        if (state.tab === 'tickets') { await loadTickets(); renderTickets(); }
        window.dispatchEvent(new Event('resize')); // una tabla que estaba oculta al cargar necesita medirse al mostrarse
    });
    $('ws-tk-scope').addEventListener('change', async () => { state.scope = $('ws-tk-scope').value === 'all' ? 'all' : 'open'; await loadTickets(); renderTickets(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderLookup(); renderPerson(); renderRows(); renderVerify(); renderTickets(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-soporte-mi-cartera-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderLookup();
        renderRows();
        renderVerify();
        renderTabs();
        renderTickets(); // la pestaña «Solicitudes» enseña de entrada cuántas hay abiertas; la lista se pide al abrirla
    } catch (err) {
        console.error('Soporte de Mi cartera failed to initialize:', err);
    }
})();
})();
