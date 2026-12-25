// ---------------------------------------------------------------------------
// Análisis ESPECÍFICOS › «Compartir» (Daniel, 2026-12-07, pieza 4 de las áreas): la ventana donde quien creó el análisis (o un administrador) elige con quién se comparte.
//   · «Solo quien yo elija»: lo ven únicamente las personas y los puestos elegidos, además de quien lo creó y los administradores (siempre que tengan el área en su árbol). Así NACEN los análisis nuevos (privados, lista vacía; pieza b, 2026-12-11).
//   · «Quien tenga el área en su árbol»: se elige a propósito (abre el análisis a toda persona con el área); así siguen los que ya existían abiertos, hasta que la administración los pase a privados desde la Matriz de accesos.
// El servidor es quien manda: lo que una persona no puede ver no existe para ella (404). Esta ventana solo lee y guarda la lista (GET/PUT /api/business/manual-analyses/:id/share).
// Se usa desde la lista «Todos los análisis» (CmAnalisisLista.js) y desde la cabecera de cada análisis (CmAnalisis.js, por medio de window.AnalysisPage).
// El selector de personas y puestos (buscador, elegidos y las dos listas) también lo usa la ventana «Cambiar de área» (AnCambiarArea.js, pieza 5): por eso vive aparte, en mountPicker.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const ERRORS = ['AN_SHARE_FORBIDDEN', 'AN_NOT_SPECIFIC', 'AN_SHARE_MODE', 'AN_SHARE_TARGET', 'AN_SHARE_LIMIT'];
const SHOW_MAX = 150; // filas que se dibujan por lista; el resto se encuentra con el buscador
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' });

// «Quién lo ve» de un análisis Específico, para la lista y la cabecera.
function seesText(a) {
    if (!a || a.area !== 'especifico') return '';
    if (a.shareMode !== 'personas') return t('main.anSees_especifico');
    const s = a.share || {};
    const u = Number(s.users) || 0;
    const p = Number(s.positions) || 0;
    if (!u && !p) return t('main.anSees_soloCreador');
    return [u ? t(u === 1 ? 'main.anSees_u1' : 'main.anSees_uN', { n: u }) : '', p ? t(p === 1 ? 'main.anSees_p1' : 'main.anSees_pN', { n: p }) : ''].filter(Boolean).join(' · ');
}

// open({ analysis, modal, onSaved }): analysis = { id, name, area, canShare, … }; modal(html, onReady) = el de la pantalla donde se abre; onSaved(analysis) recibe el análisis ya guardado.
function open({ analysis, modal, onSaved }) {
    if (!analysis || typeof modal !== 'function') return;
    const outside = !!analysis.canShareOut && !!window.AnCompartirFuera; // «Alguien de fuera» (2026-12-24, AnCompartirFuera.js): solo la administración del negocio y si SGN lo abrió
    if (analysis.area !== 'especifico' || !analysis.canShare) { if (outside) window.AnCompartirFuera.open({ analysis, modal }); return; }
    const title = `<h3>${esc(t('main.anShareTitle', { name: analysis.name }))}</h3>`;
    modal(`<div class="an-share" data-an-sh-root>${title}<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div>`, (overlay, close) => {
        const root = overlay.querySelector('[data-an-sh-root]');
        (async () => {
            let data;
            try {
                const res = await fetch(`${API}/${analysis.id}/share`, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('load failed');
                data = await res.json();
            } catch (err) {
                root.innerHTML = `${title}<p class="admin-error" role="alert">${esc(t('main.anShareLoadError'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
                root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
                return;
            }
            build(root, close, analysis, data, onSaved);
            if (outside) window.AnCompartirFuera.addTabs(root, analysis, close);
        })();
    });
}

// El selector de personas y puestos: el buscador, los elegidos (con su ✕) y las dos listas. Se dibuja dentro de `host` (con pickerHtml) y trabaja sobre `sel` = { users: Set, positions: Set }.
// texts (opcional) = { locked, lockedHint, note }: las llaves de i18n del texto del candado, su explicación y la nota de abajo; sin ellas, las de los análisis.
// data = { users, positions, creatorId, limits }; onChange (opcional) avisa cada vez que cambia lo elegido. Devuelve { paint, focus }.
function pickerHtml(dropped, help) {
    const h = Object.assign({ search: 'analisis_shareSearch', list: 'analisis_shareList' }, help || {}); // las llaves del Modo ayuda (Registros trae las suyas)
    return `<input type="search" class="an-share-q" data-an-sh-q placeholder="${esc(t('main.anShareSearch'))}" aria-label="${esc(t('main.anShareSearch'))}" autocomplete="off" data-help-key="${h.search}">
            <div class="an-share-chosen" data-an-sh-chosen aria-live="polite"></div>
            <div class="an-share-lists" data-an-sh-lists data-help-key="${h.list}"></div>
            <p class="admin-hint an-share-note" data-an-sh-note></p>
            ${dropped ? `<p class="admin-hint an-share-note">${esc(t('main.anShareGone'))}</p>` : ''}`;
}
function mountPicker(host, data, sel, onChange, texts) {
    const words = Object.assign({ locked: 'main.anShareLocked', lockedHint: 'main.anShareLockedHint', note: 'main.anShareSeesAll' }, texts || {}); // «Registros» (RegCompartir.js) trae sus propias frases: no habla de análisis ni del área Específicos
    const users = (data.users || []).slice().sort(byName);
    const positions = (data.positions || []).slice().sort(byName);
    const creatorId = Number(data.creatorId) || 0;
    const limits = data.limits || { users: 200, positions: 100 };
    const $ = (selector) => host.querySelector(selector);
    const input = $('[data-an-sh-q]');
    const chosenEl = $('[data-an-sh-chosen]');
    const listsEl = $('[data-an-sh-lists]');
    const noteEl = $('[data-an-sh-note]');

    const chip = (kind, id, name) => `<span class="an-chip an-share-chip"><i class="bx ${kind === 'position' ? 'bx-id-card' : 'bx-user'}" aria-hidden="true"></i><span>${esc(name)}</span><button type="button" class="an-share-x" data-an-sh-rm="${kind}:${id}" aria-label="${esc(t('main.anShareRemove', { name }))}" title="${esc(t('main.anShareRemove', { name }))}"><i class="bx bx-x" aria-hidden="true"></i></button></span>`;
    const pill = (text, cls) => `<span class="reg-pill reg-pill-${cls || 'off'}">${esc(text)}</span>`;
    const row = (kind, id, name, sub, checked, disabled, badges) => `<label class="an-share-row${disabled ? ' is-off' : ''}"><input type="checkbox" data-an-sh-${kind}="${id}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}><span class="an-share-info"><span class="an-share-name">${esc(name)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}${badges ? `<span class="an-share-badges">${badges}</span>` : ''}</span></label>`;
    const more = (shown, total) => (total > shown ? `<p class="admin-hint an-share-more">${esc(t('main.anShareMore', { n: total - shown }))}</p>` : '');

    function paint() {
        const q = fold(input.value.trim());
        const match = (...parts) => !q || parts.some((p) => fold(p).includes(q));
        // los elegidos, arriba, cada uno con su ✕
        const chips = [
            ...positions.filter((p) => sel.positions.has(p.id)).map((p) => chip('position', p.id, p.name)),
            ...users.filter((u) => sel.users.has(u.id)).map((u) => chip('user', u.id, u.name)),
        ];
        chosenEl.innerHTML = chips.length
            ? `<span class="an-share-chosen-h">${esc(t('main.anShareChosen'))} (${chips.length})</span>${chips.join('')}`
            : `<span class="an-share-none">${esc(t('main.anShareNobody'))}</span>`;
        // puestos
        const posRows = positions.filter((p) => (p.active || sel.positions.has(p.id)) && match(p.name));
        const posFull = sel.positions.size >= limits.positions;
        const posHtml = posRows.slice(0, SHOW_MAX).map((p) => {
            const checked = sel.positions.has(p.id);
            const n = Number(p.people) || 0;
            return row('position', p.id, p.name, t(n === 1 ? 'main.anSharePosPeople1' : 'main.anSharePosPeopleN', { n }), checked, !checked && posFull, p.active ? '' : pill(t('main.anShareInactive')));
        }).join('');
        // personas
        const userRows = users.filter((u) => (u.active || sel.users.has(u.id)) && match(u.name, u.positionName || ''));
        const userFull = sel.users.size >= limits.users;
        const userHtml = userRows.slice(0, SHOW_MAX).map((u) => {
            const checked = sel.users.has(u.id);
            if (u.id === creatorId) return row('user', u.id, u.name, u.positionName || '', true, true, pill(t('main.anShareCreator'), 'ok'));
            const locked = !!u.locked && !checked;
            const badges = `${u.active ? '' : pill(t('main.anShareInactive'))}${u.waiting ? pill(t('main.anShareWaiting')) : ''}${u.locked ? `<span class="an-share-lock" title="${esc(t(words.lockedHint))}"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t(words.locked))}</span>` : ''}`;
            return row('user', u.id, u.name, u.positionName || '', checked, locked || (!checked && userFull), badges);
        }).join('');
        const none = `<p class="admin-hint an-share-empty">${esc(t('main.anShareNoMatch'))}</p>`;
        listsEl.innerHTML = `<section class="an-share-col" aria-labelledby="an-sh-h-pos"><h4 id="an-sh-h-pos">${esc(t('main.anSharePositions'))}</h4><div class="an-share-scroll">${posHtml || none}${more(Math.min(posRows.length, SHOW_MAX), posRows.length)}</div></section>
            <section class="an-share-col" aria-labelledby="an-sh-h-usr"><h4 id="an-sh-h-usr">${esc(t('main.anSharePeople'))}</h4><div class="an-share-scroll">${userHtml || none}${more(Math.min(userRows.length, SHOW_MAX), userRows.length)}</div></section>`;
        const full = posFull || userFull;
        noteEl.textContent = full ? t('main.anErr_AN_SHARE_LIMIT', { users: limits.users, positions: limits.positions }) : t(words.note);
    }
    input.addEventListener('input', paint);
    listsEl.addEventListener('change', (event) => {
        const box = event.target.closest('input[type="checkbox"]');
        if (!box) return;
        const kind = box.hasAttribute('data-an-sh-position') ? 'position' : 'user';
        const id = Number(box.getAttribute(`data-an-sh-${kind}`));
        const set = kind === 'position' ? sel.positions : sel.users;
        if (box.checked) set.add(id); else set.delete(id);
        paint();
        const again = listsEl.querySelector(`[data-an-sh-${kind}="${id}"]`);
        if (again) again.focus();
        if (typeof onChange === 'function') onChange();
    });
    chosenEl.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-an-sh-rm]');
        if (!btn) return;
        const [kind, id] = btn.getAttribute('data-an-sh-rm').split(':');
        (kind === 'position' ? sel.positions : sel.users).delete(Number(id));
        paint();
        input.focus();
        if (typeof onChange === 'function') onChange();
    });
    return { paint, focus: () => input.focus() };
}

function build(root, close, analysis, data, onSaved) {
    const users = (data.users || []).slice().sort(byName);
    const positions = (data.positions || []).slice().sort(byName);
    const userById = new Map(users.map((u) => [u.id, u]));
    const posById = new Map(positions.map((p) => [p.id, p]));
    const creatorId = Number(data.creatorId) || 0;
    const limits = data.limits || { users: 200, positions: 100 };
    const picked = (data.selected && data.selected.users) || [];
    const pickedPos = (data.selected && data.selected.positions) || [];
    // lo elegido que ya no se puede elegir (p. ej. alguien que hoy es administrador) se quita de la lista; el creador no necesita estar: siempre lo ve
    const sel = { users: new Set(picked.filter((id) => userById.has(id) && id !== creatorId)), positions: new Set(pickedPos.filter((id) => posById.has(id))) };
    const dropped = sel.users.size + sel.positions.size < picked.length + pickedPos.length;
    const initial = data.mode === 'personas' ? 'personas' : 'area';
    let mode = initial;

    const modeOpt = (value, label, hint) => `<label class="an-share-mode"><input type="radio" name="an-sh-mode" value="${value}"${mode === value ? ' checked' : ''}><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    root.innerHTML = `<h3>${esc(t('main.anShareTitle', { name: analysis.name }))}</h3>
        <div class="an-share-modes" role="radiogroup" aria-label="${esc(t('main.anCompartir'))}" data-help-key="analisis_shareMode">
            ${modeOpt('personas', 'main.anShareModePeople', 'main.anShareModePeopleHint')}
            ${modeOpt('area', 'main.anShareModeArea', 'main.anShareModeAreaHint')}
        </div>
        <p class="an-share-widen" data-an-sh-widen role="status" hidden>${esc(t('main.anShareWiden'))}</p>
        <div class="an-share-body" data-an-sh-body hidden>${pickerHtml(dropped)}</div>
        <p class="admin-error" data-an-sh-error role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-sh-save data-help-key="analisis_shareSave">${esc(t('main.anShareSave'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
    const $ = (selector) => root.querySelector(selector);
    root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
    const bodyEl = $('[data-an-sh-body]');
    const widenEl = $('[data-an-sh-widen]');
    const errEl = $('[data-an-sh-error]');
    const saveBtn = $('[data-an-sh-save]');
    const picker = mountPicker(bodyEl, { users, positions, creatorId, limits }, sel);

    function sync() {
        bodyEl.hidden = mode !== 'personas';
        widenEl.hidden = !(initial === 'personas' && mode === 'area'); // abrirlo a toda persona con el área se avisa siempre (un análisis nuevo nace privado, con la lista vacía)
        if (mode === 'personas') picker.paint();
    }
    root.querySelectorAll('input[name="an-sh-mode"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { mode = r.value; sync(); if (mode === 'personas') picker.focus(); } }));
    saveBtn.addEventListener('click', async () => {
        if (saveBtn.disabled) return;
        saveBtn.disabled = true; errEl.hidden = true;
        try {
            const res = await fetch(`${API}/${analysis.id}/share`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, users: mode === 'personas' ? [...sel.users] : [], positions: mode === 'personas' ? [...sel.positions] : [] }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
            close();
            if (typeof onSaved === 'function') onSaved(out.analysis);
            Dashboard.showToast(t('main.anShareSaved'), 'success');
        } catch (err) {
            saveBtn.disabled = false;
            const code = err && err.body && err.body.code;
            errEl.textContent = ERRORS.includes(code) ? t(`main.anErr_${code}`, { users: limits.users, positions: limits.positions }) : t('admin.saveError');
            errEl.hidden = false;
        }
    });
    sync();
    const first = root.querySelector('input[name="an-sh-mode"]:checked'); // el teclado empieza dentro de la ventana
    if (first) first.focus();
}

// En la página de un análisis: el botón «Compartir» de la cabecera (data-an-share) abre la ventana con lo que expone CmAnalisis.js.
document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-an-share]')) return;
    const P = window.AnalysisPage;
    if (!P || !P.st || !P.st.analysis) return;
    open({
        analysis: P.st.analysis,
        modal: P.modal,
        onSaved: (saved) => {
            if (!saved) return;
            // solo cambia lo de compartir: el resto del análisis que la pantalla ya tiene (diseño, columnas…) no se toca
            P.st.analysis.shareMode = saved.shareMode;
            P.st.analysis.share = saved.share;
            P.st.analysis.canShare = saved.canShare;
            P.renderHead();
        },
    });
});
window.AnCompartir = { open, seesText, pickerHtml, mountPicker };
})();
