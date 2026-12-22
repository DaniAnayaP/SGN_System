// ---------------------------------------------------------------------------
// Calibraciones — Operaciones > Cadena de Suministro > C. Distribución.
// Un renglón por CERTIFICADO de calibración de un activo (el Tipo del activo decide con «Lleva calibración» cuáles la llevan: los sensores). Los certificados anteriores de un activo no se pierden: quedan como historial y el MÁS
// RECIENTE (por fecha de calibración) es el que vale. De cada certificado se guarda: activo, número, laboratorio, fecha de calibración, vencimiento, resultado, observaciones y el archivo (foto o PDF, máx. 3 MB).
//   - El vencimiento se propone con la «Vigencia de calibración» (meses) del modelo del activo y se puede corregir si el certificado dice otra fecha.
//   - Estados: Vigente, Por vencer (30 días o menos), Vencida, Fuera de tolerancia (el resultado del certificado) y Sin calibración. Un activo sin calibración vigente NO se bloquea: se marca en Gestión > Activos y en su QR.
//   - Avisos en la campana 30 días antes y el día que vence: a quien registró, a su jefe directo y a quien tenga «Notificar» en la columna Vence.
//   - «Puntos medidos» (2026-12-23): cada certificado puede traer los puntos que midió el laboratorio (valor patrón, valor leído y tolerancia declarada ±), capturados a mano en una ventana. Solo se compara «dentro / fuera de la
//     tolerancia declarada»: no cambia el resultado del certificado ni el estado del activo. Los permisos salen de la columna: Solo ver los ve, Ver y operar agrega, Modificar corrige o quita (el servidor lo vuelve a revisar).
// «+ Nueva calibración» abre una ventana; nada llega al servidor hasta «Guardar calibración». Ya creado, cada celda se edita con un clic (con la autorización de siempre cuando ya traía un dato). Persistido en /api/business/calibrations.
// ---------------------------------------------------------------------------
const TABLE_KEY = 'calibraciones';
const ACTIVE_PAGE = 'cat-operaciones-centro-dist-calibraciones';
const COLUMN_COUNT = 26;
const MAX_FILE_BYTES = 3 * 1024 * 1024;

let calibrations = []; // todo lo que mandó el servidor
let pickAssets = []; // los activos que llevan calibración (para elegir en la ventana)
let laboratories = [];
let costCenters = [];
let resultOptions = ['ok', 'adjusted', 'out'];
let canCreate = false;
let canReplaceFile = false;
let pointsLevel = 'none'; // lo que la cuenta puede hacer con los puntos medidos: 'none' | 'solo-ver' | 'ver-y-operar' | 'editar' (lo manda el servidor)
let assetFilterId = 0; // un solo activo: sus certificados (el actual y su historial)
let drawToken = 0;
let loadToken = 0;

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: ACTIVE_PAGE });
        if (!role) return;
        await refreshTable();
        renderNewRecordButton();
        if (Dashboard.ensureColumnMinWidth) [['colCalActivo', 150], ['colCalModelo', 190], ['colCalEstado', 190], ['colCalResultado', 190], ['colCalLaboratorio', 170], ['colCalPuntos', 190]].forEach(([col, px]) => Dashboard.ensureColumnMinWidth(TABLE_KEY, col, px));
    } catch (err) {
        console.error('Calibraciones failed to initialize:', err);
    }
})();

const fillText = (key, params) => Object.entries(params || {}).reduce((text, [name, value]) => text.split(`{${name}}`).join(String(value)), Dashboard.t(key));
const isPending = (record, key) => (record.pendingFields || []).includes(key);
const getTbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
const resultLabel = (r) => Dashboard.t(`main.calResult_${r}`);

// --- Celdas ----------------------------------------------------------------------------------------------------------------------------------------------------
function textCell(key, value, helpKey) {
    const td = document.createElement('td');
    td.dataset.col = key;
    td.textContent = value === 0 || value ? String(value) : '—';
    if (helpKey) td.setAttribute('data-help-key', helpKey);
    return td;
}
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const buildSystemCells = (record) => SYSTEM_COLUMN_KEYS.map((key) => { const td = textCell(key, record[key]); td.classList.add('col-system'); return td; });

function inlineCell(record, colId, key, { inputType = 'text', formatDisplay, helpKey } = {}) {
    const td = document.createElement('td');
    td.dataset.col = colId;
    if (helpKey) td.setAttribute('data-help-key', helpKey);
    Dashboard.attachInlineEdit(td, {
        value: record[key] === 0 || record[key] ? String(record[key]) : '',
        inputType, formatDisplay,
        tableKey: TABLE_KEY, colKey: colId, pending: isPending(record, key),
        onCommit: (val) => patchCalibration(record, { [key]: val.trim() }),
    });
    return td;
}
function resultCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colCalResultado';
    td.setAttribute('data-help-key', 'calResult');
    const select = document.createElement('select');
    select.className = 'editable-cell-select asset-select';
    resultOptions.forEach((r) => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = resultLabel(r);
        select.appendChild(opt);
    });
    select.value = record.result;
    select.disabled = isPending(record, 'result') || !Dashboard.canEditField(TABLE_KEY, 'colCalResultado', resultLabel(record.result));
    if (select.disabled) select.title = Dashboard.t(isPending(record, 'result') ? 'main.changePending' : 'main.fieldLocked');
    select.addEventListener('change', () => patchCalibration(record, { result: select.value }));
    td.appendChild(select);
    return td;
}
// El activo: su código y su número de serie; si tiene más de un certificado, un vínculo que deja ver solo los de ese activo.
function assetCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colCalActivo';
    td.setAttribute('data-help-key', 'calAsset');
    const code = document.createElement('b');
    code.textContent = record.assetCode || '—';
    td.title = [record.assetName, record.typeName].filter(Boolean).join(' · ');
    td.appendChild(code);
    if (record.assetSerial) {
        const serial = document.createElement('small');
        serial.className = 'cal-serial';
        serial.textContent = `S/N ${record.assetSerial}`;
        td.append(document.createElement('br'), serial);
    }
    if (record.certificates > 1) {
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'cal-assets-link';
        link.setAttribute('data-help-key', 'calibraciones_verCertificados');
        link.textContent = fillText('main.calCertificatesOf', { n: record.certificates });
        link.addEventListener('click', () => { assetFilterId = record.assetId; updateFilterNote(); drawRows(); });
        td.append(document.createElement('br'), link);
    }
    return td;
}
function statusCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colCalEstado';
    td.setAttribute('data-help-key', 'calStatus');
    td.appendChild(AssetCalibration.chip({ id: record.id, dueOn: record.dueOn, result: record.result }, { mode: 'days', st: { key: record.status, daysLeft: record.daysLeft } }));
    return td;
}
// El archivo del certificado: abre el PDF o la foto en otra pestaña; sin archivo, quien registra lo sube (y con «Modificar» en la columna se cambia).
function fileCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colCalArchivo';
    td.setAttribute('data-help-key', 'calFile');
    td.dataset.dtEmpty = record.hasFile ? '' : '1';
    const mk = (icon, label, onClick, extraClass = '', helpKey = 'calFile') => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `admin-icon-btn ${extraClass}`.trim();
        btn.setAttribute('data-help-key', helpKey);
        btn.setAttribute('aria-label', label);
        btn.title = label;
        btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
        btn.addEventListener('click', onClick);
        return btn;
    };
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,image/jpeg,image/png';
    input.hidden = true;
    input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        if (await uploadFile(record, file)) await refreshTable();
    });
    if (record.hasFile) {
        td.appendChild(mk(record.fileMime === 'application/pdf' ? 'bxs-file-pdf' : 'bx-image', record.fileName || Dashboard.t('main.calViewFile'), () => window.open(`/api/business/calibrations/${record.id}/file`, '_blank', 'noopener'), 'evidence-done', 'calibraciones_verArchivo'));
        if (canReplaceFile) td.appendChild(mk('bx-refresh', Dashboard.t('main.calReplaceFile'), () => input.click(), '', 'calibraciones_cambiarArchivo'));
    } else if (canCreate) {
        td.appendChild(mk('bx-upload', Dashboard.t('main.calUploadFile'), () => input.click(), 'evidence-empty', 'calibraciones_subirArchivo'));
    } else td.textContent = '—';
    td.appendChild(input);
    return td;
}
function buildActionsCell(record) {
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
    return td;
}

// --- Puntos medidos: la celda (cuántos hay y cuántos quedaron fuera) y la ventana con la lista, el formulario y su permiso --------------------------------------------------
const pointsCan = () => ({ add: pointsLevel === 'ver-y-operar' || pointsLevel === 'editar', change: pointsLevel === 'editar' });
const countKey = (base, n) => (n === 1 ? `${base}1` : base);
function pointsCell(record) {
    const td = document.createElement('td');
    td.dataset.col = 'colCalPuntos';
    td.setAttribute('data-help-key', 'calPoints');
    if (pointsLevel === 'none') { td.textContent = '—'; td.dataset.dtEmpty = '1'; return td; }
    const n = record.pointsCount || 0;
    td.dataset.dtEmpty = n ? '' : '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-points-btn';
    btn.setAttribute('data-help-key', 'calPoints');
    const label = n ? fillText(countKey('main.calPointsCount', n), { n }) : Dashboard.t('main.calPointsNone');
    btn.innerHTML = '<i class="bx bx-list-check" aria-hidden="true"></i><span></span>';
    btn.lastChild.textContent = label;
    let aria = `${Dashboard.t('main.calPointsOpen')}: ${label}`;
    if (record.pointsOut) {
        const out = document.createElement('span');
        out.className = 'cal-points-out';
        out.innerHTML = '<i class="bx bx-x-circle" aria-hidden="true"></i><span></span>';
        out.lastChild.textContent = fillText(countKey('main.calPointsOut', record.pointsOut), { n: record.pointsOut });
        btn.appendChild(out);
        aria += `, ${out.textContent}`;
    }
    btn.title = Dashboard.t('main.calPointsOpen');
    btn.setAttribute('aria-label', aria);
    btn.addEventListener('click', () => openPointsModal(record));
    td.appendChild(btn);
    return td;
}
const pointsModal = document.getElementById('cal-points-modal');
const pointsForm = document.getElementById('cal-points-form');
const pointsBody = document.getElementById('cal-points-body');
const pointsError = document.getElementById('cal-points-form-error');
const pointsPreview = document.getElementById('cal-points-preview');
const pointsField = (name) => pointsForm.elements.namedItem(name);
let pointsRecord = null; // el certificado cuya ventana está abierta
let pointsData = { loaded: false, points: [], canAdd: false, canChange: false, max: 50, certificateResult: 'ok' };
let pointsEditId = 0; // el punto que se está corrigiendo (0 = se agrega uno nuevo)
const numberFormat = () => new Intl.NumberFormat(document.documentElement.lang === 'es' ? 'es-MX' : 'en-US', { maximumFractionDigits: 6, useGrouping: false });
const showNumber = (n) => numberFormat().format(n);
// Lo que se teclea: acepta coma o punto como separador decimal; null si no es un número.
function parsePointInput(text, allowNegative) {
    const v = String(text || '').trim().replace(',', '.');
    if (!/^-?\d{1,10}(\.\d{1,9})?$/.test(v)) return null;
    if (!allowNegative && v.startsWith('-')) return null;
    return v;
}
const inTolerance = (ref, meas, tol) => Math.round(Math.abs(Number(meas) - Number(ref)) * 1e6) / 1e6 <= Math.round(Number(tol) * 1e6) / 1e6;
const pointErrorText = (body) => (body && body.code && Dashboard.t(`main.calPointErr_${body.code}`) !== `main.calPointErr_${body.code}` ? Dashboard.t(`main.calPointErr_${body.code}`) : (body && body.message) || Dashboard.t('admin.saveError'));
function resultNode(ok) {
    const span = document.createElement('span');
    span.className = `cal-point-result ${ok ? 'cal-point-in' : 'cal-point-out'}`;
    span.setAttribute('data-help-key', 'calPointsResult');
    span.innerHTML = `<i class="bx ${ok ? 'bx-check-circle' : 'bx-x-circle'}" aria-hidden="true"></i><span></span>`;
    span.lastChild.textContent = Dashboard.t(ok ? 'main.calPointIn' : 'main.calPointOut');
    return span;
}
function iconBtn(icon, label, helpKey, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
function renderPoints() {
    pointsBody.innerHTML = '';
    const { points, canAdd, canChange, certificateResult } = pointsData;
    if (pointsError.dataset.kind === 'max') { pointsError.hidden = true; delete pointsError.dataset.kind; }
    // mientras el servidor no contesta no se muestra nada que dependa del permiso (ni el formulario ni «solo puedes ver»)
    if (!pointsData.loaded) {
        pointsForm.hidden = true;
        document.getElementById('cal-points-readonly').hidden = true;
        document.getElementById('cal-points-empty').hidden = true;
        document.getElementById('cal-points-warn').hidden = true;
        pointsBody.closest('.cal-points-tablewrap').hidden = true;
        return;
    }
    points.forEach((p, i) => {
        const tr = document.createElement('tr');
        // data-label: en un celular la tabla se acomoda como tarjetas y cada dato lleva su nombre
        const cell = (text, cls, label) => { const td = document.createElement('td'); td.textContent = text; td.className = cls || ''; if (label) td.dataset.label = Dashboard.t(label); tr.appendChild(td); return td; };
        cell(String(i + 1), 'cal-points-num', 'main.calPointsColNum');
        cell(`${showNumber(p.referenceValue)}${p.unit ? ` ${p.unit}` : ''}`, 'cal-points-ref', 'main.calPointsColRef');
        cell(`${showNumber(p.measuredValue)}${p.unit ? ` ${p.unit}` : ''}`, 'cal-points-meas', 'main.calPointsColMeas');
        cell(`${p.difference > 0 ? '+' : ''}${showNumber(p.difference)}${p.unit ? ` ${p.unit}` : ''}`, 'cal-points-diff', 'main.calPointsColDiff');
        cell(`± ${showNumber(p.tolerance)}${p.unit ? ` ${p.unit}` : ''}`, 'cal-points-tol', 'main.calPointsColTol');
        const result = document.createElement('td');
        result.className = 'cal-points-res';
        result.appendChild(resultNode(p.inTolerance));
        tr.appendChild(result);
        const actions = document.createElement('td');
        actions.className = 'cal-points-actions';
        if (canChange) {
            actions.appendChild(iconBtn('bx-edit-alt', Dashboard.t('main.calPointsEditBtn'), 'calPointsEdit', () => startPointEdit(p)));
            actions.appendChild(iconBtn('bx-trash', Dashboard.t('main.calPointsDeleteBtn'), 'calPointsDelete', () => removePoint(p)));
        }
        tr.appendChild(actions);
        pointsBody.appendChild(tr);
    });
    document.getElementById('cal-points-empty').hidden = points.length > 0;
    pointsBody.closest('.cal-points-tablewrap').hidden = points.length === 0;
    // el aviso de que los puntos y el resultado del certificado no coinciden (solo avisa: no cambia nada)
    const warn = document.getElementById('cal-points-warn');
    const anyOut = points.some((p) => !p.inTolerance);
    warn.hidden = !(anyOut && certificateResult !== 'out');
    warn.textContent = warn.hidden ? '' : fillText('main.calPointsMismatch', { result: resultLabel(certificateResult) });
    // el formulario solo lo ve quien puede agregar (y, al corregir, quien puede modificar)
    const full = points.length >= pointsData.max && !pointsEditId;
    pointsForm.hidden = !canAdd || full;
    document.getElementById('cal-points-readonly').hidden = canAdd;
    if (canAdd && full) { pointsError.textContent = fillText('main.calPointsMax', { n: pointsData.max }); pointsError.hidden = false; pointsError.dataset.kind = 'max'; }
    updatePointsPreview();
}
function updatePointsPreview() {
    const ref = parsePointInput(pointsField('referenceValue').value, true);
    const meas = parsePointInput(pointsField('measuredValue').value, true);
    const tol = parsePointInput(pointsField('tolerance').value, false);
    pointsPreview.className = 'cal-points-preview';
    if (ref === null || meas === null || tol === null) { pointsPreview.textContent = Dashboard.t('main.calPointsPreviewNeed'); return; }
    const ok = inTolerance(ref, meas, tol);
    pointsPreview.classList.add(ok ? 'cal-point-in' : 'cal-point-out');
    pointsPreview.innerHTML = `<i class="bx ${ok ? 'bx-check-circle' : 'bx-x-circle'}" aria-hidden="true"></i><span></span>`;
    pointsPreview.lastChild.textContent = Dashboard.t(ok ? 'main.calPointsPreviewIn' : 'main.calPointsPreviewOut');
}
function resetPointsForm(keepUnit) {
    const unit = keepUnit ? pointsField('unit').value : '';
    pointsForm.reset();
    pointsField('unit').value = unit;
    pointsEditId = 0;
    pointsError.hidden = true;
    document.getElementById('cal-points-form-title').textContent = Dashboard.t('main.calPointsAddTitle');
    document.getElementById('cal-points-save').firstChild.textContent = Dashboard.t('main.calPointsAddBtn');
    document.getElementById('cal-points-cancel-edit').hidden = true;
}
function startPointEdit(p) {
    pointsEditId = p.id;
    pointsField('referenceValue').value = showNumber(p.referenceValue);
    pointsField('measuredValue').value = showNumber(p.measuredValue);
    pointsField('tolerance').value = showNumber(p.tolerance);
    pointsField('unit').value = p.unit;
    pointsError.hidden = true;
    document.getElementById('cal-points-form-title').textContent = Dashboard.t('main.calPointsEditTitle');
    document.getElementById('cal-points-save').firstChild.textContent = Dashboard.t('main.calPointsSaveBtn');
    document.getElementById('cal-points-cancel-edit').hidden = false;
    pointsForm.hidden = false;
    updatePointsPreview();
    pointsField('referenceValue').focus();
}
function applyPointsPayload(data) {
    pointsData = { loaded: true, points: data.points || [], canAdd: !!data.canAdd, canChange: !!data.canChange, max: data.max || 50, certificateResult: data.certificateResult || 'ok' };
    renderPoints();
}
async function loadPoints() {
    try {
        const res = await fetch(`/api/business/calibrations/${pointsRecord.id}/points`, { credentials: 'include' });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { closePointsModal(); Dashboard.showToast(pointErrorText(body), res.status === 403 ? 'warning' : 'error'); return; }
        applyPointsPayload(body);
    } catch (err) {
        console.error('Calibraciones: failed to load the measured points', err);
        closePointsModal();
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}
async function openPointsModal(record) {
    pointsRecord = record;
    pointsData = { loaded: false, points: [], canAdd: false, canChange: false, max: 50, certificateResult: record.result };
    resetPointsForm(false);
    document.getElementById('cal-points-of').textContent = fillText('main.calPointsOf', { code: record.assetCode || '—', cert: record.certificateNumber || '—' });
    pointsModal.querySelectorAll('[data-i18n-aria]').forEach((node) => node.setAttribute('aria-label', Dashboard.t(node.dataset.i18nAria)));
    renderPoints();
    pointsModal.hidden = false;
    pointsModal.querySelector('.cal-points-panel').scrollTop = 0;
    await loadPoints();
    // en un celular no se enfoca el primer campo: subiría el teclado y taparía la lista
    if (!pointsModal.hidden && pointsData.canAdd && window.matchMedia('(min-width: 641px)').matches) pointsField('referenceValue').focus();
}
function closePointsModal() {
    pointsModal.hidden = true;
    pointsRecord = null;
    refreshTable(); // el conteo de la celda se pone al día
}
async function removePoint(p) {
    if (!(await Dashboard.confirm(Dashboard.t('main.calPointsDeleteConfirm')))) return;
    try {
        const res = await fetch(`/api/business/calibrations/${pointsRecord.id}/points/${p.id}`, { method: 'DELETE', credentials: 'include' });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { Dashboard.showToast(pointErrorText(body), res.status === 403 ? 'warning' : 'error'); if (res.status === 404) await loadPoints(); return; }
        if (pointsEditId === p.id) resetPointsForm(true);
        applyPointsPayload(body);
        Dashboard.showToast(Dashboard.t('main.calPointsRemoved'), 'success');
    } catch (err) {
        console.error('Calibraciones: failed to remove a point', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}
['referenceValue', 'measuredValue', 'tolerance'].forEach((name) => pointsField(name)?.addEventListener('input', updatePointsPreview));
document.getElementById('cal-points-close')?.addEventListener('click', closePointsModal);
document.getElementById('cal-points-cancel-edit')?.addEventListener('click', () => { resetPointsForm(true); updatePointsPreview(); });
pointsModal?.addEventListener('click', (event) => { if (event.target === pointsModal) closePointsModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && pointsModal && !pointsModal.hidden) closePointsModal(); });
pointsForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    pointsError.hidden = true;
    const ref = parsePointInput(pointsField('referenceValue').value, true);
    const meas = parsePointInput(pointsField('measuredValue').value, true);
    const tol = parsePointInput(pointsField('tolerance').value, false);
    const problem = ref === null ? 'POINT_REF' : (meas === null ? 'POINT_MEAS' : (tol === null ? 'POINT_TOL' : ''));
    if (problem) { pointsError.textContent = Dashboard.t(`main.calPointErr_${problem}`); pointsError.hidden = false; return; }
    const saveBtn = document.getElementById('cal-points-save');
    saveBtn.disabled = true;
    try {
        const body = { referenceValue: ref, measuredValue: meas, tolerance: tol, unit: pointsField('unit').value.trim() };
        const url = `/api/business/calibrations/${pointsRecord.id}/points${pointsEditId ? `/${pointsEditId}` : ''}`;
        const res = await fetch(url, { method: pointsEditId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            pointsError.textContent = pointErrorText(data);
            pointsError.hidden = false;
            if (res.status === 404) await loadPoints();
            return;
        }
        resetPointsForm(true);
        applyPointsPayload(data);
        Dashboard.showToast(Dashboard.t('main.calPointsSaved'), 'success');
        pointsField('referenceValue').focus();
    } catch (err) {
        console.error('Calibraciones: failed to save a point', err);
        pointsError.textContent = Dashboard.t('admin.saveError');
        pointsError.hidden = false;
    } finally {
        saveBtn.disabled = false;
    }
});

// --- La fila ------------------------------------------------------------------------------------------------------------------------------------------------------------
const dayDisplay = (iso) => (window.AssetCalibration ? AssetCalibration.dateText(iso) || iso : iso);
function buildRow(record) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(record.id);
    if (!record.current) tr.classList.add('cal-row-history');
    const registro = textCell('colCalRegistroUnico', record.registroUnico);
    registro.classList.add('col-system');
    tr.append(
        ...buildSystemCells(record),
        registro,
        assetCell(record),
        textCell('colCalModelo', record.assetModel, 'calModel'),
        inlineCell(record, 'colCalCertificado', 'certificateNumber', { helpKey: 'calCertificate' }),
        inlineCell(record, 'colCalCalibrado', 'calibratedOn', { inputType: 'date', formatDisplay: dayDisplay, helpKey: 'calCalibratedOn' }),
        inlineCell(record, 'colCalVence', 'dueOn', { inputType: 'date', formatDisplay: dayDisplay, helpKey: 'calDue' }),
        statusCell(record),
        inlineCell(record, 'colCalLaboratorio', 'laboratory', { helpKey: 'calLaboratory' }),
        resultCell(record),
        inlineCell(record, 'colCalObservaciones', 'notes', { helpKey: 'calNotes' }),
        pointsCell(record),
        fileCell(record),
        buildActionsCell(record),
    );
    tr.classList.toggle('data-table-row-editable', !!tr.querySelector('td.editable-cell'));
    return tr;
}
function ensureEmptyState() {
    const tbody = getTbody();
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = COLUMN_COUNT;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}

// --- Guardar un cambio de celda ----------------------------------------------------------------------------------------------------------------------------
async function patchCalibration(record, patch) {
    try {
        const res = await fetch(`/api/business/calibrations/${record.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(patch) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
            Dashboard.showToast(body.message || Dashboard.t('admin.saveError'), res.status === 403 ? 'warning' : 'error');
            await refreshTable();
            return false;
        }
        if (body.rejectedFields?.length) Dashboard.showToast(`${Dashboard.t('main.fieldLocked')}: ${body.rejectedFields.map((fk) => Dashboard.t(fk)).join(', ')}`, 'warning');
        else if (body.pendingFields?.length) Dashboard.showToast(`${Dashboard.t('main.changePending')}: ${body.pendingFields.map((fk) => Dashboard.t(fk)).join(', ')}`, 'info');
        await refreshTable(); // un vencimiento corregido cambia el estado y quién es el certificado vigente: se vuelve a leer todo
        return !body.rejectedFields?.length && !body.pendingFields?.length;
    } catch (err) {
        console.error('Calibraciones: failed to save change', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        await refreshTable();
        return false;
    }
}
async function uploadFile(record, file) {
    if (file.size > MAX_FILE_BYTES) { Dashboard.showToast(Dashboard.t('main.calFileTooBig'), 'error'); return false; }
    const type = file.type || '';
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(type)) { Dashboard.showToast(Dashboard.t('main.calFileBadType'), 'error'); return false; }
    try {
        const res = await fetch(`/api/business/calibrations/${record.id}/file?name=${encodeURIComponent(file.name || '')}`, { method: 'PUT', headers: { 'Content-Type': type }, credentials: 'include', body: file });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { Dashboard.showToast(body.message || Dashboard.t('admin.saveError'), res.status === 403 ? 'warning' : 'error'); return false; }
        Dashboard.showToast(Dashboard.t('main.calFileSaved'), 'success');
        return true;
    } catch (err) {
        console.error('Calibraciones: failed to upload the certificate', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        return false;
    }
}

// --- Qué se ve: los certificados de los centros de costos elegidos arriba + la búsqueda de texto + (si se pidió) un solo activo ------------------------
const searchText = () => (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
function updateFilterNote() {
    const note = document.getElementById('cal-filter-note');
    if (!note) return;
    const asset = assetFilterId ? calibrations.find((c) => c.assetId === assetFilterId) : null;
    note.hidden = !asset;
    note.textContent = '';
    if (!asset) return;
    note.append(fillText('main.calFilteringAsset', { code: asset.assetCode }), ' ');
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'cal-assets-link';
    clear.setAttribute('data-help-key', 'calibraciones_quitarFiltro');
    clear.textContent = Dashboard.t('main.calFilteringClear');
    clear.addEventListener('click', () => { assetFilterId = 0; updateFilterNote(); drawRows(); });
    note.appendChild(clear);
}
function visibleRows() {
    const selected = Dashboard.getSelectedCostCenterIds();
    const text = searchText();
    return calibrations.filter((c) => {
        if (selected && !selected.includes(c.costCenterId)) return false;
        if (assetFilterId && c.assetId !== assetFilterId) return false;
        if (!text) return true;
        const haystack = [c.assetCode, c.assetSerial, c.assetModel, c.assetName, c.certificateNumber, c.laboratory, c.notes, c.dueOn, c.calibratedOn].map((v) => String(v || '')).join(' ').toLowerCase();
        return SearchSyntax.matches('contains', text, haystack);
    });
}
async function drawRows() {
    const token = ++drawToken;
    const tbody = getTbody();
    tbody.innerHTML = '';
    const records = visibleRows();
    if (!records.length) { ensureEmptyState(); return; }
    const finished = await Dashboard.renderTableRowsInChunks({ tableKey: TABLE_KEY, tbody, records, buildRow, isStale: () => token !== drawToken });
    if (finished && token === drawToken && Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
}
async function refreshTable() {
    const tbody = getTbody();
    if (tbody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const token = ++loadToken;
    try {
        // el servidor calcula el estado con el día de quien mira (lo manda el navegador)
        const res = await fetch(`/api/business/calibrations?today=${AssetCalibration.today()}`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        if (token !== loadToken) return; // llegó otra recarga después de esta
        calibrations = data.calibrations || [];
        pickAssets = data.assets || [];
        laboratories = data.laboratories || [];
        costCenters = data.costCenters || [];
        resultOptions = data.resultOptions || resultOptions;
        canCreate = !!data.canCreate;
        canReplaceFile = !!data.canReplaceFile;
        pointsLevel = data.pointsLevel || 'none';
        if (assetFilterId && !calibrations.some((c) => c.assetId === assetFilterId)) assetFilterId = 0;
        updateFilterNote();
        await drawRows();
    } catch (err) {
        console.error('Calibraciones: failed to load records', err);
    }
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', drawRows);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', drawRows);
document.addEventListener('sgn:cost-centers-changed', drawRows);

// --- «+ Nueva calibración» -----------------------------------------------------------------------------------------------------------------------------------
function renderNewRecordButton() {
    const wrapper = document.querySelector(`[data-table-id="${TABLE_KEY}"]`);
    const toolbar = wrapper?.previousElementSibling?.classList.contains('cp-note') ? wrapper.previousElementSibling.previousElementSibling : wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (!canCreate || toolbar.querySelector('.data-table-new-record-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn';
    btn.setAttribute('data-help-key', 'calNew');
    btn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span data-i18n="main.newCalibration">${Dashboard.t('main.newCalibration')}</span>`;
    btn.addEventListener('click', openCreateModal);
    toolbar.prepend(btn);
}

const createModal = document.getElementById('new-cal-modal');
const createForm = document.getElementById('new-cal-form');
const createError = document.getElementById('new-cal-form-error');
const formEl = (name) => createForm.elements.namedItem(name);
const dueHint = document.getElementById('new-cal-due-hint');
const filePreview = document.getElementById('new-cal-file-preview');
let dueTouched = false; // si quien captura ya escribió el vencimiento, ya no se propone

function addMonths(iso, months) {
    const [y, m, d] = iso.split('-').map(Number);
    const total = y * 12 + (m - 1) + months;
    const ny = Math.floor(total / 12);
    const nm = total % 12;
    const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
    return `${String(ny).padStart(4, '0')}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
const chosenAsset = () => pickAssets.find((a) => String(a.id) === formEl('assetId').value) || null;
// Propone el vencimiento con la vigencia del modelo (si quien captura no lo escribió) y dice de dónde salió.
function syncDue() {
    const asset = chosenAsset();
    const on = formEl('calibratedOn').value;
    const months = asset ? asset.months : 0;
    if (!asset) { dueHint.textContent = ''; return; }
    if (!months) { dueHint.textContent = Dashboard.t('main.calNoMonths'); return; }
    if (!dueTouched && /^\d{4}-\d{2}-\d{2}$/.test(on)) formEl('dueOn').value = addMonths(on, months);
    dueHint.textContent = fillText('main.calProposed', { n: months });
}
function fillAssets() {
    const select = formEl('assetId');
    select.innerHTML = '';
    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = Dashboard.t(pickAssets.length ? 'main.calPickAsset' : 'main.calNoAssets');
    select.appendChild(blank);
    const selected = Dashboard.getSelectedCostCenterIds();
    pickAssets.filter((a) => !selected || selected.includes(a.costCenterId)).forEach((a) => {
        const opt = document.createElement('option');
        opt.value = String(a.id);
        opt.textContent = [a.code, a.serialNumber ? `S/N ${a.serialNumber}` : '', a.modelLabel].filter(Boolean).join(' · ');
        select.appendChild(opt);
    });
}
function clearPreview() {
    filePreview.hidden = true;
    filePreview.innerHTML = '';
}
// La vista previa del certificado que se eligió: la foto, o el nombre y peso del PDF.
function showPreview(file) {
    clearPreview();
    if (!file) return;
    filePreview.hidden = false;
    if (file.type.startsWith('image/')) {
        // el CSP solo deja imágenes del mismo sitio y data: (no blob:): la vista previa se lee como data URL
        const img = document.createElement('img');
        img.alt = file.name;
        const reader = new FileReader();
        reader.onload = () => { img.src = String(reader.result); };
        reader.readAsDataURL(file);
        filePreview.appendChild(img);
    }
    const name = document.createElement('span');
    name.textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
    filePreview.appendChild(name);
}
async function openCreateModal() {
    await refreshTable();
    createForm.reset();
    createError.hidden = true;
    dueTouched = false;
    clearPreview();
    fillAssets();
    const labs = document.getElementById('new-cal-labs');
    labs.innerHTML = '';
    laboratories.forEach((l) => { const opt = document.createElement('option'); opt.value = l; labs.appendChild(opt); });
    const result = formEl('result');
    result.innerHTML = '';
    resultOptions.forEach((r) => { const opt = document.createElement('option'); opt.value = r; opt.textContent = resultLabel(r); result.appendChild(opt); });
    result.value = 'ok';
    dueHint.textContent = '';
    createModal.hidden = false;
    formEl('assetId').focus();
}
const closeCreateModal = () => { createModal.hidden = true; clearPreview(); };
document.getElementById('new-cal-cancel')?.addEventListener('click', closeCreateModal);
createModal?.addEventListener('click', (event) => { if (event.target === createModal) closeCreateModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && createModal && !createModal.hidden) closeCreateModal(); });
formEl('assetId')?.addEventListener('change', () => { dueTouched = false; formEl('dueOn').value = ''; syncDue(); });
formEl('calibratedOn')?.addEventListener('change', syncDue);
formEl('dueOn')?.addEventListener('input', () => { dueTouched = true; });
formEl('file')?.addEventListener('change', () => showPreview(formEl('file').files[0] || null));

createForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    createError.hidden = true;
    const saveBtn = document.getElementById('new-cal-save');
    saveBtn.disabled = true;
    try {
        const body = {
            assetId: Number(formEl('assetId').value) || 0, certificateNumber: formEl('certificateNumber').value.trim(), laboratory: formEl('laboratory').value.trim(),
            calibratedOn: formEl('calibratedOn').value, dueOn: formEl('dueOn').value, result: formEl('result').value, notes: formEl('notes').value.trim(),
        };
        if (!body.assetId) throw new Error(Dashboard.t('main.calPickAsset'));
        if (!body.certificateNumber) throw new Error(Dashboard.t('main.calNeedCertificate'));
        if (!body.calibratedOn) throw new Error(Dashboard.t('main.calNeedDate'));
        if (!body.dueOn) throw new Error(Dashboard.t('main.calNeedDue'));
        const file = formEl('file').files[0] || null;
        if (file && file.size > MAX_FILE_BYTES) throw new Error(Dashboard.t('main.calFileTooBig'));
        if (file && !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) throw new Error(Dashboard.t('main.calFileBadType'));
        const res = await fetch('/api/business/calibrations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) });
        if (!res.ok) {
            const err = await res.json().catch(() => null);
            throw new Error(err?.message || Dashboard.t('admin.saveError'));
        }
        const { calibration } = await res.json();
        // el certificado ya quedó guardado: si el archivo no sube se avisa al final (no se queda callado) y se puede subir desde su renglón
        let fileFailed = false;
        if (file) fileFailed = !(await uploadFile(calibration, file));
        closeCreateModal();
        await refreshTable();
        Dashboard.showToast(fillText('main.calSaved', { code: calibration.assetCode }), fileFailed ? 'warning' : 'success');
    } catch (err) {
        console.error('Calibraciones: failed to save new record', err);
        createError.textContent = err.message;
        createError.hidden = false;
    } finally {
        saveBtn.disabled = false;
    }
});
