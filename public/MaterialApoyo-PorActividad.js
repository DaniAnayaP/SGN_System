// ---------------------------------------------------------------------------
// Material de apoyo › «Por Actividad» (Daniel, 2026-12-02: «por acceso, por actividad, por pantalla… siempre que le dé clic me explique todo lo que tengo activo según lo que seleccione»; pieza 4 del orden aprobado):
//   · Una ACTIVIDAD es algo que la persona hace en su trabajo y cruza varias pantallas («levantar la temperatura de un refrigerador»). A la izquierda se elige una; a la derecha salen sus pasos, en orden.
//   · Cada paso es de una clase: físico (con las manos, sin sistema), celular (el QR o la App; si hay una pantalla de «QR's» que lo hace desde la computadora, se muestra), sistema (una pantalla del menú) o campana (una pestaña
//     de la campana). Los de sistema y campana dicen si la persona TIENE el acceso o le falta (candado + «Pedir este acceso» por Soporte): se calcula con su árbol (Dashboard.getAreaAccessTree y la pestaña de la campana).
//   · «Recorrer esta actividad» abre en cadena, con el recorrido por dentro (3a), las pantallas de la actividad que SÍ tiene; «Ver los accesos que necesito (3 de 4)» lista lo que necesita y lo que le falta.
//   · Las actividades base las escribe SGN en public/data/support-activities.json (los textos en i18n: activities.<id>.*). Las que el cliente agregue por su cuenta NO están todavía (siguiente pieza). No guarda nada.
//   · Solo salen las actividades que usan alguna pantalla del departamento/área elegido, y por defecto solo las que usan algún acceso de la persona (la casilla muestra también las demás).
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND_ICON = { physical: 'bx-walk', phone: 'bx-mobile-alt', system: 'bx-window-alt', bell: 'bx-bell' };
const state = { q: '', showAll: false, defs: [], screens: new Map(), acts: [], sel: '', needsOpen: false };

// href → { href, label, icon, allowed, catLabel }: todas las pantallas del departamento/área elegido, con si esta persona las tiene (si una está repetida, gana la que sí tiene)
function loadScreens() {
    const map = new Map();
    (Dashboard.getAreaAccessTree() || []).forEach((cat) => {
        // el nombre libre (un registro o análisis propio, un reporte guardado) viene en `label` y SIN clave de traducción: igual que el menú, gana el literal (t(undefined) tira un error y deja la pantalla en blanco)
        const catLabel = cat.label || t(cat.labelKey, cat.labelParams || {});
        (cat.submenu || []).forEach((s) => {
            const prev = map.get(s.href);
            if (prev && (prev.allowed || !s.allowed)) return;
            map.set(s.href, { href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt', allowed: !!s.allowed, catLabel });
        });
    });
    return map;
}
const bellAllowed = (tab) => !!(Dashboard.tourStepAllowed && Dashboard.tourStepAllowed('bell') && Dashboard.hasNotificationTabPermission && Dashboard.hasNotificationTabPermission(tab));
const canAsk = () => !!(Dashboard.hasNotificationTabPermission && Dashboard.hasNotificationTabPermission('soporte') && Dashboard.openSupportRequest);

// Una actividad lista para dibujar: sus pasos con los textos y el acceso de ESTA persona.
//   access: 'yes' (lo tiene) | 'no' (le falta) | 'missing' (la pantalla no existe en este departamento/área) | '' (el paso no pide acceso)
function buildActivity(def) {
    const steps = def.steps.map((st, i) => {
        const n = i + 1;
        const out = { kind: st.kind, title: t(`activities.${def.id}.s${n}.title`), text: t(`activities.${def.id}.s${n}.text`), access: '' };
        if (st.kind === 'system') {
            const s = state.screens.get(st.screen);
            out.screen = s || null; out.href = st.screen; out.access = s ? (s.allowed ? 'yes' : 'no') : 'missing';
        } else if (st.kind === 'bell') {
            out.tab = st.tab; out.access = bellAllowed(st.tab) ? 'yes' : 'no';
            out.label = t('main.pactBell', { tab: t(`main.pactBellTab_${st.tab}`) });
        } else if (st.kind === 'phone' && st.altScreen) {
            out.alt = state.screens.get(st.altScreen) || null;
        }
        return out;
    });
    const gated = steps.filter((s) => s.access === 'yes' || s.access === 'no');
    const have = gated.filter((s) => s.access === 'yes').length;
    // solo es de esta área si alguna de sus pantallas del sistema existe aquí (si no, solo quedaría la campana, que es de todas)
    const relevant = steps.some((s) => s.kind === 'system' && s.screen);
    return { id: def.id, icon: def.icon || 'bx-list-check', title: t(`activities.${def.id}.title`), where: t(`activities.${def.id}.where`), lead: t(`activities.${def.id}.lead`), steps, have, total: gated.length, relevant };
}
function buildAll() {
    state.screens = loadScreens();
    state.acts = state.defs.map(buildActivity).filter((a) => a.relevant);
}
const findAct = (id) => state.acts.find((a) => a.id === id) || null;
// Las pantallas de la actividad que la persona SÍ tiene, en el orden de los pasos y sin repetir: lo que recorre «Recorrer esta actividad»
function tourItems(act) {
    const seen = new Set();
    return act.steps.filter((s) => s.kind === 'system' && s.access === 'yes' && s.screen && !seen.has(s.screen.href) && seen.add(s.screen.href)).map((s) => ({ href: s.screen.href, label: s.screen.label, catLabel: s.screen.catLabel }));
}

// ----------------------------------------------------------------------------------------------------------------------------------------------- izquierda
function visibleActs() {
    const q = state.q.trim().toLowerCase();
    return state.acts
        .filter((a) => (state.showAll || a.have > 0) && (!q || `${a.title} ${a.where}`.toLowerCase().includes(q)))
        .sort((a, b) => Number(b.have > 0) - Number(a.have > 0)); // primero las que sí puede hacer (el orden del archivo se conserva dentro de cada grupo)
}
function listHtml() {
    const list = visibleActs();
    if (!list.length) {
        // tres razones distintas de que no salga nada: no hay actividades en esta área, ninguna usa sus accesos, o la búsqueda no coincide
        const reason = !state.acts.length ? 'main.pactNone' : (state.showAll || state.q.trim() ? 'main.pactNoMatch' : 'main.pactNoneMine');
        return `<p class="pp-empty">${esc(t(reason))}</p>`;
    }
    return list.map((a) => `<button type="button" class="pp-screen pact-item${state.sel === a.id ? ' on' : ''}${a.have ? '' : ' pa-locked'}" data-pact-act="${esc(a.id)}" data-help-key="pactActividad"><i class="bx ${esc(a.icon)}" aria-hidden="true"></i><span>${esc(a.title)}</span><small class="pact-count">${esc(t('main.pactOf', { n: a.have, m: a.total }))}</small></button>`).join('');
}
function renderList() { const box = $('pact-list'); if (box) box.innerHTML = listHtml(); }

// ------------------------------------------------------------------------------------------------------------------------------------------------ derecha
const accessTag = (access) => (access === 'yes'
    ? `<span class="pact-tag pact-yes"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.pactYes'))}</span>`
    : access === 'no'
        ? `<span class="pact-tag pact-no"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.pactNo'))}</span>`
        : `<span class="pact-tag pact-miss">${esc(t('main.pactNotHere'))}</span>`);
const askButton = (name, id) => (canAsk() ? `<button type="button" class="btn btn-secondary pa-ask" data-pact-ask="${esc(name)}" data-pact-for="${esc(id)}" data-help-key="paPedir">${esc(t('main.paAsk'))}</button>` : '');
const screenChip = (s) => `<span class="pact-chip"><i class="bx ${esc(s.icon)}" aria-hidden="true"></i><b>${esc(s.label)}</b><small>${esc(s.catLabel)}</small></span>`;

function stepHtml(act, st) {
    let extra = '';
    if (st.kind === 'system') {
        if (st.screen) {
            const actions = st.access === 'yes'
                ? `<span class="pact-acts"><button type="button" class="btn pp-tour" data-pact-tour="${esc(st.screen.href)}" data-help-key="ppRecorrer">${esc(t('main.rpTourScreen'))}</button><a class="btn btn-secondary pp-open" href="${esc(st.screen.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a></span>`
                : `<span class="pact-acts">${askButton(st.screen.label, act.id)}</span>`;
            extra = `<div class="pact-access">${screenChip(st.screen)}${accessTag(st.access)}${actions}</div>`;
        } else {
            extra = `<div class="pact-access">${accessTag('missing')}</div>`;
        }
    } else if (st.kind === 'bell') {
        extra = `<div class="pact-access"><span class="pact-chip"><i class="bx bx-bell" aria-hidden="true"></i><b>${esc(st.label)}</b></span>${accessTag(st.access)}${st.access === 'no' ? `<span class="pact-acts">${askButton(st.label, act.id)}</span>` : ''}</div>`;
    } else if (st.kind === 'phone' && st.alt) {
        extra = `<div class="pact-alt"><span>${esc(t('main.pactAlso'))}</span>${screenChip(st.alt)}${accessTag(st.alt.allowed ? 'yes' : 'no')}${st.alt.allowed ? `<a class="pa-link" href="${esc(st.alt.href)}">${esc(t('main.ppOpen'))}</a>` : ''}</div>`;
    }
    const locked = st.access === 'no';
    return `<li class="pact-step pact-k-${esc(st.kind)}${locked ? ' pact-lock' : ''}" data-help-key="pactPaso"><span class="pact-dot" aria-hidden="true"><i class="bx ${esc(KIND_ICON[st.kind] || 'bx-circle')}"></i></span>
        <div class="pact-body"><div class="pact-title"><b>${esc(st.title)}</b><span class="pact-tag pact-kind-${esc(st.kind)}">${esc(t(`main.pactKind_${st.kind}`))}</span></div><p>${esc(st.text)}</p>${extra}</div></li>`;
}
function needsHtml(act) {
    const seen = new Set();
    const rows = act.steps.filter((s) => (s.kind === 'system' && s.screen) || s.kind === 'bell').filter((s) => { const k = s.kind === 'bell' ? `bell:${s.tab}` : s.screen.href; return !seen.has(k) && seen.add(k); });
    return `<div class="pact-needs" id="pact-needs"><div class="pp-q">${esc(t('main.pactNeedsTitle'))}</div>${rows.map((s) => {
        const name = s.kind === 'bell' ? s.label : s.screen.label;
        const icon = s.kind === 'bell' ? 'bx-bell' : s.screen.icon;
        return `<div class="pact-need${s.access === 'no' ? ' pact-lock' : ''}"><i class="bx ${s.access === 'yes' ? esc(icon) : 'bx-lock-alt'}" aria-hidden="true"></i><span>${esc(name)}</span>${accessTag(s.access)}${s.access === 'no' ? askButton(name, act.id) : ''}</div>`;
    }).join('')}</div>`;
}
function actHtml(act) {
    const items = tourItems(act);
    const tour = items.length ? `<button type="button" class="btn pp-tour" data-pact-tour-all="${esc(act.id)}" data-help-key="pactRecorrer">${esc(t('main.pactTour', { n: items.length }))}</button>` : '';
    const needs = act.total ? `<button type="button" class="btn btn-secondary pact-needs-btn" data-pact-needs="1" aria-expanded="${state.needsOpen}" data-help-key="pactNecesito">${esc(state.needsOpen ? t('main.pactNeedsHide') : t('main.pactNeeds', { n: act.have, m: act.total }))}</button>` : '';
    return `<article class="pp-ficha pact-card" data-help-key="pactActividad"><header class="pp-fhead"><span class="pp-badge" aria-hidden="true"><i class="bx ${esc(act.icon)}"></i></span><div><h3>${esc(act.title)}</h3><div class="pp-path">${esc(act.where)} · ${esc(t('main.pactSteps', { n: act.steps.length }))}</div></div><span class="pact-head-acts">${tour}${needs}</span></header>
        <p class="pact-lead">${esc(act.lead)}</p>
        ${state.needsOpen ? needsHtml(act) : ''}
        <ol class="pact-steps">${act.steps.map((st) => stepHtml(act, st)).join('')}</ol>
        <p class="admin-hint pact-note">${esc(t('main.pactNote'))}</p></article>`;
}
function showAct(id) {
    const act = findAct(id);
    const box = $('pact-detail');
    if (!box) return;
    box.innerHTML = act ? actHtml(act) : `<p class="pp-pick">${esc(t('main.pactPick'))}</p>`;
}
function select(id) {
    state.sel = id;
    state.needsOpen = false;
    renderList();
    showAct(id);
    try { history.replaceState(null, '', id ? `#actividad=${encodeURIComponent(id)}` : location.pathname + location.search); } catch { /* sin historial */ }
}

function render() {
    $('pact-root').innerHTML = `<section class="pp-top" data-help-key="pactPagina">
        <div class="pp-head"><h2>${esc(t('main.pactTitle'))}</h2><p class="admin-hint">${esc(t('main.pactLead'))}</p></div>
        <div class="pp-wrap">
            <aside class="pp-side"><input class="so-fld pp-q-input" type="search" id="pact-q" value="${esc(state.q)}" placeholder="${esc(t('main.pactSearch'))}" aria-label="${esc(t('main.pactSearch'))}" data-help-key="ppBuscar">
                <label class="pa-lockchk" data-help-key="pactMostrar"><input type="checkbox" id="pact-showall"${state.showAll ? ' checked' : ''}> <span>${esc(t('main.pactShowAll'))}</span></label>
                <div class="pp-list" id="pact-list"></div></aside>
            <div class="pp-detail" id="pact-detail"><p class="pp-pick">${esc(t('main.pactPick'))}</p></div>
        </div></section>`;
    renderList();
}

document.addEventListener('click', (event) => {
    const root = $('pact-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const item = event.target.closest('[data-pact-act]'); if (item) { select(item.dataset.pactAct); return; }
    if (event.target.closest('[data-pact-needs]')) { state.needsOpen = !state.needsOpen; showAct(state.sel); return; }
    const all = event.target.closest('[data-pact-tour-all]');
    if (all) { const act = findAct(all.dataset.pactTourAll); if (act) Dashboard.startScreenTour(tourItems(act), 0); return; }
    const one = event.target.closest('[data-pact-tour]');
    if (one) { const s = state.screens.get(one.dataset.pactTour); if (s) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0); return; }
    const ask = event.target.closest('[data-pact-ask]');
    if (ask) { const act = findAct(ask.dataset.pactFor); Dashboard.openSupportRequest({ summary: t('main.pactAskSummary', { name: ask.dataset.pactAsk, activity: act ? act.title : '' }) }); }
});
document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'pact-q') { state.q = event.target.value; renderList(); }
});
document.addEventListener('change', (event) => {
    if (event.target && event.target.id === 'pact-showall') { state.showAll = event.target.checked; renderList(); }
});

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        try {
            const res = await fetch('data/support-activities.json', { cache: 'no-cache' });
            state.defs = res.ok ? ((await res.json()).activities || []) : [];
        } catch { state.defs = []; }
        buildAll();
        render();
        const m = /^#actividad=(.+)$/.exec(location.hash);
        if (m) {
            const id = decodeURIComponent(m[1]);
            if (findAct(id)) { if (!findAct(id).have) { state.showAll = true; render(); } select(id); }
        }
    } catch (err) {
        console.error('Por Actividad failed to initialize:', err);
    }
})();
})();
