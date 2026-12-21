// ---------------------------------------------------------------------------
// UMBRAL › «Prospectos» (Daniel, 2026-12-16), en UMBRAL › Para todos › Operaciones: el equipo de SGN ve aquí a quien pidió que lo contacten por un servicio («Que me contacten» en la App 2) y también a quien probó un servicio o pidió contratarlo,
// y les da seguimiento: registrar un contacto, programar el próximo seguimiento y marcar contratado o sin interés. SOLO se puede contactar a quien lo pidió, lo aceptó y no lo retiró: de esa persona se ve el celular completo y el correo
// (si lo dejó); de las demás, solo el celular tapado y su avance. «Marcar contratado» cambia solo el seguimiento: el acceso al servicio se confirma en «Cobro del servicio». SGN no cobra ni mueve dinero.
// Datos: GET /api/admin/umbral-prospects, GET …/:id y POST …/:id/contact | follow-up | status (server.js → endUmbralProspectsAdmin.js); historial en /api/admin/saas-table-changes/prospectos-umbral.
// Cada botón sin su hoja del árbol (saas-prospects) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-prospects';
const TABLE_KEY = 'prospectos-umbral';
const SERVICES = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces', 'notes', 'calendar', 'tips', 'training'];
const STATUSES = ['new', 'contacted', 'trial', 'contracted', 'no_interest', 'withdrawn'];
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['person', 'phone', 'service', 'origin', 'status', 'nextFollowUp', 'receivedAt'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const state = { loaded: false, can: {}, rows: [], counts: {}, truncated: false, service: '', status: '' };
const serviceName = (svc) => t(`menu.umbSvc${cap(svc)}`);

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
// Una ventana con un texto, una fecha opcional, una nota opcional y dos botones; devuelve una promesa con { ok, date, note } (ok=false si cancela).
function dialog({ title, text, yesLabel, withDate, withNote }) {
    return new Promise((resolve) => {
        const dateField = withDate
            ? `<div class="admin-field"><label for="pr-dlg-date">${esc(t('admin.prosDateLabel'))}</label><input type="date" id="pr-dlg-date" min="${esc(withDate.min)}" value="${esc(withDate.value)}"><p class="admin-hint">${esc(t('admin.prosDateHint'))}</p></div>`
            : '';
        const noteField = withNote
            ? `<div class="admin-field"><label for="pr-dlg-note">${esc(t('admin.prosNoteLabel'))}</label><input type="text" id="pr-dlg-note" maxlength="200" autocomplete="off" placeholder="${esc(t('admin.prosNoteHint'))}"></div>`
            : '';
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>${dateField}${noteField}<p class="admin-error" id="pr-dlg-error" role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="pr-dlg-no">${esc(t('admin.prosCancel'))}</button><button type="button" class="btn" id="pr-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#pr-dlg-yes').addEventListener('click', () => {
            const date = withDate ? modal.$('#pr-dlg-date').value : '';
            if (withDate && date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) { const err = modal.$('#pr-dlg-error'); err.textContent = t('admin.prosErr_DATE'); err.hidden = false; return; }
            finish({ ok: true, date, note: withNote ? modal.$('#pr-dlg-note').value.trim() : '' });
        });
        modal.$('#pr-dlg-no').addEventListener('click', () => finish({ ok: false }));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish({ ok: false }); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish({ ok: false }); } });
        (withDate ? modal.$('#pr-dlg-date') : withNote ? modal.$('#pr-dlg-note') : modal.$('#pr-dlg-no')).focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.prosErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.prosErr_FORBIDDEN');
    const key = `admin.prosErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.prosErr_default') : text;
}
const showError = (message) => { const el = $('pr-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
// Fechas y horas: el servidor las guarda en UTC (ISO) y aquí se muestran en la hora local de quien mira.
const fmtDateTime = (iso) => { const d = new Date(iso); return iso && !Number.isNaN(d.getTime()) ? d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : ''; };
const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const todayPlus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); const pad = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const statusText = (s) => t(`admin.prosStatus_${s}`);

// ---- los conteos y los filtros -------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts || {};
    [...STATUSES, 'due'].forEach((key) => { const el = $(`pr-count-${key}`); if (el) el.textContent = fmtNumber(c[key]); });
}
function renderFilterOptions() {
    const svc = $('pr-filter-service');
    const st = $('pr-filter-status');
    svc.innerHTML = [`<option value="">${esc(t('admin.prosFilterAll'))}</option>`, ...SERVICES.map((s) => `<option value="${s}">${esc(serviceName(s))}</option>`)].join('');
    st.innerHTML = [`<option value="">${esc(t('admin.prosFilterAll'))}</option>`, ...STATUSES.map((s) => `<option value="${s}">${esc(statusText(s))}</option>`)].join('');
    svc.value = state.service;
    st.value = state.status;
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los conteos valen para todos), la pantalla y el momento en que el prospecto llegó.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasProspects'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
// Un botón de la columna Acciones. Bloqueado (no oculto) si falta su hoja del árbol o si la persona no dio permiso de contacto; su título explica cuál es el caso.
function iconButton(icon, labelKey, helpKey, why, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = why ? `${t(labelKey)} · ${why}` : t(labelKey);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.disabled = !!why;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    if (!why) btn.addEventListener('click', onClick);
    return btn;
}
// Por qué un botón de seguimiento está bloqueado: no tienes su hoja, o la persona no pidió que la contacten (o ya lo retiró)
function whyLocked(row, leaf) {
    if (!state.can[leaf]) return t('admin.prosNoLeaf');
    if (row.withdrawn) return t('admin.prosWithdrawnWhy');
    if (!row.contactable) return t('admin.prosNoConsent');
    return '';
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    td.appendChild(iconButton('bx-show', 'admin.prosActView', 'pros_view', '', () => openDetail(row)));
    td.appendChild(iconButton('bx-phone-call', 'admin.prosActContact', 'pros_contact', whyLocked(row, 'contact'), () => doContact(row)));
    td.appendChild(iconButton('bx-calendar-plus', 'admin.prosActFollow', 'pros_follow', whyLocked(row, 'follow'), () => doFollow(row)));
    if (row.storedStatus === 'contracted' || row.storedStatus === 'no_interest') {
        td.appendChild(iconButton('bx-undo', 'admin.prosActReopen', 'pros_reopen', whyLocked(row, 'status'), () => doStatus(row, 'new')));
    } else {
        td.appendChild(iconButton('bx-check-circle', 'admin.prosActContracted', 'pros_contracted', whyLocked(row, 'status'), () => doStatus(row, 'contracted')));
        td.appendChild(iconButton('bx-block', 'admin.prosActNoInterest', 'pros_nointerest', whyLocked(row, 'status'), () => doStatus(row, 'no_interest')));
    }
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada contacto, seguimiento y cambio de estado), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const follow = cell('nextFollowUp', fmtYmd(r.nextFollowUp), r.overdue && r.status !== 'contracted' && r.status !== 'no_interest' ? 'pr-due' : '');
    tr.append(...systemCells(r.createdAt), cell('person', r.person), cell('phone', r.phone), cell('service', serviceName(r.service)), cell('origin', t(`admin.prosOrigin_${r.origin}`)),
        cell('status', statusText(r.status)), follow, cell('receivedAt', fmtDateTime(r.createdAt)), actionsCell(r));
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
const visibleRows = () => state.rows.filter((r) => (!state.service || r.service === state.service) && (!state.status || r.status === state.status));
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const rows = visibleRows();
    if (!rows.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    rows.forEach((row) => fragment.appendChild(buildRow(row)));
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

// ---- el detalle de un prospecto ------------------------------------------------------------------------------------------------------------------------
const eventText = (e) => {
    const detail = String(e.detail || '');
    if (e.kind === 'received' || e.kind === 'reopened' || e.kind === 'updated') return detail ? t(`admin.prosPref_${detail}`) : '';
    if (e.kind === 'status') { const [code, ...rest] = detail.split(' · '); return [STATUSES.includes(code) ? statusText(code) : code, rest.join(' · ')].filter(Boolean).join(' · '); }
    if (e.kind === 'follow_up') { const [date, ...rest] = detail.split(' · '); return [fmtYmd(date) || (date ? '' : t('admin.prosFollowRemoved')), rest.join(' · ')].filter(Boolean).join(' · ') || t('admin.prosFollowRemoved'); }
    return detail;
};
function detailHtml(p) {
    const row = (label, value) => `<div class="pr-det-row"><dt>${esc(label)}</dt><dd>${value ? esc(value) : '—'}</dd></div>`;
    const events = (p.events || []).map((e) => `<li><span class="pr-ev-when">${esc(fmtDateTime(e.at))}</span> <strong>${esc(t(`admin.prosEv_${e.kind}`))}</strong>${eventText(e) ? ` · ${esc(eventText(e))}` : ''}${e.by ? ` <span class="pr-ev-by">${esc(t('admin.prosEvBy', { who: e.by }))}</span>` : ''}</li>`).join('');
    const privacy = p.contactable ? '' : `<p class="exp-note pr-det-private">${esc(t(p.withdrawn ? 'admin.prosDetWithdrawnNote' : 'admin.prosDetPrivate'))}</p>`;
    return `<h3>${esc(p.person)} · ${esc(serviceName(p.service))}</h3>${privacy}
        <dl class="pr-det">
            ${row(t('admin.prosDetPhone'), p.phone)}
            ${p.contactable ? row(t('admin.prosDetEmail'), p.email) : ''}
            ${p.contactable ? row(t('admin.prosDetPref'), p.pref ? t(`admin.prosPref_${p.pref}`) : '') : ''}
            ${row(t('admin.prosDetStatus'), statusText(p.status))}
            ${row(t('admin.prosDetCame'), `${t(`admin.prosOrigin_${p.origin}`)} · ${fmtDateTime(p.createdAt)}`)}
            ${p.consentAt ? row(t('admin.prosDetConsent'), fmtDateTime(p.consentAt)) : ''}
            ${row(t('admin.prosDetContacted'), fmtDateTime(p.contactedAt))}
            ${row(t('admin.prosDetFollow'), fmtYmd(p.nextFollowUp))}
        </dl>
        <h4 class="pr-det-title">${esc(t('admin.prosDetEvents'))}</h4>
        ${events ? `<ul class="pr-events">${events}</ul>` : `<p class="exp-note">${esc(t('admin.prosDetNoEvents'))}</p>`}
        <div class="admin-form-actions"><button type="button" class="btn" id="pr-det-close">${esc(t('admin.prosClose'))}</button></div>`;
}
async function openDetail(row) {
    try {
        const out = await call('GET', `${API}/${row.id}`);
        const modal = makeModal(detailHtml(out.prospect));
        modal.$('#pr-det-close').addEventListener('click', () => modal.close());
        modal.$('#pr-det-close').focus();
    } catch (err) {
        showError(explain(err));
        if (err.status === 404 && await load()) renderAll(); // el prospecto ya no existe (la persona borró su cuenta)
    }
}

// ---- las acciones --------------------------------------------------------------------------------------------------------------------------------------
async function send(row, path, body, doneKey) {
    try {
        await call('POST', `${API}/${row.id}/${path}`, body);
        showError('');
        await load();
        renderAll();
        Dashboard.showToast(t(doneKey), 'success');
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll(); // la fila pudo cambiar (la persona retiró su solicitud): se vuelve a leer la lista
    }
}
async function doContact(row) {
    const a = await dialog({ title: t('admin.prosDlgContactTitle', { name: row.person }), text: t('admin.prosDlgContactText'), yesLabel: t('admin.prosDlgContactYes'), withNote: true });
    if (a.ok) await send(row, 'contact', { note: a.note }, 'admin.prosDone_contact');
}
async function doFollow(row) {
    const a = await dialog({ title: t('admin.prosDlgFollowTitle', { name: row.person }), text: t('admin.prosDlgFollowText'), yesLabel: t('admin.prosDlgFollowYes'), withDate: { min: todayPlus(0), value: row.nextFollowUp || todayPlus(3) }, withNote: true });
    if (a.ok) await send(row, 'follow-up', { date: a.date, note: a.note }, 'admin.prosDone_follow');
}
async function doStatus(row, status) {
    const a = await dialog({ title: t(`admin.prosDlgStatusTitle_${status}`, { name: row.person }), text: t(`admin.prosDlgStatusText_${status}`), yesLabel: t(`admin.prosDlgStatusYes_${status}`), withNote: true });
    if (a.ok) await send(row, 'status', { status, note: a.note }, `admin.prosDone_status_${status}`);
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.counts = out.counts || {};
    state.truncated = !!out.truncated;
    state.loaded = true;
}
async function load() {
    try {
        apply(await call('GET', API));
        showError(state.truncated ? t('admin.prosTruncated') : '');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
function renderAll() {
    renderCounts();
    renderTable();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('pr-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('pr-filter-service').addEventListener('change', (event) => { state.service = event.target.value; renderTable(); applyFilters(); });
    $('pr-filter-status').addEventListener('change', (event) => { state.status = event.target.value; renderTable(); applyFilters(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderFilterOptions(); renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-prospectos-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderFilterOptions();
        await load();
        renderAll();
    } catch (err) {
        console.error('Prospects screen failed to initialize:', err);
    }
})();
})();
