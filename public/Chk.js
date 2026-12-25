// ---------------------------------------------------------------------------
// CHECADOR en la Web (Daniel, 2026-12-22): «Recursos Humanos › Checador». Las siete pantallas en un solo archivo (cada página dice cuál es en <body data-chk-page>):
//   checadas   una fila por persona y día (entrada, salida, horas, retardo, extra, «Fuera del lugar»); RH corrige o anula una checada y, con su botón, ve dónde estuvo (queda en el historial).
//   analisis   por persona en un periodo: días, horas, tiempo extra, retardos, faltas, saldo de tiempo libre.
//   tiempo     las solicitudes de «tiempo por tiempo» que RH autoriza o rechaza.
//   lugares    los lugares de trabajo con su círculo (geochecador).
//   turnos     el horario de cada persona (hora de entrada y de salida, días y lugar).
//   reglas     tolerancias y «tiempo extra / tiempo por tiempo» (lo legal queda «por confirmar con el abogado»; SGN no calcula nómina).
//   mi         «Mi checador»: lo mismo que ve la persona en la App 1 y en Umbral (ChkMine.js).
// Los datos y las reglas viven en el servidor (endChecadorRoutes.js): aquí solo se pinta lo que manda y se piden los cambios. Un botón sin su hoja en el árbol se ve BLOQUEADO (no oculto).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/checador';
const PAGE = document.body.dataset.chkPage;
const TABLES = {
    checadas: { table: 'chk-checadas', group: 'menu.chkChecadas', columns: ['colChkPerson', 'colChkPosition', 'colChkSite', 'colChkDate', 'colChkIn', 'colChkOut', 'colChkWorked', 'colChkState', 'colChkLate', 'colChkExtra', 'colChkAuth'] },
    analisis: { table: 'chk-analisis', group: 'menu.chkAnalisis', columns: ['colChkPerson', 'colChkPosition', 'colChkSite', 'colChkDaysWorked', 'colChkWorked', 'colChkExtra', 'colChkLateCount', 'colChkAbsent', 'colChkOutside', 'colChkNoLoc', 'colChkBalance'] },
    tiempo: { table: 'chk-tiempo', group: 'menu.chkTiempo', columns: ['colChkPerson', 'colChkTtAsked', 'colChkTtDay', 'colChkTtMinutes', 'colChkTtBalance', 'colChkTtStatus', 'colChkTtDecidedBy'] },
    lugares: { table: 'chk-lugares', group: 'menu.chkLugares', columns: ['colChkPlaceName', 'colChkPlaceRadius', 'colChkPlacePeople', 'colChkPlaceCoords', 'colChkPlaceStatus'] },
    turnos: { table: 'chk-turnos', group: 'menu.chkTurnos', columns: ['colChkPerson', 'colChkPosition', 'colChkSite', 'colChkShiftTime', 'colChkShiftDays', 'colChkShiftPlace'] },
};
const TV = TABLES[PAGE];
const st = { ab: {}, data: null, text: '', range: PAGE === 'analisis' ? 'month' : 'week', status: '', mine: null };
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const tz = () => -new Date().getTimezoneOffset();
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const url = (path, extra) => `${API}${path}${path.includes('?') ? '&' : '?'}tz=${tz()}&lang=${lang()}${extra || ''}`;
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
const failChk = (err) => { const m = err && err.body && err.body.message; Dashboard.showToast(m || C.errorText(err), 'error'); };
const hm = (min) => { const m = Math.max(0, Math.round(Number(min) || 0)); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
const clock = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? new Date(Date.UTC(2000, 0, 1, +m[1], +m[2])).toLocaleTimeString(C.lang(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }) : ''; };
const whenText = (raw) => { if (!raw) return ''; const d = new Date(String(raw)); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
const dayList = (days) => (days || []).map((d) => t(`main.chkDay${d}`)).join(' ');
const chipCell = (col, node) => { const td = document.createElement('td'); td.dataset.col = col; td.appendChild(node); return td; };
const chipOf = (cls, text) => C.chip(`chk-chip ${cls}`, text);
const kpi = (n, key, cls) => `<div class="chk-kpi ${cls || ''}"><b>${esc(n)}</b><span>${esc(t(key))}</span></div>`;
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${t('main.chkNoLeaf')}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
function setClosed(on, key) {
    const c = $('chk-closed'); const b = $('chk-body'); if (!c || !b) return;
    c.hidden = !on; b.hidden = on;
    if (on) c.querySelector('p').textContent = t(key || 'main.chkClosedText');
}

// ---- el arranque ----
(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        if (PAGE === 'mi') { await initMine(); return; }
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); draw(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; draw(); });
        document.querySelectorAll('[data-chk-range]').forEach((b) => b.addEventListener('click', () => { st.range = b.dataset.chkRange; load(); }));
        document.querySelectorAll('[data-chk-status]').forEach((b) => b.addEventListener('click', () => { st.status = b.dataset.chkStatus; load(); }));
    } catch (err) { console.error('Checador: failed to initialize', err); }
})();

function rangeQuery() {
    const today = todayLocal();
    const from = st.range === 'today' ? today : st.range === 'week' ? addDays(today, -6) : st.range === 'month' ? addDays(today, -29) : addDays(today, -89);
    return `&from=${from}&to=${today}`;
}
function markRange() { document.querySelectorAll('[data-chk-range]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chkRange === st.range))); document.querySelectorAll('[data-chk-status]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chkStatus === st.status))); }
async function load() {
    try {
        if (PAGE === 'checadas') applyChecadas(await C.api('GET', url('/checadas', rangeQuery())));
        else if (PAGE === 'analisis') applyAnalisis(await C.api('GET', url('/analisis', rangeQuery())));
        else if (PAGE === 'tiempo') applyTiempo(await C.api('GET', url('/tiempo', st.status ? `&status=${st.status}` : '')));
        else if (PAGE === 'lugares') applyLugares(await C.api('GET', url('/lugares')));
        else if (PAGE === 'turnos') applyTurnos(await C.api('GET', url('/turnos')));
        else if (PAGE === 'reglas') applyReglas(await C.api('GET', url('/reglas')));
        markRange();
    } catch (err) {
        const code = err && err.body && err.body.code;
        if (err && err.status === 403 && (code === 'CHK_OFF' || code === 'CHK_FORBIDDEN')) { setClosed(true, code === 'CHK_OFF' ? 'main.chkOffText' : 'main.chkClosedText'); return; }
        if (err && err.status === 503) { setClosed(true, 'main.chkOffText'); return; }
        console.error('Checador: failed to load', err);
        Dashboard.showToast(t('main.cliLoadError'), 'error');
    }
}
function draw() {
    if (!st.data) return;
    ({ checadas: drawChecadas, analisis: drawAnalisis, tiempo: drawTiempo, lugares: drawLugares, turnos: drawTurnos }[PAGE] || (() => {}))();
}

// ======================= Checadas =======================
function stateChip(s) {
    if (s === 'absent') return chipOf('chk-bad', t('main.chkStAbsent'));
    if (s === 'timeoff') return chipOf('chk-info', t('main.chkStTimeOff'));
    if (s === 'ongoing') return chipOf('chk-info', t('main.chkStOngoing'));
    if (s === 'noout') return chipOf('chk-warn', t('main.chkStNoOut'));
    if (s === 'extra') return chipOf('chk-info', t('main.chkStExtra'));
    return chipOf('chk-good', t('main.chkStOk'));
}
function applyChecadas(b) {
    st.data = b; st.ab = b.abilities || {}; setClosed(false);
    const k = b.kpis;
    $('chk-kpis').innerHTML = kpi(k.people, 'main.chkKpiPeople') + kpi(k.ongoing, 'main.chkKpiOngoing') + kpi(k.late, 'main.chkKpiLate', k.late ? 'chk-warn' : '') + kpi(k.outside, 'main.chkKpiOutside', k.outside ? 'chk-bad' : '') + kpi(k.noLoc, 'main.chkKpiNoLoc') + kpi(k.absent, 'main.chkKpiAbsent', k.absent ? 'chk-bad' : '') + kpi(k.noOut, 'main.chkKpiNoOut', k.noOut ? 'chk-warn' : '') + kpi(k.pendingAuth, 'main.chkKpiAuth', k.pendingAuth ? 'chk-warn' : '');
    $('chk-line').textContent = t('main.chkLineChecadas', { from: C.dayText(b.from), to: C.dayText(b.to) }) + (b.truncated ? ` ${t('main.chkTruncated')}` : '');
    drawChecadas();
}
// lo que se autoriza en la fila: la salida antes de tiempo y el tiempo extra que alguien agregó
const AUTH_ST = { pending: ['chk-warn', 'main.chkAuthPending'], yes: ['chk-good', 'main.chkAuthYes'], no: ['chk-bad', 'main.chkAuthNo'], covered: ['chk-muted', 'main.chkAuthCovered'] };
const authText = (a) => t(a.kind === 'early' ? 'main.chkAuthEarlyChip' : 'main.chkAuthExtraChip', { t: hm(a.min) });
function authCell(r) {
    const td = document.createElement('td'); td.dataset.col = 'colChkAuth';
    (r.auths || []).forEach((a) => {
        const st0 = AUTH_ST[a.auth]; if (!st0) return;
        const line = document.createElement('div');
        line.appendChild(document.createTextNode(`${authText(a)} `));
        line.appendChild(chipOf(st0[0], t(st0[1])));
        td.appendChild(line);
    });
    return td;
}
function openAuth(r) {
    const items = r.auths.filter((a) => a.auth === 'pending');
    const body = items.map((a, i) => `<div class="chk-auth-item" data-i="${i}">
            <p><b>${esc(a.kind === 'early' ? t('main.chkAuthEarlyLine', { time: clock(a.time), t: hm(a.min) }) : t('main.chkAuthExtraLine', { from: clock(a.from), to: clock(a.to), t: hm(a.min) }))}</b></p>
            <p class="admin-hint">${esc(a.note ? t('main.chkAuthWhy', { note: a.note }) : t('main.chkAuthNoWhy'))}</p>
            <label for="chk-a-note-${i}">${esc(t('main.chkAuthNote'))}</label><input type="text" id="chk-a-note-${i}" maxlength="200" autocomplete="off">
            <div class="admin-form-actions"><button type="button" class="btn" data-ok="1" data-help-key="chkAuthOk">${esc(t('main.chkApprove'))}</button><button type="button" class="btn btn-secondary" data-ok="0" data-help-key="chkAuthNoBtn">${esc(t('main.chkReject'))}</button></div>
        </div>`).join('');
    C.modal(`<h3>${esc(t('main.chkAuthTitle', { name: r.name, day: C.dayText(r.date) }))}</h3><p class="admin-hint">${esc(t('main.chkAuthHint'))}</p>${body}
        <p class="admin-error" id="chk-a-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.chkClose'))}</button></div>`, (ov, close) => {
        ov.querySelectorAll('[data-ok]').forEach((btn) => btn.addEventListener('click', async () => {
            const box = btn.closest('[data-i]'); const a = items[Number(box.dataset.i)]; const approve = btn.dataset.ok === '1'; const oops = ov.querySelector('#chk-a-error');
            const path = a.kind === 'early' ? `/checadas/${a.id}/auth` : `/extra/${a.id}/decide`;
            box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
            try {
                await C.api('POST', url(path), { approve, note: box.querySelector('input').value.trim(), lang: lang() });
                Dashboard.showToast(t(approve ? 'main.chkAuthDone' : 'main.chkAuthDoneNo'), 'success');
                box.remove(); if (!ov.querySelector('[data-i]')) close(); load();
            } catch (e) { box.querySelectorAll('button').forEach((b) => { b.disabled = false; }); oops.textContent = (e && e.body && e.body.message) || C.errorText(e); oops.hidden = false; }
        }));
    });
}
function drawChecadas() {
    const ab = st.ab;
    const rows = st.data.rows.filter((r) => matches(st.text, r.name, r.positionName, r.site, r.date)).map((r) => {
        const flags = document.createElement('td'); flags.dataset.col = 'colChkState';
        flags.appendChild(stateChip(r.state));
        if (r.outside) { flags.appendChild(document.createTextNode(' ')); flags.appendChild(chipOf('chk-bad', t('main.chkStOutside'))); } else if (r.noLoc && r.state !== 'absent') { flags.appendChild(document.createTextNode(' ')); flags.appendChild(chipOf('chk-muted', t('main.chkStNoLoc'))); }
        if (r.face) { flags.appendChild(document.createTextNode(' ')); flags.appendChild(chipOf('chk-good', t('main.chkStFace'))); }
        const actions = [
            actionBtn('bx-check-shield', t('main.chkAuthReview'), 'chkAuthReview', ab.canAuth && (r.auths || []).some((a) => a.auth === 'pending'), () => openAuth(r)),
            actionBtn('bx-edit-alt', t('main.chkFix'), 'chkFix', ab.canFix, () => openFix(r)),
            actionBtn('bx-block', t('main.chkVoid'), 'chkVoid', ab.canVoid && (r.inRowId || r.outRowId), () => openVoid(r)),
            actionBtn('bx-map-pin', t('main.chkWhere'), 'chkWhere', ab.canWhere && r.state !== 'absent' && r.state !== 'timeoff', () => openWhere(r)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, r.userId)),
        ];
        return { record: { ...r, id: `${r.userId}-${r.date}` }, actions, cells: [C.cell('colChkPerson', r.name), C.cell('colChkPosition', r.positionName), C.cell('colChkSite', r.site), C.cell('colChkDate', C.dayText(r.date)), C.cell('colChkIn', clock(r.inTime)), C.cell('colChkOut', clock(r.outTime)), C.cell('colChkWorked', r.state === 'absent' || r.state === 'timeoff' ? '' : hm(r.workedMin)), flags, C.cell('colChkLate', r.lateMin ? `${r.lateMin} min` : ''), C.cell('colChkExtra', r.extraMin ? hm(r.extraMin) : ''), authCell(r)] };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.chkEmptyChecadas'), filteredText: t('main.emptyStateText'), hasAny: st.data.rows.length > 0, downloadTitle: `${t('menu.chkChecador')}_${t('menu.chkChecadas')}` });
}
function openFix(r) {
    const kinds = ['in', 'out'].map((k) => `<option value="${k}" ${(k === 'in' ? !r.inTime : !r.outTime) ? 'selected' : ''}>${esc(t(`main.chkKind_${k}`))}</option>`).join('');
    C.modal(`<h3>${esc(t('main.chkFixTitle', { name: r.name, day: C.dayText(r.date) }))}</h3><p class="admin-hint">${esc(t('main.chkFixHint'))}</p>
        <label for="chk-f-kind">${esc(t('main.chkFixKind'))}</label><select id="chk-f-kind">${kinds}</select>
        <label for="chk-f-time">${esc(t('main.chkFixTime'))}</label><input type="time" id="chk-f-time" required>
        <label for="chk-f-note">${esc(t('main.chkFixNote'))}</label><input type="text" id="chk-f-note" maxlength="200" autocomplete="off">
        <p class="admin-error" id="chk-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-chk-go data-help-key="chkFixSave">${esc(t('main.chkSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (ov, close) => {
        ov.querySelector('[data-chk-go]').addEventListener('click', async () => {
            const time = ov.querySelector('#chk-f-time').value; const note = ov.querySelector('#chk-f-note').value.trim(); const err = ov.querySelector('#chk-f-error');
            if (!time || !note) { err.textContent = t('main.chkFixNeed'); err.hidden = false; return; }
            try { await C.api('POST', url('/checadas/fix'), { userId: r.userId, kind: ov.querySelector('#chk-f-kind').value, date: r.date, time, note, tz: tz(), lang: lang() }); close(); Dashboard.showToast(t('main.chkFixed'), 'success'); load(); } catch (e) { err.textContent = (e && e.body && e.body.message) || C.errorText(e); err.hidden = false; }
        });
    });
}
async function openVoid(r) {
    const which = r.outRowId ? [['out', r.outRowId]] : [];
    if (r.inRowId) which.unshift(['in', r.inRowId]);
    const opts = which.map(([k, id]) => `<option value="${id}">${esc(t(`main.chkKind_${k}`))}</option>`).join('');
    C.modal(`<h3>${esc(t('main.chkVoidTitle', { name: r.name, day: C.dayText(r.date) }))}</h3><p class="admin-hint">${esc(t('main.chkVoidHint'))}</p>
        <label for="chk-v-which">${esc(t('main.chkVoidWhich'))}</label><select id="chk-v-which">${opts}</select>
        <label for="chk-v-note">${esc(t('main.chkFixNote'))}</label><input type="text" id="chk-v-note" maxlength="200" autocomplete="off">
        <p class="admin-error" id="chk-v-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-chk-go data-help-key="chkVoidSave">${esc(t('main.chkVoid'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (ov, close) => {
        ov.querySelector('[data-chk-go]').addEventListener('click', async () => {
            const note = ov.querySelector('#chk-v-note').value.trim(); const err = ov.querySelector('#chk-v-error');
            if (!note) { err.textContent = t('main.chkFixNeed'); err.hidden = false; return; }
            try { await C.api('POST', url(`/checadas/${ov.querySelector('#chk-v-which').value}/void`), { note, lang: lang() }); close(); Dashboard.showToast(t('main.chkVoided'), 'success'); load(); } catch (e) { err.textContent = (e && e.body && e.body.message) || C.errorText(e); err.hidden = false; }
        });
    });
}
async function openWhere(r) {
    let w;
    try { w = await C.api('GET', url('/where', `&userId=${r.userId}&date=${r.date}`)); } catch (e) { failChk(e); return; }
    C.modal(`<h3>${esc(t('main.chkWhereTitle', { name: r.name, day: C.dayText(r.date) }))}</h3><p class="admin-hint">${esc(t('main.chkWhereLogged'))}</p><div class="chk chk-mini-map">${window.ChkMine.where(w, lang)}</div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.chkClose'))}</button></div>`, () => {});
    load();
}

// ======================= Análisis (con el tiempo extra) =======================
function applyAnalisis(b) {
    st.data = b; st.ab = b.abilities || {}; setClosed(false);
    const k = b.kpis;
    $('chk-kpis').innerHTML = kpi(k.people, 'main.chkKpiPeople') + kpi(hm(k.workedMin), 'main.chkKpiWorked') + kpi(b.rules.otOn ? hm(k.extraMin) : t('main.chkUndefined'), 'main.chkKpiExtra') + kpi(k.lateCount, 'main.chkKpiLate', k.lateCount ? 'chk-warn' : '') + kpi(k.absentCount, 'main.chkKpiAbsent', k.absentCount ? 'chk-bad' : '');
    $('chk-line').textContent = t('main.chkLineAnalisis', { from: C.dayText(b.from), to: C.dayText(b.to) }) + (b.rules.otOn ? '' : ` ${t('main.chkOtNotDefined')}`);
    drawAnalisis();
}
function drawAnalisis() {
    const d = st.data;
    const rows = d.rows.filter((r) => matches(st.text, r.name, r.positionName, r.site)).map((r) => ({
        record: { ...r, id: r.userId }, actions: [C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, r.userId))],
        cells: [C.cell('colChkPerson', r.name), C.cell('colChkPosition', r.positionName), C.cell('colChkSite', r.site), C.cell('colChkDaysWorked', r.hasShift || r.daysWorked ? r.daysWorked : ''), C.cell('colChkWorked', hm(r.workedMin)), C.cell('colChkExtra', d.rules.otOn ? hm(r.extraMin) : t('main.chkUndefined')),
            C.cell('colChkLateCount', r.lateCount), C.cell('colChkAbsent', r.hasShift ? r.absentCount : ''), C.cell('colChkOutside', r.outsideCount), C.cell('colChkNoLoc', r.noLocCount), C.cell('colChkBalance', r.availableMin == null ? t('main.chkUndefined') : hm(Math.max(0, r.availableMin)))],
    }));
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.chkEmptyAnalisis'), filteredText: t('main.emptyStateText'), hasAny: d.rows.length > 0, downloadTitle: `${t('menu.chkChecador')}_${t('menu.chkAnalisis')}` });
}

// ======================= Tiempo por tiempo =======================
const TT_ST = { pending: ['chk-info', 'main.chkTtPending'], approved: ['chk-good', 'main.chkTtApproved'], rejected: ['chk-bad', 'main.chkTtRejected'], cancelled: ['chk-muted', 'main.chkTtCancelled'] };
function applyTiempo(b) {
    st.data = b; st.ab = b.abilities || {}; setClosed(false);
    $('chk-line').textContent = !b.rules.otOn ? t('main.chkOtNotDefined') : !b.rules.ttDefined ? t('main.chkTtNotDefined') : t('main.chkLineTiempo', { n: b.kpis.pending });
    drawTiempo();
}
function drawTiempo() {
    const d = st.data;
    const rows = d.items.filter((r) => matches(st.text, r.name, r.day)).map((r) => {
        const pending = r.status === 'pending';
        const actions = [
            actionBtn('bx-check', t('main.chkApprove'), 'chkApprove', st.ab.canDecide && pending, () => decide(r, true)),
            actionBtn('bx-x', t('main.chkReject'), 'chkReject', st.ab.canDecide && pending, () => decide(r, false)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, r.id)),
        ];
        return { record: r, actions, cells: [C.cell('colChkPerson', r.name), C.cell('colChkTtAsked', whenText(r.askedAt)), C.cell('colChkTtDay', C.dayText(r.day)), C.cell('colChkTtMinutes', hm(r.minutes)), C.cell('colChkTtBalance', r.beforeMin == null ? '' : `${hm(r.beforeMin)} → ${hm(r.afterMin)}`), chipCell('colChkTtStatus', chipOf(TT_ST[r.status][0], t(TT_ST[r.status][1]))), C.cell('colChkTtDecidedBy', r.decidedBy ? `${r.decidedBy}${r.note ? ` · ${r.note}` : ''}` : '')] };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.chkEmptyTiempo'), filteredText: t('main.emptyStateText'), hasAny: d.items.length > 0, downloadTitle: `${t('menu.chkChecador')}_${t('menu.chkTiempo')}` });
}
function decide(r, approve) {
    C.modal(`<h3>${esc(t(approve ? 'main.chkApproveTitle' : 'main.chkRejectTitle', { name: r.name, day: C.dayText(r.day), time: hm(r.minutes) }))}</h3><p class="admin-hint">${esc(t('main.chkDecideHint'))}</p>
        <label for="chk-d-note">${esc(t('main.chkDecideNote'))}</label><input type="text" id="chk-d-note" maxlength="200" autocomplete="off">
        <p class="admin-error" id="chk-d-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-chk-go data-help-key="chkDecideSave">${esc(t(approve ? 'main.chkApprove' : 'main.chkReject'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (ov, close) => {
        ov.querySelector('[data-chk-go]').addEventListener('click', async () => {
            const err = ov.querySelector('#chk-d-error');
            try { await C.api('POST', url(`/tiempo/${r.id}/decide`), { approve, note: ov.querySelector('#chk-d-note').value.trim(), tz: tz(), lang: lang() }); close(); Dashboard.showToast(t(approve ? 'main.chkApproved' : 'main.chkRejected'), 'success'); load(); } catch (e) { err.textContent = (e && e.body && e.body.message) || C.errorText(e); err.hidden = false; }
        });
    });
}

// ======================= Lugares =======================
function applyLugares(b) {
    st.data = b; st.ab = b.abilities || {}; setClosed(false);
    $('chk-line').textContent = t('main.chkLineLugares', { n: b.items.length, tol: b.gpsTolM });
    drawLugares();
    C.mountNewButton(TV.table, 'chk-new', 'main.chkPlaceNew', 'chkPlaceNew', () => openPlace(null));
    const btn = $('chk-new'); if (btn) { btn.disabled = !st.ab.canPlaceNew; btn.title = st.ab.canPlaceNew ? '' : t('main.chkNoLeaf'); }
}
function drawLugares() {
    const d = st.data;
    const rows = d.items.filter((p) => matches(st.text, p.name)).map((p) => ({
        record: p, actions: [actionBtn('bx-edit', t('main.chkEdit'), 'chkPlaceEdit', st.ab.canPlaceEdit, () => openPlace(p)), C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, p.id))],
        cells: [C.cell('colChkPlaceName', p.name), C.cell('colChkPlaceRadius', `${p.radiusM} m`), C.cell('colChkPlacePeople', p.people), (() => { const td = document.createElement('td'); td.dataset.col = 'colChkPlaceCoords'; const a = document.createElement('a'); a.href = `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} · ${t('main.chkOpenMap')}`; td.appendChild(a); return td; })(), chipCell('colChkPlaceStatus', chipOf(p.active ? 'chk-good' : 'chk-muted', t(p.active ? 'main.chkPlaceActive' : 'main.chkPlaceInactive')))],
    }));
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.chkEmptyLugares'), filteredText: t('main.emptyStateText'), hasAny: d.items.length > 0, downloadTitle: `${t('menu.chkChecador')}_${t('menu.chkLugares')}` });
}
function openPlace(p) {
    const lim = st.data.limits; const f = p || { name: '', lat: '', lng: '', radiusM: 150, active: true };
    C.modal(`<h3>${esc(t(p ? 'main.chkPlaceEditTitle' : 'main.chkPlaceNewTitle'))}</h3><p class="admin-hint">${esc(t('main.chkPlaceHint'))}</p>
        <label for="chk-p-name">${esc(t('main.colChkPlaceName'))}</label><input type="text" id="chk-p-name" maxlength="${esc(lim.name)}" autocomplete="off" value="${esc(f.name)}">
        <button type="button" class="btn btn-secondary" id="chk-p-here" data-help-key="chkPlaceHere">${esc(t('main.chkPlaceHere'))}</button>
        <div class="chk-row2"><div><label for="chk-p-lat">${esc(t('main.chkLat'))}</label><input type="number" step="any" id="chk-p-lat" value="${esc(f.lat)}"></div><div><label for="chk-p-lng">${esc(t('main.chkLng'))}</label><input type="number" step="any" id="chk-p-lng" value="${esc(f.lng)}"></div></div>
        <label for="chk-p-rad">${esc(t('main.chkPlaceRadius', { min: lim.radiusMin, max: lim.radiusMax }))}</label><input type="number" id="chk-p-rad" min="${esc(lim.radiusMin)}" max="${esc(lim.radiusMax)}" value="${esc(f.radiusM)}">
        ${p ? `<label class="chk-days-pick"><input type="checkbox" id="chk-p-active" ${f.active ? 'checked' : ''}> ${esc(t('main.chkPlaceActive'))}</label>` : ''}
        <p class="admin-error" id="chk-p-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-chk-go data-help-key="chkPlaceSave">${esc(t('main.chkSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (ov, close) => {
        ov.querySelector('#chk-p-here').addEventListener('click', () => {
            if (!navigator.geolocation) { return; }
            navigator.geolocation.getCurrentPosition((pos) => { ov.querySelector('#chk-p-lat').value = pos.coords.latitude.toFixed(6); ov.querySelector('#chk-p-lng').value = pos.coords.longitude.toFixed(6); }, () => Dashboard.showToast(t('main.chkPlaceNoGps'), 'error'), { enableHighAccuracy: true, timeout: 12000 });
        });
        ov.querySelector('[data-chk-go]').addEventListener('click', async () => {
            const err = ov.querySelector('#chk-p-error');
            const body = { name: ov.querySelector('#chk-p-name').value.trim(), lat: Number(ov.querySelector('#chk-p-lat').value), lng: Number(ov.querySelector('#chk-p-lng').value), radiusM: Number(ov.querySelector('#chk-p-rad').value), lang: lang() };
            if (p) body.active = ov.querySelector('#chk-p-active').checked;
            try { await C.api(p ? 'PUT' : 'POST', url(p ? `/lugares/${p.id}` : '/lugares'), body); close(); Dashboard.showToast(t('main.chkSaved'), 'success'); load(); } catch (e) { err.textContent = (e && e.body && e.body.message) || C.errorText(e); err.hidden = false; }
        });
    });
}

// ======================= Turnos =======================
function applyTurnos(b) { st.data = b; st.ab = b.abilities || {}; setClosed(false); $('chk-line').textContent = t('main.chkLineTurnos', { n: b.items.filter((x) => x.shift).length, total: b.items.length }); drawTurnos(); if (window.ChkCal) window.ChkCal.show({ C, url, fail: failChk, missing: b.items.filter((x) => !x.shift).map((x) => x.name) }); }
function drawTurnos() {
    const d = st.data; const placeName = (id) => { const x = d.places.find((p) => p.id === id); return x ? x.name : ''; };
    const rows = d.items.filter((r) => matches(st.text, r.name, r.positionName, r.site)).map((r) => ({
        record: { ...r, id: r.userId }, actions: [actionBtn('bx-time-five', t(r.shift ? 'main.chkShiftEdit' : 'main.chkShiftSet'), 'chkShiftEdit', st.ab.canShiftSave, () => openShift(r)), actionBtn('bx-trash', t('main.chkShiftRemove'), 'chkShiftRemove', st.ab.canShiftRemove && r.shift, () => removeShift(r)), actionBtn('bx-link', t('main.chkLink'), 'chkShiftQr', st.ab.canShiftQr, () => openLink({ base: `/turnos/${r.userId}/umbral`, name: r.name })), C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, r.userId))],
        cells: [C.cell('colChkPerson', r.name), C.cell('colChkPosition', r.positionName), C.cell('colChkSite', r.site), C.cell('colChkShiftTime', r.shift ? `${clock(r.shift.start)} – ${clock(r.shift.end)}` : t('main.chkNoShift')), C.cell('colChkShiftDays', r.shift ? dayList(r.shift.dayList) : ''), C.cell('colChkShiftPlace', r.shift && r.shift.placeId ? placeName(r.shift.placeId) : '')],
    }));
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.chkEmptyTurnos'), filteredText: t('main.emptyStateText'), hasAny: d.items.length > 0, downloadTitle: `${t('menu.chkChecador')}_${t('menu.chkTurnos')}` });
}
function openShift(r) {
    const s = r.shift || { start: '08:00', end: '17:00', dayList: [0, 1, 2, 3, 4], placeId: null };
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => `<label><input type="checkbox" name="chk-day" value="${i}" ${s.dayList.includes(i) ? 'checked' : ''}> ${esc(t(`main.chkDay${i}`))}</label>`).join('');
    const places = `<option value="">${esc(t('main.chkNoPlace'))}</option>${st.data.places.map((p) => `<option value="${p.id}" ${s.placeId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}`;
    C.modal(`<h3>${esc(t('main.chkShiftTitle', { name: r.name }))}</h3><p class="admin-hint">${esc(t('main.chkShiftHint'))}</p>
        <div class="chk-row2"><div><label for="chk-s-start">${esc(t('main.chkShiftStart'))}</label><input type="time" id="chk-s-start" value="${esc(s.start)}"></div><div><label for="chk-s-end">${esc(t('main.chkShiftEnd'))}</label><input type="time" id="chk-s-end" value="${esc(s.end)}"></div></div>
        <label>${esc(t('main.colChkShiftDays'))}</label><div class="chk-days-pick">${days}</div>
        <label for="chk-s-place">${esc(t('main.colChkShiftPlace'))}</label><select id="chk-s-place">${places}</select>
        <p class="admin-error" id="chk-s-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-chk-go data-help-key="chkShiftSave">${esc(t('main.chkSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (ov, close) => {
        ov.querySelector('[data-chk-go]').addEventListener('click', async () => {
            const err = ov.querySelector('#chk-s-error');
            const list = [...ov.querySelectorAll('input[name="chk-day"]:checked')].map((x) => Number(x.value));
            const body = { userId: r.userId, start: ov.querySelector('#chk-s-start').value, end: ov.querySelector('#chk-s-end').value, days: list, placeId: ov.querySelector('#chk-s-place').value ? Number(ov.querySelector('#chk-s-place').value) : null, tz: tz(), lang: lang() };
            try { await C.api('PUT', url('/turnos'), body); close(); Dashboard.showToast(t('main.chkSaved'), 'success'); load(); } catch (e) { err.textContent = (e && e.body && e.body.message) || C.errorText(e); err.hidden = false; }
        });
    });
}
// ---- «Enlazar Umbral»: se lee «Mi código» de la persona (con la cámara o escrito) y ELLA acepta en su celular. o = { base, name?, mine?, onState? } ----
// lo que trae el QR («sgn-yo:XXXXXXXX») o lo que se escribe («ABCD 2345») → el código, o ''
const codeOf = (text) => { const s = String(text || '').trim().replace(/^sgn-yo:/i, '').replace(/[\s-]+/g, '').toUpperCase(); return /^[A-HJKMNP-Z2-9]{8}$/.test(s) ? s : ''; };
// el lector del navegador, o el de reserva (iPhone, computadora) que se pide solo al usar la cámara
function needDetector() {
    if ('BarcodeDetector' in window) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const el = document.createElement('script'); el.src = 'BarcodeDetectorFallback.js';
        el.onload = () => ('BarcodeDetector' in window ? resolve() : reject(new Error('reader'))); el.onerror = () => { el.remove(); reject(new Error('reader')); };
        document.head.appendChild(el);
    });
}
async function openLink(o) {
    let state;
    try { state = await C.api('GET', url(o.base)); } catch (e) { failChk(e); return; }
    C.modal(`<h3>${esc(o.mine ? t('main.chkLinkTitleMine') : t('main.chkLinkTitle', { name: o.name }))}</h3><div id="chk-qr-body" aria-live="polite"></div>
        <p class="admin-error" id="chk-qr-error" role="alert" hidden></p>
        <div class="admin-form-actions" id="chk-qr-actions"></div>`, (ov, close) => {
        const body = ov.querySelector('#chk-qr-body'); const actions = ov.querySelector('#chk-qr-actions'); const err = ov.querySelector('#chk-qr-error');
        let timer = 0;
        const fail = (e) => { err.textContent = typeof e === 'string' ? e : (e && e.body && e.body.message) || C.errorText(e); err.hidden = false; };
        const button = (label, cls, helpKey, onClick) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; if (helpKey) b.dataset.helpKey = helpKey; b.addEventListener('click', onClick); actions.appendChild(b); return b; };
        const closeBtn = (key) => button(t(key || 'main.chkClose'), 'btn btn-secondary', '', close);
        const update = (next) => { state = next; if (o.onState) o.onState(next); draw(); };
        const post = async (path, payload) => { err.hidden = true; try { update(await C.api('POST', url(`${o.base}/${path}`), payload || {})); return true; } catch (e) { fail(e); return false; } };
        // mientras falta que acepte, se pregunta cada pocos segundos
        const watch = () => {
            clearTimeout(timer);
            timer = setTimeout(async () => {
                if (!body.isConnected) return;
                let next;
                try { next = await C.api('GET', url(o.base)); } catch { watch(); return; }
                if (!body.isConnected) return;
                if (next.linked) Dashboard.showToast(t('main.chkLinkOk'), 'success');
                if (next.linked || !next.request || next.request.status !== 'pending') update(next); else watch();
            }, 4000);
        };
        async function scan() {
            err.hidden = true;
            const box = body.querySelector('.chk-scan'); const video = box.querySelector('video');
            if (!box.hidden) return;
            let stream;
            try { await needDetector(); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { fail(t('main.chkLinkNoCamera')); type(); return; }
            const stop = () => { stream.getTracks().forEach((track) => track.stop()); box.hidden = true; };
            if (!video.isConnected) { stop(); return; }
            video.srcObject = stream; box.hidden = false;
            await video.play().catch(() => {});
            const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
            const tick = async () => {
                if (!video.isConnected || box.hidden) { stop(); return; }
                let found = [];
                try { found = await detector.detect(video); } catch { found = []; }
                if (!found[0]) { setTimeout(tick, 200); return; }
                const code = codeOf(found[0].rawValue); stop();
                if (code) post('request', { code }); else fail(t('main.chkLinkBad'));
            };
            tick();
        }
        function type() {
            const entry = body.querySelector('.chk-code-entry'); if (!entry) return;
            body.querySelector('.chk-scan').hidden = true;
            entry.hidden = false; entry.querySelector('input').focus();
        }
        const typed = () => { const code = codeOf(body.querySelector('#chk-code-in').value); if (!code) { fail(t('main.chkLinkBad')); return; } post('request', { code }); };
        function draw() {
            clearTimeout(timer); err.hidden = true; actions.innerHTML = '';
            if (state.linked) {
                body.innerHTML = `<p>${esc(o.mine ? t('main.chkUmbralLinked') : t('main.chkQrLinked', { date: C.dayText(String(state.linkedAt || '').slice(0, 10)) }))}</p>`;
                button(t(o.mine ? 'main.chkUmbralUnlink' : 'main.chkQrUnlink'), 'btn', o.mine ? 'chkUmbralUnlink' : 'chkShiftQrUnlink', async () => {
                    if (!(await Dashboard.confirm(o.mine ? t('main.chkUmbralUnlinkAsk') : t('main.chkQrUnlinkAsk', { name: o.name })))) return;
                    if (await post('unlink')) Dashboard.showToast(t('main.chkQrUnlinked'), 'success');
                });
                closeBtn(); return;
            }
            if (state.request && state.request.status === 'pending') {
                body.innerHTML = `<p>${esc(o.mine ? t('main.chkLinkWaitingMine') : t('main.chkLinkWaiting', { name: o.name }))}</p>`;
                button(t('main.chkLinkCancel'), 'btn btn-secondary', 'chkLinkCancel', () => post('cancel'));
                closeBtn(); watch(); return;
            }
            body.innerHTML = `${state.request && state.request.status === 'rejected' ? `<p class="admin-error">${esc(t('main.chkLinkRejected'))}</p>` : ''}<p>${esc(t(o.mine ? 'main.chkLinkStepsMine' : 'main.chkLinkSteps'))}</p>
                <div class="chk-scan" hidden><video playsinline muted></video><p class="admin-hint">${esc(t('main.chkLinkAim'))}</p></div>
                <div class="chk-code-entry" hidden><label for="chk-code-in">${esc(t('main.chkLinkCode'))}</label><input type="text" id="chk-code-in" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD 2345"><button type="button" class="btn" data-help-key="chkLinkDo">${esc(t('main.chkLinkDo'))}</button></div>`;
            body.querySelector('.chk-code-entry button').addEventListener('click', typed);
            body.querySelector('#chk-code-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') typed(); });
            button(t(o.mine ? 'main.chkLinkScanMine' : 'main.chkLinkScan'), 'btn', 'chkLinkScan', scan);
            button(t('main.chkLinkType'), 'btn btn-secondary', 'chkLinkType', type);
            closeBtn('main.cliCancelDialog');
        }
        draw();
    });
}
async function removeShift(r) {
    if (!(await Dashboard.confirm(t('main.chkShiftRemoveAsk', { name: r.name })))) return;
    try { await C.api('DELETE', url(`/turnos/${r.userId}`)); Dashboard.showToast(t('main.chkShiftRemoved'), 'success'); load(); } catch (e) { failChk(e); }
}

// ======================= Reglas =======================
function applyReglas(b) {
    st.data = b; st.ab = b.abilities || {}; setClosed(false);
    const r = b.rules; const can = !!st.ab.canRulesSave; const dis = can ? '' : 'disabled';
    $('chk-rules').innerHTML = `
        <div class="chk-rule"><label for="chk-r-late">${esc(t('main.chkRuleLate'))}</label><input type="number" id="chk-r-late" min="0" max="120" value="${esc(r.lateTolMin)}" ${dis}><small>${esc(t('main.chkRuleLateHint', { n: b.defaults.lateTolMin }))}</small></div>
        <div class="chk-rule"><label for="chk-r-gps">${esc(t('main.chkRuleGps'))}</label><input type="number" id="chk-r-gps" min="0" max="500" value="${esc(r.gpsTolM)}" ${dis}><small>${esc(t('main.chkRuleGpsHint', { n: b.defaults.gpsTolM }))}</small></div>
        <div class="chk-rule"><label><input type="checkbox" id="chk-r-ot" ${r.otOn ? 'checked' : ''} ${dis}> ${esc(t('main.chkRuleOt'))}</label><small>${esc(t('main.chkRuleOtHint'))} <span class="chk-pending-tag">${esc(t('main.chkLawyer'))}</span></small>
            <label for="chk-r-grace">${esc(t('main.chkRuleGrace'))}</label><input type="number" id="chk-r-grace" min="0" max="240" value="${esc(r.otGraceMin)}" ${dis}></div>
        <div class="chk-rule"><label for="chk-r-tt">${esc(t('main.chkRuleTt'))}</label><input type="number" id="chk-r-tt" step="0.25" min="0.25" max="10" placeholder="${esc(t('main.chkUndefined'))}" value="${r.ttRatio == null ? '' : esc(r.ttRatio)}" ${dis}><small>${esc(t('main.chkRuleTtHint'))} <span class="chk-pending-tag">${esc(t('main.chkLawyer'))}</span></small></div>
        <div class="chk-rule"><label><input type="checkbox" id="chk-r-entry" ${r.entryAlert ? 'checked' : ''} ${dis}> ${esc(t('main.chkRuleEntry'))}</label></div>
        <div class="chk-rule"><label><input type="checkbox" id="chk-r-forgot" ${r.forgotAlert ? 'checked' : ''} ${dis}> ${esc(t('main.chkRuleForgot'))}</label><label for="chk-r-forgoth">${esc(t('main.chkRuleForgotH'))}</label><input type="number" id="chk-r-forgoth" min="4" max="48" value="${esc(r.forgotAfterH)}" ${dis}></div>
        <div class="chk-rule"><label>${esc(t('main.chkRuleFollow'))}</label><span class="chk-chip chk-muted">${esc(t('main.chkRuleFollowOff'))}</span><small>${esc(t('main.chkRuleFollowHint'))}</small></div>
        <p class="admin-hint">${esc(t('main.chkRulesNoPayroll'))}</p>
        <div><button type="button" class="btn" id="chk-r-save" data-help-key="chkRulesSave" ${dis} ${can ? '' : `title="${esc(t('main.chkNoLeaf'))}"`}>${esc(t('main.chkSave'))}</button></div>`;
    $('chk-r-save').onclick = async () => {
        const tt = $('chk-r-tt').value.trim();
        const body = { lateTolMin: Number($('chk-r-late').value), gpsTolM: Number($('chk-r-gps').value), otOn: $('chk-r-ot').checked, otGraceMin: Number($('chk-r-grace').value), ttRatio: tt === '' ? '' : Number(tt), entryAlert: $('chk-r-entry').checked, forgotAlert: $('chk-r-forgot').checked, forgotAfterH: Number($('chk-r-forgoth').value), lang: lang() };
        try { await C.api('PUT', url('/reglas'), body); Dashboard.showToast(t('main.chkSaved'), 'success'); load(); } catch (e) { failChk(e); }
    };
}

// ======================= Mi checador (la persona) =======================
async function initMine() {
    const host = $('chk-mine');
    let ab = {};
    try { const u = await C.api('GET', url('/umbral')); st.mine = u; } catch (e) { const code = e && e.body && e.body.code; if (e && e.status === 403 || e && e.status === 503 || code === 'CHK_NOT_PERSON') { setClosed(true, code === 'CHK_NOT_PERSON' ? 'main.chkNotPerson' : e.status === 403 && code === 'CHK_OFF' ? 'main.chkOffText' : 'main.chkClosedText'); return; } }
    setClosed(false);
    window.ChkMine.mount(host, {
        lang, noQueue: true, scope: 'web', toast: (m) => Dashboard.showToast(m, 'success'),
        api: async (method, sub, body) => {
            const path = sub.replace(/^\//, '');
            const res = await fetch(`${API}/mine/${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
            return { status: res.status, json: await res.json().catch(() => ({})) };
        },
    });
    host.classList.add('chk-embedded'); const root = host.querySelector('.chk'); if (root) root.classList.add('chk-embedded');
    drawUmbral(ab);
}
function drawUmbral() {
    const box = $('chk-umbral'); if (!box || !st.mine) return;
    const u = st.mine;
    if (!u.canLink && !u.linked) { box.hidden = true; return; }
    box.hidden = false;
    const waiting = !u.linked && u.request && u.request.status === 'pending';
    box.innerHTML = `<h2 class="cli-h">${esc(t('main.chkUmbralTitle'))}</h2><p class="admin-hint">${esc(t(u.linked ? 'main.chkUmbralLinked' : waiting ? 'main.chkLinkWaitingMine' : 'main.chkUmbralHint'))}</p><div class="admin-form-actions" id="chk-umbral-actions"></div>`;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.setAttribute('data-help-key', u.linked ? 'chkUmbralUnlink' : 'chkUmbralCode');
    b.textContent = t(u.linked ? 'main.chkUmbralUnlink' : waiting ? 'main.chkLinkSee' : 'main.chkLinkMine'); b.disabled = !u.canLink;
    b.addEventListener('click', async () => {
        if (!u.linked) { openLink({ base: '/umbral', mine: true, onState: (next) => { st.mine = next; drawUmbral(); } }); return; }
        if (!(await Dashboard.confirm(t('main.chkUmbralUnlinkAsk')))) return;
        try { st.mine = await C.api('POST', url('/umbral/unlink'), {}); drawUmbral(); } catch (e) { failChk(e); }
    });
    $('chk-umbral-actions').appendChild(b);
}
})();
