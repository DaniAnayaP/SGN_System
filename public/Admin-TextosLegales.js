// ---------------------------------------------------------------------------
// «Textos legales» (Servicio a Cliente, lado SaaS; Privacidad y términos, Pieza 1; Daniel, 2026-12-11): SGN escribe y PUBLICA aquí el Aviso de privacidad y los Términos y condiciones que valen para
// TODAS las compañías. Dos pestañas (una por documento), un editor sencillo (título + texto con formato mínimo), «Vista previa» (la arma el SERVIDOR con el mismo convertidor de las páginas públicas,
// así que lo que se ve aquí es lo que saldrá) y «Publicar», que pide confirmación. Cada publicación es una VERSIÓN NUEVA que ya no se cambia ni se borra; la vigente es la última. El servidor no deja
// publicar un texto que todavía diga «POR CONFIRMAR» o «por construir». Mientras no haya texto publicado nadie ve nada (ni el pie del Login ni las páginas públicas dicen otra cosa que «en preparación»).
// Datos: GET /api/admin/legal-texts (versiones), GET /api/admin/legal-texts/:id (texto de una versión), POST …/preview y POST …/publish; historial en /api/admin/saas-table-changes/textos-legales.
// Lo que se está escribiendo se guarda solo en la pantalla (no hay borrador en el servidor): al salir con cambios sin publicar el navegador avisa. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const TABLE_KEY = 'textos-legales';
const API = '/api/admin/legal-texts';
const KINDS = ['privacy', 'terms'];
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['kind', 'version', 'title', 'chars', 'publishedAt', 'publishedBy'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const kindLabel = (kind) => t(kind === 'privacy' ? 'admin.legalTabPrivacy' : 'admin.legalTabTerms');
const blank = () => ({ title: '', body: '', baseTitle: '', baseBody: '', ready: false });
const state = { kind: 'privacy', versions: { privacy: [], terms: [] }, can: false, limits: { maxTitle: 160, maxBody: 200000 }, drafts: { privacy: blank(), terms: blank() }, loaded: false, fin: { enabled: false, canToggle: false } };

const latest = (kind) => state.versions[kind][0] || null; // las versiones llegan de la más nueva a la más vieja
const draft = () => state.drafts[state.kind];
const isDirty = (kind) => { const d = state.drafts[kind]; return d.title !== d.baseTitle || d.body !== d.baseBody; };
const anyDirty = () => KINDS.some(isDirty);

// Los mismos marcadores que rechaza el servidor (legalDocs.js): solo avisa antes; la regla de verdad está allá.
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
const PENDING = /por confirmar|por construir/;
function pendingWhere(title, body) {
    const where = [];
    if (PENDING.test(fold(title))) where.push(t('admin.legalLineTitle'));
    const lines = String(body).replace(/\r\n?/g, '\n').split('\n');
    let more = 0;
    lines.forEach((line, i) => { if (PENDING.test(fold(line))) { if (where.length < 6) where.push(String(i + 1)); else more += 1; } });
    return { where, more };
}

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lg-no">${esc(t('admin.legalConfirmNo'))}</button><button type="button" class="btn" id="lg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#lg-yes').addEventListener('click', () => finish(true));
        modal.$('#lg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#lg-no').focus();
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
    if (err.status === 403) return t('admin.legalNoAccess');
    const code = err.body && err.body.code;
    const key = `admin.legalErr_${code}`;
    const text = Dashboard.t(key);
    if (text === key) return t('admin.legalErr_default');
    const detail = err.body && err.body.detail;
    return text.split('{n}').join(String(detail || '')).split('{lines}').join(String(detail || ''));
}
const showError = (message) => { const el = $('lg-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.versions = out.versions; state.can = !!out.canPublish; state.limits = out.limits || state.limits; state.loaded = true;
        state.fin = { enabled: !!(out.miFinance && out.miFinance.enabled), canToggle: !!(out.miFinance && out.miFinance.canToggle) };
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
// Al abrir una pestaña por primera vez, el editor arranca con la versión vigente (si hay) para editar a partir de ella; sin versión queda vacío.
async function prefill(kind) {
    const d = state.drafts[kind];
    if (d.ready) return;
    d.ready = true;
    const current = latest(kind);
    if (!current) return;
    try {
        const out = await call('GET', `${API}/${current.id}`);
        if (isDirty(kind)) return; // SGN ya empezó a escribir mientras llegaba
        d.title = d.baseTitle = out.title; d.body = d.baseBody = out.body;
    } catch (err) { d.ready = false; showError(explain(err)); }
}

// ---- pantalla ------------------------------------------------------------------------------------------------------------------------------------------
function renderTabs() {
    document.querySelectorAll('[data-lg-tab]').forEach((btn) => {
        const on = btn.dataset.lgTab === state.kind;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
    });
    KINDS.forEach((kind) => { const el = $(`lg-count-${kind}`); if (el) el.textContent = String(state.versions[kind].length); });
}
function renderCurrent() {
    const box = $('lg-current');
    const current = latest(state.kind);
    const page = state.kind === 'privacy' ? 'Privacidad.html' : 'Terminos.html';
    box.className = `lg-current ${current ? 'lg-current-on' : 'lg-current-off'}`;
    box.innerHTML = current
        ? `<b>${esc(t('admin.legalCurrent', { version: current.version, date: whenText(current.publishedAt), by: current.publishedBy || '—' }))}</b> <a href="${page}" target="_blank" rel="noopener">${esc(t('admin.legalOpenPublic'))}</a>`
        : `<span>${esc(t('admin.legalNone'))}</span>`;
}
// El contador, el aviso de «POR CONFIRMAR» y los botones; se llama en cada letra, así que no toca el contenido de los campos.
function refreshMeta() {
    const d = draft();
    const chars = d.body.length;
    $('lg-count').textContent = t('admin.legalCounter', { n: chars.toLocaleString(locale()), max: state.limits.maxBody.toLocaleString(locale()) });
    const pending = pendingWhere(d.title, d.body);
    const warn = $('lg-pending');
    warn.hidden = !pending.where.length;
    warn.textContent = pending.where.length ? t('admin.legalPendingWarn', { lines: pending.where.join(', ') + (pending.more ? ` +${pending.more}` : '') }) : '';
    const current = latest(state.kind);
    const same = !!current && current.title === d.title && !isDirty(state.kind);
    const empty = d.title.trim().length < 3 || d.body.trim().length < 40;
    const publish = $('lg-publish');
    publish.disabled = !state.can || empty || pending.where.length > 0 || same;
    publish.title = !state.can ? t('admin.legalNoPublish') : (same ? t('admin.legalSameAsCurrent') : '');
    $('lg-discard').disabled = !isDirty(state.kind);
    $('lg-load').disabled = !current;
}
function fillEditor() {
    const d = draft();
    $('lg-title').value = d.title;
    $('lg-body').value = d.body;
    $('lg-title').maxLength = state.limits.maxTitle;
    $('lg-preview').hidden = true;
    $('lg-preview-doc').innerHTML = '';
    refreshMeta();
}
// «Finanzas personales para clientes» (Mi cartera de servicios, pieza 2): el interruptor global, apagado por omisión. Sin la hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual.
function renderFin() {
    const on = state.fin.enabled;
    const badge = $('lg-fin-state');
    badge.textContent = t(on ? 'admin.miFinOpen' : 'admin.miFinClosed');
    badge.classList.toggle('on', on);
    const btn = $('lg-fin-toggle');
    btn.textContent = t(on ? 'admin.miFinCloseBtn' : 'admin.miFinOpenBtn');
    btn.disabled = !state.fin.canToggle;
    $('lg-fin-locked').hidden = state.fin.canToggle;
}
async function toggleFin() {
    const opening = !state.fin.enabled;
    const text = opening ? t('admin.miFinConfirmOpenText') : t('admin.miFinConfirmCloseText');
    if (!(await confirmBox(t(opening ? 'admin.miFinConfirmOpenTitle' : 'admin.miFinConfirmCloseTitle'), text, t(opening ? 'admin.miFinOpenBtn' : 'admin.miFinCloseBtn')))) return;
    try {
        const out = await call('PUT', '/api/admin/mi-finance', { enabled: opening });
        state.fin = { enabled: !!out.enabled, canToggle: !!out.canToggle };
        showError('');
        renderFin();
        Dashboard.showToast(t(state.fin.enabled ? 'admin.miFinOpened' : 'admin.miFinClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

function renderAll() {
    renderFin();
    renderTabs();
    renderCurrent();
    renderRows();
    refreshMeta();
}

// ---- la tabla de versiones ---------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (el documento vale para todas las compañías), la pantalla y el momento en que se publicó.
function systemCells(v) {
    const d = new Date(`${String(v.publishedAtRaw).replace(' ', 'T')}Z`);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasLegalTexts'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
function actionsCell(v) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const add = (label, kind, helpKey) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary sc-mini';
        btn.dataset.lgAct = kind;
        btn.dataset.lgId = String(v.id);
        btn.dataset.helpKey = helpKey;
        btn.textContent = label;
        td.appendChild(btn);
    };
    add(t('admin.legalView'), 'view', 'legal_rowView');
    add(t('admin.legalUseAsBase'), 'base', 'legal_rowBase');
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(TABLE_KEY, v.id)));
    td.appendChild(history);
    return td;
}
function buildRow(v) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(v.id);
    tr.append(
        ...systemCells(v),
        cell('kind', kindLabel(v.kind)), cell('version', `v${v.version}`), cell('title', v.title), cell('chars', v.chars.toLocaleString(locale())), cell('publishedAt', whenText(v.publishedAt)), cell('publishedBy', v.publishedBy),
        actionsCell(v),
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
function renderRows() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const all = KINDS.flatMap((kind) => state.versions[kind]);
    if (!all.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    all.forEach((v) => fragment.appendChild(buildRow(v)));
    tbody.appendChild(fragment);
    applyFilters();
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
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

// ---- acciones ---------------------------------------------------------------------------------------------------------------------------------------
async function previewHtml(title, body) {
    return call('POST', `${API}/preview`, { title, body });
}
async function runPreview() {
    const d = draft();
    showError('');
    const box = $('lg-preview');
    const doc = $('lg-preview-doc');
    if (!d.body.trim()) { box.hidden = false; doc.innerHTML = `<p class="exp-note">${esc(t('admin.legalPreviewEmpty'))}</p>`; return; }
    $('lg-preview-btn').disabled = true;
    try {
        const out = await previewHtml(d.title, d.body);
        doc.innerHTML = `<h2 class="lg-prev-title">${esc(d.title || '—')}</h2>${out.html}`; // out.html ya viene escapado y convertido por el servidor (legalDocs.renderBody)
        box.hidden = false;
        box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (err) { showError(explain(err)); } finally { $('lg-preview-btn').disabled = false; }
}
async function openVersion(id) {
    try {
        const version = await call('GET', `${API}/${id}`);
        const out = await previewHtml(version.title, version.body);
        const modal = makeModal(`<div class="exp-detail-head"><h3>${esc(kindLabel(version.kind))} · v${version.version}</h3></div>
            <p class="exp-note">${esc(t('admin.legalPublishedOn', { version: version.version, date: whenText(version.publishedAt), by: version.publishedBy || '—' }))}</p>
            <div class="lg-preview-doc"><h2 class="lg-prev-title">${esc(version.title)}</h2>${out.html}</div>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lg-x">${esc(t('admin.legalClose'))}</button></div>`);
        modal.$('#lg-x').addEventListener('click', modal.close);
    } catch (err) { showError(explain(err)); }
}
// «Usar como base»: el texto de una versión pasa al editor (sin publicarse; queda como cambio sin publicar).
async function useAsBase(id) {
    try {
        const version = await call('GET', `${API}/${id}`);
        const kind = version.kind;
        if (isDirty(kind) && !(await confirmBox(t('admin.legalReplaceTitle'), t('admin.legalReplaceText'), t('admin.legalReplaceYes')))) return;
        await switchTo(kind);
        const d = state.drafts[kind];
        d.title = version.title; d.body = version.body;
        fillEditor();
        Dashboard.showToast(t('admin.legalLoadedVersion', { version: version.version }), 'success');
        $('lg-editor').scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (err) { showError(explain(err)); }
}
async function switchTo(kind) {
    state.kind = kind;
    await prefill(kind);
    renderTabs();
    renderCurrent();
    fillEditor();
}
async function loadCurrent() {
    const d = draft();
    const current = latest(state.kind);
    if (!current) return;
    if (isDirty(state.kind) && !(await confirmBox(t('admin.legalReplaceTitle'), t('admin.legalReplaceText'), t('admin.legalReplaceYes')))) return;
    try {
        const out = await call('GET', `${API}/${current.id}`);
        d.title = d.baseTitle = out.title; d.body = d.baseBody = out.body;
        fillEditor();
    } catch (err) { showError(explain(err)); }
}
async function discard() {
    const d = draft();
    if (!isDirty(state.kind)) return;
    if (!(await confirmBox(t('admin.legalDiscardTitle'), t('admin.legalDiscardText'), t('admin.legalDiscardYes')))) return;
    d.title = d.baseTitle; d.body = d.baseBody;
    fillEditor();
}
async function publish() {
    const d = draft();
    const kind = state.kind;
    const next = (latest(kind) ? latest(kind).version : 0) + 1;
    showError('');
    const modal = makeModal(`<h3>${esc(t('admin.legalConfirmTitle', { kind: kindLabel(kind) }))}</h3>
        <p class="exp-note">${esc(t('admin.legalConfirmText', { version: next }))}</p>
        <div id="lg-confirm-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lg-no">${esc(t('admin.legalConfirmNo'))}</button><button type="button" class="btn" id="lg-yes">${esc(t('admin.legalConfirmYes'))}</button></div>`);
    modal.$('#lg-no').addEventListener('click', modal.close);
    modal.$('#lg-no').focus();
    modal.$('#lg-yes').addEventListener('click', async () => {
        const errorEl = modal.$('#lg-confirm-error');
        modal.$('#lg-yes').disabled = true;
        try {
            const out = await call('POST', `${API}/publish`, { kind, title: d.title, body: d.body, confirm: true });
            state.versions = out.versions;
            d.baseTitle = d.title; d.baseBody = d.body;
            modal.close();
            Dashboard.showToast(t('admin.legalPublished', { kind: kindLabel(kind), version: out.published.version }), 'success');
            renderAll();
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#lg-yes').disabled = false;
        }
    });
}

function wire() {
    document.querySelector('.ss-tabs').addEventListener('click', (event) => {
        const btn = event.target.closest('[data-lg-tab]');
        if (!btn || btn.dataset.lgTab === state.kind) return;
        switchTo(btn.dataset.lgTab);
    });
    // al escribir, la vista previa que se enseñaba ya no corresponde al texto: se esconde (se vuelve a armar con «Vista previa»)
    $('lg-title').addEventListener('input', (event) => { draft().title = event.target.value; $('lg-preview').hidden = true; refreshMeta(); });
    $('lg-body').addEventListener('input', (event) => { draft().body = event.target.value; $('lg-preview').hidden = true; refreshMeta(); });
    $('lg-preview-btn').addEventListener('click', runPreview);
    $('lg-load').addEventListener('click', loadCurrent);
    $('lg-discard').addEventListener('click', discard);
    $('lg-publish').addEventListener('click', publish);
    $('lg-fin-toggle').addEventListener('click', toggleFin);
    document.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-lg-act]');
        if (!btn) return;
        const id = Number(btn.dataset.lgId);
        if (btn.dataset.lgAct === 'view') openVersion(id);
        else useAsBase(id);
    });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
    window.addEventListener('beforeunload', (event) => { if (anyDirty()) { event.preventDefault(); event.returnValue = ''; } });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-textos-legales-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        if (!ok) { $('lg-editor').hidden = true; renderRows(); renderFin(); return; }
        await prefill(state.kind);
        renderAll();
        fillEditor();
    } catch (err) {
        console.error('Textos legales failed to initialize:', err);
    }
})();
})();
