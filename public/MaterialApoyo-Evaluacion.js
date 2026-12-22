// ---------------------------------------------------------------------------
// Material de apoyo › «Mis evaluaciones» (Daniel, maqueta «Material de apoyo por acceso» 2026-12-02; construido 2026-12-23): lo que cada persona debe (o puede) revisar al recibir un acceso nuevo: la ficha de la pantalla que escribió SGN y la evaluación de 15 preguntas
// (se aprueba con 15 de 15; se puede repetir sin límite y las preguntas y opciones cambian de lugar cada vez). Quien administra la compañía ve a todas las personas (puede cambiar si es obligatoria y dispensar con su motivo); quien tiene gente a su cargo ve a su gente.
// TODO está APAGADO por omisión: con las evaluaciones apagadas esta pantalla solo lo dice. Las respuestas correctas nunca llegan al navegador antes de calificar.
// Datos: /api/business/material-eval/* (server.js → materialEvalRoutes.js). El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/business/material-eval';
const M = window.MaterialMarco;
const t = (key, params) => Dashboard.t(key, params);
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const nameOf = (label) => (label ? (isEn() ? (label.en || label.es) : label.es) : '');
const dateOf = (iso) => { const d = new Date(iso); return !iso || Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(isEn() ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', year: 'numeric' }); };
const state = { loaded: false, data: { enabled: false, items: [], canManage: false, hasTeam: false, total: 15, passScore: 15 }, tab: 'mine', sel: null, sheet: null, attempt: null, answers: {}, result: null, team: null, teamFilter: 'all', teamQ: '', busy: false, error: '' };

async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function explain(err) {
    const code = err && err.body && err.body.code;
    if (err && (err.status === 429 || code === 'RATE_LIMIT')) return t('main.evErr_RATE_LIMIT');
    if (err && err.status === 403) return t('main.evErr_FORBIDDEN');
    const key = `main.evErr_${code}`;
    const text = t(key);
    return text === key ? t('main.evErr_default') : text;
}

// ---- modos y estados ---------------------------------------------------------------------------------------------------------------------------------------------
const locks = (it) => it.status === 'pending' && it.published && (it.mode === 'screen' || it.mode === 'system');
function badge(it) {
    if (it.status === 'passed') return { cls: 'ok', icon: 'bx-check-circle', text: t('main.evBadgePassed') };
    if (it.status === 'dispensed') return { cls: 'ok', icon: 'bx-shield-check', text: t('main.evBadgeDispensed') };
    if (it.mode === 'system') return { cls: 'req', icon: 'bx-lock-alt', text: t('main.evBadgeSystem') };
    if (it.mode === 'screen') return { cls: 'req', icon: 'bx-lock-alt', text: t('main.evBadgeScreen') };
    return { cls: '', icon: 'bx-bookmark', text: t('main.evBadgeOptional') };
}
const tag = (b) => `<span class="mp-tag ${b.cls}"><i class="bx ${b.icon}" aria-hidden="true"></i> ${esc(b.text)}</span>`;
const findItem = (href) => state.data.items.find((i) => i.href === href) || null;

// ---- piezas ------------------------------------------------------------------------------------------------------------------------------------------------------
const route = (parts) => M.routeHtml(parts, 'evRuta');
function errorHtml() { return state.error ? `<p class="admin-error" role="alert">${esc(state.error)}</p>` : ''; }
function tabsHtml() {
    if (!state.data.enabled || (!state.data.canManage && !state.data.hasTeam)) return '';
    const tab = (id, key) => `<button type="button" class="mp-door${state.tab === id ? ' on' : ''}" data-ev-tab="${id}"${state.tab === id ? ' aria-current="page"' : ''} data-help-key="evTab_${id}"><span>${esc(t(key))}</span></button>`;
    return `<nav class="mp-doors ev-tabs" aria-label="${esc(t('main.evTabs'))}">${tab('mine', 'main.evTabMine')}${tab('team', 'main.evTabTeam')}</nav>`;
}

// «Mis revisiones»: la lista de lo mío, lo pendiente primero
function listHtml() {
    if (!state.data.enabled) return `<div class="ev-empty" data-help-key="evApagada"><i class="bx bx-power-off" aria-hidden="true"></i><p>${esc(t('main.evOff'))}</p></div>`;
    const items = state.data.items;
    if (!items.length) return `<div class="ev-empty" data-help-key="evVacia"><i class="bx bx-check-shield" aria-hidden="true"></i><p>${esc(t('main.evNone'))}</p></div>`;
    const pend = items.filter((i) => i.status === 'pending');
    const done = items.filter((i) => i.status !== 'pending');
    const card = (it) => {
        const b = badge(it);
        const sub = it.status === 'passed' ? t('main.evPassedOn', { date: dateOf(it.passedAt) }) : it.status === 'dispensed' ? t('main.evDispensedOn', { date: dateOf(it.dispensedAt) }) : (it.published ? t('main.evGivenOn', { date: dateOf(it.grantedAt) }) : t('main.evNoSheetYet'));
        return `<button type="button" class="mp-card ev-card${locks(it) ? ' locked' : ''}" data-ev-open="${esc(it.href)}" data-help-key="evTarjeta"><b><i class="bx ${locks(it) ? 'bx-lock-alt' : 'bx-task'}" aria-hidden="true"></i><span>${esc(nameOf(it.label))}</span></b><small>${esc(sub)}</small>${tag(b)}</button>`;
    };
    return `${pend.length ? `<h4 class="ev-h">${esc(t('main.evPending', { n: pend.length }))}</h4><div class="mp-cards">${pend.map(card).join('')}</div>` : `<p class="admin-hint ev-allgood"><i class="bx bx-check-circle" aria-hidden="true"></i> ${esc(t('main.evAllGood'))}</p>`}
        ${done.length ? `<h4 class="ev-h">${esc(t('main.evDone', { n: done.length }))}</h4><div class="mp-cards">${done.map(card).join('')}</div>` : ''}`;
}

// La ficha de una pantalla: lo que escribió SGN y el botón de empezar
function fichaHtml() {
    const it = state.sel; const sh = state.sheet;
    const b = badge(it);
    const summary = sh ? ((isEn() && sh.summary.en) || sh.summary.es) : '';
    const parts = [{ label: t('menu.catMaterialApoyoEvaluacion'), attr: 'data-ev-home' }, { label: nameOf(it.label) }];
    const canStart = it.status === 'pending' && it.published;
    const open = it.status === 'pending' && !locks(it) ? `<a class="btn btn-secondary" href="MaterialApoyo-PorPantalla.html#pantalla=${encodeURIComponent(it.href)}" data-help-key="evRecorrido">${esc(t('main.evTourLink'))}</a>` : '';
    const goOn = it.status !== 'pending' ? `<a class="btn" href="${esc(it.href)}" data-help-key="evSeguir">${esc(t('main.evKeepWorking'))}</a>` : '';
    return `<article class="mp-view ev-view">${route(parts)}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx ${locks(it) ? 'bx-lock-alt' : 'bx-task'}"></i></span><div class="mp-ftitle"><h3>${esc(nameOf(it.label))}</h3>${tag(b)}</div></header>
        ${locks(it) ? `<p class="pa-lockmsg"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t(it.mode === 'system' ? 'main.evLockedSystem' : 'main.evLockedScreen'))}</p>` : ''}
        <h4 class="ev-h">${esc(t('main.evSheetTitle'))}</h4>
        <p class="mp-lead ev-summary" data-help-key="evFicha">${esc(summary || t('main.evNoSummary'))}</p>
        ${it.status === 'passed' ? `<p class="admin-hint">${esc(t('main.evPassedNote', { score: it.bestScore, total: state.data.total }))}</p>` : ''}
        ${it.status === 'dispensed' ? `<p class="admin-hint">${esc(t('main.evDispensedNote', { who: it.dispensedBy, why: it.dispensedReason }))}</p>` : ''}
        ${errorHtml()}
        <div class="mp-navrow">${canStart ? `<button type="button" class="btn" data-ev-start data-help-key="evEmpezar"${state.busy ? ' disabled' : ''}>${esc(t('main.evStart', { n: state.data.total }))}</button>` : ''}${open}${goOn}</div>
    </article>`;
}

// La evaluación: las 15 preguntas, una sola pantalla y un solo botón
function quizHtml() {
    const a = state.attempt; const it = state.sel;
    const answered = Object.keys(state.answers).length;
    const parts = [{ label: t('menu.catMaterialApoyoEvaluacion'), attr: 'data-ev-home' }, { label: nameOf(it.label), attr: `data-ev-open="${esc(it.href)}"` }, { label: t('main.evQuizCrumb') }];
    const qs = a.questions.map((q) => `<fieldset class="ev-qcard" data-help-key="evPregunta"><legend><span class="ev-qnum">${q.n}</span> ${esc(q.text)}</legend>${q.options.map((o) => `<label class="ev-choice"><input type="radio" name="evq${q.id}" value="${o.i}" data-ev-q="${q.id}"${state.answers[q.id] === o.i ? ' checked' : ''}><span>${esc(o.text)}</span></label>`).join('')}</fieldset>`).join('');
    return `<article class="mp-view ev-view">${route(parts)}
        <header class="mp-fhead"><span class="mp-badge" aria-hidden="true"><i class="bx bx-task"></i></span><div class="mp-ftitle"><h3>${esc(t('main.evQuizTitle', { name: nameOf(it.label) }))}</h3></div></header>
        <p class="admin-hint">${esc(t('main.evQuizHint', { n: a.total, pass: a.passScore }))}</p>
        <div class="ev-qlist">${qs}</div>
        ${errorHtml()}
        <div class="ev-bar" role="status"><span id="ev-count">${esc(t('main.evAnswered', { done: answered, total: a.total }))}</span>
            <button type="button" class="btn btn-secondary" data-ev-open="${esc(it.href)}">${esc(t('main.evLeave'))}</button>
            <button type="button" class="btn" data-ev-grade id="ev-grade" data-help-key="evCalificar"${answered === a.total && !state.busy ? '' : ' disabled'}>${esc(t('main.evGrade'))}</button></div>
    </article>`;
}

// El resultado: aprobó (15 de 15) o cuáles repasar
function resultHtml() {
    const r = state.result; const it = state.sel;
    const parts = [{ label: t('menu.catMaterialApoyoEvaluacion'), attr: 'data-ev-home' }, { label: nameOf(it.label), attr: `data-ev-open="${esc(it.href)}"` }, { label: t('main.evResultCrumb') }];
    if (r.passed) {
        return `<article class="mp-view ev-view">${route(parts)}<div class="ev-result ok" role="status" data-help-key="evResultado"><i class="bx bx-party" aria-hidden="true"></i><h3>${esc(t('main.evPassedTitle'))}</h3><p>${esc(t('main.evScore', { score: r.score, total: r.total }))}</p><p class="admin-hint">${esc(t('main.evPassedMsg'))}</p></div>
            <div class="mp-navrow"><a class="btn" href="${esc(it.href)}" data-help-key="evSeguir">${esc(t('main.evKeepWorking'))}</a><button type="button" class="btn btn-secondary" data-ev-home>${esc(t('main.evBackList'))}</button></div></article>`;
    }
    return `<article class="mp-view ev-view">${route(parts)}<div class="ev-result bad" role="status" data-help-key="evResultado"><i class="bx bx-refresh" aria-hidden="true"></i><h3>${esc(t('main.evFailTitle'))}</h3><p>${esc(t('main.evScore', { score: r.score, total: r.total }))}</p><p class="admin-hint">${esc(t('main.evFailMsg', { pass: state.data.passScore, list: r.wrong.join(', ') }))}</p></div>
        ${errorHtml()}<div class="mp-navrow"><button type="button" class="btn" data-ev-start data-help-key="evReintentar"${state.busy ? ' disabled' : ''}>${esc(t('main.evRetry'))}</button><button type="button" class="btn btn-secondary" data-ev-open="${esc(it.href)}">${esc(t('main.evBackSheet'))}</button></div></article>`;
}

// «Mi equipo»: lo que ve la administración (toda la compañía) o el jefe directo (su gente)
const MODE_TEXT = { optional: 'main.evBadgeOptional', screen: 'main.evBadgeScreen', system: 'main.evBadgeSystem' };
function teamRows() {
    const q = state.teamQ.trim().toLowerCase();
    return (state.team.rows || []).filter((r) => (state.teamFilter === 'all' || r.status === state.teamFilter) && (!q || `${r.person} ${nameOf(r.label)}`.toLowerCase().includes(q)));
}
function teamHtml() {
    if (!state.team) return `<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.evLoading'))}</p>`;
    const rows = teamRows();
    const manage = state.team.canManage;
    const filters = ['all', 'pending', 'passed', 'dispensed'].map((f) => `<option value="${f}"${state.teamFilter === f ? ' selected' : ''}>${esc(t(`main.evFilter_${f}`))}</option>`).join('');
    const body = rows.length ? rows.map((r, i) => {
        const b = badge(r);
        const acts = manage && r.status === 'pending'
            ? `<select class="ev-mode-sel" data-ev-mode="${i}" aria-label="${esc(t('main.evModeLabel'))}" data-help-key="evModo">${['optional', 'screen', 'system'].map((m) => `<option value="${m}"${r.mode === m ? ' selected' : ''}>${esc(t(MODE_TEXT[m]))}</option>`).join('')}</select><button type="button" class="btn btn-secondary ev-mini" data-ev-dispense="${i}" data-help-key="evDispensar">${esc(t('main.evDispense'))}</button>`
            : '';
        return `<tr><td>${esc(r.person)}</td><td>${esc(nameOf(r.label))}</td><td>${tag(b)}</td><td>${r.bestScore} / ${state.data.total}</td><td>${r.attempts}</td><td><div class="ev-acts">${acts}${manage ? `<button type="button" class="btn btn-secondary ev-mini" data-ev-hist="${i}" data-help-key="evHistorial">${esc(t('main.evHistory'))}</button>` : ''}</div></td></tr>`;
    }).join('') : `<tr><td colspan="6" class="ev-none">${esc(t('main.evTeamNone'))}</td></tr>`;
    return `<div class="ev-teambar"><input class="so-fld" type="search" id="ev-tq" value="${esc(state.teamQ)}" placeholder="${esc(t('main.evTeamSearch'))}" aria-label="${esc(t('main.evTeamSearch'))}" data-help-key="evBuscar"><select id="ev-tf" aria-label="${esc(t('main.evFilterLabel'))}" data-help-key="evFiltro">${filters}</select></div>
        <div class="data-table-wrapper ev-teamwrap" data-help-key="evTabla"><table class="data-table ev-table"><thead><tr><th>${esc(t('main.evColPerson'))}</th><th>${esc(t('main.evColScreen'))}</th><th>${esc(t('main.evColState'))}</th><th>${esc(t('main.evColBest'))}</th><th>${esc(t('main.evColTries'))}</th><th>${esc(t('main.colActions'))}</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function render() {
    const root = $('ev-root');
    let body;
    if (state.tab === 'team') body = teamHtml();
    else if (state.sel && state.attempt && !state.result) body = quizHtml();
    else if (state.sel && state.result) body = resultHtml();
    else if (state.sel) body = fichaHtml();
    else body = `${errorHtml()}${listHtml()}`;
    root.innerHTML = `<section class="mp-top ev-top" data-help-key="evPagina">${M.doorsHtml('cat-material-apoyo-evaluacion')}
        <div class="mp-head"><h2>${esc(t('menu.catMaterialApoyoEvaluacion'))}</h2><p class="admin-hint">${esc(t('main.evLead'))}</p></div>
        ${tabsHtml()}<div class="ev-body" id="ev-body">${body}</div></section>`;
}

// ---- acciones ----------------------------------------------------------------------------------------------------------------------------------------------------
async function loadMine() {
    try { state.data = await call('GET', `${API}/me`); state.error = ''; } catch (err) { state.error = explain(err); }
}
async function openItem(href) {
    const it = findItem(href);
    if (!it) { state.sel = null; render(); return; }
    state.sel = it; state.sheet = null; state.attempt = null; state.result = null; state.answers = {}; state.error = ''; state.tab = 'mine';
    try { state.sheet = (await call('GET', `${API}/sheet?href=${encodeURIComponent(href)}`)).sheet; } catch (err) { state.error = explain(err); }
    history.replaceState(null, '', `${location.pathname}#href=${encodeURIComponent(href)}`);
    render();
}
function goHome() { state.sel = null; state.sheet = null; state.attempt = null; state.result = null; state.error = ''; state.tab = 'mine'; history.replaceState(null, '', location.pathname); render(); }
async function startQuiz() {
    if (state.busy || !state.sel) return;
    state.busy = true; state.error = ''; render();
    try {
        state.attempt = await call('POST', `${API}/attempt`, { href: state.sel.href, lang: isEn() ? 'en' : 'es' });
        state.answers = {}; state.result = null;
    } catch (err) { state.error = explain(err); }
    state.busy = false; render();
    if (state.attempt) window.scrollTo({ top: 0 });
}
async function grade() {
    if (state.busy || !state.attempt) return;
    state.busy = true; state.error = ''; render();
    try {
        state.result = await call('POST', `${API}/attempt/${state.attempt.attemptId}/submit`, { answers: state.answers });
        state.attempt = null;
        await loadMine(); // el estado de la persona cambió (aprobó): se lee de nuevo
        const fresh = findItem(state.sel.href); if (fresh) state.sel = fresh;
    } catch (err) { state.error = explain(err); }
    state.busy = false; render();
    window.scrollTo({ top: 0 });
}
async function loadTeam() {
    state.team = null; render();
    try { state.team = await call('GET', `${API}/team`); } catch (err) { state.team = { rows: [], canManage: false }; state.error = explain(err); }
    render();
}
function modal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    return { overlay, close, $: (s) => overlay.querySelector(s) };
}
function openDispense(row) {
    const m = modal(`<h3>${esc(t('main.evDispTitle', { name: nameOf(row.label) }))}</h3><p class="exp-note">${esc(t('main.evDispText', { person: row.person }))}</p>
        <p class="admin-error" id="ev-d-err" role="alert" hidden></p>
        <div class="admin-field"><label for="ev-d-why">${esc(t('main.evDispReason'))}</label><textarea id="ev-d-why" rows="3" maxlength="200" autocomplete="off"></textarea></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ev-d-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="ev-d-yes" data-help-key="evDispensar">${esc(t('main.evDispense'))}</button></div>`);
    m.$('#ev-d-no').addEventListener('click', m.close);
    m.$('#ev-d-why').focus();
    m.$('#ev-d-yes').addEventListener('click', async () => {
        const reason = m.$('#ev-d-why').value.trim();
        if (reason.length < 3) { const e = m.$('#ev-d-err'); e.textContent = t('main.evErr_EV_REASON'); e.hidden = false; return; }
        m.$('#ev-d-yes').disabled = true;
        try { await call('POST', `${API}/dispense`, { userId: row.userId, href: row.href, reason }); m.close(); Dashboard.showToast(t('main.evDone_dispensed'), 'success'); await loadTeam(); } catch (err) { const e = m.$('#ev-d-err'); e.textContent = explain(err); e.hidden = false; m.$('#ev-d-yes').disabled = false; }
    });
}
async function openHistory(row) {
    let events = [];
    try { events = (await call('GET', `${API}/history?userId=${row.userId}&href=${encodeURIComponent(row.href)}`)).events || []; } catch (err) { Dashboard.showToast(explain(err), 'error'); return; }
    const label = (e) => { const key = `main.evEvt_${e.event}`; const text = t(key); return text === key ? e.event : text; };
    const m = modal(`<h3>${esc(t('main.evHistTitle', { name: nameOf(row.label), person: row.person }))}</h3>
        <ul class="ev-hist">${events.length ? events.map((e) => `<li><b>${esc(label(e))}</b>${e.note ? ` · ${esc((e.event === 'mode' || e.event === 'offered') ? t(MODE_TEXT[e.note] || 'main.evBadgeOptional') : e.note)}` : ''}<small>${esc(dateOf(e.at))}${e.actor ? ` · ${esc(e.actor)}` : ''}</small></li>`).join('') : `<li>${esc(t('main.evHistNone'))}</li>`}</ul>
        <div class="admin-form-actions"><button type="button" class="btn" id="ev-h-close">${esc(t('main.evClose'))}</button></div>`);
    m.$('#ev-h-close').addEventListener('click', m.close);
}

// ---- eventos -----------------------------------------------------------------------------------------------------------------------------------------------------
document.addEventListener('click', (event) => {
    const root = $('ev-root');
    if (!root || !event.target.closest || !root.contains(event.target)) return;
    const el = (sel) => event.target.closest(sel);
    if (el('[data-ev-home]')) { goHome(); return; }
    const open = el('[data-ev-open]'); if (open) { openItem(open.dataset.evOpen); return; }
    const tab = el('[data-ev-tab]');
    if (tab) { state.tab = tab.dataset.evTab; state.error = ''; if (state.tab === 'team') loadTeam(); else goHome(); return; }
    if (el('[data-ev-start]')) { startQuiz(); return; }
    if (el('[data-ev-grade]')) { grade(); return; }
    const disp = el('[data-ev-dispense]'); if (disp) { const row = teamRows()[Number(disp.dataset.evDispense)]; if (row) openDispense(row); return; }
    const hist = el('[data-ev-hist]'); if (hist) { const row = teamRows()[Number(hist.dataset.evHist)]; if (row) openHistory(row); }
});
document.addEventListener('change', async (event) => {
    const root = $('ev-root');
    if (!root || !event.target || !root.contains(event.target)) return;
    const radio = event.target.closest && event.target.closest('[data-ev-q]');
    if (radio) {
        state.answers[radio.dataset.evQ] = Number(radio.value);
        const n = Object.keys(state.answers).length;
        const c = $('ev-count'); if (c) c.textContent = t('main.evAnswered', { done: n, total: state.attempt.total });
        const g = $('ev-grade'); if (g) g.disabled = n !== state.attempt.total || state.busy;
        return;
    }
    if (event.target.id === 'ev-tf') { state.teamFilter = event.target.value; render(); return; }
    const modeSel = event.target.closest && event.target.closest('[data-ev-mode]');
    if (modeSel) {
        const row = teamRows()[Number(modeSel.dataset.evMode)];
        if (!row) return;
        try { await call('POST', `${API}/mode`, { userId: row.userId, hrefs: [row.href], mode: modeSel.value }); Dashboard.showToast(t('main.evDone_mode'), 'success'); await loadTeam(); } catch (err) { Dashboard.showToast(explain(err), 'error'); await loadTeam(); }
    }
});
document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'ev-tq') { state.teamQ = event.target.value; const pos = event.target.selectionStart; render(); const q = $('ev-tq'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch { /* sin selección */ } } }
});
document.addEventListener('dashboard:language-changed', () => { if (state.sel && state.attempt) { /* el intento ya trae sus textos en el idioma en que empezó */ } render(); });

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await loadMine();
        state.loaded = true;
        const h = new URLSearchParams(String(location.hash || '').replace(/^#/, '')).get('href');
        if (h && findItem(h)) await openItem(h); else render();
    } catch (err) {
        console.error('Evaluations screen failed to initialize:', err);
    }
})();
})();
