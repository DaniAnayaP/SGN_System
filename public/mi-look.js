'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · COLOR A GUSTO y TAMAÑO DEL TEXTO de «Personalizar mi app» (Daniel, 2026-12-13).
//  · Color: además de los 6 de siempre, un círculo de arcoíris abre la misma paleta que las tablas del sistema (Colores del tema, estándar, recientes, «Más colores…» y «Restablecer»).
//    Se guarda el color exacto (#RRGGBB) en la cuenta; la letra de la barra se pone sola blanca o negra para que siempre se lea.
//  · Tamaño del texto: botones «A−» y «A+» (de 80 % a 140 %, pasos de 10; Normal = 100 %) y «Volver a normal».
// mi-look.js no hace nada por su cuenta: mi-app.js lo arma (window.MiLook(H)) y, si el archivo no cargó, la app sigue con los 6 colores y el selector Normal/Grande de antes.
// ---------------------------------------------------------------------------
(function () {
    const SIZES = [80, 90, 100, 110, 120, 130, 140];
    const RECENT_MAX = 8;
    // 8 familias × 6 tonos (de claro a oscuro): los mismos «Colores del tema» de las tablas
    const FAMILIES = [
        ['#EEEDFE', '#CECBF6', '#AFA9EC', '#7F77DD', '#534AB7', '#3C3489'],
        ['#E1F5EE', '#9FE1CB', '#5DCAA5', '#1D9E75', '#0F6E56', '#085041'],
        ['#FAECE7', '#F5C4B3', '#F0997B', '#D85A30', '#993C1D', '#712B13'],
        ['#FBEAF0', '#F4C0D1', '#ED93B1', '#D4537E', '#993556', '#72243E'],
        ['#E6F1FB', '#B5D4F4', '#85B7EB', '#378ADD', '#185FA5', '#0C447C'],
        ['#EAF3DE', '#C0DD97', '#97C459', '#639922', '#3B6D11', '#27500A'],
        ['#FAEEDA', '#FAC775', '#EF9F27', '#BA7517', '#854F0B', '#633806'],
        ['#F1EFE8', '#D3D1C7', '#B4B2A9', '#888780', '#5F5E5A', '#444441'],
    ];
    const GRAYS = ['#FFFFFF', '#D9D9D9', '#B3B3B3', '#8C8C8C', '#666666', '#404040', '#000000'];

    const TEXTS = {
        es: {
            sizeSmall: 'Chico', sizeMinus: 'Texto más chico', sizePlus: 'Texto más grande', sizeReset: 'Volver a normal', sizeSample: 'Así se lee tu texto: pagar la luz el 5 de enero, $480.00.',
            lookMore: 'Más colores', lookYours: 'Tu color {hex}', lookInkWhite: 'Letra de la barra: blanca (se escoge sola).', lookInkBlack: 'Letra de la barra: negra (se escoge sola).',
            lookTitle: 'Color de tu app', lookTheme: 'Colores del tema', lookStd: 'Colores estándar', lookRecent: 'Recientes', lookMoreBtn: 'Más colores…', lookReset: 'Restablecer', lookDone: 'Listo',
            lookDlgTitle: 'Más colores', lookTabStd: 'Estándar', lookTabCus: 'Personalizado', lookHue: 'Tono', lookNew: 'Nuevo', lookCur: 'Actual', lookOk: 'Aceptar', lookCancel: 'Cancelar',
            lookDrop: 'Cuentagotas: tomar un color de la pantalla',
        },
        en: {
            sizeSmall: 'Small', sizeMinus: 'Smaller text', sizePlus: 'Larger text', sizeReset: 'Back to normal', sizeSample: 'This is how your text reads: pay the electric bill on January 5, $480.00.',
            lookMore: 'More colors', lookYours: 'Your color {hex}', lookInkWhite: 'Bar text: white (chosen automatically).', lookInkBlack: 'Bar text: black (chosen automatically).',
            lookTitle: 'Your app color', lookTheme: 'Theme colors', lookStd: 'Standard colors', lookRecent: 'Recent', lookMoreBtn: 'More colors…', lookReset: 'Reset', lookDone: 'Done',
            lookDlgTitle: 'More colors', lookTabStd: 'Standard', lookTabCus: 'Custom', lookHue: 'Hue', lookNew: 'New', lookCur: 'Current', lookOk: 'OK', lookCancel: 'Cancel',
            lookDrop: 'Eyedropper: pick a color from the screen',
        },
    };

    // ---- cuentagotas (Daniel, 2026-12-13): el navegador deja tomar un color de CUALQUIER parte de la pantalla con EyeDropper; solo existe en Chrome y Edge de computadora ----
    // (no en iPhone/Safari ni en Chrome de celular): donde no existe, el botón simplemente no sale (nunca un botón que no hace nada)
    const canDrop = () => typeof window.EyeDropper === 'function';
    const DROPPER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>';

    // ---- color ----
    const norm =(hex) => { let c = String(hex || '').trim().replace('#', ''); if (/^[0-9a-f]{3}$/i.test(c)) c = c.split('').map((x) => x + x).join(''); return /^[0-9a-f]{6}$/i.test(c) ? `#${c.toUpperCase()}` : null; };
    const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
    const rgb = (hex) => ({ r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) });
    const toHex = (r, g, b) => `#${[r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    function hsvToHex(h, s, v) {
        const c = v * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = v - c; let r = 0; let g = 0; let b = 0;
        if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
        return toHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
    }
    function hexToHsv(hex) {
        const c = rgb(hex); const r = c.r / 255; const g = c.g / 255; const b = c.b / 255; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const d = mx - mn; let h = 0;
        if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
        return { h, s: mx === 0 ? 0 : d / mx, v: mx };
    }
    // el panal del «Estándar»: un centro blanco y tres anillos de matices (claro → oscuro hacia afuera)
    const HONEY = (() => {
        const cells = []; const R = 3;
        for (let q = -R; q <= R; q++) {
            for (let r = -R; r <= R; r++) {
                const s = -q - r; if (Math.abs(s) > R) continue;
                const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
                const x = q + r / 2; const y = r * 0.866;
                const hue = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
                let hex = '#FFFFFF';
                if (dist > 0) {
                    const l = [0, 82, 62, 42][dist] / 100; const sat = 0.9; const c = (1 - Math.abs(2 * l - 1)) * sat; const xx = c * (1 - Math.abs(((hue / 60) % 2) - 1)); const m = l - c / 2;
                    let rr = 0; let gg = 0; let bb = 0;
                    if (hue < 60) { rr = c; gg = xx; } else if (hue < 120) { rr = xx; gg = c; } else if (hue < 180) { gg = c; bb = xx; } else if (hue < 240) { gg = xx; bb = c; } else if (hue < 300) { rr = xx; bb = c; } else { rr = c; bb = xx; }
                    hex = toHex((rr + m) * 255, (gg + m) * 255, (bb + m) * 255);
                }
                cells.push({ q, r, x, hex });
            }
        }
        return cells;
    })();

    window.MiLook = function MiLook(H) {
        const { S, T, esc, person, saveProfile, render, root, store, ACCENTS, hexOf, inkOn, addTexts } = H;
        addTexts('es', TEXTS.es); addTexts('en', TEXTS.en);

        let st = null;                                   // «Más colores…» abierto: { tab, draft, hsv }
        let sizeTimer = null;
        let dragging = false;

        const curHex = () => { const p = person(); return hexOf(p ? p.accent : 'teal'); };
        const presetOf = (hex) => Object.keys(ACCENTS).find((id) => same(ACCENTS[id], hex)) || null;
        const recents = () => { try { const list = JSON.parse(store.get('recentColors', '[]')); return Array.isArray(list) ? list.map(norm).filter(Boolean).slice(0, RECENT_MAX) : []; } catch { return []; } };
        const remember = (hex) => { store.set('recentColors', JSON.stringify([hex].concat(recents().filter((c) => !same(c, hex))).slice(0, RECENT_MAX))); };
        function choose(hex) { // guarda el color: si es uno de los 6 de siempre se guarda su nombre, si no el color exacto
            const id = presetOf(hex);
            return saveProfile({ accent: id || hex });
        }

        // ---- lo que se ve en «Personalizar mi app» ----
        function accentRow(current) {
            const ids = Object.keys(ACCENTS); const custom = !ids.includes(current);
            const circles = ids.map((id) => `<button type="button" class="mi-color" data-act="pick-accent" data-value="${id}" style="background:${ACCENTS[id]}" aria-pressed="${current === id}" aria-label="${esc(T(`accent_${id}`))}"></button>`).join('');
            const yours = custom ? `<button type="button" class="mi-color" data-act="look-open" style="background:${esc(hexOf(current))}" aria-pressed="true" aria-label="${esc(T('lookYours', { hex: hexOf(current) }))}"></button>` : '';
            const more = `<button type="button" class="mi-color mi-color-more" data-act="look-open" aria-label="${esc(T('lookMore'))}"><span aria-hidden="true">+</span></button>`;
            const drop = canDrop() ? `<button type="button" class="mi-color mi-color-drop" data-act="look-drop" aria-label="${esc(T('lookDrop'))}" title="${esc(T('lookDrop'))}">${DROPPER}</button>` : '';
            return `<div class="mi-colors" role="group">${circles}${yours}${more}${drop}</div><span class="mi-muted">${esc(T(inkOn(hexOf(current)) === '#FFFFFF' ? 'lookInkWhite' : 'lookInkBlack'))}</span>`;
        }
        function sizeField(p) {
            const pct = SIZES.includes(p.size) ? p.size : 100; const i = SIZES.indexOf(pct);
            const name = pct === 100 ? T('sizeNormal') : (pct < 100 ? T('sizeSmall') : T('sizeLarge'));
            const steps = SIZES.map((s) => `<i class="${s === pct ? 'cur' : (s < pct ? 'on' : '')}"></i>`).join('');
            return `<div class="mi-field"><span class="mi-label">${esc(T('textSize'))}</span>
                <div class="mi-size-row"><button type="button" class="mi-size-btn" data-act="look-size" data-delta="-1" aria-label="${esc(T('sizeMinus'))}" ${i <= 0 ? 'disabled' : ''}>A−</button>
                <div class="mi-size-mid" aria-live="polite"><strong>${pct} %</strong><span>${esc(name)}</span></div>
                <button type="button" class="mi-size-btn" data-act="look-size" data-delta="1" aria-label="${esc(T('sizePlus'))}" ${i >= SIZES.length - 1 ? 'disabled' : ''}>A+</button></div>
                <div class="mi-size-steps" aria-hidden="true">${steps}</div>
                <p class="mi-size-sample">${esc(T('sizeSample'))}</p>
                <button type="button" class="mi-linkbtn" data-act="look-size-reset" ${pct === 100 ? 'disabled' : ''}>${esc(T('sizeReset'))}</button></div>`;
        }

        // ---- las hojas de abajo ----
        const swatch = (hex, cur) => `<button type="button" class="mi-sw" data-act="look-pick" data-hex="${hex}" style="background:${hex};color:${inkOn(hex)}" aria-label="${hex}" aria-pressed="${same(hex, cur)}">${same(hex, cur) ? '✓' : ''}</button>`;
        function sheet() {
            const cur = curHex(); let theme = '';
            for (let row = 0; row < 6; row++) FAMILIES.forEach((f) => { theme += swatch(f[row], cur); });
            const std = FAMILIES.map((f) => swatch(f[3], cur)).join('');
            const rec = recents();
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-look" role="dialog" aria-modal="true" aria-label="${esc(T('lookTitle'))}"><h2>${esc(T('lookTitle'))}</h2>
                <span class="mi-look-sec">${esc(T('lookTheme'))}</span><div class="mi-sw-grid">${theme}</div>
                <span class="mi-look-sec">${esc(T('lookStd'))}</span><div class="mi-sw-grid">${std}</div>
                ${rec.length ? `<span class="mi-look-sec">${esc(T('lookRecent'))}</span><div class="mi-sw-grid">${rec.map((c) => swatch(c, cur)).join('')}</div>` : ''}
                <div class="row"><button type="button" class="mi-btn ghost" data-act="look-more">${esc(T('lookMoreBtn'))}</button><button type="button" class="mi-btn ghost" data-act="look-reset" ${same(cur, ACCENTS.teal) ? 'disabled' : ''}>↺ ${esc(T('lookReset'))}</button></div>
                <button type="button" class="mi-btn block" data-act="look-close">${esc(T('lookDone'))}</button></div></div>`;
        }
        const W = 34; const HH = 38; const ROW = HH * 0.75;
        const hexBtn = (hex, left, top) => `<button type="button" class="mi-hex${same(hex, st.draft) ? ' sel' : ''}" data-act="look-hex" data-hex="${hex}" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;background:${hex};--tick:${inkOn(hex)}" aria-label="${hex}" aria-pressed="${same(hex, st.draft)}"></button>`;
        function dialog() {
            let body;
            if (st.tab === 'std') {
                const cells = HONEY.map((c) => hexBtn(c.hex, (c.x + 3) * W, (c.r + 3) * ROW)).join('');
                const grays = GRAYS.map((g, i) => hexBtn(g, i * W, 7 * ROW + 8)).join('');
                body = `<div class="mi-honey" style="width:${7 * W}px;height:${(7 * ROW + 8 + HH).toFixed(0)}px">${cells}${grays}</div>`;
            } else {
                const c = rgb(st.draft);
                body = `<div class="mi-sv" id="mi-look-sv" style="--hue:${hsvToHex(st.hsv.h, 1, 1)}"><span class="mi-sv-thumb" id="mi-look-thumb"></span></div>
                    <div class="mi-hue-row"><input class="mi-hue" id="mi-look-hue" type="range" min="0" max="359" value="${Math.round(st.hsv.h)}" aria-label="${esc(T('lookHue'))}">${canDrop() ? `<button type="button" class="mi-icon-btn mi-drop-btn" data-act="look-drop" aria-label="${esc(T('lookDrop'))}" title="${esc(T('lookDrop'))}">${DROPPER}</button>` : ''}</div>
                    <div class="mi-look-fields"><label>Hex<input id="mi-look-hexf" value="${st.draft}" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
                    <label>R<input id="mi-look-r" type="number" inputmode="numeric" min="0" max="255" value="${c.r}"></label><label>G<input id="mi-look-g" type="number" inputmode="numeric" min="0" max="255" value="${c.g}"></label><label>B<input id="mi-look-b" type="number" inputmode="numeric" min="0" max="255" value="${c.b}"></label></div>`;
            }
            const cur = curHex();
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-look" role="dialog" aria-modal="true" aria-label="${esc(T('lookDlgTitle'))}"><h2>${esc(T('lookDlgTitle'))}</h2>
                <div class="mi-seg" role="group"><button type="button" data-act="look-tab" data-tab="std" aria-pressed="${st.tab === 'std'}">${esc(T('lookTabStd'))}</button><button type="button" data-act="look-tab" data-tab="cus" aria-pressed="${st.tab === 'cus'}">${esc(T('lookTabCus'))}</button></div>
                ${body}
                <div class="mi-newcur"><div id="mi-look-new" style="background:${st.draft};color:${inkOn(st.draft)}">${esc(T('lookNew'))}</div><div style="background:${cur};color:${inkOn(cur)}">${esc(T('lookCur'))}</div></div>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="look-dcancel">${esc(T('lookCancel'))}</button><button type="button" class="mi-btn" data-act="look-dok">${esc(T('lookOk'))}</button></div></div></div>`;
        }
        function modal(m) { return m.type === 'look-more' && st ? dialog() : sheet(); }

        // ---- «Personalizado»: se mueve sin volver a dibujar todo (así el dedo no pierde la mancha) ----
        function syncCustom() {
            if (!st) return;
            const sv = document.getElementById('mi-look-sv'); const th = document.getElementById('mi-look-thumb');
            const nc = document.getElementById('mi-look-new'); if (nc) { nc.style.background = st.draft; nc.style.color = inkOn(st.draft); }
            if (!sv || !th) return;
            sv.style.setProperty('--hue', hsvToHex(st.hsv.h, 1, 1));
            th.style.left = `${st.hsv.s * 100}%`; th.style.top = `${(1 - st.hsv.v) * 100}%`;
            const c = rgb(st.draft);
            const set = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
            set('mi-look-hexf', st.draft); set('mi-look-r', c.r); set('mi-look-g', c.g); set('mi-look-b', c.b); set('mi-look-hue', Math.round(st.hsv.h));
        }
        const draftFromHsv = () => { st.draft = hsvToHex(st.hsv.h, st.hsv.s, st.hsv.v); syncCustom(); };
        const draftFromHex = (hex) => { st.draft = hex; const keep = st.hsv.h; st.hsv = hexToHsv(hex); if (st.hsv.s === 0 || st.hsv.v === 0) st.hsv.h = keep; syncCustom(); };
        function svMove(event) {
            const sv = document.getElementById('mi-look-sv'); if (!sv || !st) return;
            const r = sv.getBoundingClientRect();
            st.hsv.s = Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)); st.hsv.v = Math.max(0, Math.min(1, 1 - (event.clientY - r.top) / r.height)); draftFromHsv();
        }
        root.addEventListener('pointerdown', (event) => {
            const sv = st && event.target.closest ? event.target.closest('#mi-look-sv') : null; if (!sv) return;
            dragging = true; try { sv.setPointerCapture(event.pointerId); } catch { /* sin captura: sigue sirviendo mientras el dedo esté dentro */ } svMove(event);
        });
        root.addEventListener('pointermove', (event) => { if (dragging) svMove(event); });
        const endDrag = () => { dragging = false; };
        root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
        root.addEventListener('input', (event) => {
            if (!st) return; const t = event.target; const id = t.id || '';
            if (id === 'mi-look-hue') { st.hsv.h = Number(t.value); draftFromHsv(); }
            else if (id === 'mi-look-hexf') { const h = norm(t.value); if (h) draftFromHex(h); }
            else if (id === 'mi-look-r' || id === 'mi-look-g' || id === 'mi-look-b') {
                const n = (k) => Number(document.getElementById(`mi-look-${k}`).value);
                const r = n('r'); const g = n('g'); const b = n('b');
                if ([r, g, b].every((x) => Number.isInteger(x) && x >= 0 && x <= 255)) draftFromHex(toHex(r, g, b));
            }
        });

        // ---- tamaño: se ve al instante y se guarda cuando dejas de tocar (así tocar rápido no «brinca») ----
        function setSize(pct) {
            const p = person(); if (!p || !SIZES.includes(pct)) return;
            p.size = pct; render();
            clearTimeout(sizeTimer);
            sizeTimer = setTimeout(() => { const cur = person(); if (cur) saveProfile({ size: cur.size }); }, 450);
        }

        async function click(act, el) {
            const p = person();
            switch (act) {
                case 'look-open': S.modal = { type: 'look-sheet' }; render(); break;
                case 'look-close': S.modal = null; st = null; render(); break;
                case 'look-pick': { const hex = norm(el.dataset.hex); if (hex) { remember(hex); await choose(hex); } break; }
                case 'look-reset': await saveProfile({ accent: 'teal' }); break;
                case 'look-more': { const cur = curHex(); st = { tab: 'std', draft: cur, hsv: hexToHsv(cur) }; S.modal = { type: 'look-more' }; render(); break; }
                case 'look-dcancel': st = null; S.modal = { type: 'look-sheet' }; render(); break;
                case 'look-dok': { const hex = st && norm(st.draft); st = null; S.modal = null; if (hex) { remember(hex); await choose(hex); } else render(); break; }
                case 'look-tab': if (st) { st.tab = el.dataset.tab === 'cus' ? 'cus' : 'std'; if (st.tab === 'cus') st.hsv = hexToHsv(st.draft); render(); syncCustom(); } break;
                case 'look-hex': if (st) { const hex = norm(el.dataset.hex); if (hex) { st.draft = hex; st.hsv = hexToHsv(hex); render(); } } break;
                case 'look-drop': { // cuentagotas: el color tomado se pone en «Nuevo» si el cuadro de color está abierto; si no, se guarda como tu color
                    if (!canDrop()) break;
                    let picked = null;
                    try { const got = await new window.EyeDropper().open(); picked = norm(got && got.sRGBHex); } catch { /* Esc o cancelado: no pasa nada */ }
                    if (!picked) break;
                    if (st) draftFromHex(picked); else { remember(picked); await choose(picked); }
                    break;
                }
                case 'look-size': if (p) { const i = SIZES.indexOf(SIZES.includes(p.size) ? p.size : 100) + Number(el.dataset.delta); if (i >= 0 && i < SIZES.length) setSize(SIZES[i]); } break;
                case 'look-size-reset': setSize(100); break;
                default: break;
            }
        }
        return { accentRow, sizeField, modal, click, syncCustom };
    };
})();
