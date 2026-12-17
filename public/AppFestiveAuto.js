// ---------------------------------------------------------------------------
// App · el ENCABEZADO FESTIVO en cada pantalla suelta (Daniel, 2026-12-17: «hazlo también en todas las pantallas de la App 1»).
// Una sola línea en cada página (<script src="AppFestiveAuto.js" defer>): si la pantalla tiene un encabezado «‹ Título» (.home-subscreen-header), carga AppDatesCommon.js y AppFestiveHeader.js, trae los textos
// del idioma y le dice a window.AppFestive que pinte el encabezado de esta pantalla igual que el de Inicio (color, dibujo, frase corta y el botón redondo que abre la hojita).
//   · Inicio no lo usa: ya llama a AppFestive.init por su cuenta (y con él se visten también las pantallas que viven dentro de Inicio).
//   · Quién es la cuenta se toma de lo que la cola sin internet recuerda en este celular (sgn_offline_owner): sirve para enseñar lo último que se supo si no hay señal. Sin eso solo se le pregunta al servidor.
//   · Esta cuenta sin la hoja «Fechas especiales» (403), un día normal, o sin sesión: el encabezado queda como siempre; no se muestra ni se rompe nada.
// ---------------------------------------------------------------------------
(function () {
    if (document.querySelector('.home-header')) return; // Inicio tiene su propio arranque
    const SUPPORTED = ['en', 'es'];
    const lang = () => { const s = localStorage.getItem('lang'); return SUPPORTED.includes(s) ? s : 'en'; };
    let dict = {};
    const t = (key, params = {}) => {
        const value = key.split('.').reduce((obj, part) => (obj ? obj[part] : undefined), dict);
        if (typeof value !== 'string') return key;
        return value.replace(/\{(\w+)\}/g, (_, name) => (params[name] === undefined || params[name] === null ? `{${name}}` : params[name]));
    };
    const load = (src) => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src; s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
    });
    const ownerId = () => { try { const o = JSON.parse(localStorage.getItem('sgn_offline_owner') || 'null'); return o && o.userId ? String(o.userId) : ''; } catch { return ''; } };

    async function start() {
        if (!document.querySelector('.home-subscreen-header')) return; // pantallas sin encabezado (p. ej. la llamada): nada que vestir
        try {
            if (!window.AppDates) await load('AppDatesCommon.js');
            if (!window.AppFestive) await load('AppFestiveHeader.js');
            const res = await fetch(`i18n/${lang()}.json`);
            if (res.ok) dict = await res.json();
            if (window.AppFestive) window.AppFestive.init({ t, userId: ownerId() });
        } catch { /* sin señal o sin el archivo: la pantalla queda como siempre */ }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
