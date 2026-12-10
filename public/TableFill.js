// La tabla llena la pantalla (Daniel, 2026-12-10, «la barra lateral de la página no debe estar, solo la de la tabla»).
// Análisis y Registros Información son pantallas cuyo contenido principal es una tabla grande. Antes la tabla medía «todo el alto de la ventana menos lo de arriba» y no contaba lo que va debajo de ella (el aviso
// «Mostrando N de M» y el espacio de abajo), así que la página se pasaba un poco y tenía su propia barra desplazadora junto a la de la tabla.
// Aquí el alto de la tabla es lo que de verdad sobra: alto de la zona desplazable − lo que hay arriba de la tabla − lo que hay abajo (el aviso y el margen). Se recalcula solo cuando algo cambia de tamaño
// o aparece/desaparece (bloque «Análisis» abierto o cerrado, filtros activos, plegar la barra de arriba o la ruta, tamaño de la letra, tamaño de la ventana, un renglón de más en el aviso).
//  · El alto nunca baja de MIN_H (≈ 4 renglones): si ni así cabe (ventana muy baja), la página vuelve a desplazarse como respaldo, igual que en el Árbol Maestro.
//  · En el celular (≤ 600 px) todo queda como estaba: la página se desplaza y la tabla trae su alto de siempre (Dashboard.js › sizeDataTableWrappers).
//  · Si este archivo no corre, no pasa nada: las reglas de Admin.css solo valen con la clase «sgn-table-fills» en <body>, que se pone aquí.
(function () {
    'use strict';
    const MIN_H = 220;
    const PHONE = '(max-width: 600px)';
    let started = false;

    function start() {
        if (started) return;
        const scroller = document.getElementById('page-scroll');
        const content = scroller && scroller.querySelector(':scope > .page-content');
        if (!scroller || !content) return;
        started = true;
        const phone = window.matchMedia(PHONE);
        const wrappers = () => Array.from(content.querySelectorAll(':scope > .data-table-wrapper'));

        function apply() {
            const on = !phone.matches;
            document.body.classList.toggle('sgn-table-fills', on);
            const all = wrappers();
            if (!on) { all.forEach((w) => w.style.removeProperty('--fill-h')); return; }
            const sc = scroller.getBoundingClientRect();
            const scStyle = getComputedStyle(scroller);
            // el origen es la esquina de arriba del área desplazable (su borde de arriba ya no cuenta), así el cálculo no cambia aunque la página esté desplazada
            const originTop = sc.top + (parseFloat(scStyle.borderTopWidth) || 0) - scroller.scrollTop;
            const usable = scroller.clientHeight - (parseFloat(scStyle.paddingBottom) || 0);
            const pcBottom = content.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(content).marginBottom) || 0);
            all.forEach((w) => {
                if (w.hidden || w.offsetParent === null) { w.style.removeProperty('--fill-h'); return; }
                const r = w.getBoundingClientRect();
                const above = r.top - originTop; // lo que hay desde el borde de arriba del área hasta la tabla
                const below = pcBottom - r.bottom; // el aviso de abajo, los márgenes y el relleno de la página
                const room = Math.floor(usable - above - below) - 1;
                const h = `${Math.max(MIN_H, room)}px`;
                if (w.style.getPropertyValue('--fill-h') !== h) w.style.setProperty('--fill-h', h);
            });
        }

        // se recalcula en el siguiente cuadro; el temporizador es el respaldo para cuando la pestaña está en segundo plano (ahí el navegador no dibuja cuadros) y el que llegue primero es el que corre
        let pending = false;
        const run = () => { if (!pending) return; pending = false; apply(); };
        const schedule = () => { if (pending) return; pending = true; requestAnimationFrame(run); setTimeout(run, 120); };

        // lo que cambia de tamaño: la zona desplazable (ventana, barra de arriba, ruta), la página y cada pieza de arriba o de abajo de la tabla (menos las tablas mismas: su alto es lo que se calcula)
        const ro = new ResizeObserver(schedule);
        const watched = new Set();
        function watchPieces() {
            Array.from(content.children).forEach((el) => {
                if (watched.has(el) || el.classList.contains('data-table-wrapper')) return;
                watched.add(el);
                ro.observe(el);
            });
            Array.from(watched).forEach((el) => { if (!el.isConnected || el.parentElement !== content) { ro.unobserve(el); watched.delete(el); } });
        }
        ro.observe(scroller);
        watchPieces();
        // lo que aparece, desaparece o se oculta: el aviso de abajo se crea y se quita, las pestañas cambian de tabla, los bloques se esconden con «hidden»
        // (los renglones que se dibujan dentro de la tabla no cuentan: solo las piezas de la página y los «hidden» de cualquier nivel)
        new MutationObserver((mutations) => {
            const pieces = mutations.some((m) => m.type === 'childList' && m.target === content);
            if (pieces) watchPieces();
            if (pieces || mutations.some((m) => m.type === 'attributes')) schedule();
        }).observe(content, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
        if (phone.addEventListener) phone.addEventListener('change', schedule); else if (phone.addListener) phone.addListener(schedule);
        window.addEventListener('resize', schedule);
        window.addEventListener('load', schedule);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
        apply();
        schedule();
    }

    window.TableFill = { start };
})();
