// ---------------------------------------------------------------------------
// «Nueva solicitud» de Soporte (Daniel, 2026-12-01: «una pantalla alterna, más sencilla»): un PANEL LATERAL que se abre sin cambiar de pantalla y pide lo mínimo: qué pasó, qué tanto te frena (4 opciones que llenan solas los impactos
// y el «¿cuándo?») y la categoría (sugerida). La pantalla donde pasó viene de donde estabas (Dashboard guarda la última pantalla) y el error se muestra con una captura (también pegada con Ctrl+V), una grabación de pantalla o escrito.
// El detalle de cada impacto y las evidencias que pide la categoría siguen disponibles. Reglas: UNA solicitud a la vez (abrirla otra vez no tapa ni reinicia la que está abierta), sale al instante con «Cargando…» y lo escrito se guarda
// como borrador, y es UNA sola pantalla alterna a la vez de Soporte: al abrirse cierra la que hubiera abierta («¿Qué pasó?», «Subir/Bajar de nivel», «Resolver»; Dashboard.openAltWindow) y esas la cierran a ella. Lo usan la lista de Operaciones › Casos de soporte y la pantalla «Soporte» de todos los usuarios; cada una dice a qué rutas llamar y qué hacer al crearse el caso:
// SupportRequestForm.open(prefill, { form, screens, create, cases, onCreated }). Primero se crea el caso y luego se suben las evidencias una por una.
// ---------------------------------------------------------------------------
(function () {
const SR = window.SupportRules;
const DEFAULT_CFG = { form: '/api/business/support-cases/form', screens: '/api/business/support-cases/screens', create: '/api/business/support-cases', cases: '/api/business/support-cases', onCreated: null };
let cfg = DEFAULT_CFG;
let formOptions = null;
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const lang = () => (Dashboard.getLanguage ? Dashboard.getLanguage() : (localStorage.getItem('lang') || 'es'));
const locale = () => (lang() === 'en' ? 'en-US' : 'es-MX');
const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function friendlyMinutes(m) {
    const n = Number(m);
    if (!n) return t('main.msNoLimit');
    if (n % 1440 === 0) return `${n / 1440} d`;
    if (n % 60 === 0) return `${n / 60} h`;
    return `${n} min`;
}
// Sube UNA evidencia (el archivo tal cual). Regresa { ok, message }.
async function uploadOne(caseId, { blob, name, evidenceId }) {
    try {
        const headers = { 'Content-Type': blob.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(name) };
        if (evidenceId) headers['X-Evidence-Id'] = String(evidenceId);
        const res = await fetch(`${cfg.cases}/${caseId}/files`, { method: 'POST', headers, credentials: 'include', body: blob });
        const body = await res.json().catch(() => ({}));
        return res.ok ? { ok: true } : { ok: false, message: body.message || Dashboard.t('admin.saveError') };
    } catch (err) {
        return { ok: false, message: Dashboard.t('admin.saveError') };
    }
}

// ---- Nueva solicitud (panel lateral) ------------------------------------------------------------------------------------------------------------
let veilEl = null; // el velo de atrás
let formEl = null; // el panel
let opening = false;
let form = null; // { loading, summary, screen…, stop, categoryId, impacts: Map(name → level), when, keep, slots: Map(evidenceId → {blob, name}), extras: [{blob, name}], rec, sending }
const WHEN_KEYS = ['now', 'today', 'week', 'none'];
// «¿Qué tanto te frena?»: cada opción llena los impactos del Mapa de soporte (por su lugar en la lista), el «¿cuándo?» y si puede seguir trabajando; la prioridad la calcula SupportRules con eso y la Mesa de ayuda la puede ajustar.
const STOP_IMPACTS = { 1: [3, 2, 2, 1, 1], 2: [2, 1, 1, 1, 0], 3: [1, 1, 0, 0, 0], 4: [0, 0, 0, 0, 0] };
const STOP_WHEN = { 1: 'now', 2: 'today', 3: 'week', 4: 'none' };
const DRAFT_KEY = 'sgn_support_draft';
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch (err) { return null; } };
const clearDraft = () => { try { sessionStorage.removeItem(DRAFT_KEY); } catch (err) { /* sin almacenamiento */ } };
function saveDraft() {
    if (!form || form.sending) return;
    if (!isDirty(true)) { clearDraft(); return; }
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ summary: form.summary, errorText: form.errorText, screen: form.screen, screenId: form.screenId, actionId: form.actionId, stop: form.stop, when: form.when, categoryId: form.categoryId, catChosen: form.catChosen })); } catch (err) { /* sin almacenamiento */ }
}
// ¿Hay algo escrito o elegido? (textOnly: sin contar los archivos, que no se guardan en el borrador)
function isDirty(textOnly) {
    if (!form) return false;
    if (form.summary.trim() || form.errorText.trim() || form.stop) return true;
    return !textOnly && !!(form.slots.size || form.extras.length || form.errImage || form.errRec || form.answers.size);
}
function ensureDrawer() {
    if (formEl) return;
    veilEl = document.createElement('div');
    veilEl.className = 'sp-veil';
    veilEl.hidden = true;
    formEl = document.createElement('aside');
    formEl.className = 'sp-drawer';
    formEl.hidden = true;
    formEl.setAttribute('role', 'dialog');
    formEl.setAttribute('aria-modal', 'true');
    formEl.setAttribute('aria-labelledby', 'sp-form-title');
    formEl.dataset.helpKey = 'spPanel';
    formEl.innerHTML = '<div class="sp-drawer-head"><div><h3 id="sp-form-title"></h3><small id="sp-form-sub"></small></div><button type="button" class="sp-x" id="sp-form-x"></button></div><div class="sp-drawer-body" id="sp-form-body"></div><div class="sp-drawer-foot"><span class="sp-hint" id="sp-form-hint"></span><button type="button" class="btn btn-secondary" id="sp-form-cancel"></button><button type="button" class="btn" id="sp-form-send" data-help-key="soporteTi_enviar"></button></div>';
    document.body.append(veilEl, formEl);
    veilEl.addEventListener('click', () => requestClose());
    formEl.addEventListener('click', onFormClick);
    formEl.addEventListener('input', onFormInput);
    formEl.addEventListener('change', onFormChange);
    formEl.addEventListener('paste', onFormPaste);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && form && !formEl.hidden) requestClose(); });
    // si otra pantalla alterna de Soporte pide abrirse, este panel se cierra (lo escrito queda de borrador); mientras envía no se deja cerrar y la otra no se abre
    if (Dashboard.registerAltWindow) Dashboard.registerAltWindow('support-form', { isOpen: () => !!formEl && !formEl.hidden, close: () => (form ? requestClose() : (setShown(false), true)) });
}
const setShown = (on) => { if (formEl) formEl.hidden = !on; if (veilEl) veilEl.hidden = !on; document.body.classList.toggle('sp-drawer-open', !!on); };
// Mostrar el panel: antes se cierra cualquier otra pantalla alterna de Soporte que estuviera abierta; si esa no se puede cerrar todavía (está enviando), el panel NO se muestra (regresa false).
function showDrawer() {
    if (Dashboard.openAltWindow && !Dashboard.openAltWindow('support-form')) return false;
    setShown(true);
    return true;
}
// Cerrar: lo escrito queda de borrador (se recupera al volver a abrir); no se cierra mientras se envía ni se graba (regresa false si no se pudo).
function requestClose() {
    if (!form) return true;
    if (form.sending || form.rec) return false;
    const had = isDirty(true);
    saveDraft();
    setShown(false);
    hideRecordingFloat();
    form = null;
    if (had) Dashboard.showToast(t('main.spDraftSaved'), 'info');
    return true;
}
function closeAfterSend() {
    clearDraft();
    hideRecordingFloat();
    setShown(false);
    form = null;
}
async function loadFormOptions() {
    const res = await fetch(cfg.form, { credentials: 'include' });
    if (!res.ok) throw new Error('form failed');
    formOptions = await res.json();
    // las pantallas del sistema (de los departamentos de la empresa) para elegir cuál era y qué se quería hacer; sin ellas se escribe con palabras
    formOptions.screens = [];
    try {
        const sr = await fetch(cfg.screens, { credentials: 'include' });
        if (sr.ok) {
            const list = (await sr.json()).screens;
            const base = list.map((s) => `${t(s.labelKey)}${s.categoryLabelKey ? ` · ${t(s.categoryLabelKey)}` : ''}`);
            const count = new Map();
            base.forEach((b) => count.set(b, (count.get(b) || 0) + 1));
            formOptions.screens = list.map((s, i) => ({ ...s, label: count.get(base[i]) > 1 ? `${base[i]} (${String(s.nodeId).replace(/^cat-[a-z]+-/, '')})` : base[i] }));
        }
    } catch (err) { /* sin lista: se escribe con palabras */ }
}
const categoryOf = () => (formOptions.categories.find((c) => c.id === form.categoryId) || null);
function priorityPreview() {
    const impacts = formOptions.impacts.map((i) => ({ name: i.name, level: form.impacts.get(i.name) || 0 }));
    const priority = SR.priorityOf(impacts, form.when);
    const cat = categoryOf();
    const level = SR.entryLevel(cat ? cat.kind : '', formOptions.map);
    const minutes = SR.firstResponseMinutes(priority, cat ? cat.firstResponseMin : 0, formOptions.map);
    return { priority, level, minutes };
}
// Modo ayuda: cada grupo de opciones lleva su explicación
const chipHelpKey = (name) => (name === 'when' ? 'soporteTi_cuandoOpcion' : name === 'keep' ? 'soporteTi_seguirTrabajando' : String(name).startsWith('impact:') ? 'soporteTi_impactoNivel' : 'soporteTi_opcion');
function chipGroup(name, options, selected) {
    return `<div class="sp-chips" role="radiogroup" data-chips="${name}">${options.map(([value, label]) => `<button type="button" class="sp-chip${String(selected) === String(value) ? ' on' : ''}" data-help-key="${chipHelpKey(name)}" role="radio" aria-checked="${String(selected) === String(value)}" data-chip-value="${esc(value)}">${esc(label)}</button>`).join('')}</div>`;
}
function applyStop(value) {
    form.stop = value;
    const levels = STOP_IMPACTS[value] || [];
    form.impacts = new Map(formOptions.impacts.map((i, idx) => [i.name, levels[idx] || 0]));
    form.keep = value !== '1';
    if (!form.when || form.whenAuto) { form.when = STOP_WHEN[value]; form.whenAuto = true; }
}
// Una categoría sugerida por lo que se escribió (solo si UNA coincide y la persona todavía no eligió): comparte al menos 5 letras de inicio con alguna palabra de su nombre.
function suggestCategory() {
    if (form.catChosen) return false;
    const words = fold(form.summary).split(/[^a-z0-9]+/).filter((w) => w.length >= 5);
    if (!words.length) return false;
    const hits = formOptions.categories.filter((c) => fold(c.name).split(/[^a-z0-9]+/).filter((n) => n.length >= 4).some((n) => words.some((w) => w.slice(0, 5) === n.slice(0, 5))));
    const next = hits.length === 1 ? hits[0].id : null;
    if (next === form.categoryId) return false;
    form.categoryId = next; form.slots = new Map(); form.answers = new Map();
    return true;
}
function screenLabelNow() {
    const picked = form.screenId && form.screenId !== '__other' ? (formOptions.screens || []).find((s) => s.id === form.screenId) : null;
    return picked ? picked.label : form.screen;
}
// «¿Dónde pasó?»: ya viene de donde estabas; «Cambiar» abre la lista y el texto libre de siempre
function whereHtml() {
    const label = screenLabelNow();
    if (label && !form.screenEdit) return `<div class="sp-field sp-wide" data-help-key="spDonde"><span>${esc(t('main.spFWhere'))}</span><div class="sp-auto">${esc(t('main.spFWhereAt'))} <b>${esc(label)}</b> <button type="button" class="sp-more" data-scr-change>${esc(t('main.spFWhereChange'))}</button></div></div>`;
    return screenPickerHtml();
}
function categoryHtml() {
    const cats = formOptions.categories;
    if (cats.length > 8) return `<select id="sp-f-category" data-help-key="soporteTi_categoria"><option value="">${esc(t('main.spFChoose'))}</option>${cats.map((c) => `<option value="${c.id}"${c.id === form.categoryId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`;
    return `<div class="sp-chips" role="radiogroup" data-help-key="soporteTi_categoria">${cats.map((c) => `<button type="button" class="sp-chip${c.id === form.categoryId ? ' on' : ''}" role="radio" aria-checked="${c.id === form.categoryId}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}</div>`;
}
function stopHtml() {
    return `<div class="sp-field sp-wide" data-help-key="spFrena"><span>${esc(t('main.spFStop'))} *</span><div class="sp-opts" role="radiogroup">${[1, 2, 3, 4].map((v) => `<button type="button" class="sp-opt${form.stop === String(v) ? ' on' : ''}" role="radio" aria-checked="${form.stop === String(v)}" data-stop="${v}" data-help-key="spFrenaOpcion"><b>${esc(t(`main.spStop_${v}`))}</b><small>${esc(t(`main.spStopHint_${v}`))}</small></button>`).join('')}</div></div>`;
}
function renderLoading() {
    formEl.querySelector('#sp-form-title').textContent = t('main.spNewTitle');
    formEl.querySelector('#sp-form-sub').textContent = t('main.spDrawerSub');
    formEl.querySelector('#sp-form-x').textContent = '×';
    formEl.querySelector('#sp-form-x').setAttribute('aria-label', t('main.spClose'));
    formEl.querySelector('#sp-form-cancel').textContent = t('main.spFCancel');
    formEl.querySelector('#sp-form-hint').textContent = '';
    formEl.querySelector('#sp-form-body').innerHTML = `<p class="sp-muted sp-loading" role="status">${esc(t('main.spLoading'))}</p>`;
    const send = formEl.querySelector('#sp-form-send');
    send.disabled = true;
    send.textContent = t('main.spFSubmit');
}
function renderForm() {
    if (!form || form.loading) return;
    const body = formEl.querySelector('#sp-form-body');
    // se vuelve a dibujar completo en cada cambio: se conserva dónde estaba el cursor y cuánto se había bajado
    const ae = document.activeElement;
    const keep = ae && formEl.contains(ae) && ae.id ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    const scroll = body.scrollTop;
    const cat = categoryOf();
    const p = form.when ? priorityPreview() : null;
    const impactRows = formOptions.impacts.map((i) => `<div class="sp-impact"><div><b>${esc(i.name)}</b>${i.question ? `<small>${esc(i.question)}</small>` : ''}</div>${chipGroup(`impact:${i.name}`, [0, 1, 2, 3].map((l) => [l, t(`main.spLevel_${l}`)]), form.impacts.get(i.name) || 0)}</div>`).join('');
    const slots = cat ? cat.evidences.map((e) => slotHtml(e)).join('') : '';
    const extras = form.extras.map((x, i) => `<div class="sp-slot-row"><span>${esc(x.name)} <small class="sp-muted">${esc(fmtSize(x.blob.size))}</small></span><button type="button" class="ms-icon-btn" data-extra-remove="${i}" data-help-key="soporteTi_quitarArchivo" aria-label="${esc(t('main.msRemoveImpact'))}"><i class="bx bx-trash" aria-hidden="true"></i></button></div>`).join('');
    const missing = cat ? cat.evidences.filter((e) => (e.kind === 'data' ? !(form.answers.get(e.id) || '').trim() : !form.slots.has(e.id))).length : 0;
    body.innerHTML = `
        <div class="sp-grid">
            <label class="sp-field sp-wide"><span>${esc(t('main.spFSummary'))} *</span><input type="text" id="sp-f-summary" data-help-key="soporteTi_resumen" placeholder="${esc(t('main.spFSummaryPh'))}" maxlength="${formOptions.limits.summary}" value="${esc(form.summary)}" autocomplete="off"></label>
            ${whereHtml()}
            ${errorBlockHtml()}
        </div>
        <section class="sp-sec">${stopHtml()}</section>
        <section class="sp-sec" data-help-key="spCuando"><h4>${esc(t('main.spFWhen'))}</h4>${chipGroup('when', WHEN_KEYS.map((k) => [k, t(`main.spWhen_${k}`)]), form.when)}</section>
        <section class="sp-sec" data-help-key="spImpactos"><button type="button" class="sp-more" data-imp-toggle aria-expanded="${form.impOpen}">${esc(t('main.spFImpactMore'))} ${form.impOpen ? '▴' : '▾'}</button>${form.impOpen ? `<p class="sp-muted">${esc(t('main.spFImpactNote'))}</p>${impactRows}` : ''}</section>
        <section class="sp-sec"><h4>${esc(t('main.spFCategory'))} *</h4>${categoryHtml()}</section>
        <section class="sp-sec sp-calc" data-help-key="spPrioridad">${p ? `<b>${esc(t('main.spFPriority'))}:</b> <span class="sp-tag sp-pri" data-k="${p.priority}">${esc(t(`main.msPri_${p.priority}`))}</span>
            <span class="sp-muted">${esc(t('main.spFEnters'))}: ${esc(t(`main.sopLevel_${p.level}`))} · ${esc(t('main.spFFirst'))}: ${esc(friendlyMinutes(p.minutes))}</span>` : `<span class="sp-muted">${esc(t('main.spFPriorityHint'))}</span>`}</section>
        ${cat ? `<section class="sp-sec" data-help-key="spEvidencias"><h4>${esc(t('main.spFEvidence'))}${missing ? ` <span class="sp-overdue">${esc(t('main.spFMissing', { n: missing }))}</span>` : ''}</h4>
            ${cat.evidences.length ? slots : `<p class="sp-muted">${esc(t('main.spFNoEvidence'))}</p>`}
            <div class="sp-slot"><b>${esc(t('main.spFExtra'))}</b><div>${extras}</div><label class="btn btn-secondary" data-help-key="soporteTi_extra"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(t('main.spFAdd'))}<input type="file" id="sp-f-extra" hidden></label></div></section>` : ''}`;
    formEl.querySelector('#sp-form-hint').textContent = t('main.spDraftHint');
    const send = formEl.querySelector('#sp-form-send');
    send.disabled = form.sending;
    send.textContent = form.sending ? t('main.spFSending') : t('main.spFSubmit');
    body.scrollTop = scroll;
    if (keep) { const el = formEl.querySelector(`#${keep.id}`); if (el) { el.focus(); try { el.setSelectionRange(keep.s, keep.e); } catch (err) { /* no es un campo de texto */ } } }
}
function slotHtml(e) {
    const label = `<b>${esc(e.name)}</b>`;
    if (e.kind === 'data') return `<label class="sp-slot sp-field" data-help-key="soporteTi_evidenciaDato">${label}<input type="text" id="sp-f-ans-${e.id}" data-answer="${e.id}" maxlength="${formOptions.limits.answer}" value="${esc(form.answers.get(e.id) || '')}"></label>`;
    const have = form.slots.get(e.id);
    const state = have ? `<span class="sp-ok"><i class="bx bx-check" aria-hidden="true"></i> ${esc(have.name)} <small class="sp-muted">${esc(fmtSize(have.blob.size))}</small></span> <button type="button" class="ms-icon-btn" data-slot-clear="${e.id}" data-help-key="soporteTi_quitarArchivo" aria-label="${esc(t('main.msRemoveImpact'))}"><i class="bx bx-trash" aria-hidden="true"></i></button>` : '';
    if (e.kind === 'recording') {
        const rec = form.rec && form.rec.slot === e.id ? form.rec : null;
        const canRec = window.SupportRecorder && SupportRecorder.canRecord();
        const recUi = rec
            ? `<span class="sp-recbar"><span class="sp-recdot"></span><b>${esc(t('main.spFRecording'))} · ${esc(fmtClock(rec.seconds))} / ${esc(fmtClock(SupportRecorder.MAX_SECONDS))}</b><button type="button" class="btn" data-rec-stop="${e.id}" data-help-key="soporteTi_grabarParar">${esc(t('main.spFRecStop'))}</button></span>`
            : `${canRec ? `<button type="button" class="btn" data-rec-start="${e.id}" data-help-key="spGrabar"><i class="bx bx-radio-circle-marked" aria-hidden="true"></i> ${esc(t('main.spFRecord'))}</button>` : ''}
               <label class="btn btn-secondary" data-help-key="soporteTi_evidenciaVideo"><i class="bx bx-video" aria-hidden="true"></i> ${esc(t('main.spFPickVideo'))}<input type="file" accept="video/*" data-slot-file="${e.id}" hidden></label>`;
        const preview = have ? `<video class="sp-preview" controls src="${URL.createObjectURL(have.blob)}#t=0.1"></video>` : '';
        return `<div class="sp-slot">${label}<div class="sp-slot-row">${recUi}${state}</div>${preview}${!canRec ? `<small class="sp-muted">${esc(t('main.spRecUnsupported'))}</small>` : ''}</div>`;
    }
    const accept = e.kind === 'capture' ? ' accept="image/*"' : '';
    return `<div class="sp-slot">${label}<div class="sp-slot-row"><label class="btn btn-secondary" data-help-key="soporteTi_evidenciaAdjuntar"><i class="bx bx-paperclip" aria-hidden="true"></i> ${esc(t('main.spFAttach'))}<input type="file"${accept} data-slot-file="${e.id}" hidden></label>${state}</div></div>`;
}
const fmtClock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
// «Muéstranos lo que viste»: tres botones grandes (captura, grabar pantalla o escribir el error); la imagen y el video llegan al caso como evidencias. Ninguno es obligatorio; tocar el que está abierto lo cierra.
const errFileState = (file, which) => `<span class="sp-ok"><i class="bx bx-check" aria-hidden="true"></i> ${esc(file.name)} <small class="sp-muted">${esc(fmtSize(file.blob.size))}</small></span> <button type="button" class="ms-icon-btn" data-err-clear="${which}" data-help-key="soporteTi_quitarArchivo" aria-label="${esc(t('main.msRemoveImpact'))}"><i class="bx bx-trash" aria-hidden="true"></i></button>`;
function errorBlockHtml() {
    const modes = [['image', 'bx-image-add', t('main.spFShowImage')], ['record', 'bx-radio-circle-marked', t('main.spFShowRecord')], ['text', 'bx-edit', t('main.spFShowText')]];
    const filled = (k) => (k === 'text' ? !!form.errorText.trim() : (k === 'image' ? !!form.errImage : !!form.errRec));
    const bigs = `<div class="sp-bigs" data-chips="errmode">${modes.map(([value, icon, label]) => `<button type="button" class="sp-big${form.errMode === value ? ' on' : ''}" data-help-key="soporteTi_errorModo" aria-pressed="${form.errMode === value}" data-chip-value="${value}"><i class="bx ${icon}" aria-hidden="true"></i><span>${esc(label)}${filled(value) ? ' ✓' : ''}</span></button>`).join('')}</div>`;
    let panel = '';
    if (form.errMode === 'image') {
        const have = form.errImage;
        panel = `<div class="sp-slot-row"><label class="btn btn-secondary" data-help-key="soporteTi_errorImagen"><i class="bx bx-image-add" aria-hidden="true"></i> ${esc(t('main.spFPickImage'))}<input type="file" id="sp-f-err-image" accept="image/*" hidden></label><small class="sp-muted">${esc(t('main.spFPasteHint'))}</small>${have ? errFileState(have, 'image') : ''}</div>${have ? `<img class="sp-preview" alt="" src="${URL.createObjectURL(have.blob)}#t=0.1">` : ''}`;
    } else if (form.errMode === 'record') {
        const rec = form.rec && form.rec.slot === 'error' ? form.rec : null;
        const canRec = window.SupportRecorder && SupportRecorder.canRecord();
        const have = form.errRec;
        const recUi = rec
            ? `<span class="sp-recbar"><span class="sp-recdot"></span><b>${esc(t('main.spFRecording'))} · ${esc(fmtClock(rec.seconds))} / ${esc(fmtClock(SupportRecorder.MAX_SECONDS))}</b><button type="button" class="btn" data-rec-stop="error" data-help-key="soporteTi_grabarParar">${esc(t('main.spFRecStop'))}</button></span>`
            : `${canRec && !form.rec ? `<button type="button" class="btn" data-rec-start="error" data-help-key="spGrabar"><i class="bx bx-radio-circle-marked" aria-hidden="true"></i> ${esc(t('main.spFRecord'))}</button>` : ''}<label class="btn btn-secondary" data-help-key="soporteTi_errorVideo"><i class="bx bx-video" aria-hidden="true"></i> ${esc(t('main.spFPickVideo'))}<input type="file" id="sp-f-err-video" accept="video/*" hidden></label>`;
        panel = `<div class="sp-slot-row">${recUi}${have ? errFileState(have, 'record') : ''}</div>${have ? `<video class="sp-preview" controls src="${URL.createObjectURL(have.blob)}#t=0.1"></video>` : ''}${!canRec ? `<small class="sp-muted">${esc(t('main.spRecUnsupported'))}</small>` : ''}`;
    } else if (form.errMode === 'text') {
        panel = `<textarea id="sp-f-error" data-help-key="soporteTi_errorTexto" rows="2" maxlength="${formOptions.limits.text}">${esc(form.errorText)}</textarea>`;
    }
    return `<div class="sp-field sp-wide" data-help-key="spErrorOpciones"><span>${esc(t('main.spFShow'))} <small class="sp-muted">${esc(t('main.spFOptional'))}</small></span>${bigs}${panel}</div>`;
}
// Pantalla y acción: de la lista del sistema (de ahí la Mesa de ayuda compara los accesos) o «otra / no sé» escrita con palabras.
function screenPickerHtml() {
    const free = `<label class="sp-field"><span>${esc(t('main.spFScreen'))}</span><input type="text" id="sp-f-screen" data-help-key="soporteTi_pantallaLibre" maxlength="120" value="${esc(form.screen)}"></label><label class="sp-field"><span>${esc(t('main.spFAction'))}</span><input type="text" id="sp-f-action" data-help-key="soporteTi_accionLibre" maxlength="120" value="${esc(form.action)}"></label>`;
    if (!formOptions.screens.length) return free;
    const picked = formOptions.screens.find((s) => s.id === form.screenId);
    // un punto de color antes de cada pantalla (se ve también en la casilla ya elegida): verde = la tiene, rojo = todavía no la tiene
    const screenOption = (s) => `<option value="${esc(s.id)}"${s.id === form.screenId ? ' selected' : ''}>${s.has === undefined ? '' : (s.has ? '🟢 ' : '🔴 ')}${esc(s.label)}</option>`;
    const screenOptions = formOptions.screens.map(screenOption).join('');
    const screenSel = `<label class="sp-field"><span>${esc(t('main.spFScreen'))}</span><select id="sp-f-screen-sel"><option value="">${esc(t('main.spFChoose'))}</option>${screenOptions}<option value="__other"${form.screenId === '__other' ? ' selected' : ''}>${esc(t('main.spFOtherScreen'))}</option></select></label>`;
    const actionSel = picked ? `<label class="sp-field"><span>${esc(t('main.spFAction'))}</span><select id="sp-f-action-sel" data-help-key="soporteTi_accion"><option value="">${esc(t('main.spFChoose'))}</option>${[...picked.actions].sort((a, b) => ['button', 'column', 'icon'].indexOf(a.kind) - ['button', 'column', 'icon'].indexOf(b.kind)).map((a) => `<option value="${esc(a.id)}"${a.id === form.actionId ? ' selected' : ''}>${esc(t(`main.supActKind_${a.kind}`))}: ${esc(t(a.labelKey))}</option>`).join('')}</select></label>` : '<div></div>';
    return form.screenId === '__other' ? `${screenSel}<div></div>${free}` : `${screenSel}${actionSel}`;
}
function newForm(prefill) {
    return { loading: false, screenId: '', actionId: '', summary: (prefill && prefill.summary) || '', screen: (prefill && prefill.screen) || '', action: (prefill && prefill.action) || '', errorText: (prefill && prefill.errorText) || '', stop: '', categoryId: null, catChosen: false, impacts: new Map(), when: '', whenAuto: false, keep: null, impOpen: false, screenEdit: false, answers: new Map(), slots: new Map(), extras: [], rec: null, sending: false, errMode: (prefill && prefill.errorText) ? 'text' : '', errImage: null, errRec: null };
}
// Lo que ya se sabe al abrir: el borrador (si no se pidió algo con texto propio) y la pantalla donde estabas.
function applyDefaults(prefill) {
    const draft = !(prefill && (prefill.summary || prefill.errorText)) ? readDraft() : null;
    if (draft) {
        form.summary = draft.summary || ''; form.errorText = draft.errorText || ''; form.screen = draft.screen || form.screen; form.screenId = draft.screenId || ''; form.actionId = draft.actionId || '';
        form.categoryId = formOptions.categories.some((c) => c.id === draft.categoryId) ? draft.categoryId : null; form.catChosen = !!draft.catChosen && form.categoryId !== null;
        if (form.errorText) form.errMode = 'text';
        if (draft.stop) { applyStop(String(draft.stop)); if (draft.when) { form.when = draft.when; form.whenAuto = false; } }
        if (form.summary || form.errorText || form.stop) Dashboard.showToast(t('main.spDraftRestored'), 'info');
    }
    // «Todos mis botones › Crear › + Nueva solicitud»: con «Formulario vacío» la pantalla donde estaba NO se pone sola (se elige)
    if (!form.screen && !form.screenId && !(Dashboard.getButtonMode && Dashboard.getButtonMode('createSupport') === 'empty')) {
        try {
            const last = JSON.parse(sessionStorage.getItem('sgn_last_screen') || 'null');
            if (last && last.label) {
                form.screen = last.label;
                const match = (formOptions.screens || []).find((s) => fold(String(s.label).split(' · ')[0]) === fold(last.label));
                if (match) form.screenId = match.id;
            }
        } catch (err) { /* sin pantalla anterior: se pregunta como siempre */ }
    }
    if (!form.catChosen && form.summary) suggestCategory();
}
async function openForm(prefill, options) {
    // una sola solicitud a la vez: si ya está abierta (o abriéndose) no se abre otra encima ni se reinicia lo escrito
    if (opening || (formEl && !formEl.hidden)) { const input = formEl && formEl.querySelector('#sp-f-summary'); if (input) input.focus(); return; }
    opening = true;
    cfg = { ...DEFAULT_CFG, ...(options || {}) };
    ensureDrawer();
    form = newForm(prefill);
    form.loading = true;
    renderLoading();
    if (!showDrawer()) { form = null; opening = false; return; } // sale al instante con «Cargando…» (antes esperaba al servidor sin decir nada y parecía que no pasaba nada)
    try {
        await loadFormOptions();
    } catch (err) {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        setShown(false);
        form = null;
        opening = false;
        return;
    }
    if (!form) { opening = false; return; } // la cerraron mientras cargaba
    form.loading = false;
    applyDefaults(prefill);
    renderForm();
    opening = false;
    const input = formEl.querySelector('#sp-f-summary');
    if (input) input.focus();
}
function onFormInput(event) {
    const el = event.target;
    if (!form || form.loading) return;
    if (el.id === 'sp-f-summary') {
        form.summary = el.value;
        if (suggestCategory()) renderForm();
    } else if (el.id === 'sp-f-screen') form.screen = el.value;
    else if (el.id === 'sp-f-action') form.action = el.value;
    else if (el.id === 'sp-f-error') form.errorText = el.value;
    else if (el.dataset && el.dataset.answer) form.answers.set(Number(el.dataset.answer), el.value);
    saveDraft();
}
// Una imagen o un video del error: se comprime la imagen, se revisa el tamaño y queda lista como evidencia.
async function takeErrorFile(picked, isImage) {
    let blob = picked;
    if (isImage) { try { blob = await Dashboard.compressImageToBlob(picked); } catch (err) { blob = picked; } }
    const limit = formOptions.limits.bytes[isImage ? 'capture' : 'recording'];
    if (blob.size > limit) { Dashboard.showToast(t('main.spTooBig', { name: picked.name, mb: Math.round(limit / 1048576) }), 'warning'); return; }
    const name = blob === picked ? picked.name : picked.name.replace(/\.[^.]+$/, '') + (blob.type === 'image/png' ? '.png' : '.jpg');
    if (!form) return;
    if (isImage) form.errImage = { blob, name: `error-${name}` }; else form.errRec = { blob, name: `error-${name}` };
    form.errMode = isImage ? 'image' : 'record';
    renderForm();
}
// Ctrl+V con una captura copiada: queda como la imagen del error
async function onFormPaste(event) {
    if (!form || form.loading || form.sending) return;
    const item = Array.from((event.clipboardData && event.clipboardData.items) || []).find((i) => i.type && i.type.startsWith('image/'));
    const file = item && item.getAsFile();
    if (!file) return;
    event.preventDefault();
    await takeErrorFile(new File([file], `captura-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`, { type: file.type || 'image/png' }), true);
}
async function onFormChange(event) {
    const el = event.target;
    if (!form || form.loading) return;
    if (el.id === 'sp-f-screen-sel') { form.screenId = el.value; form.actionId = ''; renderForm(); saveDraft(); return; }
    if (el.id === 'sp-f-action-sel') { form.actionId = el.value; saveDraft(); return; }
    if (el.id === 'sp-f-category') {
        form.categoryId = el.value ? Number(el.value) : null;
        form.catChosen = true;
        form.slots = new Map(); form.answers = new Map();
        renderForm();
        saveDraft();
        return;
    }
    if (el.id === 'sp-f-err-image' || el.id === 'sp-f-err-video') {
        const picked = el.files && el.files[0];
        const isImage = el.id === 'sp-f-err-image';
        el.value = '';
        if (!picked) return;
        await takeErrorFile(picked, isImage);
        return;
    }
    const file = el.files && el.files[0];
    if (el.id === 'sp-f-extra' || (el.dataset && el.dataset.slotFile)) {
        el.value = '';
        if (!file) return;
        const slotId = el.dataset && el.dataset.slotFile ? Number(el.dataset.slotFile) : null;
        let blob = file;
        if (file.type && file.type.startsWith('image/')) { try { blob = await Dashboard.compressImageToBlob(file); } catch (err) { blob = file; } }
        const kind = blob.type && blob.type.startsWith('image/') ? 'capture' : (blob.type && blob.type.startsWith('video/') ? 'recording' : 'file');
        const limit = formOptions.limits.bytes[kind];
        if (blob.size > limit) { Dashboard.showToast(t('main.spTooBig', { name: file.name, mb: Math.round(limit / 1048576) }), 'warning'); return; }
        const name = blob === file ? file.name : file.name.replace(/\.[^.]+$/, '') + (blob.type === 'image/png' ? '.png' : '.jpg');
        if (slotId) form.slots.set(slotId, { blob, name }); else form.extras.push({ blob, name });
        renderForm();
    }
}
async function onFormClick(event) {
    if (!form || form.loading) { if (form && event.target.closest('#sp-form-cancel, #sp-form-x')) requestClose(); return; }
    if (event.target.closest('#sp-form-cancel') || event.target.closest('#sp-form-x')) { requestClose(); return; }
    if (event.target.closest('#sp-form-send')) { submitForm(); return; }
    const stop = event.target.closest('[data-stop]');
    if (stop) { applyStop(stop.dataset.stop); renderForm(); saveDraft(); return; }
    const cat = event.target.closest('[data-cat]');
    if (cat) { form.categoryId = Number(cat.dataset.cat); form.catChosen = true; form.slots = new Map(); form.answers = new Map(); renderForm(); saveDraft(); return; }
    if (event.target.closest('[data-imp-toggle]')) { form.impOpen = !form.impOpen; renderForm(); return; }
    if (event.target.closest('[data-scr-change]')) { form.screenEdit = true; renderForm(); return; }
    const chip = event.target.closest('[data-chip-value]');
    if (chip) {
        const group = chip.closest('[data-chips]').dataset.chips;
        const value = chip.dataset.chipValue;
        if (group === 'when') { form.when = value; form.whenAuto = false; }
        else if (group === 'keep') form.keep = value === 'yes';
        else if (group === 'errmode') form.errMode = form.errMode === value ? '' : value; // tocar el que está abierto lo cierra
        else if (group.startsWith('impact:')) form.impacts.set(group.slice(7), Number(value));
        renderForm();
        saveDraft();
        return;
    }
    const clear = event.target.closest('[data-slot-clear]');
    if (clear) { form.slots.delete(Number(clear.dataset.slotClear)); renderForm(); return; }
    const errClear = event.target.closest('[data-err-clear]');
    if (errClear) { if (errClear.dataset.errClear === 'image') form.errImage = null; else form.errRec = null; renderForm(); return; }
    const rm = event.target.closest('[data-extra-remove]');
    if (rm) { form.extras.splice(Number(rm.dataset.extraRemove), 1); renderForm(); return; }
    const recStart = event.target.closest('[data-rec-start]');
    if (recStart) { startRecording(recStart.dataset.recStart === 'error' ? 'error' : Number(recStart.dataset.recStart)); return; }
    const recStop = event.target.closest('[data-rec-stop]');
    if (recStop) { stopRecording(); }
}
// La grabación de pantalla: pide elegir qué pantalla grabar, cuenta los segundos y al terminar deja el video listo en su evidencia.
// Si el navegador deja abrir la ventana de la grabadora, la grabación vive allá (SupportRecorder.html) y NO se pierde al navegar por el sistema: el panel se esconde, la barra «Grabando» sale en todas las pantallas
// (Dashboard.js) y al detenerla el panel vuelve con el video adjunto (resumeAfterRecording). Si lo bloquea, se graba aquí como antes (y cambiar de pantalla la termina).
const REC_SLOT_KEY = 'sgn_support_rec_slot';
async function startRecording(slotId) {
    if (SupportRecorder.canRecordDetached && SupportRecorder.canRecordDetached()) {
        saveDraft();
        try { sessionStorage.setItem(REC_SLOT_KEY, JSON.stringify({ slot: slotId })); } catch (err) { /* sin almacenamiento */ }
        SupportRecorder.clearState();
        const win = SupportRecorder.openRecorderWindow();
        if (win) {
            form.rec = { slot: slotId, seconds: 0, detached: true };
            setShown(false);
            Dashboard.showToast(t('main.spRecWindowHint'), 'info');
            return;
        }
        try { sessionStorage.removeItem(REC_SLOT_KEY); } catch (err) { /* sin almacenamiento */ }
        Dashboard.showToast(t('main.spRecPopupBlocked'), 'warning');
    }
    try {
        const ctl = await SupportRecorder.start({ onTick: (seconds) => { if (form && form.rec) { form.rec.seconds = seconds; document.querySelectorAll('.sp-recbar b').forEach((label) => { label.textContent = `${t('main.spFRecording')} · ${fmtClock(seconds)} / ${fmtClock(SupportRecorder.MAX_SECONDS)}`; }); } } });
        form.rec = { slot: slotId, seconds: 0, ctl };
        ctl.done.then(({ blob }) => finishRecording(slotId, blob));
        showRecordingFloat(); // el panel se esconde para que la persona repita la acción en la pantalla; queda una barra con «Detener»
        renderForm();
    } catch (err) {
        Dashboard.showToast(t('main.spRecDenied'), 'warning');
    }
}
function stopRecording() {
    if (!form || !form.rec) return;
    if (form.rec.detached) SupportRecorder.sendCommand('stop'); else form.rec.ctl.stop();
}
// La grabadora de la otra ventana terminó (o se canceló): el panel vuelve con el video adjunto en el lugar donde se pidió. En la misma pantalla el panel sigue en memoria (con todo lo que ya tenía);
// si la persona navegó, se abre de nuevo y recupera su borrador.
async function resumeAfterRecording(options, givenSlot) {
    let slot = givenSlot || null; // Dashboard ya leyó (y quitó) el lugar donde se pidió la grabación
    if (!slot) { try { slot = JSON.parse(sessionStorage.getItem(REC_SLOT_KEY) || 'null'); } catch (err) { slot = null; } }
    try { sessionStorage.removeItem(REC_SLOT_KEY); } catch (err) { /* sin almacenamiento */ }
    const pending = await SupportRecorder.takePending();
    if (form && formEl && !opening) {
        form.rec = null;
        showDrawer();
        renderForm();
    } else {
        await openForm({}, options);
        if (!form) return;
    }
    if (pending && pending.blob && slot) finishRecording(slot.slot, pending.blob);
    else Dashboard.showToast(t('main.spRecCancelled'), 'info');
}
// La barra flotante de «Grabando»: mientras se graba el panel se esconde (si no, taparía la pantalla donde se repite la acción) y desde aquí se detiene.
function showRecordingFloat() {
    hideRecordingFloat();
    setShown(false);
    const bar = document.createElement('div');
    bar.id = 'sp-rec-float';
    bar.className = 'sp-recbar sp-rec-float';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<span class="sp-recdot"></span><b>${esc(t('main.spFRecording'))} · ${esc(fmtClock(0))} / ${esc(fmtClock(SupportRecorder.MAX_SECONDS))}</b><button type="button" class="btn" data-help-key="soporteTi_grabarParar">${esc(t('main.spFRecStop'))}</button>`;
    bar.querySelector('button').addEventListener('click', stopRecording);
    document.body.appendChild(bar);
}
function hideRecordingFloat() {
    const bar = document.getElementById('sp-rec-float');
    if (bar) bar.remove();
}
function finishRecording(slotId, blob) {
    hideRecordingFloat();
    if (!form) return;
    showDrawer();
    form.rec = null;
    const limit = formOptions.limits.bytes.recording;
    if (blob.size > limit) { Dashboard.showToast(t('main.spTooBig', { name: t('main.spFRecord'), mb: Math.round(limit / 1048576) }), 'warning'); renderForm(); return; }
    const recName = `grabacion-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
    if (slotId === 'error') { form.errRec = { blob, name: `error-${recName}` }; form.errMode = 'record'; } else form.slots.set(slotId, { blob, name: recName });
    renderForm();
}
// Crea el caso y después sube las evidencias una por una (si alguna falla, el caso ya existe y se puede agregar desde la pantalla del caso).
async function submitForm() {
    if (!form || form.sending || form.loading) return;
    const cat = categoryOf();
    const need = (cond, key) => { if (!cond) { Dashboard.showToast(t(key), 'warning'); return false; } return true; };
    if (!need(form.summary.trim(), 'main.spErrSummary') || !need(form.stop, 'main.spErrStop') || !need(cat, 'main.spErrCategory') || !need(form.when, 'main.spErrWhen') || !need(form.keep !== null, 'main.spErrKeep')) return;
    if (form.rec) { Dashboard.showToast(t('main.spErrRecording'), 'warning'); return; }
    form.sending = true;
    renderForm();
    try {
        const answers = {};
        form.answers.forEach((text, id) => { if (String(text).trim()) answers[id] = String(text).trim(); });
        const res = await fetch(cfg.create, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ summary: form.summary.trim(), screen: form.screen, action: form.action, screenId: form.screenId && form.screenId !== '__other' ? form.screenId : undefined, actionId: form.screenId && form.screenId !== '__other' && form.actionId ? form.actionId : undefined, errorText: form.errorText, categoryId: cat.id, when: form.when, keepWorking: form.keep,
                impacts: formOptions.impacts.map((i) => ({ name: i.name, level: form.impacts.get(i.name) || 0 })), answers }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { Dashboard.showToast(body.message || Dashboard.t('admin.saveError'), 'warning'); form.sending = false; renderForm(); return; }
        const created = body.case;
        const queue = [...[...form.slots.entries()].map(([evidenceId, x]) => ({ ...x, evidenceId })), ...form.extras.map((x) => ({ ...x, evidenceId: null })), ...(form.errImage ? [{ ...form.errImage, evidenceId: null }] : []), ...(form.errRec ? [{ ...form.errRec, evidenceId: null }] : [])];
        const failed = [];
        for (const item of queue) {
            const result = await uploadOne(created.id, item);
            if (!result.ok) failed.push(t('main.spFileFailed', { name: item.name, why: result.message }));
        }
        closeAfterSend();
        Dashboard.showToast(t('main.spSent', { folio: created.folio }), 'success');
        failed.forEach((m) => Dashboard.showToast(m, 'warning'));
        if (cfg.onCreated) await cfg.onCreated(created);
    } catch (err) {
        console.error('Casos de soporte: failed to send request', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        if (form) { form.sending = false; renderForm(); }
    }
}

window.SupportRequestForm = { open: openForm, resume: resumeAfterRecording };
})();
