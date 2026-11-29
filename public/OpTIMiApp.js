// ---------------------------------------------------------------------------
// TI › Configuración Compañía › Mi App: el cliente ajusta SU app (el inicio de sesión de computadora y celular) desde su propio sistema. SGN la deja armada como INICIAL (Apps Nuestros Clientes) y aquí el administrador del cliente
// cambia la marca, el fondo, los textos y qué se muestra, y PUBLICA directo (sin aprobación de SGN). «Volver a lo inicial» regresa a lo que SGN dejó. Lo que NO cambia el cliente: la clave de la empresa y la identidad de la app (nombre
// abreviado y color del ícono): se ven bloqueadas y para cambiarlas hay «Pedir cambio a SGN». Rutas en server.js (/api/business/mi-app). Es el mismo editor de Admin-AppsClientes.js (SGN) adaptado a un solo cliente: si cambia uno, revisar el otro.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/mi-app';
const HISTORY_KEY = 'mi-app';
const FALLBACK_PRIMARY = '#3a4bc9';
const MAX_LOGO_BYTES = 350 * 1024;
const MAX_IMAGE_BYTES = 700 * 1024;
const $ = (id) => document.getElementById(id);
const q = (sel) => document.querySelector(`#ma-root ${sel}`);
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const stamp = (at) => { const d = new Date(`${String(at).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const clone = (o) => JSON.parse(JSON.stringify(o));
// state: { company, config, canEdit, name, work (borrador de trabajo), savedJson, link }
let state = null;

async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function explain(err) {
    const code = err.body && err.body.code;
    for (const key of [`main.ma_${code}`, `main.maErr_${code}`, `admin.saasCliErr_${code}`]) {
        const text = Dashboard.t(key);
        if (text !== key) return text;
    }
    return t('admin.saasCliErr_default');
}
function showError(text) { $('ma-error').textContent = text || ''; $('ma-error').hidden = !text; }

// ---- colores, fondo y vista previa (igual que Admin-AppsClientes.js) ----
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
// ---- el ícono de la app (solo se ve y se baja: la identidad la cambia SGN) ----
function iconIdentity(ed) {
    const id = ed.work.identity || { shortName: '', iconColor: '' };
    return { name: id.shortName || ed.company.suggestedShortName || '', color: id.iconColor || palette(ed).primary, logo: ed.work.brand.logo || ed.company.logo || '' };
}
function iconSvg(ed) {
    const id = iconIdentity(ed);
    const [r, g, b] = hexToRgb(id.color);
    const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62;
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
        <button type="button" class="btn btn-secondary sc-mini" id="ma-icon-dl" data-help-key="tiMiApp_iconoDescargar">${esc(t('admin.saasCliIconDownload'))}</button></div>`;
}
// Opción C (instalar desde la dirección del cliente): al PUBLICAR se dibuja el ícono en PNG de 512 y 192 px y se manda con la publicación (igual que en Admin-AppsClientes.js).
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
    const img = new Image();
    img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1024; canvas.height = 1024;
        canvas.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
        canvas.toBlob((blob) => {
            if (!blob) { Dashboard.showToast(t('admin.saasCliIconError'), 'error'); return; }
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = `icono-${state.config.slug}.png`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            Dashboard.showToast(t('admin.saasCliIconDownloaded'), 'success');
        }, 'image/png');
    };
    img.onerror = () => Dashboard.showToast(t('admin.saasCliIconError'), 'error');
    img.src = iconUri(state);
}
// ---- enlace y QR ----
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
    try {
        const link = await call('GET', `${API}/link`);
        state.link = link;
        q('#ma-link-url').textContent = link.url;
        q('#ma-link-state').textContent = t(link.live ? 'admin.saasCliLinkLive' : 'admin.saasCliLinkNotLive');
        q('#ma-qr').innerHTML = qrSvg(link.qrRows);
    } catch (err) { q('#ma-link-state').textContent = t('admin.saasCliLinkError'); }
}
async function copyLink() {
    const url = state.link && state.link.url;
    if (!url) return;
    try { await navigator.clipboard.writeText(url); } catch {
        const probe = document.createElement('textarea'); probe.value = url; document.body.appendChild(probe); probe.select();
        try { document.execCommand('copy'); } catch { /* sin portapapeles */ }
        probe.remove();
    }
    Dashboard.showToast(t('admin.saasCliLinkCopied'), 'success');
}

// ---- el encabezado, el estado y los botones ----
const stateChip = (status) => `<span class="exp-chip exp-chip-${{ default: 'cancelled', draft: 'pending', published: 'approved', published_changes: 'negotiating' }[status] || 'cancelled'}">${esc(t(`main.cliState_${status}`))}</span>`;
function renderTitle() {
    const title = state.name ? t('main.maTitle', { name: state.name }) : t('main.maTitleBare');
    const el = $('ma-title'); if (el) { el.removeAttribute('data-i18n'); el.textContent = title; }
    document.title = title;
}
function renderStatus() {
    const c = state.config;
    const dirty = JSON.stringify(state.work) !== state.savedJson;
    const published = c.published ? (c.dirty || dirty ? 'published_changes' : 'published') : 'draft';
    const lines = [];
    lines.push(c.hasInitial && c.initialAt ? t('main.maInitialLine', { date: stamp(c.initialAt) }) : t('main.maNoInitial'));
    if (c.clientChangedAt) lines.push(t('main.maChangedLine', { by: c.clientChangedBy || '—', date: stamp(c.clientChangedAt) }));
    if (dirty) lines.push(t('admin.saasCliUnsaved'));
    $('ma-status').innerHTML = `${stateChip(published)} <span class="cli-sub">${esc(lines.join(' · '))}</span>`;
    const save = $('ma-save'); const pub = $('ma-publish'); const restore = $('ma-restore');
    if (save) save.disabled = !dirty;
    if (pub) pub.disabled = !(dirty || c.dirty || !c.published);
    if (restore) restore.disabled = !c.hasInitial;
}
function renderPreviews() {
    const ed = state;
    const phones = `${ed.work.show.welcomeScreen ? phoneWelcome(ed) : ''}${phoneLogin(ed)}`;
    $('ma-previews').innerHTML = `<div class="cli-pv-web"><span class="cli-prev-cap">${esc(t('admin.saasCliPrevWeb'))}</span>${webPreview(ed)}</div><div class="cli-pv-phones"><span class="cli-prev-cap">${esc(t('admin.saasCliPrevApp'))}</span><div class="cli-phones${ed.work.channels.app ? '' : ' cli-off'}">${phones}</div></div>`;
    $('ma-previews').querySelectorAll('[data-el]').forEach((e) => e.classList.toggle('cli-el-sel', e.dataset.el === state.fmt)); // lo que se está editando queda con contorno
    const iconBox = $('ma-icon-prev');
    if (iconBox) iconBox.innerHTML = `<span class="cli-prev-cap">${esc(t('admin.saasCliPrevIcon'))}</span>${iconPreview(ed)}`;
    renderStatus();
}

// ---- los controles ----
function toggleRow(path, label) { return `<label class="cli-row"><span>${esc(label)}</span><input type="checkbox" data-p="${path}" class="cli-tgl" data-help-key="tiMiApp_toggle_${path.split('.').join('_')}"></label>`; }
const COLOR_HELP_KEYS = { 'brand.primary': 'tiMiApp_colorPrincipal', 'brand.button': 'tiMiApp_colorBoton', 'background.color1': 'tiMiApp_fondoColor1', 'background.color2': 'tiMiApp_fondoColor2', 'background.overlayColor': 'tiMiApp_fondoCapaColor', 'style.cardBorderColor': 'tiMiApp_estColorContornoTarjeta', 'style.fieldBorderColor': 'tiMiApp_estColorContornoCampos' };
function colorRow(path, label) { return `<div class="cli-row"><span>${esc(label)}</span><span class="cli-inline"><input type="color" data-color="${path}" data-help-key="${COLOR_HELP_KEYS[path]}" aria-label="${esc(label)}"><button type="button" class="cli-link" data-clear="${path}" data-help-key="tiMiApp_colorQuitar">${esc(t('admin.saasCliColorReset'))}</button></span></div>`; }
// Mi App por dispositivo (Daniel, 2026-11-29: «sí a lo recomendado, hazlo por piezas»; maqueta v4): tres pestañas (Los dos · Computadora · Celular) con solo lo suyo, barra fija arriba y vista previa grande al lado.
// Es solo el ORDEN en pantalla: los controles, sus data-p / data-color / ids y lo que se guarda y se publica son los de siempre.
const TABS = [['both', 'bx-devices', 'main.maTabBoth', 'tiMiApp_tabLosDos'], ['web', 'bx-desktop', 'main.maTabWeb', 'tiMiApp_tabComputadora'], ['app', 'bx-mobile', 'main.maTabApp', 'tiMiApp_tabCelular']];
const TAB_VIEW = { both: 'all', web: 'pc', app: 'app' }; // qué muestra la vista previa al cambiar de pestaña
function chipRow(path, label, options, helpKey, numeric) { return `<div class="cli-row cli-chiprow"><span>${esc(label)}</span><span class="cli-bgopt" role="radiogroup" aria-label="${esc(label)}" data-help-key="${helpKey}">${options.map(([v, text]) => `<label><input type="radio" name="st-${path}" value="${v}" data-pv="${path}"${numeric ? ' data-num="1"' : ''}><span>${esc(text)}</span></label>`).join('')}</span></div>`; }

// Panel «Elementos del inicio»: se elige un elemento (con los chips o tocándolo en la vista previa) y se le cambia texto y formato. La estructura se arma al elegir; los estados (pulsado, valores) los pone syncControls.
const fmtSeg = (path, options, label, helpKey) => `<span class="cli-seg" role="group" aria-label="${esc(label)}" data-help-key="${helpKey}">${options.map(([v, text]) => `<button type="button" data-fmt-set="${path}" data-v="${v}" aria-pressed="false">${esc(text)}</button>`).join('')}</span>`;
function buildFormatPanel() {
    const key = state.fmt;
    const box = document.getElementById('ma-fmt-ctrls'); if (!box) return;
    const aligns = [['auto', t('admin.saasCliFmtAuto')], ['left', t('admin.saasCliFmtLeft')], ['center', t('admin.saasCliFmtCenter')], ['right', t('admin.saasCliFmtRight')]];
    let h = `<div class="cli-fmt-head"><b>${esc(t(FMT_LABELS[key]))}</b><button type="button" class="cli-link" data-fmt-reset="${key}" data-help-key="tiMiApp_fmtReset">${esc(t('admin.saasCliFmtReset'))}</button></div>`;
    if (key === 'logo') {
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtSize'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="50" max="260" step="5" data-p="format.logo.size" data-unit="%" aria-label="${esc(t('admin.saasCliFmtSize'))}" data-help-key="tiMiApp_fmtTamano"><span class="cli-rangeval"></span></span></div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtAlign'))}</span>${fmtSeg('logo.align', aligns, t('admin.saasCliFmtAlign'), 'tiMiApp_fmtAlineacion')}</div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtPlate'))}</span>${fmtSeg('logo.plate', [['white', t('admin.saasCliFmtPlateWhite')], ['clear', t('admin.saasCliFmtPlateClear')], ['round', t('admin.saasCliFmtPlateRound')]], t('admin.saasCliFmtPlate'), 'tiMiApp_fmtPlaca')}</div>`;
    } else {
        const path = FMT_TEXT_PATH[key];
        const clear = { name: 'admin.saasCliFmtUseCompany', greet: 'admin.saasCliFmtUseAuto', forgot: 'admin.saasCliFmtUseDefault' }[key];
        h += `<label class="cli-row"><span>${esc(t('admin.saasCliFmtText'))}</span><input type="text" class="cli-fld" data-p="${path}" maxlength="80" data-fmt-text="${key}" data-help-key="tiMiApp_fmtTexto"></label>`;
        if (clear) h += `<button type="button" class="cli-link" data-fmt-clear="${path}" data-help-key="tiMiApp_fmtTexto">${esc(t(clear))}</button>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtSize'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="60" max="220" step="5" data-p="format.${key}.size" data-unit="%" aria-label="${esc(t('admin.saasCliFmtSize'))}" data-help-key="tiMiApp_fmtTamano"><span class="cli-rangeval"></span></span></div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtStyle'))}</span><span class="cli-tgs" role="group" data-help-key="tiMiApp_fmtEstilo"><button type="button" class="cli-tg" data-fmt-toggle="${key}.bold" aria-pressed="false" title="${esc(t('admin.saasCliFmtBold'))}" aria-label="${esc(t('admin.saasCliFmtBold'))}"><b>B</b></button><button type="button" class="cli-tg" data-fmt-toggle="${key}.italic" aria-pressed="false" title="${esc(t('admin.saasCliFmtItalic'))}" aria-label="${esc(t('admin.saasCliFmtItalic'))}"><i>I</i></button><button type="button" class="cli-tg" data-fmt-toggle="${key}.underline" aria-pressed="false" title="${esc(t('admin.saasCliFmtUnderline'))}" aria-label="${esc(t('admin.saasCliFmtUnderline'))}"><u>U</u></button><button type="button" class="cli-tg" data-fmt-toggle="${key}.upper" aria-pressed="false" title="${esc(t('admin.saasCliFmtUpper'))}" aria-label="${esc(t('admin.saasCliFmtUpper'))}">AA</button></span></div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtAlign'))}</span>${fmtSeg(`${key}.align`, aligns, t('admin.saasCliFmtAlign'), 'tiMiApp_fmtAlineacion')}</div>`;
        h += `<div class="cli-row"><span>${esc(t('admin.saasCliFmtColor'))}</span><span class="cli-swatches" role="group" aria-label="${esc(t('admin.saasCliFmtColor'))}" data-help-key="tiMiApp_fmtColor">${[['auto', 'admin.saasCliFmtColorAuto'], ['white', 'admin.saasCliFmtColorWhite'], ['dark', 'admin.saasCliFmtColorDark'], ['brand', 'admin.saasCliFmtColorBrand']].map(([v, label]) => `<button type="button" class="cli-sw cli-sw-${v}" data-fmt-set="${key}.color" data-v="${v}" aria-pressed="false" title="${esc(t(label))}" aria-label="${esc(t(label))}"></button>`).join('')}</span></div>`;
    }
    if (key !== 'logo') h += `<p class="cli-warn" data-contrast-warn role="status" data-help-key="tiMiApp_addContrast" hidden>${esc(t('admin.saasCliContrastLow'))}</p>${addsSection(key)}`;
    box.innerHTML = h;
    if (!state.canEdit) box.querySelectorAll('input, button').forEach((el) => { el.disabled = true; }); // solo lectura: se ve pero no se toca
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
    const a = addsOf(state, key);
    const on = ADD_TYPES.filter((k) => a[k].on); const off = ADD_TYPES.filter((k) => !a[k].on);
    const field = (path, label, max, kind) => `<label class="cli-row"><span>${esc(label)}</span><input type="text" class="cli-fld" data-p="adds.${key}.${path}" maxlength="${max}"${kind ? ` data-add-to="${key}"` : ''}></label>`;
    const forms = on.map((k) => {
        let body = '';
        if (k === 'desc') body = field('desc.text', t(ADD_LABELS.desc), 160);
        else if (k === 'notice') body = field('notice.text', t('admin.saasCliAddNoticeText'), 200);
        else if (k === 'link') body = `${field('link.text', t('admin.saasCliAddLinkText'), 60)}<div class="cli-row"><span>${esc(t('admin.saasCliAddLinkTo'))}</span><span class="cli-seg" role="group" aria-label="${esc(t('admin.saasCliAddLinkTo'))}">${ADD_KINDS.map(([v, label]) => `<button type="button" data-add-set="${key}.link.kind" data-v="${v}" aria-pressed="false">${esc(t(label))}</button>`).join('')}</span></div>${field('link.to', t('admin.saasCliAddLinkDest'), 160, true)}`;
        else body = `<div class="cli-row"><span>${esc(t(ADD_LABELS.img))}</span><span class="cli-inline"><img class="cli-add-thumb" data-add-thumb="${key}" alt="" hidden><button type="button" class="cli-link" data-add-pick="${key}">${esc(t('admin.saasCliAddImgPick'))}</button><button type="button" class="cli-link" data-add-img-clear="${key}">${esc(t('admin.saasCliAddImgClear'))}</button><input type="file" hidden data-add-file="${key}" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"></span></div>`;
        return `<div class="cli-addform" data-help-key="tiMiApp_add${k[0].toUpperCase()}${k.slice(1)}"><div class="cli-addform-h"><b>${esc(t(ADD_LABELS[k]))}</b><button type="button" class="cli-link" data-add-off="${key}.${k}" aria-label="${esc(t('admin.saasCliAddRemove'))}: ${esc(t(ADD_LABELS[k]))}">${esc(t('admin.saasCliAddRemove'))}</button></div>${body}</div>`;
    }).join('');
    const menu = off.length ? `<div class="cli-addwrap"><button type="button" class="cli-addbtn" data-add-menu aria-haspopup="true" aria-expanded="false" data-help-key="tiMiApp_addMenu">${esc(t('admin.saasCliAddBtn'))}</button><div class="cli-addmenu" role="menu" hidden>${off.map((k) => `<button type="button" role="menuitem" data-add-on="${key}.${k}"><span>${esc(t(ADD_LABELS[k]))}</span><small>${esc(t(ADD_HINTS[k]))}</small></button>`).join('')}</div></div>` : '';
    const note = ADD_WEB_ONLY.includes(key) ? `<p class="cli-hint">${esc(t('admin.saasCliAddWebOnly'))}</p>` : '';
    return `<div class="cli-adds-ed"><div class="cli-adds-bar">${on.map((k) => `<span class="cli-addchip">${esc(t(ADD_LABELS[k]))}</span>`).join('')}${menu}</div>${note}${forms}</div>`;
}
function rebuildAdds() { buildFormatPanel(); syncControls(); renderPreviews(); }
function toggleAddMenu(btn) { const menu = btn.parentElement.querySelector('.cli-addmenu'); if (!menu) return; menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); }
function addOn(path) { const [k, type] = path.split('.'); addsOf(state, k)[type].on = true; rebuildAdds(); }
function addOff(path) { const [k, type] = path.split('.'); const a = addsOf(state, k); a[type] = addDefault()[type]; rebuildAdds(); } // quitar un agregado borra también lo que tenía escrito
function addSet(path, value) { setPath(state.work, `adds.${path}`, value); syncControls(); renderPreviews(); }
function addPick(key) { const input = document.querySelector(`[data-add-file="${key}"]`); if (input) input.click(); }
function addImgClear(key) { addsOf(state, key).img.data = ''; syncControls(); renderPreviews(); }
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
function toggleFormat(path) { const [k, prop] = path.split('.'); const w = state.work; if (!w.format) w.format = JSON.parse(JSON.stringify(FMT_DEFAULT)); w.format[k][prop] = !w.format[k][prop]; syncControls(); renderPreviews(); }
function setFormat(path, value) { const [k, prop] = path.split('.'); const w = state.work; if (!w.format) w.format = JSON.parse(JSON.stringify(FMT_DEFAULT)); w.format[k][prop] = value; syncControls(); renderPreviews(); }
function resetFormat(key) {
    const w = state.work; if (!w.format) w.format = JSON.parse(JSON.stringify(FMT_DEFAULT));
    w.format[key] = JSON.parse(JSON.stringify(FMT_DEFAULT[key]));
    const path = FMT_TEXT_PATH[key]; if (path && ['name', 'greet', 'forgot'].includes(key)) setPath(w, path, '');
    syncControls(); renderPreviews();
}
function buildEditor() {
    const id = iconIdentity(state);
    const tabs = TABS.map(([k, icon, label, help]) => `<button type="button" class="cli-tab" role="tab" id="ma-tab-${k}" data-tab="${k}" aria-controls="ma-pane-${k}" aria-selected="false" data-help-key="${help}"><i class="bx ${icon}" aria-hidden="true"></i><span class="cli-tab-nm">${esc(t(label))}</span>${k === 'both' ? '' : `<span class="cli-tab-state" data-state-for="${k}"></span>`}</button>`).join('');
    const pane = (k) => `class="cli-pane" role="tabpanel" id="ma-pane-${k}" aria-labelledby="ma-tab-${k}" data-pane="${k}"`;
    const views = [['all', 'main.maPvAll'], ['pc', 'main.maTabWeb'], ['app', 'main.maTabApp']].map(([k, label]) => `<button type="button" class="cli-pvb" data-view="${k}" aria-pressed="false">${esc(t(label))}</button>`).join('');
    $('ma-root').innerHTML = `<div class="cli-frame" id="ma-frame">
        <div class="cli-topbar" id="ma-topbar" role="toolbar" aria-label="${esc(t('main.maBarLabel'))}" data-help-key="tiMiApp_barra"><div class="cli-topinfo"><div id="ma-status" class="cli-statusline"></div>${state.canEdit ? '' : `<p class="cli-sub">${esc(t('main.maViewOnly'))}</p>`}</div>
            <div class="cli-actions"><button type="button" class="btn btn-secondary" id="ma-restore" data-help-key="tiMiApp_restaurar" aria-label="${esc(t('main.maRestore'))}" title="${esc(t('main.maRestore'))}"><i class="bx bx-undo cli-btn-ico" aria-hidden="true"></i><span class="cli-btn-lbl">${esc(t('main.maRestore'))}</span></button><button type="button" class="btn btn-secondary" id="ma-history" data-help-key="changeHistory" aria-label="${esc(t('main.maHistory'))}" title="${esc(t('main.maHistory'))}"><i class="bx bx-history" aria-hidden="true"></i><span class="cli-btn-lbl"> ${esc(t('main.maHistory'))}</span></button><button type="button" class="btn btn-secondary" id="ma-save" data-help-key="tiMiApp_guardar">${esc(t('main.maSave'))}</button><button type="button" class="btn" id="ma-publish" data-help-key="tiMiApp_publicar">${esc(t('main.maPublish'))}</button></div></div>
        <div class="cli-tabs" role="tablist" aria-label="${esc(t('main.maTabsLabel'))}">${tabs}</div>
        <div class="cli-ed2"><div class="cli-ctrl cli-panes">

        <div ${pane('both')}><p class="cli-sub cli-panenote">${esc(t('main.maBothNote'))}</p><div class="cli-cards">
            <div class="cli-grp" data-help-key="cliBrand"><h4>${esc(t('admin.saasCliGrpBrand'))}</h4>
                <div class="cli-row"><span>${esc(t('admin.saasCliLogo'))}</span><span class="cli-inline"><span id="ma-logo-thumb"></span><input type="file" id="ma-logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" hidden><button type="button" class="cli-link" id="ma-logo-pick" data-help-key="tiMiApp_logoCambiar">${esc(t('admin.saasCliLogoChange'))}</button><button type="button" class="cli-link" id="ma-logo-reset" data-help-key="tiMiApp_logoCompania">${esc(t('admin.saasCliLogoReset'))}</button></span></div>
                <div class="cli-row cli-logochoices" id="ma-logo-choices-row"><span>${esc(t('admin.saasCliLogoPick'))}</span><span class="cli-inline cli-logos" id="ma-logo-choices" role="group" aria-label="${esc(t('admin.saasCliLogoPick'))}"></span></div>
                ${colorRow('brand.primary', t('admin.saasCliPrimary'))}${colorRow('brand.button', t('admin.saasCliButton'))}</div>
            <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpBackground'))}</h4>
                <div class="cli-bgopt" role="radiogroup">${['solid', 'gradient', 'image', 'pattern'].map((k) => `<label data-help-key="tiMiApp_fondoTipo"><input type="radio" name="ma-bg" value="${k}" data-bgtype><span>${esc(t(`admin.saasCliBg${k.charAt(0).toUpperCase()}${k.slice(1)}`))}</span></label>`).join('')}</div>
                ${colorRow('background.color1', t('admin.saasCliBgColor1'))}${colorRow('background.color2', t('admin.saasCliBgColor2'))}
                <div class="cli-row" id="ma-bg-image-row"><span>${esc(t('admin.saasCliBgImage'))}</span><span class="cli-inline"><span id="ma-bg-thumb"></span><input type="file" id="ma-bg-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" hidden><button type="button" class="cli-link" id="ma-bg-pick" data-help-key="tiMiApp_fondoImagen">${esc(t('admin.saasCliBgImageChoose'))}</button><button type="button" class="cli-link" id="ma-bg-reset" data-help-key="tiMiApp_fondoImagenQuitar">${esc(t('admin.saasCliBgImageRemove'))}</button></span></div>
                <div class="cli-row" id="ma-bg-angle-row"><span>${esc(t('admin.saasCliBgAngle'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="0" max="359" step="1" data-p="background.angle" data-unit="°" aria-label="${esc(t('admin.saasCliBgAngle'))}" data-help-key="tiMiApp_fondoAngulo"><span class="cli-rangeval"></span></span></div>
            <div class="cli-row"><span>${esc(t('admin.saasCliBgFade'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="0" max="100" step="1" data-p="background.fade" data-unit="%" aria-label="${esc(t('admin.saasCliBgFade'))}" data-help-key="tiMiApp_fondoDesvanecido"><span class="cli-rangeval"></span></span></div>
            <div id="ma-bg-overlay-row">${colorRow('background.overlayColor', t('admin.saasCliBgOverlayColor'))}<div class="cli-row"><span>${esc(t('admin.saasCliBgOverlay'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="0" max="80" step="1" data-p="background.overlay" data-unit="%" aria-label="${esc(t('admin.saasCliBgOverlay'))}" data-help-key="tiMiApp_fondoCapa"><span class="cli-rangeval"></span></span></div></div>
            ${toggleRow('background.diagonal', t('admin.saasCliBgDiagonal'))}</div>
            <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpShapes'))}</h4>
                ${chipRow('style.radius', t('admin.saasCliRadius'), [['square', t('admin.saasCliRadiusSquare')], ['soft', t('admin.saasCliRadiusSoft')], ['round', t('admin.saasCliRadiusRound')]], 'tiMiApp_estEsquinas')}
                ${chipRow('style.cardBorderWidth', t('admin.saasCliCardBorder'), [[0, t('admin.saasCliBorderNone')], [1, '1'], [2, '2'], [3, '3'], [4, '4']], 'tiMiApp_estContornoTarjeta', true)}
                ${colorRow('style.cardBorderColor', t('admin.saasCliBorderColorCard'))}
                ${chipRow('style.fieldBorderWidth', t('admin.saasCliFieldBorder'), [[0, t('admin.saasCliBorderNone')], [1, '1'], [2, '2'], [3, '3']], 'tiMiApp_estContornoCampos', true)}
                ${colorRow('style.fieldBorderColor', t('admin.saasCliBorderColorField'))}
                ${toggleRow('style.glass', t('admin.saasCliGlass'))}
                <div class="cli-row" id="ma-glass-row"><span>${esc(t('admin.saasCliGlassOpacity'))}</span><span class="cli-inline"><input type="range" class="cli-range" min="20" max="95" step="1" data-p="style.glassOpacity" data-unit="%" aria-label="${esc(t('admin.saasCliGlassOpacity'))}" data-help-key="tiMiApp_estCristalOpacidad"><span class="cli-rangeval"></span></span></div></div>
            <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpType'))}</h4>
                ${chipRow('style.font', t('admin.saasCliFont'), [['poppins', t('admin.saasCliFontPoppins')], ['system', t('admin.saasCliFontSystem')], ['serif', t('admin.saasCliFontSerif')], ['humanist', t('admin.saasCliFontHumanist')]], 'tiMiApp_estLetra')}
                ${chipRow('style.textColor', t('admin.saasCliTextColor'), [['light', t('admin.saasCliTextLight')], ['dark', t('admin.saasCliTextDark')], ['auto', t('admin.saasCliTextAuto')]], 'tiMiApp_estColorTexto')}</div>
            <div class="cli-grp cli-grp-full" data-help-key="tiMiApp_fmtElementos"><h4>${esc(t('admin.saasCliGrpElements'))}</h4>
                <p class="cli-sub" style="margin:0">${esc(t('admin.saasCliFmtHint'))}</p>
                <div class="cli-chiprow2" id="ma-fmt-chips" role="group" aria-label="${esc(t('admin.saasCliGrpElements'))}">${FMT_ELEMS.map((k) => `<button type="button" class="cli-chip" data-fmt-pick="${k}" aria-pressed="false">${esc(t(FMT_LABELS[k]))}</button>`).join('')}</div>
                <div id="ma-fmt-ctrls" class="cli-fmt-ctrls"></div></div>
            <div class="cli-grp"><h4>${esc(t('admin.saasCliGrpTexts'))}</h4>${toggleRow('texts.greeting', t('admin.saasCliGreeting'))}
                <label class="cli-row"><span>${esc(t('admin.saasCliWelcome'))}</span><input type="text" class="cli-fld" data-help-key="tiMiApp_textoBienvenida" data-p="texts.welcome" maxlength="80"></label>
                <label class="cli-row"><span>${esc(t('admin.saasCliFormTitle'))}</span><input type="text" class="cli-fld" data-help-key="tiMiApp_textoFormulario" data-p="texts.formTitle" maxlength="40"></label></div>
            <div class="cli-grp"><h4>${esc(t('main.maGrpShowBoth'))}</h4>${toggleRow('show.language', t('admin.saasCliShowLanguage'))}${toggleRow('show.forgot', t('admin.saasCliShowForgot'))}${toggleRow('show.register', t('admin.saasCliShowRegister'))}${toggleRow('show.social', t('admin.saasCliShowSocial'))}</div>
        </div></div>

        <div ${pane('web')} hidden><div class="cli-cards">
            <div class="cli-grp cli-grp-full cli-switch" data-help-key="cliChannels">${toggleRow('channels.web', t('admin.saasCliUseWeb'))}</div>
            <div class="cli-grp"><h4>${esc(t('main.maGrpShowWeb'))} <span class="cli-ch cli-ch-web">${esc(t('main.maWebOnly'))}</span></h4>${toggleRow('show.appLink', t('admin.saasCliShowAppLink'))}</div>
            <div class="cli-grp cli-grp-full" data-help-key="cliLink"><h4>${esc(t('admin.saasCliLink'))} <span class="cli-ch cli-ch-web">${esc(t('main.maWebOnly'))}</span></h4>
                <div class="cli-linkwrap"><div class="cli-qr" id="ma-qr"></div><div class="cli-linkinfo">
                    <div class="cli-row"><span>${esc(t('admin.saasCliKey'))}</span><code class="cli-addr">${esc(state.config.slug)}</code></div>
                    <p class="cli-sub">${esc(t('main.maKeyLocked'))}</p>
                    <p class="cli-sub" id="ma-link-state"></p>
                    <div class="cli-row"><code class="cli-addr" id="ma-link-url"></code></div>
                    <div class="cli-inline cli-linkbtns"><button type="button" class="btn btn-secondary sc-mini" id="ma-link-copy" data-help-key="tiMiApp_enlaceCopiar">${esc(t('admin.saasCliLinkCopy'))}</button><button type="button" class="btn btn-secondary sc-mini" id="ma-link-open" data-help-key="tiMiApp_enlaceAbrir">${esc(t('admin.saasCliLinkOpen'))}</button><button type="button" class="btn btn-secondary sc-mini" id="ma-link-qr" data-help-key="tiMiApp_enlaceQr">${esc(t('admin.saasCliLinkQr'))}</button></div></div></div></div>
        </div></div>

        <div ${pane('app')} hidden><div class="cli-cards">
            <div class="cli-grp cli-grp-full cli-switch" data-help-key="cliChannels">${toggleRow('channels.app', t('admin.saasCliUseApp'))}</div>
            <div class="cli-grp" data-help-key="cliIdentity"><h4>${esc(t('admin.saasCliGrpIdentity'))} <span class="cli-ch cli-ch-app">${esc(t('main.maAppOnly'))}</span></h4>
                <label class="cli-row"><span>${esc(t('admin.saasCliShortName'))} <span class="cli-count" id="ma-short-count"></span></span><span class="cli-inline"><input type="text" class="cli-fld" id="ma-short" data-p="identity.shortName" maxlength="12" autocomplete="off" spellcheck="false" data-help-key="miApp_nombreAbreviado"><button type="button" class="cli-link" id="ma-short-reset" data-help-key="miApp_nombreSugerido">${esc(t('main.maShortReset'))}</button></span></label>
                <div class="cli-row"><span>${esc(t('admin.saasCliIconColor'))}</span><span class="cli-inline"><span class="cli-thumb" id="ma-id-color" style="background:${esc(id.color)};display:inline-block"></span></span></div>
                <div class="cli-row"><span>${esc(t('admin.saasCliIconBy'))}</span><span class="cli-sub">${esc(t('admin.saasCliIconByFixed'))}</span></div>
                <p class="cli-sub">${esc(t('main.maIdentityLocked'))}</p>
                ${state.canEdit ? `<div class="cli-inline"><button type="button" class="btn btn-secondary sc-mini" id="ma-ask" data-help-key="tiMiApp_pedirCambio">${esc(t('main.maAskChange'))}</button></div>
                <div id="ma-ask-box" hidden><label class="cli-row"><span>${esc(t('main.maChangeTitle'))}</span></label><textarea id="ma-ask-text" class="cli-fld" data-help-key="tiMiApp_pedirTexto" rows="3" maxlength="500" placeholder="${esc(t('main.maChangePlaceholder'))}" style="width:100%"></textarea>
                    <div class="cli-inline"><button type="button" class="btn sc-mini" id="ma-ask-send" data-help-key="tiMiApp_pedirEnviar">${esc(t('main.maChangeSend'))}</button><button type="button" class="btn btn-secondary sc-mini" id="ma-ask-cancel">${esc(t('main.maChangeCancel'))}</button></div></div>` : ''}
                <div id="ma-icon-prev"></div></div>
            <div class="cli-grp"><h4>${esc(t('main.maGrpEntry'))} <span class="cli-ch cli-ch-app">${esc(t('main.maAppOnly'))}</span></h4>${toggleRow('show.welcomeScreen', t('admin.saasCliShowWelcomeScreen'))}${toggleRow('show.faceId', t('admin.saasCliShowFaceId'))}
                <label class="cli-row"><span>${esc(t('admin.saasCliAppButton'))}</span><input type="text" class="cli-fld" data-help-key="tiMiApp_textoBoton" data-p="texts.appButton" maxlength="30"></label></div>
            <div class="cli-grp cli-grp-full" data-help-key="tiMiApp_instalar"><h4>${esc(t('main.maInstallTitle'))}</h4>
                <div class="cli-row"><span>${esc(t('admin.saasCliKeyCode'))}</span><code class="cli-addr">${esc(state.config.slug)}</code></div>
                <div class="cli-install">
                    <div><b>${esc(t('main.maInstallAndroid'))}</b><span class="cli-sub">${esc(t('main.maInstallAndroidDesc'))}</span><a class="btn sc-mini" href="/downloads/SGN-App.apk" download="SGN-App.apk" data-help-key="tiMiApp_apk">${esc(t('main.maInstallApk'))}</a></div>
                    <div><b>${esc(t('main.maInstallIphone'))}</b><span class="cli-sub">${esc(t('main.maInstallIphoneDesc'))}</span></div>
                    <div><b>${esc(t('main.maInstallStores'))}</b><span class="cli-sub">${esc(t('main.maInstallStoresDesc'))}</span></div></div></div>
        </div></div>

        </div>
        <div class="cli-prev" id="ma-prev-wrap" data-view="all" data-help-key="tiMiApp_vistaPrevia"><h4 class="cli-prev-title">${esc(t('main.maPvLabel'))}</h4><button type="button" class="cli-pvtoggle" id="ma-pv-toggle" aria-expanded="true" aria-controls="ma-previews"><span>${esc(t('main.maPvLabel'))}</span><i class="bx bx-chevron-down" aria-hidden="true"></i></button><div class="cli-pvsw" role="group" aria-label="${esc(t('main.maPvLabel'))}">${views}</div><div class="cli-pvbody" id="ma-previews"></div><p class="cli-sub">${esc(t('main.maPvNote'))}</p></div>
        </div></div>`;
    syncControls();
    buildFormatPanel();
    syncControls();
    setTab(state.tab || 'both');
    // la franja de botones sube al encabezado fijo del sistema (si el sistema no la puede alojar se queda arriba del editor, fija por su cuenta)
    if (window.Dashboard && Dashboard.setPageActions && Dashboard.setPageActions($('ma-topbar'))) $('ma-topbar').classList.add('cli-docked');
    // con el editor angosto la vista previa va arriba y empieza cerrada para no empujar los controles; se abre con su botón
    const narrow = $('ma-frame').getBoundingClientRect().width < 62 * 16;
    setPreviewCollapsed(narrow);
    if (!state.canEdit) {
        document.querySelectorAll('#ma-root .cli-ctrl input, #ma-root .cli-ctrl button, #ma-root .cli-ctrl textarea').forEach((el) => { if (!el.closest('[data-help-key="cliLink"]')) el.disabled = true; });
        ['ma-save', 'ma-publish', 'ma-restore'].forEach((id2) => { const el = $(id2); if (el) el.hidden = true; });
    }
}
// Cambia de pestaña (la vista previa se acomoda a lo que se está editando) y de qué se ve en la vista previa.
function setTab(key) {
    state.tab = key;
    document.querySelectorAll('#ma-root [data-tab]').forEach((b) => { const on = b.dataset.tab === key; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    document.querySelectorAll('#ma-root [data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== key; });
    setView(TAB_VIEW[key] || 'all');
}
function setPreviewCollapsed(collapsed) {
    const wrap = $('ma-prev-wrap'); if (wrap) wrap.dataset.collapsed = collapsed ? '1' : '0';
    const btn = $('ma-pv-toggle'); if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}
function setView(view) {
    state.view = view;
    const wrap = $('ma-prev-wrap'); if (wrap) wrap.dataset.view = view;
    document.querySelectorAll('#ma-root [data-view]').forEach((b) => { if (b.matches('button')) b.setAttribute('aria-pressed', b.dataset.view === view ? 'true' : 'false'); });
}
const getPath = (obj, path) => path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
const setPath = (obj, path, value) => { const keys = path.split('.'); const last = keys.pop(); keys.reduce((o, k) => o[k], obj)[last] = value; };
function syncControls() {
    const w = state.work; const p = palette(state);
    document.querySelectorAll('#ma-root [data-p]').forEach((el) => {
        const v = getPath(w, el.dataset.p);
        if (el.type === 'checkbox') el.checked = !!v; else if (el !== document.activeElement) el.value = v == null ? '' : v;
    });
    document.querySelectorAll('#ma-root [data-color]').forEach((el) => { const path = el.dataset.color; const own = getPath(w, path); el.value = own || ({ 'brand.primary': p.primary, 'brand.button': p.button, 'background.color1': p.color1, 'background.color2': p.color2, 'background.overlayColor': '#000000', 'style.cardBorderColor': p.primary, 'style.fieldBorderColor': p.primary }[path] || FALLBACK_PRIMARY); el.classList.toggle('cli-company', !own); });
    document.querySelectorAll('#ma-root [data-bgtype]').forEach((el) => { el.checked = el.value === w.background.type; });
    const type = w.background.type;
    $('ma-bg-image-row').hidden = type !== 'image';
    $('ma-bg-angle-row').hidden = !(type === 'gradient' || type === 'pattern'); // el ángulo solo existe en los fondos con degradado
    $('ma-bg-overlay-row').hidden = type !== 'image'; // la capa de color solo va sobre una imagen
    document.querySelectorAll('#ma-root [data-pv]').forEach((el) => { el.checked = String(getPath(w, el.dataset.pv)) === el.value; });
    const stl = w.style || {};
    q('[data-color="style.cardBorderColor"]').closest('.cli-row').hidden = !(stl.cardBorderWidth > 0); // el color del contorno solo cuando hay contorno
    q('[data-color="style.fieldBorderColor"]').closest('.cli-row').hidden = !(stl.fieldBorderWidth > 0);
    $('ma-glass-row').hidden = !stl.glass; // la opacidad solo con la tarjeta de cristal
    document.querySelectorAll('#ma-root input[type="range"][data-p]').forEach((el) => { const out = el.parentElement.querySelector('.cli-rangeval'); if (out) out.textContent = `${el.value}${el.dataset.unit || ''}`; });
    document.querySelector('#ma-root [data-color="background.color2"]').closest('.cli-row').hidden = type === 'solid' || type === 'image';
    $('ma-logo-thumb').innerHTML = (w.brand.logo || state.company.logo) ? `<img src="${esc(w.brand.logo || state.company.logo)}" alt="" class="cli-thumb">` : '';
    $('ma-bg-thumb').innerHTML = w.background.image ? `<img src="${esc(w.background.image)}" alt="" class="cli-thumb">` : '';
    const id = iconIdentity(state);
    // Nombre abreviado: empieza siendo el que se propone; si el cliente lo cambia se guarda el suyo (vacío = el que se propone).
    const short = $('ma-short'); const suggested = state.company.suggestedShortName || '';
    if (short && short !== document.activeElement) short.value = w.identity.shortName || suggested;
    if (short) $('ma-short-count').textContent = t('admin.saasCliShortNameCount', { n: Array.from(short.value).length });
    const shortReset = $('ma-short-reset'); if (shortReset) shortReset.hidden = !w.identity.shortName;
    $('ma-id-color').style.background = id.color;
    document.querySelectorAll('#ma-root [data-fmt-toggle]').forEach((b) => { const [k, prop] = b.dataset.fmtToggle.split('.'); b.setAttribute('aria-pressed', String(!!fmtOf(state, k)[prop])); });
    document.querySelectorAll('#ma-root [data-fmt-set]').forEach((b) => { const [k, prop] = b.dataset.fmtSet.split('.'); b.setAttribute('aria-pressed', String(fmtOf(state, k)[prop] === b.dataset.v)); });
    document.querySelectorAll('#ma-root [data-fmt-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fmtPick === state.fmt)));
    // «＋ Agregar»: destino del enlace según a dónde lleva, miniatura de la imagen y aviso de contraste bajo
    document.querySelectorAll('#ma-root [data-add-set]').forEach((b) => { b.setAttribute('aria-pressed', String(getPath(state.work, `adds.${b.dataset.addSet}`) === b.dataset.v)); });
    document.querySelectorAll('#ma-root [data-add-to]').forEach((el) => { const a = (state.work.adds || {})[el.dataset.addTo]; el.placeholder = a ? t(ADD_TO_PLACEHOLDER[a.link.kind] || ADD_TO_PLACEHOLDER.mail) : ''; });
    document.querySelectorAll('#ma-root [data-add-thumb]').forEach((img) => { const a = (state.work.adds || {})[img.dataset.addThumb]; const data = a && a.img ? a.img.data : ''; if (data) img.src = data; else img.removeAttribute('src'); img.hidden = !data; const clear = img.parentElement.querySelector('[data-add-img-clear]'); if (clear) clear.hidden = !data; const pick = img.parentElement.querySelector('[data-add-pick]'); if (pick) pick.textContent = t(data ? 'admin.saasCliAddImgChange' : 'admin.saasCliAddImgPick'); });
    const contrastWarn = document.querySelector('#ma-root [data-contrast-warn]'); if (contrastWarn) contrastWarn.hidden = !lowContrast(state, state.fmt);
    ['web', 'app'].forEach((k) => { const tab = $(`ma-tab-${k}`); if (!tab) return; const on = !!w.channels[k]; tab.dataset.on = on ? '1' : '0'; const badgeEl = tab.querySelector('.cli-tab-state'); if (badgeEl) badgeEl.textContent = t(on ? 'main.maTabOn' : 'main.maTabOff'); });
    // Los logos que la compañía ya tiene cargados (Claro, Oscuro e Institucional): se elige cuál usa la app, o se sube otro con «Cambiar».
    const co = state.company; const cur = w.brand.logo || '';
    const logoOpts = [['light', co.logo, 'main.styleLight', '#ffffff'], ['dark', co.logoDark, 'main.styleDark', '#1d2735'], ['institutional', co.logoInstitutional, 'main.styleInstitutional', p.primary]].filter(([, data]) => data);
    const logoOn = (k, data) => (k === 'light' ? (!cur || cur === data) : cur === data);
    $('ma-logo-choices').innerHTML = logoOpts.map(([k, data, label, bg]) => `<button type="button" class="cli-logo-opt${logoOn(k, data) ? ' on' : ''}" data-logo-from="${k}" aria-pressed="${logoOn(k, data)}" aria-label="${esc(t(label))}" data-help-key="appLogoOpcion"><span class="cli-logo-img" style="background:${esc(bg)}"><img src="${esc(data)}" alt=""></span><span>${esc(t(label))}</span></button>`).join('');
    $('ma-logo-choices-row').hidden = !logoOpts.length;
}
function readImage(file, maxBytes, onDone) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) { Dashboard.showToast(t('admin.saasCliErr_IMAGE'), 'error'); return; }
    if (file.size > maxBytes) { Dashboard.showToast(t('admin.saasCliErr_IMAGE_SIZE'), 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => onDone(String(reader.result));
    reader.readAsDataURL(file);
}
function adopt(detail, keepWork) {
    state.company = detail.company; state.config = detail.config; state.canEdit = detail.canEdit; state.name = detail.name;
    if (!keepWork) { state.work = clone(detail.config.draft); state.savedJson = JSON.stringify(detail.config.draft); }
}
async function guarded(fn) {
    showError('');
    try { await fn(); } catch (err) { showError(explain(err)); }
}
async function saveDraft() {
    const detail = await call('PUT', `${API}/draft`, { draft: state.work });
    adopt(detail, false);
    syncControls(); renderPreviews(); renderTitle();
}
const doSave = () => guarded(async () => { await saveDraft(); Dashboard.showToast(t('main.maSaved'), 'success'); });
const doPublish = () => guarded(async () => {
    if (JSON.stringify(state.work) !== state.savedJson) await saveDraft();
    const detail = await call('POST', `${API}/publish`, { icon: await renderIconPngs(state) });
    adopt(detail, false);
    syncControls(); renderPreviews(); loadLink();
    Dashboard.showToast(t('main.maPublishedOk'), 'success');
});
const doRestore = () => guarded(async () => {
    const confirmFn = (window.Dashboard && window.Dashboard.confirm) || window.confirm;
    if (!(await confirmFn(t('main.maRestoreConfirm')))) return;
    const detail = await call('POST', `${API}/restore`, {});
    adopt(detail, false);
    syncControls(); renderPreviews(); loadLink();
    Dashboard.showToast(t('main.maRestored'), 'success');
});
const doAskChange = () => guarded(async () => {
    const out = await call('POST', `${API}/change-request`, { message: $('ma-ask-text').value });
    $('ma-ask-text').value = '';
    $('ma-ask-box').hidden = true;
    Dashboard.showToast(t('main.maChangeSent', { label: out.label || '' }), 'success');
});
function bindEditor() {
    const root = $('ma-root');
    const touch = () => { syncControls(); renderPreviews(); };
    root.addEventListener('input', (event) => {
        const el = event.target;
        if (el.id === 'ma-short') state.work.identity.shortName = el.value.trim() === (state.company.suggestedShortName || '') ? '' : el.value; // igual al que se propone = sin nombre propio
        else if (el.dataset.p && el.type !== 'checkbox') setPath(state.work, el.dataset.p, el.type === 'range' ? Number(el.value) : el.value);
        else if (el.dataset.color) setPath(state.work, el.dataset.color, el.value);
        else return;
        touch();
    });
    root.addEventListener('change', (event) => {
        const el = event.target;
        if (el.dataset.p && el.type === 'checkbox') setPath(state.work, el.dataset.p, el.checked);
        else if (el.dataset.bgtype !== undefined) state.work.background.type = el.value;
        else if (el.dataset.pv) setPath(state.work, el.dataset.pv, el.dataset.num ? Number(el.value) : el.value);
        else if (el.dataset.addFile) { const addKey = el.dataset.addFile; readImage(el.files[0], MAX_ADD_IMAGE_BYTES, (data) => { const a = addsOf(state, addKey); a.img.data = data; a.img.on = true; touch(); }); el.value = ''; return; }
        else if (el.id === 'ma-logo-file') { readImage(el.files[0], MAX_LOGO_BYTES, (data) => { state.work.brand.logo = data; touch(); }); el.value = ''; return; }
        else if (el.id === 'ma-bg-file') { readImage(el.files[0], MAX_IMAGE_BYTES, (data) => { state.work.background.image = data; state.work.background.type = 'image'; touch(); }); el.value = ''; return; }
        else return;
        touch();
    });
    const onClick = (event) => {
        const btn = event.target.closest('button');
        if (!btn) return;
        if (btn.id === 'ma-pv-toggle') setPreviewCollapsed($('ma-prev-wrap').dataset.collapsed !== '1');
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
        else if (btn.dataset.fmtClear) { setPath(state.work, btn.dataset.fmtClear, ''); touch(); }
        else if (btn.dataset.clear) { setPath(state.work, btn.dataset.clear, ''); touch(); }
        else if (btn.id === 'ma-logo-pick') $('ma-logo-file').click();
        else if (btn.id === 'ma-logo-reset') { state.work.brand.logo = ''; touch(); }
        else if (btn.id === 'ma-short-reset') { state.work.identity.shortName = ''; const s = $('ma-short'); if (s) s.blur(); touch(); }
        else if (btn.dataset.logoFrom) { const co = state.company; const data = { light: co.logo, dark: co.logoDark, institutional: co.logoInstitutional }[btn.dataset.logoFrom] || ''; state.work.brand.logo = btn.dataset.logoFrom === 'light' ? '' : data; touch(); }
        else if (btn.id === 'ma-bg-pick') $('ma-bg-file').click();
        else if (btn.id === 'ma-bg-reset') { state.work.background.image = ''; touch(); }
        else if (btn.id === 'ma-save') doSave();
        else if (btn.id === 'ma-publish') doPublish();
        else if (btn.id === 'ma-restore') doRestore();
        else if (btn.id === 'ma-history') Dashboard.openChangeHistory(HISTORY_KEY);
        else if (btn.id === 'ma-ask') { $('ma-ask-box').hidden = false; $('ma-ask-text').focus(); }
        else if (btn.id === 'ma-ask-cancel') $('ma-ask-box').hidden = true;
        else if (btn.id === 'ma-ask-send') doAskChange();
        else if (btn.id === 'ma-icon-dl') downloadIcon();
        else if (btn.id === 'ma-link-copy') copyLink();
        else if (btn.id === 'ma-link-open' && state.link) window.open(state.link.url, '_blank', 'noopener');
        else if (btn.id === 'ma-link-qr' && state.link) downloadQr(state.link.qrRows, state.link.slug);
    };
    root.addEventListener('click', onClick);
    root.addEventListener('click', (event) => { const el = event.target.closest && event.target.closest('#ma-previews [data-el]'); if (el) { setTab('both'); selectFormatEl(el.dataset.el); const card = $('ma-fmt-ctrls'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }); // tocar algo en la vista previa lo elige para editarlo
    const dockedBar = $('ma-topbar'); if (dockedBar && !root.contains(dockedBar)) dockedBar.addEventListener('click', onClick); // la franja ya no está dentro del editor: sus botones se atienden igual
    root.addEventListener('keydown', (event) => {
        const tab = event.target.closest && event.target.closest('[role="tab"]');
        if (!tab || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        const all = Array.from(root.querySelectorAll('[role="tab"]')); const at = all.indexOf(tab);
        const next = event.key === 'Home' ? all[0] : (event.key === 'End' ? all[all.length - 1] : all[(at + (event.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]);
        event.preventDefault(); next.focus(); setTab(next.dataset.tab);
    });
    window.addEventListener('beforeunload', (event) => { if (state && JSON.stringify(state.work) !== state.savedJson) { event.preventDefault(); event.returnValue = ''; } });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        let detail;
        try { detail = await call('GET', API); } catch (err) {
            showError(err.status === 404 ? t('main.maNoConfig') : t('main.maLoadError'));
            return;
        }
        state = { company: detail.company, config: detail.config, canEdit: detail.canEdit, name: detail.name, work: clone(detail.config.draft), savedJson: JSON.stringify(detail.config.draft), link: null, tab: 'both', view: 'all', fmt: 'name' };
        renderTitle();
        buildEditor();
        renderPreviews();
        bindEditor();
        loadLink();
    } catch (err) {
        console.error('Mi App failed to initialize:', err);
        showError(t('main.maLoadError'));
    }
})();
})();
