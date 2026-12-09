// ---------------------------------------------------------------------------
// Análisis CENTRALIZADOS › «Sitio Sistema» (Daniel, 2026-12-08, «Sitio Sistema y Relaciones», pieza B): la ventana «Ligar con los Sitios del sistema».
// Cada archivo de las llaves del análisis dice cuál de sus columnas trae el sitio (en el reporte puede ser GAE; en el sistema es HAESP). El servidor lee los códigos de esa columna y los revisa con la Relación de Sitios
// (POST …/site-system/check): el código del sistema se reconoce solo, una abreviatura de la relación lleva a su sitio y lo demás queda «sin sitio». Lo que no se reconoce se puede asignar aquí a un sitio y recordarlo en la Relación
// (vale para todos los análisis); al ligar (PUT …/site-system) el análisis gana la columna de solo lectura «Sitio Sistema» y el recorte por sitio la toma sola.
// Se abre desde «＋ Otra columna › Del sistema» de las columnas base y desde «Filtros del sistema». Solo en un análisis Centralizado y para quien puede cambiarlo. Usa lo que expone CmAnalisis.js (window.AnalysisPage).
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
if (!P) return;
const { st, t, esc, modal } = P;
const API = '/api/business/manual-analyses';
const NO_SITE = '@none';
const ERRORS = ['AN_NOT_CENTRAL', 'AN_SS_COLUMN', 'AN_SS_FILE', 'AN_SS_NOT_LINKED', 'AN_SS_SITE', 'AN_SS_REMEMBER_FORBIDDEN', 'AN_SS_CLASH', 'AN_FORBIDDEN'];
const fold = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const codeKey = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase(); // la misma forma en que el servidor compara códigos
const num = (n) => Number(n || 0).toLocaleString('en-US');

async function api(method, url, body) {
    const res = await fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
    return out;
}
const errorText = (e) => { const code = e && e.body && e.body.code; return ERRORS.includes(code) ? `${t(`main.anErr_${code}`)}${e.body.alias ? ` (${e.body.alias})` : ''}` : t('admin.saveError'); };

// Los archivos de las llaves del análisis TAL COMO ESTÁN GUARDADOS (el principal y los de «De varios archivos»), cada uno con las columnas que se pueden elegir como la del sitio.
function filesInfo() {
    const design = st.analysis.design;
    const keys = [design.baseRegistry, ...(design.baseFiles || []).map((f) => f.registry)].filter(Boolean);
    return keys.map((key) => {
        if (key === '@lista') return { key, name: st.analysis.name, columns: ((design.list && design.list.columns) || []).map((c) => ({ key: c.key, label: c.label })) };
        const reg = (st.sources || []).find((r) => r.key === key);
        return { key, name: P.kit.regName(reg) || key, columns: ((reg && reg.columns) || []).filter((c) => c.kind !== 'load') };
    });
}
// Una sugerencia para quien la abre por primera vez: la columna que se llama «sitio» (o parecido).
function suggest(columns) {
    const hit = (re) => columns.find((c) => re.test(fold(c.label)));
    const found = hit(/\b(sitio|site)\b/) || hit(/(sitio|site)/) || hit(/\b(sucursal|hospital|ubicacion|unidad)\b/);
    return found ? found.key : '';
}
const eligible = () => !!(st.canCreate && st.analysis && st.analysis.area === 'centralizado' && st.analysis.design && st.analysis.design.baseRegistry && st.analysis.design.legacy !== true);

// Lo que se guardó en el servidor se copia a la pantalla (el análisis y la copia de trabajo) y la pantalla se abre de nuevo: el motor de tablas no cambia el encabezado de una tabla ya iniciada
// (la columna nueva o la quitada), así que se recarga la página (lo que estaba sin aplicar en las columnas se recuerda, ver persistWork). El aviso de «listo» se muestra al volver a abrir.
const TOAST_KEY = 'anSsToast';
function applyOut(out, opts, message) {
    st.analysis = out.analysis;
    const d = out.analysis.design;
    if (d.siteSystem) st.design.siteSystem = d.siteSystem; else delete st.design.siteSystem;
    if (d.systemFilters) st.design.systemFilters = d.systemFilters; else delete st.design.systemFilters;
    if (opts && typeof opts.onDone === 'function') opts.onDone();
    try { sessionStorage.setItem(TOAST_KEY, JSON.stringify({ id: String(st.id), text: message || '' })); } catch { /* sin aviso */ }
    st.leaving = true;
    location.reload();
}
try { // el aviso del cambio que acaba de recargar la pantalla
    const raw = sessionStorage.getItem(TOAST_KEY);
    if (raw) {
        sessionStorage.removeItem(TOAST_KEY);
        const saved = JSON.parse(raw);
        if (saved && saved.text && saved.id === new URLSearchParams(location.search).get('id')) setTimeout(() => Dashboard.showToast(saved.text, 'success'), 900);
    }
} catch { /* sin aviso */ }

function open(opts = {}) {
    if (!eligible()) return;
    const design = st.analysis.design;
    const files = filesInfo();
    if (!files.length) return;
    const saved = (design.siteSystem && design.siteSystem.cols) || {};
    const picks = {}; // archivo → la columna que trae el sitio ('' = este archivo no trae sitio)
    files.forEach((f) => { picks[f.key] = design.siteSystem ? (saved[f.key] || '') : suggest(f.columns); });
    const decide = {}; // código sin reconocer (en mayúsculas) → '' (sin decidir) | NO_SITE | el código del sitio al que se liga
    let report = null; let seq = 0; let remember = true; let busy = false;
    const linked = !!design.siteSystem;
    const fileRow = (f) => `<label class="an-ss-file" data-help-key="analisis_ssFile"><span><b>${esc(f.name)}</b><small>${esc(t('main.anSsFileCol'))}</small></span>
        <select data-ss-file="${esc(f.key)}" aria-label="${esc(`${f.name}: ${t('main.anSsFileCol')}`)}"><option value=""${picks[f.key] ? '' : ' selected'}>${esc(files.length > 1 ? t('main.anSsNoCol') : t('main.anSsPick'))}</option>${f.columns.map((c) => `<option value="${esc(c.key)}"${picks[f.key] === c.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>`;
    modal(`<h3>${esc(t('main.anSsTitle'))}</h3>
        <p class="admin-hint">${esc(t('main.anSsIntro'))}</p>
        <div class="an-ss-files">${files.map(fileRow).join('')}</div>
        <div class="an-ss-result" id="an-ss-result" role="status" aria-live="polite" data-help-key="analisis_ssResult"></div>
        <div id="an-ss-unknown"></div>
        <label class="an-ss-remember" data-help-key="analisis_ssRemember" hidden><input type="checkbox" id="an-ss-remember" checked><span>${esc(t('main.anSsRemember'))}</span></label>
        <p class="admin-hint" id="an-ss-remember-note" hidden></p>
        <p class="an-ss-links"><a href="AnRelacionSitios.html" target="_blank" rel="noopener" id="an-ss-rel" data-help-key="analisis_ssRelations" hidden>${esc(t('main.anSsSeeRelations'))}</a></p>
        <p class="admin-error" id="an-ss-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_ssGo" disabled>${esc(t(linked ? 'main.anSsGoSave' : 'main.anSsGo'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        overlay.querySelector('.exp-panel').classList.add('an-ss-panel');
        const $ = (sel) => overlay.querySelector(sel);
        const go = $('[data-an-go]'); const err = $('#an-ss-error');
        const picked = () => Object.fromEntries(Object.entries(picks).filter(([, v]) => v));
        const canRemember = () => !!(report && report.canRemember);
        const showErr = (text) => { err.textContent = text || ''; err.hidden = !text; };
        // el resultado de la revisión en una frase y la lista de códigos que todavía no se reconocen
        function drawResult() {
            const box = $('#an-ss-result'); const list = $('#an-ss-unknown');
            go.disabled = busy || !report;
            if (!report) { box.textContent = Object.keys(picked()).length ? t('main.anSsChecking') : t('main.anSsPickFirst'); list.innerHTML = ''; $('.an-ss-remember').hidden = true; $('#an-ss-remember-note').hidden = true; return; }
            const s = report.summary; const known = s.direct.codes + s.relation.codes;
            let text = s.codes
                ? t(s.none.codes ? 'main.anSsResultSome' : 'main.anSsResultAll', { n: num(s.codes), known: num(known), rel: num(s.relation.codes), dir: num(s.direct.codes), none: num(s.none.codes) })
                : t('main.anSsNoCodes');
            if (s.blank) text += ` ${t(s.blank === 1 ? 'main.anSsBlankOne' : 'main.anSsBlank', { n: num(s.blank) })}`;
            if (report.truncated) text += ` ${t('main.anSsTruncated', { n: num(5000) })}`;
            box.textContent = text;
            box.classList.toggle('is-warn', s.none.codes > 0 || report.truncated);
            // los que no se reconocen: cada uno con «¿De cuál sitio?» o «Dejar sin sitio»
            const sites = report.sites || [];
            const off = !remember || !canRemember();
            list.innerHTML = report.unknown.length ? `<p class="reg-field-label" data-help-key="analisis_ssUnknown">${esc(t('main.anSsUnknownTitle'))}</p><p class="admin-hint">${esc(t('main.anSsUnknownNote'))}</p>
                <div class="an-ss-unk">${report.unknown.map((u, i) => { const v = decide[codeKey(u.code)] || ''; return `<div class="an-ss-unk-row${v ? '' : ' is-open'}"><span class="an-ss-code"><code>${esc(u.code)}</code><small>${esc(u.rows === 1 ? t('main.anSsRowsOne') : t('main.anSsRowsN', { n: num(u.rows) }))}${u.files && u.files.length > 1 ? ` · ${esc(u.files.join(', '))}` : ''}</small></span>
                    <select data-ss-site="${i}" data-help-key="analisis_ssWhich" aria-label="${esc(`${u.code}: ${t('main.anSsWhich')}`)}"${off ? ' disabled' : ''}><option value=""${v ? '' : ' selected'}>${esc(t('main.anSsWhich'))}</option><option value="${NO_SITE}"${v === NO_SITE ? ' selected' : ''}>${esc(t('main.anSsLeave'))}</option>${sites.map((x) => `<option value="${esc(x.code)}"${v === x.code ? ' selected' : ''}>${esc(x.sucursal ? `${x.code} · ${x.sucursal}` : x.code)}</option>`).join('')}</select></div>`; }).join('')}</div>
                ${report.unknownTotal > report.unknown.length ? `<p class="admin-hint">${esc(t('main.anSsMore', { shown: num(report.unknown.length), total: num(report.unknownTotal) }))}</p>` : ''}` : '';
            const rem = $('.an-ss-remember'); rem.hidden = !report.unknown.length;
            $('#an-ss-remember').disabled = !canRemember(); $('#an-ss-remember').checked = remember && canRemember();
            const note = $('#an-ss-remember-note');
            note.textContent = report.unknown.length ? t(canRemember() ? 'main.anSsRememberOff' : 'main.anSsRememberNo') : '';
            note.hidden = !report.unknown.length || (canRemember() && remember);
            $('#an-ss-rel').hidden = !report.canOpenRelations;
        }
        async function check() {
            const mine = ++seq;
            showErr('');
            if (!Object.keys(picked()).length) { report = null; drawResult(); return; }
            $('#an-ss-result').textContent = t('main.anSsChecking'); go.disabled = true;
            try {
                const out = await api('POST', `${API}/${st.id}/site-system/check`, { cols: picked() });
                if (mine !== seq) return;
                report = out; drawResult();
            } catch (e) { if (mine !== seq) return; report = null; $('#an-ss-result').textContent = ''; showErr(errorText(e)); go.disabled = true; }
        }
        let timer = null;
        overlay.addEventListener('change', (event) => {
            const fileSel = event.target.closest('[data-ss-file]');
            if (fileSel) { picks[fileSel.dataset.ssFile] = fileSel.value; clearTimeout(timer); timer = setTimeout(check, 150); return; }
            const siteSel = event.target.closest('[data-ss-site]');
            if (siteSel && report) { const u = report.unknown[Number(siteSel.dataset.ssSite)]; if (u) { decide[codeKey(u.code)] = siteSel.value; siteSel.closest('.an-ss-unk-row').classList.toggle('is-open', !siteSel.value); } return; }
            if (event.target.id === 'an-ss-remember') { remember = event.target.checked; drawResult(); }
        });
        go.addEventListener('click', async () => {
            if (go.disabled || !report) return;
            busy = true; go.disabled = true; showErr('');
            const items = remember && canRemember() ? report.unknown.map((u) => ({ alias: u.code, siteCode: decide[codeKey(u.code)] })).filter((i) => i.siteCode && i.siteCode !== NO_SITE) : [];
            try {
                const out = await api('PUT', `${API}/${st.id}/site-system`, { cols: picked(), remember: items });
                close();
                const s = out.summary;
                applyOut(out, opts, t('main.anSsDone', { known: num(s.direct.codes + s.relation.codes), none: num(s.none.codes) }) + (out.remembered ? ` ${t('main.anSsDoneRem', { n: num(out.remembered) })}` : ''));
            } catch (e) { busy = false; go.disabled = false; showErr(errorText(e)); }
        });
        drawResult();
        check();
    });
}

// Quitar la columna: se avisa qué pasa con el recorte y se confirma.
function remove(opts = {}) {
    if (!eligible() || !st.analysis.design.siteSystem) return;
    const cuts = !!(st.analysis.design.systemFilters && st.analysis.design.systemFilters.site === 'ref_@sitio');
    modal(`<h3>${esc(t('main.anSsRemoveTitle'))}</h3>
        <p class="admin-hint">${esc(t('main.anSsRemoveText'))}</p>
        ${cuts ? `<p class="an-sf-note">${esc(t('main.anSsRemoveCuts'))}</p>` : ''}
        <p class="admin-error" id="an-ss-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="analisis_ssOff">${esc(t('main.anSsRemoveGo'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-an-go]'); const err = overlay.querySelector('#an-ss-error');
        go.addEventListener('click', async () => {
            go.disabled = true; err.hidden = true;
            try {
                const out = await api('DELETE', `${API}/${st.id}/site-system`);
                close();
                applyOut(out, opts, t('main.anSsRemoved'));
            } catch (e) { go.disabled = false; err.textContent = errorText(e); err.hidden = false; }
        });
    });
}

window.AnLigarSitio = { open, remove, eligible, filesInfo };
P.openLigarSitio = open;
})();
