// ---------------------------------------------------------------------------
// «Recorrido del sistema» (Daniel, 2026-12-01: «cuando se crea el usuario por primera vez, al inicio debe mostrarle el recorrido principal… tipo banco» y «se explique qué es cada cosa, se ponga marcada la opción, dé una
// explicación de qué es y un ejemplo, y des Aceptar para pasar al siguiente»):
//   · La pantalla de Inicio de verdad, oscurecida, con UNA cosa resaltada a la vez y una burbuja con «Qué es», «Ejemplo» y «Aceptar».
//   · 8 pasos: menú y buscador, dónde trabajas (departamento, área, sitio y centros), Conecta, campana, Modo ayuda, Configuración, tu sesión y Material de apoyo. Solo explica lo que esa persona ve: un paso cuyo elemento
//     no está (por el árbol de permisos, o porque la pantalla es angosta) se salta, y con menos de 3 pasos no se muestra todavía (se espera a que tenga más).
//   · Sale solo en el primer ingreso de un usuario nuevo (Dashboard.maybeStartTour, users.tour_done_at); «Omitir recorrido» también lo da por visto. Se repite abriendo Inicio con #recorrido.
// Marcadores se suma como paso cuando su desplegable exista (hoy el icono no hace nada, y no se puede explicar lo que no hace).
// Uso: Recorrido.start({ t, userName, first }) → Promise que se cumple al terminar u omitir.
// ---------------------------------------------------------------------------
(function () {
    const MIN_STEPS = 3;
    const byId = (id) => document.getElementById(id);
    const STEPS = [
        { id: 'menu', key: 'Menu', pos: 'right', els: () => { const menu = byId('menu-mount'); if (!menu || !menu.querySelector('.menu-link')) return []; const search = byId('sidebar-search'); return [search && search.parentElement, menu]; } },
        { id: 'ctx', key: 'Ctx', pos: 'below', els: () => ['dept-picker-btn', 'area-picker-btn', 'site-picker-btn', 'cc-picker-btn'].map(byId) },
        { id: 'conecta', key: 'Conecta', pos: 'below', els: () => [byId('messages-btn')] },
        { id: 'bell', key: 'Bell', pos: 'below', els: () => [byId('notifications-btn')] },
        { id: 'help', key: 'Help', pos: 'below', els: () => [byId('help-mode-toggle')] },
        { id: 'cog', key: 'Cog', pos: 'below', els: () => [byId('settings-btn')] },
        { id: 'session', key: 'Session', pos: 'right', els: () => [byId('sidebar-user-card')] },
        { id: 'material', key: 'Material', pos: 'right', els: (t) => { const label = t('menu.catMaterialApoyo'); return [[...document.querySelectorAll('#menu-mount .menu-link')].find((a) => a.getAttribute('aria-label') === label)]; } },
    ];

    function shown(el) {
        if (!el || el.hidden || el.closest('.top-bar-btn-hidden, [hidden], .menu-item-empty')) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return false;
        const cs = getComputedStyle(el);
        return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
    }
    // el rectángulo que cubre a todos los elementos que se ven (null si ninguno)
    function boxOf(els) {
        const list = els.filter(shown);
        if (!list.length) return null;
        const rects = list.map((el) => el.getBoundingClientRect());
        const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
        const right = Math.max(...rects.map((r) => r.right)), bottom = Math.max(...rects.map((r) => r.bottom));
        return { left, top, width: right - left, height: bottom - top };
    }

    const CSS = `
    .sgn-tour{position:fixed;inset:0;z-index:99990}
    .sgn-tour.veil{background:rgba(24,10,32,.66)}
    .sgn-tour-spot{position:fixed;border-radius:0.9rem;box-shadow:0 0 0 9999px rgba(24,10,32,.66),0 0 0 3px var(--color-accent,#c64fc2);pointer-events:none;transition:left .28s ease,top .28s ease,width .28s ease,height .28s ease}
    .sgn-tour-bubble{position:fixed;width:min(21rem,calc(100vw - 1.5rem));box-sizing:border-box;background:var(--color-surface,#fff);color:var(--color-text-primary,#2f2236);border:1px solid var(--color-accent,#c64fc2);border-radius:1.1rem;box-shadow:0 18px 40px rgba(40,15,55,.35);padding:0.95rem 1.05rem;display:grid;gap:0.6rem;font-family:inherit;transition:left .28s ease,top .28s ease}
    .sgn-tour-bubble.center{left:50%;top:50%;transform:translate(-50%,-50%);width:min(23rem,calc(100vw - 1.5rem))}
    .sgn-tour-bubble::before{content:"";position:absolute;width:0.9rem;height:0.9rem;background:var(--color-surface,#fff);border:1px solid var(--color-accent,#c64fc2);transform:rotate(45deg);display:none}
    .sgn-tour-bubble.b-below::before{display:block;top:-0.5rem;left:var(--ax,2rem);border-right:0;border-bottom:0}
    .sgn-tour-bubble.b-above::before{display:block;bottom:-0.5rem;left:var(--ax,2rem);border-left:0;border-top:0}
    .sgn-tour-bubble.b-right::before{display:block;left:-0.5rem;top:var(--ay,2rem);border-top:0;border-right:0}
    .sgn-tour-bubble.b-left::before{display:block;right:-0.5rem;top:var(--ay,2rem);border-bottom:0;border-left:0}
    .sgn-tour-bubble h2{margin:0;font-size:1.02rem;line-height:1.25}
    .sgn-tour-bubble p{margin:0;font-size:0.82rem;line-height:1.45}
    .sgn-tour-step{font-size:0.68rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--color-accent,#c64fc2)}
    .sgn-tour-q{font-size:0.66rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--color-text-secondary,#76657d);margin-bottom:0.1rem}
    .sgn-tour-ex{background:color-mix(in srgb,var(--color-accent,#c64fc2) 14%,var(--color-surface,#fff));border-radius:0.7rem;padding:0.45rem 0.65rem;font-size:0.8rem}
    .sgn-tour-ex .sgn-tour-q{color:var(--color-accent,#c64fc2)}
    .sgn-tour-bar{display:flex;gap:0.2rem}
    .sgn-tour-bar i{flex:1;height:0.28rem;border-radius:999px;background:var(--color-border,#e2cfe2)}
    .sgn-tour-bar i.on{background:var(--color-accent,#c64fc2)}
    .sgn-tour-bar i.past{background:color-mix(in srgb,var(--color-accent,#c64fc2) 40%,var(--color-surface,#fff))}
    .sgn-tour-acts{display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;justify-content:space-between}
    .sgn-tour-acts div{display:flex;gap:0.5rem;align-items:center}
    .sgn-tour-bubble button{font:inherit}
    .sgn-tour-bubble .sgn-tour-go{display:inline-flex;align-items:center;border:1px solid var(--color-accent,#c64fc2);background:var(--color-accent,#c64fc2);color:var(--color-accent-text,#fff);border-radius:999px;font-size:0.8rem;font-weight:600;padding:0.42rem 1.15rem;cursor:pointer;width:auto;height:auto}
    .sgn-tour-bubble .sgn-tour-link{border:0;background:transparent;color:var(--color-text-secondary,#76657d);font-size:0.76rem;font-weight:600;cursor:pointer;padding:0.3rem 0.2rem;text-decoration:underline;width:auto;height:auto}
    @media (prefers-reduced-motion:reduce){.sgn-tour-spot,.sgn-tour-bubble{transition:none}}
    `;
    function ensureCss() {
        if (document.getElementById('sgn-tour-css')) return;
        const style = document.createElement('style');
        style.id = 'sgn-tour-css';
        style.textContent = CSS;
        document.head.appendChild(style);
    }

    let running = null;
    function start({ t, userName, first }) {
        if (running) return running;
        const text = (key, params) => { let out = t(key); Object.entries(params || {}).forEach(([k, v]) => { out = out.split(`{${k}}`).join(String(v)); }); return out; };
        ensureCss();
        const steps = STEPS.filter((s) => boxOf(s.els(t)));
        if (steps.length < MIN_STEPS) return Promise.resolve(false); // todavía hay poco que explicar: se espera a que tenga más (no se marca como visto)
        // pantalla de bienvenida + pasos + cierre
        const total = steps.length;
        const screens = [{ welcome: true }, ...steps, { end: true }];
        let index = 0;
        const previousFocus = document.activeElement;
        const root = document.createElement('div');
        root.className = 'sgn-tour veil';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        const spot = document.createElement('div');
        spot.className = 'sgn-tour-spot';
        spot.hidden = true;
        const bubble = document.createElement('div');
        bubble.className = 'sgn-tour-bubble';
        root.append(spot, bubble);
        document.body.appendChild(root);

        const make = (tag, cls, content) => { const el = document.createElement(tag); if (cls) el.className = cls; if (content !== undefined) el.textContent = content; return el; };
        function place() {
            const cur = screens[index];
            bubble.className = 'sgn-tour-bubble';
            bubble.style.removeProperty('--ax'); bubble.style.removeProperty('--ay');
            if (!cur.id) { spot.hidden = true; root.classList.add('veil'); bubble.classList.add('center'); bubble.style.left = ''; bubble.style.top = ''; return; }
            const box = boxOf(cur.els(t));
            if (!box) { spot.hidden = true; root.classList.add('veil'); bubble.classList.add('center'); return; }
            root.classList.remove('veil');
            spot.hidden = false;
            const pad = 6;
            const x = box.left - pad, y = box.top - pad, w = box.width + pad * 2, h = box.height + pad * 2;
            Object.assign(spot.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
            const bw = bubble.offsetWidth, bh = bubble.offsetHeight, gap = 16, vw = window.innerWidth, vh = window.innerHeight;
            let bx, by, cls;
            if (cur.pos === 'right') { bx = x + w + gap; by = y; cls = 'b-right'; if (bx + bw > vw - 8) { bx = x - bw - gap; cls = 'b-left'; } }
            else { bx = x + w / 2 - bw / 2; by = y + h + gap; cls = 'b-below'; if (by + bh > vh - 8) { by = y - bh - gap; cls = 'b-above'; } }
            bx = Math.max(10, Math.min(bx, vw - bw - 10)); by = Math.max(10, Math.min(by, vh - bh - 10));
            bubble.classList.add(cls);
            bubble.style.left = `${bx}px`; bubble.style.top = `${by}px`;
            if (cls === 'b-below' || cls === 'b-above') bubble.style.setProperty('--ax', `${Math.max(14, Math.min(bw - 28, x + w / 2 - bx - 7))}px`);
            else bubble.style.setProperty('--ay', `${Math.max(14, Math.min(bh - 28, y + h / 2 - by - 7))}px`);
        }
        function render() {
            const cur = screens[index];
            const isWelcome = !!cur.welcome, isEnd = !!cur.end;
            bubble.textContent = '';
            const titleId = 'sgn-tour-title';
            if (!isWelcome && !isEnd) bubble.appendChild(make('span', 'sgn-tour-step', text('main.tourStep', { i: index, n: total })));
            const title = make('h2', '', isWelcome ? text('main.tourWelcomeTitle', { name: userName || '' }).replace(/,\s*$/, '') : isEnd ? text('main.tourEndTitle', { name: userName || '' }).replace(/,\s*$/, '') : text(`main.tour${cur.key}Title`));
            title.id = titleId;
            root.setAttribute('aria-labelledby', titleId);
            bubble.appendChild(title);
            const what = make('div');
            what.append(make('div', 'sgn-tour-q', text('main.tourWhat')), make('p', '', isWelcome ? text('main.tourWelcomeText', { n: total }) : isEnd ? text('main.tourEndText') : text(`main.tour${cur.key}What`)));
            if (isWelcome || isEnd) { what.firstChild.remove(); }
            bubble.appendChild(what);
            if (!isWelcome && !isEnd) {
                const ex = make('div', 'sgn-tour-ex');
                ex.append(make('div', 'sgn-tour-q', text('main.tourExample')), document.createTextNode(text(`main.tour${cur.key}Ex`)));
                bubble.appendChild(ex);
            }
            const bar = make('div', 'sgn-tour-bar');
            bar.setAttribute('aria-hidden', 'true');
            screens.forEach((_, k) => bar.appendChild(make('i', k === index ? 'on' : k < index ? 'past' : '')));
            bubble.appendChild(bar);
            const acts = make('div', 'sgn-tour-acts');
            const left = make('div');
            const right = make('div');
            if (!isWelcome && !isEnd) { const back = make('button', 'sgn-tour-link', text('main.tourBack')); back.type = 'button'; back.dataset.act = 'prev'; left.appendChild(back); }
            if (!isEnd) { const skip = make('button', 'sgn-tour-link', text('main.tourSkip')); skip.type = 'button'; skip.dataset.act = 'skip'; right.appendChild(skip); }
            const go = make('button', 'sgn-tour-go', isEnd ? text('main.tourFinish') : isWelcome ? text('main.tourStart') : text('main.tourAccept'));
            go.type = 'button'; go.dataset.act = isEnd ? 'finish' : 'next';
            right.appendChild(go);
            acts.append(left, right);
            bubble.appendChild(acts);
            place();
            go.focus({ preventScroll: true });
        }

        return new Promise((resolve) => {
            running = true;
            function close(done) {
                document.removeEventListener('keydown', onKey, true);
                window.removeEventListener('resize', place);
                root.remove();
                running = null;
                if (previousFocus && previousFocus.focus) { try { previousFocus.focus({ preventScroll: true }); } catch { /* sin foco */ } }
                if (done && first) { fetch('/api/me/tour/done', { method: 'POST', credentials: 'include' }).catch(() => {}); }
                resolve(done);
            }
            function onKey(event) {
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return; }
                if (event.key === 'Tab') { // el foco se queda en la burbuja
                    const items = [...bubble.querySelectorAll('button')];
                    if (!items.length) return;
                    const at = items.indexOf(document.activeElement);
                    event.preventDefault();
                    items[(at + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
                }
            }
            bubble.addEventListener('click', (event) => {
                const btn = event.target.closest('[data-act]');
                if (!btn) return;
                const act = btn.dataset.act;
                if (act === 'next') { index = Math.min(screens.length - 1, index + 1); render(); }
                else if (act === 'prev') { index = Math.max(0, index - 1); render(); }
                else close(true); // skip | finish: se da por visto
            });
            document.addEventListener('keydown', onKey, true);
            window.addEventListener('resize', place);
            render();
        });
    }
    window.Recorrido = { start };
})();
