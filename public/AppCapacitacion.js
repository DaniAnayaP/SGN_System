// ---------------------------------------------------------------------------
// App 1 · «Mis capacitaciones» (Daniel, 2026-12-21): la misma pantalla «Mis capacitaciones» de la Web (departamento Capacitación) hecha para el celular de la persona.
// Aquí la persona ve las capacitaciones que le TOCAN: las que le llegan solas por su sitio y su puesto (Asignación a laborar) y las que su administrador le asignó a ella. Abre el material (una liga, un video o un archivo
// de Material de apoyo), la empieza («En curso») y, al terminar, la marca con «Ya la terminé». Queda con la fecha y su nombre; no lleva calificación.
//   · cada botón es del árbol (Empezar / Ya la terminé): sin su hoja se ve con candado (no escondido) y el servidor lo rechaza igual;
//   · sirve sin internet: cada acción lleva su clave, la hora real y el idioma, queda en la cola («En cola») y se manda sola al volver la señal; si ya no valía sale en «No se aplicó» y queda en el historial como «Sin efecto»;
//   · abrir el material de una liga o video no necesita señal de SGN (la liga se abre en el navegador); un archivo de Material de apoyo sí la necesita.
// Mismas rutas y reglas que la Web (/api/business/training/mine*). Lo compartido (idioma, estilo, cola, avisos, candados) vive en AppBizCommon.js.
// ---------------------------------------------------------------------------
(function () {
const { t, esc, showToast, el, dayText, whenText, pill, errorText, createScreen } = window.AppBiz;
const localToday = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const S = createScreen({
    api: '/api/business/training', overviewPath: '/mine', query: () => `today=${localToday()}`, cachePrefix: 'sgn-am-train-', recordPrefix: 'am-train', titleKey: 'menu.trMine', offCode: 'TRN_FORBIDDEN',
    closedTitleKey: 'main.trClosedTitle', closedTextKey: 'main.trClosedText',
});
let tab = 'all'; // 'all' | 'pending' | 'done'

const PILL = { pend: 'pm-app-pill-pending', curso: 'ag-st-confirmed', ok: 'ag-st-done', venc: 'ag-st-cancelled' };
const ST_KEY = { pend: 'main.trStPending', curso: 'main.trStInProgress', ok: 'main.trStOk', venc: 'main.trStOverdue' };
const whyText = (w) => {
    if (!w) return '—';
    if (w.kind === 'chosen') return t('main.trWhyChosen');
    if (w.kind === 'position') return t('main.trWhyPosition', { position: w.position || '—', site: w.allSites ? t('main.trAllSites') : (w.site || '—') });
    return t('main.trWhyAll', { site: w.allSites ? t('main.trAllSites') : (w.site || '—') });
};

// --- Lo que ya se hizo pero sigue en la cola: se ve aplicado y marcado «En cola» -------------------------------------------------------------
function derived() {
    const d = S.data;
    if (!d) return null;
    const items = (d.items || []).map((i) => ({ ...i, queued: false }));
    S.queue.forEach((p) => {
        const m = /^\/mine\/(\d+)\/(start|done|undo)$/.exec(p.rel);
        if (!m || p.method !== 'POST') return;
        const it = items.find((x) => x.id === Number(m[1]));
        if (!it) return;
        it.queued = true;
        if (m[2] === 'done') { it.status = 'ok'; it.doneAt = it.doneAt || new Date().toISOString(); }
        else if (m[2] === 'start') { if (it.status === 'pend' || it.status === 'venc') it.status = it.status === 'venc' ? 'venc' : 'curso'; }
        else if (it.status === 'ok') it.status = 'curso';
    });
    return { items };
}

async function run({ path, description, recordKey, doneKey, item }) {
    const r = await S.act({ method: 'POST', path, body: { today: localToday() }, description, recordKey });
    if (r.queued) { showToast(t('home.amSavedOffline')); return { ok: true, queued: true }; }
    if (!r.ok) { showToast(errorText(r)); return { ok: false, result: r }; }
    if (doneKey) showToast(t(doneKey));
    return { ok: true, queued: false, item };
}
const desc = (name, key) => `${t('menu.trMine')} · ${name || ''} · ${t(key)}`;

async function start(it) {
    await run({ path: `/mine/${it.id}/start`, description: desc(it.name, 'main.trStart'), recordKey: `t${it.id}`, doneKey: 'main.trStarted' });
    render();
}
async function finish(it) {
    if (!window.confirm(t('main.trFinishAsk', { name: it.name }))) return;
    await run({ path: `/mine/${it.id}/done`, description: desc(it.name, 'main.trFinish'), recordKey: `t${it.id}`, doneKey: 'main.trFinished' });
    render();
}
async function undo(it) {
    await run({ path: `/mine/${it.id}/undo`, description: desc(it.name, 'main.trUndo'), recordKey: `t${it.id}`, doneKey: 'main.trUndone' });
    render();
}
// Abrir el material: una liga o un video se abre tal cual (y, si apenas iba a empezar, queda «En curso»); un archivo de Material de apoyo se pide al servidor (con señal)
async function openMaterial(it) {
    const m = it.material || { kind: 'none' };
    if (m.kind === 'link' || m.kind === 'video') {
        if (/^https:\/\//i.test(m.url || '')) window.open(m.url, '_blank', 'noopener');
        if (it.status === 'pend' && S.ab.canStart && !it.queued) await start(it);
        return;
    }
    if (m.kind !== 'support') return;
    try {
        const res = await fetch(apiUrl(`/api/business/training/mine/${it.id}/material`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ today: localToday(), lang: window.AppBiz.lang() }) });
        const body = await res.json().catch(() => ({}));
        if (res.status === 401) { window.location.replace('Login.html'); return; }
        if (!res.ok || !body.url) { showToast(errorText({ body })); return; }
        if (!window.open(body.url, '_blank', 'noopener')) window.location.href = body.url;
        await S.load(); render();
    } catch { showToast(t('home.amOffline')); }
}

function card(it) {
    const c = el('div', 'pm-app-card');
    const pills = [pill(PILL[it.status] || '', t(ST_KEY[it.status] || 'main.trStPending'))];
    if (it.queued) pills.push(pill('pm-app-pill-queued', t('home.agInQueue')));
    const rows = [
        [t('main.colTrWhy'), whyText(it.why)],
        [t('main.colTrDue'), it.dueDate ? dayText(it.dueDate) : t('main.trNoDue')],
        it.startedAt ? [t('main.colTrStarted'), whenText(String(it.startedAt).replace('T', ' ').replace(/Z$/, ''))] : null,
        it.doneAt ? [t('main.colTrFinished'), it.queued ? '—' : whenText(String(it.doneAt).replace('T', ' ').replace(/Z$/, ''))] : null,
        it.round > 1 ? [t('main.colTrRepeat'), t('main.trRound', { n: it.round })] : null,
    ].filter(Boolean);
    c.innerHTML = `<div class="pm-app-line"><div class="pm-app-line-main"><p>${esc(it.name)}</p></div><span class="inc-app-pills">${pills.join('')}</span></div>
        ${it.description ? `<p class="pm-app-note">${esc(it.description)}</p>` : ''}
        <div class="pm-app-meta pm-app-meta-flat">${rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
    const ab = S.ab; const btns = [];
    const hasMaterial = it.material && it.material.kind && it.material.kind !== 'none' && !it.material.missing;
    if (hasMaterial) btns.push(S.button({ helpKey: 'trMaterial', icon: 'bx-link-external', label: t('main.trOpenMaterial'), allowed: true, secondary: true, onClick: () => openMaterial(it) }));
    if (it.status === 'pend') btns.push(S.button({ helpKey: 'trStart', icon: 'bx-play', label: t('main.trStart'), allowed: ab.canStart, secondary: true, onClick: () => start(it) }));
    if (it.status !== 'ok') btns.push(S.button({ helpKey: 'trFinish', icon: 'bx-check', label: t('main.trFinish'), allowed: ab.canFinish, onClick: () => finish(it) }));
    else btns.push(S.button({ helpKey: 'trUndo', icon: 'bx-undo', label: t('main.trUndo'), allowed: ab.canFinish, secondary: true, onClick: () => undo(it) }));
    const row = el('div', 'am-actions'); btns.forEach((b) => row.appendChild(b)); c.appendChild(row);
    return c;
}

// --- Ligar con mi Umbral (pieza 4): el código se pide con señal (no se deja en cola: un código no se puede guardar para después) ---------------
let umbral; let umbralCode = null; let umbralGone = false; let umbralTimer = null;
async function umbralCall(method, rel, body) {
    const res = await fetch(apiUrl(`/api/business/training${rel}`), { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 401) { window.location.replace('Login.html'); return { ok: false, body: {} }; }
    return { ok: res.ok, body: await res.json().catch(() => ({})) };
}
async function loadUmbral() {
    umbral = null;
    try { const r = await umbralCall('GET', '/umbral'); umbral = r.ok ? r.body : null; } catch { umbral = null; }
    render();
}
const clock = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
async function genUmbral() {
    if (navigator.onLine === false) { showToast(t('main.trUmbralOffline')); return; }
    try {
        const r = await umbralCall('POST', '/umbral/code', {});
        if (!r.ok) { showToast(errorText(r)); return; }
        umbral = { linked: r.body.linked, linkedAt: r.body.linkedAt, canLink: r.body.canLink, ttlMinutes: r.body.ttlMinutes };
        umbralCode = { code: r.body.code, expiresAt: r.body.expiresAt }; umbralGone = false;
        render();
    } catch { showToast(t('main.trUmbralOffline')); }
}
async function unlinkUmbral() {
    if (navigator.onLine === false) { showToast(t('main.trUmbralOffline')); return; }
    if (!window.confirm(t('main.trUmbralUnlinkAsk'))) return;
    try {
        const r = await umbralCall('POST', '/umbral/unlink', {});
        if (!r.ok) { showToast(errorText(r)); return; }
        umbral = r.body; umbralCode = null; umbralGone = false; showToast(t('main.trUmbralUnlinked')); render();
    } catch { showToast(t('main.trUmbralOffline')); }
}
function umbralCard() {
    const c = el('div', 'pm-app-card tr-app-umbral');
    const code = umbralCode && Date.parse(umbralCode.expiresAt) > Date.now() ? umbralCode : null;
    if (umbralTimer) { clearTimeout(umbralTimer); umbralTimer = null; }
    if (code) umbralTimer = setTimeout(() => { umbralCode = null; umbralGone = true; render(); }, Math.max(1000, Date.parse(code.expiresAt) - Date.now() + 500));
    let html = `<div class="pm-app-line"><div class="pm-app-line-main"><p>${esc(t('main.trUmbralTitle'))}</p></div></div><p class="pm-app-note">${esc(t('main.trUmbralText'))}</p>`;
    if (umbral.linked) html += `<p class="pm-app-note"><b>${esc(t('main.trUmbralLinked', { date: whenText(String(umbral.linkedAt).replace('T', ' ').replace(/Z$/, '')) }))}</b></p>`;
    else if (code) html += `<div class="tr-app-code-box"><span>${esc(t('main.trUmbralCodeLabel'))}</span><output class="tr-app-code" aria-live="polite">${esc(code.code)}</output><span>${esc(t('main.trUmbralExpires', { time: clock(code.expiresAt) }))}</span></div><p class="pm-app-note">${esc(t('main.trUmbralShare', { min: umbral.ttlMinutes || 15 }))}</p>`;
    else if (umbralGone) html += `<p class="pm-app-note">${esc(t('main.trUmbralExpired'))}</p>`;
    c.innerHTML = html;
    const row = el('div', 'am-actions');
    if (umbral.linked) row.appendChild(S.button({ helpKey: 'trUmbralUnlink', icon: 'bx-unlink', label: t('main.trUmbralUnlink'), allowed: S.ab.canUmbral, secondary: true, onClick: unlinkUmbral }));
    else row.appendChild(S.button({ helpKey: 'trUmbralGen', icon: 'bx-link', label: t(code || umbralGone ? 'main.trUmbralNew' : 'main.trUmbralGen'), allowed: S.ab.canUmbral, onClick: genUmbral }));
    c.appendChild(row);
    return c;
}
function umbralSection() { if (umbral === undefined) { loadUmbral(); return; } if (umbral && S.data && S.data.person !== null) S.bodyEl.appendChild(umbralCard()); }

function renderTabs() {
    const wrap = el('div', 'tr-app-tabs');
    wrap.setAttribute('data-help-key', 'trTabs');
    [['all', 'main.trTabAll'], ['pending', 'main.trTabPending'], ['done', 'main.trTabDone']].forEach(([k, key]) => {
        const b = el('button', 'tr-app-tab', esc(t(key))); b.type = 'button'; b.setAttribute('aria-pressed', String(tab === k));
        b.addEventListener('click', () => { tab = k; render(); });
        wrap.appendChild(b);
    });
    S.bodyEl.appendChild(wrap);
}

function render() {
    S.bodyEl.innerHTML = '';
    S.titleEl.textContent = t('menu.trMine');
    S.banners();
    if (S.gate()) return;
    const d = derived();
    if (!d) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); return; }
    if (S.data.person === null) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.trNotPerson')))); return; }
    const done = d.items.filter((i) => i.status === 'ok').length;
    S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.trMineLine', { n: d.items.length, done }))));
    if (!d.items.length) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.trMineEmpty')))); umbralSection(); return; }
    renderTabs();
    const shown = d.items.filter((i) => (tab === 'done' ? i.status === 'ok' : tab === 'pending' ? i.status !== 'ok' : true));
    if (!shown.length) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.trTabEmpty')))); umbralSection(); return; }
    shown.forEach((i) => S.bodyEl.appendChild(card(i)));
    umbralSection();
}
S.boot(render);
})();
