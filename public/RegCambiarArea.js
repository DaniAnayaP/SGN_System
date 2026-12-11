// ---------------------------------------------------------------------------
// Registros › «Cambiar de área» (Daniel, 2026-12-11, pieza d1): la ventana donde quien creó el registro (o un administrador) lo pasa de Centralizado a Específico o al revés. Hermana de AnCambiarArea.js (la de Análisis).
//   · Muestra las dos áreas con la actual marcada y, ANTES de guardar, a cuántas personas les cambia lo que ven («N personas verían menos / más / no cambian») con unos nombres. El aviso lo calcula el SERVIDOR
//     (GET …/:key/area, que no cambia nada) y el servidor tampoco guarda sin la confirmación (409 REG_AREA_CONFIRM).
//   · Si algo que depende del registro se rompería (otros registros o análisis que lo usan, columnas traídas de un Específico, un nombre repetido, una copia sin terminar), el servidor contesta 409 REG_AREA_BLOCKED con los
//     nombres y esta ventana los muestra en lugar de la confirmación: no se puede cambiar hasta arreglarlos.
//   · Hacia Específico queda PRIVADO (solo quien lo creó y la administración; se comparte después con «Compartir»); hacia Centralizado la lista de «Compartir» se borra.
// Se usa desde la barra de cada registro (CmRegistrosInformacion.js).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-registries';
const ERRORS = ['REG_AREA_FORBIDDEN', 'REG_AREA_SAME', 'REG_AREA_CONFIRM', 'REG_AREA_STALE', 'REG_AREA', 'REG_BUILTIN', 'REG_FORBIDDEN', 'REG_SITE_COLUMN_REQUIRED'];
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const BLOCKS = ['REG_AREA_USED_BY_REGISTRIES', 'REG_AREA_USED_BY_ANALYSES', 'REG_AREA_LINKS_SPECIFIC', 'REG_AREA_NAME_TAKEN', 'REG_AREA_MIGRATING'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AREAS = ['centralizado', 'especifico'];

// open({ registry, modal, onSaved }): registry = { key, name, area, canChangeArea, … }; modal(html, onReady) abre la ventana (onReady(overlay, close)); onSaved(registry) recibe el registro ya cambiado.
function open({ registry, modal, onSaved }) {
    if (!registry || !registry.canChangeArea || typeof modal !== 'function') return;
    const title = `<h3>${esc(t('main.regAreaTitle', { name: registry.name }))}</h3>`;
    modal(`<div class="an-area" data-reg-ar-root>${title}<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div>`, (overlay, close) => {
        const root = overlay.querySelector('[data-reg-ar-root]');
        (async () => {
            let data;
            try {
                const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/area?lang=${lang()}`, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('load failed');
                data = await res.json();
            } catch (err) {
                root.innerHTML = `${title}<p class="admin-error" role="alert">${esc(t('main.anAreaLoadError'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-reg-ar-close>${esc(t('main.regCancel'))}</button></div>`;
                root.querySelectorAll('[data-reg-ar-close]').forEach((b) => b.addEventListener('click', close));
                return;
            }
            build(root, close, registry, data, onSaved);
        })();
    });
}

// Los nombres de una lista: «Ana, Luis y Marta» o «Ana, Luis… y 3 más»
function namesText(list) {
    const names = list.names || [];
    if (!names.length) return '';
    const text = names.join(', ');
    return list.rest > 0 ? t('main.anAreaNamesMore', { names: text, n: list.rest }) : text;
}
// El aviso: una lista corta de líneas; cada línea dice la cuenta con palabras y con un ícono, nunca solo con color.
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
    if (im.list && (im.list.users || im.list.positions)) items.push(line('note', 'bx-trash', t('main.regAreaListGone', { u: im.list.users, p: im.list.positions })));
    return `<ul class="an-area-list">${items.join('')}</ul>`;
}
// Lo que impide el cambio, con los nombres de lo que hay que arreglar primero.
function blockersHtml(blockers) {
    const items = (blockers || []).map((b) => {
        const known = BLOCKS.includes(b.code);
        const names = (b.names || []).join(', ');
        const more = b.n > (b.names || []).length ? t('main.anAreaNamesMore', { names, n: b.n - b.names.length }) : names;
        return `<li class="an-area-line an-area-warn"><i class="bx bx-error" aria-hidden="true"></i><span><b>${esc(known ? t(`main.regAreaBlock_${b.code}`) : t('main.regErr_REG_AREA_BLOCKED'))}</b>${more ? `<small>${esc(more)}</small>` : ''}</span></li>`;
    });
    return `<ul class="an-area-list">${items.join('')}</ul>`;
}

function build(root, close, registry, data, onSaved) {
    const from = AREAS.includes(data.area) ? data.area : registry.area;
    const to = data.to === 'especifico' ? 'especifico' : 'centralizado';
    const toSpecific = to === 'especifico';
    let impact = data.impact;
    let blockers = data.blockers || [];

    const card = (area, cls, tag) => `<div class="an-area-card ${cls}"${cls === 'is-current' ? ' aria-current="true"' : ''}><span class="an-area-tag">${esc(tag)}</span><b>${esc(t(`main.regArea_${area}`))}</b><small>${esc(t(`main.regAreaHint_${area}`))}</small></div>`;
    const cardOf = (area) => card(area, area === from ? 'is-current' : 'is-next', area === from ? t('main.anAreaCurrent') : t('main.anAreaNext'));
    const blockedBody = () => `<section class="an-area-impact" data-help-key="regAreaBlocked" aria-label="${esc(t('main.regAreaBlockedTitle'))}"><h4 class="an-area-h">${esc(t('main.regAreaBlockedTitle'))}</h4><p class="admin-hint">${esc(t('main.regAreaBlockedHint'))}</p><div role="alert">${blockersHtml(blockers)}</div></section>`;
    const impactBody = () => `<section class="an-area-impact" data-help-key="regAreaImpact" aria-label="${esc(t('main.regAreaImpact'))}"><h4 class="an-area-h">${esc(t('main.regAreaImpact'))}</h4><div data-reg-ar-impact aria-live="polite" aria-atomic="true">${impactHtml(impact)}</div></section>
        <label class="an-area-confirm" data-help-key="regAreaConfirm"><input type="checkbox" data-reg-ar-ok><span>${esc(t('main.regAreaConfirm'))}</span></label>`;
    // R2 (2026-12-11): un registro que pasa a Centralizado con columnas necesita su columna de Sitio (si no conserva una): sin ella no puede ser Centralizado
    let siteChoice = '';
    const siteNeeded = () => to === 'centralizado' && !!data.site && data.site.required === true;
    const siteBody = () => {
        if (to !== 'centralizado' || !data.site) return '';
        if (!data.site.required) return data.site.keeps ? `<p class="admin-hint" data-help-key="regAreaSite"><i class="bx bx-map-pin" aria-hidden="true"></i> ${esc(t('main.regAreaSiteKeeps', { col: data.site.keeps }))}</p>` : '';
        const opts = (data.site.options || []).map((o) => `<option value="${esc(o.key)}"${o.key === siteChoice ? ' selected' : ''}>${esc(o.label)}</option>`).join('');
        return `<section class="an-area-impact" data-help-key="regAreaSite" aria-label="${esc(t('main.regAreaSiteTitle'))}"><h4 class="an-area-h">${esc(t('main.regAreaSiteTitle'))}</h4><p class="admin-hint">${esc(t('main.regAreaSiteHint'))}</p><select class="admin-input" data-reg-ar-site aria-label="${esc(t('main.regAreaSiteTitle'))}"><option value="">${esc(t('main.regAreaSiteNone'))}</option>${opts}</select></section>`;
    };
    const goBtn = () => (blockers.length ? '' : `<button type="button" class="btn" data-reg-ar-go disabled data-help-key="regAreaGo">${esc(t(`main.regAreaGo_${to}`))}</button>`);
    const paint = () => {
        root.innerHTML = `<h3>${esc(t('main.regAreaTitle', { name: registry.name }))}</h3>
            <p class="admin-hint">${esc(t('main.regAreaIntro'))}</p>
            <div class="an-area-flow" role="group" aria-label="${esc(t('main.regAreaBtn'))}">${cardOf('centralizado')}<i class="bx ${from === 'centralizado' ? 'bx-right-arrow-alt' : 'bx-left-arrow-alt'} an-area-arrow" aria-hidden="true"></i>${cardOf('especifico')}</div>
            <p class="an-area-banner" role="note"><i class="bx bx-info-circle" aria-hidden="true"></i><span>${esc(t(toSpecific ? 'main.regAreaToSpecificWarn' : 'main.regAreaToCentralWarn'))}</span></p>
            ${blockers.length ? '' : siteBody()}
            ${blockers.length ? blockedBody() : impactBody()}
            <p class="admin-error" data-reg-ar-error role="alert" hidden></p>
            <div class="admin-form-actions">${goBtn()}<button type="button" class="btn btn-secondary" data-reg-ar-close>${esc(t('main.regCancel'))}</button></div>`;
        const $ = (selector) => root.querySelector(selector);
        root.querySelectorAll('[data-reg-ar-close]').forEach((b) => b.addEventListener('click', close));
        const okBox = $('[data-reg-ar-ok]');
        const go = $('[data-reg-ar-go]');
        const errEl = $('[data-reg-ar-error]');
        const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
        const siteSel = $('[data-reg-ar-site]');
        const refreshGo = () => { if (go) go.disabled = !(okBox && okBox.checked) || (siteNeeded() && !siteChoice); };
        if (siteSel) siteSel.addEventListener('change', () => { siteChoice = siteSel.value; refreshGo(); });
        if (okBox && go) okBox.addEventListener('change', refreshGo);
        if (go) {
            go.addEventListener('click', async () => {
                if (go.disabled) return;
                go.disabled = true; showError('');
                try {
                    const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/area`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ area: to, confirm: true, lang: lang(), ...(siteNeeded() ? { siteColumn: siteChoice } : {}), seen: { less: impact.less.n, more: impact.more.n } }) });
                    const out = await res.json().catch(() => ({}));
                    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                    close();
                    if (typeof onSaved === 'function') onSaved(out.registry);
                    Dashboard.showToast(t('main.regAreaChanged', { area: t(`main.regArea_${to}`) }), 'success');
                } catch (err) {
                    const out = (err && err.body) || {};
                    if (out.code === 'REG_AREA_BLOCKED' && Array.isArray(out.blockers)) { blockers = out.blockers; paint(); return; } // algo cambió mientras se revisaba: se muestra lo que impide
                    if (out.impact) { impact = out.impact; paint(); const e2 = root.querySelector('[data-reg-ar-error]'); e2.textContent = t(`main.regErr_${out.code}`); e2.hidden = false; return; } // el aviso cambió: hay que confirmar el nuevo
                    showError(ERRORS.includes(out.code) ? t(`main.regErr_${out.code}`) : t('admin.saveError'));
                    refreshGo();
                }
            });
        }
        (okBox || $('[data-reg-ar-close]')).focus(); // el teclado empieza dentro de la ventana
    };
    paint();
}

window.RegCambiarArea = { open };
})();
