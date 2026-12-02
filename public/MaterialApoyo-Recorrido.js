// ---------------------------------------------------------------------------
// Material de apoyo › «Recorrido del sistema» (Daniel, 2026-12-01: «y eso también te debe dar la explicación del sistema en Material de apoyo»; «no veo lo que me mostraste»): el recorrido de primer ingreso (Recorrido.js) como documento.
//   · Una tarjeta por cada paso, con «Qué es» y «Ejemplo» (los MISMOS textos del recorrido: main.tour<Paso>Title / What / Ex), en el mismo orden. Solo salen los pasos que esa persona tiene en su árbol (Dashboard.tourStepAllowed).
//   · «Repetir el recorrido» abre Inicio con #recorrido; «Verlo en pantalla» abre Inicio directo en el paso de esa tarjeta (#recorrido=<paso>). No guarda nada: repetirlo no cambia lo de «primer ingreso».
//   · Es una hoja más de Material de apoyo (cat-material-apoyo-recorrido en menu.json): se da por el árbol igual que las otras tres, y db.js se la sembró a quien ya tenía Material de apoyo.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key) => Dashboard.t(key);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { q: '' };

const cards = () => window.Recorrido.list()
    .filter((step) => Dashboard.tourStepAllowed(step.id))
    .map((step) => ({ id: step.id, icon: step.icon, title: t(`main.tour${step.key}Title`), what: t(`main.tour${step.key}What`), ex: t(`main.tour${step.key}Ex`) }));

function cardHtml(c) {
    return `<article class="rc-card" data-step="${esc(c.id)}">
        <div class="rc-card-head"><span class="rc-badge" aria-hidden="true"><i class="bx ${esc(c.icon)}"></i></span><h3>${esc(c.title)}</h3></div>
        <div><div class="rc-q">${esc(t('main.tourWhat'))}</div><p>${esc(c.what)}</p></div>
        <div class="rc-ex"><div class="rc-q">${esc(t('main.tourExample'))}</div>${esc(c.ex)}</div>
        <div><a class="btn btn-secondary rc-see" href="Inicio-en.html#recorrido=${esc(c.id)}" data-help-key="rcVer">${esc(t('main.rcSee'))}</a></div>
    </article>`;
}
function renderCards() {
    const q = state.q.trim().toLowerCase();
    const list = cards().filter((c) => !q || `${c.title} ${c.what} ${c.ex}`.toLowerCase().includes(q));
    $('rc-grid').innerHTML = list.length ? list.map(cardHtml).join('') : `<p class="rc-empty">${esc(t('main.rcEmpty'))}</p>`;
}
function render() {
    $('rc-root').innerHTML = `<section class="rc-top" data-help-key="rcPantalla">
        <div class="rc-head"><h2>${esc(t('main.rcTitle'))}</h2><p class="admin-hint">${esc(t('main.rcLead'))}</p></div>
        <div class="rc-tools"><a class="btn rc-replay" href="Inicio-en.html#recorrido" data-help-key="rcRepetir">${esc(t('main.rcReplay'))}</a>
            ${Dashboard.tourScreenList().length ? `<button type="button" class="btn btn-secondary rc-all" id="rc-all" data-help-key="rcRecorrerTodo">${esc(t('main.rpTourAll'))}</button>` : ''}
            <input class="so-fld rc-q-input" type="search" id="rc-q" value="${esc(state.q)}" placeholder="${esc(t('main.rcSearch'))}" aria-label="${esc(t('main.rcSearch'))}" data-help-key="rcBuscar"></div>
        <div class="rc-grid" id="rc-grid"></div></section>`;
    renderCards();
}
// «Recorrer todos mis accesos»: el recorrido por dentro de cada pantalla que tiene activa, una tras otra (RecorridoPantalla.js)
$('rc-root').addEventListener('click', (event) => {
    if (event.target.closest && event.target.closest('#rc-all')) Dashboard.startScreenTour(Dashboard.tourScreenList(), 0);
});
$('rc-root').addEventListener('input', (event) => {
    if (event.target.id === 'rc-q') { state.q = event.target.value; renderCards(); }
});

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        render();
    } catch (err) {
        console.error('Recorrido del sistema failed to initialize:', err);
    }
})();
})();
