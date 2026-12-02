// ---------------------------------------------------------------------------
// El marco que comparten las hojas de Material de apoyo que explican el sistema (Daniel, 2026-12-02: «Me gusta la Opción B… me vaya apareciendo en el espacio lo que voy seleccionando y me vaya explicando como si fuera recorrido
// en el espacio… ya si le pongo ver recorrido completo… al finalizar el recorrido me regrese a esta misma pantalla»; «Sí a las recomendaciones, empieza con Por Pantalla»). Hoy lo usa Por Pantalla; Por Acceso, Por Actividad y
// Nuestros Procesos lo usarán después con el mismo aspecto:
//   · la barra de «puertas» (Por Pantalla · Por Acceso · Por Actividad · Nuestros Procesos · Flujo de Sistema): solo las hojas que la persona tiene en su menú;
//   · la ruta clicable (hoja › apartado › pantalla), el aviso verde de regreso («Terminaste el recorrido de X. Seguimos donde estabas.») y el # de la dirección (apartado / pantalla / paso / vuelta);
//   · «lo último que viste»: se guarda SOLO en este navegador (localStorage), por persona y por departamento/área, y solo las direcciones: los nombres se leen del menú de ahora (cambian con el idioma y no sobreviven a un acceso quitado);
//   · los pasos en el espacio de una pantalla: «Qué es» y un paso por grupo (barra, filtros, botones, campos, columnas, otros) con los MISMOS textos del Modo ayuda que lee ScreenExplain.js.
// No guarda nada en el servidor y no cambia ningún texto, acceso ni recorrido: solo la forma.
// ---------------------------------------------------------------------------
(function () {
const t = (key, params) => Dashboard.t(key, params);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- las puertas ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const DOORS = ['cat-material-apoyo-por-pantalla', 'cat-material-apoyo-por-acceso', 'cat-material-apoyo-por-actividad', 'cat-material-apoyo-procesos', 'cat-material-apoyo-flujo'];
function doorsHtml(activeId) {
    const have = new Map();
    (Dashboard.getAreaAccessTree() || []).forEach((cat) => (cat.submenu || []).forEach((s) => { if (s.allowed && DOORS.includes(s.id)) have.set(s.id, s); }));
    const items = DOORS.filter((id) => have.has(id)).map((id) => have.get(id));
    if (items.length < 2) return ''; // con una sola hoja no hay a dónde pasar: no se dibuja una barra
    return `<nav class="mp-doors" aria-label="${esc(t('main.mpDoors'))}" data-help-key="mpPuertas">${items.map((s) => {
        const on = s.id === activeId;
        return `<a class="mp-door${on ? ' on' : ''}" href="${esc(s.href)}"${on ? ' aria-current="page"' : ''}><i class="bx ${esc(s.icon || 'bx-window-alt')}" aria-hidden="true"></i><span>${esc(s.label || t(s.labelKey, s.labelParams || {}))}</span></a>`;
    }).join('')}</nav>`;
}

// ---- la dirección (#apartado=…, #pantalla=…&paso=2, &vuelta=1) -----------------------------------------------------------------------------------------------------------------------------------
function parseHash() {
    const p = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
    return { apartado: p.get('apartado') || '', pantalla: p.get('pantalla') || '', paso: Math.max(1, parseInt(p.get('paso') || '1', 10) || 1), vuelta: p.get('vuelta') || '' };
}
function buildHash({ apartado = '', pantalla = '', paso = 1, vuelta = '' } = {}) {
    const p = new URLSearchParams();
    if (pantalla) { p.set('pantalla', pantalla); if (paso > 1) p.set('paso', String(paso)); } else if (apartado) p.set('apartado', apartado);
    if (vuelta) p.set('vuelta', vuelta);
    const s = p.toString();
    return s ? `#${s}` : '';
}
function setHash(h) { try { history.replaceState(null, '', `${location.pathname}${location.search}${h}`); } catch { /* sin historial */ } }

// ---- la ruta y el aviso ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
// parts: [{ label, attr }] — attr = atributos del botón (ya escapados); la última parte es donde estás y no es botón.
function routeHtml(parts) {
    return `<nav class="mp-route" aria-label="${esc(t('main.mpRoute'))}" data-help-key="mpRuta">${parts.map((p, i) => (i === parts.length - 1
        ? `<span class="mp-rc on" aria-current="page">${esc(p.label)}</span>`
        : `<button type="button" class="mp-rc" ${p.attr}>${esc(p.label)}</button>`)).join('<span class="mp-rsep" aria-hidden="true">›</span>')}</nav>`;
}
function bannerHtml(name) {
    return `<div class="mp-banner" role="status" data-help-key="mpAviso"><i class="bx bx-check-circle" aria-hidden="true"></i><span>${esc(t('main.mpBannerDone', { name }))}</span><button type="button" class="mp-banner-x" data-mp-close-banner data-help-key="mpCerrar">${esc(t('main.mpBannerClose'))}</button></div>`;
}

// ---- lo último que viste (solo en este navegador) --------------------------------------------------------------------------------------------------------------------------------------------
const RECENT_KEY = 'sgn_mp_recientes_v1';
const RECENT_MAX = 6;
const recentScope = () => `${Dashboard.getUserKey()}|${Dashboard.getAccessScope()}`;
function readRecentAll() { try { const all = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); return all && typeof all === 'object' && !Array.isArray(all) ? all : {}; } catch { return {}; } }
function recentsGet() { const arr = readRecentAll()[recentScope()]; return Array.isArray(arr) ? arr.filter((x) => x && typeof x.href === 'string').map((x) => x.href) : []; }
function recentsPush(href) {
    try {
        const all = readRecentAll();
        const k = recentScope();
        all[k] = [{ href, ts: Date.now() }, ...(Array.isArray(all[k]) ? all[k] : []).filter((x) => x && x.href !== href)].slice(0, RECENT_MAX);
        // un navegador compartido por varias personas/áreas no acumula sin límite
        const keys = Object.keys(all);
        if (keys.length > 30) keys.sort((a, b) => ((all[a][0] && all[a][0].ts) || 0) - ((all[b][0] && all[b][0].ts) || 0)).slice(0, keys.length - 30).forEach((x) => { delete all[x]; });
        localStorage.setItem(RECENT_KEY, JSON.stringify(all));
    } catch { /* sin almacenamiento: no se guarda y ya */ }
}

// ---- los pasos de una pantalla ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
// «Qué es» siempre va primero (si la pantalla no tiene ficha escrita lo dice); luego un paso por grupo que SÍ tenga algo (en el orden en que se ve la pantalla: barra de la tabla, filtros, botones, campos, columnas, otros).
const STEP_GROUPS = ['toolbar', 'filters', 'actions', 'fields', 'columns', 'other'];
const SHOW_FIRST = 4; // elementos que se ven de entrada en un paso; el resto sale con «Ver los otros N ›»
const stepsOf = (info) => ['what', ...STEP_GROUPS.filter((g) => ((info.groups && info.groups[g]) || []).length)];

function itemHtml(it) {
    return `<div class="mp-item"><b>${esc(it.name)}</b>${it.what ? `<p>${esc(it.what)}</p>` : ''}${it.example ? `<p class="mp-ex"><span>${esc(t('main.helpExampleLabel'))}</span> ${esc(it.example)}</p>` : ''}</div>`;
}
function stepBodyHtml(key, info, moreOpen) {
    if (key === 'what') {
        const total = window.ScreenExplain.countOf(info);
        return `<p class="mp-lead">${esc(info.description || t('main.mpNoDesc'))}</p>${total ? `<p class="admin-hint">${esc(t('main.ppActiveNote', { n: total }))}</p>` : `<p class="pp-empty">${esc(t('main.ppNothing'))}</p>`}`;
    }
    const items = info.groups[key] || [];
    const full = items.filter((i) => i.what && !i.generic);
    const names = items.filter((i) => !i.what || i.generic);
    const shown = moreOpen ? full : full.slice(0, SHOW_FIRST);
    const rest = full.length - SHOW_FIRST;
    return `<p class="admin-hint mp-ghint">${esc(t(`main.ppGroupHint_${key}`))}</p>${shown.map(itemHtml).join('')}
        ${rest > 0 ? `<button type="button" class="mp-more" data-mp-more aria-expanded="${moreOpen ? 'true' : 'false'}" data-help-key="mpMas">${esc(moreOpen ? t('main.mpLess') : t('main.mpMore', { n: rest }))}</button>` : ''}
        ${names.length ? `<div class="mp-chips"><span class="mp-q">${esc(t(key === 'columns' ? 'main.ppOtherColumns' : 'main.ppOtherNames'))}</span>${names.map((n) => `<span class="mp-chip">${esc(n.name)}</span>`).join('')}</div>` : ''}`;
}
// La barra de pasos + la tarjeta del paso + Anterior/Siguiente. i = paso actual (0 = «Qué es»); visited = pasos ya vistos (llevan palomita).
function stepBoxHtml({ info, steps, i, visited, moreOpen }) {
    const key = steps[i];
    const last = i === steps.length - 1;
    const pills = steps.map((k, n) => `<button type="button" class="mp-stp${n === i ? ' on' : ''}${n !== i && visited.has(n) ? ' done' : ''}" data-mp-step="${n}"${n === i ? ' aria-current="step"' : ''} data-help-key="mpPasos"><span class="mp-n" aria-hidden="true">${n !== i && visited.has(n) ? '✓' : n + 1}</span><span>${esc(t(`main.mpStep_${k}`))}</span></button>`).join('');
    const count = key === 'what' ? '' : `<span class="mp-count">${(info.groups[key] || []).length}</span>`;
    return `<div class="mp-stepper" role="group" aria-label="${esc(t('main.mpStepOf', { i: i + 1, n: steps.length }))}">${pills}</div>
        <article class="mp-stepcard" data-help-key="mpPaso">
            <div class="mp-kicker">${esc(t('main.mpStepOf', { i: i + 1, n: steps.length }))}</div>
            <h4>${esc(key === 'what' ? t('main.mpStepWhatTitle') : t(`main.ppGroup_${key}`))} ${count}</h4>
            ${stepBodyHtml(key, info, moreOpen)}
            <div class="mp-navrow">
                <button type="button" class="btn btn-secondary"${i === 0 ? ' disabled' : ''} data-mp-prev data-help-key="mpAnterior">${esc(t('main.mpPrev'))}</button>
                ${last ? `<button type="button" class="btn" data-mp-done data-help-key="mpSiguiente">${esc(t('main.mpDone'))}</button>` : `<button type="button" class="btn" data-mp-next data-help-key="mpSiguiente">${esc(t('main.mpNext'))}</button>`}
            </div>
        </article>`;
}

window.MaterialMarco = { doorsHtml, parseHash, buildHash, setHash, routeHtml, bannerHtml, recentsGet, recentsPush, stepsOf, stepBoxHtml, esc };
})();
