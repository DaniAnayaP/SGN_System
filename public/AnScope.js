// ---------------------------------------------------------------------------
// Análisis CENTRALIZADOS (Daniel, 2026-12-07, pieza 3 de las áreas): la franja que dice cómo se recortó lo que ves con tus accesos.
// La usan «Pedidos por sitio» y cada análisis Centralizado. El servidor manda `scope` junto con los renglones:
//   { central, linked, limited, all, cc, sites (los que ves), sitesTotal (los que trae el análisis), locked (los que trae y no tienes asignados), hidden }
// Azul = recortado por tus accesos · verde = «Todos mis sitios» · ámbar = falta ligar el Sitio.
// ---------------------------------------------------------------------------
(function () {
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KINDS = ['limited', 'all', 'warn'];

function render(el, scope) {
    if (!el) return;
    const t = (key, params) => Dashboard.t(key, params);
    KINDS.forEach((k) => el.classList.remove(`an-scope-${k}`));
    if (!scope || !scope.central) { el.hidden = true; el.textContent = ''; return; }
    let kind = 'all';
    let html;
    if (!scope.linked) {
        kind = 'warn';
        html = `<span>${esc(t(scope.limited ? 'main.anScopeUnlinkedLimited' : 'main.anScopeUnlinkedAdmin'))}</span>`;
    } else if (scope.limited && !scope.all) {
        kind = 'limited';
        const sites = (scope.sites || []).join(' · ');
        const text = scope.sites && scope.sites.length
            ? t('main.anScopeLimited', { sites, n: scope.sites.length, total: scope.sitesTotal }) + (scope.cc ? t('main.anScopeCc') : '')
            : t('main.anScopeNone', { total: scope.sitesTotal });
        html = `<span><b>${esc(text)}</b></span>`;
        if (scope.locked && scope.locked.length) html += `<span class="an-scope-lock"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.anScopeLocked', { sites: scope.locked.join(', ') }))}</span>`;
    } else {
        const n = (scope.sites || []).length;
        html = `<span><b>${esc(scope.sitesTotal ? t('main.anScopeAll', { n, total: scope.sitesTotal }) : t('main.anScopeAllNoCount'))}</b>${scope.cc && scope.limited ? esc(t('main.anScopeCc')) : ''}</span>`;
    }
    el.classList.add(`an-scope-${kind}`);
    el.innerHTML = html;
    el.hidden = false;
}
window.AnScope = { render };
})();
