// ---------------------------------------------------------------------------
// Gestión › Punto Venta › Facturas de tickets (Daniel, 2026-12-23; «Facturas para personas», pieza 4: «comercios con SGN»).
// El COMERCIO que usa SGN entrega la factura de un ticket al instante: quien compró escanea el QR de su ticket (página /tk/…), escribe el total y sus datos fiscales, o lo pide desde su app (Umbral); aquí el comercio ve la solicitud, abre los datos
// para facturar (cada consulta queda en el historial), EMITE la factura con su propio facturador y sube el XML (y el PDF, si quiere). SGN revisa que el XML sea de lo que se pidió (RFC, código postal, régimen, total, tipo, moneda y timbre) y se lo entrega a la persona.
// SGN NO emite facturas, no es PAC y no valida nada ante el SAT [POR CONFIRMAR con abogado/contador]. Los datos fiscales de la persona se borran a los 30 días de entregada, rechazada o vencida la solicitud; los archivos, a los 90.
// Dos interruptores del comercio: «Facturar por QR» y «Aparecer en el directorio»; el servicio lo abre SGN para todos (apagado de origen) y sin la llave de cifrado de Facturas el servidor lo mantiene cerrado.
// Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual. Una sola tabla estándar (ec-inv-qr-requests, con Control Interno y Registro de cambios). Rutas en endInvoicesQrBizRoutes.js (/api/business/inv-qr/*).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/inv-qr';
const TB = { table: 'ec-inv-qr-requests', group: 'menu.gesPvFacturasTickets', columns: ['colInvQrFolio', 'colInvQrFecha', 'colInvQrTotal', 'colInvQrRfc', 'colInvQrEstado', 'colInvQrVia', 'colInvQrSolicitada', 'colInvQrVigente', 'colInvQrIntentos'] };
const st = { ab: {}, data: null, text: '', closed: '' };
const $ = (id) => document.getElementById(id);
// Nombres del catálogo del SAT para el régimen del receptor [POR CONFIRMAR con contador]
const REGIME = {
    es: { 601: 'General de Ley Personas Morales', 603: 'Personas Morales con Fines no Lucrativos', 605: 'Sueldos y Salarios e Ingresos Asimilados a Salarios', 606: 'Arrendamiento', 607: 'Enajenación o Adquisición de Bienes', 608: 'Demás ingresos',
        610: 'Residentes en el Extranjero sin Establecimiento Permanente en México', 611: 'Ingresos por Dividendos', 612: 'Personas Físicas con Actividades Empresariales y Profesionales', 614: 'Ingresos por intereses', 615: 'Ingresos por obtención de premios',
        616: 'Sin obligaciones fiscales', 620: 'Sociedades Cooperativas de Producción', 621: 'Incorporación Fiscal', 622: 'Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras', 623: 'Opcional para Grupos de Sociedades', 624: 'Coordinados',
        625: 'Plataformas Tecnológicas', 626: 'Régimen Simplificado de Confianza', 628: 'Hidrocarburos', 629: 'Regímenes Fiscales Preferentes y Empresas Multinacionales', 630: 'Enajenación de acciones en bolsa de valores' },
    en: { 601: 'General Law for Legal Entities', 603: 'Non-profit Legal Entities', 605: 'Wages and Salaries', 606: 'Leasing', 607: 'Sale or Acquisition of Goods', 608: 'Other income', 610: 'Foreign residents without a permanent establishment in Mexico',
        611: 'Dividend income', 612: 'Individuals with Business and Professional Activities', 614: 'Interest income', 615: 'Prize income', 616: 'No tax obligations', 620: 'Production Cooperatives', 621: 'Fiscal Incorporation', 622: 'Agriculture, Livestock, Forestry and Fishing',
        623: 'Optional for Groups of Companies', 624: 'Coordinated', 625: 'Technology Platforms', 626: 'Simplified Trust Regime (RESICO)', 628: 'Hydrocarbons', 629: 'Preferential Tax Regimes and Multinationals', 630: 'Stock exchange share sales' },
};
const regimeName = (code) => { const names = REGIME[C.lang() === 'en-US' ? 'en' : 'es']; return names[code] ? `${code} · ${names[code]}` : String(code || ''); };
// «2026-12-23T10:30:00Z» o «2026-12-23 10:30:00» (UTC, como lo guarda el servidor) → fecha y hora en la hora de quien mira
const whenText = (raw) => {
    if (!raw) return '';
    const text = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw;
    const d = new Date(text);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' });
};
const money = (cents) => { try { return new Intl.NumberFormat(C.lang(), { style: 'currency', currency: 'MXN' }).format((Number(cents) || 0) / 100); } catch { return `$${((Number(cents) || 0) / 100).toFixed(2)}`; } };
const known = (key) => t(key) !== key;
const label = (prefix, code) => (known(`${prefix}${code}`) ? t(`${prefix}${code}`) : String(code || ''));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTable(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTable(); });
    } catch (err) {
        console.error('Facturas de tickets: failed to initialize', err);
    }
})();

// closed = '' (abierto) | 'off' (SGN todavía no lo abre) | 'key' (el servidor no tiene lista la llave de Facturas)
function setClosed(why) {
    st.closed = why || '';
    $('qr-closed').hidden = !st.closed;
    $('qr-body').hidden = !!st.closed;
    if (st.closed) $('qr-closed-text').textContent = t(st.closed === 'key' ? 'main.invQrKeyText' : 'main.invQrClosedText');
}
const closedWhy = (err) => {
    const code = err && err.body && err.body.code;
    return code === 'QR_OFF' ? 'off' : (code === 'INV_KEY_MISSING' || code === 'INV_KEY_BAD') ? 'key' : '';
};
async function load() {
    try {
        apply(await C.api('GET', `${API}/overview`));
    } catch (err) {
        const why = closedWhy(err);
        if (why) { setClosed(why); return; }
        console.error('Facturas de tickets: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed('');
    drawSettings(); drawTable();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.invQrNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
// granted = tiene su hoja en el árbol (si no, BLOQUEADO con ese aviso); ready = la fila lo permite ahora (si no, apagado con el motivo, que NO es de permisos)
function actionBtn(icon, title, helpKey, granted, onClick, ready = true, whyNot = '') {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!granted) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    else if (!ready) { btn.disabled = true; btn.title = `${title} · ${whyNot}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
function textBtn(text, helpKey, allowed, onClick, secondary) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = secondary ? 'btn btn-secondary' : 'btn'; btn.textContent = text; btn.setAttribute('data-help-key', helpKey);
    if (!allowed) { btn.disabled = true; btn.title = lockedTitle(); }
    btn.addEventListener('click', onClick);
    return btn;
}

// ---- los dos interruptores del comercio ----
function drawSettings() {
    const cfg = st.data.cfg; const lim = st.data.limits;
    $('qr-legal').textContent = t('main.invQrLegal', { days: lim.dataDays, files: lim.filesDays });
    $('qr-switch-line').textContent = t(cfg.enabled ? 'main.invQrSwitchOn' : 'main.invQrSwitchOff');
    $('qr-list-line').textContent = t(cfg.listed ? 'main.invQrListOn' : 'main.invQrListOff');
    const sw = $('qr-switch-actions'); sw.textContent = '';
    sw.append(textBtn(t(cfg.enabled ? 'main.invQrTurnOff' : 'main.invQrTurnOn'), 'invQrSwitch', st.ab.canSwitch, toggleSwitch));
    const ls = $('qr-list-actions'); ls.textContent = '';
    const listBtn = textBtn(t(cfg.listed ? 'main.invQrListOffBtn' : 'main.invQrListOnBtn'), 'invQrListed', st.ab.canSwitch, toggleListed, true);
    if (!cfg.listed && !cfg.enabled && st.ab.canSwitch) { listBtn.disabled = true; listBtn.title = t('main.invQrListNeedsOn'); }
    ls.append(listBtn);
}
async function toggleSwitch() {
    const on = !st.data.cfg.enabled;
    if (!(await Dashboard.confirm(t(on ? 'main.invQrTurnOnAsk' : 'main.invQrTurnOffAsk')))) return;
    await send('PUT', '/settings', { enabled: on }, on ? 'main.invQrTurnedOn' : 'main.invQrTurnedOff');
}
async function toggleListed() {
    const on = !st.data.cfg.listed;
    if (!(await Dashboard.confirm(t(on ? 'main.invQrListOnAsk' : 'main.invQrListOffAsk')))) return;
    await send('PUT', '/settings', { listed: on }, on ? 'main.invQrListedToast' : 'main.invQrUnlistedToast');
}

// ---- la tabla ----
function chipFor(state) { return { pending: 'cli-chip-pending', delivered: 'cli-chip-done', rejected: 'cli-chip-cancelled', expired: 'cli-chip-off' }[state] || 'cli-chip-off'; }
const stateText = (r) => label('main.invQrSt_', r.state);
const rfcText = (r) => (r.hasData && r.rfcTail ? `${label('main.invQrKind_', r.rfcKind)} · …${r.rfcTail}` : (r.rfcKind ? label('main.invQrKind_', r.rfcKind) : ''));
function drawTable() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const rows = d.rows.filter((r) => matches(st.text, r.folio, stateText(r), label('main.invQrVia_', r.via), rfcText(r))).map((r) => {
        const pending = r.state === 'pending';
        const actions = [
            actionBtn('bx-show', t('main.invQrData'), 'invQrData', ab.canData, () => openData(r), r.hasData, t('main.invQrWhyPurged')),
            actionBtn('bx-upload', t('main.invQrDeliver'), 'invQrDeliver', ab.canDeliver, () => openDeliver(r), pending, t('main.invQrWhyPending')),
            actionBtn('bx-x-circle', t('main.invQrReject'), 'invQrReject', ab.canReject, () => openReject(r), pending, t('main.invQrWhyPending')),
            actionBtn('bx-reset', t('main.invQrRelease'), 'invQrRelease', ab.canRelease, () => release(r)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TB.table, r.id)),
        ];
        const chip = document.createElement('td'); chip.dataset.col = 'colInvQrEstado'; chip.appendChild(C.chip(chipFor(r.state), stateText(r) + (r.state === 'rejected' && r.rejectCode ? ` · ${label('main.invQrReason_', r.rejectCode)}` : '')));
        return {
            record: r, actions,
            cells: [C.cell('colInvQrFolio', r.folio), C.cell('colInvQrFecha', whenText(r.soldAt)), C.cell('colInvQrTotal', money(r.amountCents)), C.cell('colInvQrRfc', rfcText(r)), chip, C.cell('colInvQrVia', label('main.invQrVia_', r.via)),
                C.cell('colInvQrSolicitada', whenText(r.requestedAt)), C.cell('colInvQrVigente', C.dayText(r.expiresOn)), C.cell('colInvQrIntentos', `${r.attempts} / ${d.limits.maxAttempts}`)],
        };
    });
    C.drawTable({ tableKey: TB.table, group: TB.group, columns: TB.columns, rows, emptyText: t(d.cfg.enabled ? 'main.invQrEmpty' : 'main.invQrOffEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.rows.length > 0, downloadTitle: `${t('menu.gesPvFacturasTickets')}` });
    const count = (s) => d.rows.filter((r) => r.state === s).length;
    $('qr-summary-line').textContent = d.rows.length ? t('main.invQrSummary', { pending: count('pending'), delivered: count('delivered'), rejected: count('rejected') }) + (d.total > d.rows.length ? ` ${t('main.invQrTruncated', { shown: d.rows.length, total: d.total })}` : '') : '';
}

// Lo que sale en un toast cuando algo falla: el código del servidor en el idioma de la pantalla
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        apply(await C.api(method, `${API}${path}`, body));
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) {
        const why = closedWhy(err);
        if (why) { setClosed(why); return false; }
        fail(err);
        return false;
    }
}

// ---- ver los datos para facturar (abre lo cifrado; queda en el historial) ----
async function openData(r) {
    let out;
    try { out = await C.api('POST', `${API}/requests/${r.id}/data`, {}); } catch (err) { const why = closedWhy(err); if (why) { setClosed(why); return; } fail(err); await load(); return; }
    const d = out.data;
    const rows = [['main.invQrFRfc', d.rfc], ['main.invQrFName', d.name], ['main.invQrFZip', d.zip], ['main.invQrFRegime', regimeName(d.regime)], ['main.invQrFUse', d.use], ['main.invQrFEmail', d.email || t('main.invQrNoEmail')], ['main.invQrFTotal', money(d.amountCents)]];
    const raw = { 'main.invQrFRfc': d.rfc, 'main.invQrFName': d.name, 'main.invQrFZip': d.zip, 'main.invQrFRegime': d.regime, 'main.invQrFUse': d.use, 'main.invQrFEmail': d.email || '', 'main.invQrFTotal': (d.amountCents / 100).toFixed(2) };
    C.modal(`<h3>${esc(t('main.invQrDataTitle', { folio: out.folio }))}</h3>
        <p class="admin-hint">${esc(t('main.invQrDataHint', { date: C.dayText(r.purgeAfter ? String(r.purgeAfter).slice(0, 10) : '') || '—' }))}</p>
        <dl class="qr-data">${rows.map(([k, v]) => `<div class="qr-data-row"><dt>${esc(t(k))}</dt><dd>${esc(v)}</dd>${raw[k] ? `<button type="button" class="btn btn-secondary qr-copy" data-copy="${esc(raw[k])}">${esc(t('main.invQrCopy'))}</button>` : ''}</div>`).join('')}</dl>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-close>${esc(t('main.invQrClose'))}</button></div>`, (overlay) => {
        overlay.querySelectorAll('.qr-copy').forEach((b) => b.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(b.dataset.copy); Dashboard.showToast(t('main.invQrCopied'), 'success'); } catch { Dashboard.showToast(t('main.invQrCopyFail'), 'error'); }
        }));
    });
}

// ---- subir la factura que emitió el comercio ----
const readText = (file) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result || '')); fr.onerror = () => reject(fr.error); fr.readAsText(file, 'utf-8'); });
const readDataUrl = (file) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result || '')); fr.onerror = () => reject(fr.error); fr.readAsDataURL(file); });
function openDeliver(r) {
    const lim = st.data.limits;
    C.modal(`<h3>${esc(t('main.invQrDeliverTitle', { folio: r.folio }))}</h3>
        <p class="admin-hint">${esc(t('main.invQrDeliverHint'))}</p>
        <label for="qr-d-xml">${esc(t('main.invQrDeliverXml'))}</label>
        <input type="file" id="qr-d-xml" accept=".xml,text/xml,application/xml">
        <label for="qr-d-pdf">${esc(t('main.invQrDeliverPdf'))}</label>
        <input type="file" id="qr-d-pdf" accept=".pdf,application/pdf">
        <p class="admin-error" id="qr-d-error" role="alert" hidden></p>
        <ul class="admin-hint qr-problems" id="qr-d-problems" hidden></ul>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.invQrDeliverGo'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#qr-d-error'); const probs = overlay.querySelector('#qr-d-problems');
        const show = (text, list) => { err.textContent = text; err.hidden = !text; probs.textContent = ''; (list || []).forEach((code) => { const li = document.createElement('li'); li.textContent = label('main.invQrProb_', code); probs.appendChild(li); }); probs.hidden = !(list && list.length); };
        go.addEventListener('click', async () => {
            show('');
            const xmlFile = overlay.querySelector('#qr-d-xml').files[0]; const pdfFile = overlay.querySelector('#qr-d-pdf').files[0];
            if (!xmlFile) { show(t('main.invQrNeedXml')); return; }
            if (xmlFile.size > lim.xmlBytes || (pdfFile && pdfFile.size > lim.pdfBytes)) { show(t('main.invQrFileBig')); return; }
            go.disabled = true;
            try {
                const body = { xml: await readText(xmlFile) };
                if (pdfFile) body.pdf = await readDataUrl(pdfFile);
                const out = await C.api('POST', `${API}/requests/${r.id}/deliver`, body);
                apply(out); close();
                Dashboard.showToast(t(out.linked === 'problem' ? 'main.invQrDeliveredNote' : 'main.invQrDelivered'), 'success');
            } catch (e) {
                go.disabled = false;
                const why = closedWhy(e);
                if (why) { close(); setClosed(why); return; }
                const problems = e && e.body && Array.isArray(e.body.problems) ? e.body.problems : [];
                show(problems.length ? t('main.invQrMismatchTitle') : C.errorText(e), problems);
            }
        });
    });
}

// ---- rechazar con un motivo de la lista ----
function openReject(r) {
    const codes = st.data.rejectCodes || [];
    C.modal(`<h3>${esc(t('main.invQrRejectTitle', { folio: r.folio }))}</h3>
        <p class="admin-hint">${esc(t('main.invQrRejectHint'))}</p>
        <label for="qr-r-code">${esc(t('main.invQrRejectReason'))}</label>
        <select id="qr-r-code">${codes.map((c) => `<option value="${esc(c)}">${esc(label('main.invQrReason_', c))}</option>`).join('')}</select>
        <p class="admin-error" id="qr-r-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.invQrRejectGo'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#qr-r-error');
        go.addEventListener('click', async () => {
            err.hidden = true; go.disabled = true;
            try {
                apply(await C.api('POST', `${API}/requests/${r.id}/reject`, { code: overlay.querySelector('#qr-r-code').value }));
                close(); Dashboard.showToast(t('main.invQrRejected'), 'success');
            } catch (e) {
                go.disabled = false;
                const why = closedWhy(e);
                if (why) { close(); setClosed(why); return; }
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
    });
}

// ---- liberar: quita la solicitud para que ese ticket pueda pedirse otra vez ----
async function release(r) {
    if (!(await Dashboard.confirm(t('main.invQrReleaseAsk', { folio: r.folio })))) return;
    await send('POST', `/requests/${r.id}/release`, {}, 'main.invQrReleased');
}
})();
