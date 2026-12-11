// ---------------------------------------------------------------------------
// TI › Implementación Inicial › Modelo de la compañía (pieza 1, solo consulta). La compañía vista como un MODELO de fichas conectadas (sitios, centros de costos, puestos, personas y activos): de qué depende cada ficha, a qué afecta y qué piezas
// sueltas detecta el sistema (con su gravedad: crítico = impediría operar, menor = se puede aceptar con una nota). No cambia nada: sirve igual para una compañía que ya opera, una que se implementa y una ya liberada. Se vuelve a calcular en cada lectura.
// Datos: GET /api/business/implementation/model (server.js → getImplementationModel en db.js; las reglas están en MODEL_RULES). La idea completa: maqueta «Modelo vivo de la compañía» (Daniel, 2026-12-03).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/implementation/model';
const $ = (id) => document.getElementById(id);
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TYPES = ['site', 'costCenter', 'position', 'person', 'asset'];
let data = null;
const view = { type: 'site', issuesOnly: false, selected: '' };
const day = (at) => { const d = new Date(`${String(at).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); };

async function post(path, body) {
    const res = await fetch(path, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; throw err; }
    return out;
}
function explain(err) {
    const key = `main.implFinishErr_${err.body && err.body.code}`;
    const text = Dashboard.t(key);
    return text !== key ? text : t('main.implFinishErr_default');
}
async function getJson(path) {
    const res = await fetch(path, { credentials: 'include', cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || 'request failed');
    return body;
}
const ruleSeverity = (rule) => ((data.pending.find((g) => g.rule === rule) || {}).severity) || 'minor';
const fichaSeverity = (f) => (f.issues.some((r) => ruleSeverity(r) === 'critical') ? 'critical' : (f.issues.length ? 'minor' : 'ok'));
const SEV_CHIP = { critical: 'rejected', minor: 'pending', ok: 'approved' };
const sevChip = (sev) => `<span class="exp-chip exp-chip-${SEV_CHIP[sev]}">${esc(t(sev === 'ok' ? 'main.imodStateOk' : `main.imodSev_${sev}`))}</span>`;
const kind = (type) => t(`main.imodKind_${type}`);
const keyOf = (type, f) => `${type}:${f.id}`;
const dependName = (d) => (d.missing ? t('main.imodMissing') : (d.name || t('main.imodPlaced'))); // el lugar del Layout no trae nombre: si está, se dice «colocado»
const dependText = (d) => `${kind(d.type)}: ${dependName(d)}`;

function head() {
    const stage = data.stage;
    return `<div class="impl-head"><div><h3>${esc(t('main.imodTitle', { client: data.clientName || '' }))}</h3>
        <span class="impl-sub">${esc(t('main.imodSub'))}</span><span class="impl-sub">${esc(t(`main.imodStageHint_${stage}`))}</span>${data.release && data.release.releasedAt ? `<span class="impl-sub">${esc(t('main.relReleasedOn', { date: day(data.release.releasedAt) }))}</span>` : ''}</div>
        <div><span class="exp-chip exp-chip-${stage === 'released' ? 'approved' : (stage === 'implementing' || stage === 'contracted' ? 'negotiating' : 'cancelled')}">${esc(t(`main.imodStage_${stage}`))}</span></div></div>`;
}
function kpis() {
    const impl = data.implementation;
    const levelName = impl && impl.currentKey ? t(`menu.implLevel_${impl.currentKey}`) : '—';
    const tot = data.totals;
    return `<div class="impl-kpis imod-kpis" data-help-key="imodKpis">
        <div class="impl-kpi"><b>${impl ? `${impl.progress}%` : '—'}</b><span>${esc(t('main.imodKpiProgress'))}</span></div>
        <div class="impl-kpi"><b>${esc(levelName)}</b><span>${esc(t('main.imodKpiLevel'))}</span></div>
        <div class="impl-kpi"><b>${tot.critical + tot.minor}</b><span>${esc(t('main.imodKpiPending'))} · ${esc(t('main.imodCritical', { n: tot.critical }))} · ${esc(t('main.imodMinor', { n: tot.minor }))}</span></div>
        <div class="impl-kpi"><b>${data.fichasTotal}</b><span>${esc(t('main.imodKpiFichas'))}</span></div></div>`;
}
function levels() {
    const rows = data.levels.map((l) => {
        const warn = l.warnings ? `<span class="exp-chip exp-chip-pending">${esc(t(l.warnings === 1 ? 'main.imodWarn1' : 'main.imodWarnN', { n: l.warnings }))}</span>` : '';
        const tone = { done: 'approved', current: 'negotiating', locked: 'cancelled', na: 'cancelled' }[l.state];
        return `<li class="imod-level imod-level-${l.state}"><span>${esc(t(`menu.implLevel_${l.key}`))}</span><span class="imod-level-chips"><span class="exp-chip exp-chip-${tone}">${esc(t(`main.implState_${l.state}`))}</span>${warn}</span></li>`;
    }).join('');
    return `<div class="impl-card" data-help-key="imodLevels"><h4>${esc(t('main.imodLevelsTitle'))}</h4>${rows ? `<ul class="imod-levels">${rows}</ul><p class="impl-sub">${esc(t('main.imodLevelsNote'))}</p>` : `<p class="impl-empty">${esc(t('main.imodLevelsNone'))}</p>`}</div>`;
}
function fichasList() {
    const all = data.fichas[view.type] || [];
    const list = view.issuesOnly ? all.filter((f) => f.issues.length) : all;
    const total = data.counts[view.type];
    const tabs = TYPES.map((type) => `<button type="button" class="imod-tab${type === view.type ? ' is-active' : ''}" data-imod-type="${type}">${esc(t(`main.imodType_${type}`))} <small>${data.counts[type]}</small></button>`).join('');
    const rows = list.map((f) => {
        const sev = fichaSeverity(f);
        const key = keyOf(view.type, f);
        const deps = f.dependsOn.slice(0, 2).map(dependText).join(' · ');
        return `<button type="button" class="imod-row${key === view.selected ? ' is-selected' : ''}" data-imod-id="${esc(key)}"><span class="imod-name">${esc(f.name)}</span><span class="imod-dep">${esc(deps)}</span>${sevChip(sev)}</button>`;
    }).join('');
    const shownNote = data.shown[view.type] < total ? `<p class="impl-sub">${esc(t('main.imodShown', { shown: data.shown[view.type], total }))}</p>` : '';
    return `<div class="impl-card" data-help-key="imodFichas"><h4>${esc(t('main.imodFichasTitle'))}</h4>
        <div class="imod-tabs">${tabs}</div>
        <label class="imod-only"><input type="checkbox" id="imod-issues"${view.issuesOnly ? ' checked' : ''}> <span>${esc(t('main.imodFilterIssues'))}</span></label>
        <div class="imod-rows">${rows || `<p class="impl-empty">${esc(t(view.issuesOnly ? 'main.imodNoIssues' : 'main.imodNoFichas'))}</p>`}</div>${shownNote}</div>`;
}
function findSelected() {
    const [type, id] = String(view.selected).split(':');
    const f = type && (data.fichas[type] || []).find((x) => String(x.id) === id);
    return f ? { type, f } : null;
}
function fichaPanel() {
    const sel = findSelected();
    if (!sel) return `<div class="impl-card imod-panel" data-help-key="imodFicha"><h4>${esc(t('main.imodFichaTitle'))}</h4><p class="impl-empty">${esc(t('main.imodPickFicha'))}</p></div>`;
    const { type, f } = sel;
    const deps = f.dependsOn.length
        ? f.dependsOn.map((d) => `<li>${d.missing ? `<span class="exp-chip exp-chip-rejected">${esc(kind(d.type))}: ${esc(t('main.imodMissing'))}</span>` : `${esc(kind(d.type))}: <b>${esc(dependName(d))}</b>`}</li>`).join('')
        : `<li class="impl-sub">${esc(t('main.imodNoDepends'))}</li>`;
    const aff = f.affects.filter((a) => a.n > 0);
    const affHtml = aff.length ? aff.map((a) => `<li>${esc(t(`main.imodAff_${a.type}`, { n: a.n }))}</li>`).join('') : `<li class="impl-sub">${esc(t('main.imodNothing'))}</li>`;
    const issues = f.issues.map((r) => `<li>${sevChip(ruleSeverity(r))} ${esc(t(`main.imodRule_${r}`))}<span class="impl-sub">${esc(t(`main.imodRuleHint_${r}`))}</span></li>`).join('');
    return `<div class="impl-card imod-panel" data-help-key="imodFicha"><span class="imod-kind">${esc(kind(type))}</span><h4>${esc(f.name)}</h4>
        <h5>${esc(t('main.imodDependsOn'))}</h5><ul class="imod-list">${deps}</ul>
        <h5>${esc(t('main.imodAffects'))}</h5><ul class="imod-list">${affHtml}</ul>
        ${issues ? `<h5>${esc(t('main.imodIssues'))}</h5><ul class="imod-list imod-issues">${issues}</ul>` : ''}</div>`;
}
function pending() {
    const canAccept = !!(data.release && data.release.open && data.canAccept);
    const groups = data.pending.map((g) => {
        const more = g.count > g.items.length ? `<span class="impl-sub">${esc(t('main.imodMoreN', { n: g.count - g.items.length }))}</span>` : '';
        const note = g.accepted ? `<span class="impl-sub rel-accepted-note">${esc(t('main.relAcceptedBy', { by: g.accepted.by || '—', date: day(g.accepted.at), note: g.accepted.note }))}</span>` : '';
        const acting = canAccept ? ImplRelease.actions(g, true) : '';
        return `<li class="imod-pend"><div class="imod-pend-main">${g.accepted ? `<span class="exp-chip exp-chip-approved">${esc(t('main.relAccepted'))}</span>` : sevChip(g.severity)}<b>${esc(t(`main.imodRule_${g.rule}`))}: ${g.count}</b>
            <span class="impl-sub">${esc(t(`main.imodRuleHint_${g.rule}`))}</span>
            <span class="imod-pend-items">${g.items.map((i) => `<button type="button" class="imod-link" data-imod-go="${esc(`${g.type}:${i.id}`)}">${esc(i.name)}</button>`).join('')}${more}</span>${note}</div>
            <div class="rel-actions">${acting}<a class="btn imod-open" href="${esc(g.href)}">${esc(t('main.imodOpen'))}</a></div></li>`;
    }).join('');
    return `<div class="impl-card" data-help-key="imodPending"><h4>${esc(t('main.imodPendingTitle'))}</h4>${groups ? `<ul class="imod-pends">${groups}</ul>` : `<p class="impl-empty">${esc(t('main.imodNoPending'))}</p>`}</div>`;
}
// La tabla de reglas de cambio (pieza 3, solo lectura): qué se ajusta solo, a quién se avisa y qué no deja hacer cuando cambia una pieza. Es la misma que usa la vista previa de cada pantalla (changeImpact.js); la define SGN.
function changeRules() {
    const rules = data.changeRules || [];
    if (!rules.length) return '';
    const cell = (kind, keys) => (keys.length
        ? `<ul>${keys.map((k) => `<li>${esc(t(`main.chgG_${k}`))}</li>`).join('')}</ul>`
        : `<span class="imod-rules-none">${esc(t('main.chgNothingToday'))}</span>`);
    // Las «Notas de SGN» (SaaS › Reglas de cambio): una quinta columna «Recuerda», solo si SGN dejó alguna; cada nota con su etiqueta. Son texto libre: en inglés sale la nota en inglés y, si no existe, la de español.
    const noteOf = (n) => (document.documentElement.lang === 'en' && n.text.en) || n.text.es;
    const hasNotes = rules.some((r) => (r.notes || []).length);
    const notesCell = (r) => ((r.notes || []).length
        ? `<ul>${r.notes.map((n) => `<li>${esc(noteOf(n))} <span class="imod-note-tag">${esc(t('main.chgNoteTag'))}</span></li>`).join('')}</ul>`
        : `<span class="imod-rules-none">—</span>`);
    const rows = rules.map((r) => `<tr><td>${esc(t(`main.chgRule_${r.key}`))}</td><td>${cell('adjusts', r.adjusts)}</td><td>${cell('notifies', r.notifies)}</td><td>${cell('blocks', r.blocks)}</td>${hasNotes ? `<td>${notesCell(r)}</td>` : ''}</tr>`).join('');
    return `<div class="impl-card" data-help-key="chgRules"><h4>${esc(t('main.chgRulesTitle'))}</h4><p class="impl-sub">${esc(t('main.chgRulesLead'))}</p>
        <div class="imod-rules-scroll"><table class="imod-rules"><thead><tr><th>${esc(t('main.chgColChange'))}</th><th>${esc(t('main.chgColAdjust'))}</th><th>${esc(t('main.chgColNotify'))}</th><th>${esc(t('main.chgColBlock'))}</th>${hasNotes ? `<th>${esc(t('main.chgGrpRemember'))}</th>` : ''}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
// La revisión para liberar (solo mientras la implementación está en curso): los pendientes con sus botones de aceptar están en la lista de abajo.
function releaseCard() {
    if (!data.release || !data.release.open) return '';
    return ImplRelease.card({ release: data.release, pending: data.pending, canAccept: data.canAccept }, { groups: false });
}
function render() {
    $('impl-root').innerHTML = `${head()}${kpis()}${releaseCard()}<div class="imod-grid">${levels()}${fichasList()}${fichaPanel()}</div>${pending()}${changeRules()}`;
}
async function load(quiet) {
    try {
        const next = await getJson(API);
        $('impl-error').hidden = true;
        if (quiet && data && JSON.stringify(next) === JSON.stringify(data)) return; // sin cambios: no se vuelve a dibujar
        data = next;
        if (!findSelected()) view.selected = '';
        render();
    } catch (err) {
        console.error('Implementación Inicial (modelo): failed to load', err);
        if (!quiet) { $('impl-error').textContent = t('main.imodLoadError'); $('impl-error').hidden = false; }
    }
}
$('impl-root').addEventListener('click', (event) => {
    const tab = event.target.closest('[data-imod-type]');
    if (tab) { view.type = tab.dataset.imodType; render(); return; }
    const row = event.target.closest('[data-imod-id]');
    if (row) { view.selected = row.dataset.imodId; render(); return; }
    const go = event.target.closest('[data-imod-go]');
    if (go) { const [type] = go.dataset.imodGo.split(':'); view.type = type; view.selected = go.dataset.imodGo; view.issuesOnly = false; render(); const panel = document.querySelector('.imod-panel'); if (panel) panel.scrollIntoView({ block: 'nearest' }); }
});
$('impl-root').addEventListener('change', (event) => {
    if (event.target && event.target.id === 'imod-issues') { view.issuesOnly = event.target.checked; render(); }
});
ImplRelease.configure({
    accept: (rule, note) => post(`${API}/accept`, { rule, note }), withdraw: (rule) => post(`${API}/withdraw`, { rule }),
    after: () => load(false), explain,
});
ImplRelease.bind($('impl-root'));
document.addEventListener('dashboard:language-changed', () => { if (data) render(); });
(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load(false);
        setInterval(() => { if (!document.hidden) load(true); }, 60000); // se actualiza solo mientras se trabajan los demás niveles
    } catch (err) {
        console.error('Implementación Inicial (modelo) failed to initialize:', err);
    }
})();
})();
