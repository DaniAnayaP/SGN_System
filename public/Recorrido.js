// ---------------------------------------------------------------------------
// «Recorrido del sistema» (Daniel, 2026-12-01: «cuando se crea el usuario por primera vez, al inicio debe mostrarle el recorrido principal… tipo banco» y «se explique qué es cada cosa, se ponga marcada la opción, dé una
// explicación de qué es y un ejemplo, y des Aceptar para pasar al siguiente»):
//   · La pantalla de Inicio de verdad, oscurecida, con UNA cosa resaltada a la vez y una burbuja con «Qué es», «Ejemplo» y «Aceptar».
//   · 8 pasos: menú y buscador, dónde trabajas (departamento, área, sitio y centros), Conecta, campana, Modo ayuda, Configuración, tu sesión y Material de apoyo. Solo explica lo que esa persona ve: un paso cuyo elemento
//     no está (por el árbol de permisos, o porque la pantalla es angosta) se salta, y con menos de 3 pasos no se muestra todavía (se espera a que tenga más).
//   · Sale solo en el primer ingreso de un usuario nuevo (Dashboard.maybeStartTour, users.tour_done_at); «Omitir recorrido» también lo da por visto. Se repite abriendo Inicio con #recorrido.
// Marcadores se suma como paso cuando su desplegable exista (hoy el icono no hace nada, y no se puede explicar lo que no hace).
// Uso: Recorrido.start({ t, userName, first }) → Promise que se cumple al terminar u omitir.
//
// El motor (run) es genérico: recibe una lista de pantallas de burbuja y las recorre. Lo usan este recorrido de Inicio (start) y el recorrido por dentro de cada pantalla (RecorridoPantalla.js, 2026-12-02).
//   Recorrido.run({ screens, text, index? }) → Promise<{ done, act }>; act = el botón con que se cerró ('skip', 'finish' o el que traiga la burbuja, p. ej. 'next-screen' o 'chain').
//   Cada burbuja: { kind: 'welcome'|'step'|'end', kicker, title, what, whatLabel, note, example, list: [{ name, what }], chips: { label, items }, els: () => [elementos], pos, scroll, group, back, skip,
//                   primary: { label, act }, links: [{ label, act }] }. Las que no traen `els` salen al centro; las del mismo `group` se pueden saltar juntas («Saltar este grupo»).
// ---------------------------------------------------------------------------
(function () {
    const MIN_STEPS = 3;
    const byId = (id) => document.getElementById(id);
    const STEPS = [
        { id: 'menu', key: 'Menu', icon: 'bx-menu', pos: 'right', els: () => { const menu = byId('menu-mount'); if (!menu || !menu.querySelector('.menu-link')) return []; const search = byId('sidebar-search'); return [search && search.parentElement, menu]; } },
        { id: 'ctx', key: 'Ctx', icon: 'bx-buildings', pos: 'below', els: () => ['dept-picker-btn', 'area-picker-btn', 'site-picker-btn', 'cc-picker-btn'].map(byId) },
        { id: 'conecta', key: 'Conecta', icon: 'bx-message-dots', pos: 'below', els: () => [byId('messages-btn')] },
        { id: 'bell', key: 'Bell', icon: 'bx-bell', pos: 'below', els: () => [byId('notifications-btn')] },
        { id: 'help', key: 'Help', icon: 'bx-book-open', pos: 'below', els: () => [byId('help-mode-toggle')] },
        { id: 'cog', key: 'Cog', icon: 'bx-cog', pos: 'below', els: () => [byId('settings-btn')] },
        { id: 'session', key: 'Session', icon: 'bx-user-circle', pos: 'right', els: () => [byId('sidebar-user-card')] },
        { id: 'material', key: 'Material', icon: 'bx-support', pos: 'right', els: (t) => { const label = t('menu.catMaterialApoyo'); return [[...document.querySelectorAll('#menu-mount .menu-link')].find((a) => a.getAttribute('aria-label') === label)]; } },
    ];

    function shown(el) {
        if (!el || el.hidden || el.closest('.top-bar-btn-hidden, [hidden], .menu-item-empty')) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return false;
        const cs = getComputedStyle(el);
        return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
    }
    // la parte del elemento que de verdad se ve: recortada por las cajas con scroll u ocultas que lo contienen (una tabla ancha) y por la ventana; null si no se ve nada
    function visibleRect(el) {
        const r = el.getBoundingClientRect();
        let { left, top, right, bottom } = r;
        for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
            const cs = getComputedStyle(p);
            if (/(auto|scroll|hidden|clip)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
                const pr = p.getBoundingClientRect();
                left = Math.max(left, pr.left); top = Math.max(top, pr.top); right = Math.min(right, pr.right); bottom = Math.min(bottom, pr.bottom);
            }
        }
        left = Math.max(left, 0); top = Math.max(top, 0); right = Math.min(right, window.innerWidth); bottom = Math.min(bottom, window.innerHeight);
        return right - left >= 4 && bottom - top >= 4 ? { left, top, right, bottom } : null;
    }
    // el rectángulo que cubre a todos los elementos que se ven (null si ninguno). clip = solo lo que se ve de cada uno (las pantallas con tablas anchas: las columnas fuera de la vista no cuentan)
    function boxOf(els, clip) {
        const list = els.filter(shown);
        if (!list.length) return null;
        const rects = clip ? list.map(visibleRect).filter(Boolean) : list.map((el) => el.getBoundingClientRect());
        if (!rects.length) return null;
        const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
        const right = Math.max(...rects.map((r) => r.right)), bottom = Math.max(...rects.map((r) => r.bottom));
        return { left, top, width: right - left, height: bottom - top };
    }

    const CSS = `
    .sgn-tour{position:fixed;inset:0;z-index:99990}
    .sgn-tour.veil{background:rgba(24,10,32,.66)}
    .sgn-tour-spot{position:fixed;border-radius:0.9rem;box-shadow:0 0 0 9999px rgba(24,10,32,.66),0 0 0 3px var(--color-accent,#c64fc2);pointer-events:none;transition:left .28s ease,top .28s ease,width .28s ease,height .28s ease}
    .sgn-tour-bubble{position:fixed;width:min(21rem,calc(100vw - 1.5rem));box-sizing:border-box;background:var(--color-surface,#fff);color:var(--color-text-primary,#2f2236);border:1px solid var(--color-accent,#c64fc2);border-radius:1.1rem;box-shadow:0 18px 40px rgba(40,15,55,.35);padding:0.95rem 1.05rem;display:grid;gap:0.6rem;font-family:inherit;max-height:calc(100vh - 1.5rem);overflow-y:auto;transition:left .28s ease,top .28s ease}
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
    .sgn-tour-note{color:var(--color-text-secondary,#76657d)}
    .sgn-tour-list{display:grid;gap:0.4rem;max-height:14rem;overflow-y:auto;padding-right:0.2rem}
    .sgn-tour-list p b{display:block;font-size:0.8rem}
    .sgn-tour-chips{display:flex;flex-wrap:wrap;gap:0.3rem;align-items:center}
    .sgn-tour-chips span{font-size:0.72rem;border:1px solid var(--color-border,#e2cfe2);border-radius:999px;padding:0.1rem 0.5rem}
    .sgn-tour-chips .sgn-tour-q{border:0;padding:0;margin:0 0.2rem 0 0}
    .sgn-tour-bar{display:flex;gap:0.2rem}
    .sgn-tour-bar i{flex:1;height:0.28rem;border-radius:999px;background:var(--color-border,#e2cfe2)}
    .sgn-tour-bar i.on{background:var(--color-accent,#c64fc2)}
    .sgn-tour-bar i.past{background:color-mix(in srgb,var(--color-accent,#c64fc2) 40%,var(--color-surface,#fff))}
    .sgn-tour-acts{display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;justify-content:space-between}
    .sgn-tour-acts div{display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap}
    .sgn-tour-bubble button{font:inherit}
    .sgn-tour-bubble .sgn-tour-go{display:inline-flex;align-items:center;border:1px solid var(--color-accent,#c64fc2);background:var(--color-accent,#c64fc2);color:var(--color-accent-text,#fff);border-radius:999px;font-size:0.8rem;font-weight:600;padding:0.42rem 1.15rem;cursor:pointer;width:auto;height:auto;text-align:left}
    .sgn-tour-bubble .sgn-tour-link{border:0;background:transparent;color:var(--color-text-secondary,#76657d);font-size:0.76rem;font-weight:600;cursor:pointer;padding:0.3rem 0.2rem;text-decoration:underline;width:auto;height:auto}
    .sgn-tour-voice{border:1px solid var(--color-border,#e2cfe2);border-radius:0.8rem;padding:0.5rem 0.6rem;display:grid;gap:0.4rem;background:color-mix(in srgb,var(--color-accent,#c64fc2) 4%,var(--color-surface,#fff))}
    .sgn-tour-voice-row{display:flex;gap:0.5rem;align-items:center}
    .sgn-tour-bubble .sgn-tour-vplay{display:inline-flex;align-items:center;gap:0.35rem;border:1px solid var(--color-accent,#c64fc2);background:var(--color-accent,#c64fc2);color:var(--color-accent-text,#fff);border-radius:999px;font-size:0.76rem;font-weight:600;padding:0.3rem 0.8rem;cursor:pointer;width:auto;height:auto;min-width:5.6rem;justify-content:center}
    .sgn-tour-vmeter{flex:1;height:0.3rem;border-radius:999px;background:var(--color-border,#e2cfe2);overflow:hidden}
    .sgn-tour-vmeter i{display:block;height:100%;width:0;background:var(--color-accent,#c64fc2);transition:width .2s linear}
    .sgn-tour-voices{display:flex;gap:0.3rem}
    .sgn-tour-bubble .sgn-tour-vp{flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:0;border:1px solid var(--color-border,#e2cfe2);background:var(--color-surface,#fff);color:inherit;border-radius:0.7rem;padding:0.2rem 0.5rem;cursor:pointer;width:auto;height:auto;text-align:left;font-size:0.76rem;line-height:1.25}
    .sgn-tour-vp b{font-weight:700}
    .sgn-tour-vp small{font-size:0.64rem;color:var(--color-text-secondary,#76657d);white-space:nowrap}
    .sgn-tour-bubble .sgn-tour-vp[aria-pressed="true"]{background:color-mix(in srgb,var(--color-accent,#c64fc2) 16%,var(--color-surface,#fff));border-color:var(--color-accent,#c64fc2)}
    .sgn-tour-bubble .sgn-tour-vsw{display:flex;align-items:center;gap:0.5rem;border:0;background:transparent;color:inherit;font-size:0.76rem;text-align:left;cursor:pointer;padding:0.1rem 0;width:auto;height:auto}
    .sgn-tour-vsw i{flex:0 0 auto;width:1.9rem;height:1.05rem;border-radius:999px;background:var(--color-border,#d9c7d9);position:relative;transition:background .15s}
    .sgn-tour-vsw i::after{content:"";position:absolute;left:0.14rem;top:0.14rem;width:0.77rem;height:0.77rem;border-radius:50%;background:#fff;transition:left .15s}
    .sgn-tour-vsw[aria-checked="true"] i{background:var(--color-accent,#c64fc2)}
    .sgn-tour-vsw[aria-checked="true"] i::after{left:0.99rem}
    .sgn-tour-vmsg{color:var(--color-text-secondary,#76657d);font-size:0.72rem}
    .sgn-tour-say{background:color-mix(in srgb,var(--color-accent,#c64fc2) 26%,transparent);border-radius:0.35rem}
    .sgn-tour-voice button:focus-visible{outline:2px solid var(--color-accent,#c64fc2);outline-offset:2px}
    @media (prefers-reduced-motion:reduce){.sgn-tour-spot,.sgn-tour-bubble,.sgn-tour-vmeter i,.sgn-tour-vsw i,.sgn-tour-vsw i::after{transition:none}}
    `;
    function ensureCss() {
        if (document.getElementById('sgn-tour-css')) return;
        const style = document.createElement('style');
        style.id = 'sgn-tour-css';
        style.textContent = CSS;
        document.head.appendChild(style);
    }

    // ---- Voz en los recorridos (Daniel, 2026-12-10: «agregarles voz, y selección de cuál de las 3 escuchar») ---------------------------------------------------------------------------------------------
    // El servidor (voiceTts.js) dice si hay voz para el idioma; si no la hay NO se dibuja nada de voz. Cada bloque de la burbuja (título, «Qué es», elementos de la lista, «Ejemplo») es un clip de audio que se baja y se
    // reproduce en orden, resaltando el bloque que suena. «Mi voz» se guarda en el servidor (por persona); «Leer cada paso solo» solo en este navegador, por persona.
    const VOICE_MAX_BLOCKS = 10;
    const VOICE_MAX_LIST = 6; // de una lista larga (la barra de la tabla, las columnas) se leen los primeros elementos; el «Ejemplo» siempre se lee
    const VOICE_MAX_CHARS = 2400;
    const VOICE_CLIP_CHARS = 880;
    const voiceCache = {};
    const voiceLang = () => (window.Dashboard && window.Dashboard.lang === 'en' ? 'en' : 'es');
    function voiceStatus() {
        const lang = voiceLang();
        if (!voiceCache[lang]) voiceCache[lang] = fetch(`/api/voice/status?lang=${lang}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        return voiceCache[lang];
    }
    const autoKey = () => `sgn_tour_autoread:${(window.Dashboard && window.Dashboard.getUserKey && window.Dashboard.getUserKey()) || ''}`;
    const readAuto = () => { try { return localStorage.getItem(autoKey()) === '1'; } catch { return false; } };
    const saveAuto = (on) => { try { localStorage.setItem(autoKey(), on ? '1' : '0'); } catch { /* sin almacenamiento */ } };
    // un texto largo se corta en el último punto que cabe en un clip
    function clipText(value) {
        const s = String(value || '').replace(/\s+/g, ' ').trim();
        if (s.length <= VOICE_CLIP_CHARS) return s;
        const cut = s.slice(0, VOICE_CLIP_CHARS);
        const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
        return at > 200 ? cut.slice(0, at + 1) : cut;
    }

    let running = null;
    // El motor: recorre cfg.screens (una burbuja por pantalla). Devuelve { done, act } al cerrarse.
    function run(cfg) {
        if (running) return Promise.resolve({ done: false, act: 'busy' });
        ensureCss();
        const text = cfg.text;
        const screens = cfg.screens;
        let index = Math.max(0, Math.min(screens.length - 1, cfg.index || 0));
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
        const centered = () => { spot.hidden = true; root.classList.add('veil'); bubble.classList.add('center'); bubble.style.left = ''; bubble.style.top = ''; };
        function place() {
            const cur = screens[index];
            bubble.className = 'sgn-tour-bubble';
            bubble.style.removeProperty('--ax'); bubble.style.removeProperty('--ay');
            const els = cur.els ? cur.els() : [];
            const box = els.length ? boxOf(els, !!cur.scroll) : null;
            const vw = window.innerWidth, vh = window.innerHeight;
            // sin nada que señalar, o algo tan grande que cubre media pantalla (no se puede «resaltar»): la burbuja sola, al centro
            if (!box || box.width * box.height > vw * vh * 0.5) { centered(); return; }
            root.classList.remove('veil');
            spot.hidden = false;
            const pad = 6;
            const x = box.left - pad, y = box.top - pad, w = box.width + pad * 2, h = box.height + pad * 2;
            Object.assign(spot.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
            const bw = bubble.offsetWidth, bh = bubble.offsetHeight, gap = 16;
            // se prueba la posición preferida y las demás (abajo, arriba, derecha, izquierda) y se elige la primera que cabe SIN tapar lo que se explica
            const cand = {
                below: () => ({ bx: x + w / 2 - bw / 2, by: y + h + gap, cls: 'b-below' }),
                above: () => ({ bx: x + w / 2 - bw / 2, by: y - bh - gap, cls: 'b-above' }),
                right: () => ({ bx: x + w + gap, by: y, cls: 'b-right' }),
                left: () => ({ bx: x - bw - gap, by: y, cls: 'b-left' }),
            };
            const order = cur.pos === 'right' ? ['right', 'left', 'below', 'above'] : ['below', 'above', 'right', 'left'];
            const clamp = (c) => ({ ...c, bx: Math.max(10, Math.min(c.bx, vw - bw - 10)), by: Math.max(10, Math.min(c.by, vh - bh - 10)) });
            const covers = (c) => !(c.bx + bw < x || c.bx > x + w || c.by + bh < y || c.by > y + h);
            const pick = order.map((k) => clamp(cand[k]())).find((c) => !covers(c)) || clamp(cand[order[0]]());
            const { bx, by, cls } = pick;
            bubble.classList.add(cls);
            bubble.style.left = `${bx}px`; bubble.style.top = `${by}px`;
            if (cls === 'b-below' || cls === 'b-above') bubble.style.setProperty('--ax', `${Math.max(14, Math.min(bw - 28, x + w / 2 - bx - 7))}px`);
            else bubble.style.setProperty('--ay', `${Math.max(14, Math.min(bh - 28, y + h / 2 - by - 7))}px`);
        }
        // las burbujas siguientes del mismo grupo (para «Saltar este grupo»): índice de la primera que ya no es de este grupo
        const groupEnd = () => { const g = screens[index].group; let k = index + 1; while (k < screens.length && g && screens[k].group === g) k += 1; return k; };
        // ---- voz de la burbuja actual ----
        let voice = null; // { voices, mine } cuando el servidor tiene voz para este idioma
        let voiceHost = null; // el hueco de la burbuja actual donde va la franja de voz
        let voiceUi = null;
        let segs = []; // los bloques de texto de la burbuja actual: { el, text }
        let auto = readAuto();
        const player = { token: 0, audio: null, cancel: null, state: 'idle', urls: [], fill: 0 };
        const sayOnly = (el) => { bubble.querySelectorAll('.sgn-tour-say').forEach((n) => n.classList.remove('sgn-tour-say')); if (el) el.classList.add('sgn-tour-say'); };
        function paintVoice() {
            if (!voiceUi) return;
            const labels = { idle: 'main.tourVoiceListen', loading: 'main.tourVoicePause', playing: 'main.tourVoicePause', paused: 'main.tourVoiceResume' };
            voiceUi.play.textContent = text(labels[player.state] || labels.idle);
            voiceUi.play.setAttribute('aria-busy', player.state === 'loading' ? 'true' : 'false');
            voiceUi.fill.style.width = `${Math.round(player.fill * 100)}%`;
            const current = voice.mine || voice.voices[0].id; // sin elección guardada, la primera (Dalia) es la que suena
            voiceUi.picks.forEach((b) => b.setAttribute('aria-pressed', b.dataset.voice === current ? 'true' : 'false'));
            voiceUi.sw.setAttribute('aria-checked', auto ? 'true' : 'false');
        }
        function voiceMsg(key) { if (!voiceUi) return; voiceUi.msg.hidden = !key; voiceUi.msg.textContent = key ? text(key) : ''; }
        function stopVoice() {
            player.token += 1;
            if (player.cancel) { const c = player.cancel; player.cancel = null; c(); }
            if (player.audio) { try { player.audio.pause(); } catch { /* ya parado */ } player.audio = null; }
            player.urls.forEach((u) => URL.revokeObjectURL(u));
            player.urls = [];
            player.state = 'idle';
            player.fill = 0;
            sayOnly(null);
            paintVoice();
        }
        async function fetchClip(value, voiceId, lang, token) {
            const res = await fetch('/api/voice/speak', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: value, voice: voiceId, lang }) });
            if (!res.ok) throw new Error(String(res.status));
            const blob = await res.blob();
            if (player.token !== token) return null; // ya se paró o se cambió de burbuja: no se guarda el audio
            const url = URL.createObjectURL(blob);
            player.urls.push(url);
            return url;
        }
        // Reproduce un clip y se cumple al terminar: 'ended' | 'cancel' (se paró) | 'blocked' (el navegador no deja sonar sin un clic) | 'error'
        function playClip(url, onTime) {
            return new Promise((resolve) => {
                const a = new Audio(url);
                player.audio = a;
                player.cancel = () => resolve('cancel');
                a.addEventListener('ended', () => resolve('ended'));
                a.addEventListener('error', () => resolve('error'));
                a.addEventListener('timeupdate', () => { if (a.duration > 0) onTime(a.currentTime / a.duration); });
                a.play().then(() => { if (player.audio === a && player.state !== 'paused') { player.state = 'playing'; paintVoice(); } }).catch((err) => resolve(err && err.name === 'NotAllowedError' ? 'blocked' : 'error'));
            });
        }
        function failVoice(err) {
            player.state = 'idle'; player.fill = 0; sayOnly(null); paintVoice();
            voiceMsg(err && err.message === '429' ? 'main.tourVoiceLimit' : 'main.tourVoiceError');
        }
        async function startVoice() {
            if (!voice || !segs.length) return;
            stopVoice();
            voiceMsg('');
            const my = player.token;
            const lang = voiceLang();
            const voiceId = voice.mine || voice.voices[0].id;
            const idxAtStart = index;
            player.state = 'loading'; paintVoice();
            const jobs = segs.map((s) => fetchClip(s.text, voiceId, lang, my));
            jobs.forEach((j) => j.catch(() => {})); // las fallas se atienden al llegar a ese bloque
            const total = segs.reduce((n, s) => n + s.text.length, 0) || 1;
            let done = 0;
            for (let i = 0; i < segs.length; i += 1) {
                let url;
                try { url = await jobs[i]; } catch (err) { if (player.token === my) failVoice(err); return; }
                if (player.token !== my || !url) return;
                sayOnly(segs[i].el);
                const r = await playClip(url, (frac) => { player.fill = (done + segs[i].text.length * frac) / total; paintVoice(); });
                if (player.token !== my || r === 'cancel') return;
                if (r === 'blocked') { player.state = 'idle'; player.fill = 0; sayOnly(null); paintVoice(); return; }
                if (r === 'error') { failVoice(null); return; }
                done += segs[i].text.length;
                player.fill = done / total;
            }
            if (player.token !== my) return;
            player.state = 'idle'; sayOnly(null); paintVoice();
            // «Leer cada paso solo»: tras una pausa corta pasa a la siguiente burbuja (solo con «Aceptar»; la última y las de cierre no avanzan solas)
            const cur = screens[idxAtStart];
            if (auto && cur && cur.primary && cur.primary.act === 'next' && idxAtStart < screens.length - 1) {
                await new Promise((r) => setTimeout(r, 700));
                if (player.token === my && index === idxAtStart && auto) { index = Math.min(screens.length - 1, index + 1); render(); }
            }
        }
        function toggleVoice() {
            if (player.state === 'idle') startVoice();
            else if (player.state === 'loading') stopVoice();
            else if (player.state === 'playing' && player.audio) { player.audio.pause(); player.state = 'paused'; paintVoice(); }
            else if (player.state === 'paused' && player.audio) { player.state = 'playing'; paintVoice(); player.audio.play().catch(() => stopVoice()); }
        }
        function pickVoice(id) {
            if (!voice || !voice.voices.some((v) => v.id === id)) return;
            if ((voice.mine || voice.voices[0].id) === id && (player.state === 'playing' || player.state === 'loading')) return;
            voice.mine = id;
            fetch('/api/me/voice', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice: id }) }).catch(() => {});
            startVoice();
        }
        function toggleAuto() {
            auto = !auto;
            saveAuto(auto);
            paintVoice();
            if (auto && player.state === 'idle') startVoice();
        }
        // La franja de voz de la burbuja actual (solo si el servidor tiene voz y la burbuja tiene qué leer)
        function mountVoice() {
            if (!voice || !voiceHost || !segs.length) return;
            const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
            voiceHost.textContent = '';
            const box = make('div', 'sgn-tour-voice');
            box.setAttribute('role', 'group');
            box.setAttribute('aria-label', text('main.tourVoiceGroup'));
            const play = make('button', 'sgn-tour-vplay');
            play.type = 'button'; play.dataset.act = 'voice-toggle';
            const meter = make('span', 'sgn-tour-vmeter');
            meter.setAttribute('aria-hidden', 'true');
            const fill = make('i');
            meter.appendChild(fill);
            const row = make('div', 'sgn-tour-voice-row');
            row.append(play, meter);
            const label = make('div', 'sgn-tour-q', text('main.tourVoiceLabel'));
            const voices = make('div', 'sgn-tour-voices');
            const picks = voice.voices.map((v) => {
                const b = make('button', 'sgn-tour-vp');
                b.type = 'button'; b.dataset.act = 'voice-pick'; b.dataset.voice = v.id;
                b.append(make('b', '', v.name), make('small', '', text(`main.tourVoiceSub${cap(v.id)}`)));
                voices.appendChild(b);
                return b;
            });
            const sw = make('button', 'sgn-tour-vsw');
            sw.type = 'button'; sw.dataset.act = 'voice-auto'; sw.setAttribute('role', 'switch');
            sw.append(make('i'), make('span', '', text('main.tourVoiceAuto')));
            const msg = make('p', 'sgn-tour-vmsg');
            msg.setAttribute('role', 'status'); msg.hidden = true;
            box.append(row, label, voices, sw, msg);
            voiceHost.appendChild(box);
            voiceHost.hidden = false;
            voiceUi = { play, fill, picks, sw, msg };
            paintVoice();
            place();
        }
        function render() {
            const cur = screens[index];
            stopVoice();
            voiceUi = null;
            segs = [];
            let segChars = 0;
            const addSeg = (el, value, force) => { const t = clipText(value); if (!t || (!force && (segs.length >= VOICE_MAX_BLOCKS || segChars + t.length > VOICE_MAX_CHARS))) return; segs.push({ el, text: t }); segChars += t.length; };
            bubble.textContent = '';
            const titleId = 'sgn-tour-title';
            if (cur.kicker) bubble.appendChild(make('span', 'sgn-tour-step', cur.kicker));
            const title = make('h2', '', cur.title);
            title.id = titleId;
            root.setAttribute('aria-labelledby', titleId);
            bubble.appendChild(title);
            addSeg(title, cur.title);
            const what = make('div');
            if (cur.whatLabel) what.appendChild(make('div', 'sgn-tour-q', text('main.tourWhat')));
            if (cur.what) { const wp = make('p', '', cur.what); what.appendChild(wp); addSeg(wp, `${cur.whatLabel ? `${text('main.tourWhat')}. ` : ''}${cur.what}`); }
            if (cur.note) { const np = make('p', 'sgn-tour-note', cur.note); what.appendChild(np); addSeg(np, cur.note); }
            bubble.appendChild(what);
            if (cur.list && cur.list.length) {
                const list = make('div', 'sgn-tour-list');
                cur.list.forEach((it, k) => { const p = make('p'); p.append(make('b', '', it.name), document.createTextNode(it.what || '')); list.appendChild(p); if (k < VOICE_MAX_LIST) addSeg(p, `${it.name}. ${it.what || ''}`); });
                bubble.appendChild(list);
            }
            if (cur.example) {
                const ex = make('div', 'sgn-tour-ex');
                ex.append(make('div', 'sgn-tour-q', text('main.tourExample')), document.createTextNode(cur.example));
                bubble.appendChild(ex);
                addSeg(ex, `${text('main.tourExample')}. ${cur.example}`, true);
            }
            if (cur.chips && cur.chips.items.length) {
                const chips = make('div', 'sgn-tour-chips');
                chips.appendChild(make('span', 'sgn-tour-q', cur.chips.label));
                cur.chips.items.forEach((name) => chips.appendChild(make('span', '', name)));
                bubble.appendChild(chips);
            }
            voiceHost = make('div');
            voiceHost.hidden = true; // hasta que el servidor confirme que hay voz no ocupa lugar en la burbuja
            bubble.appendChild(voiceHost);
            const bar = make('div', 'sgn-tour-bar');
            bar.setAttribute('aria-hidden', 'true');
            if (screens.length <= 24) screens.forEach((_, k) => bar.appendChild(make('i', k === index ? 'on' : k < index ? 'past' : '')));
            else { const past = make('i', 'past'); past.style.flex = `0 0 ${Math.round((index / (screens.length - 1)) * 100)}%`; bar.append(past, make('i', '')); }
            bubble.appendChild(bar);
            const acts = make('div', 'sgn-tour-acts');
            const left = make('div');
            const right = make('div');
            const link = (label, act) => { const b = make('button', 'sgn-tour-link', label); b.type = 'button'; b.dataset.act = act; return b; };
            if (cur.back) left.appendChild(link(text('main.tourBack'), 'prev'));
            if (cur.group && groupEnd() > index + 1) left.appendChild(link(text('main.rpSkipGroup'), 'skipgroup'));
            if (cur.skip) right.appendChild(link(text('main.tourSkip'), 'skip'));
            (cur.links || []).forEach((l) => right.appendChild(link(l.label, l.act)));
            const go = make('button', 'sgn-tour-go', cur.primary.label);
            go.type = 'button'; go.dataset.act = cur.primary.act;
            right.appendChild(go);
            acts.append(left, right);
            bubble.appendChild(acts);
            // en una pantalla de verdad lo que se explica puede estar más abajo: se lleva a la vista antes de resaltarlo
            if (cur.scroll && cur.els) { const first = cur.els().find(shown); if (first) { try { first.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }); } catch { /* sin scroll */ } } }
            place();
            go.focus({ preventScroll: true });
            if (voice) { mountVoice(); if (auto) startVoice(); }
        }

        return new Promise((resolve) => {
            running = true;
            const onScroll = (event) => { if (!bubble.contains(event.target)) place(); };
            function close(done, act) {
                stopVoice();
                document.removeEventListener('keydown', onKey, true);
                window.removeEventListener('resize', place);
                window.removeEventListener('scroll', onScroll, true);
                root.remove();
                running = null;
                if (previousFocus && previousFocus.focus) { try { previousFocus.focus({ preventScroll: true }); } catch { /* sin foco */ } }
                resolve({ done, act: act || 'skip' });
            }
            function onKey(event) {
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true, 'skip'); return; }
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
                if (act === 'voice-toggle') { toggleVoice(); return; }
                if (act === 'voice-pick') { pickVoice(btn.dataset.voice); return; }
                if (act === 'voice-auto') { toggleAuto(); return; }
                if (act === 'next') { index = Math.min(screens.length - 1, index + 1); render(); }
                else if (act === 'prev') { index = Math.max(0, index - 1); render(); }
                else if (act === 'skipgroup') { index = Math.min(screens.length - 1, groupEnd()); render(); }
                else close(true, act); // skip | finish | el que traiga la burbuja: se da por visto
            });
            document.addEventListener('keydown', onKey, true);
            window.addEventListener('resize', place);
            window.addEventListener('scroll', onScroll, true);
            render();
            // ¿hay voz? se pregunta sin hacer esperar a la burbuja; cuando llega la respuesta, la franja se agrega a la burbuja que esté a la vista
            voiceStatus().then((info) => { if (!info || !info.available || !info.voices || !info.voices.length || !running) return; voice = { voices: info.voices, mine: info.mine || '' }; mountVoice(); if (auto) startVoice(); });
        });
    }

    // El recorrido de Inicio (primer ingreso): bienvenida + los pasos que esa persona ve + cierre.
    // chain = true: el cierre ofrece «Seguir con mis pantallas» (el recorrido por dentro de cada una); entonces se cumple con 'chain'.
    function start({ t, userName, companyName, first, startAt, chain }) {
        if (running) return Promise.resolve(false);
        const text = (key, params) => { let out = t(key); Object.entries(params || {}).forEach(([k, v]) => { out = out.split(`{${k}}`).join(String(v)); }); return out; };
        ensureCss();
        const steps = STEPS.filter((s) => boxOf(s.els(t)));
        if (steps.length < MIN_STEPS) return Promise.resolve(false); // todavía hay poco que explicar: se espera a que tenga más (no se marca como visto)
        const total = steps.length;
        const screens = [
            { kind: 'welcome', title: text('main.tourWelcomeTitle', { company: companyName || 'SGN', name: userName || '' }).replace(/,\s*$/, ''), what: text('main.tourWelcomeText', { n: total }), primary: { label: text('main.tourStart'), act: 'next' }, skip: true },
            ...steps.map((s, i) => ({ kind: 'step', id: s.id, kicker: text('main.tourStep', { i: i + 1, n: total }), title: text(`main.tour${s.key}Title`), what: text(`main.tour${s.key}What`), whatLabel: true, example: text(`main.tour${s.key}Ex`), els: () => s.els(t), pos: s.pos, back: true, skip: true, primary: { label: text('main.tourAccept'), act: 'next' } })),
            { kind: 'end', title: text('main.tourEndTitle', { name: userName || '' }).replace(/,\s*$/, ''), what: text(document.querySelector('#menu-mount a[href="MaterialApoyo-Recorrido.html"]') ? 'main.tourEndTextMat' : 'main.tourEndText'), primary: { label: text('main.tourFinish'), act: 'finish' }, links: chain ? [{ label: text('main.rpFromInicio'), act: 'chain' }] : [] },
        ];
        // «Verlo en pantalla» (Material de apoyo › Recorrido del sistema) abre el recorrido directo en el paso de esa tarjeta; si esa persona no ve ese paso, empieza por el principio
        const wanted = startAt ? steps.findIndex((s) => s.id === startAt) : -1;
        return run({ screens, text, index: wanted >= 0 ? wanted + 1 : 0 }).then((r) => {
            if (r.done && first) { fetch('/api/me/tour/done', { method: 'POST', credentials: 'include' }).catch(() => {}); }
            return r.act === 'chain' ? 'chain' : r.done;
        });
    }
    // la lista de pasos (para la página de Material de apoyo › Recorrido del sistema: mismos textos, mismo orden)
    const list = () => STEPS.map(({ id, key, icon }) => ({ id, key, icon }));
    window.Recorrido = { start, run, list, shown, boxOf };
})();
