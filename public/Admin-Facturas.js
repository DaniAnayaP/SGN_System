// ---------------------------------------------------------------------------
// «Facturas para personas» (Servicio a Cliente, lado SaaS; Mi cartera de servicios, pieza 1 de Facturas; Daniel, 2026-12-12): SGN abre o cierra aquí el servicio «Facturas» para TODAS las personas (apagado por omisión) y fija sus topes
// (razones sociales activas por persona y gastos por mes). La pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve nombres, RFC, comercios, importes, UUID ni archivos de las personas.
// Datos: GET /api/admin/invoices y PUT /api/admin/invoices/switch | /limits (server.js → endInvoicesAdmin.js); historial en /api/admin/saas-table-changes/facturas-personas.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/invoices';
const TABLE_KEY = 'facturas-personas';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['month', 'people', 'entities', 'expenses', 'open', 'overdue', 'invoiced', 'problem', 'noInvoice', 'files', 'size'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { enabled: false, can: {}, limits: {}, total: {}, months: [], crypto: null, mail: null, wa: null, team: null, qr: null, dir: [], portal: null, portalItems: [], loaded: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-no">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#iv-yes').addEventListener('click', () => finish(true));
        modal.$('#iv-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#iv-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.invErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.invErr_FORBIDDEN');
    const key = `admin.invErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.invErr_default') : text;
}
const showError = (message) => { const el = $('iv-error'); el.textContent = message || ''; el.hidden = !message; };
const noLeafTitle = () => t('admin.invNoLeaf');

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.can = out.can || {}; state.limits = out.limits || {}; state.total = out.total || {}; state.months = out.months || []; state.crypto = out.crypto || null; state.mail = out.mail || null; state.wa = out.wa || null; state.team = out.team || null; state.qr = out.qr || null; state.portal = out.portal || null; state.loaded = true;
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
    const badge = $('iv-switch-state');
    badge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed');
    badge.classList.toggle('on', on);
    const btn = $('iv-switch-btn');
    btn.textContent = t(on ? 'admin.invCloseBtn' : 'admin.invOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : noLeafTitle();
    $('iv-switch-locked').hidden = !!state.can.toggle;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.invConfirmOpenTitle' : 'admin.invConfirmCloseTitle'), t(opening ? 'admin.invConfirmOpenText' : 'admin.invConfirmCloseText'), t(opening ? 'admin.invOpenBtn' : 'admin.invCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        renderSwitch();
        Dashboard.showToast(t(state.enabled ? 'admin.invOpened' : 'admin.invClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- los topes -----------------------------------------------------------------------------------------------------------------------------------------
function renderLimits() {
    const lim = state.limits;
    $('iv-limits-state').textContent = `${t('admin.invLimitsNow', { entities: lim.maxEntities == null ? '—' : lim.maxEntities, month: lim.maxPerMonth == null ? '—' : lim.maxPerMonth })} · ${t('admin.invLimitsNowRules', { rules: lim.maxRules == null ? '—' : lim.maxRules })}`;
    const btn = $('iv-limits-btn');
    btn.disabled = !state.can.limits;
    btn.title = state.can.limits ? '' : noLeafTitle();
    $('iv-limits-locked').hidden = !!state.can.limits;
}
function limitsForm() {
    const lim = state.limits;
    const modal = makeModal(`<h3>${esc(t('admin.invLimitsFormTitle'))}</h3>
        <label for="iv-f-entities">${esc(t('admin.invF_entities', { max: lim.maxEntitiesCeil }))}</label>
        <input type="text" id="iv-f-entities" inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(lim.maxEntities)}">
        <label for="iv-f-month">${esc(t('admin.invF_month', { max: lim.maxPerMonthCeil }))}</label>
        <input type="text" id="iv-f-month" inputmode="numeric" autocomplete="off" maxlength="5" value="${esc(lim.maxPerMonth)}">
        <label for="iv-f-rules">${esc(t('admin.invF_rules', { max: lim.maxRulesCeil }))}</label>
        <input type="text" id="iv-f-rules" inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(lim.maxRules)}">
        <div id="iv-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-f-cancel">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-f-save">${esc(t('admin.invSave'))}</button></div>`);
    modal.$('#iv-f-cancel').addEventListener('click', modal.close);
    modal.$('#iv-f-entities').focus();
    modal.$('#iv-f-save').addEventListener('click', async () => {
        const errorEl = modal.$('#iv-f-error');
        const entities = modal.$('#iv-f-entities').value.trim(); const month = modal.$('#iv-f-month').value.trim(); const rules = modal.$('#iv-f-rules').value.trim();
        const inRange = (text, max) => /^\d{1,5}$/.test(text) && Number(text) >= 1 && Number(text) <= max;
        if (!inRange(entities, lim.maxEntitiesCeil) || !inRange(month, lim.maxPerMonthCeil) || !inRange(rules, lim.maxRulesCeil)) { errorEl.textContent = t('admin.invErr_LIMITS'); errorEl.hidden = false; return; }
        modal.$('#iv-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/limits`, { maxEntities: Number(entities), maxPerMonth: Number(month), maxRules: Number(rules) });
            modal.close();
            state.limits = { ...state.limits, ...(out.limits || {}) };
            renderLimits();
            Dashboard.showToast(t('admin.invLimitsSaved'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#iv-f-save').disabled = false;
        }
    });
}

// ---- la tabla (totales anónimos por mes) -------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los totales valen para todos), la pantalla y el primer día del mes que resume la fila.
function systemCells(month) {
    const m = /^(\d{4})-(\d{2})$/.exec(month || '');
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(NaN);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasInvoices'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
const monthText = (month) => { const m = /^(\d{4})-(\d{2})$/.exec(month || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : month; };
const megabytes = (bytes) => (Number(bytes || 0) / 1048576).toFixed(2);
function actionsCell() {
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
    // el historial de esta pantalla es el de TODA la tabla (el interruptor y los topes), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.month);
    tr.append(
        ...systemCells(r.month),
        cell('month', monthText(r.month)), cell('people', r.people), cell('entities', r.entities), cell('expenses', r.expenses), cell('open', r.open), cell('overdue', r.overdue), cell('invoiced', r.invoiced), cell('problem', r.problem),
        cell('noInvoice', r.noInvoice), cell('files', r.files), cell('size', megabytes(r.bytes)),
        actionsCell(),
    );
    return tr;
}
function getTbody() { return document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0]; }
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
    if (!state.months.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.months.forEach((row) => fragment.appendChild(buildRow(row)));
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
// ---- el cifrado (al final de la pantalla): solo dice si la llave está puesta y cuánto falta por cifrar; la llave jamás se ve ni se escribe aquí ----------------------------------
function renderCrypto() {
    const c = state.crypto;
    const badge = $('iv-crypto-state'); const extra = $('iv-crypto-extra');
    if (!badge || !extra) return;
    if (!c) { badge.textContent = ''; extra.hidden = true; return; }
    badge.textContent = t(c.ready ? 'admin.invCryptoReady' : c.state === 'bad' ? 'admin.invCryptoBad' : 'admin.invCryptoMissing');
    badge.classList.toggle('on', !!c.ready);
    const lines = [];
    lines.push(c.pending > 0 ? t('admin.invCryptoPending', { n: c.pending }) : t('admin.invCryptoDone'));
    if (c.hasOld) lines.push(t('admin.invCryptoOld'));
    extra.textContent = lines.join(' ');
    extra.hidden = false;
}
// ---- el correo de Facturas (pieza 3, al FINAL de la pantalla): si el servidor ya tiene proveedor de correo, los dos interruptores (apagados por omisión) y los topes. Solo se ven NOMBRES de variables, jamás sus valores; el buzón de recepción no existe todavía ----
const MAIL_VAR_HELP = { SMTP_HOST: 'admin.invMailVar_SMTP_HOST', MAIL_FROM: 'admin.invMailVar_MAIL_FROM', SMTP_USER: 'admin.invMailVar_SMTP_USER', SMTP_PASS: 'admin.invMailVar_SMTP_PASS', MAIL_SUPPORT_EMAIL: 'admin.invMailVar_MAIL_SUPPORT_EMAIL', MAIL_TEXTS_REVIEWED: 'admin.invMailVar_MAIL_TEXTS_REVIEWED' };
function renderMail() {
    const m = state.mail;
    const set = (id, text, hide) => { const el = $(id); if (!el) return; el.textContent = text || ''; el.hidden = hide !== undefined ? hide : !text; };
    if (!m) { set('iv-mail-state', ''); set('iv-mail-why', ''); set('iv-mail-counts', ''); set('iv-mail-inbound', ''); return; }
    const badge = $('iv-mail-state');
    badge.textContent = t(m.available ? 'admin.invMailAvailable' : `admin.invMailReason_${m.reason || 'PROVIDER'}`);
    badge.classList.toggle('on', !!m.available);
    // lo que falta, explicado variable por variable (solo nombres)
    if (m.missing && m.missing.length) set('iv-mail-why', `${t('admin.invMailMissing', { vars: m.missing.join(', ') })} ${m.missing.map((v) => (MAIL_VAR_HELP[v] ? `${v}: ${t(MAIL_VAR_HELP[v])}` : v)).join(' ')}`);
    else set('iv-mail-why', '');
    const c = m.counts || {};
    set('iv-mail-counts', t('admin.invMailCounts', { queued: c.queued || 0, sentToday: c.sentToday || 0, failedToday: c.failedToday || 0, sentMonth: c.sentMonth || 0, active: c.active || 0, consents: c.consents || 0 }));
    set('iv-mail-inbound', t('admin.invMailInbound', { pattern: (m.inbound && m.inbound.pattern) || '' }));
    for (const which of ['global', 'service']) {
        const on = which === 'global' ? m.globalOn : m.serviceOn;
        const label = which === 'global' ? 'Global' : 'Service';
        const badgeEl = $(`iv-mail-${which}-state`); badgeEl.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); badgeEl.classList.toggle('on', !!on);
        const btn = $(`iv-mail-${which}-btn`);
        btn.textContent = t(on ? `admin.invMail${label}Close` : `admin.invMail${label}Open`);
        const allowed = !!(state.can && state.can[`mail${label}`]);
        // abrir exige que el servidor ya esté listo (proveedor, soporte y textos); cerrar siempre se puede
        btn.disabled = !allowed || (!on && !m.ready);
        btn.title = !allowed ? noLeafTitle() : (!on && !m.ready ? t('admin.invMailNotReadyTip') : '');
        $(`iv-mail-${which}-locked`).hidden = allowed;
    }
    const cp = (m.caps || {});
    $('iv-mail-caps-state').textContent = t('admin.invMailCapsNow', { person: cp.perPerson == null ? '—' : cp.perPerson, all: cp.global == null ? '—' : cp.global });
    const capsBtn = $('iv-mail-caps-btn');
    capsBtn.disabled = !(state.can && state.can.mailCaps);
    capsBtn.title = capsBtn.disabled ? noLeafTitle() : '';
    $('iv-mail-caps-locked').hidden = !capsBtn.disabled;
}
async function toggleMailSwitch(which) {
    const m = state.mail; if (!m) return;
    const opening = !(which === 'global' ? m.globalOn : m.serviceOn);
    const label = which === 'global' ? 'Global' : 'Service';
    const ok = await confirmBox(t(opening ? `admin.invMail${label}ConfirmOpenTitle` : `admin.invMail${label}ConfirmCloseTitle`), t(opening ? `admin.invMail${label}ConfirmOpenText` : `admin.invMail${label}ConfirmCloseText`), t(opening ? `admin.invMail${label}Open` : `admin.invMail${label}Close`));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/mail/${which}`, { enabled: opening });
        state.mail = out.mail || state.mail;
        showError('');
        renderMail();
        Dashboard.showToast(t(opening ? 'admin.invMailOpened' : 'admin.invMailClosedToast'), 'success');
    } catch (err) { showError(explain(err)); await load(); renderMail(); }
}
function mailCapsForm() {
    const cp = state.mail.caps || {};
    const modal = makeModal(`<h3>${esc(t('admin.invMailCapsFormTitle'))}</h3>
        <label for="iv-mc-person">${esc(t('admin.invMailF_person', { max: cp.perPersonCeil }))}</label>
        <input type="text" id="iv-mc-person" inputmode="numeric" autocomplete="off" maxlength="3" value="${esc(cp.perPerson)}">
        <label for="iv-mc-all">${esc(t('admin.invMailF_all', { max: cp.globalCeil }))}</label>
        <input type="text" id="iv-mc-all" inputmode="numeric" autocomplete="off" maxlength="5" value="${esc(cp.global)}">
        <div id="iv-mc-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-mc-cancel">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-mc-save">${esc(t('admin.invSave'))}</button></div>`);
    modal.$('#iv-mc-cancel').addEventListener('click', modal.close);
    modal.$('#iv-mc-person').focus();
    modal.$('#iv-mc-save').addEventListener('click', async () => {
        const errorEl = modal.$('#iv-mc-error');
        const person = modal.$('#iv-mc-person').value.trim(); const all = modal.$('#iv-mc-all').value.trim();
        const inRange = (text, max) => /^\d{1,5}$/.test(text) && Number(text) >= 1 && Number(text) <= max;
        if (!inRange(person, cp.perPersonCeil) || !inRange(all, cp.globalCeil)) { errorEl.textContent = t('admin.invErr_MAIL_CAPS'); errorEl.hidden = false; return; }
        modal.$('#iv-mc-save').disabled = true; errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/mail/caps`, { perPerson: Number(person), global: Number(all) });
            modal.close();
            state.mail = out.mail || state.mail;
            renderMail();
            Dashboard.showToast(t('admin.invMailCapsSaved'), 'success');
        } catch (err) { errorEl.textContent = explain(err); errorEl.hidden = false; modal.$('#iv-mc-save').disabled = false; }
    });
}
// ---- el WhatsApp de Facturas (pieza 6, al FINAL de la pantalla): lo mismo que el correo. Hoy NO hay proveedor de mensajes: la pantalla lo dice claro («Sin proveedor de mensajes configurado»), los dos interruptores están cerrados y no se pueden abrir. Solo NOMBRES de variables, jamás valores ----
const WA_VAR_HELP = { MSG_TRANSPORT: 'admin.invWaVar_MSG_TRANSPORT', MAIL_SUPPORT_EMAIL: 'admin.invWaVar_MAIL_SUPPORT_EMAIL', MSG_TEXTS_REVIEWED: 'admin.invWaVar_MSG_TEXTS_REVIEWED' };
function renderWa() {
    const m = state.wa;
    const set = (id, text, hide) => { const el = $(id); if (!el) return; el.textContent = text || ''; el.hidden = hide !== undefined ? hide : !text; };
    if (!m) { set('iv-wa-state', ''); set('iv-wa-why', ''); set('iv-wa-counts', ''); return; }
    const badge = $('iv-wa-state');
    badge.textContent = t(m.available ? 'admin.invWaAvailable' : `admin.invWaReason_${m.reason || 'PROVIDER'}`);
    badge.classList.toggle('on', !!m.available);
    if (m.missing && m.missing.length) set('iv-wa-why', `${t('admin.invWaMissing', { vars: m.missing.join(', ') })} ${m.missing.map((v) => (WA_VAR_HELP[v] ? `${v}: ${t(WA_VAR_HELP[v])}` : v)).join(' ')}`);
    else set('iv-wa-why', '');
    const c = m.counts || {};
    set('iv-wa-counts', t('admin.invWaCounts', { queued: c.queued || 0, sentToday: c.sentToday || 0, failedToday: c.failedToday || 0, sentMonth: c.sentMonth || 0, active: c.active || 0, consents: c.consents || 0, manual: c.manualMonth || 0 }));
    for (const which of ['global', 'service']) {
        const on = which === 'global' ? m.globalOn : m.serviceOn;
        const label = which === 'global' ? 'Global' : 'Service';
        const badgeEl = $(`iv-wa-${which}-state`); badgeEl.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); badgeEl.classList.toggle('on', !!on);
        const btn = $(`iv-wa-${which}-btn`);
        btn.textContent = t(on ? `admin.invWa${label}Close` : `admin.invWa${label}Open`);
        const allowed = !!(state.can && state.can[`wa${label}`]);
        // abrir exige que el servidor ya esté listo (proveedor, soporte y textos); cerrar siempre se puede
        btn.disabled = !allowed || (!on && !m.ready);
        btn.title = !allowed ? noLeafTitle() : (!on && !m.ready ? t('admin.invWaNotReadyTip') : '');
        $(`iv-wa-${which}-locked`).hidden = allowed;
    }
    const cp = (m.caps || {});
    $('iv-wa-caps-state').textContent = t('admin.invWaCapsNow', { person: cp.perPerson == null ? '—' : cp.perPerson, all: cp.global == null ? '—' : cp.global });
    const capsBtn = $('iv-wa-caps-btn');
    capsBtn.disabled = !(state.can && state.can.waCaps);
    capsBtn.title = capsBtn.disabled ? noLeafTitle() : '';
    $('iv-wa-caps-locked').hidden = !capsBtn.disabled;
}
async function toggleWaSwitch(which) {
    const m = state.wa; if (!m) return;
    const opening = !(which === 'global' ? m.globalOn : m.serviceOn);
    const label = which === 'global' ? 'Global' : 'Service';
    const ok = await confirmBox(t(opening ? `admin.invWa${label}ConfirmOpenTitle` : `admin.invWa${label}ConfirmCloseTitle`), t(opening ? `admin.invWa${label}ConfirmOpenText` : `admin.invWa${label}ConfirmCloseText`), t(opening ? `admin.invWa${label}Open` : `admin.invWa${label}Close`));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/wa/${which}`, { enabled: opening });
        state.wa = out.wa || state.wa;
        showError('');
        renderWa();
        Dashboard.showToast(t(opening ? 'admin.invWaOpened' : 'admin.invWaClosedToast'), 'success');
    } catch (err) { showError(explain(err)); await load(); renderWa(); }
}
// ---- pieza 5: Facturas del equipo (un solo interruptor global; cada empresa lo activa en su pantalla de Mis clientes) ----
function renderTeam() {
    const m = state.team;
    const set = (id, text) => { const el = $(id); if (!el) return; el.textContent = text || ''; el.hidden = !text; };
    if (!m) { set('iv-team-counts', ''); return; }
    const on = !!m.globalOn;
    const badge = $('iv-team-state'); badge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); badge.classList.toggle('on', on);
    const gBadge = $('iv-team-global-state'); gBadge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); gBadge.classList.toggle('on', on);
    const c = m.counts || {};
    set('iv-team-counts', t('admin.invTeamCounts', { companies: c.companies || 0, invited: c.invited || 0, active: c.active || 0, shared: c.shared || 0, nudges: c.nudgesMonth || 0 }));
    const btn = $('iv-team-global-btn');
    btn.textContent = t(on ? 'admin.invTeamGlobalClose' : 'admin.invTeamGlobalOpen');
    const allowed = !!(state.can && state.can.teamGlobal);
    btn.disabled = !allowed || (!on && !(state.crypto && state.crypto.ready));
    btn.title = !allowed ? noLeafTitle() : (!on && !(state.crypto && state.crypto.ready) ? t('admin.invTeamNoKeyTip') : '');
    $('iv-team-global-locked').hidden = allowed;
}
async function toggleTeamSwitch() {
    const m = state.team; if (!m) return;
    const opening = !m.globalOn;
    const ok = await confirmBox(t(opening ? 'admin.invTeamGlobalConfirmOpenTitle' : 'admin.invTeamGlobalConfirmCloseTitle'), t(opening ? 'admin.invTeamGlobalConfirmOpenText' : 'admin.invTeamGlobalConfirmCloseText'), t(opening ? 'admin.invTeamGlobalOpen' : 'admin.invTeamGlobalClose'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/team/switch`, { enabled: opening });
        state.team = out.team || state.team;
        showError('');
        renderTeam();
        Dashboard.showToast(t(opening ? 'admin.invTeamOpened' : 'admin.invTeamClosedToast'), 'success');
    } catch (err) { showError(explain(err)); await load(); renderTeam(); }
}
// ---- pieza 4: Facturas de tickets (comercios con SGN): el interruptor global y el directorio compartido (solo datos públicos del comercio) ----
function renderQr() {
    const m = state.qr;
    const set = (id, text) => { const el = $(id); if (!el) return; el.textContent = text || ''; el.hidden = !text; };
    if (!m) { set('iv-qr-counts', ''); return; }
    const on = !!m.globalOn;
    const badge = $('iv-qr-state'); badge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); badge.classList.toggle('on', on);
    const gBadge = $('iv-qr-global-state'); gBadge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); gBadge.classList.toggle('on', on);
    const c = m.counts || {}; const d = c.directory || {};
    set('iv-qr-counts', t('admin.invQrCounts', { merchants: c.merchants || 0, listed: c.listed || 0, pending: c.pending || 0, delivered: c.delivered || 0, rejected: c.rejected || 0, expired: c.expired || 0, dirPending: d.pending || 0, dirListed: d.listed || 0 }));
    const btn = $('iv-qr-global-btn');
    btn.textContent = t(on ? 'admin.invQrGlobalClose' : 'admin.invQrGlobalOpen');
    const allowed = !!(state.can && state.can.qrGlobal);
    btn.disabled = !allowed || (!on && !(state.crypto && state.crypto.ready));
    btn.title = !allowed ? noLeafTitle() : (!on && !(state.crypto && state.crypto.ready) ? t('admin.invTeamNoKeyTip') : '');
    $('iv-qr-global-locked').hidden = allowed;
    renderDir();
}
async function toggleQrSwitch() {
    const m = state.qr; if (!m) return;
    const opening = !m.globalOn;
    const ok = await confirmBox(t(opening ? 'admin.invQrConfirmOpenTitle' : 'admin.invQrConfirmCloseTitle'), t(opening ? 'admin.invQrConfirmOpenText' : 'admin.invQrConfirmCloseText'), t(opening ? 'admin.invQrGlobalOpen' : 'admin.invQrGlobalClose'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/qr/switch`, { enabled: opening });
        state.qr = out.qr || state.qr;
        showError('');
        renderQr();
        Dashboard.showToast(t(opening ? 'admin.invQrOpened' : 'admin.invQrClosedToast'), 'success');
    } catch (err) { showError(explain(err)); await load(); renderQr(); }
}
async function loadDir() {
    try { const out = await call('GET', `${API}/qr/directory`); state.dir = out.items || []; state.qr = out.qr || state.qr; } catch (err) { state.dir = []; }
}
const winText = (it) => (it.windowKind === 'month' ? t('admin.invQrWinMonth') : it.windowKind === 'days' && it.windowDays ? t('admin.invQrWinDays', { n: it.windowDays }) : t('admin.invQrWinUnknown'));
function renderDir() {
    const allowed = !!(state.can && state.can.qrDirectory);
    $('iv-qr-dir-locked').hidden = allowed;
    const add = $('iv-qr-dir-add'); add.disabled = !allowed; add.title = allowed ? '' : noLeafTitle();
    const box = $('iv-qr-dir-box'); box.textContent = '';
    if (!state.dir.length) { const p = document.createElement('p'); p.className = 'admin-hint'; p.textContent = t('admin.invQrDirEmpty'); box.appendChild(p); return; }
    const list = document.createElement('ul'); list.className = 'iv-dir-list';
    state.dir.forEach((it) => {
        const li = document.createElement('li'); li.className = `iv-dir-item iv-dir-${it.status}`;
        const text = document.createElement('div'); text.className = 'iv-dir-text';
        const name = document.createElement('strong'); name.textContent = it.name;
        const badge = document.createElement('span'); badge.className = `lg-fin-state${it.status === 'listed' ? ' on' : ''}`; badge.textContent = t(`admin.invQrDirSt_${it.status}`);
        const kind = document.createElement('span'); kind.className = 'admin-hint'; kind.textContent = ` ${t(`admin.invQrDirKind_${it.kind}`)} · ${winText(it)}`;
        text.append(name, document.createTextNode(' '), badge, kind);
        if (it.url) { const a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = it.url; a.className = 'iv-dir-url'; text.appendChild(a); }
        const actions = document.createElement('div'); actions.className = 'iv-dir-actions';
        const mk = (key, helpKey, onClick, danger) => {
            const b = document.createElement('button'); b.type = 'button'; b.className = `btn btn-secondary${danger ? ' btn-danger' : ''}`; b.textContent = t(key); b.setAttribute('data-help-key', helpKey);
            if (!allowed) { b.disabled = true; b.title = noLeafTitle(); }
            b.addEventListener('click', onClick); return b;
        };
        actions.append(
            it.status === 'listed' ? mk('admin.invQrDirHide', 'inv_qr_dir_hide', () => dirStatus(it, 'hidden')) : mk('admin.invQrDirPublish', 'inv_qr_dir_publish', () => dirStatus(it, 'listed')),
            mk('admin.invQrDirEdit', 'inv_qr_dir_edit', () => dirForm(it)),
            mk('admin.invQrDirDelete', 'inv_qr_dir_delete', () => dirDelete(it), true),
        );
        li.append(text, actions); list.appendChild(li);
    });
    box.appendChild(list);
}
async function dirCall(method, path, body, doneKey) {
    try {
        const out = await call(method, `${API}/qr/directory${path}`, body);
        state.dir = out.items || state.dir; state.qr = out.qr || state.qr;
        showError(''); renderQr();
        await loadPortal(); renderPortal();
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) { showError(explain(err)); return false; }
}
const dirStatus = (it, status) => dirCall('PUT', `/${it.id}`, { status }, status === 'listed' ? 'admin.invQrDirPublished' : 'admin.invQrDirHidden');
async function dirDelete(it) {
    const ok = await confirmBox(t('admin.invQrDirDeleteTitle', { name: it.name }), t('admin.invQrDirDeleteText'), t('admin.invQrDirDelete'));
    if (ok) await dirCall('DELETE', `/${it.id}`, undefined, 'admin.invQrDirDeleted');
}
// Agregar (it = null) o corregir un comercio: nombre, página https y plazo para pedir la factura
function dirForm(it) {
    const modal = makeModal(`<h3>${esc(t(it ? 'admin.invQrDirEditTitle' : 'admin.invQrDirAddTitle'))}</h3>
        <p class="admin-hint">${esc(t('admin.invQrDirFormHint'))}</p>
        <label for="iv-qd-name">${esc(t('admin.invQrDirFName'))}</label>
        <input type="text" id="iv-qd-name" maxlength="80" autocomplete="off" value="${esc(it ? it.name : '')}">
        <label for="iv-qd-url">${esc(t('admin.invQrDirFUrl'))}</label>
        <input type="url" id="iv-qd-url" maxlength="200" autocomplete="off" spellcheck="false" placeholder="https://" value="${esc(it ? it.url : '')}">
        <label for="iv-qd-win">${esc(t('admin.invQrDirFWin'))}</label>
        <select id="iv-qd-win"><option value="unknown">${esc(t('admin.invQrWinUnknown'))}</option><option value="month">${esc(t('admin.invQrWinMonth'))}</option><option value="days">${esc(t('admin.invQrDirWinDaysOpt'))}</option></select>
        <div id="iv-qd-days-box" hidden><label for="iv-qd-days">${esc(t('admin.invQrDirFDays'))}</label><input type="text" id="iv-qd-days" inputmode="numeric" maxlength="3" autocomplete="off" value="${esc(it && it.windowDays ? it.windowDays : '')}"></div>
        <div id="iv-qd-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-qd-cancel">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-qd-save">${esc(t('admin.invSave'))}</button></div>`);
    const sel = modal.$('#iv-qd-win'); sel.value = it ? it.windowKind : 'unknown';
    const sync = () => { modal.$('#iv-qd-days-box').hidden = sel.value !== 'days'; };
    sel.addEventListener('change', sync); sync();
    modal.$('#iv-qd-cancel').addEventListener('click', modal.close);
    modal.$('#iv-qd-name').focus();
    modal.$('#iv-qd-save').addEventListener('click', async () => {
        const errorEl = modal.$('#iv-qd-error'); errorEl.hidden = true;
        const body = { name: modal.$('#iv-qd-name').value.trim(), url: modal.$('#iv-qd-url').value.trim(), windowKind: sel.value };
        if (sel.value === 'days') {
            const days = modal.$('#iv-qd-days').value.trim();
            if (!/^\d{1,3}$/.test(days) || Number(days) < 1 || Number(days) > 365) { errorEl.textContent = t('admin.invErr_QR_DIR_WINDOW'); errorEl.hidden = false; return; }
            body.windowDays = Number(days);
        } else body.windowDays = 0;
        modal.$('#iv-qd-save').disabled = true;
        try {
            const out = await call(it ? 'PUT' : 'POST', `${API}/qr/directory${it ? `/${it.id}` : ''}`, body);
            state.dir = out.items || state.dir; state.qr = out.qr || state.qr;
            modal.close(); showError(''); renderQr();
            await loadPortal(); renderPortal();
            Dashboard.showToast(t(it ? 'admin.invQrDirSaved' : 'admin.invQrDirAdded'), 'success');
        } catch (err) { errorEl.textContent = explain(err); errorEl.hidden = false; modal.$('#iv-qd-save').disabled = false; }
    });
}
// ---- pieza 7: Portales guiados: el interruptor global y la guía revisada de cada comercio del directorio (texto público de SGN; nada de personas) ----
function renderPortal() {
    const m = state.portal;
    const set = (id, text) => { const el = $(id); if (!el) return; el.textContent = text || ''; el.hidden = !text; };
    if (!m) { set('iv-portal-counts', ''); return; }
    const on = !!m.globalOn;
    const badge = $('iv-portal-state'); badge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); badge.classList.toggle('on', on);
    const gBadge = $('iv-portal-global-state'); gBadge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed'); gBadge.classList.toggle('on', on);
    const c = m.counts || {}; const g = c.guides || {}; const r = c.reports || {};
    set('iv-portal-counts', t('admin.invPortalCounts', { published: g.published || 0, draft: g.draft || 0, hidden: g.hidden || 0, link: r.link || 0, steps: r.steps || 0 }));
    const btn = $('iv-portal-global-btn');
    btn.textContent = t(on ? 'admin.invPortalGlobalClose' : 'admin.invPortalGlobalOpen');
    const allowed = !!(state.can && state.can.portalGlobal);
    btn.disabled = !allowed || (!on && !(state.crypto && state.crypto.ready));
    btn.title = !allowed ? noLeafTitle() : (!on && !(state.crypto && state.crypto.ready) ? t('admin.invTeamNoKeyTip') : '');
    $('iv-portal-global-locked').hidden = allowed;
    renderPortalList();
}
async function togglePortalSwitch() {
    const m = state.portal; if (!m) return;
    const opening = !m.globalOn;
    const ok = await confirmBox(t(opening ? 'admin.invPortalConfirmOpenTitle' : 'admin.invPortalConfirmCloseTitle'), t(opening ? 'admin.invPortalConfirmOpenText' : 'admin.invPortalConfirmCloseText'), t(opening ? 'admin.invPortalGlobalOpen' : 'admin.invPortalGlobalClose'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/portal/switch`, { enabled: opening });
        state.portal = out.portal || state.portal;
        showError('');
        renderPortal();
        Dashboard.showToast(t(opening ? 'admin.invPortalOpened' : 'admin.invPortalClosedToast'), 'success');
    } catch (err) { showError(explain(err)); await load(); renderPortal(); }
}
async function loadPortal() {
    try { const out = await call('GET', `${API}/portal/guides`); state.portalItems = out.items || []; state.portal = out.portal || state.portal; } catch (err) { state.portalItems = []; }
}
function renderPortalList() {
    const allowed = !!(state.can && state.can.portalGuides);
    $('iv-portal-guides-locked').hidden = allowed;
    const box = $('iv-portal-box'); box.textContent = '';
    if (!state.portalItems.length) { const p = document.createElement('p'); p.className = 'admin-hint'; p.textContent = t('admin.invPortalEmpty'); box.appendChild(p); return; }
    const list = document.createElement('ul'); list.className = 'iv-dir-list';
    state.portalItems.forEach((it) => {
        const g = it.guide; const li = document.createElement('li'); li.className = `iv-dir-item iv-dir-${it.dirStatus}`;
        const text = document.createElement('div'); text.className = 'iv-dir-text';
        const name = document.createElement('strong'); name.textContent = it.name;
        const badge = document.createElement('span'); badge.className = `lg-fin-state${g && g.status === 'published' ? ' on' : ''}`; badge.textContent = t(`admin.invPortalSt_${g ? g.status : 'none'}`);
        text.append(name, document.createTextNode(' '), badge);
        const notes = [];
        if (it.dirStatus !== 'listed') notes.push(t(`admin.invPortalDirSt_${it.dirStatus}`));
        if (!it.url) notes.push(t('admin.invPortalNoUrl'));
        if (g) { notes.push(t('admin.invPortalStepsN', { n: g.steps.length })); if (g.reviewedOn) notes.push(t('admin.invPortalReviewed', { date: g.reviewedOn })); if (g.stale) notes.push(t('admin.invPortalStale')); if (g.urlChanged) notes.push(t('admin.invPortalUrlChanged')); }
        if (it.reports.link || it.reports.steps) notes.push(t('admin.invPortalReports', { link: it.reports.link, steps: it.reports.steps }));
        if (notes.length) { const hint = document.createElement('span'); hint.className = 'admin-hint'; hint.textContent = ` ${notes.join(' · ')}`; text.appendChild(hint); }
        if (it.url) { const a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = it.url; a.className = 'iv-dir-url'; text.appendChild(a); }
        const actions = document.createElement('div'); actions.className = 'iv-dir-actions';
        const mk = (key, helpKey, onClick, danger) => {
            const b = document.createElement('button'); b.type = 'button'; b.className = `btn btn-secondary${danger ? ' btn-danger' : ''}`; b.textContent = t(key); b.setAttribute('data-help-key', helpKey);
            if (!allowed) { b.disabled = true; b.title = noLeafTitle(); }
            b.addEventListener('click', onClick); return b;
        };
        actions.appendChild(mk('admin.invPortalGuide', 'inv_portal_guide', () => portalForm(it)));
        if (g) {
            actions.appendChild(g.status === 'published' ? mk('admin.invPortalHide', 'inv_portal_hide', () => portalStatus(it, 'hidden')) : mk('admin.invPortalPublish', 'inv_portal_publish', () => portalStatus(it, 'published')));
            actions.appendChild(mk('admin.invPortalRemove', 'inv_portal_remove', () => portalRemove(it), true));
        }
        li.append(text, actions); list.appendChild(li);
    });
    box.appendChild(list);
}
async function portalCall(method, path, body, doneKey) {
    try {
        const out = await call(method, `${API}/portal/guides${path}`, body);
        state.portalItems = out.items || state.portalItems; state.portal = out.portal || state.portal;
        showError(''); renderPortal();
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) { showError(explain(err)); return false; }
}
const portalStatus = (it, status) => portalCall('PUT', `/${it.dirId}`, { status }, status === 'published' ? 'admin.invPortalPublished' : 'admin.invPortalHidden');
async function portalRemove(it) {
    const ok = await confirmBox(t('admin.invPortalRemoveTitle', { name: it.name }), t('admin.invPortalRemoveText'), t('admin.invPortalRemove'));
    if (ok) await portalCall('DELETE', `/${it.dirId}`, undefined, 'admin.invPortalRemoved');
}
// La guía de un comercio: pasos (de una lista, con nota corta opcional), datos que pide el portal, estado y fecha de revisión
function portalForm(it) {
    const cat = state.portal || {}; const kinds = cat.stepKinds || []; const needKeys = cat.needKeys || []; const g = it.guide;
    const steps = (g && g.steps.length ? g.steps : (cat.defaultSteps || []).map((k) => ({ kind: k, note: '' }))).map((s) => ({ kind: s.kind, note: s.note || '' }));
    const needs = new Set(g && g.needs.length ? g.needs : cat.defaultNeeds || []);
    const modal = makeModal(`<h3>${esc(t('admin.invPortalFormTitle', { name: it.name }))}</h3>
        <p class="admin-hint">${esc(t('admin.invPortalFormHint'))}</p>
        <label for="iv-pg-rev">${esc(t('admin.invPortalFReviewed'))}</label>
        <input type="date" id="iv-pg-rev" value="${esc(g ? g.reviewedOn : '')}">
        <label for="iv-pg-st">${esc(t('admin.invPortalFStatus'))}</label>
        <select id="iv-pg-st"><option value="draft">${esc(t('admin.invPortalSt_draft'))}</option><option value="published">${esc(t('admin.invPortalSt_published'))}</option><option value="hidden">${esc(t('admin.invPortalSt_hidden'))}</option></select>
        <fieldset class="iv-pg-needs"><legend>${esc(t('admin.invPortalFNeeds'))}</legend>${needKeys.map((k) => `<label class="iv-pg-need"><input type="checkbox" data-need="${esc(k)}"${needs.has(k) ? ' checked' : ''}> ${esc(t(`admin.invPortalNeed_${k}`))}</label>`).join('')}</fieldset>
        <label>${esc(t('admin.invPortalFSteps'))}</label>
        <div id="iv-pg-steps" class="iv-pg-steps"></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-pg-add">${esc(t('admin.invPortalStepAdd'))}</button><button type="button" class="btn btn-secondary" id="iv-pg-default">${esc(t('admin.invPortalStepsDefault'))}</button></div>
        <div id="iv-pg-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-pg-cancel">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-pg-save">${esc(t('admin.invSave'))}</button></div>`);
    modal.$('#iv-pg-st').value = g ? g.status : 'draft';
    const box = modal.$('#iv-pg-steps');
    const paint = () => {
        box.textContent = '';
        steps.forEach((s, i) => {
            const row = document.createElement('div'); row.className = 'iv-pg-step';
            const sel = document.createElement('select'); sel.setAttribute('aria-label', t('admin.invPortalFSteps'));
            kinds.forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = t(`admin.invPortalKind_${k}`); sel.appendChild(o); });
            sel.value = s.kind; sel.addEventListener('change', () => { s.kind = sel.value; });
            const note = document.createElement('input'); note.type = 'text'; note.maxLength = 160; note.autocomplete = 'off'; note.placeholder = t('admin.invPortalStepNote'); note.value = s.note; note.setAttribute('aria-label', t('admin.invPortalStepNote'));
            note.addEventListener('input', () => { s.note = note.value; });
            const btn = (key, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary'; b.textContent = t(key); b.addEventListener('click', fn); return b; };
            row.append(sel, note,
                btn('admin.invPortalStepUp', () => { if (i > 0) { [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; paint(); } }),
                btn('admin.invPortalStepDown', () => { if (i < steps.length - 1) { [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]]; paint(); } }),
                btn('admin.invPortalStepDel', () => { steps.splice(i, 1); paint(); }));
            box.appendChild(row);
        });
    };
    paint();
    modal.$('#iv-pg-add').addEventListener('click', () => { if (steps.length < ((cat.limits && cat.limits.stepsMax) || 12)) { steps.push({ kind: 'other', note: '' }); paint(); } });
    modal.$('#iv-pg-default').addEventListener('click', () => { steps.splice(0, steps.length, ...(cat.defaultSteps || []).map((k) => ({ kind: k, note: '' }))); paint(); });
    modal.$('#iv-pg-cancel').addEventListener('click', modal.close);
    modal.$('#iv-pg-save').addEventListener('click', async () => {
        const errorEl = modal.$('#iv-pg-error'); errorEl.hidden = true;
        const chosen = needKeys.filter((k) => { const c = modal.$(`input[data-need="${k}"]`); return c && c.checked; });
        const body = { steps: steps.map((s) => ({ kind: s.kind, note: s.note.trim() })), needs: chosen, status: modal.$('#iv-pg-st').value, reviewedOn: modal.$('#iv-pg-rev').value };
        modal.$('#iv-pg-save').disabled = true;
        try {
            const out = await call('PUT', `${API}/portal/guides/${it.dirId}`, body);
            state.portalItems = out.items || state.portalItems; state.portal = out.portal || state.portal;
            modal.close(); showError(''); renderPortal();
            Dashboard.showToast(t('admin.invPortalSaved'), 'success');
        } catch (err) { errorEl.textContent = explain(err); errorEl.hidden = false; modal.$('#iv-pg-save').disabled = false; }
    });
}
function waCapsForm() {
    const cp = state.wa.caps || {};
    const modal = makeModal(`<h3>${esc(t('admin.invWaCapsFormTitle'))}</h3>
        <label for="iv-wc-person">${esc(t('admin.invWaF_person', { max: cp.perPersonCeil }))}</label>
        <input type="text" id="iv-wc-person" inputmode="numeric" autocomplete="off" maxlength="3" value="${esc(cp.perPerson)}">
        <label for="iv-wc-all">${esc(t('admin.invWaF_all', { max: cp.globalCeil }))}</label>
        <input type="text" id="iv-wc-all" inputmode="numeric" autocomplete="off" maxlength="5" value="${esc(cp.global)}">
        <div id="iv-wc-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-wc-cancel">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-wc-save">${esc(t('admin.invSave'))}</button></div>`);
    modal.$('#iv-wc-cancel').addEventListener('click', modal.close);
    modal.$('#iv-wc-person').focus();
    modal.$('#iv-wc-save').addEventListener('click', async () => {
        const errorEl = modal.$('#iv-wc-error');
        const person = modal.$('#iv-wc-person').value.trim(); const all = modal.$('#iv-wc-all').value.trim();
        const inRange = (text, max) => /^\d{1,5}$/.test(text) && Number(text) >= 1 && Number(text) <= max;
        if (!inRange(person, cp.perPersonCeil) || !inRange(all, cp.globalCeil)) { errorEl.textContent = t('admin.invErr_MSG_CAPS'); errorEl.hidden = false; return; }
        modal.$('#iv-wc-save').disabled = true; errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/wa/caps`, { perPerson: Number(person), global: Number(all) });
            modal.close();
            state.wa = out.wa || state.wa;
            renderWa();
            Dashboard.showToast(t('admin.invWaCapsSaved'), 'success');
        } catch (err) { errorEl.textContent = explain(err); errorEl.hidden = false; modal.$('#iv-wc-save').disabled = false; }
    });
}
function renderAll() {
    renderSwitch();
    renderLimits();
    renderTable();
    applyFilters();
    renderCrypto();
    renderMail();
    renderWa();
    renderTeam();
    renderQr();
    renderPortal();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('iv-switch-btn').addEventListener('click', toggleSwitch);
    $('iv-limits-btn').addEventListener('click', limitsForm);
    $('iv-mail-global-btn').addEventListener('click', () => toggleMailSwitch('global'));
    $('iv-mail-service-btn').addEventListener('click', () => toggleMailSwitch('service'));
    $('iv-mail-caps-btn').addEventListener('click', mailCapsForm);
    $('iv-wa-global-btn').addEventListener('click', () => toggleWaSwitch('global'));
    $('iv-wa-service-btn').addEventListener('click', () => toggleWaSwitch('service'));
    $('iv-wa-caps-btn').addEventListener('click', waCapsForm);
    $('iv-team-global-btn').addEventListener('click', toggleTeamSwitch);
    $('iv-qr-global-btn').addEventListener('click', toggleQrSwitch);
    $('iv-qr-dir-add').addEventListener('click', () => dirForm(null));
    $('iv-portal-global-btn').addEventListener('click', togglePortalSwitch);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-facturas-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        if (!ok) { renderAll(); return; }
        await loadDir();
        await loadPortal();
        renderAll();
    } catch (err) {
        console.error('Facturas para personas failed to initialize:', err);
    }
})();
})();
