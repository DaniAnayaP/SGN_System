// ---------------------------------------------------------------------------
// Mensajes (pieza 2c de Planes de trabajo y pieza 1 de «Mensajes tipo Teams»): el panel del botón Mensajes de la barra de arriba. Pestañas: Todo (lo más nuevo, junto), Chats (conversaciones 1 a 1 con personas de la misma compañía),
// Grupos (personas que elige quien lo crea; se pueden mencionar con @), Planes (tus planes de trabajo con su avance y lo que traen sin leer) y Avisos (te compartieron un plan, te mencionaron, algo a tu cargo vence).
// Cada chat y cada grupo es un hilo genérico (Threads.js, tipos «chat» y «chat-group»): los mensajes no se editan ni se borran. Cada parte (Chats, Grupos, Crear grupo) es una hoja del árbol de accesos y el servidor decide todo
// (server.js, /api/business/messages/*): aquí solo se dibuja. Dashboard.js carga este archivo la primera vez que se toca el botón, pinta el globito de «sin leer» y lo actualiza cada minuto.
// Módulo global: Messages.toggle() / open() / close().
// ---------------------------------------------------------------------------
(function () {
'use strict';
const API = '/api/business/messages';
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fold = (text) => String(text == null ? '' : text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?';
const pad2 = (n) => String(n).padStart(2, '0');
const todayYmd = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
// «2026-03-18 15:04:05.123» (UTC) → «10:42» si es de hoy en la zona de quien lo ve, «18 mar» si no
function whenText(at) {
    if (!at) return '';
    const d = new Date(`${String(at).replace(' ', 'T')}Z`);
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}
const stampMs = (at) => { const d = new Date(`${String(at || '').replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? 0 : d.getTime(); };

async function api(method, path, body) {
    const res = await fetch(`${API}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.error || out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
async function plansApi() {
    const res = await fetch('/api/business/work-plans?status=active', { credentials: 'include' });
    if (!res.ok) return null; // sin la pantalla de planes: la pestaña no sale
    return res.json().catch(() => null);
}
// El texto de un error del servidor en el idioma de la pantalla (por su código).
function errText(err) {
    const code = err && err.body && err.body.code;
    const key = `main.msgErr_${code}`;
    const text = code ? Dashboard.t(key) : key;
    if (text !== key) return text;
    const ckey = `main.callErr_${code}`;
    const ctext = code ? Dashboard.t(ckey) : ckey;
    return ctext !== ckey ? ctext : t('main.msgErr_default');
}

let panel = null;
let state = {
    tab: 'all', view: 'list', chats: [], groups: [], mentions: [], plans: null, notices: [], summary: null, can: { chats: true, groups: true, createGroup: false, fullScreen: false, mentionAll: false, announcements: false, publishAnnouncement: false, announcementReport: false, channels: false, createChannel: false, calls: false, video: false, meetings: false, createMeeting: false, presence: false },
    people: [], blocked: [], canGrant: false, peopleQuery: '', activeChat: null, activeGroup: null, group: null, channels: [], activeChannel: null, channel: null, pick: null, loading: false, error: '',
    // Comunicados (etapa 2): lo recibido, lo publicado (por mí, o de toda la compañía con «Reporte de lectura») y cuál está abierto
    ann: { received: [], published: [], can: { publish: false, report: false }, counts: { unread: 0, pendingAck: 0, urgent: 0 }, seg: 'received' }, activeAnn: null,
    // Llamadas (etapa 4): el historial, el uso del mes (solo administración) y si Daily está configurado
    calls: { history: [], usage: null, configured: true },
    // Reuniones (etapa 4B): próximas y pasadas, los planes donde se pueden pasar acuerdos y cuál está abierta
    meetings: { upcoming: [], past: [], plans: [], configured: true, seg: 'upcoming' }, activeMeeting: null, meetingOpen: null,
    // Estado y presencia (etapa 5): el estado de cada persona { id: { state, message, until } } y el mío
    presence: {}, me: { state: 'online', message: '', until: '' },
};
let controller = null; // el hilo del chat o del grupo abierto
let pollTimer = 0;
// Pantalla completa (Conecta.html, Daniel 2026-11-30): la misma lista de siempre vive en la columna izquierda (el «panel» se dibuja ahí, sin flotar), la conversación abierta al centro y el detalle (las personas del grupo) a la derecha.
// null = el panel flotante de la barra de arriba. { root, left, center, side } = pantalla completa.
let full = null;
const scopeEl = () => (full ? full.root : panel); // donde viven los botones y campos: en pantalla completa también están el centro y la derecha

const isOpen = () => !!panel && (full ? true : panel.classList.contains('open'));
function destroyThread() { if (controller) { controller.destroy(); controller = null; } }

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------
async function loadAll() {
    state.loading = true;
    try {
        const [chats, notices, summary, plans, mentions, announcements, callsOut, meetingsOut, presenceOut] = await Promise.all([
            api('GET', '/chats').catch(() => ({ chats: [], groups: [] })),
            api('GET', `/notices?today=${todayYmd()}`).catch(() => ({ notices: [] })),
            api('GET', '/summary').catch(() => null),
            plansApi(),
            api('GET', '/mentions').catch(() => ({ mentions: [] })), // sin la hoja de Grupos no hay bandeja
            api('GET', '/announcements').catch(() => null), // sin la hoja «Comunicados» no hay pestaña
            callsApi('GET', '').catch(() => null), // sin la hoja «Llamar» no hay pestaña
            meetApi('GET', '').catch(() => null), // sin la hoja «Reuniones» no hay pestaña
            presApi('GET', '').catch(() => null), // sin la hoja «Estado» no hay puntitos
        ]);
        state.chats = chats.chats || [];
        state.groups = chats.groups || [];
        state.channels = chats.channels || [];
        state.presence = presenceOut ? presenceOut.presence || {} : {};
        if (presenceOut && presenceOut.me) state.me = presenceOut.me;
        state.meetings = { ...state.meetings, upcoming: meetingsOut ? meetingsOut.upcoming || [] : [], past: meetingsOut ? meetingsOut.past || [] : [], plans: meetingsOut ? meetingsOut.plans || [] : [], configured: meetingsOut ? meetingsOut.configured !== false : true };
        state.calls = callsOut ? { history: callsOut.history || [], usage: callsOut.usage || null, configured: callsOut.configured !== false } : { history: [], usage: null, configured: true };
        state.mentions = mentions.mentions || [];
        state.ann = { ...state.ann, received: announcements ? announcements.received || [] : [], published: announcements ? announcements.published || [] : [], can: announcements ? announcements.can || { publish: false, report: false } : { publish: false, report: false }, counts: announcements ? announcements.counts || state.ann.counts : { unread: 0, pendingAck: 0, urgent: 0 } };
        state.notices = notices.notices || [];
        state.summary = summary;
        const canBefore = JSON.stringify(state.can);
        if (summary && summary.can) state.can = summary.can;
        state.canChanged = JSON.stringify(state.can) !== canBefore;
        state.plans = plans ? (plans.plans || []) : null;
        state.error = '';
    } catch (err) {
        state.error = t('main.msgLoadError');
    }
    state.loading = false;
    if (window.Dashboard && Dashboard.setMessagesBadge && state.summary) Dashboard.setMessagesBadge(state.summary.total || 0);
    if (isOpen() && state.view === 'list') { if (state.canChanged) renderListHead(); renderBody(); }
    drawPresenceHeader();
    drawCallBanner(); // el botón «Nuevo mensaje» depende de lo que esta persona puede hacer (llega con el resumen)
}

// ---- lo que se dibuja ---------------------------------------------------------------------------------------------------------------------------
const planHref = (planId, itemId) => `PlanesTrabajo.html#plan=${planId}${itemId ? `&item=${itemId}` : ''}`;
const KIND_TAG = { chat: ['main.msgTagChat', 'g'], group: ['main.msgTagGroup', 'g'], channel: ['main.msgTagChannel', 'v'], plan: ['main.msgTagPlan', 'v'], shared: ['main.msgTagPlan', 'v'], mention: ['main.msgTagMention', ''], due: ['main.msgTagDue', 'w'] };
const tag = (kind) => { const [key, tone] = KIND_TAG[kind] || ['main.msgTagPlan', 'v']; return `<span class="msg-tag${tone ? ` msg-tag-${tone}` : ''}">${esc(t(key))}</span>`; };
function item({ av, avClass, title, time, text, tags, unread, attrs, dot }) {
    return `<button type="button" class="msg-item${unread ? ' msg-unread' : ''}" ${attrs}><span class="msg-av${avClass ? ` ${avClass}` : ''}" aria-hidden="true">${esc(av)}${dot || ''}</span>
        <span class="msg-main"><span class="msg-top"><b>${esc(title)}</b><time>${esc(time || '')}</time></span><span class="msg-text">${esc(text || '')}</span>${tags ? `<span class="msg-tags">${tags}</span>` : ''}</span>
        ${unread ? `<span class="msg-count">${unread === true ? '' : esc(unread)}</span>` : '<span></span>'}</button>`;
}
const chatItem = (c) => item({ av: initials(c.userName), dot: presenceDot(c.userId), title: c.userName, time: whenText(c.lastAt), text: `${c.lastMine ? `${t('main.msgYou')}: ` : ''}${c.lastDeleted ? t('main.msgDeleted') : (plain(c.lastBody) || t('main.msgAttachment'))}`, tags: tag('chat'), unread: c.unreadCount || 0, attrs: `data-msg-chat="${c.id}"` });
// ---- Canales (Conecta, etapa 2B): conversaciones que juntan a quien cumple un criterio de su Asignación a laborar --------------------------------------------
function channelTargetText(tg) {
    if (!tg) return '';
    if (tg.text) return tg.text;
    if (tg.kind === 'area') return `${t(tg.deptLabelKey)} › ${t(tg.labelKey, tg.labelParams)}`;
    return t(tg.labelKey, tg.labelParams);
}
const channelKindLabel = (kind) => t(`main.chKind_${kind}`);
function channelItem(c) {
    const text = c.lastAt ? `${c.lastMine ? t('main.msgYou') : first(c.lastAuthorName)}: ${c.lastDeleted ? t('main.msgDeleted') : (plain(c.lastBody) || t('main.msgAttachment'))}` : t('main.chNoMsgs');
    const unread = c.unreadCount ? (c.mentionsMe ? `@${c.unreadCount}` : c.unreadCount) : 0;
    const tags = `${tag('channel')}<span class="msg-tag">${esc(channelKindLabel(c.kind))}: ${esc(channelTargetText(c.target))}</span>${c.isMember ? '' : `<span class="msg-tag msg-tag-w">${esc(t('main.chNotMember'))}</span>`}`;
    return item({ av: '#', avClass: 'msg-av-sq', title: c.name, time: whenText(c.lastAt || c.createdAt), text, tags, unread, attrs: `data-msg-channel="${c.id}"` });
}
function channelSub(id) {
    const c = state.channels.find((x) => x.id === id);
    return c ? `${channelKindLabel(c.kind)}: ${channelTargetText(c.target)}` : '';
}
function openChannel(id, name) {
    if (full) { openFull('channel', id, name); return; }
    destroyThread();
    state.view = 'channel';
    state.activeChannel = { id, name };
    const sub = channelSub(id);
    setHead(`<span class="msg-head-chat">${backBtn('list')}<button type="button" class="msg-head-name" data-msg-act="channelinfo" data-help-key="chInfo"><b class="msg-title">${esc(name)}</b>${sub ? `<small>${esc(sub)} · ${esc(t('main.chSeePeople'))}</small>` : ''}</button></span><span class="msg-head-actions">${callBtns('channel', id)}${expandLink('channel', id)}${closeBtn()}</span>`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = '<div class="call-banner" data-call-banner hidden></div><div class="msg-chat"></div>';
    controller = Threads.mount(body.querySelector('.msg-chat'), { type: 'channel', id, chat: true, onChange: () => { loadAll(); } });
}
// Los datos del canal: qué lo junta, sus integrantes de hoy (se arman solos), renombrar y archivar (administración o quien lo creó).
async function openChannelInfo(id) {
    if (full) { if (full.root) full.root.classList.toggle('conecta-show-side'); return; }
    destroyThread();
    state.view = 'channelinfo';
    setHead(`<span class="msg-head-chat">${backBtn('channel')}<b class="msg-title">${esc(t('main.chInfo'))}</b></span>${closeBtn()}`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = `<p class="msg-empty">${esc(t('main.msgLoading'))}</p>`;
    try {
        const out = await api('GET', `/channels/${id}`);
        state.channel = out.channel;
        state.activeChannel = { id: out.channel.id, name: out.channel.name };
        drawChannelInfo();
    } catch (err) {
        body.innerHTML = `<p class="msg-empty msg-error">${esc(errText(err))}</p>`;
    }
}
function drawChannelInfo(target) {
    const c = state.channel;
    const body = target || (full ? full.side.querySelector('.conecta-side-in') : (panel && panel.querySelector('.msg-body')));
    if (!c || !body) return;
    const nameRow = c.canManage
        ? `<div class="msg-group-name"><label class="msg-lbl" for="msg-channel-rename">${esc(t('main.chNameLabel'))}</label><span class="msg-inline"><input type="text" id="msg-channel-rename" class="msg-search" maxlength="60" value="${esc(c.name)}" data-help-key="chRename"><button type="button" class="btn btn-secondary" data-msg-act="channelrename">${esc(t('main.chRename'))}</button></span></div>`
        : `<div class="msg-group-name"><span class="msg-lbl">${esc(t('main.chNameLabel'))}</span><b>${esc(c.name)}</b></div>`;
    const members = c.members.map((m) => `<div class="msg-member${state.can.presence ? ' pres-card-link' : ''}" data-msg-card="${m.id}"><span class="msg-av" aria-hidden="true">${esc(initials(m.name))}${presenceDot(m.id)}</span><span class="msg-main"><b>${esc(m.name)}${m.me ? ` <small>(${esc(t('main.msgYou'))})</small>` : ''}</b></span></div>`).join('');
    body.innerHTML = `<div class="msg-info" data-help-key="chMembers">${nameRow}
        <p class="msg-text ch-crit"><b>${esc(channelKindLabel(c.kind))}:</b> ${esc(channelTargetText(c.target))}</p>
        <p class="msg-text ch-hint">${esc(t('main.chAutoHint'))}</p>
        ${c.isMember ? '' : `<p class="msg-text ch-hint">${esc(t('main.chSupervising'))}</p>`}
        <div class="msg-info-h"><b>${esc(t(c.memberCount === 1 ? 'main.chPeopleTodayOne' : 'main.chPeopleToday', { n: c.memberCount }))}</b></div><div class="msg-list">${members || emptyNote('main.chNobody')}</div>
        ${c.canManage ? `<button type="button" class="btn btn-secondary msg-leave" data-msg-act="channelarchive" data-help-key="chArchive">${esc(t('main.chArchive'))}</button>` : ''}</div>`;
}
async function archiveChannelNow() {
    const c = state.channel; if (!c) return;
    const confirmFn = (window.Dashboard && Dashboard.confirm) || window.confirm;
    if (!(await confirmFn(t('main.chArchiveConfirm', { name: c.name })))) return;
    await groupAction(async () => {
        await api('DELETE', `/channels/${c.id}`);
        Dashboard.showToast(t('main.chArchived'), 'success');
        state.channel = null;
        if (full) fullCenterEmpty();
        showList();
        loadAll();
    });
}
// «Nuevo canal» (hoja «Crear canal»): nombre y qué junta al canal; muestra cuántas personas entrarían hoy.
async function openChannelForm() {
    let options;
    try { options = await api('GET', '/channels/options'); } catch (err) { Dashboard.showToast(errText(err), 'error'); return; }
    const refs = {
        site: options.sites.map((s) => [s.code, s.sucursal ? `${s.code} · ${s.sucursal}` : s.code]),
        department: options.departments.map((d) => [d.key, t(d.labelKey)]),
        area: options.areas.map((a) => [a.value, `${t(a.deptLabelKey)} › ${t(a.labelKey, a.labelParams)}`]),
        costCenter: options.costCenters.map((c) => [String(c.id), `${c.code} · ${c.name}`]),
        position: options.positions.map((p) => [String(p.id), p.name]),
    };
    const kinds = ['site', 'department', 'area', 'costCenter', 'position'];
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal-panel ann-form" role="dialog" aria-modal="true" aria-labelledby="ch-form-title" data-help-key="chForm">
        <h3 id="ch-form-title">${esc(t('main.msgNewChannel'))}</h3>
        <div class="ann-two">
            <div class="admin-field"><label for="ch-f-kind">${esc(t('main.chFKind'))}</label><select id="ch-f-kind" data-help-key="chFKind">${kinds.map((k) => `<option value="${k}">${esc(channelKindLabel(k))}</option>`).join('')}</select></div>
            <div class="admin-field"><label for="ch-f-ref">${esc(t('main.chFRef'))}</label><select id="ch-f-ref" data-help-key="chFRef"></select></div>
        </div>
        <div class="admin-field"><label for="ch-f-name">${esc(t('main.chFName'))}</label><input id="ch-f-name" type="text" maxlength="60" autocomplete="off" data-help-key="chFName"></div>
        <p class="msg-text ch-hint">${esc(t('main.chFAuto'))}</p>
        <p class="ann-count" id="ch-f-count" aria-live="polite"></p>
        <p class="admin-error" id="ch-f-error" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" id="ch-f-go" data-help-key="chFCreate">${esc(t('main.chFCreate'))}</button><button type="button" class="btn btn-secondary" id="ch-f-x">${esc(t('main.msgClose'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const $ = (sel) => overlay.querySelector(sel);
    const onKey = (event) => { if (event.key === 'Escape') shut(); };
    const shut = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) shut(); });
    $('#ch-f-x').addEventListener('click', shut);
    let nameTouched = false;
    let seq = 0;
    let timer = 0;
    const refresh = () => {
        const kind = $('#ch-f-kind').value;
        const ref = $('#ch-f-ref').value;
        const label = ($('#ch-f-ref').selectedOptions[0] || {}).textContent || '';
        if (!nameTouched) $('#ch-f-name').value = ref ? label.slice(0, 60) : '';
        const box = $('#ch-f-count');
        $('#ch-f-go').disabled = !ref;
        clearTimeout(timer);
        if (!ref) { box.textContent = t('main.chNoOptions'); return; }
        box.textContent = t('main.msgLoading');
        const mine = ++seq;
        timer = setTimeout(async () => {
            try {
                const out = await api('POST', '/channels/preview', { kind, ref });
                if (mine !== seq) return;
                box.textContent = out.count ? `${t(out.count === 1 ? 'main.chFCountOne' : 'main.chFCount', { n: out.count })}: ${out.sample.join(', ')}${out.count > out.sample.length ? '…' : ''}` : t('main.chFCountNone');
            } catch (err) { if (mine === seq) box.textContent = errText(err); }
        }, 200);
    };
    const fillRefs = () => {
        const list = refs[$('#ch-f-kind').value] || [];
        $('#ch-f-ref').innerHTML = list.map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`).join('');
        refresh();
    };
    $('#ch-f-kind').addEventListener('change', fillRefs);
    $('#ch-f-ref').addEventListener('change', refresh);
    $('#ch-f-name').addEventListener('input', () => { nameTouched = true; });
    fillRefs();
    $('#ch-f-name').focus();
    $('#ch-f-go').addEventListener('click', async () => {
        const errorEl = $('#ch-f-error');
        errorEl.hidden = true;
        $('#ch-f-go').disabled = true;
        try {
            const out = await api('POST', '/channels', { name: $('#ch-f-name').value, kind: $('#ch-f-kind').value, ref: $('#ch-f-ref').value });
            shut();
            Dashboard.showToast(t('main.chCreated'), 'success');
            state.tab = 'channels';
            await loadAll();
            renderBody();
            openChannel(out.channel.id, out.channel.name);
        } catch (err) {
            errorEl.textContent = errText(err);
            errorEl.hidden = false;
            $('#ch-f-go').disabled = false;
        }
    });
}

// ---- llamadas de voz y video (Conecta, etapa 4): botones, aviso de llamada en curso y el historial -------------------------------------------------------------------
const CALL_MARK_RE = /^\[\[call:(audio|video):(\d+|missed|declined|cancelled|cap)\]\]$/;
// la marca que deja una llamada en el hilo, como texto en el idioma de quien lo ve (para las vistas previas)
function plain(body) {
    const m = CALL_MARK_RE.exec(String(body || ''));
    if (!m) return body;
    return `${t(m[1] === 'video' ? 'main.callMark_video' : 'main.callMark_audio')} · ${/^\d+$/.test(m[2]) ? t('main.callMarkMin', { n: m[2] }) : t(`main.callMark_${m[2]}`)}`;
}
async function callsApi(method, path, body) {
    const res = await fetch(`/api/business/calls${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.error || out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function callBtns(threadType, id) {
    if (!state.can.calls) return '';
    const mk = (media, icon, key) => `<button type="button" class="msg-back conecta-call" data-msg-act="call" data-media="${media}" data-ttype="${threadType}" data-tid="${id}" aria-label="${esc(t(key))}" title="${esc(t(key))}" data-help-key="${media === 'video' ? 'callStartVideo' : 'callStartVoice'}"><i class="bx ${icon}" aria-hidden="true"></i></button>`;
    return `${mk('audio', 'bx-phone-call', 'main.callStartVoice')}${state.can.video ? mk('video', 'bx-video', 'main.callStartVideo') : ''}`;
}
function startCallFrom(el) {
    if (!window.Calls) { Dashboard.showToast(t('main.callErr_default'), 'error'); return; }
    window.Calls.start(el.dataset.ttype, Number(el.dataset.tid), el.dataset.media);
}
// la conversación abierta como { type, id } con el tipo de hilo
function threadNow() {
    if (state.activeChat) return { type: 'chat', id: state.activeChat.id };
    if (state.activeGroup) return { type: 'chat-group', id: state.activeGroup.id };
    if (state.activeChannel) return { type: 'channel', id: state.activeChannel.id };
    return null;
}
// «Llamada en curso · 3 personas · Unirme» sobre la conversación, si hay una llamada ahí
function drawCallBanner() {
    const root = scopeEl();
    const bar = root && root.querySelector('[data-call-banner]');
    if (!bar) return;
    const cur = threadNow();
    const info = window.Calls && window.Calls.live();
    const call = cur && info ? info.active.find((c) => c.threadType === cur.type && c.threadId === cur.id) : null;
    if (!call) { bar.hidden = true; bar.innerHTML = ''; return; }
    bar.hidden = false;
    bar.innerHTML = call.joined
        ? `<span><i class="bx bx-phone-call" aria-hidden="true"></i> ${esc(t('main.callYouAreIn'))}</span>`
        : `<span><i class="bx bx-phone-call" aria-hidden="true"></i> ${esc(t('main.callOngoing', { n: call.people }))}</span><button type="button" class="call-banner-btn" data-msg-act="calljoin" data-id="${call.id}" data-help-key="callJoin">${esc(t('main.callJoin'))}</button>`;
}
window.addEventListener('calls:live', () => { drawCallBanner(); });
window.addEventListener('calls:left', () => { loadAll(); });
function usageHtml(u) {
    return `<div class="call-usage" data-help-key="callUsage"><div class="call-usage-head"><b>${esc(t('main.callUsageTitle'))}</b><span>${esc(t('main.callUsageOf', { used: u.used, cap: u.cap }))}</span></div><div class="ann-bar" role="img" aria-label="${u.pct}%"><i style="width:${u.pct}%"></i></div>
        <div class="call-usage-edit"><label for="call-cap">${esc(t('main.callCapLabel'))}</label><input type="number" id="call-cap" min="0" max="1000000" value="${u.cap}"><button type="button" class="btn btn-secondary" data-msg-act="callcap">${esc(t('main.callCapSave'))}</button></div></div>`;
}
function callItem(h) {
    const missedIn = h.outcome === 'missed';
    const dirIcon = h.mine ? 'bx-phone-outgoing' : (missedIn ? 'bx-phone-off' : 'bx-phone-incoming');
    const detail = [t(h.media === 'video' ? 'main.callVideo' : 'main.callVoice'), h.minutes ? t('main.callMarkMin', { n: h.minutes }) : '', t(h.mine ? 'main.callOut' : 'main.callIn')].filter(Boolean).join(' · ');
    const opens = h.threadType ? `data-msg-callopen="${esc(h.threadType)}:${h.threadId}" data-label="${esc(h.label)}"` : '';
    const redial = h.threadType && state.can.calls ? `<button type="button" class="call-redial" data-msg-act="call" data-media="${h.media === 'video' && state.can.video ? 'video' : 'audio'}" data-ttype="${esc(h.threadType)}" data-tid="${h.threadId}" aria-label="${esc(t('main.callRedial'))}" title="${esc(t('main.callRedial'))}"><i class="bx bx-phone-call" aria-hidden="true"></i></button>` : '<span></span>';
    return `<div class="msg-item call-row${missedIn ? ' msg-unread' : ''}"><span class="msg-av msg-av-sq${missedIn ? ' msg-av-late' : ''}" aria-hidden="true"><i class="bx ${dirIcon}"></i></span>
        <span class="msg-main call-open" ${opens} role="button" tabindex="0"><span class="msg-top"><b>${esc(h.label || h.startedByName)}</b><time>${esc(whenText(h.createdAt))}</time></span><span class="msg-text">${esc(detail)}</span><span class="msg-tags"><span class="msg-tag${missedIn || h.outcome === 'declined' ? ' msg-tag-w' : ' msg-tag-g'}">${esc(t(`main.callOutcome_${h.outcome}`))}</span></span></span>${redial}</div>`;
}
function callsListHtml() {
    const c = state.calls;
    return `${c.configured ? '' : `<p class="msg-empty msg-error">${esc(t('main.callsNotConfigured'))}</p>`}${c.usage ? usageHtml(c.usage) : ''}${c.history.length ? c.history.map(callItem).join('') : emptyNote('main.msgNoCalls')}`;
}
async function saveCallCap() {
    const input = scopeEl().querySelector('#call-cap');
    if (!input) return;
    try { await callsApi('PUT', '/settings', { monthlyMinutes: Number(input.value) }); Dashboard.showToast(t('main.callCapSaved'), 'success'); await loadAll(); renderBody(); } catch (err) { Dashboard.showToast(errText(err), 'error'); }
}
// ---- reuniones programadas (Conecta, etapa 4B): lista, detalle con confirmar/unirse/acuerdos y el formulario para programar ----------------------------------------------------------
async function meetApi(method, path, body) {
    const res = await fetch(`/api/business/meetings${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.error || out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
const stampDate = (at) => new Date(`${String(at || '').replace(' ', 'T')}Z`);
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
function meetingItem(m) {
    const cancelled = m.status === 'cancelled';
    const tags = [
        annTag(t(m.media === 'video' ? 'main.callVideo' : 'main.callVoice'), ''),
        cancelled ? annTag(t('main.annTagCancelled'), '') : '',
        m.live ? annTag(t('main.mtgLive'), 'g') : '',
        !cancelled && m.myRsvp === 'no' ? annTag(t('main.mtgRsvpNo'), 'w') : '',
        !cancelled && m.myRsvp === 'pending' ? annTag(t('main.mtgRsvpPending'), 'w') : '',
    ].join('');
    return item({ av: initials(m.title), avClass: 'msg-av-sq', title: m.title, time: whenText(m.startAt), text: `${fullWhen(m.startAt)} · ${t('main.mtgMinutes', { n: m.durationMin })} · ${first(m.organizerName)}`, tags, unread: m.joinable || m.live ? true : 0, attrs: `data-msg-meeting="${m.id}"` });
}
function meetingsListHtml() {
    const mt = state.meetings;
    const seg = `<div class="ann-seg" role="tablist" data-help-key="mtgSeg">${[['upcoming', 'main.mtgSegUpcoming'], ['past', 'main.mtgSegPast']].map(([key, label]) => `<button type="button" role="tab" class="ann-seg-btn${mt.seg === key ? ' active' : ''}" aria-selected="${mt.seg === key}" data-msg-meetseg="${key}">${esc(t(label))}</button>`).join('')}</div>`;
    const rows = mt.seg === 'past' ? mt.past : mt.upcoming;
    return `${mt.configured ? '' : `<p class="msg-empty msg-error">${esc(t('main.callsNotConfigured'))}</p>`}${seg}${rows.length ? rows.map(meetingItem).join('') : emptyNote(mt.seg === 'past' ? 'main.mtgNoPast' : 'main.mtgNoUpcoming')}`;
}
function drawMeeting(host, m, plans) {
    const cancelled = m.status === 'cancelled';
    const tags = [annTag(t(m.media === 'video' ? 'main.callVideo' : 'main.callVoice'), ''), cancelled ? annTag(t('main.annTagCancelled'), '') : '', m.live ? annTag(t('main.mtgLive'), 'g') : ''].join('');
    const when = `${fullWhen(m.startAt)} · ${t('main.mtgMinutes', { n: m.durationMin })}`;
    const opens = stampDate(m.opensAt);
    const joinBlock = cancelled ? '' : (m.joinable
        ? `<div class="mtg-join"><button type="button" class="call-banner-btn mtg-join-btn" data-msg-act="meetjoin" data-id="${m.id}" data-help-key="mtgJoin"><i class="bx ${m.media === 'video' ? 'bx-video' : 'bx-phone-call'}" aria-hidden="true"></i> ${esc(t('main.mtgJoin'))}</button><small>${esc(m.live ? t('main.mtgInRoom', { n: m.people }) : t('main.mtgRoomOpen'))}</small></div>`
        : `<p class="ann-to">${esc(t('main.mtgOpensAt', { when: Number.isNaN(opens.getTime()) ? '' : opens.toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }))}</p>`);
    const rsvp = cancelled || m.isOrganizer ? '' : `<div class="mtg-rsvp" data-help-key="mtgRsvp"><span>${esc(t('main.mtgRsvpAsk'))}</span>${['yes', 'no'].map((a) => `<button type="button" class="ann-seg-btn${m.myRsvp === a ? ' active' : ''}" data-msg-act="meetrsvp" data-id="${m.id}" data-answer="${a}">${esc(t(a === 'yes' ? 'main.mtgRsvpYesBtn' : 'main.mtgRsvpNoBtn'))}</button>`).join('')}</div>`;
    const people = m.invitees.map((p) => `<div class="ann-row${state.can.presence ? ' pres-card-link' : ''}" data-msg-card="${p.id}"><span class="msg-av" aria-hidden="true">${esc(initials(p.name))}${presenceDot(p.id)}</span><span class="msg-main"><b>${esc(p.name)}${p.me ? ` <small>(${esc(t('main.msgYou'))})</small>` : ''}</b><span class="msg-text">${esc(p.isOrganizer ? t('main.mtgOrganizer') : t(`main.mtgRsvp_${p.rsvp}`))}</span></span>${m.isOrganizer && !p.isOrganizer && !cancelled ? `<button type="button" class="msg-x" data-msg-act="meetremove" data-id="${m.id}" data-user="${p.id}" aria-label="${esc(t('main.msgGroupRemove'))}: ${esc(p.name)}" title="${esc(t('main.msgGroupRemove'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : '<span></span>'}</div>`).join('');
    const planOptions = (plans || []).map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('');
    const agreements = m.agreements.map((a) => `<div class="mtg-ag"><div class="mtg-ag-text"><b>${esc(a.text)}</b><small>${esc([a.responsibleName ? t('main.mtgAgWho', { name: a.responsibleName }) : '', a.dueDate ? t('main.mtgAgDue', { date: a.dueDate }) : '', t('main.mtgAgBy', { name: first(a.createdByName) })].filter(Boolean).join(' · '))}</small></div>
        <div class="mtg-ag-acts">${a.planItemId ? `<a class="msg-link" href="PlanesTrabajo.html#plan=${a.planId}&item=${a.planItemId}">${esc(t('main.mtgAgInPlan'))} ›</a>` : (planOptions ? `<select data-ag-plan="${a.id}" aria-label="${esc(t('main.mtgAgToPlan'))}" data-help-key="mtgAgPlan">${planOptions}</select><button type="button" class="btn btn-secondary" data-msg-act="agplan" data-id="${m.id}" data-ag="${a.id}">${esc(t('main.mtgAgToPlan'))}</button>` : '')}${a.canDelete ? `<button type="button" class="msg-x" data-msg-act="agdel" data-id="${m.id}" data-ag="${a.id}" aria-label="${esc(t('main.mtgAgDelete'))}" title="${esc(t('main.mtgAgDelete'))}"><i class="bx bx-trash" aria-hidden="true"></i></button>` : ''}</div></div>`).join('');
    const whoOptions = `<option value="">${esc(t('main.mtgAgNoOne'))}</option>${m.invitees.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}`;
    const organizerActs = m.isOrganizer && !cancelled
        ? `<div class="ann-actions"><button type="button" class="btn btn-secondary" data-msg-act="meetedit" data-id="${m.id}"><i class="bx bx-edit" aria-hidden="true"></i> ${esc(t('main.mtgEdit'))}</button><button type="button" class="btn btn-secondary" data-msg-act="meetinvite" data-id="${m.id}"><i class="bx bx-user-plus" aria-hidden="true"></i> ${esc(t('main.mtgInviteMore'))}</button><button type="button" class="btn btn-secondary ann-danger" data-msg-act="meetcancel" data-id="${m.id}"><i class="bx bx-x-circle" aria-hidden="true"></i> ${esc(t('main.mtgCancel'))}</button></div>`
        : '';
    host.innerHTML = `<div class="msg-tags">${tags}</div><h3 class="ann-title">${esc(m.title)}</h3><p class="ann-meta">${esc(t('main.mtgBy', { by: m.organizerName }))} · ${esc(when)}</p>${joinBlock}${rsvp}
        ${m.agenda ? `<div class="ann-body ann-body-sm" data-help-key="mtgAgenda">${esc(m.agenda)}</div>` : ''}${organizerActs}
        <section class="mtg-sec"><h4>${esc(t('main.mtgInvitees', { n: m.invitees.length }))}</h4><div class="ann-rows">${people}</div></section>
        <section class="mtg-sec" data-help-key="mtgAgreements"><h4>${esc(t('main.mtgAgreements'))}</h4>${agreements || `<p class="msg-text">${esc(t('main.mtgNoAgreements'))}</p>`}
            <div class="mtg-ag-form"><input type="text" id="mtg-ag-text" class="msg-search" maxlength="300" placeholder="${esc(t('main.mtgAgPlaceholder'))}" aria-label="${esc(t('main.mtgAgPlaceholder'))}"><select id="mtg-ag-who" aria-label="${esc(t('main.mtgAgWhoLabel'))}">${whoOptions}</select><input type="date" id="mtg-ag-due" aria-label="${esc(t('main.mtgAgDueLabel'))}"><button type="button" class="btn" data-msg-act="agadd" data-id="${m.id}">${esc(t('main.mtgAgAdd'))}</button></div></section>`;
}
// Abrir una reunión: ve los invitados, confirma, entra a la sala y escribe los acuerdos.
async function openMeeting(id) {
    destroyThread();
    state.activeChat = null;
    state.activeGroup = null;
    state.activeChannel = null;
    state.activeAnn = null;
    state.activeMeeting = id;
    let out;
    try { out = await meetApi('GET', `/${id}`); } catch (err) { state.activeMeeting = null; Dashboard.showToast(errText(err), 'error'); loadAll(); return; }
    state.meetingOpen = out;
    const m = out.meeting;
    let host;
    if (full) {
        full.center.innerHTML = `<div class="conecta-head"><button type="button" class="msg-back conecta-back" data-msg-act="fullback" aria-label="${esc(t('main.msgFullListBack'))}" title="${esc(t('main.msgFullListBack'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button>
            <span class="msg-av msg-av-sq" aria-hidden="true">${esc(initials(m.title))}</span><span class="conecta-head-name"><b>${esc(m.title)}</b><small>${esc(t('main.msgTabMeetings'))}</small></span></div><div class="ann-view"></div>`;
        full.side.innerHTML = '';
        full.root.classList.add('conecta-has-chat', 'conecta-wide');
        full.root.classList.remove('conecta-show-side');
        host = full.center.querySelector('.ann-view');
    } else {
        state.view = 'meeting';
        setHead(`<span class="msg-head-chat">${backBtn('list')}<b class="msg-title">${esc(t('main.msgTabMeetings'))}</b></span><span class="msg-head-actions">${closeBtn()}</span>`, true);
        panel.querySelector('.msg-body').innerHTML = '<div class="ann-view"></div>';
        host = panel.querySelector('.ann-view');
    }
    drawMeeting(host, m, out.plans);
    markActiveItem();
    loadAll();
}
const meetHost = () => (full ? full.center.querySelector('.ann-view') : (panel && panel.querySelector('.ann-view')));
async function refreshMeeting(id) {
    try { const out = await meetApi('GET', `/${id}`); state.meetingOpen = out; const host = meetHost(); if (host && state.activeMeeting === id) drawMeeting(host, out.meeting, out.plans); } catch (err) { Dashboard.showToast(errText(err), 'error'); }
    loadAll();
}
// Buscar y elegir personas (con la hoja «Reuniones»): chips que se prenden y apagan. Devuelve { ids() }.
function peoplePicker(host, options) {
    const chosen = new Map();
    let found = [];
    host.innerHTML = `<input type="search" class="msg-search" placeholder="${esc(t('main.annFSearchPeople'))}" autocomplete="off" aria-label="${esc(t('main.annFSearchPeople'))}"><div class="ann-chips"></div>`;
    const input = host.querySelector('input');
    const chips = host.querySelector('.ann-chips');
    const draw = () => {
        const on = [...chosen.entries()].map(([id, name]) => `<button type="button" class="ann-chip" aria-pressed="true" data-p="${id}" data-name="${esc(name)}">${esc(name)}</button>`);
        const off = found.filter((p) => !chosen.has(p.id)).map((p) => `<button type="button" class="ann-chip" aria-pressed="false" data-p="${p.id}" data-name="${esc(p.name)}">${esc(p.name)}</button>`);
        chips.innerHTML = on.concat(off).join('') || `<span class="msg-text">${esc(t('main.msgNoPeopleGroup'))}</span>`;
    };
    chips.addEventListener('click', (event) => {
        const b = event.target.closest('[data-p]');
        if (!b) return;
        const id = Number(b.dataset.p);
        if (chosen.has(id)) chosen.delete(id); else chosen.set(id, b.dataset.name);
        draw();
        if (options && options.onChange) options.onChange();
    });
    let timer = 0;
    const search = async () => { try { const out = await api('GET', `/people?node=meetings&q=${encodeURIComponent(input.value)}`); found = out.people || []; } catch (err) { found = []; } draw(); };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 250); });
    search();
    return { ids: () => [...chosen.keys()] };
}
// Programar o cambiar una reunión. existing = el detalle de una reunión que ya existe (solo cambia título, temario, hora y duración).
async function openMeetingForm(existing) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const d = existing ? stampDate(existing.startAt) : new Date(Date.now() + 3600000);
    const durations = [15, 30, 45, 60, 90, 120, 180, 240];
    const groupOptions = [...state.groups.map((g) => `<option value="chat-group:${g.id}">${esc(g.name)} · ${esc(t('main.msgTagGroup'))}</option>`), ...state.channels.map((c) => `<option value="channel:${c.id}">${esc(c.name)} · ${esc(t('main.msgTagChannel'))}</option>`)].join('');
    overlay.innerHTML = `<div class="modal-panel ann-form" role="dialog" aria-modal="true" aria-labelledby="mtg-form-title" data-help-key="mtgForm">
        <h3 id="mtg-form-title">${esc(t(existing ? 'main.mtgEditTitle' : 'main.msgNewMeeting'))}</h3>
        <div class="admin-field"><label for="mtg-f-title">${esc(t('main.annFTitle'))}</label><input id="mtg-f-title" type="text" maxlength="120" autocomplete="off" value="${esc(existing ? existing.title : '')}"></div>
        <div class="admin-field"><label for="mtg-f-agenda">${esc(t('main.mtgAgendaLabel'))}</label><textarea id="mtg-f-agenda" rows="3" maxlength="2000" data-help-key="mtgAgenda">${esc(existing ? existing.agenda : '')}</textarea></div>
        <div class="ann-two"><div class="admin-field"><label for="mtg-f-date">${esc(t('main.mtgDate'))}</label><input id="mtg-f-date" type="date" value="${localDay(d)}" min="${localDay(new Date())}"></div>
            <div class="admin-field"><label for="mtg-f-time">${esc(t('main.mtgTime'))}</label><input id="mtg-f-time" type="time" value="${localTime(d)}"></div></div>
        <div class="ann-two"><div class="admin-field"><label for="mtg-f-dur">${esc(t('main.mtgDuration'))}</label><select id="mtg-f-dur">${durations.map((n) => `<option value="${n}"${existing && existing.durationMin === n ? ' selected' : (!existing && n === 30 ? ' selected' : '')}>${esc(t('main.mtgMinutes', { n }))}</option>`).join('')}</select></div>
            ${existing ? '<div></div>' : `<div class="admin-field"><label for="mtg-f-media">${esc(t('main.mtgMedia'))}</label><select id="mtg-f-media"><option value="audio">${esc(t('main.callVoice'))}</option>${state.can.video ? `<option value="video">${esc(t('main.callVideo'))}</option>` : ''}</select></div>`}</div>
        ${existing ? '' : `<fieldset class="ann-aud" data-help-key="mtgInvitees"><legend>${esc(t('main.mtgWhoInvite'))}</legend><div id="mtg-f-people"></div>
            ${groupOptions ? `<label class="admin-field"><span class="msg-text">${esc(t('main.mtgInviteGroup'))}</span><select id="mtg-f-group"><option value="">${esc(t('main.mtgInviteGroupNone'))}</option>${groupOptions}</select></label>` : ''}</fieldset>`}
        <p class="admin-error" id="mtg-f-error" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" id="mtg-f-go">${esc(t(existing ? 'main.mtgSave' : 'main.mtgCreate'))}</button><button type="button" class="btn btn-secondary" id="mtg-f-x">${esc(t('main.msgClose'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const $ = (sel) => overlay.querySelector(sel);
    const onKey = (event) => { if (event.key === 'Escape') shut(); };
    const shut = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) shut(); });
    $('#mtg-f-x').addEventListener('click', shut);
    $('#mtg-f-title').focus();
    const picker = existing ? null : peoplePicker($('#mtg-f-people'));
    $('#mtg-f-go').addEventListener('click', async () => {
        const errorEl = $('#mtg-f-error');
        errorEl.hidden = true;
        const when = new Date(`${$('#mtg-f-date').value}T${$('#mtg-f-time').value}`);
        const body = { title: $('#mtg-f-title').value, agenda: $('#mtg-f-agenda').value, startAt: Number.isNaN(when.getTime()) ? '' : when.toISOString(), durationMin: Number($('#mtg-f-dur').value) };
        if (!existing) {
            body.media = $('#mtg-f-media').value;
            body.inviteeIds = picker.ids();
            const g = $('#mtg-f-group') && $('#mtg-f-group').value;
            if (g) { const [type, gid] = g.split(':'); body.threadType = type; body.threadId = Number(gid); }
        }
        $('#mtg-f-go').disabled = true;
        try {
            const out = existing ? await meetApi('PATCH', `/${existing.id}`, body) : await meetApi('POST', '', body);
            shut();
            Dashboard.showToast(t(existing ? 'main.mtgSaved' : 'main.mtgCreated'), 'success');
            state.tab = 'meetings';
            await loadAll();
            renderBody();
            openMeeting(existing ? existing.id : out.id);
        } catch (err) {
            errorEl.textContent = errText(err);
            errorEl.hidden = false;
            $('#mtg-f-go').disabled = false;
        }
    });
}
// Invitar a más personas a una reunión que ya existe.
function openMeetingInvite(id) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal-panel ann-form" role="dialog" aria-modal="true" aria-labelledby="mtg-inv-title"><h3 id="mtg-inv-title">${esc(t('main.mtgInviteMore'))}</h3><div id="mtg-inv-people"></div><p class="admin-error" id="mtg-inv-error" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" id="mtg-inv-go">${esc(t('main.mtgInviteGo'))}</button><button type="button" class="btn btn-secondary" id="mtg-inv-x">${esc(t('main.msgClose'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const $ = (sel) => overlay.querySelector(sel);
    const onKey = (event) => { if (event.key === 'Escape') shut(); };
    const shut = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) shut(); });
    $('#mtg-inv-x').addEventListener('click', shut);
    const picker = peoplePicker($('#mtg-inv-people'));
    $('#mtg-inv-go').addEventListener('click', async () => {
        if (!picker.ids().length) return;
        try { await meetApi('PATCH', `/${id}`, { addInviteeIds: picker.ids() }); shut(); Dashboard.showToast(t('main.mtgInvited'), 'success'); refreshMeeting(id); } catch (err) { const el = $('#mtg-inv-error'); el.textContent = errText(err); el.hidden = false; }
    });
}
async function meetingAction(op, act) {
    const id = Number(act.dataset.id);
    try {
        if (op === 'meetjoin') { if (window.Calls) window.Calls.joinMeeting(id); else Dashboard.showToast(t('main.callErr_default'), 'error'); return; }
        if (op === 'meetrsvp') { await meetApi('POST', `/${id}/rsvp`, { answer: act.dataset.answer }); refreshMeeting(id); return; }
        if (op === 'meetedit') { openMeetingForm(state.meetingOpen.meeting); return; }
        if (op === 'meetinvite') { openMeetingInvite(id); return; }
        if (op === 'meetremove') { await meetApi('PATCH', `/${id}`, { removeInviteeIds: [Number(act.dataset.user)] }); refreshMeeting(id); return; }
        if (op === 'meetcancel') {
            const confirmFn = (window.Dashboard && Dashboard.confirm) || window.confirm;
            if (!(await confirmFn(t('main.mtgCancelConfirm')))) return;
            await meetApi('POST', `/${id}/cancel`);
            Dashboard.showToast(t('main.mtgCancelled'), 'success');
            refreshMeeting(id);
            return;
        }
        if (op === 'agadd') {
            const scope = scopeEl();
            const text = scope.querySelector('#mtg-ag-text');
            await meetApi('POST', `/${id}/agreements`, { text: text.value, responsibleUserId: scope.querySelector('#mtg-ag-who').value || null, dueDate: scope.querySelector('#mtg-ag-due').value });
            refreshMeeting(id);
            return;
        }
        if (op === 'agdel') { await meetApi('DELETE', `/${id}/agreements/${act.dataset.ag}`); refreshMeeting(id); return; }
        if (op === 'agplan') {
            const sel = scopeEl().querySelector(`[data-ag-plan="${act.dataset.ag}"]`);
            const out = await meetApi('POST', `/${id}/agreements/${act.dataset.ag}/plan`, { planId: Number(sel.value) });
            Dashboard.showToast(t('main.mtgAgPlanned'), 'success');
            refreshMeeting(id);
            return out;
        }
    } catch (err) { Dashboard.showToast(errText(err), 'error'); }
}
// ---- estado y presencia (Conecta, etapa 5): el puntito de cada persona, mi estado y la tarjeta de una persona -----------------------------------------------------------------------
async function presApi(method, path, body) {
    const res = await fetch(`/api/business/presence${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.error || out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
const PRES_STATES = ['online', 'away', 'busy', 'dnd', 'incall', 'offline'];
const presOf = (userId) => (state.presence && state.presence[userId]) || { state: 'offline', message: '', until: '' };
const presLabel = (view) => `${t(`main.presState_${PRES_STATES.includes(view.state) ? view.state : 'offline'}`)}${view.message ? ` · ${view.message}` : ''}`;
// el puntito de color en la esquina del avatar (solo con la hoja «Estado»)
function presenceDot(userId) {
    if (!state.can.presence || !userId) return '';
    const view = presOf(userId);
    return `<i class="pres-dot pres-${PRES_STATES.includes(view.state) ? view.state : 'offline'}" title="${esc(presLabel(view))}" aria-label="${esc(presLabel(view))}"></i>`;
}
const chatUserId = (chatId) => (state.chats.find((c) => c.id === chatId) || {}).userId;
const chatPresenceSub = (chatId) => { const uid = chatUserId(chatId); return state.can.presence && uid ? presLabel(presOf(uid)) : t('main.msgTagChat'); };
// el renglón de abajo del nombre en el encabezado de un chat se actualiza con el estado de la otra persona
function drawPresenceHeader() {
    if (!full || !state.activeChat || !state.can.presence) return;
    const small = full.center.querySelector('.conecta-head-name small');
    if (small) small.textContent = chatPresenceSub(state.activeChat.id);
    const dot = full.center.querySelector('.conecta-head .msg-av .pres-dot');
    const uid = chatUserId(state.activeChat.id);
    if (dot && uid) { const view = presOf(uid); dot.className = `pres-dot pres-${PRES_STATES.includes(view.state) ? view.state : 'offline'}`; }
}
function statusBtnHtml() {
    if (!state.can.presence) return '';
    const me = state.me || { state: 'online', message: '' };
    return `<button type="button" class="msg-status-btn" data-msg-act="statusform" title="${esc(presLabel(me))}" aria-label="${esc(t('main.presMine'))}: ${esc(presLabel(me))}" data-help-key="presMine"><i class="pres-dot pres-inline pres-${PRES_STATES.includes(me.state) ? me.state : 'offline'}" aria-hidden="true"></i> <span>${esc(t(`main.presState_${PRES_STATES.includes(me.state) ? me.state : 'offline'}`))}</span></button>`;
}
// Poner mi estado: disponible, ocupado, ausente o «No molestar», con un mensaje corto y hasta cuándo.
function openStatusForm() {
    const me = state.me || { state: 'online', message: '' };
    const current = ['busy', 'away', 'dnd'].includes(me.state) ? me.state : 'available';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const radios = [['available', 'main.presState_online', 'main.presHint_available'], ['busy', 'main.presState_busy', 'main.presHint_busy'], ['away', 'main.presState_away', 'main.presHint_away'], ['dnd', 'main.presState_dnd', 'main.presHint_dnd']]
        .map(([key, label, hint]) => `<label class="pres-opt"><input type="radio" name="pres-status" value="${key}"${current === key ? ' checked' : ''}><i class="pres-dot pres-inline pres-${key === 'available' ? 'online' : key}" aria-hidden="true"></i><span><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></span></label>`).join('');
    overlay.innerHTML = `<div class="modal-panel ann-form" role="dialog" aria-modal="true" aria-labelledby="pres-title" data-help-key="presForm">
        <h3 id="pres-title">${esc(t('main.presMine'))}</h3>
        <fieldset class="ann-aud"><legend>${esc(t('main.presStatus'))}</legend>${radios}</fieldset>
        <div class="admin-field"><label for="pres-msg">${esc(t('main.presMessage'))}</label><input id="pres-msg" type="text" maxlength="60" autocomplete="off" placeholder="${esc(t('main.presMessagePh'))}" value="${esc(me.message || '')}"></div>
        <div class="admin-field"><label for="pres-until">${esc(t('main.presUntil'))}</label><select id="pres-until"><option value="">${esc(t('main.presUntilNone'))}</option><option value="30">${esc(t('main.presUntil30'))}</option><option value="60">${esc(t('main.presUntil60'))}</option><option value="120">${esc(t('main.presUntil120'))}</option><option value="today">${esc(t('main.presUntilToday'))}</option></select></div>
        <p class="admin-error" id="pres-error" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" id="pres-go">${esc(t('main.presSave'))}</button><button type="button" class="btn btn-secondary" id="pres-x">${esc(t('main.msgClose'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const $ = (sel) => overlay.querySelector(sel);
    const onKey = (event) => { if (event.key === 'Escape') shut(); };
    const shut = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) shut(); });
    $('#pres-x').addEventListener('click', shut);
    $('#pres-go').addEventListener('click', async () => {
        const status = (overlay.querySelector('input[name="pres-status"]:checked') || {}).value || 'available';
        const pick = $('#pres-until').value;
        let until = '';
        if (status !== 'available' || $('#pres-msg').value.trim()) {
            if (pick === 'today') { const end = new Date(); end.setHours(23, 59, 0, 0); if (end.getTime() > Date.now()) until = end.toISOString(); }
            else if (pick) until = new Date(Date.now() + Number(pick) * 60000).toISOString();
        }
        $('#pres-go').disabled = true;
        try {
            const out = await presApi('PUT', '/me', { status, message: $('#pres-msg').value, until });
            state.me = out.me;
            shut();
            Dashboard.showToast(t('main.presSaved'), 'success');
            await loadAll();
            if (state.view === 'list') renderListHead();
        } catch (err) {
            const el = $('#pres-error');
            el.textContent = errText(err);
            el.hidden = false;
            $('#pres-go').disabled = false;
        }
    });
}
// La tarjeta de una persona: puesto, sitios, correo y teléfono de negocio, su estado y a un toque escribirle o llamarle.
async function openPersonCard(userId) {
    if (!state.can.presence || !userId) return;
    let person;
    try { person = (await presApi('GET', `/person/${userId}`)).person; } catch (err) { Dashboard.showToast(errText(err), 'error'); return; }
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const row = (icon, text, href) => (text ? `<div class="pres-card-row"><i class="bx ${icon}" aria-hidden="true"></i>${href ? `<a href="${esc(href)}">${esc(text)}</a>` : `<span>${esc(text)}</span>`}</div>` : '');
    const sites = person.sites === 'all' ? t('main.presAllSites') : (person.sites || []).join(', ');
    const until = person.until ? stampDate(person.until) : null;
    const me = !!person.isMe;
    overlay.innerHTML = `<div class="modal-panel ann-form pres-card" role="dialog" aria-modal="true" aria-labelledby="pres-card-name" data-help-key="presCard">
        <div class="pres-card-head"><span class="msg-av msg-av-lg" aria-hidden="true">${esc(initials(person.name))}<i class="pres-dot pres-${PRES_STATES.includes(person.state) ? person.state : 'offline'}"></i></span>
        <div><h3 id="pres-card-name">${esc(person.name)}</h3><p class="pres-card-state"><i class="pres-dot pres-inline pres-${PRES_STATES.includes(person.state) ? person.state : 'offline'}" aria-hidden="true"></i> ${esc(presLabel(person))}${until && !Number.isNaN(until.getTime()) ? ` <small>${esc(t('main.presUntilShort', { when: until.toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }))}</small>` : ''}</p></div></div>
        ${row('bx-briefcase', person.position)}${row('bx-buildings', sites ? `${t('main.annAudSites')}: ${sites}` : '')}${row('bx-envelope', person.email, person.email ? `mailto:${person.email}` : '')}${row('bx-phone', person.phone, person.phone ? `tel:${person.phone}` : '')}
        <div class="admin-form-actions pres-card-acts">${person.canChat ? `<button type="button" class="btn" id="pres-chat"><i class="bx bx-message" aria-hidden="true"></i> ${esc(t('main.presWrite'))}</button>` : ''}${person.canCall && state.can.calls ? `<button type="button" class="btn btn-secondary" id="pres-call" aria-label="${esc(t('main.callStartVoice'))}"><i class="bx bx-phone-call" aria-hidden="true"></i></button>` : ''}${person.canCall && state.can.video ? `<button type="button" class="btn btn-secondary" id="pres-video" aria-label="${esc(t('main.callStartVideo'))}"><i class="bx bx-video" aria-hidden="true"></i></button>` : ''}<button type="button" class="btn btn-secondary" id="pres-x">${esc(t('main.msgClose'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const $ = (sel) => overlay.querySelector(sel);
    const onKey = (event) => { if (event.key === 'Escape') shut(); };
    const shut = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) shut(); });
    $('#pres-x').addEventListener('click', shut);
    const withChat = async (after) => {
        if (me) { shut(); return; }
        try {
            const out = await api('POST', '/chats', { userId: person.id });
            shut();
            await loadAll();
            openChat(out.chat.id, out.chat.userName || person.name);
            if (after) setTimeout(() => after(out.chat.id), 400);
        } catch (err) { Dashboard.showToast(errText(err), 'error'); }
    };
    if ($('#pres-chat')) $('#pres-chat').addEventListener('click', () => withChat());
    if ($('#pres-call')) $('#pres-call').addEventListener('click', () => withChat((chatId) => { if (window.Calls) window.Calls.start('chat', chatId, 'audio'); }));
    if ($('#pres-video')) $('#pres-video').addEventListener('click', () => withChat((chatId) => { if (window.Calls) window.Calls.start('chat', chatId, 'video'); }));
}
function groupItem(g) {
    const first = String(g.lastAuthorName || '').trim().split(/\s+/)[0];
    const text = g.lastAt ? `${g.lastMine ? t('main.msgYou') : first}: ${g.lastDeleted ? t('main.msgDeleted') : (plain(g.lastBody) || t('main.msgAttachment'))}` : t('main.msgGroupNoMsgs', { n: g.memberCount });
    const unread = g.unreadCount ? (g.mentionsMe ? `@${g.unreadCount}` : g.unreadCount) : 0;
    return item({ av: initials(g.name), avClass: 'msg-av-sq', title: g.name, time: whenText(g.lastAt || g.createdAt), text, tags: `${tag('group')}<span class="msg-tag">${esc(t('main.msgPeopleN', { n: g.memberCount }))}</span>`, unread, attrs: `data-msg-group="${g.id}"` });
}
// El servidor manda el aviso en piezas (params) y aquí se arma en el idioma de quien lo ve; title y text (en español) son solo el respaldo si no vienen.
function noticeTexts(n) {
    const p = n.params;
    if (!p) return { title: n.title, text: n.text };
    if (n.kind === 'shared') return { title: p.by ? t('main.msgNoticeSharedBy', { by: p.by }) : t('main.msgNoticeShared'), text: `${p.planTitle} · ${t(`main.wpRole_${p.role}`)}`, who: p.by || p.planTitle };
    if (n.kind === 'mention') {
        const label = p.itemTitle ? `${p.levelName ? `${p.levelName} ` : ''}«${p.itemTitle}»` : `${t('main.msgPlanWord')} «${p.planTitle}»`;
        return { title: p.by ? t('main.msgNoticeMentionBy', { by: p.by }) : t('main.msgNoticeMention'), text: `${label} · ${p.snippet}`, who: p.by || p.planTitle };
    }
    if (n.kind === 'due') {
        const d = Number(p.days);
        const when = d === 0 ? t('main.msgDueToday') : (d > 0 ? t(d === 1 ? 'main.msgDueInOne' : 'main.msgDueIn', { n: d }) : t(d === -1 ? 'main.msgDueAgoOne' : 'main.msgDueAgo', { n: -d }));
        return { title: n.title, text: `${p.planTitle} · ${when}` };
    }
    return { title: n.title, text: n.text };
}
function noticeItem(n) {
    const texts = noticeTexts(n);
    return item({ av: n.kind === 'due' ? '!' : initials(texts.who || texts.title), avClass: n.kind === 'due' ? `msg-av-${n.severity === 'late' ? 'late' : 'warn'}` : '', title: texts.title, time: n.kind === 'due' ? '' : whenText(n.at), text: texts.text, tags: tag(n.kind), unread: n.unread ? true : 0, attrs: `data-msg-href="${esc(planHref(n.planId, n.itemId))}"` });
}
function planItem(p) {
    const own = (p.origin || 'own') === 'own';
    const sub = own ? (p.memberCount ? t('main.wpSharedWith', { n: p.memberCount }) : t('main.wpPrivate')) : `${t('main.wpFromOwner', { name: p.ownerName || '—' })} · ${t(`main.wpRole_${p.origin === 'team' ? 'team' : (p.myRole || 'view')}`)}`;
    const unread = (p.unreadComments || 0) + (p.isNew ? 1 : 0);
    return `<button type="button" class="msg-item msg-plan${unread ? ' msg-unread' : ''}" data-msg-href="${esc(planHref(p.id))}"><span class="msg-av msg-av-sq" aria-hidden="true">${esc(initials(p.title))}</span>
        <span class="msg-main"><span class="msg-top"><b>${esc(p.title)}</b>${p.isNew ? `<span class="msg-tag msg-tag-new">${esc(t('main.wpNewChip'))}</span>` : ''}</span>
        <span class="msg-meter" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, p.progress || 0))}%"></i></span>
        <span class="msg-text">${esc(sub)} · ${p.progress || 0}%${p.unreadComments ? ` · ${esc(t('main.wpUnreadComments', { n: p.unreadComments }))}` : ''}</span></span><span class="msg-go">${esc(t('main.wpOpen'))} ›</span></button>`;
}
// La bandeja «Menciones»: lo que me mencionaron por mi nombre o con @todos en mis grupos; tocar uno abre ese grupo
function mentionItem(m) {
    const first = String(m.authorName || '').trim().split(/\s+/)[0] || '—';
    const head = t(m.all ? 'main.msgMentionedAll' : 'main.msgMentionedBy', { name: first });
    return item({ av: initials(m.authorName), avClass: 'msg-av-sq', title: m.groupName, time: whenText(m.createdAt), text: `${head}: ${plain(m.body) || t('main.msgAttachment')}`, tags: `${tag(m.kind === 'channel' ? 'channel' : 'group')}${m.all ? '<span class="msg-tag msg-tag-w">@todos</span>' : ''}`, unread: m.unread ? true : 0, attrs: `data-msg-${m.kind === 'channel' ? 'channel' : 'group'}="${m.groupId}"` });
}
function emptyNote(key, params) { return `<p class="msg-empty">${esc(t(key, params))}</p>`; }

// ---- comunicados: lo que recibí y (con la hoja «Publicar» o «Reporte de lectura») lo que se publicó --------------------------------------------------
const annTag = (text, tone) => `<span class="msg-tag${tone ? ` msg-tag-${tone}` : ''}">${esc(text)}</span>`;
function annItem(a) {
    const tags = [
        a.priority === 'urgent' ? annTag(t('main.annTagUrgent'), 'late') : '',
        a.pinned ? annTag(t('main.annTagPinned'), 'v') : '',
        a.needsAck ? annTag(a.reminded ? t('main.annTagReminded') : t('main.annTagNeedsAck'), 'w') : '',
        a.requireAck && a.acked ? annTag(t('main.annTagAcked'), 'g') : '',
    ].join('');
    return item({ av: a.priority === 'urgent' ? '!' : initials(a.authorName), avClass: a.priority === 'urgent' ? 'msg-av-late' : 'msg-av-sq', title: a.title, time: whenText(a.publishAt), text: `${first(a.authorName)}: ${a.preview}`, tags, unread: !a.read || a.needsAck ? true : 0, attrs: `data-msg-ann="${a.id}"` });
}
function annPubItem(a) {
    const status = a.status === 'scheduled' ? annTag(t('main.annTagScheduled'), 'v') : (a.status === 'cancelled' ? annTag(t('main.annTagCancelled'), '') : '');
    const progress = a.status === 'scheduled' ? t('main.annScheduledFor', { when: fullWhen(a.publishAt) }) : `${t('main.annReadOf', { read: a.read, total: a.total })}${a.requireAck ? ` · ${t('main.annAckedN', { n: a.acked })}` : ''}`;
    return item({ av: initials(a.title), avClass: 'msg-av-sq', title: a.title, time: whenText(a.publishAt), text: progress, tags: `${a.priority === 'urgent' ? annTag(t('main.annTagUrgent'), 'late') : ''}${status}${a.mine ? '' : annTag(first(a.authorName), '')}`, unread: 0, attrs: `data-msg-annrep="${a.id}"` });
}
const first = (name) => String(name || '').trim().split(/\s+/)[0] || '—';
// «2026-03-18 15:04:05.123» (UTC) → «18 mar 2026, 10:42» en la zona de quien lo ve
function fullWhen(at) {
    if (!at) return '';
    const d = new Date(`${String(at).replace(' ', 'T')}Z`);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function annListHtml() {
    const can = state.ann.can;
    const seg = can.publish || can.report
        ? `<div class="ann-seg" role="tablist" data-help-key="annSeg">${[['received', 'main.annSegReceived'], ['published', 'main.annSegPublished']].map(([key, label]) => `<button type="button" role="tab" class="ann-seg-btn${state.ann.seg === key ? ' active' : ''}" aria-selected="${state.ann.seg === key}" data-msg-annseg="${key}">${esc(t(label))}</button>`).join('')}</div>`
        : '';
    if (state.ann.seg === 'published' && (can.publish || can.report)) return `${seg}${state.ann.published.length ? state.ann.published.map(annPubItem).join('') : emptyNote('main.msgNoPublished')}`;
    return `${seg}${state.ann.received.length ? state.ann.received.map(annItem).join('') : emptyNote('main.msgNoAnnouncements')}`;
}

function listHtml() {
    if (state.error) return `<p class="msg-empty msg-error">${esc(state.error)}</p>`;
    if (state.loading && !state.summary) return emptyNote('main.msgLoading');
    if (state.tab === 'announcements') return annListHtml();
    if (state.tab === 'chats') return state.chats.length ? state.chats.map(chatItem).join('') : emptyNote('main.msgNoChats');
    if (state.tab === 'groups') return state.groups.length ? state.groups.map(groupItem).join('') : emptyNote(state.can.createGroup ? 'main.msgNoGroupsCan' : 'main.msgNoGroups');
    if (state.tab === 'calls') return callsListHtml();
    if (state.tab === 'meetings') return meetingsListHtml();
    if (state.tab === 'channels') return state.channels.length ? state.channels.map(channelItem).join('') : emptyNote('main.msgNoChannels');
    if (state.tab === 'mentions') return state.mentions.length ? state.mentions.map(mentionItem).join('') : emptyNote('main.msgNoMentions');
    if (state.tab === 'plans') {
        if (!state.plans || !state.plans.length) return emptyNote('main.msgNoPlans');
        return state.plans.map(planItem).join('');
    }
    if (state.tab === 'notices') return state.notices.length ? state.notices.map(noticeItem).join('') : emptyNote('main.msgNoNotices');
    // Todo: lo más nuevo de todo, junto, con lo sin leer primero
    const rows = [];
    // un comunicado sin leer (o que espera mi «Enterado») sale junto a lo demás
    state.ann.received.filter((a) => !a.read || a.needsAck).forEach((a) => rows.push({ at: stampMs(a.publishAt), unread: true, html: annItem(a) }));
    state.chats.forEach((c) => rows.push({ at: stampMs(c.lastAt), unread: c.unreadCount > 0, html: chatItem(c) }));
    state.groups.forEach((g) => rows.push({ at: stampMs(g.lastAt || g.createdAt), unread: g.unreadCount > 0, html: groupItem(g) }));
    state.channels.filter((c) => c.lastAt).forEach((c) => rows.push({ at: stampMs(c.lastAt), unread: c.unreadCount > 0, html: channelItem(c) }));
    state.notices.forEach((n) => rows.push({ at: n.kind === 'due' ? Date.now() : stampMs(n.at), unread: !!n.unread, html: noticeItem(n) }));
    // un plan recién compartido ya sale como aviso («te compartió un plan»): no se repite como renglón del plan
    const sharedNoticePlans = new Set(state.notices.filter((n) => n.kind === 'shared').map((n) => n.planId));
    (state.plans || []).filter((p) => (p.isNew || p.unreadComments) && !(p.isNew && !p.unreadComments && sharedNoticePlans.has(p.id))).forEach((p) => rows.push({ at: stampMs(p.lastActivityAt), unread: true, html: planItem(p) }));
    rows.sort((a, b) => (Number(b.unread) - Number(a.unread)) || (b.at - a.at));
    return rows.length ? rows.slice(0, 60).map((r) => r.html).join('') : emptyNote('main.msgNothingNew');
}
function availableTabs() {
    const tabs = [['all', 'main.msgTabAll']];
    if (state.can.announcements) tabs.push(['announcements', 'main.msgTabAnnouncements']);
    if (state.can.chats) tabs.push(['chats', 'main.msgTabChats']);
    if (state.can.groups) tabs.push(['groups', 'main.msgTabGroups']);
    if (state.can.channels) tabs.push(['channels', 'main.msgTabChannels']);
    if (state.can.calls) tabs.push(['calls', 'main.msgTabCalls']);
    if (state.can.meetings) tabs.push(['meetings', 'main.msgTabMeetings']);
    if (state.can.groups || state.can.channels) tabs.push(['mentions', 'main.msgTabMentions']);
    if (state.plans) tabs.push(['plans', 'main.msgTabPlans']);
    tabs.push(['notices', 'main.msgTabNotices']);
    return tabs;
}
function tabCounts() {
    const s = state.summary || {};
    const plansUnread = (state.plans || []).filter((p) => p.isNew || p.unreadComments).length;
    return { all: s.total || 0, announcements: (state.ann.counts.unread || 0) + (state.ann.counts.pendingAck || 0), chats: state.chats.filter((c) => c.unreadCount > 0).length, groups: state.groups.filter((g) => g.unreadCount > 0).length, channels: state.channels.filter((c) => c.unreadCount > 0).length, mentions: state.mentions.filter((m) => m.unread).length, plans: plansUnread, notices: state.notices.filter((n) => n.unread).length };
}
function tabsHtml() {
    const counts = tabCounts();
    const tabs = availableTabs();
    if (state.summary && !tabs.some(([key]) => key === state.tab)) state.tab = 'all'; // la parte de esta pestaña ya no está disponible para esta persona (antes de que llegue el resumen no se sabe: se respeta la pedida)
    return `<div class="msg-tabs" role="tablist" data-help-key="msgTabs">${tabs.map(([key, label]) => `<button type="button" role="tab" class="msg-tab${state.tab === key ? ' active' : ''}" aria-selected="${state.tab === key}" data-msg-tab="${key}">${esc(t(label))}${counts[key] ? `<i>${counts[key]}</i>` : ''}</button>`).join('')}</div>`;
}
function footerHtml() {
    if (state.tab === 'plans' && state.plans) return `<div class="msg-foot"><a class="msg-link" href="PlanesTrabajo.html">${esc(t('main.msgAllPlans'))} ›</a></div>`;
    // el panel flotante lleva a la pantalla completa (solo quien tiene esa hoja del árbol)
    if (!full && state.can.fullScreen) return `<div class="msg-foot"><a class="msg-link" href="Conecta.html" data-help-key="msgFullOpen">${esc(t('main.msgFullOpen'))} ⤢</a></div>`;
    return '';
}
function renderBody() {
    if (!panel) return;
    const body = panel.querySelector('.msg-body');
    const keepScroll = body.scrollTop;
    panel.querySelector('.msg-tabs-wrap').innerHTML = tabsHtml();
    body.innerHTML = `<div class="msg-list">${listHtml()}</div>${footerHtml()}`;
    body.scrollTop = keepScroll;
    markActiveItem();
}
// En pantalla completa, la conversación abierta se marca en la lista.
function markActiveItem() {
    if (!full || !panel) return;
    panel.querySelectorAll('.msg-item.msg-sel').forEach((el) => el.classList.remove('msg-sel'));
    const sel = state.activeChat ? `[data-msg-chat="${state.activeChat.id}"]` : (state.activeGroup ? `[data-msg-group="${state.activeGroup.id}"]` : (state.activeChannel ? `[data-msg-channel="${state.activeChannel.id}"]` : state.activeAnn ? `[data-msg-${state.activeAnn.mode === 'report' ? 'annrep' : 'ann'}="${state.activeAnn.id}"]` : (state.activeMeeting ? `[data-msg-meeting="${state.activeMeeting}"]` : '')));
    const el = sel ? panel.querySelector(sel) : null;
    if (el) el.classList.add('msg-sel');
}

// ---- cabeceras ----------------------------------------------------------------------------------------------------------------------------------
// el panel flotante, en un chat o un grupo, ofrece abrir esa misma conversación en la pantalla completa (solo con la hoja «Pantalla completa»)
const expandLink = (kind, id) => (!full && state.can.fullScreen ? `<a class="msg-close msg-expand" href="Conecta.html#${kind}=${id}" aria-label="${esc(t('main.msgFullOpen'))}" title="${esc(t('main.msgFullOpen'))}" data-help-key="msgFullOpen"><i class="bx bx-fullscreen" aria-hidden="true"></i></a>` : '');
const closeBtn = () => full ? '' : `<button type="button" class="msg-close" data-msg-act="close" aria-label="${esc(t('main.msgClose'))}" title="${esc(t('main.msgClose'))}"><i class="bx bx-x" aria-hidden="true"></i></button>`;
const backBtn = (to) => `<button type="button" class="msg-back" data-msg-act="back" data-to="${to || 'list'}" aria-label="${esc(t('main.msgBack'))}" title="${esc(t('main.msgBack'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button>`;
// «Nuevo mensaje ▾»: chat y grupo (cada uno solo si esa persona tiene su hoja del árbol). Con una sola opción, el botón la abre directo.
function newButtonHtml() {
    const opts = [];
    if (state.can.chats) opts.push(['chat', 'main.msgNewChat', 'main.msgNewChatHint']);
    if (state.can.createGroup && state.can.groups) opts.push(['group', 'main.msgNewGroup', 'main.msgNewGroupHint']);
    if (state.can.createChannel && state.can.channels) opts.push(['channel', 'main.msgNewChannel', 'main.msgNewChannelHint']);
    if (state.can.createMeeting && state.can.meetings) opts.push(['meeting', 'main.msgNewMeeting', 'main.msgNewMeetingHint']);
    if (state.can.publishAnnouncement) opts.push(['announcement', 'main.msgNewAnnouncement', 'main.msgNewAnnouncementHint']);
    if (!opts.length) return '';
    const single = opts.length === 1 ? ` data-single="${opts[0][0]}"` : '';
    const menu = opts.length > 1 ? `<div class="msg-newmenu" role="menu" hidden>${opts.map(([key, label, hint]) => `<button type="button" role="menuitem" data-msg-new="${key}"><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></button>`).join('')}</div>` : '';
    return `<span class="msg-newwrap"><button type="button" class="btn btn-secondary msg-new" data-msg-act="newmenu"${single} aria-haspopup="${opts.length > 1}" aria-expanded="false" data-help-key="msgNew"><i class="bx bx-edit" aria-hidden="true"></i> <span class="msg-new-label">${esc(t('main.msgNew'))}</span>${opts.length > 1 ? ' <i class="bx bx-chevron-down" aria-hidden="true"></i>' : ''}</button>${menu}</span>`;
}
function setHead(html, inChat) {
    setTimeout(drawCallBanner, 80); // el banner de «llamada en curso» se dibuja cuando ya está la conversación
    panel.classList.toggle('msg-in-chat', !!inChat);
    panel.querySelector('.msg-head').innerHTML = html;
    panel.querySelector('.msg-tabs-wrap').hidden = !!inChat;
}

// ---- vistas: lista, chat, grupo, información del grupo y elegir personas -------------------------------------------------------------------------
function renderListHead() { setHead(`<b class="msg-title">${esc(t('main.msgTitle'))}</b><span class="msg-head-actions">${statusBtnHtml()}${newButtonHtml()}${closeBtn()}</span>`, false); }
function showList() {
    // en pantalla completa la lista es una columna que no se va: la conversación abierta se queda al centro
    if (!full) { destroyThread(); state.activeChat = null; state.activeGroup = null; state.activeAnn = null; state.activeChannel = null; state.activeMeeting = null; }
    state.view = 'list';
    state.pick = null;
    renderListHead();
    renderBody();
}
// ---- pantalla completa: el centro (la conversación) y la derecha (el detalle) ----
function fullCenterEmpty() {
    if (!full) return;
    destroyThread();
    state.activeChat = null;
    state.activeGroup = null;
    state.activeAnn = null;
    state.activeChannel = null;
    state.activeMeeting = null;
    full.center.innerHTML = `<div class="conecta-empty"><i class="bx bx-message-square-detail" aria-hidden="true"></i><b>${esc(t('main.msgFullPick'))}</b><p>${esc(t('main.msgFullPickHint'))}</p></div>`;
    full.side.innerHTML = '';
    full.root.classList.remove('conecta-has-chat', 'conecta-show-side', 'conecta-wide');
    try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* sin historial */ }
    markActiveItem();
}
function openFull(kind, id, name, members) {
    if (state.view !== 'list') showList(); // la izquierda estaba eligiendo personas: vuelve a la lista
    destroyThread();
    state.activeChat = kind === 'chat' ? { id, name } : null;
    state.activeGroup = kind === 'group' ? { id, name, members: members || 0 } : null;
    state.activeAnn = null;
    state.activeChannel = kind === 'channel' ? { id, name } : null;
    state.activeMeeting = null;
    const known = kind === 'group' ? state.groups.find((g) => g.id === id) : null;
    const n = members || (known && known.memberCount) || 0;
    const sub = kind === 'group' ? (n ? t('main.msgPeopleN', { n }) : '') : (kind === 'channel' ? channelSub(id) : chatPresenceSub(id));
    full.center.innerHTML = `<div class="conecta-head"><button type="button" class="msg-back conecta-back" data-msg-act="fullback" aria-label="${esc(t('main.msgFullListBack'))}" title="${esc(t('main.msgFullListBack'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button>
        <span class="msg-av${kind === 'group' || kind === 'channel' ? ' msg-av-sq' : ''}" aria-hidden="true">${esc(kind === 'channel' ? '#' : initials(name))}${kind === 'chat' ? presenceDot(chatUserId(id)) : ''}</span>
        <span class="conecta-head-name${kind === 'chat' && state.can.presence ? ' pres-card-link' : ''}"${kind === 'chat' && state.can.presence ? ` data-msg-card="${chatUserId(id) || ''}"` : ''}><b>${esc(name)}</b><small>${esc(sub)}</small></span>
        ${callBtns(kind === 'group' ? 'chat-group' : kind, id)}
        <button type="button" class="msg-back conecta-info" data-msg-act="toggleside" aria-label="${esc(kind === 'group' ? t('main.msgGroupInfo') : (kind === 'channel' ? t('main.chInfo') : t('main.msgFullChatWith', { name })))}" title="${esc(kind === 'group' ? t('main.msgGroupInfo') : (kind === 'channel' ? t('main.chInfo') : t('main.msgFullChatWith', { name })))}"><i class="bx bx-info-circle" aria-hidden="true"></i></button></div>
        <div class="call-banner" data-call-banner hidden></div>
        <div class="msg-chat conecta-thread"></div>`;
    const host = full.center.querySelector('.conecta-thread');
    controller = kind === 'chat'
        ? Threads.mount(host, { type: 'chat', id, mentions: false, onChange: () => { loadAll(); } })
        : Threads.mount(host, { type: kind === 'channel' ? 'channel' : 'chat-group', id, chat: true, onChange: () => { loadAll(); } });
    full.root.classList.add('conecta-has-chat');
    full.root.classList.remove('conecta-show-side', 'conecta-wide');
    try { history.replaceState(null, '', `${location.pathname}${location.search}#${kind}=${id}`); } catch (err) { /* sin historial */ }
    markActiveItem();
    drawSide();
    setTimeout(drawCallBanner, 80);
}
// La derecha: en un grupo, sus personas (con renombrar, agregar, quitar y salir); en un chat, de quién es.
async function drawSide() {
    if (!full) return;
    if (state.activeGroup) {
        const id = state.activeGroup.id;
        try {
            const out = await api('GET', `/groups/${id}`);
            if (!state.activeGroup || state.activeGroup.id !== id) return; // mientras tanto se abrió otra conversación
            state.group = out.group;
            state.activeGroup.name = out.group.name;
            state.activeGroup.members = out.group.members.length;
            full.side.innerHTML = '<div class="conecta-side-in"></div>';
            drawGroupInfo(full.side.firstChild);
        } catch (err) {
            full.side.innerHTML = `<p class="msg-empty msg-error">${esc(errText(err))}</p>`;
        }
    } else if (state.activeChannel) {
        const id = state.activeChannel.id;
        try {
            const out = await api('GET', `/channels/${id}`);
            if (!state.activeChannel || state.activeChannel.id !== id) return; // mientras tanto se abrió otra conversación
            state.channel = out.channel;
            state.activeChannel.name = out.channel.name;
            full.side.innerHTML = '<div class="conecta-side-in"></div>';
            drawChannelInfo(full.side.firstChild);
        } catch (err) {
            full.side.innerHTML = `<p class="msg-empty msg-error">${esc(errText(err))}</p>`;
        }
    } else if (state.activeChat) {
        const name = state.activeChat.name;
        full.side.innerHTML = `<div class="conecta-side-in conecta-side-chat"><span class="msg-av msg-av-lg" aria-hidden="true">${esc(initials(name))}</span><b>${esc(name)}</b><p class="msg-text">${esc(t('main.msgFullChatSide'))}</p></div>`;
    } else {
        full.side.innerHTML = '';
    }
}
function openChat(chatId, name) {
    if (full) { openFull('chat', chatId, name); return; }
    destroyThread();
    state.view = 'chat';
    state.activeChat = { id: chatId, name };
    setHead(`<span class="msg-head-chat">${backBtn('list')}<b class="msg-title${state.can.presence ? ' pres-card-link' : ''}"${state.can.presence ? ` data-msg-card="${chatUserId(chatId) || ''}"` : ''}>${esc(name)}</b></span><span class="msg-head-actions">${callBtns('chat', chatId)}${expandLink('chat', chatId)}${closeBtn()}</span>`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = '<div class="call-banner" data-call-banner hidden></div><div class="msg-chat"></div>';
    controller = Threads.mount(body.querySelector('.msg-chat'), { type: 'chat', id: chatId, mentions: false, onChange: () => { loadAll(); } });
}
function openGroup(groupId, name, members) {
    if (full) { openFull('group', groupId, name, members); return; }
    destroyThread();
    state.view = 'group';
    state.activeGroup = { id: groupId, name, members: members || 0 };
    const known = state.groups.find((g) => g.id === groupId);
    const n = members || (known && known.memberCount) || 0;
    setHead(`<span class="msg-head-chat">${backBtn('list')}<button type="button" class="msg-head-name" data-msg-act="groupinfo" data-help-key="msgGroupInfo"><b class="msg-title">${esc(name)}</b>${n ? `<small>${esc(t('main.msgPeopleN', { n }))} · ${esc(t('main.msgGroupSeePeople'))}</small>` : ''}</button></span><span class="msg-head-actions">${callBtns('chat-group', groupId)}${expandLink('group', groupId)}${closeBtn()}</span>`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = '<div class="call-banner" data-call-banner hidden></div><div class="msg-chat"></div>';
    controller = Threads.mount(body.querySelector('.msg-chat'), { type: 'chat-group', id: groupId, chat: true, onChange: () => { loadAll(); } });
}
// Las personas del grupo: renombrar y agregar o quitar (quien lo administra) y salir (todas).
async function openGroupInfo(groupId) {
    if (full) { if (full.root) full.root.classList.toggle('conecta-show-side'); return; } // la derecha ya muestra las personas
    destroyThread();
    state.view = 'groupinfo';
    setHead(`<span class="msg-head-chat">${backBtn('group')}<b class="msg-title">${esc(t('main.msgGroupInfo'))}</b></span>${closeBtn()}`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = `<p class="msg-empty">${esc(t('main.msgLoading'))}</p>`;
    try {
        const out = await api('GET', `/groups/${groupId}`);
        state.group = out.group;
        state.activeGroup = { id: out.group.id, name: out.group.name, members: out.group.members.length };
        drawGroupInfo();
    } catch (err) {
        body.innerHTML = `<p class="msg-empty msg-error">${esc(errText(err))}</p>`;
    }
}
function drawGroupInfo(target) {
    const g = state.group;
    const body = target || (full ? full.side.querySelector('.conecta-side-in') : (panel && panel.querySelector('.msg-body')));
    if (!g || !body) return;
    const nameRow = g.isAdmin
        ? `<div class="msg-group-name"><label class="msg-lbl" for="msg-group-rename">${esc(t('main.msgGroupNameLabel'))}</label><span class="msg-inline"><input type="text" id="msg-group-rename" class="msg-search" maxlength="60" value="${esc(g.name)}" data-help-key="msgGroupName"><button type="button" class="btn btn-secondary" data-msg-act="grouprename">${esc(t('main.msgGroupRename'))}</button></span></div>`
        : `<div class="msg-group-name"><span class="msg-lbl">${esc(t('main.msgGroupNameLabel'))}</span><b>${esc(g.name)}</b></div>`;
    const members = g.members.map((m) => `<div class="msg-member${state.can.presence ? ' pres-card-link' : ''}" data-msg-card="${m.id}"><span class="msg-av" aria-hidden="true">${esc(initials(m.name))}${presenceDot(m.id)}</span><span class="msg-main"><b>${esc(m.name)}${m.id === g.meId ? ` <small>(${esc(t('main.msgYou'))})</small>` : ''}</b>${m.active ? '' : `<span class="msg-text">${esc(t('main.msgInactive'))}</span>`}</span>
        ${m.role === 'admin' ? `<span class="msg-tag msg-tag-g">${esc(t('main.msgGroupAdmin'))}</span>` : ''}${g.isAdmin && m.id !== g.meId ? `<button type="button" class="msg-x" data-msg-act="groupremove" data-user="${m.id}" aria-label="${esc(t('main.msgGroupRemove'))}: ${esc(m.name)}" title="${esc(t('main.msgGroupRemove'))}"><i class="bx bx-x" aria-hidden="true"></i></button>` : ''}</div>`).join('');
    body.innerHTML = `<div class="msg-info" data-help-key="msgGroupMembers">${nameRow}<div class="msg-info-h"><b>${esc(t('main.msgPeopleN', { n: g.members.length }))}</b>${g.isAdmin ? `<button type="button" class="btn btn-secondary" data-msg-act="groupadd">${esc(t('main.msgGroupAdd'))}</button>` : ''}</div><div class="msg-list">${members}</div>
        <button type="button" class="btn btn-secondary msg-leave" data-msg-act="groupleave">${esc(t('main.msgGroupLeave'))}</button></div>`;
}
async function groupAction(fn) {
    try { await fn(); } catch (err) { Dashboard.showToast(errText(err), 'error'); }
}
async function leaveGroup() {
    const g = state.group; if (!g) return;
    const confirmFn = (window.Dashboard && Dashboard.confirm) || window.confirm;
    if (!(await confirmFn(t('main.msgGroupLeaveConfirm', { name: g.name })))) return;
    await groupAction(async () => {
        await api('DELETE', `/groups/${g.id}/members/${g.meId}`);
        Dashboard.showToast(t('main.msgGroupLeft'), 'success');
        if (full) fullCenterEmpty();
        showList();
        loadAll();
    });
}

// ---- Comunicados: leer uno, el reporte de lectura y publicar ------------------------------------------------------------------------------------------
function annAudienceText(aud) {
    if (!aud) return '';
    if (aud.all) return t('main.annAudAll');
    const parts = [];
    if ((aud.sites || []).length) parts.push(`${t('main.annAudSites')}: ${aud.sites.join(', ')}`);
    if ((aud.departments || []).length) parts.push(`${t('main.annAudDepts')}: ${aud.departments.map((d) => t(d.labelKey)).join(', ')}`);
    if ((aud.positions || []).length) parts.push(`${t('main.annAudPositions')}: ${aud.positions.join(', ')}`);
    if ((aud.costCenters || []).length) parts.push(`${t('main.annAudCenters')}: ${aud.costCenters.map((c) => c.code).join(', ')}`);
    // solo personas: sus nombres a secas («Para: Ana, Beto»); junto con otras elecciones, con su rótulo
    if ((aud.users || []).length) { const names = `${aud.users.slice(0, 5).join(', ')}${aud.users.length > 5 ? ` +${aud.users.length - 5}` : ''}`; parts.push(parts.length ? `${t('main.annAudUsers')}: ${names}` : names); }
    else if (aud.usersCount) parts.push(t('main.annAudUsersN', { n: aud.usersCount }));
    return parts.join(' · ');
}
function annHeadHtml(a) {
    const tags = [a.priority === 'urgent' ? annTag(t('main.annTagUrgent'), 'late') : '', a.pinned ? annTag(t('main.annTagPinned'), 'v') : '', a.status === 'scheduled' ? annTag(t('main.annTagScheduled'), 'v') : '', a.status === 'cancelled' ? annTag(t('main.annTagCancelled'), '') : ''].join('');
    return `${tags ? `<div class="msg-tags">${tags}</div>` : ''}<h3 class="ann-title">${esc(a.title)}</h3><p class="ann-meta">${esc(t('main.annBy', { by: a.authorName || '—' }))} · ${esc(fullWhen(a.publishAt))}${a.pinned ? ` · ${esc(t('main.annPinnedUntil', { when: fullWhen(a.pinUntil) }))}` : ''}</p>`;
}
function drawAnnReceived(host, a) {
    const ack = !a.requireAck ? ''
        : (a.acked
            ? `<p class="ann-acked" data-help-key="annAcked"><i class="bx bx-check-double" aria-hidden="true"></i> ${esc(t('main.annAckedAt', { when: fullWhen(a.ackAt) }))}</p>`
            : `<div class="ann-ack"><p>${esc(t('main.annAckAsk'))}</p><button type="button" class="btn" data-msg-act="annack" data-id="${a.id}" data-help-key="annAckBtn"><i class="bx bx-check-double" aria-hidden="true"></i> ${esc(t('main.annAckBtn'))}</button></div>`);
    host.innerHTML = `${annHeadHtml(a)}<div class="ann-body">${esc(a.body)}</div><p class="ann-to">${esc(t('main.annTo', { to: annAudienceText(a.audience) }))}</p>${ack}`;
}
function drawAnnReport(host, out) {
    const a = out.announcement;
    const tot = out.totals;
    const done = a.requireAck ? tot.acked : tot.read;
    const missing = tot.recipients - done;
    const pct = tot.recipients ? Math.round((done / tot.recipients) * 100) : 0;
    const mine = (state.ann.published.find((p) => p.id === a.id) || {}).mine;
    const canAct = state.ann.can.publish && (mine || state.ann.can.report);
    const rows = out.rows.map((r) => {
        const finished = a.requireAck ? r.ackAt : r.readAt;
        const chip = a.requireAck
            ? (r.ackAt ? `<span class="msg-tag msg-tag-g">${esc(t('main.annTagAcked'))} · ${esc(whenText(r.ackAt))}</span>` : `<span class="msg-tag msg-tag-w">${esc(t('main.annPending'))}</span>`)
            : (r.readAt ? `<span class="msg-tag msg-tag-g">${esc(t('main.annTagRead'))}</span>` : `<span class="msg-tag msg-tag-w">${esc(t('main.annNotRead'))}</span>`);
        return `<div class="ann-row"><span class="msg-av" aria-hidden="true">${esc(initials(r.name))}</span><span class="msg-main"><b>${esc(r.name)}</b><span class="msg-text">${esc(r.readAt ? t('main.annReadAt', { when: fullWhen(r.readAt) }) : t('main.annNotRead'))}${r.remindedAt && !finished ? ` · ${esc(t('main.annRemindedAt', { when: fullWhen(r.remindedAt) }))}` : ''}</span></span>${chip}</div>`;
    }).join('');
    const tile = (n, label) => `<div><b>${n}</b><span>${esc(t(label))}</span></div>`;
    const actions = [
        a.status === 'published' && missing > 0 && canAct ? `<button type="button" class="btn btn-secondary" data-msg-act="annremind" data-id="${a.id}" data-help-key="annRemind"><i class="bx bx-bell" aria-hidden="true"></i> ${esc(t('main.annRemind'))}</button>` : '',
        `<button type="button" class="btn btn-secondary" data-msg-act="anndownload" data-help-key="annDownload"><i class="bx bx-download" aria-hidden="true"></i> ${esc(t('main.annDownload'))}</button>`,
        a.status !== 'cancelled' && canAct ? `<button type="button" class="btn btn-secondary ann-danger" data-msg-act="anncancel" data-id="${a.id}" data-help-key="annCancel"><i class="bx bx-x-circle" aria-hidden="true"></i> ${esc(t('main.annCancel'))}</button>` : '',
    ].join('');
    host.innerHTML = `${annHeadHtml(a)}<div class="ann-body ann-body-sm">${esc(a.body)}</div><p class="ann-to">${esc(t('main.annTo', { to: annAudienceText(a.audience) }))}</p>
        <div class="ann-stats" data-help-key="annReport">${tile(tot.recipients, 'main.annStatRecipients')}${tile(tot.read, 'main.annStatRead')}${a.requireAck ? tile(tot.acked, 'main.annStatAcked') : ''}</div>
        <div class="ann-bar" role="img" aria-label="${pct}%"><i style="width:${pct}%"></i></div><p class="ann-pct">${esc(t(a.requireAck ? 'main.annPctAcked' : 'main.annPctRead', { pct }))}</p>
        <div class="ann-actions">${actions}</div><div class="ann-rows" data-help-key="annRows">${rows}</div>`;
}
// Abrir un comunicado: mode 'received' (el que recibí: se marca leído y, si lo pide, doy «Enterado») o 'report' (quién lo leyó, a quién recordar, retirar).
async function openAnn(id, mode) {
    destroyThread();
    state.activeChat = null;
    state.activeGroup = null;
    state.activeAnn = { id, mode };
    let out;
    try {
        out = await api('GET', mode === 'report' ? `/announcements/${id}/report` : `/announcements/${id}`);
    } catch (err) {
        state.activeAnn = null;
        Dashboard.showToast(errText(err), 'error');
        loadAll();
        return;
    }
    const a = out.announcement;
    state.annOpen = out;
    let host;
    if (full) {
        full.center.innerHTML = `<div class="conecta-head"><button type="button" class="msg-back conecta-back" data-msg-act="fullback" aria-label="${esc(t('main.msgFullListBack'))}" title="${esc(t('main.msgFullListBack'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button>
            <span class="msg-av msg-av-sq${a.priority === 'urgent' ? ' msg-av-late' : ''}" aria-hidden="true">${esc(a.priority === 'urgent' ? '!' : initials(a.title))}</span>
            <span class="conecta-head-name"><b>${esc(a.title)}</b><small>${esc(t(mode === 'report' ? 'main.annReportTitle' : 'main.msgTabAnnouncements'))}</small></span></div><div class="ann-view"></div>`;
        full.side.innerHTML = '';
        full.root.classList.add('conecta-has-chat', 'conecta-wide');
        full.root.classList.remove('conecta-show-side');
        host = full.center.querySelector('.ann-view');
    } else {
        state.view = 'announcement';
        setHead(`<span class="msg-head-chat">${backBtn('list')}<b class="msg-title">${esc(t(mode === 'report' ? 'main.annReportTitle' : 'main.msgTabAnnouncements'))}</b></span><span class="msg-head-actions">${closeBtn()}</span>`, true);
        panel.querySelector('.msg-body').innerHTML = '<div class="ann-view"></div>';
        host = panel.querySelector('.ann-view');
    }
    if (mode === 'report') drawAnnReport(host, out); else drawAnnReceived(host, a);
    markActiveItem();
    loadAll();
}
// La lista de quién leyó, en un archivo que abre Excel (UTF-8 con BOM), con las horas en la zona de quien la descarga.
function downloadAnnList() {
    const out = state.annOpen;
    if (!out || !out.rows) return;
    const a = out.announcement;
    const q = (v) => `"${(window.Dashboard && window.Dashboard.csvSafeText ? window.Dashboard.csvSafeText(v) : String(v == null ? '' : v)).replace(/"/g, '""')}"`; // fórmulas en CSV: la comilla simple la pone Dashboard.csvSafeText
    const head = [t('main.annColName'), t('main.annColRead'), a.requireAck ? t('main.annColAck') : '', t('main.annColReminded')].filter(Boolean);
    const lines = [head.map(q).join(',')];
    out.rows.forEach((r) => lines.push([r.name, fullWhen(r.readAt), a.requireAck ? fullWhen(r.ackAt) : null, fullWhen(r.remindedAt)].filter((v) => v !== null).map(q).join(',')));
    const blob = new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${a.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'comunicado'}_${Dashboard.fileStamp()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// «Nuevo comunicado»: título, texto, a quién va, prioridad, «Enterado», fijar y programar. Cada cambio de destinatarios cuenta cuántas personas lo recibirían (el servidor decide quién entra).
const localIso = (value) => (value ? new Date(value).toISOString() : '');
async function openAnnounceForm() {
    let options;
    try { options = await api('GET', '/announcements/options'); } catch (err) { Dashboard.showToast(errText(err), 'error'); return; }
    const pick = { all: true, sites: new Set(), departments: new Set(), positions: new Set(), costCenters: new Set(), users: new Map() };
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const chips = (kind, items) => (items.length ? items.map(([value, label]) => `<button type="button" class="ann-chip" aria-pressed="false" data-ann-chip="${kind}" data-value="${esc(value)}">${esc(label)}</button>`).join('') : `<span class="msg-text">${esc(t('main.annNoneToPick'))}</span>`);
    const group = (kind, label, items) => `<details class="ann-group" data-ann-group="${kind}"><summary>${esc(t(label))} <i class="ann-group-n" data-ann-n="${kind}"></i></summary><div class="ann-chips">${chips(kind, items)}</div></details>`;
    overlay.innerHTML = `<div class="modal-panel ann-form" role="dialog" aria-modal="true" aria-labelledby="ann-form-title" data-help-key="annForm">
        <h3 id="ann-form-title">${esc(t('main.msgNewAnnouncement'))}</h3>
        <div class="admin-field"><label for="ann-f-title">${esc(t('main.annFTitle'))}</label><input id="ann-f-title" type="text" maxlength="120" autocomplete="off" data-help-key="annFTitle"></div>
        <div class="admin-field"><label for="ann-f-body">${esc(t('main.annFBody'))}</label><textarea id="ann-f-body" rows="6" maxlength="4000" data-help-key="annFBody"></textarea><small class="ann-counter" id="ann-f-counter">0 / 4000</small></div>
        <fieldset class="ann-aud" data-help-key="annAudience"><legend>${esc(t('main.annFWho'))}</legend>
            <label class="ann-radio"><input type="radio" name="ann-aud" id="ann-aud-all" checked> ${esc(t('main.annFAll'))}</label>
            <label class="ann-radio"><input type="radio" name="ann-aud" id="ann-aud-pick"> ${esc(t('main.annFPick'))}</label>
            <div class="ann-pick" id="ann-pick" hidden>
                ${group('sites', 'main.annAudSites', options.sites.map((s) => [s.code, s.sucursal ? `${s.code} · ${s.sucursal}` : s.code]))}
                ${group('departments', 'main.annAudDepts', options.departments.map((d) => [d.key, t(d.labelKey)]))}
                ${group('positions', 'main.annAudPositions', options.positions.map((p) => [String(p.id), p.name]))}
                ${group('costCenters', 'main.annAudCenters', options.costCenters.map((c) => [String(c.id), `${c.code} · ${c.name}`]))}
                <details class="ann-group" data-ann-group="users"><summary>${esc(t('main.annAudUsers'))} <i class="ann-group-n" data-ann-n="users"></i></summary>
                    <input type="search" id="ann-f-people" class="msg-search" placeholder="${esc(t('main.annFSearchPeople'))}" autocomplete="off" aria-label="${esc(t('main.annFSearchPeople'))}"><div class="ann-chips" id="ann-f-people-list"></div></details>
            </div>
            <p class="ann-count" id="ann-f-count" aria-live="polite"></p>
        </fieldset>
        <div class="ann-two">
            <div class="admin-field"><label for="ann-f-priority">${esc(t('main.annFPriority'))}</label><select id="ann-f-priority" data-help-key="annFPriority"><option value="normal">${esc(t('main.annFNormal'))}</option><option value="urgent">${esc(t('main.annFUrgent'))}</option></select></div>
            <div class="admin-field"><label for="ann-f-pin">${esc(t('main.annFPin'))}</label><input id="ann-f-pin" type="datetime-local" data-help-key="annFPin"></div>
        </div>
        <label class="ann-radio" data-help-key="annFAck"><input type="checkbox" id="ann-f-ack"> ${esc(t('main.annFAck'))}</label>
        <div class="admin-field" data-help-key="annFWhen"><label class="ann-radio"><input type="checkbox" id="ann-f-sched"> ${esc(t('main.annFSchedule'))}</label><input id="ann-f-at" type="datetime-local" hidden aria-label="${esc(t('main.annFSchedule'))}"></div>
        <p class="admin-error" id="ann-f-error" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" id="ann-f-go" data-help-key="annFPublish">${esc(t('main.annFPublish'))}</button><button type="button" class="btn btn-secondary" id="ann-f-x">${esc(t('main.msgClose'))}</button></div></div>`;
    document.body.appendChild(overlay);
    const $ = (sel) => overlay.querySelector(sel);
    const onKey = (event) => { if (event.key === 'Escape') shut(); };
    const shut = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) shut(); });
    $('#ann-f-x').addEventListener('click', shut);
    $('#ann-f-title').focus();
    const audience = () => (pick.all ? { all: true } : { sites: [...pick.sites], departments: [...pick.departments], positions: [...pick.positions].map(Number), costCenters: [...pick.costCenters].map(Number), users: [...pick.users.keys()] });
    let countTimer = 0;
    let countSeq = 0;
    const refreshCount = () => {
        clearTimeout(countTimer);
        const box = $('#ann-f-count');
        ['sites', 'departments', 'positions', 'costCenters', 'users'].forEach((k) => { const n = k === 'users' ? pick.users.size : pick[k].size; const el = $(`[data-ann-n="${k}"]`); if (el) el.textContent = n ? String(n) : ''; });
        const au = audience();
        if (!pick.all && !au.sites.length && !au.departments.length && !au.positions.length && !au.costCenters.length && !au.users.length) { box.textContent = t('main.annFPickHint'); return; }
        box.textContent = t('main.msgLoading');
        const seq = ++countSeq;
        countTimer = setTimeout(async () => {
            try {
                const out = await api('POST', '/announcements/audience', { audience: au });
                if (seq !== countSeq) return;
                box.textContent = out.count ? `${t(out.count === 1 ? 'main.annFCountOne' : 'main.annFCount', { n: out.count })}${out.sample.length ? `: ${out.sample.join(', ')}${out.count > out.sample.length ? '…' : ''}` : ''}` : t('main.annFCountNone');
            } catch (err) { if (seq === countSeq) box.textContent = errText(err); }
        }, 250);
    };
    const showPick = () => { pick.all = $('#ann-aud-all').checked; $('#ann-pick').hidden = pick.all; refreshCount(); };
    $('#ann-aud-all').addEventListener('change', showPick);
    $('#ann-aud-pick').addEventListener('change', showPick);
    overlay.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-ann-chip]');
        if (chip) {
            const set = pick[chip.dataset.annChip];
            const on = !set.has(chip.dataset.value);
            if (on) set.add(chip.dataset.value); else set.delete(chip.dataset.value);
            chip.setAttribute('aria-pressed', String(on));
            refreshCount();
            return;
        }
        const person = event.target.closest('[data-ann-person]');
        if (person) {
            const id = Number(person.dataset.annPerson);
            const on = !pick.users.has(id);
            if (on) pick.users.set(id, person.dataset.name); else pick.users.delete(id);
            person.setAttribute('aria-pressed', String(on));
            drawPicked();
            refreshCount();
        }
    });
    // personas: las elegidas siempre a la vista y, debajo, el resultado de la búsqueda
    const peopleList = $('#ann-f-people-list');
    let found = [];
    const drawPicked = () => {
        const chosen = [...pick.users.entries()].map(([id, name]) => `<button type="button" class="ann-chip" aria-pressed="true" data-ann-person="${id}" data-name="${esc(name)}">${esc(name)}</button>`);
        const more = found.filter((p) => !pick.users.has(p.id)).map((p) => `<button type="button" class="ann-chip" aria-pressed="false" data-ann-person="${p.id}" data-name="${esc(p.name)}">${esc(p.name)}</button>`);
        peopleList.innerHTML = chosen.join('') + more.join('') || `<span class="msg-text">${esc(t('main.msgNoPeopleGroup'))}</span>`;
    };
    let peopleTimer = 0;
    const searchPeople = async () => {
        try { const out = await api('GET', `/people?node=announcements&q=${encodeURIComponent($('#ann-f-people').value)}`); found = out.people || []; } catch (err) { found = []; }
        drawPicked();
    };
    $('#ann-f-people').addEventListener('input', () => { clearTimeout(peopleTimer); peopleTimer = setTimeout(searchPeople, 250); });
    $('#ann-f-people').closest('details').addEventListener('toggle', (event) => { if (event.target.open && !found.length) searchPeople(); });
    $('#ann-f-body').addEventListener('input', (event) => { $('#ann-f-counter').textContent = `${Array.from(event.target.value).length} / 4000`; });
    $('#ann-f-sched').addEventListener('change', (event) => { const at = $('#ann-f-at'); at.hidden = !event.target.checked; if (event.target.checked) at.focus(); });
    refreshCount();
    $('#ann-f-go').addEventListener('click', async () => {
        const errorEl = $('#ann-f-error');
        errorEl.hidden = true;
        const body = {
            title: $('#ann-f-title').value, body: $('#ann-f-body').value, audience: audience(), priority: $('#ann-f-priority').value, requireAck: $('#ann-f-ack').checked,
            pinUntil: localIso($('#ann-f-pin').value), publishAt: $('#ann-f-sched').checked ? localIso($('#ann-f-at').value) : '',
        };
        if ($('#ann-f-sched').checked && !body.publishAt) { errorEl.textContent = t('main.msgErr_ANNOUNCEMENT_SCHEDULE'); errorEl.hidden = false; return; }
        $('#ann-f-go').disabled = true;
        try {
            const out = await api('POST', '/announcements', body);
            shut();
            Dashboard.showToast(t(body.publishAt ? 'main.annFScheduled' : 'main.annFPublished', { n: out.recipients }), 'success');
            state.tab = 'announcements';
            state.ann.seg = 'published';
            await loadAll();
            renderBody();
        } catch (err) {
            errorEl.textContent = errText(err);
            errorEl.hidden = false;
            $('#ann-f-go').disabled = false;
        }
    });
}

// Elegir personas: «chat» (una persona y se abre el chat), «group» (nombre + varias personas) o «add» (sumar personas a un grupo). Quien todavía no puede (sin Mensajes, o sin esa parte) sale atenuada con su motivo.
async function openPick(mode, groupId) {
    if (!full) destroyThread(); // en pantalla completa la conversación abierta se queda al centro mientras se eligen personas a la izquierda
    state.view = 'pick';
    state.peopleQuery = '';
    state.pick = { mode, groupId: groupId || null, selected: new Map(), name: '' };
    const title = mode === 'group' ? t('main.msgNewGroup') : (mode === 'add' ? t('main.msgGroupAddTitle') : t('main.msgNew'));
    setHead(`<span class="msg-head-chat">${backBtn(mode === 'add' ? 'groupinfo' : 'list')}<b class="msg-title">${esc(title)}</b></span>${closeBtn()}`, true);
    const nameField = mode === 'group' ? `<label class="msg-lbl" for="msg-group-name">${esc(t('main.msgGroupNameLabel'))}</label><input type="text" id="msg-group-name" class="msg-search" maxlength="60" placeholder="${esc(t('main.msgGroupNamePh'))}" autocomplete="off" data-help-key="msgGroupName">` : '';
    const goBtn = mode === 'chat' ? '' : `<div class="msg-pick-foot"><span class="msg-sel-count" id="msg-sel-count"></span><button type="button" class="btn" id="msg-pick-go" data-msg-act="pickgo" disabled>${esc(t(mode === 'group' ? 'main.msgGroupCreate' : 'main.msgGroupAddGo'))}</button></div>`;
    panel.querySelector('.msg-body').innerHTML = `<div class="msg-pick">${nameField}${mode === 'chat' ? '' : '<div class="msg-chips" id="msg-sel"></div>'}<input type="search" class="msg-search" id="msg-people-q" placeholder="${esc(t('main.msgPickPlaceholder'))}" aria-label="${esc(t('main.msgPickPlaceholder'))}" autocomplete="off" data-help-key="msgPick"><div class="msg-list" id="msg-people"><p class="msg-empty">${esc(t('main.msgLoading'))}</p></div>${goBtn}</div>`;
    try {
        const out = await api('GET', `/people?node=${mode === 'chat' ? 'chats' : 'groups'}`);
        state.people = out.people || [];
        state.blocked = out.blocked || [];
        state.canGrant = !!out.canGrant;
    } catch (err) {
        state.people = []; state.blocked = []; state.canGrant = false;
    }
    drawPeople();
    const input = panel.querySelector(mode === 'group' ? '#msg-group-name' : '#msg-people-q');
    if (input) input.focus();
}
function blockedHtml(p, mode) {
    const reason = p.reason === 'messages' ? t('main.msgNoAccessMessages') : t(mode === 'chat' ? 'main.msgNoAccessChats' : 'main.msgNoAccessGroups');
    return `<div class="msg-item msg-off" aria-disabled="true" data-help-key="msgBlocked"><span class="msg-av" aria-hidden="true">${esc(initials(p.name))}</span><span class="msg-main"><span class="msg-top"><b>${esc(p.name)}</b></span><span class="msg-text msg-lock"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(reason)}${state.canGrant ? ` · <a href="Business-Usuarios.html">${esc(t('main.msgGiveAccess'))}</a>` : ''}</span></span><span></span></div>`;
}
function drawPeople() {
    const list = panel && panel.querySelector('#msg-people');
    if (!list || !state.pick) return;
    const { mode, selected } = state.pick;
    const q = fold(state.peopleQuery);
    const inGroup = new Set(mode === 'add' && state.group ? state.group.members.map((m) => m.id) : []);
    const found = state.people.filter((p) => !inGroup.has(p.id) && (!q || fold(p.name).includes(q)));
    const off = state.blocked.filter((p) => !inGroup.has(p.id) && (!q || fold(p.name).includes(q)));
    const rows = found.map((p) => {
        if (mode === 'chat') return `<button type="button" class="msg-item" data-msg-person="${p.id}" data-name="${esc(p.name)}"><span class="msg-av" aria-hidden="true">${esc(initials(p.name))}</span><span class="msg-main"><span class="msg-top"><b>${esc(p.name)}</b></span></span><span></span></button>`;
        const on = selected.has(p.id);
        return `<button type="button" class="msg-item msg-selectable${on ? ' msg-on' : ''}" role="checkbox" aria-checked="${on}" data-msg-toggle="${p.id}" data-name="${esc(p.name)}"><span class="msg-av" aria-hidden="true">${esc(initials(p.name))}</span><span class="msg-main"><span class="msg-top"><b>${esc(p.name)}</b></span></span><span class="msg-check" aria-hidden="true"><i class="bx ${on ? 'bx-check-circle' : 'bx-circle'}"></i></span></button>`;
    }).join('');
    const offRows = off.map((p) => blockedHtml(p, mode === 'chat' ? 'chat' : 'group')).join('');
    list.innerHTML = rows || offRows ? `${rows}${offRows ? `<div class="msg-sect">${esc(t('main.msgCannotYet'))}</div>${offRows}` : ''}` : emptyNote(mode === 'chat' ? 'main.msgNoPeople' : 'main.msgNoPeopleGroup');
    updatePickFoot();
}
function updatePickFoot() {
    if (!panel || !state.pick || state.pick.mode === 'chat') return;
    const { mode, selected } = state.pick;
    const chips = panel.querySelector('#msg-sel');
    if (chips) chips.innerHTML = [...selected.entries()].map(([id, name]) => `<span class="msg-chip">${esc(name)}<button type="button" data-msg-unpick="${id}" aria-label="${esc(t('main.msgGroupRemove'))}: ${esc(name)}">×</button></span>`).join('');
    const count = panel.querySelector('#msg-sel-count');
    if (count) count.textContent = selected.size ? t('main.msgSelectedN', { n: selected.size }) : '';
    const go = panel.querySelector('#msg-pick-go');
    const nameOk = mode !== 'group' || (panel.querySelector('#msg-group-name') || { value: '' }).value.trim().length > 0;
    if (go) go.disabled = !(selected.size && nameOk);
}
async function startChat(userId, name) {
    try {
        const out = await api('POST', '/chats', { userId });
        openChat(out.chat.id, out.chat.userName || name);
    } catch (err) {
        Dashboard.showToast(errText(err), 'error');
    }
}
async function pickGo() {
    const pick = state.pick; if (!pick || !pick.selected.size) return;
    const go = panel.querySelector('#msg-pick-go');
    if (go) go.disabled = true;
    const memberIds = [...pick.selected.keys()];
    try {
        if (pick.mode === 'group') {
            const out = await api('POST', '/groups', { name: panel.querySelector('#msg-group-name').value, memberIds });
            Dashboard.showToast(t('main.msgGroupCreated'), 'success');
            loadAll();
            openGroup(out.group.id, out.group.name, out.group.members.length);
        } else {
            const out = await api('POST', `/groups/${pick.groupId}/members`, { memberIds });
            state.group = out.group;
            Dashboard.showToast(t('main.msgGroupAdded'), 'success');
            state.activeGroup = { id: out.group.id, name: out.group.name, members: out.group.members.length };
            if (full) { showList(); drawSide(); loadAll(); return; } // pantalla completa: la lista vuelve y la derecha ya muestra a las personas nuevas
            setHead(`<span class="msg-head-chat">${backBtn('group')}<b class="msg-title">${esc(t('main.msgGroupInfo'))}</b></span>${closeBtn()}`, true);
            state.view = 'groupinfo';
            drawGroupInfo();
            loadAll();
        }
    } catch (err) {
        Dashboard.showToast(errText(err), 'error');
        updatePickFoot();
    }
}

// ---- el panel ------------------------------------------------------------------------------------------------------------------------------------
function closeNewMenu() {
    if (!panel) return;
    const menu = panel.querySelector('.msg-newmenu');
    if (menu) menu.hidden = true;
    const btn = panel.querySelector('[data-msg-act="newmenu"]');
    if (btn) btn.setAttribute('aria-expanded', 'false');
}
function build(host) {
    panel = document.createElement('div');
    panel.id = 'msg-panel';
    panel.className = host ? 'msg-panel msg-embedded open' : 'msg-panel';
    if (!host) panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', t('main.msgTitle'));
    panel.setAttribute('data-help-key', host ? 'msgFull' : 'msgPanel');
    panel.innerHTML = '<div class="msg-head"></div><div class="msg-tabs-wrap"></div><div class="msg-body"></div>';
    (host || document.body).appendChild(panel);
    // en pantalla completa los botones también están al centro y a la derecha: se escucha toda la pantalla
    (host ? full.root : panel).addEventListener('click', (event) => {
        const el = event.target;
        if (!el.closest('.msg-newwrap')) closeNewMenu();
        const act = el.closest('[data-msg-act]');
        if (act) {
            const op = act.dataset.msgAct;
            if (op === 'close') close();
            else if (op === 'fullback') { if (full) fullCenterEmpty(); }
            else if (op === 'toggleside') { if (full) full.root.classList.toggle('conecta-show-side'); }
            else if (op === 'back') {
                const to = act.dataset.to;
                if (full) { showList(); loadAll(); }
                else if (to === 'group' && state.activeGroup) openGroup(state.activeGroup.id, state.activeGroup.name, state.activeGroup.members);
                else if (to === 'groupinfo' && state.activeGroup) openGroupInfo(state.activeGroup.id);
                else if (to === 'channel' && state.activeChannel) openChannel(state.activeChannel.id, state.activeChannel.name);
                else { showList(); loadAll(); }
            } else if (op === 'newmenu') {
                if (act.dataset.single) { if (act.dataset.single === 'announcement') openAnnounceForm(); else if (act.dataset.single === 'channel') openChannelForm(); else if (act.dataset.single === 'meeting') openMeetingForm(null); else if (act.dataset.single === 'group') openPick('group'); else openPick('chat'); return; }
                const menu = panel.querySelector('.msg-newmenu');
                if (menu) { menu.hidden = !menu.hidden; act.setAttribute('aria-expanded', String(!menu.hidden)); }
            } else if (op === 'groupinfo' && state.activeGroup) openGroupInfo(state.activeGroup.id);
            else if (op === 'channelinfo' && state.activeChannel) openChannelInfo(state.activeChannel.id);
            else if (op === 'channelrename') {
                const input = scopeEl().querySelector('#msg-channel-rename');
                groupAction(async () => { const out = await api('PATCH', `/channels/${state.channel.id}`, { name: input.value }); state.channel = out.channel; if (state.activeChannel) state.activeChannel.name = out.channel.name; Dashboard.showToast(t('main.chSaved'), 'success'); drawChannelInfo(); loadAll(); if (full) { const nameEl = full.center.querySelector('.conecta-head-name b'); if (nameEl) nameEl.textContent = out.channel.name; } });
            } else if (op === 'channelarchive') archiveChannelNow();
            else if (op === 'grouprename') {
                const input = scopeEl().querySelector('#msg-group-rename');
                groupAction(async () => { const out = await api('PATCH', `/groups/${state.group.id}`, { name: input.value }); state.group = out.group; state.activeGroup.name = out.group.name; Dashboard.showToast(t('main.msgGroupSaved'), 'success'); drawGroupInfo(); loadAll(); if (full) { const nameEl = full.center.querySelector('.conecta-head-name b'); if (nameEl) nameEl.textContent = out.group.name; } });
            } else if (op === 'groupadd' && state.group) openPick('add', state.group.id);
            else if (op === 'groupremove') {
                groupAction(async () => { const out = await api('DELETE', `/groups/${state.group.id}/members/${act.dataset.user}`); state.group = out.group; state.activeGroup.members = out.group.members.length; drawGroupInfo(); loadAll(); });
            } else if (op === 'groupleave') leaveGroup();
            else if (op === 'statusform') openStatusForm();
            else if (op.startsWith('meet') || op.startsWith('ag')) meetingAction(op, act);
            else if (op === 'call') startCallFrom(act);
            else if (op === 'calljoin') { if (window.Calls) window.Calls.join(Number(act.dataset.id)); }
            else if (op === 'callcap') saveCallCap();
            else if (op === 'pickgo') pickGo();
            else if (op === 'annack') groupAction(async () => { await api('POST', `/announcements/${act.dataset.id}/ack`); Dashboard.showToast(t('main.annAckDone'), 'success'); await openAnn(Number(act.dataset.id), 'received'); });
            else if (op === 'annremind') groupAction(async () => { const out = await api('POST', `/announcements/${act.dataset.id}/remind`); Dashboard.showToast(out.reminded ? t('main.annRemindDone', { n: out.reminded }) : t('main.annNobodyMissing'), out.reminded ? 'success' : 'info'); await openAnn(Number(act.dataset.id), 'report'); });
            else if (op === 'anncancel') {
                const confirmFn = (window.Dashboard && Dashboard.confirm) || window.confirm;
                Promise.resolve(confirmFn(t('main.annCancelConfirm'))).then((yes) => { if (yes) groupAction(async () => { await api('POST', `/announcements/${act.dataset.id}/cancel`); Dashboard.showToast(t('main.annCancelled'), 'success'); await openAnn(Number(act.dataset.id), 'report'); }); });
            } else if (op === 'anndownload') downloadAnnList();
            return;
        }
        const newItem = el.closest('[data-msg-new]');
        if (newItem) { if (newItem.dataset.msgNew === 'announcement') { openAnnounceForm(); closeNewMenu(); } else if (newItem.dataset.msgNew === 'channel') { openChannelForm(); closeNewMenu(); } else if (newItem.dataset.msgNew === 'meeting') { openMeetingForm(null); closeNewMenu(); } else openPick(newItem.dataset.msgNew === 'group' ? 'group' : 'chat'); return; }
        const tabBtn = el.closest('[data-msg-tab]');
        if (tabBtn) { state.tab = tabBtn.dataset.msgTab; renderBody(); return; }
        const cardEl = el.closest('[data-msg-card]');
        if (cardEl && cardEl.dataset.msgCard) { openPersonCard(Number(cardEl.dataset.msgCard)); return; }
        const meetSeg = el.closest('[data-msg-meetseg]');
        if (meetSeg) { state.meetings.seg = meetSeg.dataset.msgMeetseg; renderBody(); return; }
        const meetEl = el.closest('[data-msg-meeting]');
        if (meetEl) { openMeeting(Number(meetEl.dataset.msgMeeting)); return; }
        const callOpen = el.closest('[data-msg-callopen]');
        if (callOpen) {
            const [ctype, cid] = callOpen.dataset.msgCallopen.split(':');
            const label = callOpen.dataset.label || '';
            if (ctype === 'chat') openChat(Number(cid), label); else if (ctype === 'channel') openChannel(Number(cid), label); else openGroup(Number(cid), label, 0);
            return;
        }
        const annSeg = el.closest('[data-msg-annseg]');
        if (annSeg) { state.ann.seg = annSeg.dataset.msgAnnseg; renderBody(); return; }
        const annEl = el.closest('[data-msg-ann]');
        if (annEl) { openAnn(Number(annEl.dataset.msgAnn), 'received'); return; }
        const annRep = el.closest('[data-msg-annrep]');
        if (annRep) { openAnn(Number(annRep.dataset.msgAnnrep), 'report'); return; }
        const chat = el.closest('[data-msg-chat]');
        if (chat) { const found = state.chats.find((c) => c.id === Number(chat.dataset.msgChat)); openChat(Number(chat.dataset.msgChat), found ? found.userName : ''); return; }
        const channelEl = el.closest('[data-msg-channel]');
        if (channelEl) { const found = state.channels.find((c) => c.id === Number(channelEl.dataset.msgChannel)); openChannel(Number(channelEl.dataset.msgChannel), found ? found.name : ''); return; }
        const group = el.closest('[data-msg-group]');
        if (group) { const found = state.groups.find((g) => g.id === Number(group.dataset.msgGroup)); openGroup(Number(group.dataset.msgGroup), found ? found.name : '', found ? found.memberCount : 0); return; }
        const person = el.closest('[data-msg-person]');
        if (person) { startChat(Number(person.dataset.msgPerson), person.dataset.name); return; }
        const toggle = el.closest('[data-msg-toggle]');
        if (toggle && state.pick) {
            const id = Number(toggle.dataset.msgToggle);
            if (state.pick.selected.has(id)) state.pick.selected.delete(id); else state.pick.selected.set(id, toggle.dataset.name);
            drawPeople();
            return;
        }
        const unpick = el.closest('[data-msg-unpick]');
        if (unpick && state.pick) { state.pick.selected.delete(Number(unpick.dataset.msgUnpick)); drawPeople(); return; }
        const href = el.closest('[data-msg-href]');
        if (href) { close(); location.href = href.dataset.msgHref; }
    });
    panel.addEventListener('input', (event) => {
        if (event.target.id === 'msg-people-q') { state.peopleQuery = event.target.value; drawPeople(); }
        else if (event.target.id === 'msg-group-name') updatePickFoot();
    });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && isOpen() && !full) close(); });
    document.addEventListener('click', (event) => {
        if (!isOpen() || full) return;
        // La ruta del clic se toma de cuando ocurrió: si el panel acaba de volver a dibujar el botón tocado (Nuevo mensaje, Atrás, elegir a una persona), ese botón ya no está dentro del panel y no debe contar como «afuera».
        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
        if (path.includes(panel) || panel.contains(event.target) || event.target.closest('#messages-btn') || event.target.closest('.modal-overlay')) return;
        close();
    });
    document.addEventListener('dashboard:language-changed', () => { if (panel && isOpen()) { if (state.view === 'list') showList(); } });
}
function open(tab) {
    if (!panel) build();
    panel.classList.add('open');
    if (tab) state.tab = tab; // quien llama puede pedir una pestaña (el aviso de Inicio abre «Comunicados»)
    showList();
    loadAll();
    clearInterval(pollTimer);
    pollTimer = setInterval(() => { if (isOpen() && !document.hidden && state.view === 'list') loadAll(); }, 30000);
}
function close() {
    if (!panel || full) return;
    destroyThread();
    panel.classList.remove('open');
    clearInterval(pollTimer);
    loadAll();
}
function toggle() { if (isOpen()) close(); else open(); }

// La pantalla completa (Conecta.html): arma las tres columnas en `root`. Si la dirección trae #chat=ID o #group=ID, abre esa conversación.
async function mountFull(root) {
    if (panel && !full) close(); // el panel flotante, si ya se había abierto en esta página
    const wantCalls = location.hash === '#calls';
    const wanted = WANTED_HASH.exec(location.hash || ''); // se lee antes: al armar la pantalla vacía la dirección se limpia
    full = { root, left: null, center: null, side: null };
    root.innerHTML = '<div class="conecta"><section class="conecta-left"></section><section class="conecta-center" data-help-key="msgFull"></section><aside class="conecta-side" data-help-key="msgFullSide"></aside></div>';
    full.root = root.querySelector('.conecta');
    full.left = full.root.querySelector('.conecta-left');
    full.center = full.root.querySelector('.conecta-center');
    full.side = full.root.querySelector('.conecta-side');
    if (panel && panel.parentNode) panel.remove();
    panel = null;
    build(full.left);
    showList();
    fullCenterEmpty();
    await loadAll();
    clearInterval(pollTimer);
    pollTimer = setInterval(() => { if (!document.hidden && state.view === 'list') loadAll(); }, 30000);
    openWanted(wanted);
    if (wantCalls) { state.tab = 'calls'; renderBody(); }
    // un aviso al celular lleva a #chat=ID, #group=ID, #channel=ID o #ann=ID (comunicado); si Conecta ya estaba abierta, la dirección nueva abre eso
    if (!hashBound) {
        hashBound = true;
        window.addEventListener('hashchange', () => { const next = WANTED_HASH.exec(location.hash || ''); if (next && full) loadAll().then(() => openWanted(next)); });
    }
}
const WANTED_HASH = /^#(chat|group|channel|ann|call|meeting)=(\d+)$/;
let hashBound = false;
function openWanted(m) {
    if (!m) return;
    const id = Number(m[2]);
    if (m[1] === 'chat') { const found = state.chats.find((c) => c.id === id); if (found) openChat(id, found.userName); }
    else if (m[1] === 'channel') { const found = state.channels.find((c) => c.id === id); if (found) openChannel(id, found.name); }
    else if (m[1] === 'ann') { state.tab = 'announcements'; openAnn(id, 'received'); }
    else if (m[1] === 'meeting') { state.tab = 'meetings'; openMeeting(id); }
    else if (m[1] === 'call') { if (window.Calls) window.Calls.handleHash(id); else setTimeout(() => { if (window.Calls) window.Calls.handleHash(id); }, 2500); }
    else { const found = state.groups.find((g) => g.id === id); if (found) openGroup(id, found.name, found.memberCount); }
}

window.Messages = { open, close, toggle, isOpen, mountFull };
})();
