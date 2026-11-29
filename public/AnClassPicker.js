// ---------------------------------------------------------------------------
// Selector de clasificación (Daniel, 2026-11-28, «Sí a las recomendadas»): los campos «Clasificación» del Análisis eran un cuadro de texto con sugerencias del navegador (<input list>), que solo enseñan lo que
// COINCIDE con lo escrito: con una clasificación ya puesta no se veían las demás y no había un camino claro para crear una. Ahora, al tocar el campo se abre la lista de TODAS las del análisis (punto de color,
// cuántas columnas la usan y ✓ la actual), con «Sin clasificación» arriba y «＋ Nueva clasificación…» abajo; escribir filtra y, si no existe, ofrece «＋ Crear «…»» (nombre + seis colores, el primero libre viene puesto).
// Cerrar sin elegir (Esc, tocar fuera, Tab) deja el campo como estaba: no se crea nada por accidente. Elegir pone el valor y avisa con los mismos eventos «input» y «change» de siempre, así que cada pantalla sigue
// guardando como antes. Se engancha SOLA a todo <input list="…cls-list"> de la pantalla (se activa al primer toque), sin tocar cada diálogo. La lógica de la lista es pura (se prueba en Node).
// ---------------------------------------------------------------------------
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(root);
    else root.AnClassPicker = factory(root);
}(typeof self !== 'undefined' ? self : this, (root) => {
    const fold = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
    // Lo que enseña la lista: «Sin clasificación» (si coincide), cada clasificación que coincide y la última fila («＋ Nueva…» o «＋ Crear «lo escrito»» si lo escrito no existe).
    // typed = false al abrir: se enseñan TODAS aunque el campo ya tenga una puesta.
    function items(stats, query, typed, noneLabel) {
        const f = typed ? fold(query) : '';
        const list = stats || [];
        const out = [];
        if (!f || fold(noneLabel).includes(f)) out.push({ t: 'none' });
        list.forEach((c) => { if (!f || fold(c.name).includes(f)) out.push({ t: 'cls', c }); });
        const exact = !!f && list.some((c) => fold(c.name) === f);
        out.push({ t: 'new', text: f && !exact ? String(query).trim() : '' });
        return out;
    }
    const findExact = (stats, text) => { const f = fold(text); return f ? ((stats || []).find((c) => fold(c.name) === f) || null) : null; };

    function init(P) {
        const { t, esc } = P;
        const pl = (key, n) => t(n === 1 ? `${key}1` : key, { n });
        const state = { input: null, box: null, items: [], act: -1, typed: false, q: '', orig: '', creating: null, silent: false };
        const isCp = (el) => !!el && el.tagName === 'INPUT' && (el.dataset.cp === '1' || /cls-list$/.test(el.getAttribute('list') || ''));
        function enhance(input) {
            if (input.dataset.cp === '1') return;
            input.dataset.cp = '1'; input.removeAttribute('list'); // sin la lista del navegador
            input.classList.add('an-cp-input');
            input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('autocomplete', 'off');
        }
        function place() {
            const { input, box } = state;
            if (!input || !box || !input.offsetParent) return;
            // al menos 15 rem de ancho (un campo angosto no debe partir los nombres) y sin salirse del cuadro por la derecha
            const width = Math.max(input.offsetWidth, 240); const room = input.offsetParent.clientWidth;
            box.style.width = `${width}px`; box.style.left = `${Math.max(0, Math.min(input.offsetLeft, room - width))}px`;
            const r = input.getBoundingClientRect(); const below = window.innerHeight - r.bottom;
            const h = box.offsetHeight;
            if (below < h + 8 && r.top > below) box.style.top = `${Math.max(0, input.offsetTop - h - 4)}px`; // no cabe abajo: se abre hacia arriba
            else box.style.top = `${input.offsetTop + input.offsetHeight + 4}px`;
            // sin salirse del cuadro (o de la ventana) por los lados: el cuadro que lo contiene puede ser más angosto que el contenedor en que se posiciona
            const bound = input.closest('.modal-panel, [role="dialog"]'); const br = bound ? bound.getBoundingClientRect() : { left: 0, right: window.innerWidth };
            const ar = box.getBoundingClientRect(); let left = parseFloat(box.style.left) || 0;
            if (ar.right > br.right - 4) left -= ar.right - br.right + 4;
            if (ar.left + (left - (parseFloat(box.style.left) || 0)) < br.left + 4) left += br.left + 4 - (ar.left + (left - (parseFloat(box.style.left) || 0)));
            box.style.left = `${left}px`;
        }
        function draw() {
            const { box } = state;
            if (!box) return;
            if (state.creating) { drawCreate(); return; }
            const stats = P.classStats();
            state.items = items(stats, state.q, state.typed, t('main.anCpNone'));
            if (state.act >= state.items.length) state.act = state.items.length - 1;
            const cur = fold(state.orig);
            box.innerHTML = state.items.map((it, i) => {
                const a = i === state.act ? ' act' : '';
                if (it.t === 'none') return `<div class="an-cp-opt none${a}" role="option" id="an-cp-o${i}" data-i="${i}" aria-selected="${cur === '' ? 'true' : 'false'}"><i class="an-cp-dot none" aria-hidden="true"></i><span class="nm">${esc(t('main.anCpNone'))}</span><span class="ck">${cur === '' ? '✓' : ''}</span></div>`;
                if (it.t === 'cls') { const on = fold(it.c.name) === cur; return `<div class="an-cp-opt${a}" role="option" id="an-cp-o${i}" data-i="${i}" aria-selected="${on ? 'true' : 'false'}"><i class="an-cp-dot" style="background:${esc(it.c.color || '#8a7d94')}" aria-hidden="true"></i><span class="nm">${esc(it.c.name)}</span><span class="cnt">${esc(pl('main.anCpCols', it.c.n))}</span><span class="ck">${on ? '✓' : ''}</span></div>`; }
                return `<div class="an-cp-opt add${a}" role="option" id="an-cp-o${i}" data-i="${i}">${esc(it.text ? t('main.anCpCreate', { name: it.text }) : t('main.anCpNew'))}</div>`;
            }).join('');
            if (state.act >= 0) state.input.setAttribute('aria-activedescendant', `an-cp-o${state.act}`); else state.input.removeAttribute('aria-activedescendant');
        }
        function drawCreate() {
            const c = state.creating; const stats = P.classStats();
            const ex = findExact(stats, c.name);
            const colors = P.CLASS_COLORS; const idx = ex ? colors.findIndex((h) => h === ex.color) : c.color;
            state.box.innerHTML = `<div class="an-cp-new"><b>${esc(t('main.anCpNewTitle'))}</b><label for="an-cp-nn">${esc(t('main.anCpName'))}</label><input type="text" id="an-cp-nn" class="an-cp-nn" maxlength="40" autocomplete="off" value="${esc(c.name)}" placeholder="${esc(t('main.anCpNamePh'))}">`
                + `<span class="an-cp-lab" id="an-cp-swl">${esc(t('main.anCpColor'))}</span><div class="an-cp-sw" role="radiogroup" aria-labelledby="an-cp-swl">${colors.map((h, i) => `<button type="button" role="radio" data-sw="${i}" aria-checked="${i === idx}" aria-pressed="${i === idx}" aria-label="${esc(t('main.anCpColorN', { n: i + 1 }))}" style="background:${h}"${ex ? ' disabled' : ''}></button>`).join('')}</div>`
                + `<span class="an-cp-dim">${esc(ex ? t('main.anCpExists', { name: ex.name }) : t('main.anCpHint'))}</span>`
                + `<div class="an-cp-row"><button type="button" class="btn" data-cp-go${c.name.trim() ? '' : ' disabled'}>${esc(ex ? t('main.anCpUse', { name: ex.name }) : t('main.anCpGo'))}</button><button type="button" class="btn btn-secondary" data-cp-cancel>${esc(t('main.regCancel'))}</button></div></div>`;
        }
        // fromTyping: se abre porque la persona ya empezó a escribir; lo que tenía el campo es lo que había al enfocarlo (cpOrig), no lo escrito
        function open(input, fromTyping) {
            if (state.input === input && state.box) return;
            close(false);
            state.input = input; state.orig = fromTyping && input.dataset.cpOrig !== undefined ? input.dataset.cpOrig : input.value; state.typed = false; state.q = ''; state.act = -1; state.creating = null;
            const box = document.createElement('div');
            box.className = 'an-cp-lb'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', t('main.anCpListLabel'));
            input.insertAdjacentElement('afterend', box); state.box = box;
            input.setAttribute('aria-expanded', 'true');
            draw(); place();
        }
        function close(revert) {
            const { input, box } = state;
            if (box) box.remove();
            if (input) {
                input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
                if (revert && document.contains(input) && input.value !== state.orig) input.value = state.orig; // lo escrito sin elegir se descarta
            }
            state.input = null; state.box = null; state.items = []; state.act = -1; state.typed = false; state.q = ''; state.creating = null;
        }
        // elige un valor ('' = sin clasificación): lo pone en el campo y avisa con «input» y «change», como si se hubiera escrito
        function commit(value) {
            const input = state.input; const orig = state.orig;
            close(false);
            if (!input || !document.contains(input)) return;
            if (value === orig) { input.value = orig; return; }
            input.value = value; input.dataset.cpOrig = value;
            state.silent = true; // los avisos de abajo son nuestros: que el selector no los tome como si la persona escribiera (y vuelva a abrirse)
            try { input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); } finally { state.silent = false; }
            if (document.contains(input)) input.focus();
        }
        function startCreate(text) {
            const input = state.input;
            if (input && input.value !== state.orig) input.value = state.orig; // lo escrito pasa al cuadro de «Nueva clasificación»: el campo no cambia hasta crearla
            state.creating = { name: text || '', color: P.nextClassColor() };
            draw(); place();
            const nn = state.box && state.box.querySelector('.an-cp-nn');
            if (nn) { nn.focus(); nn.setSelectionRange(nn.value.length, nn.value.length); }
        }
        function createNow() {
            const c = state.creating; if (!c) return;
            const name = c.name.trim(); if (!name) return;
            const ex = findExact(P.classStats(), name);
            if (ex) { commit(ex.name); return; } // ya existe: se usa esa, con su color
            P.reserveClassColor(name, c.color);
            commit(name);
        }
        function pick(i) {
            const it = state.items[i]; if (!it) return;
            if (it.t === 'none') commit(''); else if (it.t === 'cls') commit(it.c.name); else startCreate(it.text);
        }
        document.addEventListener('pointerdown', (e) => { if (isCp(e.target)) enhance(e.target); }, true); // antes de que el navegador abra su propia lista
        document.addEventListener('focusin', (e) => { if (isCp(e.target)) { enhance(e.target); e.target.dataset.cpOrig = e.target.value; } }, true);
        document.addEventListener('click', (e) => {
            const el = e.target;
            if (el && el.tagName === 'INPUT' && el.dataset.cp === '1' && !el.disabled && !el.readOnly && state.input !== el) open(el);
        });
        document.addEventListener('mousedown', (e) => { if (state.box && !state.box.contains(e.target) && e.target !== state.input) close(true); }, true); // tocar fuera: se cierra y el campo vuelve a lo que tenía
        document.addEventListener('input', (e) => {
            if (state.silent) return;
            const el = e.target;
            if (state.creating && el.id === 'an-cp-nn') { // escribiendo el nombre de la nueva: se vuelve a dibujar el cuadro conservando el cursor
                state.creating.name = el.value; const pos = el.selectionStart; drawCreate();
                const nn = state.box.querySelector('.an-cp-nn'); if (nn) { nn.focus(); nn.setSelectionRange(pos, pos); }
                return;
            }
            if (el.dataset && el.dataset.cp === '1' && !el.disabled) {
                if (state.input !== el) open(el, true);
                if (state.input === el && !state.creating) { state.typed = true; state.q = el.value; state.act = -1; draw(); place(); }
            }
        });
        document.addEventListener('keydown', (e) => {
            const el = e.target;
            const inBox = !!(state.box && state.box.contains(el));
            if (inBox && state.creating) {
                if (e.key === 'Enter' && el.id === 'an-cp-nn') { e.preventDefault(); e.stopPropagation(); createNow(); } // en un botón (color, Crear, Cancelar) Enter hace lo de siempre: tocarlo
                else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const input = state.input; close(true); if (input) input.focus(); }
                return;
            }
            if (!el || el.dataset === undefined || el.dataset.cp !== '1') return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault(); e.stopPropagation();
                if (state.input !== el) { open(el); return; }
                const n = state.items.length; if (!n) return;
                state.act = state.act < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (state.act + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
                draw(); const o = state.box.querySelector('.act'); if (o && o.scrollIntoView) o.scrollIntoView({ block: 'nearest' });
                return;
            }
            if (state.input !== el) return; // lista cerrada: Enter, Esc y Tab siguen su camino de siempre
            if (e.key === 'Enter') {
                e.preventDefault(); e.stopPropagation();
                if (state.act >= 0) { pick(state.act); return; }
                if (state.typed) { const ex = findExact(P.classStats(), state.q); if (ex) { commit(ex.name); return; } if (fold(state.q)) { startCreate(state.q.trim()); return; } }
                close(true);
            } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
            else if (e.key === 'Tab') close(true);
        }, true);
        document.addEventListener('click', (e) => {
            if (!state.box || !state.box.contains(e.target)) return;
            const opt = e.target.closest('.an-cp-opt');
            if (opt) { pick(Number(opt.dataset.i)); return; }
            const sw = e.target.closest('[data-sw]');
            if (sw && state.creating) { state.creating.color = Number(sw.dataset.sw); drawCreate(); return; }
            if (e.target.closest('[data-cp-go]')) { createNow(); return; }
            if (e.target.closest('[data-cp-cancel]')) { const input = state.input; close(true); if (input) input.focus(); }
        });
        document.addEventListener('mousedown', (e) => { if (state.box && state.box.contains(e.target) && !e.target.closest('input,button')) e.preventDefault(); }); // elegir no le quita el foco al campo
        window.addEventListener('resize', () => { if (state.box) place(); });
    }

    if (root && root.AnalysisPage && root.document) init(root.AnalysisPage);
    return { fold, items, findExact };
}));
