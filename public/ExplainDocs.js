// ---------------------------------------------------------------------------
// «Explicar» · documentos con versión (Daniel, 2026-12-10, pieza 2.4, decisión 5 de «Sí a las recomendaciones»): la lista de lo que se armó de UN análisis (presentaciones y videos), con su número de versión, si sigue vigente o quedó «Desactualizada»
// (cambió una columna, fórmula o criterio: se dice cuál), quién lo armó, quién lo ve y las acciones: Ver, Descargar, Volver a armar (un clic: la versión que sigue con lo mismo que se eligió), Quién lo ve, Cambios (registro de cambios) y Borrar.
// La usan dos lugares con la MISMA lista (ExplainDocs.mount):
//   · la ventana «Explicar» del análisis (AnExplicar.js, context 'dialog'): ahí también salen los videos que se están armando, con su avance;
//   · Material de apoyo › Por Pantalla › el análisis › Documentos (MaterialApoyo-PorPantalla.js, context 'ficha'): lo que la gente de la empresa ve y baja cuando se compartió con «Mi empresa».
// Todo lo decide el servidor (GET /api/business/explain-docs?analysisId=): cada persona ve lo suyo y lo compartido, y solo los botones que le tocan. «Cómo se opera» usa fotos de la pantalla: su «Volver a armar» abre el análisis.
// Pieza 3 (2026-12-10): la misma lista para una PANTALLA de Registros o Catálogos (opts.screenKey en lugar de opts.analysisId; GET …/explain-docs?screenKey=): la usa ExplainScreen.js; sus documentos son siempre «Cómo se opera».
// Pieza 4: también para una SECCIÓN (opts.screenKey = 'section:<clave>'): su «Volver a armar» la junta otra vez en el servidor (sin fotos) y sus textos hablan de la sección.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/explain-docs';
const POLL_MS = 4500;
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = (seconds) => { const s = Math.max(0, Math.round(Number(seconds) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const megabytes = (bytes) => { const b = Math.max(0, Number(bytes) || 0); return b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; };
const hasText = (key) => t(key) !== key;
// el texto de un código de error del servidor: los de documentos, los de la ventana «Explicar» (presentación y video) o el genérico
function errText(code) {
    const key = `main.anExplainErr_${code}`;
    return hasText(key) ? t(key) : t('main.anExplainErr_EXPLAIN_FAILED');
}
// por qué quedó «Desactualizada»: lo que cambió, nombrado ({ type: changed | added | removed | order, kind: column | formula | criterion | written | base, name })
function reasonText(r) {
    if (r.type === 'order') return t('main.expDocWhy_order');
    if (r.kind === 'base') return t('main.expDocWhy_base');
    if (r.kind === 'screen') return t(`main.expDocWhy_${r.type}_screen`, { name: r.name });
    return t(`main.expDocWhy_${r.type}_${r.kind}`, { name: r.name });
}

// box = el contenedor donde se dibuja. opts: { analysisId | screenKey, analysisHref (a dónde abre «Armar / Volver a armar» lo que necesita la pantalla), context: 'dialog' | 'ficha',
//   onRebuildScreen(doc) (solo 'dialog': pasar la ventana a «Cómo se opera»), onChange(docs) }. Devuelve { reload, stop, docs }.
function mount(box, opts) {
    const isSection = String(opts.screenKey || '').startsWith('section:');
    const st = { docs: [], canExplain: false, area: '', retention: 14, loaded: false, failed: false, busy: new Set() };
    let timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const building = () => st.docs.some((d) => d.status === 'building');

    function modeName(d) { return t(d.mode === 'operate' ? 'main.anExplainModeOpera' : 'main.anExplainWhatHow'); }
    function stateHtml(d) {
        if (d.status === 'building') {
            const text = d.queued ? t('main.anExplainJobQueued') : t('main.anExplainJobRunning', { p: d.progress });
            return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-run">${esc(t('main.expDocBuilding'))}</span><small>${esc(text)}</small><div class="an-ex-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d.progress}"><i style="width:${d.progress}%"></i></div></div>`;
        }
        if (d.status === 'error') return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-err">${esc(t('main.expDocError'))}</span><small>${esc(errText(d.errorCode || 'EXPLAIN_VIDEO_FAILED'))}</small></div>`;
        if (d.status === 'gone') return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-old">${esc(t('main.expDocGone'))}</span><small>${esc(t(d.format === 'video' ? 'main.expDocGoneVideo' : 'main.expDocGonePptx', { days: st.retention, n: 10 }))}</small></div>`;
        if (!d.latest) return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-old">${esc(t('main.expDocOld'))}</span></div>`;
        if (!d.known) return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-old">${esc(t('main.expDocUnknown'))}</span><small>${esc(t('main.expDocUnknownHint'))}</small></div>`;
        if (d.stale) {
            const why = (d.reasons || []).map((r) => `<li>${esc(reasonText(r))}</li>`).join('') + (d.reasonsMore ? `<li>${esc(t('main.expDocMore', { n: d.reasonsMore }))}</li>` : '');
            return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-warn"><i class="bx bx-error" aria-hidden="true"></i> ${esc(t('main.expDocStale'))}</span><ul class="exd-why">${why}</ul></div>`;
        }
        return `<div class="exd-state" data-help-key="analisis_explainDocState"><span class="exd-chip exd-chip-ok"><i class="bx bx-check" aria-hidden="true"></i> ${esc(t('main.expDocFresh'))}</span></div>`;
    }
    function actionsHtml(d) {
        const url = `${API}/${d.id}/file`;
        const btn = (cls, attr, icon, label, help, extra = '') => `<button type="button" class="exd-act${cls ? ` ${cls}` : ''}" ${attr} title="${esc(label)}" aria-label="${esc(label)}" data-help-key="${help}"${extra}><i class="bx ${icon}" aria-hidden="true"></i></button>`;
        const link = (href, icon, label, help, extra = '') => `<a class="exd-act" href="${href}" title="${esc(label)}" aria-label="${esc(label)}" data-help-key="${help}"${extra}><i class="bx ${icon}" aria-hidden="true"></i></a>`;
        const out = [];
        const ready = d.status === 'ready';
        if (ready && d.format === 'video') out.push(link(`${url}?inline=1`, 'bx-play-circle', t('main.anExplainJobView'), 'analisis_explainDocView', ' target="_blank" rel="noopener"'));
        if (ready) out.push(link(url, 'bx-download', t('main.anExplainJobDownload'), 'analisis_explainDocDownload', ' download'));
        if (d.canRebuild && d.status !== 'building') {
            const label = t(d.rebuildKind === 'screen' ? 'main.expDocRebuildScreen' : 'main.expDocRebuild');
            out.push(btn(d.latest && d.stale ? 'exd-act-main' : '', `data-exd-rebuild="${d.id}"`, st.busy.has(d.id) ? 'bx-loader-alt bx-spin' : 'bx-refresh', label, 'analisis_explainDocRebuild', st.busy.has(d.id) ? ' disabled' : ''));
        }
        if (d.canShare && d.status !== 'building') {
            const company = d.visibility === 'company';
            out.push(btn(company ? 'exd-act-on' : '', `data-exd-share="${d.id}"`, company ? 'bx-buildings' : 'bx-lock-alt', t(company ? 'main.expDocUnshare' : 'main.expDocShare'), 'analisis_explainDocShare'));
        }
        out.push(btn('', `data-exd-history="${d.id}"`, 'bx-history', t('main.changeHistoryTitleRecord'), 'analisis_explainDocHistory'));
        if (d.canDelete) out.push(btn('', `data-exd-delete="${d.id}"`, 'bx-trash', t(d.status === 'building' ? 'main.anExplainJobCancel' : 'main.anExplainJobDelete'), 'analisis_explainDocDelete'));
        return out.join('');
    }
    function rowHtml(d) {
        const when = d.createdAt ? new Date(d.createdAt).toLocaleString() : '';
        const size = d.status === 'ready' ? (d.format === 'video' ? t('main.anExplainJobDone', { time: clock(d.seconds), size: megabytes(d.bytes) }) : `${t('main.expDocSlides', { n: d.slides })} · ${megabytes(d.bytes)}`) : '';
        const who = d.mine ? t('main.expDocByMe') : t('main.expDocBy', { name: d.createdBy || '—' });
        return `<tr class="exd-row${d.latest ? '' : ' exd-row-old'}" data-doc="${d.id}">
            <td data-col="doc"><b>${esc(modeName(d))}</b><small>${esc(t(d.format === 'video' ? 'main.expDocFormatVideo' : 'main.anExplainFormatPptx'))} · ${esc(d.lang === 'en' ? 'English' : 'Español')}${d.extractionId ? ` · ${esc(t('main.expDocFromVersion'))}` : ''}</small></td>
            <td data-col="version"><span class="exd-ver">v${d.version}</span></td>
            <td data-col="state">${stateHtml(d)}</td>
            <td data-col="by"><span>${esc(who)}</span><small>${esc(when)}${size ? ` · ${esc(size)}` : ''}</small><small class="exd-vis${d.visibility === 'company' ? ' exd-vis-company' : ''}"><i class="bx ${d.visibility === 'company' ? 'bx-buildings' : 'bx-lock-alt'}" aria-hidden="true"></i> ${esc(t(d.visibility === 'company' ? 'main.expDocVisCompany' : 'main.expDocVisMe'))}</small></td>
            <td data-col="actions" class="exd-actions">${actionsHtml(d)}</td>
        </tr>`;
    }
    // la ventana siempre va apilada; en Material de apoyo, solo cuando el espacio es angosto (celular o panel estrecho)
    const compactNow = () => opts.context === 'dialog' || box.clientWidth < 600;
    function paint() {
        if (!box.isConnected) { stop(); return; }
        const title = t('main.expDocsTitle');
        const hint = t(isSection ? 'main.exSecDocsHint' : opts.screenKey ? 'main.exScrDocsHint' : (opts.context === 'dialog' ? 'main.expDocsHintDialog' : 'main.expDocsHintFicha'), { days: st.retention });
        let body;
        if (!st.loaded) body = `<p class="pp-loading" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i> ${esc(t('main.expDocsLoading'))}</p>`;
        else if (st.failed) body = `<p class="admin-error" role="alert">${esc(t('main.expDocsFailed'))}</p>`;
        else if (!st.docs.length) body = `<p class="admin-hint exd-empty">${esc(t(isSection ? 'main.exSecDocsEmpty' : opts.screenKey ? 'main.exScrDocsEmpty' : 'main.expDocsEmpty'))}</p>`;
        else body = `<div class="exd-scroll"><table class="exd-table" aria-label="${esc(title)}">
            <thead><tr><th scope="col">${esc(t('main.expDocColDoc'))}</th><th scope="col">${esc(t('main.expDocColVersion'))}</th><th scope="col">${esc(t('main.expDocColState'))}</th><th scope="col">${esc(t('main.expDocColBy'))}</th><th scope="col">${esc(t('main.expDocColActions'))}</th></tr></thead>
            <tbody>${st.docs.map(rowHtml).join('')}</tbody></table></div>`;
        const arm = opts.context === 'ficha' && st.canExplain && opts.analysisHref ? `<a class="btn btn-secondary exd-new" href="${esc(opts.analysisHref)}" data-help-key="analisis_explainDocNew">${esc(t('main.expDocNew'))}</a>` : '';
        box.innerHTML = `<div class="exd${compactNow() ? ' exd-compact' : ''}" data-help-key="analisis_explainDocs"><div class="exd-head"><div><h4>${esc(title)}</h4><p class="admin-hint">${esc(hint)}</p></div>${arm}</div>${body}</div>`;
        if (opts.onChange) opts.onChange(st.docs);
    }
    async function load() {
        try {
            const query = opts.screenKey ? `screenKey=${encodeURIComponent(opts.screenKey)}` : `analysisId=${encodeURIComponent(opts.analysisId)}`;
            const res = await fetch(`${API}?${query}`, { credentials: 'include' });
            if (!box.isConnected) { stop(); return; }
            if (!res.ok) throw new Error('docs');
            const body = await res.json();
            st.docs = body.docs || []; st.canExplain = !!body.canExplain; st.area = body.area || ''; st.retention = body.retentionDays || st.retention; st.loaded = true; st.failed = false;
        } catch (err) { st.loaded = true; st.failed = true; st.docs = []; }
        paint();
        if (building() && !timer) timer = setInterval(() => { if (!box.isConnected) { stop(); return; } load(); }, POLL_MS);
        if (!building() && timer) stop();
    }
    const toast = (text, kind) => { try { Dashboard.showToast(text, kind || 'info'); } catch (err) { /* sin aviso */ } };
    const findDoc = (id) => st.docs.find((d) => d.id === Number(id));

    async function rebuild(d) {
        if (d.rebuildKind === 'screen') {
            if (opts.context === 'dialog' && opts.onRebuildScreen) opts.onRebuildScreen(d);
            else if (opts.analysisHref) window.location.href = opts.analysisHref;
            return;
        }
        st.busy.add(d.id); paint();
        try {
            const res = await fetch(`${API}/${d.id}/rebuild`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('rebuild'), { code: body.code });
            toast(t(d.format === 'video' ? 'main.expDocRebuiltVideo' : 'main.expDocRebuilt', { v: body.doc ? body.doc.version : '' }), 'success');
        } catch (err) { toast(errText(err.code || 'EXPLAIN_FAILED'), 'error'); }
        st.busy.delete(d.id);
        await load();
    }
    async function share(d) {
        const toCompany = d.visibility !== 'company';
        if (toCompany) {
            const items = [t(String(d.screenKey || '').startsWith('section:') ? 'main.exSecShareItemAll' : d.screenKey ? 'main.exScrShareItemAll' : 'main.expDocShareItemAll')];
            if (d.mode === 'operate') { if (!d.safe.blur) items.push(t('main.expDocShareItemPhotos')); } else { if (!d.safe.alias) items.push(t('main.expDocShareItemNames')); if (!d.safe.money) items.push(t('main.expDocShareItemMoney')); }
            if (!(await Dashboard.confirm(t('main.expDocShareAsk'), { items, accept: t('main.expDocShareAccept') }))) return;
        }
        try {
            const res = await fetch(`${API}/${d.id}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visibility: toCompany ? 'company' : 'me', confirmShare: toCompany }) });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('share'), { code: body.code });
            toast(t(toCompany ? 'main.expDocShared' : 'main.expDocUnshared'), 'success');
        } catch (err) { toast(errText(err.code || 'EXPLAIN_FAILED'), 'error'); }
        await load();
    }
    async function remove(d) {
        if (!(await Dashboard.confirm(t(d.status === 'building' ? 'main.expDocCancelAsk' : 'main.expDocDeleteAsk'), { accept: t(d.status === 'building' ? 'main.anExplainJobCancel' : 'main.anExplainJobDelete') }))) return;
        await fetch(`${API}/${d.id}`, { method: 'DELETE', credentials: 'include' }).catch(() => null);
        await load();
    }
    box.addEventListener('click', (event) => {
        const el = (sel) => event.target.closest(sel);
        let node;
        if ((node = el('[data-exd-rebuild]'))) { const d = findDoc(node.dataset.exdRebuild); if (d && !st.busy.has(d.id)) rebuild(d); return; }
        if ((node = el('[data-exd-share]'))) { const d = findDoc(node.dataset.exdShare); if (d) share(d); return; }
        if ((node = el('[data-exd-delete]'))) { const d = findDoc(node.dataset.exdDelete); if (d) remove(d); return; }
        if ((node = el('[data-exd-history]'))) { Dashboard.openChangeHistory('explain-docs', node.dataset.exdHistory); }
    });
    paint();
    load();
    if (window.ResizeObserver) new ResizeObserver(() => { const root = box.querySelector('.exd'); if (root) root.classList.toggle('exd-compact', compactNow()); }).observe(box);
    return { reload: load, stop, docs: () => st.docs, canExplain: () => st.canExplain };
}

window.ExplainDocs = { mount, reasonText };
})();
