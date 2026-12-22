// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Facturas del equipo (Daniel, 2026-12-23; «Facturas para personas», pieza 5).
// La EMPRESA ve cómo van las facturas de los VIÁTICOS de las personas de su equipo que aceptaron compartirlos desde su app (Umbral). La empresa lo ACTIVA aquí; invita a personas ya ligadas a su negocio; la persona acepta y elige
// cuál de sus razones sociales es la de esta empresa; y la empresa ve SOLO esos viáticos: quién, comercio, categoría, monto, fecha y estado. NUNCA ve finanzas personales, otras razones sociales ni gastos que la persona no marcó
// como viático. «Recordar» manda un aviso dentro de la app de la persona (nunca un mensaje con montos). El .zip del contador lleva solo el XML y el PDF de las facturas ya obtenidas.
// SGN no emite facturas ni valida nada ante el SAT [POR CONFIRMAR con abogado/contador]. Dos tablas estándar (ec-inv-team-members y ec-inv-team-expenses, con Control Interno); cada cambio queda en su historial.
// Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual. Rutas en endInvoicesTeamBizRoutes.js (/api/business/inv-team/*); con el servicio cerrado por SGN el servidor contesta 403 TEAM_OFF.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/inv-team';
const TM = { table: 'ec-inv-team-members', group: 'menu.cliInvTeam', columns: ['colInvTeamMember', 'colInvTeamPhone', 'colInvTeamMState', 'colInvTeamShared', 'colInvTeamInvited', 'colInvTeamAccepted'] };
const TE = { table: 'ec-inv-team-expenses', group: 'menu.cliInvTeam', columns: ['colInvTeamWho', 'colInvTeamMerchant', 'colInvTeamCategory', 'colInvTeamAmount', 'colInvTeamDate', 'colInvTeamDeadline', 'colInvTeamStatus'] };
const st = { ab: {}, data: null, text: '', closed: false, month: '' };
const $ = (id) => document.getElementById(id);
// Nombres del catálogo del SAT para el régimen de la empresa [POR CONFIRMAR con contador]
const REGIME = {
    es: { 601: 'General de Ley Personas Morales', 603: 'Personas Morales con Fines no Lucrativos', 605: 'Sueldos y Salarios e Ingresos Asimilados a Salarios', 606: 'Arrendamiento', 607: 'Enajenación o Adquisición de Bienes', 608: 'Demás ingresos',
        610: 'Residentes en el Extranjero sin Establecimiento Permanente en México', 611: 'Ingresos por Dividendos', 612: 'Personas Físicas con Actividades Empresariales y Profesionales', 614: 'Ingresos por intereses', 615: 'Ingresos por obtención de premios',
        616: 'Sin obligaciones fiscales', 620: 'Sociedades Cooperativas de Producción', 621: 'Incorporación Fiscal', 622: 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', 623: 'Opcional para Grupos de Sociedades', 624: 'Coordinados',
        625: 'Plataformas Tecnológicas', 626: 'Régimen Simplificado de Confianza', 628: 'Hidrocarburos', 629: 'Regímenes Fiscales Preferentes y Empresas Multinacionales', 630: 'Enajenación de acciones en bolsa de valores' },
    en: { 601: 'General Law for Legal Entities', 603: 'Non-profit Legal Entities', 605: 'Wages and Salaries', 606: 'Leasing', 607: 'Sale or Acquisition of Goods', 608: 'Other income', 610: 'Foreign residents without a permanent establishment in Mexico',
        611: 'Dividend income', 612: 'Individuals with Business and Professional Activities', 614: 'Interest income', 615: 'Prize income', 616: 'No tax obligations', 620: 'Production Cooperatives', 621: 'Fiscal Incorporation', 622: 'Agriculture, Livestock, Forestry and Fishing',
        623: 'Optional for Groups of Companies', 624: 'Coordinated', 625: 'Technology Platforms', 626: 'Simplified Trust Regime (RESICO)', 628: 'Hydrocarbons', 629: 'Preferential Tax Regimes and Multinationals', 630: 'Stock exchange share sales' },
};
const regimeName = (code) => { const names = REGIME[C.lang() === 'en-US' ? 'en' : 'es']; return names[code] ? `${code} · ${names[code]}` : String(code); };
// «2026-12-23T10:30:00Z» → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(raw); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
const money = (cents) => { try { return new Intl.NumberFormat(C.lang(), { style: 'currency', currency: 'MXN' }).format((Number(cents) || 0) / 100); } catch { return `$${((Number(cents) || 0) / 100).toFixed(2)}`; } };
const known = (key) => t(key) !== key;
const label = (prefix, code) => (known(`${prefix}${code}`) ? t(`${prefix}${code}`) : String(code || ''));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTables(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTables(); });
    } catch (err) {
        console.error('Facturas del equipo: failed to initialize', err);
    }
})();

function setClosed(closed) {
    st.closed = closed;
    $('team-closed').hidden = !closed;
    $('team-body').hidden = closed;
}
async function load() {
    try {
        apply(await C.api('GET', `${API}/overview`));
    } catch (err) {
        if (err && err.body && err.body.code === 'TEAM_OFF') { setClosed(true); return; }
        console.error('Facturas del equipo: failed to load', err);
        Dashboard.showToast(err && (err.status === 403 || err.status === 503) ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    drawCompany(); drawTables(); mountButtons(); drawZip();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.invTeamNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
function textBtn(text, helpKey, allowed, onClick, secondary) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = secondary ? 'btn btn-secondary' : 'btn'; btn.textContent = text; btn.setAttribute('data-help-key', helpKey);
    if (!allowed) { btn.disabled = true; btn.title = lockedTitle(); }
    btn.addEventListener('click', onClick);
    return btn;
}

// ---- la empresa: activar o apagar y los datos de su razón social ----
function drawCompany() {
    const c = st.data.company;
    const parts = [t(c.enabled ? 'main.invTeamCompanyOn' : 'main.invTeamCompanyOff')];
    if (c.coName || c.coRfc) parts.push(t('main.invTeamCompanyData', { name: c.coName || '—', rfc: c.coRfc || '—', zip: c.coZip || '—', regime: c.coRegime || '—' }));
    else parts.push(t('main.invTeamCompanyNoData'));
    $('team-company-line').textContent = parts.join(' ');
    const box = $('team-company-actions');
    box.textContent = '';
    box.append(
        textBtn(t(c.enabled ? 'main.invTeamTurnOff' : 'main.invTeamTurnOn'), 'invTeamSwitch', st.ab.canSwitch, toggleCompany),
        textBtn(t('main.invTeamEditData'), 'invTeamData', st.ab.canData, openDataForm, true),
    );
}
async function toggleCompany() {
    const on = !st.data.company.enabled;
    if (!on && !(await Dashboard.confirm(t('main.invTeamTurnOffAsk')))) return;
    if (on && !(await Dashboard.confirm(t('main.invTeamTurnOnAsk')))) return;
    await send('PUT', '/settings', { enabled: on }, on ? 'main.invTeamTurnedOn' : 'main.invTeamTurnedOff');
}
function openDataForm() {
    const c = st.data.company; const lim = st.data.limits;
    const options = `<option value="">—</option>${st.data.regimes.map((r) => `<option value="${esc(r)}"${String(r) === String(c.coRegime) ? ' selected' : ''}>${esc(regimeName(r))}</option>`).join('')}`;
    C.modal(`<h3>${esc(t('main.invTeamDataTitle'))}</h3>
        <p class="admin-hint">${esc(t('main.invTeamDataHint'))}</p>
        <label for="team-f-name">${esc(t('main.invTeamFldName'))}</label>
        <input type="text" id="team-f-name" maxlength="${esc(lim.name)}" autocomplete="off" value="${esc(c.coName)}">
        <label for="team-f-rfc">${esc(t('main.invTeamFldRfc'))}</label>
        <input type="text" id="team-f-rfc" maxlength="13" autocomplete="off" spellcheck="false" value="${esc(c.coRfc)}">
        <label for="team-f-zip">${esc(t('main.invTeamFldZip'))}</label>
        <input type="text" id="team-f-zip" inputmode="numeric" maxlength="5" autocomplete="off" value="${esc(c.coZip)}">
        <label for="team-f-regime">${esc(t('main.invTeamFldRegime'))}</label>
        <select id="team-f-regime">${options}</select>
        <p class="admin-error" id="team-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.invTeamSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#team-f-error');
        const val = (id) => overlay.querySelector(id).value;
        go.addEventListener('click', async () => {
            err.hidden = true;
            const body = { coName: val('#team-f-name'), coRfc: val('#team-f-rfc').trim().toUpperCase(), coZip: val('#team-f-zip').trim(), coRegime: val('#team-f-regime') };
            go.disabled = true;
            try {
                apply(await C.api('PUT', `${API}/settings`, body));
                close(); Dashboard.showToast(t('main.invTeamSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                if (e && e.body && e.body.code === 'TEAM_OFF') { close(); setClosed(true); return; }
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
        overlay.querySelector('#team-f-name').focus();
    });
}

// ---- las dos tablas ----
function chipFor(state) {
    const cls = { invoiced: 'cli-chip-done', problem: 'cli-chip-cancelled', overdue: 'cli-chip-cancelled', no_invoice: 'cli-chip-off', to_request: 'cli-chip-pending', requested: 'cli-chip-confirmed', active: 'cli-chip-on', invited: 'cli-chip-pending', declined: 'cli-chip-off', left: 'cli-chip-off', removed: 'cli-chip-off' }[state] || 'cli-chip-off';
    return cls;
}
const stateCell = (col, text, state) => { const td = document.createElement('td'); td.dataset.col = col; td.appendChild(C.chip(chipFor(state), text)); return td; };
const memberState = (m) => label('main.invTeamMs_', m.state);
const expenseState = (e) => label('main.invTeamSt_', e.state);

function drawTables() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const mrows = d.members.filter((m) => matches(st.text, m.name, memberState(m))).map((m) => {
        const live = m.state === 'invited' || m.state === 'active';
        const actions = [
            actionBtn('bx-user-minus', t(m.state === 'invited' ? 'main.invTeamWithdraw' : 'main.invTeamRemove'), 'invTeamRemove', ab.canRemove && live, () => removeMember(m)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TM.table, m.id)),
        ];
        return {
            record: m, actions,
            cells: [C.cell('colInvTeamMember', m.name), C.cell('colInvTeamPhone', m.phone), stateCell('colInvTeamMState', memberState(m), m.state), C.cell('colInvTeamShared', m.state === 'active' ? m.shared : ''),
                C.cell('colInvTeamInvited', whenText(m.invitedAt)), C.cell('colInvTeamAccepted', whenText(m.acceptedAt))],
        };
    });
    C.drawTable({ tableKey: TM.table, group: TM.group, columns: TM.columns, rows: mrows, emptyText: t('main.invTeamMembersEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.members.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.invTeamMembersTitle')}` });
    const erows = d.rows.filter((e) => matches(st.text, e.who, e.merchant, expenseState(e), label('main.invTeamCat_', e.category))).map((e) => {
        const actions = [
            actionBtn('bx-bell', t('main.invTeamRemind'), 'invTeamRemind', ab.canRemind && e.canRemind, () => remind(e)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TE.table, e.id)),
        ];
        return {
            record: e, actions,
            cells: [C.cell('colInvTeamWho', e.who), C.cell('colInvTeamMerchant', e.merchant), C.cell('colInvTeamCategory', label('main.invTeamCat_', e.category)), C.cell('colInvTeamAmount', money(e.amountCents)),
                C.cell('colInvTeamDate', C.dayText(e.purchasedOn)), C.cell('colInvTeamDeadline', e.noLimit ? t('main.invTeamNoLimit') : C.dayText(e.deadlineOn)), stateCell('colInvTeamStatus', expenseState(e), e.state)],
        };
    });
    C.drawTable({ tableKey: TE.table, group: TE.group, columns: TE.columns, rows: erows, emptyText: t(d.company.enabled ? 'main.invTeamExpensesEmpty' : 'main.invTeamExpensesOffEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.rows.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.invTeamExpensesTitle')}` });
    const s = d.summary;
    $('team-summary-line').textContent = d.company.enabled ? t('main.invTeamSummary', { total: s.total, open: s.open, overdue: s.overdue, invoiced: s.invoiced, problem: s.problem, openAmount: money(s.openCents) }) + (s.truncated ? ` ${t('main.invTeamTruncated', { shown: s.shown, total: s.total })}` : '') : '';
}
function mountButtons() {
    C.mountNewButton(TM.table, 'team-new', 'main.invTeamInvite', 'invTeamInvite', openInvite);
    const btn = $('team-new');
    if (btn) { const ok = st.ab.canInvite && st.data.company.enabled; btn.disabled = !ok; btn.title = !st.ab.canInvite ? lockedTitle() : (!st.data.company.enabled ? t('main.invTeamActivateFirst') : ''); }
}
// El .zip del contador: un mes (por fecha de compra) con el XML y el PDF de las facturas ya obtenidas de los viáticos
function drawZip() {
    const box = $('team-zip');
    if (!st.month) { const now = new Date(); st.month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; }
    box.textContent = '';
    const label_ = document.createElement('label'); label_.setAttribute('for', 'team-zip-month'); label_.textContent = t('main.invTeamZipMonth');
    const input = document.createElement('input'); input.type = 'month'; input.id = 'team-zip-month'; input.value = st.month;
    input.addEventListener('change', () => { st.month = input.value; });
    const btn = textBtn(t('main.invTeamZipBtn'), 'invTeamZip', st.ab.canZip && st.data.company.enabled, downloadZip);
    const hint = document.createElement('span'); hint.className = 'admin-hint'; hint.textContent = t('main.invTeamZipHint');
    box.append(label_, input, btn, hint);
}
async function downloadZip() {
    const month = $('team-zip-month') ? $('team-zip-month').value : st.month;
    if (!/^\d{4}-\d{2}$/.test(month)) { Dashboard.showToast(t('main.cliErr_TEAM_MONTH'), 'error'); return; }
    try {
        const res = await fetch(`${API}/export.zip?month=${encodeURIComponent(month)}&lang=${C.lang() === 'en-US' ? 'en' : 'es'}`, { credentials: 'include' });
        if (!res.ok) { const body = await res.json().catch(() => ({})); throw Object.assign(new Error('failed'), { body, status: res.status }); }
        const blob = await res.blob();
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${C.lang() === 'en-US' ? 'team-invoices' : 'facturas-del-equipo'}-${month}.zip`;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        Dashboard.showToast(t('main.invTeamZipDone'), 'success');
    } catch (err) {
        if (err && err.body && err.body.code === 'TEAM_OFF') { setClosed(true); return; }
        fail(err);
    }
}

// Lo que sale en un toast cuando algo falla: el código del servidor en el idioma de la pantalla
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        apply(await C.api(method, `${API}${path}`, body));
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) {
        if (err && err.body && err.body.code === 'TEAM_OFF') { setClosed(true); return false; }
        fail(err);
        return false;
    }
}

// ---- invitar, quitar y recordar ----
function openInvite() {
    const list = st.data.candidates || [];
    const options = list.map((c) => `<option value="${esc(c.customerId)}">${esc(c.name)}${c.phone ? ` · ${esc(c.phone)}` : ''}</option>`).join('');
    C.modal(`<h3>${esc(t('main.invTeamInviteTitle'))}</h3>
        <p class="admin-hint">${esc(t('main.invTeamInviteHint'))}</p>
        ${list.length ? `<label for="team-i-person">${esc(t('main.invTeamInvitePerson'))}</label><select id="team-i-person">${options}</select>` : `<p class="admin-hint">${esc(t('main.invTeamInviteNone'))}</p>`}
        <p class="admin-error" id="team-i-error" role="alert" hidden></p>
        <div class="admin-form-actions">${list.length ? `<button type="button" class="btn" data-cli-go>${esc(t('main.invTeamInviteGo'))}</button>` : ''}<button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#team-i-error');
        if (!go) return;
        go.addEventListener('click', async () => {
            err.hidden = true; go.disabled = true;
            try {
                apply(await C.api('POST', `${API}/members`, { customerId: Number(overlay.querySelector('#team-i-person').value) }));
                close(); Dashboard.showToast(t('main.invTeamInvited'), 'success');
            } catch (e) {
                go.disabled = false;
                if (e && e.body && e.body.code === 'TEAM_OFF') { close(); setClosed(true); return; }
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
    });
}
async function removeMember(m) {
    if (!(await Dashboard.confirm(t(m.state === 'invited' ? 'main.invTeamWithdrawAsk' : 'main.invTeamRemoveAsk', { name: m.name })))) return;
    await send('DELETE', `/members/${m.id}`, undefined, m.state === 'invited' ? 'main.invTeamWithdrawn' : 'main.invTeamRemoved');
}
async function remind(e) {
    if (!(await Dashboard.confirm(t('main.invTeamRemindAsk', { name: e.who, merchant: e.merchant })))) return;
    await send('POST', `/expenses/${e.id}/remind`, {}, 'main.invTeamReminded');
}
})();
