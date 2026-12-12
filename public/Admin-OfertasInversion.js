// ---------------------------------------------------------------------------
// «Ofertas de inversión» (Servicio a Cliente, lado SaaS; Oportunidades de Mi cartera, pieza 1 «Invertir»; Daniel, 2026-12-12): SGN o GEIPSA crean y publican aquí las ofertas que las personas ven en la pestaña
// «Oportunidades» de su app (Mi cartera), abren o cierran el interruptor global «Oportunidades para clientes» (apagado por omisión) y atienden a quien dice «Me interesa».
// Dos tablas: «Ofertas» (crear, editar, publicar o cerrar) e «Intereses recibidos» (invitar a conversar, «Sin cupo», registrar la inversión). SGN NO presta ni mueve dinero: «Registrar inversión» solo ANOTA
// que la persona y el emisor cerraron su trato fuera de la app. Del interesado el emisor ve únicamente su nombre, su celular, el monto y el resultado de su perfil.
// Datos: GET /api/admin/opportunities y las rutas de escritura de /api/admin/opportunities/* (server.js → endOpportunitiesAdmin.js); historial en /api/admin/saas-table-changes/ofertas-inversion e intereses-inversion.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/opportunities';
const OFFERS_KEY = 'ofertas-inversion';
const INTERESTS_KEY = 'intereses-inversion';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const OFFER_SEARCH = ['name', 'issuer', 'min', 'term', 'returnPct', 'risk', 'mode', 'used', 'status'];
const INTEREST_SEARCH = ['offer', 'person', 'phone', 'profile', 'amount', 'status', 'sentAt', 'handledBy'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const money = (pesos) => `$${Number(pesos).toLocaleString(locale())}`;
const state = { tab: 'offers', enabled: false, can: {}, offers: [], interests: [], limits: {}, loaded: false };

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
function makeModal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, $: (sel) => overlay.querySelector(sel) };
}
// Una pregunta de «¿seguro?» con dos botones; devuelve una promesa con true/false.
function confirmBox(title, text, yesLabel) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="op-no">${esc(t('admin.oppCancel'))}</button><button type="button" class="btn" id="op-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#op-yes').addEventListener('click', () => finish(true));
        modal.$('#op-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#op-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.oppErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.oppErr_FORBIDDEN');
    const key = `admin.oppErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.oppErr_default') : text;
}
const showError = (message) => { const el = $('op-error'); el.textContent = message || ''; el.hidden = !message; };
const noLeafTitle = () => t('admin.oppNoLeaf');

// ---- nombres que se ven ----------------------------------------------------------------------------------------------------------------------------
const issuerText = (o) => `${o.issuerName}${o.isExample ? ` · ${t('admin.oppExampleTag')}` : ''}`;
const riskText = (risk) => t(`admin.oppRisk_${risk}`);
const modeText = (mode) => t(`admin.oppMode_${mode}`);
const offerStatusText = (s) => t(`admin.oppStatus_${s}`);
const interestStatusText = (s) => t(`admin.oppIStatus_${s}`);
const profileText = (p) => (p ? t(`admin.oppProfile_${p}`) : '—');

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.can = out.can || {}; state.offers = out.offers || []; state.interests = out.interests || []; state.limits = out.limits || {}; state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}

// ---- el interruptor global (apagado por omisión) ------------------------------------------------------------------------------------------------
function renderSwitch() {
    const on = state.enabled;
    const badge = $('op-switch-state');
    badge.textContent = t(on ? 'admin.oppOpen' : 'admin.oppClosed');
    badge.classList.toggle('on', on);
    const btn = $('op-switch-btn');
    btn.textContent = t(on ? 'admin.oppCloseBtn' : 'admin.oppOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : noLeafTitle();
    $('op-switch-locked').hidden = !!state.can.toggle;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.oppConfirmOpenTitle' : 'admin.oppConfirmCloseTitle'), t(opening ? 'admin.oppConfirmOpenText' : 'admin.oppConfirmCloseText'), t(opening ? 'admin.oppOpenBtn' : 'admin.oppCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        renderSwitch();
        Dashboard.showToast(t(state.enabled ? 'admin.oppOpened' : 'admin.oppClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- tablas ------------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (las ofertas valen para todos), la pantalla y el momento en que se creó o se envió.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasInvestOffers'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
function miniButton(td, label, act, id, allowed, helpKey, extra) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary sc-mini';
    btn.dataset.opAct = act;
    btn.dataset.opId = String(id);
    if (extra) Object.entries(extra).forEach(([k, v]) => { btn.dataset[k] = v; });
    btn.dataset.helpKey = helpKey;
    btn.textContent = label;
    btn.disabled = !allowed;
    if (!allowed) btn.title = noLeafTitle();
    td.appendChild(btn);
    return btn;
}
function historyButton(td, tableKey, id) {
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(tableKey, id)));
    td.appendChild(history);
}
function offerActions(o) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    miniButton(td, t('admin.oppEdit'), 'edit', o.id, !!state.can.edit, 'opp_rowEdit');
    const next = o.status === 'draft' ? 'published' : o.status === 'published' ? 'closed' : 'published';
    miniButton(td, t(o.status === 'draft' ? 'admin.oppPublish' : o.status === 'published' ? 'admin.oppCloseOffer' : 'admin.oppReopen'), 'status', o.id, !!state.can.status, 'opp_rowStatus', { opNext: next });
    historyButton(td, OFFERS_KEY, o.id);
    return td;
}
function buildOfferRow(o) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(o.id);
    tr.append(
        ...systemCells(o.createdAt),
        cell('name', o.name), cell('issuer', issuerText(o)), cell('min', money(o.minPesos)), cell('term', t('admin.oppMonths', { n: o.termMonths })), cell('returnPct', `${o.returnPct} %`),
        cell('risk', riskText(o.risk)), cell('mode', modeText(o.mode)), cell('used', o.usedPct == null ? '' : `${o.usedPct} %`), cell('status', offerStatusText(o.status)),
        offerActions(o),
    );
    return tr;
}
function interestActions(i) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const live = !i.anonymous && ['interest', 'invited'].includes(i.status);
    miniButton(td, t('admin.oppInvite'), 'invite', i.id, live && i.status === 'interest' && !!state.can.invite, 'opp_rowInvite');
    miniButton(td, t('admin.oppNoCapacity'), 'nocapacity', i.id, live && !!state.can.nocapacity, 'opp_rowNocap');
    miniButton(td, t('admin.oppInvest'), 'invest', i.id, live && !!state.can.invest, 'opp_rowInvest');
    historyButton(td, INTERESTS_KEY, i.id);
    return td;
}
function buildInterestRow(i) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(i.id);
    tr.append(
        ...systemCells(i.createdAt),
        cell('offer', i.offerName), cell('person', i.anonymous ? t('admin.oppDeletedPerson') : i.personName), cell('phone', i.personPhone), cell('profile', profileText(i.profile)),
        cell('amount', money(i.amountPesos)), cell('status', interestStatusText(i.status)), cell('sentAt', whenText(i.createdAt)), cell('handledBy', i.handledBy),
        interestActions(i),
    );
    return tr;
}
function getTbody(tableKey) { return document.querySelector(`[data-table-id="${tableKey}"] table.data-table`).tBodies[0]; }
function ensureEmptyState(tbody, tableKey) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${tableKey}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderTable(tableKey, rows, build) {
    const tbody = getTbody(tableKey);
    tbody.innerHTML = '';
    if (!rows.length) { ensureEmptyState(tbody, tableKey); return; }
    const fragment = document.createDocumentFragment();
    rows.forEach((row) => fragment.appendChild(build(row)));
    tbody.appendChild(fragment);
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    [[OFFERS_KEY, OFFER_SEARCH], [INTERESTS_KEY, INTEREST_SEARCH]].forEach(([key, columns]) => {
        getTbody(key).querySelectorAll('tr').forEach((tr) => {
            if (tr.querySelector('td.data-table-empty-cell')) return;
            if (!text) { tr.hidden = false; return; }
            const haystack = columns.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
            tr.hidden = !SearchSyntax.matches('contains', text, haystack);
        });
    });
}
function renderTabs() {
    document.querySelectorAll('[data-op-tab]').forEach((btn) => {
        const on = btn.dataset.opTab === state.tab;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
    });
    $('op-pane-offers').hidden = state.tab !== 'offers';
    $('op-pane-interests').hidden = state.tab !== 'interests';
    $('op-count-offers').textContent = String(state.offers.length);
    $('op-count-interests').textContent = String(state.interests.length);
}
function renderAll() {
    renderSwitch();
    renderTabs();
    $('op-new').disabled = !state.can.create;
    $('op-new').title = state.can.create ? '' : noLeafTitle();
    renderTable(OFFERS_KEY, state.offers, buildOfferRow);
    renderTable(INTERESTS_KEY, state.interests, buildInterestRow);
    applyFilters();
}
Dashboard.registerSaasTableHistory(OFFERS_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(OFFERS_KEY));
Dashboard.registerSaasTableHistory(INTERESTS_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(INTERESTS_KEY));

// ---- crear y editar una oferta ---------------------------------------------------------------------------------------------------------------------
const FIELD_ERROR_IDS = { NAME: 'of-name', ISSUER: 'of-issuer', ISSUER_NAME: 'of-issuer-name', MIN: 'of-min', TERM: 'of-term', RETURN: 'of-return', RISK: 'of-risk', MODE: 'of-mode', CAPACITY: 'of-capacity', WHAT: 'of-what', USE: 'of-use', EXIT: 'of-exit' };
function offerForm(offer) {
    const editing = !!offer;
    const lock = editing && offer.locked;
    const lim = state.limits;
    const opt = (value, label, current) => `<option value="${esc(value)}"${current === value ? ' selected' : ''}>${esc(label)}</option>`;
    const dis = lock ? ' disabled' : '';
    const modal = makeModal(`<h3>${esc(t(editing ? 'admin.oppFormEdit' : 'admin.oppFormNew'))}</h3>
        ${lock ? `<p class="exp-note">${esc(t('admin.oppLockedNote'))}</p>` : ''}
        <label for="of-name">${esc(t('admin.oppF_name'))}</label>
        <input type="text" id="of-name" maxlength="${lim.name || 80}" autocomplete="off" value="${esc(editing ? offer.name : '')}">
        <label for="of-issuer">${esc(t('admin.oppF_issuer'))}</label>
        <select id="of-issuer"${dis}>${opt('geipsa', 'GEIPSA', editing ? offer.issuerKind : 'geipsa')}${opt('sgn', 'SGN', editing ? offer.issuerKind : '')}${opt('other', t('admin.oppIssuerOther'), editing ? offer.issuerKind : '')}</select>
        <label for="of-issuer-name" id="of-issuer-name-label">${esc(t('admin.oppF_issuerName'))}</label>
        <input type="text" id="of-issuer-name" maxlength="${lim.issuerName || 80}" autocomplete="off" value="${esc(editing && offer.issuerKind === 'other' ? offer.issuerName : '')}"${dis}>
        <label><input type="checkbox" id="of-example"${!editing || offer.isExample ? ' checked' : ''}> ${esc(t('admin.oppF_example'))}</label>
        <label for="of-min">${esc(t('admin.oppF_min'))}</label>
        <input type="text" id="of-min" inputmode="numeric" autocomplete="off" value="${esc(editing ? offer.minPesos : '')}"${dis}>
        <label for="of-term">${esc(t('admin.oppF_term'))}</label>
        <input type="text" id="of-term" inputmode="numeric" autocomplete="off" value="${esc(editing ? offer.termMonths : '')}"${dis}>
        <label for="of-return">${esc(t('admin.oppF_return'))}</label>
        <input type="text" id="of-return" inputmode="decimal" autocomplete="off" value="${esc(editing ? offer.returnPct : '')}"${dis}>
        <label for="of-risk">${esc(t('admin.oppF_risk'))}</label>
        <select id="of-risk"${dis}>${opt('low', riskText('low'), editing ? offer.risk : '')}${opt('medium', riskText('medium'), editing ? offer.risk : 'medium')}${opt('high', riskText('high'), editing ? offer.risk : '')}</select>
        <label for="of-mode">${esc(t('admin.oppF_mode'))}</label>
        <select id="of-mode"${dis}>${opt('open', modeText('open'), editing ? offer.mode : 'open')}${opt('invite', modeText('invite'), editing ? offer.mode : '')}</select>
        <label for="of-capacity">${esc(t('admin.oppF_capacity'))}</label>
        <input type="text" id="of-capacity" inputmode="numeric" autocomplete="off" value="${esc(editing && offer.capacityPesos ? offer.capacityPesos : '')}">
        <label for="of-what">${esc(t('admin.oppF_what'))}</label>
        <textarea id="of-what" rows="3" maxlength="${lim.text || 600}">${esc(editing ? offer.what : '')}</textarea>
        <label for="of-use">${esc(t('admin.oppF_use'))}</label>
        <textarea id="of-use" rows="3" maxlength="${lim.text || 600}">${esc(editing ? offer.use : '')}</textarea>
        <label for="of-exit">${esc(t('admin.oppF_exit'))}</label>
        <textarea id="of-exit" rows="3" maxlength="${lim.text || 600}">${esc(editing ? offer.exit : '')}</textarea>
        <div id="of-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="of-cancel">${esc(t('admin.oppCancel'))}</button><button type="button" class="btn" id="of-save">${esc(t('admin.oppSave'))}</button></div>`);
    const syncIssuer = () => {
        const other = modal.$('#of-issuer').value === 'other';
        // display por CSSOM (permitido por la CSP): la regla «label { display: block }» del panel le gana al atributo hidden
        modal.$('#of-issuer-name').style.display = other ? '' : 'none';
        modal.$('#of-issuer-name-label').style.display = other ? '' : 'none';
    };
    modal.$('#of-issuer').addEventListener('change', syncIssuer);
    syncIssuer();
    modal.$('#of-cancel').addEventListener('click', modal.close);
    modal.$('#of-name').focus();
    modal.$('#of-save').addEventListener('click', async () => {
        const errorEl = modal.$('#of-error');
        const body = {
            name: modal.$('#of-name').value, issuerKind: modal.$('#of-issuer').value, issuerName: modal.$('#of-issuer-name').value, isExample: modal.$('#of-example').checked,
            min: modal.$('#of-min').value, term: modal.$('#of-term').value, returnPct: modal.$('#of-return').value, risk: modal.$('#of-risk').value, mode: modal.$('#of-mode').value,
            capacity: modal.$('#of-capacity').value, what: modal.$('#of-what').value, use: modal.$('#of-use').value, exit: modal.$('#of-exit').value,
        };
        modal.$('#of-save').disabled = true;
        errorEl.hidden = true;
        try {
            await (editing ? call('PUT', `${API}/offers/${offer.id}`, body) : call('POST', `${API}/offers`, body));
            modal.close();
            await load();
            renderAll();
            Dashboard.showToast(t(editing ? 'admin.oppSaved' : 'admin.oppCreated'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#of-save').disabled = false;
            const field = err.body && FIELD_ERROR_IDS[err.body.code] && modal.$(`#${FIELD_ERROR_IDS[err.body.code]}`);
            if (field) field.focus();
        }
    });
}

// ---- publicar, cerrar o reabrir ---------------------------------------------------------------------------------------------------------------------
async function changeStatus(id, next) {
    const offer = state.offers.find((o) => o.id === id);
    if (!offer) return;
    const key = next === 'closed' ? 'Close' : offer.status === 'closed' ? 'Reopen' : 'Publish';
    const ok = await confirmBox(t(`admin.opp${key}Title`, { name: offer.name }), t(`admin.opp${key}Text`), t(`admin.opp${key}Yes`));
    if (!ok) return;
    try {
        await call('POST', `${API}/offers/${id}/status`, { status: next });
        await load();
        renderAll();
        Dashboard.showToast(t(`admin.opp${key}Done`), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- atender un interés ------------------------------------------------------------------------------------------------------------------------------------
async function sendAction(id, action, extra) {
    try {
        await call('POST', `${API}/interests/${id}/action`, { action, ...(extra || {}) });
        await load();
        renderAll();
        Dashboard.showToast(t(`admin.opp_done_${action}`), 'success');
        return true;
    } catch (err) { showError(explain(err)); return false; }
}
async function handleInterest(id, action) {
    const interest = state.interests.find((i) => i.id === id);
    if (!interest) return;
    showError('');
    if (action === 'invest') {
        const modal = makeModal(`<h3>${esc(t('admin.oppInvestTitle'))}</h3>
            <p class="exp-note">${esc(t('admin.oppInvestText', { name: interest.personName, offer: interest.offerName }))}</p>
            <label for="inv-amount">${esc(t('admin.oppInvestAmount'))}</label>
            <input type="text" id="inv-amount" inputmode="numeric" autocomplete="off" value="${esc(interest.amountPesos)}">
            <div id="inv-error" class="admin-error" role="alert" hidden></div>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="inv-no">${esc(t('admin.oppCancel'))}</button><button type="button" class="btn" id="inv-yes">${esc(t('admin.oppInvest'))}</button></div>`);
        modal.$('#inv-no').addEventListener('click', modal.close);
        modal.$('#inv-amount').focus();
        modal.$('#inv-yes').addEventListener('click', async () => {
            const errorEl = modal.$('#inv-error');
            modal.$('#inv-yes').disabled = true;
            errorEl.hidden = true;
            try {
                await call('POST', `${API}/interests/${id}/action`, { action: 'invest', amount: modal.$('#inv-amount').value });
                modal.close();
                await load();
                renderAll();
                Dashboard.showToast(t('admin.opp_done_invest'), 'success');
            } catch (err) { errorEl.textContent = explain(err); errorEl.hidden = false; modal.$('#inv-yes').disabled = false; }
        });
        return;
    }
    const key = action === 'invite' ? 'Invite' : 'NoCapacity';
    const ok = await confirmBox(t(`admin.opp${key}Title`), t(`admin.opp${key}Text`, { name: interest.personName }), t(`admin.opp${key}Yes`));
    if (ok) await sendAction(id, action);
}

function wire() {
    document.querySelector('.ss-tabs').addEventListener('click', (event) => {
        const btn = event.target.closest('[data-op-tab]');
        if (!btn || btn.dataset.opTab === state.tab) return;
        state.tab = btn.dataset.opTab;
        renderTabs();
        window.dispatchEvent(new Event('resize')); // una tabla que estaba oculta al cargar necesita medirse al mostrarse
    });
    $('op-switch-btn').addEventListener('click', toggleSwitch);
    $('op-new').addEventListener('click', () => offerForm(null));
    document.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-op-act]');
        if (!btn || btn.disabled) return;
        const id = Number(btn.dataset.opId);
        const act = btn.dataset.opAct;
        if (act === 'edit') { const offer = state.offers.find((o) => o.id === id); if (offer) offerForm(offer); }
        else if (act === 'status') changeStatus(id, btn.dataset.opNext);
        else handleInterest(id, act);
    });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-ofertas-inversion-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        if (!ok) { renderAll(); return; }
        renderAll();
    } catch (err) {
        console.error('Ofertas de inversión failed to initialize:', err);
    }
})();
})();
