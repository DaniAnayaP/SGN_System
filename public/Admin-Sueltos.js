// ---------------------------------------------------------------------------
// Configuración SaaS › Desarrollo Web › «Sueltos» (Daniel, 2026-12-22; Registro del sistema PIEZA 4, marco 6 de la maqueta): lo que quedó suelto o a medias en el sistema, detectado AUTOMÁTICAMENTE por el servidor y SOLO PARA MIRAR
// (aquí no se guarda nada). Son 11 reglas y cada una se calcula aparte (GET /api/admin/dev-loose → endDevMapAdmin.js / endDevMapDb.js): si una no se puede leer en este servidor dice «No disponible aquí» y las demás siguen.
// Cada hallazgo dice qué es, dónde está, por qué importa y qué hacer. Arriba, el resumen (Sueltos reales · Aprobados a propósito · No disponibles · Reglas en orden) y un filtro por regla.
// «Actualizar» (POST /api/admin/dev-loose/refresh) pide el cálculo de nuevo; sin la hoja «Ver y actualizar el cálculo» (saas-dev-loose › tabla::a0) el botón se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual.
// El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/dev-loose';
const TABLE_KEY = 'sueltos';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['rule', 'what', 'where', 'why', 'todo', 'state'];
const STATUS_ICONS = { loose: 'bx-unlink', approved: 'bx-check-double', info: 'bx-info-circle', unavailable: 'bx-hide', ok: 'bx-check-circle' };
const STATUS_CLASS = { loose: 'mp-bad', approved: 'mp-ok', info: 'mp-na', unavailable: 'mp-warn', ok: 'mp-ok' };
const isInfo = (r) => r.status === 'info'; // «Informativas»: no cuentan como sueltos y salen plegadas
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const state = { rules: [], summary: null, can: {}, limits: {}, computedAt: '', ageSeconds: 0, fetchedAt: 0, busy: false, filter: '', infoOpen: false };

async function call(method, path) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : '{}' });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function showError(text) { const box = $('ls-error'); box.textContent = text || ''; box.hidden = !text; }

// ---- la hora del último cálculo ---------------------------------------------------------------------------------------------------------------------
function agoText() {
    const s = Math.max(0, (state.ageSeconds || 0) + Math.round((Date.now() - state.fetchedAt) / 1000));
    if (s < 5) return t('admin.devAgoNow');
    if (s < 60) return t('admin.devAgoSeconds', { n: s });
    if (s < 3600) return t('admin.devAgoMinutes', { n: Math.floor(s / 60) });
    return t('admin.devAgoHours', { n: Math.floor(s / 3600) });
}
function renderCalc() {
    $('ls-calc').textContent = state.computedAt ? t('admin.devLastCalc', { when: agoText() }) : '—';
    const btn = $('ls-refresh');
    const locked = !state.can.refresh;
    btn.disabled = locked || state.busy;
    const label = locked ? `${t('admin.devRefresh')} · ${t('admin.devRefreshLocked')}` : t('admin.devRefresh');
    btn.title = label;
    btn.setAttribute('aria-label', label);
}

// ---- el resumen y el filtro por regla ---------------------------------------------------------------------------------------------------------------
const nf = (n) => Number(n || 0).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX');
function renderCards() {
    const s = state.summary || {};
    $('ls-card-loose').textContent = state.summary ? nf(s.loose) : '—';
    $('ls-card-approved').textContent = state.summary ? nf(s.approved) : '—';
    $('ls-card-info').textContent = state.summary ? nf(s.info) : '—';
    $('ls-card-unavailable').textContent = state.summary ? nf(s.unavailable) : '—';
    $('ls-info-note').hidden = !(state.summary && s.info > 0);
}
function chipOf(r) {
    const count = r.status === 'unavailable' ? '—' : nf(r.total);
    return `<button type="button" class="dt-chip" data-rule="${esc(r.id)}" aria-pressed="${state.filter === r.id}" title="${esc(t(`admin.looseStatus_${r.status}`))}"><i class="bx ${STATUS_ICONS[r.status]}" aria-hidden="true"></i>${esc(t(`admin.looseRule_${r.id}`))} <b>${esc(count)}</b></button>`;
}
function renderTypes() {
    const box = $('ls-types');
    const all = `<button type="button" class="dt-chip" data-rule="" aria-pressed="${state.filter === ''}"><i class="bx bx-list-ul" aria-hidden="true"></i>${esc(t('admin.looseFilterAll'))}</button>`;
    const infos = state.rules.filter(isInfo);
    const infoTotal = infos.reduce((a, r) => a + r.total, 0);
    // las informativas van plegadas: un solo botón las abre (con el total de lo que hay adentro) y recién ahí salen sus reglas
    const toggle = infos.length ? `<button type="button" class="dt-chip" id="ls-info-toggle" aria-expanded="${state.infoOpen}" title="${esc(t('admin.looseInfoNote'))}"><i class="bx bx-info-circle" aria-hidden="true"></i>${esc(t('admin.looseCardInfo'))} <b>${esc(nf(infoTotal))}</b><i class="bx ${state.infoOpen ? 'bx-chevron-up' : 'bx-chevron-down'}" aria-hidden="true"></i></button>` : '';
    box.innerHTML = all + state.rules.filter((r) => !isInfo(r)).map(chipOf).join('') + toggle + (state.infoOpen ? infos.map(chipOf).join('') : '');
    box.querySelectorAll('.dt-chip[data-rule]').forEach((btn) => btn.addEventListener('click', () => { state.filter = btn.dataset.rule; renderTypes(); renderTable(); }));
    $('ls-info-toggle')?.addEventListener('click', () => {
        state.infoOpen = !state.infoOpen;
        if (!state.infoOpen && state.rules.some((r) => isInfo(r) && r.id === state.filter)) state.filter = '';
        renderTypes(); renderTable();
    });
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
function cell(col, html, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.innerHTML = html;
    if (extraClass) td.className = extraClass;
    return td;
}
function systemCells() {
    const d = state.computedAt ? new Date(state.computedAt) : null;
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const values = { colSysEmpresa: 'SGN', colSysArea: t('menu.saasConfig'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasDevLoose'), colSysCentroCostos: '' };
    if (d && !Number.isNaN(d.getTime())) {
        const start = new Date(d.getFullYear(), 0, 1);
        const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
        Object.assign(values, {
            colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
            colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
        });
    }
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, esc(values[key] || '—'), 'col-system'));
}
// Qué es cada hallazgo, con su aviso aparte (lo que falta en cada caso) en una línea chica
function itemText(rule, it) {
    const note = it.note ? `<small class="ls-note">${esc(t(`admin.looseNote_${it.note}`))}</small>` : '';
    let name = it.name || '';
    if (rule.id === 'appTile') name = it.labelKey ? t(it.labelKey) : it.name;
    else if (rule.id === 'svcActivity' || rule.id === 'svcCalendar') name = t(`admin.mapSvc_${it.svc}`);
    return `<span class="ls-name">${esc(name || '—')}</span>${note}`;
}
function itemWhere(rule, it) {
    if (rule.id === 'svcActivity' || rule.id === 'svcCalendar') return esc(it.svc);
    if (rule.id === 'guards') return 'scripts/route-guards-approved.json';
    if (rule.id === 'relHang') return esc(it.related || it.where || '');
    return esc(it.where || '');
}
function rowFor(rule, it, i) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = `${rule.id}:${i}`;
    const stHtml = `<span class="mp-st ${STATUS_CLASS[rule.status]}"><i class="bx ${STATUS_ICONS[rule.status]}" aria-hidden="true"></i><span>${esc(t(`admin.looseStatus_${rule.status}`))}</span></span>`;
    // en las rutas aprobadas, lo que importa es el motivo propio de cada una
    const why = rule.id === 'guards' && it && it.where ? esc(it.where) : esc(t(`admin.looseWhy_${rule.id}`));
    const what = it ? itemText(rule, it) : `<span class="ls-name">${esc(t('admin.looseUnavailableWhat'))}</span>`;
    tr.append(...systemCells(),
        cell('rule', `<strong>${esc(t(`admin.looseRule_${rule.id}`))}</strong><small class="ls-note">${esc(t(`admin.looseWhat_${rule.id}`))}</small>`),
        cell('what', what), cell('where', it ? itemWhere(rule, it) : '—'), cell('why', why), cell('todo', esc(t(`admin.looseTodo_${rule.id}`))), cell('state', stHtml));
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
    inner.textContent = t('admin.looseEmpty');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const shown = state.rules.filter((r) => (state.filter ? r.id === state.filter : (!isInfo(r) || state.infoOpen)));
    const fragment = document.createDocumentFragment();
    let total = 0;
    shown.forEach((rule) => {
        if (rule.status === 'unavailable') { fragment.appendChild(rowFor(rule, null, 0)); total += 1; return; }
        rule.items.forEach((it, i) => { fragment.appendChild(rowFor(rule, it, i)); total += 1; });
    });
    if (!total) ensureEmptyState(tbody); else tbody.appendChild(fragment);
    $('ls-status').textContent = state.rules.length ? t('admin.looseRuleCount', { n: nf(total), of: nf(shown.reduce((a, r) => a + (r.status === 'unavailable' ? 0 : r.total), 0)) }) : '';
    const more = shown.filter((r) => r.more > 0).map((r) => `<p><i class="bx bx-info-circle" aria-hidden="true"></i> <b>${esc(t(`admin.looseRule_${r.id}`))}</b>: ${esc(t('admin.looseMore', { n: nf(r.more), max: nf((state.limits && state.limits.ITEMS_MAX) || 100) }))}</p>`);
    $('ls-more').innerHTML = more.join('');
    $('ls-more').hidden = !more.length;
    applyFilters();
    window.dispatchEvent(new Event('resize'));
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

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.rules = out.rules || [];
    state.summary = out.summary || null;
    state.can = out.can || {};
    state.limits = (out.limits && out.limits.ITEMS_MAX) ? out.limits : state.limits;
    state.computedAt = out.computedAt || '';
    state.ageSeconds = out.ageSeconds || 0;
    state.fetchedAt = Date.now();
    if (state.filter && !state.rules.some((r) => r.id === state.filter)) state.filter = '';
    showError('');
    renderCalc(); renderCards(); renderTypes(); renderTable();
}
async function load() {
    try { apply(await call('GET', `${API}?lang=${lang()}`)); } catch (err) { showError(err.status === 403 ? t('admin.devNoView') : t('admin.devCalcError')); renderCalc(); }
}
async function refresh() {
    if (state.busy || !state.can.refresh) return;
    state.busy = true;
    renderCalc();
    $('ls-calc').textContent = t('admin.devRefreshing');
    try {
        const out = await call('POST', `${API}/refresh?lang=${lang()}`);
        apply(out);
        $('ls-status').textContent = out.recalculated ? t('admin.devRefreshed') : t('admin.devRefreshSoon');
    } catch (err) {
        showError(err.status === 403 && err.body && err.body.code === 'FORBIDDEN' ? t('admin.devRefreshLocked') : (err.status === 429 ? (err.body.message || t('admin.devCalcError')) : t('admin.devCalcError')));
    } finally {
        state.busy = false;
        renderCalc();
    }
}

function wire() {
    $('ls-refresh').addEventListener('click', refresh);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    setInterval(() => { if (state.computedAt) renderCalc(); }, 20000);
    // los nombres de los accesos vienen traducidos del servidor: al cambiar de idioma se piden de nuevo (del caché, sin recalcular)
    document.addEventListener('dashboard:language-changed', () => { load(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-sueltos-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderCards();
        renderTypes();
        await load();
    } catch (err) {
        console.error('Loose ends screen failed to initialize:', err);
    }
})();
})();
