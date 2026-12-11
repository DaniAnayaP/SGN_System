// ---------------------------------------------------------------------------
// Inicio de sesión PERSONALIZADO de un cliente (…/c/<clave>, Apps Nuestros Clientes).
//
// server.js (GET /c/:slug) sirve Login.html con <body class="cl-mode"> y deja en #cl-config (datos JSON) lo
// PUBLICADO del cliente: nombre, logo, textos y qué se muestra (los colores y el fondo van ya en el CSS de la
// página). Este archivo solo arma el panel de marca (logo, nombre, saludo y frase) y esconde lo que el cliente
// no quiere mostrar. El inicio de sesión en sí es el de siempre (login.js, /api/auth/login): no cambia ni se
// duplica. Solo lo carga el servidor en esa dirección; no va en la app del celular.
// ---------------------------------------------------------------------------
(function () {
    // Lo publicado del cliente viene en un bloque de datos (<script type="application/json" id="cl-config">): la política de
    // contenido ya no deja ejecutar el script en línea que antes lo asignaba a window.SGN_CLIENT_LOGIN.
    let cfg = window.SGN_CLIENT_LOGIN;
    if (!cfg) {
        try { cfg = JSON.parse((document.getElementById('cl-config') || {}).textContent || 'null'); } catch (e) { cfg = null; }
    }
    const page = document.body;
    const container = document.querySelector('.container');
    if (!cfg || !container || !page.classList.contains('cl-mode')) return;

    const loginBox = container.querySelector('.form-box.login');
    const registerBox = container.querySelector('.form-box.register');
    const one = (selector, root) => (root || document).querySelector(selector);
    const hide = (el) => { if (el) el.classList.add('cl-off'); };

    // --- el panel de marca: logo (o el distintivo de la marca), nombre, saludo y frase de bienvenida ---
    const brand = document.createElement('div');
    brand.className = `cl-brand${cfg.diagonal ? ' cl-band' : ''}`;
    if (cfg.logoUrl) {
        const logo = new Image();
        logo.className = 'cl-logo';
        logo.alt = '';
        logo.src = cfg.logoUrl;
        brand.appendChild(logo);
    } else {
        const mark = document.createElement('span');
        mark.className = 'cl-mark';
        brand.appendChild(mark);
    }
    // Agregados de cada elemento (Mi App › Elementos del inicio › ＋ Agregar): imagen, descripción, enlace extra y aviso destacado, justo debajo del elemento. Todo se pone como texto o con propiedades (nunca como HTML) y un enlace solo vale con http(s), correo o teléfono.
    const SAFE_HREF = /^(https?:\/\/|mailto:|tel:)/i;
    const SAFE_IMG = /^\/c\/[a-z0-9-]+\/img\/add-[a-z]+(\?v=[a-f0-9]+)?$/;
    function buildAdds(key) {
        const a = cfg.adds && cfg.adds[key];
        if (!a) return null;
        const box = document.createElement('div');
        box.className = 'cl-adds';
        box.setAttribute('data-for', key);
        if (a.img && SAFE_IMG.test(a.img)) { const img = new Image(); img.className = 'cl-add-img'; img.alt = ''; img.src = a.img; box.appendChild(img); }
        if (a.desc) { const desc = document.createElement('div'); desc.className = 'cl-add-desc'; desc.textContent = a.desc; box.appendChild(desc); }
        if (a.link && a.link.text && SAFE_HREF.test(a.link.href || '')) {
            const link = document.createElement('a');
            link.className = 'cl-add-link';
            link.href = a.link.href;
            link.textContent = a.link.text;
            if (/^https?:/i.test(a.link.href)) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
            box.appendChild(link);
        }
        if (a.notice) { const notice = document.createElement('div'); notice.className = 'cl-add-notice'; notice.setAttribute('role', 'note'); notice.textContent = a.notice; box.appendChild(notice); }
        return box.childNodes.length ? box : null;
    }
    const addsAfter = (parent, key) => { const box = buildAdds(key); if (box) parent.appendChild(box); };
    const name = document.createElement('div');
    name.className = 'cl-name';
    // el nombre es el de la compañía o el que el cliente escribió; va en mayúsculas salvo que lo haya quitado (Mi App › Elementos del inicio)
    name.textContent = cfg.nameUpper === false ? String(cfg.name || '') : String(cfg.name || '').toUpperCase();
    brand.appendChild(name);
    addsAfter(brand, 'name');
    let greet = null;
    if (cfg.texts && cfg.texts.greeting) {
        greet = document.createElement('div');
        greet.className = 'cl-greet';
        brand.appendChild(greet);
        addsAfter(brand, 'greet');
    }
    if (cfg.texts && cfg.texts.welcome) {
        const sub = document.createElement('div');
        sub.className = 'cl-sub';
        sub.textContent = cfg.texts.welcome;
        brand.appendChild(sub);
        addsAfter(brand, 'sub');
    }
    container.insertBefore(brand, container.firstChild);

    // El saludo sigue la hora del aparato y el idioma de la página (se vuelve a poner al cambiar de idioma).
    const GREETINGS = { es: ['Buenos días', 'Buenas tardes', 'Buenas noches'], en: ['Good morning', 'Good afternoon', 'Good evening'] };
    function paintGreeting() {
        if (!greet) return;
        if (cfg.greetText) { greet.textContent = cfg.greetText; return; } // un saludo propio no cambia con la hora
        const hour = new Date().getHours();
        const words = GREETINGS[document.documentElement.lang] || GREETINGS.es;
        greet.textContent = words[hour < 12 ? 0 : (hour < 19 ? 1 : 2)];
    }
    paintGreeting();
    new MutationObserver(paintGreeting).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    // --- el formulario: el título y el botón dicen lo que el cliente escribió (si lo dejó vacío, el texto de siempre) ---
    const title = cfg.texts && cfg.texts.formTitle;
    if (title) {
        const heading = one('h1', loginBox);
        const button = one('#login-submit span');
        [heading, button].forEach((el) => { if (el) { el.removeAttribute('data-i18n'); el.textContent = title; } });
    }

    // el título lleva sus agregados debajo (el del formulario de entrar, no el de registrarse)
    { const heading = one('h1', loginBox); const box = heading && buildAdds('title'); if (box) heading.insertAdjacentElement('afterend', box); }

    // «¿Olvidaste tu contraseña?» con el texto del cliente (si lo dejó vacío, el de siempre); sus agregados van dentro de su renglón, así se apagan con él
    if (cfg.forgotText) { const forgot = one('.forgot-link a', loginBox); if (forgot) { forgot.removeAttribute('data-i18n'); forgot.textContent = cfg.forgotText; } }
    { const row = one('.forgot-link', loginBox); const box = row && buildAdds('forgot'); if (box) row.appendChild(box); }

    // --- qué se muestra ---
    const show = cfg.show || {};
    if (!show.forgot) hide(one('.forgot-link', loginBox));
    if (!show.language) hide(document.getElementById('lang-toggle'));
    if (!show.appLink) hide(document.getElementById('open-app-link'));
    // El botón de «abrir la app» lleva el ÍCONO DE LA APP DE ESTA EMPRESA (el mismo que queda al instalarla), no el de SGN, y su nombre dice a quién instala (Daniel, 2026-11-30). Si la empresa aún no publicó su ícono, esa dirección sirve el de SGN.
    {
        const appLink = document.getElementById('open-app-link');
        if (appLink && typeof cfg.iconUrl === 'string' && /^\/c\/[a-z0-9-]+\/icon-192\.png(\?v=[A-Za-z0-9]+)?$/.test(cfg.iconUrl)) {
            const img = appLink.querySelector('img');
            if (img) { img.src = cfg.iconUrl; img.alt = ''; }
            appLink.removeAttribute('data-i18n-aria'); // el nombre lo pone este archivo (con el de la empresa), no el diccionario
            const who = cfg.shortName || cfg.name || '';
            const setLabel = () => {
                const en = (localStorage.getItem('lang') || '') === 'en';
                const label = en ? `Install the ${who} app` : `Instalar la app de ${who}`;
                appLink.setAttribute('aria-label', label); appLink.title = label;
            };
            setLabel();
            document.addEventListener('sgn-lang', setLabel); // al cambiar el idioma
        }
    }
    if (!show.social) {
        container.querySelectorAll('.social-icons a:not(.sgn-app)').forEach(hide);
        container.querySelectorAll('p[data-i18n="login.orLoginWith"], p[data-i18n="login.orRegisterWith"]').forEach(hide);
    }
    container.querySelectorAll('.social-icons').forEach((row) => { if (!row.querySelector('a:not(.cl-off)')) hide(row); });

    // Registro de usuarios nuevos: apagado de fábrica. Si el cliente lo enciende, un enlace cambia entre los dos formularios.
    // (Revisión de seguridad 2026-12-10: el registro público está CERRADO en el servidor, así que aunque la empresa lo encienda no se muestra el enlace. Para reabrirlo: ALLOW_PUBLIC_REGISTER=true y cambiar esta variable.)
    const publicRegisterOpen = false;
    if (show.register && publicRegisterOpen && loginBox && registerBox) {
        const swap = (formBox, question, action, registering) => {
            const line = document.createElement('p');
            line.className = 'cl-swap';
            const text = document.createElement('span');
            text.setAttribute('data-i18n', question);
            const link = document.createElement('button');
            link.type = 'button';
            link.setAttribute('data-i18n', action);
            link.addEventListener('click', () => page.classList.toggle('cl-register', registering));
            line.append(text, document.createTextNode(' '), link);
            formBox.querySelector('form').appendChild(line);
        };
        swap(loginBox, 'login.noAccount', 'login.registerButton', true);
        swap(registerBox, 'login.alreadyHaveAccount', 'login.loginButton', false);
    } else {
        hide(registerBox);
    }

    // Lo agregado aquí pide sus textos a login.js (t): ya traducidos si el idioma está cargado y, si no, cuando se cargue (login.js los pone solo; esto cubre el cambio de idioma).
    function translateMine() {
        container.querySelectorAll('.cl-swap [data-i18n]').forEach((el) => {
            const key = el.getAttribute('data-i18n');
            const text = typeof t === 'function' ? t(key) : key;
            if (text && text !== key) el.textContent = text;
        });
    }
    translateMine();
    new MutationObserver(translateMine).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    // Instalada en la pantalla de inicio (opción C: «Agregar a la pantalla de inicio» desde esta dirección): quien ya tiene sesión entra directo a su sistema en lugar de ver el inicio otra vez.
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    if (standalone) {
        fetch('/api/me', { credentials: 'include' }).then((res) => { if (res.ok) window.location.replace('/Inicio-en.html'); }).catch(() => { /* sin señal: se queda el inicio */ });
    }
    page.classList.add('cl-ready');
})();
