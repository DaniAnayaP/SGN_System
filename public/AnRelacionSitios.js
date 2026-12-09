// ---------------------------------------------------------------------------
// Análisis › Centralizados › Relaciones › Sitios (Daniel, 2026-12-08, «Sitio Sistema y Relaciones», pieza A).
// La Relación de Sitios del cliente: cada sitio del sistema (HAESP) con las abreviaturas con que sus reportes lo nombran (GAE, HAE…). Todos los análisis Centralizados la usan para saber de qué sitio es cada renglón:
// el código del sistema se reconoce solo; si no, se busca aquí; si tampoco está, el renglón queda «sin sitio» (solo lo ve quien tiene «Todos mis sitios» y la administración).
// Se llena a mano (＋ en la columna de abreviaturas o «＋ Agregar relación»), con «Relacionarlos» (los códigos que los análisis traen y no están aquí) o importando un registro ya cargado («Relación Sitios»).
// Tabla estándar (filtros, formato, descarga, columnas fijas, encabezados fijos); los botones son del árbol (colRsAgregarAuth, colRsImportarAuth). Cada cambio queda en el historial del sitio.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/site-relations';
const TABLE = 'relacion-sitios';
const GROUP = 'menu.cmRelacionSitios';
const COLUMNS = ['colRsSitio', 'colRsAbreviaturas', 'colRsAnalisis', 'colRsCambio'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// detected: null = todavía se está revisando; { available: false } = esta cuenta no ve todos los renglones (no puede pedir la revisión)
const st = { sites: [], canAdd: false, canImport: false, canScan: false, maxAlias: 40, text: '', detected: null };
const wrapper = () => document.querySelector(`[data-table-id="${TABLE}"]`);
const table = () => wrapper().querySelector('table.data-table');
const REASONS = ['incomplete', 'tooLong', 'noSite', 'isCode', 'taken', 'conflict'];
const ERROR_CODES = ['SR_FORBIDDEN', 'SR_SITE_NOT_FOUND', 'SR_ALIAS_EMPTY', 'SR_ALIAS_TOO_LONG', 'SR_ALIAS_IS_CODE', 'SR_ALIAS_TAKEN', 'SR_ALIAS_DUPLICATE', 'SR_ALIAS_NOT_FOUND', 'SR_REGISTRY_NOT_FOUND', 'SR_COLUMN_NOT_FOUND', 'SR_IMPORT_EMPTY', 'SR_IMPORT_TOO_MANY', 'SR_NOTHING_TO_ADD'];

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', () => { st.text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase(); draw(); });
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', () => { st.text = ''; draw(); });
        loadDetected();
    } catch (err) {
        console.error('Relaciones › Sitios: failed to initialize', err);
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
    return ERROR_CODES.includes(code) ? t(`main.rsErr_${code}`, { max: st.maxAlias }) : t('admin.saveError');
}
async function load() {
    try {
        const body = await api('GET', API);
        st.sites = body.sites || [];
        st.canAdd = !!(body.abilities && body.abilities.canAdd); st.canImport = !!(body.abilities && body.abilities.canImport); st.canScan = !!(body.abilities && body.abilities.canScan);
        st.maxAlias = body.maxAlias || 40;
        draw();
        renderToolbar();
    } catch (err) {
        console.error('Relaciones › Sitios: failed to load', err);
        Dashboard.showToast(t('main.rsLoadError'), 'error');
    }
}
// Los códigos detectados sin relación y los análisis que usan cada relación: se piden aparte (la revisión arma los análisis y puede tardar); la tabla ya salió.
async function loadDetected(refresh) {
    if (!st.canScan) { st.detected = { available: false }; drawDetected(); renderNotice(); return; }
    st.detected = null; drawDetected(); renderNotice();
    try { st.detected = await api('GET', `${API}/detected${refresh ? '?refresh=1' : ''}`); } catch (err) { console.error('Relaciones › Sitios: detected failed', err); st.detected = { available: false, failed: true }; }
    drawDetected(); renderNotice();
}
async function refresh() { await load(); loadDetected(true); }

function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function iconBtn(icon, key, helpKey, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey); btn.setAttribute('aria-label', t(key)); btn.title = t(key);
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
// Un separador que no se ve pero sí se copia y se descarga: las abreviaturas salen «GAE, HAE» en el Excel y en el filtro.
const sep = () => { const s = document.createElement('span'); s.className = 'rs-sep'; s.setAttribute('aria-hidden', 'true'); s.textContent = ', '; return s; };

function visibleSites() {
    if (!st.text) return st.sites;
    return st.sites.filter((s) => `${s.code} ${s.sucursal} ${s.aliases.map((a) => a.alias).join(' ')}`.toLowerCase().includes(st.text));
}
function chipsCell(site) {
    const td = document.createElement('td');
    td.dataset.col = 'colRsAbreviaturas';
    td.className = 'rs-chips-cell';
    const list = document.createElement('div');
    list.className = 'rs-chips';
    site.aliases.forEach((a, i) => {
        if (i) list.appendChild(sep());
        const chip = document.createElement('span');
        chip.className = 'rs-chip'; chip.setAttribute('data-help-key', 'rsChip');
        chip.appendChild(document.createTextNode(a.alias));
        if (st.canAdd) {
            const x = document.createElement('button');
            x.type = 'button'; x.className = 'rs-chip-x'; x.setAttribute('data-help-key', 'rsChipRemove');
            x.setAttribute('aria-label', t('main.rsChipRemove', { alias: a.alias })); x.title = t('main.rsChipRemove', { alias: a.alias });
            x.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
            x.addEventListener('click', () => removeAlias(site, a));
            chip.appendChild(x);
        }
        list.appendChild(chip);
    });
    if (!site.aliases.length) { const none = document.createElement('span'); none.className = 'rs-none'; none.textContent = '—'; list.appendChild(none); }
    if (st.canAdd) {
        const plus = document.createElement('button');
        plus.type = 'button'; plus.className = 'rs-chip-add'; plus.setAttribute('data-help-key', 'rsChipAdd');
        plus.setAttribute('aria-label', t('main.rsAddAlias', { site: site.code })); plus.title = t('main.rsAddAlias', { site: site.code });
        plus.innerHTML = '<i class="bx bx-plus" aria-hidden="true"></i>';
        plus.addEventListener('click', () => startAdd(site, list));
        list.appendChild(plus);
    }
    td.appendChild(list);
    return td;
}
function usageCell(site) {
    const td = document.createElement('td');
    td.dataset.col = 'colRsAnalisis';
    td.setAttribute('data-help-key', 'rsUsage');
    if (st.detected === null) { td.textContent = '…'; td.title = t('main.rsUsageLoading'); return td; }
    if (!st.detected.available) { td.textContent = '—'; td.title = t(st.detected.failed ? 'main.rsUsageFailed' : 'main.rsUsageNoScan'); return td; }
    const used = (st.detected.usage && st.detected.usage[site.code]) || [];
    if (!used.length) { td.textContent = '—'; return td; }
    used.forEach((a, i) => {
        if (i) td.appendChild(sep());
        const link = document.createElement('a');
        link.href = `CmAnalisis.html?id=${a.id}`; link.textContent = a.name; link.className = 'an-link';
        td.appendChild(link);
    });
    return td;
}
function siteCell(site) {
    const td = document.createElement('td');
    td.dataset.col = 'colRsSitio';
    const code = document.createElement('strong'); code.textContent = site.code;
    td.appendChild(code);
    if (site.sucursal) { const name = document.createElement('span'); name.className = 'rs-muted'; name.textContent = ` ${site.sucursal}`; td.appendChild(name); }
    if (site.status === 'inactive') { const pill = document.createElement('span'); pill.className = 'reg-pill reg-pill-off'; pill.textContent = t('main.rsSiteInactive'); td.appendChild(document.createTextNode(' ')); td.appendChild(pill); }
    return td;
}
function changeCell(site) {
    const td = document.createElement('td');
    td.dataset.col = 'colRsCambio';
    if (!site.lastChange) { td.textContent = '—'; return td; }
    const when = document.createElement('span');
    Dashboard.renderTimeStamp(when, site.lastChange.at);
    td.appendChild(when);
    if (site.lastChange.by) td.appendChild(document.createTextNode(` · ${site.lastChange.by}`));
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
    visibleSites().forEach((site) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = site.id; tr.dataset.siteCode = site.code;
        const actions = document.createElement('td');
        actions.dataset.col = 'actions';
        actions.className = 'admin-table-actions';
        actions.appendChild(iconBtn('bx-history', 'main.changeHistoryTitleRecord', 'changeHistory', () => Dashboard.openChangeHistory(TABLE, site.id)));
        tr.append(siteCell(site), chipsCell(site), usageCell(site), changeCell(site), actions);
        tbody.appendChild(tr);
    });
    if (!tbody.querySelector('tr')) {
        const tr = document.createElement('tr'); const td = document.createElement('td');
        td.className = 'data-table-empty-cell'; td.colSpan = COLUMNS.length + 1;
        const inner = document.createElement('div'); inner.className = 'data-table-empty-inner';
        inner.textContent = t(st.sites.length ? 'main.emptyStateText' : 'main.rsNoSites');
        td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
    }
    if (!tbl.dataset.colInit && Dashboard.initDataTableColumns) Dashboard.initDataTableColumns(wrapper(), 0);
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE);
    wrapper().setAttribute('data-help-key', 'rsTable');
    if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton(TABLE, { getTitle: () => `${t('menu.catRelaciones')}_${t('menu.cmRelacionSitios')}_${new Date().toISOString().slice(0, 10)}` });
}
// Cuando la revisión de análisis termina con una abreviatura a medio escribir, no se vuelve a armar la tabla (se perdería lo escrito): solo se rellena la columna «Análisis que la usan».
function drawDetected() {
    const typing = table().tBodies[0].querySelector('.rs-chip-input');
    if (typing && typing === document.activeElement) fillUsageOnly(); else draw();
}
function fillUsageOnly() {
    table().tBodies[0].querySelectorAll('tr[data-site-code]').forEach((tr) => {
        const site = st.sites.find((s) => s.code === tr.dataset.siteCode);
        const old = tr.querySelector('td[data-col="colRsAnalisis"]');
        if (site && old) old.replaceWith(usageCell(site));
    });
}

// ---- alta y baja de abreviaturas ----
async function addAlias(siteCode, alias) { return api('POST', `${API}/aliases`, { siteCode, alias }); }
function startAdd(site, host) {
    const open = host.querySelector('.rs-chip-input');
    if (open) { open.focus(); return; }
    const input = document.createElement('input');
    input.type = 'text'; input.className = 'rs-chip-input'; input.maxLength = st.maxAlias; input.autocomplete = 'off';
    input.placeholder = t('main.rsChipPlaceholder'); input.setAttribute('aria-label', t('main.rsAddAlias', { site: site.code })); input.setAttribute('data-help-key', 'rsChipInput');
    let busy = false;
    input.addEventListener('keydown', async (event) => {
        if (event.key === 'Escape') { input.remove(); return; }
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const value = input.value.trim();
        if (busy) return;
        if (!value) { input.remove(); return; }
        busy = true;
        try { await addAlias(site.code, value); input.remove(); Dashboard.showToast(t('main.rsAdded', { alias: value, site: site.code }), 'success'); await refresh(); } catch (err) { busy = false; Dashboard.showToast(errorText(err), 'error'); input.focus(); }
    });
    input.addEventListener('blur', () => { if (!busy && !input.value.trim()) input.remove(); });
    host.insertBefore(input, host.querySelector('.rs-chip-add'));
    input.focus();
}
async function removeAlias(site, alias) {
    if (!(await Dashboard.confirm(t('main.rsRemoveConfirm', { alias: alias.alias, site: site.code })))) return;
    try { await api('DELETE', `${API}/aliases/${alias.id}`); Dashboard.showToast(t('main.rsRemoved', { alias: alias.alias, site: site.code }), 'success'); await refresh(); } catch (err) { Dashboard.showToast(errorText(err), 'error'); }
}

// ---- la barra de la tabla: «＋ Agregar relación» e «Importar» ----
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
    if (st.canImport && !toolbar.querySelector('#rs-import-btn')) toolbar.prepend(make('rs-import-btn', 'bx-import', 'main.rsImport', 'rsImport', openImport));
    if (st.canAdd && !toolbar.querySelector('#rs-new-btn')) toolbar.prepend(make('rs-new-btn', 'bx-plus', 'main.rsNew', 'rsNew', openNew));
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
    text.textContent = t('main.rsNotice', { n: d.unrelatedTotal || list.length, codes: more > 0 ? `${shown}…` : shown }) + (d.truncated ? ` ${t('main.rsNoticePartial', { scanned: d.scanned, total: d.total })}` : '');
    box.append(icon, text);
    if (st.canAdd) {
        const go = document.createElement('button');
        go.type = 'button'; go.className = 'btn'; go.setAttribute('data-help-key', 'rsRelate'); go.textContent = t('main.rsRelate');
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
const siteOptions = (selected) => st.sites.filter((s) => s.status !== 'inactive' || s.aliases.length).map((s) => `<option value="${esc(s.code)}"${s.code === selected ? ' selected' : ''}>${esc(s.code)}${s.sucursal ? ` — ${esc(s.sucursal)}` : ''}</option>`).join('');

// «＋ Agregar relación»: elige el sitio y escribe cómo lo nombran sus reportes
function openNew() {
    modal(`<h3>${esc(t('main.rsNew'))}</h3>
        <p class="admin-hint">${esc(t('main.rsNewHint'))}</p>
        <label for="rs-n-site">${esc(t('main.colRsSitio'))}</label>
        <select id="rs-n-site" data-help-key="rsNewSite"><option value="">—</option>${siteOptions('')}</select>
        <label for="rs-n-alias">${esc(t('main.rsNewAlias'))}</label>
        <input type="text" id="rs-n-alias" data-help-key="rsNewAlias" maxlength="${st.maxAlias}" autocomplete="off">
        <p class="admin-error" id="rs-n-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-rs-go data-help-key="rsNewGo">${esc(t('main.rsNewGo'))}</button><button type="button" class="btn btn-secondary" data-rs-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#rs-n-error');
        const go = overlay.querySelector('[data-rs-go]');
        const submit = async () => {
            const siteCode = overlay.querySelector('#rs-n-site').value; const alias = overlay.querySelector('#rs-n-alias').value;
            if (!siteCode) { err.textContent = t('main.rsErr_SR_SITE_NOT_FOUND'); err.hidden = false; return; }
            go.disabled = true;
            try { await addAlias(siteCode, alias); close(); Dashboard.showToast(t('main.rsAdded', { alias: alias.trim(), site: siteCode }), 'success'); await refresh(); } catch (e) { go.disabled = false; err.textContent = errorText(e); err.hidden = false; }
        };
        go.addEventListener('click', submit);
        overlay.querySelector('#rs-n-alias').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); submit(); } });
    });
}

// «Relacionarlos»: cada código detectado al sitio que se elija (los que se dejan sin elegir no se tocan)
function openRelate() {
    const list = (st.detected && st.detected.available && st.detected.unrelated) || [];
    if (!list.length) return;
    const rows = list.map((u, i) => `<tr><td><strong>${esc(u.code)}</strong></td><td class="col-num">${esc(u.rows)}</td><td>${esc(u.analyses.map((a) => a.name).join(', '))}</td>
        <td><select data-rs-pick="${i}" data-help-key="rsRelateSite" aria-label="${esc(t('main.rsRelateSiteFor', { code: u.code }))}"><option value="">${esc(t('main.rsRelateSkip'))}</option>${siteOptions('')}</select></td></tr>`).join('');
    modal(`<h3>${esc(t('main.rsRelate'))}</h3>
        <p class="admin-hint">${esc(t('main.rsRelateHint'))}</p>
        <div class="rs-scroll"><table class="rs-mini"><thead><tr><th>${esc(t('main.rsRelateCode'))}</th><th>${esc(t('main.rsRelateRows'))}</th><th>${esc(t('main.rsRelateAnalyses'))}</th><th>${esc(t('main.colRsSitio'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="admin-error" id="rs-r-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-rs-go data-help-key="rsRelateGo">${esc(t('main.rsRelateGo'))}</button><button type="button" class="btn btn-secondary" data-rs-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const err = overlay.querySelector('#rs-r-error');
        const go = overlay.querySelector('[data-rs-go]');
        go.addEventListener('click', async () => {
            const items = [...overlay.querySelectorAll('[data-rs-pick]')].filter((s) => s.value).map((s) => ({ alias: list[Number(s.dataset.rsPick)].code, siteCode: s.value }));
            if (!items.length) { err.textContent = t('main.rsErr_SR_NOTHING_TO_ADD'); err.hidden = false; return; }
            go.disabled = true;
            try {
                const out = await api('POST', `${API}/aliases/bulk`, { items });
                close();
                Dashboard.showToast(t(out.skipped ? 'main.rsRelatedSome' : 'main.rsRelated', { n: out.added, skipped: out.skipped }), out.skipped ? 'warning' : 'success');
                await refresh();
            } catch (e) { go.disabled = false; err.textContent = errorText(e); err.hidden = false; }
        });
    });
}

// «Importar de «Relación Sitios»»: un registro ya cargado con una columna de abreviaturas y otra del sitio. Antes de guardar se ve qué se agrega y qué NO coincide.
async function openImport() {
    let sources = [];
    try { sources = (await api('GET', `${API}/import-sources?lang=${Dashboard.lang === 'en' ? 'en' : 'es'}`)).registries || []; } catch (err) { Dashboard.showToast(errorText(err), 'error'); return; }
    if (!sources.length) {
        modal(`<h3>${esc(t('main.rsImport'))}</h3><p class="admin-hint">${esc(t('main.rsImportNoSources'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-rs-close>${esc(t('main.regCancel'))}</button></div>`, () => {});
        return;
    }
    const regOptions = sources.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('');
    modal(`<h3>${esc(t('main.rsImport'))}</h3>
        <p class="admin-hint">${esc(t('main.rsImportHint'))}</p>
        <label for="rs-i-reg">${esc(t('main.rsImportRegistry'))}</label>
        <select id="rs-i-reg" data-help-key="rsImportRegistry">${regOptions}</select>
        <div class="rs-two">
            <div><label for="rs-i-alias">${esc(t('main.rsImportAliasCol'))}</label><select id="rs-i-alias" data-help-key="rsImportAlias"></select></div>
            <div><label for="rs-i-site">${esc(t('main.rsImportSiteCol'))}</label><select id="rs-i-site" data-help-key="rsImportSite"></select></div>
        </div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-rs-preview data-help-key="rsImportPreview">${esc(t('main.rsImportPreview'))}</button></div>
        <div id="rs-i-result" class="rs-result" hidden></div>
        <p class="admin-error" id="rs-i-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-rs-go data-help-key="rsImportGo" disabled>${esc(t('main.rsImportGo', { n: 0 }))}</button><button type="button" class="btn btn-secondary" data-rs-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const reg = overlay.querySelector('#rs-i-reg'); const aliasSel = overlay.querySelector('#rs-i-alias'); const siteSel = overlay.querySelector('#rs-i-site');
        const result = overlay.querySelector('#rs-i-result'); const err = overlay.querySelector('#rs-i-error');
        const go = overlay.querySelector('[data-rs-go]'); const previewBtn = overlay.querySelector('[data-rs-preview]');
        const current = () => sources[Number(reg.value)];
        const body = () => ({ registry: current().key, aliasCol: aliasSel.value, siteCol: siteSel.value, lang: Dashboard.lang === 'en' ? 'en' : 'es' });
        const reset = () => { result.hidden = true; result.textContent = ''; err.hidden = true; go.disabled = true; go.textContent = t('main.rsImportGo', { n: 0 }); };
        const fillColumns = () => {
            const cols = current().columns.map((c) => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join('');
            aliasSel.innerHTML = cols; siteSel.innerHTML = cols;
            // por omisión: la primera columna es la abreviatura y la segunda el sitio (lo más común en un archivo de dos columnas); si una se llama «sitio», esa es la del sitio
            const names = current().columns.map((c) => String(c.label).toLowerCase());
            const siteAt = names.findIndex((n) => /sitio|site|c[oó]digo|code/.test(n));
            siteSel.selectedIndex = siteAt >= 0 ? siteAt : Math.min(1, names.length - 1);
            aliasSel.selectedIndex = siteSel.selectedIndex === 0 ? Math.min(1, names.length - 1) : 0;
            reset();
        };
        reg.addEventListener('change', fillColumns); aliasSel.addEventListener('change', reset); siteSel.addEventListener('change', reset);
        fillColumns();
        previewBtn.addEventListener('click', async () => {
            reset(); previewBtn.disabled = true;
            try {
                const out = await api('POST', `${API}/import/preview`, body());
                renderPreview(result, out);
                go.disabled = !out.willAdd; go.textContent = t('main.rsImportGo', { n: out.willAdd });
            } catch (e) { err.textContent = errorText(e); err.hidden = false; } finally { previewBtn.disabled = false; }
        });
        go.addEventListener('click', async () => {
            go.disabled = true;
            try {
                const out = await api('POST', `${API}/import`, body());
                close();
                Dashboard.showToast(t('main.rsImported', { n: out.added, notAdded: out.notAdded }), 'success');
                await refresh();
            } catch (e) { go.disabled = false; err.textContent = errorText(e); err.hidden = false; }
        });
    });
}
function renderPreview(box, out) {
    const c = out.counts;
    const lines = [
        t('main.rsPreviewTotal', { n: out.total }),
        t('main.rsPreviewAdd', { n: out.willAdd }),
        c.already || c.ownCode ? t('main.rsPreviewAlready', { n: (c.already || 0) + (c.ownCode || 0) }) : '',
        out.problemsTotal ? t('main.rsPreviewProblems', { n: out.problemsTotal }) : '',
        out.truncated ? t('main.rsPreviewTruncated') : '',
    ].filter(Boolean);
    let html = `<ul class="rs-summary">${lines.map((l, i) => `<li${i === 3 ? ' class="rs-warn"' : ''}>${esc(l)}</li>`).join('')}</ul>`;
    if (out.problems.length) {
        html += `<p class="admin-hint">${esc(t('main.rsPreviewNoMatchTitle'))}</p><div class="rs-scroll"><table class="rs-mini"><thead><tr><th>${esc(t('main.rsPreviewRow'))}</th><th>${esc(t('main.rsImportAliasCol'))}</th><th>${esc(t('main.rsImportSiteCol'))}</th><th>${esc(t('main.rsPreviewReason'))}</th></tr></thead><tbody>`
            + out.problems.map((p) => `<tr><td class="col-num">${esc(p.row)}</td><td>${esc(p.alias) || '—'}</td><td>${esc(p.site) || '—'}</td><td>${esc(REASONS.includes(p.reason) ? t(`main.rsReason_${p.reason}`) : p.reason)}</td></tr>`).join('')
            + `</tbody></table></div>`;
        if (out.problemsTotal > out.problems.length) html += `<p class="admin-hint">${esc(t('main.rsPreviewMore', { n: out.problemsTotal - out.problems.length }))}</p>`;
    }
    if (out.sample.length) html += `<p class="admin-hint">${esc(t('main.rsPreviewSample', { n: out.sample.length }))}: ${out.sample.slice(0, 12).map((s) => `<span class="rs-chip">${esc(s.alias)} → ${esc(s.siteCode)}</span>`).join(' ')}${out.sample.length > 12 ? '…' : ''}</p>`;
    box.innerHTML = html; box.hidden = false;
}
})();
