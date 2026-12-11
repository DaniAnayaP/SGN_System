// ---------------------------------------------------------------------------
// Pie legal del Login (Aviso de privacidad · Términos y condiciones). Sirve igual al inicio normal y al de cada cliente (/c/<clave>): no hay interruptor que lo apague.
// Pregunta al servidor qué textos ya publicó SGN (GET /api/public/legal, sin sesión) y muestra solo el enlace de cada texto publicado; si no hay ninguno (o el servidor no
// contesta) el pie queda oculto y la pantalla se ve igual que siempre. Los nombres de los enlaces se traducen con el resto del Login (data-i18n="login.legal…", ver login.js).
// ---------------------------------------------------------------------------
(function () {
    const nav = document.getElementById('legal-links');
    if (!nav) return;
    // La App del celular (APK) trae este Login empacado: ahí «/api/…» no es el servidor y los enlaces no tienen a dónde ir. Se queda oculto hasta la pieza de la App móvil (AppConfig.js dice si es la App).
    if (typeof sgnIsNativeApp === 'function' && sgnIsNativeApp()) return;
    const privacy = document.getElementById('legal-link-privacy');
    const terms = document.getElementById('legal-link-terms');
    const sep = document.getElementById('legal-sep');
    fetch('/api/public/legal', { credentials: 'omit', headers: { Accept: 'application/json' } })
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
