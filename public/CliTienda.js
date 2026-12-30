// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Tienda (Daniel, 2026-12-26): lo que el negocio vende a sus aliados de la app «Umbral» y los pedidos que le llegan para recoger.
// Dos tablas estándar (ec-productos y ec-pedidos, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// «Cómo entregas»: recoger en tienda y/o a domicilio (con su costo); los días y horas que se pueden escoger son los del horario del negocio (Mis clientes › Servicios).
// Aquí no se cobra ni se guardan tarjetas: la persona paga en el negocio. Rutas en endStoreBusinessRoutes.js (/api/business/store/*). Los pedidos nuevos se buscan solos cada minuto.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/store';
const TP = { table: 'ec-productos', group: 'menu.cliStore', columns: ['colProdName', 'colProdPrice', 'colProdCategory', 'colProdSub', 'colProdState', 'colProdOrders', 'colProdCreated'] };
const TO = { table: 'ec-pedidos', group: 'menu.cliStore', columns: ['colOrdNumber', 'colOrdCustomer', 'colOrdLines', 'colOrdTotal', 'colOrdState', 'colOrdMode', 'colOrdWhen', 'colOrdAddress', 'colOrdAt'] };
const st = { ab: {}, data: null, text: '' };
const $ = (id) => document.getElementById(id);
// «2026-12-26 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
const money = (v) => C.priceText(v, st.data && st.data.currency);
const catName = (c) => t(`main.storeCat_${c}`);
const subName = (s) => window.ShopSubcats.name(s, C.lang());
const STATUS_CHIP = { sent: 'cli-chip-pending', confirmed: 'cli-chip-confirmed', ready: 'cli-chip-confirmed', delivered: 'cli-chip-done', rejected: 'cli-chip-cancelled', cancelled: 'cli-chip-off' };
const statusText = (o) => t(o.status === 'ready' && o.mode === 'delivery' ? 'main.storeSt_onway' : `main.storeSt_${o.status}`);
const modeText = (o) => t(o.mode === 'delivery' ? 'main.storeDelHome' : 'main.storeDelPickup');
// el día y la hora que escogió la persona, en la hora del negocio
const dayText = (date) => { if (!date) return ''; const d = new Date(`${date}T12:00:00`); return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(C.lang(), { weekday: 'short', day: 'numeric', month: 'short' }); };
const slotText = (o) => (o.slotDate ? `${dayText(o.slotDate)} · ${o.slotFrom}–${o.slotTo}` : '');
// «Lun–Sáb 10:00–19:00»: el horario semanal en un renglón (junta los días seguidos con las mismas horas)
function hoursText(schedule) {
    const name = (dow) => new Date(Date.UTC(2023, 0, 1 + dow)).toLocaleDateString(C.lang(), { weekday: 'short', timeZone: 'UTC' }); // 2023-01-01 fue domingo
    const out = [];
    for (const dow of [1, 2, 3, 4, 5, 6, 0]) {
        const day = schedule[dow]; if (!day) continue;
        const hours = `${day.open}–${day.close}`; const prev = out[out.length - 1];
        if (prev && prev.hours === hours && prev.to === (dow + 6) % 7) prev.to = dow; else out.push({ from: dow, to: dow, hours });
    }
    return out.map((r) => `${r.from === r.to ? name(r.from) : `${name(r.from)}–${name(r.to)}`} ${r.hours}`).join(' · ');
}
const linesText = (o) => o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        $('store-del-save')?.addEventListener('click', saveDelivery);
        $('store-del-history')?.addEventListener('click', () => Dashboard.openChangeHistory('ec-entrega', st.data.clientId));
        if (location.hash === '#pedidos') $('pedidos')?.scrollIntoView();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTables(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTables(); });
        setInterval(() => { if (!document.hidden && !C.anyModalOpen() && st.data) load(true); }, 60000);
    } catch (err) {
        console.error('Tienda: failed to initialize', err);
    }
})();

async function load(quiet) {
    try {
        const body = await C.api('GET', `${API}/overview`);
        if (quiet && JSON.stringify(body.orders) === JSON.stringify(st.data.orders) && JSON.stringify(body.products) === JSON.stringify(st.data.products)) return; // nada nuevo: no se repinta
        apply(body, quiet);
    } catch (err) {
        console.error('Tienda: failed to load', err);
        if (!quiet) Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body, quiet) {
    st.data = body; st.ab = body.abilities || {};
    if (!quiet) drawDelivery(); // el repaso de cada minuto no pisa lo que se esté cambiando
    const fresh = body.orders.filter((o) => o.status === 'sent').length;
    $('store-settings-line').textContent = t('main.storeSettingsLine', { n: body.products.length, max: body.limits.maxProducts, fresh });
    drawTables(); mountButtons();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.storeNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}

function drawTables() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const pRows = d.products.filter((p) => matches(st.text, p.name, p.descr, catName(p.category), subName(p.subcategory), t(p.hidden ? 'main.storeHidden' : 'main.storeShown'))).map((p) => {
        const actions = [
            actionBtn('bx-edit', t('main.storeEdit'), 'storeEdit', ab.canEdit, () => openForm(p)),
            actionBtn(p.hidden ? 'bx-show' : 'bx-hide', t(p.hidden ? 'main.storeShow' : 'main.storeHide'), 'storeHide', ab.canEdit, () => toggleHidden(p)),
            actionBtn('bx-trash', t('main.storeDelete'), 'storeDelete', ab.canDelete, () => remove(p)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TP.table, p.id)),
        ];
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colProdState';
        stateTd.appendChild(C.chip(p.hidden ? 'cli-chip-off' : 'cli-chip-on', t(p.hidden ? 'main.storeHidden' : 'main.storeShown')));
        return {
            record: p, actions,
            cells: [C.cell('colProdName', p.name), C.cell('colProdPrice', money(p.price)), C.cell('colProdCategory', catName(p.category)), C.cell('colProdSub', subName(p.subcategory)), stateTd, C.cell('colProdOrders', p.ordered), C.cell('colProdCreated', whenText(p.createdAt))],
        };
    });
    C.drawTable({ tableKey: TP.table, group: TP.group, columns: TP.columns, rows: pRows, emptyText: t('main.storeEmptyP'), filteredText: t('main.emptyStateText'), hasAny: d.products.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.storeTitleP')}` });

    const oRows = d.orders.filter((o) => matches(st.text, String(o.id), o.customerName, linesText(o), statusText(o), modeText(o), slotText(o), o.address)).map((o) => {
        const actions = [];
        if (o.status === 'sent') actions.push(actionBtn('bx-check', t('main.storeConfirm'), 'storeConfirm', ab.canAttend, () => move(o, 'confirmed')));
        if (o.status === 'confirmed') actions.push(actionBtn('bx-package', t(o.mode === 'delivery' ? 'main.storeOnWay' : 'main.storeReady'), 'storeReady', ab.canAttend, () => move(o, 'ready')));
        // un solo «siguiente paso» por pedido (confirmar → listo → entregado): así «Acciones» nunca pasa de tres botones y no se corta
        if (o.status === 'ready') actions.push(actionBtn('bx-check-double', t('main.storeDeliver'), 'storeDeliver', ab.canAttend, () => deliver(o)));
        if (o.status === 'sent' || o.status === 'confirmed') actions.push(actionBtn('bx-x', t('main.storeReject'), 'storeReject', ab.canAttend, () => openReject(o)));
        actions.push(C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TO.table, o.id)));
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colOrdState';
        const chip = C.chip(STATUS_CHIP[o.status] || 'cli-chip-off', statusText(o));
        if (o.status === 'rejected' && o.reason) chip.title = o.reason;
        stateTd.appendChild(chip);
        const linesTd = C.cell('colOrdLines', linesText(o));
        linesTd.title = o.lines.map((l) => `${l.qty}× ${l.name} · ${money(l.price)}`).join('\n');
        return {
            record: o, actions,
            cells: [C.cell('colOrdNumber', o.id), C.cell('colOrdCustomer', o.customerName), linesTd, C.cell('colOrdTotal', money(o.total)), stateTd, C.cell('colOrdMode', modeText(o)), C.cell('colOrdWhen', slotText(o)), addressCell(o), C.cell('colOrdAt', whenText(o.createdAt))],
        };
    });
    C.drawTable({ tableKey: TO.table, group: TO.group, columns: TO.columns, rows: oRows, emptyText: t('main.storeEmptyO'), filteredText: t('main.emptyStateText'), hasAny: d.orders.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.storeTitleO')}` });
}
function addressCell(o) { const td = C.cell('colOrdAddress', o.address); td.title = o.address; return td; }
function mountButtons() {
    C.mountNewButton(TP.table, 'store-new', 'main.storeNew', 'storeNew', () => openForm(null));
    const btn = $('store-new');
    if (btn) { btn.disabled = !st.ab.canAdd; btn.title = st.ab.canAdd ? '' : lockedTitle(); }
}

const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        apply(await C.api(method, `${API}${path}`, body));
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) {
        fail(err);
        if (err && err.status === 409) load(); // el pedido ya había cambiado: se vuelve a leer
        return false;
    }
}

// ---- cómo entrega ----
function drawDelivery() {
    const d = st.data.delivery; const can = !!st.ab.canEdit;
    $('store-del-pickup').checked = d.pickup; $('store-del-delivery').checked = d.delivery; $('store-del-fee').value = d.fee ? String(d.fee) : '';
    ['store-del-pickup', 'store-del-delivery', 'store-del-fee', 'store-del-save'].forEach((id) => { const el = $(id); el.disabled = !can || (id === 'store-del-delivery' && !d.canDeliver); el.title = can ? '' : lockedTitle(); });
    const note = $('store-del-note'); note.hidden = d.canDeliver; note.textContent = d.canDeliver ? '' : t('main.storeDelNoKey');
    const hours = hoursText(st.data.schedule);
    $('store-del-hours').textContent = hours ? t('main.storeDelHours', { hours }) : t('main.storeDelNoHours');
}
async function saveDelivery() {
    const btn = $('store-del-save'); btn.disabled = true;
    await send('PUT', '/settings', { pickup: $('store-del-pickup').checked, delivery: $('store-del-delivery').checked, fee: $('store-del-fee').value.trim() }, 'main.storeSaved');
    btn.disabled = !st.ab.canEdit;
}

// ---- productos ----
// la foto se reduce aquí (1100 px del lado largo) antes de mandarla; el servidor la vuelve a procesar
const PHOTO_SIDE = 1100;
function shrink(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('read'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('image'));
            img.onload = () => {
                const k = Math.min(1, PHOTO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.naturalWidth * k)); canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
                const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}
// las subcategorías de la categoría escogida (la lista es la misma de la app «Umbral»)
const subOptions = (category, current) => [`<option value="">${esc(t('main.storeNoSub'))}</option>`].concat(window.ShopSubcats.list(category).map((s) => `<option value="${esc(s)}" ${current === s ? 'selected' : ''}>${esc(subName(s))}</option>`)).join('');
function openForm(product) {
    const isEdit = !!product;
    const options = [`<option value="">${esc(t('main.storePickCategory'))}</option>`].concat(st.data.categories.map((c) => `<option value="${esc(c)}" ${isEdit && product.category === c ? 'selected' : ''}>${esc(catName(c))}</option>`)).join('');
    C.modal(`<h3>${esc(t(isEdit ? 'main.storeFormEditTitle' : 'main.storeFormNewTitle'))}</h3>
        <label for="store-f-name">${esc(t('main.storeFldName', { max: st.data.limits.name }))}</label>
        <input type="text" id="store-f-name" maxlength="${esc(st.data.limits.name)}" autocomplete="off" value="${esc(isEdit ? product.name : '')}">
        <label for="store-f-price">${esc(t('main.storeFldPrice'))}</label>
        <input type="text" id="store-f-price" inputmode="decimal" maxlength="11" autocomplete="off" value="${esc(isEdit ? product.price : '')}">
        <label for="store-f-category">${esc(t('main.storeFldCategory'))}</label>
        <select id="store-f-category">${options}</select>
        <label for="store-f-sub">${esc(t('main.storeFldSub'))}</label>
        <select id="store-f-sub">${subOptions(isEdit ? product.category : '', isEdit ? product.subcategory : '')}</select>
        <label for="store-f-descr">${esc(t('main.storeFldDesc', { max: st.data.limits.descr }))}</label>
        <textarea id="store-f-descr" rows="3" maxlength="${esc(st.data.limits.descr)}" placeholder="${esc(t('main.storeDescPh'))}">${esc(isEdit ? product.descr : '')}</textarea>
        <label for="store-f-file">${esc(t('main.storeFldPhoto'))}</label>
        <div class="store-photo">
            <div class="store-photo-box" id="store-f-preview"></div>
            <div class="store-photo-btns"><button type="button" class="btn btn-secondary" id="store-f-pick"></button><button type="button" class="btn btn-secondary" id="store-f-remove">${esc(t('main.storePhotoRemove'))}</button></div>
            <input type="file" id="store-f-file" accept="image/jpeg,image/png,image/webp" hidden>
        </div>
        <p class="admin-hint">${esc(t('main.storePhotoNote'))}</p>
        <p class="admin-hint">${esc(t('main.storePayNote'))}</p>
        <p class="admin-error" id="store-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.storeSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const error = overlay.querySelector('#store-f-error');
        const val = (id) => overlay.querySelector(id).value;
        // image: undefined = se queda como está · null = quitarla · texto = la nueva
        let image; const file = overlay.querySelector('#store-f-file');
        const paintPhoto = () => {
            const src = typeof image === 'string' ? image : image === undefined && isEdit && product.photo ? `${API}/products/${product.id}/photo?v=${encodeURIComponent(product.photo)}` : '';
            overlay.querySelector('#store-f-preview').innerHTML = src ? `<img src="${esc(src)}" alt="${esc(t('main.storePhotoAlt'))}">` : '<i class="bx bx-image" aria-hidden="true"></i>';
            overlay.querySelector('#store-f-pick').textContent = t(src ? 'main.storePhotoChange' : 'main.storePhotoPick');
            overlay.querySelector('#store-f-remove').hidden = !src;
        };
        paintPhoto();
        overlay.querySelector('#store-f-pick').addEventListener('click', () => file.click());
        overlay.querySelector('#store-f-remove').addEventListener('click', () => { image = isEdit && product.photo ? null : undefined; file.value = ''; paintPhoto(); });
        file.addEventListener('change', async () => {
            const chosen = file.files && file.files[0]; if (!chosen) return;
            error.hidden = true; go.disabled = true;
            try { image = await shrink(chosen); paintPhoto(); }
            catch { error.textContent = t('main.cliErr_STORE_PHOTO'); error.hidden = false; }
            finally { go.disabled = false; file.value = ''; }
        });
        go.addEventListener('click', async () => {
            error.hidden = true;
            const next = { name: val('#store-f-name'), price: val('#store-f-price').trim(), category: val('#store-f-category'), subcategory: val('#store-f-sub'), descr: val('#store-f-descr').replace(/\s+/g, ' ').trim() };
            let body = image === undefined ? next : { ...next, image };
            if (isEdit) {
                body = {};
                if (next.name !== product.name) body.name = next.name;
                if (Number(next.price) !== product.price) body.price = next.price;
                if (next.category !== product.category) body.category = next.category;
                if (next.subcategory !== product.subcategory) body.subcategory = next.subcategory;
                if (next.descr !== product.descr) body.descr = next.descr;
                if (image !== undefined) body.image = image;
                if (!Object.keys(body).length) { close(); return; }
            }
            go.disabled = true;
            try {
                apply(isEdit ? await C.api('PUT', `${API}/products/${product.id}`, body) : await C.api('POST', `${API}/products`, body));
                close(); Dashboard.showToast(t('main.storeSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                error.textContent = C.errorText(e); error.hidden = false;
            }
        });
        overlay.querySelector('#store-f-category').addEventListener('change', (e) => { overlay.querySelector('#store-f-sub').innerHTML = subOptions(e.target.value, ''); });
        overlay.querySelector('#store-f-name').focus();
    });
}
async function toggleHidden(p) {
    await send('PUT', `/products/${p.id}`, { hidden: !p.hidden }, p.hidden ? 'main.storeShownDone' : 'main.storeHiddenDone');
}
async function remove(p) {
    if (!(await Dashboard.confirm(t('main.storeDeleteAsk', { name: p.name })))) return;
    await send('DELETE', `/products/${p.id}`, undefined, 'main.storeDeleted');
}

// ---- pedidos ----
const move = (o, status) => send('PUT', `/orders/${o.id}`, { status }, status === 'ready' && o.mode === 'delivery' ? 'main.storeDone_onway' : `main.storeDone_${status}`);
async function deliver(o) {
    if (!(await Dashboard.confirm(t('main.storeDeliverAsk', { n: o.id, total: money(o.total) })))) return;
    await move(o, 'delivered');
}
function openReject(o) {
    C.modal(`<h3>${esc(t('main.storeRejectTitle', { n: o.id }))}</h3>
        <label for="store-f-reason">${esc(t('main.storeFldReason'))}</label>
        <textarea id="store-f-reason" rows="2" maxlength="${esc(st.data.limits.reason)}" placeholder="${esc(t('main.storeReasonPh'))}"></textarea>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.storeReject'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        overlay.querySelector('[data-cli-go]').addEventListener('click', async () => {
            const reason = overlay.querySelector('#store-f-reason').value;
            if (await send('PUT', `/orders/${o.id}`, { status: 'rejected', reason }, 'main.storeDone_rejected')) close();
        });
        overlay.querySelector('#store-f-reason').focus();
    });
}
})();
