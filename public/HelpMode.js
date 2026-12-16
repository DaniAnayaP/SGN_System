// ---------------------------------------------------------------------------
// «Modo ayuda» de la App 1 (la del equipo) — mismo estilo SAP que public/Dashboard.js (setHelpModeActive / findHelpModeContent), en un módulo compartido:
// con el modo encendido, tocar un botón, un campo o una fila NO lo ejecuta: muestra qué es y un ejemplo (formato «qué es / ejemplo», igual que la Web).
//
// Cómo se enciende (Daniel, 2026-12-13): un botón «?» (clase .app-help-btn) en el ENCABEZADO de cada pantalla —lo pone este mismo archivo junto al título,
// sin chocar con el reloj de historial ni con la campana— y, en la pantalla de Inicio, el renglón «Modo ayuda» del menú. Mientras está encendido sale una píldora
// abajo («Modo ayuda ✕») para saber que sigue prendido y poder salir con un toque.
//
// De dónde sale la explicación de lo que tocas (de lo más específico a lo más general):
//   1. data-help-key="clave" → help.<clave>.what / .example del diccionario de la pantalla (public/i18n/es.json y en.json); es lo mismo que usa la Web;
//   2. los mapas de abajo (por id, por clase y por la palabra del botón: Guardar, Cancelar, Cerrar…), así cubre lo que se dibuja por código;
//   3. el campo de un formulario (.home-carga-field-row): su nombre + la pista que ya trae (data-help-hint);
//   4. una frase genérica según el tipo de control (botón, caja de texto, lista, casilla, archivo) con SU nombre;
//   5. solo el nombre (aria-label / title).
// TODO sale del diccionario que la pantalla YA cargó (en el celular viene empaquetado en la app o en la caché del service worker): NO hace ninguna petición de red,
// así que funciona sin señal. Si el diccionario no cargó, usa los pocos textos de respaldo de FALLBACK y nunca muestra una clave cruda.
//
// El estado (encendido/apagado) sobrevive al cambio de pantalla (cada pantalla es una carga de página completa) pero NO a cerrar la app y caduca a los 15 minutos
// sin usarlo: así un celular no se queda «sordo» (sin ejecutar nada) por haber olvidado el modo prendido. Con el modo apagado, esto no toca ningún toque.
//
// Va en public/ y en FILES de mobile-app/sync-web-assets.js (el build del APK lo copia a mobile-app/www). Los estilos están en AppInicio.css (.app-help-*, .help-mode-tooltip).
// ---------------------------------------------------------------------------
(function () {
    'use strict';

    var STORAGE_KEY = 'sgn-help-mode-until';      // sessionStorage: hasta cuándo (ms) sigue prendido
    var LEGACY_KEY = 'sgn-help-mode-active';       // versión anterior (localStorage, no caducaba): se borra
    var KEEP_MS = 15 * 60 * 1000;
    var active = false;
    var tooltipEl = null;
    var pillEl = null;
    var liveEl = null;
    var tFn = function (key) { return key; };

    // Textos de respaldo: solo si el diccionario de la pantalla no los trae (p. ej. su JSON no cargó). Los de siempre viven en i18n/es.json y en.json.
    var FALLBACK = {
        es: { 'main.helpMode': 'Modo ayuda', 'main.helpExampleLabel': 'Ejemplo:', 'home.helpModeExit': 'Salir del Modo ayuda' },
        en: { 'main.helpMode': 'Help mode', 'main.helpExampleLabel': 'Example:', 'home.helpModeExit': 'Exit Help mode' },
    };
    function lang() { return document.documentElement.lang === 'es' ? 'es' : 'en'; }
    // texto del diccionario con {parámetros}; '' si no existe (la función t devuelve la misma clave cuando falta)
    function tx(key, params) {
        var value = tFn(key, params);
        if (typeof value !== 'string' || value === key) value = (FALLBACK[lang()] || {})[key] || '';
        if (value && params) value = value.replace(/\{(\w+)\}/g, function (m, n) { return params[n] !== undefined ? params[n] : m; });
        return value;
    }

    // ---- estado que sobrevive al cambio de pantalla ----
    function stored() { try { return Number(sessionStorage.getItem(STORAGE_KEY)) > Date.now(); } catch (e) { return false; } }
    function store(on) {
        try {
            if (on) sessionStorage.setItem(STORAGE_KEY, String(Date.now() + KEEP_MS)); else sessionStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(LEGACY_KEY);
        } catch (e) { /* modo privado, etc. */ }
    }

    // ---- mapas: lo que se dibuja por código y no trae data-help-key ----
    // id → clave. (Cada pantalla de la App tiene su propio id; los de Inicio y los comunes van aquí.)
    var ID_KEYS = {
        'carga-back': 'appBack',
        'home-dept-area-btn': 'appHomeDeptArea', 'home-cost-centers-btn': 'appHomeCostCenters', 'home-search-btn': 'appHomeSearch', 'home-search-input': 'appHomeSearchInput',
        'home-overflow-btn': 'appHomeOverflow', 'home-conn-btn': 'appHomeConn', 'home-hamburger-btn': 'appHomeMenu', 'home-header-collapse-toggle': 'appHomeHeaderCollapse',
        'home-breadcrumb-toggle': 'appHomeBreadcrumb', 'home-category-view-grid': 'appHomeViewGrid', 'home-category-view-list': 'appHomeViewList',
        'home-menu-messages': 'appMenuMessages', 'home-menu-chatbot': 'appMenuChatbot', 'home-menu-notifications': 'appMenuNotifications', 'home-menu-support': 'appMenuSupport',
        'home-menu-work-plans': 'appMenuWorkPlans', 'home-menu-team-work': 'appMenuTeamWork', 'home-menu-special-dates': 'appMenuSpecialDates', 'home-festive-btn': 'appFdPill', 'home-menu-bookmarks': 'appMenuBookmarks', 'home-menu-settings': 'appMenuSettings',
        'home-menu-language': 'appMenuLanguage', 'home-menu-style': 'appMenuStyle', 'home-help-mode-btn': 'appHelpToggle', 'home-menu-admin-business': 'appMenuAdminBusiness',
        'home-menu-button-config': 'appMenuButtonConfig', 'home-menu-database': 'appMenuDatabase', 'home-database-company-item': 'appMenuDatabase',
        'home-menu-business-intelligence': 'appMenuBi', 'home-business-intelligence-item': 'appMenuBi', 'home-menu-others': 'appMenuOthers', 'home-menu-ui-scale': 'appMenuUiScale',
        'home-menu-user-info': 'appMenuUserInfo', 'home-menu-business-profile': 'appMenuBusinessProfile', 'home-menu-logout': 'appMenuLogout',
        'home-ui-scale-decrease': 'appUiScaleDecrease', 'home-ui-scale-increase': 'appUiScaleIncrease',
        'ag-prev': 'appDayPrev', 'ag-next': 'appDayNext', 'rel-scan': 'appScan', 'vfa-scan': 'appScan',
        // «Configuración de botones», el chat y la seguridad de la cuenta (subpantallas de Inicio): se reusan las explicaciones de la Web donde dicen lo mismo
        'home-config-exit-btn': 'logoutModeMenu', 'home-config-dept-btn': 'buttonConfigDept', 'home-config-area-btn': 'buttonConfigArea', 'home-config-cc-btn': 'buttonConfigCc',
        'home-chatbot-input': 'dash_chatbotInput', 'home-user-security-btn': 'appUserSecurity',
    };
    // class → clave. Lo que se repite en todas las pantallas de la App. El orden importa: gana la primera clase de esta lista que el control tenga (lo más específico va antes).
    var CLASS_KEYS = {
        'pm-app-send': 'appSendForm', 'pm-app-fmode': 'appFilterMode', 'pm-app-fsign': 'appFilterSigns', 'relapp-scan': 'appScan', 'pm-app-chip': 'appChip',
        'home-carga-new-btn': 'mobileNewRecord', 'home-carga-active-row': 'appListRow', 'home-select-option': 'appSelectOption', 'home-select-scrim': 'appSelectSheet',
        'home-toast-close': 'appToastClose', 'home-client-brand': 'appHomeBrand', 'home-subscreen-back': 'appBack',
        'home-chatbot-send': 'dash_chatbotSend', 'inc-app-add': 'evidencePhoto',
        'home-picker-option': 'appPickerOption', 'home-style-option': 'styleOption', 'home-admin-list-toggle': 'appAdminToggle', 'home-admin-list-link': 'appAdminLink',
    };
    // La palabra del botón (en español o en inglés) → clave genérica. Es lo último que se prueba: lo que ya tiene su propia ayuda manda sobre esto. (Mismo listado que Dashboard.js.)
    var WORD_KEYS = {
        guardar: 'genericSave', save: 'genericSave', cancelar: 'genericCancel', cancel: 'genericCancel', cerrar: 'genericClose', close: 'genericClose',
        agregar: 'genericAdd', add: 'genericAdd', editar: 'genericEdit', edit: 'genericEdit', eliminar: 'genericDelete', delete: 'genericDelete', borrar: 'genericDelete',
        quitar: 'genericRemove', remove: 'genericRemove', aceptar: 'genericAccept', accept: 'genericAccept', ok: 'genericAccept', 'sí': 'genericYes', yes: 'genericYes', no: 'genericNo',
        descargar: 'genericDownload', download: 'genericDownload', buscar: 'genericSearch', search: 'genericSearch', limpiar: 'genericClear', clear: 'genericClear',
        volver: 'genericBack', regresar: 'genericBack', back: 'genericBack', listo: 'genericDone', done: 'genericDone', confirmar: 'genericConfirm', confirm: 'genericConfirm',
        continuar: 'genericContinue', continue: 'genericContinue', enviar: 'genericSend', send: 'genericSend', subir: 'genericUpload', upload: 'genericUpload',
        crear: 'genericCreate', create: 'genericCreate', actualizar: 'genericRefresh', refresh: 'genericRefresh', ver: 'genericView', view: 'genericView',
        reintentar: 'genericRetry', retry: 'genericRetry', aplicar: 'genericApply', apply: 'genericApply', siguiente: 'genericNext', next: 'genericNext', anterior: 'genericPrevious', previous: 'genericPrevious',
    };

    function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
    // el nombre con que se le llama a un control: su aria-label o title; si no, el título de su campo; si no, su texto
    function nameOf(node) {
        var n = clean(node.getAttribute('aria-label')) || clean(node.getAttribute('title'));
        if (n) return n;
        var lab = node.querySelector && node.querySelector('.home-carga-field-label > p, .home-carga-active-row-label > p');
        if (lab && clean(lab.textContent)) return clean(lab.textContent);
        var tag = node.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
            if (node.labels && node.labels[0] && clean(node.labels[0].textContent)) return clean(node.labels[0].textContent);
            var field = node.closest('.home-carga-field');
            var fieldLab = field && field.querySelector('.home-carga-field-label > p');
            if (fieldLab && clean(fieldLab.textContent)) return clean(fieldLab.textContent);
            var wrap = node.closest('label');
            return clean(node.getAttribute('placeholder')) || (wrap ? clean(wrap.textContent) : '');
        }
        n = clean(node.textContent);
        if (n.length > 60) n = n.slice(0, 57) + '…';
        return n || clean(node.getAttribute('placeholder'));
    }
    function wordKey(node) {
        if (node.tagName !== 'BUTTON' && node.tagName !== 'LABEL') return null;
        var text = clean(node.textContent).toLowerCase();
        return text && text.length <= 14 ? (WORD_KEYS[text] || null) : null;
    }
    function mappedKey(node) {
        if (node.id) {
            if (ID_KEYS[node.id]) return ID_KEYS[node.id];
            if (node.id.indexOf('home-tab-') === 0) return 'appHomeTab';   // las pestañas de abajo de Inicio
        }
        // los cuadros de pantallas de Inicio: normal, con candado (sin permiso) o «próximamente»
        if (node.classList.contains('home-tile')) return node.classList.contains('locked') ? 'appHomeTileLocked' : (node.classList.contains('soon') ? 'appHomeTileSoon' : 'appHomeTile');
        // la palabra del botón (Guardar, Cancelar…) manda sobre la clase: un «Guardar» con la clase del botón «+ Nueva» sigue siendo «Guardar»
        var word = wordKey(node);
        if (word) return word;
        for (var cls in CLASS_KEYS) if (node.classList.contains(cls)) return CLASS_KEYS[cls];
        return null;
    }
    // una clave → el contenido (con su nombre). null si la clave no tiene texto o el control no tiene nombre.
    function byKey(node, key, src) {
        if (!key) return null;
        var name = nameOf(node);
        if (!name) return null;
        var what = tx('help.' + key + '.what', { name: name });
        if (!what) return null;
        var example = tx('help.' + key + '.example', { name: name });
        return { name: name, what: what, example: example || null, src: (src || 'key') + ':' + key, generic: false, el: node };
    }

    // el campo de un formulario de la App (.home-carga-field-row): su nombre + la pista que ya trae la pantalla (data-help-hint)
    function fieldContent(node) {
        var name = nameOf(node);
        if (!name) return null;
        var hint = clean(node.getAttribute('data-help-hint'));
        var what = tx('help.appField.what', { name: name });
        if (!what) return null;
        var isExample = /^(ej\.?|e\.g\.?|ex\.?)\s/i.test(hint);
        if (hint && !isExample) what = hint.replace(/[.\s]+$/, '') + '. ' + what;
        var example = isExample ? hint.replace(/^(ej\.?|e\.g\.?|ex\.?)\s*/i, '') : tx('help.appField.example', { name: name });
        return { name: name, what: what, example: example || null, src: 'field', generic: false, el: node };
    }

    function isControl(node) {
        var tag = node.tagName;
        if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'SUMMARY') return true;
        if (tag === 'INPUT') return node.type !== 'hidden';
        if (tag === 'A') return node.hasAttribute('href');
        if (tag === 'LABEL') return !!node.control;
        var role = node.getAttribute('role');
        return role === 'button' || role === 'tab' || role === 'menuitem' || role === 'switch' || role === 'checkbox' || (node.hasAttribute('tabindex') && node.getAttribute('tabindex') !== '-1');
    }
    // frase genérica por tipo de control, con SU nombre (lo último antes de «solo el nombre»)
    function genericContent(el) {
        var type = (el.getAttribute('type') || '').toLowerCase();
        var kind = 'Button';
        if (el.tagName === 'SELECT') kind = 'Select';
        else if (el.tagName === 'TEXTAREA') kind = 'Input';
        else if (el.tagName === 'INPUT') kind = type === 'checkbox' || type === 'radio' ? 'Check' : type === 'file' ? 'File' : type === 'search' ? 'Search' : 'Input';
        else if (el.tagName === 'LABEL' && el.control && el.control.type === 'file') kind = 'File';
        var name = nameOf(el);
        if (!name) return null;
        var what = tx('help.appGeneric' + kind + '.what', { name: name });
        if (!what) return null;
        return { name: name, what: what, example: tx('help.appGeneric' + kind + '.example', { name: name }) || null, src: 'generic:' + kind, generic: true, el: el };
    }

    // Lo que se le explica a quien toca `start` (o null). Sube por los ancestros: gana lo más específico que encuentre.
    function describe(start) {
        var node = start;
        var firstControl = null;
        var found;
        while (node && node.nodeType === 1 && node !== document.body && node !== document.documentElement) {
            found = byKey(node, node.getAttribute('data-help-key'), 'attr');
            if (found) return found;
            if (node.classList.contains('home-carga-field-row')) { found = fieldContent(node); if (found) return found; }
            // la caja que se abre al tocar un campo (su texto o número): se explica igual que el campo del que salió
            if (node.classList.contains('home-carga-field-body') && node.parentElement) {
                var ownRow = node.parentElement.querySelector('.home-carga-field-row');
                found = ownRow ? fieldContent(ownRow) : null;
                if (found) { found.el = node; return found; }
            }
            found = byKey(node, mappedKey(node), 'map');
            if (found) return found;
            if (!firstControl && isControl(node)) firstControl = node;
            node = node.parentElement;
        }
        if (firstControl) { found = genericContent(firstControl); if (found) return found; }
        node = start;
        while (node && node.nodeType === 1 && node !== document.body) {
            var plain = clean(node.getAttribute('aria-label')) || clean(node.getAttribute('title'));
            if (plain) return { name: plain, what: null, example: null, src: 'name', generic: false, el: node };
            node = node.parentElement;
        }
        return null;
    }

    // ---- la burbuja con la explicación ----
    function closeTooltip() {
        if (tooltipEl) { tooltipEl.remove(); tooltipEl = null; }
    }
    function speak(content) {
        if (!liveEl) {
            liveEl = document.createElement('div');
            liveEl.className = 'app-help-live';
            liveEl.setAttribute('role', 'status');
            liveEl.setAttribute('aria-live', 'polite');
            document.body.appendChild(liveEl);
        }
        liveEl.textContent = [content.name, content.what, content.example].filter(Boolean).join('. ');
    }
    // `anchor` = el control tocado: la burbuja sale debajo de él (o arriba si abajo no cabe) para no taparlo; sin ancla, junto al punto tocado (x, y)
    function showTooltip(content, anchor, x, y) {
        closeTooltip();
        var tip = document.createElement('div');
        tip.className = 'help-mode-tooltip';
        tip.setAttribute('role', 'note');
        var nameEl = document.createElement('div');
        nameEl.className = 'help-mode-tooltip-name';
        nameEl.textContent = content.name;
        tip.appendChild(nameEl);
        if (content.what) {
            var whatEl = document.createElement('div');
            whatEl.className = 'help-mode-tooltip-what';
            whatEl.textContent = content.what;
            tip.appendChild(whatEl);
        }
        if (content.example) {
            var exampleEl = document.createElement('div');
            exampleEl.className = 'help-mode-tooltip-example';
            var label = document.createElement('b');
            label.textContent = tx('main.helpExampleLabel');
            exampleEl.appendChild(label);
            exampleEl.appendChild(document.createTextNode(' ' + content.example));
            tip.appendChild(exampleEl);
        }
        document.body.appendChild(tip);
        var vw = window.innerWidth;
        var vh = window.innerHeight;
        var w = tip.offsetWidth;
        var h = tip.offsetHeight;
        var rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
        if (rect && (rect.width < 1 || rect.height < 1 || rect.height > vh * 0.5)) rect = null;   // un ancla enorme (una lista entera) no sirve: se usa el punto tocado
        var left = rect ? rect.left + rect.width / 2 - w / 2 : x - w / 2;
        var top = rect ? rect.bottom + 8 : y + 14;
        if (top + h > vh - 8) top = rect ? rect.top - h - 8 : y - h - 14;
        if (top < 8) top = Math.max(8, vh - h - 8);   // ni abajo ni arriba cabe: pegada al borde de abajo
        tip.style.left = Math.max(8, Math.min(left, vw - w - 8)) + 'px';
        tip.style.top = top + 'px';
        tooltipEl = tip;
        speak(content);
    }

    // ---- botón «?» del encabezado y píldora de «prendido» ----
    function buildToggle() {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'home-subscreen-back app-help-btn';
        btn.setAttribute('data-help-mode-toggle', '');
        btn.setAttribute('data-help-key', 'appHelpToggle');
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', 'Help mode');
        btn.innerHTML = '<i class="bx bx-help-circle" aria-hidden="true"></i>';
        return btn;
    }
    // Un «?» junto al título de cada pantalla de la App. Va ANTES del reloj de historial (que se agrega después, al final del encabezado).
    function injectButtons() {
        // las pantallas sueltas: la fila del título (regresar + título)
        var tops = document.querySelectorAll('.home-carga-header-top');
        for (var i = 0; i < tops.length; i++) {
            if (tops[i].querySelector('[data-help-mode-toggle]')) continue;
            tops[i].appendChild(buildToggle());
            tops[i].classList.add('has-help-btn');
        }
        // las subpantallas que viven dentro de Inicio (Datos de usuario, Mensajes…): el mismo encabezado, sin la fila de arriba
        var heads = document.querySelectorAll('.home-subscreen-header:not(.home-carga-header)');
        for (var j = 0; j < heads.length; j++) {
            if (heads[j].querySelector('[data-help-mode-toggle]') || !heads[j].querySelector('.home-subscreen-back')) continue;
            heads[j].appendChild(buildToggle());
            heads[j].classList.add('has-help-btn');
        }
    }
    function ensurePill() {
        if (pillEl) return pillEl;
        pillEl = document.createElement('div');
        pillEl.className = 'app-help-pill';
        pillEl.setAttribute('role', 'group');
        var icon = document.createElement('i');
        icon.className = 'bx bx-help-circle';
        icon.setAttribute('aria-hidden', 'true');
        var text = document.createElement('span');
        text.className = 'app-help-pill-text';
        var exit = document.createElement('button');
        exit.type = 'button';
        exit.className = 'app-help-pill-exit';
        exit.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
        pillEl.appendChild(icon);
        pillEl.appendChild(text);
        pillEl.appendChild(exit);
        document.body.appendChild(pillEl);
        return pillEl;
    }
    // la píldora va abajo, por ENCIMA de la barra de pestañas de Inicio si la pantalla la tiene
    function placePill() {
        if (!pillEl) return;
        var floor = window.innerHeight;
        var bars = document.querySelectorAll('.home-tabbar, .home-breadcrumb');
        for (var i = 0; i < bars.length; i++) {
            var r = bars[i].getBoundingClientRect();
            if (r.height > 0 && r.top > 0) floor = Math.min(floor, r.top);
        }
        pillEl.style.bottom = floor < window.innerHeight ? (window.innerHeight - floor + 8) + 'px' : '';
    }
    function refreshLabels() {
        var label = tx('main.helpMode');
        var toggles = document.querySelectorAll('.app-help-btn');
        for (var i = 0; i < toggles.length; i++) { toggles[i].setAttribute('aria-label', label); toggles[i].setAttribute('title', label); }
        if (pillEl) {
            pillEl.querySelector('.app-help-pill-text').textContent = label;
            pillEl.querySelector('.app-help-pill-exit').setAttribute('aria-label', tx('home.helpModeExit'));
        }
    }
    function syncUi() {
        document.body.classList.toggle('help-mode-active', active);
        var toggles = document.querySelectorAll('[data-help-mode-toggle]');
        for (var i = 0; i < toggles.length; i++) {
            toggles[i].classList.toggle('active', active);
            toggles[i].setAttribute('aria-pressed', active ? 'true' : 'false');
        }
        if (active) { ensurePill(); refreshLabels(); placePill(); } else if (pillEl) { pillEl.remove(); pillEl = null; }
    }

    function setActive(next, opts) {
        active = !!next;
        if (!(opts && opts.silent)) store(active);
        closeTooltip();
        syncUi();
        // al encender con un toque: una burbuja de bienvenida, pegada a la píldora
        if (active && !(opts && opts.silent)) {
            showTooltip({ name: tx('main.helpMode'), what: tx('help.appHelpOn.what'), example: tx('help.appHelpOn.example') || null }, pillEl, 0, 0);
        }
    }

    // Captura (no burbuja): tiene que correr y detener el toque ANTES de que el control haga lo suyo, o «dime qué hace» también lo haría.
    document.addEventListener('click', function (event) {
        var toggle = event.target.closest && event.target.closest('[data-help-mode-toggle]');
        // el botón «?» enciende/apaga; NO se detiene la propagación a propósito: el menú de Inicio se cierra con un clic general en el documento
        if (toggle) { setActive(!active); return; }
        if (!active) return;
        if (event.target.closest('.app-help-pill')) {
            if (event.target.closest('.app-help-pill-exit')) setActive(false);
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.target.closest('.help-mode-tooltip')) { closeTooltip(); return; }   // tocar la burbuja la cierra
        store(true);                                                                       // uso reciente: renueva los 15 minutos
        var content = describe(event.target);
        if (content) showTooltip(content, content.el, event.clientX, event.clientY);
        else closeTooltip();
    }, true);
    // Un tap de celular dispara también un mousedown: sin esto, tocar una lista desplegable o una caja de texto la abriría aunque el click ya esté detenido.
    document.addEventListener('mousedown', function (event) {
        if (!active || (event.target.closest && event.target.closest('[data-help-mode-toggle], .app-help-pill'))) return;
        event.preventDefault();
    }, true);
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape' || !active) return;
        if (tooltipEl) closeTooltip(); else setActive(false);
    });
    window.addEventListener('resize', placePill);

    // init(t) — una vez que el diccionario de la pantalla cargó (todas las pantallas de la App ya tienen su t(key, params)). Recupera el estado y rotula el botón.
    function init(t) {
        tFn = typeof t === 'function' ? t : tFn;
        injectButtons();
        active = stored();
        syncUi();
        refreshLabels();
    }
    // setT — por si una pantalla vuelve a cargar su diccionario sin recargar la página
    function setT(t) {
        if (typeof t === 'function') tFn = t;
        refreshLabels();
    }

    // el «?» se pone apenas carga el script (antes de que la pantalla cargue su diccionario), así no aparece «tarde»
    if (document.body) injectButtons();
    else document.addEventListener('DOMContentLoaded', injectButtons);

    window.HelpMode = { init: init, setActive: setActive, isActive: function () { return active; }, setT: setT, describe: describe };
})();
