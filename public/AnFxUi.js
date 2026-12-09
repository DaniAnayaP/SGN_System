// La parte que se ve de «dónde estoy en la fórmula» + los avisos de rangos + el selector de funciones y columnas (Daniel, 2026-12-09, «Sí a las recomendaciones, hazlo todo junto»).
// El cálculo vive en AnFormula.js (sin DOM, probado en Node); aquí solo se dibuja:
//   · attach(): la capa de color sobre el cuadro de la fórmula (paréntesis de colores por nivel, la pareja del paréntesis donde está el cursor, el lugar exacto del error), el cuadrito «Estás en: SI › SI › Y» con el dato donde está el cursor y los avisos.
//   · notesHtml(): los avisos (Error en rojo, Alerta en ámbar, Nota en azul) con el mapa de rangos; también los usan las Reglas «si… entonces…».
//   · openPicker(): el menú de funciones y de columnas (con buscador, grupos, descripción y firma de la función), en lugar de la lista del navegador.
(function (root) {
    'use strict';
    const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

    // ---- los mensajes de lo que no se entendió (con el número del SI cuando hay varios: «El segundo SI recibió 2 datos…») ----
    const ordText = (k, t) => (k >= 1 && k <= 10 ? t(`main.anFxOrd_${k}`) : `${k}.º`);
    function errorText(r, t) {
        const code = r.err[0]; const p = r.params || {};
        const base = { x: p.x || '', n: p.n || '', c: p.c === undefined ? '' : p.c, s: p.s || '' };
        if (p.name && ['SI3', 'ARGS', 'ARGSMIN', 'ARGSMAX'].includes(code)) {
            const who = p.name === 'SI' ? (p.total > 1 ? t('main.anFxWho_siN', { ord: ordText(p.ord, t) }) : t('main.anFxWho_si')) : t('main.anFxWho_fn', { name: p.name });
            const count = Number(p.c);
            const cText = Number.isFinite(count) ? t(count === 1 ? 'main.anFxDatum_1' : 'main.anFxDatum_n', { c: count }) : '';
            const got = p.args && p.args.length ? ` ${t('main.anFxGot', { list: p.args.map((a) => `«${clip(a, 26)}»`).join('; ') })}` : '';
            return t(`main.anFxErr_${code}`, { ...base, who, cText, got });
        }
        const key = code === 'OPEN' && !p.x ? 'OPEN0' : (code === 'COL' && p.c && p.c === p.n ? 'COL1' : code); // una sola columna que usar: se dice así, no «de la E a la E»
        return t(`main.anFxErr_${key}`, base);
    }

    // ---- los avisos y el mapa de rangos ----
    const LVL = { err: ['r', 'anFxLvl_r'], warn: ['a', 'anFxLvl_a'], info: ['i', 'anFxLvl_i'] };
    const pill = (lvl, t) => `<span class="an-fxl an-fxl-${LVL[lvl][0]}">${esc(t(`main.${LVL[lvl][1]}`))}</span>`;
    function mapHtml(segs, t, kind) {
        const F = root.AnFormula;
        const label = (sg) => {
            if (sg.kind === 'ov') return t('main.anFxMapOv');
            if (sg.kind === 'hole') return t('main.anFxMapHole');
            if (sg.kind === 'else') return sg.label || t(kind === 'r' ? 'main.anFxMapElseR' : 'main.anFxMapElseC');
            return sg.label || `${t(`main.anFxNoun_${kind}`)} ${sg.win + 1}`;
        };
        const bars = segs.map((sg) => `<div class="an-fxm-seg an-fxm-${sg.kind}${sg.kind === 'cond' ? ` an-fxm-c${sg.win % 3}` : ''}" title="${esc(label(sg))} · ${esc(F.fmtSet(sg.iv, t))}">${esc(label(sg))}</div>`).join('');
        const rngs = segs.map((sg) => `<span>${esc(F.fmtSet(sg.iv, t))}</span>`).join('');
        const kinds = new Set(segs.map((s) => s.kind));
        const leg = [['ov', 'anFxMapOv'], ['hole', 'anFxMapHole']].filter(([k]) => kinds.has(k)).map(([k, key]) => `<span><i class="an-fxm-${k}"></i>${esc(t(`main.${key}`))}</span>`).join('');
        return `<div class="an-fxm" role="img" aria-label="${esc(t('main.anFxMapTitle'))}"><p class="an-fxm-t">${esc(t('main.anFxMapTitle'))}</p><div class="an-fxm-bar">${bars}</div><div class="an-fxm-rng">${rngs}</div>${leg ? `<div class="an-fxm-leg">${leg}</div>` : ''}</div>`;
    }
    // notes: los avisos de analyzeItems / analyzeTree; maps: sus mapas; kind: 'c' (condiciones de la fórmula) o 'r' (Reglas)
    function notesHtml(notes, maps, t, kind) {
        const F = root.AnFormula;
        const list = (notes || []).map((n) => `<div class="an-fxn an-fxn-${LVL[n.lvl][0]}" role="note">${pill(n.lvl, t)}<span>${esc(F.noteText(n, t, kind))}</span></div>`).join('');
        const maps2 = (maps || []).map((m) => mapHtml(m, t, kind)).join('');
        return list + maps2;
    }
    function errorHtml(r, t) {
        let html = `<div class="an-fxn an-fxn-r" role="alert">${pill('err', t)}<span>${esc(errorText(r, t))}</span></div>`;
        if (r.fix) {
            const hint = r.fix.next ? `<p class="an-fx-fixhint">${esc(t('main.anFxFixHint', { next: clip(r.fix.next, 40) }))}</p>` : '';
            html += `<div class="an-fx-fix">${hint}<button type="button" class="btn btn-secondary an-fx-fixbtn" data-an-fxfix>${esc(t(r.fix.count > 1 ? 'main.anFxFixMoveN' : 'main.anFxFixMove', { count: r.fix.count }))}</button></div>`;
        }
        return html;
    }

    // ---- la capa de color sobre el cuadro de la fórmula ----
    const sigHtml = (chain, t, F) => {
        const last = chain[chain.length - 1];
        const sig = F.sigParts(last.name, last.argIndex);
        const crumb = chain.map((c, i) => `<b${i === chain.length - 1 ? ' class="an-fxw-here"' : ''}>${esc(c.name)}</b>`).join(' › ');
        let sigLine = '';
        if (sig) sigLine = `<code class="an-fxw-sig">${esc(sig.name)}(${sig.parts.map((p) => (p.bold ? `<b>${esc(p.text)}</b>` : esc(p.text))).join('; ')})</code>`;
        return `<span class="an-fxw-l">${esc(t('main.anFxWhere'))}</span> ${crumb}${sigLine}`;
    };
    function attach(opts) {
        const F = root.AnFormula;
        const { box, where, notes, t } = opts;
        const wrap = box.parentElement;
        const hl = wrap.querySelector('.an-fx-hl');
        const inner = hl.firstElementChild;
        let text = ''; let sc = F.scan(''); let last = null; let ro = null;
        const pairAt = () => { // la pareja del paréntesis que toca el cursor (antes o después)
            if (document.activeElement !== box || box.selectionStart !== box.selectionEnd) return null;
            const caret = box.selectionStart;
            for (let k = 0; k < sc.toks.length; k += 1) {
                const tk = sc.toks[k];
                if (tk.k !== 'op' || (tk.v !== '(' && tk.v !== ')')) continue;
                if (caret !== tk.e && caret !== tk.s) continue;
                const fr = tk.v === '(' ? sc.frames.find((f) => f.open === k) : sc.frames.find((f) => f.close === k);
                if (fr && fr.close >= 0) return [fr.open, fr.close];
            }
            return null;
        };
        const syncBox = () => {
            const cs = getComputedStyle(box);
            ['fontFamily', 'fontSize', 'lineHeight', 'letterSpacing', 'fontWeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'tabSize'].forEach((k) => { hl.style[k] = cs[k]; });
            hl.style.width = `${box.clientWidth + 2}px`; hl.style.height = `${box.offsetHeight}px`;
            inner.style.transform = `translateY(${-box.scrollTop}px)`;
        };
        const paint = () => {
            const len = text.length;
            const cls = new Array(len).fill('');
            const add = (s, e, c) => { for (let i = Math.max(0, s); i < Math.min(len, e); i += 1) cls[i] = cls[i] ? `${cls[i]} ${c}` : c; };
            const stack = [];
            sc.toks.forEach((tk) => {
                if (tk.k !== 'op') return;
                if (tk.v === '(') { add(tk.s, tk.e, `an-p${stack.length % 4}`); stack.push(1); } else if (tk.v === ')') { if (stack.length) { stack.pop(); add(tk.s, tk.e, `an-p${stack.length % 4}`); } else add(tk.s, tk.e, 'an-px'); }
            });
            const pair = pairAt();
            if (pair) pair.forEach((k) => add(sc.toks[k].s, sc.toks[k].e, 'an-pair'));
            if (last && last.err) {
                if (last.at) { let { s, e } = last.at; if (e <= s) { s = Math.max(0, len - 1); e = len; } add(s, e, 'an-ul-bad'); }
                if (last.fix) last.fix.marks.forEach((m) => add(m.s, m.e, 'an-mk'));
            } else if (last && last.notes) last.notes.forEach((n) => (n.spans || []).forEach((sp) => add(sp.s, sp.e, n.lvl === 'warn' ? 'an-ul-warn' : 'an-ul-info')));
            let html = ''; let i = 0;
            while (i < len) { let j = i + 1; while (j < len && cls[j] === cls[i]) j += 1; const chunk = esc(text.slice(i, j)); html += cls[i] ? `<span class="${cls[i]}">${chunk}</span>` : chunk; i = j; }
            inner.innerHTML = `${html}​`;
            wrap.classList.add('is-on');
            syncBox();
        };
        const paintWhere = () => {
            if (!where) return;
            const caret = box.selectionStart == null ? text.length : box.selectionStart;
            const chain = document.activeElement === box ? F.contextAt(sc, caret) : [];
            where.innerHTML = chain.length ? sigHtml(chain, t, F) : `<span class="an-fxw-hint">${esc(t('main.anFxWhereHint'))}</span>`;
        };
        // r: lo que devolvió parseFormula (con err o con notes/maps)
        const update = (r, value) => {
            text = String(value === undefined ? box.value : value); sc = F.scan(text); last = r;
            paint(); paintWhere();
            if (notes) notes.innerHTML = r.err ? errorHtml(r, t) : notesHtml(r.notes, r.maps, t, 'c');
            box.classList.toggle('an-fx-bad', !!r.err);
            if (r.err) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
        };
        const caretMoved = () => { if (!box.isConnected) return; paint(); paintWhere(); };
        const onSel = () => { if (!box.isConnected) { document.removeEventListener('selectionchange', onSel); if (ro) ro.disconnect(); return; } if (document.activeElement === box) caretMoved(); };
        ['keyup', 'click', 'focus', 'touchend'].forEach((ev) => box.addEventListener(ev, caretMoved));
        box.addEventListener('blur', () => { paint(); paintWhere(); });
        box.addEventListener('scroll', () => { inner.style.transform = `translateY(${-box.scrollTop}px)`; });
        document.addEventListener('selectionchange', onSel);
        if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => syncBox()); ro.observe(box); }
        return { update, caretMoved, sync: syncBox, clear: () => { if (notes) notes.innerHTML = ''; paintWhere(); box.classList.remove('an-fx-bad'); box.removeAttribute('aria-invalid'); } };
    }

    // ---- el menú de funciones y de columnas ----
    let openPk = null;
    function closePicker() { if (openPk) { const pk = openPk; openPk = null; pk.close(); } }
    // cfg: anchor (el botón), title (nombre accesible), groups: [{ label, items: [{ value, name, desc, tag, foot }] }], searchPh, emptyText, onPick(value), onClose()
    function openPicker(cfg) {
        if (openPk && openPk.anchor === cfg.anchor) { closePicker(); return; } // el mismo botón otra vez lo cierra
        closePicker();
        const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        const sheet = window.innerWidth <= 640;
        const flat = [];
        const rows = cfg.groups.map((g) => ({ label: g.label, items: g.items.map((it) => { const o = { ...it, key: norm(`${it.name} ${it.desc || ''} ${it.tag || ''}`) }; flat.push(o); return o; }) }));
        const back = sheet ? document.createElement('div') : null;
        if (back) { back.className = 'an-pk-back'; document.body.appendChild(back); }
        const pk = document.createElement('div');
        pk.className = `an-pk${sheet ? ' an-pk-sheet' : ''}`;
        pk.setAttribute('role', 'dialog'); pk.setAttribute('aria-label', cfg.title || '');
        pk.innerHTML = `<div class="an-pk-search"><input type="search" class="an-pk-in" autocomplete="off" spellcheck="false" placeholder="${esc(cfg.searchPh || '')}" aria-label="${esc(cfg.searchPh || cfg.title || '')}"></div><div class="an-pk-list" role="listbox"></div><div class="an-pk-foot" aria-live="polite"></div>`;
        document.body.appendChild(pk);
        const input = pk.querySelector('.an-pk-in'); const list = pk.querySelector('.an-pk-list'); const foot = pk.querySelector('.an-pk-foot');
        let shown = []; let active = 0;
        const setActive = (i, scroll) => {
            active = Math.max(0, Math.min(shown.length - 1, i));
            list.querySelectorAll('.an-pk-row').forEach((r) => { const on = Number(r.dataset.i) === active; r.classList.toggle('is-on', on); r.setAttribute('aria-selected', on ? 'true' : 'false'); if (on && scroll) r.scrollIntoView({ block: 'nearest' }); });
            const it = shown[active]; foot.textContent = it ? (it.foot || '') : ''; foot.hidden = !(it && it.foot);
            if (it) input.setAttribute('aria-activedescendant', `an-pk-o${active}`);
        };
        const draw = () => {
            const q = norm(input.value).trim(); shown = []; let html = '';
            rows.forEach((g) => {
                const hit = g.items.filter((it) => !q || q.split(/\s+/).every((w) => it.key.includes(w)));
                if (!hit.length) return;
                html += `<div class="an-pk-g">${esc(g.label)}</div>`;
                hit.forEach((it) => { const i = shown.length; shown.push(it); html += `<div class="an-pk-row" role="option" id="an-pk-o${i}" data-i="${i}"><span class="an-pk-n">${esc(it.name)}</span><span class="an-pk-d">${esc(it.desc || '')}</span>${it.tag ? `<span class="an-pk-t">${esc(it.tag)}</span>` : ''}</div>`; });
            });
            list.innerHTML = html || `<div class="an-pk-empty">${esc(cfg.emptyText || '')}</div>`;
            setActive(0, false);
        };
        const place = () => {
            if (sheet) return;
            const r = cfg.anchor.getBoundingClientRect(); const vw = window.innerWidth; const vh = window.innerHeight;
            const w = Math.min(Math.max(r.width, 360), vw - 16); const left = Math.max(8, Math.min(r.left, vw - w - 8));
            const below = vh - r.bottom - 8; const above = r.top - 8;
            const up = below < 240 && above > below;
            pk.style.width = `${w}px`; pk.style.left = `${left}px`;
            pk.style.maxHeight = `${Math.min(330, Math.max(160, up ? above : below))}px`;
            if (up) { pk.style.bottom = `${vh - r.top + 4}px`; pk.style.top = 'auto'; } else { pk.style.top = `${r.bottom + 4}px`; pk.style.bottom = 'auto'; }
        };
        const pick = (i) => { const it = shown[i]; closePicker(); if (it) cfg.onPick(it.value); };
        const onKey = (event) => {
            const k = event.key;
            if (k === 'Escape') { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation(); closePicker(); return; } // que no cierre también la ventana de atrás
            if (k === 'ArrowDown') { event.preventDefault(); setActive(active + 1, true); } else if (k === 'ArrowUp') { event.preventDefault(); setActive(active - 1, true); } else if (k === 'Home' && event.target === input && !input.value) { event.preventDefault(); setActive(0, true); } else if (k === 'End' && event.target === input && !input.value) { event.preventDefault(); setActive(shown.length - 1, true); } else if (k === 'Enter') { event.preventDefault(); event.stopPropagation(); if (shown.length) pick(active); } else if (k === 'Tab') closePicker();
        };
        const onDown = (event) => { if (pk.contains(event.target) || cfg.anchor.contains(event.target)) return; closePicker(); };
        const onResize = () => { if (sheet !== (window.innerWidth <= 640)) closePicker(); else place(); };
        list.addEventListener('pointermove', (event) => { const r = event.target.closest('.an-pk-row'); if (r && Number(r.dataset.i) !== active) setActive(Number(r.dataset.i), false); });
        list.addEventListener('click', (event) => { const r = event.target.closest('.an-pk-row'); if (r) pick(Number(r.dataset.i)); });
        input.addEventListener('input', draw);
        if (back) back.addEventListener('pointerdown', (event) => { event.preventDefault(); closePicker(); });
        document.addEventListener('keydown', onKey, true); document.addEventListener('pointerdown', onDown, true); window.addEventListener('resize', onResize);
        openPk = {
            anchor: cfg.anchor,
            close: () => {
                document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onDown, true); window.removeEventListener('resize', onResize);
                pk.remove(); if (back) back.remove(); cfg.anchor.setAttribute('aria-expanded', 'false');
                if (typeof cfg.onClose === 'function') cfg.onClose();
            }
        };
        cfg.anchor.setAttribute('aria-expanded', 'true');
        draw(); place();
        if (!coarse) input.focus();
    }

    root.AnFxUi = { attach, notesHtml, errorHtml, errorText, openPicker, closePicker };
}(typeof self !== 'undefined' ? self : this));
