// ---------------------------------------------------------------------------
// Análisis Centralizados › «Filtros del sistema» (Daniel, 2026-12-07, pieza 3 de las áreas): la ventana donde se dice cuál columna base del análisis es el Sitio (obligatorio)
// y cuál el Centro de costos (opcional). Con eso el servidor recorta lo que ve cada persona por los sitios y centros de su «Asignación a laborar».
// Solo la ve quien puede cambiar el análisis («Crear análisis») y solo en un análisis Centralizado. Usa lo que expone CmAnalisis.js (window.AnalysisPage).
// «Sitio Sistema» (Daniel, 2026-12-08, pieza B): si el análisis ya tiene esa columna, ella es el Sitio (se toma sola, con la Relación de Sitios) y aquí solo se elige el Centro de costos; si no la tiene, se puede ligar una columna base
// con el código del sitio (como siempre) o, mejor, ligar con los Sitios del sistema (AnLigarSitio.js), que reconoce también las abreviaturas de los reportes.
// «Centro de costos Sistema» (Daniel, 2026-12-09, pieza D): lo mismo para el Centro de costos, con la Relación de Centros de costos: si el análisis ya la tiene, ella es el Centro de costos (se toma sola); si no, se elige una columna base
// (como siempre) o se liga con los Centros de costos del sistema.
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
if (!P) return;
const { st, t, esc, modal } = P;
const API = '/api/business/manual-analyses';
const ERRORS = ['AN_NOT_CENTRAL', 'AN_SITE_REQUIRED', 'AN_FILTER_COLUMN', 'AN_FILTER_SAME'];
const SS_KEY = 'ref_@sitio'; // la columna «Sitio Sistema» (la arma el servidor; no es una columna de ningún archivo)
const CS_KEY = 'ref_@centro'; // la columna «Centro de costos Sistema» (igual)
const fold = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Las columnas BASE del análisis (las que traen el Sitio o el Centro de costos de cada renglón): las de la tabla que se está viendo o, si todavía no se leyó, las del diseño. «Sitio Sistema» y «Centro de costos Sistema» no cuentan: no traen un código de archivo.
function baseColumns() {
    const fromData = ((st.data && st.data.columns) || []).filter((c) => c.group === 'reference' && !c.origin && !c.siteSystem && !c.costCenterSystem);
    if (fromData.length) return fromData.map((c) => ({ key: c.key, label: c.label || (c.dim ? t(`main.regDim_${c.dim}`) : c.key) }));
    const reg = (st.sources || []).find((r) => r.key === st.design.baseRegistry);
    return (st.design.base || []).map((b) => ({ key: `ref_${b.col}`, label: b.label || (((reg && reg.columns) || []).find((c) => c.key === b.col) || {}).label || b.col }));
}
// Una sugerencia para quien la abre por primera vez: la columna que se llama «sitio» y la que se llama «centro de costos».
const suggest = (cols, re) => { const hit = cols.find((c) => re.test(fold(c.label))); return hit ? hit.key : ''; };

function open() {
    if (!st.canCreate || !st.analysis || st.analysis.area !== 'centralizado') return;
    const cols = baseColumns();
    const cur = st.analysis.design.systemFilters || {};
    const bySS = !!st.analysis.design.siteSystem; // con «Sitio Sistema» ella es el Sitio
    const byCS = !!st.analysis.design.costCenterSystem; // con «Centro de costos Sistema» ella es el Centro de costos
    const site = bySS ? SS_KEY : (cur.site || suggest(cols, /\b(sitio|site)\b/));
    const cc = byCS ? CS_KEY : (cur.costCenter || (site && !bySS ? suggest(cols.filter((c) => c.key !== site), /(centro.*costo|cost.*cent|\bcc\b)/) : (site ? suggest(cols, /(centro.*costo|cost.*cent|\bcc\b)/) : '')));
    const opts = (selected, empty) => `<option value=""${selected ? '' : ' selected'}>${esc(empty)}</option>${cols.map((c) => `<option value="${esc(c.key)}"${selected === c.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}`;
    const canLink = !!(window.AnLigarSitio && window.AnLigarSitio.eligible());
    const canLinkCc = !!(window.AnLigarCentro && window.AnLigarCentro.eligible());
    const siteBlock = bySS
        ? `<label data-help-key="analisis_sfSsBanner"><b>${esc(t('main.anSfSite'))}</b> <small>${esc(t('main.anSfSiteHint'))}</small></label>
            <div class="an-sf-ss" data-help-key="analisis_sfSsBanner"><b>${esc(t('main.anSsHead'))}</b>${canLink ? ` <button type="button" class="btn btn-secondary an-sf-ss-btn" data-sf-link data-help-key="analisis_sfSsLink">${esc(t('main.anSfSsChange'))}</button>` : ''}</div>`
        : `<label for="an-sf-site" data-help-key="analisis_sfSite"><b>${esc(t('main.anSfSite'))}</b> <small>${esc(t('main.anSfSiteHint'))}</small></label>
            <select id="an-sf-site" data-help-key="analisis_sfSite">${opts(site, t('main.anSfPick'))}</select>`;
    const ccBlock = byCS
        ? `<label data-help-key="analisis_sfCsBanner"><b>${esc(t('main.anSfCc'))}</b> <small>${esc(t('main.anSfCcHint'))}</small></label>
            <div class="an-sf-ss" data-help-key="analisis_sfCsBanner"><b>${esc(t('main.anCsHead'))}</b>${canLinkCc ? ` <button type="button" class="btn btn-secondary an-sf-ss-btn" data-sf-link-cc data-help-key="analisis_sfCsLink">${esc(t('main.anSfCsChange'))}</button>` : ''}</div>`
        : `<label for="an-sf-cc" data-help-key="analisis_sfCc"><b>${esc(t('main.anSfCc'))}</b> <small>${esc(t('main.anSfCcHint'))}</small></label>
            <div class="an-sf-ss"><select id="an-sf-cc" data-help-key="analisis_sfCc">${opts(cc, t('main.anSfNone'))}</select>${canLinkCc ? ` <button type="button" class="btn btn-secondary an-sf-ss-btn" data-sf-link-cc data-help-key="analisis_sfCsLink" title="${esc(t('main.anSfCsLinkHint'))}">${esc(t('main.anSfCsLink'))}</button>` : ''}</div>`;
    modal(`<h3>${esc(t('main.anFiltrosSistema'))}</h3>
        <p class="admin-hint">${esc(t('main.anSfIntro'))}</p>
        ${bySS ? `<p class="an-sf-ok" data-help-key="analisis_sfSsBanner"><i class="bx bx-map-pin" aria-hidden="true"></i> ${esc(t('main.anSfSsBanner'))}</p>` : (canLink ? `<div class="an-sf-link" data-help-key="analisis_sfSsLink"><button type="button" class="btn" data-sf-link>${esc(t('main.anSfSsLink'))}</button><small>${esc(t('main.anSfSsLinkHint'))}</small></div><p class="admin-hint">${esc(t('main.anSfSsOr'))}</p>` : '')}
        ${(byCS ? `<p class="an-sf-ok" data-help-key="analisis_sfCsBanner"><i class="bx bx-buildings" aria-hidden="true"></i> ${esc(t('main.anSfCsBanner'))}</p>` : '')}
        ${cols.length || bySS || byCS ? `<div class="an-sf">
            ${siteBlock}
            ${ccBlock}
        </div>
        ${bySS && byCS ? '' : `<p class="admin-hint">${esc(t(byCS ? 'main.anSfCsValues' : (bySS ? 'main.anSfSsValues' : 'main.anSfValues')))}</p>`}
        <p class="an-sf-note">${esc(t('main.anSfNote'))}</p>` : `<p class="admin-hint">${esc(t('main.anSfNoCols'))}</p>`}
        <p class="admin-error" id="an-sf-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_sfSave"${(cols.length || bySS || byCS) && site ? '' : ' disabled'}>${esc(t('main.anSfSave'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const selSite = overlay.querySelector('#an-sf-site');
        const selCc = overlay.querySelector('#an-sf-cc');
        const go = overlay.querySelector('[data-an-go]');
        const err = overlay.querySelector('#an-sf-error');
        overlay.querySelectorAll('[data-sf-link]').forEach((b) => b.addEventListener('click', () => { close(); window.AnLigarSitio.open(); })); // ligar (o cambiar) con los Sitios del sistema: su propia ventana
        overlay.querySelectorAll('[data-sf-link-cc]').forEach((b) => b.addEventListener('click', () => { close(); window.AnLigarCentro.open(); })); // y con los Centros de costos del sistema
        const siteValue = () => (bySS ? SS_KEY : (selSite ? selSite.value : ''));
        const ccValue = () => (byCS ? CS_KEY : (selCc ? selCc.value : ''));
        const sync = () => {
            // el Centro de costos no puede ser la misma columna que el Sitio
            if (selCc) {
                Array.from(selCc.options).forEach((o) => { o.disabled = !!o.value && o.value === siteValue(); });
                if (selCc.value && selCc.value === siteValue()) selCc.value = '';
            }
            go.disabled = !siteValue();
        };
        if (selSite) selSite.addEventListener('change', sync);
        if (selCc) selCc.addEventListener('change', sync);
        sync();
        go.addEventListener('click', async () => {
            if (go.disabled) return;
            go.disabled = true; err.hidden = true;
            try {
                const res = await fetch(`${API}/${st.id}/system-filters`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site: siteValue(), costCenter: ccValue() }) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                st.analysis = out.analysis;
                if (out.analysis.design.systemFilters) st.design.systemFilters = out.analysis.design.systemFilters; else delete st.design.systemFilters;
                close();
                P.renderHead();
                P.reloadFile(); // la tabla se pide de nuevo ya con el recorte
            } catch (e) {
                go.disabled = false;
                const code = e && e.body && e.body.code;
                err.textContent = ERRORS.includes(code) ? t(`main.anErr_${code}`) : t('admin.saveError');
                err.hidden = false;
            }
        });
    });
}
document.addEventListener('click', (event) => { if (event.target.closest('[data-an-sysfilters]')) open(); });
P.openSystemFilters = open;
})();
