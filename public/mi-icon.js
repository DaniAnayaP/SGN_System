'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · el ÍCONO propio de la pantalla de inicio (Daniel, 2026-12-12): la persona elige cómo se ve su app en el celular —color e inicial, su propia imagen o el ícono original de SGN—
// y el servidor le pone SIEMPRE la banda «by Geipsa» abajo (aquí solo se DIBUJA igual para que la vista previa sea fiel; no hay ningún interruptor para quitarla). El nombre de la app (hasta 16 letras) se escribe
// en el campo de siempre de «Personalizar mi app»; esta tarjeta va al final de esa pantalla.
// mi-icon.js no hace nada por su cuenta: mi-app.js lo arma (window.MiIcon(H)) y, si el archivo no cargó, la app sigue sin la tarjeta.
// ---------------------------------------------------------------------------
(function () {
    const BAND_SRC = '/icons/by-geipsa-band.png';   // el MISMO dibujo de la banda que usa el servidor
    const BAND_RATIO = 108 / 512;                   // alto de la banda / alto del ícono (21 %)
    const NEUTRAL_SRC = '/mi/icon-512.png';
    const COLORS = ['#1F6F78', '#2A62C9', '#6F46C2', '#C23B65', '#A85F00', '#23744A', '#455A64', '#B3261E'];
    const V = 240;                                  // lado del recuadro para encuadrar la imagen
    const OUT = 512;                                // lado de lo que se manda al servidor
    const IMAGE_MAX = 5 * 1024 * 1024;

    const TEXTS = {
        es: {
            icoTitle: 'Ícono en tu pantalla de inicio', icoLead: 'Así se ve tu app en el celular. El nombre lo escribes arriba (hasta 16 letras); aquí eliges la imagen del ícono.',
            icoToday: 'Hoy', icoWith: 'Con tu ícono', icoBand: 'La banda «by Geipsa» siempre va abajo del ícono: no se puede quitar.',
            icoModeInitial: 'Color e inicial', icoModeImage: 'Mi imagen', icoModeSgn: 'Ícono original', icoModes: 'Tipo de ícono',
            icoColor: 'Color del ícono', icoLetters: 'Letras del ícono (1 o 2)', icoLettersHint: 'Si lo dejas vacío usamos las iniciales del nombre de tu app.',
            icoPick: 'Elegir imagen', icoPickAgain: 'Cambiar imagen', icoImageHint: 'JPG, PNG o WebP de hasta 5 MB. Se recorta en cuadro.', icoCropHint: 'Arrastra para encuadrar. La banda de abajo tapa esa parte.', icoZoom: 'Acercar',
            icoSgnHint: 'Se usa el ícono original de SGN, con la banda «by Geipsa».', icoNoImage: 'Elige una imagen para tu ícono.', icoSavedImage: 'Tu imagen guardada. Elige otra si quieres cambiarla.',
            icoSave: 'Guardar ícono', icoSaving: 'Guardando…', icoSaved: 'Ícono guardado', icoRemove: 'Volver al ícono de siempre', icoRemoved: 'Listo: vuelves al ícono de siempre',
            icoNone: 'Todavía usas el ícono de siempre: no has guardado ninguno.', icoHasOne: 'Tu ícono ya está guardado.',
            icoHowTitle: 'Para verlo en tu pantalla de inicio',
            icoHowIos: 'iPhone: guarda, borra el ícono que ya tienes, abre esta página en Safari y toca Compartir → Agregar a pantalla de inicio. El nombre y el ícono se fijan en ese momento, por eso hay que volver a agregarla.',
            icoHowAndroid: 'Android: guarda y, en Chrome, menú ⋮ → Instalar app (si ya la tenías, quítala y vuelve a instalarla).',
            icoPrivacy: 'La imagen del ícono (no tu foto de perfil) se sirve con un enlace privado que el celular necesita para mostrarla. Quien tenga ese enlace puede ver la imagen; el enlace cambia cada vez que guardas.',
            icoC0: 'Verde azulado', icoC1: 'Azul', icoC2: 'Violeta', icoC3: 'Rosa', icoC4: 'Ámbar', icoC5: 'Verde', icoC6: 'Gris azulado', icoC7: 'Rojo',
            e_ICON_MODE: 'Elige el tipo de ícono.', e_ICON_COLOR: 'Ese color no está disponible.', e_ICON_LETTERS: 'Las letras del ícono son 1 o 2 letras o números, sin símbolos.', e_ICON_IMAGE: 'La imagen no sirve: usa un JPG, PNG o WebP de hasta 5 MB.',
        },
        en: {
            icoTitle: 'Icon on your home screen', icoLead: 'This is how your app looks on your phone. You type the name above (up to 16 letters); here you choose the icon image.',
            icoToday: 'Today', icoWith: 'With your icon', icoBand: 'The “by Geipsa” band is always at the bottom of the icon: it cannot be removed.',
            icoModeInitial: 'Color and initial', icoModeImage: 'My image', icoModeSgn: 'Original icon', icoModes: 'Icon type',
            icoColor: 'Icon color', icoLetters: 'Icon letters (1 or 2)', icoLettersHint: 'If you leave it empty we use the initials of your app name.',
            icoPick: 'Choose image', icoPickAgain: 'Change image', icoImageHint: 'JPG, PNG or WebP up to 5 MB. It is cropped to a square.', icoCropHint: 'Drag to frame it. The band at the bottom covers that part.', icoZoom: 'Zoom',
            icoSgnHint: 'The original SGN icon is used, with the “by Geipsa” band.', icoNoImage: 'Choose an image for your icon.', icoSavedImage: 'Your saved image. Choose another one to change it.',
            icoSave: 'Save icon', icoSaving: 'Saving…', icoSaved: 'Icon saved', icoRemove: 'Back to the usual icon', icoRemoved: 'Done: you are back to the usual icon',
            icoNone: 'You still use the usual icon: you have not saved any.', icoHasOne: 'Your icon is already saved.',
            icoHowTitle: 'To see it on your home screen',
            icoHowIos: 'iPhone: save, delete the icon you already have, open this page in Safari and tap Share → Add to Home Screen. The name and icon are fixed at that moment, so you have to add it again.',
            icoHowAndroid: 'Android: save and, in Chrome, menu ⋮ → Install app (if you already had it, remove it and install it again).',
            icoPrivacy: 'The icon image (not your profile photo) is served through a private link the phone needs to show it. Anyone who has that link can see the image; the link changes every time you save.',
            icoC0: 'Teal', icoC1: 'Blue', icoC2: 'Violet', icoC3: 'Rose', icoC4: 'Amber', icoC5: 'Green', icoC6: 'Slate', icoC7: 'Red',
            e_ICON_MODE: 'Choose the icon type.', e_ICON_COLOR: 'That color is not available.', e_ICON_LETTERS: 'The icon letters are 1 or 2 letters or numbers, no symbols.', e_ICON_IMAGE: 'The image is not valid: use a JPG, PNG or WebP of up to 5 MB.',
        },
    };

    window.MiIcon = function MiIcon(H) {
        const { S, T, esc, api, fail, errText, toast, render, root, addTexts } = H;
        addTexts('es', TEXTS.es); addTexts('en', TEXTS.en);

        const assets = {};                          // band y neutral: se piden una vez
        const loadImg = (src) => { if (!assets[src]) assets[src] = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); return assets[src]; };
        let st = null;                              // lo que la persona está armando (nada se guarda hasta «Guardar ícono»)
        let srv = null;                             // el ícono ya guardado, tal como lo sirve el servidor (con banda): { token, img }
        let picker = null; let drag = null; let paintSeq = 0;

        const saved = () => (S.me && S.me.icon) || null;
        const person = () => (S.me && S.me.person) || { appName: '', name: '', nickname: '' };
        const fresh = () => {
            const ic = saved();
            return { mode: ic ? ic.mode : 'initial', color: ic && ic.mode === 'initial' ? ic.color : 0, letters: ic && ic.mode === 'initial' ? ic.letters : '', img: null, min: 1, z: 1, ox: 0, oy: 0, touched: false, saving: false, err: '', token: ic ? ic.token : '' };
        };
        const ensure = () => { const cur = saved() ? saved().token : ''; if (!st || (!st.touched && !st.saving && st.token !== cur)) st = fresh(); return st; };
        const cleanLetters = (v) => Array.from(String(v || '').replace(/[^\p{L}\p{N}]/gu, '')).slice(0, 2).join('').toUpperCase();
        function defaultLetters() {
            const p = person(); const named = p.appName && p.appName !== T('appDefault'); // con el nombre de siempre se usan las iniciales de SU nombre
            const words = String(named ? p.appName : (p.nickname || p.name || '')).trim().split(/\s+/).filter(Boolean);
            return cleanLetters(words.slice(0, 2).map((w) => Array.from(w)[0]).join('')) || 'M';
        }
        const lettersNow = () => st.letters || defaultLetters();

        // ---------- dibujo (el mismo que hace el servidor: el arte arriba y la banda en el 21 % de abajo) ----------
        const mix = (hex, amount) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * amount)); return `rgb(${c[0]},${c[1]},${c[2]})`; };
        function drawInitial(ctx, n) {
            const color = COLORS[st.color] || COLORS[0];
            const g = ctx.createLinearGradient(0, 0, n, n); g.addColorStop(0, mix(color, 0.28)); g.addColorStop(1, color);
            ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
            const letters = lettersNow(); const area = n * (1 - BAND_RATIO);   // las letras van en la parte que queda a la vista
            ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = `800 ${Math.round(n * (Array.from(letters).length > 1 ? 0.40 : 0.50))}px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif`;
            ctx.fillText(letters, n / 2, area / 2 + n * 0.02);
        }
        function drawCropped(ctx, n) { const c = st; const s = c.min * c.z; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, n, n); ctx.drawImage(c.img, -c.ox / s, -c.oy / s, V / s, V / s, 0, 0, n, n); }
        function drawEmpty(ctx, n) {
            ctx.fillStyle = '#e3e7ec'; ctx.fillRect(0, 0, n, n); ctx.strokeStyle = '#8a95a3'; ctx.lineWidth = Math.max(2, n * 0.03); ctx.lineCap = 'round';
            const a = (n * (1 - BAND_RATIO)) / 2; ctx.beginPath(); ctx.moveTo(n / 2 - n * 0.1, a); ctx.lineTo(n / 2 + n * 0.1, a); ctx.moveTo(n / 2, a - n * 0.1); ctx.lineTo(n / 2, a + n * 0.1); ctx.stroke();
        }
        // pinta el ícono completo (arte + banda) en un canvas; el arte que ya trae banda (el guardado, tal como lo sirve el servidor) no se tapa dos veces
        function drawIcon(cv, band, neutral) {
            const ctx = cv.getContext('2d'); const n = cv.width; let withBand = false;
            if (st.mode === 'initial') drawInitial(ctx, n);
            else if (st.mode === 'sgn') { if (neutral) ctx.drawImage(neutral, 0, 0, n, n); else drawEmpty(ctx, n); }
            else if (st.img) drawCropped(ctx, n);
            else if (srv && srv.img && saved() && saved().mode === 'image') { ctx.drawImage(srv.img, 0, 0, n, n); withBand = true; }
            else drawEmpty(ctx, n);
            if (!withBand && band) ctx.drawImage(band, 0, n - Math.round(n * BAND_RATIO), n, Math.round(n * BAND_RATIO));
        }
        function drawCropBox(cv, band) {
            const c = st; const ctx = cv.getContext('2d'); const s = c.min * c.z;
            c.ox = Math.min(0, Math.max(V - c.img.naturalWidth * s, c.ox)); c.oy = Math.min(0, Math.max(V - c.img.naturalHeight * s, c.oy));
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, V, V); ctx.drawImage(c.img, c.ox, c.oy, c.img.naturalWidth * s, c.img.naturalHeight * s);
            if (band) ctx.drawImage(band, 0, V - Math.round(V * BAND_RATIO), V, Math.round(V * BAND_RATIO));
        }
        async function paint() {
            if (!st) return;
            const seq = ++paintSeq; const ic = saved();
            const wantSrv = st.mode === 'image' && !st.img && ic && ic.mode === 'image' && (!srv || srv.token !== ic.token);
            const [band, neutral, srvImg] = await Promise.all([loadImg(BAND_SRC), st.mode === 'sgn' ? loadImg(NEUTRAL_SRC) : null, wantSrv ? loadImg(`/mi/i/${ic.token}/512.png`) : null]);
            if (seq !== paintSeq || !st) return;
            if (wantSrv) srv = { token: ic.token, img: srvImg };
            const pv = document.getElementById('mi-ico-prev'); if (pv) drawIcon(pv, band, neutral);
            const cb = document.getElementById('mi-ico-crop'); if (cb && st.img) drawCropBox(cb, band);
        }
        // lo que se manda al servidor: el arte SIN banda (la pone él)
        function artDataUrl() {
            const out = document.createElement('canvas'); out.width = OUT; out.height = OUT; const ctx = out.getContext('2d');
            if (st.mode === 'initial') drawInitial(ctx, OUT); else drawCropped(ctx, OUT);
            return out.toDataURL('image/jpeg', 0.92);
        }

        // ---------- pantalla ----------
        const colorBtn = (i) => `<button type="button" class="mi-color" data-act="ico-color" data-value="${i}" style="background:${COLORS[i]}" aria-pressed="${st.color === i}" aria-label="${esc(T(`icoC${i}`))}"></button>`;
        function modeBody() {
            if (st.mode === 'initial') {
                return `<div class="mi-field"><span class="mi-label">${esc(T('icoColor'))}</span><div class="mi-colors" role="group">${COLORS.map((c, i) => colorBtn(i)).join('')}</div></div>
                    <div class="mi-field"><label for="mi-ico-letters">${esc(T('icoLetters'))}</label><input id="mi-ico-letters" type="text" maxlength="2" autocomplete="off" autocapitalize="characters" value="${esc(st.letters)}" placeholder="${esc(defaultLetters())}"><span class="mi-muted">${esc(T('icoLettersHint'))}</span></div>`;
            }
            if (st.mode === 'image') {
                const ic = saved();
                return `<div class="mi-ico-imgbox">${st.img
                    ? `<canvas class="mi-ico-crop" id="mi-ico-crop" width="${V}" height="${V}" aria-label="${esc(T('icoCropHint'))}"></canvas><p class="mi-muted" style="margin:0">${esc(T('icoCropHint'))}</p><label class="mi-muted" for="mi-ico-zoom">${esc(T('icoZoom'))}</label><input id="mi-ico-zoom" type="range" min="1" max="3" step="0.01" value="${st.z}">`
                    : `<p class="mi-muted" style="margin:0">${esc(ic && ic.mode === 'image' ? T('icoSavedImage') : T('icoNoImage'))}</p>`}
                    <p class="mi-muted" style="margin:0">${esc(T('icoImageHint'))}</p>
                    <button type="button" class="mi-btn small ghost" data-act="ico-pick">${esc(T(st.img || (ic && ic.mode === 'image') ? 'icoPickAgain' : 'icoPick'))}</button></div>`;
            }
            return `<p class="mi-muted" style="margin:0">${esc(T('icoSgnHint'))}</p>`;
        }
        function card() {
            ensure(); const ic = saved(); const p = person();
            const canSave = st.touched && !st.saving && (st.mode !== 'image' || !!st.img);
            const seg = [['initial', 'icoModeInitial'], ['image', 'icoModeImage'], ['sgn', 'icoModeSgn']];
            return `<section class="mi-card mi-ico" id="mi-ico-card"><h2>${esc(T('icoTitle'))}</h2><p class="mi-muted" style="margin:0">${esc(T('icoLead'))}</p>
                <div class="mi-ico-prevrow">
                    <figure class="mi-ico-fig"><img class="mi-ico-prev today" src="/mi/icon-192.png" width="96" height="96" alt=""><figcaption>${esc(T('icoToday'))}<span class="mi-ico-name">${esc(T('appDefault'))}</span></figcaption></figure>
                    <span class="mi-ico-arrow" aria-hidden="true">→</span>
                    <figure class="mi-ico-fig"><canvas class="mi-ico-prev" id="mi-ico-prev" width="288" height="288" role="img" aria-label="${esc(T('icoWith'))}"></canvas><figcaption>${esc(T('icoWith'))}<span class="mi-ico-name" data-bind="appName">${esc(p.appName)}</span></figcaption></figure>
                </div>
                <p class="mi-ico-lock"><span aria-hidden="true">🔒</span> ${esc(T('icoBand'))}</p>
                <div class="mi-field"><span class="mi-label">${esc(T('icoModes'))}</span><div class="mi-seg" role="group">${seg.map(([v, k]) => `<button type="button" data-act="ico-mode" data-value="${v}" aria-pressed="${st.mode === v}">${esc(T(k))}</button>`).join('')}</div></div>
                ${modeBody()}
                ${st.err ? `<p class="mi-err" role="alert">${esc(st.err)}</p>` : ''}
                <p class="mi-muted" style="margin:0">${esc(ic ? T('icoHasOne') : T('icoNone'))}</p>
                <div class="mi-actions"><button type="button" class="mi-btn" id="mi-ico-save" data-act="ico-save" ${canSave ? '' : 'disabled'}>${esc(T(st.saving ? 'icoSaving' : 'icoSave'))}</button>${ic ? `<button type="button" class="mi-btn ghost" data-act="ico-remove" ${st.saving ? 'disabled' : ''}>${esc(T('icoRemove'))}</button>` : ''}</div>
                <div class="mi-ico-how"><strong>${esc(T('icoHowTitle'))}</strong><span>${esc(T('icoHowIos'))}</span><span>${esc(T('icoHowAndroid'))}</span></div>
                <p class="mi-muted mi-ico-priv" style="margin:0">${esc(T('icoPrivacy'))}</p></section>`;
        }

        // ---------- la cabecera de la página: el ícono y el manifiesto de ESTA persona (el iPhone los lee al «Agregar a pantalla de inicio») ----------
        const heads = {};
        // orig = lo que trae la página al cargar (en /mi/a/<token> ya es el de la persona); neutral = el de siempre (la página con el nombre propio lo trae aparte en data-neutral)
        function headEl(key, selector) { if (!(key in heads)) { const el = document.querySelector(selector); heads[key] = el ? { el, orig: el.getAttribute('href'), neutral: el.dataset.neutral || el.getAttribute('href') } : null; } return heads[key]; }
        // con sesión y sin ícono guardado: el neutral; sin sesión: lo que trajo la página (en /mi/a/<token>, el de esa persona: el iPhone sin sesión también lo ve)
        function applyHead() {
            const ic = saved();
            const lt = ic ? ic.token : ((S.me && S.me.link) || ''); // sin ícono propio pero con su enlace (solo nombre propio): el manifiesto es el suyo, el ícono el neutral
            const set = (key, selector, href) => { const h = headEl(key, selector); if (!h) return; const want = href || (S.me ? h.neutral : h.orig); if (h.el.getAttribute('href') !== want) h.el.setAttribute('href', want); };
            set('apple', 'link[rel="apple-touch-icon"]', ic ? `/mi/i/${ic.token}/180.png` : '');
            set('icon', 'link[rel="icon"]', ic ? `/mi/i/${ic.token}/192.png` : '');
            set('manifest', 'link[rel="manifest"]', lt ? `/mi/m/${lt}.webmanifest` : '');
        }

        // ---------- acciones ----------
        function useFile(file) {
            if (!/^image\//.test(file.type || '') || file.size > IMAGE_MAX) { ensure(); st.err = T('e_ICON_IMAGE'); render(); return; }
            const fr = new FileReader();
            fr.onload = () => { const img = new Image(); img.onload = () => { ensure(); const min = Math.max(V / img.naturalWidth, V / img.naturalHeight); st.img = img; st.min = min; st.z = 1; st.ox = (V - img.naturalWidth * min) / 2; st.oy = (V - img.naturalHeight * min) / 2; st.mode = 'image'; st.touched = true; st.err = ''; render(); }; img.onerror = () => { ensure(); st.err = T('e_ICON_IMAGE'); render(); }; img.src = fr.result; }; // data: (la página no deja blob:)
            fr.onerror = () => { ensure(); st.err = T('e_ICON_IMAGE'); render(); };
            fr.readAsDataURL(file);
        }
        function pick() {
            if (!picker) { picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*'; picker.hidden = true; picker.addEventListener('change', () => { const f = picker.files && picker.files[0]; picker.value = ''; if (f) useFile(f); }); document.body.appendChild(picker); }
            picker.click();
        }
        async function save() {
            ensure(); if (st.saving) return;
            if (st.mode === 'image' && !st.img) { st.err = T('e_ICON_IMAGE'); render(); return; }
            const body = { mode: st.mode };
            if (st.mode === 'initial') { body.color = st.color; body.letters = st.letters; body.image = artDataUrl(); } else if (st.mode === 'image') body.image = artDataUrl();
            st.saving = true; st.err = ''; render();
            try {
                const out = await api('PUT', '/icon', body);
                S.me.icon = out.icon; S.me.link = out.icon ? out.icon.token : S.me.link; st = null; srv = null; applyHead(); render(); toast(T('icoSaved')); if (H.afterSave) H.afterSave(); // iPhone: avisa que hay que reponer el ícono
            } catch (e) { if (st) st.saving = false; if (!fail(e, true) && st) st.err = errText(e); render(); }
        }
        async function removeIcon() {
            ensure(); if (st.saving) return; st.saving = true; render();
            try { const out = await api('DELETE', '/icon'); S.me.icon = null; S.me.link = (out && out.link) || null; st = null; srv = null; applyHead(); render(); toast(T('icoRemoved')); if (H.afterSave) H.afterSave(); }
            catch (e) { if (st) st.saving = false; if (!fail(e, true) && st) st.err = errText(e); render(); }
        }
        async function click(act, el) {
            ensure(); const v = el.dataset.value;
            if (act === 'ico-mode') { if (['initial', 'image', 'sgn'].includes(v)) { st.mode = v; st.touched = true; st.err = ''; render(); } }
            else if (act === 'ico-color') { st.color = Number(v) || 0; st.touched = true; st.err = ''; render(); }
            else if (act === 'ico-pick') pick();
            else if (act === 'ico-save') await save();
            else if (act === 'ico-remove') await removeIcon();
        }
        function input(event) {
            const t = event.target;
            if (t.id === 'mi-ico-letters') {
                ensure(); st.letters = cleanLetters(t.value); t.value = st.letters; st.touched = true; st.err = '';
                const sv = document.getElementById('mi-ico-save'); if (sv) sv.disabled = st.saving; paint(); return true;
            }
            if (t.id === 'mi-ico-zoom' && st && st.img) {
                const c = st; const s0 = c.min * c.z; const cx = (V / 2 - c.ox) / s0; const cy = (V / 2 - c.oy) / s0; c.z = Number(t.value); const s1 = c.min * c.z; c.ox = V / 2 - cx * s1; c.oy = V / 2 - cy * s1; c.touched = true; paint(); return true;
            }
            return false;
        }
        const change = () => false;
        // ---------- arrastrar para encuadrar ----------
        root.addEventListener('pointerdown', (event) => { if (event.target.id !== 'mi-ico-crop' || !st || !st.img) return; drag = { x: event.clientX, y: event.clientY, ox: st.ox, oy: st.oy }; event.target.setPointerCapture(event.pointerId); });
        root.addEventListener('pointermove', (event) => { if (!drag || !st || !st.img) return; st.ox = drag.ox + (event.clientX - drag.x); st.oy = drag.oy + (event.clientY - drag.y); st.touched = true; paint(); });
        const endDrag = () => { if (drag) { drag = null; const sv = document.getElementById('mi-ico-save'); if (sv && st) sv.disabled = st.saving || !st.touched; } };
        root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);

        // al cerrar sesión se olvida todo lo que se armó (una imagen elegida no debe verla otra cuenta en el mismo aparato)
        function reset() { st = null; srv = null; drag = null; applyHead(); }
        function afterRender() { if (S.view === 'me-look' && S.me && document.getElementById('mi-ico-prev')) paint(); }
        return { card, click, input, change, applyHead, afterRender, reset };
    };
})();
