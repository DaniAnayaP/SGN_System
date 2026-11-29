// ---------------------------------------------------------------------------
// Nombre completo al sobreponer el ratón -- en TODAS las pantallas (Daniel,
// 2026-11-29: «todo lo que sobreponga el Mouse debe darme el nombre completo,
// a TODO, revísalo en todo el sistema»).
//
// La regla del sistema es: si algo no muestra su nombre completo (un icono sin
// texto, una etiqueta abreviada, un texto cortado con «…»), al pasar el ratón
// por encima sale su nombre completo. Cada pantalla ya pone su `title` donde
// lo sabe; este archivo es la RED DE SEGURIDAD que cubre lo que se escapó (y
// lo que se agregue mañana sin acordarse): al sobreponer un elemento sin
// `title`, le pone uno con lo que sí sabe de él:
//   1. su aria-label (cuando lo visible no es lo mismo: icono solo, abreviatura);
//   2. su texto completo cuando lo que se ve es menos (abreviado o escondido);
//   3. su texto completo cuando lo visible está cortado (… / recortado);
//   4. su placeholder, la etiqueta del campo o el nombre del icono, en ese orden.
// Un `title` que puso la pantalla NUNCA se toca. El que pone este archivo lleva
// data-auto-title y se vuelve a calcular cada vez (así sigue al idioma y a los
// textos que cambian). Se carga con <script src="HoverNames.js"> (Dashboard.js
// lo carga solo en las pantallas del sistema web).
// ---------------------------------------------------------------------------
(function () {
    if (window.__hoverNames) return;
    window.__hoverNames = true;

    var CONTROL = 'button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], [role="checkbox"], label, input, select, textarea';
    var SKIP = '.help-mode-tooltip, [data-no-auto-title]';

    function clean(text) { return String(text == null ? '' : text).replace(/\s+/g, ' ').trim(); }

    // ¿Está cortado lo que se ve de este elemento? (… o recortado, en una línea o en varias)
    function clipped(el) {
        if (!el || el.nodeType !== 1) return false;
        var cs = window.getComputedStyle(el);
        if (cs.display === 'inline') return false;
        var hides = cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis';
        if (!hides) return false;
        return el.scrollWidth > el.clientWidth + 1 || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1);
    }

    // Texto del control SIN lo que está marcado como escondido a propósito (hidden, aria-hidden, scripts): lo que quede y no se vea es una etiqueta que el CSS quitó (barra lateral cerrada, abreviatura).
    function fullText(el) {
        var raw = el.textContent || '';
        if (raw.length > 400) return '';
        if (!el.querySelector('[hidden], [aria-hidden="true"], script, style, template')) return clean(raw);
        var copy = el.cloneNode(true);
        copy.querySelectorAll('[hidden], [aria-hidden="true"], script, style, template').forEach(function (n) { n.remove(); });
        return clean(copy.textContent);
    }

    function controlOf(target) {
        var el = target && target.nodeType === 1 ? target : target && target.parentElement;
        return el && el.closest ? el.closest(CONTROL) : null;
    }

    function nameFor(el) {
        var aria = clean(el.getAttribute('aria-label'));
        var shown = clean(el.innerText);
        var full = fullText(el);
        var isField = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
        var type = (el.getAttribute('type') || '').toLowerCase();
        // 1) lo visible no dice lo mismo que su nombre: icono solo, abreviatura, etiqueta escondida
        if (aria && aria !== shown) return aria;
        // 2) texto completo que no se ve entero (abreviado por CSS o escondido): solo en controles pequeños, no en contenedores grandes
        if (!isField && full && full !== shown && full.length <= 140) return full;
        // 3) lo visible está cortado
        if (!isField && shown && clipped(el)) return shown;
        if (!isField && shown) {
            // un texto cortado dentro del control (un <span> con «…» dentro de un botón o de una celda)
            var spans = el.querySelectorAll('span, b, strong, em, small, div');
            for (var i = 0; i < spans.length && i < 12; i += 1) {
                if (clipped(spans[i]) && clean(spans[i].textContent)) return shown.length <= 200 ? shown : clean(spans[i].textContent);
            }
        }
        // 4) campos e iconos sin texto: su marcador, su etiqueta o el nombre del icono
        if (isField) {
            if (type === 'hidden') return '';
            var label = el.labels && el.labels[0] ? clean(el.labels[0].textContent) : clean(el.closest('label') && el.closest('label').textContent);
            if (el.tagName === 'SELECT' && el.selectedOptions && el.selectedOptions[0] && clipped(el)) return clean(el.selectedOptions[0].textContent);
            if (el.tagName !== 'SELECT' && type !== 'checkbox' && type !== 'radio' && el.value && clipped(el)) return clean(el.value);
            return clean(el.getAttribute('placeholder')) || label;
        }
        if (!shown && !full) return clean(el.getAttribute('data-title') || el.getAttribute('data-tooltip') || el.getAttribute('aria-description') || '');
        return '';
    }

    function apply(el) {
        if (!el || (el.matches && el.matches(SKIP)) || (el.closest && el.closest(SKIP))) return;
        var own = el.hasAttribute('title') && !el.dataset.autoTitle;
        if (own) return; // el `title` que puso la pantalla manda
        var name = nameFor(el);
        if (name) {
            if (el.getAttribute('title') !== name) el.setAttribute('title', name);
            el.dataset.autoTitle = '1';
        } else if (el.dataset.autoTitle) {
            el.removeAttribute('title');
            delete el.dataset.autoTitle;
        }
    }

    document.addEventListener('mouseover', function (event) {
        if (document.body && document.body.classList.contains('help-mode-active')) return; // en Modo ayuda el ratón ya muestra su propia explicación
        var el = controlOf(event.target);
        if (el) apply(el);
        // celdas y textos cortados que no son un control (una celda de tabla, una píldora, un título largo)
        var node = event.target && event.target.nodeType === 1 ? event.target : null;
        for (var depth = 0; node && node !== document.body && depth < 4; depth += 1, node = node.parentElement) {
            if (node === el) break;
            if (node.hasAttribute('title') && !node.dataset.autoTitle) break; // ya tiene el suyo
            if (node.matches && node.matches(SKIP)) break;
            if (node.dataset.autoTitle && !clipped(node)) { node.removeAttribute('title'); delete node.dataset.autoTitle; continue; } // ya cabe: su título de antes sobra
            if (clipped(node)) {
                var text = clean(node.textContent);
                if (text) { if (node.getAttribute('title') !== text) node.setAttribute('title', text); node.dataset.autoTitle = '1'; }
                break;
            }
        }
    }, { passive: true, capture: true });
})();
