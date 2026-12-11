// ---------------------------------------------------------------------------
// Alta Nuestros Artículos (Sku) — Operaciones > Cadena de Suministro > C.
// Distribución. Operación only: data only capturable with the physical
// product in hand, plus its 7 "Categoría X" selections -- Punto de Reorden
// (Gestión) and Activar/Inactivar (Administración) are still deliberately
// NOT columns here. The 7 categories themselves are Catálogos, defined in
// their own 7 "Nuestras Categorías..." screens (see
// CatCentroDistCategoriaArticulo.js) -- this screen only SELECTS from them,
// never defines new values.
//
// "+ Nuevo Artículo" opens a form (see the "+ Nuevo Artículo" modal section
// below) that captures all 24 fields at once, unlike Nuestras Unidades/
// Carga Combustible's click-per-cell pattern -- confirmed with the client
// given how many more fields this screen has. Nothing reaches the server
// until "Guardar" is pressed, so closing the form without saving never
// leaves an orphan artículo behind. Once created, a row's fields are still
// edited the normal click-the-cell way, same as every other table. Registro
// Único and SKU are never edited: both are server-generated at creation
// (db_id / record_number, see db.js), shown read-only. Persisted via
// /api/business/sku-items.
// ---------------------------------------------------------------------------

// Esta misma pantalla sirve a tres páginas, las tres sobre la misma tabla de artículos:
//   - Alta Nuestros Artículos: los códigos a los que todavía les falta algún dato. Aquí se dan de alta (formulario o plantilla) y se terminan de llenar; en cuanto queda lleno el último
//     dato el código sale de Alta y pasa a Gestión > Códigos.
//   - Gestión > Códigos (GesCentroDistCodigos.html): los códigos ya completos, SOLO LECTURA. Para corregir uno se elige Editar.
//   - Operaciones > Edición Código (OpCentroDistEdicionCodigo.html): los códigos que se mandaron a corregir con Editar. Se editan como en Alta y, con los 24 datos llenos, se elige
//     Terminar edición y regresan a Códigos.
const PAGE = document.body.dataset.activePage;
const CODES_MODE = PAGE === 'cat-gestion-centro-dist-codigos';
const EDIT_MODE = PAGE === 'cat-operaciones-centro-dist-edicion-codigo';
const ACTIVE_PAGE = CODES_MODE || EDIT_MODE ? PAGE : 'cat-operaciones-centro-dist-alta-articulos';
const SKU_SCOPE = CODES_MODE ? 'complete' : (EDIT_MODE ? 'editing' : 'pending');

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: ACTIVE_PAGE });
        if (!role) return;
        await loadCategoryOptions();
        if (!CODES_MODE && !EDIT_MODE) renderNewRecordButton();
        await refreshTable();
    } catch (err) {
        console.error('Alta Nuestros Artículos failed to initialize:', err);
    }
})();

const TABLE_KEY = 'nuestros-articulos';

// --- Categorías Artículo (7 selects, sourced from the 7 "Nuestras -----------
// Categorías..." catalogs) -- categoryOptions is fetched once at load via
// the shared active-only endpoint (see server.js's own comment on why one
// request beats 7). [colId, apiKey, categoryType] triples drive both the
// table cells and the "+ Nuevo Artículo" modal's own selects below.
const CATEGORY_SELECT_FIELDS = [
    ['colArticuloCategoriaInventario', 'categoryInventario', 'inventario'],
    ['colArticuloCategoriaCompra', 'categoryCompra', 'compra'],
    ['colArticuloCategoriaAlmacenamiento', 'categoryAlmacenamiento', 'almacenamiento'],
    ['colArticuloCategoriaRotacion', 'categoryRotacion', 'rotacion'],
    ['colArticuloCategoriaManejo', 'categoryManejo', 'manejo'],
    ['colArticuloCategoriaRiesgo', 'categoryRiesgo', 'riesgo'],
    ['colArticuloCategoriaVidautil', 'categoryVidautil', 'vidautil'],
    ['colArticuloCategoriaTipoCodigo', 'categoryTipoCodigo', 'tipocodigo'],
];
let categoryOptions = {};
// Clasificación del código: por cada Categoría Inventario (su nombre), las clasificaciones activas que tiene ({ id, name }); el campo Clasificación solo ofrece esas.
let classificationsByInventory = {};
async function loadCategoryOptions() {
    try {
        const res = await fetch('/api/business/article-categories-active', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { options, classificationsByInventory: byInventory } = await res.json();
        categoryOptions = options || {};
        classificationsByInventory = byInventory || {};
    } catch (err) {
        console.error('Alta Nuestros Artículos: failed to load category options', err);
        categoryOptions = {};
        classificationsByInventory = {};
    }
}

// Clasificación (opcional, no cuenta para completar el código): la lista depende de la Categoría Inventario del código. Siempre se ve la que ya tiene aunque ya no se ofrezca.
function classificationChoices(categoryName, currentId, currentName) {
    const list = (classificationsByInventory[categoryName] || []).map((c) => ({ id: c.id, name: c.name }));
    if (currentId != null && currentName && !list.some((c) => c.id === currentId)) list.unshift({ id: currentId, name: currentName });
    return list;
}
function buildClassificationCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colArticuloClasificacion';
    const select = document.createElement('select');
    select.className = 'editable-cell-select';
    select.setAttribute('data-help-key', 'colArticuloClasificacion');
    select.setAttribute('aria-label', Dashboard.t('main.colArticuloClasificacion'));
    const choices = classificationChoices(record.categoryInventario, record.classificationId, record.classificationName);
    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = !record.categoryInventario ? Dashboard.t('main.clasifElegirCategoria') : (choices.length ? Dashboard.t('main.articleTypeSelect') : Dashboard.t('main.clasifSinOpciones'));
    select.appendChild(blank);
    choices.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = String(c.id);
        opt.textContent = c.name;
        select.appendChild(opt);
    });
    select.value = record.classificationId == null ? '' : String(record.classificationId);
    const currentName = record.classificationName || '';
    select.disabled = isPending(record, 'classificationId') || !record.categoryInventario || !choices.length || !Dashboard.canEditField(TABLE_KEY, 'colArticuloClasificacion', currentName);
    if (select.disabled) select.title = Dashboard.t(isPending(record, 'classificationId') ? 'main.changePending' : (!record.categoryInventario ? 'main.clasifElegirCategoria' : (!choices.length ? 'main.clasifSinOpciones' : 'main.fieldLocked')));
    select.addEventListener('change', () => ensureCreatedThenPatch(record, { classificationId: select.value === '' ? null : Number(select.value) }));
    td.appendChild(select);
    return td;
}

// A category select always shows the record's CURRENT value even if it's no
// longer Active (an artículo keeps what it already has -- see
// listActiveArticleCategoryNames' own comment in db.js), plus every
// currently-Active option for picking something new.
function buildCategorySelectCell(record, colId, apiKey, categoryType) {
    const td = document.createElement('td');
    td.dataset.col = colId;
    const select = document.createElement('select');
    select.className = 'editable-cell-select';
    select.setAttribute('data-help-key', colId === 'colArticuloUdm' ? 'articulos_udm' : 'articulos_categoria');
    select.setAttribute('aria-label', Dashboard.t(`main.${colId}`)); // el nombre de la columna (UDM Principal, Categoría Riesgo…)
    const currentValue = record[apiKey] || '';
    const active = categoryOptions[categoryType] || [];
    const names = currentValue && !active.includes(currentValue) ? [currentValue, ...active] : active;
    const blankOption = document.createElement('option');
    blankOption.value = '';
    blankOption.textContent = Dashboard.t('main.articleTypeSelect');
    select.appendChild(blankOption);
    // Category names are free text a client admin typed into a catalog --
    // built as real <option> nodes (never innerHTML) so a name containing
    // HTML-special characters can't inject markup into this page.
    names.forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        select.appendChild(opt);
    });
    select.value = currentValue;
    select.disabled = isPending(record, apiKey) || !Dashboard.canEditField(TABLE_KEY, colId, currentValue);
    if (select.disabled) select.title = Dashboard.t(isPending(record, apiKey) ? 'main.changePending' : 'main.fieldLocked');
    select.addEventListener('change', () => ensureCreatedThenPatch(record, { [apiKey]: select.value }));
    td.appendChild(select);
    return td;
}

// --- Código QR / Ficha pública -----------------------------------------------
// Every apiKey SKU_ITEM_PATCHABLE_FIELDS covers server-side (db.js) --
// mirrored here just to show "X de 24" before the QR exists; the server is
// the one that actually decides completeness and issues publicToken (see
// maybeIssueSkuPublicToken in server.js), never this client-side count.
const SKU_REQUIRED_FIELDS = [
    'upc', 'uniqueDescription', 'knownDescription', 'customDescription', 'mainUom', 'articleType',
    'height', 'length', 'width', 'articleWeight', 'packageWeight',
    'evidenceFront', 'evidenceBack', 'evidenceLeft', 'evidenceRight', 'evidenceTop', 'evidenceBottom',
    'categoryInventario', 'categoryCompra', 'categoryAlmacenamiento', 'categoryRotacion', 'categoryManejo', 'categoryRiesgo', 'categoryVidautil',
];
function isSkuFieldFilled(value) {
    return value !== null && value !== undefined && value !== '' && value !== 0;
}
function skuDoneCount(record) {
    return SKU_REQUIRED_FIELDS.filter((key) => isSkuFieldFilled(record[key])).length;
}

// QRCode.toDataURL (bundled locally in vendor/qrcode, see OpCentroDistAltaArticulos.html) is
// async, so the swatch starts blank and fills in a moment later -- never
// blocks building the rest of the row/table.
function buildQrCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colArticuloQr';
    if (!record.publicToken) {
        const chip = document.createElement('span');
        chip.className = 'admin-badge admin-badge-suspendido';
        chip.textContent = `${Dashboard.t('main.qrPending')} · ${skuDoneCount(record)}/${SKU_REQUIRED_FIELDS.length}`;
        td.appendChild(chip);
        return td;
    }
    const fichaUrl = `${window.location.origin}/Ficha.html?token=${encodeURIComponent(record.publicToken)}`;
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '8px';
    const img = document.createElement('img');
    img.width = 34;
    img.height = 34;
    img.alt = Dashboard.t('main.colArticuloQr');
    img.style.borderRadius = '4px';
    if (window.QRCode?.toDataURL) {
        window.QRCode.toDataURL(fichaUrl, { width: 68, margin: 1 })
            .then((dataUrl) => { img.src = dataUrl; })
            .catch((err) => console.error('QR generation failed', err));
    }
    const link = document.createElement('a');
    link.href = fichaUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('data-help-key', 'articulos_verFicha');
    link.textContent = Dashboard.t('main.qrViewFicha');
    wrap.append(img, link);
    td.appendChild(wrap);
    return td;
}

function textCell(key, value) {
    const td = document.createElement('td');
    td.dataset.col = key;
    td.textContent = value || '—';
    return td;
}

// Estatus del código: Activo o Inactivo. Solo se lee aquí; se cambia con el ícono «Desactivar» / «Activar» del renglón (los códigos nunca se eliminan).
function statusCell(record) {
    const td = textCell('colArticuloEstatus', Dashboard.t(record.status === 'inactive' ? 'main.skuStatusInactive' : 'main.skuStatusActive'));
    td.classList.toggle('sku-status-inactive', record.status === 'inactive');
    return td;
}

function textCellSystem(key, value) {
    const td = textCell(key, value);
    td.classList.add('col-system');
    return td;
}

const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
function buildSystemCells(record) {
    return SYSTEM_COLUMN_KEYS.map((key) => textCellSystem(key, record[key]));
}

function isPending(record, key) {
    return (record.pendingFields || []).includes(key);
}

// Every row rendered by refreshTable() already exists on the server (see
// the "+ Nuevo Artículo" modal below for how a NEW artículo gets created),
// so a cell edit is always a plain patch -- kept as its own name/signature
// so buildRow's onCommit callbacks read the same as every other screen's.
function ensureCreatedThenPatch(record, patch) {
    return patchSkuItem(record.id, patch);
}

// Avisa cuando un código cambió de pantalla con lo que se acaba de guardar: en Alta, el que quedó completo pasa a Catálogos > Códigos.
function announceMoved(skuItem) {
    if (!skuItem) return;
    if (!CODES_MODE && !EDIT_MODE && skuItem.complete) Dashboard.showToast(Dashboard.t('main.codigoPasoACatalogo').replace('{sku}', skuItem.sku), 'success');
}

// «Editar» con elección de datos (2026-11-12): en Gestión > Códigos, Editar pregunta QUÉ dato(s) se quiere(n) modificar; el código pasa a Operaciones > Edición Código con ESE dato vaciado y pendiente (en rojo) y
// solo ese se deja llenar (también lo exige el servidor). Al llenarlo de nuevo la edición termina sola y el código regresa a Gestión; «Cancelar edición» regresa lo vaciado a como estaba.
const SKU_FIELD_COLS = {
    upc: 'colArticuloUpc', clientCode: 'colArticuloCodigoCliente', uniqueDescription: 'colArticuloDescUnica', knownDescription: 'colArticuloDescConocida', customDescription: 'colArticuloDescPersonalizada',
    mainUom: 'colArticuloUdm', articleType: 'colArticuloTipo', height: 'colArticuloAlto', length: 'colArticuloLargo', width: 'colArticuloAncho', articleWeight: 'colArticuloPesoArticulo', packageWeight: 'colArticuloPesoEmpaque',
    storageType: 'colArticuloTipoAlmacenamiento', unitsPerLayer: 'colArticuloCantidadCama', layersPerPallet: 'colArticuloCamasPallet', maxStack: 'colArticuloMaxEstiba',
    evidenceFront: 'colArticuloEvidenceFront', evidenceBack: 'colArticuloEvidenceBack', evidenceLeft: 'colArticuloEvidenceLeft', evidenceRight: 'colArticuloEvidenceRight', evidenceTop: 'colArticuloEvidenceTop', evidenceBottom: 'colArticuloEvidenceBottom',
    categoryInventario: 'colArticuloCategoriaInventario', categoryCompra: 'colArticuloCategoriaCompra', categoryAlmacenamiento: 'colArticuloCategoriaAlmacenamiento', categoryRotacion: 'colArticuloCategoriaRotacion',
    categoryManejo: 'colArticuloCategoriaManejo', categoryRiesgo: 'colArticuloCategoriaRiesgo', categoryVidautil: 'colArticuloCategoriaVidautil', categoryTipoCodigo: 'colArticuloCategoriaTipoCodigo', classificationId: 'colArticuloClasificacion',
};
// Lo que se puede marcar en el diálogo (el tipo de almacenamiento y la estiba ya no se capturan aquí: pasaron a Presentaciones de Distribución).
const SKU_EDIT_GROUPS = [
    ['main.skuEditarGrupoDatos', ['upc', 'clientCode', 'uniqueDescription', 'knownDescription', 'customDescription', 'mainUom', 'articleType', 'height', 'length', 'width', 'articleWeight', 'packageWeight']],
    ['main.skuEditarGrupoEvidencias', ['evidenceFront', 'evidenceBack', 'evidenceLeft', 'evidenceRight', 'evidenceTop', 'evidenceBottom']],
    ['main.skuEditarGrupoCategorias', ['categoryInventario', 'categoryCompra', 'categoryAlmacenamiento', 'categoryRotacion', 'categoryManejo', 'categoryRiesgo', 'categoryVidautil', 'categoryTipoCodigo', 'classificationId']],
];
function openSkuEditDialog(record) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const panel = document.createElement('div');
    panel.className = 'modal-panel sku-edit-win';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    const title = document.createElement('h3');
    title.textContent = Dashboard.t('main.skuEditarTitulo');
    title.setAttribute('data-help-key', 'skuEditarDatos');
    const who = document.createElement('p');
    who.className = 'sku-edit-who';
    who.textContent = [record.sku, record.uniqueDescription || record.knownDescription || record.customDescription].filter(Boolean).join(' · ');
    panel.append(title, who);
    const boxes = [];
    const addGroup = (labelKey, entries) => {
        const set = document.createElement('fieldset');
        set.className = 'sku-edit-group';
        const legend = document.createElement('legend');
        legend.textContent = Dashboard.t(labelKey);
        set.appendChild(legend);
        entries.forEach(({ key, colId, allowed }) => {
            const label = document.createElement('label');
            label.className = 'sku-edit-opt';
            label.setAttribute('data-help-key', 'skuEditarDatos'); // el renglón entero (casilla y texto) explica lo mismo; también cuando la casilla está apagada
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.id = `sku-edit-${key}`;
            box.value = key;
            box.disabled = !allowed;
            if (!allowed) label.title = Dashboard.t('main.fieldLocked');
            const text = document.createElement('span');
            text.textContent = Dashboard.t(`main.${colId}`);
            label.append(box, text);
            set.appendChild(label);
            boxes.push(box);
        });
        panel.appendChild(set);
    };
    SKU_EDIT_GROUPS.forEach(([labelKey, keys]) => addGroup(labelKey, keys.map((key) => ({ key, colId: SKU_FIELD_COLS[key], allowed: Dashboard.hasColumnEditGrant(TABLE_KEY, SKU_FIELD_COLS[key]) }))));
    addGroup('main.skuEditarGrupoEstatus', [{ key: 'status', colId: 'colArticuloEstatus', allowed: Dashboard.hasColumnDeleteGrant(TABLE_KEY, 'colArticuloDeleteAuth') }]);
    const actions = document.createElement('div');
    actions.className = 'admin-form-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-secondary';
    cancel.textContent = Dashboard.t('main.skuEditarCancelar');
    const accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'btn';
    accept.id = 'sku-edit-accept';
    accept.textContent = Dashboard.t('main.skuEditarAceptar');
    accept.setAttribute('data-help-key', 'skuEditarAceptar');
    accept.disabled = true;
    actions.append(cancel, accept);
    panel.appendChild(actions);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    cancel.addEventListener('click', close);
    panel.addEventListener('change', () => { accept.disabled = !boxes.some((b) => b.checked); });
    accept.addEventListener('click', async () => {
        const fields = boxes.filter((b) => b.checked).map((b) => b.value);
        if (!fields.length) { Dashboard.showToast(Dashboard.t('main.skuEditarMarcaUno'), 'warning'); return; }
        accept.disabled = true;
        try {
            const res = await fetch(`/api/business/sku-items/${record.id}/edit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ fields }) });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) {
                Dashboard.showToast(body.message || Dashboard.t('admin.saveError'), res.status === 403 ? 'warning' : 'error');
                if (res.status === 409) { close(); await refreshTable(); } else accept.disabled = false;
                return;
            }
            close();
            Dashboard.showToast(fillText('main.skuPasoAEdicion', { sku: record.sku }), 'success');
            removeSkuRecord(record.id);
        } catch (err) {
            console.error('Códigos: failed to start the edition', err);
            Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
            accept.disabled = false;
        }
    });
    boxes.find((b) => !b.disabled)?.focus();
}
// Cancelar una edición con datos elegidos: lo vaciado regresa a como estaba y el código vuelve a Gestión > Códigos.
async function cancelSkuEdition(record) {
    if (!(await Dashboard.confirm(fillText('main.skuCancelarEdicionConfirm', { sku: record.sku }), { accept: Dashboard.t('main.skuCancelarEdicionAceptar') }))) return;
    try {
        const res = await fetch(`/api/business/sku-items/${record.id}/cancel-edit`, { method: 'POST', credentials: 'include' });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
            Dashboard.showToast(body.code === 'DESC_UNIQUE' ? fillText('main.skuCancelarDescRepetida', { sku: body.sku }) : (body.message || Dashboard.t('admin.saveError')), body.code === 'DESC_UNIQUE' ? 'warning' : 'error');
            if (res.status === 409 && body.code !== 'DESC_UNIQUE') await refreshTable();
            return;
        }
        Dashboard.showToast(fillText('main.skuCancelo', { sku: record.sku }), 'success');
        removeSkuRecord(record.id);
    } catch (err) {
        console.error('Edición Código: failed to cancel the edition', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}
// Edición con datos elegidos: lo que NO se marcó queda cerrado (solo se ve), lo marcado se ve en rojo mientras está pendiente y en verde cuando ya se llenó; el estatus marcado se elige en su celda.
function lockSkuCell(td) {
    td.onclick = null;
    td.classList.remove('editable-cell');
    td.classList.add('sku-cell-locked');
    td.removeAttribute('title');
    td.querySelectorAll('select').forEach((select) => { select.disabled = true; select.title = Dashboard.t('main.skuCeldaCerrada'); });
    td.querySelectorAll('input[type="file"]').forEach((input) => { input.disabled = true; });
    td.querySelectorAll('button.admin-icon-btn i.bx-camera').forEach((icon) => { const btn = icon.closest('button'); btn.disabled = true; btn.title = Dashboard.t('main.skuCeldaCerrada'); });
}
function applySkuEditMarks(tr, record) {
    const marked = new Set(record.editingFields);
    Object.entries(SKU_FIELD_COLS).forEach(([key, colId]) => {
        const td = tr.querySelector(`td[data-col="${colId}"]`);
        if (!td) return;
        if (!marked.has(key)) { lockSkuCell(td); return; }
        td.classList.add('sku-cell-marked');
        td.classList.toggle('sku-cell-pending', !isSkuFieldFilled(record[key]));
    });
    const names = [...marked].map((key) => Dashboard.t(`main.${SKU_FIELD_COLS[key]}`)).concat(record.statusPending ? [Dashboard.t('main.colArticuloEstatus')] : []);
    const skuTd = tr.querySelector('td[data-col="colArticuloSku"]');
    if (skuTd) {
        const chip = document.createElement('span');
        chip.className = 'sku-editing-chip';
        chip.textContent = Dashboard.t('main.skuEnEdicion');
        chip.title = fillText('main.skuEnEdicionDatos', { datos: names.join(', ') });
        skuTd.appendChild(chip);
    }
    tr.classList.add('sku-row-editing');
}
// El estatus marcado para modificar: una lista con «Elige…» que queda en rojo hasta escoger Activo o Inactivo (al escoger, si ya no falta nada el código regresa a Gestión).
function buildStatusPendingCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colArticuloEstatus';
    td.classList.add('sku-cell-marked', 'sku-cell-pending');
    const select = document.createElement('select');
    select.className = 'editable-cell-select';
    select.setAttribute('data-help-key', 'colArticuloEstatus');
    select.setAttribute('aria-label', Dashboard.t('main.colArticuloEstatus'));
    select.innerHTML = `<option value="">${Dashboard.t('main.skuEstatusElegir')}</option><option value="active">${Dashboard.t('main.skuStatusActive')}</option><option value="inactive">${Dashboard.t('main.skuStatusInactive')}</option>`;
    select.value = '';
    select.disabled = !Dashboard.hasColumnDeleteGrant(TABLE_KEY, 'colArticuloDeleteAuth');
    if (select.disabled) select.title = Dashboard.t('main.fieldLocked');
    select.addEventListener('change', async () => {
        if (!select.value) return;
        const applied = await changeSkuStatus(record, select.value);
        if (!applied && select.isConnected) select.value = '';
    });
    td.appendChild(select);
    return td;
}

// Terminar edición (solo en la edición de siempre, con todo abierto): lo regresa a Códigos; solo si ya tiene los 24 datos.
async function moveSkuItem(record, action) {
    try {
        const res = await fetch(`/api/business/sku-items/${record.id}/${action}`, { method: 'POST', credentials: 'include' });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
            Dashboard.showToast(body.code === 'incomplete' ? Dashboard.t('main.skuFaltanDatos') : (body.message || Dashboard.t('admin.saveError')), body.code === 'incomplete' ? 'warning' : 'error');
            await refreshTable();
            return;
        }
        Dashboard.showToast(Dashboard.t(action === 'edit' ? 'main.skuPasoAEdicion' : 'main.skuTerminoEdicion').replace('{sku}', record.sku), 'success');
        removeSkuRecord(record.id);
    } catch (err) {
        console.error('Códigos: failed to move the record', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

async function patchSkuItem(id, patch) {
    try {
        const res = await fetch(`/api/business/sku-items/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(patch),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            Dashboard.showToast(body.code === 'DESC_UNIQUE' ? Dashboard.t('main.skuDescRepetida').replace('{sku}', body.sku) : (body.message || Dashboard.t('admin.saveError')), body.code === 'DESC_UNIQUE' ? 'warning' : 'error');
            await refreshTable();
            return;
        }
        const body = await res.json().catch(() => ({}));
        if (body.rejectedFields?.length) {
            Dashboard.showToast(`${Dashboard.t('main.fieldLocked')}: ${body.rejectedFields.map((fk) => Dashboard.t(fk)).join(', ')}`, 'warning');
        } else if (body.pendingFields?.length) {
            Dashboard.showToast(`${Dashboard.t('main.changePending')}: ${body.pendingFields.map((fk) => Dashboard.t(fk)).join(', ')}`, 'info');
        }
        announceMoved(body.skuItem);
        if (body.movedToGestion && body.skuItem) Dashboard.showToast(fillText('main.skuTerminoEdicion', { sku: body.skuItem.sku }), 'success'); // se llenó lo marcado: el código regresó solo a Gestión
        const clean = body.skuItem && !body.rejectedFields?.length && !body.pendingFields?.length && !body.conflictFields?.length;
        if (clean && skuRecords.some((r) => r.id === body.skuItem.id)) applySavedSkuRecord(body.skuItem, skuRecords.find((r) => r.id === body.skuItem.id));
        else await refreshTable();
        return !!clean; // true = se guardó tal cual (las fotos lo usan para avisar «cargada correctamente»)
    } catch (err) {
        console.error('Alta Nuestros Artículos: failed to save change', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        await refreshTable();
    }
}

// --- Evidencias (6 ángulos) --------------------------------------------------
// Same shared control OpTransVolCombustible.js's own attachEvidenceControl
// uses — duplicated here rather than imported, same convention every other
// screen's own copy of shared-shaped-but-not-shared-module UI follows in
// this codebase. Uploads go straight to R2 via Dashboard.uploadEvidenceFile,
// the record is PATCHed with the short storage key it returns.
const evidencePreviewModal = document.createElement('div');
evidencePreviewModal.className = 'modal-overlay';
evidencePreviewModal.hidden = true;
evidencePreviewModal.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true">
        <img id="evidence-preview-img" src="" alt="" style="max-width: 100%; border-radius: 0.5rem;">
        <div class="admin-form-actions" style="margin-top: 1rem;">
            <button type="button" class="btn" id="evidence-preview-close">Cerrar</button>
        </div>
    </div>
`;
document.body.appendChild(evidencePreviewModal);
document.getElementById('evidence-preview-close').addEventListener('click', closeEvidencePreview);
evidencePreviewModal.addEventListener('click', (event) => { if (event.target === evidencePreviewModal) closeEvidencePreview(); });
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !evidencePreviewModal.hidden) closeEvidencePreview();
});
function openEvidencePreview(url) {
    document.getElementById('evidence-preview-img').src = url;
    evidencePreviewModal.hidden = false;
}
function closeEvidencePreview() {
    evidencePreviewModal.hidden = true;
    document.getElementById('evidence-preview-img').src = '';
}

function attachEvidenceControl(td, { value, pending, uploadLabelKey, viewLabelKey, tableKey, recordId, fieldKey, onCommit }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.hidden = true;

    let stored = value || null;
    let busy = false;
    function render() {
        const icon = busy ? 'bx-loader-alt bx-spin' : (pending ? 'bx-time-five' : (stored ? 'bxs-check-circle' : 'bx-camera'));
        btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
        btn.classList.toggle('evidence-done', !busy && !pending && !!stored); // cargada = verde intenso
        btn.classList.toggle('evidence-empty', !busy && !pending && !stored); // sin cargar = rojo
        const label = pending ? 'main.changePending' : (stored ? viewLabelKey : uploadLabelKey);
        btn.setAttribute('aria-label', Dashboard.t(label));
        btn.title = Dashboard.t(label);
        btn.setAttribute('data-help-key', 'evidencePhoto');
        td.dataset.dtEmpty = stored ? '' : '1';
    }
    btn.addEventListener('click', async () => {
        if (pending || busy) return;
        if (stored) {
            try {
                const url = stored.startsWith('data:') ? stored : await Dashboard.getEvidenceDownloadUrl({ tableKey, recordId, fieldKey });
                openEvidencePreview(url);
            } catch (err) {
                console.error('evidence preview failed', err);
                Dashboard.showToast(Dashboard.t('main.backupDownloadError'), 'error');
            }
        } else fileInput.click();
    });
    fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        busy = true;
        render();
        try {
            const key = await Dashboard.uploadEvidenceFile(file, { tableKey, recordId, fieldKey });
            stored = key;
            const saved = await onCommit(key); // el renglón se guarda con la llave de la foto; solo si quedó guardado se avisa que cargó
            if (saved === true) Dashboard.showToast(Dashboard.t('main.evidenceUploaded'), 'success');
        } catch (err) {
            console.error('evidence upload failed', err);
            // el aviso dice en qué paso falló (igual que en Alta Activos); si R2 rechazó al servidor se agrega el código que dio
            const textKey = err.status === 403 ? 'main.fieldLocked' : (err.step === 'put' || err.step === 'server' ? 'main.assetPhotoPutError' : (err.status === 503 ? 'main.assetPhotoStorageError' : 'admin.saveError'));
            Dashboard.showToast(`${Dashboard.t(textKey)}${err.r2Error ? ` (${err.r2Error})` : ''}`, err.status === 403 ? 'warning' : 'error');
        } finally {
            busy = false;
            render();
        }
    });
    render();
    td.append(btn, fileInput);
}

function buildEvidenceCell(record, fieldKey, colId) {
    const td = document.createElement('td');
    td.dataset.col = colId;
    attachEvidenceControl(td, {
        value: record[fieldKey] || null,
        pending: isPending(record, fieldKey),
        uploadLabelKey: `main.${colId}`,
        viewLabelKey: `main.${colId}`,
        tableKey: TABLE_KEY,
        recordId: record.id,
        fieldKey,
        onCommit: (val) => ensureCreatedThenPatch(record, { [fieldKey]: val }),
    });
    return td;
}

function buildArticleTypeCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colArticuloTipo';
    const select = document.createElement('select');
    select.className = 'editable-cell-select';
    select.setAttribute('data-help-key', 'articulos_tipo');
    select.setAttribute('aria-label', Dashboard.t('main.colArticuloTipo'));
    select.innerHTML = `
        <option value="" data-i18n="main.articleTypeSelect">${Dashboard.t('main.articleTypeSelect')}</option>
        <option value="articulo-terminado" data-i18n="main.articleTypeFinished">${Dashboard.t('main.articleTypeFinished')}</option>
        <option value="materia-prima" data-i18n="main.articleTypeRawMaterial">${Dashboard.t('main.articleTypeRawMaterial')}</option>
    `;
    select.value = record.articleType || '';
    select.disabled = isPending(record, 'articleType') || !Dashboard.canEditField(TABLE_KEY, 'colArticuloTipo', record.articleType || '');
    if (select.disabled) select.title = Dashboard.t(isPending(record, 'articleType') ? 'main.changePending' : 'main.fieldLocked');
    select.addEventListener('change', () => ensureCreatedThenPatch(record, { articleType: select.value }));
    td.appendChild(select);
    return td;
}

// «Ver presentaciones de distribución»: abre, en una ventana, la secuencia de presentaciones del código (material principal > empaques) como se ve en Presentaciones de Distribución, solo para verla.
let udmViewEl = null;
function buildUdmDistCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colArticuloUdmDist';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary';
    btn.dataset.helpKey = 'udmVerDist';
    btn.textContent = Dashboard.t('main.udmVerDist');
    btn.disabled = record.id == null;
    btn.addEventListener('click', () => openUdmDistView(record));
    td.appendChild(btn);
    return td;
}
async function openUdmDistView(record) {
    if (!udmViewEl) {
        udmViewEl = document.createElement('div');
        udmViewEl.className = 'modal-overlay';
        udmViewEl.hidden = true;
        udmViewEl.innerHTML = '<div class="modal-panel udm-view-win" role="dialog" aria-modal="true"><div id="udm-view-body" class="udm-chain"></div><div class="rel-foot"><a class="btn btn-secondary" id="udm-view-go" href="OpCentroDistUdmDistribucion.html" data-help-key="articulos_irPresentaciones" hidden></a><button type="button" class="btn btn-secondary" id="udm-view-close"></button></div></div>';
        document.body.appendChild(udmViewEl);
        udmViewEl.addEventListener('click', (event) => { if (event.target === udmViewEl || event.target.closest('#udm-view-close')) udmViewEl.hidden = true; });
        document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && udmViewEl && !udmViewEl.hidden) udmViewEl.hidden = true; });
    }
    const body = udmViewEl.querySelector('#udm-view-body');
    body.innerHTML = `<p class="rel-muted">${Dashboard.t('main.qrsCargando')}</p>`;
    udmViewEl.querySelector('#udm-view-close').textContent = Dashboard.t('main.qrsCerrar');
    const go = udmViewEl.querySelector('#udm-view-go');
    go.textContent = Dashboard.t('main.udmVerIr');
    go.hidden = !Dashboard.hasScreenGrant('information-technology', 'it-area-operations', 'cat-operaciones/cat-operaciones-centro-dist-udm-distribucion');
    udmViewEl.hidden = false;
    try {
        const res = await fetch(`/api/business/sku-distribution?skuItemId=${encodeURIComponent(record.id)}`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { rows } = await res.json();
        const safe = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        body.innerHTML = rows.length ? Dashboard.udmChainHtml(rows) : `<div class="udm-chain-title">${safe(Dashboard.t('main.udmChainTitle').replace('{sku}', `${record.uniqueDescription || record.knownDescription || record.customDescription || ''}`))}</div><p class="rel-muted">${safe(Dashboard.t('main.udmVerVacio'))}</p>`;
    } catch (err) {
        console.error('Alta Artículos: no se pudieron cargar las presentaciones de distribución', err);
        body.innerHTML = `<p class="rel-muted">${Dashboard.t('admin.saveError')}</p>`;
    }
}
// Tipo de almacenamiento: a qué UDM corresponden las medidas del código y su capacidad (lista fija; opcional).
const STORAGE_TYPE_KEYS = ['original', 'almacenamiento', 'compra', 'empaque', 'pallet'];
function buildStorageTypeCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colArticuloTipoAlmacenamiento';
    const select = document.createElement('select');
    select.className = 'editable-cell-select';
    select.setAttribute('data-help-key', 'colArticuloTipoAlmacenamiento');
    select.setAttribute('aria-label', Dashboard.t('main.colArticuloTipoAlmacenamiento'));
    select.innerHTML = `<option value="">${Dashboard.t('main.articleTypeSelect')}</option>${STORAGE_TYPE_KEYS.map((k) => `<option value="${k}">${Dashboard.t(`main.storageType_${k}`)}</option>`).join('')}`;
    select.value = record.storageType || '';
    select.disabled = isPending(record, 'storageType') || !Dashboard.canEditField(TABLE_KEY, 'colArticuloTipoAlmacenamiento', record.storageType || '');
    if (select.disabled) select.title = Dashboard.t(isPending(record, 'storageType') ? 'main.changePending' : 'main.fieldLocked');
    select.addEventListener('change', () => ensureCreatedThenPatch(record, { storageType: select.value }));
    td.appendChild(select);
    return td;
}

function buildActionsCell(record, tr) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const historyBtn = document.createElement('button');
    historyBtn.type = 'button';
    historyBtn.className = 'admin-icon-btn';
    historyBtn.setAttribute('data-help-key', 'changeHistory');
    historyBtn.setAttribute('aria-label', Dashboard.t('main.changeHistoryTitleRecord'));
    historyBtn.title = Dashboard.t('main.changeHistoryTitleRecord');
    historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    historyBtn.addEventListener('click', () => Dashboard.openChangeHistory(TABLE_KEY, record.id));
    td.appendChild(historyBtn);
    // Códigos: solo lectura, con Editar (lo manda a Edición Código). Edición Código: Terminar edición (lo regresa a Códigos). Los dos piden la hoja de Edición Código.
    if ((CODES_MODE || EDIT_MODE) && Dashboard.hasScreenGrant('information-technology', 'it-area-operations', 'cat-operaciones/cat-operaciones-centro-dist-edicion-codigo')) {
        const moveBtn = document.createElement('button');
        moveBtn.type = 'button';
        moveBtn.className = 'admin-icon-btn';
        // Edición con datos elegidos: termina sola al llenarlos (no hay «Terminar edición») y se puede cancelar; la edición de siempre conserva su botón.
        const byFields = EDIT_MODE && Array.isArray(record.editingFields);
        moveBtn.setAttribute('data-help-key', CODES_MODE ? 'skuEditar' : (byFields ? 'skuCancelarEdicion' : 'skuTerminarEdicion'));
        const label = Dashboard.t(CODES_MODE ? 'main.skuEditarBtn' : (byFields ? 'main.skuCancelarEdicionBtn' : 'main.skuTerminarEdicionBtn'));
        moveBtn.setAttribute('aria-label', label);
        moveBtn.title = label;
        moveBtn.innerHTML = `<i class="bx ${CODES_MODE ? 'bx-edit' : (byFields ? 'bx-x-circle' : 'bx-check-circle')}" aria-hidden="true"></i>`;
        moveBtn.addEventListener('click', () => (CODES_MODE ? openSkuEditDialog(record) : (byFields ? cancelSkuEdition(record) : moveSkuItem(record, 'finish-edit'))));
        td.appendChild(moveBtn);
    }
    // Los códigos NUNCA se eliminan: se desactivan (y se vuelven a activar). Pide la hoja «Autorización para Desactivar».
    if (!CODES_MODE && !(EDIT_MODE && Array.isArray(record.editingFields)) && Dashboard.hasColumnDeleteGrant(TABLE_KEY, 'colArticuloDeleteAuth')) {
        const inactive = record.status === 'inactive';
        const statusBtn = document.createElement('button');
        statusBtn.type = 'button';
        statusBtn.className = inactive ? 'admin-icon-btn' : 'admin-icon-btn admin-icon-btn-danger';
        statusBtn.setAttribute('data-help-key', inactive ? 'skuActivar' : 'skuDesactivar');
        const label = Dashboard.t(inactive ? 'main.skuActivarBtn' : 'main.skuDesactivarBtn');
        statusBtn.setAttribute('aria-label', label);
        statusBtn.title = label;
        statusBtn.innerHTML = `<i class="bx ${inactive ? 'bx-play-circle' : 'bx-power-off'}" aria-hidden="true"></i>`;
        statusBtn.addEventListener('click', () => changeSkuStatus(record, inactive ? 'active' : 'inactive'));
        td.appendChild(statusBtn);
    }
    return td;
}

// Desactivar (pide confirmar: deja de ofrecerse para relaciones y pedidos nuevos) o volver a activar un código.
async function changeSkuStatus(record, status) {
    if (status === 'inactive' && !(await Dashboard.confirm(fillText('main.skuDesactivarConfirm', { sku: record.sku }), { items: [Dashboard.t('main.skuDesactivarItem1'), Dashboard.t('main.skuDesactivarItem2')], accept: Dashboard.t('main.skuDesactivarAceptar') }))) return false;
    try {
        const res = await fetch(`/api/business/sku-items/${record.id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ status }) });
        if (!res.ok) {
            if (res.status === 403) { Dashboard.showToast(Dashboard.t('main.fieldLocked'), 'warning'); return false; }
            throw new Error('status failed');
        }
        const body = await res.json();
        if (body.movedToGestion) {
            // el estatus era lo último que faltaba de la edición: el código regresó solo a Gestión > Códigos
            removeSkuRecord(record.id);
            Dashboard.showToast(fillText('main.skuTerminoEdicion', { sku: record.sku }), 'success');
            return true;
        }
        applySavedSkuRecord(body.skuItem, record);
        Dashboard.showToast(fillText(status === 'inactive' ? 'main.skuDesactivado' : 'main.skuActivado', { sku: record.sku }), 'success');
        return true;
    } catch (err) {
        console.error('Alta Nuestros Artículos: failed to change the status', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        return false;
    }
}

// Catálogos > Códigos es de solo lectura: las celdas no se abren y los selectores y fotos no se pueden cambiar (las fotos sí se pueden ver). Para corregir se usa Editar.
function makeRowReadOnly(tr) {
    tr.querySelectorAll('td.editable-cell, td.editable-cell-locked').forEach((td) => {
        td.onclick = null;
        td.classList.remove('editable-cell');
        td.removeAttribute('title');
    });
    tr.querySelectorAll('select').forEach((select) => { select.disabled = true; select.title = Dashboard.t('main.skuSoloLectura'); });
    tr.querySelectorAll('input[type="file"]').forEach((input) => { input.disabled = true; });
    // el botón de la cámara (foto que falta) no sube archivos aquí
    tr.querySelectorAll('td button.admin-icon-btn i.bx-camera').forEach((icon) => { const btn = icon.closest('button'); btn.disabled = true; btn.title = Dashboard.t('main.skuSoloLectura'); });
}

function buildRow(record) {
    const cells = {};
    [
        ['colArticuloUpc', 'upc'],
        ['colArticuloCodigoCliente', 'clientCode'],
        ['colArticuloDescUnica', 'uniqueDescription'],
        ['colArticuloDescConocida', 'knownDescription'],
        ['colArticuloDescPersonalizada', 'customDescription'],
    ].forEach(([colId, key]) => {
        const td = document.createElement('td');
        td.dataset.col = colId;
        Dashboard.attachInlineEdit(td, {
            value: record[key] || '',
            inputType: 'text',
            tableKey: TABLE_KEY,
            colKey: colId,
            pending: isPending(record, key),
            onCommit: (val) => ensureCreatedThenPatch(record, { [key]: val.trim() }),
        });
        cells[colId] = td;
    });

    // medidas en centímetros y pesos en kilogramos: la unidad se ve siempre después del número
    [
        ['colArticuloAlto', 'height', 'cm'],
        ['colArticuloLargo', 'length', 'cm'],
        ['colArticuloAncho', 'width', 'cm'],
        ['colArticuloPesoArticulo', 'articleWeight', 'kg'],
        ['colArticuloPesoEmpaque', 'packageWeight', 'kg'],
    ].forEach(([colId, key, unit]) => {
        const td = document.createElement('td');
        td.dataset.col = colId;
        Dashboard.attachInlineEdit(td, {
            value: record[key] || '',
            inputType: 'number',
            unit,
            tableKey: TABLE_KEY,
            colKey: colId,
            pending: isPending(record, key),
            onCommit: (val) => ensureCreatedThenPatch(record, { [key]: parseFloat(val) || 0 }),
        });
        cells[colId] = td;
    });

    // Datos de estiba (enteros; 0 = sin capturar)
    [
        ['colArticuloCantidadCama', 'unitsPerLayer'],
        ['colArticuloCamasPallet', 'layersPerPallet'],
        ['colArticuloMaxEstiba', 'maxStack'],
    ].forEach(([colId, key]) => {
        const td = document.createElement('td');
        td.dataset.col = colId;
        Dashboard.attachInlineEdit(td, {
            value: record[key] || '',
            inputType: 'number',
            step: '1',
            tableKey: TABLE_KEY,
            colKey: colId,
            pending: isPending(record, key),
            onCommit: (val) => ensureCreatedThenPatch(record, { [key]: Math.max(0, Math.round(Number(val)) || 0) }),
        });
        cells[colId] = td;
    });

    const tr = document.createElement('tr');
    tr.dataset.recordId = record.id != null ? String(record.id) : '';
    if (record.status === 'inactive') tr.classList.add('sku-row-inactive');
    tr.append(
        ...buildSystemCells(record),
        textCellSystem('colArticuloRegistroUnico', record.registroUnico),
        textCell('colArticuloSku', record.sku),
        EDIT_MODE && record.statusPending ? buildStatusPendingCell(record) : statusCell(record),
        cells.colArticuloUpc,
        cells.colArticuloCodigoCliente,
        cells.colArticuloDescUnica,
        cells.colArticuloDescConocida,
        cells.colArticuloDescPersonalizada,
        buildCategorySelectCell(record, 'colArticuloUdm', 'mainUom', 'udm'),
        buildArticleTypeCell(record),
        ...(!CODES_MODE && !EDIT_MODE ? [buildUdmDistCell(record)] : []), // Alta: «Ver presentaciones de distribución» (la secuencia de presentaciones del código)
        cells.colArticuloAlto,
        cells.colArticuloLargo,
        cells.colArticuloAncho,
        cells.colArticuloPesoArticulo,
        cells.colArticuloPesoEmpaque,
        // «Almacenamiento Artículo» (tipo de almacenamiento, cantidad por cama, camas por pallet, máxima estiba) ya no se captura en Alta: pasa a Presentaciones de Distribución (en Alta solo se configura la UDM original del
        // producto). Mientras tanto Catálogos > Códigos y Edición Código lo siguen mostrando para no perder lo ya capturado.
        ...(CODES_MODE || EDIT_MODE ? [buildStorageTypeCell(record), cells.colArticuloCantidadCama, cells.colArticuloCamasPallet, cells.colArticuloMaxEstiba] : []),
        buildEvidenceCell(record, 'evidenceFront', 'colArticuloEvidenceFront'),
        buildEvidenceCell(record, 'evidenceBack', 'colArticuloEvidenceBack'),
        buildEvidenceCell(record, 'evidenceLeft', 'colArticuloEvidenceLeft'),
        buildEvidenceCell(record, 'evidenceRight', 'colArticuloEvidenceRight'),
        buildEvidenceCell(record, 'evidenceTop', 'colArticuloEvidenceTop'),
        buildEvidenceCell(record, 'evidenceBottom', 'colArticuloEvidenceBottom'),
        ...CATEGORY_SELECT_FIELDS.flatMap(([colId, apiKey, categoryType]) => [
            buildCategorySelectCell(record, colId, apiKey, categoryType),
            // la Clasificación va justo después de la Categoría Inventario
            ...(apiKey === 'categoryInventario' ? [buildClassificationCell(record)] : []),
        ]),
        buildQrCell(record),
        buildActionsCell(record, tr),
    );
    if (CODES_MODE) makeRowReadOnly(tr);
    if (EDIT_MODE && Array.isArray(record.editingFields)) applySkuEditMarks(tr, record);
    tr.classList.toggle('data-table-row-editable', !!tr.querySelector('td.editable-cell'));
    if (skuSelectMode) decorateRowSelection(tr);
    return tr;
}

function getTbody() {
    return document.querySelector('[data-table-id="nuestros-articulos"] table.data-table').tBodies[0];
}

function ensureEmptyState() {
    const tbody = getTbody();
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = 47;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}

// Con miles de códigos esta pantalla tardaba minutos en abrirse: cada fila trae más de cien piezas (listas, fotos, botones) y dibujarlas todas, y recalcular la tabla en cada tanda, congelaba la página. Ahora solo se dibujan
// las primeras filas al entrar; el resto sale al bajar (o con «Mostrar más» / «Mostrar todos»). Todo lo que llegó del servidor se guarda en skuRecords: la búsqueda de texto trabaja sobre esos datos (no sobre las filas
// dibujadas), y lo que lee todas las filas del DOM (ordenar o filtrar por columna) pide primero dibujar el resto (Dashboard.registerPartialTable). Al guardar una celda solo se cambia esa fila, ya no se vuelve a leer y
// dibujar toda la tabla.
const SKU_FIRST_ROWS = 100; // las que se dibujan al entrar
const SKU_NEXT_ROWS = 200; // las que se agregan al bajar o con «Mostrar más»
let skuRecords = []; // todo lo que mandó el servidor
let skuView = []; // lo que cumple la búsqueda de texto (todo, si no hay búsqueda)
let skuDrawn = 0; // cuántos de skuView ya están dibujados
let skuDrawing = null; // la tanda que se está dibujando (promesa)
let skuLoadToken = 0; // una recarga o una búsqueda nueva cancela la tanda anterior
let skuFetchToken = 0;

const skuSearchText = () => (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
function skuMatchesText(record, text) {
    const haystack = [record.sku, record.clientCode, record.upc, record.uniqueDescription, record.knownDescription].map((v) => String(v || '')).join(' ').toLowerCase();
    return SearchSyntax.matches('contains', text, haystack);
}
function computeSkuView() {
    const text = skuSearchText();
    skuView = text ? skuRecords.filter((r) => skuMatchesText(r, text)) : skuRecords.slice();
}
// ¿Este código es de esta pantalla? (Alta: los que aún les falta algún dato; Códigos: los completos; Edición Código: los que se mandaron a corregir)
function skuInScope(record) {
    if (EDIT_MODE) return !!record.editing;
    return !record.editing && !!record.complete === CODES_MODE;
}

function drawSkuRows(count) {
    if (skuDrawing) return skuDrawing;
    if (skuDrawn >= skuView.length) return Promise.resolve(true);
    const token = skuLoadToken;
    const from = skuDrawn;
    const slice = skuView.slice(from, from + count);
    const run = (async () => {
        const finished = await Dashboard.renderTableRowsInChunks({ tableKey: TABLE_KEY, tbody: getTbody(), records: slice, buildRow, isStale: () => token !== skuLoadToken });
        if (token === skuLoadToken) {
            if (finished) skuDrawn = from + slice.length;
            skuDrawing = null;
            updateSkuMoreBar();
        }
        return finished;
    })();
    skuDrawing = run;
    return run;
}
// Dibuja todo lo que falta (para ordenar o filtrar por columna, o con «Mostrar todos»).
async function drawAllSkuRows() {
    while (skuDrawn < skuView.length) {
        const ok = await drawSkuRows(skuView.length - skuDrawn);
        if (!ok) return false;
    }
    return true;
}
function resetSkuRows() {
    skuLoadToken += 1;
    skuDrawing = null;
    skuDrawn = 0;
    getTbody().innerHTML = '';
    if (!skuView.length) { ensureEmptyState(); updateSkuMoreBar(); return Promise.resolve(true); }
    return drawSkuRows(SKU_FIRST_ROWS);
}
function skuToolbar() { return document.querySelector('[data-table-id="nuestros-articulos"]')?.previousElementSibling || null; }
// «Mostrando X de Y» con los botones para dibujar más; solo sale cuando falta algo por dibujar.
function updateSkuMoreBar() {
    const toolbar = skuToolbar();
    if (!toolbar) return;
    let bar = toolbar.querySelector('.sku-more-bar');
    if (skuDrawn >= skuView.length) { if (bar) bar.remove(); return; }
    if (!bar) {
        bar = document.createElement('span');
        bar.className = 'sku-more-bar tpl-muted';
        bar.innerHTML = '<span class="sku-more-text" aria-live="polite"></span><button type="button" class="btn btn-secondary sku-more-btn" data-sku-more data-help-key="articulos_mostrarMas"></button><button type="button" class="btn btn-secondary sku-more-btn" data-sku-all data-help-key="articulos_mostrarTodos"></button>';
        bar.querySelector('[data-sku-more]').addEventListener('click', () => drawSkuRows(SKU_NEXT_ROWS));
        bar.querySelector('[data-sku-all]').addEventListener('click', () => drawAllSkuRows());
        toolbar.prepend(bar);
    }
    bar.querySelector('.sku-more-text').textContent = Dashboard.t('main.skuMostrando').replace('{shown}', String(skuDrawn)).replace('{total}', String(skuView.length));
    bar.querySelector('[data-sku-more]').textContent = Dashboard.t('main.skuMostrarMas');
    bar.querySelector('[data-sku-all]').textContent = Dashboard.t('main.skuMostrarTodos');
}
// Al bajar casi hasta el final de lo dibujado, se dibujan más filas.
function watchSkuScroll() {
    const wrapper = document.querySelector('[data-table-id="nuestros-articulos"]');
    if (!wrapper || wrapper.dataset.skuScrollBound) return;
    wrapper.dataset.skuScrollBound = '1';
    wrapper.addEventListener('scroll', () => {
        if (skuDrawing || skuDrawn >= skuView.length) return;
        if (wrapper.scrollTop + wrapper.clientHeight >= wrapper.scrollHeight - 800) drawSkuRows(SKU_NEXT_ROWS);
    }, { passive: true });
}

async function refreshTable() {
    const tbody = getTbody();
    if (tbody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const token = ++skuFetchToken;
    try {
        const res = await fetch(`/api/business/sku-items?scope=${SKU_SCOPE}`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { skuItems } = await res.json();
        if (token !== skuFetchToken) return; // llegó otra recarga después de esta
        skuRecords = skuItems;
        computeSkuView();
        watchSkuScroll();
        const finished = await resetSkuRows();
        if (finished && token === skuFetchToken && window.Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
    } catch (err) {
        console.error('Alta Nuestros Artículos: failed to load records', err);
    }
}

// La búsqueda de texto trabaja sobre todos los códigos que llegaron (no solo sobre las filas dibujadas) y dibuja las primeras de lo que coincide.
function applySkuItemFilters() {
    computeSkuView();
    resetSkuRows().then((finished) => { if (finished && window.Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY); });
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', applySkuItemFilters);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', applySkuItemFilters);
if (window.Dashboard && Dashboard.registerPartialTable) Dashboard.registerPartialTable(TABLE_KEY, { isComplete: () => skuDrawn >= skuView.length, loadAll: drawAllSkuRows });

// ---- Seleccionar y desactivar varios (Alta y Edición Código; Códigos es de solo lectura) ------------------------------------------------------------------------
// «Seleccionar» marca TODO lo que quede filtrado (la búsqueda de texto y los filtros de columna), también lo que todavía no está dibujado; cada vez que cambian los filtros se puede volver a marcar lo filtrado. Solo cuenta lo marcado
// que sigue a la vista: lo que un filtro esconde nunca se cambia por accidente. «Desactivar» pide confirmar y manda los códigos por tandas; los códigos NUNCA se eliminan (son la rama de conexión de todo): se desactivan y se
// pueden volver a activar uno por uno. Pide la misma hoja del árbol que el botón de cada renglón (Autorización para Desactivar).
let skuSelectMode = false;
const skuSelected = new Set(); // ids marcados
let skuSelectObserver = null;
let skuDeleting = false;
const SKU_BULK_CHUNK = 200;
const canBulkStatus = () => !CODES_MODE && Dashboard.hasColumnDeleteGrant(TABLE_KEY, 'colArticuloDeleteAuth');
const fillText = (key, params) => Object.entries(params || {}).reduce((text, [name, value]) => text.split(`{${name}}`).join(String(value)), Dashboard.t(key));
// Lo filtrado: lo que cumple la búsqueda de texto (skuView) y no lo esconde un filtro de columna (esos filtros obligan a tener todas las filas dibujadas, así que se leen del DOM).
function filteredSkuIds() {
    const hidden = new Set(Array.from(getTbody().querySelectorAll('tr.data-table-row-col-filtered')).map((tr) => Number(tr.dataset.recordId)));
    return skuView.filter((r) => !hidden.has(r.id)).map((r) => r.id);
}
const selectedFilteredIds = () => filteredSkuIds().filter((id) => skuSelected.has(id));
function decorateRowSelection(tr) {
    const td = tr.querySelector('td.admin-table-actions');
    if (!td) return;
    const id = Number(tr.dataset.recordId);
    let box = td.querySelector('input.sku-row-check');
    if (!skuSelectMode) { if (box) box.remove(); tr.classList.remove('sku-row-selected'); return; }
    if (!box) {
        box = document.createElement('input');
        box.type = 'checkbox';
        box.className = 'sku-row-check';
        box.setAttribute('data-help-key', 'articulos_casillaCodigo');
        box.setAttribute('aria-label', Dashboard.t('main.skuSelRow'));
        box.addEventListener('change', () => {
            if (box.checked) skuSelected.add(id); else skuSelected.delete(id);
            tr.classList.toggle('sku-row-selected', box.checked);
            updateSelectBar();
        });
        td.prepend(box);
    }
    box.checked = skuSelected.has(id);
    tr.classList.toggle('sku-row-selected', box.checked);
}
function decorateAllRowSelection() {
    getTbody().querySelectorAll('tr[data-record-id]').forEach(decorateRowSelection);
}
function selectBar() { return skuToolbar()?.querySelector('.sku-select-bar') || null; }
function updateSelectBar() {
    updateHeaderTools();
    const bar = selectBar();
    if (!bar) return;
    const filtered = filteredSkuIds();
    const selected = filtered.filter((id) => skuSelected.has(id)).length;
    bar.querySelector('.sku-select-text').textContent = fillText('main.skuSelTexto', { n: selected, m: filtered.length });
    bar.querySelector('[data-sku-select-filtered]').textContent = fillText('main.skuSelFiltrado', { m: filtered.length });
    const del = bar.querySelector('[data-sku-deactivate]');
    del.textContent = fillText('main.skuDesactivarSel', { n: selected });
    del.disabled = !selected || skuDeleting;
    bar.querySelector('[data-sku-select-none]').disabled = !selected || skuDeleting;
}
function selectFiltered() {
    filteredSkuIds().forEach((id) => skuSelected.add(id));
    decorateAllRowSelection();
    updateSelectBar();
}
function enterSelectMode() {
    if (skuSelectMode) return;
    skuSelectMode = true;
    const toolbar = skuToolbar();
    const bar = document.createElement('span');
    bar.className = 'sku-select-bar tpl-muted';
    bar.innerHTML = `<span class="sku-select-text" aria-live="polite"></span>
        <button type="button" class="btn btn-secondary sku-more-btn" data-sku-select-filtered data-help-key="skuSeleccionar"></button>
        <button type="button" class="btn btn-secondary sku-more-btn" data-sku-select-none data-help-key="articulos_quitarSeleccion">${Dashboard.t('main.skuSelQuitar')}</button>
        <button type="button" class="btn btn-danger sku-more-btn sku-delete-btn" data-sku-deactivate data-help-key="skuDesactivarVarios"></button>
        <button type="button" class="btn btn-secondary sku-more-btn" data-sku-select-exit data-help-key="articulos_cerrarSeleccion">${Dashboard.t('main.skuSelCerrar')}</button>`;
    bar.querySelector('[data-sku-select-filtered]').addEventListener('click', selectFiltered);
    bar.querySelector('[data-sku-select-none]').addEventListener('click', () => { skuSelected.clear(); decorateAllRowSelection(); updateSelectBar(); });
    bar.querySelector('[data-sku-deactivate]').addEventListener('click', bulkDeactivateSelected);
    bar.querySelector('[data-sku-select-exit]').addEventListener('click', exitSelectMode);
    const anchor = toolbar.querySelector('.data-table-template-btn') || toolbar.querySelector('.data-table-new-record-btn');
    if (anchor) anchor.after(bar); else toolbar.prepend(bar);
    // los filtros de columna esconden o muestran filas sin avisar: la barra se actualiza sola
    let timer = null;
    skuSelectObserver = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(updateSelectBar, 150); });
    skuSelectObserver.observe(getTbody(), { attributes: true, subtree: true, attributeFilter: ['class'], childList: true });
    selectFiltered();
}
function exitSelectMode() {
    if (!skuSelectMode || skuDeleting) return;
    skuSelectMode = false;
    skuSelected.clear();
    if (skuSelectObserver) { skuSelectObserver.disconnect(); skuSelectObserver = null; }
    selectBar()?.remove();
    decorateAllRowSelection();
    updateHeaderTools();
}
// Los íconos «Seleccionar» y «Eliminar seleccionados» van en el encabezado «Acciones», después de la palabra y dentro del mismo encabezado (solo con la hoja de eliminar). La palabra se queda en su propio span para que el
// cambio de idioma (data-i18n) no borre los íconos.
const SKU_ACTIONS_MIN_WIDTH = 170; // px: «ACCIONES» + los dos íconos del encabezado
function mountHeaderTools() {
    if (!canBulkStatus()) return;
    const th = document.querySelector('[data-table-id="nuestros-articulos"] th[data-col="actions"]');
    if (!th || th.querySelector('.sku-th-tools')) return;
    const label = document.createElement('span');
    label.className = 'sku-th-label';
    const key = th.getAttribute('data-i18n');
    if (key) { label.setAttribute('data-i18n', key); th.removeAttribute('data-i18n'); }
    label.textContent = th.textContent;
    th.textContent = '';
    const tools = document.createElement('span');
    tools.className = 'sku-th-tools';
    const mk = (cls, icon, helpKey, label2, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `admin-icon-btn sku-th-btn ${cls}`;
        b.setAttribute('data-help-key', helpKey);
        b.title = label2;
        b.setAttribute('aria-label', label2);
        b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
        // el encabezado puede ordenar o abrir filtros: el toque es de este ícono y nada más
        b.addEventListener('click', (event) => { event.stopPropagation(); onClick(); });
        return b;
    };
    tools.append(
        mk('sku-th-select', 'bx-checkbox', 'skuSeleccionar', Dashboard.t('main.skuSeleccionar'), toggleSelectAll),
        mk('admin-icon-btn-danger sku-th-delete', 'bx-power-off', 'skuDesactivarVarios', Dashboard.t('main.skuDesactivarIcono'), bulkDeactivateSelected),
    );
    th.classList.add('sku-th-actions');
    th.append(label, tools);
    // la columna necesita ancho para la palabra y los dos íconos (el de antes solo alcanzaba para la palabra y los botones de cada renglón)
    if (Dashboard.ensureColumnMinWidth) Dashboard.ensureColumnMinWidth(TABLE_KEY, 'actions', SKU_ACTIONS_MIN_WIDTH);
    updateHeaderTools();
}
// El ícono de seleccionar es como la casilla de un encabezado, se prende y se apaga: vacío si no hay nada marcado, con una raya en medio si se marcó una parte de lo filtrado y relleno de color si se marcó todo lo filtrado.
// Tocarlo marca todo lo filtrado (si estaba vacío o a medias) o, si ya estaba todo marcado, lo apaga y quita la selección.
function toggleSelectAll() {
    if (!skuSelectMode) { enterSelectMode(); return; } // entra y marca todo lo filtrado
    const filtered = filteredSkuIds();
    const selected = filtered.filter((id) => skuSelected.has(id)).length;
    if (filtered.length && selected === filtered.length) exitSelectMode(); else selectFiltered();
}
// El ícono de desactivar se apaga mientras no haya nada marcado (o se esté desactivando); el de seleccionar muestra si hay todo, una parte o nada de lo filtrado marcado.
function updateHeaderTools() {
    const th = document.querySelector('[data-table-id="nuestros-articulos"] th[data-col="actions"] .sku-th-tools');
    if (!th) return;
    const filteredCount = skuSelectMode ? filteredSkuIds().length : 0;
    const selected = skuSelectMode ? selectedFilteredIds().length : 0;
    const state = selected && selected === filteredCount ? 'all' : (selected ? 'some' : 'none');
    const del = th.querySelector('.sku-th-delete');
    del.disabled = !selected || skuDeleting;
    const text = selected ? fillText('main.skuDesactivarSel', { n: selected }) : Dashboard.t('main.skuDesactivarIcono');
    del.title = text;
    del.setAttribute('aria-label', text);
    const sel = th.querySelector('.sku-th-select');
    sel.classList.toggle('sku-th-all', state === 'all');
    sel.classList.toggle('sku-th-some', state === 'some');
    sel.querySelector('i').className = `bx ${state === 'all' ? 'bxs-checkbox-checked' : (state === 'some' ? 'bx-checkbox-minus' : 'bx-checkbox')}`;
    sel.setAttribute('role', 'checkbox');
    sel.setAttribute('aria-checked', state === 'all' ? 'true' : (state === 'some' ? 'mixed' : 'false'));
    const selText = Dashboard.t(state === 'all' ? 'main.skuSelQuitarTodo' : 'main.skuSeleccionar');
    sel.title = selText;
}
async function bulkDeactivateSelected() {
    if (skuDeleting) return;
    const byId = new Map(skuRecords.map((r) => [r.id, r]));
    const ids = selectedFilteredIds().filter((id) => byId.get(id) && byId.get(id).status !== 'inactive'); // los que ya están inactivos no cuentan
    if (!ids.length) return;
    const n = ids.length;
    const ok = await Dashboard.confirm(fillText('main.skuDesactivarSelConfirm', { n }), { items: [Dashboard.t('main.skuDesactivarSelItem1'), Dashboard.t('main.skuDesactivarSelItem2')], accept: fillText('main.skuDesactivarSelAceptar', { n }) });
    if (!ok) return;
    skuDeleting = true; // «ocupado»: se está mandando el lote
    updateSelectBar();
    let done = 0;
    const changed = new Set();
    let failed = false;
    try {
        for (let from = 0; from < ids.length; from += SKU_BULK_CHUNK) {
            const chunk = ids.slice(from, from + SKU_BULK_CHUNK);
            const res = await fetch('/api/business/sku-items/bulk-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ ids: chunk, status: 'inactive' }) });
            if (!res.ok) {
                if (res.status === 403) Dashboard.showToast(Dashboard.t('main.fieldLocked'), 'warning');
                else Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
                failed = true;
                break;
            }
            const body = await res.json();
            (body.changed || []).forEach((id) => changed.add(id));
            markSkuInactive(new Set(body.changed || []));
            done += chunk.length;
            const text = selectBar()?.querySelector('.sku-select-text');
            if (text) text.textContent = fillText('main.skuDesactivando', { done, total: n });
            await new Promise((resolve) => setTimeout(resolve, 0)); // deja respirar a la pantalla entre tandas
        }
    } catch (err) {
        console.error('Alta Nuestros Artículos: bulk status failed', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        failed = true;
    }
    skuDeleting = false;
    if (changed.size) Dashboard.showToast(fillText('main.skuDesactivadosHecho', { n: changed.size }), failed ? 'warning' : 'success');
    skuSelected.clear();
    decorateAllRowSelection();
    updateSelectBar();
}

// Varios códigos quedaron inactivos: se actualizan en la lista y se vuelven a dibujar solo sus renglones ya dibujados.
function markSkuInactive(idSet) {
    if (!idSet.size) return;
    [skuRecords, skuView].forEach((list) => list.forEach((r) => { if (idSet.has(r.id)) r.status = 'inactive'; }));
    const byId = new Map(skuRecords.map((r) => [r.id, r]));
    getTbody().querySelectorAll('tr[data-record-id]').forEach((tr) => {
        const id = Number(tr.dataset.recordId);
        const rec = idSet.has(id) ? byId.get(id) : null;
        if (rec) tr.replaceWith(buildRow(rec));
    });
}

// Un código dejó de ser de esta pantalla (quedó completo o se mandó a Edición): sale de la lista y de la tabla sin volver a leerla.
function removeSkuRecord(id) {
    skuRecords = skuRecords.filter((r) => r.id !== id);
    const before = skuView.length;
    skuView = skuView.filter((r) => r.id !== id);
    const tr = getTbody().querySelector(`tr[data-record-id="${id}"]`);
    if (tr) { tr.remove(); skuDrawn = Math.max(0, skuDrawn - 1); }
    else if (skuView.length < before) skuDrawn = Math.min(skuDrawn, skuView.length);
    if (!getTbody().querySelector('tr')) {
        if (skuDrawn < skuView.length) drawSkuRows(SKU_FIRST_ROWS); else ensureEmptyState();
    }
    updateSkuMoreBar();
}
// Lo que respondió el servidor al guardar una celda: solo esa fila se vuelve a dibujar (si sigue siendo de esta pantalla).
function applySavedSkuRecord(updated, previous) {
    if (!skuInScope(updated)) { removeSkuRecord(updated.id); return; }
    const merged = { ...updated, pendingFields: (previous && previous.pendingFields) || [] };
    const at = skuRecords.findIndex((r) => r.id === merged.id);
    if (at >= 0) skuRecords[at] = merged;
    const viewAt = skuView.findIndex((r) => r.id === merged.id);
    if (viewAt >= 0) skuView[viewAt] = merged;
    const tr = getTbody().querySelector(`tr[data-record-id="${merged.id}"]`);
    if (tr) tr.replaceWith(buildRow(merged));
}

function renderNewRecordButton() {
    const wrapper = document.querySelector('[data-table-id="nuestros-articulos"]');
    const toolbar = wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (toolbar.querySelector('.data-table-new-record-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn';
    btn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span data-i18n="main.newSkuItem">${Dashboard.t('main.newSkuItem')}</span>`;
    btn.addEventListener('click', openCreateModal);
    toolbar.prepend(btn);
    // "Cargar por plantilla" va junto a este botón (si tiene su hoja en el árbol); al terminar la tabla se vuelve a leer.
    if (window.SkuTemplateUi) window.SkuTemplateUi.mount(toolbar, btn, refreshTable);
    if (Dashboard.ensureColumnMinWidth) Dashboard.ensureColumnMinWidth(TABLE_KEY, 'colArticuloSku', 150); // el SKU de 12 caracteres cabe completo
    mountHeaderTools(); // los íconos «Seleccionar» y «Eliminar» del encabezado «Acciones»
}

// --- "+ Nuevo Artículo" modal ------------------------------------------------
// Unlike Nuestras Unidades/Carga Combustible's click-per-cell pattern, this
// screen captures all 17 fields in one form on creation (confirmed with the
// client, given how many more fields this screen has). The record is only
// ever created on the server once "Guardar" succeeds -- closing/cancelling
// the form beforehand makes zero API calls, so it never leaves an orphan
// artículo behind. Field-level permission still applies: a field the current
// user can't edit renders disabled here too, same as the table's own cells.
const TEXT_FIELDS = [
    ['colArticuloUpc', 'upc', 'main.colArticuloUpc'],
    ['colArticuloCodigoCliente', 'clientCode', 'main.colArticuloCodigoCliente'],
    ['colArticuloDescUnica', 'uniqueDescription', 'main.colArticuloDescUnica'],
    ['colArticuloDescConocida', 'knownDescription', 'main.colArticuloDescConocida'],
    ['colArticuloDescPersonalizada', 'customDescription', 'main.colArticuloDescPersonalizada'],
];
const NUMBER_FIELDS = [
    ['colArticuloAlto', 'height', 'main.colArticuloAlto'],
    ['colArticuloLargo', 'length', 'main.colArticuloLargo'],
    ['colArticuloAncho', 'width', 'main.colArticuloAncho'],
    ['colArticuloPesoArticulo', 'articleWeight', 'main.colArticuloPesoArticulo'],
    ['colArticuloPesoEmpaque', 'packageWeight', 'main.colArticuloPesoEmpaque'],
];
const EVIDENCE_FIELDS = [
    ['colArticuloEvidenceFront', 'evidenceFront', 'main.colArticuloEvidenceFront'],
    ['colArticuloEvidenceBack', 'evidenceBack', 'main.colArticuloEvidenceBack'],
    ['colArticuloEvidenceLeft', 'evidenceLeft', 'main.colArticuloEvidenceLeft'],
    ['colArticuloEvidenceRight', 'evidenceRight', 'main.colArticuloEvidenceRight'],
    ['colArticuloEvidenceTop', 'evidenceTop', 'main.colArticuloEvidenceTop'],
    ['colArticuloEvidenceBottom', 'evidenceBottom', 'main.colArticuloEvidenceBottom'],
];

const createModal = document.getElementById('new-sku-modal');
const createForm = document.getElementById('new-sku-form');
const createFormError = document.getElementById('new-sku-form-error');
const createEvidenceGrid = document.getElementById('new-sku-evidence-grid');
const createCategoryGrid = document.getElementById('new-sku-category-grid');
const createEvidenceFiles = new Map(); // fieldKey -> File, cleared on every open/close

// Selects are rebuilt (not just reset) on every open so a category someone
// just added in another tab shows up without a full page reload.
function buildCategoryPickerFields() {
    createCategoryGrid.innerHTML = '';
    CATEGORY_SELECT_FIELDS.forEach(([colId, apiKey, categoryType]) => {
        const field = document.createElement('div');
        field.className = 'admin-field';
        const label = document.createElement('label');
        label.setAttribute('for', `new-sku-${apiKey}`);
        label.textContent = Dashboard.t(`main.${colId}`);
        const select = document.createElement('select');
        select.id = `new-sku-${apiKey}`;
        select.name = apiKey;
        select.setAttribute('data-help-key', 'articulos_categoria');
        select.disabled = !Dashboard.canEditField(TABLE_KEY, colId, '');
        const blankOption = document.createElement('option');
        blankOption.value = '';
        blankOption.textContent = Dashboard.t('main.articleTypeSelect');
        select.appendChild(blankOption);
        (categoryOptions[categoryType] || []).forEach((name) => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            select.appendChild(opt);
        });
        field.append(label, select);
        createCategoryGrid.appendChild(field);
        if (apiKey === 'categoryInventario') createCategoryGrid.appendChild(buildClassificationPickerField(select));
    });
}

// Clasificación en el formulario: se llena según la Categoría Inventario que se elija arriba y se vuelve a llenar cada vez que esa categoría cambia.
function buildClassificationPickerField(categorySelect) {
    const field = document.createElement('div');
    field.className = 'admin-field';
    const label = document.createElement('label');
    label.setAttribute('for', 'new-sku-classificationId');
    label.textContent = Dashboard.t('main.colArticuloClasificacion');
    const select = document.createElement('select');
    select.id = 'new-sku-classificationId';
    select.name = 'classificationId';
    select.setAttribute('data-help-key', 'colArticuloClasificacion');
    const fill = () => {
        const choices = classificationChoices(categorySelect.value, null, '');
        select.innerHTML = '';
        const blank = document.createElement('option');
        blank.value = '';
        blank.textContent = !categorySelect.value ? Dashboard.t('main.clasifElegirCategoria') : (choices.length ? Dashboard.t('main.articleTypeSelect') : Dashboard.t('main.clasifSinOpciones'));
        select.appendChild(blank);
        choices.forEach((c) => {
            const opt = document.createElement('option');
            opt.value = String(c.id);
            opt.textContent = c.name;
            select.appendChild(opt);
        });
        select.disabled = !categorySelect.value || !Dashboard.canEditField(TABLE_KEY, 'colArticuloClasificacion', '');
    };
    categorySelect.addEventListener('change', fill);
    fill();
    field.append(label, select);
    return field;
}

function buildEvidencePickerFields() {
    createEvidenceGrid.innerHTML = '';
    EVIDENCE_FIELDS.forEach(([colId, key, labelKey]) => {
        const field = document.createElement('div');
        field.className = 'admin-field';
        const editable = Dashboard.canEditField(TABLE_KEY, colId, '');
        field.innerHTML = `
            <label>${Dashboard.t(labelKey)}</label>
            <button type="button" class="btn btn-secondary new-sku-evidence-btn" data-key="${key}" ${editable ? '' : 'disabled'}>
                <i class="bx bx-camera" aria-hidden="true"></i> <span>${Dashboard.t('home.cargaTakePhoto')}</span>
            </button>
            <input type="file" accept="image/*" data-key="${key}" hidden>
        `;
        const btn = field.querySelector('.new-sku-evidence-btn');
        const input = field.querySelector('input[type="file"]');
        btn.setAttribute('data-help-key', 'articulos_foto');
        btn.title = Dashboard.t(labelKey); // el nombre de la cara (Foto frente, Foto atrás…): el texto del botón es el mismo en las seis
        btn.addEventListener('click', () => input.click());
        input.addEventListener('change', () => {
            const file = input.files?.[0];
            if (!file) return;
            createEvidenceFiles.set(key, file);
            btn.innerHTML = `<i class="bx bx-check-circle" aria-hidden="true"></i> <span>${Dashboard.t('home.cargaChangePhoto')}</span>`;
        });
        createEvidenceGrid.appendChild(field);
    });
}

function applyCreateFormFieldPermissions() {
    TEXT_FIELDS.forEach(([colId, key]) => {
        const input = createForm.elements.namedItem(key);
        if (input) input.disabled = !Dashboard.canEditField(TABLE_KEY, colId, '');
    });
    NUMBER_FIELDS.forEach(([colId, key]) => {
        const input = createForm.elements.namedItem(key);
        if (input) input.disabled = !Dashboard.canEditField(TABLE_KEY, colId, '');
    });
    const typeInput = createForm.elements.namedItem('articleType');
    if (typeInput) typeInput.disabled = !Dashboard.canEditField(TABLE_KEY, 'colArticuloTipo', '');
}

// UDM Principal -- same catalog-driven select as the 7 Categorías (sourced
// from categoryOptions.udm), but kept out of CATEGORY_SELECT_FIELDS since it
// lives in the Datos Generales section, not the Categorías Artículo one.
function populateMainUomSelect() {
    const select = createForm.elements.namedItem('mainUom');
    if (!select) return;
    select.innerHTML = '';
    select.disabled = !Dashboard.canEditField(TABLE_KEY, 'colArticuloUdm', '');
    const blankOption = document.createElement('option');
    blankOption.value = '';
    blankOption.textContent = Dashboard.t('main.articleTypeSelect');
    select.appendChild(blankOption);
    (categoryOptions.udm || []).forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        select.appendChild(opt);
    });
}

async function openCreateModal() {
    createForm.reset();
    createFormError.hidden = true;
    createEvidenceFiles.clear();
    await loadCategoryOptions();
    applyCreateFormFieldPermissions();
    populateMainUomSelect();
    buildEvidencePickerFields();
    buildCategoryPickerFields();
    createModal.hidden = false;
}

function closeCreateModal() {
    createModal.hidden = true;
}

document.getElementById('new-sku-cancel')?.addEventListener('click', closeCreateModal);
createModal?.addEventListener('click', (event) => { if (event.target === createModal) closeCreateModal(); });

createForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    createFormError.hidden = true;
    const saveBtn = document.getElementById('new-sku-save');
    saveBtn.disabled = true;
    try {
        // La Descripción Única nunca se repite: se revisa ANTES de crear el registro para no dejar uno vacío
        const descInput = createForm.elements.namedItem('uniqueDescription');
        if (descInput && !descInput.disabled && descInput.value.trim()) {
            const check = await fetch(`/api/business/sku-items/description-taken?text=${encodeURIComponent(descInput.value.trim())}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            if (check && check.sku) throw new Error(Dashboard.t('main.skuDescRepetida').replace('{sku}', check.sku));
        }
        const res = await fetch('/api/business/sku-items', { method: 'POST', credentials: 'include' });
        if (!res.ok) {
            const body = await res.json().catch(() => null);
            throw new Error(body?.message || 'create failed');
        }
        const { skuItem } = await res.json();

        const patch = {};
        TEXT_FIELDS.forEach(([, key]) => {
            const input = createForm.elements.namedItem(key);
            if (input && !input.disabled) patch[key] = input.value.trim();
        });
        NUMBER_FIELDS.forEach(([, key]) => {
            const input = createForm.elements.namedItem(key);
            if (input && !input.disabled) patch[key] = input.value === '' ? 0 : parseFloat(input.value) || 0;
        });
        const typeInput = createForm.elements.namedItem('articleType');
        if (typeInput && !typeInput.disabled) patch.articleType = typeInput.value;
        const udmInput = createForm.elements.namedItem('mainUom');
        if (udmInput && !udmInput.disabled) patch.mainUom = udmInput.value;
        CATEGORY_SELECT_FIELDS.forEach(([, apiKey]) => {
            const input = createForm.elements.namedItem(apiKey);
            if (input && !input.disabled) patch[apiKey] = input.value;
        });
        const classificationInput = createForm.elements.namedItem('classificationId');
        if (classificationInput && !classificationInput.disabled && classificationInput.value) patch.classificationId = Number(classificationInput.value);
        // La respuesta de cada guardado dice si el código ya quedó completo (entonces ya no se ve aquí: pasa a Catálogos > Códigos).
        let lastSaved = null;
        const patchNew = async (body) => {
            const patched = await fetch(`/api/business/sku-items/${skuItem.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(body),
            });
            if (patched.ok) lastSaved = (await patched.json().catch(() => null))?.skuItem || lastSaved;
            return patched.ok;
        };
        await patchNew(patch);

        const failedPhotos = []; // las fotos que no se pudieron subir (el artículo ya quedó guardado): se avisan al final, no se quedan calladas
        let uploadedPhotos = 0;
        for (const [labelKey, key] of EVIDENCE_FIELDS) {
            const file = createEvidenceFiles.get(key);
            if (!file) continue;
            try {
                const evidenceKey = await Dashboard.uploadEvidenceFile(file, { tableKey: TABLE_KEY, recordId: skuItem.id, fieldKey: key });
                if (!(await patchNew({ [key]: evidenceKey }))) throw new Error('PATCH failed');
                uploadedPhotos += 1;
            } catch (err) {
                console.error(`Alta Nuestros Artículos: evidence upload failed for ${key}`, err);
                failedPhotos.push(Dashboard.t(`main.${labelKey}`));
            }
        }

        closeCreateModal();
        announceMoved(lastSaved);
        await refreshTable();
        if (failedPhotos.length) Dashboard.showToast(Dashboard.t('main.skuPhotosFailed').replace('{list}', failedPhotos.join(', ')), 'error');
        else if (uploadedPhotos) Dashboard.showToast(Dashboard.t(uploadedPhotos === 1 ? 'main.evidenceUploaded' : 'main.evidencesUploaded'), 'success');
    } catch (err) {
        console.error('Alta Nuestros Artículos: failed to save new record', err);
        createFormError.textContent = err.message === 'create failed' ? Dashboard.t('admin.saveError') : err.message;
        createFormError.hidden = false;
    } finally {
        saveBtn.disabled = false;
    }
});
