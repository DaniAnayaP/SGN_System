// ---------------------------------------------------------------------------
// «Explicar esta pantalla» (Daniel, 2026-12-10, pieza 3 de la serie «Explicar», MAQUETA 2 aprobada con «Sí a las recomendaciones»): el mismo motor de «Cómo se opera» de los análisis (AnExplicar.js, piezas 2.2 a 2.4) llevado a las pantallas
// de Registros y de Catálogos. Un botón «Explicar» a la IZQUIERDA de la barra de arriba, con un menú:
//   · «Cómo se opera»: abre la ventana donde se arma una presentación de PowerPoint o un video con voz: una foto de ESTA pantalla por cada botón o zona que tiene explicación en el Modo ayuda (AnExplicarFotos.js), con esos textos.
//     Por omisión los datos de la tabla salen difuminados; se elige la voz (Dalia, Jorge o Elvira, con «Escuchar»), quién lo ve («Solo yo» o «Mi empresa», que exige la tabla difuminada) y se arma en el servidor.
//   · «Documentos de esta pantalla»: lo mismo, con la lista de lo que ya se armó (ExplainDocs.js: versión, «Desactualizada» si cambió lo que dice el Modo ayuda, volver a armar, quién lo ve, cambios y borrar).
// Profundidad «Intermedia» (la de la MAQUETA 2 para Registros y Catálogos): pasos y botones; «Cómo funciona» de una pantalla llega en la siguiente.
// Pieza 4 (2026-12-10): el mismo menú trae «Esta sección» (solo si la sección tiene 2 o más pantallas con «Explicar» y la persona tiene la hoja «Explicar esta sección», colExplainSectionAuth): una ventana con el estado de cada pantalla de la sección
// (vigente, desactualizada, falta armar, sin acceso) que arma UNA presentación o UN video juntando los documentos de «Cómo se opera» ya armados de cada una, sin tomar fotos nuevas (openSection).
// Solo lo ve quien tiene la hoja «Explicar esta pantalla» (colExplainScreenAuth, clasificación Botones de esa pantalla, apagada por omisión) o la de la sección: Dashboard.js (maybeMountExplainScreen) le pregunta al servidor y carga este archivo solo si le toca.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/explain-screens';
const VIDEO_API = '/api/business/explain-video';
const SECTION_API = '/api/business/explain-sections';
const ERRORS = ['EXPLAIN_BUSY', 'EXPLAIN_FAILED', 'EXPLAIN_RATE', 'EXPLAIN_NO_PHOTOS', 'EXPLAIN_BAD_PHOTO', 'AN_FORBIDDEN', 'EXPLAIN_SCREEN_NOT_FOUND', 'EXPLAIN_SCREEN_SHARE_REAL_DATA',
    'EXPLAIN_VIDEO_UNAVAILABLE', 'EXPLAIN_VIDEO_BUSY', 'EXPLAIN_VIDEO_QUEUE_FULL', 'EXPLAIN_VIDEO_RATE', 'EXPLAIN_VIDEO_VOICE_INVALID', 'EXPLAIN_VIDEO_VOICE', 'EXPLAIN_VIDEO_VOICE_LIMIT', 'EXPLAIN_VIDEO_FAILED', 'EXPLAIN_VIDEO_INTERRUPTED',
    'EXPLAIN_DOC_SHARE_CONFIRM', 'EXPLAIN_SECTION_NOT_FOUND', 'EXPLAIN_SECTION_EMPTY', 'EXPLAIN_SECTION_SHARE_REAL_DATA'];
const CAPTURE_ERRORS = ['CAPTURE_UNSUPPORTED', 'CAPTURE_DENIED', 'CAPTURE_WRONG', 'NO_TARGETS', 'CAPTURE_FAILED']; // los de AnExplicarFotos.js
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const langNow = () => (String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es');

// El nombre del archivo que manda el servidor (Content-Disposition: filename*=UTF-8''…); si no llega, uno propio
function fileNameOf(res, fallback) {
    const header = res.headers.get('Content-Disposition') || '';
    const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
    if (star) { try { return decodeURIComponent(star[1]); } catch (err) { /* sigue con el otro */ } }
    const plain = /filename="([^"]+)"/i.exec(header);
    return plain ? plain[1] : fallback;
}
function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const getJson = (url) => fetch(url, { credentials: 'include' }).then((res) => (res.ok ? res.json() : null)).catch(() => null);

// La ventana (el mismo armazón que usan las demás ventanas del sistema: .modal-overlay > .modal-panel)
function modal(html, onReady) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) close(); });
    overlay.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
    onReady(overlay, close);
}

// open({ screen, focus }): screen = { key, name: { es, en } }; focus = 'docs' deja la lista de documentos a la vista
function open({ screen, focus }) {
    if (!screen) return;
    const lang = langNow();
    const name = (screen.name && screen.name[lang]) || screen.key;
    const check = (id, label, hint, help) => `<label class="an-ex-check" for="${id}" data-help-key="${help}"><input type="checkbox" id="${id}" checked><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const choice = (group, value, label, hint, checked, help) => `<label class="an-ex-modeopt" data-help-key="${help}"><input type="radio" name="${group}" value="${value}"${checked ? ' checked' : ''}><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    modal(`<div class="an-explain" data-an-ex-root>
        <h3>${esc(t('main.exScrTitle', { name }))}</h3>
        <p class="admin-hint">${esc(t('main.exScrIntro'))}</p>
        <p class="an-ex-scope" data-help-key="explainScreenWhat"><i class="bx bx-camera" aria-hidden="true"></i><span>${esc(t('main.exScrDepthLabel'))}: <b>${esc(t(`main.exScrDepth_${screen.depth || 'intermedia'}`))}</b></span></p>
        <p class="admin-hint">${esc(t('main.anExplainOpIntro'))}</p>
        <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.anExplainFormatLabel'))}" data-an-ex-formats hidden>
            ${choice('exs-format', 'pptx', 'main.anExplainFormatPptx', 'main.anExplainFormatPptxHint', true, 'analisis_explainFormat')}
            ${choice('exs-format', 'video', 'main.anExplainFormatVideo', 'main.anExplainFormatVideoHint', false, 'analisis_explainFormat')}
        </div>
        ${check('exs-blur', 'main.anExplainBlur', 'main.anExplainBlurHint', 'analisis_explainBlur')}
        <div class="an-ex-pane" data-an-ex-voicepane hidden>
            <div class="an-ex-field" data-help-key="analisis_explainVoice" data-an-ex-voicefield hidden>
                <label for="exs-voice">${esc(t('main.anExplainVoice'))}</label>
                <div class="an-ex-voicerow"><select id="exs-voice"></select><button type="button" class="btn btn-secondary" data-an-ex-listen data-help-key="analisis_explainListen"><i class="bx bx-play" aria-hidden="true"></i> <span>${esc(t('main.anExplainListen'))}</span></button></div>
                <small class="admin-hint">${esc(t('main.anExplainVoiceHint'))}</small>
            </div>
            <p class="an-ex-scope" data-an-ex-novoice hidden><i class="bx bx-captions" aria-hidden="true"></i><span>${esc(t('main.anExplainNoVoice'))}</span></p>
            <p class="admin-hint">${esc(t('main.anExplainVideoBell'))}</p>
        </div>
        <div class="an-ex-pane an-ex-who" data-an-ex-who>
            <p class="an-ex-grouplabel">${esc(t('main.expDocWhoLabel'))}</p>
            <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.expDocWhoLabel'))}">
                ${choice('exs-vis', 'me', 'main.expDocWhoMe', 'main.exScrWhoMeHint', true, 'explainScreenWho')}
                ${choice('exs-vis', 'company', 'main.expDocWhoCompany', 'main.exScrWhoCompanyHint', false, 'explainScreenWho')}
            </div>
            <div class="an-ex-share" data-an-ex-share data-help-key="analisis_explainShareNotice" hidden>
                <p class="an-ex-scope"><i class="bx bx-error" aria-hidden="true"></i><span>${esc(t('main.exScrShareNotice'))}</span></p>
                <ul class="an-ex-warns" data-an-ex-warns></ul>
                <label class="an-ex-check" for="exs-confirm"><input type="checkbox" id="exs-confirm"><span><b>${esc(t('main.expDocShareConfirm'))}</b></span></label>
            </div>
        </div>
        <p class="admin-error" data-an-ex-error role="alert" hidden></p>
        <p class="admin-hint" data-an-ex-status role="status" hidden></p>
        <div class="an-ex-jobs" data-an-ex-jobs></div>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-ex-go data-help-key="explainScreenGo"><i class="bx bx-download" aria-hidden="true"></i> <span data-an-ex-golabel>${esc(t('main.anExplainOpGo'))}</span></button><button type="button" class="btn btn-secondary" data-an-close data-an-ex-closebtn>${esc(t('main.regCancel'))}</button></div>
    </div>`, (overlay, close) => {
        const $ = (selector) => overlay.querySelector(selector);
        const goBtn = $('[data-an-ex-go]');
        const goLabel = goBtn.querySelector('[data-an-ex-golabel]');
        const closeBtn = $('[data-an-ex-closebtn]');
        const formatOf = () => (!$('[data-an-ex-formats]').hidden && ($('input[name="exs-format"]:checked') || {}).value) || 'pptx';
        const visOf = () => (($('input[name="exs-vis"]:checked') || {}).value === 'company' ? 'company' : 'me');
        const errEl = $('[data-an-ex-error]');
        const statusEl = $('[data-an-ex-status]');
        const jobsEl = $('[data-an-ex-jobs]');
        const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
        let videoStatus = null; // { available, voice: { available, voices, mine } } en el idioma de la pantalla
        let audio = null;
        const stopAudio = () => { if (audio) { audio.pause(); audio = null; } $('[data-an-ex-listen]').querySelector('i').className = 'bx bx-play'; };

        // ---- lo que cambia según el formato y quién lo ve ----
        function refreshShare() {
            const company = visOf() === 'company';
            $('[data-an-ex-share]').hidden = !company;
            if (!company) return;
            $('[data-an-ex-warns]').innerHTML = $('#exs-blur').checked ? '' : `<li>${esc(t('main.expDocWarnPhotos'))}</li>`;
        }
        function refresh() {
            const video = formatOf() === 'video';
            goLabel.textContent = t(video ? 'main.anExplainVideoOpGo' : 'main.anExplainOpGo');
            goBtn.querySelector('i').className = video ? 'bx bx-movie-play' : 'bx bx-download';
            const voicePane = $('[data-an-ex-voicepane]');
            voicePane.hidden = !video;
            if (video && videoStatus) {
                const voices = videoStatus.voice.available ? videoStatus.voice.voices : [];
                const select = $('#exs-voice');
                const keep = select.value;
                select.innerHTML = voices.map((v) => `<option value="${esc(v.id)}">${esc(`${v.name} (${v.gender === 'm' ? t('main.anExplainMale') : t('main.anExplainFemale')} · ${v.region})`)}</option>`).join('')
                    + (voices.length ? `<option value="">${esc(t('main.anExplainNoVoiceOpt'))}</option>` : '');
                const keepIt = voices.some((v) => v.id === keep) || (keep === '' && select.dataset.touched === '1' && voices.length > 0);
                select.value = keepIt ? keep : (videoStatus.voice.mine || (voices[0] && voices[0].id) || '');
                $('[data-an-ex-voicefield]').hidden = !voices.length;
                $('[data-an-ex-novoice]').hidden = !!voices.length;
            }
            showError('');
            refreshShare();
        }
        overlay.querySelectorAll('input[name="exs-format"]').forEach((radio) => radio.addEventListener('change', () => { stopAudio(); refresh(); }));
        overlay.querySelectorAll('input[name="exs-vis"], #exs-blur').forEach((el) => el.addEventListener('change', refreshShare));
        $('#exs-voice').addEventListener('change', (event) => { event.target.dataset.touched = '1'; stopAudio(); });

        // ---- «Escuchar»: una frase corta con la voz elegida (la misma que usan los recorridos) ----
        $('[data-an-ex-listen]').addEventListener('click', async () => {
            if (audio) { stopAudio(); return; }
            const voice = $('#exs-voice').value;
            if (!voice) return;
            const btn = $('[data-an-ex-listen]');
            btn.disabled = true;
            try {
                const res = await fetch('/api/voice/speak', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t('main.anExplainSample'), voice, lang: 'es' }) });
                if (!res.ok) throw new Error('voice');
                const url = URL.createObjectURL(await res.blob());
                audio = new Audio(url);
                audio.addEventListener('ended', () => { stopAudio(); URL.revokeObjectURL(url); });
                btn.querySelector('i').className = 'bx bx-pause';
                await audio.play();
            } catch (err) { stopAudio(); showError(t('main.anExplainErr_EXPLAIN_VIDEO_VOICE')); } finally { btn.disabled = false; }
        });

        // ---- «Documentos» de esta pantalla (ExplainDocs.js) ----
        const docs = window.ExplainDocs ? window.ExplainDocs.mount(jobsEl, {
            screenKey: screen.key, context: 'dialog',
            onChange: (list) => { closeBtn.textContent = t(list.some((d) => d.status === 'building') ? 'main.anExplainKeepWorking' : 'main.regCancel'); },
            // «Cómo se opera» usa fotos de la pantalla: «Volver a armar» deja la ventana lista con lo mismo que tenía el documento, para tomar las fotos otra vez
            onRebuildScreen: (doc) => {
                const pick = (group, value) => { const radio = overlay.querySelector(`input[name="${group}"][value="${value}"]`); if (radio) radio.checked = true; };
                if (!$('[data-an-ex-formats]').hidden) pick('exs-format', doc.format);
                pick('exs-vis', doc.visibility);
                if (doc.safe) $('#exs-blur').checked = !!doc.safe.blur;
                refresh();
                statusEl.textContent = t('main.expDocRebuildScreenHint');
                statusEl.hidden = false;
                goBtn.scrollIntoView({ block: 'nearest' });
                goBtn.focus();
            },
        }) : null;
        const observer = new MutationObserver(() => { if (!overlay.isConnected) { stopAudio(); if (docs) docs.stop(); observer.disconnect(); } });
        observer.observe(document.body, { childList: true });
        if (focus === 'docs') setTimeout(() => jobsEl.scrollIntoView({ block: 'start' }), 60);

        // ---- ¿el servidor puede armar videos? Solo entonces se ofrece (y con las voces del idioma) ----
        (async () => {
            const st = await getJson(`${VIDEO_API}/status?lang=${lang}`);
            if (!st || !st.available || !overlay.isConnected) return;
            videoStatus = st;
            $('[data-an-ex-formats]').hidden = false;
            refresh();
        })();

        goBtn.addEventListener('click', async () => {
            if (goBtn.disabled) return;
            goBtn.disabled = true;
            stopAudio();
            showError('');
            const video = formatOf() === 'video';
            statusEl.textContent = t('main.anExplainBuilding');
            statusEl.hidden = false;
            try {
                // «Mi empresa»: confirmado y con la tabla difuminada (las fotos de esta pantalla muestran datos reales): lo mismo que exige el servidor, dicho antes de tomar las fotos
                const company = visOf() === 'company';
                if (company && !$('#exs-confirm').checked) throw Object.assign(new Error('confirm'), { code: 'EXPLAIN_DOC_SHARE_CONFIRM' });
                if (company && !$('#exs-blur').checked) throw Object.assign(new Error('real data'), { code: 'EXPLAIN_SCREEN_SHARE_REAL_DATA' });
                // las fotos se toman con la ventana escondida (si no, saldría en todas); si no se pudo, vuelve a verse con su aviso
                if (!window.AnExplicarFotos) throw Object.assign(new Error('no photos module'), { code: 'CAPTURE_FAILED' });
                overlay.style.visibility = 'hidden';
                let photos;
                try {
                    // las 13 columnas de Control Interno son las mismas en todas las tablas: con la primera basta (si no, llenan las 16 fotos)
                    let sys = 0;
                    photos = await window.AnExplicarFotos.capture({ blur: $('#exs-blur').checked, keep: (key) => !/^colSys/.test(key) || (sys += 1) <= 1, progressText: (n, total) => t('main.anExplainOpBadge', { n, total }), onProgress: (n, total, nm) => { statusEl.textContent = t('main.anExplainOpPhoto', { n, total, name: nm }); } });
                } finally { overlay.style.visibility = ''; }
                statusEl.textContent = t('main.anExplainOpSending', { n: photos.length });
                const payload = { lang, photos, blur: $('#exs-blur').checked, visibility: company ? 'company' : 'me', confirmShare: company };
                if (video) {
                    // el video se arma en el servidor, en segundo plano: aquí solo se pide y se ve el avance
                    payload.voice = !$('[data-an-ex-voicefield]').hidden ? $('#exs-voice').value : '';
                    const res = await fetch(`${API}/${encodeURIComponent(screen.key)}/explain-video`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                    if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
                    const made = await res.json().catch(() => ({}));
                    statusEl.textContent = made.doc ? t('main.expDocVideoQueued', { v: made.doc.version }) : t('main.anExplainVideoQueued');
                    if (docs) await docs.reload();
                    goBtn.disabled = false;
                    return;
                }
                const res = await fetch(`${API}/${encodeURIComponent(screen.key)}/explain`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
                const blob = await res.blob();
                const file = fileNameOf(res, `${name}.pptx`);
                const slides = Number(res.headers.get('X-Explain-Slides')) || 0;
                const docVersion = Number(res.headers.get('X-Explain-Doc-Version')) || 0;
                saveBlob(blob, file);
                close();
                Dashboard.showToast(docVersion ? t('main.expDocDone', { file, n: slides, v: docVersion }) : t('main.anExplainDone', { file, n: slides }), 'success');
            } catch (err) {
                const code = (err && err.body && err.body.code) || (err && err.code);
                showError(ERRORS.includes(code) || CAPTURE_ERRORS.includes(code) ? t(`main.anExplainErr_${code}`) : t('main.anExplainErr_EXPLAIN_FAILED'));
                statusEl.hidden = true;
                goBtn.disabled = false;
            }
        });
    });
}

// ---- «Esta sección» (pieza 4): junta en UNA presentación o UN video los documentos de «Cómo se opera» que ya se armaron de cada pantalla de la sección. No toma fotos: solo pregunta al servidor qué se puede juntar. ----
function openSection({ section }) {
    if (!section) return;
    const lang = langNow();
    const name = (section.name && section.name[lang]) || section.key;
    const choice = (group, value, label, hint, checked, help) => `<label class="an-ex-modeopt" data-help-key="${help}"><input type="radio" name="${group}" value="${value}"${checked ? ' checked' : ''}><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const secApi = `${SECTION_API}/${encodeURIComponent(section.key)}`;
    modal(`<div class="an-explain" data-an-ex-root>
        <h3>${esc(t('main.exSecTitle', { name }))}</h3>
        <p class="admin-hint">${esc(t('main.exSecIntro'))}</p>
        <p class="an-ex-grouplabel">${esc(t('main.exSecScreensTitle'))}</p>
        <div data-an-sec-list data-help-key="explainSectionScreens"><p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.exSecLoading'))}</p></div>
        <p class="an-ex-scope" data-an-sec-summary data-help-key="explainSectionWhat" hidden><i class="bx bx-layer" aria-hidden="true"></i><span></span></p>
        <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.anExplainFormatLabel'))}" data-an-ex-formats hidden>
            ${choice('exsec-format', 'pptx', 'main.anExplainFormatPptx', 'main.anExplainFormatPptxHint', true, 'analisis_explainFormat')}
            ${choice('exsec-format', 'video', 'main.anExplainFormatVideo', 'main.anExplainFormatVideoHint', false, 'analisis_explainFormat')}
        </div>
        <div class="an-ex-pane" data-an-ex-voicepane hidden>
            <div class="an-ex-field" data-help-key="analisis_explainVoice" data-an-ex-voicefield hidden>
                <label for="exsec-voice">${esc(t('main.anExplainVoice'))}</label>
                <div class="an-ex-voicerow"><select id="exsec-voice"></select><button type="button" class="btn btn-secondary" data-an-ex-listen data-help-key="analisis_explainListen"><i class="bx bx-play" aria-hidden="true"></i> <span>${esc(t('main.anExplainListen'))}</span></button></div>
                <small class="admin-hint">${esc(t('main.anExplainVoiceHint'))}</small>
            </div>
            <p class="an-ex-scope" data-an-ex-novoice hidden><i class="bx bx-captions" aria-hidden="true"></i><span>${esc(t('main.anExplainNoVoice'))}</span></p>
            <p class="admin-hint">${esc(t('main.anExplainVideoBell'))}</p>
        </div>
        <div class="an-ex-pane an-ex-who" data-an-ex-who>
            <p class="an-ex-grouplabel">${esc(t('main.expDocWhoLabel'))}</p>
            <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.expDocWhoLabel'))}">
                ${choice('exsec-vis', 'me', 'main.expDocWhoMe', 'main.exSecWhoMeHint', true, 'explainSectionWho')}
                ${choice('exsec-vis', 'company', 'main.expDocWhoCompany', 'main.exSecWhoCompanyHint', false, 'explainSectionWho')}
            </div>
            <div class="an-ex-share" data-an-ex-share data-help-key="analisis_explainShareNotice" hidden>
                <p class="an-ex-scope"><i class="bx bx-error" aria-hidden="true"></i><span>${esc(t('main.exSecShareNotice'))}</span></p>
                <ul class="an-ex-warns" data-an-ex-warns></ul>
                <label class="an-ex-check" for="exsec-confirm"><input type="checkbox" id="exsec-confirm"><span><b>${esc(t('main.expDocShareConfirm'))}</b></span></label>
            </div>
        </div>
        <p class="admin-error" data-an-ex-error role="alert" hidden></p>
        <p class="admin-hint" data-an-ex-status role="status" hidden></p>
        <div class="an-ex-jobs" data-an-ex-jobs></div>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-ex-go data-help-key="explainSectionGo" disabled><i class="bx bx-download" aria-hidden="true"></i> <span data-an-ex-golabel>${esc(t('main.exSecGoPptx'))}</span></button><button type="button" class="btn btn-secondary" data-an-close data-an-ex-closebtn>${esc(t('main.regCancel'))}</button></div>
    </div>`, (overlay, close) => {
        const $ = (selector) => overlay.querySelector(selector);
        const goBtn = $('[data-an-ex-go]');
        const goLabel = goBtn.querySelector('[data-an-ex-golabel]');
        const closeBtn = $('[data-an-ex-closebtn]');
        const errEl = $('[data-an-ex-error]');
        const statusEl = $('[data-an-ex-status]');
        const jobsEl = $('[data-an-ex-jobs]');
        const formatOf = () => (!$('[data-an-ex-formats]').hidden && ($('input[name="exsec-format"]:checked') || {}).value) || 'pptx';
        const visOf = () => (($('input[name="exsec-vis"]:checked') || {}).value === 'company' ? 'company' : 'me');
        const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
        let ready = null; // lo que contestó el servidor: { screens: [{ key, name, state, doc }] }
        let videoStatus = null;
        let audio = null;
        const stopAudio = () => { if (audio) { audio.pause(); audio = null; } $('[data-an-ex-listen]').querySelector('i').className = 'bx bx-play'; };
        const usable = () => (ready ? ready.screens.filter((s) => s.state === 'ok') : []);
        // las pantallas que se usarían y se armaron con las fotos sin difuminar: no se pueden compartir con la empresa
        const unblurred = () => usable().filter((s) => !(s.doc && s.doc.blur));

        // ---- la lista de pantallas con su estado ----
        function paintList() {
            const box = $('[data-an-sec-list]');
            if (!ready) return;
            box.innerHTML = `<ul class="exs-list">${ready.screens.map((s) => {
                const chip = { ok: 'exd-chip-ok', stale: 'exd-chip-warn', missing: 'exd-chip-old', noaccess: 'exd-chip-old' }[s.state] || 'exd-chip-old';
                const label = s.state === 'ok' ? t('main.exSecState_ok', { v: s.doc ? s.doc.version : '' }) : t(`main.exSecState_${s.state}`);
                const hint = s.state === 'ok' && s.doc
                    ? t('main.exSecHint_ok', { format: t(s.doc.format === 'video' ? 'main.expDocFormatVideo' : 'main.anExplainFormatPptx'), date: s.doc.createdAt ? new Date(s.doc.createdAt).toLocaleDateString() : '' })
                    : t(`main.exSecHint_${s.state}`);
                return `<li><div><b>${esc(s.name)}</b><small>${esc(hint)}</small></div><span class="exd-chip ${chip}">${s.state === 'stale' ? '<i class="bx bx-error" aria-hidden="true"></i> ' : ''}${esc(label)}</span></li>`;
            }).join('')}</ul>`;
            const n = usable().length; const total = ready.screens.length;
            const summary = $('[data-an-sec-summary]');
            summary.querySelector('span').textContent = n === 0 ? t('main.exSecNone') : t(n === total ? 'main.exSecAll' : 'main.exSecSome', { n, total });
            summary.hidden = false;
            refresh();
        }
        function refreshShare() {
            const company = visOf() === 'company';
            $('[data-an-ex-share]').hidden = !company;
            if (!company) return;
            const bad = unblurred();
            $('[data-an-ex-warns]').innerHTML = bad.length ? `<li>${esc(t('main.exSecCompanyNeedsBlur', { names: bad.map((s) => s.name).join(', ') }))}</li>` : '';
        }
        function refresh() {
            const video = formatOf() === 'video';
            goLabel.textContent = t(video ? 'main.exSecGoVideo' : 'main.exSecGoPptx');
            goBtn.querySelector('i').className = video ? 'bx bx-movie-play' : 'bx bx-download';
            goBtn.disabled = !usable().length;
            $('[data-an-ex-voicepane]').hidden = !video;
            if (video && videoStatus) {
                const voices = videoStatus.voice.available ? videoStatus.voice.voices : [];
                const select = $('#exsec-voice');
                const keep = select.value;
                select.innerHTML = voices.map((v) => `<option value="${esc(v.id)}">${esc(`${v.name} (${v.gender === 'm' ? t('main.anExplainMale') : t('main.anExplainFemale')} · ${v.region})`)}</option>`).join('')
                    + (voices.length ? `<option value="">${esc(t('main.anExplainNoVoiceOpt'))}</option>` : '');
                const keepIt = voices.some((v) => v.id === keep) || (keep === '' && select.dataset.touched === '1' && voices.length > 0);
                select.value = keepIt ? keep : (videoStatus.voice.mine || (voices[0] && voices[0].id) || '');
                $('[data-an-ex-voicefield]').hidden = !voices.length;
                $('[data-an-ex-novoice]').hidden = !!voices.length;
            }
            showError('');
            refreshShare();
        }
        overlay.querySelectorAll('input[name="exsec-format"]').forEach((radio) => radio.addEventListener('change', () => { stopAudio(); refresh(); }));
        overlay.querySelectorAll('input[name="exsec-vis"]').forEach((el) => el.addEventListener('change', refreshShare));
        $('#exsec-voice').addEventListener('change', (event) => { event.target.dataset.touched = '1'; stopAudio(); });

        // ---- «Escuchar» ----
        $('[data-an-ex-listen]').addEventListener('click', async () => {
            if (audio) { stopAudio(); return; }
            const voice = $('#exsec-voice').value;
            if (!voice) return;
            const btn = $('[data-an-ex-listen]');
            btn.disabled = true;
            try {
                const res = await fetch('/api/voice/speak', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t('main.anExplainSample'), voice, lang: 'es' }) });
                if (!res.ok) throw new Error('voice');
                const url = URL.createObjectURL(await res.blob());
                audio = new Audio(url);
                audio.addEventListener('ended', () => { stopAudio(); URL.revokeObjectURL(url); });
                btn.querySelector('i').className = 'bx bx-pause';
                await audio.play();
            } catch (err) { stopAudio(); showError(t('main.anExplainErr_EXPLAIN_VIDEO_VOICE')); } finally { btn.disabled = false; }
        });

        // ---- «Documentos» de esta sección (ExplainDocs.js): «Volver a armar» la junta otra vez en el servidor ----
        const docs = window.ExplainDocs ? window.ExplainDocs.mount(jobsEl, {
            screenKey: `section:${section.key}`, context: 'dialog',
            onChange: (list) => { closeBtn.textContent = t(list.some((d) => d.status === 'building') ? 'main.anExplainKeepWorking' : 'main.regCancel'); },
        }) : null;
        const observer = new MutationObserver(() => { if (!overlay.isConnected) { stopAudio(); if (docs) docs.stop(); observer.disconnect(); } });
        observer.observe(document.body, { childList: true });

        // ---- qué se puede juntar hoy, y si el servidor puede armar videos ----
        (async () => {
            const [info, st] = await Promise.all([getJson(`${secApi}?lang=${lang}`), getJson(`${VIDEO_API}/status?lang=${lang}`)]);
            if (!overlay.isConnected) return;
            if (!info) { $('[data-an-sec-list]').innerHTML = `<p class="admin-error" role="alert">${esc(t('main.exSecFailed'))}</p>`; return; }
            ready = info;
            if (st && st.available) { videoStatus = st; $('[data-an-ex-formats]').hidden = false; }
            paintList();
        })();

        goBtn.addEventListener('click', async () => {
            if (goBtn.disabled) return;
            showError('');
            const video = formatOf() === 'video';
            const company = visOf() === 'company';
            try {
                if (company && !$('#exsec-confirm').checked) throw Object.assign(new Error('confirm'), { code: 'EXPLAIN_DOC_SHARE_CONFIRM' });
                if (company && unblurred().length) throw Object.assign(new Error('real data'), { code: 'EXPLAIN_SECTION_SHARE_REAL_DATA' });
                goBtn.disabled = true;
                stopAudio();
                statusEl.textContent = t('main.anExplainBuilding');
                statusEl.hidden = false;
                const payload = { lang, visibility: company ? 'company' : 'me', confirmShare: company };
                if (video) {
                    payload.voice = !$('[data-an-ex-voicefield]').hidden ? $('#exsec-voice').value : '';
                    const res = await fetch(`${secApi}/explain-video`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                    if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
                    const made = await res.json().catch(() => ({}));
                    statusEl.textContent = made.doc ? t('main.expDocVideoQueued', { v: made.doc.version }) : t('main.anExplainVideoQueued');
                    if (docs) await docs.reload();
                    goBtn.disabled = !usable().length;
                    return;
                }
                const res = await fetch(`${secApi}/explain`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
                const blob = await res.blob();
                const file = fileNameOf(res, `${name}.pptx`);
                const slides = Number(res.headers.get('X-Explain-Slides')) || 0;
                const docVersion = Number(res.headers.get('X-Explain-Doc-Version')) || 0;
                saveBlob(blob, file);
                close();
                Dashboard.showToast(docVersion ? t('main.expDocDone', { file, n: slides, v: docVersion }) : t('main.anExplainDone', { file, n: slides }), 'success');
            } catch (err) {
                const code = (err && err.body && err.body.code) || (err && err.code);
                showError(ERRORS.includes(code) ? t(`main.anExplainErr_${code}`) : t('main.anExplainErr_EXPLAIN_FAILED'));
                statusEl.hidden = true;
                goBtn.disabled = !usable().length;
            }
        });
    });
}

// El botón «Explicar» a la izquierda de la barra de arriba, con su menú. info = { canExplain, section } (lo que contestó el servidor); sin info se ofrece lo de la pantalla, como en la pieza 3.
function mount(screen, info) {
    const host = document.querySelector('main .top-bar-title');
    if (!host || !screen || document.getElementById('explain-picker')) return;
    const wrap = document.createElement('div');
    wrap.className = 'dept-picker explain-picker';
    wrap.id = 'explain-picker';
    wrap.setAttribute('data-an-ex-root', ''); // el propio botón no sale como paso en las fotos
    const item = (act, icon, label, hint, help) => `<li role="none"><button type="button" role="menuitem" class="dept-option" data-ex-act="${act}" title="${esc(hint)}" data-help-key="${help}"><i class="bx ${icon}" aria-hidden="true"></i><span>${esc(label)}</span></button></li>`;
    const withScreen = !info || info.canExplain !== false;
    const withSection = !!(info && info.section && info.section.canExplain);
    wrap.innerHTML = `<button type="button" class="dept-picker-btn" id="explain-picker-btn" aria-haspopup="true" aria-expanded="false" title="${esc(t('main.exScrBtnTip'))}" data-help-key="explainScreenBtn"><i class="bx bx-chalkboard" aria-hidden="true"></i><span>${esc(t('main.exScrBtn'))}</span><i class="bx bx-chevron-down" aria-hidden="true"></i></button>`
        + `<ul class="dept-picker-dropdown" id="explain-picker-dropdown" role="menu">${withScreen ? item('operate', 'bx-slideshow', t('main.exScrMenuOperate'), t('main.exScrMenuOperateHint'), 'explainScreenMenuOperate') + item('docs', 'bx-folder-open', t('main.exScrMenuDocs'), t('main.exScrMenuDocsHint'), 'explainScreenMenuDocs') : ''}${withSection ? item('section', 'bx-layer', t('main.exSecMenu'), `${t('main.exSecMenuHint')} · ${(info.section.name && info.section.name[langNow()]) || ''}`, 'explainSectionMenu') : ''}</ul>`;
    host.insertBefore(wrap, host.firstChild); // a la izquierda de todo lo demás
    const btn = wrap.querySelector('#explain-picker-btn');
    const setOpen = (on) => { wrap.classList.toggle('open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    btn.addEventListener('click', (event) => { event.stopPropagation(); setOpen(!wrap.classList.contains('open')); });
    document.addEventListener('click', (event) => { if (!wrap.contains(event.target)) setOpen(false); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setOpen(false); });
    wrap.querySelectorAll('[data-ex-act]').forEach((b) => b.addEventListener('click', () => { setOpen(false); if (b.dataset.exAct === 'section') openSection({ section: info.section }); else open({ screen, focus: b.dataset.exAct }); }));
}

window.ExplainScreen = { mount, open, openSection };
})();
