// Cajas «Buscar» de las listas: buscar AL INSTANTE (como siempre) o hasta dar «Aceptar» (Daniel, 2026-12-09: «en ocasiones ocupo esperar a escribir todo lo que busco»).
// Una sola preferencia para todas las cajas, por persona y por equipo (localStorage `sgn.searchApplyMode:<persona>`; por omisión «now» = al instante, igual que antes).
//   «now»: lo escrito recorta la lista tras una pausa corta (opts.delay), Enter la aplica de inmediato.
//   «ok» : lo escrito NO toca la lista; se aplica con Enter o con el botón «Aceptar». Vaciar la caja (la × o borrar todo) sí aplica al momento: quitar la búsqueda nunca debe esperar.
// El botón redondo de la derecha enciende/apaga el modo. Con texto escrito y sin aplicar, «Aceptar» se llena de color.
// Uso: const box = SearchApply.attach(input, { t, user, delay: 150, onApply: (value) => { ... } }); y en vez de agregar el input se agrega box.el.
// (El estilo del App está en AppInicio.css: .sa-box; el de las pantallas del escritorio, en Admin.css.)
(function (root) {
    'use strict';
    const keyOf = (user) => `sgn.searchApplyMode:${user === undefined || user === null ? '' : String(user)}`;
    function getMode(user) {
        try { return root.localStorage.getItem(keyOf(user)) === 'ok' ? 'ok' : 'now'; } catch { return 'now'; }
    }
    function setMode(user, mode) {
        try { if (mode === 'ok') root.localStorage.setItem(keyOf(user), 'ok'); else root.localStorage.removeItem(keyOf(user)); } catch { /* sin almacenamiento: se queda al instante */ }
    }
    function attach(input, opts) {
        const o = opts || {};
        const t = typeof o.t === 'function' ? o.t : (k) => k;
        const user = o.user;
        const delay = Number.isFinite(o.delay) ? o.delay : 150;
        const onApply = typeof o.onApply === 'function' ? o.onApply : () => {};
        const wrap = document.createElement('div');
        wrap.className = 'sa-box';
        const go = document.createElement('button');
        go.type = 'button';
        go.className = 'sa-go';
        go.textContent = t('main.filterApplyOk');
        go.setAttribute('data-help-key', 'searchApplyOk');
        const mode = document.createElement('button');
        mode.type = 'button';
        mode.className = 'sa-mode';
        mode.setAttribute('data-help-key', 'searchApplyMode');
        mode.setAttribute('aria-label', t('main.searchApplyMode'));
        mode.title = t('main.searchApplyModeTip');
        mode.innerHTML = '<i class="bx bx-subdirectory-left" aria-hidden="true"></i>';
        wrap.append(input, go, mode);
        let applied = input.value; // lo último que se aplicó a la lista
        let timer = 0;
        const refresh = () => {
            const ok = getMode(user) === 'ok';
            wrap.classList.toggle('is-ok', ok);
            wrap.classList.toggle('is-pending', ok && input.value !== applied);
            go.hidden = !ok;
            mode.setAttribute('aria-pressed', String(ok));
        };
        const run = () => {
            clearTimeout(timer);
            applied = input.value;
            refresh();
            onApply(input.value);
        };
        input.addEventListener('input', () => {
            clearTimeout(timer);
            if (getMode(user) === 'ok') {
                if (input.value.trim() === '' && applied.trim() !== '') run(); // vaciar la caja quita la búsqueda al momento
                else refresh();
                return;
            }
            timer = setTimeout(run, delay);
        });
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            run();
        });
        go.addEventListener('click', run);
        mode.addEventListener('click', () => {
            const next = getMode(user) === 'ok' ? 'now' : 'ok';
            setMode(user, next);
            if (next === 'now' && input.value !== applied) run(); // volver a «al instante» con algo escrito sin aplicar: se aplica
            else refresh();
            input.focus();
        });
        refresh();
        return { el: wrap, input, apply: run, refresh };
    }
    root.SearchApply = { attach, getMode, setMode };
}(typeof window !== 'undefined' ? window : globalThis));
