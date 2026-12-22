// ---------------------------------------------------------------------------
// Configuración SaaS › Desarrollo Web › «Accesos del sistema» (Daniel, 2026-12-22; Registro del sistema PIEZA 2, cuadro 4 «Acceso por acceso»): el Registro del sistema, pero acceso por acceso, sobre el ÁRBOL REAL de accesos
// (departamentos › áreas › apartados › pantallas › bloques de columnas › columnas, botones e iconos; hoy 7,504). NADA se escribe a mano: si el árbol crece, aquí aparece solo.
// Se entra NIVEL POR NIVEL (una sola tabla estándar con sus 13 columnas de Control Interno; nunca se cargan los 7,504 de golpe) o se busca por nombre en todo el sistema (cada resultado trae su ruta completa).
// Cada acceso dice qué es, en qué queda (Web · App 1 · App 2 · Tu prueba · Encendida y su avance) y qué reglas se quedaron con él. Las marcas se HEREDAN: lo marcado en un departamento vale para todo lo de adentro,
// salvo lo que tenga su propia marca; cada valor dice de dónde viene («propia», «heredada de …» o «automática»). Las cuentas (herencia y avance) las hace el servidor (endDevTreeDb.js); aquí solo se pintan.
// Datos: GET /api/admin/dev-tree/{summary,list,node,rules} y PUT/POST …/marks, …/what, …/rules (server.js → endDevTreeAdmin.js); historial en /api/admin/saas-table-changes/accesos-sistema.
// Cada botón sin su hoja del árbol (saas-dev-tree) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/dev-tree';
const TABLE_KEY = 'accesos-sistema';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['type', 'name', 'what', 'web', 'app1', 'app2', 'tested', 'on', 'progress', 'rules', 'inside', 'comments'];
const MEASURE_KEYS = ['web', 'app1', 'app2', 'tested', 'on'];
const MEASURE_LABELS = { web: 'admin.devLabelWeb', app1: 'admin.devLabelApp1', app2: 'admin.devLabelApp2', tested: 'admin.devLabelTested', on: 'admin.devLabelOn' };
const TYPES = ['department', 'area', 'apartado', 'pantalla', 'group', 'column', 'button', 'icon'];
const TYPE_ICONS = { department: 'bx-buildings', area: 'bx-collection', apartado: 'bx-folder', pantalla: 'bx-window-alt', group: 'bx-columns', column: 'bx-table', button: 'bx-pointer', icon: 'bx-image-alt' };
const PAGE = 100;
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const lang = () => (isEn() ? 'en' : 'es');
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = {
    can: {}, summary: null, limits: {}, parent: '', crumbs: [], rows: [], total: 0, more: false, mode: 'children', type: '', q: '', scope: false, rules: [], rulesOpen: false, loading: false, saving: false,
};
let listSeq = 0;
let searchTimer = 0;

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
function makeModal(html, wide) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel dev-dlg${wide ? ' dt-dlg-wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    // Esc cierra solo la ventana de arriba (hay ventanas sobre ventanas: la nota y el editor de una regla)
    const onKey = (event) => { if (event.key === 'Escape' && overlay === Array.from(document.querySelectorAll('.exp-overlay')).pop()) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, $: (sel) => overlay.querySelector(sel), panel: overlay.firstElementChild };
}
// Una ventana con un texto y dos botones; devuelve una promesa con true (sí) o false (cancela).
function confirmDialog({ title, text, yesLabel, danger }) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dt-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="dt-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#dt-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#dt-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#dt-dlg-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
const qs = (params) => Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    const key = `admin.devTreeErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('dt-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const asDate = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? null : d; };
const pctText = (n) => (n === null || n === undefined ? '—' : `${n} %`);
const clip = (text, max) => { const s = String(text == null ? '' : text); return Array.from(s).length > max ? `${Array.from(s).slice(0, max - 1).join('')}…` : s; };
// Un valor con ICONO y PALABRA (nunca solo color): [clase, icono, texto]. v = número 0..1 | 'na' | null (sin marcar)
function valueView(v) {
    if (v === null || v === undefined) return ['unset', 'bx-help-circle', t('admin.devTreeUnmarked')];
    if (v === 'na') return ['na', 'bx-minus', t('admin.devVal_na')];
    if (v >= 1) return ['done', 'bx-check-circle', t('admin.devVal_done')];
    if (v === 0.5) return ['half', 'bx-adjust', t('admin.devVal_half')];
    if (v === 0) return ['missing', 'bx-x-circle', t('admin.devVal_missing')];
    return ['half', 'bx-adjust', `${Math.round(v * 100)} %`];
}
const valueHtml = (v) => { const [cls, icon, text] = valueView(v); return `<span class="dev-v dev-v-${cls}"><i class="bx ${icon}" aria-hidden="true"></i>${esc(text)}</span>`; };
// De dónde viene el valor: «propia», «heredada de …» o «automática»
const sourceText = (cell) => (cell.src === 'own' ? t('admin.devTreeFromOwn') : (cell.src === 'inherited' ? t('admin.devTreeFromInherited', { name: cell.fromName }) : (cell.v === null ? t('admin.devTreeFromNone') : t('admin.devTreeFromAuto'))));
const sourceShort = (cell) => (cell.src === 'own' ? t('admin.devTreeSrcOwn') : (cell.src === 'inherited' ? t('admin.devTreeSrcInherited') : (cell.v === null ? '' : t('admin.devTreeSrcAuto'))));
const typeName = (ty) => t(`admin.devTreeType_${ty}`);

// ---- arriba: la cifra, los conteos, los tipos y la ruta --------------------------------------------------------------------------------------------
function renderSummary() {
    const s = state.summary;
    const none = !s || s.general === null || s.general === undefined;
    $('dt-general-pct').textContent = none ? '—' : `${s.general} %`;
    $('dt-general-label').textContent = t(none ? 'admin.devTreeGeneralNone' : 'admin.devTreeGeneralTitle');
    $('dt-card-total').textContent = s ? fmtNumber(s.total) : '—';
    $('dt-card-marked').textContent = s ? fmtNumber(s.pantallas.marked) : '—';
    $('dt-card-unmarked').textContent = s ? fmtNumber(s.pantallas.unmarked) : '—';
    $('dt-card-rules').textContent = s ? fmtNumber(s.rules.active) : '—';
}
function renderTypes() {
    const box = $('dt-types');
    const by = (state.summary && state.summary.byType) || {};
    box.innerHTML = TYPES.map((ty) => `<button type="button" class="dt-chip" data-type="${ty}" aria-pressed="${state.type === ty ? 'true' : 'false'}">
            <i class="bx ${TYPE_ICONS[ty]}" aria-hidden="true"></i><span>${esc(t(`admin.devTreeTypes_${ty}`))}</span><b>${esc(fmtNumber(by[ty]))}</b></button>`).join('');
    box.querySelectorAll('[data-type]').forEach((btn) => btn.addEventListener('click', () => {
        state.type = state.type === btn.dataset.type ? '' : btn.dataset.type;
        renderTypes();
        loadList();
    }));
}
function renderCrumbs() {
    const nav = $('dt-crumbs');
    const parts = [`<li>${state.parent ? `<button type="button" class="dt-crumb" data-key="">${esc(t('admin.devTreeCrumbRoot'))}</button>` : `<span class="dt-crumb-now" aria-current="page">${esc(t('admin.devTreeCrumbRoot'))}</span>`}</li>`];
    state.crumbs.forEach((c, i) => {
        const last = i === state.crumbs.length - 1;
        parts.push(`<li>${last ? `<span class="dt-crumb-now" aria-current="page">${esc(c.name)}</span>` : `<button type="button" class="dt-crumb" data-key="${esc(c.key)}">${esc(c.name)}</button>`}</li>`);
    });
    nav.innerHTML = `<ol class="dt-crumb-list">${parts.join('')}</ol>`;
    nav.querySelectorAll('button[data-key]').forEach((btn) => btn.addEventListener('click', () => goTo(btn.dataset.key)));
    $('dt-scope-label').hidden = !state.parent;
}
function renderStatus() {
    const el = $('dt-status');
    if (state.loading) { el.textContent = t('admin.devTreeLoading'); return; }
    const searching = !!(state.q || state.type);
    if (!searching) {
        el.textContent = state.rows.length ? t('admin.devTreeShowingLevel', { n: fmtNumber(state.total) }) : '';
        return;
    }
    const what = [state.q ? `«${state.q}»` : '', state.type ? typeName(state.type) : ''].filter(Boolean).join(' · ');
    el.textContent = state.total > state.rows.length
        ? t('admin.devTreeResultsMore', { shown: fmtNumber(state.rows.length), total: fmtNumber(state.total), what })
        : t('admin.devTreeResults', { total: fmtNumber(state.total), what });
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function htmlCell(col, html, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.innerHTML = html;
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y, si el acceso tiene marca propia, el momento en que se guardó.
function systemCells(iso) {
    const d = asDate(iso);
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const values = { colSysEmpresa: 'SGN', colSysArea: t('menu.saasConfig'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasDevTree'), colSysCentroCostos: '' };
    if (d) {
        const start = new Date(d.getFullYear(), 0, 1);
        const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
        Object.assign(values, {
            colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
            colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
        });
    }
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key] || '', 'col-system'));
}
// Un botón de la columna Acciones. Bloqueado (no oculto) si falta su hoja del árbol; su título dice cuál es el caso.
function iconButton(icon, labelKey, helpKey, locked, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = locked ? `${t(labelKey)} · ${t('admin.fesNoLeaf')}` : t(labelKey);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.disabled = !!locked;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    if (!locked) btn.addEventListener('click', (event) => { event.stopPropagation(); onClick(); });
    return btn;
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const box = document.createElement('div'); // los botones se acomodan en dos renglones si la columna queda angosta, en vez de quedar cortados
    box.className = 'dt-actions';
    box.appendChild(iconButton('bx-check-square', 'admin.devTreeActMark', 'devtree_mark', !state.can.mark, () => openMark(row.key)));
    box.appendChild(iconButton('bx-edit-alt', 'admin.devTreeActNote', 'devtree_note', !state.can.note, () => openNote(row.key)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada marca, nota y regla), no el de una fila
    history.addEventListener('click', (event) => { event.stopPropagation(); Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)); });
    box.appendChild(history);
    td.appendChild(box);
    return td;
}
// «Qué es o qué hace»: tu nota; si no hay, la ayuda de la pantalla; si tampoco, la explicación de su tipo
function whatHtml(r) {
    if (r.note) return `<span class="dt-what">${esc(r.note)}</span><small class="dt-src dt-src-note">${esc(t('admin.devTreeWhatSrc_note'))}</small>`;
    if (r.help) return `<span class="dt-what">${esc(r.help)}</span><small class="dt-src">${esc(t('admin.devTreeWhatSrc_help'))}</small>`;
    return `<span class="dt-what">${esc(t(`admin.devTreeWhat_${r.type}`))}</span><small class="dt-src">${esc(t('admin.devTreeWhatSrc_type'))}</small>`;
}
function measureCell(col, cellData) {
    const short = sourceShort(cellData);
    const html = `${valueHtml(cellData.v)}${short ? `<small class="dt-src dt-src-${cellData.src}">${esc(short)}</small>` : ''}`;
    const td = htmlCell(col, html, 'dt-value');
    td.title = sourceText(cellData);
    return td;
}
function progressHtml(r) {
    const p = r.progress || {};
    const container = r.type === 'department' || r.type === 'area' || r.type === 'apartado';
    if (p.pct === null || p.pct === undefined) {
        const hint = container && p.total ? `<small class="dt-src">${esc(t('admin.devTreeProgNoneOf', { total: fmtNumber(p.total) }))}</small>` : '';
        return `<span class="dev-v dev-v-unset"><i class="bx bx-help-circle" aria-hidden="true"></i>${esc(t('admin.devTreeUnmarked'))}</span>${hint}`;
    }
    const bar = `<span class="dev-prog"><b>${esc(pctText(p.pct))}</b><span class="dev-meter dev-meter-sm" aria-hidden="true"><i style="width:${p.pct}%"></i></span></span>`;
    if (!container) return bar;
    const missing = p.total - p.marked;
    return `${bar}<small class="dt-src">${esc(t('admin.devTreeProgOf', { marked: fmtNumber(p.marked), total: fmtNumber(p.total) }))}${missing > 0 ? ` · ${esc(t('admin.devTreeProgMissing', { n: fmtNumber(missing) }))}` : ''}</small>`;
}
function rulesHtml(r) {
    const own = (r.rules && r.rules.own) || [];
    const inherited = (r.rules && r.rules.inherited) || 0;
    if (!own.length && !inherited) return '<span class="dev-v dev-v-na">—</span>';
    const shown = own.slice(0, 2).map((x) => `<span class="dt-rule-chip" title="${esc(x.text)}"><i class="bx bx-bookmark" aria-hidden="true"></i>${esc(clip(x.text, 70))}</span>`).join('');
    const more = own.length > 2 ? `<small class="dt-src">${esc(t('admin.devTreeRulesMoreOwn', { n: own.length - 2 }))}</small>` : '';
    const inh = inherited ? `<small class="dt-src">${esc(t('admin.devTreeRulesInherited', { n: inherited }))}</small>` : '';
    return `${shown}${more}${inh}`;
}
function insideHtml(r) {
    const entries = TYPES.filter((ty) => r.inside && r.inside[ty]);
    if (!entries.length) return '<span class="dev-v dev-v-na">—</span>';
    return `<span class="dt-inside">${entries.map((ty) => `<span><span>${esc(t(`admin.devTreeTypes_${ty}`))}</span> <b>${esc(fmtNumber(r.inside[ty]))}</b></span>`).join('')}</span>`;
}
// PIEZA 3: «Comentarios» del acceso. Un botón con el estado de un vistazo (icono + palabra); abre la línea de tiempo de ESTE acceso (Mi recomendación · Tu respuesta · Acuerdo final).
function commentsCell(r) {
    const td = htmlCell('comments', '', 'dn-cell');
    td.appendChild(DevNotes.statusButton(r.notes, r.route || r.name, () => openNotes(r)));
    return td;
}
function openNotes(row) {
    DevNotes.open({ scope: 'access', ref: row.key, onChange: (summary) => { row.notes = summary; const tr = getTbody().querySelector(`tr[data-record-id="${CSS.escape(row.key)}"]`); if (tr) tr.replaceWith(buildRow(row)); } });
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = r.key;
    if (r.kids) tr.classList.add('dt-has-kids');
    const typeCell = htmlCell('type', `<span class="dt-type"><i class="bx ${TYPE_ICONS[r.type] || 'bx-circle'}" aria-hidden="true"></i>${esc(typeName(r.type))}</span>`);
    const nameInner = r.kids
        ? `<button type="button" class="dt-go" data-help-key="devtree_open" aria-label="${esc(t('admin.devTreeOpenLevel', { name: r.name }))}">${esc(r.name)}<i class="bx bx-chevron-right" aria-hidden="true"></i></button>`
        : `<span class="dt-leaf">${esc(r.name)}</span>`;
    const nameCell = htmlCell('name', `${nameInner}${r.route ? `<small class="dt-route" title="${esc(r.key)}">${esc(r.route)}</small>` : ''}`);
    tr.append(...systemCells(r.markedAt || ''), typeCell, nameCell, htmlCell('what', whatHtml(r)),
        ...MEASURE_KEYS.map((k, i) => measureCell(k, r.values[i])),
        htmlCell('progress', progressHtml(r)), htmlCell('rules', rulesHtml(r)), htmlCell('inside', insideHtml(r)), commentsCell(r), actionsCell(r));
    if (r.kids) {
        tr.addEventListener('click', (event) => { if (!event.target.closest('button, a, input, select, textarea')) goTo(r.key); });
        tr.querySelector('.dt-go').addEventListener('click', (event) => { event.stopPropagation(); goTo(r.key); });
    }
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
function renderTable(append) {
    const tbody = getTbody();
    if (!append) tbody.innerHTML = '';
    if (!state.rows.length) { tbody.innerHTML = ''; ensureEmptyState(tbody); renderMore(); return; }
    const fragment = document.createDocumentFragment();
    (append ? state.rows.slice(append) : state.rows).forEach((row) => fragment.appendChild(buildRow(row)));
    tbody.appendChild(fragment);
    renderMore();
    window.dispatchEvent(new Event('resize'));
}
function renderMore() {
    const btn = $('dt-more');
    btn.hidden = !state.more;
    if (state.more) btn.textContent = t('admin.devTreeLoadMore', { n: fmtNumber(Math.min(PAGE, state.total - state.rows.length)) });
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

// ---- datos: un nivel por vez ----------------------------------------------------------------------------------------------------------------------
function applyList(out, append) {
    state.can = out.can || state.can;
    state.crumbs = out.crumbs || [];
    state.total = out.total || 0;
    state.more = !!out.more;
    state.mode = out.mode;
    const before = state.rows.length;
    state.rows = append ? state.rows.concat(out.rows || []) : (out.rows || []);
    return append ? before : 0;
}
async function loadList(append) {
    const seq = ++listSeq;
    const searching = !!(state.q || state.type);
    const parent = searching && !state.scope ? '' : state.parent;
    const offset = append ? state.rows.length : 0;
    state.loading = true;
    renderStatus();
    try {
        const out = await call('GET', `${API}/list?${qs({ parent, q: state.q, type: state.type, offset: offset || '', limit: PAGE, lang: lang() })}`);
        if (seq !== listSeq) return false; // llegó otra búsqueda después: esta ya no vale
        const from = applyList(out, !!append);
        showError('');
        state.loading = false;
        // al buscar sin «solo lo de adentro», la ruta de arriba no cambia: es la del nivel que se está viendo
        if (searching && !state.scope) state.crumbs = state.crumbsKeep || state.crumbs;
        else state.crumbsKeep = state.crumbs;
        renderCrumbs();
        renderTable(append ? from : 0);
        applyFilters();
        renderStatus();
        return true;
    } catch (err) {
        if (seq !== listSeq) return false;
        state.loading = false;
        renderStatus();
        showError(explain(err));
        return false;
    }
}
async function loadSummary() {
    try {
        const out = await call('GET', `${API}/summary`);
        state.can = out.can || {};
        state.summary = out.summary;
        state.limits = out.limits || {};
        renderSummary();
        renderTypes();
        syncButtons();
        return true;
    } catch (err) {
        showError(explain(err));
        return false;
    }
}
function syncButtons() {
    $('dt-rule-new').disabled = !state.can.note;
    $('dt-rule-new').title = state.can.note ? '' : t('admin.fesNoLeaf');
}
async function goTo(key) {
    state.parent = key || '';
    state.q = '';
    state.type = '';
    state.scope = false;
    $('dt-search').value = '';
    $('dt-scope').checked = false;
    renderTypes();
    await loadList();
    $('dt-crumbs').scrollIntoView({ block: 'nearest' });
}
async function afterChange(doneKey) {
    showError('');
    await Promise.all([loadSummary(), loadList(), state.rulesOpen ? loadRules() : Promise.resolve()]);
    if (doneKey) Dashboard.showToast(t(doneKey), 'success');
}

// ---- «Marcar»: las cinco medidas de UN acceso --------------------------------------------------------------------------------------------------
const MARK_OPTIONS = [['inherit', 'admin.devTreeOpt_inherit'], ['1', 'admin.devVal_done'], ['0.5', 'admin.devVal_half'], ['0', 'admin.devVal_missing'], ['na', 'admin.devVal_na']];
const markValue = (id) => { const v = $(id).value; return v === 'inherit' || v === 'na' ? v : Number(v); };
async function openMark(key) {
    showError('');
    let data;
    try { data = await call('GET', `${API}/node?${qs({ key, lang: lang() })}`); } catch (err) { showError(explain(err)); return; }
    const row = data.row;
    const canMark = !!data.can.mark;
    const selects = MEASURE_KEYS.map((m, i) => {
        const own = row.ownMarks[i];
        const cur = String(own);
        const opts = MARK_OPTIONS.map(([v, k]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(t(k))}</option>`);
        if (!MARK_OPTIONS.some(([v]) => v === cur)) opts.push(`<option value="${esc(cur)}" selected>${esc(`${Math.round(Number(cur) * 100)} %`)}</option>`);
        return `<div class="admin-field dt-mark"><label for="dt-m-${m}">${esc(t(MEASURE_LABELS[m]))}</label><select id="dt-m-${m}"${canMark ? '' : ' disabled'}>${opts.join('')}</select>
            <small class="dt-now">${valueHtml(row.values[i].v)} <span>${esc(sourceText(row.values[i]))}</span></small></div>`;
    }).join('');
    const hasOwn = row.ownMarks.some((v) => v !== 'inherit');
    const modal = makeModal(`<h3>${esc(t('admin.devTreeMarkTitle', { name: row.name }))}</h3>
        <p class="dt-dlg-route"><i class="bx ${TYPE_ICONS[row.type]}" aria-hidden="true"></i> ${esc(typeName(row.type))} · ${esc(row.route)}</p>
        <p class="admin-error" id="dt-form-error" role="alert" hidden></p>
        <p class="admin-hint">${esc(t('admin.devTreeMarkHint'))}</p>
        <div class="dev-measures dt-measures" data-help-key="devtree_marks">${selects}</div>
        <p class="admin-hint">${esc(t(canMark ? 'admin.devTreeMarkCounts' : 'admin.fesNoLeaf'))}</p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dt-f-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn btn-secondary" id="dt-f-clear" data-help-key="devtree_clear"${canMark && hasOwn ? '' : ' disabled'}>${esc(t('admin.devTreeClear'))}</button>
            <button type="button" class="btn" id="dt-f-save" data-help-key="devtree_save"${canMark ? '' : ' disabled'}>${esc(t('admin.devTreeSaveMarks'))}</button></div>`);
    const showFormError = (message) => { const el = modal.$('#dt-form-error'); el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };
    modal.$('#dt-f-cancel').addEventListener('click', modal.close);
    modal.$('#dt-f-save').addEventListener('click', async () => {
        if (state.saving) return;
        const body = { key };
        MEASURE_KEYS.forEach((m) => { body[m] = markValue(`dt-m-${m}`); });
        state.saving = true;
        const save = modal.$('#dt-f-save');
        save.disabled = true;
        try {
            await call('PUT', `${API}/marks`, body);
            modal.close();
            await afterChange('admin.devTreeDone_marked');
        } catch (err) { showFormError(explain(err)); save.disabled = false; } finally { state.saving = false; }
    });
    modal.$('#dt-f-clear').addEventListener('click', async () => {
        if (state.saving) return;
        const inner = Object.values(row.inside || {}).reduce((a, b) => a + b, 0);
        const ok = await confirmDialog({ title: t('admin.devTreeClearTitle'), text: t(inner ? 'admin.devTreeClearTextInside' : 'admin.devTreeClearText', { n: fmtNumber(inner) }), yesLabel: t('admin.devTreeClear'), danger: false });
        if (!ok) return;
        state.saving = true;
        try {
            await call('POST', `${API}/marks/clear`, { key });
            modal.close();
            await afterChange('admin.devTreeDone_cleared');
        } catch (err) { showFormError(explain(err)); } finally { state.saving = false; }
    });
    (canMark ? modal.$('#dt-m-web') : modal.$('#dt-f-cancel')).focus();
}

// ---- «Anotar qué hace y reglas»: la nota y las reglas de UN acceso ------------------------------------------------------------------------------------
async function openNote(key) {
    showError('');
    let data;
    try { data = await call('GET', `${API}/node?${qs({ key, lang: lang() })}`); } catch (err) { showError(explain(err)); return; }
    const canNote = !!data.can.note;
    const lim = (k, d) => (state.limits && state.limits[k]) || d;
    const modal = makeModal('<div id="dt-note-body"></div>', true);
    let current = data;
    const body = () => modal.$('#dt-note-body');
    const showFormError = (message) => { const el = modal.$('#dt-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };
    async function act(fn, doneKey) {
        if (state.saving) return;
        state.saving = true;
        try {
            await fn();
            current = await call('GET', `${API}/node?${qs({ key, lang: lang() })}`);
            paint();
            await Promise.all([loadSummary(), loadList(), state.rulesOpen ? loadRules() : Promise.resolve()]);
            if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        } catch (err) { showFormError(explain(err)); } finally { state.saving = false; }
    }
    function paint() {
        const row = current.row;
        const rl = current.rules;
        const ownList = rl.own.length
            ? rl.own.map((r) => `<li class="dt-rule-item"><span class="dt-rule-text">${esc(r.text)}</span><small>${esc(t('admin.devTreeRuleLinks', { n: fmtNumber(r.links) }))}</small>
                <span class="dt-rule-btns"><button type="button" class="btn btn-secondary btn-sm" data-edit="${r.id}"${canNote ? '' : ' disabled'}>${esc(t('admin.devTreeRuleEdit'))}</button>
                <button type="button" class="btn btn-secondary btn-sm" data-unlink="${r.id}"${canNote ? '' : ' disabled'}>${esc(t('admin.devTreeRuleUnlink'))}</button></span></li>`).join('')
            : `<li class="dt-rule-none">${esc(t('admin.devTreeRulesNone'))}</li>`;
        const inhList = rl.inherited.map((r) => `<li class="dt-rule-item dt-rule-inh"><span class="dt-rule-text">${esc(r.text)}</span><small>${esc(t('admin.devTreeRuleFrom', { name: r.fromName }))}</small></li>`).join('');
        const paste = rl.pasteable.length
            ? `<div class="dt-rule-add"><label for="dt-r-paste">${esc(t('admin.devTreeRulePaste'))}</label><div class="dt-rule-row"><select id="dt-r-paste"${canNote ? '' : ' disabled'}>${rl.pasteable.map((r) => `<option value="${r.id}">${esc(clip(r.text, 90))}</option>`).join('')}</select>
                <button type="button" class="btn btn-secondary" id="dt-r-paste-btn"${canNote ? '' : ' disabled'}>${esc(t('admin.devTreeRulePasteBtn'))}</button></div></div>` : '';
        body().innerHTML = `<h3>${esc(t('admin.devTreeNoteTitle', { name: row.name }))}</h3>
            <p class="dt-dlg-route"><i class="bx ${TYPE_ICONS[row.type]}" aria-hidden="true"></i> ${esc(typeName(row.type))} · ${esc(row.route)}</p>
            <p class="admin-error" id="dt-form-error" role="alert" hidden></p>
            <section class="dt-layers" data-help-key="devtree_layers"><h4>${esc(t('admin.devTreeLayersTitle'))}</h4>
                <p><b>${esc(t('admin.devTreeWhatSrc_type'))}:</b> ${esc(t(`admin.devTreeWhat_${row.type}`))}</p>
                <p><b>${esc(t('admin.devTreeWhatSrc_help'))}:</b> ${row.help ? esc(row.help) : `<i>${esc(t('admin.devTreeNoHelp'))}</i>`}</p></section>
            <div class="admin-field"><label for="dt-f-note">${esc(t('admin.devTreeNoteLabel'))}</label>
                <input type="text" id="dt-f-note" maxlength="${lim('WHAT_MAX', 400)}" autocomplete="off" value="${esc(row.note)}"${canNote ? '' : ' disabled'}>
                <small class="admin-hint">${esc(t('admin.devTreeNoteHint'))}</small></div>
            <div class="admin-form-actions dt-inline-actions"><button type="button" class="btn" id="dt-f-note-save" data-help-key="devtree_note_save"${canNote ? '' : ' disabled'}>${esc(t('admin.devTreeNoteSave'))}</button></div>
            <section class="dt-rules-here" data-help-key="devtree_rules_here"><h4>${esc(t('admin.devTreeRulesTitle'))}</h4>
                <ul class="dt-rule-list">${ownList}${inhList}</ul>
                ${rl.global.length ? `<p class="admin-hint">${esc(t('admin.devTreeRuleGlobal', { n: rl.global.length }))}</p>` : ''}
                ${paste}
                <div class="dt-rule-add"><label for="dt-r-new">${esc(t('admin.devTreeRuleNew'))}</label><div class="dt-rule-row"><input type="text" id="dt-r-new" maxlength="${lim('RULE_MAX', 300)}" autocomplete="off" placeholder="${esc(t('admin.devTreeRuleNewHint'))}"${canNote ? '' : ' disabled'}>
                    <button type="button" class="btn" id="dt-r-new-btn"${canNote ? '' : ' disabled'}>${esc(t('admin.devTreeRuleNewBtn'))}</button></div></div>
            </section>
            ${canNote ? '' : `<p class="admin-hint">${esc(t('admin.fesNoLeaf'))}</p>`}
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dt-f-close">${esc(t('admin.devTreeClose'))}</button></div>`;
        modal.$('#dt-f-close').addEventListener('click', modal.close);
        modal.$('#dt-f-note-save').addEventListener('click', () => act(() => call('PUT', `${API}/what`, { key, text: modal.$('#dt-f-note').value }), 'admin.devTreeDone_note'));
        body().querySelectorAll('[data-unlink]').forEach((b) => b.addEventListener('click', () => act(() => call('POST', `${API}/rules/${b.dataset.unlink}/unlink`, { key }), 'admin.devTreeDone_unlinked')));
        body().querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
            const rule = current.rules.own.find((x) => String(x.id) === b.dataset.edit);
            if (rule) { const changed = await openRuleEditor(rule); if (changed) await act(async () => {}, 'admin.devTreeDone_rule'); }
        }));
        const pasteBtn = modal.$('#dt-r-paste-btn');
        if (pasteBtn) pasteBtn.addEventListener('click', () => act(() => call('POST', `${API}/rules/${modal.$('#dt-r-paste').value}/link`, { key }), 'admin.devTreeDone_linked'));
        modal.$('#dt-r-new-btn').addEventListener('click', () => {
            const text = modal.$('#dt-r-new').value;
            if (!text.trim()) { showFormError(t('admin.devTreeErr_RULE_TEXT')); return; }
            act(() => call('POST', `${API}/rules`, { text, key }), 'admin.devTreeDone_rule');
        });
    }
    paint();
    modal.$('#dt-f-note').focus();
}

// ---- una regla: editar su texto -----------------------------------------------------------------------------------------------------------------------
function openRuleEditor(rule) {
    return new Promise((resolve) => {
        const lim = (state.limits && state.limits.RULE_MAX) || 300;
        const modal = makeModal(`<h3>${esc(t(rule ? 'admin.devTreeRuleDlgEdit' : 'admin.devTreeRuleDlgNew'))}</h3>
            <p class="admin-error" id="dt-rule-error" role="alert" hidden></p>
            <div class="admin-field"><label for="dt-rule-text">${esc(t('admin.devTreeRuleTextLabel'))}</label><input type="text" id="dt-rule-text" maxlength="${lim}" autocomplete="off" value="${esc(rule ? rule.text : '')}"><small class="admin-hint">${esc(t('admin.devTreeRuleTextHint'))}</small></div>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dt-rule-cancel">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="dt-rule-save">${esc(t('admin.devTreeRuleSave'))}</button></div>`);
        let finished = false;
        const finish = (value) => { if (finished) return; finished = true; modal.close(); resolve(value); };
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        modal.$('#dt-rule-cancel').addEventListener('click', () => finish(false));
        modal.$('#dt-rule-save').addEventListener('click', async () => {
            const text = modal.$('#dt-rule-text').value;
            const err = modal.$('#dt-rule-error');
            if (!text.trim()) { err.textContent = t('admin.devTreeErr_RULE_TEXT'); err.hidden = false; return; }
            const save = modal.$('#dt-rule-save');
            save.disabled = true;
            try {
                if (rule) await call('PUT', `${API}/rules/${rule.id}`, { text }); else await call('POST', `${API}/rules`, { text });
                finish(true);
            } catch (e) { err.textContent = explain(e); err.hidden = false; save.disabled = false; }
        });
        modal.$('#dt-rule-text').focus();
    });
}

// ---- las reglas de todo el sistema (el panel de arriba) -----------------------------------------------------------------------------------------------
async function loadRules() {
    try {
        const out = await call('GET', `${API}/rules?${qs({ lang: lang() })}`);
        state.rules = out.rules || [];
        state.can = out.can || state.can;
        renderRules();
        return true;
    } catch (err) { showError(explain(err)); return false; }
}
function renderRules() {
    const list = $('dt-rules-list');
    if (!state.rules.length) { list.innerHTML = `<li class="dt-rule-none">${esc(t('admin.devTreeRulesNone'))}</li>`; return; }
    list.innerHTML = state.rules.map((r) => {
        const where = r.links
            ? `${esc(t('admin.devTreeRuleLinks', { n: fmtNumber(r.links) }))}: ${r.preview.map((p) => esc(p.route)).join(' · ')}${r.links > r.preview.length ? '…' : ''}`
            : esc(t('admin.devTreeRuleAll'));
        return `<li class="dt-rule-item${r.active ? '' : ' dt-rule-off'}" data-id="${r.id}">
            <span class="dt-rule-text">${r.active ? '' : `<span class="dev-v dev-v-off"><i class="bx bx-hide" aria-hidden="true"></i>${esc(t('admin.devTreeRuleOff'))}</span> `}${esc(r.text)}</span>
            <small>${where}</small>
            <span class="dt-rule-btns">
                ${r.links ? `<button type="button" class="btn btn-secondary btn-sm" data-view="${r.id}">${esc(t('admin.devTreeRuleView'))}</button>` : ''}
                <button type="button" class="btn btn-secondary btn-sm" data-edit="${r.id}"${state.can.note ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(t('admin.devTreeRuleEdit'))}</button>
                <button type="button" class="btn btn-secondary btn-sm" data-active="${r.id}"${state.can.note ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(t(r.active ? 'admin.devTreeRuleDeact' : 'admin.devTreeRuleReact'))}</button>
            </span></li>`;
    }).join('');
    list.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => openRuleLinks(Number(b.dataset.view))));
    list.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
        const rule = state.rules.find((x) => String(x.id) === b.dataset.edit);
        if (rule && await openRuleEditor(rule)) await afterChange('admin.devTreeDone_rule');
    }));
    list.querySelectorAll('[data-active]').forEach((b) => b.addEventListener('click', async () => {
        const rule = state.rules.find((x) => String(x.id) === b.dataset.active);
        if (!rule) return;
        if (rule.active) {
            const ok = await confirmDialog({ title: t('admin.devTreeRuleDeactTitle'), text: t('admin.devTreeRuleDeactText'), yesLabel: t('admin.devTreeRuleDeact'), danger: true });
            if (!ok) return;
        }
        try { await call('POST', `${API}/rules/${rule.id}/active`, { active: !rule.active }); await afterChange(rule.active ? 'admin.devTreeDone_ruleOff' : 'admin.devTreeDone_ruleOn'); } catch (err) { showError(explain(err)); }
    }));
}
async function openRuleLinks(id) {
    let out;
    try { out = await call('GET', `${API}/rules/${id}/links?${qs({ lang: lang() })}`); } catch (err) { showError(explain(err)); return; }
    const rule = state.rules.find((r) => r.id === id);
    const modal = makeModal(`<h3>${esc(t('admin.devTreeRuleLinksTitle'))}</h3><p class="exp-note">${esc(rule ? rule.text : '')}</p>
        <ul class="dt-links-list">${out.links.map((l) => `<li><button type="button" class="dt-go" data-key="${esc(l.key)}">${esc(l.route)}<i class="bx bx-chevron-right" aria-hidden="true"></i></button></li>`).join('')}</ul>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dt-links-close">${esc(t('admin.devTreeClose'))}</button></div>`, true);
    modal.$('#dt-links-close').addEventListener('click', modal.close);
    modal.overlay.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => { modal.close(); goTo(b.dataset.key); }));
}
function setRulesOpen(open) {
    state.rulesOpen = open;
    $('dt-rules').hidden = !open;
    const btn = $('dt-rules-toggle');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = t(open ? 'admin.devTreeRulesHide' : 'admin.devTreeRulesShow');
    if (open) loadRules();
}

Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('dt-refresh').addEventListener('click', async () => { await Promise.all([loadSummary(), loadList(), state.rulesOpen ? loadRules() : Promise.resolve()]); });
    $('dt-rules-toggle').addEventListener('click', () => setRulesOpen(!state.rulesOpen));
    $('dt-rule-new').addEventListener('click', async () => { if (await openRuleEditor(null)) await afterChange('admin.devTreeDone_rule'); });
    $('dt-more').addEventListener('click', () => loadList(true));
    $('dt-scope').addEventListener('change', (event) => { state.scope = event.target.checked; if (state.q || state.type) loadList(); });
    // la búsqueda por nombre es del servidor (todo el árbol); espera a que termines de escribir
    $('dt-search').addEventListener('input', (event) => {
        window.clearTimeout(searchTimer);
        const text = event.target.value.trim();
        searchTimer = window.setTimeout(() => {
            if (text === state.q) return;
            if (text && !SearchSyntax.ready('contains', text)) { if (state.q) { state.q = ''; loadList(); } return; } // con una sola letra todavía no se busca
            state.q = text;
            loadList();
        }, 350);
    });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', async () => {
        setRulesOpen(state.rulesOpen);
        renderSummary(); renderTypes(); renderCrumbs();
        await loadList();
    });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-accesos-sistema-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        setRulesOpen(false);
        renderCrumbs();
        renderTypes();
        await Promise.all([loadSummary(), loadList()]);
    } catch (err) {
        console.error('System accesses screen failed to initialize:', err);
    }
})();
})();
