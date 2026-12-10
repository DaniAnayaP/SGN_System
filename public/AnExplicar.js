// ---------------------------------------------------------------------------
// Análisis › «Explicar este análisis» (Daniel, 2026-12-10, «Sí a las recomendaciones», pieza 2.1): la ventana donde se arma la presentación de PowerPoint de «Cómo funciona» del análisis abierto.
//   · De dónde salen los datos, qué trae cada columna y cómo se calcula cada fórmula y cada criterio; con un renglón REAL de ejemplo (el que se escriba, o uno solo) y cada cuenta hecha con sus números.
//   · «Ocultar costos y valores en pesos» y «Cambiar sitios y códigos por nombres de ejemplo» vienen marcados: así la presentación se puede enseñar fuera de la empresa sin querer.
//   · Se arma en el servidor (POST …/:id/explain) con lo que la persona ya ve en pantalla y se baja directo.
// Pieza 2.2 (2026-12-10): además de «Cómo funciona», «Cómo se opera»: fotos de ESTA pantalla (AnExplicarFotos.js), una por botón o zona con su explicación del Modo ayuda; las fotos difuminan los datos de la tabla por omisión.
// Pieza 2.3 (2026-12-10): además de la presentación, un VIDEO con voz (MP4) que se arma en segundo plano (POST …/:id/explain-video): se elige la voz (Dalia, Jorge o Elvira, con «Escuchar») o «sin voz» (subtítulos), la ventana
//   muestra el avance, la persona puede seguir trabajando y recibe un aviso en la campana al terminar; «Mis videos» lista los de este análisis (ver, descargar, borrar). El video solo se ofrece si el servidor puede armarlo.
// Solo para quien tiene la hoja «Explicar el análisis» (colAnExplicarAuth, apagada por omisión). Se abre con el botón de la cabecera (data-an-explain) que dibuja CmAnalisis.js.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const VIDEO_API = '/api/business/explain-video';
const JOBS_API = '/api/business/explain-jobs';
const ERRORS = ['EXPLAIN_ROW_NOT_FOUND', 'EXPLAIN_BUSY', 'EXPLAIN_FAILED', 'EXPLAIN_RATE', 'EXPLAIN_NO_PHOTOS', 'EXPLAIN_BAD_PHOTO', 'AN_FORBIDDEN', 'AN_NOT_FOUND',
    'EXPLAIN_VIDEO_UNAVAILABLE', 'EXPLAIN_VIDEO_BUSY', 'EXPLAIN_VIDEO_QUEUE_FULL', 'EXPLAIN_VIDEO_RATE', 'EXPLAIN_VIDEO_VOICE_INVALID', 'EXPLAIN_VIDEO_VOICE', 'EXPLAIN_VIDEO_VOICE_LIMIT', 'EXPLAIN_VIDEO_FAILED', 'EXPLAIN_VIDEO_INTERRUPTED'];
const CAPTURE_ERRORS = ['CAPTURE_UNSUPPORTED', 'CAPTURE_DENIED', 'CAPTURE_WRONG', 'NO_TARGETS', 'CAPTURE_FAILED']; // los de AnExplicarFotos.js (las fotos de la pantalla)
const POLL_MS = 4500;
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX_TEXT = 240; // lo mismo que el servidor (dos líneas de lámina)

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
const clock = (seconds) => { const s = Math.max(0, Math.round(Number(seconds) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const megabytes = (bytes) => `${(Math.max(0, Number(bytes) || 0) / (1024 * 1024)).toFixed(1)} MB`;
const getJson = (url) => fetch(url, { credentials: 'include' }).then((res) => (res.ok ? res.json() : null)).catch(() => null);

// open({ analysis, extraction, modal }): analysis = { id, name }; extraction = la vista abierta ({ id, live }); modal(html, onReady) es el de la pantalla donde se abre.
function open({ analysis, extraction, modal }) {
    if (!analysis || typeof modal !== 'function') return;
    const field = (id, label, control, hint, help) => `<div class="an-ex-field"${help ? ` data-help-key="${help}"` : ''}><label for="${id}">${esc(t(label))}</label>${control}${hint ? `<small class="admin-hint">${esc(t(hint))}</small>` : ''}</div>`;
    const check = (id, label, hint, help) => `<label class="an-ex-check" for="${id}" data-help-key="${help}"><input type="checkbox" id="${id}" checked><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const choice = (name, value, label, hint, checked, help) => `<label class="an-ex-modeopt" data-help-key="${help}"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const lang = String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
    const version = extraction && !extraction.live && extraction.id ? t('main.anExplainVersion', { v: extraction.version }) : t('main.anExplainLive');
    modal(`<div class="an-explain" data-an-ex-root>
        <h3>${esc(t('main.anExplainTitle', { name: analysis.name }))}</h3>
        <p class="admin-hint">${esc(t('main.anExplainIntro'))}</p>
        <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.anExplainModeLabel'))}">
            ${choice('an-ex-mode', 'funciona', 'main.anExplainWhatHow', 'main.anExplainModeFunHint', true, 'analisis_explainMode')}
            ${choice('an-ex-mode', 'opera', 'main.anExplainModeOpera', 'main.anExplainModeOpHint', false, 'analisis_explainMode')}
        </div>
        <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.anExplainFormatLabel'))}" data-an-ex-formats hidden>
            ${choice('an-ex-format', 'pptx', 'main.anExplainFormatPptx', 'main.anExplainFormatPptxHint', true, 'analisis_explainFormat')}
            ${choice('an-ex-format', 'video', 'main.anExplainFormatVideo', 'main.anExplainFormatVideoHint', false, 'analisis_explainFormat')}
        </div>
        <div class="an-ex-pane" data-an-ex-funciona>
        <p class="an-ex-scope" data-help-key="analisis_explainWhat"><i class="bx bx-slideshow" aria-hidden="true"></i><span><b>${esc(t('main.anExplainWhatHow'))}</b> · <span data-an-ex-fmt>${esc(t('main.anExplainPptx'))}</span> · ${esc(version)}</span></p>
        ${field('an-ex-row', 'main.anExplainRow', `<input type="text" id="an-ex-row" maxlength="120" autocomplete="off" placeholder="${esc(t('main.anExplainRowPh'))}">`, 'main.anExplainRowHint', 'analisis_explainRow')}
        ${check('an-ex-money', 'main.anExplainHideMoney', 'main.anExplainHideMoneyHint', 'analisis_explainMoney')}
        ${check('an-ex-alias', 'main.anExplainAlias', 'main.anExplainAliasHint', 'analisis_explainAlias')}
        ${field('an-ex-lang', 'main.anExplainLang', `<select id="an-ex-lang"><option value="es"${lang === 'es' ? ' selected' : ''}>Español</option><option value="en"${lang === 'en' ? ' selected' : ''}>English</option></select>`, '', 'analisis_explainLang')}
        ${field('an-ex-purpose', 'main.anExplainPurpose', `<textarea id="an-ex-purpose" rows="2" maxlength="${MAX_TEXT}" placeholder="${esc(t('main.anExplainPurposePh'))}"></textarea>`, 'main.anExplainPurposeHint', 'analisis_explainPurpose')}
        ${field('an-ex-reading', 'main.anExplainReading', `<textarea id="an-ex-reading" rows="2" maxlength="${MAX_TEXT}" placeholder="${esc(t('main.anExplainReadingPh'))}"></textarea>`, 'main.anExplainReadingHint', 'analisis_explainReading')}
        </div>
        <div class="an-ex-pane" data-an-ex-opera hidden>
        <p class="an-ex-scope" data-help-key="analisis_explainOpWhat"><i class="bx bx-camera" aria-hidden="true"></i><span>${esc(t('main.anExplainOpIntro'))}</span></p>
        ${check('an-ex-blur', 'main.anExplainBlur', 'main.anExplainBlurHint', 'analisis_explainBlur')}
        </div>
        <div class="an-ex-pane" data-an-ex-voicepane hidden>
            <div class="an-ex-field" data-help-key="analisis_explainVoice" data-an-ex-voicefield hidden>
                <label for="an-ex-voice">${esc(t('main.anExplainVoice'))}</label>
                <div class="an-ex-voicerow"><select id="an-ex-voice"></select><button type="button" class="btn btn-secondary" data-an-ex-listen data-help-key="analisis_explainListen"><i class="bx bx-play" aria-hidden="true"></i> <span>${esc(t('main.anExplainListen'))}</span></button></div>
                <small class="admin-hint">${esc(t('main.anExplainVoiceHint'))}</small>
            </div>
            <p class="an-ex-scope" data-an-ex-novoice hidden><i class="bx bx-captions" aria-hidden="true"></i><span>${esc(t('main.anExplainNoVoice'))}</span></p>
            <p class="admin-hint">${esc(t('main.anExplainVideoBell'))}</p>
        </div>
        <p class="admin-error" data-an-ex-error role="alert" hidden></p>
        <p class="admin-hint" data-an-ex-status role="status" hidden></p>
        <div class="an-ex-jobs" data-an-ex-jobs data-help-key="analisis_explainJobs" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-ex-go data-help-key="analisis_explainGo"><i class="bx bx-download" aria-hidden="true"></i> <span data-an-ex-golabel>${esc(t('main.anExplainGo'))}</span></button><button type="button" class="btn btn-secondary" data-an-close data-an-ex-closebtn>${esc(t('main.regCancel'))}</button></div>
    </div>`, (overlay, close) => {
        const $ = (selector) => overlay.querySelector(selector);
        const goBtn = $('[data-an-ex-go]');
        const goLabel = goBtn.querySelector('[data-an-ex-golabel]');
        const closeBtn = $('[data-an-ex-closebtn]');
        const modeOf = () => ($('input[name="an-ex-mode"]:checked') || {}).value || 'funciona';
        const formatOf = () => (!$('[data-an-ex-formats]').hidden && ($('input[name="an-ex-format"]:checked') || {}).value) || 'pptx';
        const errEl = $('[data-an-ex-error]');
        const statusEl = $('[data-an-ex-status]');
        const jobsEl = $('[data-an-ex-jobs]');
        const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
        // el idioma con el que se armará: «Cómo funciona» usa el que se elija en la ventana; «Cómo se opera» el de la pantalla (las fotos son de ella)
        const langNow = () => (modeOf() === 'opera' ? lang : $('#an-ex-lang').value);
        let videoStatus = null; // { available, voice: { available, voices, mine } } por idioma
        let audio = null;
        const stopAudio = () => { if (audio) { audio.pause(); audio = null; } $('[data-an-ex-listen]').querySelector('i').className = 'bx bx-play'; };
        $('#an-ex-row').focus();

        // ---- lo que cambia según el modo, el formato y el idioma ----
        function refresh() {
            const op = modeOf() === 'opera';
            const video = formatOf() === 'video';
            $('[data-an-ex-funciona]').hidden = op;
            $('[data-an-ex-opera]').hidden = !op;
            const fmt = $('[data-an-ex-fmt]');
            if (fmt) fmt.textContent = t(video ? 'main.anExplainVideoFmt' : 'main.anExplainPptx');
            goLabel.textContent = t(video ? (op ? 'main.anExplainVideoOpGo' : 'main.anExplainVideoGo') : (op ? 'main.anExplainOpGo' : 'main.anExplainGo'));
            goBtn.querySelector('i').className = video ? 'bx bx-movie-play' : 'bx bx-download';
            const voicePane = $('[data-an-ex-voicepane]');
            voicePane.hidden = !video;
            if (video && videoStatus) {
                const st = videoStatus[langNow()] || { voice: { available: false, voices: [] } };
                const voices = st.voice.available ? st.voice.voices : [];
                const select = $('#an-ex-voice');
                const keep = select.value;
                select.innerHTML = voices.map((v) => `<option value="${esc(v.id)}">${esc(`${v.name} (${v.gender === 'm' ? t('main.anExplainMale') : t('main.anExplainFemale')} · ${v.region})`)}</option>`).join('')
                    + (voices.length ? `<option value="">${esc(t('main.anExplainNoVoiceOpt'))}</option>` : '');
                const keepIt = voices.some((v) => v.id === keep) || (keep === '' && select.dataset.touched === '1' && voices.length > 0); // lo que ya eligió (incluido «sin voz») se respeta al cambiar de modo
                select.value = keepIt ? keep : (st.voice.mine || (voices[0] && voices[0].id) || '');
                $('[data-an-ex-voicefield]').hidden = !voices.length;
                $('[data-an-ex-novoice]').hidden = !!voices.length;
            }
            showError('');
        }
        overlay.querySelectorAll('input[name="an-ex-mode"], input[name="an-ex-format"]').forEach((radio) => radio.addEventListener('change', () => { stopAudio(); refresh(); }));
        $('#an-ex-lang').addEventListener('change', () => { stopAudio(); refresh(); });
        $('#an-ex-voice').addEventListener('change', (event) => { event.target.dataset.touched = '1'; stopAudio(); });

        // ---- «Escuchar»: una frase corta con la voz elegida (la misma que usan los recorridos; lo ya generado no se vuelve a pedir) ----
        $('[data-an-ex-listen]').addEventListener('click', async () => {
            if (audio) { stopAudio(); return; }
            const voice = $('#an-ex-voice').value;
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

        // ---- «Mis videos» de este análisis: estado, avance, ver, descargar y borrar ----
        let jobs = [];
        let retention = 14;
        let timer = null;
        const active = () => jobs.some((j) => j.status === 'queued' || j.status === 'running');
        function jobRow(job) {
            const kind = job.mode === 'operate' ? t('main.anExplainModeOpera') : t('main.anExplainWhatHow');
            const when = job.createdAt ? new Date(job.createdAt).toLocaleString() : '';
            let state;
            if (job.status === 'queued') state = t('main.anExplainJobQueued');
            else if (job.status === 'running') state = t('main.anExplainJobRunning', { p: job.progress });
            else if (job.status === 'done') state = t('main.anExplainJobDone', { time: clock(job.seconds), size: megabytes(job.bytes) });
            else state = t(`main.anExplainErr_${ERRORS.includes(job.errorCode) ? job.errorCode : 'EXPLAIN_VIDEO_FAILED'}`);
            const bar = job.status === 'queued' || job.status === 'running'
                ? `<div class="an-ex-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${job.progress}"><i style="width:${job.progress}%"></i></div>` : '';
            const url = `${JOBS_API}/${job.id}/file`;
            const links = job.status === 'done'
                ? `<a class="btn btn-secondary" href="${url}?inline=1" target="_blank" rel="noopener" data-help-key="analisis_explainJobView"><i class="bx bx-play-circle" aria-hidden="true"></i> ${esc(t('main.anExplainJobView'))}</a>
                   <a class="btn btn-secondary" href="${url}" download data-help-key="analisis_explainJobDownload"><i class="bx bx-download" aria-hidden="true"></i> ${esc(t('main.anExplainJobDownload'))}</a>` : '';
            return `<li class="an-ex-job an-ex-job-${job.status}" data-job="${job.id}">
                <div class="an-ex-job-head"><b>${esc(kind)}</b> <span class="admin-hint">${esc(when)}</span></div>
                <div class="${job.status === 'error' ? 'admin-error' : 'admin-hint'} an-ex-job-state">${esc(state)}</div>${bar}
                <div class="an-ex-job-actions">${links}<button type="button" class="btn btn-secondary" data-an-job-del="${job.id}" data-help-key="analisis_explainJobDelete"><i class="bx bx-trash" aria-hidden="true"></i> ${esc(t(job.status === 'queued' || job.status === 'running' ? 'main.anExplainJobCancel' : 'main.anExplainJobDelete'))}</button></div>
            </li>`;
        }
        function paintJobs() {
            jobsEl.hidden = !jobs.length;
            jobsEl.innerHTML = jobs.length ? `<h4>${esc(t('main.anExplainJobsTitle'))}</h4><p class="admin-hint">${esc(t('main.anExplainJobsHint', { days: retention }))}</p><ul>${jobs.map(jobRow).join('')}</ul>` : '';
            closeBtn.textContent = t(active() ? 'main.anExplainKeepWorking' : 'main.regCancel');
        }
        async function loadJobs() {
            const out = await getJson(`${JOBS_API}?analysisId=${encodeURIComponent(analysis.id)}`);
            if (!out || !overlay.isConnected) return;
            jobs = out.jobs || [];
            retention = out.retentionDays || retention;
            paintJobs();
            if (active() && !timer) timer = setInterval(() => { if (!overlay.isConnected) { clearInterval(timer); timer = null; return; } loadJobs(); }, POLL_MS);
            if (!active() && timer) { clearInterval(timer); timer = null; }
        }
        jobsEl.addEventListener('click', async (event) => {
            const del = event.target.closest('[data-an-job-del]');
            if (!del) return;
            del.disabled = true;
            await fetch(`${JOBS_API}/${encodeURIComponent(del.dataset.anJobDel)}`, { method: 'DELETE', credentials: 'include' }).catch(() => null);
            loadJobs();
        });
        const observer = new MutationObserver(() => { if (!overlay.isConnected) { stopAudio(); if (timer) { clearInterval(timer); timer = null; } observer.disconnect(); } });
        observer.observe(document.body, { childList: true });
        loadJobs();

        // ---- ¿el servidor puede armar videos? Solo entonces se ofrece (y con las voces de cada idioma) ----
        (async () => {
            const [es, en] = await Promise.all([getJson(`${VIDEO_API}/status?lang=es`), getJson(`${VIDEO_API}/status?lang=en`)]);
            if (!es || !es.available || !overlay.isConnected) return;
            videoStatus = { es, en: en || es };
            $('[data-an-ex-formats]').hidden = false;
            refresh();
        })();

        goBtn.addEventListener('click', async () => {
            if (goBtn.disabled) return;
            goBtn.disabled = true;
            stopAudio();
            showError('');
            const operate = modeOf() === 'opera';
            const video = formatOf() === 'video';
            statusEl.textContent = t('main.anExplainBuilding');
            statusEl.hidden = false;
            try {
                let payload;
                if (operate) {
                    // las fotos se toman con la ventana escondida (si no, saldría en todas); si no se pudo, vuelve a verse con su aviso
                    if (!window.AnExplicarFotos) throw Object.assign(new Error('no photos module'), { code: 'CAPTURE_FAILED' });
                    overlay.style.visibility = 'hidden';
                    let photos;
                    try {
                        photos = await window.AnExplicarFotos.capture({ blur: $('#an-ex-blur').checked, progressText: (n, total) => t('main.anExplainOpBadge', { n, total }), onProgress: (n, total, name) => { statusEl.textContent = t('main.anExplainOpPhoto', { n, total, name }); } });
                    } finally { overlay.style.visibility = ''; }
                    statusEl.textContent = t('main.anExplainOpSending', { n: photos.length });
                    payload = { kind: 'operate', lang, v: extraction && !extraction.live ? Number(extraction.id) || 0 : 0, photos };
                } else {
                    payload = {
                        lang: $('#an-ex-lang').value, v: extraction && !extraction.live ? Number(extraction.id) || 0 : 0, rowText: $('#an-ex-row').value.trim(),
                        hideMoney: $('#an-ex-money').checked, alias: $('#an-ex-alias').checked, purpose: $('#an-ex-purpose').value.trim(), reading: $('#an-ex-reading').value.trim(),
                    };
                }
                if (video) {
                    // el video se arma en el servidor, en segundo plano: aquí solo se pide y se ve el avance
                    const voiceOn = !$('[data-an-ex-voicefield]').hidden;
                    payload.voice = voiceOn ? $('#an-ex-voice').value : '';
                    const res = await fetch(`${API}/${analysis.id}/explain-video`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                    if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
                    statusEl.textContent = t('main.anExplainVideoQueued');
                    await loadJobs();
                    goBtn.disabled = false;
                    return;
                }
                const res = await fetch(`${API}/${analysis.id}/explain`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
                const blob = await res.blob();
                const name = fileNameOf(res, `${analysis.name}.pptx`);
                const slides = Number(res.headers.get('X-Explain-Slides')) || 0;
                saveBlob(blob, name);
                close();
                Dashboard.showToast(t('main.anExplainDone', { file: name, n: slides }), 'success');
            } catch (err) {
                const code = (err && err.body && err.body.code) || (err && err.code);
                showError(ERRORS.includes(code) || CAPTURE_ERRORS.includes(code) ? t(`main.anExplainErr_${code}`) : t('main.anExplainErr_EXPLAIN_FAILED'));
                statusEl.hidden = true;
                goBtn.disabled = false;
            }
        });
    });
}

// En la página de un análisis: el botón «Explicar» de la cabecera (data-an-explain) abre la ventana con lo que expone CmAnalisis.js.
document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-an-explain]')) return;
    const P = window.AnalysisPage;
    if (!P || !P.st || !P.st.analysis) return;
    open({ analysis: P.st.analysis, extraction: P.st.extraction, modal: P.modal });
});
window.AnExplicar = { open };
})();
