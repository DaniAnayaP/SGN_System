// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Fechas especiales (Daniel, 2026-12-16; Pieza 4 de «Servicios con encabezado festivo»).
// El NEGOCIO programa SUS fechas (una promoción, un cierre, una celebración suya) para las personas que lo tienen como aliado en la app «Mi cartera»: salen en la tarjeta del negocio y al abrirlo (apartado «Mis aliados»).
// Lo que puede hacer lo manda el PLAN del negocio (SGN › Fechas especiales › «Permisos de aliados»): cuántas al mes y a la vez, qué plantillas, si lleva su logo, si SGN las aprueba siempre o solo la primera vez. Con los límites en blanco no puede crear nada.
// Una tabla estándar (ec-fechas, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// Rutas en endDatesAlliesRoutes.js (/api/business/ally-dates/*). Aquí no se cobra ni se promete un precio: es un aviso.
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/ally-dates';
const TV = { table: 'ec-fechas', group: 'menu.cliDates', columns: ['colDateTitle', 'colDateWindow', 'colDateRepeat', 'colDateStyle', 'colDateState', 'colDateNote', 'colDateCreated'] };
const st = { ab: {}, data: null, text: '' };
const $ = (id) => document.getElementById(id);
const isEn = () => localStorage.getItem('lang') === 'en';
// El servidor dice sus mensajes en el idioma que se le pida (lang=en); la Web de siempre no lo manda y todo sale en español
const withLang = (body) => (isEn() ? { ...(body || {}), lang: 'en' } : body);
const langQ = () => (isEn() ? '?lang=en' : '');
// «2026-12-15 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
// «2026-12-15» → «15 dic 2026» (la fecha ya viene en la zona de México: se escribe tal cual)
const shortDay = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(C.lang(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const titleOf = (d) => (isEn() && d.texts.en.title ? d.texts.en.title : d.texts.es.title);
const capText = (v) => (v === 'unlimited' ? t('main.dateCapUnlimited') : v === null ? t('main.dateCapBlank') : String(v));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTable(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTable(); });
    } catch (err) {
        console.error('Fechas: failed to initialize', err);
    }
})();

async function load() {
    try {
        apply(await C.api('GET', `${API}/overview`));
    } catch (err) {
        console.error('Fechas: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? errText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    drawSummary(); drawTable(); mountButtons();
}
const errText = (err) => (err && err.body && err.body.message) || t('main.cliSaveError');
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.dateNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
const STATE_KEY = { draft: 'main.dateStDraft', pending: 'main.dateStPending', changes: 'main.dateStChanges', active: 'main.dateStActive', scheduled: 'main.dateStScheduled', ended: 'main.dateStEnded' };
const STATE_CHIP = { draft: 'cli-chip-off', pending: 'cli-chip-pending', changes: 'cli-chip-pending', active: 'cli-chip-on', scheduled: 'cli-chip-pending', ended: 'cli-chip-off' };
const stateText = (d) => t(STATE_KEY[d.state] || STATE_KEY.draft);
const styleText = (id) => t(`main.dateStyle_${id}`);
const repeatText = (d) => t(d.repeat === 'yearly' ? 'main.dateRepeatYearly' : 'main.dateRepeatOnce');
const windowText = (d) => (d.startDate === d.endDate ? shortDay(d.startDate) : t('main.dateFromTo', { from: shortDay(d.startDate), to: shortDay(d.endDate) }));
// Lo que SGN dijo (si pidió cambios) o cómo quedó (si se programó sola)
const noteText = (d) => (d.state === 'changes' ? d.reviewNote : d.state === 'pending' ? t('main.dateNotePending') : '');

function drawSummary() {
    const d = st.data; const box = $('date-summary'); const warn = $('date-blocked');
    const p = d.perms;
    box.textContent = t('main.dateSummary', {
        plan: d.plan || t('main.dateNoPlan'), month: d.usage.month, monthMax: capText(p.dates), active: d.usage.active, activeMax: capText(p.active),
        approval: t(p.approval === 'first' ? 'main.dateApprovalFirst' : 'main.dateApprovalAlways'), logo: t(p.logo ? 'main.dateYes' : 'main.dateNo'), global: t(p.global ? 'main.dateYes' : 'main.dateNo'),
    });
    if (d.blocked) { warn.textContent = t(`main.dateBlocked_${d.blocked}`); warn.hidden = false; } else { warn.hidden = true; warn.textContent = ''; }
}

function drawTable() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const rows = d.dates.filter((x) => matches(st.text, titleOf(x), stateText(x), styleText(x.style), x.reviewNote)).map((x) => {
        const editable = x.state === 'draft' || x.state === 'changes';
        const withdrawable = x.state === 'pending' || x.state === 'active' || x.state === 'scheduled';
        const actions = [
            actionBtn('bx-edit', t('main.dateEdit'), 'dateEdit', ab.canEdit && editable, () => openForm(x)),
            editable ? actionBtn('bx-send', t('main.dateSend'), 'dateSend', ab.canSend, () => submit(x))
                : actionBtn('bx-undo', t('main.dateWithdraw'), 'dateWithdraw', ab.canSend && withdrawable, () => withdraw(x)),
            actionBtn('bx-trash', t('main.dateDelete'), 'dateDelete', ab.canDelete && x.state !== 'active' && x.state !== 'scheduled', () => remove(x)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, x.id)),
        ];
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colDateState';
        stateTd.appendChild(C.chip(STATE_CHIP[x.state] || 'cli-chip-off', stateText(x)));
        const titleTd = C.cell('colDateTitle', titleOf(x)); if (x.texts.es.explain) titleTd.title = x.texts.es.explain;
        return {
            record: x, actions,
            cells: [titleTd, C.cell('colDateWindow', windowText(x)), C.cell('colDateRepeat', repeatText(x)), C.cell('colDateStyle', styleText(x.style)), stateTd, C.cell('colDateNote', noteText(x)), C.cell('colDateCreated', whenText(x.createdAt))],
        };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.dateEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.dates.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.dateTitle')}` });
}
function mountButtons() {
    C.mountNewButton(TV.table, 'date-new', 'main.dateNew', 'dateNew', () => openForm(null));
    const btn = $('date-new');
    if (!btn) return;
    const can = st.ab.canAdd && st.data.canCreate;
    btn.disabled = !can; btn.title = !st.ab.canAdd ? lockedTitle() : (st.data.canCreate ? '' : t(`main.dateBlocked_${st.data.blocked}`));
}

// Lo que sale en un toast cuando algo falla: el mensaje del servidor en el idioma de la pantalla
const fail = (err) => Dashboard.showToast(errText(err), 'error');
async function send(method, path, body, doneKey) {
    try {
        const out = await C.api(method, `${API}${path}${body === undefined ? langQ() : ''}`, withLang(body));
        apply(out);
        if (doneKey) Dashboard.showToast(t(typeof doneKey === 'function' ? doneKey(out) : doneKey), 'success');
        return true;
    } catch (err) {
        fail(err);
        return false;
    }
}

// ---- alta y cambio de una fecha ----
// Una plantilla = un cuadrito con sus colores; solo las que el plan permite se pueden escoger
function styleChoices(selected) {
    const d = st.data;
    return d.styles.map((s) => `<label class="date-style ${s.allowed ? '' : 'is-off'}"><input type="radio" name="date-f-style" value="${esc(s.id)}" ${selected === s.id ? 'checked' : ''} ${s.allowed || selected === s.id ? '' : 'disabled'}>
        <span class="date-style-chip" style="background:${esc(s.bg)};color:${esc(s.accent)}">Aa</span><span class="date-style-name">${esc(styleText(s.id))}${s.allowed ? '' : ` · ${esc(t('main.dateStyleNotInPlan'))}`}</span></label>`).join('');
}
function openForm(row) {
    const d = st.data; const isEdit = !!row;
    const tx = isEdit ? row.texts : { es: { title: '', subtitle: '', button: '', explain: '' }, en: { title: '', subtitle: '', button: '', explain: '' } };
    const firstAllowed = (d.styles.find((s) => s.allowed) || {}).id || '';
    const style = isEdit ? row.style : firstAllowed;
    const blocks = isEdit ? row.blocks : { counter: true, share: true };
    const repeat = isEdit ? row.repeat : 'once';
    const approvalNote = d.perms.approval === 'first' ? t('main.dateFormApprovalFirst') : t('main.dateFormApprovalAlways');
    C.modal(`<h3>${esc(t(isEdit ? 'main.dateFormEditTitle' : 'main.dateFormNewTitle'))}</h3>
        ${isEdit && row.state === 'changes' ? `<p class="admin-hint date-sgn-note"><b>${esc(t('main.dateSgnAsked'))}</b> ${esc(row.reviewNote)}</p>` : ''}
        <label for="date-f-title">${esc(t('main.dateFldTitle', { max: 60 }))}</label>
        <input type="text" id="date-f-title" maxlength="60" autocomplete="off" value="${esc(tx.es.title)}">
        <label for="date-f-title-en">${esc(t('main.dateFldTitleEn'))}</label>
        <input type="text" id="date-f-title-en" maxlength="60" autocomplete="off" value="${esc(tx.en.title)}">
        <label for="date-f-subtitle">${esc(t('main.dateFldSubtitle', { max: 80 }))}</label>
        <input type="text" id="date-f-subtitle" maxlength="80" autocomplete="off" value="${esc(tx.es.subtitle)}">
        <label for="date-f-explain">${esc(t('main.dateFldExplain', { max: 600 }))}</label>
        <textarea id="date-f-explain" rows="3" maxlength="600">${esc(tx.es.explain)}</textarea>
        <label for="date-f-button">${esc(t('main.dateFldButton', { max: 24 }))}</label>
        <input type="text" id="date-f-button" maxlength="24" autocomplete="off" value="${esc(tx.es.button)}">
        <div class="date-row">
            <div><label for="date-f-from">${esc(t('main.dateFldFrom'))}</label><input type="date" id="date-f-from" value="${esc(isEdit ? row.startDate : d.today)}"></div>
            <div><label for="date-f-to">${esc(t('main.dateFldTo'))}</label><input type="date" id="date-f-to" value="${esc(isEdit ? row.endDate : d.today)}"></div>
        </div>
        <label for="date-f-repeat">${esc(t('main.dateFldRepeat'))}</label>
        <select id="date-f-repeat"><option value="once" ${repeat === 'once' ? 'selected' : ''}>${esc(t('main.dateRepeatOnce'))}</option><option value="yearly" ${repeat === 'yearly' ? 'selected' : ''}>${esc(t('main.dateRepeatYearly'))}</option></select>
        <fieldset class="date-styles"><legend>${esc(t('main.dateFldStyle'))}</legend><div class="date-styles-row">${styleChoices(style)}</div></fieldset>
        <label class="date-check"><input type="checkbox" id="date-f-counter" ${blocks.counter ? 'checked' : ''}><span>${esc(t('main.dateFldCounter'))}</span></label>
        <label class="date-check"><input type="checkbox" id="date-f-share" ${blocks.share ? 'checked' : ''}><span>${esc(t('main.dateFldShare'))}</span></label>
        <p class="admin-hint">${esc(approvalNote)}</p>
        <p class="admin-error" id="date-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.dateSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#date-f-error');
        const val = (id) => overlay.querySelector(id).value;
        go.addEventListener('click', async () => {
            err.hidden = true;
            const picked = overlay.querySelector('input[name="date-f-style"]:checked');
            const body = {
                startDate: val('#date-f-from'), endDate: val('#date-f-to') || val('#date-f-from'), repeat: val('#date-f-repeat'), style: picked ? picked.value : '',
                texts: { es: { title: val('#date-f-title').trim(), subtitle: val('#date-f-subtitle').trim(), button: val('#date-f-button').trim(), explain: val('#date-f-explain').trim() }, en: { title: val('#date-f-title-en').trim(), subtitle: '', button: '', explain: '' } },
                blocks: { counter: overlay.querySelector('#date-f-counter').checked, share: overlay.querySelector('#date-f-share').checked },
            };
            go.disabled = true;
            try {
                apply(isEdit ? await C.api('PUT', `${API}/${row.id}`, withLang(body)) : await C.api('POST', API, withLang(body)));
                close(); Dashboard.showToast(t('main.dateSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                err.textContent = errText(e); err.hidden = false;
            }
        });
        overlay.querySelector('#date-f-title').focus();
    });
}
async function submit(x) {
    if (!(await Dashboard.confirm(t(st.data.perms.approval === 'first' && st.data.dates.some((y) => y.id !== x.id && y.review === 'approved') ? 'main.dateSendAskAuto' : 'main.dateSendAsk', { title: titleOf(x) })))) return;
    await send('POST', `/${x.id}/submit`, undefined, (out) => (out.auto ? 'main.dateSentAuto' : 'main.dateSent'));
}
async function withdraw(x) {
    if (!(await Dashboard.confirm(t('main.dateWithdrawAsk', { title: titleOf(x) })))) return;
    await send('POST', `/${x.id}/withdraw`, undefined, 'main.dateWithdrawn');
}
async function remove(x) {
    if (!(await Dashboard.confirm(t('main.dateDeleteAsk', { title: titleOf(x) })))) return;
    await send('DELETE', `/${x.id}`, undefined, 'main.dateDeleted');
}
})();
