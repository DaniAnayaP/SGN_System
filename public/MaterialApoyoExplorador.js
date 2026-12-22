// ---------------------------------------------------------------------------
// El explorador de pantallas que comparten Material de apoyo › Por Pantalla y › Por Acceso (Daniel, 2026-12-02: «Sí, sigue con Por Acceso»: el mismo marco aprobado en Por Pantalla). Cada hoja le pasa su configuración y los
// «ganchos» de lo que la distingue; todo lo demás es igual y vive aquí:
//   · el riel con los apartados del menú de la persona (uno abierto a la vez, con «tienes n de m»; las pantallas que NO tiene salen con candado, no escondidas) y el buscador;
//   · la vista de entrada, la de un APARTADO (tarjetas ✓/candado + «Recorrer todo este apartado») y la de una PANTALLA: ruta clicable, pasos en el espacio («Qué es», barra, filtros, botones, campos, columnas) con los textos del Modo
//     ayuda (ScreenExplain.js) y Anterior/Siguiente; una pantalla BLOQUEADA solo se nombra y se puede pedir por Soporte;
//   · «Ver recorrido completo» / «Recorrer todo este apartado» / «Recorrer lo que tengo» / «Recorrer lo nuevo» abren las pantallas de verdad (RecorridoPantalla.js) y, al terminar, omitir o con Esc, REGRESAN aquí al mismo apartado/
//     pantalla/paso con un aviso verde (meta.returnTo de Dashboard.startScreenTour);
//   · la dirección (#apartado=…, #pantalla=…&paso=2) guarda dónde está. No guarda nada en el servidor.
// Configuración (cfg): rootId, self (el .html de la hoja), active (id de su hoja en el menú, para la barra de puertas), titleKey, leadKey, pageHelpKey, lockToggle (casilla «Mostrar también lo que no tengo»),
//   startHtml(x) → la entrada, catBodyHtml(x, cat) → el cuerpo de un apartado (por omisión: una cuadrícula de tarjetas), onScreenShown(screen), onScreenRendered(screen, box) (ya dibujada la pantalla: agrega lo suyo debajo de los pasos), onReady(x).
// x = { state, t, esc, M, cardHtml, findScreen, findCat, canAsk, askButton, visible(cat), tourN() } para los ganchos.
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const M = window.MaterialMarco;
const esc = M.esc;

function create(cfg) {
    const SELF = cfg.self;
    const state = { cats: [], q: '', showLocked: true, openCat: '', sel: { type: 'start' }, paso: 0, info: null, steps: [], visited: new Set(), moreOpen: false, token: 0, banner: '', news: null, evalLocked: new Map() };
    // Evaluación de 15 preguntas (apagada por omisión): las pantallas que HOY están bloqueadas porque falta aprobar su evaluación obligatoria (href → su revisión); vacío si está apagada o no se pudo leer
    async function loadEvalLocked() {
        try {
            const res = await fetch('/api/business/material-eval/me', { credentials: 'include', cache: 'no-store' });
            const data = res.ok ? await res.json() : null;
            state.evalLocked = new Map(((data && data.enabled && data.items) || []).filter((i) => i.status === 'pending' && i.published && (i.mode === 'screen' || i.mode === 'system')).map((i) => [i.href, i]));
        } catch { state.evalLocked = new Map(); }
    }
    const evalPending = (s) => !s.allowed && state.evalLocked.has(s.href);

    // Los apartados del menú con sus pantallas: [{ id, label, icon, screens: [{ href, label, icon, allowed, catId, catLabel }] }] (sin esta misma hoja y sin repetidas).
    function loadTree() {
        const seen = new Set(); // dos entradas del menú pueden abrir la misma pantalla (p. ej. el grupo y su «Todos…»): se explica una sola vez
        return (Dashboard.getAreaAccessTree() || []).map((cat) => {
            // el nombre libre (un registro o análisis propio, un reporte guardado) viene en `label` y SIN clave de traducción: igual que el menú, gana el literal (t(undefined) tira un error y deja la pantalla en blanco)
            const catLabel = cat.label || t(cat.labelKey, cat.labelParams || {});
            const screens = [];
            (cat.submenu || []).forEach((s) => {
                if (!s.href || s.href.split('?')[0] === SELF || seen.has(s.href)) return;
                seen.add(s.href);
                screens.push({ href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt', allowed: !!s.allowed, catId: cat.id, catLabel });
            });
            screens.sort((a, b) => Number(b.allowed) - Number(a.allowed)); // primero las que sí tiene (el orden del menú se conserva dentro de cada grupo)
            return { id: cat.id, label: catLabel, icon: cat.icon || 'bx-folder', screens };
        }).filter((c) => c.screens.length);
    }
    const findScreen = (href) => { for (const c of state.cats) { const s = c.screens.find((x) => x.href === href); if (s) return s; } return null; };
    const findCat = (id) => state.cats.find((c) => c.id === id) || null;
    const canAsk = () => !!(Dashboard.hasNotificationTabPermission && Dashboard.hasNotificationTabPermission('soporte') && Dashboard.openSupportRequest);
    const visible = (cat) => cat.screens.filter((s) => state.showLocked || s.allowed);
    // A dónde vuelve el recorrido completo al terminar: la misma dirección de ahora + el aviso de regreso.
    const backTo = (o) => SELF + M.buildHash({ ...o, vuelta: o.vuelta || '1' });
    const askButton = (s, cls) => (canAsk() ? `<button type="button" class="btn ${cls || ''}" data-mp-ask="${esc(s.href)}" data-help-key="paPedir">${esc(t('main.paAsk'))}</button>` : '');

    // ------------------------------------------------------------------------------------------------------------------------------------------- el riel
    function railHtml() {
        const q = state.q.trim().toLowerCase();
        const home = `<button type="button" class="mp-home${state.sel.type === 'start' ? ' on' : ''}" data-mp-home data-help-key="mpInicio"><i class="bx bx-home-alt" aria-hidden="true"></i><span>${esc(t('main.mpStartTitle'))}</span></button>`;
        const blocks = state.cats.map((cat) => {
            const have = cat.screens.filter((s) => s.allowed).length;
            if (!state.showLocked && !have) return ''; // sin «mostrar lo que no tengo», un apartado sin nada activo no se dibuja (como en la barra lateral)
            const list = visible(cat).filter((s) => !q || `${s.label} ${cat.label}`.toLowerCase().includes(q));
            if (q && !list.length) return ''; // con búsqueda solo salen los apartados que coinciden
            const isOpen = !!q || state.openCat === cat.id;
            const catOn = state.sel.type === 'cat' && state.sel.id === cat.id;
            const screens = isOpen ? `<div class="mp-screens">${list.map((s) => {
                const on = state.sel.type === 'screen' && state.sel.href === s.href;
                return `<button type="button" class="mp-screen${on ? ' on' : ''}${s.allowed ? '' : ' locked'}" data-mp-screen="${esc(s.href)}" data-help-key="${s.allowed ? 'mpPantalla' : (evalPending(s) ? 'evBloqueada' : 'paBloqueada')}"${on ? ' aria-current="true"' : ''}${s.allowed ? '' : ` title="${esc(t(evalPending(s) ? 'main.evLockedTag' : 'main.paLocked'))}"`}><i class="bx ${s.allowed ? esc(s.icon) : 'bx-lock-alt'}" aria-hidden="true"></i><span>${esc(s.label)}</span></button>`;
            }).join('')}</div>` : '';
            return `<section class="mp-cat${isOpen ? ' open' : ''}"><button type="button" class="mp-cat-btn${catOn ? ' on' : ''}" data-mp-cat="${esc(cat.id)}" aria-expanded="${isOpen ? 'true' : 'false'}" data-help-key="mpApartado"><i class="bx ${esc(cat.icon)}" aria-hidden="true"></i><span>${esc(cat.label)}</span><small>${esc(t('main.paOf', { n: have, m: cat.screens.length }))}</small><i class="bx ${isOpen ? 'bx-chevron-up' : 'bx-chevron-down'} mp-chev" aria-hidden="true"></i></button>${screens}</section>`;
        }).join('');
        return home + (blocks || `<p class="pp-empty">${esc(t('main.ppNoScreens'))}</p>`);
    }
    function renderRail() { const box = $('mp-rail-list'); if (box) box.innerHTML = railHtml(); }

    // ------------------------------------------------------------------------------------------------------------------------------------ tarjetas
    function cardHtml(s, withCat) {
        const tag = s.allowed ? `<span class="mp-tag ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.mpHave'))}</span>` : `<span class="mp-tag"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t(evalPending(s) ? 'main.evLockedTag' : 'main.paLocked'))}</span>`;
        return `<button type="button" class="mp-card${s.allowed ? '' : ' locked'}" data-mp-screen="${esc(s.href)}" data-help-key="${s.allowed ? 'mpPantalla' : 'paBloqueada'}"><b><i class="bx ${s.allowed ? esc(s.icon) : 'bx-lock-alt'}" aria-hidden="true"></i><span>${esc(s.label)}</span></b>${withCat ? `<small>${esc(s.catLabel)}</small>` : ''}${tag}</button>`;
    }
    const tourN = () => Dashboard.tourScreenList().length;
    const x = { state, t, esc, M, cardHtml, findScreen, findCat, canAsk, askButton, visible, tourN, backTo };

    // ----------------------------------------------------------------------------------------------------------------------------- el espacio: apartado
    function defaultCatBody(cat) {
        const have = cat.screens.filter((s) => s.allowed).length;
        return `${have ? `<p class="admin-hint">${esc(t('main.mpCatIntro'))}</p>` : `<p class="pp-empty">${esc(t('main.paNoneHave'))}</p>`}<div class="mp-cards">${visible(cat).map((s) => cardHtml(s, false)).join('')}</div>`;
    }
    function catHtml(cat) {
        const have = cat.screens.filter((s) => s.allowed).length;
        const n = Dashboard.tourScreenList(cat.id).length; // las de Material de apoyo no se recorren: son la explicación misma
        return `<article class="mp-view" data-help-key="mpApartado">
            ${M.routeHtml([{ label: t(cfg.titleKey), attr: 'data-mp-home' }, { label: cat.label }])}
            <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${esc(cat.icon)}"></i></span><div class="mp-ftitle"><h3>${esc(cat.label)}</h3><span class="mp-sub">${esc(t('main.paCatSummary', { n: have, m: cat.screens.length }))}</span></div>
                ${n ? `<div class="mp-fact"><button type="button" class="btn" data-mp-tour-cat="${esc(cat.id)}" data-help-key="rpRecorrerApartado">${esc(t('main.mpCatTour', { n }))}</button></div>` : ''}</header>
            ${cfg.catBodyHtml ? cfg.catBodyHtml(x, cat) : defaultCatBody(cat)}</article>`;
    }

    // ----------------------------------------------------------------------------------------------------------------------------- el espacio: pantalla
    const routeFor = (s) => M.routeHtml([{ label: t(cfg.titleKey), attr: 'data-mp-home' }, { label: s.catLabel, attr: `data-mp-cat="${esc(s.catId)}"` }, { label: s.label }]);
    function headHtml(s, actions) {
        return `<header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${s.allowed ? esc(s.icon) : 'bx-lock-alt'}"></i></span><div class="mp-ftitle"><h3>${esc(s.label)}</h3>${s.allowed ? `<span class="mp-tag ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.mpHave'))}</span>` : `<span class="mp-tag"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t(evalPending(s) ? 'main.evLockedTag' : 'main.paLocked'))}</span>`}</div>${actions ? `<div class="mp-fact">${actions}</div>` : ''}</header>`;
    }
    const openLink = (s) => `<a class="btn btn-secondary" href="${esc(s.href)}" data-help-key="ppAbrir">${esc(t('main.mpOpen'))}</a>`;
    const loadingHtml = (s) => `<article class="mp-view">${routeFor(s)}${headHtml(s, '')}<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.ppReading', { name: s.label }))}</p></article>`;
    const failedHtml = (s) => `<article class="mp-view">${routeFor(s)}${headHtml(s, openLink(s))}<p class="pp-empty">${esc(t('main.ppReadFailed'))}</p></article>`;
    // Bloqueada por una evaluación obligatoria sin aprobar: se dice y se lleva a «Mis evaluaciones» (en lugar de «pedir el acceso»: el acceso ya lo tiene)
    const evalGo = (s) => `<a class="btn" href="MaterialApoyo-Evaluacion.html#href=${encodeURIComponent(s.href)}" data-help-key="evIr">${esc(t('main.evLockedGo'))}</a>`;
    const lockedHtml = (s) => (evalPending(s)
        ? `<article class="mp-view mp-lockedview" data-help-key="evBloqueada">${routeFor(s)}${headHtml(s, evalGo(s))}<p class="pa-lockmsg"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.evLockedMsg'))}</p></article>`
        : `<article class="mp-view mp-lockedview" data-help-key="paBloqueada">${routeFor(s)}${headHtml(s, askButton(s))}<p class="pa-lockmsg"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.paLockedMsg'))}</p></article>`);
    const stepBoxArgs = () => ({ info: state.info, steps: state.steps, i: state.paso, visited: state.visited, moreOpen: state.moreOpen });
    function screenHtml(s) {
        const tour = `<button type="button" class="btn" data-mp-tour="${esc(s.href)}" data-help-key="mpRecorrer">${esc(t('main.mpFullTour'))}</button>${openLink(s)}`;
        return `<article class="mp-view">${routeFor(s)}${headHtml(s, tour)}<div class="mp-stepbox" id="mp-stepbox" aria-live="polite">${M.stepBoxHtml(stepBoxArgs())}</div></article>`;
    }
    function renderStepBox() { const b = $('mp-stepbox'); if (b && state.info) b.innerHTML = M.stepBoxHtml(stepBoxArgs()); }

    // --------------------------------------------------------------------------------------------------------------------------------------- navegar
    // En pantalla angosta (celular) el riel y el espacio se apilan: al elegir algo, la explicación sube ARRIBA del riel (class has-sel) y la pantalla se desplaza hasta ella, para no tener que buscarla más abajo.
    const isNarrow = () => !!(window.matchMedia && window.matchMedia('(max-width: 900px)').matches);
    function showSpace(scroll) {
        const wrap = $('mp-wrap'); if (wrap) wrap.classList.toggle('has-sel', state.sel.type !== 'start');
        const sp = $('mp-space');
        if (scroll && isNarrow() && sp && sp.scrollIntoView) sp.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    function renderStart() { const sp = $('mp-space'); if (sp) sp.innerHTML = cfg.startHtml(x); }
    function selectStart(scroll = true) {
        state.token += 1; state.sel = { type: 'start' }; state.info = null;
        M.setHash('');
        renderRail(); renderStart();
        showSpace(scroll);
    }
    function selectCat(id, scroll = true) {
        const cat = findCat(id);
        if (!cat) { selectStart(scroll); return; }
        state.token += 1; state.info = null;
        // tocar el apartado ya elegido (y abierto) lo cierra en el riel; llegar a él desde otra cosa lo deja abierto
        state.openCat = state.sel.type === 'cat' && state.sel.id === id && state.openCat === id ? '' : id;
        state.sel = { type: 'cat', id };
        M.setHash(M.buildHash({ apartado: id }));
        renderRail();
        $('mp-space').innerHTML = catHtml(cat);
        showSpace(scroll);
    }
    async function selectScreen(href, paso = 1, scroll = true) {
        const s = findScreen(href);
        if (!s) { selectStart(scroll); return; }
        const token = ++state.token;
        state.sel = { type: 'screen', href }; state.openCat = s.catId; state.paso = 0; state.visited = new Set(); state.moreOpen = false; state.info = null; state.steps = [];
        renderRail();
        showSpace(scroll);
        const box = $('mp-space');
        if (!s.allowed) { M.setHash(M.buildHash({ pantalla: href })); box.innerHTML = lockedHtml(s); return; }
        box.innerHTML = loadingHtml(s);
        try {
            const info = await ScreenExplain.read(href);
            if (token !== state.token) return; // eligió otra mientras tanto
            state.info = info; state.steps = M.stepsOf(info);
            state.paso = Math.min(Math.max(paso - 1, 0), state.steps.length - 1);
            for (let k = 0; k <= state.paso; k += 1) state.visited.add(k); // al regresar de un recorrido en el paso 3, los pasos 1 y 2 ya se vieron
            if (cfg.onScreenShown) cfg.onScreenShown(s);
            M.setHash(M.buildHash({ pantalla: href, paso: state.paso + 1 }));
            box.innerHTML = screenHtml(s);
            if (cfg.onScreenRendered) cfg.onScreenRendered(s, box); // lo propio de cada hoja debajo de los pasos (p. ej. los «Documentos» de un análisis)
        } catch (err) {
            if (token !== state.token) return;
            console.warn(`${cfg.titleKey}: no se pudo leer`, href, err);
            M.setHash(M.buildHash({ pantalla: href }));
            box.innerHTML = failedHtml(s);
        }
    }
    function goStep(n) {
        if (!state.info || state.sel.type !== 'screen') return;
        state.paso = Math.min(Math.max(n, 0), state.steps.length - 1);
        state.visited.add(state.paso); state.moreOpen = false;
        renderStepBox();
        M.setHash(M.buildHash({ pantalla: state.sel.href, paso: state.paso + 1 }));
    }

    function render() {
        $(cfg.rootId).innerHTML = `<section class="mp-top" data-help-key="${esc(cfg.pageHelpKey)}">
            ${M.doorsHtml(cfg.active)}
            <div class="mp-head"><h2>${esc(t(cfg.titleKey))}</h2><p class="admin-hint">${esc(t(cfg.leadKey))}</p></div>
            <div id="mp-banner-slot">${state.banner ? M.bannerHtml(state.banner) : ''}</div>
            <div class="mp-wrap" id="mp-wrap">
                <aside class="mp-rail"><input class="so-fld mp-q-input" type="search" id="mp-q" value="${esc(state.q)}" placeholder="${esc(t('main.ppSearch'))}" aria-label="${esc(t('main.ppSearch'))}" data-help-key="ppBuscar">
                    ${cfg.lockToggle ? `<label class="pa-lockchk" data-help-key="paBloqueados"><input type="checkbox" id="mp-showlocked"${state.showLocked ? ' checked' : ''}> <span>${esc(t('main.paShowLocked'))}</span></label>` : ''}
                    <div class="mp-rail-list" id="mp-rail-list"></div></aside>
                <div class="mp-space" id="mp-space"></div>
            </div></section>`;
        renderRail();
    }

    document.addEventListener('click', (event) => {
        const root = $(cfg.rootId);
        if (!root || !event.target.closest || !root.contains(event.target)) return;
        const el = (sel) => event.target.closest(sel);
        if (el('[data-mp-close-banner]')) { state.banner = ''; const slot = $('mp-banner-slot'); if (slot) slot.innerHTML = ''; return; }
        if (el('[data-mp-home]')) { selectStart(); return; }
        const cat = el('[data-mp-cat]'); if (cat) { selectCat(cat.dataset.mpCat); return; }
        const scr = el('[data-mp-screen]'); if (scr) { selectScreen(scr.dataset.mpScreen); return; }
        const stp = el('[data-mp-step]'); if (stp) { goStep(Number(stp.dataset.mpStep)); return; }
        if (el('[data-mp-prev]')) { goStep(state.paso - 1); return; }
        if (el('[data-mp-next]')) { goStep(state.paso + 1); return; }
        if (el('[data-mp-more]')) { state.moreOpen = !state.moreOpen; renderStepBox(); return; }
        if (el('[data-mp-done]')) { const s = state.sel.type === 'screen' ? findScreen(state.sel.href) : null; if (s) selectCat(s.catId); else selectStart(); return; } // «Listo: elegir otra pantalla» = las pantallas de ese apartado
        // «Ver recorrido completo»: la abre de verdad y la explica encima (RecorridoPantalla.js); al terminar, omitir o con Esc regresa aquí, al mismo lugar
        const tour = el('[data-mp-tour]');
        if (tour) { const s = findScreen(tour.dataset.mpTour); if (s) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0, { returnTo: backTo({ pantalla: s.href, paso: state.paso + 1 }) }); return; }
        const tourCat = el('[data-mp-tour-cat]');
        if (tourCat) { Dashboard.startScreenTour(Dashboard.tourScreenList(tourCat.dataset.mpTourCat), 0, { returnTo: backTo({ apartado: tourCat.dataset.mpTourCat }) }); return; }
        if (el('[data-mp-tour-all]')) { Dashboard.startScreenTour(Dashboard.tourScreenList(), 0, { returnTo: backTo({ vuelta: 'todo' }) }); return; }
        if (el('[data-mp-tour-new]')) {
            const list = state.news ? state.news.news.filter((s) => findScreen(s.href)) : [];
            if (list.length) Dashboard.startScreenTour(list, 0, { news: true, scope: state.news.scope, returnTo: backTo({ vuelta: 'nuevo' }) });
            return;
        }
        const ask = el('[data-mp-ask]');
        if (ask) { const s = findScreen(ask.dataset.mpAsk); if (s) Dashboard.openSupportRequest({ summary: t('main.paAskSummary', { name: s.label, cat: s.catLabel }) }); }
    });
    document.addEventListener('input', (event) => {
        if (event.target && event.target.id === 'mp-q') { state.q = event.target.value; renderRail(); }
    });
    document.addEventListener('change', (event) => {
        if (!event.target || event.target.id !== 'mp-showlocked') return;
        state.showLocked = event.target.checked;
        renderRail();
        if (state.sel.type === 'cat') { const c = findCat(state.sel.id); if (c) $('mp-space').innerHTML = catHtml(c); } else if (state.sel.type === 'start') renderStart();
    });

    (async function init() {
        try {
            const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
            if (!role) return;
            await loadEvalLocked();
            state.cats = loadTree();
            const h = M.parseHash();
            // regresó de un recorrido completo: el aviso dice de qué (la dirección ya trae el mismo apartado/pantalla/paso)
            if (h.vuelta) {
                const s = h.pantalla ? findScreen(h.pantalla) : null;
                const c = !s && h.apartado ? findCat(h.apartado) : null;
                state.banner = s ? s.label : c ? c.label : t(h.vuelta === 'nuevo' ? 'main.mpNewName' : 'main.mpAllName');
            }
            render();
            // al cargar no se desplaza la pantalla (en celular el aviso de regreso queda a la vista, con la explicación justo debajo)
            if (h.pantalla && findScreen(h.pantalla)) selectScreen(h.pantalla, h.paso, false);
            else if (h.apartado && findCat(h.apartado)) selectCat(h.apartado, false);
            else selectStart(false); // también quita «vuelta» de la dirección: al recargar no vuelve a salir el aviso
            if (cfg.onReady) cfg.onReady(x);
        } catch (err) {
            console.error(`${cfg.titleKey} failed to initialize:`, err);
        }
    })();
    return x;
}

window.MaterialExplorador = { create };
})();
