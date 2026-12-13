// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Videos y guías (Daniel, 2026-12-12; «Aprender» de Mi cartera, pieza 3).
// Lo que el NEGOCIO publica para SUS clientes en la pestaña «Aprender» de su app: un título, una descripción corta y el ENLACE de un video (más el de su guía, opcional). SGN NO guarda videos ni PDF: el video vive en el sitio
// donde el negocio ya lo tiene y aquí solo se pega el enlace (el servidor lo revisa: solo https, sin usuario ni IP). De cada video el negocio ve CUÁNTAS personas lo marcaron como visto: un número, nunca quiénes.
// Una tabla estándar (ec-learn-videos, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// Rutas en endLearnBusinessRoutes.js (/api/business/learn/*). Con «Aprender» cerrado por SGN el servidor contesta 403 LEARN_OFF y aquí solo se ve el aviso.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/learn';
const TV = { table: 'ec-learn-videos', group: 'menu.cliLearn', columns: ['colLearnTitle', 'colLearnService', 'colLearnVideoUrl', 'colLearnGuideUrl', 'colLearnOrder', 'colLearnState', 'colLearnViews', 'colLearnCreated'] };
const st = { ab: {}, data: null, text: '', closed: false };
const $ = (id) => document.getElementById(id);
// «2026-12-12 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTable(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTable(); });
    } catch (err) {
        console.error('Videos y guías: failed to initialize', err);
    }
})();

function setClosed(closed) {
    st.closed = closed;
    $('learn-closed').hidden = !closed;
    $('learn-body').hidden = closed;
}
async function load() {
    try {
        apply(await C.api('GET', `${API}/overview`));
    } catch (err) {
        if (err && err.body && err.body.code === 'LEARN_OFF') { setClosed(true); return; }
        console.error('Videos y guías: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    setClosed(false);
    $('learn-settings-line').textContent = t('main.learnSettingsLine', { n: body.videos.length, max: body.limits.maxVideos });
    drawTable(); mountButtons();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.learnNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
// Un enlace se pinta como enlace solo si es https:// (el servidor ya lo revisó al guardarlo)
function linkCell(col, url) {
    const td = document.createElement('td'); td.dataset.col = col;
    if (!url) { td.textContent = '—'; return td; }
    if (/^https:\/\//i.test(url)) {
        const a = document.createElement('a');
        a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = url;
        td.appendChild(a);
    } else td.textContent = url;
    return td;
}
const stateText = (v) => t(v.hidden ? 'main.learnStHidden' : 'main.learnStVisible');

function drawTable() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const rows = d.videos.filter((v) => matches(st.text, v.title, v.serviceName, stateText(v))).map((v) => {
        const actions = [
            actionBtn('bx-edit', t('main.learnEdit'), 'learnEdit', ab.canEdit, () => openForm(v)),
            actionBtn(v.hidden ? 'bx-show' : 'bx-hide', t(v.hidden ? 'main.learnShow' : 'main.learnHide'), 'learnHide', ab.canEdit, () => toggleHidden(v)),
            actionBtn('bx-trash', t('main.learnDelete'), 'learnDelete', ab.canDelete, () => remove(v)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, v.id)),
        ];
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colLearnState';
        stateTd.appendChild(C.chip(v.hidden ? 'cli-chip-off' : 'cli-chip-confirmed', stateText(v)));
        return {
            record: v, actions,
            cells: [C.cell('colLearnTitle', v.title), C.cell('colLearnService', v.serviceName || t('main.learnNoService')), linkCell('colLearnVideoUrl', v.videoUrl), linkCell('colLearnGuideUrl', v.guideUrl), C.cell('colLearnOrder', v.sort),
                stateTd, C.cell('colLearnViews', v.views), C.cell('colLearnCreated', whenText(v.createdAt))],
        };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.learnEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.videos.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.learnTitle')}` });
}
function mountButtons() {
    C.mountNewButton(TV.table, 'learn-new', 'main.learnNew', 'learnNew', () => openForm(null));
    const btn = $('learn-new');
    if (btn) { btn.disabled = !st.ab.canAdd; btn.title = st.ab.canAdd ? '' : lockedTitle(); }
}

// Lo que sale en un toast cuando algo falla: el código del servidor en el idioma de la pantalla
const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        apply(await C.api(method, `${API}${path}`, body));
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) {
        if (err && err.body && err.body.code === 'LEARN_OFF') { setClosed(true); return false; }
        fail(err);
        return false;
    }
}

// ---- alta y cambio de un video ----
function openForm(video) {
    const d = st.data;
    const lim = d.limits;
    const isEdit = !!video;
    const options = [`<option value="">${esc(t('main.learnNoService'))}</option>`].concat(d.services.map((s) => `<option value="${esc(s.id)}" ${isEdit && video.serviceId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`)).join('');
    C.modal(`<h3>${esc(t(isEdit ? 'main.learnFormEditTitle' : 'main.learnFormNewTitle'))}</h3>
        <label for="learn-f-title">${esc(t('main.learnFldTitle', { max: lim.title }))}</label>
        <input type="text" id="learn-f-title" maxlength="${esc(lim.title)}" autocomplete="off" value="${esc(isEdit ? video.title : '')}">
        <label for="learn-f-desc">${esc(t('main.learnFldDesc', { max: lim.description }))}</label>
        <textarea id="learn-f-desc" rows="3" maxlength="${esc(lim.description)}">${esc(isEdit ? video.description : '')}</textarea>
        <label for="learn-f-video">${esc(t('main.learnFldVideo'))}</label>
        <input type="text" id="learn-f-video" inputmode="url" maxlength="${esc(lim.url)}" autocomplete="off" spellcheck="false" placeholder="https://" value="${esc(isEdit ? video.videoUrl : '')}">
        <label for="learn-f-guide">${esc(t('main.learnFldGuide'))}</label>
        <input type="text" id="learn-f-guide" inputmode="url" maxlength="${esc(lim.url)}" autocomplete="off" spellcheck="false" placeholder="https://" value="${esc(isEdit ? video.guideUrl : '')}">
        <p class="admin-hint">${esc(t('main.learnLinkHint'))}</p>
        <label for="learn-f-service">${esc(t('main.learnFldService'))}</label>
        <select id="learn-f-service">${options}</select>
        <label for="learn-f-sort">${esc(t('main.learnFldOrder'))}</label>
        <input type="text" id="learn-f-sort" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(isEdit ? video.sort : 0)}">
        <p class="admin-error" id="learn-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.learnSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#learn-f-error');
        const val = (id) => overlay.querySelector(id).value;
        go.addEventListener('click', async () => {
            err.hidden = true;
            const serviceId = val('#learn-f-service');
            const body = { title: val('#learn-f-title'), description: val('#learn-f-desc'), videoUrl: val('#learn-f-video').trim(), guideUrl: val('#learn-f-guide').trim(), serviceId: serviceId === '' ? null : Number(serviceId), sort: val('#learn-f-sort').trim() };
            go.disabled = true;
            try {
                apply(isEdit ? await C.api('PUT', `${API}/videos/${video.id}`, body) : await C.api('POST', `${API}/videos`, body));
                close(); Dashboard.showToast(t('main.learnSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                if (e && e.body && e.body.code === 'LEARN_OFF') { close(); setClosed(true); return; }
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
        overlay.querySelector('#learn-f-title').focus();
    });
}
async function toggleHidden(v) {
    if (!v.hidden && !(await Dashboard.confirm(t('main.learnHideAsk', { title: v.title })))) return;
    await send('PUT', `/videos/${v.id}`, { hidden: !v.hidden }, v.hidden ? 'main.learnShown' : 'main.learnHiddenDone');
}
async function remove(v) {
    if (!(await Dashboard.confirm(t('main.learnDeleteAsk', { title: v.title })))) return;
    await send('DELETE', `/videos/${v.id}`, undefined, 'main.learnDeleted');
}
})();
