// ---------------------------------------------------------------------------
// Material de apoyo › «Por Acceso» (Daniel, 2026-12-02: «por acceso, por actividad, por pantalla, donde siempre que le dé clic me explique todo lo que tengo activo, dependiendo qué seleccione»; «Sí, sigue con Por Acceso»: el mismo
// marco aprobado en Por Pantalla). SOLO cambia la forma: los textos, los accesos y los recorridos son los mismos.
// El riel, las vistas de apartado y de pantalla, los pasos en el espacio y el regreso del recorrido son del explorador compartido (MaterialApoyoExplorador.js); el marco (puertas, ruta, aviso, pasos) es de MaterialApoyoMarco.js.
// Lo propio de esta hoja es mirar el menú POR ACCESO, o sea lo que la persona tiene y lo que le falta:
//   · la ENTRADA «Empieza por aquí» muestra su cobertura: cuántas pantallas tiene de cada apartado (n de m, con barra) y «Recorrer lo que tengo»;
//   · un APARTADO separa «Lo que tienes activo» (tarjetas que se explican) de «Lo que no tienes activo», con «Pedir este acceso» (la Mesa de ayuda lo revisa con su administrador);
//   · la casilla «Mostrar también lo que no tengo» (la barra lateral la esconde; aquí se puede ver con candado).
// La lectura de cada pantalla es de ScreenExplain.js (la misma de Por Pantalla): lo que su árbol no le dio no existe en la pantalla y por eso no sale. No guarda nada.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => Dashboard.t(key, params);
const esc = window.MaterialMarco.esc;

function startHtml(x) {
    const cats = x.state.cats.filter((c) => x.state.showLocked || c.screens.some((s) => s.allowed));
    const total = x.state.cats.reduce((n, c) => n + c.screens.length, 0);
    const have = x.state.cats.reduce((n, c) => n + c.screens.filter((s) => s.allowed).length, 0);
    const allN = x.tourN();
    const covers = cats.map((cat) => {
        const n = cat.screens.filter((s) => s.allowed).length;
        const m = cat.screens.length;
        return `<button type="button" class="mp-card" data-mp-cat="${esc(cat.id)}" data-help-key="mpCobertura"><b><i class="bx ${esc(cat.icon)}" aria-hidden="true"></i><span>${esc(cat.label)}</span></b><small>${esc(t('main.paOf', { n, m }))}</small><span class="mp-bar" aria-hidden="true"><span style="width:${m ? Math.round((100 * n) / m) : 0}%"></span></span></button>`;
    }).join('');
    return `<section class="mp-start" data-help-key="mpInicio">
        <h3>${esc(t('main.mpStartTitle'))}</h3>
        <div class="mp-block"><h4>${esc(t('main.mpPaCoverTitle'))}</h4><p class="admin-hint">${esc(t('main.mpPaCoverHint', { n: have, m: total }))}</p>${covers ? `<div class="mp-cards">${covers}</div>` : `<p class="pp-empty">${esc(t('main.ppNoScreens'))}</p>`}</div>
        ${allN ? `<div class="mp-cta" data-help-key="mpTodo"><div><b>${esc(t('main.mpAllTitle'))}</b><p>${esc(t('main.mpAllHint', { n: allN }))}</p></div><button type="button" class="btn" data-mp-tour-all>${esc(t('main.mpAllTour', { n: allN }))}</button></div>` : ''}
        <p class="admin-hint">${esc(t('main.mpPickCat'))}</p></section>`;
}

// Un apartado, por acceso: lo que tiene (se explica) y lo que no (se puede pedir).
function catBodyHtml(x, cat) {
    const have = cat.screens.filter((s) => s.allowed);
    const locked = cat.screens.filter((s) => !s.allowed);
    const haveHtml = have.length
        ? `<div class="mp-block" data-help-key="mpPantalla"><h4>${esc(t('main.mpPaHaveTitle', { n: have.length }))}</h4><p class="admin-hint">${esc(t('main.mpCatIntro'))}</p><div class="mp-cards">${have.map((s) => x.cardHtml(s, false)).join('')}</div></div>`
        : `<p class="pp-empty">${esc(t('main.paNoneHave'))}</p>`;
    const lockHtml = x.state.showLocked && locked.length
        ? `<div class="mp-block pa-locks" data-help-key="paBloqueada"><h4>${esc(t('main.mpPaLockedTitle', { n: locked.length }))}</h4>${locked.map((s) => `<div class="pa-lockrow"><i class="bx bx-lock-alt" aria-hidden="true"></i><span>${esc(s.label)}</span><small>${esc(t('main.paLocked'))}</small>${x.askButton(s, 'pa-ask')}</div>`).join('')}</div>`
        : '';
    return haveHtml + lockHtml;
}

window.MaterialExplorador.create({
    rootId: 'pa-root', self: 'MaterialApoyo-PorAcceso.html', active: 'cat-material-apoyo-por-acceso',
    titleKey: 'main.mpPaTitle', leadKey: 'main.mpPaLead', pageHelpKey: 'paPagina', lockToggle: true,
    startHtml, catBodyHtml,
});
})();
