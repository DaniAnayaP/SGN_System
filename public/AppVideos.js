// ---------------------------------------------------------------------------
// App · «Videos y guías» (Daniel, 2026-12-12): la misma pantalla de la Web (Mis clientes › Atención a clientes › Mi negocio › Videos y guías) hecha para el celular de la empresa.
// Lo que el NEGOCIO publica para SUS clientes en la pestaña «Aprender» de su app: un título, una descripción corta y el ENLACE de un video (más el de su guía, opcional). SGN NO guarda videos ni PDF: aquí solo se pega el
// enlace y el SERVIDOR lo revisa igual que en la Web (solo https, sin usuario ni IP). De cada video se ve CUÁNTAS personas lo marcaron como visto («Vistas»): un número, nunca quiénes.
//   · agregar, cambiar, ocultar o mostrar y borrar videos; cada botón es del árbol: sin su hoja se ve con candado (no escondido) y el servidor lo rechaza igual;
//   · con «Aprender» cerrado por SGN solo sale el aviso «todavía no está abierto»;
//   · TODO sirve sin internet: cada acción lleva su clave, la hora real y el idioma, queda en la cola («En cola») y se manda sola al volver la señal; si ya no valía (el video ya no existe) sale en «No se aplicó» y queda en el historial como «Sin efecto».
// Mismas rutas y reglas que la Web (/api/business/learn/*). Lo compartido (idioma, estilo, cola, avisos, candados, historial) vive en AppBizCommon.js.
// ---------------------------------------------------------------------------
(function () {
const { t, esc, showToast, el, whenText, pill, errorText, createScreen } = window.AppBiz;
const S = createScreen({
    api: '/api/business/learn', cachePrefix: 'sgn-am-learn-', recordPrefix: 'am-learn', titleKey: 'menu.cliLearn', offCode: 'LEARN_OFF',
    closedTitleKey: 'main.learnClosedTitle', closedTextKey: 'main.learnClosedText',
});
const TABLE = 'ec-learn-videos';
let view = 'list';      // 'list' | 'form' | 'history'
let form = null;        // { video | null, draft } lo que se está capturando

// --- Lo que ya se hizo pero sigue en la cola: se ve aplicado y marcado «En cola» ---------------------------------------------------------
function derived() {
    const d = S.data;
    if (!d) return null;
    const serviceName = (id) => { const s = (d.services || []).find((x) => x.id === Number(id)); return s ? s.name : ''; };
    const videos = d.videos.map((v) => ({ ...v, queued: false, removed: false }));
    S.queue.forEach((p, i) => {
        let m;
        if (p.method === 'POST' && p.rel === '/videos') {
            const b = p.body;
            videos.push({ id: `q${i}`, title: b.title || '', description: b.description || '', videoUrl: b.videoUrl || '', guideUrl: b.guideUrl || '', serviceId: b.serviceId || null, serviceName: serviceName(b.serviceId), sort: b.sort, hidden: false, views: 0, createdAt: '', queued: true, removed: false });
        } else if (p.method === 'PUT' && (m = /^\/videos\/(\d+)$/.exec(p.rel))) {
            const v = videos.find((x) => x.id === Number(m[1]));
            if (!v) return;
            v.queued = true;
            ['title', 'description', 'videoUrl', 'guideUrl', 'sort', 'hidden'].forEach((k) => { if (Object.prototype.hasOwnProperty.call(p.body, k)) v[k] = p.body[k]; });
            if (Object.prototype.hasOwnProperty.call(p.body, 'serviceId')) { v.serviceId = p.body.serviceId || null; v.serviceName = serviceName(p.body.serviceId); }
        } else if (p.method === 'DELETE' && (m = /^\/videos\/(\d+)$/.exec(p.rel))) {
            const v = videos.find((x) => x.id === Number(m[1]));
            if (v) { v.queued = true; v.removed = true; }
        }
    });
    return { videos };
}

async function run({ method, path, body, description, recordKey, doneKey }) {
    const r = await S.act({ method, path, body, description, recordKey });
    if (r.queued) { showToast(t('home.amSavedOffline')); return { ok: true, queued: true }; }
    if (!r.ok) return { ok: false, result: r };
    if (doneKey) showToast(t(doneKey));
    return { ok: true, queued: false };
}
const desc = (title, key) => `${t('menu.cliLearn')} · ${title || ''} · ${t(key)}`;
function go(next, data) { view = next; form = data || null; render(); }

async function toggleHidden(v) {
    if (!v.hidden && !window.confirm(t('main.learnHideAsk', { title: v.title }))) return;
    const out = await run({ method: 'PUT', path: `/videos/${v.id}`, body: { hidden: !v.hidden }, description: desc(v.title, v.hidden ? 'main.learnShow' : 'main.learnHide'), recordKey: `v${v.id}`, doneKey: v.hidden ? 'main.learnShown' : 'main.learnHiddenDone' });
    if (!out.ok && out.result) showToast(errorText(out.result));
    render();
}
async function remove(v) {
    if (!window.confirm(t('main.learnDeleteAsk', { title: v.title }))) return;
    const out = await run({ method: 'DELETE', path: `/videos/${v.id}`, body: {}, description: desc(v.title, 'main.learnDelete'), recordKey: `v${v.id}`, doneKey: 'main.learnDeleted' });
    if (!out.ok && out.result) showToast(errorText(out.result));
    render();
}

// --- El formulario (alta y cambio) ---------------------------------------------------------------------------------------------------------
const label = (text) => `<label class="pm-app-lbl">${esc(text)}</label>`;
function renderForm() {
    const { video, draft } = form;
    const lim = S.data.limits;
    S.titleEl.textContent = t(video ? 'main.learnFormEditTitle' : 'main.learnFormNewTitle');
    const options = [`<option value="">${esc(t('main.learnNoService'))}</option>`].concat((S.data.services || []).map((s) => `<option value="${esc(s.id)}"${String(draft.serviceId) === String(s.id) ? ' selected' : ''}>${esc(s.name)}</option>`)).join('');
    const box = el('div', 'pm-app-card');
    box.innerHTML = `${label(t('main.learnFldTitle', { max: lim.title }))}<input class="pm-app-input" type="text" id="am-v-title" maxlength="${esc(lim.title)}" autocomplete="off" value="${esc(draft.title)}">
        ${label(t('main.learnFldDesc', { max: lim.description }))}<textarea class="pm-app-input" id="am-v-desc" rows="3" maxlength="${esc(lim.description)}">${esc(draft.description)}</textarea>
        ${label(t('main.learnFldVideo'))}<input class="pm-app-input" type="text" id="am-v-video" inputmode="url" maxlength="${esc(lim.url)}" autocomplete="off" spellcheck="false" placeholder="https://" value="${esc(draft.videoUrl)}">
        ${label(t('main.learnFldGuide'))}<input class="pm-app-input" type="text" id="am-v-guide" inputmode="url" maxlength="${esc(lim.url)}" autocomplete="off" spellcheck="false" placeholder="https://" value="${esc(draft.guideUrl)}">
        <p class="pm-app-note">${esc(t('main.learnLinkHint'))}</p>
        ${label(t('main.learnFldService'))}<select class="pm-app-input" id="am-v-service">${options}</select>
        ${label(t('main.learnFldOrder'))}<input class="pm-app-input" type="text" id="am-v-sort" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(draft.sort)}">`;
    const err = el('p', 'pm-app-note am-error', ''); err.hidden = true; err.setAttribute('role', 'alert');
    box.appendChild(err);
    // lo escrito sobrevive a repintar la pantalla (por ejemplo cuando llega o se va la señal)
    const keep = () => { draft.title = box.querySelector('#am-v-title').value; draft.description = box.querySelector('#am-v-desc').value; draft.videoUrl = box.querySelector('#am-v-video').value; draft.guideUrl = box.querySelector('#am-v-guide').value; draft.serviceId = box.querySelector('#am-v-service').value; draft.sort = box.querySelector('#am-v-sort').value; };
    box.addEventListener('input', keep); box.addEventListener('change', keep);
    const two = el('div', 'pm-app-two');
    two.append(
        S.button({ icon: 'bx-check', label: t('main.learnSave'), allowed: true, onClick: async () => {
            keep();
            const serviceId = draft.serviceId === '' ? null : Number(draft.serviceId);
            const body = { title: draft.title, description: draft.description, videoUrl: draft.videoUrl.trim(), guideUrl: draft.guideUrl.trim(), serviceId, sort: draft.sort };
            const out = video
                ? await run({ method: 'PUT', path: `/videos/${video.id}`, body, description: desc(draft.title, 'main.learnEdit'), recordKey: `v${video.id}`, doneKey: 'main.learnSaved' })
                : await run({ method: 'POST', path: '/videos', body, description: desc(draft.title, 'main.learnNew'), recordKey: 'new', doneKey: 'main.learnSaved' });
            if (out.ok) { go('list'); return; }
            if (out.result && out.result.body && out.result.body.code === 'LEARN_OFF') { go('list'); return; }
            err.textContent = out.result ? errorText(out.result) : ''; err.hidden = !err.textContent;
        } }),
        S.button({ icon: 'bx-x', label: t('main.cliCancelDialog'), allowed: true, secondary: true, onClick: () => go('list') }),
    );
    box.appendChild(two);
    S.bodyEl.appendChild(box);
}
const emptyDraft = () => ({ title: '', description: '', videoUrl: '', guideUrl: '', serviceId: '', sort: '0' });
const draftOf = (v) => ({ title: v.title, description: v.description || '', videoUrl: v.videoUrl, guideUrl: v.guideUrl || '', serviceId: v.serviceId === null || v.serviceId === undefined ? '' : String(v.serviceId), sort: String(v.sort) });

// --- La lista ---------------------------------------------------------------------------------------------------------------------------
const stateText = (v) => t(v.hidden ? 'main.learnStHidden' : 'main.learnStVisible');
function link(href, text) {
    // solo se pinta como enlace lo que empieza con https:// (el servidor ya lo revisó al guardarlo)
    return /^https:\/\//i.test(href) ? `<a class="am-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i class="bx bx-link-external" aria-hidden="true"></i> ${esc(text)}</a>` : '';
}
function videoCard(v) {
    const pills = [pill(v.hidden ? 'am-pill-off' : 'ag-st-confirmed', v.removed ? t('home.amWillRemove') : stateText(v))];
    if (v.queued) pills.push(pill('pm-app-pill-queued', t('home.agInQueue')));
    const c = el('div', 'pm-app-card');
    const rows = [
        [t('main.colLearnService'), v.serviceName || t('main.learnNoService')], [t('main.colLearnOrder'), v.sort], [t('main.colLearnViews'), v.queued && !v.createdAt ? '—' : v.views], v.createdAt ? [t('main.colLearnCreated'), whenText(v.createdAt)] : null,
    ].filter(Boolean);
    c.innerHTML = `<div class="pm-app-line"><div class="pm-app-line-main"><p>${esc(v.title)}</p></div><span class="inc-app-pills">${pills.join('')}</span></div>
        ${v.description ? `<p class="pm-app-note">${esc(v.description)}</p>` : ''}
        <div class="pm-app-meta pm-app-meta-flat">${rows.map(([k, val]) => `<div><span>${esc(k)}</span><b>${esc(val)}</b></div>`).join('')}</div>
        <div class="am-links">${link(v.videoUrl, t('home.amVidOpen'))}${link(v.guideUrl, t('home.amVidGuide'))}</div>`;
    const ab = S.ab; const btns = [];
    if (!v.queued) {
        btns.push(S.button({ helpKey: 'learnEdit', icon: 'bx-edit', label: t('main.learnEdit'), allowed: ab.canEdit, onClick: () => go('form', { video: v, draft: draftOf(v) }) }));
        btns.push(S.button({ helpKey: 'learnHide', icon: v.hidden ? 'bx-show' : 'bx-hide', label: t(v.hidden ? 'main.learnShow' : 'main.learnHide'), allowed: ab.canEdit, secondary: true, onClick: () => toggleHidden(v) }));
        btns.push(S.button({ helpKey: 'learnDelete', icon: 'bx-trash', label: t('main.learnDelete'), allowed: ab.canDelete, secondary: true, onClick: () => remove(v) }));
        btns.push(S.button({ helpKey: 'changeHistory', icon: 'bx-history', label: t('home.amHistory'), allowed: true, secondary: true, onClick: () => { view = 'history'; form = { id: v.id, label: v.title }; return S.history(TABLE, v.id, v.title); } }));
    }
    const row = el('div', 'am-actions'); btns.forEach((b) => row.appendChild(b)); c.appendChild(row);
    return c;
}
function renderList() {
    S.titleEl.textContent = t('menu.cliLearn');
    S.banners();
    if (S.gate()) return;
    const d = derived();
    if (!d) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); return; }
    S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.learnSettingsLine', { n: S.data.videos.length, max: S.data.limits.maxVideos }))));
    S.bodyEl.appendChild(S.button({ helpKey: 'learnNew', icon: 'bx-plus', label: t('main.learnNew'), allowed: S.ab.canAdd, onClick: () => go('form', { video: null, draft: emptyDraft() }) }));
    if (!d.videos.length) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.learnEmpty')))); return; }
    d.videos.forEach((v) => S.bodyEl.appendChild(videoCard(v)));
}
function render() {
    S.bodyEl.innerHTML = '';
    if (S.mode !== 'ok' || !S.data) view = 'list';
    if (view === 'form' && form) renderForm();
    else if (view === 'history' && form) S.history(TABLE, form.id, form.label);
    else { view = 'list'; renderList(); }
}
S.onBack = () => { if (view !== 'list') { view = 'list'; form = null; render(); return true; } return false; };
S.boot(render);
})();
