// CHECADOR «Mi equipo» · FOTO AL CHECAR (Daniel, 2026-12-29; maqueta C1): la hoja de la cámara frontal (óvalo guía y «Tomar foto y checar»), el aviso antes del primer «Acepto» y la reducción de la foto.
// Vive en <body> (no dentro de la pantalla): así un repintado de la app no apaga la cámara. Los textos los da chk-team.js (T). La foto nunca se guarda en el celular ni usa blob: (la CSP solo deja data:).
// Si la cámara falla se ofrece la cámara del celular (input capture="user") o «Checar sin foto»: una checada nunca se bloquea por la foto.
(function () {
'use strict';
const SIDE = 480;
const LIMIT = 80 * 1024; // bytes del JPEG ya reducido (el servidor corta en 90 KB)

// cualquier imagen o cuadro de video → «data:image/jpeg;base64,…» de a lo más SIDE px y LIMIT bytes; '' si no se pudo
function compress(source, w, h) {
    if (!w || !h) return '';
    const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d'); if (!ctx) return '';
    for (const side of [SIDE, 360, 280]) {
        const k = Math.min(1, side / Math.max(w, h));
        canvas.width = Math.max(64, Math.round(w * k)); canvas.height = Math.max(64, Math.round(h * k));
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        for (const q of [0.72, 0.6, 0.48]) {
            const url = canvas.toDataURL('image/jpeg', q);
            if (url.startsWith('data:image/jpeg;base64,') && (url.length - 23) * 0.75 <= LIMIT) return url;
        }
    }
    return '';
}
function fromFile(file) {
    return new Promise((resolve) => {
        if (!file || !/^image\//.test(file.type || 'image/') || file.size > 25 * 1024 * 1024) return resolve('');
        const reader = new FileReader();
        reader.onerror = () => resolve('');
        reader.onload = () => {
            const img = new Image();
            img.onload = () => resolve(compress(img, img.naturalWidth, img.naturalHeight));
            img.onerror = () => resolve('');
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
        return undefined;
    });
}

// la hoja: se abre en <body>, atiende sus propios toques y se cierra con la respuesta. Escape o «atrás» del teléfono = cancelar.
let openNow = null;
function sheet(cls, html, wire) {
    if (openNow) openNow({ cancel: true });
    return new Promise((resolve) => {
        const wrap = document.createElement('div'); wrap.className = `chkph-wrap ${cls}`;
        wrap.innerHTML = `<div class="chkph-sheet" role="dialog" aria-modal="true" aria-labelledby="chkph-title">${html}</div>`;
        const back = document.activeElement; const cleanups = [];
        const done = (value) => {
            if (openNow !== done) return;
            openNow = null; cleanups.forEach((fn) => fn()); wrap.remove();
            if (back && back.isConnected && back.focus) back.focus();
            resolve(value);
        };
        openNow = done;
        const onKey = (e) => { if (e.key === 'Escape') done({ cancel: true }); };
        const onNav = () => done({ cancel: true });
        document.addEventListener('keydown', onKey); window.addEventListener('popstate', onNav); window.addEventListener('pagehide', onNav);
        cleanups.push(() => { document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onNav); window.removeEventListener('pagehide', onNav); });
        document.body.appendChild(wrap);
        wire(wrap, done, cleanups);
    });
}

// el aviso claro antes de usar la cámara la primera vez → 'ok' | 'no' | 'cancel'
async function consent({ T, esc }) {
    const items = ['tm_ph_c_1', 'tm_ph_c_2', 'tm_ph_c_3', 'tm_ph_c_4'].map((k) => `<li>${esc(T(k))}</li>`).join('');
    const html = `<h2 id="chkph-title">${esc(T('tm_ph_c_title'))}</h2><p>${esc(T('tm_ph_c_lead'))}</p><ul class="chkph-facts">${items}</ul>
        <button type="button" class="mi-btn" data-act="chk-cam-ok">${esc(T('tm_ph_c_ok'))}</button><button type="button" class="mi-btn ghost" data-act="chk-cam-no">${esc(T('tm_ph_c_no'))}</button><button type="button" class="chkph-link" data-act="chk-cam-close">${esc(T('tm_ph_cancel'))}</button>`;
    const r = await sheet('chkph-consent', html, (wrap, done) => {
        wrap.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]'); if (!b) return;
            if (b.dataset.act === 'chk-cam-ok') done({ a: 'ok' }); else if (b.dataset.act === 'chk-cam-no') done({ a: 'no' }); else done({ cancel: true });
        });
        wrap.querySelector('[data-act="chk-cam-ok"]').focus();
    });
    return r.cancel ? 'cancel' : r.a;
}

// la cámara → { img } | { skip: true } | { cancel: true }. ref = es la foto de referencia (la primera vez o desde «Mi grupo»); punch = al terminar se checa
function take({ T, esc, ref, punch }) {
    const cta = T(punch ? 'tm_ph_take_in' : 'tm_ph_take_ref');
    const html = `<h2 id="chkph-title">${esc(T(ref && !punch ? 'tm_ph_mine' : 'tm_ph_c_title'))}</h2>
        <div class="chkph-view"><video class="chkph-video" playsinline muted autoplay></video><span class="chkph-oval" aria-hidden="true"></span><span class="chkph-hint" role="status">${esc(T('tm_ph_opening'))}</span></div>
        <p class="chkph-err" role="alert" hidden></p>
        <button type="button" class="mi-btn chkph-take" data-act="chk-cam-take" disabled>${esc(cta)}</button>
        <label class="mi-btn chkph-file" data-act="chk-cam-file" hidden>${esc(T('tm_ph_file'))}<input type="file" accept="image/*" capture="user"></label>
        ${punch ? `<button type="button" class="mi-btn ghost" data-act="chk-cam-skip">${esc(T('tm_ph_skip'))}</button>` : ''}
        <button type="button" class="chkph-link" data-act="chk-cam-close">${esc(T('tm_ph_cancel'))}</button>
        <p class="chkph-foot">${esc(T(ref ? 'tm_ph_foot_ref' : 'tm_ph_foot'))}</p>`;
    return sheet('chkph-camera', html, (wrap, done, cleanups) => {
        const q = (s) => wrap.querySelector(s);
        const video = q('.chkph-video'); const hint = q('.chkph-hint'); const err = q('.chkph-err'); const shutter = q('.chkph-take'); const file = q('.chkph-file');
        let stream = null; let closed = false;
        const stop = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; };
        // sin cámara se quita todo el recuadro, para que los botones quepan en un celular chico
        const noCamera = () => { if (closed) return; stop(); video.hidden = true; q('.chkph-view').hidden = true; shutter.hidden = true; file.hidden = false; err.textContent = T('tm_ph_nocam'); err.hidden = false; };
        const start = async () => {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return noCamera();
            try {
                const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } }, audio: false });
                if (closed || document.visibilityState === 'hidden') { s.getTracks().forEach((t) => t.stop()); return undefined; }
                stop(); stream = s; video.srcObject = s;
                await video.play().catch(() => {});
                return undefined;
            } catch { return noCamera(); }
        };
        const ready = () => { if (closed || !video.videoWidth) return; shutter.disabled = false; hint.textContent = T('tm_ph_look'); shutter.focus(); };
        video.addEventListener('loadeddata', ready); video.addEventListener('playing', ready);
        // con la app en segundo plano la cámara se apaga; al volver se enciende otra vez
        const onVis = () => { if (document.visibilityState === 'hidden') { stop(); shutter.disabled = true; } else if (!video.hidden) start(); };
        document.addEventListener('visibilitychange', onVis);
        cleanups.push(() => { closed = true; document.removeEventListener('visibilitychange', onVis); stop(); });
        const finish = (img) => { if (!img) { err.textContent = T('tm_ph_bad'); err.hidden = false; return; } done({ img }); };
        wrap.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-act]'); if (!b) return;
            const act = b.dataset.act;
            if (act === 'chk-cam-take') { if (!video.videoWidth) return; b.disabled = true; const img = compress(video, video.videoWidth, video.videoHeight); if (!img) b.disabled = false; finish(img); }
            else if (act === 'chk-cam-skip') done({ skip: true });
            else done({ cancel: true });
        });
        file.querySelector('input').addEventListener('change', async (e) => {
            const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
            const img = await fromFile(f); if (closed) return;
            finish(img);
        });
        start();
    });
}

window.ChkPhoto = { consent, take, compress };
}());
