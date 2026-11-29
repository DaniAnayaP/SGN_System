// ---------------------------------------------------------------------------
// Servicio a Cliente › Apps Nuestros Clientes (lado SaaS): el inicio de sesión PERSONALIZADO de cada cliente, para computadora y para el celular. Una fila por cliente (que no esté inactivo): qué tiene en cada canal (el de siempre o uno
// personalizado), su clave y su estado. «Personalizar» crea su inicio y abre el editor: controles a la izquierda (dónde se usa, marca, fondo, textos y qué se muestra) y la vista previa de computadora y celular a la derecha, que cambia al
// momento. Lo que se edita es un BORRADOR; «Publicar» lo pone en el inicio de verdad. Lo que se deja vacío (logo, colores) toma lo de Diseño de Compañía del cliente. La clave del cliente es la dirección (…/c/<clave>) y el código de empresa de la
// app; se puede cambiar (el enlace y el código ya entregados dejan de valer). Cada botón se da en el árbol de accesos de la cuenta (Equipo SaaS). Rutas en server.js (/api/admin/client-logins). Trae las 13 columnas de Control Interno.
// Pieza 1: la pantalla y sus datos; la dirección pública /c/<clave> y la app del celular son las piezas siguientes.
// ---------------------------------------------------------------------------

// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const TABLE_KEY = 'apps-clientes-saas';
const API = '/api/admin/client-logins';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['client', 'web', 'app', 'slug', 'status'];
const MAX_LOGO_BYTES = 350 * 1024;
const MAX_IMAGE_BYTES = 700 * 1024;
const FALLBACK_PRIMARY = '#3a4bc9'; // el azul del inicio de siempre, si la compañía no tiene colores
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const stamp = (at) => { const d = new Date(`${String(at).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const state = { rows: [], can: {}, editor: null };

// ---- la lista --------------------------------------------------------------------------------------------------------------------------------------------
const stateChip = (status) => `<span class="exp-chip exp-chip-${{ default: 'cancelled', draft: 'pending', published: 'approved', published_changes: 'negotiating' }[status] || 'cancelled'}">${esc(t(`main.cliState_${status}`))}</span>`;
const rowStatus = (r) => (!r.hasConfig ? 'none' : (!r.published ? 'draft' : (r.dirty ? 'changes' : 'published')));
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function systemCells(r) {
    const d = new Date(`${String(r.createdAt).replace(' ', 'T')}Z`);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: r.client, colSysArea: 'Servicio a Cliente', colSysModulo: 'Administración SaaS', colSysPantalla: t('menu.saasClientLogins'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
function actionsCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    if (r.hasConfig || state.can.edit) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary sc-mini';
        btn.dataset.cliAct = 'open';
        btn.dataset.helpKey = 'saasAppsCli_open';
        btn.dataset.cliClient = String(r.clientId);
        btn.textContent = t(r.hasConfig ? 'admin.saasCliEdit' : 'admin.saasCliCustomize');
        td.appendChild(btn);
    }
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(TABLE_KEY, r.clientId)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.clientId);
    const web = document.createElement('td'); web.dataset.col = 'web'; web.innerHTML = stateChip(r.web);
    const app = document.createElement('td'); app.dataset.col = 'app'; app.innerHTML = stateChip(r.app);
    const status = document.createElement('td'); status.dataset.col = 'status';
    const key = rowStatus(r);
    status.innerHTML = `<span class="exp-chip exp-chip-${{ none: 'cancelled', draft: 'pending', published: 'approved', changes: 'negotiating' }[key]}">${esc(t(`main.cliRow_${key}`))}</span>`;
    tr.append(...systemCells(r), cell('client', r.client), web, app, cell('slug', r.slug), status, actionsCell(r));
    return tr;
}
function getTbody() { return document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0]; }
function renderRows() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.rows.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.className = 'data-table-empty-cell';
        td.colSpan = document.querySelectorAll('table.data-table thead th').length;
        td.innerHTML = `<div class="data-table-empty-inner">${esc(Dashboard.t('main.emptyStateText'))}</div>`;
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }
    const fragment = document.createDocumentFragment();
    state.rows.forEach((r) => fragment.appendChild(buildRow(r)));
    tbody.appendChild(fragment);
    applyFilters();
}
function applyFilters() {
    const text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        if (!text) { tr.hidden = false; return; }
        const haystack = SEARCH_COLUMNS.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function explain(err) {
    const code = err.body && err.body.code;
    const key = `admin.saasCliErr_${code}`;
    const text = Dashboard.t(key);
    return text !== key ? text : t('admin.saasCliErr_default');
}
async function loadList() {
    const errEl = document.getElementById('ss-error');
    try {
        const body = await call('GET', API);
        errEl.hidden = true;
        state.rows = body.rows; state.can = body.can || {};
        renderRows();
    } catch (err) { errEl.textContent = (err.body && err.body.message) || Dashboard.t('admin.saveError'); errEl.hidden = false; }
}

// ---- el editor -------------------------------------------------------------------------------------------------------------------------------------------
const clone = (o) => JSON.parse(JSON.stringify(o));
const $ = (sel) => document.querySelector(`#cli-editor ${sel}`) || document.querySelector(`#page-actions ${sel}`); // la franja de botones vive en el encabezado fijo del sistema
function hexToRgb(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [58, 75, 201]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const darken = (hex, factor) => toHex(hexToRgb(hex).map((v) => v * (1 - factor)));
const lighten = (hex, factor) => toHex(hexToRgb(hex).map((v) => v + (255 - v) * factor));
function palette(ed) {
    const w = ed.work; const company = ed.company;
    const primary = w.brand.primary || company.primaryColor || FALLBACK_PRIMARY;
    const color1 = w.background.color1 || primary;
    const color2 = w.background.color2 || company.secondaryColor || darken(color1, 0.42);
    const button = w.brand.button || lighten(primary, 0.12);
    return { primary, color1, color2, button };
}
function backgroundCss(ed, p) {
    // Mismo fondo que arma el servidor (server.js: clBackgroundCss): con los valores de siempre (160°, sin desvanecido, capa de 28 % negra) sale igual que antes.
    const bg = ed.work.background;
    const num = (v, d, lo, hi) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d; };
    const angle = num(bg.angle, 160, 0, 359); const fade = num(bg.fade, 0, 0, 100); const overlay = num(bg.overlay, 28, 0, 80);
    const fadeLayer = fade > 0 ? `linear-gradient(to bottom, rgba(0,0,0,0) 35%, rgba(0,0,0,${(fade / 100 * 0.65).toFixed(2)}) 100%), ` : '';
    if (bg.type === 'solid') return `${fadeLayer}${p.color1}`;
    if (bg.type === 'image' && bg.image) {
        const rgb = /^#[0-9a-f]{6}$/i.test(bg.overlayColor || '') ? hexToRgb(bg.overlayColor) : [0, 0, 0];
        const cover = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(overlay / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace(/^0(?=\.)/, '') || '0'})`;
        return `${fadeLayer}linear-gradient(${cover}, ${cover}), url("${bg.image}") center/cover`;
    }
    if (bg.type === 'pattern') return `${fadeLayer}repeating-linear-gradient(60deg, rgba(255,255,255,.07) 0 14px, transparent 14px 28px), repeating-linear-gradient(-60deg, rgba(255,255,255,.05) 0 14px, transparent 14px 28px), linear-gradient(${angle}deg, ${p.color2}, ${p.color1} 60%, ${p.color2})`;
    return `${fadeLayer}linear-gradient(${angle}deg, ${p.color2}, ${p.color1} 55%, ${p.color2})`;
}
function greeting() { const h = new Date().getHours(); return t(h < 12 ? 'admin.saasCliGreetMorning' : (h < 19 ? 'admin.saasCliGreetAfternoon' : 'admin.saasCliGreetEvening')); }
// Formato de cada elemento del inicio (Mi App, pieza 3 tanda A): tamaño, negrita, cursiva, subrayado, mayúsculas, alineación y color; del logo, tamaño, alineación y placa. Los valores de aquí son los de SIEMPRE (iguales a db.js defaultLoginFormat).
const FMT_ELEMS = ['logo', 'name', 'greet', 'sub', 'title', 'forgot'];
const FMT_LABELS = { logo: 'admin.saasCliFmtLogo', name: 'admin.saasCliFmtName', greet: 'admin.saasCliFmtGreet', sub: 'admin.saasCliFmtSub', title: 'admin.saasCliFmtTitle', forgot: 'admin.saasCliFmtForgot' };
const FMT_TEXT_PATH = { name: 'texts.name', greet: 'texts.greetText', sub: 'texts.welcome', title: 'texts.formTitle', forgot: 'texts.forgotText' };
const FMT_DEFAULT = {
    logo: { size: 100, align: 'auto', plate: 'white' },
    name: { size: 100, bold: true, italic: false, underline: false, upper: true, align: 'auto', color: 'auto' },
    greet: { size: 100, bold: true, italic: false, underline: false, upper: false, align: 'auto', color: 'auto' },
    sub: { size: 100, bold: false, italic: false, underline: false, upper: false, align: 'auto', color: 'auto' },
    title: { size: 100, bold: true, italic: false, underline: false, upper: false, align: 'auto', color: 'auto' },
    forgot: { size: 100, bold: false, italic: false, underline: false, upper: false, align: 'auto', color: 'auto' },
};
const FMT_COLORS = { white: '#ffffff', dark: '#1d1724', brand: '#f3c6ee' };
const FMT_SELF = { left: 'flex-start', center: 'center', right: 'flex-end' };
const fmtOf = (ed, key) => ({ ...FMT_DEFAULT[key], ...((ed.work.format || {})[key] || {}) });
// el nombre que se ve: el de la compañía o el que el cliente escribió (en mayúsculas salvo que lo haya quitado) y el saludo propio o el automático
function fmtName(ed) { const raw = (ed.work.texts && ed.work.texts.name) || ed.company.name || ''; return fmtOf(ed, 'name').upper ? raw.toUpperCase() : raw; }
function fmtGreet(ed) { return (ed.work.texts && ed.work.texts.greetText) || greeting(); }
function fmtVars(ed) {
    const v = [];
    FMT_ELEMS.filter((k) => k !== 'logo').forEach((k) => {
        const f = fmtOf(ed, k); const d = FMT_DEFAULT[k]; const pre = `--pv-${k}-`;
        if (Number(f.size) !== 100) v.push(`${pre}scale:${(Number(f.size) / 100).toFixed(2)}`);
        if (!!f.bold !== d.bold) v.push(`${pre}weight:${f.bold ? 700 : 400}`);
        if (f.italic) v.push(`${pre}style:italic`);
        if (f.underline) v.push(`${pre}deco:underline`);
        if (k !== 'name' && f.upper) v.push(`${pre}case:uppercase`);
        if (FMT_SELF[f.align]) v.push(`${pre}align:${f.align}`, `${pre}self:${FMT_SELF[f.align]}`);
        if (FMT_COLORS[f.color]) v.push(`${pre}color:${FMT_COLORS[f.color]}`);
    });
    const lg = fmtOf(ed, 'logo');
    if (Number(lg.size) !== 100) v.push(`--pv-logo-scale:${(Number(lg.size) / 100).toFixed(2)}`);
    if (FMT_SELF[lg.align]) v.push(`--pv-logo-self:${FMT_SELF[lg.align]}`);
    if (lg.plate === 'clear') v.push('--pv-logo-bg:transparent', '--pv-logo-pad:0px'); else if (lg.plate === 'round') v.push('--pv-logo-radius:999px');
    return v.join(';');
}
const markHtml = (ed, size) => {
    const logo = ed.work.brand.logo || ed.company.logo;
    return logo ? `<img class="cli-logo cli-logo-${size}" data-el="logo" src="${esc(logo)}" alt="">` : `<span class="cli-mark cli-mark-${size}" data-el="logo"></span>`;
};
// Diseño del inicio (pieza 2b): la vista previa arma lo mismo que el servidor (server.js: clStyleTokens) con nombres --pv-*: si cambia uno, cambian los tres.
const FONT_STACKS = { system: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", serif: "Georgia, 'Times New Roman', serif", humanist: "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif" };
const luma = (hex) => { const [r, g, b] = hexToRgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
function textIsDark(ed, p) {
    const st = ed.work.style || {}; const bg = ed.work.background;
    if (st.textColor === 'dark') return true;
    if (st.textColor !== 'auto') return false;
    if (bg.type === 'image') return !!bg.overlayColor && luma(bg.overlayColor) > 0.6 && Number(bg.overlay) >= 50;
    if (bg.type === 'solid') return luma(p.color1) > 0.6;
    return (luma(p.color1) + luma(p.color2)) / 2 > 0.6;
}
function previewStyle(ed, p) {
    const st = ed.work.style || {}; const v = [];
    if (st.radius === 'square') v.push('--pv-r-card:0', '--pv-r-field:0'); else if (st.radius === 'round') v.push('--pv-r-card:1.7rem', '--pv-r-field:999px');
    const edge = (w, c) => `${Math.max(1, Math.min(4, Math.round(Number(w))))}px solid ${/^#[0-9a-f]{6}$/i.test(c || '') ? c : p.primary}`;
    if (Number(st.cardBorderWidth) > 0) v.push(`--pv-card-border:${edge(st.cardBorderWidth, st.cardBorderColor)}`);
    if (Number(st.fieldBorderWidth) > 0) v.push(`--pv-field-border:${edge(st.fieldBorderWidth, st.fieldBorderColor)}`);
    if (FONT_STACKS[st.font]) v.push(`--pv-font:${FONT_STACKS[st.font]}`);
    if (textIsDark(ed, p)) v.push('--pv-text:#1d1724', '--pv-text-soft:rgba(29,23,36,.85)', '--pv-field-bg:rgba(0,0,0,.06)', '--pv-field-line:rgba(0,0,0,.25)');
    if (st.glass) v.push(`--pv-glass:${(Math.max(20, Math.min(95, Number(st.glassOpacity) || 60)) / 100).toFixed(2)}`);
    const fmt = fmtVars(ed); if (fmt) v.push(fmt);
    return v.join(';');
}
function webPreview(ed) {
    const w = ed.work; const p = palette(ed);
    const social = w.show.social ? '<div class="cli-social"><i></i><i></i><i></i></div>' : '';
    const glass = !!(w.style && w.style.glass);
    return `<div class="cli-browser${w.channels.web ? '' : ' cli-off'}" style="${esc(previewStyle(ed, p))}"><div class="cli-bar"><i></i><i></i><i></i><span class="cli-url">…/c/${esc(ed.config.slug)}</span></div>
        <div class="cli-web${glass ? ' cli-glass' : ''}"${glass ? ` style="background: ${backgroundCss(ed, p)}"` : ''}><div class="cli-brandside${w.background.diagonal ? ' cli-band' : ''}"${glass ? '' : ` style="background: ${backgroundCss(ed, p)}"`}>${markHtml(ed, 'lg')}<div class="cli-cname" data-el="name">${esc(fmtName(ed))}</div>${addsHtml(ed, 'name', p)}${w.texts.greeting ? `<div class="cli-greet" data-el="greet">${esc(fmtGreet(ed))}</div>${addsHtml(ed, 'greet', p)}` : ''}<div class="cli-greet-sub" data-el="sub">${esc(w.texts.welcome)}</div>${addsHtml(ed, 'sub', p)}</div>
        <div class="cli-formside"><h5 data-el="title">${esc(w.texts.formTitle)}</h5>${addsHtml(ed, 'title', p)}<div class="cli-inp">${esc(t('admin.saasCliPrevUser'))}</div><div class="cli-inp">${esc(t('admin.saasCliPrevPassword'))}</div>${w.show.forgot ? `<div class="cli-lnk cli-forgot" data-el="forgot" style="color:${p.primary}">${esc(ed.work.texts.forgotText || t('admin.saasCliPrevForgot'))}</div>${addsHtml(ed, 'forgot', p)}` : ''}<div class="cli-btn" style="background:${p.button}">${esc(w.texts.formTitle)}</div>${social}${w.show.register ? '<div class="cli-lnk cli-muted">+</div>' : ''}${w.show.language ? `<div class="cli-lnk cli-muted">${esc(t('admin.saasCliPrevLangs'))}</div>` : ''}${w.show.appLink ? '<div class="cli-lnk cli-muted">⬇ App</div>' : ''}</div></div></div>`;
}
function phoneWelcome(ed) {
    const w = ed.work; const p = palette(ed);
    return `<div class="cli-phone" style="${esc(previewStyle(ed, p))}"><div class="cli-scrn${w.background.diagonal ? ' cli-band' : ''}" style="background: ${backgroundCss(ed, p)}"><div><div class="cli-sb"><span>11:23</span><span>5G ▮▮▮</span></div><div class="cli-burger"><i></i><i></i><i></i></div></div>
        <div class="cli-mid">${markHtml(ed, 'lg')}<div class="cli-cname" data-el="name">${esc(fmtName(ed))}</div>${addsHtml(ed, 'name', p)}</div><div class="cli-low">${w.texts.greeting ? `<div class="cli-greet" data-el="greet">${esc(fmtGreet(ed))}</div>${addsHtml(ed, 'greet', p)}` : ''}<div class="cli-greet-sub" data-el="sub">${esc(w.texts.welcome)}</div>${addsHtml(ed, 'sub', p)}<div class="cli-btn" style="background:${p.button}">${esc(w.texts.appButton)}</div></div></div><div class="cli-cap">${esc(t('admin.saasCliPrevWelcome'))}</div></div>`;
}
function phoneLogin(ed) {
    const w = ed.work; const p = palette(ed);
    return `<div class="cli-phone" style="${esc(previewStyle(ed, p))}"><div class="cli-scrn cli-scrn-form${w.background.diagonal ? ' cli-band' : ''}" style="background: ${backgroundCss(ed, p)}"><div class="cli-sb"><span>11:23</span><span>5G ▮▮▮</span></div><div class="cli-mid">${markHtml(ed, 'sm')}<div class="cli-cname" data-el="name">${esc(fmtName(ed))}</div></div>
        <div class="cli-field">${esc(t('admin.saasCliPrevUser'))}</div><div class="cli-field">${esc(t('admin.saasCliPrevPassword'))}</div><div class="cli-btn" style="background:${p.button}">${esc(w.texts.formTitle)}</div>${w.show.forgot ? `<div class="cli-lnk cli-forgot" data-el="forgot" style="color:#fff;text-align:center;opacity:.85">${esc(ed.work.texts.forgotText || t('admin.saasCliPrevForgot'))}</div>` : ''}${w.show.faceId ? `<div class="cli-face"><i></i>${esc(t('admin.saasCliPrevFaceId'))}</div>` : ''}</div><div class="cli-cap">${esc(t('admin.saasCliPrevLogin'))}</div></div>`;
}
function renderPreviews() {
    const ed = state.editor;
    const phones = `${ed.work.show.welcomeScreen ? phoneWelcome(ed) : ''}${phoneLogin(ed)}`;
    $('#cli-previews').innerHTML = `<div class="cli-pv-web"><span class="cli-prev-cap">${esc(t('admin.saasCliPrevWeb'))}</span>${webPreview(ed)}</div><div class="cli-pv-phones"><span class="cli-prev-cap">${esc(t('admin.saasCliPrevApp'))}</span><div class="cli-phones${ed.work.channels.app ? '' : ' cli-off'}">${phones}</div></div>`;
    $('#cli-previews').querySelectorAll('[data-el]').forEach((e) => e.classList.toggle('cli-el-sel', e.dataset.el === state.fmt)); // lo que se está editando queda con contorno
    const iconBox = $('#cli-icon-prev'); // el ícono se ve dentro de «Identidad de la app», en la pestaña Celular
    if (iconBox) iconBox.innerHTML = `<span class="cli-prev-cap">${esc(t('admin.saasCliPrevIcon'))}</span>${iconPreview(ed)}`;
    renderStatus();
}
// ---- el ícono de la app: logo de la marca (o el de Diseño de Compañía) sobre el color elegido, con la banda «by SGN» abajo. Se dibuja aquí (imagen SVG) y se baja como PNG de 1024 px, cuadrado y sin esquinas redondeadas:
// las tiendas y el celular le ponen su propia máscara. El nombre abreviado va debajo del ícono en la pantalla del celular, no dentro de la imagen. ----
function iconIdentity(ed) {
    const id = ed.work.identity || { shortName: '', iconColor: '' };
    return { name: id.shortName || ed.company.suggestedShortName || '', color: id.iconColor || palette(ed).primary, logo: ed.work.brand.logo || ed.company.logo || '' };
}
function iconSvg(ed) {
    const id = iconIdentity(ed);
    const [r, g, b] = hexToRgb(id.color);
    const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62; // sobre un color muy claro la banda va más oscura para que «by SGN» se lea
    const plate = id.logo
        ? `<rect x="176" y="130" width="672" height="520" rx="92" fill="#fff"/><image href="${id.logo}" xlink:href="${id.logo}" x="216" y="170" width="592" height="440" preserveAspectRatio="xMidYMid meet"/>`
        : `<circle cx="500" cy="390" r="170" fill="none" stroke="#fff" stroke-width="68"/><circle cx="668" cy="506" r="50" fill="${lighten(id.color, 0.6)}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 1024" width="1024" height="1024"><rect width="1024" height="1024" fill="${id.color}"/>${plate}<rect y="772" width="1024" height="252" fill="rgba(0,0,0,${light ? 0.62 : 0.34})"/><text x="512" y="925" text-anchor="middle" font-family="Poppins, Arial, Helvetica, sans-serif" font-weight="700" font-size="120" letter-spacing="6" fill="#fff">by SGN</text></svg>`;
}
const iconUri = (ed) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(ed))}`;
function iconPreview(ed) {
    const id = iconIdentity(ed);
    const uri = esc(iconUri(ed));
    const img = (size) => `<img class="cli-appicon" src="${uri}" width="${size}" height="${size}" alt="">`;
    return `<div class="cli-iconprev"><div class="cli-iconrow">
        <div class="cli-iconit">${img(104)}<span>${esc(t('admin.saasCliIconStore'))}</span></div>
        <div class="cli-iconit">${img(60)}<span class="cli-iconlbl">${esc(id.name)}</span><span>${esc(t('admin.saasCliIconHome'))}</span></div>
        <div class="cli-iconit">${img(38)}<span>${esc(t('admin.saasCliIconAlert'))}</span></div></div>
        ${state.can.icon ? `<button type="button" class="btn btn-secondary sc-mini" id="cli-icon-dl" data-help-key="saasAppsCli_iconDownload">${esc(t('admin.saasCliIconDownload'))}</button>` : ''}</div>`;
}
// Opción C (instalar desde la dirección del cliente): al PUBLICAR se dibuja el ícono en PNG de 512 y 192 px y se manda con la publicación; el servidor lo entrega en el manifiesto de /c/<clave>. Si no se pudo dibujar, se publica sin ícono (sale el de SGN).
async function renderIconPngs(ed) {
    const uri = iconUri(ed);
    const draw = (size) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => { const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size; canvas.getContext('2d').drawImage(img, 0, 0, size, size); resolve(canvas.toDataURL('image/png')); };
        img.onerror = () => reject(new Error('icon'));
        img.src = uri;
    });
    try { return { s512: await draw(512), s192: await draw(192) }; } catch { return undefined; }
}
function downloadIcon() {
    const ed = state.editor;
    const img = new Image();
    img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1024; canvas.height = 1024;
        canvas.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
        canvas.toBlob((blob) => {
            if (!blob) { Dashboard.showToast(t('admin.saasCliIconError'), 'error'); return; }
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = `icono-${ed.config.slug}.png`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            Dashboard.showToast(t('admin.saasCliIconDownloaded'), 'success');
        }, 'image/png');
    };
    img.onerror = () => Dashboard.showToast(t('admin.saasCliIconError'), 'error');
    img.src = iconUri(ed);
}
function renderStatus() {
    const ed = state.editor;
    const dirty = JSON.stringify(ed.work) !== ed.savedJson;
    const c = ed.config;
    const published = c.published ? (c.dirty || dirty ? 'published_changes' : 'published') : 'draft';
    const lines = [dirty ? t('admin.saasCliUnsaved') : t('admin.saasCliSavedAt', { date: stamp(c.updatedAt), by: c.updatedBy || '—' }), c.published ? t('admin.saasCliPublishedAt', { date: stamp(c.liveAt), by: c.liveBy || '—' }) : t('admin.saasCliNeverPublished')];
    if (c.clientChange) lines.push(t('admin.saasCliClientChanged', { by: c.clientChange.by || '—', date: stamp(c.clientChange.at) }));
    $('#cli-status').innerHTML = `${stateChip(published)} <span class="cli-sub">${esc(lines.join(' · '))}</span>`;
    const save = $('#cli-save'); const pub = $('#cli-publish');
    if (save) save.disabled = !dirty;
    if (pub) pub.disabled = !(dirty || c.dirty || !c.published);
}
// ---- los controles: se dibujan una vez; cada cambio actualiza el borrador de trabajo y la vista previa ----
const TOGGLE_HELP = {
    'channels.web': 'saasAppsCli_useWeb', 'channels.app': 'saasAppsCli_useApp', 'background.diagonal': 'saasAppsCli_bgDiagonal', 'texts.greeting': 'saasAppsCli_greeting',
    'show.welcomeScreen': 'saasAppsCli_showWelcomeScreen', 'show.faceId': 'saasAppsCli_showFaceId', 'show.appLink': 'saasAppsCli_showAppLink', 'show.language': 'saasAppsCli_showLanguage',
    'show.forgot': 'saasAppsCli_showForgot', 'show.register': 'saasAppsCli_showRegister', 'show.social': 'saasAppsCli_showSocial', 'style.glass': 'saasAppsCli_stGlass',
};
const COLOR_HELP = { 'brand.primary': 'saasAppsCli_colorPrimary', 'brand.button': 'saasAppsCli_colorButton', 'identity.iconColor': 'saasAppsCli_colorIcon', 'background.color1': 'saasAppsCli_bgColor1', 'background.color2': 'saasAppsCli_bgColor2', 'background.overlayColor': 'saasAppsCli_bgOverlayColor', 'style.cardBorderColor': 'saasAppsCli_stColorCardBorder', 'style.fieldBorderColor': 'saasAppsCli_stColorFieldBorder' };
function toggleRow(path, label) { return `<label class="cli-row"><span>${esc(label)}</span><input type="checkbox" data-p="${path}" class="cli-tgl"${TOGGLE_HELP[path] ? ` data-help-key="${TOGGLE_HELP[path]}"` : ''}></label>`; }
function colorRow(path, label, helpKey) {
    return `<div class="cli-row"${helpKey ? ` data-help-key="${helpKey}"` : ''}><span>${esc(label)}</span><span class="cli-inline"><input type="color" data-color="${path}" aria-label="${esc(label)}"${COLOR_HELP[path] ? ` data-help-key="${COLOR_HELP[path]}"` : ''}><button type="button" class="cli-link" data-clear="${path}" data-help-key="saasAppsCli_colorReset" aria-label="${esc(`${label}: ${t('admin.saasCliColorReset')}`)}">${esc(t('admin.saasCliColorReset'))}</button></span></div>`;
}
function chipRow(path, label, options, helpKey, numeric) { return `<div class="cli-row cli-chiprow"><span>${esc(label)}</span><span class="cli-bgopt" role="radiogroup" aria-label="${esc(label)}" data-help-key="${helpKey}">${options.map(([v, text]) => `<label><input type="radio" name="st-${path}" value="${v}" data-pv="${path}"${numeric ? ' data-num="1"' : ''}><span>${esc(text)}</span></label>`).join('')}</span></div>`; }

// Panel «Elementos del inicio»: se elige un elemento (con los chips o tocándolo en la vista previa) y se le cambia texto y formato. La estructura se arma al elegir; los estados (pulsado, valores) los pone syncControls.
const fmtSeg = (path, options, label, helpKey) => `<span class="cli-seg" role="group" aria-label="${esc(label)}" data-help-key="${helpKey}">${options.map(([v, text]) => `<button type="button" data-fmt-set="${path}" data-v="${v}" aria-pressed="false">${esc(text)}</button>`).join('')}</span>`;
function buildFormatPanel() {
    const key = state.fmt;
    const box = document.getElementById('cli-fmt-ctrls'); if (!box) return;
    const aligns = [['auto', t('admin.saasCliFmtAuto')], ['left', t('admin.saasCliFmtLeft')], ['center', t('admin.saasCliFmtCenter')], ['right', t('admin.saasCliFmtRight')]];
    let h = `<div class="cli-fmt-head"><b>${esc(t(FMT_LABELS[key]))}</b><button type="button" class="cli-link" data-fmt-reset="${key}" data-help-key="saasAppsCli_fmtReset">${esc(t('admin.saasCliFmtReset'))}</button></div>`;
    if (key === 'logo') {
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtSize'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="50" max="260" step="5" data-p="format.logo.size" data-unit="%" aria-label="${esc(t('admin.saasCliFmtSize'))}" data-help-key="saasAppsCli_fmtSize"><span class="cli-rangeval"></span></span></div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtAlign'))}</span>${fmtSeg('logo.align', aligns, t('admin.saasCliFmtAlign'), 'saasAppsCli_fmtAlign')}</div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtPlate'))}</span>${fmtSeg('logo.plate', [['white', t('admin.saasCliFmtPlateWhite')], ['clear', t('admin.saasCliFmtPlateClear')], ['round', t('admin.saasCliFmtPlateRound')]], t('admin.saasCliFmtPlate'), 'saasAppsCli_fmtPlate')}</div>`;
    } else {
        const path = FMT_TEXT_PATH[key];
        const clear = { name: 'admin.saasCliFmtUseCompany', greet: 'admin.saasCliFmtUseAuto', forgot: 'admin.saasCliFmtUseDefault' }[key];
        h += `<label class="cli-row"><span>${esc(t('admin.saasCliFmtText'))}</span><input type="text" class="cli-fld" data-p="${path}" maxlength="80" data-fmt-text="${key}" data-help-key="saasAppsCli_fmtText"></label>`;
        if (clear) h += `<button type="button" class="cli-link" data-fmt-clear="${path}" data-help-key="saasAppsCli_fmtText">${esc(t(clear))}</button>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtSize'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="60" max="220" step="5" data-p="format.${key}.size" data-unit="%" aria-label="${esc(t('admin.saasCliFmtSize'))}" data-help-key="saasAppsCli_fmtSize"><span class="cli-rangeval"></span></span></div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtStyle'))}</span><span class="cli-tgs" role="group" data-help-key="saasAppsCli_fmtStyle"><button type="button" class="cli-tg" data-fmt-toggle="${key}.bold" aria-pressed="false" title="${esc(t('admin.saasCliFmtBold'))}" aria-label="${esc(t('admin.saasCliFmtBold'))}"><b>B</b></button><button type="button" class="cli-tg" data-fmt-toggle="${key}.italic" aria-pressed="false" title="${esc(t('admin.saasCliFmtItalic'))}" aria-label="${esc(t('admin.saasCliFmtItalic'))}"><i>I</i></button><button type="button" class="cli-tg" data-fmt-toggle="${key}.underline" aria-pressed="false" title="${esc(t('admin.saasCliFmtUnderline'))}" aria-label="${esc(t('admin.saasCliFmtUnderline'))}"><u>U</u></button><button type="button" class="cli-tg" data-fmt-toggle="${key}.upper" aria-pressed="false" title="${esc(t('admin.saasCliFmtUpper'))}" aria-label="${esc(t('admin.saasCliFmtUpper'))}">AA</button></span></div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtAlign'))}</span>${fmtSeg(`${key}.align`, aligns, t('admin.saasCliFmtAlign'), 'saasAppsCli_fmtAlign')}</div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtColor'))}</span><span class="cli-swatches" role="group" aria-label="${esc(t('admin.saasCliFmtColor'))}" data-help-key="saasAppsCli_fmtColor">${[['auto', 'admin.saasCliFmtColorAuto'], ['white', 'admin.saasCliFmtColorWhite'], ['dark', 'admin.saasCliFmtColorDark'], ['brand', 'admin.saasCliFmtColorBrand']].map(([v, label]) => `<button type="button" class="cli-sw cli-sw-${v}" data-fmt-set="${key}.color" data-v="${v}" aria-pressed="false" title="${esc(t(label))}" aria-label="${esc(t(label))}"></button>`).join('')}</span></div>`;
    }
    if (key !== 'logo') h += `<p class="cli-warn" data-contrast-warn role="status" data-help-key="saasAppsCli_addContrast" hidden>${esc(t('admin.saasCliContrastLow'))}</p>${addsSection(key)}`;
    box.innerHTML = h;
    if (!state.can.edit) box.querySelectorAll('input, button').forEach((el) => { el.disabled = true; }); // solo lectura: se ve pero no se toca
}

// ---- «＋ Agregar» (Mi App, pieza 3 tanda B): descripción, enlace extra, aviso destacado e ícono o imagen debajo de cada elemento del inicio. Igual en OpTIMiApp.js y Admin-AppsClientes.js: si cambia uno, revisar el otro. ----
const ADD_TYPES = ['desc', 'link', 'notice', 'img'];
const ADD_LABELS = { desc: 'admin.saasCliAddDesc', link: 'admin.saasCliAddLink', notice: 'admin.saasCliAddNotice', img: 'admin.saasCliAddImg' };
const ADD_HINTS = { desc: 'admin.saasCliAddDescHint', link: 'admin.saasCliAddLinkHint', notice: 'admin.saasCliAddNoticeHint', img: 'admin.saasCliAddImgHint' };
const ADD_KINDS = [['mail', 'admin.saasCliAddKindMail'], ['phone', 'admin.saasCliAddKindPhone'], ['whatsapp', 'admin.saasCliAddKindWhatsapp'], ['page', 'admin.saasCliAddKindPage']];
const ADD_TO_PLACEHOLDER = { mail: 'admin.saasCliAddToMail', phone: 'admin.saasCliAddToPhone', whatsapp: 'admin.saasCliAddToWhatsapp', page: 'admin.saasCliAddToPage' };
const ADD_WEB_ONLY = ['title', 'forgot']; // el título y «¿Olvidaste…?» solo existen en la página de computadora
const MAX_ADD_IMAGE_BYTES = 120 * 1024;
const addDefault = () => ({ desc: { on: false, text: '' }, link: { on: false, text: '', kind: 'mail', to: '' }, notice: { on: false, text: '' }, img: { on: false, data: '' } });
function addsOf(ed, key) { const w = ed.work; if (!w.adds) w.adds = {}; if (!w.adds[key]) w.adds[key] = addDefault(); return w.adds[key]; }
// lo que se ve en la vista previa (solo lo que ya tiene contenido)
function addsHtml(ed, key, p) {
    const a = (ed.work.adds || {})[key]; if (!a) return '';
    let h = '';
    if (a.img && a.img.on && a.img.data) h += `<img class="cli-add-img" src="${esc(a.img.data)}" alt="">`;
    if (a.desc && a.desc.on && a.desc.text) h += `<div class="cli-add-desc">${esc(a.desc.text)}</div>`;
    if (a.link && a.link.on && a.link.text && a.link.to) h += `<span class="cli-add-link">${esc(a.link.text)}</span>`;
    if (a.notice && a.notice.on && a.notice.text) h += `<div class="cli-add-notice">${esc(a.notice.text)}</div>`;
    return h ? `<div class="cli-adds" data-for="${key}" style="--pv-add-c:${esc(p.primary)}">${h}</div>` : '';
}
// la parte del panel: lo ya agregado (con su ×), el botón «＋ Agregar» con su menú y el formulario de cada agregado
function addsSection(key) {
    const a = addsOf(state.editor, key);
    const on = ADD_TYPES.filter((k) => a[k].on); const off = ADD_TYPES.filter((k) => !a[k].on);
    const field = (path, label, max, kind) => `<label class="cli-row"><span>${esc(label)}</span><input type="text" class="cli-fld" data-p="adds.${key}.${path}" maxlength="${max}"${kind ? ` data-add-to="${key}"` : ''}></label>`;
    const forms = on.map((k) => {
        let body = '';
        if (k === 'desc') body = field('desc.text', t(ADD_LABELS.desc), 160);
        else if (k === 'notice') body = field('notice.text', t('admin.saasCliAddNoticeText'), 200);
        else if (k === 'link') body = `${field('link.text', t('admin.saasCliAddLinkText'), 60)}<div class="cli-row"><span>${esc(t('admin.saasCliAddLinkTo'))}</span><span class="cli-seg" role="group" aria-label="${esc(t('admin.saasCliAddLinkTo'))}">${ADD_KINDS.map(([v, label]) => `<button type="button" data-add-set="${key}.link.kind" data-v="${v}" aria-pressed="false">${esc(t(label))}</button>`).join('')}</span></div>${field('link.to', t('admin.saasCliAddLinkDest'), 160, true)}`;
        else body = `<div class="cli-row"><span>${esc(t(ADD_LABELS.img))}</span><span class="cli-inline"><img class="cli-add-thumb" data-add-thumb="${key}" alt="" hidden><button type="button" class="cli-link" data-add-pick="${key}">${esc(t('admin.saasCliAddImgPick'))}</button><button type="button" class="cli-link" data-add-img-clear="${key}">${esc(t('admin.saasCliAddImgClear'))}</button><input type="file" hidden data-add-file="${key}" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"></span></div>`;
        return `<div class="cli-addform" data-help-key="saasAppsCli_add${k[0].toUpperCase()}${k.slice(1)}"><div class="cli-addform-h"><b>${esc(t(ADD_LABELS[k]))}</b><button type="button" class="cli-link" data-add-off="${key}.${k}" aria-label="${esc(t('admin.saasCliAddRemove'))}: ${esc(t(ADD_LABELS[k]))}">${esc(t('admin.saasCliAddRemove'))}</button></div>${body}</div>`;
    }).join('');
    const menu = off.length ? `<div class="cli-addwrap"><button type="button" class="cli-addbtn" data-add-menu aria-haspopup="true" aria-expanded="false" data-help-key="saasAppsCli_addMenu">${esc(t('admin.saasCliAddBtn'))}</button><div class="cli-addmenu" role="menu" hidden>${off.map((k) => `<button type="button" role="menuitem" data-add-on="${key}.${k}"><span>${esc(t(ADD_LABELS[k]))}</span><small>${esc(t(ADD_HINTS[k]))}</small></button>`).join('')}</div></div>` : '';
    const note = ADD_WEB_ONLY.includes(key) ? `<p class="cli-hint">${esc(t('admin.saasCliAddWebOnly'))}</p>` : '';
    return `<div class="cli-adds-ed"><div class="cli-adds-bar">${on.map((k) => `<span class="cli-addchip">${esc(t(ADD_LABELS[k]))}</span>`).join('')}${menu}</div>${note}${forms}</div>`;
}
function rebuildAdds() { buildFormatPanel(); syncControls(); renderPreviews(); }
function toggleAddMenu(btn) { const menu = btn.parentElement.querySelector('.cli-addmenu'); if (!menu) return; menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); }
function addOn(path) { const [k, type] = path.split('.'); addsOf(state.editor, k)[type].on = true; rebuildAdds(); }
function addOff(path) { const [k, type] = path.split('.'); const a = addsOf(state.editor, k); a[type] = addDefault()[type]; rebuildAdds(); } // quitar un agregado borra también lo que tenía escrito
function addSet(path, value) { setPath(state.editor.work, `adds.${path}`, value); syncControls(); renderPreviews(); }
function addPick(key) { const input = document.querySelector(`[data-add-file="${key}"]`); if (input) input.click(); }
function addImgClear(key) { addsOf(state.editor, key).img.data = ''; syncControls(); renderPreviews(); }
// Aviso de contraste bajo: un color fijo de texto (blanco, oscuro o de la marca) que se lee con dificultad (menos de 3 a 1) sobre el fondo donde va. «Automático» nunca avisa: ya escoge el que mejor se lee.
const relLum = (hex) => { const c = hexToRgb(hex).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrastRatio = (a, b) => { const x = relLum(a); const y = relLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function lowContrast(ed, key) {
    if (key === 'logo') return false;
    const col = FMT_COLORS[fmtOf(ed, key).color]; if (!col) return false;
    const w = ed.work; const p = palette(ed);
    let bgs;
    if (key === 'title' || key === 'forgot') { if (w.style && w.style.glass) return false; bgs = ['#ffffff']; } // el formulario va sobre la tarjeta blanca
    else { if (w.background.type === 'image') return false; bgs = w.background.type === 'solid' ? [p.color1] : [p.color1, p.color2]; } // sobre una imagen no se puede saber
    return Math.min(...bgs.map((b) => contrastRatio(col, b))) < 3;
}

function selectFormatEl(key) {
    if (!FMT_ELEMS.includes(key)) return;
    state.fmt = key;
    
    buildFormatPanel();
    syncControls();
    renderPreviews();
}
function toggleFormat(path) { const [k, prop] = path.split('.'); const w = state.editor.work; if (!w.format) w.format = JSON.parse(JSON.stringify(FMT_DEFAULT)); w.format[k][prop] = !w.format[k][prop]; syncControls(); renderPreviews(); }
function setFormat(path, value) { const [k, prop] = path.split('.'); const w = state.editor.work; if (!w.format) w.format = JSON.parse(JSON.stringify(FMT_DEFAULT)); w.format[k][prop] = value; syncControls(); renderPreviews(); }
function resetFormat(key) {
    const w = state.editor.work; if (!w.format) w.format = JSON.parse(JSON.stringify(FMT_DEFAULT));
    w.format[key] = JSON.parse(JSON.stringify(FMT_DEFAULT[key]));
    const path = FMT_TEXT_PATH[key]; if (path && ['name', 'greet', 'forgot'].includes(key)) setPath(w, path, '');
    syncControls(); renderPreviews();
}
const TABS = [['both', 'bx-devices', 'main.maTabBoth', 'tiMiApp_tabLosDos'], ['web', 'bx-desktop', 'main.maTabWeb', 'tiMiApp_tabComputadora'], ['app', 'bx-mobile', 'main.maTabApp', 'tiMiApp_tabCelular']];
const TAB_VIEW = { both: 'all', web: 'pc', app: 'app' }; // qué muestra la vista previa al cambiar de pestaña
function buildEditor() {
    const ed = state.editor;
    const can = state.can.edit;
    const tabs = TABS.map(([k, icon, label, help]) => `<button type="button" class="cli-tab" role="tab" id="cli-tab-${k}" data-tab="${k}" aria-controls="cli-pane-${k}" aria-selected="false" data-help-key="${help}"><i class="bx ${icon}" aria-hidden="true"></i><span class="cli-tab-nm">${esc(t(label))}</span>${k === 'both' ? '' : `<span class="cli-tab-state" data-state-for="${k}"></span>`}</button>`).join('');
    const pane = (k) => `class="cli-pane" role="tabpanel" id="cli-pane-${k}" aria-labelledby="cli-tab-${k}" data-pane="${k}"`;
    const views = [['all', 'main.maPvAll'], ['pc', 'main.maTabWeb'], ['app', 'main.maTabApp']].map(([k, label]) => `<button type="button" class="cli-pvb" data-view="${k}" aria-pressed="false">${esc(t(label))}</button>`).join('');
    $('#cli-body').innerHTML = `<div class="cli-tabs" role="tablist" aria-label="${esc(t('main.maTabsLabel'))}">${tabs}</div>
        <div class="cli-ed2"><div class="cli-ctrl cli-panes">

        <div ${pane('both')}><p class="cli-sub cli-panenote">${esc(t('main.maBothNote'))}</p><div class="cli-cards">
        <div class="cli-grp" data-help-key="cliBrand"><h4>${esc(t('admin.saasCliGrpBrand'))}</h4>
            <div class="cli-row"><span>${esc(t('admin.saasCliLogo'))}</span><span class="cli-inline"><span id="cli-logo-thumb"></span><input type="file" id="cli-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" hidden><button type="button" class="cli-link" id="cli-logo-pick" data-help-key="saasAppsCli_logoPick" aria-label="${esc(`${t('admin.saasCliLogo')}: ${t('admin.saasCliLogoChange')}`)}">${esc(t('admin.saasCliLogoChange'))}</button><button type="button" class="cli-link" id="cli-logo-reset" data-help-key="saasAppsCli_logoReset">${esc(t('admin.saasCliLogoReset'))}</button></span></div>
            <div class="cli-row cli-logochoices" id="cli-logo-choices-row"><span>${esc(t('admin.saasCliLogoPick'))}</span><span class="cli-inline cli-logos" id="cli-logo-choices" role="group" aria-label="${esc(t('admin.saasCliLogoPick'))}"></span></div>
            ${colorRow('brand.primary', t('admin.saasCliPrimary'))}${colorRow('brand.button', t('admin.saasCliButton'))}</div>
        <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpBackground'))}</h4>
            <div class="cli-bgopt" role="radiogroup">${['solid', 'gradient', 'image', 'pattern'].map((k) => `<label><input type="radio" name="cli-bg" value="${k}" data-bgtype data-help-key="saasAppsCli_bgType"><span>${esc(t(`admin.saasCliBg${k.charAt(0).toUpperCase()}${k.slice(1)}`))}</span></label>`).join('')}</div>
            ${colorRow('background.color1', t('admin.saasCliBgColor1'))}${colorRow('background.color2', t('admin.saasCliBgColor2'))}
            <div class="cli-row" id="cli-bg-image-row"><span>${esc(t('admin.saasCliBgImage'))}</span><span class="cli-inline"><span id="cli-bg-thumb"></span><input type="file" id="cli-bg-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" hidden><button type="button" class="cli-link" id="cli-bg-pick" data-help-key="saasAppsCli_bgPick">${esc(t('admin.saasCliBgImageChoose'))}</button><button type="button" class="cli-link" id="cli-bg-reset" data-help-key="saasAppsCli_bgReset">${esc(t('admin.saasCliBgImageRemove'))}</button></span></div>
            <div class="cli-row" id="cli-bg-angle-row"><span>${esc(t('admin.saasCliBgAngle'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="0" max="359" step="1" data-p="background.angle" data-unit="°" aria-label="${esc(t('admin.saasCliBgAngle'))}" data-help-key="saasAppsCli_bgAngle"><span class="cli-rangeval"></span></span></div>
            <div class="cli-row"><span>${esc(t('admin.saasCliBgFade'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="0" max="100" step="1" data-p="background.fade" data-unit="%" aria-label="${esc(t('admin.saasCliBgFade'))}" data-help-key="saasAppsCli_bgFade"><span class="cli-rangeval"></span></span></div>
            <div id="cli-bg-overlay-row">${colorRow('background.overlayColor', t('admin.saasCliBgOverlayColor'))}<div class="cli-row"><span>${esc(t('admin.saasCliBgOverlay'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="0" max="80" step="1" data-p="background.overlay" data-unit="%" aria-label="${esc(t('admin.saasCliBgOverlay'))}" data-help-key="saasAppsCli_bgOverlay"><span class="cli-rangeval"></span></span></div></div>
            ${toggleRow('background.diagonal', t('admin.saasCliBgDiagonal'))}</div>
            <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpShapes'))}</h4>
                ${chipRow('style.radius', t('admin.saasCliRadius'), [['square', t('admin.saasCliRadiusSquare')], ['soft', t('admin.saasCliRadiusSoft')], ['round', t('admin.saasCliRadiusRound')]], 'saasAppsCli_stRadius')}
                ${chipRow('style.cardBorderWidth', t('admin.saasCliCardBorder'), [[0, t('admin.saasCliBorderNone')], [1, '1'], [2, '2'], [3, '3'], [4, '4']], 'saasAppsCli_stCardBorder', true)}
                ${colorRow('style.cardBorderColor', t('admin.saasCliBorderColorCard'))}
                ${chipRow('style.fieldBorderWidth', t('admin.saasCliFieldBorder'), [[0, t('admin.saasCliBorderNone')], [1, '1'], [2, '2'], [3, '3']], 'saasAppsCli_stFieldBorder', true)}
                ${colorRow('style.fieldBorderColor', t('admin.saasCliBorderColorField'))}
                ${toggleRow('style.glass', t('admin.saasCliGlass'))}
                <div class="cli-row" id="cli-glass-row"><span>${esc(t('admin.saasCliGlassOpacity'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="20" max="95" step="1" data-p="style.glassOpacity" data-unit="%" aria-label="${esc(t('admin.saasCliGlassOpacity'))}" data-help-key="saasAppsCli_stGlassOpacity"><span class="cli-rangeval"></span></span></div></div>
            <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpType'))}</h4>
                ${chipRow('style.font', t('admin.saasCliFont'), [['poppins', t('admin.saasCliFontPoppins')], ['system', t('admin.saasCliFontSystem')], ['serif', t('admin.saasCliFontSerif')], ['humanist', t('admin.saasCliFontHumanist')]], 'saasAppsCli_stFont')}
                ${chipRow('style.textColor', t('admin.saasCliTextColor'), [['light', t('admin.saasCliTextLight')], ['dark', t('admin.saasCliTextDark')], ['auto', t('admin.saasCliTextAuto')]], 'saasAppsCli_stTextColor')}</div>
            <div class="cli-grp cli-grp-full" data-help-key="saasAppsCli_fmtElements"><h4>${esc(t('admin.saasCliGrpElements'))}</h4>
                <p class="cli-sub" style="margin:0">${esc(t('admin.saasCliFmtHint'))}</p>
                <div class="cli-chiprow2" id="cli-fmt-chips" role="group" aria-label="${esc(t('admin.saasCliGrpElements'))}">${FMT_ELEMS.map((k) => `<button type="button" class="cli-chip" data-fmt-pick="${k}" aria-pressed="false">${esc(t(FMT_LABELS[k]))}</button>`).join('')}</div>
                <div id="cli-fmt-ctrls" class="cli-fmt-ctrls"></div></div>
        <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpTexts'))}</h4>${toggleRow('texts.greeting', t('admin.saasCliGreeting'))}
            <label class="cli-row"><span>${esc(t('admin.saasCliWelcome'))}</span><input type="text" class="cli-fld" data-p="texts.welcome" maxlength="80" data-help-key="saasAppsCli_welcome"></label>
            <label class="cli-row"><span>${esc(t('admin.saasCliFormTitle'))}</span><input type="text" class="cli-fld" data-p="texts.formTitle" maxlength="40" data-help-key="saasAppsCli_formTitle"></label></div>
        <div class="cli-grp"><h4>${esc(t('main.maGrpShowBoth'))}</h4>${toggleRow('show.language', t('admin.saasCliShowLanguage'))}${toggleRow('show.forgot', t('admin.saasCliShowForgot'))}${toggleRow('show.register', t('admin.saasCliShowRegister'))}${toggleRow('show.social', t('admin.saasCliShowSocial'))}</div>
        <div class="cli-grp" data-help-key="cliKey"><h4>${esc(t('admin.saasCliKey'))}</h4>
            <label class="cli-row"><span>${esc(t('admin.saasCliKey'))}</span><span class="cli-inline"><input type="text" class="cli-fld" id="cli-slug" maxlength="40" spellcheck="false" data-help-key="saasAppsCli_slug"><button type="button" class="btn btn-secondary sc-mini" id="cli-slug-save" data-help-key="saasAppsCli_slugSave">${esc(t('admin.saasCliKeySave'))}</button></span></label>
            <div class="cli-row"><span>${esc(t('admin.saasCliKeyAddress'))}</span><code class="cli-addr" id="cli-address"></code></div>
            <div class="cli-row"><span>${esc(t('admin.saasCliKeyCode'))}</span><code class="cli-addr" id="cli-code"></code></div>
            <p class="cli-sub" id="cli-slug-warn" hidden>${esc(t('admin.saasCliKeyWarn'))}</p></div>
        </div></div>

        <div ${pane('web')} hidden><div class="cli-cards">
        <div class="cli-grp cli-grp-full cli-switch" data-help-key="cliChannels">${toggleRow('channels.web', t('admin.saasCliUseWeb'))}</div>
        <div class="cli-grp"><h4>${esc(t('main.maGrpShowWeb'))} <span class="cli-ch cli-ch-web">${esc(t('main.maWebOnly'))}</span></h4>${toggleRow('show.appLink', t('admin.saasCliShowAppLink'))}</div>
        ${state.can.link ? `<div class="cli-grp" data-help-key="cliLink" id="cli-link-grp"><h4>${esc(t('admin.saasCliLink'))} <span class="cli-ch cli-ch-web">${esc(t('main.maWebOnly'))}</span></h4>
            <p class="cli-sub" id="cli-link-state"></p>
            <div class="cli-row"><code class="cli-addr" id="cli-link-url"></code></div>
            <div class="cli-inline cli-linkbtns"><button type="button" class="btn btn-secondary sc-mini" id="cli-link-copy" data-help-key="saasAppsCli_linkCopy">${esc(t('admin.saasCliLinkCopy'))}</button><button type="button" class="btn btn-secondary sc-mini" id="cli-link-open" data-help-key="saasAppsCli_linkOpen">${esc(t('admin.saasCliLinkOpen'))}</button><button type="button" class="btn btn-secondary sc-mini" id="cli-link-qr" data-help-key="saasAppsCli_linkQr">${esc(t('admin.saasCliLinkQr'))}</button></div>
            <div class="cli-qr" id="cli-qr"></div></div>` : ''}
        </div></div>

        <div ${pane('app')} hidden><div class="cli-cards">
        <div class="cli-grp cli-grp-full cli-switch" data-help-key="cliChannels">${toggleRow('channels.app', t('admin.saasCliUseApp'))}</div>
        <div class="cli-grp" data-help-key="cliIdentity"><h4>${esc(t('admin.saasCliGrpIdentity'))} <span class="cli-ch cli-ch-app">${esc(t('main.maAppOnly'))}</span></h4>
            <label class="cli-row"><span>${esc(t('admin.saasCliShortName'))} <span class="cli-count" id="cli-short-count"></span></span><input type="text" class="cli-fld" id="cli-short" data-p="identity.shortName" maxlength="12" autocomplete="off" spellcheck="false" data-help-key="saasAppsCli_shortName"></label>
            ${colorRow('identity.iconColor', t('admin.saasCliIconColor'))}
            <div class="cli-row"><span>${esc(t('admin.saasCliIconBy'))}</span><span class="cli-sub">${esc(t('admin.saasCliIconByFixed'))}</span></div>
            <p class="cli-sub">${esc(t('admin.saasCliIconLogoNote'))}</p><div id="cli-icon-prev"></div></div>
        <div class="cli-grp"><h4>${esc(t('main.maGrpEntry'))} <span class="cli-ch cli-ch-app">${esc(t('main.maAppOnly'))}</span></h4>${toggleRow('show.welcomeScreen', t('admin.saasCliShowWelcomeScreen'))}${toggleRow('show.faceId', t('admin.saasCliShowFaceId'))}
            <label class="cli-row"><span>${esc(t('admin.saasCliAppButton'))}</span><input type="text" class="cli-fld" data-p="texts.appButton" maxlength="30" data-help-key="saasAppsCli_appButton"></label></div>
        ${storeGroupHtml()}
        </div></div>

        </div><div class="cli-prev" id="cli-prev-wrap" data-view="all" data-help-key="tiMiApp_vistaPrevia"><h4 class="cli-prev-title">${esc(t('main.maPvLabel'))}</h4><button type="button" class="cli-pvtoggle" id="cli-pv-toggle" aria-expanded="true" aria-controls="cli-previews"><span>${esc(t('main.maPvLabel'))}</span><i class="bx bx-chevron-down" aria-hidden="true"></i></button><div class="cli-pvsw" role="group" aria-label="${esc(t('main.maPvLabel'))}">${views}</div><div class="cli-pvbody" id="cli-previews"></div><p class="cli-sub">${esc(t('main.maPvNote'))}</p></div></div>`;
    // se pone lo del borrador en los controles
    syncControls();
    buildFormatPanel();
    syncControls();
    setTab(state.tab || 'both');
    // con el editor angosto la vista previa va arriba y empieza cerrada para no empujar los controles; se abre con su botón
    setPreviewCollapsed(document.getElementById('cli-frame').getBoundingClientRect().width < 62 * 16);
    const disabled = !can;
    document.querySelectorAll('#cli-body input, #cli-body button').forEach((el) => { if (el.id === 'cli-slug' || el.id === 'cli-slug-save' || el.id === 'cli-icon-dl' || el.closest('#cli-link-grp') || el.dataset.tab || el.dataset.view || el.id === 'cli-pv-toggle') return; if (disabled) el.disabled = true; });
    const slugInput = $('#cli-slug'); const slugSave = $('#cli-slug-save');
    slugInput.disabled = !state.can.slug; slugSave.disabled = !state.can.slug;
}
// Cambia de pestaña (la vista previa se acomoda a lo que se edita) y de qué se ve en ella. Mismo acomodo que Mi App del cliente (OpTIMiApp.js): si cambia uno, revisar el otro.
function setTab(key) {
    state.tab = key;
    document.querySelectorAll('#cli-editor [data-tab]').forEach((b) => { const on = b.dataset.tab === key; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    document.querySelectorAll('#cli-editor [data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== key; });
    setView(TAB_VIEW[key] || 'all');
}
function setPreviewCollapsed(collapsed) {
    const wrap = document.getElementById('cli-prev-wrap'); if (wrap) wrap.dataset.collapsed = collapsed ? '1' : '0';
    const btn = document.getElementById('cli-pv-toggle'); if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}
function setView(view) {
    state.view = view;
    const wrap = document.getElementById('cli-prev-wrap'); if (wrap) wrap.dataset.view = view;
    document.querySelectorAll('#cli-editor [data-view]').forEach((b) => { if (b.matches('button')) b.setAttribute('aria-pressed', b.dataset.view === view ? 'true' : 'false'); });
}
// ---- App propia en tiendas (pieza 6): el cliente la pide en TI › Mi App en tiendas; SGN la arma en la nube (GitHub › Actions › «Build client APK»), la publica y deja aquí el estado y los enlaces ----
const STORE_STATES = ['none', 'requested', 'building', 'ready'];
function storeGroupHtml() {
    const ed = state.editor; const s = ed.store;
    if (!s) return '';
    const wait = s.status === 'none' ? '' : t('admin.saasCliStoreRequestedBy', { by: s.requestedBy || '—', date: s.requestedAt ? stamp(s.requestedAt) : '—' });
    const urlRow = (id, label, helpKey) => `<label class="cli-row"><span>${esc(label)}</span><input type="url" class="cli-fld" id="${id}" maxlength="480" spellcheck="false" placeholder="https://…" data-help-key="${helpKey}"></label>`;
    return `<div class="cli-grp" data-help-key="cliStore" id="cli-store-grp"><h4>${esc(t('admin.saasCliGrpStore'))} <span class="cli-ch cli-ch-app">${esc(t(ed.storeContracted ? 'admin.saasCliStoreContractedYes' : 'admin.saasCliStoreContractedNo'))}</span></h4>
        <p class="cli-sub">${esc(wait)}</p>
        <label class="cli-row"><span>${esc(t('admin.saasCliStoreStatus'))}</span><select class="cli-fld" id="cli-store-status" data-help-key="saasAppsCli_storeStatus">${STORE_STATES.map((k) => `<option value="${k}">${esc(t(`main.atState_${k}`))}</option>`).join('')}</select></label>
        <label class="cli-row"><span>${esc(t('admin.saasCliStoreVersion'))}</span><input type="text" class="cli-fld" id="cli-store-version" maxlength="20" spellcheck="false" placeholder="1.0.0" data-help-key="saasAppsCli_storeVersion"></label>
        ${urlRow('cli-store-apk', t('admin.saasCliStoreApk'), 'saasAppsCli_storeApk')}${urlRow('cli-store-play', t('admin.saasCliStorePlay'), 'saasAppsCli_storePlay')}${urlRow('cli-store-apple', t('admin.saasCliStoreApple'), 'saasAppsCli_storeApple')}
        <div class="cli-row"><span>${esc(t('admin.saasCliStoreBundle'))}</span><code class="cli-addr">${esc(s.bundleId)}</code></div>
        <div class="cli-inline"><button type="button" class="btn sc-mini" id="cli-store-save" data-help-key="saasAppsCli_storeSave">${esc(t('admin.saasCliStoreSave'))}</button><button type="button" class="btn btn-secondary sc-mini" id="cli-store-copy" data-help-key="saasAppsCli_storeCopy">${esc(t('admin.saasCliStoreCopy'))}</button></div></div>`;
}
function syncStore() {
    const s = state.editor && state.editor.store;
    if (!s || !$('#cli-store-status')) return;
    $('#cli-store-status').value = s.status; $('#cli-store-version').value = s.version;
    $('#cli-store-apk').value = s.apkUrl; $('#cli-store-play').value = s.playUrl; $('#cli-store-apple').value = s.appStoreUrl;
}
const doSaveStore = () => guarded(async () => {
    const ed = state.editor;
    const detail = await call('PUT', `${API}/${ed.clientId}/store`, { status: $('#cli-store-status').value, version: $('#cli-store-version').value, apkUrl: $('#cli-store-apk').value, playUrl: $('#cli-store-play').value, appStoreUrl: $('#cli-store-apple').value });
    adopt(detail, true);
    syncStore();
    Dashboard.showToast(t('admin.saasCliDone'), 'success');
});
async function copyStoreBuildLink() {
    const url = `${window.location.origin}/api/public/client-app-build/${encodeURIComponent(state.editor.config.slug)}`;
    try { await navigator.clipboard.writeText(url); } catch {
        const probe = document.createElement('textarea'); probe.value = url; document.body.appendChild(probe); probe.select();
        try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
        probe.remove();
    }
    Dashboard.showToast(t('admin.saasCliLinkCopied'), 'success');
}
function getPath(obj, path) { return path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj); }
function setPath(obj, path, value) { const keys = path.split('.'); const last = keys.pop(); keys.reduce((o, k) => o[k], obj)[last] = value; }
function syncControls() {
    const ed = state.editor; const w = ed.work; const p = palette(ed);
    document.querySelectorAll('#cli-body [data-p]').forEach((el) => {
        const v = getPath(w, el.dataset.p);
        if (el.type === 'checkbox') el.checked = !!v; else if (el !== document.activeElement) el.value = v == null ? '' : v;
    });
    document.querySelectorAll('#cli-body [data-color]').forEach((el) => { const path = el.dataset.color; const own = getPath(w, path); el.value = own || ({ 'brand.primary': p.primary, 'brand.button': p.button, 'background.color1': p.color1, 'background.color2': p.color2, 'identity.iconColor': p.primary, 'background.overlayColor': '#000000', 'style.cardBorderColor': p.primary, 'style.fieldBorderColor': p.primary }[path] || FALLBACK_PRIMARY); el.classList.toggle('cli-company', !own); });
    // nombre abreviado: lo que se propone sale de placeholder, y el contador dice cuántas de las 12 letras lleva
    const short = $('#cli-short');
    short.placeholder = ed.company.suggestedShortName || '';
    $('#cli-short-count').textContent = t('admin.saasCliShortNameCount', { n: Array.from(w.identity.shortName || '').length });
    // Los logos que la compañía ya tiene cargados (Claro, Oscuro e Institucional): se elige cuál usa la app, o se sube otro con «Cambiar».
    const co = ed.company; const cur = w.brand.logo || '';
    const logoOpts = [['light', co.logo, 'main.styleLight', '#ffffff'], ['dark', co.logoDark, 'main.styleDark', '#1d2735'], ['institutional', co.logoInstitutional, 'main.styleInstitutional', p.primary]].filter(([, data]) => data);
    const logoOn = (k, data) => (k === 'light' ? (!cur || cur === data) : cur === data);
    $('#cli-logo-choices').innerHTML = logoOpts.map(([k, data, label, bg]) => `<button type="button" class="cli-logo-opt${logoOn(k, data) ? ' on' : ''}" data-logo-from="${k}" aria-pressed="${logoOn(k, data)}" aria-label="${esc(t(label))}" data-help-key="appLogoOpcion"><span class="cli-logo-img" style="background:${esc(bg)}"><img src="${esc(data)}" alt=""></span><span>${esc(t(label))}</span></button>`).join('');
    $('#cli-logo-choices-row').hidden = !logoOpts.length;
    document.querySelectorAll('#cli-body [data-bgtype]').forEach((el) => { el.checked = el.value === w.background.type; });
    const type = w.background.type;
    $('#cli-bg-image-row').hidden = type !== 'image';
    $('#cli-bg-angle-row').hidden = !(type === 'gradient' || type === 'pattern'); // el ángulo solo existe en los fondos con degradado
    $('#cli-bg-overlay-row').hidden = type !== 'image'; // la capa de color solo va sobre una imagen
    document.querySelectorAll('#cli-body [data-pv]').forEach((el) => { el.checked = String(getPath(w, el.dataset.pv)) === el.value; });
    const stl = w.style || {};
    document.querySelector('#cli-body [data-color="style.cardBorderColor"]').closest('.cli-row').hidden = !(stl.cardBorderWidth > 0); // el color del contorno solo cuando hay contorno
    document.querySelector('#cli-body [data-color="style.fieldBorderColor"]').closest('.cli-row').hidden = !(stl.fieldBorderWidth > 0);
    $('#cli-glass-row').hidden = !stl.glass; // la opacidad solo con la tarjeta de cristal
    document.querySelectorAll('#cli-body input[type="range"][data-p]').forEach((el) => { const out = el.parentElement.querySelector('.cli-rangeval'); if (out) out.textContent = `${el.value}${el.dataset.unit || ''}`; });
    document.querySelector('#cli-body [data-color="background.color2"]').closest('.cli-row').hidden = type === 'solid' || type === 'image';
    $('#cli-logo-thumb').innerHTML = (w.brand.logo || ed.company.logo) ? `<img src="${esc(w.brand.logo || ed.company.logo)}" alt="" class="cli-thumb">` : '';
    $('#cli-bg-thumb').innerHTML = w.background.image ? `<img src="${esc(w.background.image)}" alt="" class="cli-thumb">` : '';
    $('#cli-slug').value = $('#cli-slug') === document.activeElement ? $('#cli-slug').value : ed.config.slug;
    $('#cli-address').textContent = `${location.origin}/c/${ed.config.slug}`;
    $('#cli-code').textContent = ed.config.slug;
    $('#cli-slug-warn').hidden = !ed.config.published;
    document.querySelectorAll('#cli-body [data-fmt-toggle]').forEach((b) => { const [k, prop] = b.dataset.fmtToggle.split('.'); b.setAttribute('aria-pressed', String(!!fmtOf(ed, k)[prop])); });
    document.querySelectorAll('#cli-body [data-fmt-set]').forEach((b) => { const [k, prop] = b.dataset.fmtSet.split('.'); b.setAttribute('aria-pressed', String(fmtOf(ed, k)[prop] === b.dataset.v)); });
    document.querySelectorAll('#cli-body [data-fmt-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fmtPick === state.fmt)));
    // «＋ Agregar»: destino del enlace según a dónde lleva, miniatura de la imagen y aviso de contraste bajo
    document.querySelectorAll('#cli-body [data-add-set]').forEach((b) => { b.setAttribute('aria-pressed', String(getPath(state.editor.work, `adds.${b.dataset.addSet}`) === b.dataset.v)); });
    document.querySelectorAll('#cli-body [data-add-to]').forEach((el) => { const a = (state.editor.work.adds || {})[el.dataset.addTo]; el.placeholder = a ? t(ADD_TO_PLACEHOLDER[a.link.kind] || ADD_TO_PLACEHOLDER.mail) : ''; });
    document.querySelectorAll('#cli-body [data-add-thumb]').forEach((img) => { const a = (state.editor.work.adds || {})[img.dataset.addThumb]; const data = a && a.img ? a.img.data : ''; if (data) img.src = data; else img.removeAttribute('src'); img.hidden = !data; const clear = img.parentElement.querySelector('[data-add-img-clear]'); if (clear) clear.hidden = !data; const pick = img.parentElement.querySelector('[data-add-pick]'); if (pick) pick.textContent = t(data ? 'admin.saasCliAddImgChange' : 'admin.saasCliAddImgPick'); });
    const contrastWarn = document.querySelector('#cli-body [data-contrast-warn]'); if (contrastWarn) contrastWarn.hidden = !lowContrast(state.editor, state.fmt);
    ['web', 'app'].forEach((k) => { const tab = document.getElementById(`cli-tab-${k}`); if (!tab) return; const on = !!w.channels[k]; tab.dataset.on = on ? '1' : '0'; const badgeEl = tab.querySelector('.cli-tab-state'); if (badgeEl) badgeEl.textContent = t(on ? 'main.maTabOn' : 'main.maTabOff'); });
}
function readImage(file, maxBytes, onDone) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) { Dashboard.showToast(t('admin.saasCliErr_IMAGE'), 'error'); return; }
    if (file.size > maxBytes) { Dashboard.showToast(t('admin.saasCliErr_IMAGE_SIZE'), 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => onDone(String(reader.result));
    reader.readAsDataURL(file);
}
function bindEditor() {
    const body = document.getElementById('cli-body');
    const touch = () => { syncControls(); renderPreviews(); };
    body.addEventListener('input', (event) => {
        const el = event.target; const ed = state.editor;
        if (el.dataset.p && el.type !== 'checkbox') setPath(ed.work, el.dataset.p, el.type === 'range' ? Number(el.value) : el.value);
        else if (el.dataset.color) setPath(ed.work, el.dataset.color, el.value);
        else if (el.id === 'cli-slug') return;
        else return;
        touch();
    });
    body.addEventListener('change', (event) => {
        const el = event.target; const ed = state.editor;
        if (el.dataset.p && el.type === 'checkbox') setPath(ed.work, el.dataset.p, el.checked);
        else if (el.dataset.bgtype !== undefined) ed.work.background.type = el.value;
        else if (el.dataset.pv) setPath(ed.work, el.dataset.pv, el.dataset.num ? Number(el.value) : el.value);
        else if (el.dataset.addFile) { const addKey = el.dataset.addFile; readImage(el.files[0], MAX_ADD_IMAGE_BYTES, (data) => { const a = addsOf(state.editor, addKey); a.img.data = data; a.img.on = true; touch(); }); el.value = ''; return; }
        else if (el.id === 'cli-logo-file') { readImage(el.files[0], MAX_LOGO_BYTES, (data) => { ed.work.brand.logo = data; touch(); }); el.value = ''; return; }
        else if (el.id === 'cli-bg-file') { readImage(el.files[0], MAX_IMAGE_BYTES, (data) => { ed.work.background.image = data; ed.work.background.type = 'image'; touch(); }); el.value = ''; return; }
        else return;
        touch();
    });
    body.addEventListener('click', (event) => {
        const btn = event.target.closest('button');
        if (!btn) return;
        const ed = state.editor;
        if (btn.id === 'cli-pv-toggle') setPreviewCollapsed(document.getElementById('cli-prev-wrap').dataset.collapsed !== '1');
        else if (btn.dataset.tab) setTab(btn.dataset.tab);
        else if (btn.dataset.view) setView(btn.dataset.view);
        else if (btn.dataset.fmtPick) selectFormatEl(btn.dataset.fmtPick);
        else if (btn.dataset.fmtToggle) toggleFormat(btn.dataset.fmtToggle);
        else if (btn.dataset.fmtSet) setFormat(btn.dataset.fmtSet, btn.dataset.v);
        else if (btn.dataset.addMenu !== undefined) toggleAddMenu(btn);
        else if (btn.dataset.addOn) addOn(btn.dataset.addOn);
        else if (btn.dataset.addOff) addOff(btn.dataset.addOff);
        else if (btn.dataset.addSet) addSet(btn.dataset.addSet, btn.dataset.v);
        else if (btn.dataset.addPick) addPick(btn.dataset.addPick);
        else if (btn.dataset.addImgClear) addImgClear(btn.dataset.addImgClear);
        else if (btn.dataset.fmtReset) resetFormat(btn.dataset.fmtReset);
        else if (btn.dataset.fmtClear) { setPath(ed.work, btn.dataset.fmtClear, ''); touch(); }
        else if (btn.dataset.clear) { setPath(ed.work, btn.dataset.clear, ''); touch(); }
        else if (btn.id === 'cli-logo-pick') $('#cli-logo-file').click();
        else if (btn.id === 'cli-logo-reset') { ed.work.brand.logo = ''; touch(); }
        else if (btn.dataset.logoFrom) { const co = ed.company; const data = { light: co.logo, dark: co.logoDark, institutional: co.logoInstitutional }[btn.dataset.logoFrom] || ''; ed.work.brand.logo = btn.dataset.logoFrom === 'light' ? '' : data; touch(); }
        else if (btn.id === 'cli-bg-pick') $('#cli-bg-file').click();
        else if (btn.id === 'cli-bg-reset') { ed.work.background.image = ''; touch(); }
        else if (btn.id === 'cli-slug-save') saveSlug();
        else if (btn.id === 'cli-icon-dl') downloadIcon();
        else if (btn.id === 'cli-store-save') doSaveStore();
        else if (btn.id === 'cli-store-copy') copyStoreBuildLink();
        else if (btn.id === 'cli-link-copy') copyLink();
        else if (btn.id === 'cli-link-open' && ed.link) window.open(ed.link.url, '_blank', 'noopener');
        else if (btn.id === 'cli-link-qr' && ed.link) downloadQr(ed.link.qrRows, ed.link.slug);
    });
    body.addEventListener('click', (event) => { const el = event.target.closest && event.target.closest('#cli-previews [data-el]'); if (el) { setTab('both'); selectFormatEl(el.dataset.el); const box = document.getElementById('cli-fmt-ctrls'); if (box && box.scrollIntoView) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }); // tocar algo en la vista previa lo elige para editarlo
    body.addEventListener('keydown', (event) => { // flechas entre las pestañas
        const tab = event.target.closest && event.target.closest('[role="tab"]');
        if (!tab || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        const all = Array.from(body.querySelectorAll('[role="tab"]')); const at = all.indexOf(tab);
        const next = event.key === 'Home' ? all[0] : (event.key === 'End' ? all[all.length - 1] : all[(at + (event.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]);
        event.preventDefault(); next.focus(); setTab(next.dataset.tab);
    });
}
// ---- Enlace y QR: la dirección del cliente y su QR (la cuadrícula viene del servidor; aquí solo se dibuja) ----
function qrSvg(rows) {
    const n = rows.length; const quiet = 4; const size = n + quiet * 2;
    let d = '';
    rows.forEach((row, y) => { let x = 0; while (x < n) { if (row[x] === '1') { let end = x; while (end < n && row[end] === '1') end += 1; d += `M${x + quiet} ${y + quiet}h${end - x}v1h-${end - x}z`; x = end; } else x += 1; } });
    return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function downloadQr(rows, slug) {
    const n = rows.length; const quiet = 4; const scale = 12; const size = (n + quiet * 2) * scale;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = '#000';
    rows.forEach((row, y) => { for (let x = 0; x < n; x += 1) if (row[x] === '1') ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale); });
    canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `qr-${slug}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
}
async function loadLink() {
    const ed = state.editor;
    if (!ed || !state.can.link || !$('#cli-link-grp')) return;
    try {
        const link = await call('GET', `${API}/${ed.clientId}/link`);
        if (state.editor !== ed) return;
        ed.link = link;
        $('#cli-link-url').textContent = link.url;
        $('#cli-link-state').textContent = t(link.live ? 'admin.saasCliLinkLive' : 'admin.saasCliLinkNotLive');
        $('#cli-qr').innerHTML = qrSvg(link.qrRows);
    } catch (err) {
        $('#cli-link-state').textContent = t('admin.saasCliLinkError');
    }
}
async function copyLink() {
    const url = state.editor && state.editor.link && state.editor.link.url;
    if (!url) return;
    try { await navigator.clipboard.writeText(url); } catch {
        const probe = document.createElement('textarea'); probe.value = url; document.body.appendChild(probe); probe.select();
        try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
        probe.remove();
    }
    Dashboard.showToast(t('admin.saasCliLinkCopied'), 'success');
}
// ---- guardar, publicar, quitar ----
function adopt(detail, keepWork) {
    const ed = state.editor;
    ed.company = detail.company; ed.config = detail.config; ed.reserved = detail.reserved; state.can = { ...state.can, ...detail.can };
    ed.store = detail.store; ed.storeContracted = detail.storeContracted;
    if (!keepWork) { ed.work = clone(detail.config.draft); ed.savedJson = JSON.stringify(detail.config.draft); }
}
async function guarded(fn) {
    const errorEl = $('#cli-error');
    errorEl.hidden = true;
    try { await fn(); } catch (err) {
        errorEl.textContent = explain(err);
        errorEl.hidden = false;
        if (err.body && ['EXISTS', 'NOT_FOUND'].includes(err.body.code)) loadList();
    }
}
async function saveDraft() {
    const ed = state.editor;
    const detail = await call('PUT', `${API}/${ed.clientId}/draft`, { draft: ed.work });
    adopt(detail, false);
    syncControls(); renderPreviews();
}
const doSave = () => guarded(async () => { await saveDraft(); Dashboard.showToast(t('admin.saasCliSaved'), 'success'); loadList(); });
const doPublish = () => guarded(async () => {
    const ed = state.editor;
    if (JSON.stringify(ed.work) !== ed.savedJson) await saveDraft();
    let detail;
    const icon = await renderIconPngs(ed);
    try { detail = await call('POST', `${API}/${ed.clientId}/publish`, { icon }); } catch (err) {
        // El cliente ya cambió su «Mi App» después de lo inicial: publicar sobrescribe sus cambios, así que se pide confirmar.
        if (!(err.body && err.body.code === 'CLIENT_CHANGED')) throw err;
        const confirmFn = (window.Dashboard && window.Dashboard.confirm) || window.confirm;
        if (!(await confirmFn(t('admin.saasCliClientChangedConfirm', { by: err.body.changedBy || '—', date: stamp(err.body.changedAt) })))) return;
        detail = await call('POST', `${API}/${ed.clientId}/publish`, { force: true, icon });
    }
    adopt(detail, false);
    syncControls(); renderPreviews(); loadLink();
    Dashboard.showToast(t('admin.saasCliPublished'), 'success');
    loadList();
});
function saveSlug() {
    guarded(async () => {
        const ed = state.editor;
        const detail = await call('PUT', `${API}/${ed.clientId}/slug`, { slug: $('#cli-slug').value });
        adopt(detail, true);
        syncControls(); renderPreviews(); loadLink();
        Dashboard.showToast(t('admin.saasCliDone'), 'success');
        loadList();
    });
}
function askRemove() {
    const box = $('#cli-remove-box');
    box.hidden = false;
    box.querySelector('p').textContent = t('admin.saasCliRemoveConfirm', { client: state.editor.company.name });
}
const doRemove = () => guarded(async () => {
    const ed = state.editor;
    await call('DELETE', `${API}/${ed.clientId}`);
    Dashboard.showToast(t('admin.saasCliDone'), 'success');
    closeEditor();
    loadList();
});
// ---- abrir y cerrar el editor ----
function closeEditor() {
    state.editor = null;
    document.getElementById('cli-editor').hidden = true;
    if (window.Dashboard && Dashboard.clearPageActions) Dashboard.clearPageActions();
    document.getElementById('cli-list').hidden = false;
}
async function openEditor(clientId) {
    const listError = document.getElementById('ss-error');
    try {
        let detail = await call('GET', `${API}/${clientId}`);
        if (!detail.config) {
            if (!state.can.edit) return;
            detail = await call('POST', `${API}/${clientId}`, {});
            loadList();
        }
        state.editor = { clientId, company: detail.company, config: detail.config, reserved: detail.reserved, store: detail.store, storeContracted: detail.storeContracted, work: clone(detail.config.draft), savedJson: JSON.stringify(detail.config.draft) };
        state.can = { ...state.can, ...detail.can };
    } catch (err) { listError.textContent = explain(err); listError.hidden = false; return; }
    state.tab = 'both'; state.fmt = 'name';
    const ed = state.editor;
    const root = document.getElementById('cli-editor');
    root.innerHTML = `<div class="cli-frame" id="cli-frame"><div class="cli-head cli-topbar"><div><button type="button" class="cli-link" id="cli-back" data-help-key="saasAppsCli_back">‹${esc(t('admin.saasCliBack'))}</button><h3>${esc(t('admin.saasCliTitle', { client: ed.company.name }))}</h3><div id="cli-status" class="cli-statusline"></div></div>
        <div class="cli-actions" data-help-key="cliDraft"><button type="button" class="btn btn-secondary" id="cli-save" data-help-key="saasAppsCli_saveDraft"${state.can.edit ? '' : ' disabled'}>${esc(t('admin.saasCliSaveDraft'))}</button><button type="button" class="btn" id="cli-publish" data-help-key="saasAppsCli_publish"${state.can.publish ? '' : ' disabled'}>${esc(t('admin.saasCliPublish'))}</button>${state.can.remove ? `<button type="button" class="btn btn-secondary" id="cli-remove" data-help-key="saasAppsCli_remove">${esc(t('admin.saasCliRemove'))}</button>` : ''}</div></div>
        <p class="admin-error" id="cli-error" hidden></p>
        <div class="cli-remove" id="cli-remove-box" hidden><p></p><div class="admin-form-actions"><button type="button" class="btn" id="cli-remove-yes" data-help-key="saasAppsCli_removeYes">${esc(t('admin.saasCliRemoveYes'))}</button><button type="button" class="btn btn-secondary" id="cli-remove-no">${esc(t('admin.saasCliCancel'))}</button></div></div>
        <div id="cli-body"></div></div>`;
    document.getElementById('cli-list').hidden = true;
    root.hidden = false;
    if (window.Dashboard && Dashboard.setPageActions && Dashboard.setPageActions(root.querySelector('.cli-head'))) document.querySelector('#page-actions .cli-head').classList.add('cli-docked');
    buildEditor();
    syncStore();
    renderPreviews();
    loadLink();
    document.getElementById('cli-back').addEventListener('click', () => { closeEditor(); loadList(); });
    document.getElementById('cli-save').addEventListener('click', doSave);
    document.getElementById('cli-publish').addEventListener('click', doPublish);
    document.getElementById('cli-remove')?.addEventListener('click', askRemove);
    document.getElementById('cli-remove-yes').addEventListener('click', doRemove);
    document.getElementById('cli-remove-no').addEventListener('click', () => { document.getElementById('cli-remove-box').hidden = true; });
    bindEditor();
}
document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-cli-act]');
    if (!btn) return;
    openEditor(Number(btn.dataset.cliClient));
});
window.addEventListener('beforeunload', (event) => { if (state.editor && JSON.stringify(state.editor.work) !== state.editor.savedJson) { event.preventDefault(); event.returnValue = ''; } });

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-apps-clientes-saas' });
        if (!role) return;
        await loadList();
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
        document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    } catch (err) {
        console.error('Apps Nuestros Clientes failed to initialize:', err);
    }
})();
})();
