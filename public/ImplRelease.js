// ---------------------------------------------------------------------------
// Revisión del Modelo para LIBERAR la compañía (Modelo vivo, pieza 2; Daniel, 2026-12-03). Es la lista que decide si ya se puede finalizar la implementación: todos los niveles completos, los pendientes CRÍTICOS en cero y los MENORES resueltos
// o aceptados con una nota («Pendiente aceptado», con quién y cuándo). La comparten tres pantallas: Modelo de la compañía (OpTIImplModelo.js), Cronograma del cliente (OpTIImplCronograma.js) y Implementaciones de SaaS (Admin-Implementaciones.js).
// El servidor decide todo (GET …/model o el detalle de la implementación mandan `review` = { release, pending, canAccept }); aquí solo se dibuja y se llaman las rutas que cada pantalla indique (configure). Módulo global: ImplRelease.
// Se carga después de Dashboard.js (usa Dashboard.t).
// ---------------------------------------------------------------------------
(function () {
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = (at) => { const d = new Date(`${String(at).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
const chip = (tone, text) => `<span class="exp-chip exp-chip-${tone}">${esc(text)}</span>`;

let config = { accept: null, withdraw: null, after: null, explain: null };
// accept(rule, note) y withdraw(rule): llaman a la ruta de cada pantalla (lanzan un Error con .body.code si algo falla); after(): vuelve a leer y dibujar; explain(err): el texto del error en esa pantalla.
function configure(next) { config = { ...config, ...next }; }

// Los botones de un pendiente: «Aceptar con nota» (menor sin aceptar) o «Deshacer» (menor ya aceptado). Los críticos no se aceptan, se resuelven.
function actions(g, canAccept) {
    if (g.severity !== 'minor' || !canAccept) return '';
    return g.accepted
        ? `<button type="button" class="btn btn-secondary sc-mini" data-rel-withdraw="${esc(g.rule)}" data-help-key="relWithdraw">${esc(t('main.relWithdraw'))}</button>`
        : `<button type="button" class="btn btn-secondary sc-mini" data-rel-accept="${esc(g.rule)}" data-help-key="relAccept">${esc(t('main.relAccept'))}</button>`;
}
function groupRow(g, review, opts) {
    const accepted = g.severity === 'minor' && g.accepted;
    const state = g.severity === 'critical' ? chip('rejected', t('main.imodSev_critical')) : (accepted ? chip('approved', t('main.relAccepted')) : chip('pending', t('main.imodSev_minor')));
    const names = g.items.map((i) => `<span class="rel-name">${esc(i.name)}</span>`).join('');
    const more = g.count > g.items.length ? `<span class="impl-sub">${esc(t('main.imodMoreN', { n: g.count - g.items.length }))}</span>` : '';
    const note = accepted ? `<span class="impl-sub rel-accepted-note">${esc(t('main.relAcceptedBy', { by: g.accepted.by || '—', date: day(g.accepted.at), note: g.accepted.note }))}</span>` : '';
    const actionsHtml = actions(g, review.canAccept);
    const open = opts.links && g.href ? `<a class="btn imod-open" href="${esc(g.href)}">${esc(t('main.imodOpen'))}</a>` : '';
    return `<li class="imod-pend"><div class="imod-pend-main">${state}<b>${esc(t(`main.imodRule_${g.rule}`))}: ${g.count}</b>
        <span class="impl-sub">${esc(t(`main.imodRuleHint_${g.rule}`))}</span><span class="imod-pend-items">${names}${more}</span>${note}</div>${actionsHtml || open ? `<div class="rel-actions">${actionsHtml}${open}</div>` : ''}</li>`;
}
// El cuadro de la revisión. opts.links = cada pendiente trae su «Abrir pantalla» (en SaaS no: esas pantallas son de la compañía); opts.modelHref = enlace «Abrir el Modelo» (en el Modelo mismo no hace falta).
function card(review, opts) {
    if (!review || !review.release) return '';
    const o = opts || {};
    const r = review.release;
    const crit = review.pending.filter((g) => g.severity === 'critical');
    const minor = review.pending.filter((g) => g.severity === 'minor');
    const lines = [
        { ok: r.levelsDone, text: t('main.relLevels'), detail: r.levelsDone ? '' : t('main.relLevelsPending') },
        { ok: r.criticals === 0, text: t('main.relCriticals'), detail: r.criticals === 0 ? '' : t('main.relCriticalsN', { n: r.criticals }) },
        { ok: r.minorsOpen === 0, text: t('main.relMinors'), detail: r.minorsOpen === 0 ? (r.minorsAccepted ? t('main.relMinorsAcceptedN', { n: r.minorsAccepted }) : '') : t('main.relMinorsN', { open: r.minorsOpen, accepted: r.minorsAccepted }) },
    ].map((l) => `<li class="rel-check rel-check-${l.ok ? 'ok' : 'bad'}">${chip(l.ok ? 'approved' : 'rejected', t(l.ok ? 'main.relMet' : 'main.relNotMet'))}<span>${esc(l.text)}</span>${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</li>`).join('');
    const groups = o.groups === false ? '' : [...crit, ...minor].map((g) => groupRow(g, review, o)).join('');
    const link = o.modelHref && !r.ready ? `<a class="btn btn-secondary rel-model-link" href="${esc(o.modelHref)}">${esc(t('main.relOpenModel'))}</a>` : '';
    return `<div class="impl-card rel-card" data-help-key="relCard"><div class="impl-finish-head"><h4>${esc(t('main.relTitle'))}</h4>${r.ready ? chip('approved', t('main.relReady')) : chip('cancelled', t('main.relNotReady'))}</div>
        <ul class="rel-checks">${lines}</ul>${groups ? `<ul class="imod-pends">${groups}</ul>` : ''}<p class="impl-sub">${esc(t('main.relNote'))}</p>${link}</div>`;
}

// «Aceptar con nota»: la nota es obligatoria; queda con tu nombre y la fecha.
function openAccept(rule, count) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true"><h3>${esc(t('main.relAcceptTitle'))}</h3>
        <p class="impl-sub">${esc(t(`main.imodRule_${rule}`))}: ${esc(count)}. ${esc(t('main.relAcceptIntro'))}</p>
        <div class="admin-field"><label for="rel-accept-note">${esc(t('main.relAcceptNote'))}</label><textarea id="rel-accept-note" rows="3" maxlength="300" data-help-key="relAcceptNote"></textarea></div>
        <p class="admin-error" id="rel-accept-error" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" id="rel-accept-ok" data-help-key="relAcceptSave">${esc(t('main.relAcceptSave'))}</button><button type="button" class="btn btn-secondary" id="rel-accept-x">${esc(t('main.implFinishCancel'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    overlay.querySelector('#rel-accept-x').addEventListener('click', close);
    const field = overlay.querySelector('#rel-accept-note');
    field.focus();
    overlay.querySelector('#rel-accept-ok').addEventListener('click', async () => {
        const note = field.value.trim();
        const errorEl = overlay.querySelector('#rel-accept-error');
        if (!note) { errorEl.textContent = t('main.implFinishErr_ACCEPT_NOTE'); errorEl.hidden = false; return; }
        overlay.querySelector('#rel-accept-ok').disabled = true;
        try {
            await config.accept(rule, note);
            close();
            Dashboard.showToast(t('main.relAcceptDone'), 'success');
            if (config.after) await config.after();
        } catch (err) {
            errorEl.textContent = config.explain ? config.explain(err) : t('main.implFinishErr_default');
            errorEl.hidden = false;
            overlay.querySelector('#rel-accept-ok').disabled = false;
            if (err.body && ['NOTHING_PENDING', 'CLOSED'].includes(err.body.code) && config.after) config.after();
        }
    });
}
// Los botones «Aceptar con nota» y «Deshacer» de lo que dibujó card() dentro de `root`.
function bind(root) {
    root.addEventListener('click', async (event) => {
        const accept = event.target.closest('[data-rel-accept]');
        if (accept) {
            const rule = accept.dataset.relAccept;
            const li = accept.closest('.imod-pend');
            const label = li ? li.querySelector('.imod-pend-main b') : null;
            const count = label ? (label.textContent.split(':').pop() || '').trim() : '';
            openAccept(rule, count);
            return;
        }
        const withdraw = event.target.closest('[data-rel-withdraw]');
        if (withdraw) {
            withdraw.disabled = true;
            try {
                await config.withdraw(withdraw.dataset.relWithdraw);
                Dashboard.showToast(t('main.relWithdrawDone'), 'success');
                if (config.after) await config.after();
            } catch (err) {
                Dashboard.showToast(config.explain ? config.explain(err) : t('main.implFinishErr_default'), 'error');
                withdraw.disabled = false;
                if (err.body && ['NOTHING_PENDING', 'CLOSED'].includes(err.body.code) && config.after) config.after();
            }
        }
    });
}
// Lo que pasó con las personas «en espera» al liberar la compañía (pieza 2c): { sent, noEmail, failed, skipped } o null si nadie esperaba.
function peopleNote(people) {
    if (!people || !(people.sent + people.noEmail + people.failed + people.skipped)) return '';
    return t('main.relPeopleDone', { sent: people.sent, noEmail: people.noEmail, failed: people.failed });
}
window.ImplRelease = { configure, card, bind, actions, peopleNote };
})();
