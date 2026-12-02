// ---------------------------------------------------------------------------
// Material de apoyo › «Por Pantalla», rediseño (Daniel, 2026-12-02: eligió la opción B y aprobó las 5 recomendaciones). SOLO cambia la forma: los textos, los accesos y los recorridos son los mismos de antes.
// El riel, las vistas de apartado y de pantalla, los pasos en el espacio y el regreso del recorrido son del explorador compartido (MaterialApoyoExplorador.js, el mismo de Por Acceso); el marco (puertas, ruta, aviso, recientes,
// pasos) es de MaterialApoyoMarco.js. Lo propio de esta hoja es su ENTRADA «Empieza por aquí»:
//   · lo último que vio (solo en este navegador, por persona y por departamento/área);
//   · las pantallas nuevas para esa persona (Dashboard.getAccessNews) con «Recorrer lo nuevo»;
//   · «Recorrer lo que tengo»: todas sus pantallas, una tras otra.
// No guarda nada en el servidor.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const M = window.MaterialMarco;
const esc = M.esc;

function newsHtml(x) {
    const head = `<h4>${esc(t('main.mpNewTitle'))}</h4>`;
    if (x.state.news === null) return `${head}<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.mpNewLoading'))}</p>`;
    const list = x.state.news.news.filter((s) => x.findScreen(s.href));
    if (!list.length) return `${head}<p class="admin-hint">${esc(t('main.mpNewNone'))}</p>`;
    return `${head}<p class="admin-hint">${esc(t('main.mpNewHint'))}</p><div class="mp-chips">${list.slice(0, 6).map((s) => `<span class="mp-chip">${esc(s.label)}</span>`).join('')}${list.length > 6 ? '<span class="mp-chip">…</span>' : ''}</div><button type="button" class="btn mp-newtour" data-mp-tour-new>${esc(t('main.mpNewTour', { n: list.length }))}</button>`;
}
function startHtml(x) {
    const allN = x.tourN();
    const recents = M.recentsGet().map(x.findScreen).filter((s) => s && s.allowed).slice(0, 4);
    return `<section class="mp-start" data-help-key="mpInicio">
        <h3>${esc(t('main.mpStartTitle'))}</h3>
        <div class="mp-startgrid">
            <div class="mp-block" data-help-key="mpReciente"><h4>${esc(t('main.mpRecentTitle'))}</h4>${recents.length ? `<div class="mp-cards">${recents.map((s) => x.cardHtml(s, true)).join('')}</div>` : `<p class="admin-hint">${esc(t('main.mpRecentNone'))}</p>`}</div>
            <div class="mp-block" id="mp-news" data-help-key="mpNueva">${newsHtml(x)}</div>
        </div>
        ${allN ? `<div class="mp-cta" data-help-key="mpTodo"><div><b>${esc(t('main.mpAllTitle'))}</b><p>${esc(t('main.mpAllHint', { n: allN }))}</p></div><button type="button" class="btn" data-mp-tour-all>${esc(t('main.mpAllTour', { n: allN }))}</button></div>` : ''}
        <p class="admin-hint">${esc(t('main.mpPickCat'))}</p></section>`;
}
async function loadNews(x) {
    try { x.state.news = await Dashboard.getAccessNews(); } catch { x.state.news = { news: [], scope: '' }; }
    const box = document.getElementById('mp-news');
    if (box) box.innerHTML = newsHtml(x);
}

window.MaterialExplorador.create({
    rootId: 'pp-root', self: 'MaterialApoyo-PorPantalla.html', active: 'cat-material-apoyo-por-pantalla',
    titleKey: 'main.mpPpTitle', leadKey: 'main.mpPpLead', pageHelpKey: 'mpPagina',
    startHtml,
    onScreenShown: (s) => M.recentsPush(s.href),
    onReady: loadNews,
});
})();
