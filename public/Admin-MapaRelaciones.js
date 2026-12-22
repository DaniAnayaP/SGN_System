// ---------------------------------------------------------------------------
// Configuración SaaS › Desarrollo Web › «Mapa de relaciones» (Daniel, 2026-12-22; Registro del sistema PIEZA 4, marco 5 de la maqueta): cómo se relaciona todo el sistema, en dos partes y SOLO PARA MIRAR (aquí no se guarda nada):
//   1) El MAPA GENERAL: tres columnas (SGN · cliente contratado · persona) con flechas numeradas y su leyenda en palabras de todos los días. Se dibuja aquí mismo en SVG, sin librerías; si no cabe, se desplaza DENTRO de su cuadro.
//   2) La CADENA POR SERVICIO: una tabla estándar con cada servicio de UMBRAL (App 2): su interruptor global, la pantalla de SGN donde se administra, su Base de datos y su Cobro, si deja huella en Actividad y en el Calendario,
//      si tiene Modo ayuda y si está listo. Todo se calcula en el servidor de las fuentes reales (GET /api/admin/dev-map → endDevMapAdmin.js / endDevMapDb.js); aquí solo se pinta.
// «Actualizar» (POST /api/admin/dev-map/refresh) pide el cálculo de nuevo; sin la hoja «Ver y actualizar el cálculo» (saas-dev-map › tabla::a0) el botón se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual.
// El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/dev-map';
const TABLE_KEY = 'cadena-servicios';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['service', 'switch', 'admin', 'db', 'charge', 'activity', 'calendar', 'help', 'ready'];
const SWITCH_ICONS = { off: 'bx-power-off', closed_all: 'bx-lock-alt', open_all: 'bx-lock-open-alt', trial: 'bx-time-five' };
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { rows: [], can: {}, computedAt: '', ageSeconds: 0, fetchedAt: 0, busy: false };

async function call(method, path) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : '{}' });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function showError(text) { const box = $('mp-error'); box.textContent = text || ''; box.hidden = !text; }

// ---- el mapa general (SVG) -----------------------------------------------------------------------------------------------------------------------------
const NODE_W = 270;
const COL_X = [20, 325, 630];
const COLS = ['mapColSgn', 'mapColClient', 'mapColPerson'];
const NODES = [
    { c: 0, y: 44, h: 54, key: 'mapNodeWeb' }, { c: 0, y: 130, h: 54, key: 'mapNodeAppSaas' }, { c: 0, y: 240, h: 70, key: 'mapNodeTree' },
    { c: 1, y: 44, h: 54, key: 'mapNodeClientWeb' }, { c: 1, y: 130, h: 54, key: 'mapNodeApp1' }, { c: 1, y: 240, h: 70, key: 'mapNodeClientAdmin' },
    { c: 2, y: 44, h: 54, key: 'mapNodeApp2' }, { c: 2, y: 130, h: 54, key: 'mapNodeCode' }, { c: 2, y: 240, h: 70, key: 'mapNodeEndClients' },
];
// Las flechas del modelo: end = punta al final, both = punta en los dos extremos, plain = solo línea; n = número de la leyenda (0 = sin número)
const ARROWS = [
    { d: 'M155 98 L155 130', both: true, n: 1, bx: 177, by: 114 },
    { d: 'M290 275 L308 275 L308 71', plain: true },
    { d: 'M308 71 L325 71', n: 2, bx: 308, by: 190 },
    { d: 'M308 157 L325 157' },
    { d: 'M460 240 L460 184', n: 3, bx: 482, by: 212 },
    { d: 'M460 98 L460 130', both: true, n: 3, bx: 482, by: 114 },
    { d: 'M765 98 L765 130', n: 4, bx: 787, by: 114 },
    { d: 'M630 157 L595 157', n: 4, bx: 612, by: 140 },
    { d: 'M900 275 L912 275 L912 71 L900 71', n: 4, bx: 912, by: 170 },
];
function wrapText(text, max) {
    const lines = [];
    let line = '';
    String(text).split(/\s+/).forEach((word) => {
        if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; } else { line = line ? `${line} ${word}` : word; }
    });
    if (line) lines.push(line);
    return lines;
}
function mapSvg() {
    const parts = [];
    parts.push('<defs><marker id="mp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z"></path></marker></defs>');
    COLS.forEach((key, i) => { parts.push(`<text class="mp-col-title" x="${COL_X[i] + NODE_W / 2}" y="24" text-anchor="middle">${esc(t(`admin.${key}`))}</text>`); });
    NODES.forEach((n) => {
        const x = COL_X[n.c];
        const lines = wrapText(t(`admin.${n.key}`), 33);
        const first = n.y + n.h / 2 - ((lines.length - 1) * 16) / 2 + 5;
        const tspans = lines.map((l, i) => `<tspan x="${x + NODE_W / 2}" y="${first + i * 16}">${esc(l)}</tspan>`).join('');
        parts.push(`<g class="mp-node"><rect x="${x}" y="${n.y}" width="${NODE_W}" height="${n.h}" rx="10"></rect><text text-anchor="middle">${tspans}</text></g>`);
    });
    ARROWS.forEach((a) => { parts.push(`<path class="mp-arrow${a.plain ? '' : ' mp-end'}${a.both ? ' mp-both' : ''}" d="${a.d}"></path>`); });
    ARROWS.filter((a) => a.n).forEach((a) => { parts.push(`<g class="mp-num"><circle cx="${a.bx}" cy="${a.by}" r="11"></circle><text x="${a.bx}" y="${a.by + 5}" text-anchor="middle">${a.n}</text></g>`); });
    return `<svg class="mp-svg" viewBox="0 0 930 330" role="img" aria-label="${esc(t('admin.mapGeneralTitle'))}" xmlns="http://www.w3.org/2000/svg"><title>${esc(t('admin.mapGeneralTitle'))}</title>${parts.join('')}</svg>`;
}
function renderMap() { $('mp-box').innerHTML = mapSvg(); }

// ---- la hora del último cálculo ---------------------------------------------------------------------------------------------------------------------
function agoText() {
    const s = Math.max(0, (state.ageSeconds || 0) + Math.round((Date.now() - state.fetchedAt) / 1000));
    if (s < 5) return t('admin.devAgoNow');
    if (s < 60) return t('admin.devAgoSeconds', { n: s });
    if (s < 3600) return t('admin.devAgoMinutes', { n: Math.floor(s / 60) });
    return t('admin.devAgoHours', { n: Math.floor(s / 3600) });
}
function renderCalc() {
    $('mp-calc').textContent = state.computedAt ? t('admin.devLastCalc', { when: agoText() }) : '—';
    const btn = $('mp-refresh');
    const locked = !state.can.refresh;
    btn.disabled = locked || state.busy;
    const label = locked ? `${t('admin.devRefresh')} · ${t('admin.devRefreshLocked')}` : t('admin.devRefresh');
    btn.title = label;
    btn.setAttribute('aria-label', label);
}

// ---- la tabla: cadena por servicio ---------------------------------------------------------------------------------------------------------------------
const st = (cls, icon, text) => `<span class="mp-st ${cls}"><i class="bx ${icon}" aria-hidden="true"></i><span>${esc(text)}</span></span>`;
const yesNo = (v) => (v ? st('mp-ok', 'bx-check-circle', t('admin.mapYes')) : st('mp-no', 'bx-x-circle', t('admin.mapNo')));
const pad = (n) => String(n).padStart(2, '0');
function cell(col, html, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.innerHTML = html;
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento del cálculo.
function systemCells() {
    const d = state.computedAt ? new Date(state.computedAt) : null;
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const values = { colSysEmpresa: 'SGN', colSysArea: t('menu.saasConfig'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasDevMap'), colSysCentroCostos: '' };
    if (d && !Number.isNaN(d.getTime())) {
        const start = new Date(d.getFullYear(), 0, 1);
        const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
        Object.assign(values, {
            colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
            colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
        });
    }
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, esc(values[key] || '—'), 'col-system'));
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = r.svc;
    const admin = !r.admin ? st('mp-no', 'bx-minus-circle', t('admin.mapNone'))
        : (r.admin.missing ? st('mp-bad', 'bx-error', t('admin.mapAdminMissing')) : st('mp-ok', 'bx-check-circle', t(r.admin.labelKey)));
    const calendar = r.calendar ? st('mp-ok', 'bx-check-circle', t(`admin.mapCal_${r.calendar}`)) : st('mp-no', 'bx-x-circle', t('admin.mapCal_none'));
    const help = r.help === null || r.help === undefined ? st('mp-na', 'bx-minus-circle', t('admin.mapNA')) : (r.help > 0 ? st('mp-ok', 'bx-check-circle', t('admin.mapHelpN', { n: r.help })) : st('mp-warn', 'bx-error-circle', t('admin.mapHelpNone')));
    tr.append(...systemCells(),
        cell('service', `<strong>${esc(t(`admin.mapSvc_${r.svc}`))}</strong>`),
        cell('switch', st(r.switchState === 'off' ? 'mp-warn' : 'mp-ok', SWITCH_ICONS[r.switchState] || 'bx-minus-circle', t(`admin.mapSwitch_${r.switchState}`))),
        cell('admin', admin), cell('db', yesNo(r.db)), cell('charge', yesNo(r.charge)),
        cell('activity', r.activity ? st('mp-ok', 'bx-check-circle', t('admin.mapActivityIn', { cat: r.activity })) : st('mp-no', 'bx-x-circle', t('admin.mapNo'))),
        cell('calendar', calendar), cell('help', help),
        cell('ready', r.ready ? st('mp-ok', 'bx-rocket', t('admin.mapReadyYes')) : st('mp-warn', 'bx-time-five', t('admin.mapReadyNo'))));
    return tr;
}
const getTbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
function ensureEmptyState(tbody) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = t('admin.mapEmpty');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.rows.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.rows.forEach((row) => fragment.appendChild(buildRow(row)));
    tbody.appendChild(fragment);
    applyFilters();
    window.dispatchEvent(new Event('resize'));
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        if (!text) { tr.hidden = false; return; }
        const haystack = SEARCH_COLUMNS.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.rows = out.rows || [];
    state.can = out.can || {};
    state.computedAt = out.computedAt || '';
    state.ageSeconds = out.ageSeconds || 0;
    state.fetchedAt = Date.now();
    showError('');
    renderCalc();
    renderTable();
}
async function load() {
    try { apply(await call('GET', API)); } catch (err) { showError(err.status === 403 ? t('admin.devNoView') : t('admin.devCalcError')); renderCalc(); }
}
async function refresh() {
    if (state.busy || !state.can.refresh) return;
    state.busy = true;
    renderCalc();
    $('mp-calc').textContent = t('admin.devRefreshing');
    try {
        const out = await call('POST', `${API}/refresh`);
        apply(out);
        $('mp-status').textContent = out.recalculated ? t('admin.devRefreshed') : t('admin.devRefreshSoon');
    } catch (err) {
        showError(err.status === 403 && err.body && err.body.code === 'FORBIDDEN' ? t('admin.devRefreshLocked') : (err.status === 429 ? (err.body.message || t('admin.devCalcError')) : t('admin.devCalcError')));
    } finally {
        state.busy = false;
        renderCalc();
    }
}

function wire() {
    $('mp-refresh').addEventListener('click', refresh);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    setInterval(() => { if (state.computedAt) renderCalc(); }, 20000);
    document.addEventListener('dashboard:language-changed', () => { renderMap(); renderCalc(); renderTable(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-mapa-relaciones-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderMap();
        await load();
    } catch (err) {
        console.error('Relations map screen failed to initialize:', err);
    }
})();
})();
