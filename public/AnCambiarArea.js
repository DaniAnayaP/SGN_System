// ---------------------------------------------------------------------------
// Análisis › «Cambiar de área» (Daniel, 2026-12-07, pieza 5 de las áreas): la ventana donde quien creó el análisis (o un administrador) lo pasa de Centralizado a Específico o al revés.
//   · Muestra las dos áreas con la actual marcada y, ANTES de guardar, el aviso de a cuántas personas les cambia lo que ven («N personas verían menos», «N personas verían más», «N no cambian») con unos nombres.
//   · El aviso lo calcula el SERVIDOR (POST …/:id/area-preview, que no cambia nada) cada vez que se cambia la lista; hay que marcar «Entiendo a quiénes afecta» y el servidor tampoco guarda sin esa confirmación (409).
//   · Hacia Específico se pide con quién se comparte (se propone «Solo quien yo elija» con quienes hoy lo ven ya elegidos) y se avisa que un Específico ya no se recorta por Sitio; hacia Centralizado se avisa que la lista de personas se borra.
// Se usa desde la lista «Todos los análisis» (CmAnalisisLista.js) y desde la cabecera de cada análisis (CmAnalisis.js, por medio de window.AnalysisPage). El selector de personas y puestos es el de «Compartir» (AnCompartir.js).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const ERRORS = ['AN_NAME_TAKEN', 'AN_CENTRAL_SPECIFIC', 'AN_AREA', 'AN_AREA_FORBIDDEN', 'AN_AREA_SAME', 'AN_AREA_CONFIRM', 'AN_AREA_STALE', 'AN_SHARE_MODE', 'AN_SHARE_TARGET', 'AN_SHARE_LIMIT'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AREAS = ['centralizado', 'especifico'];

// open({ analysis, modal, onSaved }): analysis = { id, name, area, canChangeArea, … }; modal(html, onReady) = el de la pantalla donde se abre; onSaved(analysis) recibe el análisis ya cambiado.
function open({ analysis, modal, onSaved }) {
    if (!analysis || !analysis.canChangeArea || typeof modal !== 'function') return;
    const title = `<h3>${esc(t('main.anAreaTitle', { name: analysis.name }))}</h3>`;
    modal(`<div class="an-area" data-an-ar-root>${title}<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div>`, (overlay, close) => {
        const root = overlay.querySelector('[data-an-ar-root]');
        (async () => {
            let data;
            try {
                const res = await fetch(`${API}/${analysis.id}/area`, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('load failed');
                data = await res.json();
            } catch (err) {
                root.innerHTML = `${title}<p class="admin-error" role="alert">${esc(t('main.anAreaLoadError'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
                root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
                return;
            }
            build(root, close, analysis, data, onSaved);
        })();
    });
}

// Los nombres del aviso: «Ana, Luis y Marta» o «Ana, Luis… y 3 más»
function namesText(list) {
    const names = list.names || [];
    if (!names.length) return '';
    const text = names.join(', ');
    return list.rest > 0 ? t('main.anAreaNamesMore', { names: text, n: list.rest }) : text;
}
// El aviso completo (una lista corta de líneas; cada línea dice la cuenta con palabras y con un ícono, nunca solo con color).
function impactHtml(im) {
    const plural = (n, one, many) => t(n === 1 ? one : many, { n });
    const line = (cls, icon, text, names) => `<li class="an-area-line an-area-${cls}"><i class="bx ${icon}" aria-hidden="true"></i><span><b>${esc(text)}</b>${names ? `<small>${esc(names)}</small>` : ''}</span></li>`;
    const items = [];
    if (im.less.n) items.push(line('less', 'bx-down-arrow-alt', plural(im.less.n, 'main.anAreaLess1', 'main.anAreaLessN'), namesText(im.less)));
    if (im.more.n) items.push(line('more', 'bx-up-arrow-alt', plural(im.more.n, 'main.anAreaMore1', 'main.anAreaMoreN'), namesText(im.more)));
    if (im.same) items.push(line('same', 'bx-minus', plural(im.same, 'main.anAreaSame1', 'main.anAreaSameN')));
    if (!im.less.n && !im.more.n) items.unshift(line('none', 'bx-check', t('main.anAreaNobody')));
    if (im.you === 'less') items.push(line('you', 'bx-user', t('main.anAreaYouLess')));
    if (im.you === 'more') items.push(line('you', 'bx-user', t('main.anAreaYouMore')));
    if (im.needsSiteLink && im.blind) items.push(line('warn', 'bx-error', plural(im.blind, 'main.anAreaBlind1', 'main.anAreaBlindN')));
    if (im.noArea) items.push(line('note', 'bx-lock-alt', plural(im.noArea, 'main.anAreaNoArea1', 'main.anAreaNoAreaN')));
    if (im.rowsKnown === false) items.push(line('note', 'bx-info-circle', t('main.anAreaRowsUnknown')));
    return `<ul class="an-area-list">${items.join('')}</ul>`;
}

function build(root, close, analysis, data, onSaved) {
    const from = AREAS.includes(data.area) ? data.area : analysis.area;
    const to = data.to === 'especifico' ? 'especifico' : 'centralizado';
    const toSpecific = to === 'especifico';
    const limits = data.limits || { users: 200, positions: 100 };
    const suggestion = data.suggestion || { users: [], count: 0, tooMany: false };
    const sel = { users: new Set(), positions: new Set() }; // privados por omisión (pieza b): nadie elegido, solo quien lo creó y la administración; quienes hoy lo ven se pueden elegir con un botón (suggestion.users)
    let mode = 'personas';
    let impact = data.impact;
    let ticket = 0; // cada pregunta al servidor lleva su número: solo vale la última
    let timer = null;
    let pending = false; // el aviso se está calculando: no se puede confirmar

    const card = (area, cls, tag) => `<div class="an-area-card ${cls}"${cls === 'is-current' ? ' aria-current="true"' : ''}><span class="an-area-tag">${esc(tag)}</span><b>${esc(t(`main.anArea_${area}`))}</b><small>${esc(t(area === 'centralizado' ? 'main.anAreaCentralHint' : 'main.anAreaSpecificHint'))}</small></div>`;
    const cardOf = (area) => card(area, area === from ? 'is-current' : 'is-next', area === from ? t('main.anAreaCurrent') : t('main.anAreaNext'));
    const modeOpt = (value, label, hint) => `<label class="an-share-mode"><input type="radio" name="an-ar-mode" value="${value}"${mode === value ? ' checked' : ''}><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const pickerNote = suggestion.tooMany ? t('main.anAreaTooMany', { n: suggestion.count, max: limits.users }) : (suggestion.count ? t('main.anAreaSuggested', { n: suggestion.count }) : '');
    const canPickToday = toSpecific && !suggestion.tooMany && (suggestion.users || []).length > 0;
    root.innerHTML = `<h3>${esc(t('main.anAreaTitle', { name: analysis.name }))}</h3>
        <p class="admin-hint">${esc(t('main.anAreaIntro'))}</p>
        <div class="an-area-flow" role="group" aria-label="${esc(t('main.anArea'))}">${cardOf('centralizado')}<i class="bx ${from === 'centralizado' ? 'bx-right-arrow-alt' : 'bx-left-arrow-alt'} an-area-arrow" aria-hidden="true"></i>${cardOf('especifico')}</div>
        <p class="an-area-banner" role="note"><i class="bx bx-info-circle" aria-hidden="true"></i><span>${esc(t(toSpecific ? 'main.anAreaToSpecificWarn' : 'main.anAreaToCentralWarn'))}</span></p>
        ${toSpecific ? `<h4 class="an-area-h">${esc(t('main.anAreaWho'))}</h4>
        <div class="an-share-modes" role="radiogroup" aria-label="${esc(t('main.anAreaWho'))}" data-help-key="analisis_areaWho">
            ${modeOpt('personas', 'main.anShareModePeople', 'main.anShareModePeopleHint')}
            ${modeOpt('area', 'main.anShareModeArea', 'main.anShareModeAreaHint')}
        </div>
        <div class="an-share-body" data-an-ar-body>${window.AnCompartir.pickerHtml(false)}</div>
        <p class="admin-hint an-area-sugg" data-an-ar-sugg>${esc(pickerNote)}</p>
        ${canPickToday ? `<button type="button" class="btn btn-secondary an-area-pick" data-an-ar-pick data-help-key="analisis_areaPickToday">${esc(t('main.anAreaPickToday', { n: suggestion.users.length }))}</button>` : ''}` : ''}
        <section class="an-area-impact" data-help-key="analisis_areaImpact" aria-label="${esc(t('main.anAreaImpact'))}"><h4 class="an-area-h">${esc(t('main.anAreaImpact'))}</h4><div data-an-ar-impact aria-live="polite" aria-atomic="true">${impactHtml(impact)}</div></section>
        <label class="an-area-confirm" data-help-key="analisis_areaConfirm"><input type="checkbox" data-an-ar-ok><span>${esc(t('main.anAreaConfirm'))}</span></label>
        <p class="admin-error" data-an-ar-error role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-ar-go disabled data-help-key="analisis_areaGo">${esc(t(`main.anAreaGo_${to}`))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
    const $ = (selector) => root.querySelector(selector);
    root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
    const impactEl = $('[data-an-ar-impact]');
    const okBox = $('[data-an-ar-ok]');
    const goBtn = $('[data-an-ar-go]');
    const errEl = $('[data-an-ar-error]');
    const bodyEl = $('[data-an-ar-body]');
    const suggEl = $('[data-an-ar-sugg]');
    const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
    const refreshGo = () => { okBox.disabled = pending; goBtn.disabled = pending || !okBox.checked; };
    okBox.addEventListener('change', () => { refreshGo(); });

    const body = () => ({ area: to, ...(toSpecific ? { mode, users: mode === 'personas' ? [...sel.users] : [], positions: mode === 'personas' ? [...sel.positions] : [] } : {}) });
    // el aviso se calcula otra vez (cambió la lista o el modo): hasta que llegue, no se puede confirmar, y la casilla se vuelve a desmarcar
    function recalc() {
        clearTimeout(timer);
        okBox.checked = false; pending = true; refreshGo(); showError('');
        impactEl.setAttribute('aria-busy', 'true');
        impactEl.innerHTML = `<p class="admin-hint">${esc(t('main.anAreaCalculating'))}</p>`;
        const mine = ticket + 1; ticket = mine;
        timer = setTimeout(async () => {
            try {
                const res = await fetch(`${API}/${analysis.id}/area-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body()) });
                const out = await res.json().catch(() => ({}));
                if (mine !== ticket) return;
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                impact = out.impact;
                impactEl.innerHTML = impactHtml(impact);
            } catch (err) {
                if (mine !== ticket) return;
                const code = err && err.body && err.body.code;
                impactEl.innerHTML = '';
                showError(ERRORS.includes(code) ? t(`main.anErr_${code}`, { users: limits.users, positions: limits.positions }) : t('admin.saveError'));
            }
            if (mine === ticket) { impactEl.removeAttribute('aria-busy'); pending = false; refreshGo(); }
        }, 350);
    }

    let picker = null;
    if (toSpecific) {
        picker = window.AnCompartir.mountPicker(bodyEl, { users: data.users || [], positions: data.positions || [], creatorId: data.creatorId, limits }, sel, () => { if (!suggestion.tooMany) suggEl.textContent = ''; recalc(); });
        picker.paint();
        const pickBtn = $('[data-an-ar-pick]');
        if (pickBtn) pickBtn.addEventListener('click', () => { (suggestion.users || []).forEach((id) => sel.users.add(id)); picker.paint(); suggEl.textContent = ''; pickBtn.hidden = true; recalc(); });
        root.querySelectorAll('input[name="an-ar-mode"]').forEach((r) => r.addEventListener('change', () => {
            if (!r.checked) return;
            mode = r.value;
            bodyEl.hidden = mode !== 'personas';
            suggEl.hidden = mode !== 'personas';
            if (pickBtn) pickBtn.hidden = mode !== 'personas' || (suggestion.users || []).every((id) => sel.users.has(id));
            if (mode === 'personas') picker.paint();
            recalc();
            if (mode === 'personas') picker.focus();
        }));
    }

    goBtn.addEventListener('click', async () => {
        if (goBtn.disabled) return;
        goBtn.disabled = true; showError('');
        try {
            const res = await fetch(`${API}/${analysis.id}/area`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body(), confirm: true, seen: { less: impact.less.n, more: impact.more.n } }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
            close();
            if (typeof onSaved === 'function') onSaved(out.analysis);
            Dashboard.showToast(t('main.anAreaChanged', { area: t(to === 'centralizado' ? 'menu.area.anCentralizados' : 'menu.area.anEspecificos') }), 'success');
        } catch (err) {
            const out = err && err.body;
            const code = out && out.code;
            if (out && out.impact) { // el aviso cambió mientras se revisaba (o faltó la confirmación): se muestra el nuevo y hay que confirmar otra vez
                impact = out.impact;
                impactEl.innerHTML = impactHtml(impact);
                okBox.checked = false;
            }
            showError(ERRORS.includes(code) ? t(`main.anErr_${code}`, { users: limits.users, positions: limits.positions }) : t('admin.saveError'));
            refreshGo();
        }
    });
    const first = $('input[name="an-ar-mode"]:checked') || okBox; // el teclado empieza dentro de la ventana
    first.focus();
}

// En la página de un análisis: el botón «Cambiar de área» de la cabecera (data-an-area) abre la ventana con lo que expone CmAnalisis.js.
document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-an-area]')) return;
    const P = window.AnalysisPage;
    if (!P || !P.st || !P.st.analysis) return;
    open({ analysis: P.st.analysis, modal: P.modal, onSaved: () => { location.reload(); } }); // la pantalla entera cambia (franja, Filtros del sistema, Compartir): se vuelve a leer
});
window.AnCambiarArea = { open };
})();
