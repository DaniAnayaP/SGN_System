// ---------------------------------------------------------------------------
// «Reglas de cambio» (Servicio a Cliente, lado SaaS; Modelo vivo, decisión 2 V1; Daniel, 2026-12-10): SGN edita desde aquí lo que dicen la tabla «Qué pasa cuando cambias una pieza» del Modelo y la «Vista previa: esto va a pasar» de cada cambio.
//   · el TEXTO de cada línea, en español y en inglés (las piezas entre llaves, como {n}, las llena el sistema: se pueden mover, no borrar);
//   · OCULTAR una línea que solo informa («Se ajusta solo» y «Te avisa…»); un «No te deja hasta que…» nunca se oculta (lo exige el sistema);
//   · «Notas de SGN»: recordatorios propios que salen en un grupo «Recuerda» con esa etiqueta;
//   · tres vistas: Editar la regla · Así lo ve la compañía (con lo que llevas en pantalla) · Historial de cambios.
// Una sola versión para todas las compañías (ellas solo ven el resultado). Los datos salen de GET /api/admin/change-rules y se guardan con PUT (solo lo que cambió, regla por regla); el historial sale de
// /api/admin/saas-table-changes/reglas-cambio. Ver changeRulesAdmin.js: ahí está la validación de verdad; la de aquí solo avisa antes. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (document.documentElement.lang === 'es' ? 'es' : 'en');
const fmtTime = (stamp) => new Date(`${String(stamp).replace(' ', 'T')}Z`).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// Datos de ejemplo para la vista «Así lo ve la compañía» (los reales los pone el sistema con cada caso).
const SAMPLE = { n: 2, names: 'M007 · Mesa 7, R003 · Refrigerador 3', to: 'CC-002', site: 'S-01', code: 'CC-014', used: 6, limit: 6, after: 5, where: 'Zona A', plans: 1, items: 3, activities: 2 };
const fill = (text) => String(text).replace(/\{(\w+)\}/g, (m, name) => (name === 'status' ? t('admin.chgRulesSampleStatus') : (name in SAMPLE ? SAMPLE[name] : m)));
const GROUPS = [
    { id: 'blocks', cls: 'g-blk', title: 'main.chgGrpBlock', help: 'crl_groupBlocks' },
    { id: 'adjusts', cls: 'g-adj', title: 'main.chgGrpAdjust', help: 'crl_groupAdjusts' },
    { id: 'notifies', cls: 'g-not', title: 'main.chgGrpNotify', help: 'crl_groupNotifies' },
];
const PREVIEW_ORDER = ['adjusts', 'notifies', 'blocks']; // el mismo orden que la vista previa de la compañía
const state = { data: null, draft: {}, selected: '', tab: 'edit', history: null, historyError: false, msg: '', err: null, saving: false, noAccess: false };

const ruleOf = (key) => state.data.rules.find((r) => r.key === key);
const allLines = (rule) => rule.groups.flatMap((g) => g.lines.map((l) => ({ ...l, group: g.id })));
const maxText = () => state.data.limits.maxText;
const canEdit = () => !!(state.data && state.data.canEdit);

// ---- borradores: lo que SGN lleva escrito en pantalla, regla por regla ------------------------------------------------------------------------------
function freshDraft(rule) {
    const lines = {};
    allLines(rule).forEach((l) => { lines[l.key] = { es: l.text.es, en: l.text.en, hidden: !!l.hidden }; });
    return { lines, notes: rule.notes.map((n) => ({ id: n.id, es: n.es, en: n.en, hidden: !!n.hidden })), removed: [] };
}
function resetDrafts() {
    state.draft = {};
    state.data.rules.forEach((r) => { state.draft[r.key] = freshDraft(r); });
}
// Lo que cambió una regla respecto a lo guardado: el cuerpo exacto del PUT.
function changesOf(rule) {
    const d = state.draft[rule.key];
    const lines = [];
    allLines(rule).forEach((l) => {
        const x = d.lines[l.key];
        if (x.es !== l.text.es || x.en !== l.text.en || (l.canHide && x.hidden !== !!l.hidden)) lines.push({ effect: l.key, es: x.es, en: x.en, ...(l.canHide ? { hidden: x.hidden } : {}) });
    });
    const notes = [];
    d.notes.forEach((n) => {
        const old = n.id ? rule.notes.find((o) => o.id === n.id) : null;
        if (!old || old.es !== n.es || old.en !== n.en || !!old.hidden !== !!n.hidden) notes.push({ id: n.id, es: n.es, en: n.en, hidden: !!n.hidden });
    });
    return { rule: rule.key, lines, notes, removeNotes: d.removed.slice() };
}
const isDirtyRule = (rule) => { const c = changesOf(rule); return c.lines.length + c.notes.length + c.removeNotes.length > 0; };
const isDirty = () => !!state.data && state.data.rules.some(isDirtyRule);

// ---- avisos antes de guardar (el servidor vuelve a validar todo) ------------------------------------------------------------------------------------
const tokens = (s) => [...new Set(String(s).match(/\{\w+\}/g) || [])];
function lineProblem(line, text) {
    const s = String(text).replace(/\s+/g, ' ').trim();
    if (!s) return null; // vacío = el texto de siempre
    if (s.length > maxText()) return { code: 'TEXT_TOO_LONG', detail: String(maxText()) };
    const got = tokens(s);
    const missing = line.placeholders.filter((k) => !got.includes(k));
    if (missing.length) return { code: 'PLACEHOLDER_MISSING', detail: missing.join(' ') };
    const unknown = got.filter((k) => !line.placeholders.includes(k));
    if (unknown.length) return { code: 'PLACEHOLDER_UNKNOWN', detail: unknown.join(' ') };
    if (/[{}]/.test(s.replace(/\{\w+\}/g, ''))) return { code: 'BRACES' };
    return null;
}
function noteProblem(note, which) {
    const s = String(note[which]).replace(/\s+/g, ' ').trim();
    if (which === 'es' && !s) return { code: 'NOTE_EMPTY' };
    if (s.length > maxText()) return { code: 'TEXT_TOO_LONG', detail: String(maxText()) };
    return null;
}
const problemText = (p) => (p ? t(`admin.chgRulesErr_${p.code}`, { detail: p.detail || '' }) : '');
function firstProblem() {
    for (const rule of state.data.rules) {
        const d = state.draft[rule.key];
        for (const line of allLines(rule)) {
            for (const l of ['es', 'en']) { const p = lineProblem(line, d.lines[line.key][l]); if (p) return { rule: rule.key, problem: p }; }
        }
        for (const note of d.notes) {
            for (const l of ['es', 'en']) { const p = noteProblem(note, l); if (p) return { rule: rule.key, problem: p }; }
        }
    }
    return null;
}

// ---- piezas de la pantalla --------------------------------------------------------------------------------------------------------------------------
function pillHtml(on) {
    return `<span class="crl-pill ${on ? 'on' : 'off'}">${esc(t(on ? 'admin.chgRulesShownPill' : 'admin.chgRulesHiddenPill'))}</span>`;
}
function langField(kind, id, value, label, disabled) {
    return `<label class="crl-lang"><span class="crl-lang-tag">${esc(label)}</span><textarea class="crl-text" rows="2" maxlength="${maxText()}" data-crl-${kind}="${esc(id)}" data-help-key="${kind.endsWith('en') ? 'crl_fieldEn' : 'crl_fieldEs'}" ${disabled ? 'disabled' : ''}>${esc(value)}</textarea></label>`;
}
const restoreHtml = (key) => `<button type="button" class="crl-link" data-crl-restore="${esc(key)}" data-help-key="crl_restore">${esc(t('admin.chgRulesRestore'))}</button>`;
// «Restaurar texto» aparece (o se va) mientras se escribe, sin volver a dibujar la pantalla.
function syncRestore(key) {
    const rule = ruleOf(state.selected);
    const line = allLines(rule).find((l) => l.key === key);
    const x = state.draft[rule.key].lines[key];
    const ctl = document.querySelector(`[data-crl-line="${CSS.escape(key)}"] .crl-ctl`);
    if (!line || !ctl || !canEdit()) return;
    const has = ctl.querySelector('[data-crl-restore]');
    const need = x.es !== line.original.es || x.en !== line.original.en;
    if (need && !has) ctl.insertAdjacentHTML('beforeend', restoreHtml(key));
    else if (!need && has) has.remove();
}
function lineHtml(rule, line) {
    const x = state.draft[rule.key].lines[line.key];
    const edit = canEdit();
    const hidden = line.canHide && x.hidden;
    const changedText = x.es !== line.original.es || x.en !== line.original.en;
    const keep = line.placeholders.length ? `<p class="crl-keep" data-help-key="crl_keep">${esc(t('admin.chgRulesKeep'))} ${line.placeholders.map((p) => `<code>${esc(p)}</code>`).join(' ')}</p>` : '';
    const ctl = line.canHide
        ? `${pillHtml(!hidden)}${edit ? `<button type="button" class="btn btn-secondary crl-mini" data-crl-hide="${esc(line.key)}" data-help-key="crl_hide">${esc(t(hidden ? 'admin.chgRulesShowAgain' : 'admin.chgRulesHide'))}</button>` : ''}`
        : `<span class="crl-lock" data-help-key="crl_locked"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('admin.chgRulesAlwaysShown'))}</span>`;
    const restore = edit && changedText ? restoreHtml(line.key) : '';
    return `<div class="crl-ln${hidden ? ' hid' : ''}" data-crl-line="${esc(line.key)}">
        <div class="crl-fields">${langField('es', line.key, x.es, t('admin.chgRulesLangEs'), !edit)}${langField('en', line.key, x.en, t('admin.chgRulesLangEn'), !edit)}${keep}
            <p class="crl-warn" data-crl-warn="${esc(line.key)}" role="alert" hidden></p>${hidden ? `<p class="crl-sub">${esc(t('admin.chgRulesHiddenNote'))}</p>` : ''}</div>
        <div class="crl-ctl">${ctl}${restore}</div></div>`;
}
function groupHtml(rule, group) {
    const g = rule.groups.find((x) => x.id === group.id);
    if (!g || !g.lines.length) return '';
    const sub = group.id === 'blocks' ? t('admin.chgRulesSubBlocks') : t('admin.chgRulesSubInform');
    const pill = group.id === 'blocks' ? `<span class="crl-pill sys">${esc(t('admin.chgRulesSystemPill'))}</span>` : '';
    return `<section class="crl-grp ${group.cls}" data-help-key="${group.help}"><h4>${esc(t(group.title))} ${pill}<small>${esc(sub)}</small></h4>${g.lines.map((l) => lineHtml(rule, l)).join('')}</section>`;
}
function noteHtml(note, index) {
    const edit = canEdit();
    return `<div class="crl-ln${note.hidden ? ' hid' : ''}" data-crl-note="${index}">
        <div class="crl-fields">${langField('note-es', index, note.es, t('admin.chgRulesLangEs'), !edit)}${langField('note-en', index, note.en, t('admin.chgRulesLangEn'), !edit)}
            <p class="crl-warn" data-crl-note-warn="${index}" role="alert" hidden></p></div>
        <div class="crl-ctl">${pillHtml(!note.hidden)}${edit ? `<button type="button" class="btn btn-secondary crl-mini" data-crl-note-hide="${index}" data-help-key="crl_hide">${esc(t(note.hidden ? 'admin.chgRulesShowAgain' : 'admin.chgRulesHide'))}</button>
            <button type="button" class="crl-link" data-crl-note-remove="${index}" data-help-key="crl_noteRemove">${esc(t('admin.chgRulesNoteRemove'))}</button>` : ''}</div></div>`;
}
function notesHtml(rule) {
    const d = state.draft[rule.key];
    const full = d.notes.length >= state.data.limits.maxNotes;
    return `<section class="crl-grp g-rem" data-help-key="crl_groupNotes"><h4>${esc(t('main.chgGrpRemember'))} <span class="crl-pill note">${esc(t('main.chgNoteTag'))}</span><small>${esc(t('admin.chgRulesNotesSub'))}</small></h4>
        ${d.notes.map(noteHtml).join('')}
        ${canEdit() ? `<div><button type="button" class="btn btn-secondary crl-mini" data-crl-note-add="1" data-help-key="crl_noteAdd" ${full ? 'disabled' : ''}>${esc(t('admin.chgRulesNoteAdd'))}</button></div>` : ''}</section>`;
}
function countsOf(rule) {
    const n = (id) => rule.groups.find((g) => g.id === id).lines.length;
    return { blocks: n('blocks'), adjusts: n('adjusts'), notifies: n('notifies') };
}
function listHtml() {
    return `<div class="crl-list" data-help-key="crl_list">${state.data.rules.map((r) => `<button type="button" class="crl-li${r.key === state.selected ? ' sel' : ''}" data-crl-rule="${esc(r.key)}" aria-pressed="${r.key === state.selected}">
        <span>${esc(r.title[lang()])}${isDirtyRule(r) ? ' <span class="crl-dot" title="' + esc(t('admin.chgRulesUnsaved')) + '">•</span>' : ''}</span><small>${esc(t('admin.chgRulesCounts', countsOf(r)))}</small></button>`).join('')}</div>`;
}
function editHtml() {
    const rule = ruleOf(state.selected);
    return `<div class="crl-split">${listHtml()}<div class="crl-edit"><p class="crl-tip">${esc(t('admin.chgRulesTip'))}</p>${GROUPS.map((g) => groupHtml(rule, g)).join('')}${notesHtml(rule)}</div></div>`;
}

// «Así lo ve la compañía»: la ventana de la vista previa con lo que SGN lleva en pantalla (sin guardar) y datos de ejemplo.
function previewHtml() {
    const rule = ruleOf(state.selected);
    const d = state.draft[rule.key];
    const lines = allLines(rule);
    const group = (id) => {
        const items = lines.filter((l) => l.group === id && !(l.canHide && d.lines[l.key].hidden))
            .map((l) => `<li>${esc(fill(d.lines[l.key][lang()] || l.original[lang()]))}</li>`);
        const g = GROUPS.find((x) => x.id === id);
        return `<section class="crl-grp ${g.cls}"><h4>${esc(t(g.title))}</h4>${items.length ? `<ul>${items.join('')}</ul>` : `<p class="crl-sub">${esc(t('main.chgNone'))}</p>`}</section>`;
    };
    const notes = d.notes.filter((n) => !n.hidden && n.es.trim()).map((n) => `<li>${esc((lang() === 'en' && n.en.trim()) ? n.en : n.es)}</li>`);
    const remember = notes.length ? `<section class="crl-grp g-rem"><h4>${esc(t('main.chgGrpRemember'))} <span class="crl-pill note">${esc(t('main.chgNoteTag'))}</span></h4><ul>${notes.join('')}</ul></section>` : '';
    const hasBlocks = lines.some((l) => l.group === 'blocks');
    return `<div class="crl-split"><div class="crl-list-wrap">${listHtml()}</div><div class="crl-edit" data-help-key="crl_previewBox"><p class="crl-tip">${esc(t('admin.chgRulesPreviewLead'))}</p>
        <div class="crl-dlg"><div class="crl-dlg-h">${esc(t('main.chgPrevTitle'))}</div><div class="crl-dlg-b">
            <p class="crl-sub">${esc(t('main.chgPrevFor', { rule: rule.title[lang()], subject: t('admin.chgRulesSampleSubject') }))}</p>
            ${PREVIEW_ORDER.map(group).join('')}${remember}
            ${hasBlocks ? `<p class="crl-sub">${esc(t('main.chgBlockedNote'))}</p>` : ''}</div></div></div></div>`;
}

function historyHtml() {
    if (state.historyError) return `<p class="crl-sub">${esc(t('admin.loadError'))}</p>`;
    if (!state.history) return `<p class="crl-sub">${esc(t('admin.chgRulesLoading'))}</p>`;
    if (!state.history.length) return `<p class="crl-sub">${esc(t('admin.chgRulesHistoryEmpty'))}</p>`;
    const what = (c) => {
        const field = c.field_key ? t(c.field_key) : t('main.changeHistoryUpdated');
        return c.old_value || c.new_value ? `${field}: «${c.old_value || '—'}» → «${c.new_value || '—'}»` : field;
    };
    return `<div class="admin-table-wrap" data-help-key="crl_historyTable"><table class="admin-table crl-hist"><thead><tr><th>${esc(t('admin.chgRulesHWhen'))}</th><th>${esc(t('admin.chgRulesHBy'))}</th><th>${esc(t('admin.chgRulesHRule'))}</th><th>${esc(t('admin.chgRulesHWhat'))}</th></tr></thead>
        <tbody>${state.history.map((c) => `<tr><td>${esc(fmtTime(c.changed_at))}</td><td>${esc(c.changed_by || '—')}</td><td>${esc(c.record_label || '—')}</td><td>${esc(what(c))}</td></tr>`).join('')}</tbody></table></div>`;
}

function barHtml() {
    const dirty = isDirty();
    const edit = canEdit();
    const msg = state.err ? `<span class="rg-msg err" role="status">${esc(state.err)}</span>` : (state.msg ? `<span class="rg-msg" role="status">${esc(state.msg)}</span>` : (edit ? '' : `<span class="rg-msg">${esc(t('admin.chgRulesReadOnly'))}</span>`));
    return `<div class="crl-bar"><span class="crl-pill saas" data-help-key="crl_saasOnly">${esc(t('admin.chgRulesSoloSaas'))}</span>${msg}
        ${edit ? `<span class="rg-btns"><button type="button" class="btn btn-secondary" id="crl-discard" data-help-key="crl_discard" ${dirty && !state.saving ? '' : 'disabled'}>${esc(t('admin.chgRulesDiscard'))}</button>
        <button type="button" class="btn" id="crl-save" data-help-key="crl_save" ${dirty && !state.saving ? '' : 'disabled'}>${esc(t(state.saving ? 'admin.chgRulesSaving' : 'admin.chgRulesSave'))}</button></span>` : ''}</div>`;
}
function tabsHtml() {
    const tab = (id, key, help) => `<button type="button" class="crl-tab${state.tab === id ? ' on' : ''}" role="tab" aria-selected="${state.tab === id}" data-crl-tab="${id}" data-help-key="${help}">${esc(t(key))}</button>`;
    return `<div class="crl-tabs" role="tablist">${tab('edit', 'admin.chgRulesTabEdit', 'crl_tabEdit')}${tab('preview', 'admin.chgRulesTabPreview', 'crl_tabPreview')}${tab('history', 'admin.chgRulesTabHistory', 'crl_tabHistory')}</div>`;
}
function render() {
    const root = $('crl-root');
    if (!root) return;
    if (state.noAccess) { root.innerHTML = `<p class="crl-sub">${esc(t('admin.chgRulesNoAccess'))}</p>`; return; }
    if (!state.data) { root.innerHTML = `<p class="crl-sub">${esc(t('admin.chgRulesLoading'))}</p>`; return; }
    const body = state.tab === 'edit' ? editHtml() : (state.tab === 'preview' ? previewHtml() : historyHtml());
    root.innerHTML = `${tabsHtml()}${state.tab === 'history' ? '' : barHtml()}<div class="crl-body">${body}</div>`;
    refreshWarnings();
    requestAnimationFrame(growAll); // ya con la distribución final (anchos y tipografía)
}
// Cada caja crece con su texto (sin barra interna) hasta un tope; con más texto, sale su barra.
function grow(el) {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 240)}px`;
}
const growAll = () => document.querySelectorAll('#crl-root textarea.crl-text').forEach(grow);
window.addEventListener('resize', growAll);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(growAll);
// Marca en vivo los textos que no se podrán guardar (sin volver a dibujar: no se pierde el cursor).
function refreshWarnings() {
    const root = $('crl-root');
    if (!root || !state.data || state.tab !== 'edit') return;
    root.querySelectorAll('textarea.crl-text').forEach(grow);
    const rule = ruleOf(state.selected);
    const d = state.draft[rule.key];
    allLines(rule).forEach((line) => {
        const p = ['es', 'en'].map((l) => lineProblem(line, d.lines[line.key][l])).find(Boolean);
        const el = root.querySelector(`[data-crl-warn="${CSS.escape(line.key)}"]`);
        if (el) { el.textContent = problemText(p); el.hidden = !p; }
    });
    d.notes.forEach((note, i) => {
        const p = ['es', 'en'].map((l) => noteProblem(note, l)).find(Boolean);
        const el = root.querySelector(`[data-crl-note-warn="${i}"]`);
        if (el) { el.textContent = problemText(p); el.hidden = !p; }
    });
    syncButtons();
}
function syncButtons() {
    const dirty = isDirty();
    const save = $('crl-save'); const discard = $('crl-discard');
    if (save) save.disabled = !dirty || state.saving;
    if (discard) discard.disabled = !dirty || state.saving;
    document.querySelectorAll('.crl-li').forEach((el) => {
        const rule = ruleOf(el.dataset.crlRule);
        const dot = el.querySelector('.crl-dot');
        if (rule && isDirtyRule(rule) && !dot) { const span = document.createElement('span'); span.className = 'crl-dot'; span.textContent = ' •'; el.firstElementChild.appendChild(span); }
        else if (dot && rule && !isDirtyRule(rule)) dot.remove();
    });
}

// ---- cargar y guardar ---------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const res = await fetch('/api/admin/change-rules', { credentials: 'include' });
        if (res.status === 403) { state.noAccess = true; render(); return; }
        if (!res.ok) throw new Error('load failed');
        state.data = await res.json();
        resetDrafts();
        if (!state.selected || !ruleOf(state.selected)) state.selected = state.data.rules[0].key;
        render();
    } catch (err) {
        console.error('Reglas de cambio failed to load:', err);
        const el = $('crl-error');
        el.textContent = t('admin.loadError');
        el.hidden = false;
    }
}
async function loadHistory() {
    state.historyError = false;
    try {
        const res = await fetch('/api/admin/saas-table-changes/reglas-cambio', { credentials: 'include' });
        if (!res.ok) throw new Error('history failed');
        state.history = (await res.json()).changes || [];
    } catch (err) {
        console.error('Reglas de cambio history failed to load:', err);
        state.historyError = true;
    }
    if (state.tab === 'history') render();
}
function errorMessage(body) {
    const key = `admin.chgRulesErr_${body && body.code}`;
    const text = body && body.code ? t(key, { detail: body.detail || '' }) : '';
    return text && text !== key ? text : ((body && body.message) || t('admin.saveError'));
}
async function save() {
    if (state.saving) return;
    const found = firstProblem();
    if (found) { state.selected = found.rule; state.tab = 'edit'; state.msg = ''; state.err = t('admin.chgRulesFix'); render(); return; }
    const pending = state.data.rules.filter(isDirtyRule);
    if (!pending.length) { state.msg = t('admin.chgRulesNothing'); state.err = null; render(); return; }
    state.saving = true; state.msg = ''; state.err = null;
    render();
    let total = 0;
    for (const rule of pending) {
        try {
            const res = await fetch('/api/admin/change-rules', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changesOf(rule)) });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) { state.selected = rule.key; state.tab = 'edit'; state.err = errorMessage(body); break; }
            total += body.changes || 0;
            // lo guardado de esta regla pasa a ser lo vigente; los borradores de las demás reglas se conservan
            const keep = state.draft;
            state.data = { rules: body.rules, limits: body.limits, canEdit: body.canEdit };
            state.draft = {};
            state.data.rules.forEach((r) => { state.draft[r.key] = r.key === rule.key || !keep[r.key] ? freshDraft(r) : keep[r.key]; });
        } catch (err) {
            console.error('Reglas de cambio failed to save:', err);
            state.err = t('admin.saveError');
            break;
        }
    }
    state.saving = false;
    if (!state.err) state.msg = t('admin.chgRulesSaved', { n: total });
    render();
    loadHistory();
}

// ---- eventos ------------------------------------------------------------------------------------------------------------------------------------------
function wire() {
    const root = $('crl-root');
    if (!root || root.dataset.wired) return;
    root.dataset.wired = '1';
    const touched = () => { state.msg = ''; state.err = null; const m = root.querySelector('.rg-msg'); if (m && !m.dataset.keep) { m.textContent = ''; m.classList.remove('err'); } refreshWarnings(); };
    root.addEventListener('input', (e) => {
        const el = e.target;
        if (!el.matches('textarea.crl-text')) return;
        const d = state.draft[state.selected];
        const ds = el.dataset;
        if (ds.crlEs !== undefined) { d.lines[ds.crlEs].es = el.value; syncRestore(ds.crlEs); }
        else if (ds.crlEn !== undefined) { d.lines[ds.crlEn].en = el.value; syncRestore(ds.crlEn); }
        else if (ds.crlNoteEs !== undefined) d.notes[Number(ds.crlNoteEs)].es = el.value;
        else if (ds.crlNoteEn !== undefined) d.notes[Number(ds.crlNoteEn)].en = el.value;
        grow(el);
        touched();
    });
    root.addEventListener('click', (e) => {
        const target = e.target.closest('button');
        if (!target || target.disabled) return;
        const d = state.data && state.draft[state.selected];
        const ds = target.dataset;
        if (ds.crlTab) { state.tab = ds.crlTab; if (state.tab === 'history') { state.history = null; render(); loadHistory(); return; } render(); return; }
        if (ds.crlRule) { state.selected = ds.crlRule; render(); return; }
        if (target.id === 'crl-save') { save(); return; }
        if (target.id === 'crl-discard') { resetDrafts(); state.msg = ''; state.err = null; render(); return; }
        if (!canEdit() || !d) return;
        if (ds.crlHide) { d.lines[ds.crlHide].hidden = !d.lines[ds.crlHide].hidden; state.msg = ''; state.err = null; render(); return; }
        if (ds.crlRestore) {
            const line = allLines(ruleOf(state.selected)).find((l) => l.key === ds.crlRestore);
            d.lines[line.key].es = line.original.es; d.lines[line.key].en = line.original.en;
            state.msg = ''; state.err = null; render(); return;
        }
        if (ds.crlNoteAdd) { d.notes.push({ id: null, es: '', en: '', hidden: false }); state.msg = ''; state.err = null; render(); const last = root.querySelector(`[data-crl-note-es="${d.notes.length - 1}"]`); if (last) last.focus(); return; }
        if (ds.crlNoteHide !== undefined) { const n = d.notes[Number(ds.crlNoteHide)]; n.hidden = !n.hidden; state.msg = ''; state.err = null; render(); return; }
        if (ds.crlNoteRemove !== undefined) {
            const [gone] = d.notes.splice(Number(ds.crlNoteRemove), 1);
            if (gone && gone.id) d.removed.push(gone.id);
            state.msg = ''; state.err = null; render();
        }
    });
}

document.addEventListener('dashboard:language-changed', render);
window.addEventListener('beforeunload', (event) => { if (isDirty()) { event.preventDefault(); event.returnValue = ''; } });

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-reglas-cambio-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        render();
        await load();
    } catch (err) {
        console.error('Reglas de cambio failed to initialize:', err);
    }
})();
})();
