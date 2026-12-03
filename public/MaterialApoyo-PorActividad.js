// ---------------------------------------------------------------------------
// Material de apoyo › «Por Actividad» (Daniel, 2026-12-02: «por acceso, por actividad, por pantalla… siempre que le dé clic me explique todo lo que tengo activo según lo que seleccione»; pieza 4 del orden aprobado) y, después,
// «Sí, sigue con Por Actividad»: el mismo marco aprobado de Por Pantalla y Por Acceso. SOLO cambia la forma: las actividades, los textos, los accesos y los recorridos son los mismos.
//   · Una ACTIVIDAD es algo que la persona hace en su trabajo y cruza varias pantallas («levantar la temperatura de un refrigerador»). A la izquierda se elige una; a la derecha se explica paso a paso, EN el espacio.
//   · Cada paso es de una clase: físico (con las manos, sin sistema), celular (el QR o la App; si hay una pantalla de «QR's» que lo hace desde la computadora, se muestra), sistema (una pantalla del menú) o campana (una pestaña
//     de la campana). Los de sistema y campana dicen si la persona TIENE el acceso o le falta (candado + «Pedir este acceso» por Soporte): se calcula con su árbol (Dashboard.getAreaAccessTree y la pestaña de la campana).
//   · La ENTRADA «Empieza por aquí» muestra cada actividad con la barra de cuántos de sus accesos tiene.
//   · «Recorrer esta actividad» abre en cadena, con el recorrido por dentro (3a), las pantallas de la actividad que SÍ tiene y, al terminar, omitir o con Esc, REGRESA aquí al mismo paso con un aviso verde (meta.returnTo de
//     Dashboard.startScreenTour); «Ver los accesos que necesito (3 de 4)» lista lo que necesita y lo que le falta. La dirección (#actividad=…&paso=2) guarda dónde está.
//   · Las actividades base las escribe SGN en public/data/support-activities.json (los textos en i18n: activities.<id>.*). Las que el cliente agregue por su cuenta NO están todavía. No guarda nada.
//   · Solo salen las actividades que usan alguna pantalla del departamento/área elegido, y por defecto solo las que usan algún acceso de la persona (la casilla muestra también las demás).
// El marco (puertas, ruta, aviso de regreso, pasos y dirección) es de MaterialApoyoMarco.js, el mismo de Por Pantalla y Por Acceso.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const M = window.MaterialMarco;
const esc = M.esc;
const SELF = 'MaterialApoyo-PorActividad.html';
const KIND_ICON = { physical: 'bx-walk', phone: 'bx-mobile-alt', system: 'bx-window-alt', bell: 'bx-bell' };
const state = { q: '', showAll: false, defs: [], screens: new Map(), acts: [], sel: '', paso: 0, visited: new Set(), needsOpen: false, banner: '' };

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
// A dónde vuelve un recorrido al terminar: la misma dirección de ahora + el aviso de regreso.
const backTo = (o) => SELF + M.buildHash({ ...o, vuelta: o.vuelta || '1' });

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

// ----------------------------------------------------------------------------------------------------------------------------------------------- el riel
function visibleActs() {
    const q = state.q.trim().toLowerCase();
    return state.acts
        .filter((a) => (state.showAll || a.have > 0) && (!q || `${a.title} ${a.where}`.toLowerCase().includes(q)))
        .sort((a, b) => Number(b.have > 0) - Number(a.have > 0)); // primero las que sí puede hacer (el orden del archivo se conserva dentro de cada grupo)
}
// tres razones distintas de que no salga nada: no hay actividades en esta área, ninguna usa sus accesos, o la búsqueda no coincide
const emptyKey = () => (!state.acts.length ? 'main.pactNone' : (state.showAll || state.q.trim() ? 'main.pactNoMatch' : 'main.pactNoneMine'));
function railItem(a) {
    const on = state.sel === a.id;
    return `<button type="button" class="mp-screen pact-item${on ? ' on' : ''}${a.have ? '' : ' locked'}" data-pact-act="${esc(a.id)}" data-help-key="pactActividad" title="${esc(a.title)}"${on ? ' aria-current="true"' : ''}><i class="bx ${esc(a.icon)}" aria-hidden="true"></i><span>${esc(a.title)}</span><small class="pact-count">${esc(t('main.pactOf', { n: a.have, m: a.total }))}</small></button>`;
}
function railHtml() {
    const list = visibleActs();
    const home = `<button type="button" class="mp-home${state.sel ? '' : ' on'}" data-pact-home data-help-key="pactInicio"><i class="bx bx-home-alt" aria-hidden="true"></i><span>${esc(t('main.mpStartTitle'))}</span></button>`;
    return home + (list.length ? list.map(railItem).join('') : `<p class="pp-empty">${esc(t(emptyKey()))}</p>`);
}
function renderRail() { const box = $('pact-rail-list'); if (box) box.innerHTML = railHtml(); }

// ------------------------------------------------------------------------------------------------------------------------------------ el espacio: entrada
function cardHtml(a) {
    const pct = a.total ? Math.round((100 * a.have) / a.total) : 0;
    return `<button type="button" class="mp-card${a.have ? '' : ' locked'}" data-pact-act="${esc(a.id)}" data-help-key="pactActividad"><b><i class="bx ${esc(a.icon)}" aria-hidden="true"></i><span>${esc(a.title)}</span></b><small>${esc(a.where)}</small><small>${esc(t('main.pactOf', { n: a.have, m: a.total }))}</small><span class="mp-bar" aria-hidden="true"><span style="width:${pct}%"></span></span></button>`;
}
function startHtml() {
    const list = visibleActs();
    const mine = state.acts.filter((a) => a.have > 0).length;
    const intro = state.acts.length ? `<p class="admin-hint">${esc(t('main.pactStartLead', { n: mine, m: state.acts.length }))}</p>` : '';
    const body = list.length ? `<div class="mp-cards">${list.map(cardHtml).join('')}</div>` : `<p class="pp-empty">${esc(t(emptyKey()))}</p>`;
    return `<section class="mp-start" data-help-key="pactInicio"><h3>${esc(t('main.mpStartTitle'))}</h3>
        <div class="mp-block"><h4>${esc(t('main.pactCoverTitle'))}</h4>${intro}${body}</div>
        <p class="admin-hint">${esc(t('main.pactPick'))}</p></section>`;
}

// ------------------------------------------------------------------------------------------------------------------------- el espacio: una actividad
const accessTag = (access) => (access === 'yes'
    ? `<span class="pact-tag pact-yes"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.pactYes'))}</span>`
    : access === 'no'
        ? `<span class="pact-tag pact-no"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.pactNo'))}</span>`
        : `<span class="pact-tag pact-miss">${esc(t('main.pactNotHere'))}</span>`);
const askButton = (name, id) => (canAsk() ? `<button type="button" class="btn btn-secondary pa-ask" data-pact-ask="${esc(name)}" data-pact-for="${esc(id)}" data-help-key="paPedir">${esc(t('main.paAsk'))}</button>` : '');
const screenChip = (s) => `<span class="pact-chip"><i class="bx ${esc(s.icon)}" aria-hidden="true"></i><b>${esc(s.label)}</b><small>${esc(s.catLabel)}</small></span>`;

// Lo que el paso agrega a su texto: la pantalla del sistema (con si la tiene), la campana o la pantalla de QR's que lo hace desde la computadora.
function stepExtraHtml(act, st) {
    if (st.kind === 'system') {
        if (!st.screen) return `<div class="pact-access">${accessTag('missing')}</div>`;
        const actions = st.access === 'yes'
            ? `<span class="pact-acts"><button type="button" class="btn" data-pact-tour="${esc(st.screen.href)}" data-help-key="ppRecorrer">${esc(t('main.rpTourScreen'))}</button><a class="btn btn-secondary" href="${esc(st.screen.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a></span>`
            : `<span class="pact-acts">${askButton(st.screen.label, act.id)}</span>`;
        return `<div class="pact-access">${screenChip(st.screen)}${accessTag(st.access)}${actions}</div>`;
    }
    if (st.kind === 'bell') {
        return `<div class="pact-access"><span class="pact-chip"><i class="bx bx-bell" aria-hidden="true"></i><b>${esc(st.label)}</b></span>${accessTag(st.access)}${st.access === 'no' ? `<span class="pact-acts">${askButton(st.label, act.id)}</span>` : ''}</div>`;
    }
    if (st.kind === 'phone' && st.alt) {
        return `<div class="pact-alt"><span>${esc(t('main.pactAlso'))}</span>${screenChip(st.alt)}${accessTag(st.alt.allowed ? 'yes' : 'no')}${st.alt.allowed ? `<a class="pa-link" href="${esc(st.alt.href)}">${esc(t('main.ppOpen'))}</a>` : ''}</div>`;
    }
    return '';
}
// La barra de pasos + la tarjeta del paso elegido (el marco compartido).
function stepBoxHtml(act) {
    const st = act.steps[state.paso];
    return M.stepFrameHtml({
        pills: act.steps.map((s) => ({ label: s.title, title: s.title })), i: state.paso, visited: state.visited,
        kicker: t('main.mpStepOf', { i: state.paso + 1, n: act.steps.length }),
        titleHtml: `<span class="pact-dot pact-kind-${esc(st.kind)}${st.access === 'no' ? ' pact-lock' : ''}" aria-hidden="true"><i class="bx ${esc(KIND_ICON[st.kind] || 'bx-circle')}"></i></span><span class="pact-stitle">${esc(st.title)}</span><span class="pact-tag pact-kind-${esc(st.kind)}">${esc(t(`main.pactKind_${st.kind}`))}</span>`,
        bodyHtml: `<p class="mp-lead">${esc(st.text)}</p>${stepExtraHtml(act, st)}`,
        done: { label: t('main.pactDone'), attr: 'data-pact-done' },
        help: { pills: 'pactPasos', card: 'pactPaso', prev: 'pactAnterior', next: 'pactSiguiente' },
    });
}
function needsHtml(act) {
    const seen = new Set();
    const rows = act.steps.filter((s) => (s.kind === 'system' && s.screen) || s.kind === 'bell').filter((s) => { const k = s.kind === 'bell' ? `bell:${s.tab}` : s.screen.href; return !seen.has(k) && seen.add(k); });
    return `<div class="pact-needs" id="pact-needs"><div class="mp-q">${esc(t('main.pactNeedsTitle'))}</div>${rows.map((s) => {
        const name = s.kind === 'bell' ? s.label : s.screen.label;
        const icon = s.kind === 'bell' ? 'bx-bell' : s.screen.icon;
        return `<div class="pact-need${s.access === 'no' ? ' pact-lock' : ''}"><i class="bx ${s.access === 'yes' ? esc(icon) : 'bx-lock-alt'}" aria-hidden="true"></i><span>${esc(name)}</span>${accessTag(s.access)}${s.access === 'no' ? askButton(name, act.id) : ''}</div>`;
    }).join('')}</div>`;
}
function actHtml(act) {
    const items = tourItems(act);
    const tour = items.length ? `<button type="button" class="btn" data-pact-tour-all="${esc(act.id)}" data-help-key="pactRecorrer">${esc(t('main.pactTour', { n: items.length }))}</button>` : '';
    const needs = act.total ? `<button type="button" class="btn btn-secondary" data-pact-needs="1" aria-expanded="${state.needsOpen}" data-help-key="pactNecesito">${esc(state.needsOpen ? t('main.pactNeedsHide') : t('main.pactNeeds', { n: act.have, m: act.total }))}</button>` : '';
    return `<article class="mp-view" data-help-key="pactActividad">
        ${M.routeHtml([{ label: t('main.pactTitle'), attr: 'data-pact-home' }, { label: act.title }], 'pactRuta')}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${esc(act.icon)}"></i></span><div class="mp-ftitle"><h3>${esc(act.title)}</h3><span class="mp-sub">${esc(act.where)} · ${esc(t('main.pactSteps', { n: act.steps.length }))}</span></div>${tour || needs ? `<div class="mp-fact">${tour}${needs}</div>` : ''}</header>
        <p class="mp-lead">${esc(act.lead)}</p>
        ${state.needsOpen ? needsHtml(act) : ''}
        <div class="mp-stepbox pact-flow" id="mp-stepbox" aria-live="polite">${stepBoxHtml(act)}</div>
        <p class="admin-hint pact-note">${esc(t('main.pactNote'))}</p></article>`;
}

// ---------------------------------------------------------------------------------------------------------------------------------------- navegar
// En pantalla angosta (celular) el riel y el espacio se apilan: al elegir algo, la explicación sube ARRIBA del riel (class has-sel) y la pantalla se desplaza hasta ella.
const isNarrow = () => !!(window.matchMedia && window.matchMedia('(max-width: 900px)').matches);
function showSpace(scroll) {
    const wrap = $('pact-wrap'); if (wrap) wrap.classList.toggle('has-sel', !!state.sel);
    const sp = $('pact-space');
    if (scroll && isNarrow() && sp && sp.scrollIntoView) sp.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function renderSpace() {
    const box = $('pact-space'); if (!box) return;
    const act = state.sel ? findAct(state.sel) : null;
    if (!act) state.sel = '';
    box.innerHTML = act ? actHtml(act) : startHtml();
}
function selectStart(scroll = true) {
    state.sel = ''; state.needsOpen = false;
    M.setHash('');
    renderRail(); renderSpace(); showSpace(scroll);
}
function selectAct(id, paso = 1, scroll = true) {
    const act = findAct(id);
    if (!act) { selectStart(scroll); return; }
    state.sel = id; state.needsOpen = false;
    state.paso = Math.min(Math.max(paso - 1, 0), act.steps.length - 1);
    state.visited = new Set(); for (let k = 0; k <= state.paso; k += 1) state.visited.add(k); // al regresar de un recorrido en el paso 3, los pasos 1 y 2 ya se vieron
    M.setHash(M.buildHash({ actividad: id, paso: state.paso + 1 }));
    renderRail(); renderSpace(); showSpace(scroll);
}
function goStep(n) {
    const act = findAct(state.sel); if (!act) return;
    state.paso = Math.min(Math.max(n, 0), act.steps.length - 1);
    state.visited.add(state.paso);
    const box = $('mp-stepbox'); if (box) box.innerHTML = stepBoxHtml(act);
    M.setHash(M.buildHash({ actividad: act.id, paso: state.paso + 1 }));
}

function render() {
    $('pact-root').innerHTML = `<section class="mp-top" data-help-key="pactPagina">
        ${M.doorsHtml('cat-material-apoyo-por-actividad')}
        <div class="mp-head"><h2>${esc(t('main.pactTitle'))}</h2><p class="admin-hint">${esc(t('main.pactLead'))}</p></div>
        <div id="pact-banner-slot">${state.banner ? M.bannerHtml(state.banner) : ''}</div>
        <div class="mp-wrap" id="pact-wrap">
            <aside class="mp-rail"><input class="so-fld mp-q-input" type="search" id="pact-q" value="${esc(state.q)}" placeholder="${esc(t('main.pactSearch'))}" aria-label="${esc(t('main.pactSearch'))}" data-help-key="ppBuscar">
                <label class="pa-lockchk" data-help-key="pactMostrar"><input type="checkbox" id="pact-showall"${state.showAll ? ' checked' : ''}> <span>${esc(t('main.pactShowAll'))}</span></label>
                <div class="mp-rail-list" id="pact-rail-list"></div></aside>
            <div class="mp-space" id="pact-space"></div>
        </div></section>`;
    renderRail();
}

document.addEventListener('click', (event) => {
    const root = $('pact-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const el = (sel) => event.target.closest(sel);
    if (el('[data-mp-close-banner]')) { state.banner = ''; const slot = $('pact-banner-slot'); if (slot) slot.innerHTML = ''; return; }
    if (el('[data-pact-home]')) { selectStart(); return; }
    const item = el('[data-pact-act]'); if (item) { selectAct(item.dataset.pactAct); return; }
    const stp = el('[data-mp-step]'); if (stp) { goStep(Number(stp.dataset.mpStep)); return; }
    if (el('[data-mp-prev]')) { goStep(state.paso - 1); return; }
    if (el('[data-mp-next]')) { goStep(state.paso + 1); return; }
    if (el('[data-pact-done]')) { selectStart(); return; } // «Listo: elegir otra actividad» = la entrada
    if (el('[data-pact-needs]')) { state.needsOpen = !state.needsOpen; renderSpace(); return; }
    // «Recorrer esta actividad»: abre de verdad sus pantallas en cadena y las explica encima (RecorridoPantalla.js); al terminar, omitir o con Esc regresa aquí, al mismo paso
    const all = el('[data-pact-tour-all]');
    if (all) { const act = findAct(all.dataset.pactTourAll); if (act) Dashboard.startScreenTour(tourItems(act), 0, { returnTo: backTo({ actividad: act.id, paso: state.paso + 1 }) }); return; }
    // una sola pantalla de la actividad: el aviso de regreso dice de cuál fue
    const one = el('[data-pact-tour]');
    if (one) { const s = state.screens.get(one.dataset.pactTour); if (s && state.sel) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0, { returnTo: backTo({ actividad: state.sel, paso: state.paso + 1, vuelta: s.href }) }); return; }
    const ask = el('[data-pact-ask]');
    if (ask) { const act = findAct(ask.dataset.pactFor); Dashboard.openSupportRequest({ summary: t('main.pactAskSummary', { name: ask.dataset.pactAsk, activity: act ? act.title : '' }) }); }
});
document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'pact-q') { state.q = event.target.value; renderRail(); }
});
document.addEventListener('change', (event) => {
    if (!event.target || event.target.id !== 'pact-showall') return;
    state.showAll = event.target.checked;
    renderRail();
    if (!state.sel) renderSpace(); // en la entrada, las tarjetas siguen a la casilla
});
// El departamento/área de arriba cambió: las actividades y los accesos son otros
document.addEventListener('dashboard:area-changed', () => {
    if (!$('pact-root') || !$('pact-root').innerHTML) return;
    buildAll();
    if (!findAct(state.sel)) state.sel = '';
    render(); renderSpace(); showSpace(false);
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
        const h = M.parseHash();
        const act = h.actividad ? findAct(h.actividad) : null;
        if (act && !act.have) state.showAll = true; // la dirección apunta a una que no puede hacer: que salga en la lista
        // regresó de un recorrido: el aviso dice de qué (una pantalla suelta o toda la actividad); la dirección ya trae la misma actividad y paso
        if (h.vuelta && act) { const s = state.screens.get(h.vuelta); state.banner = s ? s.label : act.title; }
        render();
        // al cargar no se desplaza la pantalla (en celular el aviso de regreso queda a la vista, con la explicación justo debajo)
        if (act) selectAct(act.id, h.paso, false);
        else selectStart(false); // también quita «vuelta» de la dirección: al recargar no vuelve a salir el aviso
    } catch (err) {
        console.error('Por Actividad failed to initialize:', err);
    }
})();
})();
