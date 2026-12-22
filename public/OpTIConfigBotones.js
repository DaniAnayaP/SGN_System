// ---------------------------------------------------------------------------
// TI › Configuración Compañía › Configuración de botones: la configuración de botones de TODA la compañía.
//   · Antes solo fijaba cinco ajustes (Botón Salir, Departamento, Área, Centros de Costo y Tamaño del Sistema) para quien todavía no eligió lo suyo. Siguen siendo las primeras tarjetas y NO cambian: lo guardado sigue valiendo.
//   · Daniel, 2026-12-15, Detalle 4: «aquí me debe dejar seleccionar todos los botones que tengo en todo lo contratado, de ahí agregar una nueva configuración de botón, y a cada botón se le agregan los criterios que se le puedan asignar».
//     La lista de botones sale de UN solo catálogo del servidor (buttonRules.js, vía GET /api/business/button-defaults): agregar un botón nuevo al sistema es una línea allá y aparece aquí solo.
//   · Cada botón lleva sus criterios (cómo arranca, valor por defecto y seis más: para quién aplica, candado, nombre, orden, dónde se aplica, aviso). Lo que todavía no se puede aplicar sin rediseñar la barra
//     («Cómo se ve al arrancar») sale desactivado con «Próximamente». Todo se resuelve en el servidor; esta pantalla solo captura.
//   · Solo el administrador del cliente cambia; cada criterio que cambia queda en el historial (tabla «config-botones»). Rutas en server.js (/api/business/button-defaults, /api/business/button-rules).
//   · Pieza 2: «Agregar nueva configuración» lista TODAS las selecciones de decisión del sistema (Idioma, Estilo, Letra de las tablas, Barra de arriba, Ruta de acceso, Vista de categorías…), no solo las 9 de antes. Las que ya se pueden
//     fijar traen sus opciones (la primera, «Que cada persona elija», no cambia nada) y las que todavía no salen con «Próximamente» y no se pueden agregar. Dónde se aplica solo deja marcar donde la selección existe.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/button-defaults';
const RULES_API = '/api/business/button-rules';
const PREVIEW_API = '/api/business/button-rules-preview';
const HISTORY_KEY = 'config-botones';
const UI_SCALE_LEVELS = [70, 80, 90, 100, 110, 120, 130, 140]; // los mismos 8 tamaños de Dashboard.js (el 4 es «Ideal»)
const IDEAL_LEVEL = 4;
const TYPE_ORDER = ['entrar', 'sesion', 'pantalla', 'descargar', 'crear', 'acciones'];
const TYPE_KEY = { entrar: 'main.mbTypeEntrar', sesion: 'main.mbTypeSesion', pantalla: 'main.cbrTypePantalla', descargar: 'main.mbTypeDescargar', crear: 'main.mbTypeCrear', acciones: 'main.mbTypeAcciones' };
const ICON = { department: 'D', area: 'Á', costCenters: 'C', logout: 'S', uiScale: 'T', download: '↓', createHr: '+', createSupport: '+', authorize: '✓', language: 'I', style: 'E', tableFont: 'Aa', topBar: '⌃', breadcrumb: '›', categoryView: '▦' };
// el texto de cada forma de arrancar (Al entrar se llama distinto que en «Todos mis botones»: aquí lo fija la compañía)
const MODE_KEY = {
    last: 'main.cbrOptLast', fixed: 'main.cbrOptFixed', ask: 'main.cbrOptAsk', confirm: 'main.mbOptConfirm', direct: 'main.mbOptDirect', xlsx: 'main.mbOptXlsx', csv: 'main.mbOptCsv', pdf: 'main.mbOptPdf',
    empty: 'main.mbOptEmptyForm', mine: 'main.mbOptMySite', screen: 'main.mbOptScreenHere', never: 'main.mbOptNever', always: 'main.mbOptAlways',
};
// Idioma, Estilo, Letra de las tablas… traen el texto de sus opciones en el catálogo (modeKeys: textos del idioma; modeRaw: tal cual, como «85 %»); las de siempre, de MODE_KEY
function modeText(key, mode) {
    const entry = state ? state.catalog.find((b) => b.key === key) : null;
    if (entry && entry.modeRaw && entry.modeRaw[mode]) return entry.modeRaw[mode] + (entry.modeIdeal === mode ? ` · ${t('main.uiScaleIdeal')}` : '');
    if (entry && entry.modeKeys && entry.modeKeys[mode]) return t(entry.modeKeys[mode]);
    return key === 'download' && mode === 'ask' ? t('main.mbOptAskAlways') : t(MODE_KEY[mode] || mode);
}
const surfacesOf = (entry) => (Array.isArray(entry.surfaces) && entry.surfaces.length ? entry.surfaces : ['web', 'app']);
const $ = (id) => document.getElementById(id);
function t(key, params) {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
}
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOCK_SVG = '<svg class="cbr-lock" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true" focusable="false"><rect x="2" y="5.5" width="8" height="5.5" rx="1.2"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg>';
// state: lo del servidor (defaults, canEdit, options, catalog, rules, audience) + selected (la clave elegida) + draft (lo que se está editando) + dirty
let state = null;
let draft = null;
let dirty = false;
let preview = { userId: '', data: null, loading: false };
let addPicked = new Set();
let lastFocus = null;

const entryOf = (key) => state.catalog.find((b) => b.key === key);
const configuredEntries = () => state.catalog.filter((b) => b.configured);
const nameOf = (entry) => t(entry.nameKey);
const legacyOf = (d) => ({ logoutMode: d.logoutMode || '', uiScale: d.uiScale || 0, department: d.department || '', area: d.area || '', costCenters: d.costCenters === 'all' || !d.costCenters ? 'all' : [...d.costCenters] });
const deptLabel = (key) => { const dept = (Dashboard.DEPARTMENTS || []).find((x) => x.key === key); return dept ? t(dept.labelKey) : key; };
const areaLabel = (department, id) => { const a = ((state.options.areas || {})[department] || []).find((x) => x.id === id); return a ? t(a.labelKey, a.labelParams || {}) : id; };
const sizeLabel = (level) => (level === IDEAL_LEVEL ? `${UI_SCALE_LEVELS[level - 1]}% · ${t('main.uiScaleIdeal')}` : `${UI_SCALE_LEVELS[level - 1]}%`);

// ---- la regla de un botón: lo guardado o, si todavía no tiene, la de «como siempre» ------------------------------------------------------------------------------------------------------------------------
function defaultRuleFor(entry) {
    let mode = entry.defaultMode || null;
    if (entry.type === 'entrar') {
        const d = state.defaults;
        const has = entry.key === 'department' ? !!d.department : entry.key === 'area' ? !!d.area : (Array.isArray(d.costCenters) && d.costCenters.length > 0);
        mode = has ? 'fixed' : 'last'; // lo que pasa hoy: con valor de la compañía se aplica; sin valor, el último que usó
    }
    const places = surfacesOf(entry);
    return { mode, fallback: 'last', audience: { type: 'all', positions: [], sites: [], costCenters: [], people: [] }, locked: false, label: '', order: null, apps: { web: places.includes('web'), app: places.includes('app') }, notify: false };
}
function storedRule(entry) {
    const stored = state.rules[entry.key];
    if (!stored) return null;
    const base = defaultRuleFor(entry);
    const r = stored.rule || {};
    return { ...base, ...r, audience: { ...base.audience, ...(r.audience || {}) }, apps: { ...base.apps, ...(r.apps || {}) } };
}
const ruleOf = (entry) => storedRule(entry) || defaultRuleFor(entry);
const clone = (v) => JSON.parse(JSON.stringify(v));

// ---- resumen de cada tarjeta de la lista ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
function valueSummary(entry, rule, legacy) {
    const d = legacy;
    if (entry.key === 'logout') return d.logoutMode ? modeText('logout', d.logoutMode) : t('main.cbNoValue');
    if (entry.key === 'uiScale') return d.uiScale ? sizeLabel(d.uiScale) : t('main.cbNoValue');
    if (entry.type === 'entrar') {
        if (rule.mode === 'last') return t('main.cbrOptLast');
        if (rule.mode === 'ask') return t('main.cbrOptAsk');
        if (entry.key === 'department') return d.department ? t('main.mbFixedValue', { value: deptLabel(d.department) }) : t('main.cbNoValue');
        if (entry.key === 'area') return d.area ? t('main.mbFixedValue', { value: areaLabel(d.department, d.area) }) : t('main.cbNoValue');
        return t('main.mbFixedValue', { value: d.costCenters === 'all' ? t('main.cbAllCenters') : d.costCenters.map((id) => { const cc = state.options.costCenters.find((c) => c.id === id); return cc ? (cc.name || cc.code) : id; }).join(', ') });
    }
    return modeText(entry.key, rule.mode);
}
function renderList() {
    const nav = $('cbr-list');
    nav.setAttribute('aria-label', t('main.cbrListLabel'));
    const items = configuredEntries();
    nav.innerHTML = TYPE_ORDER.map((type) => {
        const rows = items.filter((b) => b.type === type);
        if (!rows.length) return '';
        return `<div class="cbr-grp">${esc(t(TYPE_KEY[type]))}</div>${rows.map((entry) => {
            const isSel = state.selected === entry.key;
            const rule = isSel && draft ? draft.rule : ruleOf(entry); // la tarjeta elegida muestra lo que se está editando, antes de guardar
            const tags = [rule.locked ? `<span class="cbr-tag cbr-tag-lock" title="${esc(t('main.cbrLockedTag'))}">${LOCK_SVG}<span class="cbr-sr">${esc(t('main.cbrLockedTag'))}</span></span>` : ''].join('');
            const aud = rule.audience.type !== 'all' ? ` · ${t(`main.cbrAud_${rule.audience.type}`)}` : '';
            return `<button type="button" class="cbr-item" data-cbr-key="${entry.key}" aria-current="${isSel}" data-help-key="cbrTarjeta"><span class="cbr-ic" aria-hidden="true">${esc(ICON[entry.key] || '•')}</span>`
                + `<span class="cbr-tx"><b>${esc(rule.label || nameOf(entry))}</b><small>${esc(valueSummary(entry, rule, state.legacyView(entry)) + aud)}</small></span>${tags}</button>`;
        }).join('')}`;
    }).join('');
}

// ---- el editor del botón elegido ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
function radios(name, options, current, disabled, extra) {
    return `<div class="cbr-opts" role="radiogroup">${options.map(([value, label]) => `<label class="cbr-opt${current === value ? ' on' : ''}"><input type="radio" name="${name}" value="${esc(value)}" data-cbr="${name}"${current === value ? ' checked' : ''}${disabled ? ' disabled' : ''}${extra || ''}><span>${esc(label)}</span></label>`).join('')}</div>`;
}
function checkbox(attr, value, label, checked, disabled) {
    return `<label class="cbr-chk"><input type="checkbox" ${attr}="${esc(value)}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}><span>${esc(label)}</span></label>`;
}
function startValueControl(entry, ro) {
    const d = draft.legacy;
    if (entry.key === 'logout') {
        const opts = [['', t('main.cbNoValue')], ['confirm', modeText('logout', 'confirm')], ['direct', modeText('logout', 'direct')]];
        return `<div class="cbr-fld"><label class="cbr-lab" for="cb-logout" data-help-key="cbSalir">${esc(t('main.colCbSalir'))}</label><select id="cb-logout" class="so-fld" data-cbr="legacy-logout" data-help-key="cbSalir"${ro ? ' disabled' : ''}>${opts.map(([v, l]) => `<option value="${v}"${d.logoutMode === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    }
    if (entry.key === 'uiScale') {
        const opts = [['', t('main.cbNoValue')], ...UI_SCALE_LEVELS.map((pct, i) => [String(i + 1), sizeLabel(i + 1)])];
        return `<div class="cbr-fld"><label class="cbr-lab" for="cb-scale" data-help-key="cbTamano">${esc(t('main.colCbTamano'))}</label><select id="cb-scale" class="so-fld" data-cbr="legacy-scale" data-help-key="cbTamano"${ro ? ' disabled' : ''}>${opts.map(([v, l]) => `<option value="${v}"${String(d.uiScale || '') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    }
    if (entry.type === 'entrar') {
        const modes = [['last', t('main.cbrOptLast')], ['fixed', t('main.cbrOptFixed')], ['ask', t('main.cbrOptAsk')]];
        let picker = '';
        if (draft.rule.mode === 'fixed') {
            if (entry.key === 'department') {
                picker = `<select id="cb-dept" class="so-fld" data-cbr="legacy-dept" aria-label="${esc(t('main.colCbDepartamento'))}" data-help-key="cbDepartamento"${ro ? ' disabled' : ''}><option value="">${esc(t('main.cbNoValue'))}</option>${state.options.departments.map((k) => `<option value="${esc(k)}"${d.department === k ? ' selected' : ''}>${esc(deptLabel(k))}</option>`).join('')}</select>`;
            } else if (entry.key === 'area') {
                const areas = d.department ? (state.options.areas[d.department] || []) : [];
                picker = `<select id="cb-area" class="so-fld" data-cbr="legacy-area" aria-label="${esc(t('main.colCbArea'))}" data-help-key="cbArea"${ro || !d.department ? ' disabled' : ''}><option value="">${esc(t('main.cbNoValue'))}</option>${areas.map((a) => `<option value="${esc(a.id)}"${d.area === a.id ? ' selected' : ''}>${esc(t(a.labelKey, a.labelParams || {}))}</option>`).join('')}</select>`
                    + (d.department ? `<span class="cbr-note">${esc(t('main.cbrAreaOf', { department: deptLabel(d.department) }))}</span>` : `<span class="cbr-note">${esc(t('main.cbrAreaNeedsDept'))}</span>`);
            } else {
                const all = d.costCenters === 'all';
                const picked = new Set(all ? [] : d.costCenters);
                picker = `<div id="cb-centers" class="cb-centers" role="group" aria-label="${esc(t('main.colCbCentros'))}" data-help-key="cbCentros"><label class="cb-center cb-center-all" data-help-key="tiConfigBotones_centrosTodos"><input type="checkbox" id="cb-centers-all" data-cbr="legacy-cc-all"${all ? ' checked' : ''}${ro ? ' disabled' : ''}><span>${esc(t('main.cbAllCenters'))}</span></label>`
                    + state.options.costCenters.map((cc) => `<label class="cb-center" data-help-key="tiConfigBotones_centroUno"><input type="checkbox" data-cbr="legacy-cc" data-center="${cc.id}"${picked.has(cc.id) ? ' checked' : ''}${all || ro ? ' disabled' : ''}><span>${esc(cc.siteCode ? `${cc.siteCode} · ` : '')}${esc(cc.name || cc.code)}</span></label>`).join('') + '</div>';
            }
        }
        return `<div class="cbr-fld"><span class="cbr-lab">${esc(t('main.cbrStartValue'))}</span>${radios('mode', modes, draft.rule.mode, ro)}${picker ? `<div class="cbr-picker">${picker}</div>` : ''}</div>`;
    }
    // Descargar, Crear y Autorizar: el modo mismo es el valor con el que arrancan
    return `<div class="cbr-fld"><span class="cbr-lab">${esc(t(`main.cbrStartLabel_${entry.type}`))}</span>${radios('mode', entry.modes.map((m) => [m, modeText(entry.key, m)]), draft.rule.mode, ro)}</div>`;
}
function audienceControl(ro) {
    const a = draft.rule.audience;
    const list = (title, items, attr, picked, labelOf, idOf) => `<div class="cbr-aud-box"><span class="cbr-lab">${esc(title)}</span><div class="cbr-chklist">${items.length ? items.map((it) => checkbox(attr, idOf(it), labelOf(it), picked.includes(idOf(it)), ro)).join('') : `<span class="cbr-note">${esc(t('main.cbrAudNone'))}</span>`}</div></div>`;
    let body = '';
    if (a.type === 'positions') body = list(t('main.cbrAudPickPositions'), state.audience.positions, 'data-aud-pos', a.positions.map(String), (p) => p.name, (p) => String(p.id));
    else if (a.type === 'sites') {
        body = list(t('main.cbrAudPickSites'), state.audience.sites, 'data-aud-site', a.sites, (s) => (s.sucursal ? `${s.code} · ${s.sucursal}` : s.code), (s) => s.code)
            + list(t('main.cbrAudPickCenters'), state.audience.costCenters, 'data-aud-cc', a.costCenters.map(String), (c) => `${c.siteCode ? `${c.siteCode} · ` : ''}${c.name || c.code}`, (c) => String(c.id));
    } else if (a.type === 'people') {
        body = `<div class="cbr-aud-box"><label class="cbr-lab" for="cbr-people-search">${esc(t('main.cbrAudPickPeople'))}</label><input type="search" id="cbr-people-search" class="so-fld" data-cbr="people-search" placeholder="${esc(t('main.cbrAudSearch'))}" autocomplete="off"><div class="cbr-chklist" id="cbr-people-list"></div></div>`;
    }
    return `<div class="cbr-extra" data-help-key="cbrPara"><b><span class="cbr-n">1</span>${esc(t('main.cbrC1'))}</b>${radios('aud-type', [['all', t('main.cbrAudAll')], ['positions', t('main.cbrAud_positions')], ['sites', t('main.cbrAud_sites')], ['people', t('main.cbrAud_people')]], a.type, ro)}${body}<p>${esc(t('main.cbrC1Hint'))}</p></div>`;
}
function renderPeopleList() {
    const box = $('cbr-people-list');
    if (!box) return;
    const q = ($('cbr-people-search').value || '').trim().toLowerCase();
    const picked = new Set(draft.rule.audience.people);
    const all = state.audience.people.filter((p) => !q || String(p.fullName).toLowerCase().includes(q));
    const shown = all.slice(0, 200);
    box.innerHTML = (shown.length ? shown.map((p) => checkbox('data-aud-person', p.userId, p.fullName, picked.has(p.userId), !state.canEdit)).join('') : `<span class="cbr-note">${esc(t('main.cbrAudNone'))}</span>`)
        + (all.length > shown.length ? `<span class="cbr-note">${esc(t('main.cbrAudMore', { n: all.length - shown.length }))}</span>` : '');
}
function renderEditor() {
    const root = $('cbr-editor');
    if (!state.selected) { root.innerHTML = `<p class="cbr-empty">${esc(t('main.cbrPick'))}</p>`; return; }
    const entry = entryOf(state.selected);
    const ro = !state.canEdit;
    const r = draft.rule;
    const stored = !!state.rules[entry.key];
    const showFallback = entry.type === 'entrar';
    const lockOff = !!entry.screenSetting && r.mode === 'own'; // «Que cada persona elija» no dice nada: no hay nada que fijar con candado
    const surf = surfacesOf(entry);
    const lookOpts = [['full', t('main.cbrLookFull')], ['value', t('main.cbrLookValue')], ['icon', t('main.cbrLookIcon')], ['more', t('main.cbrLookMore')]];
    const prevPeople = state.audience.people;
    root.innerHTML = `
        <div class="cbr-ehead"><h3>${esc(nameOf(entry))}</h3><span class="cbr-pill">${esc(t('main.cbrTypeIs', { type: t(TYPE_KEY[entry.type]) }))}</span><span class="cbr-pill cbr-pill-muted">${esc(t(entry.whereKey))}</span></div>
        <section class="cbr-sec" data-help-key="cbrArranca" aria-labelledby="cbr-h-start"><h4 id="cbr-h-start">${esc(t('main.cbrSecStart'))}</h4><p class="cbr-why">${esc(t('main.cbrSecStartWhy'))}</p>
            ${startValueControl(entry, ro)}
            <div class="cbr-fld" data-help-key="cbrLook"><span class="cbr-lab">${esc(t('main.cbrLook'))} <span class="cbr-soon">${esc(t('main.cbrSoon'))}</span></span>
                <div class="cbr-opts" role="radiogroup" aria-disabled="true">${lookOpts.map(([v, l]) => `<label class="cbr-opt cbr-opt-off${v === 'full' ? ' on' : ''}"><input type="radio" name="cbr-look" value="${v}" disabled${v === 'full' ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>
                <p class="cbr-note">${esc(t('main.cbrLookWhy'))}</p></div>
        </section>
        <section class="cbr-sec" data-help-key="cbrFallback" aria-labelledby="cbr-h-default"><h4 id="cbr-h-default">${esc(t('main.cbrSecDefault'))}</h4>
            ${showFallback
        ? `<p class="cbr-why">${esc(t('main.cbrSecDefaultWhy'))}</p><div class="cbr-fld"><span class="cbr-lab">${esc(t('main.cbrFallbackLabel'))}</span>${radios('fallback', [['last', t('main.cbrOptLast')], ['ask', t('main.cbrOptAsk')]], r.fallback, ro)}</div>`
        : `<p class="cbr-why">${esc(t('main.cbrSecDefaultNA'))}</p>`}
        </section>
        <section class="cbr-sec cbr-sec-more" aria-labelledby="cbr-h-more"><h4 id="cbr-h-more">${esc(t('main.cbrSecMore'))}</h4><p class="cbr-why">${esc(t('main.cbrSecMoreWhy'))}</p>
            <div class="cbr-grid2">
                ${audienceControl(ro)}
                <div class="cbr-extra" data-help-key="cbrCandado"><b><span class="cbr-n">2</span>${esc(t('main.cbrC2'))}</b>${radios('locked', [['0', t('main.cbrLockNo')], ['1', t('main.cbrLockYes')]], r.locked ? '1' : '0', ro || lockOff)}<p>${LOCK_SVG} ${esc(t(lockOff ? 'main.cbrC2HintOwn' : 'main.cbrC2Hint'))}</p></div>
                <div class="cbr-extra" data-help-key="cbrNombre"><b><span class="cbr-n">3</span><label for="cbr-label">${esc(t('main.cbrC3'))}</label></b><input type="text" id="cbr-label" class="so-fld" data-cbr="label" maxlength="40" value="${esc(r.label)}" placeholder="${esc(nameOf(entry))}"${ro ? ' disabled' : ''}><p>${esc(t('main.cbrC3Hint'))}</p></div>
                <div class="cbr-extra" data-help-key="cbrOrden"><b><span class="cbr-n">4</span><label for="cbr-order">${esc(t('main.cbrC4'))}</label></b><input type="number" id="cbr-order" class="so-fld cbr-num" data-cbr="order" min="1" max="99" value="${r.order == null ? '' : esc(r.order)}" placeholder="${esc(t('main.cbrOrderAsAlways'))}"${ro ? ' disabled' : ''}><p>${esc(t('main.cbrC4Hint'))}</p></div>
                <div class="cbr-extra" data-help-key="cbrDonde"><b><span class="cbr-n">5</span>${esc(t('main.cbrC5'))}</b><div class="cbr-chks">${checkbox('data-apps', 'web', t('main.cbrWeb'), r.apps.web, ro || !surf.includes('web'))}${checkbox('data-apps', 'app', t('main.cbrApp'), r.apps.app, ro || !surf.includes('app'))}</div><p>${esc(t('main.cbrC5Hint'))}</p>${surf.length < 2 ? `<p class="cbr-note">${esc(t(`main.cbrC5Only_${surf[0]}`))}</p>` : ''}</div>
                <div class="cbr-extra" data-help-key="cbrAviso"><b><span class="cbr-n">6</span>${esc(t('main.cbrC6'))}</b><div class="cbr-chks">${checkbox('data-notify', '1', t('main.cbrNotify'), r.notify, ro)}</div><p>${esc(t('main.cbrC6Hint', { name: r.label || nameOf(entry) }))}</p></div>
            </div>
        </section>
        <section class="cbr-prev" data-help-key="cbrPrevia" aria-labelledby="cbr-h-prev"><h4 id="cbr-h-prev" class="cbr-prev-h">${esc(t('main.cbrPrevWho'))}</h4>
            <select id="cbr-prev-who" class="so-fld" data-cbr="prev-who" aria-label="${esc(t('main.cbrPrevWho'))}"><option value="">${esc(t('main.cbrPrevPick'))}</option>${prevPeople.map((p) => `<option value="${p.userId}"${String(preview.userId) === String(p.userId) ? ' selected' : ''}>${esc(p.fullName)}</option>`).join('')}</select>
            <div class="cbr-mini" id="cbr-prev-box" aria-live="polite"></div><p class="cbr-note">${esc(t('main.cbrPrevNote'))}</p></section>
        ${ro ? `<p class="cbr-note">${esc(t('main.cbErrForbidden'))}</p>` : `<div class="admin-form-actions">
            <button type="button" class="btn" id="cb-save" data-cbr-act="save" data-help-key="cbrGuardar">${esc(t('admin.save'))}</button>
            ${stored ? `<button type="button" class="btn btn-secondary" data-cbr-act="remove" data-help-key="cbrQuitar">${esc(t(entry.legacy ? 'main.cbrReset' : 'main.cbrRemove'))}</button>` : ''}
        </div>`}`;
    if (draft.rule.audience.type === 'people') renderPeopleList();
    renderPreview();
}
function previewText(entry, data) {
    const d = data.defaults || {};
    const modes = data.modes || {};
    if (entry.key === 'uiScale') return sizeLabel(data.uiScale);
    if (entry.key === 'logout') return modes.logout ? modeText('logout', modes.logout) : (data.company && data.company.logoutMode ? modeText('logout', data.company.logoutMode) : modeText('logout', 'confirm'));
    if (entry.type === 'entrar') {
        const mode = modes[entry.key] || (d[entry.key] ? 'fixed' : 'last');
        if (mode === 'last') return t('main.cbrOptLast');
        if (mode === 'ask') return t('main.cbrOptAsk');
        if (entry.key === 'department') return d.department ? deptLabel(d.department) : t('main.cbrOptLast');
        if (entry.key === 'area') return d.area ? areaLabel(d.department, d.area) : t('main.cbrOptLast');
        return Array.isArray(d.costCenters) ? d.costCenters.map((id) => { const cc = state.options.costCenters.find((c) => c.id === id); return cc ? (cc.name || cc.code) : id; }).join(', ') : t('main.cbAllCenters');
    }
    return modeText(entry.key, modes[entry.key] || entry.defaultMode);
}
function renderPreview() {
    const box = $('cbr-prev-box');
    if (!box) return;
    if (!preview.userId) { box.innerHTML = ''; return; }
    if (preview.loading || !preview.data) { box.textContent = t('main.cbrPrevLoading'); return; }
    const data = preview.data;
    box.innerHTML = configuredEntries().map((entry) => {
        const locked = (data.locks || []).includes(entry.key);
        return `<span class="cbr-filt${entry.key === state.selected ? ' on' : ''}"><small>${esc(((data.rules || {})[entry.key] || {}).label || nameOf(entry))}</small> ${esc(previewText(entry, data))}${locked ? ` ${LOCK_SVG}<span class="cbr-sr">${esc(t('main.cbrLockedTag'))}</span>` : ''}</span>`;
    }).join('');
}
async function loadPreview() {
    if (!preview.userId) { preview.data = null; renderPreview(); return; }
    preview.loading = true; preview.data = null; renderPreview();
    const wanted = preview.userId;
    try {
        const res = await fetch(`${PREVIEW_API}?userId=${encodeURIComponent(wanted)}`, { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error('preview');
        const body = await res.json();
        if (preview.userId === wanted) preview.data = body;
    } catch (err) {
        console.error('Configuración de botones: no se pudo leer la vista previa', err);
        if (preview.userId === wanted) { preview.userId = ''; showError(t('main.cbrErrGeneric')); }
    } finally {
        if (preview.userId === wanted) preview.loading = false;
        renderEditor();
    }
}

// ---- selección, guardado y errores ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
function showError(text) { $('cb-error').textContent = text; $('cb-error').hidden = !text; }
function showStatus(text) { $('cb-save-status').textContent = text || ''; }
const SERVER_ERRORS = {
    DEPARTMENT: 'main.cbErrDepartment', AREA: 'main.cbErrArea', COST_CENTERS: 'main.cbErrCenters', UI_SCALE: 'main.cbErrScale', LOGOUT: 'main.cbErrLogout',
    NOT_CONTRACTED: 'main.cbrErr_NOT_CONTRACTED', AUDIENCE: 'main.cbrErr_AUDIENCE', AUDIENCE_EMPTY: 'main.cbrErr_AUDIENCE_EMPTY', LABEL: 'main.cbrErr_LABEL', ORDER: 'main.cbrErr_ORDER', APPS: 'main.cbrErr_APPS', MODE: 'main.cbrErr_MODE', FALLBACK: 'main.cbrErr_FALLBACK', RATE: 'main.cbrErr_RATE', SOON: 'main.cbrErr_SOON',
};
const errorText = (res, body) => (SERVER_ERRORS[body.code] ? t(SERVER_ERRORS[body.code]) : (res.status === 403 ? t('main.cbErrForbidden') : t('main.cbSaveError')));
function legacyViewFor(entry) {
    // lo que muestra la tarjeta: lo que se está editando si es la tarjeta elegida; si no, lo guardado
    return state.selected === entry.key && draft ? draft.legacy : legacyOf(state.defaults);
}
function pickDraft(key) {
    const entry = key ? entryOf(key) : null;
    if (!entry) { state.selected = null; draft = null; dirty = false; return; }
    state.selected = key;
    draft = { rule: clone(ruleOf(entry)), legacy: legacyOf(state.defaults) };
    dirty = false;
    showError(''); showStatus('');
}
async function selectKey(key) {
    if (key === state.selected) return;
    if (dirty && !(await Dashboard.confirm(t('main.cbrDiscard')))) return;
    pickDraft(key);
    renderAll();
    if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) $('cbr-editor').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function renderAll() {
    state.legacyView = legacyViewFor;
    renderList();
    renderEditor();
    $('cbr-add').hidden = !state.canEdit;
}
async function load(keepSelection) {
    const res = await fetch(API, { credentials: 'include', cache: 'no-store' });
    if (!res.ok) throw new Error('load failed');
    const body = await res.json();
    const selected = keepSelection && state && state.selected && body.catalog.some((b) => b.key === state.selected && b.configured) ? state.selected : null;
    state = { ...body, audience: body.audienceOptions, selected: null, legacyView: legacyViewFor };
    pickDraft(selected || (configuredEntries()[0] || {}).key || null);
    renderAll();
}
function isDefaultDraft(entry) {
    return JSON.stringify(draft.rule) === JSON.stringify(defaultRuleFor(entry));
}
async function save() {
    const entry = entryOf(state.selected);
    showError(''); showStatus('');
    const btn = $('cb-save');
    if (btn) btn.disabled = true;
    try {
        // 1) lo de siempre: el valor de la compañía de los 5 ajustes (misma ruta y mismas reglas de antes)
        if (entry.legacy && JSON.stringify(draft.legacy) !== JSON.stringify(legacyOf(state.defaults))) {
            const body = { logoutMode: draft.legacy.logoutMode, uiScale: draft.legacy.uiScale || 0, department: draft.legacy.department, area: draft.legacy.department ? draft.legacy.area : '', costCenters: draft.legacy.costCenters };
            const res = await fetch(API, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) { showError(errorText(res, out)); return; }
            state.defaults = out.defaults;
        }
        // 2) los criterios de este botón; un botón de los 5 de siempre que no se tocó sigue sin regla (todo exactamente como antes)
        const needsRule = !(entry.legacy && !state.rules[entry.key] && isDefaultDraft(entry));
        if (needsRule) {
            const res = await fetch(`${RULES_API}/${entry.key}`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rule: draft.rule }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) { showError(errorText(res, out)); return; }
        }
        await load(true);
        showStatus(t('main.cbSaved'));
        if (preview.userId) loadPreview();
    } catch (err) {
        console.error('Configuración de botones: no se pudo guardar', err);
        showError(t('main.cbSaveError'));
    } finally {
        const again = $('cb-save');
        if (again) again.disabled = false;
    }
}
async function removeCurrent() {
    const entry = entryOf(state.selected);
    if (!(await Dashboard.confirm(t(entry.legacy ? 'main.cbrResetConfirm' : 'main.cbrRemoveConfirm', { name: nameOf(entry) })))) return;
    showError(''); showStatus('');
    try {
        const res = await fetch(`${RULES_API}/${entry.key}`, { method: 'DELETE', credentials: 'include' });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) { showError(errorText(res, out)); return; }
        await load(entry.legacy);
        showStatus(t(entry.legacy ? 'main.cbrResetDone' : 'main.cbrRemoveDone'));
    } catch (err) {
        console.error('Configuración de botones: no se pudo quitar', err);
        showError(t('main.cbSaveError'));
    }
}

// ---- «＋ Agregar nueva configuración de botón» ------------------------------------------------------------------------------------------------------------------------------------------------------------
function renderAddList() {
    const q = ($('cbr-add-search').value || '').trim().toLowerCase();
    const all = state.catalog;
    $('cbr-add-summary').textContent = t('main.cbrAddSummary', { ready: all.filter((b) => !b.soon).length, soon: all.filter((b) => b.soon).length });
    // lo que todavía no se puede configurar («Próximamente») va al final de su grupo
    const rows = all.filter((b) => !q || `${nameOf(b)} ${t(b.whereKey)} ${t(TYPE_KEY[b.type])}`.toLowerCase().includes(q)).sort((a, b) => (a.soon ? 1 : 0) - (b.soon ? 1 : 0));
    const groups = [];
    rows.forEach((b) => { const w = t(b.whereKey); let g = groups.find((x) => x.name === w); if (!g) { g = { name: w, rows: [] }; groups.push(g); } g.rows.push(b); });
    $('cbr-add-list').innerHTML = groups.length ? groups.map((g) => `<div class="cbr-dgrp">${esc(g.name)}</div>${g.rows.map((b) => {
        const done = b.configured;
        const soon = !!b.soon;
        const locked = !b.contracted;
        const off = locked || soon;
        const id = `cbr-add-${b.key}`;
        const state2 = soon ? `<span class="cbr-st cbr-st-off">${esc(t('main.cbrAddSoon'))}</span>` : locked ? `<span class="cbr-st cbr-st-off">${LOCK_SVG} ${esc(t('main.cbrAddLocked'))}</span>` : done ? `<span class="cbr-st cbr-st-done">${esc(t('main.cbrAddDone'))}</span>` : `<span class="cbr-st cbr-st-ok">${esc(t('main.cbrAddAvail'))}</span>`;
        const why = soon ? ` · ${esc(t(`main.cbrSoonWhy_${b.key}`))}` : locked ? ` · ${esc(t('main.cbrAddLockedWhy'))}` : '';
        return `<div class="cbr-drow${off ? ' dim' : ''}"><input type="checkbox" id="${id}" data-add="${b.key}"${addPicked.has(b.key) ? ' checked' : ''}${done || off ? ' disabled' : ''}><label for="${id}"><b>${esc(nameOf(b))}</b><small>${esc(t(TYPE_KEY[b.type]))} · ${esc(t(b.whereKey))}${why}</small></label>${state2}</div>`;
    }).join('')}`).join('') : `<p class="cbr-note">${esc(t('main.cbrAddNone'))}</p>`;
    const n = addPicked.size;
    const ok = $('cbr-add-ok');
    ok.disabled = n === 0;
    ok.textContent = n === 0 ? t('main.cbrAddConfirm0') : (n === 1 ? t('main.cbrAddConfirm1') : t('main.cbrAddConfirmN', { n }));
}
async function openAdd() {
    if (dirty && !(await Dashboard.confirm(t('main.cbrDiscard')))) return;
    lastFocus = document.activeElement;
    addPicked = new Set();
    $('cbr-add-search').value = '';
    renderAddList();
    $('cbr-add-modal').hidden = false;
    $('cbr-add-search').focus();
}
function closeAdd() {
    $('cbr-add-modal').hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
}
async function confirmAdd() {
    const keys = [...addPicked];
    if (!keys.length) return;
    $('cbr-add-ok').disabled = true;
    showError(''); showStatus('');
    let added = 0;
    for (const key of keys) {
        const entry = entryOf(key);
        const res = await fetch(`${RULES_API}/${key}`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rule: defaultRuleFor(entry) }) });
        if (res.ok) added += 1; else { const out = await res.json().catch(() => ({})); showError(errorText(res, out)); }
    }
    closeAdd();
    if (added) {
        dirty = false;
        await load(true);
        pickDraft(keys.find((k) => entryOf(k) && entryOf(k).configured) || state.selected);
        renderAll();
        showStatus(t('main.cbrAdded', { n: added }));
        if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) $('cbr-editor').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
}

// ---- eventos del editor (un solo lugar; todo cambio queda en el borrador hasta «Guardar») ----------------------------------------------------------------------------------------------------
const toggle = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
function onEditorChange(event) {
    const el = event.target;
    const kind = el.dataset.cbr;
    if (kind === 'prev-who') { preview.userId = el.value; loadPreview(); return; } // ver cómo le queda a una persona es solo lectura: lo puede hacer quien solo puede leer
    if (!state.canEdit || kind === 'people-search' || kind === 'label' || kind === 'order') return;
    const a = draft.rule.audience;
    if (el.dataset.audPos !== undefined) { a.positions = toggle(a.positions, Number(el.dataset.audPos)); dirty = true; renderList(); return; }
    if (el.dataset.audSite !== undefined) { a.sites = toggle(a.sites, el.dataset.audSite); dirty = true; renderList(); return; }
    if (el.dataset.audCc !== undefined) { a.costCenters = toggle(a.costCenters, Number(el.dataset.audCc)); dirty = true; renderList(); return; }
    if (el.dataset.audPerson !== undefined) { a.people = toggle(a.people, Number(el.dataset.audPerson)); dirty = true; renderList(); return; }
    if (el.dataset.apps !== undefined) { draft.rule.apps[el.dataset.apps] = el.checked; dirty = true; return; }
    if (el.dataset.notify !== undefined) { draft.rule.notify = el.checked; dirty = true; return; }
    if (!kind) return;
    dirty = true;
    if (kind === 'mode') {
        draft.rule.mode = el.value;
        if (entryOf(state.selected).screenSetting && el.value === 'own') draft.rule.locked = false; // sin valor de la compañía no hay nada que fijar
        renderEditor(); renderList(); focusRadio('mode', el.value); return;
    }
    if (kind === 'fallback') { draft.rule.fallback = el.value; return; }
    if (kind === 'aud-type') { a.type = el.value; renderEditor(); renderList(); focusRadio('aud-type', el.value); return; }
    if (kind === 'locked') { draft.rule.locked = el.value === '1'; renderList(); return; }
    if (kind === 'legacy-logout') { draft.legacy.logoutMode = el.value; renderList(); return; }
    if (kind === 'legacy-scale') { draft.legacy.uiScale = el.value ? Number(el.value) : 0; renderList(); return; }
    if (kind === 'legacy-dept') { draft.legacy.department = el.value; draft.legacy.area = ''; renderEditor(); renderList(); return; }
    if (kind === 'legacy-area') { draft.legacy.area = el.value; renderList(); return; }
    if (kind === 'legacy-cc-all') { if (el.checked) draft.legacy.costCenters = 'all'; else draft.legacy.costCenters = []; renderEditor(); renderList(); return; }
    if (kind === 'legacy-cc') {
        const picked = [...$('cb-centers').querySelectorAll('[data-center]:checked')].map((c) => Number(c.dataset.center));
        draft.legacy.costCenters = picked.length ? picked : 'all';
        renderList();
    }
}
function focusRadio(name, value) {
    const el = $('cbr-editor').querySelector(`input[name="${name}"][value="${value}"]`);
    if (el) el.focus();
}
function onEditorInput(event) {
    const el = event.target;
    if (el.dataset.cbr === 'people-search') { renderPeopleList(); return; }
    if (!state.canEdit) return;
    if (el.dataset.cbr === 'label') { draft.rule.label = el.value; dirty = true; renderList(); return; }
    if (el.dataset.cbr === 'order') { draft.rule.order = el.value === '' ? null : Number(el.value); dirty = true; }
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load(false);
        $('cbr-list').addEventListener('click', (event) => { const item = event.target.closest('[data-cbr-key]'); if (item) selectKey(item.dataset.cbrKey); });
        $('cbr-editor').addEventListener('change', onEditorChange);
        $('cbr-editor').addEventListener('input', onEditorInput);
        $('cbr-editor').addEventListener('click', (event) => {
            const act = event.target.closest('[data-cbr-act]');
            if (!act) return;
            if (act.dataset.cbrAct === 'save') save(); else if (act.dataset.cbrAct === 'remove') removeCurrent();
        });
        $('cb-history').addEventListener('click', () => Dashboard.openChangeHistory(HISTORY_KEY));
        $('cbr-add').addEventListener('click', openAdd);
        $('cbr-add-cancel').addEventListener('click', closeAdd);
        $('cbr-add-ok').addEventListener('click', confirmAdd);
        $('cbr-add-search').addEventListener('input', renderAddList);
        $('cbr-add-list').addEventListener('change', (event) => {
            const key = event.target.dataset.add;
            if (!key) return;
            if (event.target.checked) addPicked.add(key); else addPicked.delete(key);
            renderAddList();
            const again = $(`cbr-add-${key}`);
            if (again) again.focus();
        });
        $('cbr-add-modal').addEventListener('click', (event) => { if (event.target === $('cbr-add-modal')) closeAdd(); });
        document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !$('cbr-add-modal').hidden) closeAdd(); });
        window.addEventListener('beforeunload', (event) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
    } catch (err) {
        console.error('Configuración de botones failed to initialize:', err);
        showError(t('main.cbLoadError'));
    }
})();
})();
