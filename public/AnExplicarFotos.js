// ---------------------------------------------------------------------------
// Análisis › «Explicar este análisis» › «Cómo se opera» (Daniel, 2026-12-10, pieza 2.2): las FOTOS de esta misma pantalla.
//   · El navegador pide permiso para compartir esta pestaña (getDisplayMedia, «Esta pestaña»); con ese permiso se toma una foto por cada botón o zona que tiene explicación en el Modo ayuda
//     (los que traen data-help-key con su texto en help.<clave>), en el orden en que salen en la pantalla.
//   · Antes de cada foto la pantalla se mueve hasta esa parte y se le dibuja un marco con su número (se quita al terminar). Sin la ventana de «Explicar» a la vista.
//   · Por omisión se difuminan los datos de la tabla (nombres, códigos y cifras reales no salen en las fotos); solo se ve la foto de la zona principal, sin el menú lateral con el nombre de la persona.
//   · Nada se guarda aquí: devuelve [{ key, name, img }] (img = JPEG en data URL) y AnExplicar.js las manda al servidor, que arma la presentación con los textos del Modo ayuda.
// Solo funciona en un navegador de computadora que sepa compartir la pestaña (Chrome, Edge); en otro avisa con CAPTURE_UNSUPPORTED.
// ---------------------------------------------------------------------------
(function () {
const MAX_PHOTOS = 16;
const MAX_WIDTH = 1400; // px de cada foto (el servidor las deja en 1600 como máximo)
const MAX_TOTAL = 6.5 * 1024 * 1024; // letras del data URL de todas las fotos juntas: el servidor recibe hasta 10 MB en una petición
const HL_COLOR = '#C13FAE';

const fail = (code) => Object.assign(new Error(code), { code });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clean = (text, max) => String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max);

// ¿esa clave tiene explicación en el Modo ayuda? (Dashboard.t devuelve la clave misma cuando no hay texto)
function hasHelp(key) {
    const path = `help.${key}.what`;
    const value = Dashboard.t(path);
    return !!value && value !== path;
}
// El nombre con el que el Modo ayuda llama a un elemento (lo mismo que Dashboard.findHelpModeContent). Una zona grande (como la tabla) trae todo su texto: ahí vale el nombre corto de la ayuda (help.<clave>.name) y, si no lo tiene, no entra.
function nameOf(el, key) {
    const direct = clean(el.getAttribute('aria-label') || el.getAttribute('title'), 80);
    if (direct) return direct;
    const path = `help.${key}.name`;
    const named = Dashboard.t(path);
    if (named && named !== path) return clean(named, 80);
    const text = clean(el.textContent || el.getAttribute('placeholder'), 200);
    return text.length <= 60 ? text : '';
}
// La zona que sale en las fotos: lo principal de la pantalla (barra de arriba incluida, sin el menú lateral con el nombre de la persona)
const frameEl = () => document.querySelector('main') || document.body;
// Y de dónde salen los botones a explicar: el contenido propio de la pantalla (la barra de arriba y la ruta son de todo el sistema y no entran)
const contentEl = () => document.getElementById('page-scroll') || frameEl();

// El recorte de cada foto: la barra de arriba y el contenido de la pantalla (el menú lateral trae el nombre de la persona y de la empresa: no sale)
function shotRect() {
    const content = contentEl().getBoundingClientRect();
    const bar = document.querySelector('main .top-bar');
    const top = bar ? bar.getBoundingClientRect() : null;
    return {
        left: Math.min(content.left, top ? top.left : content.left), top: top ? top.top : content.top,
        right: Math.max(content.right, top ? top.right : content.right), bottom: content.bottom,
    };
}

// Los botones y zonas con explicación que se ven ahora en la zona principal, sin repetir clave, en el orden de la pantalla.
// keep(key) (opcional, pieza 3): devuelve false para dejar una clave fuera (por ejemplo las 13 columnas de Control Interno que traen todas las tablas: con una basta).
function collectTargets(max, keep) {
    const root = contentEl();
    // el «+ Nuevo …» de los catálogos se etiqueta para el Modo ayuda en otro momento (Dashboard.js, applyHelpContentKeys): si todavía no lo está, aquí se etiqueta igual para que salga en las fotos
    root.querySelectorAll('.data-table-new-record-btn:not([data-help-key])').forEach((el) => el.setAttribute('data-help-key', 'createNewRecord'));
    const seen = new Set();
    const list = [];
    const area = window.innerWidth * window.innerHeight;
    root.querySelectorAll('[data-help-key]').forEach((el) => {
        if (list.length >= max) return;
        const key = el.getAttribute('data-help-key');
        if (!key || seen.has(key) || !/^[A-Za-z0-9_-]{1,80}$/.test(key)) return;
        if (el.closest('.modal-overlay, [data-an-ex-root], [hidden], [aria-hidden="true"]')) return;
        if (!hasHelp(key)) return;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return;
        const r = el.getBoundingClientRect();
        if (r.width < 18 || r.height < 14 || r.width * r.height > area * 0.45) return; // muy chico o un contenedor enorme
        const name = nameOf(el, key);
        if (!name) return;
        if (keep && !keep(key)) return; // al final: solo cuenta lo que de verdad se iba a fotografiar (el <col> de una columna no cuenta, su encabezado sí)
        seen.add(key);
        list.push({ el, key, name });
    });
    return list;
}

// El aviso de avance (abajo a la izquierda, donde está el menú lateral, fuera del recorte); si el menú está cerrado y estorba, se esconde justo al tomar cada foto
function progressBadge() {
    const box = document.createElement('div');
    box.setAttribute('data-an-ex-marker', '');
    box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:12px;bottom:12px;max-width:230px;padding:8px 12px;border-radius:10px;background:#2E1240;color:#fff;font:600 13px/1.3 sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);z-index:2147483002;pointer-events:none;';
    document.body.appendChild(box);
    return {
        set: (text) => { box.textContent = text; },
        hideIfInPhoto: () => {
            const b = box.getBoundingClientRect(); const s = shotRect();
            if (b.right > s.left && b.left < s.right && b.bottom > s.top && b.top < s.bottom) box.style.visibility = 'hidden';
        },
        show: () => { box.style.visibility = ''; },
        remove: () => box.remove(),
    };
}

// El marco con su número sobre el elemento que se va a fotografiar
function drawMarker(el, n) {
    const r = el.getBoundingClientRect();
    const box = document.createElement('div');
    box.setAttribute('data-an-ex-marker', '');
    box.style.cssText = `position:fixed;left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px;box-sizing:border-box;border:3px solid ${HL_COLOR};border-radius:10px;`
        + 'box-shadow:0 0 0 3px rgba(255,255,255,.92),0 4px 14px rgba(193,63,174,.45);pointer-events:none;z-index:2147483000;';
    const badge = document.createElement('div');
    badge.textContent = String(n);
    const bx = Math.max(2, r.left - 18); const by = Math.max(2, r.top - 18);
    badge.style.cssText = `position:fixed;left:${bx}px;top:${by}px;width:28px;height:28px;border-radius:50%;background:${HL_COLOR};color:#fff;font:700 15px/28px sans-serif;text-align:center;`
        + 'box-shadow:0 0 0 2px #fff;pointer-events:none;z-index:2147483001;';
    badge.setAttribute('data-an-ex-marker', '');
    document.body.append(box, badge);
    return () => { box.remove(); badge.remove(); };
}
// Los datos de la tabla se difuminan mientras se toman las fotos (los botones y los títulos quedan nítidos)
function blurData() {
    const style = document.createElement('style');
    style.setAttribute('data-an-ex-blur', '');
    style.textContent = '[data-table-id] tbody td:not([data-col="actions"]){filter:blur(5px) !important;}';
    document.head.appendChild(style);
    return () => style.remove();
}
// Espera a que el video entregue cuadros nuevos (con el marco ya dibujado)
function nextFrames(video, n) {
    return new Promise((resolve) => {
        if (typeof video.requestVideoFrameCallback !== 'function') { setTimeout(resolve, 600); return; }
        let left = n;
        const timer = setTimeout(resolve, 1200);
        const tick = () => { left -= 1; if (left <= 0) { clearTimeout(timer); resolve(); } else video.requestVideoFrameCallback(tick); };
        video.requestVideoFrameCallback(tick);
    });
}
// Recorta del cuadro del video la zona principal y la vuelve JPEG
function grab(video) {
    const r = shotRect();
    const left = Math.max(0, r.left); const top = Math.max(0, r.top);
    const width = Math.min(window.innerWidth, r.right) - left; const height = Math.min(window.innerHeight, r.bottom) - top;
    if (width < 50 || height < 50) throw fail('CAPTURE_FAILED');
    const sx = video.videoWidth / window.innerWidth; const sy = video.videoHeight / window.innerHeight;
    const canvas = document.createElement('canvas');
    const k = Math.min(1, MAX_WIDTH / (width * sx));
    canvas.width = Math.max(1, Math.round(width * sx * k));
    canvas.height = Math.max(1, Math.round(height * sy * k));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, left * sx, top * sy, width * sx, height * sy, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
}

// capture({ blur, max, keep, onProgress(n, total, name) }) → [{ key, name, img }]; lanza un Error con code: CAPTURE_UNSUPPORTED | CAPTURE_DENIED | CAPTURE_WRONG | NO_TARGETS | CAPTURE_FAILED
async function capture({ blur = true, max = MAX_PHOTOS, onProgress, progressText, keep } = {}) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') throw fail('CAPTURE_UNSUPPORTED');
    // «Esta pestaña» (preferCurrentTab) solo la ofrecen los navegadores Chromium (Chrome, Edge…): en los demás la persona podría elegir otra ventana y las fotos saldrían de otra cosa
    if (!navigator.userAgentData) throw fail('CAPTURE_UNSUPPORTED');
    const targets = collectTargets(Math.min(max, MAX_PHOTOS), keep);
    if (!targets.length) throw fail('NO_TARGETS');
    let stream;
    try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser', frameRate: 8 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    } catch (err) { throw fail('CAPTURE_DENIED'); }
    const track = stream.getVideoTracks()[0];
    const settings = track && track.getSettings ? track.getSettings() : {};
    if (!track || (settings.displaySurface && settings.displaySurface !== 'browser')) { stream.getTracks().forEach((x) => x.stop()); throw fail('CAPTURE_WRONG'); }
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.srcObject = stream;
    const unblur = blur ? blurData() : () => {};
    const badge = progressBadge();
    const photos = [];
    let total = 0;
    try {
        await video.play();
        await wait(500); // el primer cuadro
        if (!video.videoWidth) throw fail('CAPTURE_FAILED');
        const scrollY = window.scrollY; const scrollX = window.scrollX;
        for (let i = 0; i < targets.length; i += 1) {
            const { el, key, name } = targets[i];
            if (onProgress) onProgress(i + 1, targets.length, name);
            if (progressText) badge.set(progressText(i + 1, targets.length, name));
            badge.show();
            el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
            await wait(180);
            const clear = drawMarker(el, photos.length + 1);
            badge.hideIfInPhoto();
            try {
                await nextFrames(video, 2);
                const img = grab(video);
                total += img.length;
                if (total > MAX_TOTAL) break; // lo que ya se tomó alcanza; el servidor no recibe más
                photos.push({ key, name, img });
            } finally { clear(); }
        }
        window.scrollTo(scrollX, scrollY);
    } catch (err) {
        throw err && err.code ? err : fail('CAPTURE_FAILED');
    } finally {
        badge.remove();
        unblur();
        stream.getTracks().forEach((x) => x.stop());
        video.srcObject = null;
    }
    if (!photos.length) throw fail('CAPTURE_FAILED');
    return photos;
}

window.AnExplicarFotos = { capture, collectTargets };
})();
