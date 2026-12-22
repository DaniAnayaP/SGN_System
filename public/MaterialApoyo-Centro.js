// ---------------------------------------------------------------------------
// Material de apoyo › «Centro de explicaciones» (Daniel, 2026-12-02: «explícame todo lo que tengo activo, por acceso, por actividad, por pantalla»; MAQUETA 2 del 2026-12-10, punto D: «estados Vigente / Desactualizada / Sin armar y
// “Armar lo pendiente”»; construido 2026-12-23). Es el lugar donde todo se junta; no explica nada por sí mismo, lleva a las hojas que ya explican:
//   · «Recorrer todo lo que tengo»: las pantallas activas del área elegida, una tras otra (el mismo recorrido de Por Acceso y Por Pantalla), y al terminar regresa aquí con el aviso verde.
//   · Las hojas hermanas con un número cada una: Por Acceso, Por Actividad, Por Pantalla, Nuestros Procesos y Flujo de Sistema. Las que la persona no tiene salen con candado.
//   · «Presentaciones y videos»: lo que se puede explicar en esta área (análisis, pantallas de Registros y Catálogos y sus secciones) con su estado: Vigente, Desactualizada, Sin armar, En proceso o Sin acceso, y de cada modo
//     («Cómo funciona», «Cómo se opera»). El estado lo calcula el servidor con los MISMOS documentos de «Explicar» (GET /api/business/explain-center); aquí no se guarda nada.
//   · «Armar lo pendiente» arma, con las rutas de siempre (cada una pide su propia hoja), solo lo que no necesita fotos ni voz: volver a armar una presentación vencida, armar una sección con lo ya armado y armar «Cómo funciona» de un
//     análisis (costos ocultos y nombres de ejemplo, solo para quien lo pide). Lo que pide fotos o voz se abre en su pantalla. Pide confirmar y arma hasta 5 de una vez.
// Lo propio de cada área: solo salen las cosas que esa área del menú tiene (como Por Pantalla y Por Acceso). Lo que la persona no tiene sale con candado y se puede pedir.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/business/explain-center';
const SELF = 'MaterialApoyo-Centro.html';
const M = window.MaterialMarco;
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const esc = M.esc;
const isEn = () => localStorage.getItem('lang') === 'en';
const lang = () => (isEn() ? 'en' : 'es');
const ANALYSIS_HREF = /^CmAnalisis\.html\?id=(\d+)$/;
const SISTERS = [
    { id: 'cat-material-apoyo-por-acceso', icon: 'bx-key', nameKey: 'menu.catMaterialApoyoPorAcceso', line: 'access' },
    { id: 'cat-material-apoyo-por-actividad', icon: 'bx-list-check', nameKey: 'menu.catMaterialApoyoPorActividad', line: 'activities' },
    { id: 'cat-material-apoyo-por-pantalla', icon: 'bx-window-open', nameKey: 'menu.catMaterialApoyoPorPantalla', line: 'screens' },
    { id: 'cat-material-apoyo-procesos', icon: 'bx-sitemap', nameKey: 'menu.catMaterialApoyoProcesos', line: 'processes' },
    { id: 'cat-material-apoyo-flujo', icon: 'bx-git-branch', nameKey: 'menu.catMaterialApoyoFlujo', line: 'flow' },
];
const STATE_UI = {
    current: { cls: 'ok', icon: 'bx-check-circle', text: 'main.ceStateCurrent' },
    stale: { cls: 'warn', icon: 'bx-error', text: 'main.ceStateStale' },
    missing: { cls: '', icon: 'bx-circle', text: 'main.ceStateMissing' },
    building: { cls: 'req', icon: 'bx-loader-alt', text: 'main.ceStateBuilding' },
    locked: { cls: '', icon: 'bx-lock-alt', text: 'main.ceStateLocked' },
};
const STATE_ORDER = { stale: 0, missing: 1, building: 2, current: 3, locked: 4 };
const FILTERS = ['all', 'current', 'stale', 'missing', 'building', 'locked'];
const GROUPS = ['analysis', 'screen', 'section'];
const SEARCH_FROM = 8; // con pocas cosas no hace falta buscar
const state = { tree: null, data: null, error: '', loading: true, filter: 'all', q: '', busy: false, progress: null, result: null, banner: '', acts: 0, procs: 0, askAbout: null };

async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    if (!res.ok) {
        const out = await res.json().catch(() => ({}));
        const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err;
    }
    return res;
}
const callJson = async (method, path, body) => (await call(method, path, body)).json();
function explain(err) {
    const code = err && err.body && err.body.code;
    if (err && (err.status === 429 || code === 'EXPLAIN_RATE')) return t('main.ceErr_RATE');
    if (err && err.status === 403) return t('main.ceErr_FORBIDDEN');
    const key = `main.ceErr_${code}`;
    const text = t(key);
    return text === key ? t('main.ceErr_default') : text;
}
const stopsRun = (err) => !!err && (err.status === 429 || (err.body && (err.body.code === 'EXPLAIN_RATE' || err.body.code === 'EXPLAIN_BUSY')));

// ---- el árbol del área elegida -------------------------------------------------------------------------------------------------------------------------------------------------
// id del menú → { id, href, label, icon, allowed, catLabel }: todas las entradas del área (con o sin acceso), sin esta misma hoja
function loadTree() {
    const byId = new Map();
    const byGrant = new Map(); // los registros de «Registros Información» son una entrada del menú cada uno (id propio) y cuelgan de la pantalla `grantAs`
    const list = [];
    (Dashboard.getAreaAccessTree() || []).forEach((cat) => {
        // el nombre libre (un registro o análisis propio, un reporte guardado) viene en `label` y SIN clave de traducción: igual que el menú, gana el literal (t(undefined) tira un error y deja la pantalla en blanco)
        const catLabel = cat.label || t(cat.labelKey, cat.labelParams || {});
        (cat.submenu || []).forEach((s) => {
            if (!s.href || s.href.split('?')[0] === SELF) return;
            const e = { id: s.id, href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt', allowed: !!s.allowed, catLabel };
            list.push(e);
            if (!byId.has(s.id)) byId.set(s.id, e);
            if (s.grantAs && !/[?&]nuevo=1/.test(s.href)) byGrant.set(s.grantAs, [...(byGrant.get(s.grantAs) || []), e]); // «＋ Agregar nuevo registro» no es una pantalla que se explique
        });
    });
    return { list, byId, byGrant };
}
const analysisLeaves = () => state.tree.list.filter((s) => s.allowed && ANALYSIS_HREF.test(s.href));
// cuántas hay (con y sin acceso) y cuántas tiene la persona, contadas como lo hace cada hoja hermana: sin repetidas y sin esa misma hoja
function coverage(selfHref) {
    const seen = new Set();
    const mine = state.tree.list.filter((s) => s.href.split('?')[0] !== selfHref && !seen.has(s.href) && seen.add(s.href));
    return { n: mine.filter((s) => s.allowed).length, m: mine.length };
}
// la entrada del menú de una pantalla con «Explicar»: la suya, o (Registros Información) las de sus registros; la que sí tiene primero
function leafOf(page) {
    const direct = state.tree.byId.get(page);
    const all = direct ? [direct] : (state.tree.byGrant.get(page) || []);
    return all.find((l) => l.allowed) || all[0] || null;
}

// ---- lo que cada hoja hermana cuenta ----------------------------------------------------------------------------------------------------------------------------------------
async function loadStatic() {
    const screens = new Set(state.tree.list.map((s) => s.href));
    const grab = async (file) => { try { const res = await fetch(`data/${file}`, { cache: 'no-cache' }); return res.ok ? await res.json() : {}; } catch { return {}; } };
    const [acts, procs] = await Promise.all([grab('support-activities.json'), grab('support-processes.json')]);
    // misma regla de Por Actividad y de Nuestros Procesos: son de esta área si alguno de sus pasos de sistema es una pantalla de esta área
    const here = (steps) => (steps || []).some((st) => st && st.kind === 'system' && screens.has(st.screen));
    state.acts = (Array.isArray(acts.activities) ? acts.activities : []).filter((a) => here(a.steps)).length;
    state.procs = (Array.isArray(procs.processes) ? procs.processes : []).filter((p) => here(p.steps)).length;
}
async function loadData() {
    state.loading = true; state.error = '';
    const ids = analysisLeaves().map((s) => /^CmAnalisis\.html\?id=(\d+)$/.exec(s.href)[1]);
    try { state.data = await callJson('GET', `${API}?lang=${lang()}${ids.length ? `&analysisIds=${ids.join(',')}` : ''}`); } catch (err) { state.data = null; state.error = explain(err); }
    state.loading = false;
}

// ---- las filas: lo que se puede explicar en ESTA área -----------------------------------------------------------------------------------------------------------------------------
const nameOf = (n) => (n && typeof n === 'object' ? (n[lang()] || n.es || '') : String(n || ''));
function rows() {
    const d = state.data;
    if (!d) return [];
    const out = [];
    const leafByAnalysis = new Map(analysisLeaves().map((s) => [Number(ANALYSIS_HREF.exec(s.href)[1]), s]));
    (d.analyses || []).forEach((a) => {
        const leaf = leafByAnalysis.get(a.id);
        if (!leaf) return;
        out.push({ ...a, uid: `a${a.id}`, group: 'analysis', icon: leaf.icon, title: leaf.label || nameOf(a.name), href: leaf.href, cat: leaf.catLabel });
    });
    (d.screens || []).forEach((s) => {
        const leaf = leafOf(s.page);
        if (!leaf) return; // esa pantalla no es de esta área
        const locked = !leaf.allowed || s.state === 'locked';
        out.push({ ...s, state: locked ? 'locked' : s.state, pending: locked ? { type: '', docId: 0 } : s.pending, uid: `s${s.key}`, group: 'screen', icon: leaf.icon, title: nameOf(s.name) || leaf.label, href: leaf.href, cat: leaf.catLabel });
    });
    (d.sections || []).forEach((s) => {
        const leaves = (s.pages || []).map(leafOf).filter(Boolean);
        if (!leaves.length) return;
        const first = leaves.find((l) => l.allowed) || leaves[0];
        const locked = !leaves.some((l) => l.allowed) || s.state === 'locked';
        out.push({ ...s, state: locked ? 'locked' : s.state, pending: locked ? { type: '', docId: 0 } : s.pending, uid: `c${s.key}`, group: 'section', icon: 'bx-collection', title: nameOf(s.name), href: first.href, cat: first.catLabel });
    });
    return out.sort((a, b) => (STATE_ORDER[a.state] - STATE_ORDER[b.state]) || a.title.localeCompare(b.title, lang()));
}
const isBuildable = (r) => !!r.pending && (r.pending.type === 'rebuild' || r.pending.type === 'build');
function countsOf(list) {
    const c = { all: list.length, current: 0, stale: 0, missing: 0, building: 0, locked: 0, buildable: 0 };
    list.forEach((r) => { c[r.state] += 1; if (isBuildable(r)) c.buildable += 1; });
    return c;
}
const canAsk = () => !!(Dashboard.hasNotificationTabPermission && Dashboard.hasNotificationTabPermission('soporte') && Dashboard.openSupportRequest);

// ---- piezas --------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const tag = (stateKey) => { const u = STATE_UI[stateKey]; return `<span class="mp-tag ce-tag ${u.cls}"><i class="bx ${u.icon}${stateKey === 'building' ? ' bx-spin' : ''}" aria-hidden="true"></i> ${esc(t(u.text))}</span>`; };

function tourHtml() {
    const n = Dashboard.tourScreenList().length;
    return `<div class="mp-cta ce-tour" data-help-key="ceRecorrer"><div><b>${esc(t('main.ceTourTitle'))}</b><p>${esc(n ? t('main.ceTourHint', { n }) : t('main.ceTourNone'))}</p></div>${n ? `<button type="button" class="btn" data-ce-tour>${esc(t('main.ceTourBtn', { n }))}</button>` : ''}</div>`;
}
function lineOf(kind) {
    if (kind === 'access') { const c = coverage('MaterialApoyo-PorAcceso.html'); return t('main.ceLineAccess', { n: c.n, m: c.m }); }
    if (kind === 'activities') return t('main.ceLineActivities', { n: state.acts });
    if (kind === 'screens') return t('main.ceLineScreens', { n: Dashboard.tourScreenList().length });
    if (kind === 'processes') return t('main.ceLineProcesses', { n: state.procs });
    return t('main.ceLineFlow', { n: state.procs });
}
function sistersHtml() {
    const cards = SISTERS.map((s) => {
        const leaf = state.tree.byId.get(s.id);
        if (!leaf) return ''; // esa hoja no existe en esta área
        const name = t(s.nameKey);
        if (!leaf.allowed) return `<div class="mp-card locked ce-card" data-help-key="ceTarjetaBloqueada"><b><i class="bx bx-lock-alt" aria-hidden="true"></i><span>${esc(name)}</span></b><small>${esc(t('main.ceStateLocked'))}</small></div>`;
        return `<a class="mp-card ce-card" href="${esc(leaf.href)}" data-help-key="ceTarjeta"><b><i class="bx ${s.icon}" aria-hidden="true"></i><span>${esc(name)}</span></b><small>${esc(lineOf(s.line))}</small></a>`;
    }).join('');
    return cards ? `<div class="mp-block" data-help-key="ceHermanas"><h4>${esc(t('main.ceWaysTitle'))}</h4><div class="mp-cards">${cards}</div></div>` : '';
}

function rowHtml(r) {
    const modes = (r.modes || []).filter((m) => r.group === 'analysis' || m.mode === 'operate').map((m) => {
        const u = STATE_UI[m.state] || STATE_UI.missing;
        const extra = m.state === 'current' || m.state === 'stale' ? ` v${m.version}` : '';
        return `<span class="ce-mode ${esc(m.state)}">${esc(t(`main.ceMode_${m.mode}`))}: ${esc(t(u.text))}${esc(extra)}</span>`;
    }).join('');
    let hint = '';
    if (r.state === 'locked') hint = t('main.paLocked');
    else if (r.pending && r.pending.type) hint = t(r.group === 'section' && r.pending.type === 'photos' ? 'main.ceHint_sectionFirst' : `main.ceHint_${r.pending.type}`);
    const action = r.state === 'locked'
        ? (canAsk() ? `<button type="button" class="btn btn-secondary ce-open" data-ce-ask="${esc(r.uid)}" data-help-key="cePedir">${esc(t('main.paAsk'))}</button>` : '')
        : `<a class="btn btn-secondary ce-open" href="${esc(r.href)}" data-help-key="ceAbrir">${esc(t('main.ceOpen'))}</a>`;
    return `<li class="ce-row ce-s-${esc(r.state)}" data-help-key="ceFila"><span class="ce-ico" aria-hidden="true"><i class="bx ${r.state === 'locked' ? 'bx-lock-alt' : esc(r.icon)}"></i></span>
        <div class="ce-main"><b class="ce-name">${esc(r.title)}</b>${r.cat && r.group !== 'section' ? `<small class="ce-cat">${esc(r.cat)}</small>` : ''}${modes ? `<span class="ce-modes">${modes}</span>` : ''}${hint ? `<small class="ce-hint">${esc(hint)}</small>` : ''}</div>
        <span class="ce-state" data-help-key="ceEstado">${tag(r.state)}</span>${action}</li>`;
}
function listHtml(all) {
    const q = state.q.trim().toLowerCase();
    const shown = all.filter((r) => (state.filter === 'all' || r.state === state.filter) && (!q || `${r.title} ${r.cat || ''}`.toLowerCase().includes(q)));
    if (!shown.length) return `<p class="pp-empty ce-none">${esc(t(all.length ? 'main.ceEmptyFilter' : 'main.ceEmpty'))}</p>`;
    return GROUPS.map((g) => {
        const part = shown.filter((r) => r.group === g);
        if (!part.length) return '';
        return `<section class="ce-group" data-help-key="ceGrupo"><h5>${esc(t(`main.ceGroup_${g}`))} <span class="mp-count">${part.length}</span></h5><p class="admin-hint">${esc(t(`main.ceGroupHint_${g}`))}</p><ul class="ce-list">${part.map(rowHtml).join('')}</ul></section>`;
    }).join('');
}
function filtersHtml(c) {
    return `<div class="ce-filters" role="group" aria-label="${esc(t('main.ceFilters'))}">${FILTERS.filter((f) => f === 'all' || c[f] > 0 || state.filter === f).map((f) => `<button type="button" class="mp-door ce-f${state.filter === f ? ' on' : ''}" data-ce-filter="${f}" aria-pressed="${state.filter === f ? 'true' : 'false'}" data-help-key="ceFiltro"><span>${esc(t(`main.ceFilter_${f}`, { n: c[f] }))}</span></button>`).join('')}</div>`;
}
function progressHtml() {
    const p = state.progress;
    if (!p) return '';
    return `<p class="ce-progress" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.ceBuilding', { done: Math.min(p.done + 1, p.total), total: p.total, name: p.name }))}</p>`;
}
function resultHtml() {
    const r = state.result;
    if (!r) return '';
    const parts = [];
    if (r.ok) parts.push(t('main.ceDone', { n: r.ok }));
    if (r.fail.length) parts.push(t('main.ceDoneFail', { n: r.fail.length, names: r.fail.map((f) => `${f.name} (${f.why})`).join('; ') }));
    if (r.stopped) parts.push(r.stopped);
    return `<p class="ce-result${r.fail.length || r.stopped ? ' warn' : ''}" role="status" data-help-key="ceResultado"><i class="bx ${r.fail.length || r.stopped ? 'bx-error' : 'bx-check-circle'}" aria-hidden="true"></i> ${esc(parts.join(' '))}</p>`;
}
function docsHtml() {
    const head = `<h3 class="ce-h">${esc(t('main.ceListTitle'))}</h3>`;
    if (state.loading && !state.data) return `${head}<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.ceLoading'))}</p>`;
    if (state.error) return `${head}<p class="admin-error" role="alert">${esc(state.error)}</p>`;
    const all = rows();
    const c = countsOf(all);
    const more = state.data && state.data.analysesMore ? `<p class="admin-hint">${esc(t('main.ceMore', { n: state.data.analyses.length }))}</p>` : '';
    const langName = t(isEn() ? 'main.ceLangEn' : 'main.ceLangEs');
    const build = c.buildable
        ? `<div class="ce-build"><button type="button" class="btn" data-ce-build data-help-key="ceArmar"${state.busy ? ' disabled' : ''}>${esc(t('main.ceBuildBtn', { n: c.buildable }))}</button><small>${esc(t('main.ceBuildHint'))}</small></div>`
        : '';
    const search = all.length >= SEARCH_FROM ? `<input class="so-fld ce-q" type="search" id="ce-q" value="${esc(state.q)}" placeholder="${esc(t('main.ceSearchPh'))}" aria-label="${esc(t('main.ceSearchPh'))}" data-help-key="ceBuscar">` : '';
    return `${head}<p class="admin-hint">${esc(t('main.ceListHint', { lang: langName }))}</p>
        ${all.length ? `<div class="ce-bar">${filtersHtml(c)}${search}</div>` : ''}${build}${progressHtml()}${resultHtml()}${more}
        <div class="ce-body" id="ce-body" data-help-key="ceLista">${listHtml(all)}</div>`;
}

function render() {
    const root = $('ce-root');
    if (!root || !state.tree) return;
    const typing = document.activeElement && document.activeElement.id === 'ce-q';
    const pos = typing ? document.activeElement.selectionStart : 0;
    root.innerHTML = `<section class="mp-top ce-top" data-help-key="cePagina">${M.doorsHtml('cat-material-apoyo-centro')}
        <div class="mp-head"><h2>${esc(t('menu.catMaterialApoyoCentro'))}</h2><p class="admin-hint">${esc(t('main.ceLead'))}</p></div>
        ${state.banner ? M.bannerHtml(state.banner) : ''}
        ${tourHtml()}${sistersHtml()}
        <div class="mp-block ce-docs">${docsHtml()}</div></section>`;
    if (typing) { const q = $('ce-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch { /* sin selección */ } } }
}

// ---- «Armar lo pendiente» --------------------------------------------------------------------------------------------------------------------------------------------------------
// Cada cosa se arma con la ruta de siempre (cada una vuelve a pedir su propia hoja y su límite), una tras otra. Lo que sale mal no frena a las demás, salvo un límite (muchas seguidas) o una explicación ya en curso.
async function buildOne(r) {
    if (r.pending.type === 'rebuild') { await call('POST', `/api/business/explain-docs/${r.pending.docId}/rebuild`, {}); return; }
    if (r.group === 'analysis') { await (await call('POST', `/api/business/manual-analyses/${r.id}/explain`, { kind: 'funciona', lang: lang(), hideMoney: true, alias: true, visibility: 'me' })).arrayBuffer(); return; }
    await (await call('POST', `/api/business/explain-sections/${encodeURIComponent(r.key)}/explain`, { lang: lang(), visibility: 'me' })).arrayBuffer();
}
async function buildPending() {
    if (state.busy || !state.data) return;
    const all = rows().filter(isBuildable);
    const max = Math.max(1, Number(state.data.maxBatch) || 5);
    const todo = all.slice(0, max);
    if (!todo.length) return;
    const lines = todo.map((r) => `${r.title} · ${t(r.pending.type === 'rebuild' ? 'main.ceActRebuild' : 'main.ceActBuild')}`);
    const ask = t('main.ceBuildAsk', { n: todo.length }) + (all.length > todo.length ? ` ${t('main.ceBuildMore', { total: all.length, n: todo.length })}` : '');
    if (!(await Dashboard.confirm(ask, { items: lines, accept: t('main.ceBuildAccept') }))) return;
    state.busy = true; state.result = null; state.progress = { done: 0, total: todo.length, name: todo[0].title };
    render();
    const result = { ok: 0, fail: [], stopped: '' };
    for (const r of todo) {
        state.progress.name = r.title;
        render();
        try { await buildOne(r); result.ok += 1; } catch (err) {
            result.fail.push({ name: r.title, why: explain(err) });
            if (stopsRun(err)) { result.stopped = t('main.ceStopped'); break; }
        }
        state.progress.done += 1;
    }
    state.busy = false; state.progress = null; state.result = result;
    await loadData();
    render();
    try { Dashboard.showToast(result.fail.length || result.stopped ? t('main.ceToastPartial') : t('main.ceToastDone'), result.fail.length || result.stopped ? 'warning' : 'success'); } catch { /* sin aviso */ }
}

// ---- eventos -------------------------------------------------------------------------------------------------------------------------------------------------------------------------
document.addEventListener('click', (event) => {
    const root = $('ce-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const el = (sel) => event.target.closest(sel);
    if (el('[data-ce-tour]')) { Dashboard.startScreenTour(Dashboard.tourScreenList(), 0, { returnTo: SELF + M.buildHash({ vuelta: 'todo' }) }); return; }
    const f = el('[data-ce-filter]'); if (f) { state.filter = f.dataset.ceFilter; render(); return; }
    if (el('[data-ce-build]')) { buildPending(); return; }
    if (el('[data-mp-close-banner]')) { state.banner = ''; render(); return; }
    const ask = el('[data-ce-ask]');
    if (ask) { const r = rows().find((x) => x.uid === ask.dataset.ceAsk); if (r) Dashboard.openSupportRequest({ summary: t('main.paAskSummary', { name: r.title, cat: r.cat || '' }) }); }
});
document.addEventListener('input', (event) => { if (event.target && event.target.id === 'ce-q') { state.q = event.target.value; render(); } });
document.addEventListener('dashboard:language-changed', async () => { if (!state.tree) return; state.tree = loadTree(); state.result = null; render(); await loadData(); render(); });

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        state.tree = loadTree();
        const h = M.parseHash();
        if (h.vuelta) { state.banner = t('main.mpAllName'); M.setHash(''); } // al recargar no vuelve a salir el aviso
        render();
        await loadStatic();
        render();
        await loadData();
        render();
    } catch (err) {
        console.error('Explanation center failed to initialize:', err);
    }
})();
})();
