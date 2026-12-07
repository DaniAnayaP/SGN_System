// ---------------------------------------------------------------------------
// «＋ Agregar columna» del Análisis (Daniel, 2026-12-07, diseño B de la maqueta «Agregar columna unificada»):
// un solo botón, sin menú de siete opciones. La ventana se contesta con dos preguntas:
//   1) «¿De dónde sale el dato de esta columna?»  → Traer un dato · Calcular · Que la gente lo llene
//   2) «¿Cómo?»                                    → los siete tipos de siempre, repartidos en esos tres caminos
// Al dar «Siguiente ›» se abre la ventana del tipo elegido (cada una con «‹ Atrás» para volver aquí con lo que ya se eligió).
// Los siete tipos conservan sus campos; solo cambia cómo se llega a ellos. Usa lo que expone CmAnalisis.js (window.AnalysisPage).
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
if (!P) return;
const { st, t, esc, modal } = P;

// los tres caminos y, dentro de cada uno, los tipos de columna (el nombre y la ayuda de cada uno viven en es/en.json: anAcG_*, anAcK_*)
const GROUPS = [
    { id: 'traer', kinds: ['file', 'analysis'] },
    { id: 'calc', kinds: ['op', 'criterion', 'block'] },
    { id: 'gente', kinds: ['comment', 'select'] }
];
const KIND_HELP = { file: 'analisis_kindFile', analysis: 'analisis_kindAnalysis', op: 'analisis_kindOp', criterion: 'analisis_kindCriterion', block: 'anBloque', comment: 'anComentarios', select: 'anSeleccion' };
// la ventana de cada tipo; todas reciben { onBack } para mostrar «‹ Atrás»
const OPEN = {
    file: (o) => P.openFileColumn(null, '', o),
    analysis: (o) => P.openFileColumn(null, 'analysis', o),
    op: (o) => P.openKind.op(null, o),
    criterion: (o) => P.openKind.criterion(null, o),
    block: (o) => P.openKind.block(null, o),
    comment: (o) => P.openKind.comment(null, o),
    select: (o) => P.openKind.select(null, o)
};
let last = { group: '', kind: '' }; // lo elegido: se recuerda al volver con «‹ Atrás» y se borra al abrir de nuevo desde el botón

function openAddColumn(keep) {
    if (!st.canCreate) return;
    if (!keep) last = { group: '', kind: '' };
    // «De un archivo» y «De otro análisis» solo se ofrecen con los datos de hoy (En vivo), igual que antes en el menú
    const live = !!(st.extraction && st.extraction.live);
    const groups = GROUPS.filter((g) => g.id !== 'traer' || live);
    if (!groups.some((g) => g.id === last.group)) last = { group: '', kind: '' };
    const html = `<h3>${esc(t('main.anAddColumnFile'))}</h3>
        <p class="an-ac-q">${esc(t('main.anAcQ1'))}</p>
        <div class="an-ac-cards" role="radiogroup" aria-label="${esc(t('main.anAcQ1'))}">${groups.map((g) => `<label class="an-ac-card" data-help-key="analisis_addGroup"><input type="radio" name="ac-group" value="${g.id}"${last.group === g.id ? ' checked' : ''}><b>${esc(t(`main.anAcG_${g.id}`))}</b><span>${esc(t(`main.anAcGH_${g.id}`))}</span></label>`).join('')}</div>
        <div id="ac-q2"></div>
        <p class="admin-error" id="ac-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-ac-next data-help-key="analisis_addNext">${esc(t('main.anNwNext'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
    modal(html, (overlay, close) => {
        overlay.querySelector('.exp-panel').classList.add('an-ac-panel');
        const err = (text) => { const el = overlay.querySelector('#ac-error'); el.textContent = text; el.hidden = !text; };
        // la segunda pregunta solo se pinta cuando hay camino; cambiar de camino suelta el tipo (se puede cambiar de idea sin cerrar la ventana)
        const drawQ2 = () => {
            const box = overlay.querySelector('#ac-q2');
            const g = groups.find((x) => x.id === last.group);
            box.innerHTML = g ? `<p class="an-ac-q">${esc(t('main.anAcQ2'))}</p><div class="an-opts" role="radiogroup" aria-label="${esc(t('main.anAcQ2'))}">${g.kinds.map((k) => `<label class="an-opt" data-help-key="${KIND_HELP[k]}"><input type="radio" name="ac-kind" value="${k}"${last.kind === k ? ' checked' : ''}><span><b>${esc(t(`main.anAcK_${k}`))}</b><small>${esc(t(`main.anAcKH_${k}`))}</small></span></label>`).join('')}</div>` : '';
        };
        drawQ2();
        overlay.addEventListener('change', (event) => {
            const el = event.target;
            if (el.name === 'ac-group') { last.group = el.value; last.kind = ''; err(''); drawQ2(); }
            else if (el.name === 'ac-kind') { last.kind = el.value; err(''); }
        });
        overlay.querySelector('[data-ac-next]').addEventListener('click', () => {
            if (!last.kind || !OPEN[last.kind]) { err(t('main.anAcPick')); return; }
            const kind = last.kind;
            close();
            OPEN[kind]({ onBack: () => openAddColumn(true) });
        });
        const first = overlay.querySelector('input[name="ac-group"]:checked') || overlay.querySelector('input[name="ac-group"]');
        if (first) setTimeout(() => first.focus(), 0);
    });
}

P.openAddColumn = openAddColumn;
})();
