// ---------------------------------------------------------------------------
// Pie legal del Login (Aviso de privacidad · Términos y condiciones). Sirve igual al inicio normal y al de cada cliente (/c/<clave>): no hay interruptor que lo apague.
// Pregunta al servidor qué textos ya publicó SGN (GET /api/public/legal, sin sesión) y muestra solo el enlace de cada texto publicado; si no hay ninguno (o el servidor no
// contesta) el pie queda oculto y la pantalla se ve igual que siempre. Los nombres de los enlaces se traducen con el resto del Login (data-i18n="login.legal…", ver login.js).
// En la App del celular (APK) el Login viene empacado dentro de la App: ahí «/api/…» y «/Privacidad.html» no son el servidor (son los archivos locales de la App), así que la pregunta y los
// enlaces usan la dirección completa del servidor (apiUrl, de AppConfig.js). Los textos se leen SIEMPRE en vivo desde el servidor (nunca una copia guardada en la App) y se abren en el
// navegador del teléfono. Si no hay ningún texto publicado o no hay señal, el pie no sale y el Login se ve y funciona igual que siempre.
// ---------------------------------------------------------------------------
(function () {
    const nav = document.getElementById('legal-links');
    if (!nav) return;
    const privacy = document.getElementById('legal-link-privacy');
    const terms = document.getElementById('legal-link-terms');
    const sep = document.getElementById('legal-sep');
    // La App empacada vive en https://localhost (Android) o capacitor://localhost (iPhone), sin puerto; el puente de Capacitor puede tardar un momento en aparecer (ver AppConfig.js), así que ahí se espera un poco.
    const packagedOrigin = () => location.origin === 'https://localhost' || location.origin === 'capacitor://localhost';
    const waitForBridge = () => new Promise((resolve) => {
        if (window.Capacitor || !packagedOrigin()) { resolve(); return; }
        const deadline = Date.now() + 1500;
        (function poll() {
            if (window.Capacitor || Date.now() >= deadline) { resolve(); return; }
            setTimeout(poll, 50);
        })();
    });
    const abs = (path) => (typeof window.apiUrl === 'function' ? window.apiUrl(path) : path);
    waitForBridge().then(() => {
        const native = typeof sgnIsNativeApp === 'function' && sgnIsNativeApp();
        if (native) {
            [[privacy, '/Privacidad.html'], [terms, '/Terminos.html']].forEach(([link, page]) => {
                if (!link) return;
                link.href = abs(page);
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            });
        }
        return fetch(abs('/api/public/legal'), { credentials: 'omit', headers: { Accept: 'application/json' } });
    })
        .then((res) => (res.ok ? res.json() : null))
        .then((status) => {
            if (!status) return;
            const hasPrivacy = !!status.privacy;
            const hasTerms = !!status.terms;
            privacy.hidden = !hasPrivacy;
            terms.hidden = !hasTerms;
            sep.hidden = !(hasPrivacy && hasTerms);
            nav.hidden = !(hasPrivacy || hasTerms);
        })
        .catch(() => {});
})();
