// ---------------------------------------------------------------------------
// Web · «Fechas especiales» (Mis fechas) del EQUIPO (Daniel, 2026-12-17; Pieza 3): la misma pantalla de la App 1 (AppFechasEspeciales.js) para el equipo de SGN y los usuarios de cada negocio.
//   · «Fechas festivas automáticas»: un interruptor. Prendido, la barra de arriba se viste de fiesta con el calendario de México y las fechas especiales que SGN publica (Posadas, Navidad, Reyes…);
//   · «Tus fechas»: hasta 30 fechas propias (aniversario, cumpleaños, meta) con título, mensaje, estilo y cada cuánto se repiten. Solo las ve quien las puso y GANAN sobre las festivas;
//   · «Próximas festivas» y «Ver celebración»: de qué se trata cada fecha (qué se celebra y sus tradiciones). Aquí no hay «Recordarme»: ese botón es solo de la App 2.
// Quien entra lo decide el árbol (hoja «Fechas especiales»: Árbol Maestro del cliente o, en SGN, saas-nav-dates); sin ella Dashboard.js ni abre la pantalla y el servidor rechaza todo igual. Sin historial de cambios: son fechas personales.
// Rutas /api/my-dates/* (endDatesUsersRoutes.js, las mismas de la App). El dibujo y el conteo de las fechas viven en AppDatesCommon.js. Se carga después de Dashboard.js.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const API = '/api/my-dates';
const $ = (id) => document.getElementById(id);
const t = (key, params) => Dashboard.t(key, params);
const T = (k, p) => t(`main.myDates${k}`, p);
const lang = () => (localStorage.getItem('lang') === 'es' ? 'es' : 'en');
const D = window.AppDates.create({ t, lang, locale: () => (lang() === 'es' ? 'es-MX' : 'en-US') });
const esc = D.esc;
const ERR_KEY = { NAME: 'EName', MESSAGE: 'EMessage', STYLE: 'EStyle', REPEAT: 'ERepeat', DATE: 'EDate', LIMIT: 'ELimit', NOT_FOUND: 'ENotFound', PREF: 'EPref', RATE_LIMIT: 'ERate', FORBIDDEN: 'EForbidden', ACTION: 'EAction' };

let data = null;      // lo que dice el servidor (overview)
let loadFailed = false;

async function api(method, path, body) {
    const res = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.code || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
const errText = (err) => { const code = err && err.body && err.body.code; return ERR_KEY[code] ? T(ERR_KEY[code]) : T('ELoad'); };
const showError = (text) => { const el = $('fd-error'); if (el) { el.textContent = text || ''; el.hidden = !text; } };
const q = () => `d=${D.localDate()}&lang=${lang()}`;
const styleLook = (id) => { const s = ((data && data.styles) || []).find((x) => x.id === id); return s ? { bg: s.bg, accent: s.accent, art: s.art } : { bg: '#8A1C4A', accent: '#FFC300', art: 'confetti' }; };

async function load() {
    try { data = await api('GET', `/overview?${q()}`); loadFailed = false; showError(''); } catch (err) { loadFailed = true; showError(errText(err)); }
    render();
}
// lo que cambia contesta la pantalla completa al día
const absorb = (out) => { if (out && out.abilities) data = out; };

// ---------- celebración (ventana) ----------
function closeModal() { const m = $('fd-modal-host'); if (m) m.remove(); }
function openModal(html, label) {
    closeModal();
    const ov = document.createElement('div');
    ov.className = 'modal-overlay fd-modal'; ov.id = 'fd-modal-host';
    ov.innerHTML = `<div class="modal-panel fd-modal-panel" role="dialog" aria-modal="true" aria-label="${esc(label)}"><h3><span>${esc(label)}</span><button type="button" class="fd-modal-x" aria-label="${esc(t('home.fdSheetClose'))}"><i class="bx bx-x" aria-hidden="true"></i></button></h3>${html}</div>`;
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.fd-modal-x')) closeModal(); });
    document.body.appendChild(ov);
    return ov;
}
function ownCelebration(r) {
    const l = r.look || styleLook(r.style);
    const day = r.next || r.date;
    return { source: 'own', id: r.id, name: r.name, headline: r.name, tagline: r.message, message: r.message, bg: l.bg, accent: l.accent, art: l.art, startDate: day, endDate: day, dayIndex: 1, days: 1, unit: 'day', active: day === D.localDate(), counter: false, traditions: [] };
}
function showCelebration(c) {
    const ov = openModal(`<div class="fd-celeb">${D.celebHtml(c, D.localDate())}</div>${c.share !== false ? `<div class="fd-modal-acts"><button type="button" class="btn btn-secondary" data-go="share" data-help-key="fdShare"><i class="bx bx-share-alt" aria-hidden="true"></i> ${esc(T('CShare'))}</button></div>` : ''}`, T('CelebT'));
    const share = ov.querySelector('[data-go="share"]');
    if (share) share.addEventListener('click', async () => { const out = await D.share(c); if (out === 'copied') Dashboard.showToast(T('Shared'), 'success'); });
    const x = ov.querySelector('.fd-modal-x'); if (x) x.focus();
}
async function openCelebration(source, ref, row) {
    if (source === 'own' && row) { showCelebration(ownCelebration(row)); return; }
    try { const out = await api('GET', `/celebration?source=${encodeURIComponent(source)}&ref=${encodeURIComponent(ref)}&${q()}`); showCelebration(out.celebration); } catch (err) { Dashboard.showToast(errText(err), 'error'); }
}

// ---------- formulario ----------
const emptyDraft = () => ({ name: '', message: '', date: D.localDate(), repeat: 'yearly', style: 'fiesta' });
const draftOf = (r) => ({ name: r.name, message: r.message || '', date: r.date, repeat: r.repeat, style: r.style });
function previewOf(draft) {
    const l = styleLook(draft.style);
    return D.heroHtml({ source: 'own', name: draft.name || T('PrevTitle'), headline: draft.name || T('PrevTitle'), tagline: draft.message, bg: l.bg, accent: l.accent, art: l.art, startDate: draft.date || D.localDate(), counter: false, active: false, days: 1 }, D.localDate());
}
function openForm(row) {
    const draft = row ? draftOf(row) : emptyDraft();
    const lim = data.limits;
    const hint = () => T(draft.repeat === 'once' ? 'HOnce' : draft.repeat === 'monthly' ? 'HMonthly' : 'HYearly');
    const ov = openModal(`        <div class="fd-prev" id="fd-prev" aria-live="polite">${previewOf(draft)}</div>
        <div class="admin-form-grid fd-form">
            <div class="admin-field admin-field-full"><label for="fd-name">${esc(T('FTitle'))}</label><input id="fd-name" type="text" maxlength="${esc(lim.nameMax)}" autocomplete="off" placeholder="${esc(T('FTitlePh'))}" value="${esc(draft.name)}"></div>
            <div class="admin-field admin-field-full"><label for="fd-msg">${esc(T('FMsg'))}</label><textarea id="fd-msg" rows="2" maxlength="${esc(lim.messageMax)}" placeholder="${esc(T('FMsgPh'))}">${esc(draft.message)}</textarea></div>
            <div class="admin-field"><label for="fd-date">${esc(T('FDate'))}</label><input id="fd-date" type="date" value="${esc(draft.date)}"></div>
            <div class="admin-field"><label for="fd-repeat">${esc(T('FRepeat'))}</label><select id="fd-repeat">${['yearly', 'monthly', 'once'].map((r) => `<option value="${r}"${draft.repeat === r ? ' selected' : ''}>${esc(D.repeatName(r))}</option>`).join('')}</select></div>
            <p class="admin-hint admin-field-full" id="fd-hint">${esc(hint())}</p>
            <div class="admin-field admin-field-full"><label>${esc(T('FStyle'))}</label><div class="fd-chips" id="fd-styles" data-help-key="fdStyle">${window.AppDates.STYLE_IDS.map((id) => `<button type="button" class="fd-chip" data-style="${id}" aria-pressed="${draft.style === id}">${esc(D.styleName(id))}</button>`).join('')}</div></div>
        </div>
        <div class="admin-error" id="fd-form-error" role="alert" hidden></div>
        <div class="fd-modal-acts"><button type="button" class="btn" id="fd-save" data-help-key="fdSave"><i class="bx bx-check" aria-hidden="true"></i> ${esc(T('Save'))}</button><button type="button" class="btn btn-secondary" id="fd-cancel">${esc(t('main.cliCancelDialog'))}</button></div>`, T(row ? 'EditT' : 'NewT'));
    const keep = () => {
        draft.name = $('fd-name').value; draft.message = $('fd-msg').value; draft.date = $('fd-date').value; draft.repeat = $('fd-repeat').value;
        $('fd-prev').innerHTML = previewOf(draft); $('fd-hint').textContent = hint();
    };
    ov.addEventListener('input', keep); ov.addEventListener('change', keep);
    $('fd-styles').addEventListener('click', (e) => {
        const b = e.target.closest('[data-style]');
        if (!b) return;
        draft.style = b.dataset.style;
        ov.querySelectorAll('#fd-styles [data-style]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.style === draft.style)));
        keep();
    });
    $('fd-cancel').addEventListener('click', closeModal);
    $('fd-save').addEventListener('click', async () => {
        keep();
        const btn = $('fd-save'); btn.disabled = true;
        const body = { name: draft.name, message: draft.message, date: draft.date, repeat: draft.repeat, style: draft.style, d: D.localDate(), lang: lang() };
        try {
            const out = row ? await api('PUT', `/${row.id}`, body) : await api('POST', '', body);
            absorb(out); closeModal(); render(); Dashboard.showToast(T('Saved'), 'success'); refreshBar();
        } catch (err) {
            btn.disabled = false;
            const e = $('fd-form-error'); if (e) { e.textContent = errText(err); e.hidden = false; }
        }
    });
    $('fd-name').focus();
}

// ---------- acciones ----------
// la barra de arriba vuelve a preguntar «qué se celebra hoy» (una fecha propia puede cambiarla)
const refreshBar = () => { if (window.WebCelebration) window.WebCelebration.refresh(); };
async function setFestive(on) {
    try { absorb(await api('PUT', '/prefs', { festiveOn: on, d: D.localDate(), lang: lang() })); render(); refreshBar(); } catch (err) { Dashboard.showToast(errText(err), 'error'); render(); }
}
async function remove(r) {
    if (!(await Dashboard.confirm(T('DelAsk', { name: r.name })))) return;
    try { absorb(await api('DELETE', `/${r.id}`, { d: D.localDate(), lang: lang() })); render(); Dashboard.showToast(T('Deleted'), 'success'); refreshBar(); } catch (err) { Dashboard.showToast(errText(err), 'error'); await load(); }
}

// ---------- la pantalla ----------
function ownCard(r) {
    const l = r.look || styleLook(r.style);
    const when = r.next ? D.longDate(r.next) : D.longDate(r.date);
    return `<article class="fd-own-card" data-id="${esc(r.id)}">
        <div class="fd-own-head"><span class="fd-swatch" style="--fb:${esc(l.bg)};--fa:${esc(l.accent)}" aria-hidden="true"></span><div class="fd-own-main"><b>${esc(r.name)}</b><small>${esc(`${D.repeatName(r.repeat)} · ${when}`)}</small></div></div>
        ${r.message ? `<p class="fd-own-msg">${esc(r.message)}</p>` : ''}
        <div class="fd-own-acts"><button type="button" class="btn btn-secondary" data-act="see" data-help-key="fdSee"><i class="bx bx-show" aria-hidden="true"></i> ${esc(T('See'))}</button><button type="button" class="btn btn-secondary" data-act="edit" data-help-key="fdEdit"><i class="bx bx-edit" aria-hidden="true"></i> ${esc(T('Edit'))}</button><button type="button" class="btn btn-secondary" data-act="delete" data-help-key="fdDelete"><i class="bx bx-trash" aria-hidden="true"></i> ${esc(T('Delete'))}</button></div>
    </article>`;
}
function render() {
    const root = $('fd-root');
    if (!root) return;
    if (!data) { root.innerHTML = loadFailed ? `<button type="button" class="btn" id="fd-retry">${esc(T('Retry'))}</button>` : ''; const rb = $('fd-retry'); if (rb) rb.addEventListener('click', load); return; }
    const lim = data.limits;
    const own = data.own;
    const cur = data.hero && data.hero.current && data.hero.today === D.localDate() ? data.hero.current : null;
    const full = own.length >= lim.max;
    root.innerHTML = `
        ${cur ? `<button type="button" class="fd-today" data-act="today" data-help-key="fdSee">${D.heroHtml(cur, D.localDate())}</button>` : ''}
        <section class="fd-box fd-auto"><div class="fd-auto-row"><div class="fd-auto-text"><h3>${esc(T('AutoT'))}</h3><p>${esc(T('AutoS'))}</p>${data.festiveOn ? '' : `<p class="fd-off">${esc(T('AutoOff'))}</p>`}</div>
            <button type="button" class="fd-switch" role="switch" aria-checked="${data.festiveOn}" aria-label="${esc(T('AutoAria'))}" data-act="switch" data-help-key="fdAutoSwitch"><i aria-hidden="true"></i></button></div></section>
        <section class="fd-box"><div class="fd-box-head"><div><h3>${esc(T('MineT'))} <span class="fd-count">${esc(T('MineCount', { n: own.length, max: lim.max }))}</span></h3><p>${esc(T('MineS'))}</p></div>
            <button type="button" class="btn" data-act="add" data-help-key="fdAdd"><i class="bx bx-plus" aria-hidden="true"></i> ${esc(T('Add'))}</button></div>
            ${own.length ? `<div class="fd-own-grid">${own.map(ownCard).join('')}</div>` : `<p class="fd-empty">${esc(T('MineEmpty'))}</p>`}</section>
        ${data.festive.length ? `<section class="fd-box"><h3>${esc(T('UpT'))}</h3><div class="fd-ups">${data.festive.map((x, i) => `<button type="button" class="fd-up" data-act="up" data-i="${i}" data-help-key="fdUpcoming"><span class="fd-up-main"><b>${esc(x.name)}</b><small>${esc(D.rangeText(x.start, x.end))}</small></span>${x.today ? `<span class="fd-tag">${esc(T('Today'))}</span>` : x.tomorrow ? `<span class="fd-tag">${esc(T('Tomorrow'))}</span>` : ''}<i class="bx bx-chevron-right" aria-hidden="true"></i></button>`).join('')}</div></section>` : ''}`;
    const addBtn = root.querySelector('[data-act="add"]');
    if (full && addBtn) addBtn.setAttribute('aria-disabled', 'true');
}
function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el || !data) return;
    const act = el.dataset.act;
    const card = el.closest('.fd-own-card');
    const row = card ? data.own.find((r) => String(r.id) === card.dataset.id) : null;
    if (act === 'switch') { el.disabled = true; setFestive(!data.festiveOn); }
    else if (act === 'add') { if (data.own.length >= data.limits.max) { Dashboard.showToast(T('Full', { max: data.limits.max }), 'info'); return; } openForm(null); }
    else if (act === 'edit' && row) openForm(row);
    else if (act === 'delete' && row) remove(row);
    else if (act === 'see' && row) openCelebration('own', row.id, row);
    else if (act === 'today') { const c = data.hero.current; openCelebration(c.source, c.source === 'own' ? c.id : c.key, c.source === 'own' ? data.own.find((r) => r.id === c.id) : null); }
    else if (act === 'up') { const x = data.festive[Number(el.dataset.i)]; if (x) openCelebration(x.source, x.key); }
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        $('fd-root').addEventListener('click', onClick);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('fd-modal-host')) load(); });
        await load();
    } catch (err) {
        console.error('Fechas especiales failed to initialize:', err);
    }
})();
})();
