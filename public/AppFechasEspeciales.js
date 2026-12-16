// ---------------------------------------------------------------------------
// App · «Fechas especiales» del EQUIPO (Daniel, 2026-12-17): la pantalla «Mis fechas» de quien usa el sistema por dentro (el equipo de SGN y los usuarios de cada negocio). Es la misma pantalla de la Web.
//   · «Fechas festivas automáticas»: un interruptor. Prendido, el encabezado de Inicio se viste de fiesta con el calendario de México y las fechas especiales que SGN publica para toda la plataforma (Posadas, Navidad, Reyes…);
//   · «Tus fechas»: hasta 30 fechas propias (un aniversario, un cumpleaños, una meta) con su título, mensaje, estilo y cada cuánto se repiten. Solo las ve quien las puso y GANAN sobre las festivas;
//   · «Próximas festivas» y «Ver celebración»: de qué se trata cada fecha (qué se celebra y sus tradiciones). No hay «Recordarme» aquí: ese botón es solo de la App 2 (el consumidor).
// Quien entra lo decide el árbol (hoja «Fechas especiales»: Árbol Maestro del cliente o, en SGN, saas-nav-dates); sin ella la pantalla se ve con candado y el servidor la rechaza igual.
// TODO sirve sin internet: cada acción lleva su clave, queda en la cola («En cola») y se manda sola al volver la señal; si ya no valía sale en «No se aplicó». Sin historial de cambios: son fechas personales de cada usuario.
// Mismas rutas que usará la Web (/api/my-dates/*). Lo compartido (idioma, estilo, cola, avisos, candados) vive en AppBizCommon.js; el dibujo y el conteo de las fechas, en AppDatesCommon.js.
// ---------------------------------------------------------------------------
(function () {
const { t, esc, showToast, el, lang, currentLang, pill, createScreen } = window.AppBiz;
const D = window.AppDates.create({ t, lang: () => lang(), locale: () => (currentLang() === 'es' ? 'es-MX' : 'en-US') });
const T = (k, p) => t(`main.myDates${k}`, p);
const S = createScreen({
    api: '/api/my-dates', cachePrefix: 'sgn-am-dates-', recordPrefix: 'am-dates', titleKey: 'main.myDatesTitle', offCode: 'NO_SERVICE_OFF',
    closedTitleKey: 'main.myDatesTitle', closedTextKey: 'main.myDatesTitle', query: () => `d=${D.localDate()}`,
});
let view = 'list';   // 'list' | 'form' | 'celeb'
let form = null;     // { row | null, draft } lo que se está capturando
let celeb = null;    // { c, back } la celebración abierta
const ERR_KEY = { NAME: 'EName', MESSAGE: 'EMessage', STYLE: 'EStyle', REPEAT: 'ERepeat', DATE: 'EDate', LIMIT: 'ELimit', NOT_FOUND: 'ENotFound', PREF: 'EPref', RATE_LIMIT: 'ERate', FORBIDDEN: 'EForbidden', ACTION: 'EAction' };
const errText = (r) => { const code = r && r.body && r.body.code; return ERR_KEY[code] ? T(ERR_KEY[code]) : t('main.cliSaveError'); };
const styleLook = (id) => { const s = ((S.data && S.data.styles) || []).find((x) => x.id === id); return s ? { bg: s.bg, accent: s.accent, art: s.art } : { bg: '#8A1C4A', accent: '#FFC300', art: 'confetti' }; };

// --- Lo que ya se hizo pero sigue en la cola: se ve aplicado y marcado «En cola» ----------------------------------------------------------
function derived() {
    const d = S.data;
    if (!d) return null;
    const own = d.own.map((r) => ({ ...r, queued: false, removed: false }));
    let festiveOn = d.festiveOn;
    let prefQueued = false;
    S.queue.forEach((p, i) => {
        let m;
        if (p.method === 'POST' && (p.rel === '' || p.rel === '/')) {
            const b = p.body;
            const date = b.date || D.localDate();
            own.push({ id: `q${i}`, name: b.name || '', message: b.message || '', style: b.style, repeat: b.repeat, date, next: date, look: styleLook(b.style), queued: true, removed: false });
        } else if (p.method === 'PUT' && p.rel === '/prefs') {
            festiveOn = !!p.body.festiveOn; prefQueued = true;
        } else if (p.method === 'PUT' && (m = /^\/(\d+)$/.exec(p.rel))) {
            const r = own.find((x) => x.id === Number(m[1]));
            if (r) { r.queued = true; ['name', 'message', 'style', 'repeat'].forEach((k) => { if (typeof p.body[k] === 'string') r[k] = p.body[k]; }); if (p.body.date) { r.date = p.body.date; r.next = p.body.date; } r.look = styleLook(r.style); }
        } else if (p.method === 'DELETE' && (m = /^\/(\d+)$/.exec(p.rel))) {
            const r = own.find((x) => x.id === Number(m[1]));
            if (r) { r.queued = true; r.removed = true; }
        }
    });
    return { own, festiveOn, prefQueued, festive: festiveOn ? d.festive : [] };
}

async function run({ method, path, body, description, recordKey, doneKey }) {
    const r = await S.act({ method, path, body: { ...body, d: D.localDate() }, description, recordKey });
    if (r.queued) { showToast(t('home.amSavedOffline')); return { ok: true, queued: true }; }
    if (!r.ok) return { ok: false, result: r };
    if (doneKey) showToast(T(doneKey));
    return { ok: true, queued: false };
}
const desc = (name, key) => `${T('Title')} · ${name || ''} · ${T(key)}`;
function go(next, data) { view = next; form = next === 'form' ? data || null : null; celeb = next === 'celeb' ? data || null : null; render(); }

async function setFestive(on) {
    const out = await run({ method: 'PUT', path: '/prefs', body: { festiveOn: on }, description: `${T('Title')} · ${T('AutoT')}`, recordKey: 'prefs' });
    if (!out.ok && out.result) showToast(errText(out.result));
    render();
}
async function remove(r) {
    if (!window.confirm(T('DelAsk', { name: r.name }))) return;
    const out = await run({ method: 'DELETE', path: `/${r.id}`, body: {}, description: desc(r.name, 'Delete'), recordKey: `d${r.id}`, doneKey: 'Deleted' });
    if (!out.ok && out.result) showToast(errText(out.result));
    render();
}

// --- «Ver celebración» ---------------------------------------------------------------------------------------------------------------------
// Una fecha propia se arma aquí mismo (no hace falta internet); la festiva o la de SGN se pide al servidor, que trae sus tradiciones.
function ownCelebration(r) {
    const l = r.look || styleLook(r.style);
    const day = r.next || r.date;
    return { source: 'own', id: r.id, name: r.name, headline: r.name, tagline: r.message, message: r.message, bg: l.bg, accent: l.accent, art: l.art, startDate: day, endDate: day, dayIndex: 1, days: 1, unit: 'day', active: day === D.localDate(), counter: false, traditions: [] };
}
async function openCelebration(source, ref, row) {
    if (source === 'own' && row) { go('celeb', { c: ownCelebration(row) }); return; }
    try {
        const res = await fetch(apiUrl(`/api/my-dates/celebration?source=${encodeURIComponent(source)}&ref=${encodeURIComponent(ref)}&${D.qs()}`), { credentials: 'include' });
        if (res.status === 401) { window.location.replace('Login.html'); return; }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { showToast(body.code === 'NOT_FOUND' ? T('ENotFound') : T('ELoad')); return; }
        go('celeb', { c: body.celebration });
    } catch { showToast(t('home.amOffline')); }
}
function renderCelebration() {
    const c = celeb && celeb.c;
    if (!c) { view = 'list'; renderList(); return; }
    S.titleEl.textContent = T('CelebT');
    const box = el('div', 'fd-celeb');
    box.innerHTML = D.celebHtml(c, D.localDate());
    S.bodyEl.appendChild(box);
    if (c.share !== false) {
        const b = el('button', 'home-carga-secondary-btn', `<i class="bx bx-share-alt" aria-hidden="true"></i><span>${esc(T('CShare'))}</span>`);
        b.type = 'button'; b.setAttribute('data-help-key', 'fdShare');
        b.addEventListener('click', async () => { const out = await D.share(c); if (out === 'copied') showToast(T('Shared')); });
        S.bodyEl.appendChild(b);
    }
}

// --- El formulario (alta y cambio) ----------------------------------------------------------------------------------------------------------
const label = (text) => `<label class="pm-app-lbl">${esc(text)}</label>`;
const emptyDraft = () => ({ name: '', message: '', date: D.localDate(), repeat: 'yearly', style: 'fiesta' });
const draftOf = (r) => ({ name: r.name, message: r.message || '', date: r.date, repeat: r.repeat, style: r.style });
function previewOf(draft) {
    const l = styleLook(draft.style);
    return D.heroHtml({ source: 'own', name: draft.name || T('PrevTitle'), headline: draft.name || T('PrevTitle'), tagline: draft.message, bg: l.bg, accent: l.accent, art: l.art, startDate: draft.date || D.localDate(), counter: false, active: false, days: 1 }, D.localDate());
}
function renderForm() {
    const { row, draft } = form;
    const lim = S.data.limits;
    S.titleEl.textContent = T(row ? 'EditT' : 'NewT');
    const repeats = ['yearly', 'monthly', 'once'];
    const hint = () => T(draft.repeat === 'once' ? 'HOnce' : draft.repeat === 'monthly' ? 'HMonthly' : 'HYearly');
    const box = el('div', 'pm-app-card fd-form');
    box.innerHTML = `<div class="fd-prev" id="fd-prev" aria-live="polite">${previewOf(draft)}</div>
        ${label(T('FTitle'))}<input class="pm-app-input" type="text" id="fd-name" maxlength="${esc(lim.nameMax)}" autocomplete="off" placeholder="${esc(T('FTitlePh'))}" value="${esc(draft.name)}">
        ${label(T('FMsg'))}<textarea class="pm-app-input" id="fd-msg" rows="2" maxlength="${esc(lim.messageMax)}" placeholder="${esc(T('FMsgPh'))}">${esc(draft.message)}</textarea>
        ${label(T('FDate'))}<input class="pm-app-input" type="date" id="fd-date" value="${esc(draft.date)}">
        ${label(T('FRepeat'))}<select class="pm-app-input" id="fd-repeat">${repeats.map((r) => `<option value="${r}"${draft.repeat === r ? ' selected' : ''}>${esc(D.repeatName(r))}</option>`).join('')}</select>
        <p class="pm-app-note" id="fd-hint">${esc(hint())}</p>
        ${label(T('FStyle'))}<div class="pm-app-chips fd-styles" id="fd-styles" data-help-key="fdStyle">${window.AppDates.STYLE_IDS.map((id) => `<button type="button" class="pm-app-chip" data-style="${id}" aria-pressed="${draft.style === id}">${esc(D.styleName(id))}</button>`).join('')}</div>`;
    const err = el('p', 'pm-app-note am-error', ''); err.hidden = true; err.setAttribute('role', 'alert');
    box.appendChild(err);
    // lo escrito sobrevive a repintar la pantalla (por ejemplo cuando llega o se va la señal)
    const keep = () => {
        draft.name = box.querySelector('#fd-name').value; draft.message = box.querySelector('#fd-msg').value; draft.date = box.querySelector('#fd-date').value; draft.repeat = box.querySelector('#fd-repeat').value;
        box.querySelector('#fd-prev').innerHTML = previewOf(draft); box.querySelector('#fd-hint').textContent = hint();
    };
    box.addEventListener('input', keep); box.addEventListener('change', keep);
    box.querySelector('#fd-styles').addEventListener('click', (e) => {
        const b = e.target.closest('[data-style]');
        if (!b) return;
        draft.style = b.dataset.style;
        box.querySelectorAll('#fd-styles [data-style]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.style === draft.style)));
        keep();
    });
    const two = el('div', 'pm-app-two');
    two.append(
        S.button({ helpKey: 'fdSave', icon: 'bx-check', label: T('Save'), allowed: true, onClick: async () => {
            keep();
            const body = { name: draft.name, message: draft.message, date: draft.date, repeat: draft.repeat, style: draft.style };
            const out = row
                ? await run({ method: 'PUT', path: `/${row.id}`, body, description: desc(draft.name, 'Edit'), recordKey: `d${row.id}`, doneKey: 'Saved' })
                : await run({ method: 'POST', path: '/', body, description: desc(draft.name, 'Add'), recordKey: 'new', doneKey: 'Saved' });
            if (out.ok) { go('list'); return; }
            err.textContent = out.result ? errText(out.result) : ''; err.hidden = !err.textContent;
        } }),
        S.button({ icon: 'bx-x', label: t('main.cliCancelDialog'), allowed: true, secondary: true, onClick: () => go('list') }),
    );
    box.appendChild(two);
    S.bodyEl.appendChild(box);
}

// --- La lista ---------------------------------------------------------------------------------------------------------------------------
function ownCard(r) {
    const l = r.look || styleLook(r.style);
    const when = r.next ? D.longDate(r.next) : D.longDate(r.date);
    const pills = [];
    if (r.queued) pills.push(pill('pm-app-pill-queued', r.removed ? t('home.amWillRemove') : t('home.agInQueue')));
    const c = el('div', 'pm-app-card fd-own');
    c.innerHTML = `<div class="pm-app-line"><span class="fd-swatch" style="--fb:${esc(l.bg)};--fa:${esc(l.accent)}" aria-hidden="true"></span><div class="pm-app-line-main"><p>${esc(r.name)}</p><small>${esc(`${D.repeatName(r.repeat)} · ${when}`)}</small></div><span class="inc-app-pills">${pills.join('')}</span></div>
        ${r.message ? `<p class="pm-app-note fd-msg">${esc(r.message)}</p>` : ''}`;
    if (r.queued) return c;
    const ab = S.ab; const row = el('div', 'am-actions');
    row.appendChild(S.button({ helpKey: 'fdSee', icon: 'bx-show', label: T('See'), allowed: true, secondary: true, onClick: () => openCelebration('own', r.id, r) }));
    row.appendChild(S.button({ helpKey: 'fdEdit', icon: 'bx-edit', label: T('Edit'), allowed: ab.canEdit, secondary: true, onClick: () => go('form', { row: r, draft: draftOf(r) }) }));
    row.appendChild(S.button({ helpKey: 'fdDelete', icon: 'bx-trash', label: T('Delete'), allowed: ab.canDelete, secondary: true, onClick: () => remove(r) }));
    c.appendChild(row);
    return c;
}
function upcomingRow(x) {
    const tag = x.today ? T('Today') : x.tomorrow ? T('Tomorrow') : '';
    const b = el('button', 'fd-up', `<span class="fd-up-main"><b>${esc(x.name)}</b><small>${esc(D.rangeText(x.start, x.end))}</small></span>${tag ? `<span class="fd-tag">${esc(tag)}</span>` : ''}<i class="bx bx-chevron-right" aria-hidden="true"></i>`);
    b.type = 'button'; b.setAttribute('data-help-key', 'fdUpcoming');
    b.addEventListener('click', () => openCelebration(x.source, x.key));
    return b;
}
function renderList() {
    S.titleEl.textContent = T('Title');
    S.banners();
    if (S.gate()) return;
    const d = derived();
    if (!d) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); return; }
    const lim = S.data.limits;
    const live = d.own.filter((r) => !r.removed);

    // lo que se ve HOY en el encabezado (si hay una fecha)
    const cur = S.data.hero && S.data.hero.current && S.data.hero.today === D.localDate() ? S.data.hero.current : null;
    if (cur) {
        const b = el('button', 'fd-today', D.heroHtml(cur, D.localDate()));
        b.type = 'button'; b.setAttribute('data-help-key', 'fdSee');
        b.addEventListener('click', () => openCelebration(cur.source, cur.source === 'own' ? cur.id : cur.key, cur.source === 'own' ? live.find((r) => r.id === cur.id) : null));
        S.bodyEl.appendChild(b);
    }

    // el interruptor
    const sw = el('div', 'pm-app-card fd-auto');
    const on = d.festiveOn;
    sw.innerHTML = `<div class="fd-auto-row"><div class="pm-app-line-main"><p>${esc(T('AutoT'))}${d.prefQueued ? ` ${pill('pm-app-pill-queued', t('home.agInQueue'))}` : ''}</p><small>${esc(T('AutoS'))}</small></div><button type="button" class="fd-switch" role="switch" aria-checked="${on}" aria-label="${esc(T('AutoAria'))}" data-help-key="fdAutoSwitch"><i aria-hidden="true"></i></button></div>${on ? '' : `<p class="pm-app-note">${esc(T('AutoOff'))}</p>`}`;
    const swBtn = sw.querySelector('.fd-switch');
    swBtn.addEventListener('click', () => { if (!S.ab.canToggle) { showToast(t('home.amLocked')); return; } swBtn.disabled = true; setFestive(!on); });
    S.bodyEl.appendChild(sw);

    // Tus fechas
    S.bodyEl.appendChild(el('h3', 'fd-sec', `${esc(T('MineT'))} <span>${esc(T('MineCount', { n: live.length, max: lim.max }))}</span>`));
    S.bodyEl.appendChild(el('p', 'pm-app-note fd-secnote', esc(T('MineS'))));
    const full = live.length >= lim.max;
    S.bodyEl.appendChild(S.button({ helpKey: 'fdAdd', icon: 'bx-plus', label: T('Add'), allowed: S.ab.canAdd, onClick: () => { if (full) { showToast(T('Full', { max: lim.max })); return; } go('form', { row: null, draft: emptyDraft() }); } }));
    if (!live.length) S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(T('MineEmpty'))));
    d.own.forEach((r) => S.bodyEl.appendChild(ownCard(r)));

    // Próximas festivas
    if (d.festive.length) {
        S.bodyEl.appendChild(el('h3', 'fd-sec', esc(T('UpT'))));
        const list = el('div', 'fd-ups');
        d.festive.forEach((x) => list.appendChild(upcomingRow(x)));
        S.bodyEl.appendChild(list);
    }
}
function render() {
    S.bodyEl.innerHTML = '';
    if (S.mode !== 'ok' || !S.data) view = 'list';
    if (view === 'form' && form) renderForm();
    else if (view === 'celeb' && celeb) renderCelebration();
    else { view = 'list'; renderList(); }
}
S.onBack = () => { if (view !== 'list') { go('list'); return true; } return false; };
// Viene del encabezado festivo de Inicio («Ver celebración»): se abre directo la celebración de hoy (?celebrate=auto:posadas | sgn:12 | own:3)
S.boot(render).then(() => {
    const q = new URLSearchParams(window.location.search).get('celebrate');
    if (!q || S.mode !== 'ok' || !S.data) return;
    const i = q.indexOf(':');
    if (i < 1) return;
    const source = q.slice(0, i); const ref = q.slice(i + 1);
    const row = source === 'own' ? (derived().own.find((r) => String(r.id) === ref) || null) : null;
    if (source === 'own' && !row) return;
    openCelebration(source, ref, row);
});
})();
