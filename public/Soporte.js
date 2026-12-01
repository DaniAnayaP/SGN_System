// ---------------------------------------------------------------------------
// «Soporte» (para todos los usuarios de una empresa con TI contratado): el Nivel 0 y el seguimiento de lo que uno pidió.
//   · Ayuda rápida: una barra arriba; al escribir salen los errores explicados y manuales que arma la empresa (TI › Catálogos › Errores y ayuda); se lee qué pasó y qué se requiere y se dice si «me sirvió» o «no me sirvió, pedir soporte».
//   · Nueva solicitud: el mismo formulario de la lista de casos (SupportRequestForm.js) y quién es la Mesa de ayuda.
//   · Mis solicitudes (Daniel, 2026-12-01: «en forma tabla todos los registros, con filtros»): TODAS las que abrió esta persona en una tabla estándar con filtros (estado, prioridad, categoría, texto y fechas), cifras arriba y descarga a Excel
//     del propio motor de tablas; cada una se abre en su pantalla (chat, recorrido, calificar la atención y reabrir).
// Rutas /api/business/my-support*, /api/business/support-help. Con ?new=1 (y opcionalmente title, error y screen) abre la solicitud nueva ya con eso escrito.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (Dashboard.getLanguage ? Dashboard.getLanguage() : (localStorage.getItem('lang') || 'es'));
const locale = () => (lang() === 'en' ? 'en-US' : 'es-MX');
const fmtDate = (iso) => new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const TABLE_KEY = 'mis-solicitudes-soporte';
const state = { help: [], mine: null, q: '', open: null, noSupport: false, answered: new Set(), f: { show: 'all', pri: '', cat: '', text: '', from: '', to: '' } };
const FORM_CFG = { form: '/api/business/my-support/form', screens: '/api/business/my-support/screens', create: '/api/business/my-support', cases: '/api/business/support-cases' };
const CLOSED = ['done', 'noresp'];
// «Esperan algo de ti»: la atención ya se puede calificar o el caso espera tu conformidad
const needsYou = (c) => !!c.rateCan || c.status === 'confirm';
const isClosed = (c) => CLOSED.includes(c.status);
const cases = () => (state.mine ? state.mine.cases : []);

async function load() {
    const [helpRes, mineRes] = await Promise.all([fetch('/api/business/support-help', { credentials: 'include' }), fetch('/api/business/my-support', { credentials: 'include' })]);
    state.help = helpRes.ok ? ((await helpRes.json()).articles || []) : [];
    if (mineRes.status === 403) { state.noSupport = true; state.mine = null; } else if (mineRes.ok) { state.noSupport = false; state.mine = await mineRes.json(); }
    render();
}
const matches = (a, q) => !q || [a.title, a.errorText, a.what, a.need, a.manualTitle].some((x) => String(x || '').toLowerCase().includes(q));
function manualHtml(a) {
    if (!a.manualUrl) return '';
    const external = /^https?:/i.test(a.manualUrl);
    return `<a class="btn btn-secondary" data-help-key="soporteTi_manual" href="${esc(a.manualUrl)}"${external ? ' target="_blank" rel="noopener"' : ''}><i class="bx bx-book-open" aria-hidden="true"></i> ${esc(a.manualTitle || t('main.soManual'))}</a>`;
}
function articleHtml(a) {
    const isOpen = state.open === a.id;
    const done = state.answered.has(a.id);
    const body = isOpen ? `<div class="so-article-body">${a.what ? `<div><b>${esc(t('main.soWhat'))}</b><p class="sp-pre">${esc(a.what)}</p></div>` : ''}${a.need ? `<div><b>${esc(t('main.soNeed'))}</b><p class="sp-pre">${esc(a.need)}</p></div>` : ''}
        <div class="sc-actions">${manualHtml(a)}${done ? `<span class="sp-muted">${esc(t('main.soThanks'))}</span>` : `<button type="button" class="btn" data-so-helped="${a.id}" data-help-key="soporteTi_meAyudo">${esc(t('main.soHelped'))}</button><button type="button" class="btn btn-secondary" data-so-nohelp="${a.id}" data-help-key="soporteTi_noMeAyudo">${esc(t('main.soNotHelped'))}</button>`}</div></div>` : '';
    return `<div class="so-article${isOpen ? ' open' : ''}"><button type="button" class="so-article-head" data-so-open="${a.id}" data-help-key="soporteTi_articulo" aria-expanded="${isOpen}"><b>${esc(a.title)}</b>${a.errorText ? `<small class="sp-muted">${esc(a.errorText)}</small>` : ''}</button>${body}</div>`;
}
// Lo que sale bajo la barra de ayuda rápida: solo cuando hay algo escrito (así la pantalla queda para la tabla); al final siempre «No me sirvió: pedir soporte» con lo escrito.
function renderResults() {
    const box = $('so-results');
    if (!box) return;
    const q = state.q.trim().toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    const list = state.help.filter((a) => matches(a, q));
    box.innerHTML = `${list.length ? list.map(articleHtml).join('') : `<p class="sp-muted so-none">${esc(t(state.help.length ? 'main.soNoMatch' : 'main.soNoHelp'))}</p>`}
        <button type="button" class="so-ask" data-so-ask data-help-key="soAyudaPedir"><b>${esc(t('main.soAskFromSearch'))}</b><small>${esc(t('main.soAskFromSearchHint'))}</small></button>`;
    box.hidden = false;
}
const priorityOptions = () => [1, 2, 3, 4].map((p) => `<option value="${p}"${state.f.pri === String(p) ? ' selected' : ''}>${esc(t(`main.msPri_${p}`))}</option>`).join('');
const categoryOptions = () => Array.from(new Set(cases().map((c) => c.category).filter(Boolean))).sort((a, b) => a.localeCompare(b)).map((c) => `<option${state.f.cat === c ? ' selected' : ''}>${esc(c)}</option>`).join('');
// La parte de arriba: ayuda rápida + Nueva solicitud, quién es la Mesa de ayuda, las cifras y los filtros. Se arma una vez por lectura (lo que cambia al filtrar es la tabla y el contador).
function topHtml() {
    const desk = state.mine && state.mine.helpDesk && state.mine.helpDesk.length ? `<p class="sp-muted">${esc(t('main.soHelpDesk', { names: state.mine.helpDesk.join(', ') }))}</p>` : '';
    const provider = state.mine && state.mine.provider ? `<p class="sp-muted">${esc(t('main.soProvider'))}</p>` : '';
    const all = cases();
    const chip = (n, key, hot) => `<div class="so-chip${hot ? ' hot' : ''}"><b>${n}</b><span>${esc(t(key))}</span></div>`;
    const pills = [['all', 'main.soFAll'], ['open', 'main.soFOpen'], ['you', 'main.soFYou'], ['done', 'main.soFDone']]
        .map(([id, key]) => `<button type="button" class="so-pill" data-so-show="${id}" aria-pressed="${state.f.show === id}">${esc(t(key))}</button>`).join('');
    return `<section class="so-top" data-help-key="soPantalla">
        <div class="so-head">
            <div class="so-search"><i class="bx bx-search" aria-hidden="true"></i><input type="search" id="so-search" data-help-key="soporteTi_buscarAyuda" value="${esc(state.q)}" placeholder="${esc(t('main.soSearchPlaceholder'))}" aria-label="${esc(t('main.soHelpTitle'))}" autocomplete="off"></div>
            <button type="button" class="btn" id="so-new" data-help-key="spNueva"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.spNew'))}</button>
        </div>
        <div class="so-results" id="so-results" hidden></div>
        ${desk}${provider}
        <div class="so-chips" data-help-key="soCifras">${chip(all.filter((c) => !isClosed(c)).length, 'main.soChipOpen')}${chip(all.filter(needsYou).length, 'main.soChipYou', true)}${chip(all.filter(isClosed).length, 'main.soChipDone')}${chip(all.length, 'main.soChipAll')}</div>
        <div class="so-filters" data-help-key="soFiltros">${pills}
            <select class="so-fld" id="so-f-pri" aria-label="${esc(t('main.colSoPrioridad'))}"><option value="">${esc(t('main.soFAllPri'))}</option>${priorityOptions()}</select>
            <select class="so-fld" id="so-f-cat" aria-label="${esc(t('main.colSoCategoria'))}"><option value="">${esc(t('main.soFAllCat'))}</option>${categoryOptions()}</select>
            <input class="so-fld" type="search" id="so-f-text" value="${esc(state.f.text)}" placeholder="${esc(t('main.soFSearch'))}" aria-label="${esc(t('main.soFSearch'))}">
            <input class="so-fld" type="date" id="so-f-from" value="${esc(state.f.from)}" aria-label="${esc(t('main.soFFrom'))}" title="${esc(t('main.soFFrom'))}">
            <input class="so-fld" type="date" id="so-f-to" value="${esc(state.f.to)}" aria-label="${esc(t('main.soFTo'))}" title="${esc(t('main.soFTo'))}">
            <span class="so-count" id="so-count" aria-live="polite"></span>
        </div>
    </section>`;
}
// ---- la tabla (estándar: lleva sus iconos, columnas y descarga a Excel; aquí se llenan los renglones y se filtran) ----------------------------------------------------------------------------------------
const lastActivityOf = (c) => [c.lastMessageAt, c.closedAt, c.confirmAt, c.assignedAt, c.firstResponseAt, c.createdAt].filter(Boolean).sort().pop() || '';
function cell(col, value) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    return td;
}
function tagCell(col, className, dataKey, text) {
    const td = document.createElement('td');
    td.dataset.col = col;
    const tag = document.createElement('span');
    tag.className = className;
    if (dataKey !== null) tag.dataset.k = dataKey;
    tag.textContent = text;
    td.appendChild(tag);
    return td;
}
function timeCell(col, iso) {
    const td = document.createElement('td');
    td.dataset.col = col;
    if (!iso) { td.textContent = '—'; return td; }
    td.textContent = fmtDate(iso);
    td.title = `UTC ${iso.replace('T', ' ').replace('Z', '')}`;
    return td;
}
const caseUrl = (c) => `OpTISoporteCaso.html?id=${c.id}&from=support`;
function actionsCell(c) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'admin-icon-btn';
    open.setAttribute('data-help-key', 'soporteTi_miCaso');
    open.setAttribute('aria-label', t('main.soOpenCase'));
    open.title = t('main.soOpenCase');
    open.innerHTML = '<i class="bx bx-show" aria-hidden="true"></i>';
    open.addEventListener('click', (event) => { event.stopPropagation(); location.href = caseUrl(open.closest('tr')._case); });
    td.appendChild(open);
    return td;
}
function buildRow(c) {
    const tr = document.createElement('tr');
    tr._case = c;
    tr.dataset.recordId = String(c.id);
    tr.className = 'so-row';
    const status = tagCell('colSoEstado', 'sp-tag sp-status', c.status, t(`main.spStatus_${c.status}`));
    if (c.rateCan) { const extra = document.createElement('span'); extra.className = 'sp-tag per-pending so-rate'; extra.textContent = t('main.soRateNow'); status.firstChild.after(' ', extra); } // la atención ya se puede calificar
    else if (c.reopenCan) { status.title = t('main.soReopenUntil', { when: fmtDate(c.reopenUntil) }); }
    tr.append(
        cell('colSoFolio', c.folio), timeCell('colSoFecha', c.createdAt), cell('colSoResumen', c.summary), cell('colSoPantalla', c.screen), cell('colSoCategoria', c.category),
        tagCell('colSoPrioridad', 'sp-tag sp-pri', String(c.priority), t(`main.msPri_${c.priority}`)),
        tagCell('colSoNivel', 'sp-tag sp-lv', c.level, t(`main.sopLevel_${c.level}`)),
        cell('colSoAtiende', c.assigneeName), status, timeCell('colSoActividad', lastActivityOf(c)),
    );
    tr.appendChild(actionsCell(c));
    return tr;
}
const tbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
function emptyRow(textKey) {
    const tr = document.createElement('tr');
    tr.className = 'so-empty';
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = t(textKey);
    td.appendChild(inner);
    tr.appendChild(td);
    return tr;
}
function fillTable() {
    const body = tbody();
    body.innerHTML = '';
    const list = cases();
    if (!list.length) { body.appendChild(emptyRow('main.soNoCases')); updateCount(0, 0); return; }
    const fragment = document.createDocumentFragment();
    list.forEach((c) => fragment.appendChild(buildRow(c)));
    body.appendChild(fragment);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
    applyFilters();
}
function passes(c) {
    const f = state.f;
    if (f.show === 'open' && isClosed(c)) return false;
    if (f.show === 'done' && !isClosed(c)) return false;
    if (f.show === 'you' && !needsYou(c)) return false;
    if (f.pri && String(c.priority) !== f.pri) return false;
    if (f.cat && c.category !== f.cat) return false;
    if (f.text) {
        const hay = [c.folio, c.summary, c.screen, c.category, c.assigneeName].join(' ').toLowerCase();
        if (!SearchSyntax.matches('contains', f.text.toLowerCase(), hay)) return false;
    }
    const day = String(c.createdAt || '').slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
}
function updateCount(shown, total) {
    const el = $('so-count');
    if (el) el.textContent = t('main.soShowing', { n: shown, total });
}
function applyFilters() {
    const body = tbody();
    let shown = 0;
    body.querySelectorAll('tr.so-row').forEach((tr) => { const ok = passes(tr._case); tr.hidden = !ok; if (ok) shown += 1; });
    const total = cases().length;
    const empty = body.querySelector('tr.so-empty');
    if (total && !shown) { if (!empty) body.appendChild(emptyRow('main.soNoRows')); } else if (empty && total) empty.remove();
    updateCount(shown, total);
}
function render() {
    const wrap = $('so-table-wrap');
    if (state.noSupport) { $('so-root').innerHTML = `<section class="sc-card"><p>${esc(t('main.soNoSupport'))}</p></section>`; if (wrap) wrap.hidden = true; return; }
    if (wrap) wrap.hidden = false;
    $('so-root').innerHTML = topHtml();
    renderResults();
    fillTable();
}
function openForm(prefill) {
    // una sola solicitud a la vez: si el panel ya está abierto no se abre otro encima (SupportRequestForm.open lo dice al instante)
    // al crearse el caso la persona se queda aquí (la tabla ya trae el caso nuevo): la pantalla del caso se abre solo cuando ella toca su renglón
    SupportRequestForm.open(prefill || {}, { ...FORM_CFG, onCreated: async () => { await load(); } });
}
async function useArticle(id, helped) {
    try {
        const res = await fetch(`/api/business/support-help/${id}/use`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ helped, source: 'support' }) });
        return res.ok;
    } catch (err) { return false; }
}
$('so-root').addEventListener('click', async (event) => {
    const op = event.target.closest('[data-so-open]');
    if (op) { const id = Number(op.dataset.soOpen); state.open = state.open === id ? null : id; renderResults(); return; }
    const yes = event.target.closest('[data-so-helped]');
    if (yes) { const id = Number(yes.dataset.soHelped); if (await useArticle(id, true)) { state.answered.add(id); Dashboard.showToast(t('main.soThanks'), 'success'); renderResults(); } return; }
    const no = event.target.closest('[data-so-nohelp]');
    if (no) {
        const id = Number(no.dataset.soNohelp);
        const a = state.help.find((x) => x.id === id);
        await useArticle(id, false);
        openForm({ summary: a ? a.title : '', errorText: a ? a.errorText : '' });
        return;
    }
    if (event.target.closest('[data-so-ask]')) { openForm({ summary: state.q.trim() }); return; }
    const pill = event.target.closest('[data-so-show]');
    if (pill) { state.f.show = pill.dataset.soShow; $('so-root').querySelectorAll('[data-so-show]').forEach((b) => b.setAttribute('aria-pressed', String(b === pill))); applyFilters(); return; }
    if (event.target.closest('#so-new')) openForm({});
});
$('so-root').addEventListener('input', (event) => {
    const id = event.target.id;
    if (id === 'so-search') { state.q = event.target.value; renderResults(); } else if (id === 'so-f-text') { state.f.text = event.target.value.trim(); applyFilters(); }
});
$('so-root').addEventListener('change', (event) => {
    const id = event.target.id;
    if (id === 'so-f-pri') state.f.pri = event.target.value; else if (id === 'so-f-cat') state.f.cat = event.target.value; else if (id === 'so-f-from') state.f.from = event.target.value; else if (id === 'so-f-to') state.f.to = event.target.value; else return;
    applyFilters();
});
// tocar un renglón abre el caso (chat, recorrido, calificar y reabrir)
$('so-table-wrap').addEventListener('click', (event) => {
    const tr = event.target.closest('tr.so-row');
    if (!tr || event.target.closest('button, a, input, select')) return;
    location.href = caseUrl(tr._case);
});
// «Pedir soporte» desde la campana abre la solicitud en su panel sin cambiar de pantalla: al crearse el caso, la tabla de aquí se pone al día
document.addEventListener('sgn:support-created', () => { if (state.mine) load(); });
(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const q = new URLSearchParams(location.search);
        if (q.get('new') === '1' && !state.noSupport) openForm({ summary: q.get('title') || '', errorText: q.get('error') || '', screen: q.get('screen') || '' });
    } catch (err) {
        console.error('Soporte failed to initialize:', err);
    }
})();
})();
