// ---------------------------------------------------------------------------
// App · «Mensajes de clientes» (Daniel, 2026-12-19; «Conecta», pieza 1): la misma pantalla de la Web (Mis clientes › Atención a clientes › Mi negocio › Mensajes de clientes) hecha para el celular de quien contesta.
// La bandeja donde el NEGOCIO contesta lo que sus clientes le escriben desde su app («Mi cartera», /mi): una LISTA de conversaciones (nombre, celular tapado, vista previa, hora y sin leer) y, al tocar una, la CONVERSACIÓN con su caja
// para responder. El negocio NO escribe primero: solo contesta dentro de una conversación que el cliente abrió. Mismas rutas y reglas que la Web (/api/business/connect/*): aquí no hay rutas ni reglas nuevas.
//   · «Responder» es un botón del árbol: sin su hoja la caja se ve con candado (no escondida) y el servidor lo rechaza igual; con «Conecta» cerrado por SGN solo sale el aviso «todavía no está abierto»;
//   · la respuesta sirve SIN internet: queda en la cola («En cola») y se manda sola al volver la señal. Cada mensaje lleva su clave (key): si el envío se corta y se repite, el servidor no lo duplica;
//   · un mensaje: hasta 1000 letras, sin números de tarjeta; el servidor los guarda cifrados. Lo último que se vio queda en este celular, por cuenta, y SE VA al cerrar sesión (AppInicio.js, «sgn-am-connect-»);
//   · se refresca solo cada 10 segundos con la pantalla a la vista y con señal (pide solo los mensajes nuevos).
// Lo compartido (idioma, estilo, cola, avisos, candados) vive en AppBizCommon.js.
// ---------------------------------------------------------------------------
(function () {
const { t, esc, lang, currentLang, showToast, el, createScreen } = window.AppBiz;
const API = '/api/business/connect';
const POLL_MS = 10000;
const NEAR_BOTTOM_PX = 80;
const CACHE_THREADS = 10;    // conversaciones que se guardan en el celular (las últimas que se abrieron)
const CACHE_MESSAGES = 40;   // mensajes de cada una (los más recientes)
const S = createScreen({
    api: API, overviewPath: '', cachePrefix: 'sgn-am-connect-', recordPrefix: 'am-connect', titleKey: 'menu.cliMessages', offCode: 'CONN_OFF',
    closedTitleKey: 'main.cliMsgClosedTitle', closedTextKey: 'main.cliMsgClosedText', unavailableTitleKey: 'main.cliMsgUnavailableTitle', unavailableTextKey: 'main.cliMsgUnavailableText',
});
let view = 'list';          // 'list' | 'thread'
let built = '';             // lo que ya está armado en pantalla: '' | 'list' | 'thread' (así un refresco no recrea la caja y no cierra el teclado)
let cur = null;             // la conversación abierta: { id, name, phone, messages, hasMore, loading, failed }
let search = '';
let sending = false; let polling = false; let loadingOlder = false; let lastDay = '';
const drafts = new Map();   // id → lo que se estaba escribiendo
const pending = new Map();  // id → { text, key }: el envío en curso o fallido, para reintentarlo con la MISMA clave
const ui = {};              // los pedazos de pantalla armados

// --- utilidades --------------------------------------------------------------------------------------------------------------------------------
const loc = () => (currentLang() === 'es' ? 'es-MX' : 'en-US');
const ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function newKey() {
    const bytes = new Uint8Array(24);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, (b) => ALPHA[b % ALPHA.length]).join('');
}
const parseAt = (raw) => { const d = new Date(raw); return Number.isNaN(d.getTime()) ? null : d; };
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const clock = (d) => d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
const isToday = (d) => dayKey(d) === dayKey(new Date());
function isYesterday(d) { const now = new Date(); return dayKey(d) === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)); }
function dayLabel(d) {
    if (isToday(d)) return t('main.cliMsgToday');
    if (isYesterday(d)) return t('main.cliMsgYesterday');
    return d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
function listStamp(raw) {
    const d = parseAt(raw);
    if (!d) return '';
    if (isToday(d)) return clock(d);
    if (isYesterday(d)) return t('main.cliMsgYesterday');
    return d.toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' });
}
const charCount = (s) => Array.from(s).length;
const limits = () => (S.data && S.data.limits) || { text: 1000, page: 40, perDay: 300 };
const threads = () => (S.data && Array.isArray(S.data.threads) ? S.data.threads : []);
const threadOf = (id) => threads().find((x) => x.id === id);
const visible = () => document.visibilityState === 'visible' && navigator.onLine;
// lo que dijo el servidor, en el idioma de la pantalla (cada error trae su código)
function errMessage(result) {
    const code = result && result.body && result.body.code;
    const key = `main.cliMsgErr_${code}`;
    if (code && t(key) !== key) return t(key, { max: limits().text });
    return (result && result.body && result.body.message) || t('main.cliMsgSendError');
}
async function getJson(path) {
    const res = await fetch(window.apiUrl ? apiUrl(path) : path, { credentials: 'include' });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, body };
}
const sep = (path) => (path.includes('?') ? '&' : '?');

// --- lo que se guarda en este celular (por cuenta; se borra al cerrar sesión) ---------------------------------------------------------------
const userKey = () => (S.user && S.user.sub !== undefined && S.user.sub !== null ? `${S.user.clientId || 0}-${S.user.sub}` : 'anon');
const threadCacheKey = (id) => `${S.cfg.cachePrefix}t${id}-${userKey()}`;
const indexKey = () => `${S.cfg.cachePrefix}idx-${userKey()}`;
function saveThreadCache(c) {
    try {
        localStorage.setItem(threadCacheKey(c.id), JSON.stringify({ at: Date.now(), name: c.name, phone: c.phone, hasMore: c.hasMore, messages: c.messages.slice(-CACHE_MESSAGES) }));
        const idx = JSON.parse(localStorage.getItem(indexKey()) || '[]').filter((x) => x !== c.id);
        idx.unshift(c.id);
        idx.slice(CACHE_THREADS).forEach((old) => localStorage.removeItem(threadCacheKey(old)));
        localStorage.setItem(indexKey(), JSON.stringify(idx.slice(0, CACHE_THREADS)));
    } catch { /* sin espacio: no se guarda */ }
}
function readThreadCache(id) { try { return JSON.parse(localStorage.getItem(threadCacheKey(id)) || 'null'); } catch { return null; } }

// --- los mensajes que están en la cola de este celular (se ven ya, marcados «En cola») -----------------------------------------------------
function queuedFor(id) {
    const out = [];
    S.queue.forEach((p, i) => {
        const m = /^\/threads\/(\d+)\/messages$/.exec(p.rel);
        if (p.method === 'POST' && m && Number(m[1]) === id && p.body && p.body.text) out.push({ id: `q${i}`, side: 'biz', text: p.body.text, at: p.queuedAt, by: '', queued: true });
    });
    return out;
}
const queuedCountOf = (id) => queuedFor(id).length;

// --- avisos de arriba (cola, sin señal, «No se aplicó») sin recrear la pantalla -----------------------------------------------------------
function refreshBanners() {
    const known = new Set(Array.from(S.bodyEl.children));
    S.banners();
    const added = Array.from(S.bodyEl.children).filter((c) => !known.has(c));
    Array.from(S.bodyEl.querySelectorAll(':scope > .relapp-rejected, :scope > .ag-banner')).filter((c) => !added.includes(c)).forEach((c) => c.remove());
    added.reverse().forEach((c) => S.bodyEl.prepend(c));
}

// --- LA LISTA ------------------------------------------------------------------------------------------------------------------------------
function filtered() {
    const q = search.trim().toLowerCase();
    const all = threads();
    if (!q) return all;
    return all.filter((th) => `${th.name || ''} ${th.phone || ''} ${th.last ? th.last.text : ''}`.toLowerCase().includes(q));
}
function itemEl(th) {
    const b = el('button', `cm-item${th.unread ? ' cm-item-unread' : ''}`);
    b.type = 'button'; b.dataset.id = String(th.id);
    const name = th.name || t('main.cliMsgNoName');
    b.setAttribute('aria-label', `${name}${th.unread ? ` · ${t('main.cliMsgUnreadAria', { n: th.unread })}` : ''}`);
    const preview = th.last ? `${th.last.side === 'biz' ? `${t('main.cliMsgYou')}: ` : ''}${th.last.text}` : '';
    const queued = queuedCountOf(th.id);
    b.innerHTML = `<span class="cm-av" aria-hidden="true">${esc((Array.from(name.trim())[0] || '?').toUpperCase())}</span>
        <span class="cm-item-main">
            <span class="cm-item-top"><strong>${esc(name)}</strong><span class="cm-item-time">${esc(listStamp(th.last ? th.last.at : th.at))}</span></span>
            <span class="cm-item-phone">${esc(th.phone || '')}</span>
            <span class="cm-item-bottom"><span class="cm-item-preview">${esc(preview)}</span>${queued ? `<i class="bx bx-cloud-upload cm-item-q" aria-hidden="true"></i>` : ''}${th.unread ? `<span class="cm-badge">${th.unread > 99 ? '99+' : th.unread}</span>` : ''}</span>
        </span>`;
    b.addEventListener('click', () => openThread(th.id));
    return b;
}
function paintCards() {
    const rows = filtered();
    ui.cards.textContent = '';
    rows.forEach((th) => ui.cards.appendChild(itemEl(th)));
    ui.empty.hidden = rows.length > 0;
    if (!rows.length) {
        const searching = !!search.trim() && threads().length > 0;
        ui.empty.innerHTML = `<i class="bx bx-message-rounded-dots" aria-hidden="true"></i><p class="cm-empty-title">${esc(t(searching ? 'main.cliMsgNoMatch' : 'main.cliMsgListEmpty'))}</p>${searching ? '' : `<p class="cm-empty-hint">${esc(t('main.cliMsgListEmptyHint'))}</p>`}`;
    }
    const unread = threads().reduce((sum, th) => sum + (th.unread || 0), 0);
    ui.summary.textContent = unread ? t('main.cliMsgUnreadAria', { n: unread }) : '';
}
function buildList() {
    S.bodyEl.classList.remove('cm-thread-mode');
    S.bodyEl.innerHTML = '';
    S.titleEl.textContent = t('menu.cliMessages');
    S.banners();
    if (S.gate()) { built = ''; return; }
    if (!S.data) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); built = ''; return; }
    S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.cliMsgLegal'))));
    ui.summary = el('p', 'cm-summary');
    const input = el('input', 'pm-app-input cm-search');
    input.type = 'search'; input.value = search; input.placeholder = t('main.cliMsgSearch'); input.setAttribute('aria-label', t('main.cliMsgSearch')); input.autocomplete = 'off'; input.setAttribute('data-help-key', 'cliMsgSearch');
    input.addEventListener('input', () => { search = input.value; paintCards(); });
    ui.cards = el('div', 'cm-list'); ui.cards.setAttribute('data-help-key', 'cliMsgList');
    ui.cards.setAttribute('aria-label', t('main.cliMsgListAria'));
    ui.empty = el('div', 'cm-empty'); ui.empty.hidden = true;
    S.bodyEl.append(ui.summary, input, ui.cards, ui.empty, el('p', 'pm-app-note cm-secure', `<i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.cliMsgSecure'))}`));
    paintCards();
    built = 'list';
}

// --- LA CONVERSACIÓN -----------------------------------------------------------------------------------------------------------------------
const scroller = () => ui.scroll;
const nearBottom = () => !ui.scroll || ui.scroll.scrollHeight - ui.scroll.scrollTop - ui.scroll.clientHeight < NEAR_BOTTOM_PX;
const toBottom = () => { if (ui.scroll) ui.scroll.scrollTop = ui.scroll.scrollHeight; if (ui.newPill) ui.newPill.hidden = true; };
function bubbleEl(m) {
    const d = parseAt(m.at);
    const row = el('div', `cm-row ${m.side === 'biz' ? 'cm-row-biz' : 'cm-row-person'}${m.queued ? ' cm-row-queued' : ''}`);
    const box = el('div', 'cm-bubble');
    if (m.side === 'biz' && m.by) box.appendChild(el('span', 'cm-by', esc(m.by)));
    box.appendChild(el('p', 'cm-body', esc(m.text)));
    box.appendChild(el('span', 'cm-time', `${m.queued ? `<i class="bx bx-cloud-upload" aria-hidden="true"></i> ${esc(t('home.agInQueue'))} · ` : ''}${d ? esc(clock(d)) : ''}`));
    row.appendChild(box);
    return row;
}
function paintMessages(forceBottom) {
    if (!ui.msgs || !cur) return;
    const stick = forceBottom || nearBottom();
    const top = ui.scroll.scrollTop;
    ui.msgs.textContent = '';
    lastDay = '';
    const all = cur.messages.concat(queuedFor(cur.id));
    all.forEach((m) => {
        const d = parseAt(m.at);
        if (d && dayKey(d) !== lastDay) { lastDay = dayKey(d); ui.msgs.appendChild(el('div', 'cm-day', esc(dayLabel(d)))); }
        ui.msgs.appendChild(bubbleEl(m));
    });
    ui.older.hidden = !cur.hasMore;
    ui.state.hidden = !(cur.loading || (cur.failed && !all.length));
    ui.state.textContent = cur.failed && !all.length ? t('home.amNothingSaved') : t('admin.loading');
    if (stick) toBottom(); else ui.scroll.scrollTop = top;
}
function showErr(text) { if (!ui.err) return; ui.err.textContent = text || ''; ui.err.hidden = !text; }
function syncComposer() {
    if (!ui.ta) return;
    const can = !!S.ab.canReply;
    const n = charCount(ui.ta.value); const max = limits().text;
    ui.ta.disabled = !can;
    ui.ta.readOnly = sending;
    ui.count.textContent = `${n}/${max}`;
    ui.count.classList.toggle('cm-count-over', n > max);
    ui.lock.hidden = can;
}
function autosize() {
    ui.ta.style.height = 'auto';
    ui.ta.style.height = `${Math.min(ui.ta.scrollHeight + (ui.ta.offsetHeight - ui.ta.clientHeight), 150)}px`;
}
function buildComposer() {
    const box = el('div', 'cm-composer');
    const can = !!S.ab.canReply;
    ui.ta = el('textarea', 'pm-app-input cm-text');
    ui.ta.rows = 2; ui.ta.maxLength = limits().text; ui.ta.placeholder = t('main.cliMsgTextPlaceholder'); ui.ta.setAttribute('aria-label', t('main.cliMsgTextPlaceholder')); ui.ta.setAttribute('data-help-key', 'cliMsgText');
    ui.ta.value = drafts.get(cur.id) || '';
    ui.ta.addEventListener('input', () => { autosize(); syncComposer(); if (ui.err && !ui.err.hidden) showErr(''); if (ui.ta.value) drafts.set(cur.id, ui.ta.value); else drafts.delete(cur.id); });
    ui.lock = el('p', 'pm-app-note cm-lock', `<i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.cliMsgReplyLocked'))}`);
    ui.err = el('p', 'pm-app-note am-error', ''); ui.err.hidden = true; ui.err.setAttribute('role', 'alert');
    ui.count = el('span', 'cm-count', `0/${limits().text}`);
    const row = el('div', 'cm-composer-row');
    row.append(ui.count, S.button({ helpKey: 'cliMsgSend', icon: 'bx-send', label: t('main.colMsgReplyAuth'), allowed: can, onClick: send }));
    box.append(ui.ta, ui.lock, ui.err, row);
    ui.canBuilt = can;
    return box;
}
function buildThread() {
    S.bodyEl.classList.add('cm-thread-mode');
    S.bodyEl.innerHTML = '';
    S.titleEl.textContent = cur.name;
    S.banners();
    const wrap = el('div', 'cm-thread');
    wrap.append(el('p', 'cm-phone', esc(cur.phone || '')));
    ui.scroll = el('div', 'cm-scroll'); ui.scroll.setAttribute('data-help-key', 'cliMsgThread');
    ui.older = el('button', 'home-carga-secondary-btn cm-older', `<i class="bx bx-up-arrow-alt" aria-hidden="true"></i><span>${esc(t('main.cliMsgOlder'))}</span>`);
    ui.older.type = 'button'; ui.older.hidden = true; ui.older.setAttribute('data-help-key', 'cliMsgOlder');
    ui.older.addEventListener('click', loadOlder);
    ui.msgs = el('div', 'cm-msgs'); ui.msgs.setAttribute('role', 'log'); ui.msgs.setAttribute('aria-live', 'polite');
    ui.state = el('p', 'home-carga-empty-note', ''); ui.state.hidden = true;
    ui.scroll.append(ui.older, ui.msgs, ui.state);
    ui.scroll.addEventListener('scroll', () => { if (nearBottom() && ui.newPill) ui.newPill.hidden = true; }, { passive: true });
    ui.newPill = el('button', 'cm-new', `<i class="bx bx-down-arrow-alt" aria-hidden="true"></i> ${esc(t('main.cliMsgNew'))}`);
    ui.newPill.type = 'button'; ui.newPill.hidden = true; ui.newPill.addEventListener('click', toBottom);
    ui.composerHost = buildComposer();
    wrap.append(ui.scroll, ui.newPill, ui.composerHost);
    S.bodyEl.appendChild(wrap);
    built = 'thread';
    paintMessages(true);
    syncComposer(); autosize();
}

async function openThread(id) {
    const th = threadOf(id) || {};
    saveCurrentDraft();
    cur = { id, name: th.name || t('main.cliMsgNoName'), phone: th.phone || '', messages: [], hasMore: false, loading: true, failed: false };
    view = 'thread'; built = '';
    render();
    await loadThread(id);
}
function saveCurrentDraft() {
    if (cur && ui.ta && built === 'thread') { if (ui.ta.value) drafts.set(cur.id, ui.ta.value); else drafts.delete(cur.id); }
}
function closeThread() {
    saveCurrentDraft();
    cur = null; view = 'list'; built = '';
    render();
    refreshList();
}
async function loadThread(id) {
    let out = null;
    try { out = await getJson(`${API}/threads/${id}?lang=${lang()}`); } catch { out = null; }
    if (!cur || cur.id !== id) return;
    if (out && out.status === 401) { window.location.replace('Login.html'); return; }
    if (out && out.ok) {
        cur.name = out.body.thread.name || cur.name; cur.phone = out.body.thread.phone || cur.phone;
        cur.messages = out.body.messages || []; cur.hasMore = !!out.body.hasMore; cur.loading = false; cur.failed = false;
        if (out.body.abilities) S.ab = out.body.abilities;
        const th = threadOf(id); if (th) th.unread = 0; // abrirla la marca como leída
        saveThreadCache(cur);
        S.titleEl.textContent = cur.name;
        render();
        paintMessages(true);
        return;
    }
    if (out && out.status === 404) { showToast(errMessage(out)); closeThread(); await S.load(); render(); return; }
    if (out && out.status === 403) { S.mode = out.body && out.body.code === 'CONN_OFF' ? 'closed' : 'forbidden'; view = 'list'; cur = null; built = ''; render(); return; }
    if (out && out.status === 503) { S.mode = 'unavailable'; view = 'list'; cur = null; built = ''; render(); return; }
    // sin señal: lo último que se vio de esta conversación
    const cached = readThreadCache(id);
    cur.loading = false;
    if (cached) { cur.messages = cached.messages || []; cur.hasMore = !!cached.hasMore; cur.name = cached.name || cur.name; cur.phone = cached.phone || cur.phone; cur.failed = false; } else cur.failed = true;
    S.offlineView = true;
    render();
    paintMessages(true);
}
async function loadOlder() {
    if (!cur || !cur.hasMore || loadingOlder || !cur.messages.length) return;
    const id = cur.id; loadingOlder = true; ui.older.disabled = true;
    try {
        const out = await getJson(`${API}/threads/${id}?before=${cur.messages[0].id}&lang=${lang()}`);
        if (!cur || cur.id !== id) return;
        if (!out.ok) { showToast(errMessage(out)); return; }
        const have = new Set(cur.messages.map((m) => m.id));
        cur.messages = (out.body.messages || []).filter((m) => !have.has(m.id)).concat(cur.messages);
        cur.hasMore = !!out.body.hasMore;
        const s = ui.scroll; const fromBottom = s.scrollHeight - s.scrollTop;
        paintMessages(false);
        s.scrollTop = s.scrollHeight - fromBottom; // se queda en el mismo mensaje que se estaba leyendo
    } catch { showToast(t('admin.loadError')); } finally { loadingOlder = false; if (ui.older) ui.older.disabled = false; }
}
// Los mensajes nuevos de la conversación abierta (los pide después del último que ya se tiene)
async function pullNew() {
    if (!cur || cur.loading) return;
    const id = cur.id; const last = cur.messages.length ? cur.messages[cur.messages.length - 1].id : 0;
    const out = await getJson(`${API}/threads/${id}?${last ? `after=${last}&` : ''}lang=${lang()}`);
    if (!cur || cur.id !== id || !out.ok) return;
    const have = new Set(cur.messages.map((m) => m.id));
    const fresh = (out.body.messages || []).filter((m) => !have.has(m.id));
    const th = threadOf(id); if (th) th.unread = 0;
    if (!fresh.length) return;
    const stick = nearBottom();
    cur.messages = cur.messages.concat(fresh);
    saveThreadCache(cur);
    paintMessages(stick || fresh.every((m) => m.side === 'biz'));
    if (!stick && fresh.some((m) => m.side === 'person')) ui.newPill.hidden = false;
}
async function send() {
    if (sending || !S.ab.canReply || !cur || !ui.ta) return;
    const id = cur.id; const text = ui.ta.value.trim();
    if (!text) return;
    if (charCount(text) > limits().text) { showErr(t('main.cliMsgErr_CONN_TOO_LONG', { max: limits().text })); return; }
    // la misma clave si es el mismo texto que ya se intentó (reintento seguro); otra si es otro texto
    let p = pending.get(id);
    if (!p || p.text !== text) { p = { text, key: newKey() }; pending.set(id, p); }
    sending = true; showErr(''); syncComposer();
    const result = await S.act({ method: 'POST', path: `/threads/${id}/messages`, body: { text, key: p.key }, description: `${t('menu.cliMessages')} · ${cur.name} · ${t('main.colMsgReplyAuth')}`, recordKey: `t${id}` });
    sending = false;
    if (!cur || cur.id !== id) { if (result.ok) { pending.delete(id); drafts.delete(id); } return; }
    if (result.ok) {
        pending.delete(id); drafts.delete(id);
        if (result.queued) showToast(t('main.cliMsgPending'));
        else if (result.body && result.body.message && !cur.messages.some((m) => m.id === result.body.message.id)) {
            cur.messages.push(result.body.message);
            const th = threadOf(id); if (th) { th.last = { side: 'biz', text: result.body.message.text, at: result.body.message.at }; th.at = result.body.message.at; }
            saveThreadCache(cur);
        }
        ui.ta.value = ''; autosize(); syncComposer();
        paintMessages(true);
        return;
    }
    if (S.mode !== 'ok') { view = 'list'; cur = null; built = ''; render(); return; } // «Conecta» se cerró mientras tanto
    if (result.body && result.body.code === 'CONN_NOT_FOUND') { pending.delete(id); showToast(errMessage(result)); closeThread(); return; }
    syncComposer();
    showErr(result.status === 0 ? t('main.cliMsgSendError') : errMessage(result)); // el texto se queda en la caja para intentarlo otra vez
}

// --- pintar --------------------------------------------------------------------------------------------------------------------------------
function render() {
    if (S.mode !== 'ok') { view = 'list'; cur = null; built = ''; }
    if (view === 'thread' && cur) {
        if (built === 'thread') {
            // lo mismo, sin recrear la caja: los avisos, los mensajes y el candado de «Responder»
            refreshBanners();
            if (ui.canBuilt !== !!S.ab.canReply) { const draft = ui.ta ? ui.ta.value : ''; if (draft) drafts.set(cur.id, draft); const fresh = buildComposer(); ui.composerHost.replaceWith(fresh); ui.composerHost = fresh; autosize(); }
            paintMessages(false); syncComposer();
            return;
        }
        buildThread();
        return;
    }
    view = 'list';
    if (built === 'list' && S.mode === 'ok' && S.data) { refreshBanners(); paintCards(); return; }
    buildList();
}
async function refreshList() {
    await S.load();
    render();
}
// El refresco automático: la conversación abierta (así queda leída) y después la lista
async function poll() {
    if (polling || sending || !visible()) return;
    polling = true;
    try {
        if (view === 'thread' && cur && !cur.loading) { try { await pullNew(); } catch { /* sin señal: se reintenta */ } }
        const before = JSON.stringify([S.mode, S.offlineView, threads()]);
        await S.load();
        if (view === 'thread' && cur) { const th = threadOf(cur.id); if (th) th.unread = 0; }
        if (JSON.stringify([S.mode, S.offlineView, threads()]) !== before) render();
    } finally { polling = false; }
}

S.onBack = () => { if (view === 'thread') { closeThread(); return true; } return false; };
document.addEventListener('sgn:offline-queue-changed', async () => {
    // al salir la cola, los mensajes ya existen en el servidor: se pide lo nuevo de la conversación abierta (primero se lee la cola, porque este aviso llega antes que el de AppBizCommon.js)
    if (view !== 'thread' || !cur) return;
    await S.refreshQueue();
    if (cur && !queuedCountOf(cur.id) && navigator.onLine) pullNew().catch(() => {});
});
setInterval(poll, POLL_MS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
window.addEventListener('online', () => poll());
S.boot(render);
})();
