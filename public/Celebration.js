// ---------------------------------------------------------------------------
// Web · FECHAS CELEBRES COMO UN ESTILO MÁS DEL SISTEMA + FRASE DEL DÍA (Daniel, 2026-12-21; maqueta v2 «Fechas celebres y frase del día en la Web»). Reemplaza la barra festiva de FestiveBar.js.
// La carga Dashboard.js (initCelebration) para TODAS las cuentas con sesión: el interruptor del administrador del negocio y el de cada persona reemplazan aquí la regla «todo por el árbol» (decisión de Daniel).
//   · Pregunta al servidor «¿qué se celebra hoy y qué quiere ver esta persona?» (GET /api/celebration/state). Sin internet se usa lo último que se supo, solo si ese «hoy» es de HOY.
//   · Con una fecha de hoy el sistema se viste de ella: SOLO colores (barra de arriba, encabezado del menú, botones principales), un adorno (una tira que no ocupa lugar), el saludo («Felices Posadas») y la piecita
//     blanca «Qué se celebra» (ventanita: la fecha, la próxima, «Ver celebración», «Mis fechas» y «Apagar para mí»). Nunca mueve un botón, una tabla ni un dato; el logo y el nombre del negocio se quedan.
//   · No es un estilo GUARDADO: el estilo de la persona (localStorage.style: Claro, Oscuro, Institucional, Futurista) no se toca; la fecha se pone encima ese día y desaparece al siguiente. Con cualquier estilo
//     el administrador elige si la fecha cambia los colores (brandMode «cambiar») o los conserva («conservar», lo de entrada: la barra, el encabezado del menú y los botones se quedan con los colores del estilo; la fecha solo pone el adorno, el saludo y la piecita).
//   · Las letras siempre pasan el contraste mínimo: si un color de la fecha no lo logra, aquí se aclara o se oscurece solo (adjust).
//   · El menú Configuración › Estilo gana el apartado «De celebración» (interruptor, lista de fechas con «Ver cómo queda» —una vista previa que NO se guarda— e interruptor de la frase). Con lo apagado por el administrador
//     los interruptores salen BLOQUEADOS con candado y el motivo, no ocultos.
//   · La frase del día sale en Inicio (tarjeta neutra con «Compartir» y «Ocultar hoy», por persona y por día).
// window.WebCelebration.init({ t, userId, canSeeDates }) · .refresh() · .greeting() → el saludo de hoy ('' si no hay).
// ---------------------------------------------------------------------------
(function () {
const lang = () => (localStorage.getItem('lang') === 'es' ? 'es' : 'en');
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const PAGE = 'FechasEspeciales.html';
let opts = null;
let state = null;     // lo último que contestó el servidor (o el celular guardó de HOY)
let preview = null;   // una fecha de la lista que se está «probando» (no se guarda; se pierde al salir o al cambiar de pantalla)
let D = null;         // AppDates (solo cuando se abre la ventanita)
let busy = false;

// ---------- cuentas de color (el contraste de las letras se cuida solo) ----------
const HEX = /^#[0-9a-f]{6}$/i;
const toRgb = (h) => { const m = String(h || '').trim(); if (HEX.test(m)) return [1, 3, 5].map((i) => parseInt(m.slice(i, i + 2), 16)); const r = m.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i); return r ? [Number(r[1]), Number(r[2]), Number(r[3])] : null; };
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const lum = (rgb) => { const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
const ratio = (a, b) => { const x = lum(toRgb(a)); const y = lum(toRgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a, b, t) => { const x = toRgb(a); const y = toRgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
// mueve `color` hacia `target` (blanco o negro) de 6 en 6 % hasta que contra `ref` tenga al menos `min` de contraste
function adjust(color, target, ref, min) {
    let out = color;
    for (let t = 0; t <= 1.0001 && ratio(out, ref) < min; t += 0.06) out = mix(color, target, Math.min(1, t));
    return out;
}
const bestText = (bg) => (ratio('#ffffff', bg) >= ratio('#111111', bg) ? '#ffffff' : '#111111');
function surfaceColor() {
    const v = getComputedStyle(document.body).getPropertyValue('--color-surface').trim();
    return toRgb(v) ? toHex(toRgb(v)) : (document.body.classList.contains('dark-mode') || document.body.classList.contains('futuristic-mode') ? '#12141a' : '#ffffff');
}

// ---------- el servidor ----------
async function api(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.code || 'ERROR'); err.status = res.status; err.code = out.code || ''; throw err; }
    return out;
}
const qs = () => `d=${localDate()}&lang=${lang()}`;
const cacheKey = () => `sgn-cel-${opts && opts.userId ? opts.userId : 'x'}`;
function readCache() {
    try {
        const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
        return c && c.day === localDate() && c.lang === lang() ? c.data : null;
    } catch { return null; }
}
function saveCache() { try { localStorage.setItem(cacheKey(), JSON.stringify({ day: localDate(), lang: lang(), data: state })); } catch { /* sin espacio: no se guarda */ } }
function absorb(data) { if (data && typeof data === 'object' && data.today) { state = data; saveCache(); } }
async function refresh() {
    try { absorb(await api('GET', `/api/celebration/state?${qs()}`)); paint(); } catch { /* sin señal o sin sesión: se queda con lo último que se supo */ }
}

// ---------- lo que se ve ----------
const T = (k, p) => opts.t(`main.${k}`, p);
const TD = (k, p) => opts.t(`main.myDates${k}`, p);
// ¿se viste hoy (o se está probando una fecha)? → la fecha lista para pintar
function current() {
    if (preview) return { ...preview, preview: true };
    return state && state.enabled && state.celebration ? { ...state.celebration, preview: false } : null;
}
const flags = () => (state && state.flags) || {};
const stylesEffective = () => { const f = flags(); return !!f.bizStylesOn && (f.userChoice ? !!f.stylesOn : true); };
const phraseEffective = () => { const f = flags(); return !!f.bizPhraseOn && (f.userChoice ? !!f.phraseOn : true); };
const monthDay = (iso, opt) => { const [y, m, d] = String(iso).split('-').map(Number); return new Intl.DateTimeFormat(lang() === 'es' ? 'es-MX' : 'en-US', opt).format(new Date(y, m - 1, d)); };
function rangeText(a, b) {
    const f = (iso) => monthDay(iso, { day: 'numeric', month: 'short' }).replace(/\./g, '');
    if (!a || !b || a === b) return f(a);
    const [, ma] = a.split('-'); const [, mb] = b.split('-');
    if (lang() === 'es') return ma === mb ? `${Number(a.split('-')[2])} al ${f(b)}` : `${f(a)} al ${f(b)}`;
    return `${f(a)} – ${f(b)}`;
}
function counterText(c) {
    if (c.preview) return rangeText(c.startDate, c.endDate);
    if (c.days > 1) return TD('CounterS', { unit: TD(c.unit === 'night' ? 'UnitNight' : 'UnitDay'), i: c.dayIndex, n: c.days });
    return TD('Today');
}

function clearPaint() {
    const b = document.body;
    ['celebration', 'celDress', 'celebrationBrand'].forEach((k) => delete b.dataset[k]);
    ['--cel-main', '--cel-mid', '--cel-end', '--cel-bar', '--cel-bar-text', '--cel-acc', '--cel-accent', '--cel-accent-text', '--cel-soft', '--cel-pill-ic'].forEach((v) => b.style.removeProperty(v));
    document.querySelectorAll('.cel-pill').forEach((n) => n.remove());
}
function paintColors(c) {
    const b = document.body;
    const white = '#ffffff';
    const base = HEX.test(c.bg || '') ? c.bg : '#4a5ad8';
    const acc = HEX.test(c.accent || '') ? c.accent : '#ffc300';
    const main = adjust(base, '#000000', white, 4.5);                       // las letras blancas de la barra se leen sobre el color de la fecha
    const mid = mix(main, '#ffffff', 0.12);
    const end = adjust(mix(main, acc, 0.5), '#000000', white, 3);          // el extremo de la barra con el acento (sus íconos blancos se siguen viendo)
    const surface = surfaceColor();
    const dark = lum(toRgb(surface)) < 0.4;
    const accent = adjust(base, dark ? '#ffffff' : '#000000', surface, 4.5); // el color de los botones y vínculos se lee sobre el fondo del estilo de la persona (aclarado en oscuro)
    b.style.setProperty('--cel-main', main);
    b.style.setProperty('--cel-mid', mid);
    b.style.setProperty('--cel-end', end);
    b.style.setProperty('--cel-bar', `linear-gradient(90deg, ${main} 0%, ${mid} 62%, ${end} 100%)`);
    b.style.setProperty('--cel-bar-text', white);
    b.style.setProperty('--cel-acc', acc);
    b.style.setProperty('--cel-accent', accent);
    b.style.setProperty('--cel-accent-text', bestText(accent));
    b.style.setProperty('--cel-soft', mix(surface, accent, dark ? 0.22 : 0.12));
    b.style.setProperty('--cel-pill-ic', mix('#ffffff', base, 0.14));
}
function paintPill(c) {
    const title = document.querySelector('.top-bar .top-bar-title');
    document.querySelectorAll('.cel-pill').forEach((n) => n.remove());
    if (!title) return;
    const pill = document.createElement('button');
    pill.type = 'button'; pill.className = 'cel-pill'; pill.id = 'cel-pill';
    pill.setAttribute('data-help-key', 'celPill');
    pill.setAttribute('aria-haspopup', 'dialog');
    pill.setAttribute('aria-label', T('celPillAria', { name: c.name }));
    pill.innerHTML = `<i class="bx bxs-party cel-pill-ic" aria-hidden="true"></i><span class="cel-pill-t"><b>${esc(c.name)}</b><small>${esc(counterText(c))}</small></span>`;
    pill.addEventListener('click', (e) => { e.stopPropagation(); if (preview) return; if (document.getElementById('cel-pop')) closePop(); else openPop(pill); });
    const welcome = title.querySelector('.welcome-text');
    if (welcome) welcome.insertAdjacentElement('afterend', pill); else title.appendChild(pill);
}
function paint() {
    const c = current();
    clearPaint();
    closePop();
    if (c) {
        const b = document.body;
        b.dataset.celebration = c.design || 'generic';
        b.dataset.celebrationBrand = c.brandMode || 'conservar';
        // «light» = solo el adorno, el saludo y la piecita: los colores del estilo se quedan (lo de entrada; Daniel, 2026-12-21). «full» = el negocio pidió que la fecha cambie también los colores
        b.dataset.celDress = (c.brandMode || 'conservar') === 'conservar' ? 'light' : 'full';
        paintColors(c);
        paintPill(c);
    }
    paintPreviewBar();
    renderPhrase();
    renderMenu();
    if (window.Dashboard && window.Dashboard.applyWelcomeGreeting) window.Dashboard.applyWelcomeGreeting();
    if (window.Dashboard && window.Dashboard.scheduleTopBarFit) window.Dashboard.scheduleTopBarFit();
}
const greeting = () => { const c = current(); return c ? String(c.greeting || '') : ''; };

// ---------- la ventanita «Qué se celebra» ----------
function ensureCss(id, href) {
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id; link.rel = 'stylesheet'; link.href = href;
    document.head.appendChild(link);
}
function loadScript(src) {
    return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
        const el = document.createElement('script');
        el.src = src; el.onload = () => resolve(); el.onerror = () => reject(new Error(src));
        document.head.appendChild(el);
    });
}
async function dates() {
    if (D) return D;
    ensureCss('festive-bar-css', 'FestiveBar.css');
    await loadScript('AppDatesCommon.js');
    D = window.AppDates.create({ t: opts.t, lang, locale: () => (lang() === 'es' ? 'es-MX' : 'en-US') });
    return D;
}
function closePop() {
    const p = document.getElementById('cel-pop');
    if (p) p.remove();
    const pill = document.getElementById('cel-pill');
    if (pill) pill.setAttribute('aria-expanded', 'false');
}
async function openCelebration(view) {
    const d = await dates();
    if (!d || !view) return;
    closePop();
    const old = document.getElementById('fd-modal'); if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'modal-overlay fd-modal'; ov.id = 'fd-modal';
    const canMine = opts.canSeeDates && opts.canSeeDates();
    ov.innerHTML = `<div class="modal-panel fd-modal-panel" role="dialog" aria-modal="true" aria-label="${esc(TD('CelebT'))}">
        <h3><span>${esc(TD('CelebT'))}</span><button type="button" class="fd-modal-x" aria-label="${esc(opts.t('home.fdSheetClose'))}"><i class="bx bx-x" aria-hidden="true"></i></button></h3><div class="fd-celeb">${d.celebHtml(view, d.localDate())}</div>
        <div class="fd-modal-acts">${view.share !== false ? `<button type="button" class="btn btn-secondary" data-go="share" data-help-key="fdShare"><i class="bx bx-share-alt" aria-hidden="true"></i> ${esc(TD('CShare'))}</button>` : ''}${canMine ? `<button type="button" class="btn" data-go="mine"><i class="bx bx-party" aria-hidden="true"></i> ${esc(opts.t('home.fdSheetMine'))}</button>` : ''}</div></div>`;
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.fd-modal-x')) ov.remove(); });
    const share = ov.querySelector('[data-go="share"]');
    if (share) share.addEventListener('click', async () => { const out = await d.share(view); if (out === 'copied' && window.Dashboard) window.Dashboard.showToast(TD('Shared'), 'success'); });
    const mine = ov.querySelector('[data-go="mine"]');
    if (mine) mine.addEventListener('click', () => { window.location.href = PAGE; });
    document.body.appendChild(ov);
    const x = ov.querySelector('.fd-modal-x'); if (x) x.focus();
}
async function openPop(pill) {
    const view = state && state.view;
    if (!view) return;
    const d = await dates();
    if (!d) return;
    closePop();
    const nx = state.next;
    const canMine = !!(opts.canSeeDates && opts.canSeeDates());
    const locked = !!flags().stylesLock;
    const pop = document.createElement('div');
    pop.className = 'fd-pop cel-pop'; pop.id = 'cel-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', opts.t('home.fdPill'));
    pop.innerHTML = `${d.heroHtml(view, d.localDate())}
        ${nx ? `<p class="fd-pop-next"><i class="bx bx-calendar" aria-hidden="true"></i> ${esc(TD('Next', { date: d.shortDate(nx.date), name: nx.name }))}</p>` : ''}
        <div class="fd-pop-acts"><button type="button" class="btn" data-go="see">${esc(TD('See'))}</button>
        <button type="button" class="btn btn-secondary" data-go="mine"${canMine ? '' : ' disabled aria-disabled="true"'}>${canMine ? '' : '<i class="bx bx-lock-alt" aria-hidden="true"></i> '}${esc(opts.t('home.fdSheetMine'))}</button></div>
        <button type="button" class="cel-off" data-go="off" data-help-key="celTurnOff"${locked ? ' disabled aria-disabled="true"' : ''}><i class="bx ${locked ? 'bx-lock-alt' : 'bx-power-off'}" aria-hidden="true"></i> ${esc(T('celTurnOff'))}</button>
        <small class="cel-off-note">${esc(locked ? (flags().stylesLock === 'business-off' ? T('celLockedBiz') : T('celLockedNoChoice')) : T('celTurnOffHint'))}</small>`;
    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.querySelector('[data-go="see"]').addEventListener('click', () => openCelebration(view));
    const mineBtn = pop.querySelector('[data-go="mine"]');
    if (canMine) mineBtn.addEventListener('click', () => { window.location.href = PAGE; });
    if (!locked) pop.querySelector('[data-go="off"]').addEventListener('click', async () => { closePop(); const ok = await setPrefs({ stylesOn: false }); if (ok && window.Dashboard) window.Dashboard.showToast(T('celOffToast'), 'success'); });
    document.body.appendChild(pop);
    const r = pill.getBoundingClientRect();
    const w = Math.min(pop.offsetWidth || 320, window.innerWidth - 16);
    pop.style.top = `${Math.round(r.bottom + 8)}px`;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, Math.round(r.left)))}px`;
    pill.setAttribute('aria-expanded', 'true');
}

// ---------- los interruptores de la persona ----------
async function setPrefs(body) {
    if (busy) return false;
    busy = true;
    try {
        absorb(await api('PUT', '/api/celebration/prefs', { ...body, d: localDate(), lang: lang() }));
        paint();
        return true;
    } catch (err) {
        if (window.Dashboard) window.Dashboard.showToast(T('celSaveErr'), 'error');
        await refresh();
        return false;
    } finally { busy = false; }
}

// ---------- la vista previa («Ver cómo queda»: no se guarda) ----------
function startPreview(item) {
    preview = { key: item.key, design: item.design, name: item.name, headline: item.headline, greeting: item.greeting, bg: item.bg, accent: item.accent, art: item.art, startDate: item.start, endDate: item.end, days: item.days, unit: item.unit, dayIndex: 1, brandMode: (flags().brandMode || 'conservar') };
    paint();
}
function endPreview() { preview = null; paint(); }
function paintPreviewBar() {
    let bar = document.getElementById('cel-preview-bar');
    if (!preview) { if (bar) bar.remove(); return; }
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'cel-preview-bar'; bar.className = 'cel-preview-bar'; bar.setAttribute('role', 'status');
        document.body.appendChild(bar);
    }
    bar.innerHTML = `<span><i class="bx bx-show" aria-hidden="true"></i> ${esc(T('celPreviewBar', { name: preview.name }))}</span><button type="button" class="btn" data-go="end">${esc(T('celPreviewEnd'))}</button>`;
    bar.querySelector('[data-go="end"]').addEventListener('click', endPreview);
}

// ---------- el apartado «De celebración» del menú Configuración › Estilo ----------
function switchHtml(key, on, locked, label, help) {
    return `<button type="button" class="cel-sw${on ? ' on' : ''}${locked ? ' locked' : ''}" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}" data-cel="${key}" data-help-key="${help}"${locked ? ' aria-disabled="true"' : ''}><i></i></button>`;
}
function lockNote(lock) { return lock ? `<small class="cel-lock"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(lock === 'business-off' ? T('celLockedBiz') : T('celLockedNoChoice'))}</small>` : ''; }
function renderMenu() {
    const ul = document.getElementById('style-submenu');
    if (!ul || !state) return;
    let li = document.getElementById('cel-menu');
    if (!li) {
        li = document.createElement('li');
        li.id = 'cel-menu'; li.className = 'cel-menu'; li.setAttribute('role', 'none');
        li.addEventListener('click', onMenuClick);
        ul.appendChild(li);
    }
    const f = flags();
    const todayLine = state.enabled && state.celebration ? T('celStylesToday', { name: state.celebration.name, counter: state.celebration.days > 1 ? ` · ${TD('CounterS', { unit: TD(state.celebration.unit === 'night' ? 'UnitNight' : 'UnitDay'), i: state.celebration.dayIndex, n: state.celebration.days })}` : '' }) : '';
    const sLock = f.stylesLock || '';
    const pLock = f.phraseLock || '';
    const rows = state.dates.map((x) => `<li class="cel-date${x.today ? ' is-today' : ''}"><i class="cel-dot" style="background:${esc(x.bg)}"></i><i class="cel-dot" style="background:${esc(x.accent)}"></i>
        <span class="cel-date-n"><b>${esc(x.name)}</b><small>${esc(rangeText(x.start, x.end))}</small></span>${x.today ? `<em class="cel-today">${esc(T('celTodayTag'))}</em>` : ''}
        <button type="button" class="cel-try${preview && preview.key === x.key ? ' on' : ''}" data-try="${esc(x.key)}" data-help-key="celPreviewBtn">${esc(T('celPreview'))}</button></li>`).join('');
    li.innerHTML = `<div class="cel-menu-h"><i class="bx bxs-party" aria-hidden="true"></i><b>${esc(T('celGroup'))}</b></div>
        <div class="cel-row"><div class="cel-row-t"><b>${esc(T('celStylesT'))}</b><small>${esc(T('celStylesS'))}${todayLine ? ` ${esc(todayLine)}` : ''}</small>${lockNote(sLock)}</div>${switchHtml('styles', stylesEffective(), !!sLock, T('celStylesT'), 'celStylesSwitch')}</div>
        <ul class="cel-dates" aria-label="${esc(T('celDatesList'))}">${rows}</ul>
        <div class="cel-row"><div class="cel-row-t"><b>${esc(T('celPhraseT'))}</b><small>${esc(T('celPhraseS'))}</small>${lockNote(pLock)}</div>${switchHtml('phrase', phraseEffective(), !!pLock, T('celPhraseT'), 'celPhraseSwitch')}</div>
        ${state.phrase && state.phrase.hidden && phraseEffective() ? `<button type="button" class="cel-show-again" data-cel="show"><i class="bx bx-show" aria-hidden="true"></i> ${esc(T('celShowAgain'))}</button>` : ''}`;
    const group = ul.closest('.settings-dropdown-group');
    if (group && group.classList.contains('open')) ul.style.height = `${ul.scrollHeight}px`; // el acordeón se ajusta al contenido nuevo
}
async function onMenuClick(e) {
    e.stopPropagation();
    const tryBtn = e.target.closest('[data-try]');
    if (tryBtn) {
        const item = state && state.dates.find((x) => x.key === tryBtn.dataset.try);
        if (!item) return;
        if (preview && preview.key === item.key) endPreview(); else startPreview(item);
        return;
    }
    const sw = e.target.closest('.cel-sw');
    if (sw) {
        if (sw.classList.contains('locked')) return; // bloqueado: ya dice por qué
        const which = sw.dataset.cel;
        const next = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', String(next)); sw.classList.toggle('on', next); // se ve al instante; si el servidor lo rechaza se vuelve a pintar
        await setPrefs(which === 'styles' ? { stylesOn: next } : { phraseOn: next });
        return;
    }
    if (e.target.closest('[data-cel="show"]')) {
        try { absorb(await api('DELETE', `/api/celebration/phrase/hide?${qs()}`)); paint(); } catch { if (window.Dashboard) window.Dashboard.showToast(T('celSaveErr'), 'error'); }
    }
}

// ---------- la frase del día (solo en Inicio) ----------
async function sharePhrase(text) {
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); if (window.Dashboard) window.Dashboard.showToast(T('celShared'), 'success'); } catch { /* sin permiso del navegador: no se copia */ }
}
function renderPhrase() {
    document.querySelectorAll('#cel-phrase').forEach((n) => n.remove());
    if (!/(^|\/)Inicio-en\.html$/i.test(location.pathname) || !state || !state.phrase || state.phrase.hidden) return; // Inicio es la única pantalla con frase
    const scroll = document.querySelector('main > .page-scroll');
    const after = document.querySelector('main > .breadcrumb-bar') || document.querySelector('main > .top-bar');
    if (!scroll && !after) return;
    const card = document.createElement('section');
    card.id = 'cel-phrase'; card.className = 'cel-phrase'; card.setAttribute('data-help-key', 'celPhraseCard');
    card.innerHTML = `<span class="cel-phrase-ic"><i class="bx bx-conversation" aria-hidden="true"></i></span>
        <div class="cel-phrase-t"><small>${esc(T('celPhraseLabel'))}</small><p>${esc(state.phrase.text)}</p></div>
        <div class="cel-phrase-acts"><button type="button" class="cel-pbtn" data-go="share" data-help-key="celShare"><i class="bx bx-share-alt" aria-hidden="true"></i> ${esc(T('celShare'))}</button>
        <button type="button" class="cel-pbtn muted" data-go="hide" data-help-key="celHide"><i class="bx bx-hide" aria-hidden="true"></i> ${esc(T('celHideToday'))}</button></div>`;
    card.querySelector('[data-go="share"]').addEventListener('click', () => sharePhrase(state.phrase.text));
    card.querySelector('[data-go="hide"]').addEventListener('click', async () => {
        try { absorb(await api('POST', '/api/celebration/phrase/hide', { d: localDate(), lang: lang() })); paint(); } catch { if (window.Dashboard) window.Dashboard.showToast(T('celSaveErr'), 'error'); }
    });
    if (scroll) scroll.insertAdjacentElement('afterbegin', card); else after.insertAdjacentElement('afterend', card);
}

function init(o) {
    if (opts) return;
    opts = o;
    ensureCss('celebration-css', 'Celebration.css');
    document.addEventListener('click', (e) => { if (!e.target.closest('#cel-pop') && !e.target.closest('#cel-pill')) closePop(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePop(); const m = document.getElementById('fd-modal'); if (m) m.remove(); if (preview) endPreview(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); // cambia el día, o el administrador cambió algo
    document.addEventListener('dashboard:language-changed', () => { state = readCache() || null; paint(); refresh(); });
    // el estilo de la persona (Claro, Oscuro, Institucional, Futurista) cambia el fondo sobre el que se calculan los colores: se vuelve a pintar
    const styleSig = () => ['dark-mode', 'institutional-mode', 'futuristic-mode'].map((k) => (document.body.classList.contains(k) ? '1' : '0')).join('');
    let lastSig = styleSig();
    new MutationObserver(() => { const sig = styleSig(); if (sig !== lastSig) { lastSig = sig; if (current()) paint(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    state = readCache();
    paint();
    refresh();
}
window.WebCelebration = { init, refresh, greeting, hasPreview: () => !!preview };
})();
