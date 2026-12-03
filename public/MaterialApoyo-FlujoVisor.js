// ---------------------------------------------------------------------------
// Material de apoyo › Flujo de Sistema (Daniel, 2026-12-02: «Flujo de sistema: los mapeos del sistema con los del cliente, dónde aplica cada cosa, reglas de negocio de cada proceso»; «Sí a las recomendaciones»: primero la TABLA DE
// MAPEO y luego los diagramas; «Sí, sigue con Flujo de Sistema» → «Los mismos procesos + una regla por paso» y «Solo las reglas que el sistema ya hace cumplir»).
//   · Los pasos son los MISMOS de Nuestros Procesos (public/data/support-processes.json + processes.<proceso>.<paso>.*): aquí no se escribe ningún paso dos veces. Lo único nuevo de cada paso es su regla de negocio
//     (processes.<proceso>.<paso>.rule, una línea por regla) y, en las decisiones, quién la toma (.decider). Solo se escriben reglas que el código del sistema ya hace cumplir; las propias del cliente que el sistema no revisa las
//     agrega SGN con él después.
//   · Por proceso, una tabla: Paso del cliente · Dónde aplica en el sistema (la pantalla, con si la persona tiene el acceso, «Recorrer», «Abrir» o «Pedir este acceso») · Regla de negocio · Quién decide.
//     El diagrama de flujo con carriles ya vive en Nuestros Procesos: de aquí se llega con un enlace (solo si la persona tiene esa hoja).
//   · Es el MISMO marco de las otras hojas de Material de apoyo (MaterialApoyoMarco.js): puertas, riel, ruta, aviso verde de regreso de un recorrido. Debajo queda la biblioteca de archivos, llamada «Documentos».
//   · Solo salen los procesos que usan alguna pantalla del departamento/área elegido. No guarda nada.
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const M = window.MaterialMarco;
const esc = M.esc;
const $ = (id) => document.getElementById(id);
const SELF = 'MaterialApoyo-Flujo.html';
const PROCESOS = 'MaterialApoyo-Procesos.html';
const F = (k, p) => t(`processes.flow.${k}`, p);
const U = (k, p) => t(`processes.ui.${k}`, p);
const KIND_ICON = { start: 'bx-flag', physical: 'bx-walk', system: 'bx-window-alt', phone: 'bx-mobile-alt', decision: 'bx-help-circle', notice: 'bx-bell', auto: 'bx-cog', person: 'bx-user' };
const NOTICE_ICON = { authorization: 'bx-check-shield', alert: 'bx-error-circle', aviso: 'bx-bell', support: 'bx-support' };
const NOTICE_TONE = { authorization: 'auth', alert: 'alert', aviso: 'alert', support: 'sup' }; // el mismo mapa de MaterialApoyoDiagrama.js (el color de cada aviso)
const state = { q: '', procs: [], noticeDefs: [], screens: new Map(), sel: '', hi: '', banner: '', onlyRules: false };

// El texto de i18n o '' si no está (Dashboard.t devuelve la clave cuando falta)
const opt = (key) => { const v = t(key); return v === key ? '' : v; };
const tx = (pid, sid, k) => opt(`processes.${pid}.${sid}.${k}`);

// ---- lo que la persona tiene ---------------------------------------------------------------------------------------------------------------------------------------------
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
// ¿la persona tiene la hoja «Nuestros Procesos» en su menú? (de ahí salen el diagrama y los avisos del sistema)
const hasProcesosDoor = () => (Dashboard.getAreaAccessTree() || []).some((cat) => (cat.submenu || []).some((s) => s.id === 'cat-material-apoyo-procesos' && s.allowed));

// Un proceso listo para dibujar: sus pasos con textos, regla y el acceso de ESTA persona (access: 'yes' | 'no' | 'missing' | '' si el paso no usa pantalla)
function build(def) {
    const steps = def.steps.map((st, i) => {
        const out = { ...st, n: i + 1, title: tx(def.id, st.id, 'title'), text: tx(def.id, st.id, 'text'), rule: tx(def.id, st.id, 'rule'), decider: tx(def.id, st.id, 'decider'), access: '' };
        if (st.kind === 'decision') { out.yes = tx(def.id, st.id, 'yes'); out.no = tx(def.id, st.id, 'no'); }
        if (st.screen) { const s = state.screens.get(st.screen); out.scr = s || null; out.access = s ? (s.allowed ? 'yes' : 'no') : 'missing'; }
        if (st.altScreen) out.alt = state.screens.get(st.altScreen) || null;
        return out;
    });
    const gated = steps.filter((s) => s.access === 'yes' || s.access === 'no');
    return {
        id: def.id, icon: def.icon || 'bx-git-compare', title: opt(`processes.${def.id}.title`), where: opt(`processes.${def.id}.where`), lead: opt(`processes.${def.id}.lead`),
        def, steps, rules: steps.filter((s) => s.rule).length, have: gated.filter((s) => s.access === 'yes').length, total: gated.length,
        relevant: steps.some((s) => s.scr || s.alt),
    };
}
function buildAll() { state.screens = loadScreens(); state.procs = (state.procDefs || []).map(build).filter((p) => p.relevant); }
const find = (id) => state.procs.find((p) => p.id === id) || null;
const tourItems = (p) => { const seen = new Set(); return p.steps.filter((s) => s.scr && s.access === 'yes' && !seen.has(s.scr.href) && seen.add(s.scr.href)).map((s) => ({ href: s.scr.href, label: s.scr.label, catLabel: s.scr.catLabel })); };
const noticeFlow = (kind) => state.noticeDefs.find((n) => n.notice === kind) || null;

// ---- la dirección: #proceso=…&paso=…&reglas=1&vuelta=1 ----------------------------------------------------------------------------------------------------------------------
function hashOf(o) {
    const p = new URLSearchParams();
    if (o.id) { p.set('proceso', o.id); if (o.hi) p.set('paso', o.hi); if (o.only) p.set('reglas', '1'); }
    if (o.vuelta) p.set('vuelta', '1');
    const s = p.toString();
    return s ? `#${s}` : '';
}
const cur = (extra) => ({ id: state.sel, hi: state.hi, only: state.onlyRules, ...(extra || {}) });
const syncHash = () => M.setHash(hashOf(cur()));

// ---- el riel ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const subOf = (p) => `${U('stepsN', { n: p.steps.length })} · ${F('rulesN', { n: p.rules })}`;
function railItem(p) {
    const on = state.sel === p.id;
    return `<button type="button" class="mp-screen np-item${on ? ' on' : ''}" data-fx-proc="${esc(p.id)}" data-help-key="flProceso"${on ? ' aria-current="true"' : ''}><i class="bx ${esc(p.icon)}" aria-hidden="true"></i><span>${esc(p.title)}</span><small class="np-sub">${esc(subOf(p))}</small></button>`;
}
function railHtml() {
    const q = state.q.trim().toLowerCase();
    const list = state.procs.filter((p) => !q || `${p.title} ${p.where}`.toLowerCase().includes(q));
    const home = `<button type="button" class="mp-home${state.sel ? '' : ' on'}" data-fx-home data-help-key="flInicio"><i class="bx bx-home-alt" aria-hidden="true"></i><span>${esc(U('startTitle'))}</span></button>`;
    const body = list.length ? `<section class="mp-cat open np-group"><div class="np-group-title">${esc(F('railProcesses'))}</div>${list.map(railItem).join('')}</section>` : `<p class="pp-empty">${esc(U(q ? 'noMatch' : 'noneHere'))}</p>`;
    return home + body;
}
function renderRail() { const box = $('fx-rail-list'); if (box) box.innerHTML = railHtml(); }

// ---- el espacio: inicio -----------------------------------------------------------------------------------------------------------------------------------------------------------
function cardHtml(p) {
    const cover = p.total ? `<span class="mp-tag${p.have === p.total ? ' ok' : ''}">${esc(U('accessOf', { n: p.have, m: p.total }))}</span>` : '';
    return `<button type="button" class="mp-card" data-fx-proc="${esc(p.id)}" data-help-key="flProceso"><b><i class="bx ${esc(p.icon)}" aria-hidden="true"></i><span>${esc(p.title)}</span></b><small>${esc(p.where)}</small><small>${esc(subOf(p))}</small>${cover}</button>`;
}
function startHtml() {
    const body = state.procs.length
        ? `<div class="mp-cards">${state.procs.map(cardHtml).join('')}</div>`
        : `<p class="pp-empty">${esc(U('noneHere'))}</p>`;
    return `<section class="mp-start" data-help-key="flInicio"><h3>${esc(U('startTitle'))}</h3><p class="admin-hint">${esc(F('startLead'))}</p>
        <div class="mp-block"><h4>${esc(F('railProcesses'))}</h4>${body}</div>
        <p class="admin-hint">${esc(F('startNote'))}</p></section>`;
}

// ---- el espacio: un proceso, su tabla de mapeo ---------------------------------------------------------------------------------------------------------------------------
const accessTag = (access) => (access === 'yes'
    ? `<span class="mp-tag ok"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.mpHave'))}</span>`
    : access === 'no'
        ? `<span class="mp-tag np-no"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.paLocked'))}</span>`
        : `<span class="mp-tag">${esc(U('accMissing'))}</span>`);
const chipHtml = (s) => `<span class="np-chip"><i class="bx ${esc(s.icon)}" aria-hidden="true"></i><b>${esc(s.label)}</b><small>${esc(s.catLabel)}</small></span>`;
const askBtn = (s, p) => (canAsk() ? `<button type="button" class="btn btn-secondary np-ask" data-fx-ask="${esc(s.href)}" data-fx-for="${esc(p.id)}" data-help-key="paPedir">${esc(t('main.paAsk'))}</button>` : '');
function toneOf(st) {
    const first = Array.isArray(st.notice) ? st.notice[0] : st.notice;
    return st.kind === 'notice' ? (NOTICE_TONE[first] || 'sup') : (st.tone || (st.kind === 'person' ? st.lane : ''));
}

// «Dónde aplica en el sistema»: la pantalla (con el acceso de la persona y lo que puede hacer), el celular, el aviso del sistema o «fuera del sistema»
function whereHtml(p, st) {
    if (st.scr) {
        const actions = st.access === 'yes'
            ? `<span class="np-acts"><button type="button" class="btn np-tour1" data-fx-tour1="${esc(st.scr.href)}" data-fx-step="${esc(st.id)}" data-help-key="ppRecorrer">${esc(t('main.rpTourScreen'))}</button><a class="btn btn-secondary np-open" href="${esc(st.scr.href)}" data-help-key="ppAbrir">${esc(t('main.ppOpen'))}</a></span>`
            : `<span class="np-acts">${askBtn(st.scr, p)}</span>`;
        return `<div class="np-access">${chipHtml(st.scr)}${accessTag(st.access)}${actions}</div>`;
    }
    if (st.screen) return `<div class="np-access">${accessTag('missing')}</div>`;
    if (st.kind === 'notice') {
        const door = hasProcesosDoor();
        const list = Array.isArray(st.notice) ? st.notice : [st.notice];
        const items = list.map((k) => {
            const f = noticeFlow(k); if (!f) return '';
            const inner = `<i class="bx ${esc(NOTICE_ICON[k] || 'bx-bell')}" aria-hidden="true"></i><span>${esc(F('bellWhere', { name: U(`notice_${k}`) }))}</span>${door ? `<em>${esc(U('noticeSee'))}&nbsp;›</em>` : ''}`;
            return door ? `<a class="np-notice fx-notice" href="${PROCESOS}#proceso=${esc(f.id)}" data-tone="${esc(NOTICE_TONE[k] || 'sup')}" data-help-key="npAviso">${inner}</a>` : `<span class="np-notice fx-notice" data-tone="${esc(NOTICE_TONE[k] || 'sup')}">${inner}</span>`;
        }).join('');
        return items ? `<div class="np-notices">${items}</div>` : `<span class="fx-muted">—</span>`;
    }
    let out = '';
    if (st.kind === 'phone') out = `<span class="fx-where"><i class="bx bx-mobile-alt" aria-hidden="true"></i> ${esc(F('phoneWhere'))}</span>`;
    else if (st.kind === 'start' || st.kind === 'physical' || st.kind === 'person') out = `<span class="fx-muted">${esc(F('outside'))}</span>`;
    else out = `<span class="fx-muted">—</span>`;
    if (st.alt) out += `<div class="np-access np-alt"><span class="np-also">${esc(U('alsoDesktop'))}</span>${chipHtml(st.alt)}${accessTag(st.alt.allowed ? 'yes' : 'no')}${st.alt.allowed ? `<a class="pa-link" href="${esc(st.alt.href)}">${esc(t('main.ppOpen'))}</a>` : ''}</div>`;
    return out;
}
// «Quién decide»: solo las decisiones (el sistema, una persona o quien está en el lugar) y, si el sistema lo define, quién exactamente
function whoHtml(st) {
    if (st.kind !== 'decision') return `<span class="fx-muted">—</span>`;
    return `${st.who ? `<b>${esc(U(`who_${st.who}`))}</b>` : ''}${st.decider ? `<span class="fx-decider">${esc(st.decider)}</span>` : ''}`;
}
function ruleHtml(st) {
    const lines = String(st.rule || '').split('\n').map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return `<span class="fx-muted">${esc(F('noRule'))}</span>`;
    return lines.length === 1 ? `<p class="fx-rule">${esc(lines[0])}</p>` : `<ul class="fx-rules">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
}
function rowHtml(p, st) {
    const kind = st.side ? 'lateral' : st.kind;
    const tone = toneOf(st);
    const toneAttr = tone ? ` data-tone="${esc(tone)}"` : '';
    const branches = st.kind === 'decision'
        ? `<div class="fx-branches"><span class="fx-br fx-yes"><b>${esc(t('processes.yes'))}</b> ${esc(st.yes)}</span><span class="fx-br fx-no"><b>${esc(t('processes.no'))}</b> ${esc(st.no)}</span></div>` : '';
    return `<tr class="fx-row${st.rule ? ' has-rule' : ''}${state.hi === st.id ? ' on' : ''}" id="fx-s-${esc(st.id)}" data-help-key="flPaso">
        <th scope="row" class="fx-c fx-cstep" data-label="${esc(F('colStep'))}"><div class="fx-stephd"><span class="np-hd np-k-${esc(st.kind)}"${toneAttr} aria-hidden="true"><i class="bx ${esc(KIND_ICON[st.kind] || 'bx-circle')}"></i></span><div class="fx-step"><div class="fx-title"><span class="np-num">${st.n}</span><b>${esc(st.title)}</b></div><span class="mp-tag np-kind np-k-${esc(st.kind)}"${toneAttr}>${esc(U(`kind_${kind}`))}</span>${branches}</div></div></th>
        <td class="fx-c fx-cwhere" data-label="${esc(F('colWhere'))}">${whereHtml(p, st)}</td>
        <td class="fx-c fx-crule" data-label="${esc(F('colRule'))}">${ruleHtml(st)}</td>
        <td class="fx-c fx-cwho" data-label="${esc(F('colWho'))}">${whoHtml(st)}</td></tr>`;
}
function tableHtml(p) {
    const rows = p.steps.filter((st) => !state.onlyRules || st.rule);
    const head = `<thead><tr><th scope="col" data-help-key="flColPaso">${esc(F('colStep'))}</th><th scope="col" data-help-key="flColDonde">${esc(F('colWhere'))}</th><th scope="col" data-help-key="flColRegla">${esc(F('colRule'))}</th><th scope="col" data-help-key="flColQuien">${esc(F('colWho'))}</th></tr></thead>`;
    if (!rows.length) return `<p class="pp-empty">${esc(F('noRulesHere'))}</p>`;
    return `<div class="fx-tablewrap" data-help-key="flTabla"><table class="fx-table" aria-label="${esc(F('tableAria', { name: p.title }))}">${head}<tbody>${rows.map((st) => rowHtml(p, st)).join('')}</tbody></table></div>`;
}
function procHtml(p) {
    const items = tourItems(p);
    const tour = items.length ? `<button type="button" class="btn" data-fx-tour="${esc(p.id)}" data-help-key="flRecorrer">${esc(U('tourAll', { n: items.length }))}</button>` : '';
    const diagram = hasProcesosDoor() ? `<a class="btn btn-secondary" href="${PROCESOS}#proceso=${esc(p.id)}&amp;vista=diagrama" data-help-key="flVerDiagrama">${esc(F('seeDiagram'))}</a>` : '';
    const sub = [p.where, U('stepsN', { n: p.steps.length }), F('rulesN', { n: p.rules }), p.total ? U('accessOf', { n: p.have, m: p.total }) : ''].filter(Boolean).join(' · ');
    return `<article class="mp-view np-proc fx-proc" data-help-key="flProceso">
        ${M.routeHtml([{ label: F('title'), attr: 'data-fx-home' }, { label: p.title }], 'flRuta')}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${esc(p.icon)}"></i></span><div class="mp-ftitle"><h3>${esc(p.title)}</h3><span class="mp-sub">${esc(sub)}</span></div>${tour || diagram ? `<div class="mp-fact">${tour}${diagram}</div>` : ''}</header>
        ${p.lead ? `<p class="mp-lead">${esc(p.lead)}</p>` : ''}
        <label class="pa-lockchk fx-only" data-help-key="flSoloReglas"><input type="checkbox" id="fx-only"${state.onlyRules ? ' checked' : ''}> <span>${esc(F('onlyRules'))}</span></label>
        <div class="np-view">${tableHtml(p)}</div>
        <p class="admin-hint np-note">${esc(F('note'))}</p></article>`;
}

function renderSpace(scroll) {
    const box = $('fx-space'); if (!box) return;
    const wrap = $('fx-wrap');
    const p = state.sel ? find(state.sel) : null;
    if (p) box.innerHTML = procHtml(p); else { state.sel = ''; state.hi = ''; box.innerHTML = startHtml(); }
    if (wrap) wrap.classList.toggle('has-sel', !!state.sel);
    renderRail();
    if (scroll) {
        const el = state.hi ? $(`fx-s-${state.hi}`) : box;
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: state.hi ? 'center' : 'nearest' });
    }
}
function selectStart(scroll) { state.sel = ''; state.hi = ''; renderSpace(scroll); syncHash(); }
function selectProc(id, o = {}) {
    if (!find(id)) { selectStart(false); return; }
    state.sel = id; state.hi = o.hi || '';
    if (o.only !== undefined) state.onlyRules = !!o.only;
    renderSpace(o.scroll !== false);
    syncHash();
}

// ---- la pantalla -------------------------------------------------------------------------------------------------------------------------------------------------------------------------
function render() {
    $('fx-root').innerHTML = `<section class="mp-top" data-help-key="flPagina">
        ${M.doorsHtml('cat-material-apoyo-flujo')}
        <div class="mp-head"><h2>${esc(F('title'))}</h2><p class="admin-hint">${esc(F('lead'))}</p></div>
        <div id="fx-banner-slot">${state.banner ? M.bannerHtml(state.banner) : ''}</div>
        <div class="mp-wrap" id="fx-wrap">
            <aside class="mp-rail"><input class="so-fld mp-q-input" type="search" id="fx-q" value="${esc(state.q)}" placeholder="${esc(F('searchPh'))}" aria-label="${esc(F('searchPh'))}" data-help-key="ppBuscar">
                <div class="mp-rail-list" id="fx-rail-list"></div></aside>
            <div class="mp-space" id="fx-space"></div>
        </div></section>`;
    renderRail();
}

document.addEventListener('click', (event) => {
    const root = $('fx-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const el = (sel) => event.target.closest(sel);
    if (el('[data-mp-close-banner]')) { state.banner = ''; const slot = $('fx-banner-slot'); if (slot) slot.innerHTML = ''; return; }
    if (el('[data-fx-home]')) { selectStart(true); return; }
    const proc = el('[data-fx-proc]'); if (proc) { selectProc(proc.dataset.fxProc, { scroll: true }); return; }
    // «Recorrer las pantallas de este proceso»: abre de verdad sus pantallas en cadena y las explica encima (RecorridoPantalla.js); al terminar, omitir o con Esc regresa aquí, al mismo proceso
    const tourAll = el('[data-fx-tour]');
    if (tourAll) { const p = find(tourAll.dataset.fxTour); if (p) Dashboard.startScreenTour(tourItems(p), 0, { returnTo: SELF + hashOf(cur({ id: p.id, hi: '', vuelta: true })) }); return; }
    // una sola pantalla: regresa a ese mismo paso (esa fila sale marcada)
    const tour1 = el('[data-fx-tour1]');
    if (tour1) {
        const s = state.screens.get(tour1.dataset.fxTour1);
        if (s) { state.hi = tour1.dataset.fxStep || ''; Dashboard.startScreenTour([{ href: s.href, label: s.label, catLabel: s.catLabel }], 0, { returnTo: SELF + hashOf(cur({ vuelta: true })) }); }
        return;
    }
    const ask = el('[data-fx-ask]');
    if (ask) { const s = state.screens.get(ask.dataset.fxAsk); const p = find(ask.dataset.fxFor); if (s) Dashboard.openSupportRequest({ summary: U('askSummary', { name: s.label, process: p ? p.title : '' }) }); }
});
document.addEventListener('change', (event) => {
    const el = event.target; if (!el || el.id !== 'fx-only' || !$('fx-root') || !$('fx-root').contains(el)) return;
    state.onlyRules = !!el.checked; renderSpace(false); syncHash();
    const again = $('fx-only'); if (again && again.focus) again.focus();
});
document.addEventListener('input', (event) => { if (event.target && event.target.id === 'fx-q') { state.q = event.target.value; renderRail(); } });
document.addEventListener('dashboard:area-changed', () => { if (!$('fx-root') || !$('fx-root').innerHTML) return; buildAll(); render(); renderSpace(false); });

// Lo llama MaterialApoyo-Flujo.js cuando Dashboard ya arrancó
async function init() {
    if (!$('fx-root')) return;
    try {
        let data = {};
        try { const res = await fetch('data/support-processes.json', { cache: 'no-cache' }); data = res.ok ? await res.json() : {}; } catch { data = {}; }
        state.procDefs = data.processes || []; state.noticeDefs = data.notices || [];
        buildAll();
        const p = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
        if (p.get('vuelta')) { const f = find(p.get('proceso')); if (f) state.banner = f.title; }
        render();
        const id = p.get('proceso');
        if (id && find(id)) selectProc(id, { hi: p.get('paso') || '', only: p.get('reglas') === '1', scroll: !p.get('vuelta') && !!p.get('paso') });
        else selectStart(false); // también quita «vuelta» de la dirección: al recargar no vuelve a salir el aviso
        if (state.hi) { const el = $(`fx-s-${state.hi}`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
    } catch (err) {
        console.error('Flujo de Sistema failed to initialize:', err);
    }
}
window.FlujoSistema = { init };
})();
