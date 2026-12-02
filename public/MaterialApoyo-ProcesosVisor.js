// ---------------------------------------------------------------------------
// Material de apoyo › Nuestros Procesos: el visor de procesos (Daniel, 2026-12-02: «Me encanta [Nuestros Procesos]… aquí también agregar cuándo son alertas, avisos, autorizaciones, soporte… que se vea ese flujo y decisiones»;
// «muéstrame el mockup como un diagrama de flujo… como quién ejecuta, qué hace, en lo vertical y lo horizontal»; «Sí a las recomendaciones»).
//   · Un PROCESO es lo que la persona hace de principio a fin: pasos físicos (con las manos), pasos del sistema (una pantalla del menú o el celular), decisiones (con su Sí y su No y QUIÉN decide: el sistema, una persona
//     o quien está en el lugar) y los avisos del sistema que ocurren en el camino (autorización, alerta, aviso, soporte), que se ELIGEN de una lista y llevan a su propio recorrido.
//   · Dos vistas del mismo proceso: «Paso a paso» (de arriba hacia abajo, con ✓/🔒 por pantalla y «Pedir este acceso») y «Diagrama de flujo» con carriles (quién ejecuta / qué hace), en columnas o en filas.
//     El diagrama sale SOLO de los pasos (MaterialApoyoDiagrama.js): quien escribe un proceso no dibuja nada. Tocar un cuadro del diagrama lleva a ese paso.
//   · Los procesos los escribe SGN con el cliente en public/data/support-processes.json (los textos, en i18n: processes.*). Hoy hay dos de ejemplo («Recibir un activo nuevo» y «Levantar la temperatura de un refrigerador») y los
//     cuatro avisos que el sistema ya hace. Los del cliente (que él mismo escriba) NO están todavía. No guarda nada.
//   · Solo salen los procesos que usan alguna pantalla del departamento/área elegido; los avisos del sistema salen siempre.
//   · Es el MISMO marco de Por Pantalla y Por Acceso (MaterialApoyoMarco.js): puertas, riel, ruta, aviso verde de regreso de un recorrido. Debajo queda la biblioteca de archivos, ahora llamada «Documentos».
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const M = window.MaterialMarco;
const D = window.MaterialDiagrama;
const esc = M.esc;
const $ = (id) => document.getElementById(id);
const SELF = 'MaterialApoyo-Procesos.html';
const U = (k, p) => t(`processes.ui.${k}`, p);
const KIND_ICON = { start: 'bx-flag', physical: 'bx-walk', system: 'bx-window-alt', phone: 'bx-mobile-alt', decision: 'bx-help-circle', notice: 'bx-bell', auto: 'bx-cog', person: 'bx-user' };
const NOTICE_ICON = { authorization: 'bx-check-shield', alert: 'bx-error-circle', aviso: 'bx-bell', support: 'bx-support' };
const state = { q: '', procs: [], notices: [], screens: new Map(), sel: { type: 'start', id: '' }, view: 'pasos', orient: 'columns', hi: '', banner: '', zoom: 1, full: false };
const ZOOM_MIN = 0.25, ZOOM_MAX = 2, ZOOM_STEP = 1.25;

// El texto de i18n o '' si no está (Dashboard.t devuelve la clave cuando falta)
const opt = (key) => { const v = t(key); return v === key ? '' : v; };
const tx = (pid, sid, k) => opt(`processes.${pid}.${sid}.${k}`);

// ---- lo que la persona tiene -----------------------------------------------------------------------------------------------------------------------------------------
// href → { href, label, icon, allowed, catLabel }: todas las pantallas del departamento/área elegido, con si esta persona las tiene (si una está repetida, gana la que sí tiene)
function loadScreens() {
    const map = new Map();
    (Dashboard.getAreaAccessTree() || []).forEach((cat) => {
        const catLabel = cat.label || t(cat.labelKey, cat.labelParams || {}); // el nombre libre (un registro o análisis propio) viene en `label` y SIN clave de traducción: gana el literal
        (cat.submenu || []).forEach((s) => {
            const prev = map.get(s.href);
            if (prev && (prev.allowed || !s.allowed)) return;
            map.set(s.href, { href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt', allowed: !!s.allowed, catLabel });
        });
    });
    return map;
}
const canAsk = () => !!(Dashboard.hasNotificationTabPermission && Dashboard.hasNotificationTabPermission('soporte') && Dashboard.openSupportRequest);

// Un proceso listo para dibujar: sus pasos con textos y el acceso de ESTA persona (access: 'yes' | 'no' | 'missing' | '' si el paso no usa pantalla)
function build(def, isNotice) {
    const steps = def.steps.map((st, i) => {
        const out = { ...st, n: i + 1, title: tx(def.id, st.id, 'title'), text: tx(def.id, st.id, 'text'), access: '' };
        if (st.kind === 'decision') { out.yes = tx(def.id, st.id, 'yes'); out.no = tx(def.id, st.id, 'no'); }
        if (st.screen) { const s = state.screens.get(st.screen); out.scr = s || null; out.access = s ? (s.allowed ? 'yes' : 'no') : 'missing'; }
        if (st.altScreen) out.alt = state.screens.get(st.altScreen) || null;
        return out;
    });
    const gated = steps.filter((s) => s.access === 'yes' || s.access === 'no');
    return {
        id: def.id, icon: def.icon || 'bx-git-compare', title: opt(`processes.${def.id}.title`), where: opt(`processes.${def.id}.where`), lead: opt(`processes.${def.id}.lead`), sub: opt(`processes.${def.id}.sub`),
        notice: def.notice || '', isNotice: !!isNotice, def, steps, have: gated.filter((s) => s.access === 'yes').length, total: gated.length,
        relevant: !!isNotice || steps.some((s) => s.scr || s.alt),
    };
}
function buildAll() {
    state.screens = loadScreens();
    state.procs = (state.procDefs || []).map((d) => build(d, false)).filter((p) => p.relevant);
    state.notices = (state.noticeDefs || []).map((d) => build(d, true));
}
const all = () => [...state.procs, ...state.notices];
const find = (id) => all().find((p) => p.id === id) || null;
const noticeFlow = (kind) => state.notices.find((n) => n.notice === kind) || null;
const tourItems = (p) => { const seen = new Set(); return p.steps.filter((s) => s.scr && s.access === 'yes' && !seen.has(s.scr.href) && seen.add(s.scr.href)).map((s) => ({ href: s.scr.href, label: s.scr.label, catLabel: s.scr.catLabel })); };

// ---- la dirección: #proceso=…&vista=diagrama&orient=filas&paso=… ----------------------------------------------------------------------------------------------------
function hashOf(o) {
    const p = new URLSearchParams();
    if (o.id) {
        p.set('proceso', o.id);
        if (o.view === 'diagrama') { p.set('vista', 'diagrama'); if (o.orient === 'rows') p.set('orient', 'filas'); }
        if (o.hi) p.set('paso', o.hi);
    }
    if (o.vuelta) p.set('vuelta', '1');
    const s = p.toString();
    return s ? `#${s}` : '';
}
const here = () => hashOf({ id: state.sel.type === 'proc' ? state.sel.id : '', view: state.view, orient: state.orient, hi: state.hi });
const syncHash = () => M.setHash(here());

// ---- el riel ------------------------------------------------------------------------------------------------------------------------------------------------------------------
function railItem(p) {
    const on = state.sel.type === 'proc' && state.sel.id === p.id;
    const sub = p.isNotice ? p.sub : U('stepsN', { n: p.steps.length });
    return `<button type="button" class="mp-screen np-item${on ? ' on' : ''}" data-np-proc="${esc(p.id)}" data-help-key="npProceso"${on ? ' aria-current="true"' : ''}><i class="bx ${esc(p.icon)}" aria-hidden="true"></i><span>${esc(p.title)}</span><small class="np-sub">${esc(sub)}</small></button>`;
}
function railHtml() {
    const q = state.q.trim().toLowerCase();
    const match = (p) => !q || `${p.title} ${p.where} ${p.sub}`.toLowerCase().includes(q);
    const procs = state.procs.filter(match); const notices = state.notices.filter(match);
    const home = `<button type="button" class="mp-home${state.sel.type === 'start' ? ' on' : ''}" data-np-home data-help-key="mpInicio"><i class="bx bx-home-alt" aria-hidden="true"></i><span>${esc(U('startTitle'))}</span></button>`;
    const block = (titleKey, list) => (list.length ? `<section class="mp-cat open np-group"><div class="np-group-title">${esc(U(titleKey))}</div>${list.map(railItem).join('')}</section>` : '');
    const body = block('railProcesses', procs) + block('railNotices', notices);
    return home + (body || `<p class="pp-empty">${esc(U(q ? 'noMatch' : 'noneHere'))}</p>`);
}
function renderRail() { const box = $('np-rail-list'); if (box) box.innerHTML = railHtml(); }

// ---- el espacio: inicio ------------------------------------------------------------------------------------------------------------------------------------------------
function cardHtml(p) {
    const cover = p.isNotice ? '' : (p.total ? `<span class="mp-tag${p.have === p.total ? ' ok' : ''}">${esc(U('accessOf', { n: p.have, m: p.total }))}</span>` : '');
    return `<button type="button" class="mp-card" data-np-proc="${esc(p.id)}" data-help-key="npProceso"><b><i class="bx ${esc(p.icon)}" aria-hidden="true"></i><span>${esc(p.title)}</span></b><small>${esc(p.isNotice ? p.sub : p.where)}</small>${cover}</button>`;
}
function startHtml() {
    const procs = state.procs.length
        ? `<div class="mp-block"><h4>${esc(U('railProcesses'))}</h4><div class="mp-cards">${state.procs.map(cardHtml).join('')}</div></div>`
        : `<div class="mp-block"><h4>${esc(U('railProcesses'))}</h4><p class="pp-empty">${esc(U('noneHere'))}</p></div>`;
    const notices = `<div class="mp-block"><h4>${esc(U('railNotices'))}</h4><p class="admin-hint">${esc(U('noticesLead'))}</p><div class="mp-cards">${state.notices.map(cardHtml).join('')}</div></div>`;
    return `<section class="mp-start" data-help-key="npInicio"><h3>${esc(U('startTitle'))}</h3><p class="admin-hint">${esc(U('startLead'))}</p><div class="mp-startgrid np-startgrid">${procs}${notices}</div></section>`;
}

// ---- el espacio: un proceso, paso a paso -----------------------------------------------------------------------------------------------------------------------------
const accessTag = (access) => (access === 'yes'
    ? `<span class="mp-tag ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.mpHave'))}</span>`
    : access === 'no'
        ? `<span class="mp-tag np-no"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.paLocked'))}</span>`
        : `<span class="mp-tag">${esc(U('accMissing'))}</span>`);
const chipHtml = (s) => `<span class="np-chip"><i class="bx ${esc(s.icon)}" aria-hidden="true"></i><b>${esc(s.label)}</b><small>${esc(s.catLabel)}</small></span>`;
const askBtn = (s, p) => (canAsk() ? `<button type="button" class="btn btn-secondary np-ask" data-np-ask="${esc(s.href)}" data-np-for="${esc(p.id)}" data-help-key="paPedir">${esc(t('main.paAsk'))}</button>` : '');

function accessRow(p, scr, access) {
    const actions = access === 'yes'
        ? `<span class="np-acts"><button type="button" class="btn np-tour1" data-np-tour1="${esc(scr.href)}" data-help-key="ppRecorrer">${esc(t('main.rpTourScreen'))}</button><a class="btn btn-secondary np-open" href="${esc(scr.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a></span>`
        : access === 'no' ? `<span class="np-acts">${askBtn(scr, p)}</span>` : '';
    return `<div class="np-access">${chipHtml(scr)}${accessTag(access)}${actions}</div>`;
}
function stepExtra(p, st) {
    let extra = '';
    if (st.kind === 'decision') {
        const who = st.who ? `<p class="np-who"><b>${esc(U('whoLabel'))}</b> ${esc(U(`who_${st.who}`))}</p>` : '';
        extra = `<div class="np-answers"><div class="np-ans np-yes"><b>${esc(t('processes.yes'))}</b><span>${esc(st.yes)}</span></div><div class="np-ans np-no"><b>${esc(t('processes.no'))}</b><span>${esc(st.no)}</span></div></div>${who}`;
    }
    if (st.scr) extra += accessRow(p, st.scr, st.access);
    else if (st.screen && !st.scr) extra += `<div class="np-access">${accessTag('missing')}</div>`;
    if (st.alt) extra += `<div class="np-access np-alt"><span class="np-also">${esc(U('alsoDesktop'))}</span>${chipHtml(st.alt)}${accessTag(st.alt.allowed ? 'yes' : 'no')}${st.alt.allowed ? `<a class="pa-link" href="${esc(st.alt.href)}">${esc(t('main.ppOpen'))}</a>` : ''}</div>`;
    if (st.kind === 'notice') {
        const list = Array.isArray(st.notice) ? st.notice : [st.notice];
        const btns = list.map((k) => { const f = noticeFlow(k); return f ? `<button type="button" class="np-notice" data-np-notice="${esc(f.id)}" data-help-key="npAviso"><i class="bx ${esc(NOTICE_ICON[k] || 'bx-bell')}" aria-hidden="true"></i><span>${esc(U(`notice_${k}`))}</span><em>${esc(U('noticeSee'))} ›</em></button>` : ''; }).join('');
        if (btns) extra += `<div class="np-notices">${btns}</div>`;
    }
    return extra;
}
function stepHtml(p, st) {
    const kind = st.side ? 'lateral' : st.kind;
    const first = Array.isArray(st.notice) ? st.notice[0] : st.notice;
    const tone = st.kind === 'notice' ? (D.NOTICE_TONE[first] || 'sup') : (st.tone || (st.kind === 'person' ? st.lane : '')); // el color del círculo: cada aviso del sistema con el suyo
    return `<li class="np-step np-k-${esc(st.kind)}${st.side ? ' np-lateral' : ''}${state.hi === st.id ? ' on' : ''}" id="np-s-${esc(st.id)}" data-help-key="npPaso"${tone ? ` data-tone="${esc(tone)}"` : ''}>
        <span class="np-dot" aria-hidden="true"><i class="bx ${esc(KIND_ICON[st.kind] || 'bx-circle')}"></i></span>
        <div class="np-body"><div class="np-title"><span class="np-num">${st.n}</span><b>${esc(st.title)}</b><span class="mp-tag np-kind">${esc(U(`kind_${kind}`))}</span></div>${st.text ? `<p>${esc(st.text)}</p>` : ''}${stepExtra(p, st)}</div></li>`;
}
function stepsHtml(p) { return `<ol class="np-steps">${p.steps.map((st) => stepHtml(p, st)).join('')}</ol>`; }

// ---- el espacio: un proceso, diagrama de flujo -----------------------------------------------------------------------------------------------------------------------
function diagramHtml(p) {
    let svg = '';
    try {
        const lay = D.layout(D.fromProcess(p.def, opt), { orientation: state.orient });
        svg = D.toSvg(lay, { uid: p.id, ariaLabel: U('diagramAria', { name: p.title }) });
    } catch (err) { console.error('Nuestros Procesos: no se pudo dibujar', p.id, err); svg = `<p class="pp-empty">${esc(U('diagramError'))}</p>`; }
    const seg = (key, label) => `<button type="button" class="np-seg-btn${state.orient === key ? ' on' : ''}" data-np-orient="${key}" aria-pressed="${state.orient === key ? 'true' : 'false'}" data-help-key="npOrientacion">${esc(label)}</button>`;
    const legend = ['phys', 'sys', 'auth', 'alert', 'sup', 'dec'].map((k) => `<span class="np-lg"><i class="np-sw np-sw-${k}" aria-hidden="true"></i>${esc(U(`legend_${k}`))}</span>`).join('') + `<span class="np-lg"><i class="np-sw np-sw-dash" aria-hidden="true"></i>${esc(U('legend_dash'))}</span>`;
    const zb = (act, icon, label) => `<button type="button" class="np-zbtn" data-np-zoom="${act}" aria-label="${esc(label)}" title="${esc(label)}"><i class="bx ${icon}" aria-hidden="true"></i></button>`;
    const zoom = `<div class="np-zoom" role="group" aria-label="${esc(U('zoomLabel'))}" data-help-key="npZoom">${zb('out', 'bx-minus', U('zoomOut'))}<output class="np-zpct" aria-live="polite">${Math.round(state.zoom * 100)}%</output>${zb('in', 'bx-plus', U('zoomIn'))}<button type="button" class="np-zfit" data-np-zoom="fit">${esc(U('zoomFit'))}</button></div>`;
    const fullBtn = `<button type="button" class="np-fullbtn" data-np-full aria-pressed="${state.full ? 'true' : 'false'}" data-help-key="npPantalla"><i class="bx ${state.full ? 'bx-exit-fullscreen' : 'bx-fullscreen'}" aria-hidden="true"></i><span>${esc(U(state.full ? 'fullClose' : 'fullOpen'))}</span></button>`;
    return `<div class="np-dwrap${state.full ? ' np-full' : ''}"${state.full ? ` role="dialog" aria-modal="true" aria-label="${esc(U('diagramAria', { name: p.title }))}"` : ''}>
        <div class="np-dtools"><div class="np-seg" role="group" aria-label="${esc(U('orientLabel'))}">${seg('columns', U('orientCols'))}${seg('rows', U('orientRows'))}</div>${zoom}${fullBtn}<p class="admin-hint np-dhint">${esc(U('orientHint'))}</p></div>
        <div class="np-flow" data-help-key="npDiagrama" tabindex="0" role="region" aria-label="${esc(U('diagramAria', { name: p.title }))}">${svg}</div>
        <div class="np-legend" data-help-key="npLeyenda">${legend}</div></div>`;
}

// ---- zoom y pantalla completa del diagrama ---------------------------------------------------------------------------------------------------------------------------
const flowBox = () => document.querySelector('#np-space .np-flow');
const flowSvg = () => { const f = flowBox(); return f ? f.querySelector('svg') : null; };
const svgSize = (svg) => { const vb = String(svg.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number); return { w: vb[2] || 0, h: vb[3] || 0 }; };
function fitZoom() {
    const f = flowBox(), svg = flowSvg(); if (!f || !svg) return 1;
    const { w } = svgSize(svg); if (!(w > 0)) return 1;
    return Math.max(ZOOM_MIN, Math.min(1, (f.clientWidth - 4) / w));
}
// al abrir en pantalla completa o girar: se ajusta al ancho, pero sin bajar de 70 % para que el texto siga legible (un proceso largo en filas se recorre de lado; «Ajustar al ancho» lo muestra completo)
const autoZoom = () => Math.max(0.7, fitZoom());
function applyZoom() {
    const svg = flowSvg(); if (!svg) return;
    const { w, h } = svgSize(svg); if (!(w > 0)) return;
    state.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, state.zoom));
    svg.style.width = `${Math.round(w * state.zoom)}px`; svg.style.height = `${Math.round(h * state.zoom)}px`;
    const pct = document.querySelector('#np-space .np-zpct'); if (pct) pct.textContent = `${Math.round(state.zoom * 100)}%`;
}
function setZoom(act) {
    if (act === 'in') state.zoom *= ZOOM_STEP;
    else if (act === 'out') state.zoom /= ZOOM_STEP;
    else if (act === 'fit') { const fit = fitZoom(); state.zoom = Math.abs(state.zoom - fit) < 0.01 ? 1 : fit; } // si ya está ajustado, vuelve al tamaño real
    applyZoom();
}
function setFull(on) {
    state.full = !!on;
    state.zoom = 1;
    renderSpace(false);
    if (state.full) { state.zoom = autoZoom(); applyZoom(); } // solo se conoce el ancho ya pintado en pantalla completa; al cerrar, vuelve al tamaño real
    const b = document.querySelector('#np-space .np-fullbtn'); if (b) b.focus();
}

function procHtml(p) {
    const items = tourItems(p);
    const tour = items.length ? `<button type="button" class="btn" data-np-tour="${esc(p.id)}" data-help-key="npRecorrer">${esc(U('tourAll', { n: items.length }))}</button>` : '';
    const sub = [p.isNotice ? p.sub : p.where, U('stepsN', { n: p.steps.length }), !p.isNotice && p.total ? U('accessOf', { n: p.have, m: p.total }) : ''].filter(Boolean).join(' · ');
    const tab = (v, label) => `<button type="button" class="np-tab${state.view === v ? ' on' : ''}" role="tab" aria-selected="${state.view === v ? 'true' : 'false'}" data-np-view="${v}" data-help-key="npVista">${esc(label)}</button>`;
    const note = p.isNotice ? U('noticeNote') : U('exampleNote');
    return `<article class="mp-view np-proc" data-help-key="npProceso">
        ${M.routeHtml([{ label: U('title'), attr: 'data-np-home' }, { label: p.title }])}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${esc(p.icon)}"></i></span><div class="mp-ftitle"><h3>${esc(p.title)}</h3><span class="mp-sub">${esc(sub)}</span></div>${tour ? `<div class="mp-fact">${tour}</div>` : ''}</header>
        ${p.lead ? `<p class="mp-lead">${esc(p.lead)}</p>` : ''}
        <div class="np-tabs" role="tablist" aria-label="${esc(U('viewLabel'))}">${tab('pasos', U('tabSteps'))}${tab('diagrama', U('tabDiagram'))}</div>
        <div class="np-view">${state.view === 'diagrama' ? diagramHtml(p) : stepsHtml(p)}</div>
        <p class="admin-hint np-note">${esc(note)}</p></article>`;
}

function renderSpace(scroll) {
    const box = $('np-space'); if (!box) return;
    const wrap = $('np-wrap');
    if (state.sel.type === 'proc' && find(state.sel.id)) box.innerHTML = procHtml(find(state.sel.id));
    else { state.sel = { type: 'start', id: '' }; box.innerHTML = startHtml(); }
    if (wrap) wrap.classList.toggle('has-sel', state.sel.type !== 'start');
    if (state.sel.type === 'proc' && state.view === 'diagrama') applyZoom();
    renderRail();
    if (scroll) {
        const el = state.hi ? $(`np-s-${state.hi}`) : box;
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: state.hi ? 'center' : 'nearest' });
    }
}
function selectStart(scroll) { state.sel = { type: 'start', id: '' }; state.hi = ''; state.full = false; renderSpace(scroll); syncHash(); }
function selectProc(id, o = {}) {
    if (!find(id)) { selectStart(false); return; }
    state.sel = { type: 'proc', id };
    state.view = o.view || 'pasos'; state.hi = o.hi || ''; state.zoom = 1; state.full = false;
    if (o.orient) state.orient = o.orient;
    renderSpace(o.scroll !== false);
    syncHash();
}
function goStep(stepId) { if (state.sel.type !== 'proc') return; state.view = 'pasos'; state.hi = stepId; state.full = false; state.zoom = 1; renderSpace(true); syncHash(); }

// ---- la pantalla ---------------------------------------------------------------------------------------------------------------------------------------------------------------
function render() {
    $('np-root').innerHTML = `<section class="mp-top" data-help-key="npPagina">
        ${M.doorsHtml('cat-material-apoyo-procesos')}
        <div class="mp-head"><h2>${esc(U('title'))}</h2><p class="admin-hint">${esc(U('lead'))}</p></div>
        <div id="np-banner-slot">${state.banner ? M.bannerHtml(state.banner) : ''}</div>
        <div class="mp-wrap" id="np-wrap">
            <aside class="mp-rail"><input class="so-fld mp-q-input" type="search" id="np-q" value="${esc(state.q)}" placeholder="${esc(U('searchPh'))}" aria-label="${esc(U('searchPh'))}" data-help-key="ppBuscar">
                <div class="mp-rail-list" id="np-rail-list"></div></aside>
            <div class="mp-space" id="np-space"></div>
        </div></section>`;
    renderRail();
}

document.addEventListener('click', (event) => {
    const root = $('np-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const el = (sel) => event.target.closest(sel);
    if (el('[data-mp-close-banner]')) { state.banner = ''; const slot = $('np-banner-slot'); if (slot) slot.innerHTML = ''; return; }
    if (el('[data-np-home]')) { selectStart(true); return; }
    const proc = el('[data-np-proc]'); if (proc) { selectProc(proc.dataset.npProc, { scroll: true }); return; }
    const notice = el('[data-np-notice]'); if (notice) { selectProc(notice.dataset.npNotice, { scroll: true }); return; }
    const view = el('[data-np-view]'); if (view) { state.view = view.dataset.npView; state.hi = ''; state.zoom = 1; state.full = false; renderSpace(false); syncHash(); return; }
    const orient = el('[data-np-orient]');
    if (orient) {
        state.orient = orient.dataset.npOrient; state.zoom = 1; renderSpace(false); syncHash();
        if (state.full) { state.zoom = autoZoom(); applyZoom(); } // en pantalla completa el nuevo giro también se ajusta
        return;
    }
    const zoom = el('[data-np-zoom]'); if (zoom) { setZoom(zoom.dataset.npZoom); return; }
    if (el('[data-np-full]')) { setFull(!state.full); return; }
    const node = el('[data-fl]'); if (node) { goStep(node.dataset.fl); return; }
    const tourAll = el('[data-np-tour]');
    if (tourAll) { const p = find(tourAll.dataset.npTour); if (p) Dashboard.startScreenTour(tourItems(p), 0, { returnTo: SELF + hashOf({ id: p.id, view: state.view, orient: state.orient, vuelta: true }) }); return; }
    const tour1 = el('[data-np-tour1]');
    if (tour1) { const s = state.screens.get(tour1.dataset.npTour1); if (s) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0, { returnTo: SELF + hashOf({ id: state.sel.id, view: state.view, orient: state.orient, hi: state.hi, vuelta: true }) }); return; }
    const ask = el('[data-np-ask]');
    if (ask) { const s = state.screens.get(ask.dataset.npAsk); const p = find(ask.dataset.npFor); if (s) Dashboard.openSupportRequest({ summary: U('askSummary', { name: s.label, process: p ? p.title : '' }) }); }
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.full && $('np-root')) { setFull(false); return; }
    if ((event.key !== 'Enter' && event.key !== ' ') || !event.target || !event.target.closest) return;
    const node = event.target.closest('[data-fl]');
    if (!node || !$('np-root') || !$('np-root').contains(node)) return;
    event.preventDefault(); goStep(node.dataset.fl);
});
document.addEventListener('input', (event) => { if (event.target && event.target.id === 'np-q') { state.q = event.target.value; renderRail(); } });
document.addEventListener('dashboard:area-changed', () => { if (!$('np-root') || !$('np-root').innerHTML) return; buildAll(); render(); renderSpace(false); });

// Lo llama MaterialApoyo-Procesos.js cuando Dashboard ya arrancó
async function init() {
    if (!$('np-root')) return;
    try {
        let data = {};
        try { const res = await fetch('data/support-processes.json', { cache: 'no-cache' }); data = res.ok ? await res.json() : {}; } catch { data = {}; }
        state.procDefs = data.processes || []; state.noticeDefs = data.notices || [];
        buildAll();
        const p = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
        if (p.get('vuelta')) { const f = find(p.get('proceso')); if (f) state.banner = f.title; }
        render();
        const id = p.get('proceso');
        if (id && find(id)) selectProc(id, { view: p.get('vista') === 'diagrama' ? 'diagrama' : 'pasos', orient: p.get('orient') === 'filas' ? 'rows' : 'columns', hi: p.get('paso') || '', scroll: !p.get('vuelta') && !!p.get('paso') });
        else selectStart(false); // también quita «vuelta» de la dirección: al recargar no vuelve a salir el aviso
        if (state.hi) { const el = $(`np-s-${state.hi}`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
    } catch (err) {
        console.error('Nuestros Procesos failed to initialize:', err);
    }
}
window.NuestrosProcesos = { init };
})();
