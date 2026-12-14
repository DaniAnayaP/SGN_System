// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Clientes (Cobro, pieza 3; Daniel, 2026-12-13): los clientes finales del negocio y la suscripción de cada uno (membresía).
// FASE 1 = PAGO A MANO: el cliente paga en el mostrador y el negocio lo ANOTA aquí («Registrar pago» / «Confirmar pago»). SGN no guarda tarjetas ni mueve dinero: no hay «pagar ahora».
// El precio nace «Sin definir» (0): mientras no haya precio la membresía no aplica a nadie (nadie paga, nadie se bloquea). En «Cobra SGN» la cuota es la de SGN (aquí solo se ve); en «Cobra el negocio» el
// negocio escribe el precio de SU membresía y SGN se queda un porcentaje de lo que registre como cobrado. Los días de prueba gratis los fija el negocio (7 por omisión).
// Una tabla estándar (ec-clientes, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// Rutas en endMembershipRoutes.js (/api/business/ec/members y /api/business/ec/membership/settings).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/ec';
const TC = { table: 'ec-clientes', group: 'menu.cliClientes', columns: ['colEcClNombre', 'colEcClCelular', 'colEcClUltima', 'colEcClVisitas', 'colEcClEstado', 'colEcClVence'] };
const CHIP = { active: 'cli-chip-done', trial: 'cli-chip-confirmed', pending: 'cli-chip-pending', expired: 'cli-chip-cancelled', none: 'cli-chip-off' };
const st = { ab: {}, data: null, text: '' };
const $ = (id) => document.getElementById(id);
const stateText = (state) => t(`main.ecClSt_${state}`);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTable(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTable(); });
        document.addEventListener('dashboard:language-changed', () => { if (st.data) { drawHead(); drawTable(); } });
    } catch (err) {
        console.error('Clientes: failed to initialize', err);
    }
})();

async function load() {
    try {
        apply(await C.api('GET', `${API}/members`));
    } catch (err) {
        console.error('Clientes: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    drawHead(); drawTable(); mountButtons();
}
const lockedTitle = () => t('main.ecClNoLeaf');
const moneyText = (amount, currency) => (Number(amount) > 0 ? C.priceText(amount, currency) : t('main.ecClUndefined'));
const dayText = (date) => (date ? C.dayText(date) : '');

// El resumen de arriba: quién cobra, el precio y los números por estado
function drawHead() {
    const d = st.data;
    if (!d) return;
    const tm = d.terms;
    let line;
    if (!tm.applies) line = t(tm.mode === 'biz' ? 'main.ecClTermsOffBiz' : 'main.ecClTermsOffSgn');
    else if (tm.mode === 'biz') line = t(tm.sgnPercent > 0 ? 'main.ecClTermsBiz' : 'main.ecClTermsBizNoPct', { amount: moneyText(tm.price, tm.currency), percent: tm.sgnPercent });
    else line = t('main.ecClTermsSgn', { amount: moneyText(tm.price, tm.currency) });
    $('ecl-terms-text').textContent = line;
    $('ecl-trial-text').textContent = t('main.ecClTrialLine', { days: tm.trialDays });
    const tiles = $('ecl-tiles');
    tiles.textContent = '';
    ['active', 'trial', 'pending', 'expired'].forEach((state) => {
        const tile = document.createElement('div'); tile.className = 'ecl-tile';
        const n = document.createElement('b'); n.textContent = String(d.summary[state] || 0);
        const label = document.createElement('span'); label.textContent = stateText(state);
        tile.append(n, label); tiles.appendChild(tile);
    });
}
function mountButtons() {
    const btn = $('ecl-settings-btn');
    btn.disabled = !st.ab.canConfigure;
    btn.title = st.ab.canConfigure ? '' : lockedTitle();
}

const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
function drawTable() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const rows = d.members.filter((m) => matches(st.text, m.name, stateText(m.state), m.phoneHidden ? '' : m.phone)).map((m) => {
        const payTitle = t(m.state === 'pending' || m.requested ? 'main.ecClConfirmPay' : 'main.ecClPay');
        const canPay = ab.canPay && d.terms.applies && m.state !== 'active';
        const pay = actionBtn('bx-check-circle', payTitle, 'ecClPay', !!ab.canPay, () => registerPayment(m));
        // sin precio definido o con la suscripción ya activa el botón no tiene nada que hacer: se ve apagado con su motivo (no por falta de hoja)
        if (ab.canPay && !canPay) { pay.disabled = true; pay.title = `${payTitle} · ${t(d.terms.applies ? 'main.ecClAlreadyActive' : 'main.ecClNoPriceYet')}`; pay.setAttribute('aria-label', pay.title); }
        const actions = [pay, C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TC.table, m.id))];
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colEcClEstado';
        stateTd.appendChild(C.chip(CHIP[m.state] || 'cli-chip-off', stateText(m.state)));
        if (m.requested && m.state !== 'active') { const note = document.createElement('small'); note.className = 'ecl-note'; note.textContent = ` ${t('main.ecClRequested')}`; stateTd.appendChild(note); }
        return {
            record: m, actions,
            cells: [C.cell('colEcClNombre', m.name), C.cell('colEcClCelular', m.phone), C.cell('colEcClUltima', dayText(m.lastVisit)), C.cell('colEcClVisitas', m.visits), stateTd, C.cell('colEcClVence', dayText(m.until))],
        };
    });
    C.drawTable({ tableKey: TC.table, group: TC.group, columns: TC.columns, rows, emptyText: t('main.ecClEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.members.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('menu.cliClientes')}` });
}

// Lo que sale en un toast cuando algo falla: el código del servidor en el idioma de la pantalla
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function registerPayment(m) {
    const tm = st.data.terms;
    if (!(await Dashboard.confirm(t('main.ecClPayAsk', { name: m.name, amount: moneyText(tm.price, tm.currency) })))) return;
    try {
        apply(await C.api('POST', `${API}/members/${m.id}/payment`, {}));
        Dashboard.showToast(t('main.ecClPaid'), 'success');
    } catch (err) {
        fail(err);
        await load(); // por si otra persona ya lo registró: se vuelve a leer
    }
}

// ---- el precio de mi membresía y los días de prueba ----
// «49», «49.5» o «49.50» → número; null si no es un dinero válido (hasta 2 decimales, sin comas ni letras)
function parseMoney(text, max) {
    const clean = String(text == null ? '' : text).trim().replace(/,/g, '');
    if (clean === '') return 0;
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
    const value = Number(clean);
    return value <= max ? value : null;
}
function openSettings() {
    const d = st.data;
    const tm = d.terms; const lim = d.limits;
    const priceBlock = tm.priceEditable
        ? `<label for="ecl-f-price">${esc(t('main.ecClFldPrice', { currency: tm.currency }))}</label>
        <input type="text" id="ecl-f-price" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="0" value="${Number(tm.ownPrice) > 0 ? esc(tm.ownPrice) : ''}">
        <p class="admin-hint">${esc(t('main.ecClPriceHint'))}</p>`
        : `<p class="admin-hint">${esc(t('main.ecClPriceFixed', { amount: moneyText(tm.price, tm.currency) }))}</p>`;
    C.modal(`<h3>${esc(t('main.ecClSettingsTitle'))}</h3>
        ${priceBlock}
        <label for="ecl-f-trial">${esc(t('main.ecClFldTrial', { max: lim.maxTrialDays }))}</label>
        <input type="text" id="ecl-f-trial" inputmode="numeric" maxlength="2" autocomplete="off" value="${esc(tm.trialDays)}">
        <p class="admin-hint">${esc(t('main.ecClTrialHint'))}</p>
        <p class="admin-error" id="ecl-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.ecClSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#ecl-f-error');
        const showError = (key) => { err.textContent = t(key); err.hidden = false; };
        go.addEventListener('click', async () => {
            err.hidden = true;
            const body = {};
            if (tm.priceEditable) {
                const price = parseMoney(overlay.querySelector('#ecl-f-price').value, lim.maxPrice);
                if (price === null) return showError('main.cliErr_EC_PRICE');
                if (price !== tm.ownPrice) body.price = price;
            }
            const rawTrial = overlay.querySelector('#ecl-f-trial').value.trim();
            if (!/^\d{1,2}$/.test(rawTrial) || Number(rawTrial) > lim.maxTrialDays) return showError('main.cliErr_EC_TRIAL');
            if (Number(rawTrial) !== tm.trialDays) body.trialDays = Number(rawTrial);
            if (!Object.keys(body).length) { close(); return; }
            go.disabled = true;
            try {
                apply(await C.api('PUT', `${API}/membership/settings`, body));
                close(); Dashboard.showToast(t('main.ecClSettingsSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
        (overlay.querySelector('#ecl-f-price') || overlay.querySelector('#ecl-f-trial')).focus();
    });
}
$('ecl-settings-btn')?.addEventListener('click', () => { if (st.data && st.ab.canConfigure) openSettings(); });
})();
