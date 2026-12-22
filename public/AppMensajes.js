// ---------------------------------------------------------------------------
// App · «Mensajes de clientes» (Daniel, 2026-12-19; «Conecta», pieza 1): la misma pantalla de la Web (Mis clientes › Atención a clientes › Mi negocio › Mensajes de clientes) hecha para el celular de quien contesta.
// La bandeja donde el NEGOCIO contesta lo que sus clientes le escriben desde su app («Mi cartera», /mi): una LISTA de conversaciones (nombre, celular tapado, vista previa, hora y sin leer) y, al tocar una, la CONVERSACIÓN con su caja
// para responder. El negocio NO escribe primero: solo contesta dentro de una conversación que el cliente abrió. Mismas rutas y reglas que la Web (/api/business/connect/*): aquí no hay rutas ni reglas nuevas.
//   · «Responder» es un botón del árbol: sin su hoja la caja se ve con candado (no escondida) y el servidor lo rechaza igual; con «Conecta» cerrado por SGN solo sale el aviso «todavía no está abierto»;
//   · la respuesta sirve SIN internet: queda en la cola («En cola») y se manda sola al volver la señal. Cada mensaje lleva su clave (key): si el envío se corta y se repite, el servidor no lo duplica;
//   · un mensaje: hasta 1000 letras, sin números de tarjeta; el servidor los guarda cifrados. Lo último que se vio queda en este celular, por cuenta, y SE VA al cerrar sesión (AppInicio.js, «sgn-am-connect-»);
//   · se refresca solo cada 10 segundos con la pantalla a la vista y con señal (pide solo los mensajes nuevos).
// LOTE 4 (pieza 9, 2026-12-22): la misma bandeja de la Web, con FILTROS (Todas · Sin leer · Mías · Resueltas), notas INTERNAS por conversación (etiqueta, a quién se asignó y «Resuelta»; el cliente NUNCA las ve) y la vista «Atender desde Umbral»
//   (un código de un solo uso, 15 minutos, para ligar el Umbral de quien tiene esta cuenta y contestar desde ahí; muestra a quién se le dio acceso y deja quitarlo). Etiquetar, asignar y resolver usan la hoja «Responder» (colMsgReplyAuth): sin ella
//   los controles se ven con candado y el servidor los rechaza igual. Etiquetar, asignar, resolver y quitar un acceso sirven SIN internet (quedan en la cola); GENERAR el código pide señal (un código en cola no serviría: dura 15 minutos y se ve una sola vez).
// COMUNICADOS (pieza 2, 2026-12-21): un botón «Comunicados» arriba de la lista abre su lista y su formulario (ver más abajo); «Enviar comunicados» (colMsgAnnounceAuth) es otra hoja del árbol.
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
let filter = 'all';        // 'all' | 'unread' | 'mine' | 'resolved' (lote 4)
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
const metaOf = (th) => (th && th.meta) || { tag: '', assignedTo: null, assignedName: '', resolved: false };
const tagName = (tag) => t(`main.cliMsgTag_${tag || 'none'}`);
const firstName = (full) => String(full || '').trim().split(/\s+/)[0] || '';
const meId = () => Number(S.data && S.data.me) || 0;
// Igual que el servidor (endConnectBiz.matchesFilter): «Resueltas» salen aparte; «Todas» y «Sin leer» no las traen; «Mías» = asignadas a quien mira
function matches(th, f) {
    const m = metaOf(th);
    if (f === 'resolved') return !!m.resolved;
    if (m.resolved) return false;
    if (f === 'unread') return th.unread > 0;
    if (f === 'mine') return !!meId() && m.assignedTo === meId();
    return true;
}
function filtered() {
    const q = search.trim().toLowerCase();
    const all = threads().filter((th) => matches(th, filter));
    if (!q) return all;
    return all.filter((th) => `${th.name || ''} ${th.phone || ''} ${th.last ? th.last.text : ''} ${tagName(metaOf(th).tag)}`.toLowerCase().includes(q));
}
const FILTERS = [['all', 'main.cliMsgFAll'], ['unread', 'main.cliMsgFUnread'], ['mine', 'main.cliMsgFMine'], ['resolved', 'main.cliMsgFResolved']];
function paintFilters() {
    if (!ui.filters) return;
    ui.filters.textContent = '';
    FILTERS.forEach(([f, key]) => {
        const n = threads().filter((th) => matches(th, f)).length;
        const b = el('button', `cm-filter${f === filter ? ' cm-filter-on' : ''}`, `<span>${esc(t(key))}</span>${n ? ` <b>${n}</b>` : ''}`);
        b.type = 'button'; b.setAttribute('aria-pressed', f === filter ? 'true' : 'false');
        b.addEventListener('click', () => { filter = f; paintFilters(); paintCards(); });
        ui.filters.appendChild(b);
    });
}
function chipsEl(th) {
    const m = metaOf(th);
    if (!m.tag && !m.assignedTo && !m.resolved) return '';
    const chip = (cls, icon, text) => `<span class="cm-chip ${cls}"><i class="bx ${icon}" aria-hidden="true"></i> ${esc(text)}</span>`;
    return `<span class="cm-item-tags">${m.tag ? chip(`cm-chip-${esc(m.tag)}`, 'bx-purchase-tag', tagName(m.tag)) : ''}${m.assignedTo ? chip('cm-chip-who', 'bx-user', m.assignedTo === meId() ? t('main.cliMsgYou') : firstName(m.assignedName)) : ''}${m.resolved ? chip('cm-chip-done', 'bx-check-circle', t('main.cliMsgResolvedTag')) : ''}</span>`;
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
            <span class="cm-item-top"><strong>${esc(name)}${th.blocked ? ` · ${esc(t('main.cliMsgBlockedTag'))}` : ''}</strong><span class="cm-item-time">${esc(listStamp(th.last ? th.last.at : th.at))}</span></span>
            <span class="cm-item-phone">${esc(th.phone || '')}</span>
            <span class="cm-item-bottom"><span class="cm-item-preview">${esc(preview)}</span>${queued ? `<i class="bx bx-cloud-upload cm-item-q" aria-hidden="true"></i>` : ''}${th.unread ? `<span class="cm-badge">${th.unread > 99 ? '99+' : th.unread}</span>` : ''}</span>
            ${chipsEl(th)}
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
        const searching = (!!search.trim() || filter !== 'all') && threads().length > 0;
        ui.empty.innerHTML = `<i class="bx bx-message-rounded-dots" aria-hidden="true"></i><p class="cm-empty-title">${esc(t(searching ? 'main.cliMsgNoMatch' : 'main.cliMsgListEmpty'))}</p>${searching ? '' : `<p class="cm-empty-hint">${esc(t('main.cliMsgListEmptyHint'))}</p>`}`;
    }
    paintFilters();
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
    const annBtn = el('button', 'home-carga-secondary-btn cm-annbtn', `<i class="bx bx-broadcast" aria-hidden="true"></i><span>${esc(t('main.cliMsgTabAnn'))}</span>`);
    annBtn.type = 'button'; annBtn.setAttribute('data-help-key', 'cliMsgTabs'); annBtn.addEventListener('click', openAnnView);
    const linkBtn = el('button', 'home-carga-secondary-btn cm-annbtn', `<i class="bx bx-link" aria-hidden="true"></i><span>${esc(t('main.cliMsgTabLink'))}</span>`);
    linkBtn.type = 'button'; linkBtn.setAttribute('data-help-key', 'cliMsgLink'); linkBtn.addEventListener('click', openLinkView);
    S.bodyEl.append(annBtn, linkBtn);
    ui.summary = el('p', 'cm-summary');
    const input = el('input', 'pm-app-input cm-search');
    input.type = 'search'; input.value = search; input.placeholder = t('main.cliMsgSearch'); input.setAttribute('aria-label', t('main.cliMsgSearch')); input.autocomplete = 'off'; input.setAttribute('data-help-key', 'cliMsgSearch');
    input.addEventListener('input', () => { search = input.value; paintCards(); });
    ui.filters = el('div', 'cm-filters'); ui.filters.setAttribute('role', 'group'); ui.filters.setAttribute('aria-label', t('main.cliMsgFiltersAria')); ui.filters.setAttribute('data-help-key', 'cliMsgFilters');
    ui.cards = el('div', 'cm-list'); ui.cards.setAttribute('data-help-key', 'cliMsgList');
    ui.cards.setAttribute('aria-label', t('main.cliMsgListAria'));
    ui.empty = el('div', 'cm-empty'); ui.empty.hidden = true;
    S.bodyEl.append(ui.summary, input, ui.filters, ui.cards, ui.empty, el('p', 'pm-app-note cm-secure', `<i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.cliMsgSecure'))}`));
    paintFilters(); paintCards();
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
    const blocked = !!(cur && cur.blocked); // lote 3: la persona ya no recibe mensajes por Conecta (no se dice quién ni por qué)
    const can = !!S.ab.canReply && !blocked;
    const n = charCount(ui.ta.value); const max = limits().text;
    ui.ta.disabled = !can;
    ui.ta.readOnly = sending;
    ui.count.textContent = `${n}/${max}`;
    ui.count.classList.toggle('cm-count-over', n > max);
    ui.lock.hidden = !!S.ab.canReply;
    if (ui.blockedNote) ui.blockedNote.hidden = !blocked;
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
    ui.blockedNote = el('p', 'pm-app-note cm-lock', `<i class="bx bx-block" aria-hidden="true"></i> ${esc(t('main.cliMsgBlockedNote'))}`); ui.blockedNote.hidden = !(cur && cur.blocked);
    ui.err = el('p', 'pm-app-note am-error', ''); ui.err.hidden = true; ui.err.setAttribute('role', 'alert');
    ui.count = el('span', 'cm-count', `0/${limits().text}`);
    const row = el('div', 'cm-composer-row');
    row.append(ui.count, S.button({ helpKey: 'cliMsgSend', icon: 'bx-send', label: t('main.colMsgReplyAuth'), allowed: can, onClick: send }));
    box.append(ui.ta, ui.lock, ui.blockedNote, ui.err, row);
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
    ui.meta = el('div', 'cm-meta'); ui.meta.setAttribute('role', 'group'); ui.meta.setAttribute('aria-label', t('main.cliMsgMetaAria')); ui.meta.setAttribute('data-help-key', 'cliMsgMeta');
    wrap.append(ui.meta);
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
    paintMeta();
    paintMessages(true);
    syncComposer(); autosize();
}
// Las notas internas de la conversación abierta (etiqueta, a quién se asignó, resuelta). Sin la hoja «Responder» se ven con candado.
function paintMeta() {
    if (!ui.meta || !cur) return;
    const th = threadOf(cur.id) || { meta: cur.meta }; const m = metaOf(th); const can = !!S.ab.canReply;
    ui.meta.textContent = '';
    const tag = el('select', 'pm-app-input cm-meta-sel'); tag.setAttribute('aria-label', t('main.cliMsgTagLbl'));
    ['', ...((S.data && S.data.tags) || ['cita', 'urgente', 'duda', 'factura'])].forEach((v) => { const o = document.createElement('option'); o.value = v; o.textContent = tagName(v); tag.appendChild(o); });
    tag.value = Array.from(tag.options).some((o) => o.value === m.tag) ? m.tag : '';
    const asg = el('select', 'pm-app-input cm-meta-sel'); asg.setAttribute('aria-label', t('main.cliMsgAssignLbl'));
    const none = document.createElement('option'); none.value = ''; none.textContent = t('main.cliMsgAssignNone'); asg.appendChild(none);
    const staff = ((S.data && S.data.staff) || []).slice().sort((a, b) => (a.id === meId() ? -1 : b.id === meId() ? 1 : String(a.name).localeCompare(String(b.name))));
    if (m.assignedTo && !staff.some((u) => u.id === m.assignedTo)) staff.push({ id: m.assignedTo, name: m.assignedName || '' }); // ya no puede ver la pantalla: sigue con su nombre hasta que se reasigne
    staff.forEach((u) => { const o = document.createElement('option'); o.value = String(u.id); o.textContent = u.id === meId() ? `${u.name} (${t('main.cliMsgYou')})` : u.name; asg.appendChild(o); });
    asg.value = m.assignedTo ? String(m.assignedTo) : '';
    const wrapSel = (label, sel) => { const l = el('label', 'cm-meta-f', `<span>${esc(label)}</span>`); l.appendChild(sel); return l; };
    tag.disabled = !can; asg.disabled = !can;
    if (!can) { tag.title = t('main.cliMsgReplyLocked'); asg.title = t('main.cliMsgReplyLocked'); }
    tag.addEventListener('change', () => putMeta({ tag: tag.value }, t('main.cliMsgTagLbl')));
    asg.addEventListener('change', () => { const v = Number(asg.value); putMeta({ assignedTo: v > 0 ? v : null }, t('main.cliMsgAssignLbl')); });
    const res = S.button({ helpKey: 'cliMsgMeta', icon: m.resolved ? 'bx-undo' : 'bx-check-circle', label: t(m.resolved ? 'main.cliMsgReopen' : 'main.cliMsgResolve'), allowed: can, secondary: true, onClick: () => putMeta({ resolved: !m.resolved }, t('main.cliMsgResolvedTag')) });
    ui.meta.append(wrapSel(t('main.cliMsgTagLbl'), tag), wrapSel(t('main.cliMsgAssignLbl'), asg), res);
}
async function putMeta(change, label) {
    if (!cur || !S.ab.canReply) return;
    const id = cur.id;
    const result = await S.act({ method: 'PUT', path: `/threads/${id}/meta`, body: change, description: `${t('menu.cliMessages')} · ${cur.name} · ${label}`, recordKey: `m${id}-${Object.keys(change)[0]}` });
    if (result.ok) {
        const th = threadOf(id);
        if (th) th.meta = result.queued ? { ...metaOf(th), ...(('tag' in change) ? { tag: change.tag } : {}), ...(('resolved' in change) ? { resolved: change.resolved } : {}), ...(('assignedTo' in change) ? { assignedTo: change.assignedTo, assignedName: change.assignedTo ? ((S.data.staff || []).find((u) => u.id === change.assignedTo) || {}).name || '' : '' } : {}) } : (result.body && result.body.meta) || th.meta;
        showToast(t(result.queued ? 'main.cliMsgPending' : 'main.cliMsgMetaSaved'));
    } else if (S.mode !== 'ok') { view = 'list'; cur = null; built = ''; render(); return; } // «Conecta» se cerró mientras tanto
    else showToast(result.status === 0 ? t('main.cliMsgSendError') : errMessage(result));
    if (cur && cur.id === id && built === 'thread') paintMeta(); // si algo falló, vuelve a lo que tiene guardado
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
        cur.name = out.body.thread.name || cur.name; cur.phone = out.body.thread.phone || cur.phone; cur.blocked = !!out.body.thread.blocked;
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
    if (result.body && result.body.code === 'CONN_PERSON_BLOCKED') { pending.delete(id); cur.blocked = true; const th = threadOf(id); if (th) th.blocked = true; syncComposer(); showErr(errMessage(result)); return; }
    syncComposer();
    showErr(result.status === 0 ? t('main.cliMsgSendError') : errMessage(result)); // el texto se queda en la caja para intentarlo otra vez
}


// --- COMUNICADOS (pieza 2): el mismo aviso para todos los clientes ligados a Umbral; ellos dan «Enterado» y aquí solo se ve CUÁNTOS ----------------------------
// Mismas rutas y reglas que la Web (/api/business/connect/announcements*). «Enviar comunicados» (colMsgAnnounceAuth) es otra hoja: sin ella el botón se ve con candado (no escondido) y el servidor lo rechaza igual.
// Mandar un comunicado sirve SIN internet: queda en la cola («En cola») y sale solo al volver la señal; lleva su clave, así que un reintento nunca sale doble. Lo último que se vio queda en este celular, por cuenta.
const ann = { items: [], audience: 0, cap: { limit: null, used: 0 }, limits: { title: 80, text: 1000 }, loaded: false, failed: false };
const annDraft = { title: '', text: '', key: '', confirming: false };
let annSending = false;
const annCacheKey = () => `${S.cfg.cachePrefix}ann-${userKey()}`;
function absorbAnn(body) {
    if (body.perms) S.ab = body.perms;
    ann.items = Array.isArray(body.announcements) ? body.announcements : [];
    ann.audience = Number(body.audience) || 0; ann.cap = body.cap || { limit: null, used: 0 };
    if (body.limits) ann.limits = body.limits;
    ann.loaded = true; ann.failed = false;
}
async function loadAnn() {
    let out = null;
    try { out = await getJson(`${API}/announcements?lang=${lang()}`); } catch { out = null; }
    if (out && out.status === 401) { window.location.replace('Login.html'); return; }
    if (out && out.ok) { S.offlineView = false; absorbAnn(out.body); try { localStorage.setItem(annCacheKey(), JSON.stringify(out.body)); } catch { /* sin espacio */ } return; }
    if (out && out.status === 403) { S.mode = out.body && out.body.code === 'CONN_OFF' ? 'closed' : 'forbidden'; return; }
    if (out && out.status === 503) { S.mode = 'unavailable'; return; }
    try { const cached = JSON.parse(localStorage.getItem(annCacheKey()) || 'null'); if (cached) { absorbAnn(cached); S.offlineView = true; return; } } catch { /* sin copia */ }
    ann.failed = true; S.offlineView = true;
}
function annErrMessage(result) {
    const code = result && result.body && result.body.code;
    const key = `main.cliMsgAnnErr_${code}`;
    if (code && t(key) !== key) return t(key, { title: ann.limits.title, text: ann.limits.text });
    return (result && result.body && result.body.message) || t('main.cliMsgSendError');
}
// Los comunicados que están en la cola de este celular (se ven ya, marcados «En cola»)
const queuedAnn = () => S.queue.filter((p) => p.method === 'POST' && p.rel === '/announcements' && p.body && p.body.title).map((p, i) => ({ id: `q${i}`, title: p.body.title, text: p.body.text || '', at: p.queuedAt, queued: true }));
function annCardEl(a) {
    const d = parseAt(a.at);
    const card = el('div', `pm-app-card cm-anncard${a.retired ? ' cm-ann-retired' : ''}`);
    const meta = [d ? d.toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }) : '', a.by ? t('main.cliMsgAnnBy', { name: a.by }) : ''].filter(Boolean).join(' · ');
    const pct = a.recipients ? Math.min(100, Math.round(((a.enterados || 0) / a.recipients) * 100)) : 0;
    card.innerHTML = `<div class="pm-app-line-main"><p><strong>${esc(a.title)}</strong></p></div>${meta || a.queued ? `<p class="cm-ann-meta">${a.queued ? `<i class="bx bx-cloud-upload" aria-hidden="true"></i> ${esc(t('home.agInQueue'))}${meta ? ' · ' : ''}` : ''}${esc(meta)}</p>` : ''}
        <p class="cm-ann-text">${esc(a.text)}</p>
        ${a.queued ? '' : `<div class="cm-ann-enterados"><span>${esc(t('main.cliMsgAnnEnterados', { n: a.enterados || 0, m: a.recipients || 0 }))}</span><span class="cm-ann-track" aria-hidden="true"><span class="cm-ann-fill" style="width:${pct}%"></span></span></div>`}`;
    if (a.retired) card.appendChild(el('p', 'cm-ann-meta', esc(t('main.cliMsgAnnRetired'))));
    else if (!a.queued) card.appendChild(S.button({ helpKey: 'cliMsgAnnRetire', icon: 'bx-block', label: t('main.cliMsgAnnRetire'), allowed: !!S.ab.canAnnounce, secondary: true, onClick: () => retireAnn(a.id) }));
    return card;
}
function buildAnn() {
    S.bodyEl.classList.remove('cm-thread-mode');
    S.bodyEl.innerHTML = '';
    S.titleEl.textContent = t('main.cliMsgTabAnn');
    S.banners();
    if (S.gate()) { built = ''; return; }
    S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.cliMsgAnnIntro'))));
    const can = !!S.ab.canAnnounce;
    S.bodyEl.appendChild(S.button({ helpKey: 'cliMsgAnnNew', icon: 'bx-plus', label: t('main.cliMsgAnnNew'), allowed: can, onClick: openAnnForm }));
    if (!can) S.bodyEl.appendChild(el('p', 'pm-app-note cm-lock', `<i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.cliMsgAnnNewLocked'))}`));
    if (ann.cap.limit) S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.cliMsgAnnCapUsed', { used: ann.cap.used, limit: ann.cap.limit }))));
    S.bodyEl.appendChild(el('h3', 'cm-ann-h', esc(t('main.cliMsgAnnListTitle'))));
    if (ann.failed && !ann.loaded) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); built = 'ann'; return; }
    const all = queuedAnn().concat(ann.items);
    const box = el('div', 'cm-annlist'); box.setAttribute('data-help-key', 'cliMsgAnnList');
    all.forEach((a) => box.appendChild(annCardEl(a)));
    S.bodyEl.appendChild(box);
    if (!all.length) S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.cliMsgAnnEmpty'))));
    built = 'ann';
}
async function openAnnView() {
    saveCurrentDraft();
    view = 'ann'; built = '';
    render();
    await loadAnn();
    if (view === 'ann') { built = ''; render(); }
}
function buildAnnForm() {
    S.bodyEl.classList.remove('cm-thread-mode');
    S.bodyEl.innerHTML = '';
    S.titleEl.textContent = t('main.cliMsgAnnNew');
    S.banners();
    const n = ann.audience;
    const title = el('input', 'pm-app-input'); title.type = 'text'; title.maxLength = ann.limits.title; title.id = 'cm-ann-title'; title.value = annDraft.title; title.placeholder = t('main.cliMsgAnnTitlePh'); title.autocomplete = 'off';
    const text = el('textarea', 'pm-app-input cm-text'); text.rows = 6; text.maxLength = ann.limits.text; text.id = 'cm-ann-text'; text.value = annDraft.text; text.placeholder = t('main.cliMsgAnnTextPh');
    const count = el('span', 'cm-count', `${charCount(annDraft.text)}/${ann.limits.text}`);
    const err = el('p', 'pm-app-note am-error', ''); err.hidden = true; err.setAttribute('role', 'alert');
    const confirm = el('div', 'pm-app-card cm-ann-confirm', `<p><strong>${esc(t('main.cliMsgAnnConfirmTitle', { n }))}</strong></p><p class="pm-app-note">${esc(t('main.cliMsgAnnConfirmText'))}</p>`);
    confirm.hidden = !annDraft.confirming; confirm.setAttribute('role', 'alertdialog');
    title.readOnly = annDraft.confirming; text.readOnly = annDraft.confirming;
    title.addEventListener('input', () => { annDraft.title = title.value; err.hidden = true; });
    text.addEventListener('input', () => { annDraft.text = text.value; count.textContent = `${charCount(text.value)}/${ann.limits.text}`; count.classList.toggle('cm-count-over', charCount(text.value) > ann.limits.text); err.hidden = true; });
    const fail = (msg) => { err.textContent = msg; err.hidden = false; };
    const lblT = el('label', 'cm-ann-lbl', esc(t('main.cliMsgAnnTitleLbl'))); lblT.htmlFor = 'cm-ann-title';
    const lblM = el('label', 'cm-ann-lbl', esc(t('main.cliMsgAnnTextLbl'))); lblM.htmlFor = 'cm-ann-text';
    const go = S.button({ helpKey: 'cliMsgAnnNew', icon: 'bx-send', label: t(annDraft.confirming ? 'main.cliMsgAnnConfirmYes' : 'main.cliMsgAnnReview'), allowed: !!S.ab.canAnnounce, onClick: async () => {
        const ti = annDraft.title.trim(); const tx = annDraft.text.trim();
        if (!ti) { fail(t('main.cliMsgAnnErr_CONN_TITLE')); return; }
        if (!tx) { fail(t('main.cliMsgAnnErr_CONN_EMPTY')); return; }
        if (charCount(ti) > ann.limits.title) { fail(t('main.cliMsgAnnErr_CONN_TITLE_LONG', { title: ann.limits.title })); return; }
        if (charCount(tx) > ann.limits.text) { fail(t('main.cliMsgAnnErr_CONN_TOO_LONG', { text: ann.limits.text })); return; }
        if (!ann.audience) { fail(t('main.cliMsgAnnErr_CONN_ANN_NOBODY')); return; }
        if (!annDraft.confirming) { annDraft.confirming = true; built = ''; render(); return; } // primero se le enseña a cuántos va
        await sendAnn(ti, tx, fail);
    } });
    const cancel = S.button({ helpKey: 'cliMsgAnnNew', icon: 'bx-x', label: t('main.cliMsgAnnCancel'), allowed: true, secondary: true, onClick: () => { if (annDraft.confirming) { annDraft.confirming = false; built = ''; render(); } else closeAnnForm(); } });
    S.bodyEl.append(lblT, title, lblM, text, el('div', 'cm-composer-row', ''), el('p', 'pm-app-note', esc(t(n === 0 ? 'main.cliMsgAnnAudience0' : n === 1 ? 'main.cliMsgAnnAudience1' : 'main.cliMsgAnnAudienceN', { n }))), err, confirm, go, cancel);
    S.bodyEl.querySelector('.cm-composer-row').appendChild(count);
    built = 'annform';
}
function openAnnForm() {
    if (!S.ab.canAnnounce) return;
    annDraft.title = ''; annDraft.text = ''; annDraft.key = newKey(); annDraft.confirming = false;
    view = 'annform'; built = ''; render();
}
function closeAnnForm() { annDraft.confirming = false; annDraft.key = ''; view = 'ann'; built = ''; render(); }
async function sendAnn(title, text, fail) {
    if (annSending || !S.ab.canAnnounce) return;
    annSending = true;
    const result = await S.act({ method: 'POST', path: '/announcements', body: { title, text, key: annDraft.key }, description: `${t('menu.cliMessages')} · ${t('main.cliMsgTabAnn')} · ${title}`, recordKey: `ann-${annDraft.key}` });
    annSending = false;
    if (result.ok) {
        if (result.queued) showToast(t('main.cliMsgPending'));
        else { if (result.body && result.body.announcements) { absorbAnn(result.body); try { localStorage.setItem(annCacheKey(), JSON.stringify(result.body)); } catch { /* sin espacio */ } } showToast(t('main.cliMsgAnnSent')); }
        annDraft.title = ''; annDraft.text = ''; annDraft.key = ''; annDraft.confirming = false;
        view = 'ann'; built = ''; render();
        return;
    }
    annDraft.confirming = false;
    if (S.mode !== 'ok') { view = 'list'; built = ''; render(); return; } // «Conecta» se cerró mientras tanto
    built = ''; render();
    const again = document.querySelector('.pm-app-note.am-error');
    if (again) { again.textContent = result.status === 0 ? t('main.cliMsgSendError') : annErrMessage(result); again.hidden = false; } // el texto se queda en el formulario; la misma clave evita que un reintento salga doble
}
async function retireAnn(id) {
    if (!S.ab.canAnnounce) return;
    if (!window.confirm(t('main.cliMsgAnnRetireAsk'))) return;
    const result = await S.act({ method: 'POST', path: `/announcements/${id}/retire`, body: {}, description: `${t('menu.cliMessages')} · ${t('main.cliMsgTabAnn')} · ${t('main.cliMsgAnnRetire')}`, recordKey: `annr-${id}` });
    if (result.ok) {
        if (result.queued) showToast(t('main.cliMsgPending'));
        else { if (result.body && result.body.announcements) { absorbAnn(result.body); try { localStorage.setItem(annCacheKey(), JSON.stringify(result.body)); } catch { /* sin espacio */ } } showToast(t('main.cliMsgAnnRetireDone')); }
        built = ''; render();
        return;
    }
    showToast(annErrMessage(result));
}

// --- ATENDER DESDE UMBRAL (lote 4, pieza 9) -------------------------------------------------------------------------------------------------------
// El código lo genera el servidor (12 letras y números, un solo uso, 15 minutos) y NUNCA se guarda en este celular: vive en esta variable mientras se ve y se borra al salir de la vista o al vencer.
// Generarlo pide señal (no se encola: vencería antes de salir). Quitar un acceso sí sirve sin internet (queda en la cola).
const lnk = { links: [], code: '', expiresAt: 0, minutes: 15, loaded: false, failed: false, busy: false, err: '', timer: null };
function clearCode() { lnk.code = ''; lnk.expiresAt = 0; lnk.err = ''; if (lnk.timer) { clearTimeout(lnk.timer); lnk.timer = null; } }
const linkErrMessage = (result) => (result && result.body && result.body.message) || t('main.cliLoadError');
async function loadLinks() {
    let out = null;
    try { out = await getJson(`${API}/links?lang=${lang()}`); } catch { out = null; }
    if (out && out.status === 401) { window.location.replace('Login.html'); return; }
    if (out && out.ok) { S.offlineView = false; lnk.links = Array.isArray(out.body.links) ? out.body.links : []; lnk.loaded = true; lnk.failed = false; return; }
    if (out && out.status === 403) { S.mode = out.body && out.body.code === 'CONN_OFF' ? 'closed' : 'forbidden'; return; }
    if (out && out.status === 503) { S.mode = 'unavailable'; return; }
    lnk.failed = !lnk.loaded; S.offlineView = true;
}
function linkRowEl(l) {
    const d = parseAt(l.at);
    const row = el('div', 'pm-app-card cm-linkrow');
    row.innerHTML = `<div class="pm-app-line-main"><p><strong>${esc(l.person || t('main.cliMsgNoName'))}</strong></p><p class="cm-ann-meta">${esc([l.mine ? t('main.cliMsgLinkMine') : l.account, d ? d.toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }) : ''].filter(Boolean).join(' · '))}</p></div>`;
    row.appendChild(S.button({ helpKey: 'cliMsgLinkList', icon: 'bx-trash', label: t('main.cliMsgLinkRemove'), allowed: true, secondary: true, onClick: () => removeLink(l) }));
    return row;
}
function buildLink() {
    S.bodyEl.classList.remove('cm-thread-mode');
    S.bodyEl.innerHTML = '';
    S.titleEl.textContent = t('main.cliMsgTabLink');
    S.banners();
    if (S.gate()) { built = ''; return; }
    S.bodyEl.appendChild(el('h3', 'cm-ann-h', esc(t('main.cliMsgLinkTitle'))));
    S.bodyEl.appendChild(el('p', 'pm-app-note', esc(t('main.cliMsgLinkIntro'))));
    S.bodyEl.appendChild(el('ol', 'cm-steps', `<li>${esc(t('main.cliMsgLinkStep1'))}</li><li>${esc(t('main.cliMsgLinkStep2'))}</li><li>${esc(t('main.cliMsgLinkStep3'))}</li>`));
    S.bodyEl.appendChild(S.button({ helpKey: 'cliMsgLinkNewBtn', icon: 'bx-key', label: t('main.cliMsgLinkNew'), allowed: true, onClick: makeCode }));
    if (lnk.code) {
        const at = new Date(lnk.expiresAt);
        const box = el('div', 'pm-app-card cm-code', `<strong class="cm-code-v" translate="no">${esc(lnk.code.replace(/(.{4})(?=.)/g, '$1 '))}</strong><span class="cm-ann-meta">${esc(t('main.cliMsgLinkExp', { min: lnk.minutes, time: Number.isNaN(at.getTime()) ? '' : clock(at) }))}</span>`);
        box.setAttribute('role', 'status');
        box.appendChild(S.button({ helpKey: 'cliMsgLinkNewBtn', icon: 'bx-copy', label: t('main.cliMsgLinkCopy'), allowed: true, secondary: true, onClick: copyCode }));
        S.bodyEl.appendChild(box);
    }
    if (lnk.err) { const p = el('p', 'pm-app-note am-error', esc(lnk.err)); p.setAttribute('role', 'alert'); S.bodyEl.appendChild(p); }
    S.bodyEl.appendChild(el('h3', 'cm-ann-h', esc(t('main.cliMsgLinkListTitle'))));
    if (lnk.failed && !lnk.loaded) { S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amNothingSaved')))); built = 'link'; return; }
    const box = el('div', 'cm-annlist'); box.setAttribute('data-help-key', 'cliMsgLinkList');
    lnk.links.forEach((l) => box.appendChild(linkRowEl(l)));
    S.bodyEl.appendChild(box);
    if (!lnk.links.length) S.bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('main.cliMsgLinkEmpty'))));
    built = 'link';
}
async function openLinkView() {
    saveCurrentDraft();
    view = 'link'; built = '';
    render();
    await loadLinks();
    if (view === 'link') { built = ''; render(); }
}
async function makeCode() {
    if (lnk.busy) return;
    if (!navigator.onLine) { lnk.err = t('main.cliMsgLinkNeedsNet'); built = ''; render(); return; }
    lnk.busy = true; lnk.err = '';
    let out = null;
    try {
        const res = await fetch(window.apiUrl ? apiUrl(`${API}/link-code?lang=${lang()}`) : `${API}/link-code?lang=${lang()}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: lang() }) });
        out = { ok: res.ok, status: res.status, body: await res.json().catch(() => ({})) };
    } catch { out = null; }
    lnk.busy = false;
    if (view !== 'link') return;
    if (out && out.status === 401) { window.location.replace('Login.html'); return; }
    if (out && out.ok) {
        lnk.code = String(out.body.code || ''); lnk.expiresAt = Date.parse(out.body.expiresAt) || (Date.now() + 15 * 60 * 1000); lnk.minutes = Number(out.body.minutes) || 15;
        if (Array.isArray(out.body.links)) { lnk.links = out.body.links; lnk.loaded = true; }
        if (lnk.timer) clearTimeout(lnk.timer);
        lnk.timer = setTimeout(() => { clearCode(); if (view === 'link') { built = ''; render(); } }, Math.max(1000, lnk.expiresAt - Date.now()));
    } else if (out && out.status === 403 && out.body && out.body.code === 'CONN_OFF') { S.mode = 'closed'; }
    else if (out && out.status === 409 && out.body && out.body.code === 'CONN_MAX_CODES') lnk.err = t('main.cliMsgErr_CONN_MAX_CODES', { n: out.body.cap || 3 });
    else lnk.err = out && out.status ? linkErrMessage(out) : t('main.cliMsgLinkNeedsNet');
    built = ''; render();
}
async function copyCode() {
    if (!lnk.code) return;
    try { await navigator.clipboard.writeText(lnk.code); showToast(t('main.cliMsgLinkCopied')); } catch { showToast(t('main.cliMsgLinkCopyFail')); }
}
async function removeLink(l) {
    if (!window.confirm(t('main.cliMsgLinkRemoveAsk', { name: l.person || '' }))) return;
    const result = await S.act({ method: 'DELETE', path: `/links/${l.id}`, body: {}, description: `${t('menu.cliMessages')} · ${t('main.cliMsgTabLink')} · ${t('main.cliMsgLinkRemove')}`, recordKey: `lnk-${l.id}` });
    if (result.ok) {
        if (result.queued) showToast(t('main.cliMsgPending'));
        else { if (result.body && Array.isArray(result.body.links)) lnk.links = result.body.links; showToast(t('main.cliMsgLinkRemoved')); }
        if (view === 'link') { built = ''; render(); }
        return;
    }
    showToast(result.status === 0 ? t('main.cliMsgSendError') : linkErrMessage(result));
}

// --- pintar --------------------------------------------------------------------------------------------------------------------------------
function render() {
    if (S.mode !== 'ok') { view = 'list'; cur = null; built = ''; clearCode(); }
    if (view === 'link') { if (built === 'link') { refreshBanners(); return; } buildLink(); return; }
    if (view === 'ann') { if (built === 'ann') { refreshBanners(); return; } buildAnn(); return; }
    if (view === 'annform') { if (built === 'annform') { refreshBanners(); return; } buildAnnForm(); return; }
    if (view === 'thread' && cur) {
        if (built === 'thread') {
            // lo mismo, sin recrear la caja: los avisos, los mensajes y el candado de «Responder»
            refreshBanners();
            if (ui.canBuilt !== !!S.ab.canReply) { const draft = ui.ta ? ui.ta.value : ''; if (draft) drafts.set(cur.id, draft); const fresh = buildComposer(); ui.composerHost.replaceWith(fresh); ui.composerHost = fresh; autosize(); }
            paintMeta(); paintMessages(false); syncComposer();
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
        if (view === 'annform' || view === 'link') return; // con el formulario abierto (o con el código a la vista) no se toca la pantalla
        if (view === 'ann') { const sig = JSON.stringify([S.mode, ann.items, ann.cap, S.queue.length]); await loadAnn(); if (JSON.stringify([S.mode, ann.items, ann.cap, S.queue.length]) !== sig && view === 'ann') { built = ''; render(); } return; } // se refresca cuántos dieron «Enterado»
        if (view === 'thread' && cur && !cur.loading) { try { await pullNew(); } catch { /* sin señal: se reintenta */ } }
        const before = JSON.stringify([S.mode, S.offlineView, threads()]);
        await S.load();
        if (view === 'thread' && cur) { const th = threadOf(cur.id); if (th) th.unread = 0; }
        if (JSON.stringify([S.mode, S.offlineView, threads()]) !== before) render();
    } finally { polling = false; }
}

S.onBack = () => {
    if (view === 'thread') { closeThread(); return true; }
    if (view === 'annform') { if (annDraft.confirming) { annDraft.confirming = false; built = ''; render(); } else closeAnnForm(); return true; }
    if (view === 'ann') { view = 'list'; built = ''; render(); refreshList(); return true; }
    if (view === 'link') { clearCode(); view = 'list'; built = ''; render(); refreshList(); return true; } // el código no se queda en pantalla al salir
    return false;
};
document.addEventListener('sgn:offline-queue-changed', async () => {
    // al salir la cola, los mensajes ya existen en el servidor: se pide lo nuevo de la conversación abierta (primero se lee la cola, porque este aviso llega antes que el de AppBizCommon.js)
    if (view === 'link') { await S.refreshQueue(); if (navigator.onLine) await loadLinks(); if (view === 'link') { built = ''; render(); } return; } // un acceso quitado que salió de la cola ya no aparece
    if (view === 'ann') { await S.refreshQueue(); if (navigator.onLine) await loadAnn(); if (view === 'ann') { built = ''; render(); } return; } // los comunicados que salieron de la cola ya aparecen con su conteo
    if (view !== 'thread' || !cur) return;
    await S.refreshQueue();
    if (cur && !queuedCountOf(cur.id) && navigator.onLine) pullNew().catch(() => {});
});
setInterval(poll, POLL_MS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
window.addEventListener('online', () => poll());
S.boot(render);
})();
