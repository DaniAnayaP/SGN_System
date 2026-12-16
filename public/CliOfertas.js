// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mi negocio › Ofertas (Daniel, 2026-12-15; «Ofertas de mis aliados» de Mi cartera).
// El NEGOCIO le pone SU PROPIO PRECIO a uno de sus servicios para las personas que son sus aliados en la app «Mi cartera»: un monto fijo MENOR al normal (0 = gratis), desde qué día y hasta cuál, en qué días de la semana,
// si vale una sola vez por persona y cuántas citas caben en total. Ese precio es el que queda en la cita; aquí no se cobra ni se guardan tarjetas (se paga en el negocio). De cada oferta el negocio ve CUÁNTAS citas se pidieron: un número, nunca quiénes.
// Una tabla estándar (ec-ofertas, con Control Interno); cada cambio queda en su historial. Los botones son del árbol (abilities): sin su hoja se ven bloqueados y el servidor los rechaza igual.
// Rutas en endOffersBusinessRoutes.js (/api/business/offers/*). Sin interruptor de SGN: las ofertas nacen prendidas (tope fijo de 20 por negocio).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t, esc } = C;
const API = '/api/business/offers';
const TV = { table: 'ec-ofertas', group: 'menu.cliOffers', columns: ['colOfferTitle', 'colOfferService', 'colOfferPrice', 'colOfferValidity', 'colOfferRules', 'colOfferAudience', 'colOfferState', 'colOfferTaken', 'colOfferCreated'] };
const st = { ab: {}, data: null, text: '' };
const $ = (id) => document.getElementById(id);
// «2026-12-15 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return ''; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(C.lang(), { dateStyle: 'medium', timeStyle: 'short' }); };
// «2026-12-15» → «15 dic 2026» (la fecha ya viene en la zona del negocio: se escribe tal cual)
const shortDay = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(C.lang(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
// 1 = lunes … 7 = domingo; el 14 de diciembre de 2026 es lunes
const dayName = (n) => new Date(Date.UTC(2026, 11, 13 + n)).toLocaleDateString(C.lang(), { weekday: 'short', timeZone: 'UTC' });
const money = (v) => C.priceText(v, st.data && st.data.currency);
const priceLabel = (v) => (Number(v) === 0 ? t('main.offerFree') : money(v));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        await load();
        const bar = $('filter-bar');
        bar?.addEventListener('data-table:filter-apply', () => { st.text = ($('filter-search-text')?.value || '').trim().toLowerCase(); drawTable(); });
        bar?.addEventListener('data-table:filter-clear', () => { st.text = ''; drawTable(); });
    } catch (err) {
        console.error('Ofertas: failed to initialize', err);
    }
})();

async function load() {
    try {
        apply(await C.api('GET', `${API}/overview`));
    } catch (err) {
        console.error('Ofertas: failed to load', err);
        Dashboard.showToast(err && err.status === 403 ? C.errorText(err) : t('main.cliLoadError'), 'error');
    }
}
// Las rutas de escritura contestan con la pantalla completa ya al día
function apply(body) {
    st.data = body; st.ab = body.abilities || {};
    $('offer-settings-line').textContent = t('main.offerSettingsLine', { n: body.offers.length, max: body.limits.maxOffers });
    drawTable(); mountButtons();
}
const matches = (text, ...fields) => !text || fields.join(' ').toLowerCase().includes(text);
const lockedTitle = () => t('main.offerNoLeaf');
// Un botón de renglón: si falta su hoja en el árbol se ve BLOQUEADO (no oculto)
function actionBtn(icon, title, helpKey, allowed, onClick) {
    const btn = C.iconBtn(icon, title, helpKey, onClick);
    if (!allowed) { btn.disabled = true; btn.title = `${title} · ${lockedTitle()}`; btn.setAttribute('aria-label', btn.title); }
    return btn;
}
const STATE_KEY = { active: 'main.offerStActive', scheduled: 'main.offerStScheduled', expired: 'main.offerStExpired', hidden: 'main.offerStHidden' };
const STATE_CHIP = { active: 'cli-chip-on', scheduled: 'cli-chip-pending', expired: 'cli-chip-off', hidden: 'cli-chip-off' };
const stateText = (o) => t(STATE_KEY[o.state] || STATE_KEY.hidden);
const audienceText = (o) => t(o.audience === 'discover' ? 'main.offerAudDiscover' : 'main.offerAudAllies');
const daysText = (o) => (o.days && o.days.length ? o.days.map(dayName).join(' · ') : t('main.offerDaysAll'));
function validityText(o) {
    const range = o.to ? t('main.offerFromTo', { from: shortDay(o.from), to: shortDay(o.to) }) : t('main.offerFromOn', { from: shortDay(o.from) });
    return `${range} · ${daysText(o)}`;
}
function rulesText(o) {
    const bits = [];
    if (o.oncePerPerson) bits.push(t('main.offerOnce'));
    if (o.cupo !== null && o.cupo !== undefined) bits.push(t('main.offerCupoText', { n: o.cupo }));
    return bits.join(' · ') || t('main.offerRulesNone');
}

function drawTable() {
    const d = st.data;
    if (!d) return;
    const ab = st.ab;
    const rows = d.offers.filter((o) => matches(st.text, o.title, o.serviceName, stateText(o), audienceText(o))).map((o) => {
        const actions = [
            actionBtn('bx-edit', t('main.offerEdit'), 'offerEdit', ab.canEdit, () => openForm(o)),
            actionBtn(o.hidden ? 'bx-show' : 'bx-hide', t(o.hidden ? 'main.offerShow' : 'main.offerHide'), 'offerHide', ab.canEdit, () => toggleHidden(o)),
            actionBtn('bx-trash', t('main.offerDelete'), 'offerDelete', ab.canDelete, () => remove(o)),
            C.iconBtn('bx-history', t('main.changeHistoryTitleRecord'), 'changeHistory', () => Dashboard.openChangeHistory(TV.table, o.id)),
        ];
        const stateTd = document.createElement('td'); stateTd.dataset.col = 'colOfferState';
        stateTd.appendChild(C.chip(STATE_CHIP[o.state] || 'cli-chip-off', stateText(o)));
        const titleTd = C.cell('colOfferTitle', o.title); if (o.description) titleTd.title = o.description;
        const taken = o.cupo !== null && o.cupo !== undefined ? t('main.offerTakenOf', { n: o.taken, max: o.cupo }) : o.taken;
        return {
            record: o, actions,
            cells: [titleTd, C.cell('colOfferService', `${o.serviceName} · ${t('main.offerNormal', { price: money(o.servicePrice) })}`), C.cell('colOfferPrice', priceLabel(o.price)),
                C.cell('colOfferValidity', validityText(o)), C.cell('colOfferRules', rulesText(o)), C.cell('colOfferAudience', audienceText(o)), stateTd, C.cell('colOfferTaken', taken), C.cell('colOfferCreated', whenText(o.createdAt))],
        };
    });
    C.drawTable({ tableKey: TV.table, group: TV.group, columns: TV.columns, rows, emptyText: t('main.offerEmpty'), filteredText: t('main.emptyStateText'), hasAny: d.offers.length > 0, downloadTitle: `${t('menu.catClientesNegocio')}_${t('main.offerTitle')}` });
}
function mountButtons() {
    C.mountNewButton(TV.table, 'offer-new', 'main.offerNew', 'offerNew', () => openForm(null));
    const btn = $('offer-new');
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
        fail(err);
        return false;
    }
}

// ---- alta y cambio de una oferta ----
// Solo se manda lo que cambió al editar (así una oferta vieja se puede ocultar o corregir aunque otra regla ya no se cumpla)
function openForm(offer) {
    const d = st.data; const lim = d.limits; const isEdit = !!offer;
    const selService = isEdit ? offer.serviceId : '';
    const options = [`<option value="">${esc(t('main.offerNoService'))}</option>`].concat(d.services.map((s) => {
        const usable = s.price > 0 && (s.active || selService === s.id);
        const note = !(s.price > 0) ? ` · ${t('main.offerServiceNoPrice')}` : (!s.active ? ` · ${t('main.offerServiceOff')}` : '');
        return `<option value="${esc(s.id)}" data-price="${esc(s.price)}" ${usable ? '' : 'disabled'} ${selService === s.id ? 'selected' : ''}>${esc(s.name)} · ${esc(money(s.price))}${esc(note)}</option>`;
    })).join('');
    const days = isEdit ? offer.days : [];
    const dayBoxes = [1, 2, 3, 4, 5, 6, 7].map((n) => `<label class="offer-day"><input type="checkbox" value="${n}" ${days.includes(n) ? 'checked' : ''}><span>${esc(dayName(n))}</span></label>`).join('');
    const audience = isEdit ? offer.audience : 'allies';
    C.modal(`<h3>${esc(t(isEdit ? 'main.offerFormEditTitle' : 'main.offerFormNewTitle'))}</h3>
        <label for="offer-f-title">${esc(t('main.offerFldTitle', { max: lim.title }))}</label>
        <input type="text" id="offer-f-title" maxlength="${esc(lim.title)}" autocomplete="off" value="${esc(isEdit ? offer.title : '')}">
        <label for="offer-f-desc">${esc(t('main.offerFldDesc', { max: lim.description }))}</label>
        <textarea id="offer-f-desc" rows="2" maxlength="${esc(lim.description)}">${esc(isEdit ? offer.description : '')}</textarea>
        <label for="offer-f-service">${esc(t('main.offerFldService'))}</label>
        <select id="offer-f-service">${options}</select>
        <label for="offer-f-price">${esc(t('main.offerFldPrice'))}</label>
        <input type="text" id="offer-f-price" inputmode="decimal" maxlength="11" autocomplete="off" value="${esc(isEdit ? offer.price : '')}">
        <p class="admin-hint" id="offer-f-price-hint"></p>
        <div class="offer-row">
            <div><label for="offer-f-from">${esc(t('main.offerFldFrom'))}</label><input type="date" id="offer-f-from" value="${esc(isEdit ? offer.from : d.today)}"></div>
            <div><label for="offer-f-to">${esc(t('main.offerFldTo'))}</label><input type="date" id="offer-f-to" value="${esc(isEdit ? offer.to : '')}"></div>
        </div>
        <fieldset class="offer-days"><legend>${esc(t('main.offerFldDays'))}</legend><div class="offer-days-row">${dayBoxes}</div><p class="admin-hint">${esc(t('main.offerDaysHint'))}</p></fieldset>
        <label class="offer-check"><input type="checkbox" id="offer-f-once" ${isEdit && offer.oncePerPerson ? 'checked' : ''}><span>${esc(t('main.offerFldOnce'))}</span></label>
        <label for="offer-f-cupo">${esc(t('main.offerFldCupo'))}</label>
        <input type="text" id="offer-f-cupo" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="${esc(t('main.offerCupoNone'))}" value="${esc(isEdit && offer.cupo !== null ? offer.cupo : '')}">
        <label for="offer-f-audience">${esc(t('main.offerFldAudience'))}</label>
        <select id="offer-f-audience"><option value="allies" ${audience === 'allies' ? 'selected' : ''}>${esc(t('main.offerAudAllies'))}</option><option value="discover" ${audience === 'discover' ? 'selected' : ''} ${d.listed || audience === 'discover' ? '' : 'disabled'}>${esc(t('main.offerAudDiscover'))}${d.listed ? '' : ` · ${esc(t('main.offerAudNeedsListed'))}`}</option></select>
        <p class="admin-hint">${esc(t('main.offerPayNote'))}</p>
        <p class="admin-error" id="offer-f-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-cli-go>${esc(t('main.offerSave'))}</button><button type="button" class="btn btn-secondary" data-cli-close>${esc(t('main.cliCancelDialog'))}</button></div>`, (overlay, close) => {
        const go = overlay.querySelector('[data-cli-go]'); const err = overlay.querySelector('#offer-f-error');
        const val = (id) => overlay.querySelector(id).value;
        const servicePrice = () => { const o = overlay.querySelector('#offer-f-service').selectedOptions[0]; return o && o.dataset.price ? Number(o.dataset.price) : 0; };
        // Debajo del precio: cuánto ahorra quien la pida (un monto, nunca un porcentaje) o por qué no sirve todavía
        const hint = () => {
            const box = overlay.querySelector('#offer-f-price-hint'); const sp = servicePrice(); const raw = val('#offer-f-price').trim();
            if (!sp) { box.textContent = t('main.offerPriceHintPick'); box.classList.remove('is-bad'); return; }
            const n = /^\d{1,8}(\.\d{1,2})?$/.test(raw) ? Number(raw) : NaN;
            if (Number.isNaN(n)) { box.textContent = t('main.offerPriceHintNormal', { price: money(sp) }); box.classList.remove('is-bad'); return; }
            if (n >= sp) { box.textContent = t('main.offerPriceHintTooHigh', { price: money(sp) }); box.classList.add('is-bad'); return; }
            box.classList.remove('is-bad'); box.textContent = t('main.offerPriceHintSaves', { price: money(sp), amount: money(sp - n) });
        };
        overlay.querySelector('#offer-f-service').addEventListener('change', hint);
        overlay.querySelector('#offer-f-price').addEventListener('input', hint);
        hint();
        go.addEventListener('click', async () => {
            err.hidden = true;
            const picked = Array.from(overlay.querySelectorAll('.offer-days-row input:checked')).map((i) => Number(i.value));
            const cupoRaw = val('#offer-f-cupo').trim();
            const serviceId = val('#offer-f-service');
            const next = {
                title: val('#offer-f-title'), description: val('#offer-f-desc'), serviceId: serviceId === '' ? null : Number(serviceId), price: val('#offer-f-price').trim(), from: val('#offer-f-from'), to: val('#offer-f-to'),
                days: picked, oncePerPerson: overlay.querySelector('#offer-f-once').checked, cupo: cupoRaw === '' ? null : cupoRaw, audience: val('#offer-f-audience'),
            };
            let body = next;
            if (isEdit) {
                const before = { title: offer.title, description: offer.description, serviceId: offer.serviceId, price: String(offer.price), from: offer.from, to: offer.to, days: offer.days, oncePerPerson: offer.oncePerPerson, cupo: offer.cupo === null ? null : String(offer.cupo), audience: offer.audience };
                body = {};
                Object.keys(next).forEach((k) => { if (JSON.stringify(next[k]) !== JSON.stringify(before[k]) && !(k === 'price' && Number(next.price) === Number(before.price))) body[k] = next[k]; });
                if (!Object.keys(body).length) { close(); return; }
            }
            go.disabled = true;
            try {
                apply(isEdit ? await C.api('PUT', `${API}/${offer.id}`, body) : await C.api('POST', API, body));
                close(); Dashboard.showToast(t('main.offerSaved'), 'success');
            } catch (e) {
                go.disabled = false;
                err.textContent = C.errorText(e); err.hidden = false;
            }
        });
        overlay.querySelector('#offer-f-title').focus();
    });
}
async function toggleHidden(o) {
    if (!o.hidden && !(await Dashboard.confirm(t('main.offerHideAsk', { title: o.title })))) return;
    await send('PUT', `/${o.id}`, { hidden: !o.hidden }, o.hidden ? 'main.offerShown' : 'main.offerHiddenDone');
}
async function remove(o) {
    if (!(await Dashboard.confirm(t('main.offerDeleteAsk', { title: o.title })))) return;
    await send('DELETE', `/${o.id}`, undefined, 'main.offerDeleted');
}
})();
