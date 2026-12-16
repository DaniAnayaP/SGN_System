// ---------------------------------------------------------------------------
// UMBRAL › «Fechas especiales» (Daniel, 2026-12-16), en UMBRAL › Para todos › Administración: el equipo de SGN pone aquí las fechas que ve TODA la gente en el encabezado de «Servicios» de la App 2 (nivel «Plataforma»;
// nivel «Por servicio» = la tarjeta de UN servicio y su pantalla al abrirlo, sin tocar el encabezado general; nivel «Aliado» = la tarjeta de un negocio aliado en «Mis aliados» de la persona; las que crea el aliado llegan «por aprobar» y aquí se aprueban o se piden cambios)
// y enciende o apaga las festivas de fábrica (el calendario de México). La pestaña «Permisos de aliados» dice, por plan, qué puede hacer cada aliado (fechas al mes, a la vez, plantillas, logo, salir en la lista de la persona, aprobación). Todo en blanco hasta que SGN lo llena.
// Gana, en orden: la fecha de la propia persona, la de SGN, la festiva de fábrica.
// Solo las fechas PUBLICADAS las ve la gente. Español obligatorio; inglés opcional (lo que quede vacío se muestra en español). Hasta 4 tarjetas de «Tradiciones». SGN no cobra ni promete nada aquí.
// Datos: GET /api/admin/umbral-dates, GET …/:id, POST/PUT/DELETE …, POST …/:id/status y PUT …/factory/:key (server.js → endDatesAdmin.js); historial en /api/admin/saas-table-changes/fechas-umbral.
// Cada botón sin su hoja del árbol (saas-dates) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-dates';
const PERMS_API = '/api/admin/umbral-ally-perms';
const TABLE_KEY = 'fechas-umbral';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['date', 'name', 'level', 'appliesTo', 'repeat', 'status', 'origin'];
const STATE_FILTERS = ['pending', 'changes', 'draft', 'scheduled', 'active', 'ended', 'off'];
const NOTE_MAX = 200;
const STYLE_IDS = ['fiesta', 'celebracion', 'metas', 'sobrio'];
const ICON_BOX = { music: 'bx-music', star: 'bx-star', cup: 'bx-coffee', gift: 'bx-gift', flower: 'bx-leaf', bread: 'bx-baguette', heart: 'bx-heart', home: 'bx-home', moon: 'bx-moon', flag: 'bx-flag', candle: 'bx-bulb', sparkle: 'bx-party' };
const DEFAULT_ICONS = Object.keys(ICON_BOX);
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = {
    loaded: false, can: {}, rows: [], counts: {}, current: null, today: '', limits: {}, icons: DEFAULT_ICONS, maxDays: 31, services: [], allies: [], level: '', origin: '', status: '', form: null, saving: false,
    tab: 'dates', plans: [], planStyles: [], planLimits: {}, drafts: {}, permsLoaded: false,
};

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
// Una ventana con un texto y dos botones; devuelve una promesa con true (sí) o false (cancela).
function confirmDialog({ title, text, yesLabel, danger }) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fe-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="fe-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#fe-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#fe-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#fe-dlg-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    const key = `admin.fesErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('fe-error'); el.textContent = message || ''; el.hidden = !message; };
const showFormError = (message) => { const el = $('fe-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const fmtRange = (start, end) => (!end || end === start ? fmtYmd(start) : `${fmtYmd(start)} – ${fmtYmd(end)}`);
const ymdMs = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
const nameOf = (r) => (isEn() ? r.nameEn : r.nameEs) || r.nameEs;
const stateText = (s) => t(`admin.fesState_${s}`);
const serviceName = (id) => { const s = state.services.find((x) => x.id === id); return s ? ((isEn() ? s.nameEn : s.nameEs) || s.nameEs) : ''; };
const allyName = (id) => { const a = state.allies.find((x) => String(x.id) === String(id)); return a ? a.name : ''; };
const repeatText = (r) => t(`admin.fesRepeat_${r}`);

// ---- los conteos y los filtros -------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts || {};
    $('fe-count-next30').textContent = fmtNumber(c.next30);
    $('fe-count-published').textContent = fmtNumber(c.published);
    $('fe-count-drafts').textContent = fmtNumber(c.drafts);
    $('fe-count-pending').textContent = fmtNumber(c.pending);
    renderPendingBanner();
    $('fe-count-factory').textContent = t('admin.fesFactoryOf', { on: fmtNumber(c.factoryOn), total: fmtNumber((c.factoryOn || 0) + (c.factoryOff || 0)) });
    $('fe-count-services').textContent = t('admin.fesServicesOf', { n: fmtNumber(c.servicesWith), total: fmtNumber(c.servicesTotal) });
    const cur = state.current;
    if (cur) {
        $('fe-today-name').textContent = (isEn() ? cur.nameEn : cur.nameEs) || cur.nameEs;
        const who = t(cur.source === 'sgn' ? 'admin.fesOrigin_sgn' : 'admin.fesOrigin_factory');
        $('fe-today-sub').textContent = cur.days > 1 ? `${t('admin.fesDayOf', { day: cur.dayIndex, days: cur.days })} · ${who}` : who;
    } else {
        $('fe-today-name').textContent = t('admin.fesTodayNone');
        $('fe-today-sub').textContent = t('admin.fesTodayNoneSub');
    }
}
// El aviso de arriba: hay fechas de aliados esperando a SGN
function renderPendingBanner() {
    const n = Number((state.counts || {}).pending) || 0;
    const box = $('fe-pending-banner');
    box.hidden = !n || state.status === 'pending';
    $('fe-pending-text').textContent = t(n === 1 ? 'admin.fesPendingBannerOne' : 'admin.fesPendingBanner', { n: fmtNumber(n) });
}
function renderFilterOptions() {
    const lv = $('fe-filter-level');
    const og = $('fe-filter-origin');
    const st = $('fe-filter-status');
    lv.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...['platform', 'service', 'ally'].map((l) => `<option value="${l}">${esc(t(`admin.fesLevel_${l}`))}</option>`)].join('');
    og.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...['sgn', 'ally', 'factory'].map((o) => `<option value="${o}">${esc(t(`admin.fesOrigin_${o}`))}</option>`)].join('');
    st.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...STATE_FILTERS.map((s) => `<option value="${s}">${esc(stateText(s))}</option>`)].join('');
    lv.value = state.level;
    og.value = state.origin;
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
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó la fecha (las de fábrica no tienen: salen en blanco).
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasDates'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, !iso || Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
// Un botón de la columna Acciones. Bloqueado (no oculto) si falta su hoja del árbol; su título dice cuál es el caso.
function iconButton(icon, labelKey, helpKey, locked, onClick, params) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = locked ? `${t(labelKey, params)} · ${t('admin.fesNoLeaf')}` : t(labelKey, params);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.disabled = !!locked;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    if (!locked) btn.addEventListener('click', onClick);
    return btn;
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    if (row.kind === 'sgn') {
        td.appendChild(iconButton('bx-edit', 'admin.fesActEdit', 'fes_edit', !state.can.edit, () => openEditor(row.id)));
        if (row.level === 'ally' && row.review === 'pending') {
            td.appendChild(iconButton('bx-check-circle', 'admin.fesActApprove', 'fes_approve', !state.can.publish, () => doReview(row)));
            td.appendChild(iconButton('bx-message-square-detail', 'admin.fesActChanges', 'fes_changes', !state.can.publish, () => askChanges(row)));
        } else if (row.status === 'published') td.appendChild(iconButton('bx-undo', 'admin.fesActUnpublish', 'fes_unpublish', !state.can.publish, () => doStatus(row, 'draft')));
        else td.appendChild(iconButton('bx-send', row.level === 'ally' ? 'admin.fesActPublishAlly' : 'admin.fesActPublish', 'fes_publish', !state.can.publish, () => doStatus(row, 'published')));
        td.appendChild(iconButton('bx-trash', 'admin.fesActRemove', 'fes_remove', !state.can.remove, () => doRemove(row)));
    } else if (row.status === 'off') {
        td.appendChild(iconButton('bx-power-off', 'admin.fesActFactoryOn', 'fes_factory_on', !state.can.factory, () => doFactory(row, true)));
    } else {
        td.appendChild(iconButton('bx-power-off', 'admin.fesActFactoryOff', 'fes_factory_off', !state.can.factory, () => doFactory(row, false)));
    }
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada fecha creada, editada, programada o apagada), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
// De dónde viene una fila: SGN, el aliado (la creó él) o de fábrica
const originKey = (r) => (r.kind === 'sgn' && r.byAlly ? 'ally' : r.kind);
const appliesText = (r) => {
    if (r.level === 'service') return (isEn() ? r.targetEn : r.targetEs) || r.targetEs || r.target;
    if (r.level === 'ally') return `${r.targetEs || r.target}${r.plan ? ` · ${r.plan}` : ''}`;
    return t('admin.fesApplies_all');
};
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = r.kind === 'sgn' ? String(r.id) : `factory-${r.key}`;
    const cls = r.state === 'active' ? 'fe-live' : r.state === 'pending' || r.state === 'changes' ? 'fe-wait' : r.state === 'off' || r.state === 'ended' ? 'fe-dim' : '';
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''), cell('date', fmtRange(r.start, r.end)), cell('name', nameOf(r)), cell('level', t(`admin.fesLevel_${r.level === 'service' || r.level === 'ally' ? r.level : 'platform'}`)), cell('appliesTo', appliesText(r)),
        cell('repeat', repeatText(r.repeat)), cell('status', stateText(r.state), cls), cell('origin', t(`admin.fesOrigin_${originKey(r)}`)), actionsCell(r));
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
const visibleRows = () => state.rows.filter((r) => (!state.level || r.level === state.level) && (!state.origin || originKey(r) === state.origin) && (!state.status || r.state === state.status));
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

// ---- las acciones de la lista --------------------------------------------------------------------------------------------------------------------------
async function afterChange(doneKey) {
    showError('');
    await load();
    renderAll();
    Dashboard.showToast(t(doneKey), 'success');
}
async function failed(err) {
    showError(explain(err));
    if (await load()) renderAll(); // la fila pudo cambiar (otra persona de SGN la movió): se vuelve a leer la lista
}
async function doStatus(row, status) {
    const name = nameOf(row);
    const ok = await confirmDialog({
        title: t(status === 'published' ? 'admin.fesDlgPublishTitle' : 'admin.fesDlgUnpublishTitle', { name }),
        text: t(status === 'published' ? (row.level === 'ally' ? 'admin.fesDlgPublishTextAlly' : 'admin.fesDlgPublishText') : 'admin.fesDlgUnpublishText'),
        yesLabel: t(status === 'published' ? 'admin.fesDlgPublishYes' : 'admin.fesDlgUnpublishYes'),
    });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/status`, { status }); await afterChange(status === 'published' ? 'admin.fesDone_published' : 'admin.fesDone_draft'); } catch (err) { await failed(err); }
}
// Aprobar una fecha que mandó un aliado: queda programada (el servidor respeta cuántas a la vez permite su plan)
async function doReview(row) {
    const ok = await confirmDialog({ title: t('admin.fesDlgApproveTitle', { name: nameOf(row) }), text: t('admin.fesDlgApproveText'), yesLabel: t('admin.fesDlgApproveYes') });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/review`, { decision: 'approve' }); await afterChange('admin.fesDone_approved'); } catch (err) { await failed(err); }
}
// Pedir cambios: la nota es obligatoria y el aliado la lee en su pantalla
function askChanges(row) {
    const modal = makeModal(`<h3>${esc(t('admin.fesChangesTitle', { name: nameOf(row) }))}</h3>
        <p class="exp-note">${esc(t('admin.fesChangesHint'))}</p>
        <div class="admin-field"><label for="fe-note">${esc(t('admin.fesChangesLabel', { max: NOTE_MAX }))}</label><textarea id="fe-note" rows="3" maxlength="${NOTE_MAX}"></textarea></div>
        <p class="admin-error" id="fe-note-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fe-note-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="fe-note-yes">${esc(t('admin.fesChangesSend'))}</button></div>`);
    modal.$('#fe-note-no').addEventListener('click', modal.close);
    modal.$('#fe-note').focus();
    modal.$('#fe-note-yes').addEventListener('click', async () => {
        const note = modal.$('#fe-note').value.trim();
        const err = modal.$('#fe-note-error');
        if (!note) { err.textContent = t('admin.fesErr_NOTE'); err.hidden = false; return; }
        modal.$('#fe-note-yes').disabled = true;
        try { await call('POST', `${API}/${row.id}/review`, { decision: 'changes', note }); modal.close(); await afterChange('admin.fesDone_changes'); } catch (e) { modal.$('#fe-note-yes').disabled = false; err.textContent = explain(e); err.hidden = false; }
    });
}
async function doRemove(row) {
    const ok = await confirmDialog({ title: t('admin.fesDlgRemoveTitle', { name: nameOf(row) }), text: t(row.status === 'published' ? 'admin.fesDlgRemoveLive' : 'admin.fesDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.fesDone_removed'); } catch (err) { await failed(err); }
}
async function doFactory(row, on) {
    const name = nameOf(row);
    const ok = await confirmDialog({ title: t(on ? 'admin.fesDlgFactoryOnTitle' : 'admin.fesDlgFactoryOffTitle', { name }), text: t(on ? 'admin.fesDlgFactoryOnText' : 'admin.fesDlgFactoryOffText'), yesLabel: t(on ? 'admin.fesDlgFactoryOnYes' : 'admin.fesDlgFactoryOffYes') });
    if (!ok) return;
    try { await call('PUT', `${API}/factory/${encodeURIComponent(row.key)}`, { on }); await afterChange(on ? 'admin.fesDone_factoryOn' : 'admin.fesDone_factoryOff'); } catch (err) { await failed(err); }
}

// ---- el editor -----------------------------------------------------------------------------------------------------------------------------------------
const emptyTexts = () => ({ title: '', subtitle: '', button: '', explain: '' });
function newForm() {
    return { id: 0, status: 'draft', level: 'platform', target: '', review: '', reviewNote: '', byAlly: false, startDate: '', endDate: '', repeat: 'yearly', style: 'fiesta', texts: { es: emptyTexts(), en: emptyTexts() }, traditions: [], blocks: { counter: true, traditions: true, share: true }, lang: 'es' };
}
function formFrom(date) {
    const texts = (side) => ({ ...emptyTexts(), ...(date.texts && date.texts[side] ? date.texts[side] : {}) });
    const sameDay = date.startDate === date.endDate;
    return {
        id: date.id, status: date.status, level: date.level === 'service' || date.level === 'ally' ? date.level : 'platform', target: date.target || '', review: date.review || '', reviewNote: date.reviewNote || '', byAlly: !!date.byAlly, startDate: date.startDate, endDate: sameDay ? '' : date.endDate, repeat: date.repeat, style: date.style, texts: { es: texts('es'), en: texts('en') },
        traditions: (date.traditions || []).map((x) => ({ icon: x.icon, es: { title: (x.es || {}).title || '', text: (x.es || {}).text || '' }, en: { title: (x.en || {}).title || '', text: (x.en || {}).text || '' } })),
        blocks: { counter: !!(date.blocks || {}).counter, traditions: !!(date.blocks || {}).traditions, share: !!(date.blocks || {}).share }, lang: 'es', // siempre empieza en español: es el obligatorio
    };
}
const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
// Cuántos días dura la ventana que se está escribiendo (0 si faltan o están mal las fechas)
function durationDays(form) {
    const a = ymdMs(form.startDate);
    const b = form.endDate ? ymdMs(form.endDate) : a;
    if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
    return Math.round((b - a) / 86400000) + 1;
}
const textOf = (form, field) => form.texts[form.lang][field] || '';
const fallbackOf = (form, field) => form.texts.es[field] || '';

// Los tres niveles: «Plataforma», «Por servicio» y «Un aliado» (la tarjeta de su negocio; normalmente la crea el aliado desde su pantalla)
function levelCards(form) {
    const pick = (id) => { const on = form.level === id; return `<button type="button" class="fe-level pick${on ? ' on' : ''}" data-level="${id}" aria-pressed="${on ? 'true' : 'false'}"><strong>${esc(t(`admin.fesLevel_${id}`))}</strong><span>${esc(t(`admin.fesLevelHint_${id}`))}</span>${on ? `<em class="fe-level-tag">${esc(t('admin.fesLevelPicked'))}</em>` : ''}</button>`; };
    return `<div class="fe-levels">${pick('platform')}${pick('service')}${pick('ally')}</div>`;
}
// El aliado dueño de la fecha (solo si el nivel es «Un aliado»); lo escogido que ya no está disponible se queda en la lista, marcado
function allyField(form) {
    const known = state.allies.some((a) => String(a.id) === String(form.target));
    const options = [`<option value=""${form.target ? '' : ' selected'}>${esc(t('admin.fesAllyPick'))}</option>`,
        ...(form.target && !known ? [`<option value="${esc(form.target)}" selected>${esc(t('admin.fesAllyGone'))}</option>`] : []),
        ...state.allies.map((a) => `<option value="${esc(a.id)}"${String(form.target) === String(a.id) ? ' selected' : ''}>${esc(a.name)} · ${esc(a.plan || t('admin.fesPermNoPlan'))}</option>`)].join('');
    return `<div class="admin-field fe-target" data-help-key="fes_ally"><label for="fe-target">${esc(t('admin.fesAllyLabel'))}</label><select id="fe-target">${options}</select><p class="admin-hint">${esc(t('admin.fesAllyHint'))}</p></div>`;
}
// El servicio donde se verá la fecha (solo si el nivel es «Por servicio»)
function targetField(form) {
    if (form.level === 'ally') return allyField(form);
    if (form.level !== 'service') return '';
    const options = [`<option value=""${form.target ? '' : ' selected'}>${esc(t('admin.fesTargetPick'))}</option>`, ...state.services.map((s) => `<option value="${esc(s.id)}"${form.target === s.id ? ' selected' : ''}>${esc((isEn() ? s.nameEn : s.nameEs) || s.nameEs)}</option>`)].join('');
    return `<div class="admin-field fe-target" data-help-key="fes_target"><label for="fe-target">${esc(t('admin.fesTargetLabel'))}</label><select id="fe-target">${options}</select><p class="admin-hint">${esc(t('admin.fesTargetHint'))}</p></div>`;
}
function styleButtons(form) {
    return `<div class="fe-styles" role="group" aria-label="${esc(t('admin.fesStyleLabel'))}">${STYLE_IDS.map((id) => `<button type="button" class="fe-style-btn fe-st-${id}${form.style === id ? ' on' : ''}" data-style="${id}" aria-pressed="${form.style === id ? 'true' : 'false'}"><span class="fe-style-dot" aria-hidden="true"></span>${esc(t(`admin.fesStyle_${id}`))}</button>`).join('')}</div>`;
}
function tradRows(form) {
    const lang = form.lang;
    return form.traditions.map((tr, i) => `<div class="fe-trad" data-i="${i}">
            <div class="admin-field"><label for="fe-tr-icon-${i}">${esc(t('admin.fesTradIcon'))}</label><select id="fe-tr-icon-${i}" data-k="icon">${(state.icons.length ? state.icons : DEFAULT_ICONS).map((ic) => `<option value="${esc(ic)}"${tr.icon === ic ? ' selected' : ''}>${esc(t(`admin.fesIcon_${ic}`))}</option>`).join('')}</select></div>
            <div class="admin-field"><label for="fe-tr-title-${i}">${esc(t('admin.fesTradTitle'))}</label><input type="text" id="fe-tr-title-${i}" data-k="title" maxlength="${lim('TRAD_TITLE_MAX', 40)}" autocomplete="off" value="${esc(tr[lang].title)}" placeholder="${esc(lang === 'en' ? tr.es.title : '')}"></div>
            <div class="admin-field fe-trad-text"><label for="fe-tr-text-${i}">${esc(t('admin.fesTradText'))}</label><input type="text" id="fe-tr-text-${i}" data-k="text" maxlength="${lim('TRAD_TEXT_MAX', 140)}" autocomplete="off" value="${esc(tr[lang].text)}" placeholder="${esc(lang === 'en' ? tr.es.text : '')}"></div>
            <button type="button" class="admin-icon-btn fe-trad-del" data-help-key="fes_trad_del" data-i="${i}" aria-label="${esc(t('admin.fesTradRemove'))}" title="${esc(t('admin.fesTradRemove'))}"><i class="bx bx-trash" aria-hidden="true"></i></button>
        </div>`).join('');
}
function editorHtml(form) {
    const lang = form.lang;
    const en = lang === 'en';
    const isNew = !form.id;
    const field = (id, key, labelKey, max, hintKey) => `<div class="admin-field"><label for="${id}">${esc(t(labelKey))}</label><input type="text" id="${id}" data-text="${key}" maxlength="${max}" autocomplete="off" value="${esc(textOf(form, key))}" placeholder="${esc(en ? fallbackOf(form, key) : '')}">${hintKey ? `<p class="admin-hint">${esc(t(hintKey))}</p>` : ''}</div>`;
    const lockedPublish = !state.can.edit || !state.can.publish;
    const publishNote = !state.can.publish ? ` · ${t('admin.fesNoLeaf')}` : '';
    const saveLabel = form.status === 'published' ? t('admin.fesSaveChanges') : t('admin.fesSaveDraft');
    const saveHelp = form.status === 'published' ? 'fes_save_changes' : 'fes_save_draft';
    return `<div class="fe-edit-head">
            <button type="button" class="btn btn-secondary" id="fe-back" data-help-key="fes_back"><i class="bx bx-arrow-back" aria-hidden="true"></i> ${esc(t('admin.fesBack'))}</button>
            <h3>${esc(t(isNew ? 'admin.fesEditNew' : 'admin.fesEditTitle'))}</h3>
            ${isNew ? '' : `<span class="fe-pill fe-pill-${form.status === 'published' ? 'on' : 'draft'}">${esc(t(form.status === 'published' ? 'admin.fesStatus_published' : 'admin.fesStatus_draft'))}</span>`}
        </div>
        ${form.status === 'published' ? `<p class="exp-note">${esc(t('admin.fesLiveNote'))}</p>` : ''}
        ${form.level === 'ally' && form.review === 'changes' && form.reviewNote ? `<p class="exp-note">${esc(t('admin.fesYouAsked'))} ${esc(form.reviewNote)}</p>` : ''}
        ${form.level === 'ally' && form.review === 'pending' ? `<p class="exp-note">${esc(t('admin.fesPendingNote'))}</p>` : ''}
        <p class="admin-error" id="fe-form-error" role="alert" hidden></p>
        <div class="fe-edit-grid">
            <div class="fe-form">
                <section class="fe-sec" data-help-key="fes_levels"><h4>${esc(t('admin.fesSec1'))}</h4>${levelCards(form)}${targetField(form)}</section>
                <section class="fe-sec" data-help-key="fes_dates"><h4>${esc(t('admin.fesSec2'))}</h4>
                    <div class="fe-row3">
                        <div class="admin-field"><label for="fe-start">${esc(t('admin.fesFrom'))}</label><input type="date" id="fe-start" value="${esc(form.startDate)}"></div>
                        <div class="admin-field"><label for="fe-end">${esc(t('admin.fesTo'))}</label><input type="date" id="fe-end" value="${esc(form.endDate)}" min="${esc(form.startDate)}"></div>
                        <div class="admin-field"><label for="fe-repeat">${esc(t('admin.fesRepeatLabel'))}</label><select id="fe-repeat"><option value="yearly"${form.repeat === 'yearly' ? ' selected' : ''}>${esc(t('admin.fesRepeat_yearly'))}</option><option value="once"${form.repeat === 'once' ? ' selected' : ''}>${esc(t('admin.fesRepeat_once'))}</option></select></div>
                    </div>
                    <p class="admin-hint" id="fe-dur"></p>
                </section>
                <section class="fe-sec" data-help-key="fes_texts"><h4>${esc(t('admin.fesSec3'))}</h4>
                    <div class="fe-lang" role="group" aria-label="${esc(t('admin.fesLangLabel'))}" data-help-key="fes_lang">
                        <button type="button" class="fe-lang-btn${en ? '' : ' on'}" data-lang="es" aria-pressed="${en ? 'false' : 'true'}">Español</button>
                        <button type="button" class="fe-lang-btn${en ? ' on' : ''}" data-lang="en" aria-pressed="${en ? 'true' : 'false'}">English</button>
                    </div>
                    <p class="admin-hint">${esc(t(en ? 'admin.fesLangHintEn' : 'admin.fesLangHintEs'))}</p>
                    <div data-help-key="fes_style"><span class="fe-lbl">${esc(t('admin.fesStyleLabel'))}</span>${styleButtons(form)}</div>
                    ${field('fe-t-title', 'title', 'admin.fesTitleLabel', lim('TITLE_MAX', 60))}
                    ${field('fe-t-sub', 'subtitle', 'admin.fesSubtitleLabel', lim('SUBTITLE_MAX', 80), 'admin.fesSubtitleHint')}
                    ${field('fe-t-btn', 'button', 'admin.fesButtonLabel', lim('BUTTON_MAX', 24), 'admin.fesButtonHint')}
                </section>
                <section class="fe-sec" data-help-key="fes_explain"><h4>${esc(t('admin.fesSec4'))}</h4>
                    <p class="admin-hint">${esc(t('admin.fesSec4Hint'))}</p>
                    <div class="admin-field"><label for="fe-t-exp">${esc(t('admin.fesExplainLabel'))}</label><textarea id="fe-t-exp" data-text="explain" rows="4" maxlength="${lim('EXPLAIN_MAX', 600)}" placeholder="${esc(en ? fallbackOf(form, 'explain') : '')}">${esc(textOf(form, 'explain'))}</textarea></div>
                    <div class="fe-blocks" data-help-key="fes_blocks"><span class="fe-lbl">${esc(t('admin.fesBlocksLabel'))}</span>
                        <label class="fe-check"><input type="checkbox" id="fe-b-counter"${form.blocks.counter ? ' checked' : ''}> ${esc(t('admin.fesBlockCounter'))}</label>
                        <label class="fe-check"><input type="checkbox" id="fe-b-trads"${form.blocks.traditions ? ' checked' : ''}> ${esc(t('admin.fesBlockTrads', { max: lim('TRAD_MAX', 4) }))}</label>
                        <label class="fe-check"><input type="checkbox" id="fe-b-share"${form.blocks.share ? ' checked' : ''}> ${esc(t('admin.fesBlockShare'))}</label>
                    </div>
                    <div class="fe-trads" id="fe-trads" data-help-key="fes_trads">${tradRows(form)}</div>
                    <button type="button" class="btn btn-secondary" id="fe-trad-add" data-help-key="fes_trad_add"${form.traditions.length >= lim('TRAD_MAX', 4) ? ' disabled' : ''}>${esc(t('admin.fesTradAdd'))}</button>
                </section>
            </div>
            <aside class="fe-preview-col" data-help-key="fes_preview"><h4>${esc(t('admin.fesPreviewTitle'))}</h4><div id="fe-preview"></div><p class="admin-hint">${esc(t('admin.fesPreviewHint'))}</p></aside>
        </div>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" id="fe-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn${form.status === 'published' ? '' : ' btn-secondary'}" id="fe-save" data-help-key="${saveHelp}"${state.can.edit ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(saveLabel)}</button>
            ${form.status === 'published' ? '' : `<button type="button" class="btn" id="fe-publish" data-help-key="fes_save_publish"${lockedPublish ? ` disabled title="${esc(t('admin.fesNoLeaf'))}"` : ''}>${esc(t('admin.fesPublish') + publishNote)}</button>`}
        </div>`;
}
// La vista previa: así se vería el encabezado de «Servicios» y, abajo, lo que lleva «Ver celebración». Todo el texto va escapado.
function previewHtml(form) {
    const days = durationDays(form);
    const pick = (field) => textOf(form, field) || fallbackOf(form, field);
    const title = pick('title') || t('admin.fesPrevTitle');
    const sub = pick('subtitle');
    const btn = pick('button') || t('admin.fesPrevButton');
    const dayLine = days > 1 ? t('admin.fesDayOf', { day: Math.min(2, days), days }) : t('admin.fesPrevToday');
    const explain = pick('explain');
    const isAlly = form.level === 'ally';
    const isSvc = form.level === 'service' || isAlly;
    const svcName = isAlly ? (allyName(form.target) || t('admin.fesPrevAlly')) : isSvc ? (serviceName(form.target) || t('admin.fesPrevService')) : '';
    const tradCards = form.blocks.traditions ? form.traditions.filter((x) => (x[form.lang].title || x.es.title)).map((x) => `<li><i class="bx ${ICON_BOX[x.icon] || 'bx-star'}" aria-hidden="true"></i><span><strong>${esc(x[form.lang].title || x.es.title)}</strong>${(x[form.lang].text || x.es.text) ? `<br>${esc(x[form.lang].text || x.es.text)}` : ''}</span></li>`).join('') : '';
    const hero = `<div class="fe-hero fe-st-${esc(form.style)}${isSvc ? ' fe-hero-svc' : ''}"><span class="fe-hero-kind">${esc(isSvc ? svcName : t('admin.fesPrevKind'))}</span><strong class="fe-hero-title">${esc(title)}</strong>${sub ? `<span class="fe-hero-sub">${esc(sub)}</span>` : ''}<span class="fe-hero-day">${esc(dayLine)}</span><span class="fe-hero-btn">${esc(btn)}</span></div>`;
    // Una fecha de un servicio se ve de dos maneras: una tira dentro de su tarjeta de «Servicios» y un letrero al abrir el servicio
    const ribbon = `<div class="fe-rib fe-st-${esc(form.style)}"><i class="bx bx-party" aria-hidden="true"></i><span><b>${esc(title)}</b>${days > 1 && form.blocks.counter ? `<small>${esc(dayLine)}</small>` : ''}</span><i class="bx bx-chevron-right" aria-hidden="true"></i></div>`;
    const top = isSvc
        ? `<div class="fe-prev-sec"><span class="fe-cele-cap">${esc(t(isAlly ? 'admin.fesPrevCardAlly' : 'admin.fesPrevCard'))}</span><div class="fe-minicard"><strong>${esc(svcName)}</strong>${ribbon}</div></div><div class="fe-prev-sec"><span class="fe-cele-cap">${esc(t(isAlly ? 'admin.fesPrevOpenAlly' : 'admin.fesPrevOpen'))}</span>${hero}</div>`
        : hero;
    return `<div class="fe-phone">
            ${top}
            <div class="fe-cele">
                <span class="fe-cele-cap">${esc(t('admin.fesPrevCele'))}</span>
                ${explain ? `<p>${esc(explain)}</p>` : `<p class="fe-cele-empty">${esc(t('admin.fesPrevNoExplain'))}</p>`}
                ${form.blocks.counter ? `<div class="fe-cele-chip"><i class="bx bx-timer" aria-hidden="true"></i> ${esc(t('admin.fesPrevCounter'))}</div>` : ''}
                ${tradCards ? `<ul class="fe-cele-trads">${tradCards}</ul>` : ''}
                ${form.blocks.share ? `<div class="fe-cele-chip"><i class="bx bx-share-alt" aria-hidden="true"></i> ${esc(t('admin.fesPrevShare'))}</div>` : ''}
            </div>
        </div>`;
}
function updatePreview() {
    const form = state.form;
    if (!form) return;
    const box = $('fe-preview');
    if (box) box.innerHTML = previewHtml(form);
    const dur = $('fe-dur');
    if (dur) {
        const days = durationDays(form);
        const bad = days > state.maxDays || (form.startDate && form.endDate && days === 0);
        dur.textContent = !form.startDate ? t('admin.fesDurNone') : bad ? t(days === 0 ? 'admin.fesErr_RANGE' : 'admin.fesErr_LONG') : t(days === 1 ? 'admin.fesDurOne' : 'admin.fesDurMany', { days });
        dur.classList.toggle('fe-bad', !!bad);
    }
}
function bindEditor() {
    const form = state.form;
    const root = $('fe-edit-view');
    $('fe-back').addEventListener('click', closeEditor);
    $('fe-cancel').addEventListener('click', closeEditor);
    root.querySelectorAll('[data-level]').forEach((btn) => btn.addEventListener('click', () => {
        if (form.level !== btn.dataset.level) form.target = ''; // el servicio y el aliado se escogen aparte
        form.level = btn.dataset.level;
        renderEditor();
        root.querySelector(`[data-level="${form.level}"]`)?.focus();
    }));
    $('fe-target')?.addEventListener('change', (e) => { form.target = e.target.value; updatePreview(); });
    $('fe-start').addEventListener('input', (e) => { form.startDate = e.target.value; $('fe-end').min = form.startDate; updatePreview(); });
    $('fe-end').addEventListener('input', (e) => { form.endDate = e.target.value; updatePreview(); });
    $('fe-repeat').addEventListener('change', (e) => { form.repeat = e.target.value; });
    root.querySelectorAll('[data-style]').forEach((btn) => btn.addEventListener('click', () => {
        form.style = btn.dataset.style;
        root.querySelectorAll('[data-style]').forEach((b) => { const on = b.dataset.style === form.style; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        updatePreview();
    }));
    root.querySelectorAll('[data-lang]').forEach((btn) => btn.addEventListener('click', () => { form.lang = btn.dataset.lang; renderEditor(); }));
    root.querySelectorAll('[data-text]').forEach((el) => el.addEventListener('input', () => { form.texts[form.lang][el.dataset.text] = el.value; updatePreview(); }));
    $('fe-b-counter').addEventListener('change', (e) => { form.blocks.counter = e.target.checked; updatePreview(); });
    $('fe-b-trads').addEventListener('change', (e) => { form.blocks.traditions = e.target.checked; updatePreview(); });
    $('fe-b-share').addEventListener('change', (e) => { form.blocks.share = e.target.checked; updatePreview(); });
    root.querySelectorAll('.fe-trad').forEach((row) => {
        const i = Number(row.dataset.i);
        row.querySelectorAll('[data-k]').forEach((el) => {
            const k = el.dataset.k;
            el.addEventListener(k === 'icon' ? 'change' : 'input', () => { if (k === 'icon') form.traditions[i].icon = el.value; else form.traditions[i][form.lang][k] = el.value; updatePreview(); });
        });
    });
    root.querySelectorAll('.fe-trad-del').forEach((btn) => btn.addEventListener('click', () => { form.traditions.splice(Number(btn.dataset.i), 1); renderEditor(); }));
    $('fe-trad-add').addEventListener('click', () => {
        if (form.traditions.length >= lim('TRAD_MAX', 4)) return;
        form.traditions.push({ icon: 'star', es: { title: '', text: '' }, en: { title: '', text: '' } });
        renderEditor();
        const last = form.traditions.length - 1;
        $(`fe-tr-title-${last}`)?.focus();
    });
    $('fe-save').addEventListener('click', () => save(false));
    $('fe-publish')?.addEventListener('click', () => save(true));
}
function renderEditor() {
    const root = $('fe-edit-view');
    root.innerHTML = editorHtml(state.form);
    bindEditor();
    updatePreview();
}
function closeEditor() {
    state.form = null;
    $('fe-edit-view').hidden = true;
    $('fe-edit-view').innerHTML = '';
    $('fe-tabs').hidden = false;
    showTab(state.tab);
    showFormError('');
}
async function openEditor(id) {
    showError('');
    try {
        if (id) {
            const out = await call('GET', `${API}/${id}`);
            state.form = formFrom(out.date);
        } else {
            state.form = newForm();
        }
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll();
        return;
    }
    $('fe-list-view').hidden = true;
    $('fe-perms-view').hidden = true;
    $('fe-tabs').hidden = true;
    $('fe-edit-view').hidden = false;
    renderEditor();
    $('fe-start').focus();
    window.scrollTo({ top: 0 });
}
function bodyFrom(form, publish) {
    const trad = form.traditions.filter((x) => x.es.title.trim() || x.es.text.trim() || x.en.title.trim() || x.en.text.trim());
    const body = { level: form.level, target: form.level === 'platform' ? '' : form.target, startDate: form.startDate, endDate: form.endDate || form.startDate, repeat: form.repeat, style: form.style, texts: { es: { ...form.texts.es }, en: { ...form.texts.en } }, traditions: trad, blocks: { ...form.blocks } };
    if (publish) body.publish = true;
    return body;
}
// Lo que se revisa antes de mandar (el servidor lo revisa igual); devuelve el código del error o ''
function checkForm(form) {
    if (!form.texts.es.title.trim()) return 'TITLE';
    if ((form.level === 'service' || form.level === 'ally') && !form.target) return 'TARGET';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.startDate)) return 'DATE';
    if (form.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(form.endDate)) return 'DATE';
    const days = durationDays(form);
    if (!days) return 'RANGE';
    if (days > state.maxDays) return 'LONG';
    if (form.traditions.some((x) => (x.es.text.trim() || x.en.title.trim() || x.en.text.trim()) && !x.es.title.trim())) return 'TRAD';
    return '';
}
async function save(publish) {
    const form = state.form;
    if (!form || state.saving) return;
    const bad = checkForm(form);
    if (bad) { showFormError(t(`admin.fesErr_${bad}`)); return; }
    state.saving = true;
    ['fe-save', 'fe-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    try {
        const body = bodyFrom(form, publish);
        if (form.id) await call('PUT', `${API}/${form.id}`, body); else await call('POST', API, body);
        closeEditor();
        await afterChange(publish ? 'admin.fesDone_savedPublished' : 'admin.fesDone_saved');
    } catch (err) {
        showFormError(explain(err));
        ['fe-save', 'fe-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = id === 'fe-save' ? !state.can.edit : !(state.can.edit && state.can.publish); });
    } finally {
        state.saving = false;
    }
}

// ---- «Permisos de aliados»: una columna por plan REAL de «Planes y Paquetes»; todo en blanco hasta que SGN lo llena ---------------------------------------
const cloneP = (p) => ({ dates: p.dates, active: p.active, styles: [...(p.styles || [])], logo: !!p.logo, global: !!p.global, approval: p.approval === 'first' ? 'first' : 'always' });
const capValue = (v) => (typeof v === 'number' ? String(v) : '');
async function loadPerms() {
    try {
        const out = await call('GET', PERMS_API);
        state.can = { ...state.can, ...(out.can || {}) };
        state.plans = Array.isArray(out.plans) ? out.plans : [];
        state.planStyles = Array.isArray(out.styles) ? out.styles : [];
        state.planLimits = out.limits || {};
        state.drafts = Object.fromEntries(state.plans.map((p) => [p.name, cloneP(p.perms)]));
        state.permsLoaded = true;
    } catch (err) { showError(explain(err)); return false; }
    return true;
}
function capCell(plan, key, max) {
    const v = state.drafts[plan.name][key]; const lock = !state.can.perms;
    const label = `${t(key === 'dates' ? 'admin.fesPermDates' : 'admin.fesPermActive')} · ${plan.name}`;
    return `<div class="fe-cap"><input type="number" min="1" max="${max}" inputmode="numeric" data-plan="${esc(plan.name)}" data-cap="${key}" placeholder="${esc(t('admin.fesPermBlank'))}" value="${esc(capValue(v))}" aria-label="${esc(label)}"${v === 'unlimited' || lock ? ' disabled' : ''}>
        <label class="fe-check fe-cap-inf"><input type="checkbox" data-plan="${esc(plan.name)}" data-capinf="${key}"${v === 'unlimited' ? ' checked' : ''}${lock ? ' disabled' : ''}> ${esc(t('admin.fesPermUnlimited'))}</label></div>`;
}
function permsHtml() {
    if (!state.plans.length) return `<p class="admin-hint">${esc(t('admin.fesPermNoPlans'))}</p>`;
    const lock = !state.can.perms; const lockAttr = lock ? ' disabled' : '';
    const head = state.plans.map((p) => `<th scope="col" class="fe-perm-col"><strong>${esc(p.name)}</strong><span class="fe-perm-sub">${esc(t(p.allies === 1 ? 'admin.fesPermAlliesOne' : 'admin.fesPermAllies', { n: p.allies }))}</span><span class="fe-pill fe-pill-${p.saved ? 'on' : 'draft'}">${esc(t(p.saved ? 'admin.fesPermSaved' : 'admin.fesPermUnsaved'))}</span></th>`).join('');
    const row = (key, help, cellOf) => `<tr data-help-key="${help}"><th scope="row" class="fe-perm-row"><span>${esc(t(`admin.fesPerm${key}`))}</span><small>${esc(t(`admin.fesPerm${key}Hint`))}</small></th>${state.plans.map((p) => `<td>${cellOf(p)}</td>`).join('')}</tr>`;
    const styleBoxes = (p) => state.planStyles.map((s) => `<label class="fe-check"><input type="checkbox" data-plan="${esc(p.name)}" data-pstyle="${esc(s.id)}"${state.drafts[p.name].styles.includes(s.id) ? ' checked' : ''}${lockAttr}> ${esc(t(`admin.fesStyle_${s.id}`))}</label>`).join('');
    const flag = (key) => (p) => `<label class="fe-check"><input type="checkbox" data-plan="${esc(p.name)}" data-flag="${key}"${state.drafts[p.name][key] ? ' checked' : ''}${lockAttr}> ${esc(t(state.drafts[p.name][key] ? 'admin.fesPermYes' : 'admin.fesPermNo'))}</label>`;
    const approval = (p) => `<select data-plan="${esc(p.name)}" data-approval aria-label="${esc(t('admin.fesPermApproval'))} · ${esc(p.name)}"${lockAttr}><option value="always"${state.drafts[p.name].approval === 'always' ? ' selected' : ''}>${esc(t('admin.fesPermApprovalAlways'))}</option><option value="first"${state.drafts[p.name].approval === 'first' ? ' selected' : ''}>${esc(t('admin.fesPermApprovalFirst'))}</option></select>`;
    const save = (p) => `<button type="button" class="btn" data-save-plan="${esc(p.name)}" data-help-key="fes_perm_save"${lock ? ` disabled title="${esc(t('admin.fesNoLeaf'))}"` : ''}>${esc(t('admin.fesPermSave'))}</button>${p.saved && p.updatedBy ? `<small class="fe-perm-by">${esc(t('admin.fesPermBy', { who: p.updatedBy }))}</small>` : ''}`;
    return `<div class="fe-perm-scroll"><table class="fe-perm-table"><thead><tr><th scope="col" class="fe-perm-corner">${esc(t('admin.fesPermCorner'))}</th>${head}</tr></thead><tbody>
        ${row('Dates', 'fes_perm_dates', (p) => capCell(p, 'dates', (state.planLimits.DATES_MAX || 99)))}
        ${row('Active', 'fes_perm_active', (p) => capCell(p, 'active', (state.planLimits.ACTIVE_MAX || 20)))}
        ${row('Styles', 'fes_perm_styles', (p) => `<div class="fe-checks">${styleBoxes(p)}</div>`)}
        ${row('Logo', 'fes_perm_logo', flag('logo'))}
        ${row('Global', 'fes_perm_global', flag('global'))}
        ${row('Approval', 'fes_perm_approval', approval)}
        <tr><th scope="row" class="fe-perm-row"></th>${state.plans.map((p) => `<td>${save(p)}</td>`).join('')}</tr>
        </tbody></table></div>`;
}
function renderPerms() {
    const box = $('fe-perms-body');
    box.innerHTML = permsHtml();
    const draftOf = (el) => state.drafts[el.dataset.plan];
    box.querySelectorAll('[data-cap]').forEach((el) => el.addEventListener('input', () => { const d = draftOf(el); const raw = el.value.trim(); d[el.dataset.cap] = /^\d{1,2}$/.test(raw) && Number(raw) > 0 ? Number(raw) : null; }));
    box.querySelectorAll('[data-capinf]').forEach((el) => el.addEventListener('change', () => { draftOf(el)[el.dataset.capinf] = el.checked ? 'unlimited' : null; renderPerms(); }));
    box.querySelectorAll('[data-pstyle]').forEach((el) => el.addEventListener('change', () => {
        const d = draftOf(el); const set = new Set(d.styles); if (el.checked) set.add(el.dataset.pstyle); else set.delete(el.dataset.pstyle);
        d.styles = state.planStyles.map((s) => s.id).filter((id) => set.has(id));
    }));
    box.querySelectorAll('[data-flag]').forEach((el) => el.addEventListener('change', () => { draftOf(el)[el.dataset.flag] = el.checked; renderPerms(); }));
    box.querySelectorAll('[data-approval]').forEach((el) => el.addEventListener('change', () => { draftOf(el).approval = el.value === 'first' ? 'first' : 'always'; }));
    box.querySelectorAll('[data-save-plan]').forEach((btn) => btn.addEventListener('click', () => savePlan(btn.dataset.savePlan)));
}
async function savePlan(name) {
    const draft = state.drafts[name];
    if (!draft || state.saving) return;
    state.saving = true;
    showError('');
    try {
        const out = await call('PUT', `${PERMS_API}/${encodeURIComponent(name)}`, draft);
        state.plans = Array.isArray(out.plans) ? out.plans : state.plans;
        state.drafts[name] = cloneP(out.perms);
        renderPerms();
        Dashboard.showToast(t('admin.fesDone_permsSaved', { plan: name }), 'success');
    } catch (err) {
        showError(explain(err));
    } finally { state.saving = false; }
}
// Las dos pestañas de la pantalla: las fechas y los permisos de aliados
async function showTab(tab) {
    state.tab = tab === 'perms' ? 'perms' : 'dates';
    $('fe-tab-dates').setAttribute('aria-selected', state.tab === 'dates' ? 'true' : 'false');
    $('fe-tab-perms').setAttribute('aria-selected', state.tab === 'perms' ? 'true' : 'false');
    $('fe-tab-dates').classList.toggle('on', state.tab === 'dates');
    $('fe-tab-perms').classList.toggle('on', state.tab === 'perms');
    $('fe-list-view').hidden = state.tab !== 'dates';
    $('fe-perms-view').hidden = state.tab !== 'perms';
    if (state.tab === 'perms') {
        if (!state.permsLoaded) await loadPerms();
        renderPerms();
    }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.counts = out.counts || {};
    state.current = out.current || null;
    state.today = out.today || '';
    state.limits = out.limits || {};
    state.icons = Array.isArray(out.icons) && out.icons.length ? out.icons : DEFAULT_ICONS;
    state.services = Array.isArray(out.services) ? out.services : [];
    state.allies = Array.isArray(out.allies) ? out.allies : [];
    state.maxDays = out.maxDays || 31;
    state.loaded = true;
}
async function load() {
    try {
        apply(await call('GET', API));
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
    $('fe-new').disabled = !state.can.edit;
    $('fe-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('fe-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('fe-new').addEventListener('click', () => openEditor(0));
    $('fe-tab-dates').addEventListener('click', () => showTab('dates'));
    $('fe-tab-perms').addEventListener('click', () => showTab('perms'));
    $('fe-pending-go').addEventListener('click', () => { state.status = 'pending'; $('fe-filter-status').value = 'pending'; renderTable(); applyFilters(); renderPendingBanner(); });
    $('fe-filter-level').addEventListener('change', (event) => { state.level = event.target.value; renderTable(); applyFilters(); });
    $('fe-filter-origin').addEventListener('change', (event) => { state.origin = event.target.value; renderTable(); applyFilters(); });
    $('fe-filter-status').addEventListener('change', (event) => { state.status = event.target.value; renderTable(); applyFilters(); renderPendingBanner(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => {
        renderFilterOptions();
        renderAll();
        if (state.permsLoaded && state.tab === 'perms' && !state.form) renderPerms();
        if (state.form) renderEditor();
    });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-fechas-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderFilterOptions();
        await load();
        renderAll();
    } catch (err) {
        console.error('Special dates screen failed to initialize:', err);
    }
})();
})();
