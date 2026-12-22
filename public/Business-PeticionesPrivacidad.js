// ---------------------------------------------------------------------------
// Configuración › Administración del negocio › Peticiones de privacidad (Privacidad y términos, Pieza 3; Daniel, 2026-12-11, decisión 5).
// Las cuentas de la compañía piden desde «Seguridad de mi cuenta» (Web y App del equipo) «una copia de mis datos» o «que eliminen mi cuenta»; aquí la administración las ve, las marca «En revisión» y las contesta por escrito (queda «Atendida»).
// No se descarga ni se borra nada solo: quien atiende hace lo que corresponda (preparar la copia, dar de baja la cuenta en Usuarios) y aquí deja dicho qué hizo. Quien pidió no contesta su propia petición.
// Rutas en server.js: GET /api/business/privacy-requests y PATCH /api/business/privacy-requests/:id. Cada cambio queda en el Registro de cambios de la tabla (clave peticiones-privacidad).
// ---------------------------------------------------------------------------
(function () {
const TABLE_KEY = 'peticiones-privacidad';
const API = '/api/business/privacy-requests';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const MAX_ANSWER = 1000;
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
let state = { me: 0, requests: [] };
let timer = null;
let overlay = null;

async function api(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', cache: 'no-store', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.message || 'request failed'); err.status = res.status; err.body = data; throw err; }
    return data;
}
const dateText = (iso) => (iso ? new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '');
const kindText = (r) => t(`main.privReqKind_${r.kind}`);
const statusText = (r) => t(`main.privReqStatus_${r.status}`);
const personText = (r) => (r.userName && r.username ? `${r.userName} (${r.username})` : (r.userName || r.username || ''));

// ---- la tabla -----------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const status = cell('colPrivReqEstado', statusText(r));
    status.dataset.status = r.status;
    const actions = document.createElement('td');
    actions.dataset.col = 'actions';
    actions.className = 'admin-table-actions';
    if (r.status !== 'done' && !r.mine) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        btn.dataset.helpKey = 'privReqAttend';
        btn.textContent = t('main.privReqAttendBtn');
        btn.addEventListener('click', () => openAttend(r));
        actions.appendChild(btn);
    } else if (r.status !== 'done' && r.mine) {
        const hint = document.createElement('span');
        hint.className = 'admin-hint';
        hint.textContent = t('main.privReqMineHint');
        actions.appendChild(hint);
    } else actions.textContent = '—';
    tr.append(
        ...SYSTEM_COLUMN_KEYS.map((key) => cell(key, r[key], 'col-system')),
        cell('colPrivReqPersona', personText(r) + (r.mine ? ` · ${t('main.privReqYou')}` : '')), cell('colPrivReqTipo', kindText(r)), status, cell('colPrivReqMensaje', r.note),
        cell('colPrivReqRespuesta', r.answer), cell('colPrivReqAtendio', r.status === 'done' ? r.answeredBy : ''), cell('colPrivReqAtendida', r.status === 'done' ? dateText(r.answeredAt) : ''), actions,
    );
    return tr;
}
function getTbody() { return document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0]; }
function ensureEmptyState() {
    const tbody = getTbody();
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll('table.data-table thead th').length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = t('main.privReqEmpty');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
const searchText = () => (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
function redraw() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const text = searchText();
    const haystack = (r) => [personText(r), kindText(r), statusText(r), r.note, r.answer, r.answeredBy, r.colSysFecha].filter(Boolean).join(' ').toLowerCase();
    const list = text ? state.requests.filter((r) => SearchSyntax.matches('contains', text, haystack(r))) : state.requests;
    list.forEach((r) => tbody.appendChild(buildRow(r)));
    if (!list.length) ensureEmptyState();
    if (Dashboard.reapplyColumnFilters) Dashboard.reapplyColumnFilters(TABLE_KEY);
}
async function refreshTable(quiet) {
    try {
        state = await api('GET', API);
        redraw();
    } catch (err) {
        console.error('Peticiones de privacidad: failed to load records', err);
        if (!quiet) Dashboard.showToast(t('main.privReqLoadError'), 'error');
    }
}

// ---- «Atender»: poner en revisión o contestar -----------------------------------------------------------------------------------------------------------
function closeAttend() { if (overlay) { overlay.remove(); overlay = null; } }
function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; }
function openAttend(r) {
    closeAttend();
    overlay = el('div', 'modal-overlay');
    const panel = el('div', 'modal-panel');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-labelledby', 'privreq-attend-title');
    const title = el('h3', null, t('main.privReqAttendTitle', { kind: kindText(r) }));
    title.id = 'privreq-attend-title';
    panel.appendChild(title);
    panel.appendChild(el('p', 'admin-hint', t('main.privReqAttendWho', { person: personText(r), date: dateText(r.createdAt) })));
    if (r.note) { const quote = el('p', 'admin-hint', `«${r.note}»`); quote.style.fontStyle = 'italic'; panel.appendChild(quote); }
    panel.appendChild(el('p', 'admin-hint', t(`main.privReqAttendHow_${r.kind}`)));
    // lo que se hará: ponerla en revisión (sigue abierta) o contestarla (queda atendida)
    const choice = el('div', 'admin-field');
    const mk = (value, key, checked) => {
        const label = el('label', 'privreq-choice');
        const input = el('input'); input.type = 'radio'; input.name = 'privreq-status'; input.value = value; input.checked = checked;
        label.append(input, el('span', null, t(key)));
        choice.appendChild(label);
        return input;
    };
    const review = r.status === 'new' ? mk('review', 'main.privReqChoiceReview', false) : null;
    const done = mk('done', 'main.privReqChoiceDone', r.status !== 'new');
    if (review) review.checked = true;
    panel.appendChild(choice);
    const field = el('div', 'admin-field privreq-field');
    const label = el('label', null, t('main.privReqAnswerLabel'));
    label.htmlFor = 'privreq-answer';
    const area = el('textarea'); area.id = 'privreq-answer'; area.rows = 5; area.maxLength = MAX_ANSWER; area.value = r.answer || '';
    area.placeholder = t('main.privReqAnswerHint');
    area.dataset.helpKey = 'privReqAnswer';
    field.append(label, area);
    panel.appendChild(field);
    const err = el('p', 'admin-hint', ''); err.hidden = true; err.setAttribute('role', 'alert'); err.style.color = 'var(--color-danger, #c0392b)';
    panel.appendChild(err);
    const actions = el('div', 'admin-form-actions');
    const save = el('button', 'btn', t('main.privReqSaveBtn')); save.type = 'button'; save.dataset.helpKey = 'privReqSave';
    const cancel = el('button', 'btn', t('main.privReqCancelBtn')); cancel.type = 'button';
    cancel.addEventListener('click', closeAttend);
    save.addEventListener('click', async () => {
        const status = done.checked ? 'done' : 'review';
        const answer = area.value.trim();
        err.hidden = true;
        if (status === 'done' && answer.length < 3) { err.textContent = t('main.privReqAnswerNeeded'); err.hidden = false; area.focus(); return; }
        save.disabled = true;
        try {
            await api('PATCH', `${API}/${r.id}`, { status, answer });
            closeAttend();
            Dashboard.showToast(t(status === 'done' ? 'main.privReqDoneToast' : 'main.privReqReviewToast'), 'success');
            await refreshTable(true);
        } catch (e) {
            save.disabled = false;
            err.textContent = e.body && e.body.message ? e.body.message : t('main.privReqSaveError');
            err.hidden = false;
        }
    });
    actions.append(save, cancel);
    panel.appendChild(actions);
    overlay.appendChild(panel);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) closeAttend(); });
    document.body.appendChild(overlay);
    area.focus();
}
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && overlay) closeAttend(); });
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', redraw);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', redraw);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await refreshTable();
        timer = setInterval(() => { if (!document.hidden && !overlay) refreshTable(true); }, 60000);
    } catch (err) {
        console.error('Peticiones de privacidad failed to initialize:', err);
    }
})();
})();
