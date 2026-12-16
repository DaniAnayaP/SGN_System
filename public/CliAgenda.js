// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Agenda › Agenda de citas (Daniel, 2026-12-10).
// Las citas que los clientes agendan desde su app (celular + PIN), una por renglón: cliente, servicio, quién atiende, día y hora (en la hora del negocio) y estatus.
// Botones del árbol: Confirmar cita, Cancelar cita y Marcar realizada (cada uno con su hoja). Cada cambio queda en el historial de la cita y el cliente lo ve al volver a abrir su app.
// Atender la cita (2026-12-11): lo que el trabajador marca en la App del equipo se ve aquí: Llegada (la marca el trabajador; y el «voy en camino» del cliente), Atendió, Nota del servicio, Cobro (anotado: SGN no procesa pagos) y Fotos.
// Quien tiene «Registrar cobros» puede corregir lo anotado de una cita realizada; quien tiene «Tomar fotos» ve las fotos. El celular llega ya tapado del servidor sin el acceso «ver celular»; y sin «ver la agenda de todos» solo salen las citas de quien atiende ligado a la cuenta.
// Rutas en endCustomersRoutes.js (/api/business/ec/appointments).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/ec/appointments';
const TABLE = 'ec-citas';
const GROUP = 'menu.cliAgendaCitas';
const COLUMNS = ['colEcCitaCliente', 'colEcCitaCelular', 'colEcCitaServicio', 'colEcCitaAtiende', 'colEcCitaSucursal', 'colEcCitaDia', 'colEcCitaHora', 'colEcCitaPrecio', 'colEcCitaEstatus', 'colEcCitaLlegada', 'colEcCitaAtendio', 'colEcCitaNota', 'colEcCitaCobro', 'colEcCitaFotos'];
const STATUSES = ['pending', 'confirmed', 'done', 'cancelled'];
const st = { list: [], ab: {}, services: [], scope: 'all', linked: true, branches: [], text: '', status: '', site: '', timer: null };
const $ = (id) => document.getElementById(id);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        fillStatusSelect();
        await load(false);
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { readFilters(); load(false); });
        bar?.addEventListener('data-table:filter-clear', () => { $('cli-f-status').value = ''; if ($('cli-f-site')) $('cli-f-site').value = ''; $('cli-f-from').value = ''; $('cli-f-to').value = ''; $('filter-search-text').value = ''; readFilters(); load(false); });
        st.timer = setInterval(() => { if (!C.anyModalOpen() && !document.hidden) load(true); }, 60000); // el estatus y las citas nuevas cambian solos: se vuelve a leer cada minuto
    } catch (err) {
        console.error('Agenda de citas: failed to initialize', err);
    }
})();

function fillStatusSelect() {
    const sel = $('cli-f-status');
    sel.innerHTML = `<option value="">${esc(t('main.cliStatusAll'))}</option>${STATUSES.map((s) => `<option value="${s}">${esc(t(`main.cliStatus_${s}`))}</option>`).join('')}`;
}
// El filtro de sucursal solo sale si hay de qué escoger: el negocio tiene 2 o más sucursales activas, o ya hay citas con sucursal.
function fillSiteSelect() {
    const sel = $('cli-f-site'); const field = $('cli-f-site-field');
    if (!sel || !field) return;
    const show = st.branches.length >= 2 || st.list.some((a) => a.siteId);
    field.hidden = !show; field.style.display = show ? '' : 'none';
    if (!show) { sel.innerHTML = ''; st.site = ''; return; }
    const sites = new Map();
    st.branches.forEach((b) => sites.set(String(b.id), b.name));
    const activeIds = new Set(st.branches.map((b) => String(b.id)));
    st.list.forEach((a) => { if (a.siteId && !activeIds.has(String(a.siteId))) sites.set(String(a.siteId), a.siteName); }); // una sucursal que ya no está activa pero tiene citas: con el nombre de la cita más reciente
    const current = sel.value;
    const options = [['', t('main.cliSiteAll')], ...sites.entries(), ...(st.list.some((a) => !a.siteId) ? [['none', t('main.cliSiteNone')]] : [])];
    sel.innerHTML = options.map(([v, label]) => `<option value="${esc(v)}">${esc(label)}</option>`).join('');
    sel.value = options.some(([v]) => v === current) ? current : '';
}
function readFilters() {
    st.text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    st.status = $('cli-f-status')?.value || '';
    st.site = $('cli-f-site')?.value || '';
}
async function load(quiet) {
    try {
        const from = $('cli-f-from')?.value || ''; const to = $('cli-f-to')?.value || '';
        const body = await C.api('GET', `${API}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
        st.list = body.appointments || []; st.ab = body.abilities || {}; st.branches = body.branches || []; st.services = body.services || []; st.scope = body.scope || 'all'; st.linked = body.linked !== false;
        showScopeNote();
        fillSiteSelect();
        draw();
    } catch (err) {
        console.error('Agenda de citas: failed to load', err);
        if (!quiet) Dashboard.showToast(t('main.cliLoadError'), 'error');
    }
}
const whenText = (a) => `${C.dayText(a.date)} ${a.time}`;
const hasStarted = (a) => !!a.startsAt && Date.parse(a.startsAt) <= Date.now();
function visible() {
    return st.list.filter((a) => {
        if (st.status && a.status !== st.status) return false;
        if (st.site === 'none' ? a.siteId : (st.site && String(a.siteId || '') !== st.site)) return false;
        if (!st.text) return true;
        const hay = [a.customerName, a.customerPhone, a.serviceName, a.staffName, a.siteName, a.date, a.time, t(`main.cliStatus_${a.status}`), a.serviceNote, a.arrivedBy, a.finishedBy, a.finalServiceName].join(' ').toLowerCase();
        return typeof SearchSyntax !== 'undefined' && SearchSyntax.matches ? SearchSyntax.matches('contains', st.text, hay) : hay.includes(st.text);
    });
}
function statusCell(a) {
    const td = document.createElement('td');
    td.dataset.col = 'colEcCitaEstatus';
    td.setAttribute('data-help-key', 'cliStatusCol');
    td.appendChild(C.chip(`cli-chip-${a.status}`, t(`main.cliStatus_${a.status}`)));
    return td;
}
function siteCell(a) {
    const td = C.cell('colEcCitaSucursal', a.siteName);
    td.setAttribute('data-help-key', 'cliSiteCol');
    return td;
}
function customerCell(a) {
    const td = C.cell('colEcCitaCliente', a.customerName);
    if (!a.customerName) { td.textContent = ''; const s = document.createElement('span'); s.className = 'cli-deleted'; s.textContent = t('main.cliDeletedCustomer'); td.appendChild(s); }
    return td;
}
// Quien no tiene «ver la agenda de todos» ve solo las citas de su persona del equipo (la ligada en Servicios y equipo): se le dice, para que no parezca que faltan citas
function showScopeNote() {
    let note = $('cli-scope-note');
    const wrapper = document.querySelector(`[data-table-id="${TABLE}"]`);
    if (!note && wrapper) {
        note = document.createElement('p'); note.id = 'cli-scope-note'; note.className = 'admin-hint'; note.setAttribute('role', 'status'); note.hidden = true;
        wrapper.parentNode.insertBefore(note, wrapper);
    }
    if (!note) return;
    const text = st.scope === 'mine' ? t(st.linked ? 'main.cliScopeMine' : 'main.cliScopeNoLink') : '';
    note.textContent = text; note.hidden = !text;
}
const arrivalText = (a) => {
    const parts = [];
    if (a.arrivedTime) parts.push(`${a.arrivedDate && a.arrivedDate !== a.date ? `${C.dayText(a.arrivedDate)} ` : ''}${a.arrivedTime}`);
    if (a.onMyWayTime) parts.push(t('main.cliOnMyWayAt', { time: a.onMyWayTime }));
    return parts.join(' · ');
};
const chargeText = (a) => (a.chargeAmount === null || a.chargeAmount === undefined ? '' : `${C.priceText(a.chargeAmount, a.currency)} · ${t(`main.cliMethod_${a.chargeMethod}`)}`);
// Ofertas de mis aliados: la cita pedida con una oferta lleva una marca chica junto al servicio (no es una columna nueva); su precio ya es el de la oferta
function serviceCell(a) {
    const td = C.cell('colEcCitaServicio', a.serviceName);
    if (a.offerTitle) {
        const mark = document.createElement('small'); mark.className = 'cli-offer-mark';
        mark.textContent = a.listPrice === null || a.listPrice === undefined ? t('main.cliOfferMarkShort', { title: a.offerTitle }) : t('main.cliOfferMark', { title: a.offerTitle, price: C.priceText(a.listPrice, a.currency) });
        td.appendChild(document.createElement('br')); td.appendChild(mark);
    }
    return td;
}
const photosText = (a) => (a.photoCount ? t('main.cliPhotosCount', { n: a.photoCount, shared: a.photosShared }) : '');
function draw() {
    const rows = visible().map((a) => {
        const actions = [];
        if (st.ab.canConfirm && a.status === 'pending') actions.push(C.iconBtn('bx-check', t('main.cliConfirmBtn'), 'cliConfirm', () => change(a, 'confirmed')));
        if (st.ab.canDone && ['pending', 'confirmed'].includes(a.status) && hasStarted(a)) actions.push(C.iconBtn('bx-check-double', t('main.cliDoneBtn'), 'cliDone', () => change(a, 'done')));
        if (st.ab.canCancel && ['pending', 'confirmed'].includes(a.status)) actions.push(C.iconBtn('bx-x-circle', t('main.cliCancelBtn'), 'cliCancel', () => change(a, 'cancelled')));
        if (st.ab.canCharge && a.status === 'done') actions.push(C.iconBtn('bx-edit', t('main.cliFixBtn'), 'cliFix', () => openFix(a)));
        if (st.ab.canPhoto && a.photoCount) actions.push(C.iconBtn('bx-image', t('main.cliPhotosBtn'), 'cliPhotos', () => openPhotos(a)));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TABLE, a.id)));
        return {
            record: a, actions,
            cells: [customerCell(a), C.cell('colEcCitaCelular', a.customerPhone), serviceCell(a), C.cell('colEcCitaAtiende', a.staffName), siteCell(a),
                C.cell('colEcCitaDia', C.dayText(a.date)), C.cell('colEcCitaHora', a.time ? `${a.time}–${a.endTime}` : ''), C.cell('colEcCitaPrecio', C.priceText(a.price, a.currency)), statusCell(a),
                C.cell('colEcCitaLlegada', arrivalText(a)), C.cell('colEcCitaAtendio', a.finishedBy || a.arrivedBy), C.cell('colEcCitaNota', a.serviceNote), C.cell('colEcCitaCobro', chargeText(a)), C.cell('colEcCitaFotos', photosText(a))],
        };
    });
    C.drawTable({ tableKey: TABLE, group: GROUP, columns: COLUMNS, rows, emptyText: t('main.cliNoAppts'), filteredText: t('main.emptyStateText'), hasAny: st.list.length > 0, downloadTitle: `${t('menu.catClientesAgenda')}_${t('menu.cliAgendaCitas')}` });
}
// ---- corregir lo anotado de una cita realizada (quien registra cobros y la administración) ----
const METHODS = ['cash', 'terminal', 'transfer'];
function openFix(a) {
    const options = st.services.map((s) => `<option value="${s.id}"${s.id === a.finalServiceId ? ' selected' : ''}>${esc(s.name)} · ${esc(C.priceText(s.price, a.currency))}</option>`).join('');
    const keep = a.finalServiceId && st.services.some((s) => s.id === a.finalServiceId) ? '' : `<option value="" selected>${esc(a.finalServiceName || a.serviceName)}</option>`;
    C.modal(`<h3>${esc(t('main.cliFixTitle'))}</h3>
        <p class="admin-hint">${esc(a.customerName || t('main.cliDeletedCustomer'))} · ${esc(whenText(a))}</p>
        <label for="cli-fx-svc">${esc(t('main.cliFixService'))}</label>
        <select id="cli-fx-svc">${keep}${options}</select>
        <label for="cli-fx-method">${esc(t('main.cliFixMethod'))}</label>
        <select id="cli-fx-method">${METHODS.map((m) => `<option value="${m}"${a.chargeMethod === m ? ' selected' : ''}>${esc(t(`main.cliMethod_${m}`))}</option>`).join('')}</select>
        <label for="cli-fx-amount">${esc(t('main.cliFixAmount'))}</label>
        <input type="number" id="cli-fx-amount" min="0" max="999999.99" step="0.01" value="${a.chargeAmount === null || a.chargeAmount === undefined ? '' : a.chargeAmount}">
        <label for="cli-fx-note">${esc(t('main.cliFixNote'))}</label>
        <textarea id="cli-fx-note" maxlength="500" rows="3" class="cli-textarea">${esc(a.serviceNote || '')}</textarea>
        <p class="admin-error" id="cli-fx-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.cliSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#cli-fx-error'); const go = overlay.querySelector('[data-cli-go]');
        go.addEventListener('click', async () => {
            const body = { method: overlay.querySelector('#cli-fx-method').value, note: overlay.querySelector('#cli-fx-note').value, lang: localStorage.getItem('lang') === 'en' ? 'en' : 'es' };
            const amount = overlay.querySelector('#cli-fx-amount').value; if (amount !== '') body.amount = Number(amount);
            const svc = overlay.querySelector('#cli-fx-svc').value; if (svc) body.serviceId = Number(svc);
            go.disabled = true;
            try { await C.api('PATCH', `${API}/${a.id}/record`, body); close(); Dashboard.showToast(t('main.cliFixed'), 'success'); await load(true); } catch (e) { go.disabled = false; err.textContent = C.errorText(e); err.hidden = false; if (e.status === 409) load(true); }
        });
    });
}
// ---- las fotos del servicio (solo quien tiene «tomar fotos»): miniaturas; un clic abre la foto grande ----
const blobToDataUrl = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => reject(fr.error); fr.readAsDataURL(blob); });
async function photoSrc(a, id, thumb) {
    const res = await fetch(`${API}/${a.id}/photos/${id}${thumb ? '?thumb=1' : ''}`, { credentials: 'include' });
    if (!res.ok) throw new Error('photo');
    return blobToDataUrl(await res.blob());
}
async function openPhotos(a) {
    let photos = [];
    try { photos = (await C.api('GET', `${API}/${a.id}`)).photos || []; } catch (err) { Dashboard.showToast(C.errorText(err), 'error'); return; }
    C.modal(`<h3>${esc(t('main.cliPhotosTitle'))}</h3><p class="admin-hint">${esc(a.customerName || t('main.cliDeletedCustomer'))} · ${esc(whenText(a))}</p>
        <div class="cli-photos">${photos.length ? photos.map((p) => `<figure><img data-pid="${p.id}" alt="" tabindex="0"><figcaption>${esc(t(`main.cliPhotoKind_${p.kind}`))}${p.showToClient ? ` · ${esc(t('main.cliPhotoShown'))}` : ''}</figcaption></figure>`).join('') : `<p class="admin-hint">${esc(t('main.cliPhotosNone'))}</p>`}</div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliClose'))}</button></div>`, (overlay) => {
        overlay.querySelectorAll('img[data-pid]').forEach((img) => {
            photoSrc(a, img.dataset.pid, true).then((src) => { img.src = src; }).catch(() => { img.alt = '—'; });
            const big = () => photoSrc(a, img.dataset.pid, false).then((src) => { img.src = src; img.classList.add('is-big'); }).catch(() => {});
            img.addEventListener('click', big); img.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') big(); });
        });
    });
}
// Confirmar, cancelar o marcar realizada: se pregunta antes (cancelar y realizada no se deshacen)
async function change(a, status) {
    const ask = { confirmed: 'main.cliConfirmAsk', cancelled: 'main.cliCancelAsk', done: 'main.cliDoneAsk' }[status];
    const ok = await Dashboard.confirm(t(ask, { name: a.customerName || t('main.cliDeletedCustomer'), when: whenText(a) }));
    if (!ok) return;
    try {
        await C.api('POST', `${API}/${a.id}/status`, { status });
        Dashboard.showToast(t({ confirmed: 'main.cliConfirmed', cancelled: 'main.cliCancelled', done: 'main.cliDoneToast' }[status]), 'success');
        await load(true);
    } catch (err) {
        Dashboard.showToast(C.errorText(err), 'error');
        if (err.status === 409) load(true);
    }
}
})();
