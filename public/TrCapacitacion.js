// ---------------------------------------------------------------------------
// Capacitación (Daniel, 2026-12-21): las cinco pantallas del departamento en un solo archivo (cada página dice cuál es en <body data-tr-page>):
//   plan        «Plan de capacitación»: todas las capacitaciones de la compañía (tabla estándar), con «＋ Nueva capacitación», editar, archivar y su avance.
//   track       «Seguimiento»: una fila por persona y, en cada una, el estatus de cada capacitación que le toca (chips).
//   central     una capacitación CENTRALIZADA (la reciben solas las personas de un sitio y, si se eligió, de un puesto) con su gente.
//   specific    una capacitación ESPECÍFICA (solo las personas elegidas) con su gente.
//   mine        «Mis capacitaciones»: las de la persona que entra (Empezar / Ya la terminé); la App 1 tiene su espejo (AppCapacitacion.js).
// Los datos y las reglas viven en el servidor (trainingRoutes.js / trainingDb.js): aquí solo se pinta lo que manda y se piden los cambios. Lo que cada cuenta puede hacer lo dice el servidor según el árbol (abilities);
// un botón sin su hoja se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. La persona da por terminada SU capacitación («Ya la terminé»): queda con fecha y quién, sin calificaciones.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/training';
const PAGE = document.body.dataset.trPage;
const TABLES = {
    plan: { table: 'capacitacion-plan', group: 'menu.trPlan', columns: ['colTrName', 'colTrArea', 'colTrWho', 'colTrDue', 'colTrProgress', 'colTrStatus', 'colTrMaterial', 'colTrRepeat', 'colTrCreated'] },
    track: { table: 'capacitacion-seguimiento', group: 'menu.trTrack', columns: ['colTrPerson', 'colTrPosition', 'colTrSite', 'colTrAssigned', 'colTrDone', 'colTrOverdue', 'colTrAvance', 'colTrChips'] },
    central: { table: 'capacitacion-centralizada', group: 'menu.trCentral', columns: ['colTrPerson', 'colTrPosition', 'colTrSite', 'colTrPStatus', 'colTrStarted', 'colTrFinished', 'colTrMarkedBy'] },
    specific: { table: 'capacitacion-especifica', group: 'menu.trSpecific', columns: ['colTrPerson', 'colTrPosition', 'colTrSite', 'colTrPStatus', 'colTrStarted', 'colTrFinished', 'colTrMarkedBy'] },
    mine: { table: 'capacitacion-mias', group: 'menu.trMine', columns: ['colTrName', 'colTrWhy', 'colTrDue', 'colTrMyStatus', 'colTrStarted', 'colTrFinished'] },
};
const TV = TABLES[PAGE];
const st = { ab: {}, data: null, text: '', tab: 'all', opts: null, id: Number(new URLSearchParams(location.search).get('id')) || 0 };
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const url = (path) => `${API}${path}${path.includes('?') ? '&' : '?'}today=${todayLocal()}`;
// «2026-12-12T10:30:00Z» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const s = String(raw).replace(' ', 'T'); const d = new Date(/Z$|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
const dayLabel = (d) => (d ? C.dayText(d) : t('main.trNoDue'));
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);

const STATUS_KEY = { ok: 'main.trStOk', venc: 'main.trStOverdue', curso: 'main.trStInProgress', pend: 'main.trStPending', porvencer: 'main.trStSoon', archived: 'main.trStArchived' };
const STATUS_CLS = { ok: 'tr-ok', venc: 'tr-bad', curso: 'tr-prog', pend: 'tr-pend', porvencer: 'tr-soon', archived: 'tr-off' };
const statusText = (s) => t(STATUS_KEY[s] || 'main.trStPending');
const statusChip = (s) => C.chip(`tr-chip ${STATUS_CLS[s] || 'tr-pend'}`, statusText(s));
const areaText = (a) => t(a === 'specific' ? 'main.trAreaSpecific' : 'main.trAreaCentral');
const areaChip = (a) => C.chip(`tr-chip ${a === 'specific' ? 'tr-specific' : 'tr-central'}`, areaText(a));
const detailPage = (item) => `${item.area === 'specific' ? 'TrEspecifica.html' : 'TrCentralizada.html'}?id=${item.id}`;
const chipCell = (col, node) => { const td = document.createElement('td'); td.dataset.col = col; td.appendChild(node); return td; };
const barCell = (col, pct, text) => {
    const td = document.createElement('td'); td.dataset.col = col;
    td.innerHTML = `<div class="tr-bar" role="img" aria-label="${esc(text)}"><i style="width:${Math.max(0, Math.min(100, Number(pct) || 0))}%"></i></div><span class="tr-bar-text">${esc(text)}</span>`;
    return td;
};
const kpi = (n, key, cls) => `<div class="tr-kpi ${cls || ''}"><b>${esc(n)}</b><span>${esc(t(key))}</span></div>`;

// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${t('main.trNoLeaf')}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
function setClosed(on, key) {
    $('tr-closed').hidden = !on; $('tr-body').hidden = on;
    if (on && key) { $('tr-closed').querySelector('p').textContent = t(key); }
}

// ---- cómo se dice «para quién» ----
const siteLabel = (sites) => {
    if (sites === 'all') return t('main.trAllSites');
    const names = (sites || []).map((s) => s.name || s.code);
    return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
};
function whoText(i) {
    if (i.area === 'specific') {
        const extra = Math.max(0, i.people - (i.preview || []).length);
        return `${(i.preview || []).join(', ')}${extra ? ` +${extra}` : ''}` || t('main.trNoPeople');
    }
    const pos = (i.positions || []).map((p) => p.name).join(', ');
    return `${siteLabel(i.sites)}${pos ? ` · ${pos}` : ''}`;
}
function whyText(w) {
    if (!w) return '';
    const site = w.allSites ? t('main.trAllSites') : (w.site || '');
    if (w.kind === 'chosen') return t('main.trWhyChosen');
    if (w.kind === 'position') return t('main.trWhyPosition', { position: w.position || '—', site: site || '—' });
    return t('main.trWhyAll', { site: site || '—' });
}
const materialText = (m) => {
    if (!m || m.kind === 'none') return t('main.trMatNone');
    if (m.kind === 'support') return `${t('main.trMatSupport')}${m.name ? `: ${m.name}` : ''}`;
    return t(m.kind === 'video' ? 'main.trMatVideo' : 'main.trMatLink');
};

// ---- el arranque ----
(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); draw(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; draw(); });
        if (PAGE === 'plan') {
            const want = new URLSearchParams(location.search).get('nueva');
            if (want === 'central' || want === 'specific') { history.replaceState(null, '', location.pathname); if (st.ab.canCreate) openForm(null, want); }
        }
    } catch (err) {
        console.error('Capacitación: failed to initialize', err);
    }
})();

async function load() {
    try {
        if (PAGE === 'plan') applyPlan(await C.api('GET', url('/overview')));
        else if (PAGE === 'track') applyTrack(await C.api('GET', url('/tracking')));
        else if (PAGE === 'mine') applyMine(await C.api('GET', url('/mine')));
        else applyDetail(await C.api('GET', url(`/${PAGE}/${st.id}`)));
    } catch (err) {
        if (err && err.status === 404) { setClosed(true, 'main.trNotFound'); return; }
        if (err && err.status === 403) { setClosed(true, 'main.trClosedText'); return; }
        console.error('Capacitación: failed to load', err);
        Dashboard.showToast(t('main.cliLoadError'), 'error');
    }
}
function draw() {
    if (!st.data) return;
    if (PAGE === 'plan') drawPlan(); else if (PAGE === 'track') drawTrack(); else if (PAGE === 'mine') drawMine(); else drawDetail();
}

// ======================= Plan de capacitación =======================
function applyPlan(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    const k = body.kpis;
    $('tr-kpis').innerHTML = kpi(k.trainings, 'main.trKpiTrainings') + kpi(k.people, 'main.trKpiPeople') + kpi(`${k.pct}%`, 'main.trKpiProgress') + kpi(k.overdue, 'main.trKpiOverdue', k.overdue ? 'tr-kpi-bad' : '') + kpi(k.soon, 'main.trKpiSoon', k.soon ? 'tr-kpi-soon' : '');
    $('tr-line').textContent = t('main.trPlanLine', { n: body.items.filter((i) => i.status === 'active').length, max: body.limits.maxTrainings });
    drawPlan(); mountPlanButtons();
}
function drawPlan() {
    const ab = st.ab;
    const rows = st.data.items.filter((i) => matches(st.text, i.name, areaText(i.area), whoText(i), statusText(i.overall))).map((i) => {
        const archived = i.status !== 'active';
        const actions = [
            C.iconBtn('bx-folder-open', t('main.trOpen'), 'trOpen', () => { location.href = detailPage(i); }),
            actionBtn('bx-edit', t('main.trEdit'), 'trEdit', ab.canEdit, () => openForm(i)),
            actionBtn(archived ? 'bx-undo' : 'bx-archive', t(archived ? 'main.trRestore' : 'main.trArchive'), archived ? 'trRestore' : 'trArchive', ab.canArchive, () => archive(i)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory('capacitacion-plan', i.id)),
        ];
        const name = document.createElement('td'); name.dataset.col = 'colTrName';
        const a = document.createElement('a'); a.href = detailPage(i); a.textContent = i.name; name.appendChild(a);
        const dueTd = C.cell('colTrDue', dayLabel(i.dueDate));
        if (i.overall === 'venc' || i.overall === 'porvencer') dueTd.classList.add(i.overall === 'venc' ? 'tr-due-bad' : 'tr-due-soon');
        return {
            record: i, actions,
            cells: [name, chipCell('colTrArea', areaChip(i.area)), C.cell('colTrWho', `${whoText(i)}${i.area === 'central' ? ` · ${t('main.trPeopleN', { n: i.people })}` : ''}`), dueTd,
                barCell('colTrProgress', i.pct, i.people ? `${i.pct}% · ${i.done}/${i.people}` : '—'), chipCell('colTrStatus', statusChip(i.overall)), C.cell('colTrMaterial', materialText(i.material)),
                C.cell('colTrRepeat', t(i.repeat === 'yearly' ? 'main.trRepeatYearly' : 'main.trRepeatNo')), C.cell('colTrCreated', whenText(i.createdAt))],
        };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.trPlanEmpty'), filteredText: t('main.emptyStateText'), hasAny: st.data.items.length > 0, downloadTitle: `${t('menu.training')}_${t('menu.trPlan')}` });
}
function mountPlanButtons() {
    C.mountNewButton(TV.table, 'tr-new', 'main.trNew', 'trNew', () => openForm(null));
    const btn = $('tr-new');
    if (btn) { btn.disabled = !st.ab.canCreate; btn.title = st.ab.canCreate ? '' : t('main.trNoLeaf'); }
}
async function archive(i) {
    const archived = i.status !== 'active';
    if (!archived && !(await Dashboard.confirm(t('main.trArchiveAsk', { name: i.name })))) return;
    try {
        applyPlan(await C.api('POST', url(`/trainings/${i.id}/${archived ? 'restore' : 'archive'}`), { today: todayLocal() }));
        Dashboard.showToast(t(archived ? 'main.trRestored' : 'main.trArchived'), 'success');
        if (Dashboard.refreshTrainingMenu) Dashboard.refreshTrainingMenu();
    } catch (err) { fail(err); }
}

// ======================= Seguimiento por persona =======================
function applyTrack(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    $('tr-line').textContent = t('main.trTrackLine', { people: body.people.length, n: body.trainings.length }) + (body.truncated ? ` ${t('main.trTrackTruncated')}` : '');
    drawTrack();
}
function drawTrack() {
    const d = st.data;
    const rows = d.people.filter((p) => matches(st.text, p.name, p.positionName, p.site)).map((p) => {
        const chips = document.createElement('td'); chips.dataset.col = 'colTrChips'; chips.className = 'tr-chips-cell';
        d.trainings.forEach((tr) => {
            const s = p.cells[tr.id];
            const a = document.createElement('a'); a.href = detailPage(tr); a.className = `tr-chip tr-mini ${s ? STATUS_CLS[s] : 'tr-na'}`;
            a.textContent = s ? tr.name : '—';
            a.title = `${tr.name} · ${s ? statusText(s) : t('main.trNotApplicable')}`;
            if (!s) { a.removeAttribute('href'); a.textContent = '—'; a.title = `${tr.name} · ${t('main.trNotApplicable')}`; }
            chips.appendChild(a);
        });
        return {
            record: { ...p, id: p.userId }, actions: [],
            cells: [C.cell('colTrPerson', p.name), C.cell('colTrPosition', p.positionName), C.cell('colTrSite', p.allSites ? t('main.trAllSites') : p.site), C.cell('colTrAssigned', p.n), C.cell('colTrDone', p.ok), C.cell('colTrOverdue', p.venc),
                barCell('colTrAvance', p.pct, `${p.pct}%`), chips],
        };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.trTrackEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.people.length > 0, downloadTitle: `${t('menu.training')}_${t('menu.trTrack')}` });
}

// ======================= Una capacitación con su gente =======================
function applyDetail(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    const tr = body.training;
    const ok = body.people.filter((p) => p.status === 'ok').length; const curso = body.people.filter((p) => p.status === 'curso').length; const venc = body.people.filter((p) => p.status === 'venc').length;
    $('tr-kpis').innerHTML = kpi(body.people.length, 'main.trKpiPeople') + kpi(ok, 'main.trKpiDone') + kpi(curso, 'main.trKpiInProgress') + kpi(venc, 'main.trKpiOverdue', venc ? 'tr-kpi-bad' : '') + kpi(`${body.pct}%`, 'main.trKpiProgress');
    $('tr-line').textContent = t(PAGE === 'central' ? 'main.trPeopleLineCentral' : 'main.trPeopleLineSpecific');
    const canPlan = !!st.ab.canPlan;
    const head = $('tr-head');
    head.innerHTML = `<div class="tr-head-top"><h2 class="cli-h tr-title">${esc(tr.name)}</h2><span id="tr-head-chips"></span></div>`
        + (tr.description ? `<p class="tr-desc">${esc(tr.description)}</p>` : '')
        + `<p class="admin-hint tr-meta">${esc(t('main.trDueLine', { due: dayLabel(tr.dueDate) }))}${tr.repeat === 'yearly' ? ` · ${esc(t('main.trRepeatYearly'))} · ${esc(t('main.trRound', { n: tr.round }))}` : ''}${tr.area === 'central' ? ` · ${esc(siteLabel(tr.sites))}` : ''}</p>`
        + `<div class="tr-head-actions" id="tr-head-actions"></div>`;
    const chips = $('tr-head-chips');
    chips.append(areaChip(tr.area), document.createTextNode(' '), statusChip(tr.status === 'active' ? body.overall : 'archived'));
    const actions = $('tr-head-actions');
    if (tr.material && tr.material.kind !== 'none') {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary'; b.setAttribute('data-help-key', 'trMaterial');
        b.innerHTML = `<i class="bx bx-link-external" aria-hidden="true"></i> ${esc(t('main.trOpenMaterial'))}`;
        b.addEventListener('click', () => openMaterial(`/${tr.id}/material`, 'GET'));
        actions.appendChild(b);
    }
    const hist = document.createElement('button'); hist.type = 'button'; hist.className = 'btn btn-secondary'; hist.setAttribute('data-help-key', 'changeHistory');
    hist.innerHTML = `<i class="bx bx-history" aria-hidden="true"></i> ${esc(t('main.changeHistoryTitleRecord'))}`;
    hist.addEventListener('click', () => Dashboard.openChangeHistory('capacitacion-plan', tr.id));
    actions.appendChild(hist);
    const mk = (cls, icon, key, help, allowed, fn) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('data-help-key', help);
        b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i> ${esc(t(key))}`;
        if (!allowed) { b.disabled = true; b.title = t('main.trNoLeaf'); }
        b.addEventListener('click', fn);
        actions.appendChild(b);
    };
    if (canPlan) {
        mk('btn', 'bx-edit', 'main.trEdit', 'trEdit', !!st.ab.canEdit, () => openForm(formModel(tr, body.people)));
        const archived = tr.status !== 'active';
        mk('btn btn-secondary', archived ? 'bx-undo' : 'bx-archive', archived ? 'main.trRestore' : 'main.trArchive', archived ? 'trRestore' : 'trArchive', !!st.ab.canArchive, () => archiveDetail(tr));
    }
    document.title = `${tr.name} · ${t('menu.training')}`;
    drawDetail();
}
function formModel(tr, people) {
    return { id: tr.id, name: tr.name, description: tr.description, area: tr.area, materialKind: tr.materialKind, materialUrl: tr.materialUrl, materialRef: tr.materialRef, dueDate: tr.dueDate, repeat: tr.repeat,
        sites: tr.sites === 'all' ? 'all' : (tr.sites || []).map((s) => s.code), positionIds: tr.positionIds || [], userIds: (people || []).map((p) => p.userId) };
}
function drawDetail() {
    const d = st.data;
    const rows = d.people.filter((p) => matches(st.text, p.name, p.positionName, p.site, statusText(p.status))).map((p) => ({
        record: { ...p, id: p.userId }, actions: [],
        cells: [C.cell('colTrPerson', p.name), C.cell('colTrPosition', p.positionName), C.cell('colTrSite', p.allSites ? t('main.trAllSites') : p.site), chipCell('colTrPStatus', statusChip(p.status)),
            C.cell('colTrStarted', whenText(p.startedAt)), C.cell('colTrFinished', whenText(p.doneAt)), C.cell('colTrMarkedBy', p.doneBy)],
    }));
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.trPeopleEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.people.length > 0, downloadTitle: `${d.training.name}_${t('main.trPeopleTitle')}` });
}
async function archiveDetail(tr) {
    const archived = tr.status !== 'active';
    if (!archived && !(await Dashboard.confirm(t('main.trArchiveAsk', { name: tr.name })))) return;
    try {
        await C.api('POST', url(`/trainings/${tr.id}/${archived ? 'restore' : 'archive'}`), { today: todayLocal() });
        Dashboard.showToast(t(archived ? 'main.trRestored' : 'main.trArchived'), 'success');
        if (Dashboard.refreshTrainingMenu) Dashboard.refreshTrainingMenu();
        await load();
    } catch (err) { fail(err); }
}
// Abrir el material: una liga https (la revisó el servidor) o un archivo de Material de apoyo (dirección que dura poco)
async function openMaterial(path, method) {
    try {
        const body = await C.api(method, url(path), method === 'POST' ? { today: todayLocal() } : undefined);
        if (!body || !/^https:\/\//i.test(String(body.url || ''))) { Dashboard.showToast(t('main.cliLoadError'), 'error'); return null; }
        const a = document.createElement('a'); a.href = body.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.appendChild(a); a.click(); a.remove();
        return body;
    } catch (err) { fail(err); return null; }
}

// ======================= Mis capacitaciones =======================
function applyMine(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    const n = body.items.length; const done = body.items.filter((i) => i.status === 'ok').length;
    $('tr-line').textContent = body.person ? t('main.trMineLine', { n, done }) : t('main.trNotPerson');
    const tabs = $('tr-tabs');
    tabs.innerHTML = '';
    [['all', 'main.trTabAll'], ['pend', 'main.trTabPending'], ['ok', 'main.trTabDone']].forEach(([key, label]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cli-chip'; b.setAttribute('aria-pressed', String(st.tab === key)); b.textContent = t(label);
        b.addEventListener('click', () => { st.tab = key; tabs.querySelectorAll('.cli-chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); drawMine(); });
        tabs.appendChild(b);
    });
    drawMine();
    if (st.umbral === undefined) loadUmbral(); else drawUmbral();
}
function drawMine() {
    const ab = st.ab;
    const list = st.data.items.filter((i) => (st.tab === 'all' || (st.tab === 'ok' ? i.status === 'ok' : i.status !== 'ok')) && matches(st.text, i.name, whyText(i.why), statusText(i.status)));
    const rows = list.map((i) => {
        const hasMaterial = i.material && i.material.kind !== 'none';
        const actions = [];
        if (hasMaterial) actions.push(C.iconBtn('bx-link-external', t('main.trOpenMaterial'), 'trMaterial', () => openAndStart(i)));
        if (i.status !== 'ok') {
            actions.push(actionBtn('bx-play-circle', t('main.trStart'), 'trStart', ab.canStart && i.status !== 'curso', () => mark(i, 'start')));
            actions.push(actionBtn('bx-check-circle', t('main.trFinish'), 'trFinish', ab.canFinish, () => finish(i)));
        } else actions.push(actionBtn('bx-undo', t('main.trUndo'), 'trUndo', ab.canFinish, () => mark(i, 'undo')));
        const nameTd = document.createElement('td'); nameTd.dataset.col = 'colTrName';
        nameTd.innerHTML = `<strong>${esc(i.name)}</strong>${i.description ? `<div class="tr-sub">${esc(i.description)}</div>` : ''}`;
        const dueTd = C.cell('colTrDue', dayLabel(i.dueDate));
        if (i.status === 'venc') dueTd.classList.add('tr-due-bad');
        return { record: i, actions, cells: [nameTd, C.cell('colTrWhy', whyText(i.why)), dueTd, chipCell('colTrMyStatus', statusChip(i.status)), C.cell('colTrStarted', whenText(i.startedAt)), C.cell('colTrFinished', whenText(i.doneAt))] };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: st.data.person ? t('main.trMineEmpty') : t('main.trNotPerson'), filteredText: t('main.emptyStateText'), hasAny: st.data.items.length > 0, downloadTitle: `${t('menu.training')}_${t('menu.trMine')}` });
}
async function mark(i, action) {
    try {
        applyMine(await C.api('POST', url(`/mine/${i.id}/${action}`), { today: todayLocal() }));
        Dashboard.showToast(t(action === 'undo' ? 'main.trUndone' : 'main.trStarted'), 'success');
    } catch (err) { fail(err); }
}
async function finish(i) {
    if (!(await Dashboard.confirm(t('main.trFinishAsk', { name: i.name })))) return;
    try {
        applyMine(await C.api('POST', url(`/mine/${i.id}/done`), { today: todayLocal() }));
        Dashboard.showToast(t('main.trFinished'), 'success');
    } catch (err) { fail(err); }
}
async function openAndStart(i) {
    const body = await openMaterial(`/mine/${i.id}/material`, 'POST');
    if (body) { try { applyMine(await C.api('GET', url('/mine'))); } catch { /* la pantalla ya estaba al día */ } }
}

// ======================= Ligar con mi Umbral (Capacitación pieza 4) =======================
// La persona genera aquí un código de un solo uso (15 minutos) y lo escribe en SU Umbral (App 2, Capacitación › De mi negocio). El negocio solo sabe que hay liga y desde cuándo; nunca quién es ni nada de su Umbral.
// El código se muestra una sola vez (el servidor solo guarda su huella) y se esconde solo al vencer.
async function loadUmbral() {
    st.umbral = null;
    try { st.umbral = await C.api('GET', url('/umbral')); } catch { st.umbral = null; }
    drawUmbral();
}
function clockText(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
function drawUmbral() {
    const box = $('tr-umbral'); if (!box) return;
    const u = st.umbral; const person = st.data && st.data.person;
    box.hidden = !u || !person;
    if (box.hidden) return;
    const ab = st.ab || {};
    const code = st.code && Date.parse(st.code.expiresAt) > Date.now() ? st.code : null;
    if (st.codeTimer) { clearTimeout(st.codeTimer); st.codeTimer = null; }
    if (code) st.codeTimer = setTimeout(() => { st.code = null; st.codeGone = true; drawUmbral(); }, Math.max(1000, Date.parse(code.expiresAt) - Date.now() + 500));
    box.innerHTML = `<h2 class="cli-h">${esc(t('main.trUmbralTitle'))}</h2><p class="admin-hint">${esc(t('main.trUmbralText'))}</p>`;
    const add = (html) => { const d = document.createElement('div'); d.innerHTML = html; box.appendChild(d.firstElementChild); };
    const btn = (cls, icon, key, help, fn) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('data-help-key', help);
        b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i> ${esc(t(key))}`;
        if (!ab.canUmbral) { b.disabled = true; b.title = t('main.trNoLeaf'); }
        b.addEventListener('click', fn);
        return b;
    };
    const actions = document.createElement('div'); actions.className = 'tr-head-actions';
    if (u.linked) {
        add(`<p class="tr-umbral-state">${esc(t('main.trUmbralLinked', { date: whenText(u.linkedAt) }))}</p>`);
        actions.appendChild(btn('btn btn-secondary', 'bx-unlink', 'main.trUmbralUnlink', 'trUmbralUnlink', unlinkUmbral));
    } else {
        if (code) {
            add(`<div class="tr-umbral-box"><span class="tr-umbral-lbl">${esc(t('main.trUmbralCodeLabel'))}</span><output class="tr-umbral-code" aria-live="polite">${esc(code.code)}</output><span class="admin-hint">${esc(t('main.trUmbralExpires', { time: clockText(code.expiresAt) }))}</span></div>`);
            add(`<p class="admin-hint">${esc(t('main.trUmbralShare', { min: u.ttlMinutes || 15 }))}</p>`);
        } else if (st.codeGone) add(`<p class="admin-hint">${esc(t('main.trUmbralExpired'))}</p>`);
        actions.appendChild(btn('btn', 'bx-link', code || st.codeGone ? 'main.trUmbralNew' : 'main.trUmbralGen', 'trUmbralGen', genUmbral));
    }
    box.appendChild(actions);
}
async function genUmbral() {
    if (navigator.onLine === false) { Dashboard.showToast(t('main.trUmbralOffline'), 'error'); return; }
    try {
        const out = await C.api('POST', url('/umbral/code'), {});
        st.umbral = { linked: out.linked, linkedAt: out.linkedAt, canLink: out.canLink, ttlMinutes: out.ttlMinutes };
        st.code = { code: out.code, expiresAt: out.expiresAt }; st.codeGone = false;
        drawUmbral();
    } catch (err) { fail(err); }
}
async function unlinkUmbral() {
    if (!(await Dashboard.confirm(t('main.trUmbralUnlinkAsk')))) return;
    try {
        const out = await C.api('POST', url('/umbral/unlink'), {});
        st.umbral = out; st.code = null; st.codeGone = false;
        Dashboard.showToast(t('main.trUmbralUnlinked'), 'success');
        drawUmbral();
    } catch (err) { fail(err); }
}

// ======================= Nueva capacitación / editar =======================
async function loadOptions() {
    try { st.opts = await C.api('GET', url('/options')); return st.opts; } catch (err) { fail(err); return null; }
}
async function openForm(model, preArea) {
    const opts = await loadOptions();
    if (!opts) return;
    const ab = st.ab;
    const isEdit = !!(model && model.id);
    // lo que ya traía (si es una edición desde la lista, de una Específica faltan sus personas: se leen)
    let m = model;
    if (isEdit && !m.userIds) {
        m = { id: model.id, name: model.name, description: model.description, area: model.area, materialKind: model.materialKind || 'none', materialUrl: model.materialUrl || '', materialRef: model.materialRef || '', dueDate: model.dueDate, repeat: model.repeat,
            sites: model.sites === 'all' ? 'all' : (model.sites || []).map((s) => s.code), positionIds: model.positionIds || (model.positions || []).map((p) => p.id), userIds: [] };
        if (m.area === 'specific') { try { m.userIds = (await C.api('GET', url(`/specific/${m.id}`))).people.map((p) => p.userId); } catch { m.userIds = []; } }
    }
    const f = m || { name: '', description: '', area: preArea || (ab.canCentral ? 'central' : 'specific'), materialKind: 'none', materialUrl: '', materialRef: '', dueDate: '', repeat: 'none', sites: [], positionIds: [], userIds: [] };
    const sel = { sites: f.sites === 'all' ? 'all' : new Set(f.sites || []), positions: new Set(f.positionIds || []), people: new Set(f.userIds || []), area: f.area, kind: f.materialKind || 'none' };
    const lim = st.data && st.data.limits ? st.data.limits : { name: 80, description: 500, url: 500 };
    const areaBtns = [['central', ab.canCentral], ['specific', ab.canSpecific]].filter(([, ok]) => ok).map(([k]) => `<button type="button" class="cli-chip tr-seg-btn" data-area="${k}" data-help-key="${k === 'central' ? 'trAreaCentral' : 'trAreaSpecific'}" aria-pressed="false">${esc(areaText(k))}</button>`).join('');
    const kindBtns = ['none', 'link', 'video', 'support'].map((k) => `<button type="button" class="cli-chip tr-seg-btn" data-kind="${k}" data-help-key="trMatKind" aria-pressed="false">${esc(t(`main.trMat_${k}`))}</button>`).join('');
    const supportOpts = (opts.support || []).map((s) => `<option value="${esc(s.id)}" ${String(f.materialRef) === String(s.id) ? 'selected' : ''}>${esc(s.title)}${s.area ? ` · ${esc(s.area)}` : ''}</option>`).join('');
    C.modal(`<h3>${esc(t(isEdit ? 'main.trFormEditTitle' : 'main.trFormNewTitle'))}</h3>
        <label for="tr-f-name">${esc(t('main.trFldName', { max: lim.name }))}</label>
        <input type="text" id="tr-f-name" maxlength="${esc(lim.name)}" autocomplete="off" value="${esc(f.name)}">
        <label for="tr-f-desc">${esc(t('main.trFldDesc'))}</label>
        <textarea id="tr-f-desc" rows="2" maxlength="${esc(lim.description)}">${esc(f.description)}</textarea>
        <label>${esc(t('main.trFldMaterial'))}</label>
        <div class="tr-seg" id="tr-f-kinds">${kindBtns}</div>
        <div id="tr-f-linkbox" hidden><input type="text" id="tr-f-url" inputmode="url" maxlength="${esc(lim.url)}" autocomplete="off" spellcheck="false" placeholder="https://" value="${esc(f.materialUrl)}"><p class="admin-hint">${esc(t('main.trLinkHint'))}</p></div>
        <div id="tr-f-supportbox" hidden>${supportOpts ? `<select id="tr-f-support"><option value="">${esc(t('main.trPickSupport'))}</option>${supportOpts}</select>` : `<p class="admin-hint">${esc(t('main.trNoSupport'))}</p>`}</div>
        <div class="tr-row2"><div><label for="tr-f-due">${esc(t('main.trFldDue'))}</label><input type="date" id="tr-f-due" value="${esc(f.dueDate)}"></div>
        <div><label for="tr-f-repeat">${esc(t('main.trFldRepeat'))}</label><select id="tr-f-repeat"><option value="none" ${f.repeat !== 'yearly' ? 'selected' : ''}>${esc(t('main.trRepeatNo'))}</option><option value="yearly" ${f.repeat === 'yearly' ? 'selected' : ''}>${esc(t('main.trRepeatYearly'))}</option></select></div></div>
        <label>${esc(t('main.trFldHow'))}</label>
        <div class="tr-seg" id="tr-f-areas">${areaBtns}</div>
        <div id="tr-f-central" hidden>
            <p class="admin-hint">${esc(t('main.trCentralHint'))}</p>
            <label>${esc(t('main.trFldSites'))}</label><div class="tr-chips" id="tr-f-sites"></div>
            <label>${esc(t('main.trFldPositions'))}</label><div class="tr-chips" id="tr-f-positions"></div>
            <p class="tr-reach" id="tr-f-reach" aria-live="polite"></p>
        </div>
        <div id="tr-f-specific" hidden>
            <p class="admin-hint">${esc(t('main.trSpecificHint'))}</p>
            <input type="search" id="tr-f-find" autocomplete="off" placeholder="${esc(t('main.trFindPerson'))}">
            <div class="tr-people" id="tr-f-people"></div>
            <p class="tr-reach" id="tr-f-count" aria-live="polite"></p>
        </div>
        <p class="admin-error" id="tr-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go data-help-key="trSave">${esc(t('main.trSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close data-help-key="trCancel">${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const $o = (id) => overlay.querySelector(id);
        const go = $o('[data-cli-go]'); const err = $o('#tr-f-error');
        const press = (sel2, key, val) => overlay.querySelectorAll(sel2).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[key] === val)));
        const showKind = () => { press('[data-kind]', 'kind', sel.kind); $o('#tr-f-linkbox').hidden = !(sel.kind === 'link' || sel.kind === 'video'); $o('#tr-f-supportbox').hidden = sel.kind !== 'support'; };
        const showArea = () => { press('[data-area]', 'area', sel.area); $o('#tr-f-central').hidden = sel.area !== 'central'; $o('#tr-f-specific').hidden = sel.area !== 'specific'; if (sel.area === 'central') reach(); else counter(); };
        overlay.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => { sel.kind = b.dataset.kind; showKind(); }));
        overlay.querySelectorAll('[data-area]').forEach((b) => b.addEventListener('click', () => { sel.area = b.dataset.area; showArea(); }));
        // sitios y puestos: chips que se prenden y se apagan; «Todos los sitios» apaga los demás
        const chipBox = (box, items, isOn, toggle) => {
            box.innerHTML = '';
            items.forEach((it) => {
                const b = document.createElement('button'); b.type = 'button'; b.className = 'cli-chip'; b.textContent = it.label; b.setAttribute('aria-pressed', String(isOn(it.key)));
                if (it.help) b.setAttribute('data-help-key', it.help);
                b.addEventListener('click', () => { toggle(it.key); drawChips(); reach(); });
                box.appendChild(b);
            });
        };
        const drawChips = () => {
            chipBox($o('#tr-f-sites'), [{ key: '*', label: t('main.trAllSites'), help: 'trSiteChip' }, ...opts.sites.map((s) => ({ key: s.code, label: s.name && s.name !== s.code ? `${s.code} · ${s.name}` : s.code, help: 'trSiteChip' }))],
                (k) => (k === '*' ? sel.sites === 'all' : sel.sites !== 'all' && sel.sites.has(k)),
                (k) => { if (k === '*') sel.sites = sel.sites === 'all' ? new Set() : 'all'; else { if (sel.sites === 'all') sel.sites = new Set(); if (sel.sites.has(k)) sel.sites.delete(k); else sel.sites.add(k); } });
            chipBox($o('#tr-f-positions'), opts.positions.map((p) => ({ key: p.id, label: p.name, help: 'trPositionChip' })), (k) => sel.positions.has(k), (k) => { if (sel.positions.has(k)) sel.positions.delete(k); else sel.positions.add(k); });
            if (!opts.positions.length) $o('#tr-f-positions').innerHTML = `<span class="admin-hint">${esc(t('main.trNoPositions'))}</span>`;
        };
        let reachTimer = null; let reachSeq = 0;
        const reach = () => {
            if (sel.area !== 'central') return;
            const out = $o('#tr-f-reach');
            const sites = sel.sites === 'all' ? 'all' : [...sel.sites];
            if (sites !== 'all' && !sites.length) { out.textContent = t('main.trPickSite'); return; }
            clearTimeout(reachTimer);
            reachTimer = setTimeout(async () => {
                const seq = ++reachSeq;
                try {
                    const body = await C.api('POST', url('/reach'), { sites, positionIds: [...sel.positions] });
                    if (seq !== reachSeq) return;
                    out.textContent = body.count ? t('main.trReachN', { n: body.count }) : t('main.trReachNone');
                } catch { if (seq === reachSeq) out.textContent = ''; }
            }, 250);
        };
        const counter = () => { $o('#tr-f-count').textContent = t('main.trChosenN', { n: sel.people.size }); };
        const drawPeople = () => {
            const box = $o('#tr-f-people'); const q = ($o('#tr-f-find').value || '').trim().toLowerCase();
            box.innerHTML = '';
            const people = (opts.people || []).filter((p) => !q || `${p.name} ${p.positionName} ${p.site}`.toLowerCase().includes(q));
            if (!people.length) { box.innerHTML = `<p class="admin-hint">${esc(t('main.trNoPeopleToPick'))}</p>`; return; }
            people.forEach((p) => {
                const row = document.createElement('label'); row.className = 'tr-person';
                const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = sel.people.has(p.userId);
                cb.addEventListener('change', () => { if (cb.checked) sel.people.add(p.userId); else sel.people.delete(p.userId); counter(); });
                const span = document.createElement('span'); span.innerHTML = `<b>${esc(p.name)}</b> <small>${esc([p.positionName, p.allSites ? t('main.trAllSites') : p.site].filter(Boolean).join(' · '))}</small>`;
                row.append(cb, span); box.appendChild(row);
            });
        };
        $o('#tr-f-find').addEventListener('input', drawPeople);
        drawChips(); drawPeople(); showKind(); showArea();
        go.addEventListener('click', async () => {
            err.hidden = true;
            const body = { name: $o('#tr-f-name').value, description: $o('#tr-f-desc').value, area: sel.area, materialKind: sel.kind, materialUrl: ($o('#tr-f-url') ? $o('#tr-f-url').value : '').trim(), materialRef: $o('#tr-f-support') ? Number($o('#tr-f-support').value) || 0 : 0,
                dueDate: $o('#tr-f-due').value || '', repeat: $o('#tr-f-repeat').value, sites: sel.area === 'central' ? (sel.sites === 'all' ? 'all' : [...sel.sites]) : [], positionIds: sel.area === 'central' ? [...sel.positions] : [], userIds: sel.area === 'specific' ? [...sel.people] : [], today: todayLocal() };
            if (sel.kind !== 'link' && sel.kind !== 'video') delete body.materialUrl;
            if (sel.kind !== 'support') delete body.materialRef;
            go.disabled = true;
            try {
                const saved = await save(isEdit, f.id, body);
                close(); Dashboard.showToast(t('main.trSaved'), 'success');
                if (Dashboard.refreshTrainingMenu) Dashboard.refreshTrainingMenu();
                if (PAGE === 'plan') applyPlan(saved); else await load();
            } catch (e) {
                go.disabled = false;
                if (e && e.cancelled) return;
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
        $o('#tr-f-name').focus();
    });
}
// Guarda; si el cambio deja a personas sin la capacitación el servidor avisa (409) y aquí se pide confirmar
async function save(isEdit, id, body) {
    if (!isEdit) return C.api('POST', url('/trainings'), body);
    try { return await C.api('PUT', url(`/trainings/${id}`), body); } catch (e) {
        if (e && e.body && e.body.code === 'TRN_LOSING') {
            if (!(await Dashboard.confirm(t('main.trLosingAsk', { n: e.body.losing })))) throw Object.assign(new Error('cancelled'), { cancelled: true });
            return C.api('PUT', url(`/trainings/${id}`), { ...body, confirm: true });
        }
        throw e;
    }
}
})();
