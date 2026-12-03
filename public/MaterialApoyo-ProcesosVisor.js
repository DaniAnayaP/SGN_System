// ---------------------------------------------------------------------------
// Material de apoyo › Nuestros Procesos: el visor de procesos (Daniel, 2026-12-02: «Me encanta [Nuestros Procesos]… aquí también agregar cuándo son alertas, avisos, autorizaciones, soporte… que se vea ese flujo y decisiones»;
// «muéstrame el mockup como un diagrama de flujo… como quién ejecuta, qué hace, en lo vertical y lo horizontal»; «Sí a las recomendaciones»).
//   · Un PROCESO es lo que la persona hace de principio a fin: pasos físicos (con las manos), pasos del sistema (una pantalla del menú o el celular), decisiones (con su Sí y su No y QUIÉN decide: el sistema, una persona
//     o quien está en el lugar) y los avisos del sistema que ocurren en el camino (autorización, alerta, aviso, soporte), que se ELIGEN de una lista y llevan a su propio recorrido.
//   · Dos vistas del mismo proceso: «Paso a paso» (de arriba hacia abajo, con ✓/🔒 por pantalla y «Pedir este acceso») y «Diagrama de flujo» con carriles (quién ejecuta / qué hace), en columnas o en filas.
//     El diagrama sale SOLO de los pasos (MaterialApoyoDiagrama.js): quien escribe un proceso no dibuja nada. Tocar un cuadro del diagrama lleva a ese paso.
//   · «Paso a paso» se ve de dos maneras (Daniel, 2026-12-02: «Sí, sigue con Nuestros Procesos» → «Un paso a la vez + Todos los pasos»): UN PASO A LA VEZ (lo normal: el mismo marco de Por Actividad, con la barra de pasos con palomita, la tarjeta
//     del paso y Anterior / Siguiente; en el último, «Listo: elegir otro proceso») o TODOS LOS PASOS (la línea de tiempo de siempre). El regreso de un recorrido vuelve al MISMO paso y a la misma manera de verlo (#…&paso=…&lista=1).
//   · Los procesos los escribe SGN con el cliente en public/data/support-processes.json (los textos, en i18n: processes.*). Hoy hay dos de ejemplo («Recibir un activo nuevo» y «Levantar la temperatura de un refrigerador») y los
//     cuatro avisos que el sistema ya hace. Los del cliente (que él mismo escriba) NO están todavía. No guarda nada.
//   · Solo salen los procesos que usan alguna pantalla del departamento/área elegido; los avisos del sistema salen siempre.
//   · Es el MISMO marco de Por Pantalla y Por Acceso (MaterialApoyoMarco.js): puertas, riel, ruta, aviso verde de regreso de un recorrido. Debajo queda la biblioteca de archivos, ahora llamada «Documentos».
//   · Una tercera pestaña, «Por puesto», SOLO para el administrador del cliente (Daniel, 2026-12-02: «Sí, empieza con el diagrama por puesto»): el mismo proceso con el carril = el puesto y las personas que lo ocupan, con lo que cada
//     puesto y cada persona TIENE de verdad (lo pide al servidor al abrirla: POST /api/business/process-positions). Se mira por puesto, por persona o por acceso; los huecos («nadie puede hacer este paso») salen en una lista con el botón
//     que lleva a donde se arregla. Todo lo decide MaterialApoyoPuestos.js; aquí solo se dibuja y se guarda en qué estado va la vista. No guarda nada.
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const M = window.MaterialMarco;
const D = window.MaterialDiagrama;
const PS_API = () => window.MaterialPuestos;
const esc = M.esc;
const $ = (id) => document.getElementById(id);
const SELF = 'MaterialApoyo-Procesos.html';
const U = (k, p) => t(`processes.ui.${k}`, p);
const PS = (k, p) => t(`processes.pos.${k}`, p);
const KIND_ICON = { start: 'bx-flag', physical: 'bx-walk', system: 'bx-window-alt', phone: 'bx-mobile-alt', decision: 'bx-help-circle', notice: 'bx-bell', auto: 'bx-cog', person: 'bx-user' };
const NOTICE_ICON = { authorization: 'bx-check-shield', alert: 'bx-error-circle', aviso: 'bx-bell', support: 'bx-support' };
const state = { q: '', procs: [], notices: [], screens: new Map(), sel: { type: 'start', id: '' }, view: 'pasos', orient: 'columns', hi: '', list: false, seen: new Set(), memo: null, banner: '', zoom: 1, full: false,
    pos: { mode: 'puesto', person: '', access: '', step: '', data: null, status: 'idle', key: '', seq: 0 },
    all: { mode: 'puesto', person: '', access: '', onlyAccess: true, showIdle: false, display: 'matrix', step: '', proc: '' } }; // proc = el único proceso que se muestra ('' = todos) // «Todo el cliente»: comparte con «Por puesto» lo que pidió al servidor (state.pos.data), pero lleva su propia mirada y sus filtros
const ZOOM_MIN = 0.25, ZOOM_MAX = 2, ZOOM_STEP = 1.25;

// El texto de i18n o '' si no está (Dashboard.t devuelve la clave cuando falta)
const opt = (key) => { const v = t(key); return v === key ? '' : v; };
const tx = (pid, sid, k) => opt(`processes.${pid}.${sid}.${k}`);

// ---- lo que la persona tiene -----------------------------------------------------------------------------------------------------------------------------------------
// href → { href, label, icon, allowed, catLabel, path }: todas las pantallas del departamento/área elegido, con si esta persona las tiene (si una está repetida, gana la que sí tiene)
function loadScreens() {
    const map = new Map();
    (Dashboard.getAreaAccessTree() || []).forEach((cat) => {
        const catLabel = cat.label || t(cat.labelKey, cat.labelParams || {}); // el nombre libre (un registro o análisis propio) viene en `label` y SIN clave de traducción: gana el literal
        (cat.submenu || []).forEach((s) => {
            const prev = map.get(s.href);
            if (prev && (prev.allowed || !s.allowed)) return;
            map.set(s.href, { href: s.href, label: s.label || t(s.labelKey, s.labelParams || {}), icon: s.icon || 'bx-window-alt', allowed: !!s.allowed, catLabel, path: `${cat.id}/${s.id}` }); // path = la ruta que usan los permisos (apartado/pantalla)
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
    if (o.all) { // «Todo el cliente»: #todo=1&mirada=persona&persona=ID&acceso=href&solo=0&puestos=todos
        p.set('todo', '1');
        const a = o.all;
        if (a.mode && a.mode !== 'puesto') p.set('mirada', a.mode);
        if (a.mode === 'persona' && a.person) p.set('persona', a.person);
        if (a.mode === 'acceso' && a.access) p.set('acceso', a.access);
        if (!a.onlyAccess) p.set('solo', '0');
        if (a.showIdle) p.set('puestos', 'todos');
        if (a.display === 'diagram') { p.set('ver', 'diagrama'); if (o.orient === 'rows') p.set('orient', 'filas'); }
        if (a.proc) p.set('filtro', a.proc);
    } else if (o.id) {
        p.set('proceso', o.id);
        if (o.view === 'diagrama' || o.view === 'puesto') {
            p.set('vista', o.view); if (o.orient === 'rows') p.set('orient', 'filas');
            if (o.view === 'puesto') { if (o.mode && o.mode !== 'puesto') p.set('mirada', o.mode); if (o.mode === 'persona' && o.person) p.set('persona', o.person); if (o.mode === 'acceso' && o.access) p.set('acceso', o.access); }
        }
        if (o.hi) p.set('paso', o.hi);
        if (o.list && (!o.view || o.view === 'pasos')) p.set('lista', '1'); // «Todos los pasos»; sin esto es «Un paso a la vez»
    }
    if (o.vuelta) p.set('vuelta', '1');
    const s = p.toString();
    return s ? `#${s}` : '';
}
const cur = (extra) => ({ id: state.sel.type === 'proc' ? state.sel.id : '', all: state.sel.type === 'all' ? state.all : null, view: state.view, orient: state.orient, hi: state.hi, list: state.list, mode: state.pos.mode, person: state.pos.person, access: state.pos.access, ...(extra || {}) });
const here = () => hashOf(cur());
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
    const home = `<button type="button" class="mp-home${state.sel.type === 'start' ? ' on' : ''}" data-np-home data-help-key="npInicio"><i class="bx bx-home-alt" aria-hidden="true"></i><span>${esc(U('startTitle'))}</span></button>`;
    const block = (titleKey, list) => (list.length ? `<section class="mp-cat open np-group"><div class="np-group-title">${esc(U(titleKey))}</div>${list.map(railItem).join('')}</section>` : '');
    const body = block('railProcesses', procs) + block('railNotices', notices);
    const everyone = canAll() ? `<button type="button" class="mp-screen np-item np-all-item${state.sel.type === 'all' ? ' on' : ''}" data-np-all data-help-key="npTodoRail"${state.sel.type === 'all' ? ' aria-current="true"' : ''}><i class="bx bx-grid-alt" aria-hidden="true"></i><span>${esc(PS('all_title'))}</span><small class="np-sub">${esc(PS('all_rail'))}</small></button>` : '';
    return home + everyone + (body || `<p class="pp-empty">${esc(U(q ? 'noMatch' : 'noneHere'))}</p>`);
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
    const everyone = canAll() ? `<div class="mp-block"><h4>${esc(PS('all_startTitle'))}</h4><div class="mp-cards"><button type="button" class="mp-card" data-np-all data-help-key="npTodoRail"><b><i class="bx bx-grid-alt" aria-hidden="true"></i><span>${esc(PS('all_title'))}</span></b><small>${esc(PS('all_startText'))}</small><span class="mp-tag">${esc(PS('tabHint'))}</span></button></div></div>` : '';
    return `<section class="mp-start" data-help-key="npInicio"><h3>${esc(U('startTitle'))}</h3><p class="admin-hint">${esc(U('startLead'))}</p><div class="mp-startgrid np-startgrid">${procs}${notices}${everyone}</div></section>`;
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
        const btns = list.map((k) => { const f = noticeFlow(k); return f ? `<button type="button" class="np-notice" data-np-notice="${esc(f.id)}" data-help-key="npAviso"><i class="bx ${esc(NOTICE_ICON[k] || 'bx-bell')}" aria-hidden="true"></i><span>${esc(U(`notice_${k}`))}</span><em>${esc(U('noticeSee'))}&nbsp;›</em></button>` : ''; }).join('');
        if (btns) extra += `<div class="np-notices">${btns}</div>`;
    }
    return extra;
}
// el color del círculo: cada aviso del sistema con el suyo
function toneOf(st) {
    const first = Array.isArray(st.notice) ? st.notice[0] : st.notice;
    return st.kind === 'notice' ? (D.NOTICE_TONE[first] || 'sup') : (st.tone || (st.kind === 'person' ? st.lane : ''));
}
function stepHtml(p, st) {
    const kind = st.side ? 'lateral' : st.kind;
    const tone = toneOf(st);
    return `<li class="np-step np-k-${esc(st.kind)}${st.side ? ' np-lateral' : ''}${state.hi === st.id ? ' on' : ''}" id="np-s-${esc(st.id)}" data-help-key="npPaso"${tone ? ` data-tone="${esc(tone)}"` : ''}>
        <span class="np-dot" aria-hidden="true"><i class="bx ${esc(KIND_ICON[st.kind] || 'bx-circle')}"></i></span>
        <div class="np-body"><div class="np-title"><span class="np-num">${st.n}</span><b>${esc(st.title)}</b><span class="mp-tag np-kind">${esc(U(`kind_${kind}`))}</span></div>${st.text ? `<p>${esc(st.text)}</p>` : ''}${stepExtra(p, st)}</div></li>`;
}
function stepsHtml(p) { return `<ol class="np-steps">${p.steps.map((st) => stepHtml(p, st)).join('')}</ol>`; }

// «Un paso a la vez» (el marco de Por Actividad): la barra de pasos con palomita + la tarjeta del paso + Anterior / Siguiente. Es lo normal de «Paso a paso»; «Todos los pasos» es la línea de tiempo de arriba.
const oneMode = () => state.view === 'pasos' && !state.list;
const stepIndex = (p) => Math.max(0, p.steps.findIndex((s) => s.id === state.hi)); // el paso elegido (el primero si no hay o ya no existe)
// En «un paso a la vez» siempre hay un paso elegido. Los de antes ya se vieron (llegar al 3 por la dirección o al regresar de un recorrido); keep = no empezar de cero.
function settleStep(p, keep) {
    const i = stepIndex(p);
    if (!keep) state.seen = new Set();
    for (let k = keep ? i : 0; k <= i; k += 1) state.seen.add(k);
    if (oneMode()) state.hi = p.steps[i].id;
}
function oneStepHtml(p) {
    const i = stepIndex(p), st = p.steps[i];
    const kind = st.side ? 'lateral' : st.kind;
    const tone = toneOf(st);
    const toneAttr = tone ? ` data-tone="${esc(tone)}"` : '';
    return M.stepFrameHtml({
        pills: p.steps.map((s) => ({ label: s.title, title: s.title })), i, visited: state.seen,
        kicker: t('main.mpStepOf', { i: i + 1, n: p.steps.length }),
        titleHtml: `<span class="np-hd np-k-${esc(st.kind)}"${toneAttr} aria-hidden="true"><i class="bx ${esc(KIND_ICON[st.kind] || 'bx-circle')}"></i></span><span class="np-stitle">${esc(st.title)}</span><span class="mp-tag np-kind np-k-${esc(st.kind)}"${toneAttr}>${esc(U(`kind_${kind}`))}</span>`,
        bodyHtml: `${st.text ? `<p class="mp-lead">${esc(st.text)}</p>` : ''}${stepExtra(p, st)}`,
        done: { label: U('oneDone'), attr: 'data-np-done' },
        help: { pills: 'npPasos', card: 'npPasoUno', prev: 'npAnterior', next: 'npSiguiente' },
    });
}
// El interruptor «Cómo ver los pasos»: Un paso a la vez | Todos los pasos
function modeBarHtml() {
    const b = (list, label) => `<button type="button" class="np-seg-btn${state.list === list ? ' on' : ''}" data-np-lista="${list ? '1' : '0'}" aria-pressed="${state.list === list ? 'true' : 'false'}">${esc(label)}</button>`;
    return `<div class="np-modebar" data-help-key="npModoPasos"><span class="np-modelbl">${esc(U('modeLabel'))}</span><div class="np-seg" role="group" aria-label="${esc(U('modeLabel'))}">${b(false, U('modeOne'))}${b(true, U('modeAll'))}</div></div>`;
}
const stepsViewHtml = (p) => modeBarHtml() + (state.list ? stepsHtml(p) : `<div class="mp-stepbox np-onebox" id="np-onebox" aria-live="polite">${oneStepHtml(p)}</div>`);

// ---- el espacio: un proceso, diagrama de flujo -----------------------------------------------------------------------------------------------------------------------
function diagramHtml(p) {
    let svg = '';
    try {
        const lay = D.layout(D.fromProcess(p.def, opt), { orientation: state.orient });
        svg = D.toSvg(lay, { uid: p.id, ariaLabel: U('diagramAria', { name: p.title }) });
    } catch (err) { console.error('Nuestros Procesos: no se pudo dibujar', p.id, err); svg = `<p class="pp-empty">${esc(U('diagramError'))}</p>`; }
    const legend = ['phys', 'sys', 'auth', 'alert', 'sup', 'dec'].map((k) => `<span class="np-lg"><i class="np-sw np-sw-${k}" aria-hidden="true"></i>${esc(U(`legend_${k}`))}</span>`).join('') + `<span class="np-lg"><i class="np-sw np-sw-dash" aria-hidden="true"></i>${esc(U('legend_dash'))}</span>`;
    return diagramFrame(svg, { legend, help: 'npLeyenda', aria: U('diagramAria', { name: p.title }) });
}
// El marco que comparten el diagrama de flujo y el diagrama por puesto: giro, zoom, pantalla completa, el dibujo y su leyenda. o.top y o.below van arriba y abajo del dibujo (solo por puesto).
function diagramFrame(svg, o) {
    const seg = (key, label) => `<button type="button" class="np-seg-btn${state.orient === key ? ' on' : ''}" data-np-orient="${key}" aria-pressed="${state.orient === key ? 'true' : 'false'}" data-help-key="npOrientacion">${esc(label)}</button>`;
    const zb = (act, icon, label) => `<button type="button" class="np-zbtn" data-np-zoom="${act}" aria-label="${esc(label)}" title="${esc(label)}"><i class="bx ${icon}" aria-hidden="true"></i></button>`;
    const zoom = `<div class="np-zoom" role="group" aria-label="${esc(U('zoomLabel'))}" data-help-key="npZoom">${zb('out', 'bx-minus', U('zoomOut'))}<output class="np-zpct" aria-live="polite">${Math.round(state.zoom * 100)}%</output>${zb('in', 'bx-plus', U('zoomIn'))}<button type="button" class="np-zfit" data-np-zoom="fit">${esc(U('zoomFit'))}</button></div>`;
    const fullBtn = `<button type="button" class="np-fullbtn" data-np-full aria-pressed="${state.full ? 'true' : 'false'}" data-help-key="npPantalla"><i class="bx ${state.full ? 'bx-exit-fullscreen' : 'bx-fullscreen'}" aria-hidden="true"></i><span>${esc(U(state.full ? 'fullClose' : 'fullOpen'))}</span></button>`;
    return `<div class="np-dwrap${state.full ? ' np-full' : ''}"${state.full ? ` role="dialog" aria-modal="true" aria-label="${esc(o.aria)}"` : ''}>
        ${o.top || ''}<div class="np-dtools"><div class="np-seg" role="group" aria-label="${esc(U('orientLabel'))}">${seg('columns', U('orientCols'))}${seg('rows', U('orientRows'))}</div>${zoom}${fullBtn}<p class="admin-hint np-dhint">${esc(o.hint || U('orientHint'))}</p></div>
        <div class="np-flow" data-help-key="npDiagrama" tabindex="0" role="region" aria-label="${esc(o.aria)}">${svg}</div>
        <div class="np-legend" data-help-key="${esc(o.help)}">${o.legend}</div>${o.below || ''}</div>`;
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

// ---- el diagrama POR PUESTO (solo el administrador del cliente) -----------------------------------------------------------------------------------------------------
const canPos = (p) => !!p && !p.isNotice && !!Dashboard.isClientAdmin && !!PS_API();
const canAll = () => !!Dashboard.isClientAdmin && !!PS_API(); // «Todo el cliente»: la misma regla que «Por puesto» (el servidor vuelve a revisarla)
// las pantallas del área SIN las entradas «＋ Agregar nuevo …» del menú (son una acción, no una pantalla: ?nuevo=1); no cuentan como «pantalla que ningún proceso usa»
const realScreens = () => [...state.screens.values()].filter((s) => !/[?&]nuevo=1(&|$)/.test(String(s.href || '')));
const tp = (key, params) => { const v = t(key, params); return v === key ? '' : v; }; // el texto o '' si no está (el resolutor trae sus propios respaldos)
const pathOfHref = (href) => (state.screens.get(href) || {}).path || '';
const posScopeKey = () => { const sc = Dashboard.currentDepartmentArea(); return `${sc.department}|${sc.area}`; };

// Pide al servidor quién puede hacer cada pantalla que usan los procesos de esta área (una sola vez por departamento/área; «Actualizar» lo repite)
async function loadPos(force) {
    const ps = state.pos; const key = posScopeKey();
    if (!force && ps.data && ps.key === key && ps.status === 'ready') return;
    if (ps.status === 'loading' && ps.key === key && !force) return;
    ps.seq += 1; const seq = ps.seq;
    ps.status = 'loading'; ps.key = key;
    const sc = Dashboard.currentDepartmentArea();
    const paths = PS_API().areaPaths(state.procs.map((p) => p.def), realScreens(), pathOfHref); // las de los procesos y, después, las demás pantallas con acceso (para «Todo el cliente»)
    try {
        const res = await fetch('/api/business/process-positions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ department: sc.department, area: sc.area, paths }) });
        if (seq !== ps.seq) return; // llegó una respuesta más nueva
        if (res.status === 403) { ps.status = 'forbidden'; ps.data = null; } else if (!res.ok) { ps.status = 'error'; ps.data = null; } else { ps.data = await res.json(); ps.status = 'ready'; }
    } catch (err) {
        if (seq !== ps.seq) return;
        console.error('Nuestros Procesos: no se pudo revisar quién puede hacer cada paso', err); ps.status = 'error'; ps.data = null;
    }
    if (state.sel.type === 'all') keepMatScroll(() => renderSpace(false));
    else if (state.view === 'puesto') keepFlowScroll(() => renderSpace(false));
}
// solo se pide al abrir la vista o al cambiar de departamento/área; si falló (o no es administrador) NO se reintenta sola: eso lo hace «Actualizar»
function ensurePos() { const ps = state.pos; if (ps.status !== 'idle' && ps.key === posScopeKey()) return; loadPos(false); }
// al volver a dibujar (tocar un paso, cambiar de mirada) el diagrama se queda donde estaba
function keepFlowScroll(fn) { const f = flowBox(); const x = f ? f.scrollLeft : 0; const y = f ? f.scrollTop : 0; fn(); const g = flowBox(); if (g) { g.scrollLeft = x; g.scrollTop = y; } }
const matBox = () => document.querySelector('#np-space .np-mwrap');
function keepMatScroll(fn) { const f = matBox() || flowBox(); const x = f ? f.scrollLeft : 0; const y = f ? f.scrollTop : 0; fn(); const g = matBox() || flowBox(); if (g) { g.scrollLeft = x; g.scrollTop = y; } } // la matriz o, en «Todo el cliente» › Diagrama, el dibujo

const posName = (id) => { const p = ((state.pos.data && state.pos.data.positions) || []).find((x) => x.id === id); return p ? p.name : String(id); };
const personPill = (pe) => `<li class="np-pill${pe.extra ? ' extra' : ''}${pe.noAccount || pe.hasAccount === false ? ' noacc' : ''}"><i class="bx bx-user" aria-hidden="true"></i>${esc(pe.name)}${pe.extra ? ` <small>${esc(PS('stepExtra'))}</small>` : ''}${pe.noAccount || pe.hasAccount === false ? ` <small>${esc(PS('stepNoAccountTag'))}</small>` : ''}</li>`;
const stepTitle = (p, id) => tx(p.id, id, 'title') || id;

function gapText(procId, g) {
    const scr = g.href ? ((state.screens.get(g.href) || {}).label || g.href) : '';
    return PS(`gap_${g.kind}`, { step: g.stepId ? (tx(procId, g.stepId, 'title') || g.stepId) : '', screen: scr, positions: (g.positionIds || []).map(posName).join(', '), name: g.personName || '', n: g.n || 0 });
}
// un hueco con su texto y los botones que llevan a donde se arregla; con `procTitle` (Todo el cliente) el texto empieza con el nombre del proceso
function gapRowHtml(procId, g, procTitle) {
    const fixes = ((PS_API().FIX || {})[g.kind] || []).map((f) => `<a class="btn btn-secondary" href="${esc(PS_API().FIX_HREF[f])}">${esc(PS(`fix_${f}`))}</a>`).join('');
    return `<div class="np-gap" data-help-key="npPuestoHuecos"><i class="bx bx-error-circle" aria-hidden="true"></i><p>${procTitle ? `<b class="np-gap-proc">${esc(procTitle)}</b> · ` : ''}${esc(gapText(procId, g))}</p>${fixes ? `<span class="np-gap-acts" aria-label="${esc(PS('fixLabel'))}">${fixes}</span>` : ''}</div>`;
}
function posGapsHtml(p, res) {
    const rows = res.gaps.map((g) => gapRowHtml(p.id, g, '')).join('');
    const idle = !res.configured ? `<p class="admin-hint">${esc(PS('gapsIdle'))}</p>` : '';
    return `<section class="np-gaps" data-help-key="npPuestoHuecos"><h4>${esc(PS('gapsTitle', { n: res.gaps.length }))}</h4>${idle}${rows || `<p class="np-gaps-ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(PS('gapsNone'))}</p>`}</section>`;
}
function posCardHtml(p, res) {
    const ps = state.pos; const d = ps.data;
    const body = (() => {
        if (ps.step && res.info[ps.step]) {
            const it = res.info[ps.step];
            return stepDetailBody(stepTitle(p, ps.step), it, `<button type="button" class="btn btn-secondary" data-np-posgo="${esc(ps.step)}">${esc(PS('stepGo'))}</button>`);
        }
        if (ps.mode === 'persona') {
            const me = ps.person ? d.workers.find((w) => String(w.id) === String(ps.person)) : null;
            if (!me) return `<p>${esc(PS('pickPerson'))}</p>`;
            const req = Object.values(res.info).filter((it) => it.cov !== 'none' && it.path);
            const mine = req.filter((it) => it.people.some((x) => String(x.id) === String(me.id)));
            const pos = me.positionId != null ? PS('personPosition', { position: posName(me.positionId) }) : PS('personNoPosition');
            return `<h4>${esc(PS('personCard', { name: me.name }))}</h4><p>${esc(pos)}</p><p>${esc(PS('personCount', { n: mine.length, m: req.length }))}</p>${mine.length ? `<ul class="np-plist">${mine.map((it) => `<li class="np-pill">${esc(stepTitle(p, it.id))}</li>`).join('')}</ul>` : ''}`;
        }
        if (ps.mode === 'acceso') {
            const scr = ps.access ? state.screens.get(ps.access) : null;
            if (!scr) return `<p>${esc(PS('pickAccess'))}</p>`;
            return accessCardBody(scr, '');
        }
        return `<p>${esc(PS('stepHint'))}</p>`;
    })();
    return `<section class="np-pcard" data-help-key="npPuestoTarjeta" aria-live="polite">${body}</section>`;
}
// el detalle de un paso: qué puestos y qué personas lo pueden hacer; `go` es el botón que lleva a ese paso (cambia según desde dónde se mira)
function stepDetailBody(title, it, go) {
    const heads = `<h4>${esc(title)}</h4>`;
    if (it.cov === 'none' && !it.positions.length) return `${heads}<p>${esc(PS('stepNoAccess'))}</p><p>${go}</p>`;
    const posList = it.positions.length ? `<ul class="np-plist">${it.positions.map((id) => `<li class="np-pill"><i class="bx bx-id-card" aria-hidden="true"></i>${esc(posName(id))}</li>`).join('')}</ul>` : `<p>${esc(PS('stepNobody'))}</p>`;
    const people = it.people.length ? `<ul class="np-plist">${it.people.map(personPill).join('')}</ul>` : `<p>${esc(PS('stepNobody'))}</p>`;
    return `${heads}<h5>${esc(PS('stepPositions'))}</h5>${posList}<h5>${esc(PS('stepPeople'))}</h5>${people}<p>${go}</p>`;
}
// quién tiene una pantalla: los puestos y las personas (con «permiso extra» / «sin cuenta todavía»); `usage` es una frase de dónde se usa (solo Todo el cliente)
function accessCardBody(scr, usage) {
    const d = state.pos.data;
    const a = (d.access && d.access[scr.path]) || { positions: [], people: [] };
    const people = a.people.map((x) => { const w = d.workers.find((q) => q.id === x.id); return w ? { ...w, extra: x.extra, noAccount: x.noAccount } : null; }).filter(Boolean);
    const none = !a.positions.length && !people.length;
    return `<h4>${esc(PS('accessCard', { screen: scr.label }))}</h4>${usage ? `<p>${esc(usage)}</p>` : ''}${none ? `<p>${esc(PS('accessNone'))}</p>` : `<h5>${esc(PS('accessPositions'))}</h5><ul class="np-plist">${a.positions.map((id) => `<li class="np-pill"><i class="bx bx-id-card" aria-hidden="true"></i>${esc(posName(id))}</li>`).join('')}</ul><h5>${esc(PS('accessPeople', { n: people.length }))}</h5><ul class="np-plist">${people.map(personPill).join('')}</ul>`}`;
}
function posTopHtml(p) {
    const ps = state.pos; const d = ps.data;
    const mode = (key) => `<button type="button" class="np-seg-btn${ps.mode === key ? ' on' : ''}" data-np-mode="${key}" aria-pressed="${ps.mode === key ? 'true' : 'false'}">${esc(PS(`mode_${key}`))}</button>`;
    let pick = '';
    if (ps.mode === 'persona' && d) {
        const opts = d.workers.slice().sort((a, b) => a.name.localeCompare(b.name)).map((w) => `<option value="${esc(w.id)}"${String(w.id) === String(ps.person) ? ' selected' : ''}>${esc(w.name)}${w.positionId != null ? ` — ${esc(posName(w.positionId))}` : ''}</option>`).join('');
        pick = `<label class="np-psel" data-help-key="npPuestoPersona">${esc(PS('personLabel'))}<select id="np-p-person"><option value="">${esc(PS('personPh'))}</option>${opts}</select></label>`;
    } else if (ps.mode === 'acceso') {
        const seen = new Set(); const opts = [];
        p.def.steps.forEach((st) => { [st.screen, st.altScreen].forEach((h) => { const scr = h ? state.screens.get(h) : null; if (scr && !seen.has(h)) { seen.add(h); opts.push(`<option value="${esc(h)}"${h === ps.access ? ' selected' : ''}>${esc(scr.label)}</option>`); } }); });
        pick = `<label class="np-psel" data-help-key="npPuestoAcceso">${esc(PS('accessLabel'))}<select id="np-p-access"><option value="">${esc(PS('accessPh'))}</option>${opts.join('')}</select></label>`;
    }
    return `<div class="np-pmodes"><div class="np-seg" role="group" aria-label="${esc(PS('modeLabel'))}" data-help-key="npPuestoMiradas">${mode('puesto')}${mode('persona')}${mode('acceso')}</div>${pick}<button type="button" class="np-prefresh" data-np-prefresh data-help-key="npPuestoActualizar"><i class="bx bx-refresh" aria-hidden="true"></i><span>${esc(PS('refresh'))}</span></button></div>`;
}
// lo que se ve mientras no hay datos (revisando / no se pudo / solo administrador); lo comparten «Por puesto» y «Todo el cliente»
function posStateBox(introKey, help) {
    const ps = state.pos;
    const msg = (text, retry) => `<div class="np-ppanel" data-help-key="${help}"><p class="admin-hint np-pintro">${esc(PS(introKey))}</p><div class="np-pstate" role="status">${esc(text)}${retry ? ` <button type="button" class="np-prefresh" data-np-prefresh><i class="bx bx-refresh" aria-hidden="true"></i><span>${esc(PS('refresh'))}</span></button>` : ''}</div></div>`;
    if (ps.key !== posScopeKey()) return msg(PS('loading'), false); // son datos de otro departamento/área: se vuelven a pedir
    if (ps.status === 'forbidden') return msg(PS('forbidden'), false);
    if (ps.status === 'error') return msg(PS('errorLoad'), true);
    if (ps.status !== 'ready' || !ps.data) return msg(PS('loading'), false);
    return '';
}
function posHtml(p) {
    const ps = state.pos;
    const intro = `<p class="admin-hint np-pintro">${esc(PS('intro'))}</p>`;
    const msgBox = (msg, retry) => `<div class="np-ppanel" data-help-key="npPuestoTab">${intro}<div class="np-pstate" role="status">${esc(msg)}${retry ? ` <button type="button" class="np-prefresh" data-np-prefresh><i class="bx bx-refresh" aria-hidden="true"></i><span>${esc(PS('refresh'))}</span></button>` : ''}</div></div>`;
    const waiting = posStateBox('intro', 'npPuestoTab'); if (waiting) return waiting;
    let res; let svg;
    try {
        res = PS_API().resolve(p.def, ps.data, { T: tp, pathOf: pathOfHref, view: ps.mode, personId: ps.person, accessHref: ps.access });
        res.def.steps.forEach((s) => { if (s.id === ps.step) s.cls = `${s.cls} fl-sel`.trim(); });
        svg = D.toSvg(D.layout(res.def, { orientation: state.orient }), { uid: `${p.id}-pos`, ariaLabel: PS('ariaDiagram', { name: p.title }) });
    } catch (err) { console.error('Nuestros Procesos: no se pudo dibujar el diagrama por puesto', p.id, err); return msgBox(U('diagramError'), true); }
    const sw = (k) => `<span class="np-lg"><i class="np-sw np-sw-cov-${k}" aria-hidden="true"></i>${esc(PS(`legend_${k}`))}</span>`;
    const legend = `${sw('ok')}${sw('gap')}${sw('idle')}${sw('none')}<span class="np-lg"><i class="np-sw np-sw-dash" aria-hidden="true"></i>${esc(U('legend_dash'))}</span>`;
    const intro2 = res.empty ? `<p class="admin-hint np-pintro">${esc(PS('introEmpty'))}</p>` : intro;
    return `<div class="np-ppanel" data-help-key="npPuestoTab">${intro2}${diagramFrame(svg, { top: posTopHtml(p), legend, help: 'npPuestoLeyenda', hint: PS('stepHint'), aria: PS('ariaDiagram', { name: p.title }), below: `<div class="np-pgrid">${posCardHtml(p, res)}${posGapsHtml(p, res)}</div>` })}</div>`;
}
function selectPosStep(id) { state.pos.step = state.pos.step === id ? '' : id; keepFlowScroll(() => renderSpace(false)); }

// ---- «TODO EL CLIENTE»: los pasos de TODOS los procesos del área contra TODOS los puestos, en una matriz (solo el administrador del cliente) -------------------------
// Daniel, 2026-12-02: «Sí, empieza con Todo el cliente». Una fila por paso, una columna por puesto; ● = quien lo hace (el color dice si alguien puede) y ○ = otro puesto que también tiene el acceso.
// Mirada por puesto / persona / acceso, huecos de todo el cliente y las pantallas que ningún proceso usa. Todo lo decide MaterialApoyoPuestos.resolveAll; aquí solo se dibuja. No guarda nada.
const procTitleOf = (id) => { const p = state.procs.find((x) => x.id === id); return p ? p.title : id; };
const usedHrefs = () => { const s = new Set(); state.procs.forEach((p) => p.def.steps.forEach((st) => { if (st.screen) s.add(st.screen); if (st.altScreen) s.add(st.altScreen); })); return s; };
// los procesos que se muestran: el elegido en el filtro o, si no hay (o ya no existe en esta área), todos
const shownProcs = () => { const one = state.all.proc ? state.procs.find((p) => p.id === state.all.proc) : null; return one ? [one] : state.procs; };
function allResolve() {
    const a = state.all;
    const screens = realScreens().map((s) => ({ href: s.href, path: s.path, label: s.label, catLabel: s.catLabel, allowed: s.allowed }));
    return PS_API().resolveAll(shownProcs().map((p) => p.def), state.pos.data, { T: tp, pathOf: pathOfHref, titleOf: (pid, sid) => tx(pid, sid, 'title') || sid, screens, usedProcs: state.procs.map((p) => p.def), view: a.mode, personId: a.person, accessHref: a.access });
}
function allTopHtml() {
    const a = state.all; const d = state.pos.data;
    const mode = (key) => `<button type="button" class="np-seg-btn${a.mode === key ? ' on' : ''}" data-np-amode="${key}" aria-pressed="${a.mode === key ? 'true' : 'false'}">${esc(PS(`mode_${key}`))}</button>`;
    let pick = '';
    if (a.mode === 'persona') {
        const opts = d.workers.slice().sort((x, y) => x.name.localeCompare(y.name)).map((w) => `<option value="${esc(w.id)}"${String(w.id) === String(a.person) ? ' selected' : ''}>${esc(w.name)}${w.positionId != null ? ` — ${esc(posName(w.positionId))}` : ''}</option>`).join('');
        pick = `<label class="np-psel" data-help-key="npPuestoPersona">${esc(PS('personLabel'))}<select id="np-a-person"><option value="">${esc(PS('personPh'))}</option>${opts}</select></label>`;
    } else if (a.mode === 'acceso') {
        const used = usedHrefs(); const cats = new Map();
        realScreens().filter((s) => s.allowed && s.path).forEach((s) => { if (!cats.has(s.catLabel)) cats.set(s.catLabel, []); cats.get(s.catLabel).push(s); });
        const groups = [...cats.entries()].map(([cat, list]) => `<optgroup label="${esc(cat)}">${list.map((s) => `<option value="${esc(s.href)}"${s.href === a.access ? ' selected' : ''}>${esc(s.label)}${used.has(s.href) ? '' : ` — ${esc(PS('all_noProcessTag'))}`}</option>`).join('')}</optgroup>`).join('');
        pick = `<label class="np-psel" data-help-key="npPuestoAcceso">${esc(PS('accessLabel'))}<select id="np-a-access"><option value="">${esc(PS('accessPh'))}</option>${groups}</select></label>`;
    }
    const chk = (id, on, label) => `<label class="np-mtoggle"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
    const disp = (key) => `<button type="button" class="np-seg-btn${a.display === key ? ' on' : ''}" data-np-adisp="${key}" aria-pressed="${a.display === key ? 'true' : 'false'}">${esc(PS(`all_view_${key}`))}</button>`;
    const chosen = shownProcs().length === 1 && state.procs.length > 1 ? shownProcs()[0].id : '';
    const procPick = state.procs.length > 1 ? `<label class="np-psel" data-help-key="npTodoFiltroProceso">${esc(PS('all_procLabel'))}<select id="np-a-proc"><option value="">${esc(PS('all_procAll'))}</option>${state.procs.map((p) => `<option value="${esc(p.id)}"${p.id === chosen ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>` : '';
    return `<div class="np-pmodes"><div class="np-seg" role="group" aria-label="${esc(PS('all_viewLabel'))}" data-help-key="npTodoVista">${disp('matrix')}${disp('diagram')}</div>${procPick}<div class="np-seg" role="group" aria-label="${esc(PS('modeLabel'))}" data-help-key="npTodoMiradas">${mode('puesto')}${mode('persona')}${mode('acceso')}</div>${pick}
        <span class="np-mtoggles" data-help-key="npTodoFiltros">${a.display === 'diagram' ? '' : chk('np-a-only', a.onlyAccess, PS('all_onlyAccess'))}${chk('np-a-idle', a.showIdle, PS('all_showIdle'))}</span>
        <button type="button" class="np-prefresh" data-np-prefresh data-help-key="npPuestoActualizar"><i class="bx bx-refresh" aria-hidden="true"></i><span>${esc(PS('refresh'))}</span></button></div>`;
}
function allMatrixHtml(res) {
    const a = state.all;
    const cols = res.columns.filter((c) => c.participates || a.showIdle);
    const filterOn = (a.mode === 'persona' && res.personId != null) || (a.mode === 'acceso' && !!a.access);
    const colHead = (c) => `<th scope="col" class="np-m-pos tone-${esc(c.tone)}${c.id === res.personLaneId ? ' me' : ''}${c.participates ? '' : ' idle'}"><span>${esc(c.name)}</span><small>${esc(c.sub || '')}</small></th>`;
    const head = `<tr><th scope="col" class="np-m-step">${esc(PS('all_colStep'))}</th><th scope="col" class="np-m-scr">${esc(PS('all_colScreen'))}</th>${cols.map(colHead).join('')}<th scope="col" class="np-m-extra">${esc(PS('all_colExtra'))}</th></tr>`;
    const span = cols.length + 3;
    const cell = (r, c) => {
        const me = c.id === res.personLaneId ? ' me' : '';
        if (r.laneId === c.id) return `<td class="np-m-c own${me}" title="${esc(PS('all_own'))}"><i class="bx bxs-circle" aria-hidden="true"></i><span class="np-vh">${esc(PS('all_own'))}</span></td>`;
        if (c.kind === 'pos' && r.positions.includes(c.positionId)) return `<td class="np-m-c has${me}" title="${esc(PS('all_has'))}"><i class="bx bx-circle" aria-hidden="true"></i><span class="np-vh">${esc(PS('all_has'))}</span></td>`;
        return `<td class="np-m-c${me}"></td>`;
    };
    const rowHtml = (r) => {
        const scr = r.href ? state.screens.get(r.href) : null;
        const cls = `np-mrow cov-${r.cov}${filterOn ? (r.mine ? ' hi' : ' dim') : ''}`;
        const extraNames = r.people.filter((x) => x.extra && !x.noAccount).map((x) => x.name).join(', ');
        const extra = r.extraN ? `<span class="np-pill extra" title="${esc(extraNames)}">+${r.extraN}</span>` : '';
        return `<tr class="${cls}" data-np-allgo="${esc(r.procId)}" data-np-allstep="${esc(r.stepId)}"><th scope="row" class="np-m-step"><button type="button" class="np-m-go" title="${esc(PS('all_goStep'))}">${esc(r.title)}</button>${scr ? `<small class="np-m-scr-s">${esc(scr.label)}</small>` : ''}</th><td class="np-m-scr">${scr ? esc(scr.label) : ''}</td>${cols.map((c) => cell(r, c)).join('')}<td class="np-m-extra">${extra}</td></tr>`;
    };
    let shown = 0;
    const body = res.groups.map((g) => {
        const rows = a.onlyAccess ? g.rows.filter((r) => r.cov !== 'none') : g.rows;
        if (!rows.length) return '';
        shown += rows.length;
        const p = find(g.procId);
        return `<tr class="np-mgroup"><th scope="colgroup" colspan="${span}"><div class="np-mg-in"><i class="bx ${esc(p ? p.icon : 'bx-git-compare')}" aria-hidden="true"></i><span>${esc(procTitleOf(g.procId))}</span><small>${esc(PS('all_groupCount', { n: rows.length }))}</small><button type="button" class="np-m-open" data-np-proc="${esc(g.procId)}">${esc(PS('all_openProcess'))} ›</button></div></th></tr>${rows.map(rowHtml).join('')}`;
    }).join('');
    if (!shown) return `<p class="pp-empty">${esc(PS(res.stats.procs ? 'all_noRows' : 'all_noProcs'))}</p>`;
    return `<div class="np-mwrap" tabindex="0" role="region" aria-label="${esc(PS('all_aria'))}" data-help-key="npTodoMatriz"><table class="np-matrix"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
function allSummaryHtml(res) {
    const st = res.stats; const need = st.ok + st.gap + st.idle;
    const chip = (k, n) => (n ? `<span class="np-lg"><i class="np-sw np-sw-cov-${k}" aria-hidden="true"></i>${esc(PS(`all_sum_${k}`, { n }))}</span>` : '');
    return `<p class="np-msum"><b>${esc(PS('all_summary', { procs: st.procs, rows: need }))}</b>${chip('ok', st.ok)}${chip('gap', st.gap)}${chip('idle', st.idle)}</p>`;
}
function allCardHtml(res) {
    const a = state.all; const d = state.pos.data;
    const rows = res.groups.flatMap((g) => g.rows);
    const card = (inner) => `<section class="np-pcard" data-help-key="npPuestoTarjeta" aria-live="polite">${inner}</section>`;
    if (a.mode === 'persona') {
        const me = a.person ? d.workers.find((w) => String(w.id) === String(a.person)) : null;
        if (!me) return card(`<p>${esc(PS('pickPerson'))}</p>`);
        const req = rows.filter((r) => r.cov !== 'none' && r.path);
        const mine = req.filter((r) => r.people.some((x) => String(x.id) === String(me.id)));
        const pos = me.positionId != null ? PS('personPosition', { position: posName(me.positionId) }) : PS('personNoPosition');
        return card(`<h4>${esc(PS('personCard', { name: me.name }))}</h4><p>${esc(pos)}</p><p>${esc(PS('personCount', { n: mine.length, m: req.length }))}</p>${mine.length ? `<ul class="np-plist">${mine.map((r) => `<li class="np-pill">${esc(procTitleOf(r.procId))} · ${esc(r.title)}</li>`).join('')}</ul>` : ''}`);
    }
    if (a.mode === 'acceso') {
        const scr = a.access ? state.screens.get(a.access) : null;
        if (!scr) return card(`<p>${esc(PS('pickAccess'))}</p>`);
        // dónde se usa: contra TODOS los procesos (no solo el que deja ver el filtro)
        const where = state.procs.flatMap((p) => p.def.steps.filter((s) => s.screen === a.access || s.altScreen === a.access).map(() => p.id));
        const nProcs = new Set(where).size;
        return card(accessCardBody(scr, where.length ? PS('all_usedIn', { n: where.length, m: nProcs }) : PS('all_notUsed')));
    }
    return '';
}
function allGapsHtml(res) {
    const rows = res.gaps.map((g) => gapRowHtml(g.procId, g, g.procId ? procTitleOf(g.procId) : '')).join('');
    const idle = !res.configured ? `<p class="admin-hint">${esc(PS('gapsIdle'))}</p>` : '';
    const one = shownProcs().length === 1 && state.procs.length > 1 ? shownProcs()[0] : null;
    return `<section class="np-gaps" data-help-key="npPuestoHuecos"><h4>${esc(one ? PS('all_gapsTitleOne', { name: one.title, n: res.gaps.length }) : PS('all_gapsTitle', { n: res.gaps.length }))}</h4>${idle}${rows || `<p class="np-gaps-ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(PS('all_gapsNone'))}</p>`}</section>`;
}
function allUnusedHtml(res) {
    const n = res.unused.length;
    if (!n) return `<section class="np-unused" data-help-key="npTodoSinProceso"><h4>${esc(PS('all_unusedTitle', { n: 0 }))}</h4><p class="np-gaps-ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(PS('all_unusedNone'))}</p></section>`;
    const pills = res.unused.map((u) => { const s = state.screens.get(u.href); return `<li><a class="np-pill" href="${esc(u.href)}"><i class="bx ${esc(s ? s.icon : 'bx-window-alt')}" aria-hidden="true"></i>${esc(u.label)} <small>${esc(u.catLabel)}</small></a></li>`; }).join('');
    const ask = canAsk() ? `<button type="button" class="btn btn-secondary np-askall" data-np-askall>${esc(PS('all_unusedAsk'))}</button>` : '';
    return `<details class="np-unused" data-help-key="npTodoSinProceso"><summary>${esc(PS('all_unusedTitle', { n }))}</summary><p class="admin-hint">${esc(PS('all_unusedHint'))}</p>${ask}<ul class="np-plist np-unused-list">${pills}</ul></details>`;
}
function allHtml() {
    const waiting = posStateBox('all_intro', 'npTodoMatriz'); if (waiting) return waiting;
    let res;
    try { res = allResolve(); } catch (err) {
        console.error('Nuestros Procesos: no se pudo armar «Todo el cliente»', err);
        return `<div class="np-ppanel"><div class="np-pstate" role="status">${esc(U('diagramError'))} <button type="button" class="np-prefresh" data-np-prefresh><i class="bx bx-refresh" aria-hidden="true"></i><span>${esc(PS('refresh'))}</span></button></div></div>`;
    }
    const sw = (k) => `<span class="np-lg"><i class="np-sw np-sw-cov-${k}" aria-hidden="true"></i>${esc(PS(`legend_${k}`))}</span>`;
    if (state.all.display === 'diagram') return allDiagramHtml(res, sw);
    const legend = `<span class="np-lg"><i class="bx bxs-circle np-lg-own" aria-hidden="true"></i>${esc(PS('all_legOwn'))}</span><span class="np-lg"><i class="bx bx-circle np-lg-has" aria-hidden="true"></i>${esc(PS('all_legHas'))}</span>${sw('ok')}${sw('gap')}${sw('idle')}`;
    const card = allCardHtml(res);
    return `<div class="np-ppanel" data-help-key="npTodoMatriz"><p class="admin-hint np-pintro">${esc(res.empty ? PS('introEmpty') : PS('all_intro'))}</p>${allTopHtml()}${allSummaryHtml(res)}${allMatrixHtml(res)}
        <div class="np-legend" data-help-key="npTodoLeyenda">${legend}</div><div class="np-pgrid">${card}${allGapsHtml(res)}</div>${allUnusedHtml(res)}</div>`;
}
// «Todo el cliente» como DIAGRAMA: todos los procesos en un solo dibujo, uno tras otro, con carriles por puesto (el mismo marco que «Por puesto»: giro, zoom y pantalla completa)
function allDiagramHtml(res, sw) {
    const a = state.all; const ps = state.pos;
    let rd; let svg;
    try {
        rd = PS_API().resolveAllDiagram(shownProcs().map((p) => p.def), ps.data, { T: tp, pathOf: pathOfHref, titleOf: procTitleOf, view: a.mode, personId: a.person, accessHref: a.access, showIdle: a.showIdle });
        if (!rd.def.steps.length) return `<div class="np-ppanel" data-help-key="npTodoDiagrama"><p class="admin-hint np-pintro">${esc(PS('all_intro_diagram'))}</p>${allTopHtml()}<p class="pp-empty">${esc(PS('all_noProcs'))}</p></div>`;
        rd.def.steps.forEach((s) => { if (s.id === a.step) s.cls = `${s.cls} fl-sel`.trim(); });
        svg = D.toSvg(D.layout(rd.def, { orientation: state.orient }), { uid: 'todo', ariaLabel: PS('all_ariaDiagram') });
    } catch (err) {
        console.error('Nuestros Procesos: no se pudo dibujar «Todo el cliente»', err);
        return `<div class="np-ppanel"><div class="np-pstate" role="status">${esc(U('diagramError'))} <button type="button" class="np-prefresh" data-np-prefresh><i class="bx bx-refresh" aria-hidden="true"></i><span>${esc(PS('refresh'))}</span></button></div></div>`;
    }
    const legend = `${sw('ok')}${sw('gap')}${sw('idle')}${sw('none')}<span class="np-lg"><i class="np-sw np-sw-dash" aria-hidden="true"></i>${esc(U('legend_dash'))}</span>`;
    const picked = a.step && rd.info[a.step] ? rd.info[a.step] : null;
    const card = picked
        ? `<section class="np-pcard" data-help-key="npPuestoTarjeta" aria-live="polite">${stepDetailBody(`${procTitleOf(picked.procId)} · ${stepTitle({ id: picked.procId }, picked.stepId)}`, picked, `<button type="button" class="btn btn-secondary" data-np-allgo="${esc(picked.procId)}" data-np-allstep="${esc(picked.stepId)}">${esc(PS('all_goStep'))}</button>`)}</section>`
        : (allCardHtml(res) || `<section class="np-pcard" data-help-key="npPuestoTarjeta" aria-live="polite"><p>${esc(PS('stepHint'))}</p></section>`);
    return `<div class="np-ppanel" data-help-key="npTodoDiagrama"><p class="admin-hint np-pintro">${esc(res.empty ? PS('introEmpty') : PS('all_intro_diagram'))}</p>${allSummaryHtml(res)}
        ${diagramFrame(svg, { top: allTopHtml(), legend, help: 'npTodoLeyendaDiagrama', hint: PS('stepHint'), aria: PS('all_ariaDiagram'), below: `<div class="np-pgrid">${card}${allGapsHtml(res)}</div>${allUnusedHtml(res)}` })}</div>`;
}
// tocar un cuadro del diagrama de todo el cliente: su detalle abajo (tocarlo otra vez lo cierra)
function selectAllStep(id) { state.all.step = state.all.step === id ? '' : id; keepMatScroll(() => renderSpace(false)); }
function allViewHtml() {
    return `<article class="mp-view np-proc np-all" data-help-key="npTodoMatriz">
        ${M.routeHtml([{ label: U('title'), attr: 'data-np-home' }, { label: PS('all_title') }], 'npRuta')}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx bx-grid-alt"></i></span><div class="mp-ftitle"><h3>${esc(PS('all_title'))}</h3><span class="mp-sub">${esc(PS('all_sub'))}</span></div></header>
        <div class="np-view">${allHtml()}</div><p class="admin-hint np-note">${esc(PS('all_note'))}</p></article>`;
}
// desde una fila de la matriz: ese proceso, por puesto, con la misma mirada y el paso ya tocado (si el acceso elegido no lo usa ese proceso, se mira por puesto)
function openFromAll(procId, stepId) {
    const p = find(procId); if (!p) return;
    const a = state.all; let mode = a.mode; let access = a.access;
    if (mode === 'acceso' && !p.def.steps.some((s) => s.screen === access || s.altScreen === access)) { mode = 'puesto'; access = ''; }
    selectProc(procId, { view: 'puesto', mode, person: a.person, access, step: stepId, scroll: true });
}
// al rehacer la matriz el foco no se pierde (quien usa teclado sigue en el mismo control)
function redrawAll(focusId) { keepMatScroll(() => renderSpace(false)); syncHash(); if (focusId) { const el = $(focusId); if (el && el.focus) el.focus(); } }

function procHtml(p) {
    const items = tourItems(p);
    const tour = items.length ? `<button type="button" class="btn" data-np-tour="${esc(p.id)}" data-help-key="npRecorrer">${esc(U('tourAll', { n: items.length }))}</button>` : '';
    const sub = [p.isNotice ? p.sub : p.where, U('stepsN', { n: p.steps.length }), !p.isNotice && p.total ? U('accessOf', { n: p.have, m: p.total }) : ''].filter(Boolean).join(' · ');
    const tab = (v, label, help) => `<button type="button" class="np-tab${state.view === v ? ' on' : ''}" role="tab" aria-selected="${state.view === v ? 'true' : 'false'}" data-np-view="${v}" data-help-key="${help || 'npVista'}">${esc(label)}</button>`;
    const pos = canPos(p);
    const note = p.isNotice ? U('noticeNote') : (state.view === 'puesto' && pos ? PS('note') : U('exampleNote'));
    return `<article class="mp-view np-proc" data-help-key="npProceso">
        ${M.routeHtml([{ label: U('title'), attr: 'data-np-home' }, { label: p.title }], 'npRuta')}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${esc(p.icon)}"></i></span><div class="mp-ftitle"><h3>${esc(p.title)}</h3><span class="mp-sub">${esc(sub)}</span></div>${tour ? `<div class="mp-fact">${tour}</div>` : ''}</header>
        ${p.lead ? `<p class="mp-lead">${esc(p.lead)}</p>` : ''}
        <div class="np-tabs" role="tablist" aria-label="${esc(U('viewLabel'))}">${tab('pasos', U('tabSteps'))}${tab('diagrama', U('tabDiagram'))}${pos ? tab('puesto', PS('tab'), 'npPuestoTab') : ''}</div>
        <div class="np-view">${state.view === 'puesto' && pos ? posHtml(p) : state.view === 'diagrama' ? diagramHtml(p) : stepsViewHtml(p)}</div>
        <p class="admin-hint np-note">${esc(note)}</p></article>`;
}

function renderSpace(scroll) {
    const box = $('np-space'); if (!box) return;
    const wrap = $('np-wrap');
    if (state.sel.type === 'all' && canAll()) box.innerHTML = allViewHtml();
    else if (state.sel.type === 'proc' && find(state.sel.id)) box.innerHTML = procHtml(find(state.sel.id));
    else { state.sel = { type: 'start', id: '' }; box.innerHTML = startHtml(); }
    if (wrap) wrap.classList.toggle('has-sel', state.sel.type !== 'start');
    if ((state.sel.type === 'proc' && (state.view === 'diagrama' || state.view === 'puesto')) || (state.sel.type === 'all' && state.all.display === 'diagram')) applyZoom();
    if (state.sel.type === 'all' || (state.sel.type === 'proc' && state.view === 'puesto')) ensurePos();
    renderRail();
    if (scroll) {
        const one = oneMode() && state.sel.type === 'proc'; // 'step' = vengo de tocar un paso (del diagrama): la tarjeta del paso, o ese paso en la línea de tiempo
        const el = scroll === 'step' && one ? $('np-onebox') : (state.hi && !one ? $(`np-s-${state.hi}`) : box);
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: state.hi && !one ? 'center' : 'nearest' });
    }
}
function selectStart(scroll) { state.sel = { type: 'start', id: '' }; state.hi = ''; state.full = false; renderSpace(scroll); syncHash(); }
function selectProc(id, o = {}) {
    if (!find(id)) { selectStart(false); return; }
    state.sel = { type: 'proc', id };
    state.view = o.view === 'puesto' && !canPos(find(id)) ? 'pasos' : (o.view || 'pasos'); state.hi = o.hi || ''; state.zoom = 1; state.full = false;
    if (o.orient) state.orient = o.orient;
    if (o.list !== undefined) state.list = !!o.list; // sin esto se queda como la persona lo venía viendo
    settleStep(find(id));
    if (state.view === 'puesto') Object.assign(state.pos, { mode: o.mode || 'puesto', person: o.person || '', access: o.access || '', step: o.step || '' });
    renderSpace(o.scroll !== false);
    syncHash();
}
// «Todo el cliente»: o.set cambia la mirada y los filtros (al entrar por la dirección); sin o.set se conservan los de la última vez
function selectAll(o = {}) {
    if (!canAll()) { selectStart(false); return; }
    state.sel = { type: 'all', id: '' }; state.hi = ''; state.full = false; state.zoom = 1;
    if (o.set) Object.assign(state.all, o.set);
    renderSpace(o.scroll !== false);
    syncHash();
}
function goStep(stepId) {
    const p = state.sel.type === 'proc' ? find(state.sel.id) : null; if (!p) return;
    state.view = 'pasos'; state.hi = stepId; state.full = false; state.zoom = 1;
    settleStep(p, true);
    renderSpace('step'); syncHash();
}
// Un paso a la vez: ir al paso n (la barra, Anterior, Siguiente). Solo se redibuja la tarjeta y el foco sigue en el mismo botón.
function goOne(n, how) {
    const p = state.sel.type === 'proc' ? find(state.sel.id) : null; if (!p || !oneMode()) return;
    const i = Math.min(Math.max(n, 0), p.steps.length - 1);
    state.hi = p.steps[i].id; state.seen.add(i);
    const box = $('np-onebox');
    if (!box) { renderSpace(false); syncHash(); return; }
    box.innerHTML = oneStepHtml(p);
    syncHash();
    const f = box.querySelector(how === 'prev' ? '[data-mp-prev]:not([disabled]), [data-mp-next]' : how === 'next' ? '[data-mp-next], [data-np-done]' : `[data-mp-step="${i}"]`);
    if (f && f.focus) f.focus();
}
// «Cómo ver los pasos»: de un paso a todos (se queda en el paso que miraba: sale marcado) y de todos a uno (empieza en el marcado, o en el primero)
function setList(on) {
    const p = state.sel.type === 'proc' ? find(state.sel.id) : null; if (!p || state.view !== 'pasos') return;
    state.list = !!on;
    settleStep(p, true);
    renderSpace(false); syncHash();
    if (state.list && state.hi) { const el = $(`np-s-${state.hi}`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
    const b = document.querySelector(`#np-space [data-np-lista="${state.list ? '1' : '0'}"]`); if (b && b.focus) b.focus({ preventScroll: true });
}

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
    if (el('[data-np-all]')) { selectAll({ scroll: true }); return; }
    const proc = el('[data-np-proc]'); if (proc) { selectProc(proc.dataset.npProc, { scroll: true }); return; }
    const allgo = el('[data-np-allgo]'); if (allgo) { openFromAll(allgo.dataset.npAllgo, allgo.dataset.npAllstep); return; }
    const amode = el('[data-np-amode]'); if (amode) { state.all.mode = amode.dataset.npAmode; state.all.step = ''; redrawAll(); return; }
    const adisp = el('[data-np-adisp]'); if (adisp) { state.all.display = adisp.dataset.npAdisp; state.all.step = ''; state.full = false; state.zoom = 1; redrawAll(); return; }
    if (el('[data-np-askall]')) {
        const list = (state.pos.data && PS_API() ? allResolve().unused : []).map((u) => u.label);
        Dashboard.openSupportRequest({ summary: PS('all_askSummary', { names: list.slice(0, 20).join(', ') + (list.length > 20 ? ` +${list.length - 20}` : '') }) });
        return;
    }
    const notice = el('[data-np-notice]'); if (notice) { selectProc(notice.dataset.npNotice, { scroll: true }); return; }
    const view = el('[data-np-view]');
    if (view) {
        const v = view.dataset.npView, pr = state.sel.type === 'proc' ? find(state.sel.id) : null;
        if (state.view === 'pasos' && v !== 'pasos') state.memo = { id: state.sel.id, hi: state.hi }; // al volver a «Paso a paso» sigue donde iba
        state.view = v; state.hi = v === 'pasos' && state.memo && state.memo.id === state.sel.id ? state.memo.hi : ''; state.zoom = 1; state.full = false;
        if (pr && v === 'pasos') settleStep(pr, true);
        renderSpace(false); syncHash(); return;
    }
    const lista = el('[data-np-lista]'); if (lista) { setList(lista.dataset.npLista === '1'); return; }
    const mstep = el('[data-mp-step]'); if (mstep) { goOne(Number(mstep.dataset.mpStep), 'step'); return; }
    if (el('[data-mp-prev]')) { const pr = find(state.sel.id); if (pr) goOne(stepIndex(pr) - 1, 'prev'); return; }
    if (el('[data-mp-next]')) { const pr = find(state.sel.id); if (pr) goOne(stepIndex(pr) + 1, 'next'); return; }
    if (el('[data-np-done]')) { selectStart(true); return; } // «Listo: elegir otro proceso» = la entrada
    const orient = el('[data-np-orient]');
    if (orient) {
        state.orient = orient.dataset.npOrient; state.zoom = 1; renderSpace(false); syncHash();
        if (state.full) { state.zoom = autoZoom(); applyZoom(); } // en pantalla completa el nuevo giro también se ajusta
        return;
    }
    const zoom = el('[data-np-zoom]'); if (zoom) { setZoom(zoom.dataset.npZoom); return; }
    if (el('[data-np-full]')) { setFull(!state.full); return; }
    const mode = el('[data-np-mode]'); if (mode) { state.pos.mode = mode.dataset.npMode; state.pos.step = ''; keepFlowScroll(() => renderSpace(false)); syncHash(); return; }
    if (el('[data-np-prefresh]')) { loadPos(true); if (state.sel.type === 'all') keepMatScroll(() => renderSpace(false)); else keepFlowScroll(() => renderSpace(false)); return; }
    const posgo = el('[data-np-posgo]'); if (posgo) { goStep(posgo.dataset.npPosgo); return; }
    const node = el('[data-fl]'); if (node) { if (state.sel.type === 'all') selectAllStep(node.dataset.fl); else if (state.view === 'puesto') selectPosStep(node.dataset.fl); else goStep(node.dataset.fl); return; }
    const tourAll = el('[data-np-tour]');
    if (tourAll) { const p = find(tourAll.dataset.npTour); if (p) Dashboard.startScreenTour(tourItems(p), 0, { returnTo: SELF + hashOf(cur({ id: p.id, vuelta: true })) }); return; }
    const tour1 = el('[data-np-tour1]');
    if (tour1) { const s = state.screens.get(tour1.dataset.npTour1); if (s) Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0, { returnTo: SELF + hashOf(cur({ vuelta: true })) }); return; }
    const ask = el('[data-np-ask]');
    if (ask) { const s = state.screens.get(ask.dataset.npAsk); const p = find(ask.dataset.npFor); if (s) Dashboard.openSupportRequest({ summary: U('askSummary', { name: s.label, process: p ? p.title : '' }) }); }
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.full && $('np-root')) { setFull(false); return; }
    if ((event.key !== 'Enter' && event.key !== ' ') || !event.target || !event.target.closest) return;
    const node = event.target.closest('[data-fl]');
    if (!node || !$('np-root') || !$('np-root').contains(node)) return;
    event.preventDefault(); if (state.sel.type === 'all') selectAllStep(node.dataset.fl); else if (state.view === 'puesto') selectPosStep(node.dataset.fl); else goStep(node.dataset.fl);
});
document.addEventListener('change', (event) => {
    const el = event.target; if (!el || !$('np-root') || !$('np-root').contains(el)) return;
    if (el.id === 'np-p-person') { state.pos.person = el.value; state.pos.step = ''; keepFlowScroll(() => renderSpace(false)); syncHash(); }
    else if (el.id === 'np-p-access') { state.pos.access = el.value; state.pos.step = ''; keepFlowScroll(() => renderSpace(false)); syncHash(); }
    else if (el.id === 'np-a-person') { state.all.person = el.value; state.all.step = ''; redrawAll('np-a-person'); }
    else if (el.id === 'np-a-access') { state.all.access = el.value; state.all.step = ''; redrawAll('np-a-access'); }
    else if (el.id === 'np-a-proc') { state.all.proc = el.value; state.all.step = ''; redrawAll('np-a-proc'); }
    else if (el.id === 'np-a-only') { state.all.onlyAccess = el.checked; redrawAll('np-a-only'); }
    else if (el.id === 'np-a-idle') { state.all.showIdle = el.checked; redrawAll('np-a-idle'); }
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
        const vista = p.get('vista') === 'diagrama' ? 'diagrama' : p.get('vista') === 'puesto' ? 'puesto' : 'pasos';
        const mirada = p.get('mirada') === 'persona' || p.get('mirada') === 'acceso' ? p.get('mirada') : 'puesto';
        if (p.get('todo') && canAll()) {
            if (p.get('ver') === 'diagrama') state.orient = p.get('orient') === 'filas' ? 'rows' : 'columns';
            selectAll({ scroll: false, set: { mode: mirada, person: mirada === 'persona' ? (p.get('persona') || '') : '', access: mirada === 'acceso' ? (p.get('acceso') || '') : '', onlyAccess: p.get('solo') !== '0', showIdle: p.get('puestos') === 'todos', display: p.get('ver') === 'diagrama' ? 'diagram' : 'matrix', step: '', proc: find(p.get('filtro')) && !find(p.get('filtro')).isNotice ? p.get('filtro') : '' } });
        }
        else if (id && find(id)) selectProc(id, { view: vista, orient: p.get('orient') === 'filas' ? 'rows' : 'columns', hi: p.get('paso') || '', mode: mirada, person: p.get('persona') || '', access: p.get('acceso') || '', list: p.get('lista') === '1', scroll: !p.get('vuelta') && !!p.get('paso') });
        else selectStart(false); // también quita «vuelta» de la dirección: al recargar no vuelve a salir el aviso
        if (state.hi && state.sel.type === 'proc') { const one = oneMode(); const el = one ? $('np-onebox') : $(`np-s-${state.hi}`); if (el && el.scrollIntoView) el.scrollIntoView({ block: one ? 'nearest' : 'center' }); }
    } catch (err) {
        console.error('Nuestros Procesos failed to initialize:', err);
    }
}
window.NuestrosProcesos = { init };
})();
