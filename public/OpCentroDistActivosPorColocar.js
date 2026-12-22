// ---------------------------------------------------------------------------
// Operaciones › C. Distribución › Activos por colocar (solo lectura). Daniel (2026-12-02): «cuando un activo no esté asignado en algún lugar del Layout, nos quede ahí solo lo que tenga pendiente por asignar».
// La lista es del SITIO elegido arriba (el Layout es del sitio): los activos de Alta Activos que aparecen en su Layout y todavía no están colocados en él, en dos pestañas:
//   · «Listos para colocar»: completos, autorizados para usarse y (si van sobre una huella) con medidas; cada renglón dice desde cuándo está listo y cuántos días lleva sin colocarse (desde 7 días, en ámbar).
//     «Colocar en el Layout» abre el Layout ya en Editar, en el paso Activos (o Sensores), con la ventana de colocar abierta, el tipo y el modelo elegidos y la pieza marcada: solo falta elegir la huella.
//   · «Aún no listos»: lo que les falta (datos, autorización de uso, medidas); «Ir a Alta Activos» lleva a terminarlos.
// Nada se escribe aquí. Lo manda el servidor (GET /api/business/fixed-assets/to-place) con la MISMA regla de la ventana «Colocar activos» del Layout. El contador rojo de la barra lateral (Dashboard.js) usa la misma ruta.
// ---------------------------------------------------------------------------
(function () {
const TABLE_KEY = 'activos-por-colocar';
const ACTIVE_PAGE = 'cat-operaciones-centro-dist-activos-por-colocar';
const API = '/api/business/fixed-assets/to-place';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const COLUMN_COUNT = SYSTEM_COLUMN_KEYS.length + 9 + 1;
const STATE_ICON = { ready: 'bx-check-circle', missing: 'bx-error-circle', auth: 'bx-time-five', editing: 'bx-edit-alt', dims: 'bx-ruler' };
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
let data = null; // lo último que mandó el servidor
let tab = 'ready';
let loadToken = 0;
let timer = null;
let lastSite = null;

async function api(path) {
    const res = await fetch(path, { credentials: 'include', cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(body.message || 'request failed'); err.status = res.status; err.body = body; throw err; }
    return body;
}

// ---- textos de cada renglón ------------------------------------------------------------------------------------------------------------------------------
const localDay = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const dateText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale(), { dateStyle: 'medium' }); };
// los días que lleva listo sin colocarse, contados en el calendario de quien mira (hoy = 0)
function daysWaiting(iso) {
    const from = localDay(iso);
    if (!from) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.round((today - from) / 86400000));
}
const daysLabel = (n) => (n === 0 ? t('main.apcToday') : t(n === 1 ? 'main.apcDaysOne' : 'main.apcDaysMany', { n }));
const sizeText = (a) => (a.kind === 'sensor' ? '' : (a.length > 0 && a.depth > 0 && a.height > 0 ? `${a.length} × ${a.depth} × ${a.height}` : ''));
const missingText = (a) => (a.missing || []).map((k) => (k === 'photos' ? t('main.assetFaltaFotos', { n: a.photoCount || 0 }) : t(`main.assetFalta_${k}`))).join(', ');
const stateText = (a) => (a.reason === 'missing' ? t('main.apcStateMissing', { falta: missingText(a) }) : t(`main.apcState_${a.reason}`));
const kindText = (a) => (a.kind === 'sensor' ? t('main.apcKindSensor') : '');

// ---- la tabla -----------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function stateCell(a) {
    const td = document.createElement('td');
    td.dataset.col = 'colApcEstado';
    td.setAttribute('data-help-key', 'apcState');
    const chip = document.createElement('span');
    chip.className = `apc-chip apc-chip-${a.reason}`;
    const icon = document.createElement('i');
    icon.className = `bx ${STATE_ICON[a.reason] || 'bx-info-circle'}`;
    icon.setAttribute('aria-hidden', 'true');
    const word = document.createElement('span');
    word.textContent = stateText(a);
    chip.append(icon, word);
    td.appendChild(chip);
    return td;
}
function daysCell(a) {
    const td = document.createElement('td');
    td.dataset.col = 'colApcDias';
    td.setAttribute('data-help-key', 'apcDays');
    const n = a.reason === 'ready' ? daysWaiting(a.readySince) : null;
    if (n === null) { td.textContent = '—'; return td; }
    const late = n >= (data.amberDays || 7);
    const span = document.createElement('span');
    span.className = `apc-days${late ? ' is-late' : ''}`;
    if (late) { const icon = document.createElement('i'); icon.className = 'bx bx-time-five'; icon.setAttribute('aria-hidden', 'true'); span.appendChild(icon); }
    span.appendChild(document.createTextNode(daysLabel(n)));
    if (late) span.title = t('main.apcLateHint', { n: data.amberDays || 7 });
    td.appendChild(span);
    return td;
}
function lockedBtn(btn, why) {
    btn.classList.add('is-locked');
    btn.setAttribute('aria-disabled', 'true');
    btn.title = why;
    btn.addEventListener('click', (event) => { event.preventDefault(); Dashboard.showToast(why, 'info'); });
}
function actionsCell(a) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions apc-actions';
    if (a.reason === 'ready') {
        const btn = document.createElement('a');
        btn.className = 'btn btn-small apc-place-btn';
        btn.setAttribute('data-help-key', 'apcPlace');
        btn.href = `OpCentroDistLayout.html?place=${encodeURIComponent(a.id)}`;
        btn.innerHTML = '<i class="bx bx-location-plus" aria-hidden="true"></i>';
        const word = document.createElement('span');
        word.textContent = t('main.apcPlaceBtn');
        btn.appendChild(word);
        const can = a.kind === 'sensor' ? data.layout.canPlaceSensors : data.layout.canPlaceAssets;
        if (!data.hasLayout) lockedBtn(btn, t('main.apcNoLayout'));
        else if (!data.layout.canOpen) lockedBtn(btn, t('main.apcLockedLayout'));
        else if (!can) lockedBtn(btn, t('main.apcLockedEdit'));
        td.appendChild(btn);
    } else {
        const link = document.createElement('a');
        link.className = 'btn btn-secondary btn-small apc-alta-btn';
        link.setAttribute('data-help-key', 'apcHelpGoAlta');
        link.href = 'OpCentroDistAltaActivos.html';
        link.innerHTML = '<i class="bx bx-buildings" aria-hidden="true"></i>';
        const word = document.createElement('span');
        word.textContent = t('main.apcGoAlta');
        link.appendChild(word);
        if (!data.canSeeAlta) lockedBtn(link, t('main.apcLockedAlta'));
        td.appendChild(link);
    }
    const historyBtn = document.createElement('button');
    historyBtn.type = 'button';
    historyBtn.className = 'admin-icon-btn';
    historyBtn.setAttribute('data-help-key', 'changeHistory');
    historyBtn.setAttribute('aria-label', t('main.changeHistoryTitleRecord'));
    historyBtn.title = t('main.changeHistoryTitleRecord');
    historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    historyBtn.addEventListener('click', () => Dashboard.openChangeHistory('alta-activos', a.id)); // el historial es el del activo (Alta Activos): aquí no se cambia nada
    td.appendChild(historyBtn);
    return td;
}
function buildRow(a) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(a.id);
    const code = document.createElement('td');
    code.dataset.col = 'colApcCodigo';
    code.setAttribute('data-help-key', 'apcCode');
    const b = document.createElement('b');
    b.textContent = a.code;
    code.appendChild(b);
    if (a.kind === 'sensor') { const small = document.createElement('small'); small.className = 'apc-kind'; small.textContent = kindText(a); code.append(document.createElement('br'), small); }
    tr.append(
        ...SYSTEM_COLUMN_KEYS.map((key) => cell(key, a[key], 'col-system')),
        code, cell('colApcTipo', a.typeName), cell('colApcModelo', a.modelLabel), cell('colApcSerie', a.serialNumber), cell('colApcClasificacion', a.className), cell('colApcMedidas', sizeText(a)),
        stateCell(a), cell('colApcListoDesde', a.reason === 'ready' ? dateText(a.readySince) : ''), daysCell(a), actionsCell(a),
    );
    return tr;
}
const getTbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
function emptyRow(textKey) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = COLUMN_COUNT;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = t(textKey);
    td.appendChild(inner);
    tr.appendChild(td);
    return tr;
}
const searchText = () => (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
const haystack = (a) => [a.code, a.typeName, a.modelLabel, a.serialNumber, a.className, kindText(a), stateText(a), sizeText(a), a.colSysFecha].filter(Boolean).join(' ').toLowerCase();
function currentList() {
    if (!data) return [];
    const list = tab === 'ready' ? data.ready : data.notReady;
    const text = searchText();
    return text ? list.filter((a) => SearchSyntax.matches('contains', text, haystack(a))) : list;
}
function redraw() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const list = currentList();
    list.forEach((a) => tbody.appendChild(buildRow(a)));
    if (!list.length) {
        const searching = !!searchText() && data && (tab === 'ready' ? data.ready : data.notReady).length;
        tbody.appendChild(emptyRow(searching ? 'main.emptyStateText' : (data && data.hasLayout === false && !data.noCenter && !data.counts.ready && !data.counts.notReady ? 'main.apcEmptyNoLayout' : (tab === 'ready' ? 'main.apcEmptyReady' : 'main.apcEmptyNotReady'))));
    }
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
}

// ---- encabezado, avisos y pestañas -----------------------------------------------------------------------------------------------------------
function setNotice(textKey, { layoutLink = false } = {}) {
    const box = document.getElementById('apc-notice');
    if (!textKey) { box.hidden = true; return; }
    document.getElementById('apc-notice-text').textContent = t(textKey);
    document.getElementById('apc-notice-link').hidden = !layoutLink;
    box.hidden = false;
}
function updateCounts() {
    document.getElementById('apc-count-ready').textContent = String(data ? data.counts.ready : 0);
    document.getElementById('apc-count-notready').textContent = String(data ? data.counts.notReady : 0);
    // el contador de la barra lateral se pone al día con lo que ya se leyó aquí
    document.dispatchEvent(new CustomEvent('sgn:apc-count', { detail: { ready: data ? data.counts.ready : 0, siteCode: data ? data.site.code : '' } }));
}
function setTab(next) {
    tab = next;
    document.querySelectorAll('[data-apc-tab]').forEach((btn) => {
        const on = btn.dataset.apcTab === tab;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
        btn.tabIndex = on ? 0 : -1;
    });
    redraw();
    window.dispatchEvent(new Event('resize'));
}
document.getElementById('apc-tabs')?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-apc-tab]');
    if (btn) setTab(btn.dataset.apcTab);
});
document.getElementById('apc-tabs')?.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const tabs = [...document.querySelectorAll('[data-apc-tab]')];
    const next = tabs[(tabs.findIndex((b) => b.classList.contains('on')) + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    setTab(next.dataset.apcTab);
    next.focus();
});

// ---- cargar ------------------------------------------------------------------------------------------------------------------------------------------------
function showNoData(noticeKey, siteLabel) {
    data = null;
    lastSite = null;
    updateCounts();
    document.getElementById('apc-site').hidden = true;
    Dashboard.setBreadcrumbSuffix(siteLabel || '');
    setNotice(noticeKey);
    getTbody().innerHTML = '';
    getTbody().appendChild(emptyRow('main.apcEmptyNoSite'));
}
async function load({ quiet = false } = {}) {
    const token = ++loadToken;
    const siteCode = Dashboard.getSingleSelectedSiteCode();
    if (!siteCode) { showNoData(Dashboard.getAvailableSiteCount() ? 'main.apcChooseSite' : 'main.apcNoSites'); return; }
    try {
        const body = await api(`${API}?siteCode=${encodeURIComponent(siteCode)}`);
        if (token !== loadToken) return; // llegó otra lectura después de esta
        data = body;
        const label = document.getElementById('apc-site');
        label.hidden = false;
        label.textContent = t('main.apcSiteLine', { sitio: body.site.label || body.site.code });
        Dashboard.setBreadcrumbSuffix(body.site.label || body.site.code);
        if (body.noCenter) setNotice('main.apcNoCenter');
        else if (!body.hasLayout) setNotice('main.apcNoLayout', { layoutLink: body.layout.canOpen });
        else setNotice('');
        lastSite = siteCode;
        updateCounts();
        redraw();
    } catch (err) {
        if (token !== loadToken) return;
        console.error('Activos por colocar: failed to load records', err);
        if (!quiet) Dashboard.showToast(t('main.apcLoadError'), 'error');
        if (err.status === 404 && err.body && err.body.code === 'SITE_NOT_FOUND') showNoData('main.apcSiteGone');
    }
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', redraw);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', redraw);
document.addEventListener('sgn:cost-centers-changed', () => { if (Dashboard.getSingleSelectedSiteCode() !== lastSite) load(); });
document.addEventListener('dashboard:language-changed', () => setTimeout(() => { if (data) { updateCounts(); redraw(); } }, 800));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: ACTIVE_PAGE });
        if (!role) return;
        await load();
        if (Dashboard.ensureColumnMinWidth) [['colApcCodigo', 110], ['colApcTipo', 170], ['colApcModelo', 230], ['colApcSerie', 150], ['colApcClasificacion', 170], ['colApcMedidas', 150], ['colApcEstado', 400], ['colApcListoDesde', 140], ['colApcDias', 140], ['actions', 280]].forEach(([col, px]) => Dashboard.ensureColumnMinWidth(TABLE_KEY, col, px));
        timer = setInterval(() => { if (!document.hidden) load({ quiet: true }); }, 60000); // el Layout y Alta Activos se mueven todo el día: se vuelve a leer cada minuto
    } catch (err) {
        console.error('Activos por colocar failed to initialize:', err);
    }
})();
})();
