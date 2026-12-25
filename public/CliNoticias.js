// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Noticias (Daniel, 2026-12-24: «También los negocios!»).
// El NEGOCIO escribe lo que quiere contarles a sus aliados en la app «Umbral» (pestaña «Novedades»): título, texto, desde y hasta qué día, y quién la ve (solo sus aliados o también Descubre).
// Es texto y nada más (sin fotos ni enlaces). Una tabla estándar (ec-noticias, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// Rutas en endBizNewsRoutes.js (/api/business/news/*). Tope fijo de 20 por negocio.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/news';
const TV = { table: 'ec-noticias', group: 'menu.cliNews', columns: ['colBizNewsTitle', 'colBizNewsBody', 'colBizNewsValidity', 'colBizNewsAudience', 'colBizNewsState', 'colBizNewsCreated'] };
const st = { ab: {}, data: null, text: '' };
const $ = (id) => document.getElementById(id);
// «2026-12-24 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
// «2026-12-24» → «24 dic 2026» (la fecha ya viene en la zona del negocio: se escribe tal cual)
const shortDay = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(C.lang(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTable(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTable(); });
    } catch (err) {
        console.error('Noticias: failed to initialize', err);
    }
})();

async function load() {
    try {
        apply(await C.api('GET', `${API}/overview`));
    } catch (err) {
        console.error('Noticias: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    $('news-settings-line').textContent = t('main.bizNewsSettingsLine', { n: body.news.length, max: body.limits.maxNews });
    drawTable(); mountButtons();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.bizNewsNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
const STATE_KEY = { active: 'main.bizNewsStActive', scheduled: 'main.bizNewsStScheduled', expired: 'main.bizNewsStExpired', hidden: 'main.bizNewsStHidden', retired: 'main.bizNewsStRetired' };
const STATE_CHIP = { active: 'cli-chip-on', scheduled: 'cli-chip-pending', expired: 'cli-chip-off', hidden: 'cli-chip-off', retired: 'cli-chip-off' };
const stateText = (n) => t(STATE_KEY[n.state] || STATE_KEY.hidden);
const audienceText = (n) => t(n.audience === 'discover' ? 'main.bizNewsAudDiscover' : 'main.bizNewsAudAllies');
const validityText = (n) => (n.to ? t('main.bizNewsFromTo', { from: shortDay(n.from), to: shortDay(n.to) }) : t('main.bizNewsFromOn', { from: shortDay(n.from) }));
// En la tabla, el texto largo se recorta; completo queda en el título de la celda
const excerpt = (body) => { const one = String(body || '').replace(/\s+/g, ' ').trim(); return one.length > 70 ? `${one.slice(0, 69)}…` : one; };

function drawTable() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const rows = d.news.filter((n) => matches(st.text, n.title, n.body, stateText(n), audienceText(n))).map((n) => {
        const actions = [
            actionBtn('bx-edit', t('main.bizNewsEdit'), 'bizNewsEdit', ab.canEdit, () => openForm(n)),
            actionBtn(n.hidden ? 'bx-show' : 'bx-hide', t(n.hidden ? 'main.bizNewsShow' : 'main.bizNewsHide'), 'bizNewsHide', ab.canEdit, () => toggleHidden(n)),
            actionBtn('bx-trash', t('main.bizNewsDelete'), 'bizNewsDelete', ab.canDelete, () => remove(n)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, n.id)),
        ];
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colBizNewsState';
        stateTd.appendChild(C.chip(STATE_CHIP[n.state] || 'cli-chip-off', stateText(n)));
        const bodyTd = C.cell('colBizNewsBody', excerpt(n.body)); bodyTd.title = n.body;
        return {
            record: n, actions,
            cells: [C.cell('colBizNewsTitle', n.title), bodyTd, C.cell('colBizNewsValidity', validityText(n)), C.cell('colBizNewsAudience', audienceText(n)), stateTd, C.cell('colBizNewsCreated', whenText(n.createdAt))],
        };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.bizNewsEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.news.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.bizNewsTitle')}` });
}
function mountButtons() {
    C.mountNewButton(TV.table, 'news-new', 'main.bizNewsNew', 'bizNewsNew', () => openForm(null));
    const btn = $('news-new');
    if (btn) { btn.disabled = !st.ab.canAdd; btn.title = st.ab.canAdd ? '' : lockedTitle(); }
}

const fail = (err) => Dashboard.showToast(C.errorText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        apply(await C.api(method, `${API}${path}`, body));
        if (doneKey) Dashboard.showToast(t(doneKey), 'success');
        return true;
    } catch (err) {
        fail(err);
        return false;
    }
}

// ---- alta y cambio de una noticia ----
function openForm(item) {
    const d = st.data; const lim = d.limits; const isEdit = !!item;
    const audience = isEdit ? item.audience : 'allies';
    C.modal(`<h3>${esc(t(isEdit ? 'main.bizNewsFormEditTitle' : 'main.bizNewsFormNewTitle'))}</h3>
        <label for="news-f-title">${esc(t('main.bizNewsFldTitle', { max: lim.titleMax }))}</label>
        <input type="text" id="news-f-title" maxlength="${esc(lim.titleMax)}" autocomplete="off" value="${esc(isEdit ? item.title : '')}">
        <label for="news-f-body">${esc(t('main.bizNewsFldBody', { max: lim.bodyMax }))}</label>
        <textarea id="news-f-body" rows="5" maxlength="${esc(lim.bodyMax)}">${esc(isEdit ? item.body : '')}</textarea>
        <div class="offer-row">
            <div><label for="news-f-from">${esc(t('main.bizNewsFldFrom'))}</label><input type="date" id="news-f-from" value="${esc(isEdit ? item.from : d.today)}"></div>
            <div><label for="news-f-to">${esc(t('main.bizNewsFldTo'))}</label><input type="date" id="news-f-to" value="${esc(isEdit ? item.to : '')}"></div>
        </div>
        <label for="news-f-audience">${esc(t('main.bizNewsFldAudience'))}</label>
        <select id="news-f-audience"><option value="allies" ${audience === 'allies' ? 'selected' : ''}>${esc(t('main.bizNewsAudAllies'))}</option><option value="discover" ${audience === 'discover' ? 'selected' : ''} ${d.listed || audience === 'discover' ? '' : 'disabled'}>${esc(t('main.bizNewsAudDiscover'))}${d.listed ? '' : ` · ${esc(t('main.bizNewsAudNeedsListed'))}`}</option></select>
        <p class="admin-hint">${esc(t('main.bizNewsLegal'))}</p>
        <p class="admin-error" id="news-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.bizNewsSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#news-f-error');
        const val = (id) => overlay.querySelector(id).value;
        go.addEventListener('click', async () => {
            err.hidden = true;
            const next = { title: val('#news-f-title'), body: val('#news-f-body'), from: val('#news-f-from'), to: val('#news-f-to'), audience: val('#news-f-audience') };
            let body = next;
            // Al editar solo se manda lo que cambió
            if (isEdit) {
                body = {};
                Object.keys(next).forEach((k) => { if (next[k] !== item[k]) body[k] = next[k]; });
                if (!Object.keys(body).length) { close(); return; }
            }
            go.disabled = true;
            try {
                apply(isEdit ? await C.api('PUT', `${API}/${item.id}`, body) : await C.api('POST', API, body));
                close(); Dashboard.showToast(t('main.bizNewsSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
        overlay.querySelector('#news-f-title').focus();
    });
}
async function toggleHidden(n) {
    if (!n.hidden && !(await Dashboard.confirm(t('main.bizNewsHideAsk', { title: n.title })))) return;
    await send('PUT', `/${n.id}`, { hidden: !n.hidden }, n.hidden ? 'main.bizNewsShown' : 'main.bizNewsHiddenDone');
}
async function remove(n) {
    if (!(await Dashboard.confirm(t('main.bizNewsDeleteAsk', { title: n.title })))) return;
    await send('DELETE', `/${n.id}`, undefined, 'main.bizNewsDeleted');
}
})();
