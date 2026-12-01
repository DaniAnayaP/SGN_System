// ---------------------------------------------------------------------------
// «Mis Notificaciones» (Daniel, 2026-12-01: «una pantalla completa donde se puedan ver todos los registros… mismo caso con Alertas, solicitudes y autorizaciones»): la campana en pantalla completa.
//   · Pestañas (solo las que la persona tiene en el árbol › Notificaciones): Avisos y Alertas (Solicitudes y Autorizar vienen en la siguiente parte).
//   · Cada pestaña es una tabla estándar con TODO lo de los últimos 12 meses (pendiente o ya visto), filtros (estado, tipo, texto y fechas), cifras arriba y descarga a Excel del propio motor de tablas.
//   · Tocar un renglón abre el detalle en un panel lateral (el mismo aviso de la campana, con «por qué te llegó»); en Avisos, ahí mismo se marca «Ya lo revisé» (con el aviso visto completo) y se puede «Volver a pendiente».
//   · Sin hoja nueva en el árbol: quien ve la pestaña en la campana ve su historial aquí. Los avisos son de UNA persona; las alertas solo se leen (se marcan vistas solas al verlas en la campana).
// Rutas: GET /api/business/notifications/avisos/history y /alertas/history, POST /avisos/review. Se abre con #avisos o #alertas.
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
const TABLE_KEY = 'mis-notificaciones';
const TABS = ['avisos', 'alertas'];
const squash = (text) => String(text || '').replace(/\s+/g, ' ').trim();
const state = { tab: 'avisos', allowed: [], data: { avisos: null, alertas: null }, failed: {}, f: { show: 'all', type: '', text: '', from: '', to: '' }, drawer: null };

// ---- datos: cada renglón = { item, denied, title, summary, text, createdAt, seenAt, id } ---------------------------------------------------------------------------------------------------------------------
function describe(item, denied) {
    const row = denied ? Dashboard.renderAlertRow(item) : Dashboard.renderTreeNoticeRow(item);
    const desc = row.querySelector('.notifications-item-desc');
    const first = row.children[0] ? squash(row.children[0].textContent) : '';
    const title = denied ? t('main.mnTypeDenied') : first;
    const summary = desc ? squash(desc.textContent) : squash(row.textContent).replace(first, '').trim();
    return { item, denied, title, summary, text: squash(`${title} ${row.textContent}`).toLowerCase(), createdAt: denied ? item.created_at : item.createdAt, seenAt: item.seen_at || null, id: item.id };
}
const byNewest = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || Number(b.id || 0) - Number(a.id || 0);
async function loadTab(tab) {
    const url = `/api/business/notifications/${tab}/history`;
    try {
        const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error(`history ${res.status}`);
        const body = await res.json();
        const list = tab === 'avisos'
            ? (body.notices || []).map((n) => describe(n, false))
            : (body.alerts || []).map((a) => describe(a, a.kind === undefined && a.field_key !== undefined));
        state.data[tab] = list.sort(byNewest);
        state.failed[tab] = false;
    } catch (err) {
        console.error('Mis Notificaciones: no se pudo leer', tab, err);
        state.data[tab] = [];
        state.failed[tab] = true;
    }
}
const entries = () => state.data[state.tab] || [];
const isPending = (e) => !e.seenAt;
const pendingKey = () => (state.tab === 'avisos' ? 'main.mnPending' : 'main.mnNew');
const doneKey = () => (state.tab === 'avisos' ? 'main.mnReviewed' : 'main.mnSeen');
const allKey = () => (state.tab === 'avisos' ? 'main.mnAll' : 'main.mnAllF');
// la etiqueta de UN renglón va en singular (Pendiente / Revisado; Nueva / Vista)
const tagText = (pending) => t(state.tab === 'avisos' ? (pending ? 'main.noticeHistPendingTag' : 'main.noticeHistReviewedTag') : (pending ? 'main.mnTagNew' : 'main.mnTagSeen'));

// ---- la parte de arriba: pestañas, cifras y filtros ---------------------------------------------------------------------------------------------------------------------------------------------------
function topHtml() {
    const all = entries();
    const tabs = state.allowed.map((tab) => {
        const n = (state.data[tab] || []).filter(isPending).length;
        return `<button type="button" class="mn-tab" role="tab" data-mn-tab="${tab}" aria-selected="${tab === state.tab}" data-help-key="mnTab">${esc(t(`main.notificationsTab_${tab}`))}${n ? `<span class="mn-tab-n">${n}</span>` : ''}</button>`;
    }).join('');
    const chip = (n, key, hot) => `<div class="so-chip${hot ? ' hot' : ''}"><b>${n}</b><span>${esc(t(key))}</span></div>`;
    const pills = [['all', allKey()], ['pen', pendingKey()], ['rev', doneKey()]]
        .map(([id, key]) => `<button type="button" class="so-pill" data-mn-show="${id}" aria-pressed="${state.f.show === id}">${esc(t(key))}</button>`).join('');
    const types = Array.from(new Set(all.map((e) => e.title).filter(Boolean))).sort((a, b) => a.localeCompare(b))
        .map((title) => `<option${state.f.type === title ? ' selected' : ''}>${esc(title)}</option>`).join('');
    return `<section class="so-top mn-top" data-help-key="mnPantalla">
        <div class="mn-tabs" role="tablist" data-help-key="mnTabs">${tabs}</div>
        <p class="admin-hint mn-hint">${esc(t(`main.mnHint_${state.tab}`))}</p>
        <div class="so-chips" data-help-key="mnCifras">${chip(all.filter(isPending).length, pendingKey(), true)}${chip(all.filter((e) => !isPending(e)).length, doneKey())}${chip(all.length, 'main.mnTotal')}</div>
        <div class="so-filters" data-help-key="mnFiltros">${pills}
            <select class="so-fld" id="mn-f-type" aria-label="${esc(t('main.colMnTipo'))}"><option value="">${esc(t('main.mnAllTypes'))}</option>${types}</select>
            <input class="so-fld" type="search" id="mn-f-text" value="${esc(state.f.text)}" placeholder="${esc(t('main.mnSearch'))}" aria-label="${esc(t('main.mnSearch'))}">
            <input class="so-fld" type="date" id="mn-f-from" value="${esc(state.f.from)}" aria-label="${esc(t('main.mnFrom'))}" title="${esc(t('main.mnFrom'))}">
            <input class="so-fld" type="date" id="mn-f-to" value="${esc(state.f.to)}" aria-label="${esc(t('main.mnTo'))}" title="${esc(t('main.mnTo'))}">
            <span class="so-count" id="mn-count" aria-live="polite"></span>
        </div>
    </section>`;
}

// ---- la tabla (estándar: lleva sus iconos, columnas y descarga a Excel; aquí se llenan los renglones y se filtran) ------------------------------------------------------------------------------------------------
function cell(col, text, title) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = text === null || text === undefined || text === '' ? '—' : String(text);
    if (title) td.title = title;
    return td;
}
function iconBtn(helpKey, labelKey, icon, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'admin-icon-btn';
    b.setAttribute('data-help-key', helpKey);
    b.setAttribute('aria-label', t(labelKey));
    b.title = t(labelKey);
    b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    b.addEventListener('click', (event) => { event.stopPropagation(); onClick(); });
    return b;
}
function buildRow(e) {
    const tr = document.createElement('tr');
    tr._entry = e;
    tr.dataset.recordId = `${e.denied ? 'd' : 'n'}${e.id}`;
    tr.className = `so-row mn-row${isPending(e) ? ' mn-pending' : ''}`;
    tr.appendChild(cell('colMnFecha', Dashboard.formatNotificationDate(e.createdAt), Dashboard.timeStampTitle(e.createdAt)));
    tr.appendChild(cell('colMnTipo', e.title));
    const sum = cell('colMnResumen', e.summary, e.summary);
    sum.classList.add('mn-sum');
    tr.appendChild(sum);
    const st = document.createElement('td');
    st.dataset.col = 'colMnEstado';
    const tag = document.createElement('span');
    tag.className = `nh-tag ${isPending(e) ? 'is-pending' : 'is-reviewed'}`;
    tag.textContent = tagText(isPending(e));
    st.appendChild(tag);
    tr.appendChild(st);
    tr.appendChild(cell('colMnRevisado', e.seenAt ? Dashboard.formatNotificationDate(e.seenAt) : '', e.seenAt ? Dashboard.timeStampTitle(e.seenAt) : ''));
    const actions = document.createElement('td');
    actions.dataset.col = 'actions';
    actions.className = 'admin-table-actions';
    actions.appendChild(iconBtn('mnVer', 'main.mnOpen', 'bx-show', () => openDetail(e)));
    // «Volver a pendiente» directo en la tabla (revisar, no: para revisar hay que abrir el aviso y verlo completo)
    if (state.tab === 'avisos' && !isPending(e)) actions.appendChild(iconBtn('noticeHistUndo', 'main.noticeHistUndo', 'bx-undo', () => setReviewed(e, true)));
    tr.appendChild(actions);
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
    const list = entries();
    if (!list.length) { body.appendChild(emptyRow(state.failed[state.tab] ? 'main.mnLoadError' : `main.mnEmpty_${state.tab}`)); updateCount(0, 0); return; }
    const fragment = document.createDocumentFragment();
    list.forEach((e) => fragment.appendChild(buildRow(e)));
    body.appendChild(fragment);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
    applyFilters();
}
function passes(e) {
    const f = state.f;
    if (f.show === 'pen' && !isPending(e)) return false;
    if (f.show === 'rev' && isPending(e)) return false;
    if (f.type && e.title !== f.type) return false;
    if (f.text && !SearchSyntax.matches('contains', f.text.toLowerCase(), e.text)) return false;
    const day = String(e.createdAt || '').slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
}
function updateCount(shown, total) {
    const el = $('mn-count');
    if (el) el.textContent = t('main.mnShowing', { n: shown, total });
}
function applyFilters() {
    const body = tbody();
    let shown = 0;
    body.querySelectorAll('tr.mn-row').forEach((tr) => { const ok = passes(tr._entry); tr.hidden = !ok; if (ok) shown += 1; });
    const total = entries().length;
    const empty = body.querySelector('tr.so-empty');
    if (total && !shown) { if (!empty) body.appendChild(emptyRow('main.mnNoRows')); } else if (empty && total) empty.remove();
    updateCount(shown, total);
}
function render() {
    $('mn-root').innerHTML = topHtml();
    fillTable();
}

// ---- «Ya lo revisé» / «Volver a pendiente» ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
async function setReviewed(e, undo) {
    try { await Dashboard.reviewNoticeIds([e.id], undo); } catch { Dashboard.showToast(t('main.noticeReviewError'), 'error'); return; }
    e.seenAt = undo ? null : new Date().toISOString().slice(0, 19).replace('T', ' ');
    e.item.seen_at = e.seenAt;
    closeDetail();
    render();
    if (Dashboard.loadNotifications) Dashboard.loadNotifications(); // la campana y su globito se ponen al día
}

// ---- el detalle en un panel lateral (una sola a la vez; Esc, × o tocar afuera lo cierran) ---------------------------------------------------------------------------------------------------------------
function closeDetail() {
    if (!state.drawer) return;
    state.drawer.veil.remove();
    state.drawer.panel.remove();
    document.removeEventListener('keydown', state.drawer.onKey, true);
    state.drawer = null;
}
function openDetail(e) {
    closeDetail();
    const veil = document.createElement('div');
    veil.className = 'sp-veil';
    const panel = document.createElement('aside');
    panel.className = 'sp-drawer mn-drawer';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', e.title);
    panel.dataset.helpKey = 'mnDetalle';
    const head = document.createElement('div');
    head.className = 'sp-drawer-head';
    head.innerHTML = '<div><h3></h3><small></small></div><button type="button" class="sp-x mn-x">×</button>';
    head.querySelector('h3').textContent = e.title;
    head.querySelector('small').textContent = `${t(state.tab === 'avisos' ? 'main.mnKindAviso' : 'main.mnKindAlerta')} · ${Dashboard.formatNotificationDate(e.createdAt)}`;
    head.querySelector('small').title = Dashboard.timeStampTitle(e.createdAt);
    head.querySelector('.mn-x').setAttribute('aria-label', t('main.noticeHistClose'));
    head.querySelector('.mn-x').addEventListener('click', closeDetail);
    const body = document.createElement('div');
    body.className = 'sp-drawer-body mn-drawer-body';
    const pending = isPending(e);
    let node;
    if (e.denied) {
        node = Dashboard.renderAlertRow(e.item);
    } else {
        // el mismo aviso de la campana; en Avisos pendientes lleva el ✓ «Ya lo revisé» (solo con el aviso visto completo)
        const onReview = state.tab === 'avisos' && pending ? () => setReviewed(e, false) : null;
        node = Dashboard.buildNoticeCard(Dashboard.renderTreeNoticeRow(e.item), e.item, { pending, onReview });
        const chev = node.querySelector('.notice-chev');
        if (chev) chev.click(); // en la pantalla completa el aviso sale abierto
    }
    body.appendChild(node);
    const foot = document.createElement('div');
    foot.className = 'sp-drawer-foot mn-drawer-foot';
    const state1 = document.createElement('span');
    state1.className = 'nh-tag ' + (pending ? 'is-pending' : 'is-reviewed');
    state1.textContent = tagText(pending);
    foot.appendChild(state1);
    if (e.seenAt) {
        const when = document.createElement('small');
        when.className = 'sp-muted';
        when.textContent = t(state.tab === 'avisos' ? 'main.noticeHistReviewedOn' : 'main.mnSeenOn', { date: Dashboard.formatNotificationDate(e.seenAt) });
        when.title = Dashboard.timeStampTitle(e.seenAt);
        foot.appendChild(when);
    }
    if (state.tab === 'avisos' && !pending) {
        const undo = document.createElement('button');
        undo.type = 'button';
        undo.className = 'btn btn-secondary';
        undo.dataset.helpKey = 'noticeHistUndo';
        undo.textContent = t('main.noticeHistUndo');
        undo.addEventListener('click', () => setReviewed(e, true));
        foot.appendChild(undo);
    }
    if (state.tab === 'avisos' && pending) {
        const hint = document.createElement('small');
        hint.className = 'sp-muted';
        hint.textContent = t('main.mnReviewHint');
        foot.appendChild(hint);
    }
    panel.append(head, body, foot);
    const onKey = (event) => { if (event.key === 'Escape') closeDetail(); };
    document.addEventListener('keydown', onKey, true);
    veil.addEventListener('mousedown', closeDetail);
    document.body.append(veil, panel);
    state.drawer = { veil, panel, onKey };
    const x = head.querySelector('.mn-x');
    if (x) x.focus();
}

// ---- eventos --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
function switchTab(tab) {
    if (!state.allowed.includes(tab) || tab === state.tab) return;
    closeDetail();
    state.tab = tab;
    state.f = { show: 'all', type: '', text: '', from: '', to: '' };
    if (location.hash !== `#${tab}`) history.replaceState(null, '', `#${tab}`);
    render();
}
$('mn-root').addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-mn-tab]');
    if (tabBtn) { switchTab(tabBtn.dataset.mnTab); return; }
    const pill = event.target.closest('[data-mn-show]');
    if (pill) { state.f.show = pill.dataset.mnShow; $('mn-root').querySelectorAll('[data-mn-show]').forEach((b) => b.setAttribute('aria-pressed', String(b === pill))); applyFilters(); }
});
$('mn-root').addEventListener('input', (event) => {
    if (event.target.id === 'mn-f-text') { state.f.text = event.target.value.trim(); applyFilters(); }
});
$('mn-root').addEventListener('change', (event) => {
    const id = event.target.id;
    if (id === 'mn-f-type') state.f.type = event.target.value; else if (id === 'mn-f-from') state.f.from = event.target.value; else if (id === 'mn-f-to') state.f.to = event.target.value; else return;
    applyFilters();
});
// tocar un renglón abre su detalle
$('mn-table-wrap').addEventListener('click', (event) => {
    const tr = event.target.closest('tr.mn-row');
    if (!tr || event.target.closest('button, a, input, select')) return;
    openDetail(tr._entry);
});
window.addEventListener('hashchange', () => switchTab(location.hash.replace('#', '')));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        state.allowed = TABS.filter((tab) => Dashboard.hasNotificationTabPermission(tab));
        if (!state.allowed.length) { $('mn-root').innerHTML = `<section class="sc-card"><p>${esc(t('main.mnNoAccess'))}</p></section>`; $('mn-table-wrap').hidden = true; return; }
        const wanted = location.hash.replace('#', '');
        state.tab = state.allowed.includes(wanted) ? wanted : state.allowed[0];
        await Promise.all(state.allowed.map(loadTab));
        render();
    } catch (err) {
        console.error('Mis Notificaciones failed to initialize:', err);
    }
})();
})();
