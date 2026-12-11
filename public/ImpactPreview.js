// ---------------------------------------------------------------------------
// Vista previa de impacto (Modelo vivo, pieza 3; Daniel, 2026-12-03). Antes de aplicar un cambio que mueve piezas conectadas (desactivar un sitio, eliminar un puesto, cambiar el Estatus RH de una persona, desactivar un activo) enseña qué pasa:
//   · «Se ajusta solo»  · «Te avisa y avisa a otros»  · «No te deja hasta que…»
// y deja aplicar o cancelar. Solo LEE (POST /api/business/implementation/impact-preview); el cambio lo hace la ruta de siempre de cada pantalla, que vuelve a exigir lo mismo (la vista previa no es un permiso).
// Uso: const answer = await ImpactPreview.confirm({ change, id, statusId, apply: 'Desactivar' });  → true (aplicar) · false (cancelar o cerró) · null (no se pudo calcular: la pantalla sigue con su aviso de siempre).
// Las reglas y su texto: changeImpact.js (CHANGE_RULES / EFFECTS) y main.chgM_* / main.chgRule_* en i18n.
// ---------------------------------------------------------------------------
(function () {
const ENDPOINT = '/api/business/implementation/impact-preview';
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
// «A, B, C» y, si hay más, «+N» (no depende del idioma)
const withMore = (params) => ({ ...params, names: params && params.names != null ? `${params.names}${params.more ? ` +${params.more}` : ''}` : '' });
const fillParams = (text, params) => {
    let out = String(text);
    Object.entries(params || {}).forEach(([name, value]) => { out = out.split(`{${name}}`).join(String(value)); });
    return out;
};
const uiLang = () => (document.documentElement.lang === 'es' ? 'es' : 'en');
// Si SGN escribió su propio texto para esta línea (SaaS › Reglas de cambio) sale ese, en el idioma de la pantalla; sin él, el de i18n de siempre.
const effectText = (effect) => {
    const own = effect.text && effect.text[uiLang()];
    return own ? fillParams(own, withMore(effect.params)) : t(`main.chgM_${effect.key}`, withMore(effect.params));
};
// Las notas de SGN son texto libre (sin piezas entre llaves): en inglés sale la nota en inglés y, si no la escribieron, la de español.
const noteText = (note) => (uiLang() === 'en' && note.text.en) || note.text.es;
const GROUPS = [
    { id: 'adjusts', icon: 'bx-cog', title: 'main.chgGrpAdjust', help: 'chgPrevAdjust' },
    { id: 'notifies', icon: 'bx-bell', title: 'main.chgGrpNotify', help: 'chgPrevNotify' },
    { id: 'blocks', icon: 'bx-lock-alt', title: 'main.chgGrpBlock', help: 'chgPrevBlock' },
];

function ensureModal() {
    let modal = document.getElementById('impact-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'impact-modal';
    modal.className = 'modal-overlay';
    modal.hidden = true;
    modal.innerHTML = `<div class="modal-panel imp-panel" role="dialog" aria-modal="true" aria-labelledby="impact-modal-title" data-help-key="chgPrev">
        <h3 id="impact-modal-title"></h3>
        <p class="imp-subject" id="impact-modal-subject"></p>
        <div class="imp-groups" id="impact-modal-groups"></div>
        <p class="imp-blocked-note" id="impact-modal-note" hidden></p>
        <div class="admin-form-actions imp-actions">
            <button type="button" class="btn btn-secondary" id="impact-modal-cancel"></button>
            <button type="button" class="btn" id="impact-modal-apply" data-help-key="chgPrevApply"></button>
        </div></div>`;
    document.body.appendChild(modal);
    return modal;
}

function groupHtml(group, items) {
    const rows = items.length
        ? `<ul>${items.map((e) => `<li>${esc(effectText(e))}${e.href ? ` <a class="imp-go" href="${esc(e.href)}" data-help-key="chgPrevGo">${esc(t('main.chgGo'))}</a>` : ''}</li>`).join('')}</ul>`
        : `<p class="imp-none">${esc(t('main.chgNone'))}</p>`;
    return `<section class="imp-group imp-${group.id}${items.length ? '' : ' imp-empty'}" data-help-key="${group.help}"><h4><i class="bx ${group.icon}" aria-hidden="true"></i>${esc(t(group.title))}</h4>${rows}</section>`;
}

// El cuarto grupo, «Recuerda»: las notas de SGN de esta regla, con su etiqueta para que nadie las confunda con lo que hace el sistema.
function notesGroupHtml(notes) {
    if (!notes.length) return '';
    return `<section class="imp-group imp-notes" data-help-key="chgPrevNotes"><h4><i class="bx bx-bookmark-alt" aria-hidden="true"></i>${esc(t('main.chgGrpRemember'))} <span class="imp-note-tag">${esc(t('main.chgNoteTag'))}</span></h4><ul>${notes.map((n) => `<li>${esc(noteText(n))}</li>`).join('')}</ul></section>`;
}

async function fetchPreview(body) {
    const res = await fetch(ENDPOINT, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return res.json().catch(() => null);
}

// opts: { change, id, statusId?, apply } — apply = el texto del botón que aplica el cambio («Desactivar», «Eliminar»…)
async function confirmChange(opts) {
    let data = null;
    try { data = await fetchPreview({ change: opts.change, id: opts.id, statusId: opts.statusId }); } catch { data = null; }
    if (!data || !Array.isArray(data.adjusts)) return null; // sin vista previa: la pantalla usa su aviso de siempre (el servidor igual exige lo mismo)
    if (data.noChange) return true;
    const notes = Array.isArray(data.notes) ? data.notes : [];
    if (data.canApply && !data.adjusts.length && !data.notifies.length && !(data.blocks || []).length && !notes.length) return true; // nada que enseñar
    return new Promise((resolve) => {
        const modal = ensureModal();
        const apply = modal.querySelector('#impact-modal-apply');
        const cancel = modal.querySelector('#impact-modal-cancel');
        modal.querySelector('#impact-modal-title').textContent = t('main.chgPrevTitle');
        modal.querySelector('#impact-modal-subject').textContent = t('main.chgPrevFor', { rule: t(`main.chgRule_${data.rule}`), subject: data.subject || '' });
        modal.querySelector('#impact-modal-groups').innerHTML = GROUPS.map((g) => groupHtml(g, data[g.id] || [])).join('') + notesGroupHtml(notes);
        const note = modal.querySelector('#impact-modal-note');
        note.textContent = t('main.chgBlockedNote');
        note.hidden = data.canApply;
        apply.hidden = !data.canApply;
        apply.textContent = opts.apply || t('admin.confirmAccept');
        cancel.textContent = data.canApply ? t('admin.cancel') : t('main.chgClose');
        cancel.dataset.helpKey = data.canApply ? 'dash_confirmCancel' : 'chgPrevClose';
        const done = (result) => {
            modal.hidden = true;
            apply.removeEventListener('click', onApply);
            cancel.removeEventListener('click', onCancel);
            modal.removeEventListener('click', onBackdrop);
            document.removeEventListener('keydown', onKey);
            resolve(result);
        };
        const onApply = () => done(true);
        const onCancel = () => done(false);
        const onBackdrop = (event) => { if (event.target === modal) done(false); };
        const onKey = (event) => { if (event.key === 'Escape') done(false); };
        apply.addEventListener('click', onApply);
        cancel.addEventListener('click', onCancel);
        modal.addEventListener('click', onBackdrop);
        document.addEventListener('keydown', onKey);
        modal.hidden = false;
        cancel.focus();
    });
}

window.ImpactPreview = { confirm: confirmChange, effectText };
})();
