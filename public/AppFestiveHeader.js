// ---------------------------------------------------------------------------
// App · el ENCABEZADO FESTIVO y la entrada «Fechas especiales» del menú (Daniel, 2026-12-17). Lo usan las dos pantallas de inicio de la App del equipo: AppInicio (usuarios de cada negocio) y AppAdminInicio (equipo de SGN).
//   · Pregunta al servidor «¿qué se celebra hoy?» (GET /api/my-dates/today): 200 = esta cuenta tiene la hoja «Fechas especiales» y recibe { current, next }; 403 = no la tiene → ni menú ni encabezado festivo (la regla de
//     siempre: lo que no está en el árbol no se ofrece). Sin internet se usa lo último que se supo, por cuenta (y el encabezado festivo solo si ese «hoy» es de HOY).
//   · Con una fecha de hoy el encabezado se pinta del color de esa fecha, con su dibujo, una frase corta («¡Hoy empiezan las Posadas!») y un botón redondo «Qué se celebra» que abre una hojita: la fecha, la próxima,
//     «Ver celebración» y «Mis fechas». La propia fecha del usuario GANA sobre la de SGN y sobre la festiva (lo decide el servidor).
//   · Sin fecha de hoy (o sin la hoja) el encabezado queda como siempre; la entrada del menú aparece solo con la hoja.
// Uso: window.AppFestive.init({ t, userId, menuId, headerSel }) una vez que se sabe quién es la cuenta. t = la función de textos de la pantalla (los textos son main.myDates* y home.fd*).
// ---------------------------------------------------------------------------
(function () {
const SUPPORTED = ['en', 'es'];
const lang = () => { const s = localStorage.getItem('lang'); return SUPPORTED.includes(s) ? s : 'en'; };
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAGE = 'AppFechasEspeciales.html';
let opts = null;
let D = null;
let state = { allowed: null, data: null, day: '' };

const keyOf = () => `sgn-fd-gate-${opts.userId}`;
const readCache = () => { try { return JSON.parse(localStorage.getItem(keyOf()) || 'null'); } catch { return null; } };
const saveCache = () => { try { localStorage.setItem(keyOf(), JSON.stringify({ allowed: state.allowed, data: state.data, day: state.day, lang: lang() })); } catch { /* sin espacio: no se guarda */ } };

function dates() {
    if (!D && window.AppDates) D = window.AppDates.create({ t: opts.t, lang, locale: () => (lang() === 'es' ? 'es-MX' : 'en-US') });
    return D;
}
const refOf = (c) => (c.source === 'own' ? String(c.id) : String(c.key || ''));

function closeSheet() { const s = document.getElementById('home-fd-scrim'); if (s) s.remove(); }
function openSheet() {
    const c = state.data && state.data.current;
    const d = dates();
    if (!c || !d) return;
    closeSheet();
    const T = opts.t;
    const nx = state.data.next;
    const scrim = document.createElement('div');
    scrim.className = 'home-fd-scrim'; scrim.id = 'home-fd-scrim';
    scrim.innerHTML = `<div class="home-fd-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('home.fdPill'))}">
        <button type="button" class="home-fd-close" aria-label="${esc(T('home.fdSheetClose'))}"><i class="bx bx-x" aria-hidden="true"></i></button>
        ${d.heroHtml(c, d.localDate())}
        ${nx ? `<p class="home-fd-next"><i class="bx bx-calendar" aria-hidden="true"></i> ${esc(T('main.myDatesNext', { date: d.shortDate(nx.date), name: nx.name }))}</p>` : ''}
        <div class="home-fd-acts">
            <button type="button" class="home-carga-new-btn" data-go="see"><i class="bx bx-show" aria-hidden="true"></i><span>${esc(T('main.myDatesSee'))}</span></button>
            <button type="button" class="home-carga-secondary-btn" data-go="mine"><i class="bx bx-party" aria-hidden="true"></i><span>${esc(T('home.fdSheetMine'))}</span></button>
        </div></div>`;
    scrim.addEventListener('click', (e) => { if (e.target === scrim || e.target.closest('.home-fd-close')) closeSheet(); });
    scrim.querySelector('[data-go="see"]').addEventListener('click', () => { window.location.href = `${PAGE}?celebrate=${encodeURIComponent(`${c.source}:${refOf(c)}`)}`; });
    scrim.querySelector('[data-go="mine"]').addEventListener('click', () => { window.location.href = PAGE; });
    document.body.appendChild(scrim);
    const first = scrim.querySelector('.home-fd-close'); if (first) first.focus();
}

function clearHeader(header) {
    header.classList.remove('home-header-festive');
    header.style.removeProperty('--fb'); header.style.removeProperty('--fa');
    header.querySelectorAll('.home-festive-art, #home-festive').forEach((n) => n.remove());
}
function paintHeader() {
    const header = document.querySelector(opts.headerSel || '.home-header');
    if (!header) return;
    clearHeader(header);
    const d = dates();
    const c = state.allowed && d && state.data && state.data.today === d.localDate() ? state.data.current : null;
    if (!c) return;
    const l = d.look(c);
    header.classList.add('home-header-festive');
    header.style.setProperty('--fb', l.bg); header.style.setProperty('--fa', l.accent);
    header.insertAdjacentHTML('afterbegin', d.artOf(c, 'home-festive-art'));
    const strip = document.createElement('div');
    strip.className = 'home-festive'; strip.id = 'home-festive';
    strip.innerHTML = `<p class="home-festive-line">${esc(c.headline || c.name)}</p><button type="button" class="home-festive-btn" id="home-festive-btn" aria-haspopup="dialog" aria-label="${esc(opts.t('home.fdPillAria'))}"><i class="bx bxs-party" aria-hidden="true"></i><span>${esc(opts.t('home.fdPill'))}</span></button>`;
    strip.querySelector('button').addEventListener('click', openSheet);
    const after = header.querySelector('.home-header-greeting');
    if (after && after.parentNode === header) after.insertAdjacentElement('afterend', strip); else header.appendChild(strip);
}
function paintMenu() {
    const btn = document.getElementById(opts.menuId);
    if (!btn) return;
    btn.hidden = state.allowed !== true;
    if (!btn.dataset.fdBound) { btn.dataset.fdBound = '1'; btn.addEventListener('click', () => { window.location.href = PAGE; }); }
}
function paint() { paintMenu(); paintHeader(); }

async function refresh() {
    const d = dates();
    if (!d) return;
    try {
        const res = await fetch(apiUrl(`/api/my-dates/today?d=${d.localDate()}&lang=${lang()}`), { credentials: 'include' });
        if (res.status === 403) { state = { allowed: false, data: null, day: '' }; saveCache(); paint(); return; }
        if (!res.ok) return; // 401 y demás: lo atiende la propia pantalla; se queda lo que se tenía
        state = { allowed: true, data: await res.json(), day: d.localDate() };
        saveCache(); paint();
    } catch { /* sin señal: se queda con lo último que se supo */ }
}

function init(o) {
    opts = o;
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
    const cached = readCache();
    if (cached && cached.lang === lang()) state = { allowed: cached.allowed, data: cached.data, day: cached.day || '' };
    else if (cached) state = { allowed: cached.allowed, data: null, day: '' }; // otro idioma: el menú sí, la frase se vuelve a pedir
    paint();
    refresh();
    // al volver a la App (cambia el día, o el administrador dio o quitó la hoja): se vuelve a preguntar
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
window.AppFestive = { init, refresh };
})();
