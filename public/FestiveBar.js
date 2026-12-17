// ---------------------------------------------------------------------------
// Web · la BARRA FESTIVA de arriba y la ventanita «Qué se celebra» (Daniel, 2026-12-17; Pieza 3 de «Fechas especiales», después de la App 2 y la App 1). La carga Dashboard.js (initSpecialDatesBar) junto con AppDatesCommon.js,
// solo para quien tiene la hoja «Fechas especiales» (cliente: main/fechas-especiales; equipo de SGN: saas-nav-dates), así que no pesa en las demás cuentas.
//   · Pregunta al servidor «¿qué se celebra hoy?» (GET /api/my-dates/today): 200 = hay hoja y llega { current, next }; 403 = sin hoja → nada cambia. La fecha de HOY sale de la propia (gana), de SGN para toda la plataforma o del calendario de México.
//     Sin internet se usa lo último que se supo de la cuenta (solo si ese «hoy» es de HOY).
//   · Con una fecha de hoy la barra se pinta del color de esa fecha, con su dibujo y una frase corta («Las Posadas · Noche 1 de 9»), y el ícono de Fechas especiales se vuelve el botón blanco «Qué se celebra»: abre una ventanita con la fecha,
//     la próxima, «Ver celebración» (la celebración completa, con sus tradiciones) y «Mis fechas» (la pantalla FechasEspeciales.html). Otros días el ícono lleva directo a la pantalla.
// window.WebFestive.init({ t, userId }) · .onButton(btn) → true si el clic ya lo atendió (abrió o cerró la ventanita).
// ---------------------------------------------------------------------------
(function () {
const lang = () => (localStorage.getItem('lang') === 'es' ? 'es' : 'en');
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAGE = 'FechasEspeciales.html';
let opts = null;
let D = null;
let state = { allowed: null, data: null, day: '' };

const keyOf = () => `sgn-fdw-gate-${opts.userId}`;
const readCache = () => { try { return JSON.parse(localStorage.getItem(keyOf()) || 'null'); } catch { return null; } };
const saveCache = () => { try { localStorage.setItem(keyOf(), JSON.stringify({ allowed: state.allowed, data: state.data, day: state.day, lang: lang() })); } catch { /* sin espacio: no se guarda */ } };
function dates() {
    if (!D && window.AppDates) D = window.AppDates.create({ t: opts.t, lang, locale: () => (lang() === 'es' ? 'es-MX' : 'en-US') });
    return D;
}
function ensureCss() {
    if (document.getElementById('festive-bar-css')) return;
    const link = document.createElement('link');
    link.id = 'festive-bar-css'; link.rel = 'stylesheet'; link.href = 'FestiveBar.css';
    document.head.appendChild(link);
}
const current = () => {
    const d = dates();
    return state.allowed && d && state.data && state.data.today === d.localDate() ? state.data.current : null;
};
const T = (k, p) => opts.t(`main.myDates${k}`, p);

// ---------- la ventanita ----------
function closePop() {
    const p = document.getElementById('fd-pop');
    if (p) p.remove();
    document.querySelectorAll('#special-dates-btn').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
// La celebración completa, en una ventana sobre la pantalla (los datos ya vienen en la fecha de hoy: dibujo, qué se celebra y tradiciones)
function openCelebration(c) {
    const d = dates();
    if (!d || !c) return;
    closePop();
    const old = document.getElementById('fd-modal'); if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'modal-overlay fd-modal'; ov.id = 'fd-modal';
    ov.innerHTML = `<div class="modal-panel fd-modal-panel" role="dialog" aria-modal="true" aria-label="${esc(T('CelebT'))}">
        <h3><span>${esc(T('CelebT'))}</span><button type="button" class="fd-modal-x" aria-label="${esc(opts.t('home.fdSheetClose'))}"><i class="bx bx-x" aria-hidden="true"></i></button></h3><div class="fd-celeb">${d.celebHtml(c, d.localDate())}</div>
        <div class="fd-modal-acts">${c.share !== false ? `<button type="button" class="btn btn-secondary" data-go="share" data-help-key="fdShare"><i class="bx bx-share-alt" aria-hidden="true"></i> ${esc(T('CShare'))}</button>` : ''}<button type="button" class="btn" data-go="mine"><i class="bx bx-party" aria-hidden="true"></i> ${esc(opts.t('home.fdSheetMine'))}</button></div></div>`;
    const close = () => ov.remove();
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.fd-modal-x')) close(); });
    const share = ov.querySelector('[data-go="share"]');
    if (share) share.addEventListener('click', async () => { const out = await d.share(c); if (out === 'copied' && window.Dashboard) window.Dashboard.showToast(T('Shared'), 'success'); });
    ov.querySelector('[data-go="mine"]').addEventListener('click', () => { window.location.href = PAGE; });
    document.body.appendChild(ov);
    const x = ov.querySelector('.fd-modal-x'); if (x) x.focus();
}
function openPop(btn) {
    const c = current();
    const d = dates();
    if (!c || !d) return false;
    closePop();
    const nx = state.data.next;
    const pop = document.createElement('div');
    pop.className = 'fd-pop'; pop.id = 'fd-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', opts.t('home.fdPill'));
    pop.innerHTML = `${d.heroHtml(c, d.localDate())}
        ${nx ? `<p class="fd-pop-next"><i class="bx bx-calendar" aria-hidden="true"></i> ${esc(T('Next', { date: d.shortDate(nx.date), name: nx.name }))}</p>` : ''}
        <div class="fd-pop-acts"><button type="button" class="btn" data-go="see">${esc(T('See'))}</button><button type="button" class="btn btn-secondary" data-go="mine">${esc(opts.t('home.fdSheetMine'))}</button></div>`;
    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.querySelector('[data-go="see"]').addEventListener('click', () => openCelebration(c));
    pop.querySelector('[data-go="mine"]').addEventListener('click', () => { window.location.href = PAGE; });
    document.body.appendChild(pop);
    // debajo del ícono, pegada a su borde derecho (y sin salirse de la pantalla)
    const r = btn.getBoundingClientRect();
    const w = Math.min(pop.offsetWidth || 300, window.innerWidth - 16);
    pop.style.top = `${Math.round(r.bottom + 8)}px`;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, Math.round(r.right - w)))}px`;
    btn.setAttribute('aria-expanded', 'true');
    return true;
}
function onButton(btn) {
    if (!current()) return false;
    if (document.getElementById('fd-pop')) { closePop(); return true; }
    return openPop(btn);
}

// ---------- la barra ----------
function clearBar(bar) {
    bar.classList.remove('top-bar-festive');
    bar.style.removeProperty('--fb'); bar.style.removeProperty('--fa');
    bar.querySelectorAll('.fd-bar-art, .fd-bar-msg').forEach((n) => n.remove());
}
function paintBar() {
    ensureCss();
    const c = current();
    const d = dates();
    document.querySelectorAll('.top-bar').forEach((bar) => {
        clearBar(bar);
        if (!c || !d) return;
        const l = d.look(c);
        bar.classList.add('top-bar-festive');
        bar.style.setProperty('--fb', l.bg); bar.style.setProperty('--fa', l.accent);
        bar.insertAdjacentHTML('afterbegin', d.artOf(c, 'fd-bar-art'));
        const msg = document.createElement('span');
        msg.className = 'fd-bar-msg';
        const counter = c.active && c.days > 1 && c.counter !== false ? ` · ${T('CounterS', { unit: T(c.unit === 'night' ? 'UnitNight' : 'UnitDay'), i: c.dayIndex, n: c.days })}` : '';
        msg.textContent = `${c.name}${counter}`;
        const actions = bar.querySelector('.top-bar-actions');
        if (actions) actions.insertAdjacentElement('beforebegin', msg); else bar.appendChild(msg);
    });
    document.querySelectorAll('#special-dates-btn').forEach((b) => {
        b.classList.toggle('fd-bar-fx', !!c);
        b.setAttribute('aria-haspopup', c ? 'dialog' : 'false');
        b.setAttribute('aria-label', opts.t(c ? 'home.fdPill' : 'menu.specialDates'));
    });
}

async function refresh() {
    const d = dates();
    if (!d) return;
    try {
        const res = await fetch(`/api/my-dates/today?d=${d.localDate()}&lang=${lang()}`, { credentials: 'include' });
        if (res.status === 403) { state = { allowed: false, data: null, day: '' }; saveCache(); paintBar(); return; }
        if (!res.ok) return; // 401 y demás: lo atiende Dashboard.js; se queda lo que se tenía
        state = { allowed: true, data: await res.json(), day: d.localDate() };
        saveCache(); paintBar();
    } catch { /* sin señal: se queda con lo último que se supo */ }
}

function init(o) {
    opts = o;
    document.addEventListener('click', (e) => { if (!e.target.closest('#fd-pop') && !e.target.closest('#special-dates-btn')) closePop(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePop(); const m = document.getElementById('fd-modal'); if (m) m.remove(); } });
    const cached = readCache();
    if (cached && cached.lang === lang()) state = { allowed: cached.allowed, data: cached.data, day: cached.day || '' };
    paintBar();
    refresh();
    // al volver a la pestaña (cambia el día, o se dio o quitó la hoja) se vuelve a preguntar
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
window.WebFestive = { init, onButton, refresh };
})();
