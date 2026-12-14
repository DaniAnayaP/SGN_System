'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CREAR MI AVATAR (Daniel, 2026-12-14): un tercer botón junto a «Elegir foto» y «Tomar foto» (en «Personalizar mi app» y en el paso 1 de la bienvenida)
// que abre un constructor de persona armable: piel ×5, peinado ×6 (incluye «sin pelo»), color de pelo ×6, ropa ×6, fondo ×6, lentes y barba, «Al azar» y una vista previa grande en vivo.
//  · El dibujo es nuestro (SVG con formas simples, sin imágenes de nadie ni de internet). Al tocar «Usar este avatar» se dibuja en un lienzo de 512 px y se manda por el MISMO camino que una foto
//    recortada (PUT /photo): el avatar ES la foto de la persona, así que sale donde sale la foto y «Quitar foto» lo borra. Foto y avatar se reemplazan entre sí.
//  · Junto con el dibujo viaja `avatarCfg` (las opciones con que se armó, solo números de una lista cerrada que el servidor revisa) para que, al volver a abrir el constructor, empiece igual.
//    El servidor la borra sola cuando la persona sube una foto normal o quita la foto.
// mi-avatar.js no hace nada por su cuenta: mi-app.js lo arma (window.MiAvatar(H)) y, si el archivo no cargó, la app sigue sin el tercer botón.
// ---------------------------------------------------------------------------
(function () {
    // Cuántas opciones tiene cada rasgo: son los MISMOS números que acepta el servidor (endPersons.js · AVATAR_OPTIONS)
    const OPTIONS = { skin: 5, hair: 6, hairColor: 6, clothes: 6, bg: 6, glasses: 2, beard: 2 };
    const KEYS = Object.keys(OPTIONS);
    const DEFAULT_CFG = { skin: 1, hair: 0, hairColor: 1, clothes: 0, bg: 0, glasses: 0, beard: 0 };
    const OUT = 512;                                  // lado de lo que se manda al servidor (el mismo que guarda él)

    const SKINS = [['#FBE3D0', '#EBC8AE'], ['#F1C9A5', '#DDB088'], ['#D9A074', '#C48A5C'], ['#A9724A', '#8F5C38'], ['#6F4529', '#55341D']];   // [piel, sombra]
    const HAIRS = ['#1B1B1F', '#4A2C17', '#8B5A2B', '#D8A446', '#B23A2A', '#9AA0A6'];
    const CLOTHES = ['#2A62C9', '#1F6F78', '#C23B65', '#6F46C2', '#A85F00', '#23744A'];
    const BGS = ['#CFE3FF', '#D5F0E8', '#FCE0E8', '#E6DDFB', '#FFE9C2', '#E4E7EB'];

    const NAMES = {
        es: {
            skin: ['Muy clara', 'Clara', 'Morena clara', 'Morena', 'Oscura'],
            hair: ['Corto', 'Largo', 'Rizado', 'Chongo', 'Alto', 'Sin pelo'],
            hairColor: ['Negro', 'Castaño', 'Castaño claro', 'Rubio', 'Pelirrojo', 'Canoso'],
            clothes: ['Azul', 'Verde azulado', 'Rosa', 'Violeta', 'Ámbar', 'Verde'],
            bg: ['Cielo', 'Menta', 'Rosa', 'Lila', 'Arena', 'Gris'],
        },
        en: {
            skin: ['Very light', 'Light', 'Light brown', 'Brown', 'Dark'],
            hair: ['Short', 'Long', 'Curly', 'Bun', 'Tall', 'Bald'],
            hairColor: ['Black', 'Dark brown', 'Light brown', 'Blond', 'Red', 'Gray'],
            clothes: ['Blue', 'Teal', 'Pink', 'Purple', 'Amber', 'Green'],
            bg: ['Sky', 'Mint', 'Pink', 'Lilac', 'Sand', 'Gray'],
        },
    };
    const TEXTS = {
        es: {
            avBtn: 'Crear mi avatar', avTitle: 'Crea tu avatar', avLead: 'Arma un dibujo tuyo. Se guarda como tu foto: sale donde sale tu foto, y si pones una foto después, la reemplaza.',
            avPreview: 'Vista previa de tu avatar', avTop: 'Así se verá arriba',
            avSkin: 'Piel', avHair: 'Peinado', avHairColor: 'Color de pelo', avClothes: 'Ropa', avBg: 'Fondo', avExtras: 'Extras', avGlasses: 'Lentes', avBeard: 'Barba',
            avRandom: 'Al azar', avUse: 'Usar este avatar', avSaving: 'Guardando…', avSaved: 'Listo: tu avatar es tu foto',
            e_AVATAR: 'No se pudo guardar tu avatar. Prueba de nuevo.', e_AVATAR_DRAW: 'No se pudo dibujar tu avatar en este celular. Prueba de nuevo o elige una foto.',
        },
        en: {
            avBtn: 'Create my avatar', avTitle: 'Create your avatar', avLead: 'Build a drawing of yourself. It is saved as your photo: it shows wherever your photo shows, and a photo you add later replaces it.',
            avPreview: 'Preview of your avatar', avTop: 'How it will look at the top',
            avSkin: 'Skin', avHair: 'Hairstyle', avHairColor: 'Hair color', avClothes: 'Clothes', avBg: 'Background', avExtras: 'Extras', avGlasses: 'Glasses', avBeard: 'Beard',
            avRandom: 'Random', avUse: 'Use this avatar', avSaving: 'Saving…', avSaved: 'Done: your avatar is your photo',
            e_AVATAR: 'Your avatar could not be saved. Try again.', e_AVATAR_DRAW: 'Your avatar could not be drawn on this phone. Try again or choose a photo.',
        },
    };
    for (const code of ['es', 'en']) for (const group of Object.keys(NAMES[code])) NAMES[code][group].forEach((name, i) => { TEXTS[code][`av_${group}_${i}`] = name; });

    // ---- el dibujo (viewBox 200×200; los colores van escritos en el propio SVG para poder pasarlo a un lienzo) ----
    const HAIR_BACK = {
        1: (h) => `<path d="M58 88 C50 40 80 30 100 30 C124 30 152 40 142 88 L150 158 C134 164 128 150 130 130 L70 130 C72 150 66 164 50 158 Z" fill="${h}"/>`,
        3: (h) => `<circle cx="100" cy="26" r="15" fill="${h}"/>`,
    };
    const HAIR_FRONT = {
        0: (h) => `<path d="M62 86 C56 50 80 36 100 36 C122 36 146 50 138 86 C134 70 122 60 100 60 C78 60 66 70 62 86Z" fill="${h}"/>`,
        1: (h) => `<path d="M62 88 C58 54 80 40 100 40 C122 40 142 54 138 88 C132 66 116 58 96 60 C80 62 68 70 62 88Z" fill="${h}"/>`,
        2: (h) => `<g fill="${h}"><circle cx="66" cy="62" r="17"/><circle cx="84" cy="46" r="18"/><circle cx="106" cy="42" r="18"/><circle cx="127" cy="52" r="17"/><circle cx="138" cy="72" r="14"/><circle cx="62" cy="82" r="11"/><circle cx="141" cy="90" r="9"/></g>`,
        3: (h) => `<path d="M62 86 C56 50 80 38 100 38 C122 38 146 50 138 86 C134 70 122 62 100 62 C78 62 66 70 62 86Z" fill="${h}"/>`,
        4: (h) => `<path d="M60 86 C50 40 84 18 112 22 C142 26 148 56 140 86 C134 66 120 58 100 58 C82 58 68 66 60 86Z" fill="${h}"/>`,
    };
    function svg(cfg, size) {
        const skin = SKINS[cfg.skin][0]; const shade = SKINS[cfg.skin][1]; const hair = HAIRS[cfg.hairColor];
        const back = HAIR_BACK[cfg.hair]; const front = HAIR_FRONT[cfg.hair];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"${size ? ` width="${size}" height="${size}"` : ''}>`
            + `<rect width="200" height="200" fill="${BGS[cfg.bg]}"/>${back ? back(hair) : ''}`
            + `<rect x="86" y="112" width="28" height="38" rx="10" fill="${shade}"/>`
            + `<path d="M24 204 C24 158 60 142 100 142 C140 142 176 158 176 204 Z" fill="${CLOTHES[cfg.clothes]}"/><path d="M84 144 L100 166 L116 144 Z" fill="${shade}"/>`
            + `<ellipse cx="100" cy="88" rx="37" ry="43" fill="${skin}"/><circle cx="63" cy="92" r="7" fill="${skin}"/><circle cx="137" cy="92" r="7" fill="${skin}"/>`
            + (cfg.beard ? `<path d="M63 98 C62 132 80 146 100 146 C120 146 138 132 137 98 C132 116 120 122 100 122 C80 122 68 116 63 98Z" fill="${hair}"/>` : '')
            + `<circle cx="85" cy="92" r="3.6" fill="#1d1d22"/><circle cx="115" cy="92" r="3.6" fill="#1d1d22"/>`
            + `<path d="M77 82 Q85 77 93 81" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M107 81 Q115 77 123 82" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`
            + `<path d="M100 96 Q96 106 101 108" stroke="${shade}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M89 115 Q100 125 111 115" stroke="#7a2e2e" stroke-width="3" fill="none" stroke-linecap="round"/>`
            + `${front ? front(hair) : ''}`
            + (cfg.glasses ? '<g fill="none" stroke="#23262c" stroke-width="3"><circle cx="85" cy="92" r="11"/><circle cx="115" cy="92" r="11"/><path d="M96 92 H104 M74 90 L64 88 M126 90 L136 88"/></g>' : '')
            + '</svg>';
    }
    const svgUrl = (cfg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(cfg, OUT))}`;
    // El dibujo pasa a un PNG de 512×512 (el lado que guarda el servidor): sin recortar ni subir de tamaño nada
    function toPng(cfg) {
        return new Promise((resolve, reject) => {
            const bad = () => { const err = new Error('draw'); err.code = 'AVATAR_DRAW'; reject(err); };
            const img = new Image();
            img.onload = () => {
                try {
                    const cv = document.createElement('canvas'); cv.width = OUT; cv.height = OUT;
                    cv.getContext('2d').drawImage(img, 0, 0, OUT, OUT);
                    resolve(cv.toDataURL('image/png'));
                } catch { bad(); }
            };
            img.onerror = bad;
            img.src = svgUrl(cfg);
        });
    }
    const randomCfg = () => {
        const pick = (n) => Math.floor(Math.random() * n);
        return { skin: pick(OPTIONS.skin), hair: pick(OPTIONS.hair), hairColor: pick(OPTIONS.hairColor), clothes: pick(OPTIONS.clothes), bg: pick(OPTIONS.bg), glasses: Math.random() < 0.3 ? 1 : 0, beard: Math.random() < 0.25 ? 1 : 0 };
    };
    // Una configuración que viene del servidor solo se usa si cada número cae en su lista (si no, se empieza de cero)
    const valid = (cfg) => !!cfg && typeof cfg === 'object' && KEYS.every((k) => Number.isInteger(cfg[k]) && cfg[k] >= 0 && cfg[k] < OPTIONS[k]);

    window.MiAvatar = function MiAvatar(H) {
        const { S, T, esc, api, fail, errText, toast, render, root, person, addTexts } = H;
        addTexts('es', TEXTS.es); addTexts('en', TEXTS.en);

        let st = null;                                    // el constructor abierto: { cfg, busy }
        const byId = (id) => document.getElementById(id);
        const saved = () => { const p = person(); return p && valid(p.avatarCfg) ? p.avatarCfg : null; };
        const cfg = () => Object.assign({}, st ? st.cfg : saved() || DEFAULT_CFG);
        const name = (group, i) => T(`av_${group}_${i}`);

        const button = () => `<button type="button" class="mi-btn small ghost" data-act="av-open">${esc(T('avBtn'))}</button>`;

        // ---- el constructor (una hoja como las demás; la vista previa se queda arriba mientras se baja por las opciones) ----
        const swatches = (key, colors) => `<div class="mi-av-opts">${colors.map((c, i) => `<button type="button" class="mi-av-sw" data-act="av-set" data-key="${key}" data-value="${i}" style="background:${esc(Array.isArray(c) ? c[0] : c)}" aria-pressed="${st.cfg[key] === i}" aria-label="${esc(`${T(`av${key[0].toUpperCase()}${key.slice(1)}`)}: ${name(key, i)}`)}"></button>`).join('')}</div>`;
        const chips = (key) => `<div class="mi-av-opts">${Array.from({ length: OPTIONS[key] }, (_, i) => `<button type="button" class="mi-av-chip" data-act="av-set" data-key="${key}" data-value="${i}" aria-pressed="${st.cfg[key] === i}">${esc(name(key, i))}</button>`).join('')}</div>`;
        const toggle = (key, label) => `<button type="button" class="mi-av-chip" data-act="av-toggle" data-key="${key}" aria-pressed="${st.cfg[key] === 1}">${esc(label)}</button>`;
        const row = (id, label, body) => `<div class="mi-av-row" role="group" aria-labelledby="mi-av-l-${id}"><span class="mi-label" id="mi-av-l-${id}">${esc(label)}</span>${body}</div>`;

        function modal(m) {
            if (m.type !== 'av-build') return '';
            if (!st) st = { cfg: cfg(), busy: false };
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-av" role="dialog" aria-modal="true" aria-labelledby="mi-av-title">
                <div class="mi-av-stage"><h2 id="mi-av-title" tabindex="-1">${esc(T('avTitle'))}</h2>
                    <div class="mi-av-view"><div class="mi-av-big" id="mi-av-big" role="img" aria-label="${esc(T('avPreview'))}">${svg(st.cfg)}</div>
                        <div class="mi-av-where"><span class="mi-av-small" id="mi-av-small" aria-hidden="true">${svg(st.cfg)}</span><span class="mi-muted">${esc(T('avTop'))}</span></div></div></div>
                <p class="mi-muted" style="margin:0">${esc(T('avLead'))}</p>
                <button type="button" class="mi-btn ghost small" data-act="av-random">${esc(T('avRandom'))}</button>
                ${row('skin', T('avSkin'), swatches('skin', SKINS))}
                ${row('hair', T('avHair'), chips('hair'))}
                ${row('hairColor', T('avHairColor'), swatches('hairColor', HAIRS))}
                ${row('clothes', T('avClothes'), swatches('clothes', CLOTHES))}
                ${row('bg', T('avBg'), swatches('bg', BGS))}
                ${row('extras', T('avExtras'), `<div class="mi-av-opts">${toggle('glasses', T('avGlasses'))}${toggle('beard', T('avBeard'))}</div>`)}
                <p class="mi-err" id="mi-av-err" role="alert" hidden></p>
                <div class="mi-actions"><button type="button" class="mi-btn ghost" data-act="av-cancel">${esc(T('cancel'))}</button><button type="button" class="mi-btn" id="mi-av-go" data-act="av-use">${esc(T('avUse'))}</button></div></div></div>`;
        }
        // Cada toque cambia solo el dibujo y las marcas de los botones (sin repintar toda la página: así no se pierden el lugar ni el foco)
        function refresh() {
            if (!st) return;
            const big = byId('mi-av-big'); const small = byId('mi-av-small');
            if (big) big.innerHTML = svg(st.cfg);
            if (small) small.innerHTML = svg(st.cfg);
            root.querySelectorAll('.mi-av [data-key]').forEach((b) => {
                const on = b.dataset.act === 'av-toggle' ? st.cfg[b.dataset.key] === 1 : st.cfg[b.dataset.key] === Number(b.dataset.value);
                b.setAttribute('aria-pressed', String(on));
            });
        }
        function open() {
            st = { cfg: cfg(), busy: false };
            S.modal = { type: 'av-build' }; render();
            const title = byId('mi-av-title'); if (title) title.focus();
        }
        function close() { st = null; S.modal = null; render(); }
        async function use() {
            if (!st || st.busy) return;
            st.busy = true;
            const go = byId('mi-av-go'); const err = byId('mi-av-err');
            if (go) { go.disabled = true; go.textContent = T('avSaving'); }
            if (err) err.hidden = true;
            try {
                const image = await toPng(st.cfg);
                S.me = await api('PUT', '/photo', { image, avatarCfg: Object.assign({}, st.cfg) });
                S.photo = image; S.photoVer = S.me.person.photoVersion; st = null; S.modal = null; render(); toast(T('avSaved'));
            } catch (e) {
                if (st) st.busy = false;
                const g = byId('mi-av-go'); const m = byId('mi-av-err');
                if (g) { g.disabled = false; g.textContent = T('avUse'); }
                if (!fail(e, true) && m) { m.textContent = errText(e); m.hidden = false; }
            }
        }
        async function click(act, el) {
            if (act === 'av-open') { open(); return; }
            if (!st) return;
            switch (act) {
                case 'av-set': { const key = el.dataset.key; const value = Number(el.dataset.value); if (OPTIONS[key] && Number.isInteger(value) && value >= 0 && value < OPTIONS[key]) { st.cfg[key] = value; refresh(); } break; }
                case 'av-toggle': { const key = el.dataset.key; if (key === 'glasses' || key === 'beard') { st.cfg[key] = st.cfg[key] ? 0 : 1; refresh(); } break; }
                case 'av-random': st.cfg = randomCfg(); refresh(); break;
                case 'av-cancel': close(); break;
                case 'av-use': await use(); break;
                default: break;
            }
        }
        // El constructor no tiene campos de texto: estas dos existen para que mi-app.js lo trate como a los demás módulos
        const input = () => false;
        const change = () => false;
        const reset = () => { st = null; };               // al cerrar sesión se olvida lo que se estaba armando
        return { button, click, modal, input, change, reset, cfg };
    };
})();
