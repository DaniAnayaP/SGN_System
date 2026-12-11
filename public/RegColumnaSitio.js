// ---------------------------------------------------------------------------
// Registros › «Columna de Sitio» (Daniel, 2026-12-11, pieza R2): la ventana donde la administración del cliente o quien creó un registro Centralizado elige la columna que dice a qué sitio pertenece cada renglón
// (y, si quiere, la del Centro de costos). Con esa columna, quien tiene sitios asignados ve solo los renglones de sus sitios (la MISMA regla de «Filtros del sistema» de Análisis: nada de otra regla).
//   · Sin columna designada el registro no cambia: lo ven todos los que tienen la pantalla («Sin recorte por sitios»). Nada se convierte ni se borra.
//   · ANTES de guardar muestra lo que pasaría (solo lectura): cuántos renglones trae, cuántos no tienen sitio (solo los ven la administración y quien creó el registro) y qué valores el sistema no reconoce.
//   · Guardar, cambiar o quitar la columna pide confirmar (lo dice el servidor también: 409 REG_SITE_CONFIRM) y queda en el registro de cambios (antes → después).
//   · Debajo, en solo lectura, qué otros Centralizados siguen sin columna de Sitio.
// Se usa desde la barra de cada registro Centralizado (CmRegistrosInformacion.js).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-registries';
const ERRORS = ['REG_SITE_FORBIDDEN', 'REG_SITE_COLUMN', 'REG_SITE_SAME', 'REG_SITE_CONFIRM', 'REG_NOT_CENTRAL', 'REG_FORBIDDEN'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const num = (n) => Number(n || 0).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX');
const nameOf = (r) => r.name || (r.nameKey ? t(r.nameKey) : r.key);

// open({ registry, modal, onSaved }): registry = { key, name, canSiteColumn, … }; modal(html, onReady) abre la ventana (onReady(overlay, close)); onSaved(registry) recibe el registro ya cambiado.
function open({ registry, modal, onSaved }) {
    if (!registry || !registry.canSiteColumn || typeof modal !== 'function') return;
    const title = `<h3>${esc(t('main.regSiteTitle', { name: registry.name || registry.key }))}</h3>`;
    modal(`<div class="an-area" data-reg-st-root>${title}<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div>`, (overlay, close) => {
        const root = overlay.querySelector('[data-reg-st-root]');
        (async () => {
            let data;
            try {
                const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/site-column?lang=${lang()}`, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('load failed');
                data = await res.json();
                if (!data.canEdit) throw new Error('locked');
            } catch (err) {
                root.innerHTML = `${title}<p class="admin-error" role="alert">${esc(t('main.regSiteLoadError'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-reg-st-close>${esc(t('main.regCancel'))}</button></div>`;
                root.querySelectorAll('[data-reg-st-close]').forEach((b) => b.addEventListener('click', close));
                return;
            }
            build(root, close, registry, data, onSaved);
        })();
    });
}

// Lo que pasaría con la elección (la respuesta de …/site-column/preview), en líneas cortas.
function previewHtml(prev, labels) {
    if (!prev) return '';
    const line = (cls, icon, text) => `<li class="an-area-line an-area-${cls}"><i class="bx ${icon}" aria-hidden="true"></i><span>${esc(text)}</span></li>`;
    const items = [line('same', 'bx-table', t('main.regSitePrevRows', { n: num(prev.rows) }))];
    if (prev.site) {
        items.push(line('same', 'bx-map-pin', t('main.regSitePrevSite', { col: labels.site, n: num(prev.site.distinct), k: num(prev.site.recognized) })));
        if (prev.site.blank) items.push(line('warn', 'bx-error', prev.site.blank === 1 ? t('main.regSitePrevBlank1') : t('main.regSitePrevBlankN', { n: num(prev.site.blank) })));
        if (prev.site.unknown && prev.site.unknown.length) items.push(line('warn', 'bx-help-circle', t('main.regSitePrevUnknown', { list: prev.site.unknown.map((u) => `${u.value} (${num(u.rows)})`).join(', ') })));
    }
    if (prev.cc) {
        items.push(line('same', 'bx-buildings', t('main.regSitePrevCc', { col: labels.cc, n: num(prev.cc.distinct), k: num(prev.cc.recognized), b: num(prev.cc.blank) })));
        if (prev.cc.unknown && prev.cc.unknown.length) items.push(line('warn', 'bx-help-circle', t('main.regSitePrevCcUnknown', { list: prev.cc.unknown.map((u) => `${u.value} (${num(u.rows)})`).join(', ') })));
    }
    return `<ul class="an-area-list">${items.join('')}</ul>`;
}

function build(root, close, registry, data, onSaved) {
    const options = data.options || [];
    const was = { site: data.site || '', cc: data.cc || '' };
    let site = was.site; let cc = was.cc;
    let prev = null; let seq = 0;
    const labelOf = (key) => (options.find((o) => o.key === key) || {}).label || '';
    const select = (name, value, noneKey, help, labelKey) => `<label class="an-area-pick" data-help-key="${help}"><span>${esc(t(labelKey))}</span><select class="admin-input" data-reg-st-${name}><option value="">${esc(t(noneKey))}</option>${options.map((o) => `<option value="${esc(o.key)}"${o.key === value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
    const missing = data.missing || { total: 0, without: [] };
    const others = (missing.without || []).filter((r) => r.key !== registry.key);
    const missingHtml = others.length
        ? `<p class="admin-hint" data-help-key="regSitePill"><i class="bx bx-info-circle" aria-hidden="true"></i> ${esc(t('main.regSiteMissing', { n: others.length, names: others.slice(0, 8).map(nameOf).join(', ') + (others.length > 8 ? '…' : '') }))}</p>`
        : `<p class="admin-hint"><i class="bx bx-check" aria-hidden="true"></i> ${esc(t('main.regSiteMissingNone'))}</p>`;
    const paint = () => {
        root.innerHTML = `<h3>${esc(t('main.regSiteTitle', { name: registry.name || registry.key }))}</h3>
            <p class="admin-hint">${esc(t('main.regSiteIntro'))}</p>
            <div class="an-area-picks">${select('site', site, 'main.regSiteColNone', 'regSiteCol', 'main.regSiteColLabel')}${select('cc', cc, 'main.regSiteCcNone', 'regSiteCc', 'main.regSiteCcLabel')}</div>
            <section class="an-area-impact" data-help-key="regSitePreview" aria-live="polite" aria-atomic="true"><div data-reg-st-prev></div></section>
            <p class="an-area-banner" role="note" data-reg-st-warn hidden><i class="bx bx-info-circle" aria-hidden="true"></i><span></span></p>
            <label class="an-area-confirm" data-help-key="regSiteConfirm" data-reg-st-confirm hidden><input type="checkbox" data-reg-st-ok><span>${esc(t('main.regSiteConfirm'))}</span></label>
            ${missingHtml}
            <p class="admin-error" data-reg-st-error role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn" data-reg-st-go disabled data-help-key="regSiteSave">${esc(t('main.regSiteSave'))}</button><button type="button" class="btn btn-secondary" data-reg-st-close>${esc(t('main.regCancel'))}</button></div>`;
        const $ = (selector) => root.querySelector(selector);
        root.querySelectorAll('[data-reg-st-close]').forEach((b) => b.addEventListener('click', close));
        const siteSel = $('[data-reg-st-site]'); const ccSel = $('[data-reg-st-cc]');
        const okBox = $('[data-reg-st-ok]'); const go = $('[data-reg-st-go]');
        const errEl = $('[data-reg-st-error]'); const warnEl = $('[data-reg-st-warn]'); const confirmEl = $('[data-reg-st-confirm]');
        const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
        const changed = () => site !== was.site || cc !== was.cc;
        const refresh = () => {
            const valid = !(cc && !site) && !(site && site === cc);
            confirmEl.hidden = !changed();
            warnEl.hidden = !changed();
            if (!warnEl.hidden) warnEl.querySelector('span').textContent = t(!site ? 'main.regSiteWarnOpen' : 'main.regSiteWarnChange');
            go.disabled = !(changed() && valid && okBox.checked);
        };
        const loadPreview = async () => {
            const mine = (seq += 1);
            const box = $('[data-reg-st-prev]');
            if (!site) { prev = null; box.innerHTML = ''; return; }
            box.innerHTML = `<p class="admin-hint">${esc(t('main.regSiteLoading'))}</p>`;
            try {
                const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/site-column/preview?site=${encodeURIComponent(site)}&cc=${encodeURIComponent(cc)}&lang=${lang()}`, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('preview failed');
                const out = await res.json();
                if (mine !== seq) return; // llegó una elección más nueva
                prev = out;
                box.innerHTML = previewHtml(prev, { site: labelOf(site), cc: labelOf(cc) });
            } catch (err) {
                if (mine === seq) box.innerHTML = `<p class="admin-error" role="alert">${esc(t('main.regSiteLoadError'))}</p>`;
            }
        };
        siteSel.addEventListener('change', () => { site = siteSel.value; if (!site) { cc = ''; ccSel.value = ''; } okBox.checked = false; refresh(); loadPreview(); });
        ccSel.addEventListener('change', () => { cc = ccSel.value; if (cc && !site) { cc = ''; ccSel.value = ''; showError(t('main.regErr_REG_SITE_COLUMN')); return; } showError(''); okBox.checked = false; refresh(); loadPreview(); });
        okBox.addEventListener('change', refresh);
        go.addEventListener('click', async () => {
            if (go.disabled) return;
            go.disabled = true; showError('');
            try {
                const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/site-column`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site, cc, confirm: true }) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                close();
                if (typeof onSaved === 'function') onSaved(out.registry);
                Dashboard.showToast(t(site ? 'main.regSiteSaved' : 'main.regSiteRemoved'), 'success');
            } catch (err) {
                const out = (err && err.body) || {};
                showError(ERRORS.includes(out.code) ? t(`main.regErr_${out.code}`) : t('admin.saveError'));
                refresh();
            }
        });
        refresh();
        if (site) loadPreview();
        siteSel.focus(); // el teclado empieza dentro de la ventana
    };
    paint();
}

window.RegColumnaSitio = { open };
})();
