// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Servicios y equipo (Daniel, 2026-12-10).
// Lo que el negocio ofrece (servicios con duración y precio), quién atiende y el horario semanal (cada 30 minutos, en la hora del negocio). Es lo que la app del cliente final ofrece al agendar.
// Dos tablas estándar (ec-servicios y ec-equipo, con Control Interno) y el horario; cada cambio queda en su historial. Los botones y qué columnas se pueden editar son del árbol (abilities).
// Rutas en endCustomersRoutes.js (/api/business/ec/overview, services, staff, schedule).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/ec';
const SV = { table: 'ec-servicios', group: 'menu.cliServicios', columns: ['colEcSvNombre', 'colEcSvDuracion', 'colEcSvPrecio', 'colEcSvEstatus'] };
const EQ = { table: 'ec-equipo', group: 'menu.cliServicios', columns: ['colEcEqNombre', 'colEcEqEstatus', 'colEcEqUsuario'] };
const st = { ab: {}, services: [], staff: [], users: [], schedule: [], tz: '', giro: '', currency: 'MXN', clientId: 0, text: '', limits: { name: 60 } };
const $ = (id) => document.getElementById(id);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        $('cli-sched-history')?.addEventListener('click', () => Dashboard.openChangeHistory('ec-horario', st.clientId));
        $('cli-sched-save')?.addEventListener('click', saveSchedule);
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTables(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTables(); });
    } catch (err) {
        console.error('Servicios y equipo: failed to initialize', err);
    }
})();

async function load() {
    try {
        const body = await C.api('GET', `${API}/overview`);
        st.ab = body.abilities || {}; st.services = body.services || []; st.staff = body.staff || []; st.users = body.users || []; st.schedule = body.schedule || [];
        st.tz = body.timeZone || ''; st.giro = body.giro || ''; st.currency = body.currency || 'MXN'; st.clientId = body.clientId; st.limits = body.limits || st.limits;
        drawTables(); drawSchedule(); mountButtons();
    } catch (err) {
        console.error('Servicios y equipo: failed to load', err);
        Dashboard.showToast(t('main.cliLoadError'), 'error');
    }
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const activeChip = (col, active, helpKey) => { const td = document.createElement('td'); td.dataset.col = col; if (helpKey) td.setAttribute('data-help-key', helpKey); td.appendChild(C.chip(active ? 'cli-chip-on' : 'cli-chip-off', t(active ? 'main.cliOn' : 'main.cliOff'))); return td; };

function drawTables() {
    const canEditSv = st.ab.canEditServiceName || st.ab.canEditServiceDuration || st.ab.canEditServicePrice || st.ab.canEditServiceStatus;
    const svRows = st.services.filter((s) => matches(st.text, s.name)).map((s) => {
        const actions = [];
        if (canEditSv) actions.push(C.iconBtn('bx-edit', t('main.cliEdit'), 'cliEdit', () => openService(s)));
        if (st.ab.canDeleteService) actions.push(C.iconBtn('bx-trash', t('main.cliDelete'), 'cliDelete', () => removeService(s)));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(SV.table, s.id)));
        return { record: s, actions, cells: [C.cell('colEcSvNombre', s.name), C.cell('colEcSvDuracion', s.durationMin), C.cell('colEcSvPrecio', C.priceText(s.price, st.currency)), activeChip('colEcSvEstatus', s.active)] };
    });
    C.drawTable({ tableKey: SV.table, group: SV.group, columns: SV.columns, rows: svRows, emptyText: t('main.cliSvEmpty'), filteredText: t('main.emptyStateText'), hasAny: st.services.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.cliSvTitle')}` });

    const canEditEq = st.ab.canEditStaffName || st.ab.canEditStaffStatus || st.ab.canEditStaffUser;
    const eqRows = st.staff.filter((m) => matches(st.text, m.name)).map((m) => {
        const actions = [];
        if (canEditEq) actions.push(C.iconBtn('bx-edit', t('main.cliEdit'), 'cliEdit', () => openStaff(m)));
        if (st.ab.canDeleteStaff) actions.push(C.iconBtn('bx-trash', t('main.cliDelete'), 'cliDelete', () => removeStaff(m)));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(EQ.table, m.id)));
        return { record: m, actions, cells: [C.cell('colEcEqNombre', m.name), activeChip('colEcEqEstatus', m.active), C.cell('colEcEqUsuario', m.userName)] };
    });
    C.drawTable({ tableKey: EQ.table, group: EQ.group, columns: EQ.columns, rows: eqRows, emptyText: t('main.cliEqEmpty'), filteredText: t('main.emptyStateText'), hasAny: st.staff.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.cliEqTitle')}` });
}
function mountButtons() {
    if (st.ab.canCreateService) C.mountNewButton(SV.table, 'cli-sv-new', 'main.cliSvNew', 'cliSvNew', () => openService(null));
    if (st.ab.canCreateStaff) C.mountNewButton(EQ.table, 'cli-eq-new', 'main.cliEqNew', 'cliEqNew', () => openStaff(null));
}

// ---- servicios ----
function openService(service) {
    const isNew = !service;
    const can = (k) => isNew || st.ab[k];
    C.modal(`<h3>${esc(t(isNew ? 'main.cliSvNewTitle' : 'main.cliSvEditTitle'))}</h3>
        <label for="cli-sv-name">${esc(t('main.cliSvName'))}</label>
        <input type="text" id="cli-sv-name" maxlength="${st.limits.name}" autocomplete="off" value="${esc(service ? service.name : '')}"${can('canEditServiceName') ? '' : ' disabled'}>
        <label for="cli-sv-dur">${esc(t('main.cliSvDuration'))}</label>
        <input type="number" id="cli-sv-dur" min="5" max="480" step="5" value="${service ? service.durationMin : 30}"${can('canEditServiceDuration') ? '' : ' disabled'}>
        <label for="cli-sv-price">${esc(t('main.cliSvPrice'))} (${esc(st.currency)})</label>
        <input type="number" id="cli-sv-price" min="0" step="0.01" value="${service ? service.price : ''}"${can('canEditServicePrice') ? '' : ' disabled'}>
        ${isNew ? '' : `<label class="cli-check"><input type="checkbox" id="cli-sv-active"${service.active ? ' checked' : ''}${st.ab.canEditServiceStatus ? '' : ' disabled'}> ${esc(t('main.cliSvActive'))}</label>`}
        <p class="admin-error" id="cli-sv-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.cliSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#cli-sv-error'); const go = overlay.querySelector('[data-cli-go]');
        const submit = async () => {
            const body = {};
            if (can('canEditServiceName')) body.name = overlay.querySelector('#cli-sv-name').value;
            if (can('canEditServiceDuration')) body.durationMin = overlay.querySelector('#cli-sv-dur').value;
            if (can('canEditServicePrice')) body.price = overlay.querySelector('#cli-sv-price').value;
            if (!isNew && st.ab.canEditServiceStatus) body.active = overlay.querySelector('#cli-sv-active').checked;
            go.disabled = true;
            try {
                if (isNew) await C.api('POST', `${API}/services`, body); else await C.api('PUT', `${API}/services/${service.id}`, body);
                close(); Dashboard.showToast(t('main.cliSvSaved'), 'success'); await load();
            } catch (e) { go.disabled = false; err.textContent = C.errorText(e); err.hidden = false; }
        };
        go.addEventListener('click', submit);
        overlay.querySelectorAll('input[type="text"], input[type="number"]').forEach((i) => i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } }));
        overlay.querySelector('#cli-sv-name').focus();
    });
}
async function removeService(s) {
    if (!(await Dashboard.confirm(t('main.cliSvDeleteAsk', { name: s.name })))) return;
    try { await C.api('DELETE', `${API}/services/${s.id}`); Dashboard.showToast(t('main.cliSvDeleted'), 'success'); await load(); } catch (err) { Dashboard.showToast(C.errorText(err), 'error'); }
}

// ---- equipo ----
// Las cuentas del sistema que se pueden ligar a esta persona (la App del equipo le enseña solo SUS citas); la que ya tiene ligada sale aunque ya no esté activa
function userOptions(member) {
    const list = st.users.slice();
    if (member.userId && !list.some((u) => u.id === member.userId)) list.push({ id: member.userId, name: member.userName || `#${member.userId}` });
    return list.map((u) => `<option value="${u.id}"${member.userId === u.id ? ' selected' : ''}>${esc(u.name)}</option>`).join('');
}
function openStaff(member) {
    const isNew = !member;
    const canName = isNew || st.ab.canEditStaffName;
    C.modal(`<h3>${esc(t(isNew ? 'main.cliEqNewTitle' : 'main.cliEqEditTitle'))}</h3>
        <label for="cli-eq-name">${esc(t('main.cliEqName'))}</label>
        <input type="text" id="cli-eq-name" maxlength="${st.limits.name}" autocomplete="off" value="${esc(member ? member.name : '')}"${canName ? '' : ' disabled'}>
        ${isNew ? '' : `<label class="cli-check"><input type="checkbox" id="cli-eq-active"${member.active ? ' checked' : ''}${st.ab.canEditStaffStatus ? '' : ' disabled'}> ${esc(t('main.cliEqActive'))}</label>`}
        ${isNew ? '' : `<label for="cli-eq-user">${esc(t('main.cliEqUser'))}</label>
        <select id="cli-eq-user"${st.ab.canEditStaffUser ? '' : ' disabled'}><option value="">${esc(t('main.cliEqUserNone'))}</option>${userOptions(member)}</select>
        <p class="admin-hint">${esc(t('main.cliEqUserHint'))}</p>`}
        <p class="admin-error" id="cli-eq-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.cliSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#cli-eq-error'); const go = overlay.querySelector('[data-cli-go]');
        const submit = async () => {
            const body = {};
            if (canName) body.name = overlay.querySelector('#cli-eq-name').value;
            if (!isNew && st.ab.canEditStaffStatus) body.active = overlay.querySelector('#cli-eq-active').checked;
            if (!isNew && st.ab.canEditStaffUser) { const u = overlay.querySelector('#cli-eq-user').value; body.userId = u ? Number(u) : null; }
            go.disabled = true;
            try {
                if (isNew) await C.api('POST', `${API}/staff`, body); else await C.api('PUT', `${API}/staff/${member.id}`, body);
                close(); Dashboard.showToast(t('main.cliEqSaved'), 'success'); await load();
            } catch (e) { go.disabled = false; err.textContent = C.errorText(e); err.hidden = false; }
        };
        go.addEventListener('click', submit);
        overlay.querySelector('#cli-eq-name').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } });
        overlay.querySelector('#cli-eq-name').focus();
    });
}
async function removeStaff(m) {
    if (!(await Dashboard.confirm(t('main.cliEqDeleteAsk', { name: m.name })))) return;
    try { await C.api('DELETE', `${API}/staff/${m.id}`); Dashboard.showToast(t('main.cliEqDeleted'), 'success'); await load(); } catch (err) { Dashboard.showToast(C.errorText(err), 'error'); }
}

// ---- horario ----
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // se muestra de lunes a domingo
function drawSchedule() {
    $('cli-sched-hint').textContent = t('main.cliSchHint', { zone: st.tz });
    const editable = !!st.ab.canSaveSchedule;
    $('cli-sched').innerHTML = ORDER.map((d) => {
        const day = st.schedule[d];
        return `<div class="cli-sched-row${day ? '' : ' is-closed'}" data-day="${d}">
            <label for="cli-sch-open-${d}">${esc(t(`main.cliDay_${d}`))}</label>
            <span class="cli-sched-open"><input type="checkbox" id="cli-sch-open-${d}" ${day ? 'checked' : ''}${editable ? '' : ' disabled'}> ${esc(t('main.cliSchOpen'))}</span>
            <span class="cli-sched-times"><input type="time" step="1800" value="${day ? day.open : '10:00'}" data-from aria-label="${esc(t('main.cliSchFrom'))}"${editable ? '' : ' disabled'}> – <input type="time" step="1800" value="${day ? day.close : '19:00'}" data-to aria-label="${esc(t('main.cliSchTo'))}"${editable ? '' : ' disabled'}></span>
        </div>`;
    }).join('');
    $('cli-sched').querySelectorAll('.cli-sched-row input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', () => cb.closest('.cli-sched-row').classList.toggle('is-closed', !cb.checked)));
    $('cli-sched-save').hidden = !editable;
    $('cli-giro').textContent = t('main.cliGiroLine', { giro: t(`main.cliGiro_${st.giro}`) });
}
function readSchedule() {
    const out = [null, null, null, null, null, null, null];
    $('cli-sched').querySelectorAll('.cli-sched-row').forEach((row) => {
        const d = Number(row.dataset.day);
        out[d] = row.querySelector('input[type="checkbox"]').checked ? { open: row.querySelector('[data-from]').value, close: row.querySelector('[data-to]').value } : null;
    });
    return out;
}
async function saveSchedule() {
    const btn = $('cli-sched-save');
    btn.disabled = true;
    try { await C.api('PUT', `${API}/schedule`, { schedule: readSchedule() }); Dashboard.showToast(t('main.cliSchSaved'), 'success'); await load(); } catch (err) { Dashboard.showToast(C.errorText(err), 'error'); } finally { btn.disabled = false; }
}
})();
