// ---------------------------------------------------------------------------
// Análisis › Centralizados › Relaciones › Centro Costos (Daniel, 2026-12-09, «Sitio Sistema y Relaciones», pieza C; espejo de Relaciones › Sitios).
// La Relación de Centros de costos del cliente: cada centro del sistema (HAESPCDI) con las abreviaturas con que sus reportes lo nombran (CD, CEDIS…). Los análisis Centralizados que ligaron su Centro de costos (Filtros del sistema) la usan
// para saber de qué centro es cada renglón: el código del sistema se reconoce solo; si no, se busca aquí; si tampoco está, el renglón queda «sin centro» (solo lo ve quien tiene todos los centros y la administración).
// Se llena a mano (＋ en la columna de abreviaturas o «＋ Agregar relación») o con «Relacionarlos» (los códigos que los análisis traen y no están aquí).
// Tabla estándar (filtros, formato, descarga, columnas fijas, encabezados fijos); el botón es del árbol (colCcrAgregarAuth). Cada cambio queda en el historial del centro. Los estilos son los de Relaciones › Sitios (.rs-*).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/cost-center-relations';
const TABLE = 'relacion-centros';
const GROUP = 'menu.cmRelacionCentros';
const COLUMNS = ['colCcrCentro', 'colCcrAbreviaturas', 'colCcrAnalisis', 'colCcrCambio'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// detected: null = todavía se está revisando; { available: false } = esta cuenta no ve todos los renglones (no puede pedir la revisión)
const st = { centers: [], canAdd: false, canScan: false, maxAlias: 40, text: '', detected: null };
const wrapper = () => document.querySelector(`[data-table-id="${TABLE}"]`);
const table = () => wrapper().querySelector('table.data-table');
const ERROR_CODES = ['CR_FORBIDDEN', 'CR_CENTER_NOT_FOUND', 'CR_ALIAS_EMPTY', 'CR_ALIAS_TOO_LONG', 'CR_ALIAS_IS_CODE', 'CR_ALIAS_TAKEN', 'CR_ALIAS_DUPLICATE', 'CR_ALIAS_NOT_FOUND', 'CR_NOTHING_TO_ADD'];

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', () => { st.text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase(); draw(); });
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', () => { st.text = ''; draw(); });
        loadDetected();
    } catch (err) {
        console.error('Relaciones › Centro Costos: failed to initialize', err);
    }
})();

async function api(method, url, data) {
    const res = await fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body, status: res.status });
    return body;
}
function errorText(err) {
    const code = err && err.body && err.body.code;
    return ERROR_CODES.includes(code) ? t(`main.ccrErr_${code}`, { max: st.maxAlias }) : t('admin.saveError');
}
async function load() {
    try {
        const body = await api('GET', API);
        st.centers = body.centers || [];
        st.canAdd = !!(body.abilities && body.abilities.canAdd); st.canScan = !!(body.abilities && body.abilities.canScan);
        st.maxAlias = body.maxAlias || 40;
        draw();
        renderToolbar();
    } catch (err) {
        console.error('Relaciones › Centro Costos: failed to load', err);
        Dashboard.showToast(t('main.ccrLoadError'), 'error');
    }
}
// Los códigos detectados sin relación y los análisis que usan cada relación: se piden aparte (la revisión arma los análisis y puede tardar); la tabla ya salió.
async function loadDetected(refresh) {
    if (!st.canScan) { st.detected = { available: false }; drawDetected(); renderNotice(); return; }
    st.detected = null; drawDetected(); renderNotice();
    try { st.detected = await api('GET', `${API}/detected${refresh ? '?refresh=1' : ''}`); } catch (err) { console.error('Relaciones › Centro Costos: detected failed', err); st.detected = { available: false, failed: true }; }
    drawDetected(); renderNotice();
}
async function refresh() { await load(); loadDetected(true); }

function iconBtn(icon, key, helpKey, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey); btn.setAttribute('aria-label', t(key)); btn.title = t(key);
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
// Un separador que no se ve pero sí se copia y se descarga: las abreviaturas salen «CD, CEDIS» en el Excel y en el filtro.
const sep = () => { const s = document.createElement('span'); s.className = 'rs-sep'; s.setAttribute('aria-hidden', 'true'); s.textContent = ', '; return s; };

function visibleCenters() {
    if (!st.text) return st.centers;
    return st.centers.filter((c) => `${c.code} ${c.name} ${c.siteCode} ${c.aliases.map((a) => a.alias).join(' ')}`.toLowerCase().includes(st.text));
}
function chipsCell(center) {
    const td = document.createElement('td');
    td.dataset.col = 'colCcrAbreviaturas';
    td.className = 'rs-chips-cell';
    const list = document.createElement('div');
    list.className = 'rs-chips';
    center.aliases.forEach((a, i) => {
        if (i) list.appendChild(sep());
        const chip = document.createElement('span');
        chip.className = 'rs-chip'; chip.setAttribute('data-help-key', 'ccrChip');
        chip.appendChild(document.createTextNode(a.alias));
        if (st.canAdd) {
            const x = document.createElement('button');
            x.type = 'button'; x.className = 'rs-chip-x'; x.setAttribute('data-help-key', 'ccrChipRemove');
            x.setAttribute('aria-label', t('main.ccrChipRemove', { alias: a.alias })); x.title = t('main.ccrChipRemove', { alias: a.alias });
            x.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
            x.addEventListener('click', () => removeAlias(center, a));
            chip.appendChild(x);
        }
        list.appendChild(chip);
    });
    if (!center.aliases.length) { const none = document.createElement('span'); none.className = 'rs-none'; none.textContent = '—'; list.appendChild(none); }
    if (st.canAdd) {
        const plus = document.createElement('button');
        plus.type = 'button'; plus.className = 'rs-chip-add'; plus.setAttribute('data-help-key', 'ccrChipAdd');
        plus.setAttribute('aria-label', t('main.ccrAddAlias', { center: center.code })); plus.title = t('main.ccrAddAlias', { center: center.code });
        plus.innerHTML = '<i class="bx bx-plus" aria-hidden="true"></i>';
        plus.addEventListener('click', () => startAdd(center, list));
        list.appendChild(plus);
    }
    td.appendChild(list);
    return td;
}
function usageCell(center) {
    const td = document.createElement('td');
    td.dataset.col = 'colCcrAnalisis';
    td.setAttribute('data-help-key', 'ccrUsage');
    if (st.detected === null) { td.textContent = '…'; td.title = t('main.ccrUsageLoading'); return td; }
    if (!st.detected.available) { td.textContent = '—'; td.title = t(st.detected.failed ? 'main.ccrUsageFailed' : 'main.ccrUsageNoScan'); return td; }
    const used = (st.detected.usage && st.detected.usage[center.code]) || [];
    if (!used.length) { td.textContent = '—'; return td; }
    used.forEach((a, i) => {
        if (i) td.appendChild(sep());
        const link = document.createElement('a');
        link.href = `CmAnalisis.html?id=${a.id}`; link.textContent = a.name; link.className = 'an-link';
        td.appendChild(link);
    });
    return td;
}
function centerCell(center) {
    const td = document.createElement('td');
    td.dataset.col = 'colCcrCentro';
    const code = document.createElement('strong'); code.textContent = center.code;
    td.appendChild(code);
    if (center.name) { const name = document.createElement('span'); name.className = 'rs-muted'; name.textContent = ` ${center.name}`; td.appendChild(name); }
    if (center.status === 'inactive') { const pill = document.createElement('span'); pill.className = 'reg-pill reg-pill-off'; pill.textContent = t('main.ccrCenterInactive'); td.appendChild(document.createTextNode(' ')); td.appendChild(pill); }
    return td;
}
function changeCell(center) {
    const td = document.createElement('td');
    td.dataset.col = 'colCcrCambio';
    if (!center.lastChange) { td.textContent = '—'; return td; }
    const when = document.createElement('span');
    Dashboard.renderTimeStamp(when, center.lastChange.at);
    td.appendChild(when);
    if (center.lastChange.by) td.appendChild(document.createTextNode(` · ${center.lastChange.by}`));
    return td;
}
function draw() {
    const tbl = table();
    if (!tbl.dataset.colInit) {
        const row = tbl.tHead.rows[0] || tbl.tHead.insertRow();
        row.textContent = '';
        const th = (col, group, key) => { const el = document.createElement('th'); el.dataset.col = col; if (group) el.dataset.group = group; el.dataset.i18n = key; el.textContent = t(key); return el; };
        COLUMNS.forEach((k) => row.appendChild(th(k, GROUP, `main.${k}`)));
        row.appendChild(th('actions', null, 'main.colActions'));
    }
    const tbody = tbl.tBodies[0];
    tbody.innerHTML = '';
    visibleCenters().forEach((center) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = center.id; tr.dataset.centerCode = center.code;
        const actions = document.createElement('td');
        actions.dataset.col = 'actions';
        actions.className = 'admin-table-actions';
        actions.appendChild(iconBtn('bx-history', 'main.changeHistoryTitleRecord', 'changeHistory', () => Dashboard.openChangeHistory(TABLE, center.id)));
        tr.append(centerCell(center), chipsCell(center), usageCell(center), changeCell(center), actions);
        tbody.appendChild(tr);
    });
    if (!tbody.querySelector('tr')) {
        const tr = document.createElement('tr'); const td = document.createElement('td');
        td.className = 'data-table-empty-cell'; td.colSpan = COLUMNS.length + 1;
        const inner = document.createElement('div'); inner.className = 'data-table-empty-inner';
        inner.textContent = t(st.centers.length ? 'main.emptyStateText' : 'main.ccrNoCenters');
        td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
    }
    if (!tbl.dataset.colInit && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper(), 0);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE);
    wrapper().setAttribute('data-help-key', 'ccrTable');
    if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(TABLE, { getTitle: () => `${t('menu.catRelaciones')}_${t('menu.cmRelacionCentros')}_${Dashboard.fileStamp()}` });
}
// Cuando la revisión de análisis termina con una abreviatura a medio escribir, no se vuelve a armar la tabla (se perdería lo escrito): solo se rellena la columna «Análisis que la usan».
function drawDetected() {
    const typing = table().tBodies[0].querySelector('.rs-chip-input');
    if (typing && typing === document.activeElement) fillUsageOnly(); else draw();
}
function fillUsageOnly() {
    table().tBodies[0].querySelectorAll('tr[data-center-code]').forEach((tr) => {
        const center = st.centers.find((c) => c.code === tr.dataset.centerCode);
        const old = tr.querySelector('td[data-col="colCcrAnalisis"]');
        if (center && old) old.replaceWith(usageCell(center));
    });
}

// ---- alta y baja de abreviaturas ----
async function addAlias(centerCode, alias) { return api('POST', `${API}/aliases`, { centerCode, alias }); }
function startAdd(center, host) {
    const open = host.querySelector('.rs-chip-input');
    if (open) { open.focus(); return; }
    const input = document.createElement('input');
    input.type = 'text'; input.className = 'rs-chip-input'; input.maxLength = st.maxAlias; input.autocomplete = 'off';
    input.placeholder = t('main.ccrChipPlaceholder'); input.setAttribute('aria-label', t('main.ccrAddAlias', { center: center.code })); input.setAttribute('data-help-key', 'ccrChipInput');
    let busy = false;
    input.addEventListener('keydown', async (event) => {
        if (event.key === 'Escape') { input.remove(); return; }
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const value = input.value.trim();
        if (busy) return;
        if (!value) { input.remove(); return; }
        busy = true;
        try { await addAlias(center.code, value); input.remove(); Dashboard.showToast(t('main.ccrAdded', { alias: value, center: center.code }), 'success'); await refresh(); } catch (err) { busy = false; Dashboard.showToast(errorText(err), 'error'); input.focus(); }
    });
    input.addEventListener('blur', () => { if (!busy && !input.value.trim()) input.remove(); });
    host.insertBefore(input, host.querySelector('.rs-chip-add'));
    input.focus();
}
async function removeAlias(center, alias) {
    if (!(await Dashboard.confirm(t('main.ccrRemoveConfirm', { alias: alias.alias, center: center.code })))) return;
    try { await api('DELETE', `${API}/aliases/${alias.id}`); Dashboard.showToast(t('main.ccrRemoved', { alias: alias.alias, center: center.code }), 'success'); await refresh(); } catch (err) { Dashboard.showToast(errorText(err), 'error'); }
}

// ---- la barra de la tabla: «＋ Agregar relación» ----
function renderToolbar() {
    const toolbar = wrapper()?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    toolbar.classList.add('rs-toolbar');
    const make = (id, icon, key, helpKey, onClick) => {
        let btn = toolbar.querySelector(`#${id}`);
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'data-table-new-record-btn'; btn.id = id; btn.setAttribute('data-help-key', helpKey);
            btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i><span>${esc(t(key))}</span>`;
            btn.addEventListener('click', onClick);
        }
        return btn;
    };
    if (st.canAdd && !toolbar.querySelector('#ccr-new-btn')) toolbar.prepend(make('ccr-new-btn', 'bx-plus', 'main.ccrNew', 'ccrNew', openNew));
}

// ---- «códigos detectados sin relación» ----
function renderNotice() {
    const box = document.getElementById('rs-notice');
    if (!box) return;
    const d = st.detected;
    const list = d && d.available ? d.unrelated || [] : [];
    if (!list.length) { box.hidden = true; box.textContent = ''; return; }
    const shown = list.slice(0, 4).map((u) => u.code).join(', ');
    const more = (d.unrelatedTotal || list.length) - Math.min(4, list.length);
    box.textContent = '';
    const icon = document.createElement('i'); icon.className = 'bx bx-error-circle'; icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = t('main.ccrNotice', { n: d.unrelatedTotal || list.length, codes: more > 0 ? `${shown}…` : shown }) + (d.truncated ? ` ${t('main.ccrNoticePartial', { scanned: d.scanned, total: d.total })}` : '');
    box.append(icon, text);
    if (st.canAdd) {
        const go = document.createElement('button');
        go.type = 'button'; go.className = 'btn'; go.setAttribute('data-help-key', 'ccrRelate'); go.textContent = t('main.ccrRelate');
        go.addEventListener('click', openRelate);
        box.appendChild(go);
    }
    box.hidden = false;
}

// ---- ventanas ----
function modal(html, onReady) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel rs-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-rs-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}
const centerOptions = (selected) => st.centers.filter((c) => c.status !== 'inactive' || c.aliases.length).map((c) => `<option value="${esc(c.code)}"${c.code === selected ? ' selected' : ''}>${esc(c.code)}${c.name ? ` — ${esc(c.name)}` : ''}</option>`).join('');

// «＋ Agregar relación»: elige el centro de costos y escribe cómo lo nombran sus reportes
function openNew() {
    modal(`<h3>${esc(t('main.ccrNew'))}</h3>
        <p class="admin-hint">${esc(t('main.ccrNewHint'))}</p>
        <label for="ccr-n-center">${esc(t('main.colCcrCentro'))}</label>
        <select id="ccr-n-center" data-help-key="ccrNewCenter"><option value="">—</option>${centerOptions('')}</select>
        <label for="ccr-n-alias">${esc(t('main.ccrNewAlias'))}</label>
        <input type="text" id="ccr-n-alias" data-help-key="ccrNewAlias" maxlength="${st.maxAlias}" autocomplete="off">
        <p class="admin-error" id="ccr-n-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-rs-go data-help-key="ccrNewGo">${esc(t('main.ccrNewGo'))}</button><button type="button" class="btn btn-secondary" data-rs-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#ccr-n-error');
        const go = overlay.querySelector('[data-rs-go]');
        const submit = async () => {
            const centerCode = overlay.querySelector('#ccr-n-center').value; const alias = overlay.querySelector('#ccr-n-alias').value;
            if (!centerCode) { err.textContent = t('main.ccrErr_CR_CENTER_NOT_FOUND'); err.hidden = false; return; }
            go.disabled = true;
            try { await addAlias(centerCode, alias); close(); Dashboard.showToast(t('main.ccrAdded', { alias: alias.trim(), center: centerCode }), 'success'); await refresh(); } catch (e) { go.disabled = false; err.textContent = errorText(e); err.hidden = false; }
        };
        go.addEventListener('click', submit);
        overlay.querySelector('#ccr-n-alias').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submit(); } });
    });
}

// «Relacionarlos»: cada código detectado al centro de costos que se elija (los que se dejan sin elegir no se tocan)
function openRelate() {
    const list = (st.detected && st.detected.available && st.detected.unrelated) || [];
    if (!list.length) return;
    const rows = list.map((u, i) => `<tr><td><strong>${esc(u.code)}</strong></td><td class="col-num">${esc(u.rows)}</td><td>${esc(u.analyses.map((a) => a.name).join(', '))}</td>
        <td><select data-rs-pick="${i}" data-help-key="ccrRelateCenter" aria-label="${esc(t('main.ccrRelateCenterFor', { code: u.code }))}"><option value="">${esc(t('main.ccrRelateSkip'))}</option>${centerOptions('')}</select></td></tr>`).join('');
    modal(`<h3>${esc(t('main.ccrRelate'))}</h3>
        <p class="admin-hint">${esc(t('main.ccrRelateHint'))}</p>
        <div class="rs-scroll"><table class="rs-mini"><thead><tr><th>${esc(t('main.ccrRelateCode'))}</th><th>${esc(t('main.ccrRelateRows'))}</th><th>${esc(t('main.ccrRelateAnalyses'))}</th><th>${esc(t('main.colCcrCentro'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="admin-error" id="ccr-r-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-rs-go data-help-key="ccrRelateGo">${esc(t('main.ccrRelateGo'))}</button><button type="button" class="btn btn-secondary" data-rs-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#ccr-r-error');
        const go = overlay.querySelector('[data-rs-go]');
        go.addEventListener('click', async () => {
            const items = [...overlay.querySelectorAll('[data-rs-pick]')].filter((s) => s.value).map((s) => ({ alias: list[Number(s.dataset.rsPick)].code, centerCode: s.value }));
            if (!items.length) { err.textContent = t('main.ccrErr_CR_NOTHING_TO_ADD'); err.hidden = false; return; }
            go.disabled = true;
            try {
                const out = await api('POST', `${API}/aliases/bulk`, { items });
                close();
                Dashboard.showToast(t(out.skipped ? 'main.ccrRelatedSome' : 'main.ccrRelated', { n: out.added, skipped: out.skipped }), out.skipped ? 'warning' : 'success');
                await refresh();
            } catch (e) { go.disabled = false; err.textContent = errorText(e); err.hidden = false; }
        });
    });
}

})();
