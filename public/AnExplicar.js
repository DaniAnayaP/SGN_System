// ---------------------------------------------------------------------------
// Análisis › «Explicar este análisis» (Daniel, 2026-12-10, «Sí a las recomendaciones», pieza 2.1): la ventana donde se arma la presentación de PowerPoint de «Cómo funciona» del análisis abierto.
//   · De dónde salen los datos, qué trae cada columna y cómo se calcula cada fórmula y cada criterio; con un renglón REAL de ejemplo (el que se escriba, o uno solo) y cada cuenta hecha con sus números.
//   · «Ocultar costos y valores en pesos» y «Cambiar sitios y códigos por nombres de ejemplo» vienen marcados: así la presentación se puede enseñar fuera de la empresa sin querer.
//   · Se arma en el servidor (POST …/:id/explain) con lo que la persona ya ve en pantalla y se baja directo; nada se guarda todavía (las versiones y «Desactualizada» llegan en la pieza 2.4).
// Pieza 2.2 (2026-12-10): además de «Cómo funciona», «Cómo se opera»: fotos de ESTA pantalla (AnExplicarFotos.js), una por botón o zona con su explicación del Modo ayuda; las fotos difuminan los datos de la tabla por omisión.
// Solo para quien tiene la hoja «Explicar el análisis» (colAnExplicarAuth, apagada por omisión). Se abre con el botón de la cabecera (data-an-explain) que dibuja CmAnalisis.js.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const ERRORS = ['EXPLAIN_ROW_NOT_FOUND', 'EXPLAIN_BUSY', 'EXPLAIN_FAILED', 'EXPLAIN_RATE', 'EXPLAIN_NO_PHOTOS', 'EXPLAIN_BAD_PHOTO', 'AN_FORBIDDEN', 'AN_NOT_FOUND'];
const CAPTURE_ERRORS = ['CAPTURE_UNSUPPORTED', 'CAPTURE_DENIED', 'CAPTURE_WRONG', 'NO_TARGETS', 'CAPTURE_FAILED']; // los de AnExplicarFotos.js (las fotos de la pantalla)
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

// open({ analysis, extraction, modal }): analysis = { id, name }; extraction = la vista abierta ({ id, live }); modal(html, onReady) es el de la pantalla donde se abre.
function open({ analysis, extraction, modal }) {
    if (!analysis || typeof modal !== 'function') return;
    const field = (id, label, control, hint, help) => `<div class="an-ex-field"${help ? ` data-help-key="${help}"` : ''}><label for="${id}">${esc(t(label))}</label>${control}${hint ? `<small class="admin-hint">${esc(t(hint))}</small>` : ''}</div>`;
    const check = (id, label, hint, help) => `<label class="an-ex-check" for="${id}" data-help-key="${help}"><input type="checkbox" id="${id}" checked><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const modeOption = (value, label, hint, checked) => `<label class="an-ex-modeopt" data-help-key="analisis_explainMode"><input type="radio" name="an-ex-mode" value="${value}"${checked ? ' checked' : ''}><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`;
    const lang = String(document.documentElement.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
    const version = extraction && !extraction.live && extraction.id ? t('main.anExplainVersion', { v: extraction.version }) : t('main.anExplainLive');
    modal(`<div class="an-explain" data-an-ex-root>
        <h3>${esc(t('main.anExplainTitle', { name: analysis.name }))}</h3>
        <p class="admin-hint">${esc(t('main.anExplainIntro'))}</p>
        <div class="an-ex-mode" role="radiogroup" aria-label="${esc(t('main.anExplainModeLabel'))}">
            ${modeOption('funciona', 'main.anExplainWhatHow', 'main.anExplainModeFunHint', true)}
            ${modeOption('opera', 'main.anExplainModeOpera', 'main.anExplainModeOpHint', false)}
        </div>
        <div class="an-ex-pane" data-an-ex-funciona>
        <p class="an-ex-scope" data-help-key="analisis_explainWhat"><i class="bx bx-slideshow" aria-hidden="true"></i><span><b>${esc(t('main.anExplainWhatHow'))}</b> · ${esc(t('main.anExplainPptx'))} · ${esc(version)}</span></p>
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
        <p class="admin-error" data-an-ex-error role="alert" hidden></p>
        <p class="admin-hint" data-an-ex-status role="status" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-ex-go data-help-key="analisis_explainGo"><i class="bx bx-download" aria-hidden="true"></i> <span data-an-ex-golabel>${esc(t('main.anExplainGo'))}</span></button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>
    </div>`, (overlay, close) => {
        const $ = (selector) => overlay.querySelector(selector);
        const goBtn = $('[data-an-ex-go]');
        const goLabel = goBtn.querySelector('[data-an-ex-golabel]');
        const modeOf = () => ($('input[name="an-ex-mode"]:checked') || {}).value || 'funciona';
        const errEl = $('[data-an-ex-error]');
        const statusEl = $('[data-an-ex-status]');
        const showError = (text) => { errEl.textContent = text; errEl.hidden = !text; };
        $('#an-ex-row').focus();
        // el modo elegido: «Cómo funciona» (el modelo del análisis) o «Cómo se opera» (fotos de esta pantalla)
        overlay.querySelectorAll('input[name="an-ex-mode"]').forEach((radio) => radio.addEventListener('change', () => {
            const op = modeOf() === 'opera';
            $('[data-an-ex-funciona]').hidden = op;
            $('[data-an-ex-opera]').hidden = !op;
            goLabel.textContent = t(op ? 'main.anExplainOpGo' : 'main.anExplainGo');
            showError('');
        }));
        goBtn.addEventListener('click', async () => {
            if (goBtn.disabled) return;
            goBtn.disabled = true;
            showError('');
            const operate = modeOf() === 'opera';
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
