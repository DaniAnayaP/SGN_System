// ---------------------------------------------------------------------------
// Mis clientes › Atención a clientes › Mensajes de clientes (Daniel, 2026-12-19; «Conecta», pieza 1: persona ↔ negocio).
// La bandeja donde el NEGOCIO contesta lo que sus clientes le escriben desde su app («Mi cartera», /mi). Es un CHAT de dos paneles (no una tabla): a la izquierda las conversaciones (nombre, celular tapado,
// vista previa, hora y cuántos mensajes sin leer) y a la derecha la conversación abierta, con su caja para responder.
//   · El negocio NO escribe primero: solo contesta dentro de una conversación que el cliente abrió (los comunicados son la pieza 2).
//   · Ver la pantalla es la hoja «Mensajes de clientes» del árbol; el botón «Responder» (colMsgReplyAuth) es otra hoja: sin ella la caja se ve BLOQUEADA con su candado (no escondida) y el servidor la rechaza igual.
//   · Un mensaje: hasta 1000 letras, sin números de tarjeta (SGN no guarda tarjetas ni mueve dinero). Se guardan CIFRADOS en el servidor; el texto nunca va a bitácoras ni al historial de cambios.
//   · Cada mensaje lleva una clave de reintento (key): si el envío se corta y se vuelve a intentar con el mismo texto, el servidor no lo duplica.
//   · Se refresca solo cada 10 segundos MIENTRAS la pestaña está a la vista (pide solo los mensajes nuevos con «after»); «Cargar mensajes anteriores» pide los viejos con «before».
//   · Con el interruptor general «Conecta» cerrado por SGN solo se ve el aviso «todavía no está abierto».
// COMUNICADOS (pieza 2, 2026-12-21): una pestaña aparte con el mismo aviso para todos los clientes ligados a Umbral (ver más abajo). «Enviar comunicados» (colMsgAnnounceAuth) es otra hoja del árbol.
// Rutas en endConnectBusinessRoutes.js (/api/business/connect/*). Sin tabla y sin Control Interno: lo escrito nunca se copia a otro lado (el historial de cambios solo dice «Comunicado #N enviado a N clientes», sin el texto).
// ---------------------------------------------------------------------------
(function () {
const C = window.CliCommon;
const { t } = C;
const API = '/api/business/connect';
const POLL_MS = 10000;
const NEAR_BOTTOM_PX = 80;
const $ = (id) => document.getElementById(id);
const st = {
    ab: {}, limits: { text: 1000, page: 40, perDay: 300 },
    threads: [], selectedId: 0, search: '',
    thread: null, messages: [], hasMore: false, lastDay: '',
    drafts: new Map(),      // id de conversación → lo que se estaba escribiendo (sobrevive a cambiar de conversación)
    pending: new Map(),     // id de conversación → { text, key }: el envío en curso o fallido, para reintentarlo con la MISMA clave
    sending: false, polling: false, loadingOlder: false, openSeq: 0, gate: '', listSig: '', timer: null,
};

// ---- red ----
const langParam = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const withLang = (url) => `${url}${url.includes('?') ? '&' : '?'}lang=${langParam()}`;
const get = (url) => C.api('GET', withLang(url));
const post = (url, data) => C.api('POST', withLang(url), { ...data, lang: langParam() });
const ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function newKey() {
    const bytes = new Uint8Array(24);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, (b) => ALPHA[b % ALPHA.length]).join('');
}
// «closed» (Conecta cerrado), «unavailable» (falta la llave de cifrado), «locked» (sin la hoja de esta pantalla) o '' (otro error)
function gateOf(err) {
    const status = err && err.status; const code = err && err.body && err.body.code;
    if (code === 'CONN_OFF') return 'closed';
    if (code === 'CONN_KEY_MISSING' || code === 'CONN_KEY_BAD' || status === 503) return 'unavailable';
    if (code === 'EC_FORBIDDEN' || status === 403 || (status === 404 && !code)) return 'locked';
    return '';
}
const isNetworkError = (err) => !(err && err.status);
function errText(err, fallbackKey) {
    const code = err && err.body && err.body.code;
    const key = `main.cliMsgErr_${code}`;
    if (code && t(key) !== key) return t(key, { max: st.limits.text });
    return t(fallbackKey || 'main.cliMsgSendError');
}

// ---- hora ----
const locale = () => C.lang();
const parseAt = (raw) => { const d = new Date(raw); return Number.isNaN(d.getTime()) ? null : d; };
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const clock = (d) => d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const isToday = (d) => dayKey(d) === dayKey(new Date());
function isYesterday(d) { const now = new Date(); return dayKey(d) === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)); }
function dayLabel(d) {
    if (isToday(d)) return t('main.cliMsgToday');
    if (isYesterday(d)) return t('main.cliMsgYesterday');
    return d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
function listStamp(raw) {
    const d = parseAt(raw);
    if (!d) return '';
    if (isToday(d)) return clock(d);
    if (isYesterday(d)) return t('main.cliMsgYesterday');
    return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' });
}
const fullStamp = (d) => d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });

// ---- avisos grandes (en lugar de la pantalla) ----
function showGate(which) {
    st.gate = which;
    $('cmsg-closed').hidden = which !== 'closed';
    $('cmsg-unavailable').hidden = which !== 'unavailable';
    $('cmsg-locked').hidden = which !== 'locked';
    $('cmsg-body').hidden = !!which;
}
const setOffline = (offline) => { $('cmsg-offline').hidden = !offline; };
const showError = (text) => { const p = $('cmsg-error'); p.textContent = text || ''; p.hidden = !text; };

// ---- la lista de conversaciones ----
const nameOf = (th) => th.name || t('main.cliMsgNoName');
function filtered() {
    const q = st.search.trim().toLowerCase();
    if (!q) return st.threads;
    return st.threads.filter((th) => `${th.name || ''} ${th.phone || ''} ${th.last ? th.last.text : ''}`.toLowerCase().includes(q));
}
function listItem(th) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = `cmsg-item${th.unread ? ' cmsg-item-unread' : ''}`; btn.dataset.id = String(th.id);
    if (th.id === st.selectedId) btn.setAttribute('aria-current', 'true');
    btn.setAttribute('aria-label', `${nameOf(th)}${th.unread ? ` · ${t('main.cliMsgUnreadAria', { n: th.unread })}` : ''}`);
    const av = document.createElement('span'); av.className = 'cmsg-av'; av.setAttribute('aria-hidden', 'true');
    av.textContent = (Array.from(nameOf(th).trim())[0] || '?').toUpperCase();
    const main = document.createElement('span'); main.className = 'cmsg-item-main';
    const top = document.createElement('span'); top.className = 'cmsg-item-top';
    const name = document.createElement('strong'); name.className = 'cmsg-item-name'; name.textContent = nameOf(th);
    if (th.blocked) { name.title = t('main.cliMsgBlockedTag'); name.textContent = `${nameOf(th)} · ${t('main.cliMsgBlockedTag')}`; }
    const time = document.createElement('span'); time.className = 'cmsg-item-time'; time.textContent = listStamp(th.last ? th.last.at : th.at);
    top.append(name, time);
    const phone = document.createElement('span'); phone.className = 'cmsg-item-phone'; phone.textContent = th.phone || '';
    const bottom = document.createElement('span'); bottom.className = 'cmsg-item-bottom';
    const preview = document.createElement('span'); preview.className = 'cmsg-item-preview';
    preview.textContent = th.last ? `${th.last.side === 'biz' ? `${t('main.cliMsgYou')}: ` : ''}${th.last.text}` : '';
    bottom.appendChild(preview);
    if (th.unread) { const badge = document.createElement('span'); badge.className = 'cmsg-badge'; badge.textContent = th.unread > 99 ? '99+' : String(th.unread); bottom.appendChild(badge); }
    main.append(top, phone, bottom);
    btn.append(av, main);
    li.appendChild(btn);
    return li;
}
function renderList(force) {
    const rows = filtered();
    // solo se repinta si algo cambió: así el refresco automático no mueve la lista ni le quita el foco a quien la recorre con el teclado
    const sig = JSON.stringify([st.selectedId, st.search, langParam(), rows]);
    if (!force && sig === st.listSig) return;
    st.listSig = sig;
    const ul = $('cmsg-list');
    const top = ul.scrollTop;
    const focusedId = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('cmsg-item') ? document.activeElement.dataset.id : '';
    ul.textContent = '';
    rows.forEach((th) => ul.appendChild(listItem(th)));
    ul.scrollTop = top;
    if (focusedId) { const again = ul.querySelector(`.cmsg-item[data-id="${focusedId}"]`); if (again) again.focus({ preventScroll: true }); }
    const empty = $('cmsg-list-empty');
    empty.hidden = rows.length > 0;
    ul.hidden = rows.length === 0; // sin conversaciones el aviso ocupa todo el panel
    if (!rows.length) {
        const searching = !!st.search.trim() && st.threads.length > 0;
        $('cmsg-list-empty-title').textContent = t(searching ? 'main.cliMsgNoMatch' : 'main.cliMsgListEmpty');
        $('cmsg-list-empty-hint').textContent = searching ? '' : t('main.cliMsgListEmptyHint');
    }
    const unread = st.threads.reduce((sum, th) => sum + (th.unread || 0), 0);
    const total = $('cmsg-unread-total');
    total.hidden = !unread; total.textContent = unread > 99 ? '99+' : String(unread);
    total.setAttribute('aria-label', t('main.cliMsgUnreadAria', { n: unread }));
}
function applyOverview(body) {
    st.ab = body.abilities || {};
    if (body.limits) st.limits = body.limits;
    st.threads = Array.isArray(body.threads) ? body.threads : [];
    // la conversación abierta siempre se ve sin leer cero mientras se está viendo
    const open = st.threads.find((th) => th.id === st.selectedId);
    if (open && threadVisible()) open.unread = 0;
    renderList();
    syncComposer();
}
const threadOf = (id) => st.threads.find((th) => th.id === id);

// ---- la conversación abierta ----
const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;
const threadVisible = () => !isNarrow() || $('cmsg-chat').dataset.view === 'thread';
const scroller = () => $('cmsg-scroll');
const nearBottom = () => { const s = scroller(); return s.scrollHeight - s.scrollTop - s.clientHeight < NEAR_BOTTOM_PX; };
const toBottom = () => { const s = scroller(); s.scrollTop = s.scrollHeight; $('cmsg-new').hidden = true; };

function bubble(m, d) {
    const row = document.createElement('div');
    row.className = `cmsg-row ${m.side === 'biz' ? 'cmsg-row-biz' : 'cmsg-row-person'}`; row.dataset.id = String(m.id);
    const box = document.createElement('div'); box.className = 'cmsg-bubble';
    if (m.side === 'biz' && m.by) { const by = document.createElement('span'); by.className = 'cmsg-by'; by.textContent = m.by; box.appendChild(by); }
    const body = document.createElement('p'); body.className = 'cmsg-body'; body.textContent = m.text;
    box.appendChild(body);
    if (d) { const time = document.createElement('span'); time.className = 'cmsg-time'; time.textContent = clock(d); time.title = fullStamp(d); box.appendChild(time); }
    row.appendChild(box);
    return row;
}
function appendBubble(m) {
    const box = $('cmsg-bubbles');
    const d = parseAt(m.at);
    if (d && dayKey(d) !== st.lastDay) {
        st.lastDay = dayKey(d);
        const sep = document.createElement('div'); sep.className = 'cmsg-day'; sep.textContent = dayLabel(d);
        box.appendChild(sep);
    }
    box.appendChild(bubble(m, d));
}
function renderBubbles() {
    $('cmsg-bubbles').textContent = '';
    st.lastDay = '';
    st.messages.forEach(appendBubble);
    $('cmsg-older').hidden = !st.hasMore;
}
// Agrega los mensajes que todavía no están (por id) al final. → cuántos eran nuevos
function addMessages(list) {
    const have = new Set(st.messages.map((m) => m.id));
    const fresh = list.filter((m) => !have.has(m.id));
    fresh.forEach((m) => { st.messages.push(m); appendBubble(m); });
    return fresh;
}
function showThreadPane(show) {
    $('cmsg-thread').hidden = !show;
    $('cmsg-placeholder').hidden = show;
    $('cmsg-chat').dataset.view = show ? 'thread' : 'list';
}
function paintHeader(th) {
    $('cmsg-thread-name').textContent = th ? nameOf(th) : '';
    $('cmsg-thread-phone').textContent = th ? th.phone || '' : '';
}
function saveDraft() {
    if (!st.selectedId) return;
    const value = $('cmsg-text').value;
    if (value) st.drafts.set(st.selectedId, value); else st.drafts.delete(st.selectedId);
}
function closeThread() {
    saveDraft();
    st.selectedId = 0; st.thread = null; st.messages = []; st.hasMore = false; st.openSeq += 1;
    showThreadPane(false);
    renderList(true);
}
async function openThread(id) {
    if (id !== st.selectedId) saveDraft();
    const known = threadOf(id);
    st.selectedId = id;
    const seq = ++st.openSeq;
    st.messages = []; st.hasMore = false; st.thread = null;
    showError('');
    paintHeader(known);
    $('cmsg-bubbles').textContent = ''; st.lastDay = ''; $('cmsg-older').hidden = true; $('cmsg-new').hidden = true;
    showThreadPane(true);
    const ta = $('cmsg-text');
    ta.value = st.drafts.get(id) || '';
    autosize(); syncComposer();
    renderList(true);
    try {
        const body = await get(`${API}/threads/${id}`);
        if (seq !== st.openSeq) return;
        st.thread = body.thread; st.messages = body.messages || []; st.hasMore = !!body.hasMore;
        if (body.abilities) st.ab = body.abilities;
        paintHeader(body.thread);
        renderBubbles();
        toBottom();
        const th = threadOf(id); if (th) th.unread = 0; // abrirla la marca como leída
        renderList();
        syncComposer();
        setOffline(false);
        if (!isNarrow()) ta.focus({ preventScroll: true });
    } catch (err) {
        if (seq !== st.openSeq) return;
        const gate = gateOf(err);
        if (gate) { showGate(gate); return; }
        if (err && err.body && err.body.code === 'CONN_NOT_FOUND') { Dashboard.showToast(errText(err), 'error'); closeThread(); await refresh(); return; }
        if (isNetworkError(err)) setOffline(true);
        Dashboard.showToast(t('main.cliLoadError'), 'error');
        closeThread();
    }
}
async function loadOlder() {
    if (!st.hasMore || st.loadingOlder || !st.selectedId || !st.messages.length) return;
    const id = st.selectedId; const seq = st.openSeq;
    st.loadingOlder = true;
    const btn = $('cmsg-older'); btn.disabled = true;
    try {
        const body = await get(`${API}/threads/${id}?before=${st.messages[0].id}`);
        if (seq !== st.openSeq) return;
        const have = new Set(st.messages.map((m) => m.id));
        st.messages = (body.messages || []).filter((m) => !have.has(m.id)).concat(st.messages);
        st.hasMore = !!body.hasMore;
        const s = scroller(); const fromBottom = s.scrollHeight - s.scrollTop;
        renderBubbles();
        s.scrollTop = s.scrollHeight - fromBottom; // se queda en el mismo mensaje que se estaba leyendo
    } catch (err) {
        Dashboard.showToast(gateOf(err) ? errText(err) : t('main.cliLoadError'), 'error');
    } finally { st.loadingOlder = false; btn.disabled = false; }
}
// Los mensajes nuevos de la conversación abierta (los pide después del último que ya se tiene)
async function pullNew() {
    const id = st.selectedId;
    if (!id || !st.thread || !threadVisible()) return;
    const seq = st.openSeq;
    const last = st.messages.length ? st.messages[st.messages.length - 1].id : 0;
    const body = await get(`${API}/threads/${id}${last ? `?after=${last}` : ''}`);
    if (seq !== st.openSeq) return;
    if (body.abilities) st.ab = body.abilities;
    const stick = nearBottom();
    const fresh = addMessages(body.messages || []);
    if (fresh.length) { if (stick || fresh.every((m) => m.side === 'biz')) toBottom(); else $('cmsg-new').hidden = false; }
    const th = threadOf(id); if (th) th.unread = 0;
}
// El refresco automático: primero la conversación abierta (así queda leída) y después la lista
async function refresh() {
    if (st.polling) return;
    st.polling = true;
    try {
        try { await pullNew(); } catch (err) { if (gateOf(err) || isNetworkError(err)) throw err; }
        const body = await get(API);
        if (st.gate) showGate('');
        applyOverview(body);
        setOffline(false);
    } catch (err) {
        const gate = gateOf(err);
        if (gate) showGate(gate); else if (isNetworkError(err)) setOffline(true);
    } finally { st.polling = false; }
}

// ---- la caja para responder ----
const charCount = (s) => Array.from(s).length;
function autosize() {
    const ta = $('cmsg-text');
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight + (ta.offsetHeight - ta.clientHeight), 160)}px`; // + los bordes, para que no salga una barra de más
}
function syncComposer() {
    const blocked = !!(st.thread && st.thread.blocked); // lote 3: la persona ya no recibe mensajes por Conecta (no se dice quién ni por qué)
    const can = !!st.ab.canReply && !blocked;
    const ta = $('cmsg-text'); const send = $('cmsg-send');
    const text = ta.value; const n = charCount(text); const max = st.limits.text;
    ta.disabled = !can;
    ta.readOnly = st.sending;
    const count = $('cmsg-count');
    count.textContent = `${n}/${max}`;
    count.classList.toggle('cmsg-count-warn', n >= max * 0.9 && n <= max);
    count.classList.toggle('cmsg-count-over', n > max);
    $('cmsg-locked-note').hidden = !!st.ab.canReply;
    $('cmsg-blocked-note').hidden = !blocked;
    send.disabled = !can || st.sending || !text.trim() || n > max;
    send.classList.toggle('cmsg-send-locked', !can);
    send.querySelector('i').className = `bx ${can ? 'bx-send' : 'bx-lock-alt'}`;
    send.title = can ? '' : t(blocked ? 'main.cliMsgBlockedNote' : 'main.cliMsgReplyLocked');
}
async function send() {
    if (st.sending || !st.ab.canReply || !st.selectedId) return;
    const id = st.selectedId; const ta = $('cmsg-text');
    const text = ta.value.trim();
    if (!text) return;
    if (charCount(text) > st.limits.text) { showError(t('main.cliMsgErr_CONN_TOO_LONG', { max: st.limits.text })); return; }
    // la misma clave si es el mismo texto que ya se intentó (reintento seguro); otra si es otro texto
    let p = st.pending.get(id);
    if (!p || p.text !== text) { p = { text, key: newKey() }; st.pending.set(id, p); }
    st.sending = true; showError(''); syncComposer();
    try {
        const out = await post(`${API}/threads/${id}/messages`, { text, key: p.key });
        st.pending.delete(id); st.drafts.delete(id);
        const th = threadOf(id);
        if (th && out.message) { th.last = { side: 'biz', text: out.message.text, at: out.message.at }; th.at = out.message.at; st.threads.sort((a, b) => String(b.at).localeCompare(String(a.at))); renderList(); }
        if (st.selectedId === id) {
            if (out.message) addMessages([out.message]);
            ta.value = ''; autosize(); toBottom();
        }
        setOffline(false);
    } catch (err) {
        const gate = gateOf(err);
        if (gate && gate !== 'locked') showGate(gate);
        else if (err && err.body && err.body.code === 'CONN_NOT_FOUND') { showError(errText(err)); st.pending.delete(id); await refresh(); }
        else if (err && err.body && err.body.code === 'CONN_PERSON_BLOCKED') { showError(errText(err)); st.pending.delete(id); if (st.thread) st.thread.blocked = true; const th = threadOf(id); if (th) th.blocked = true; renderList(true); }
        else showError(errText(err)); // el texto se queda en la caja para intentarlo otra vez
        if (isNetworkError(err)) setOffline(true);
    } finally {
        st.sending = false; syncComposer();
        if (st.selectedId === id && !isNarrow()) ta.focus({ preventScroll: true });
    }
}

// ---- comunicados (pieza 2): el mismo aviso para todos los clientes ligados; ellos dan «Enterado» y aquí solo se ve CUÁNTOS ----
// Ver la pestaña es la misma hoja de la pantalla; «Enviar comunicados» (colMsgAnnounceAuth) es otra hoja: sin ella el botón se ve con candado (no escondido) y el servidor la rechaza igual.
// El texto va cifrado en el servidor y NUNCA al historial de cambios (solo «Comunicado #N enviado a N clientes»). Un envío lleva clave de reintento: si se corta y se repite, no sale doble.
const ann = { items: [], audience: 0, cap: { limit: null, used: 0 }, limits: { title: 80, text: 1000 }, loaded: false, tab: 'chats', busy: false, confirming: false, key: '', timer: null };
const annErr = (err) => {
    const code = err && err.body && err.body.code;
    const key = `main.cliMsgAnnErr_${code}`;
    if (code && t(key) !== key) return t(key, { title: ann.limits.title, text: ann.limits.text });
    return errText(err, 'main.cliMsgSendError');
};
const showAnnError = (text) => { const p = $('cmsg-ann-error'); p.textContent = text || ''; p.hidden = !text; };
function applyAnn(body) {
    if (body.perms) st.ab = body.perms;
    ann.items = Array.isArray(body.announcements) ? body.announcements : [];
    ann.audience = Number(body.audience) || 0;
    ann.cap = body.cap || { limit: null, used: 0 };
    if (body.limits) ann.limits = body.limits;
    ann.loaded = true;
    renderAnn();
}
function annItem(a) {
    const li = document.createElement('li'); li.className = `cmsg-ann-item${a.retired ? ' is-retired' : ''}`; li.dataset.id = String(a.id);
    const head = document.createElement('div'); head.className = 'cmsg-ann-item-head';
    const title = document.createElement('h4'); title.className = 'cmsg-ann-item-title'; title.textContent = a.title;
    const d = parseAt(a.at);
    const meta = document.createElement('span'); meta.className = 'cmsg-ann-item-meta'; meta.textContent = [d ? fullStamp(d) : '', a.by ? t('main.cliMsgAnnBy', { name: a.by }) : ''].filter(Boolean).join(' · ');
    head.append(title, meta);
    const body = document.createElement('p'); body.className = 'cmsg-ann-item-body'; body.textContent = a.text;
    const foot = document.createElement('div'); foot.className = 'cmsg-ann-item-foot';
    const box = document.createElement('div'); box.className = 'cmsg-ann-enterados';
    const label = document.createElement('span'); label.textContent = t('main.cliMsgAnnEnterados', { n: a.enterados, m: a.recipients });
    const track = document.createElement('span'); track.className = 'cmsg-ann-bar-track'; track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span'); fill.className = 'cmsg-ann-bar-fill'; fill.style.width = `${a.recipients ? Math.min(100, Math.round((a.enterados / a.recipients) * 100)) : 0}%`;
    track.appendChild(fill); box.append(label, track);
    foot.appendChild(box);
    if (a.retired) { const tag = document.createElement('span'); tag.className = 'cmsg-ann-retired-tag'; tag.textContent = t('main.cliMsgAnnRetired'); foot.appendChild(tag); }
    else {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn-secondary'; btn.dataset.retire = String(a.id); btn.setAttribute('data-help-key', 'cliMsgAnnRetire');
        const locked = !st.ab.canAnnounce;
        btn.innerHTML = `<i class="bx ${locked ? 'bx-lock-alt' : 'bx-block'}" aria-hidden="true"></i> `;
        btn.appendChild(document.createTextNode(t('main.cliMsgAnnRetire')));
        btn.disabled = locked || ann.busy; if (locked) btn.title = t('main.cliMsgAnnNewLocked');
        foot.appendChild(btn);
    }
    li.append(head, body, foot);
    return li;
}
function renderAnn() {
    const can = !!st.ab.canAnnounce;
    const newBtn = $('cmsg-ann-new');
    newBtn.disabled = !can || ann.busy;
    newBtn.querySelector('i').className = `bx ${can ? 'bx-plus' : 'bx-lock-alt'}`;
    newBtn.title = can ? '' : t('main.cliMsgAnnNewLocked');
    $('cmsg-ann-locked').hidden = can;
    const cap = $('cmsg-ann-cap');
    cap.hidden = !ann.cap.limit; if (ann.cap.limit) cap.textContent = t('main.cliMsgAnnCapUsed', { used: ann.cap.used, limit: ann.cap.limit });
    const n = ann.audience;
    $('cmsg-ann-audience').textContent = t(n === 0 ? 'main.cliMsgAnnAudience0' : n === 1 ? 'main.cliMsgAnnAudience1' : 'main.cliMsgAnnAudienceN', { n });
    const list = $('cmsg-ann-list');
    list.textContent = '';
    ann.items.forEach((a) => list.appendChild(annItem(a)));
    $('cmsg-ann-empty').hidden = ann.items.length > 0 || !ann.loaded;
    annCount();
}
function annCount() {
    const n = charCount($('cmsg-ann-text').value);
    const c = $('cmsg-ann-count'); c.textContent = `${n}/${ann.limits.text}`;
    c.classList.toggle('cmsg-count-warn', n >= ann.limits.text * 0.9 && n <= ann.limits.text);
    c.classList.toggle('cmsg-count-over', n > ann.limits.text);
}
async function loadAnn() {
    try { applyAnn(await get(`${API}/announcements`)); if (st.gate) showGate(''); setOffline(false); }
    catch (err) { const gate = gateOf(err); if (gate) showGate(gate); else if (isNetworkError(err)) setOffline(true); else Dashboard.showToast(t('main.cliLoadError'), 'error'); }
}
function setTab(tab) {
    ann.tab = tab === 'ann' ? 'ann' : 'chats';
    const onAnn = ann.tab === 'ann';
    $('cmsg-chat').hidden = onAnn; $('cmsg-ann').hidden = !onAnn;
    const a = $('cmsg-tab-ann'); const c = $('cmsg-tab-chats');
    a.setAttribute('aria-selected', onAnn ? 'true' : 'false'); c.setAttribute('aria-selected', onAnn ? 'false' : 'true');
    a.tabIndex = onAnn ? 0 : -1; c.tabIndex = onAnn ? -1 : 0;
    if (onAnn) { renderAnn(); loadAnn(); }
}
function openAnnForm() {
    if (!st.ab.canAnnounce) return;
    ann.key = newKey(); ann.confirming = false;
    $('cmsg-ann-title').value = ''; $('cmsg-ann-text').value = ''; showAnnError('');
    $('cmsg-ann-form').hidden = false; annConfirmView(false); annCount();
    $('cmsg-ann-title').focus({ preventScroll: false });
}
function closeAnnForm() { $('cmsg-ann-form').hidden = true; ann.confirming = false; ann.key = ''; annConfirmView(false); showAnnError(''); $('cmsg-ann-new').focus({ preventScroll: true }); }
function annConfirmView(on) {
    ann.confirming = on;
    $('cmsg-ann-confirm').hidden = !on;
    $('cmsg-ann-title').readOnly = on; $('cmsg-ann-text').readOnly = on;
    $('cmsg-ann-go-label').textContent = t(on ? 'main.cliMsgAnnConfirmYes' : 'main.cliMsgAnnReview');
    if (on) { $('cmsg-ann-confirm-title').textContent = t('main.cliMsgAnnConfirmTitle', { n: ann.audience }); $('cmsg-ann-confirm-text').textContent = t('main.cliMsgAnnConfirmText'); }
}
async function submitAnn() {
    if (ann.busy || !st.ab.canAnnounce) return;
    const title = $('cmsg-ann-title').value.trim(); const text = $('cmsg-ann-text').value.trim();
    if (!title) { showAnnError(t('main.cliMsgAnnErr_CONN_TITLE')); $('cmsg-ann-title').focus(); return; }
    if (!text) { showAnnError(t('main.cliMsgAnnErr_CONN_EMPTY')); $('cmsg-ann-text').focus(); return; }
    if (charCount(title) > ann.limits.title) { showAnnError(t('main.cliMsgAnnErr_CONN_TITLE_LONG', { title: ann.limits.title })); return; }
    if (charCount(text) > ann.limits.text) { showAnnError(t('main.cliMsgAnnErr_CONN_TOO_LONG', { text: ann.limits.text })); return; }
    if (!ann.audience) { showAnnError(t('main.cliMsgAnnErr_CONN_ANN_NOBODY')); return; }
    if (!ann.confirming) { showAnnError(''); annConfirmView(true); return; } // primero se le enseña a cuántos va
    ann.busy = true; $('cmsg-ann-go').disabled = true; showAnnError('');
    try {
        const out = await post(`${API}/announcements`, { title, text, key: ann.key });
        applyAnn(out);
        closeAnnForm();
        Dashboard.showToast(t('main.cliMsgAnnSent'), 'success');
    } catch (err) {
        annConfirmView(false);
        const gate = gateOf(err);
        if (gate && gate !== 'locked') showGate(gate);
        else showAnnError(annErr(err)); // el texto se queda en el formulario; la misma clave evita que un reintento salga doble
        if (isNetworkError(err)) setOffline(true);
    } finally { ann.busy = false; $('cmsg-ann-go').disabled = false; renderAnn(); }
}
async function retireAnn(id) {
    if (ann.busy || !st.ab.canAnnounce) return;
    if (!window.confirm(t('main.cliMsgAnnRetireAsk'))) return;
    ann.busy = true; renderAnn();
    try { applyAnn(await post(`${API}/announcements/${id}/retire`, {})); Dashboard.showToast(t('main.cliMsgAnnRetireDone'), 'success'); }
    catch (err) { Dashboard.showToast(annErr(err), 'error'); }
    finally { ann.busy = false; renderAnn(); }
}

// ---- arranque ----
function wire() {
    $('cmsg-list').addEventListener('click', (event) => {
        const btn = event.target.closest('.cmsg-item');
        if (btn) openThread(Number(btn.dataset.id));
    });
    $('cmsg-search').addEventListener('input', (event) => { st.search = event.target.value; renderList(); });
    $('cmsg-back').addEventListener('click', closeThread);
    $('cmsg-older').addEventListener('click', loadOlder);
    $('cmsg-new').addEventListener('click', toBottom);
    $('cmsg-scroll').addEventListener('scroll', () => { if (nearBottom()) $('cmsg-new').hidden = true; }, { passive: true });
    const ta = $('cmsg-text');
    ta.addEventListener('input', () => { autosize(); syncComposer(); if ($('cmsg-error').textContent) showError(''); });
    ta.addEventListener('keydown', (event) => {
        // Enter manda; Shift+Enter hace un salto de línea (y no se manda mientras un teclado de otro idioma arma una letra)
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('cmsg-composer').requestSubmit(); }
    });
    $('cmsg-composer').addEventListener('submit', (event) => { event.preventDefault(); send(); });
    // comunicados
    $('cmsg-tab-chats').addEventListener('click', () => setTab('chats'));
    $('cmsg-tab-ann').addEventListener('click', () => setTab('ann'));
    $('cmsg-ann-new').addEventListener('click', openAnnForm);
    $('cmsg-ann-cancel').addEventListener('click', () => { if (ann.confirming) annConfirmView(false); else closeAnnForm(); });
    $('cmsg-ann-form').addEventListener('submit', (event) => { event.preventDefault(); submitAnn(); });
    $('cmsg-ann-text').addEventListener('input', () => { annCount(); if ($('cmsg-ann-error').textContent) showAnnError(''); });
    $('cmsg-ann-title').addEventListener('input', () => { if ($('cmsg-ann-error').textContent) showAnnError(''); });
    $('cmsg-ann-list').addEventListener('click', (event) => { const b = event.target.closest('[data-retire]'); if (b) retireAnn(Number(b.dataset.retire)); });
    // el refresco automático solo corre con la pestaña a la vista; al volver a verla se pone al día de inmediato
    st.timer = setInterval(() => { if (document.visibilityState !== 'visible') return; if (ann.tab === 'ann') { if (!ann.busy && $('cmsg-ann-form').hidden) loadAnn(); } else refresh(); }, POLL_MS); // en «Comunicados» se refresca cuántos dieron «Enterado» (sin tocar el formulario abierto)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
    window.addEventListener('online', () => refresh());
    window.addEventListener('offline', () => setOffline(true));
    // al agrandar la ventana desde el celular la conversación abierta se sigue viendo
    window.matchMedia('(max-width: 700px)').addEventListener('change', () => { if (st.selectedId) showThreadPane(true); });
    document.addEventListener('dashboard:language-changed', () => {
        renderList(true);
        if (st.thread) { renderBubbles(); }
        syncComposer();
        renderAnn(); if (ann.confirming) annConfirmView(true);
    });
}
(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: document.body.dataset.activePage });
        if (!role) return;
        wire();
        try {
            const body = await get(API);
            showGate('');
            applyOverview(body);
            renderList(true);
        } catch (err) {
            const gate = gateOf(err);
            if (gate) showGate(gate);
            else {
                showGate('');
                if (isNetworkError(err)) setOffline(true);
                Dashboard.showToast(t('main.cliLoadError'), 'error');
                renderList(true);
            }
        }
        syncComposer();
    } catch (err) {
        console.error('Mensajes de clientes: failed to initialize', err);
    }
})();
})();
