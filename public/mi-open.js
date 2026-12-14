// «Mi cartera» · APERTURA DE LA APP (Daniel, 2026-12-14): al abrir la app sale, ~1 segundo, el logo GRANDE sobre un solo color a pantalla completa, y luego entra directo.
//   · El color es el de Apariencia de la persona; el logo es su ícono propio si lo guardó, y si no el logo neutral de SGN (una sola tinta).
//   · Se recuerda en el teléfono (solo el color y el código público del ícono: nada de nombre, celular ni datos) para pintar bien desde el primer instante, ANTES de que cargue la cuenta.
//   · Solo en el arranque en frío (sessionStorage): una recarga automática por «hay versión nueva» o volver de segundo plano no lo repiten.
//   · Se carga en el <head> (síncrono y pequeño) para pintarse antes que nada; vive FUERA de #root (la app vuelve a dibujar #root) y nunca atrapa al usuario: no toma el foco, no tapa los toques
//     y tiene un tiempo máximo aunque la app no avise que ya está lista. Con «reducir movimiento» no hay animación. Cerrar sesión borra lo recordado.
// La app (mi-app.js) solo le dice tres cosas: remember(color, ícono) al dibujar su apariencia, ready() cuando ya tiene qué enseñar y forget() al cerrar sesión. Sin este archivo la app abre como siempre.
(function () {
    'use strict';
    const MEM = 'mi.open';          // localStorage: { c: '#RRGGBB', i: '<código del ícono>' }
    const ONCE = 'mi.opened';       // sessionStorage: esta apertura ya enseñó su logo
    const DEFAULT_BG = '#1F6F78';   // el color de partida de la app (verde azulado) para quien nunca ha entrado en este teléfono
    const MIN_MS = 900; const MIN_REDUCED_MS = 500; const MAX_MS = 3000; const FADE_MS = 240;
    const HEX = /^#[0-9A-Fa-f]{6}$/;
    const TOKEN = /^[A-Za-z0-9_-]{43}$/;
    const MARK = '<svg class="mi-open-mark" viewBox="240 262 550 520" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="72" stroke-linecap="round"><path d="M320 700V470C320 360 400 320 512 320S704 360 704 470"/></g><circle cx="704" cy="560" r="62" fill="currentColor"/><circle cx="320" cy="700" r="62" fill="currentColor" opacity=".6"/></svg>';

    let last = '';          // lo último que quedó escrito (para no escribir de más en cada dibujo)
    let el = null; let shownAt = 0; let isReady = false; let closing = false; let timer = 0;
    const reduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; } };

    // ---------- lo que la app le avisa ----------
    function remember(color, token) {
        try {
            if (typeof color !== 'string' || !HEX.test(color)) return;
            const v = JSON.stringify({ c: color.toUpperCase(), i: typeof token === 'string' && TOKEN.test(token) ? token : '' });
            if (v === last) return;
            localStorage.setItem(MEM, v); last = v;
        } catch { /* sin almacenamiento: la app sigue igual, solo no recuerda */ }
    }
    function forget() { try { localStorage.removeItem(MEM); } catch { /* igual */ } last = ''; }
    function ready() { isReady = true; settle(); }
    window.MiOpen = { remember, forget, ready };

    // ---------- cerrar ----------
    function remove() { if (el && el.parentNode) el.parentNode.removeChild(el); el = null; }
    function close() {
        if (!el || closing) return;
        closing = true; clearTimeout(timer);
        if (reduced()) { remove(); return; }
        const done = () => remove();
        el.addEventListener('transitionend', done);
        el.classList.add('out');
        setTimeout(done, FADE_MS + 250); // por si el navegador no avisa que terminó
    }
    function settle() {
        if (!el || closing || !isReady) return;
        const wait = shownAt + (reduced() ? MIN_REDUCED_MS : MIN_MS) - Date.now();
        clearTimeout(timer);
        if (wait > 0) timer = setTimeout(close, wait); else close();
    }

    // ---------- pintar ----------
    const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const inkOn = (bg) => (ratio('#FFFFFF', bg) >= ratio('#14171C', bg) ? '#FFFFFF' : '#14171C'); // el logo es blanco, o casi negro si el color es muy claro: siempre se lee

    try {
        let mem = null;
        try { const raw = localStorage.getItem(MEM); if (raw) { last = raw; mem = JSON.parse(raw); } } catch { mem = null; }
        const bg = mem && typeof mem.c === 'string' && HEX.test(mem.c) ? mem.c.toUpperCase() : DEFAULT_BG;
        const token = mem && typeof mem.i === 'string' && TOKEN.test(mem.i) ? mem.i : '';
        let again = false;
        try { again = window.sessionStorage.getItem(ONCE) === '1'; window.sessionStorage.setItem(ONCE, '1'); } catch { again = false; }
        if (!again && document.documentElement) {
            const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', bg); // la barra de arriba del teléfono hace juego con el color
            el = document.createElement('div');
            el.id = 'mi-open'; el.className = 'mi-open'; el.setAttribute('aria-hidden', 'true');
            el.style.setProperty('--mi-open-bg', bg); el.style.setProperty('--mi-open-ink', inkOn(bg));
            el.innerHTML = MARK;
            document.documentElement.appendChild(el);
            shownAt = Date.now();
            if (token) { // su ícono propio: se enseña cuando termina de bajar; mientras, el logo neutral (si no baja, se queda el neutral)
                const img = new Image();
                img.className = 'mi-open-icon'; img.alt = ''; img.decoding = 'async';
                img.onload = () => { if (el && !closing) { const mark = el.querySelector('.mi-open-mark'); if (mark) mark.remove(); el.appendChild(img); } };
                img.src = `/mi/i/${token}/512.png`;
            }
            timer = setTimeout(close, MAX_MS); // nunca más de este tiempo, aunque la app no avise
            window.addEventListener('pageshow', (event) => { if (event.persisted) close(); });
        }
    } catch { remove(); }
})();
