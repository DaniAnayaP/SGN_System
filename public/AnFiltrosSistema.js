// ---------------------------------------------------------------------------
// Análisis Centralizados › «Filtros del sistema» (Daniel, 2026-12-07, pieza 3 de las áreas): la ventana donde se dice cuál columna base del análisis es el Sitio (obligatorio)
// y cuál el Centro de costos (opcional). Con eso el servidor recorta lo que ve cada persona por los sitios y centros de su «Asignación a laborar».
// Solo la ve quien puede cambiar el análisis («Crear análisis») y solo en un análisis Centralizado. Usa lo que expone CmAnalisis.js (window.AnalysisPage).
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
if (!P) return;
const { st, t, esc, modal } = P;
const API = '/api/business/manual-analyses';
const ERRORS = ['AN_NOT_CENTRAL', 'AN_SITE_REQUIRED', 'AN_FILTER_COLUMN', 'AN_FILTER_SAME'];
const fold = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Las columnas BASE del análisis (las que traen el Sitio o el Centro de costos de cada renglón): las de la tabla que se está viendo o, si todavía no se leyó, las del diseño.
function baseColumns() {
    const fromData = ((st.data && st.data.columns) || []).filter((c) => c.group === 'reference' && !c.origin);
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
    const site = cur.site || suggest(cols, /\b(sitio|site)\b/);
    const cc = cur.costCenter || (site ? suggest(cols.filter((c) => c.key !== site), /(centro.*costo|cost.*cent|\bcc\b)/) : '');
    const opts = (selected, empty) => `<option value=""${selected ? '' : ' selected'}>${esc(empty)}</option>${cols.map((c) => `<option value="${esc(c.key)}"${selected === c.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}`;
    modal(`<h3>${esc(t('main.anFiltrosSistema'))}</h3>
        <p class="admin-hint">${esc(t('main.anSfIntro'))}</p>
        ${cols.length ? `<div class="an-sf">
            <label for="an-sf-site" data-help-key="analisis_sfSite"><b>${esc(t('main.anSfSite'))}</b> <small>${esc(t('main.anSfSiteHint'))}</small></label>
            <select id="an-sf-site" data-help-key="analisis_sfSite">${opts(site, t('main.anSfPick'))}</select>
            <label for="an-sf-cc" data-help-key="analisis_sfCc"><b>${esc(t('main.anSfCc'))}</b> <small>${esc(t('main.anSfCcHint'))}</small></label>
            <select id="an-sf-cc" data-help-key="analisis_sfCc">${opts(cc, t('main.anSfNone'))}</select>
        </div>
        <p class="admin-hint">${esc(t('main.anSfValues'))}</p>
        <p class="an-sf-note">${esc(t('main.anSfNote'))}</p>` : `<p class="admin-hint">${esc(t('main.anSfNoCols'))}</p>`}
        <p class="admin-error" id="an-sf-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_sfSave"${cols.length && site ? '' : ' disabled'}>${esc(t('main.anSfSave'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const selSite = overlay.querySelector('#an-sf-site');
        const selCc = overlay.querySelector('#an-sf-cc');
        const go = overlay.querySelector('[data-an-go]');
        const err = overlay.querySelector('#an-sf-error');
        if (!selSite) return;
        const sync = () => {
            // el Centro de costos no puede ser la misma columna que el Sitio
            Array.from(selCc.options).forEach((o) => { o.disabled = !!o.value && o.value === selSite.value; });
            if (selCc.value && selCc.value === selSite.value) selCc.value = '';
            go.disabled = !selSite.value;
        };
        selSite.addEventListener('change', sync); selCc.addEventListener('change', sync);
        sync();
        go.addEventListener('click', async () => {
            if (go.disabled) return;
            go.disabled = true; err.hidden = true;
            try {
                const res = await fetch(`${API}/${st.id}/system-filters`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site: selSite.value, costCenter: selCc.value }) });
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
