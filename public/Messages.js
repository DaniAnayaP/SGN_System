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
    return text !== key ? text : t('main.msgErr_default');
}

let panel = null;
let state = {
    tab: 'all', view: 'list', chats: [], groups: [], mentions: [], plans: null, notices: [], summary: null, can: { chats: true, groups: true, createGroup: false, fullScreen: false, mentionAll: false },
    people: [], blocked: [], canGrant: false, peopleQuery: '', activeChat: null, activeGroup: null, group: null, pick: null, loading: false, error: '',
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
        const [chats, notices, summary, plans, mentions] = await Promise.all([
            api('GET', '/chats').catch(() => ({ chats: [], groups: [] })),
            api('GET', `/notices?today=${todayYmd()}`).catch(() => ({ notices: [] })),
            api('GET', '/summary').catch(() => null),
            plansApi(),
            api('GET', '/mentions').catch(() => ({ mentions: [] })), // sin la hoja de Grupos no hay bandeja
        ]);
        state.chats = chats.chats || [];
        state.groups = chats.groups || [];
        state.mentions = mentions.mentions || [];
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
    if (isOpen() && state.view === 'list') { if (state.canChanged) renderListHead(); renderBody(); } // el botón «Nuevo mensaje» depende de lo que esta persona puede hacer (llega con el resumen)
}

// ---- lo que se dibuja ---------------------------------------------------------------------------------------------------------------------------
const planHref = (planId, itemId) => `PlanesTrabajo.html#plan=${planId}${itemId ? `&item=${itemId}` : ''}`;
const KIND_TAG = { chat: ['main.msgTagChat', 'g'], group: ['main.msgTagGroup', 'g'], plan: ['main.msgTagPlan', 'v'], shared: ['main.msgTagPlan', 'v'], mention: ['main.msgTagMention', ''], due: ['main.msgTagDue', 'w'] };
const tag = (kind) => { const [key, tone] = KIND_TAG[kind] || ['main.msgTagPlan', 'v']; return `<span class="msg-tag${tone ? ` msg-tag-${tone}` : ''}">${esc(t(key))}</span>`; };
function item({ av, avClass, title, time, text, tags, unread, attrs }) {
    return `<button type="button" class="msg-item${unread ? ' msg-unread' : ''}" ${attrs}><span class="msg-av${avClass ? ` ${avClass}` : ''}" aria-hidden="true">${esc(av)}</span>
        <span class="msg-main"><span class="msg-top"><b>${esc(title)}</b><time>${esc(time || '')}</time></span><span class="msg-text">${esc(text || '')}</span>${tags ? `<span class="msg-tags">${tags}</span>` : ''}</span>
        ${unread ? `<span class="msg-count">${unread === true ? '' : esc(unread)}</span>` : '<span></span>'}</button>`;
}
const chatItem = (c) => item({ av: initials(c.userName), title: c.userName, time: whenText(c.lastAt), text: `${c.lastMine ? `${t('main.msgYou')}: ` : ''}${c.lastDeleted ? t('main.msgDeleted') : (c.lastBody || t('main.msgAttachment'))}`, tags: tag('chat'), unread: c.unreadCount || 0, attrs: `data-msg-chat="${c.id}"` });
function groupItem(g) {
    const first = String(g.lastAuthorName || '').trim().split(/\s+/)[0];
    const text = g.lastAt ? `${g.lastMine ? t('main.msgYou') : first}: ${g.lastDeleted ? t('main.msgDeleted') : (g.lastBody || t('main.msgAttachment'))}` : t('main.msgGroupNoMsgs', { n: g.memberCount });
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
    return item({ av: initials(m.authorName), avClass: 'msg-av-sq', title: m.groupName, time: whenText(m.createdAt), text: `${head}: ${m.body || t('main.msgAttachment')}`, tags: `${tag('group')}${m.all ? '<span class="msg-tag msg-tag-w">@todos</span>' : ''}`, unread: m.unread ? true : 0, attrs: `data-msg-group="${m.groupId}"` });
}
function emptyNote(key, params) { return `<p class="msg-empty">${esc(t(key, params))}</p>`; }

function listHtml() {
    if (state.error) return `<p class="msg-empty msg-error">${esc(state.error)}</p>`;
    if (state.loading && !state.summary) return emptyNote('main.msgLoading');
    if (state.tab === 'chats') return state.chats.length ? state.chats.map(chatItem).join('') : emptyNote('main.msgNoChats');
    if (state.tab === 'groups') return state.groups.length ? state.groups.map(groupItem).join('') : emptyNote(state.can.createGroup ? 'main.msgNoGroupsCan' : 'main.msgNoGroups');
    if (state.tab === 'mentions') return state.mentions.length ? state.mentions.map(mentionItem).join('') : emptyNote('main.msgNoMentions');
    if (state.tab === 'plans') {
        if (!state.plans || !state.plans.length) return emptyNote('main.msgNoPlans');
        return state.plans.map(planItem).join('');
    }
    if (state.tab === 'notices') return state.notices.length ? state.notices.map(noticeItem).join('') : emptyNote('main.msgNoNotices');
    // Todo: lo más nuevo de todo, junto, con lo sin leer primero
    const rows = [];
    state.chats.forEach((c) => rows.push({ at: stampMs(c.lastAt), unread: c.unreadCount > 0, html: chatItem(c) }));
    state.groups.forEach((g) => rows.push({ at: stampMs(g.lastAt || g.createdAt), unread: g.unreadCount > 0, html: groupItem(g) }));
    state.notices.forEach((n) => rows.push({ at: n.kind === 'due' ? Date.now() : stampMs(n.at), unread: !!n.unread, html: noticeItem(n) }));
    // un plan recién compartido ya sale como aviso («te compartió un plan»): no se repite como renglón del plan
    const sharedNoticePlans = new Set(state.notices.filter((n) => n.kind === 'shared').map((n) => n.planId));
    (state.plans || []).filter((p) => (p.isNew || p.unreadComments) && !(p.isNew && !p.unreadComments && sharedNoticePlans.has(p.id))).forEach((p) => rows.push({ at: stampMs(p.lastActivityAt), unread: true, html: planItem(p) }));
    rows.sort((a, b) => (Number(b.unread) - Number(a.unread)) || (b.at - a.at));
    return rows.length ? rows.slice(0, 60).map((r) => r.html).join('') : emptyNote('main.msgNothingNew');
}
function availableTabs() {
    const tabs = [['all', 'main.msgTabAll']];
    if (state.can.chats) tabs.push(['chats', 'main.msgTabChats']);
    if (state.can.groups) tabs.push(['groups', 'main.msgTabGroups']);
    if (state.can.groups) tabs.push(['mentions', 'main.msgTabMentions']);
    if (state.plans) tabs.push(['plans', 'main.msgTabPlans']);
    tabs.push(['notices', 'main.msgTabNotices']);
    return tabs;
}
function tabCounts() {
    const s = state.summary || {};
    const plansUnread = (state.plans || []).filter((p) => p.isNew || p.unreadComments).length;
    return { all: s.total || 0, chats: state.chats.filter((c) => c.unreadCount > 0).length, groups: state.groups.filter((g) => g.unreadCount > 0).length, mentions: state.mentions.filter((m) => m.unread).length, plans: plansUnread, notices: state.notices.filter((n) => n.unread).length };
}
function tabsHtml() {
    const counts = tabCounts();
    const tabs = availableTabs();
    if (!tabs.some(([key]) => key === state.tab)) state.tab = 'all'; // la parte de esta pestaña ya no está disponible para esta persona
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
    const sel = state.activeChat ? `[data-msg-chat="${state.activeChat.id}"]` : (state.activeGroup ? `[data-msg-group="${state.activeGroup.id}"]` : '');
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
    if (!opts.length) return '';
    const single = opts.length === 1 ? ` data-single="${opts[0][0]}"` : '';
    const menu = opts.length > 1 ? `<div class="msg-newmenu" role="menu" hidden>${opts.map(([key, label, hint]) => `<button type="button" role="menuitem" data-msg-new="${key}"><b>${esc(t(label))}</b><small>${esc(t(hint))}</small></button>`).join('')}</div>` : '';
    return `<span class="msg-newwrap"><button type="button" class="btn btn-secondary msg-new" data-msg-act="newmenu"${single} aria-haspopup="${opts.length > 1}" aria-expanded="false" data-help-key="msgNew"><i class="bx bx-edit" aria-hidden="true"></i> ${esc(t('main.msgNew'))}${opts.length > 1 ? ' <i class="bx bx-chevron-down" aria-hidden="true"></i>' : ''}</button>${menu}</span>`;
}
function setHead(html, inChat) {
    panel.classList.toggle('msg-in-chat', !!inChat);
    panel.querySelector('.msg-head').innerHTML = html;
    panel.querySelector('.msg-tabs-wrap').hidden = !!inChat;
}

// ---- vistas: lista, chat, grupo, información del grupo y elegir personas -------------------------------------------------------------------------
function renderListHead() { setHead(`<b class="msg-title">${esc(t('main.msgTitle'))}</b><span class="msg-head-actions">${newButtonHtml()}${closeBtn()}</span>`, false); }
function showList() {
    // en pantalla completa la lista es una columna que no se va: la conversación abierta se queda al centro
    if (!full) { destroyThread(); state.activeChat = null; state.activeGroup = null; }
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
    full.center.innerHTML = `<div class="conecta-empty"><i class="bx bx-message-square-detail" aria-hidden="true"></i><b>${esc(t('main.msgFullPick'))}</b><p>${esc(t('main.msgFullPickHint'))}</p></div>`;
    full.side.innerHTML = '';
    full.root.classList.remove('conecta-has-chat', 'conecta-show-side');
    try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* sin historial */ }
    markActiveItem();
}
function openFull(kind, id, name, members) {
    if (state.view !== 'list') showList(); // la izquierda estaba eligiendo personas: vuelve a la lista
    destroyThread();
    state.activeChat = kind === 'chat' ? { id, name } : null;
    state.activeGroup = kind === 'group' ? { id, name, members: members || 0 } : null;
    const known = kind === 'group' ? state.groups.find((g) => g.id === id) : null;
    const n = members || (known && known.memberCount) || 0;
    const sub = kind === 'group' ? (n ? t('main.msgPeopleN', { n }) : '') : t('main.msgTagChat');
    full.center.innerHTML = `<div class="conecta-head"><button type="button" class="msg-back conecta-back" data-msg-act="fullback" aria-label="${esc(t('main.msgFullListBack'))}" title="${esc(t('main.msgFullListBack'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button>
        <span class="msg-av${kind === 'group' ? ' msg-av-sq' : ''}" aria-hidden="true">${esc(initials(name))}</span>
        <span class="conecta-head-name"><b>${esc(name)}</b><small>${esc(sub)}</small></span>
        <button type="button" class="msg-back conecta-info" data-msg-act="toggleside" aria-label="${esc(kind === 'group' ? t('main.msgGroupInfo') : t('main.msgFullChatWith', { name }))}" title="${esc(kind === 'group' ? t('main.msgGroupInfo') : t('main.msgFullChatWith', { name }))}"><i class="bx bx-info-circle" aria-hidden="true"></i></button></div>
        <div class="msg-chat conecta-thread"></div>`;
    const host = full.center.querySelector('.conecta-thread');
    controller = kind === 'chat'
        ? Threads.mount(host, { type: 'chat', id, mentions: false, onChange: () => { loadAll(); } })
        : Threads.mount(host, { type: 'chat-group', id, chat: true, onChange: () => { loadAll(); } });
    full.root.classList.add('conecta-has-chat');
    full.root.classList.remove('conecta-show-side');
    try { history.replaceState(null, '', `${location.pathname}${location.search}#${kind}=${id}`); } catch (err) { /* sin historial */ }
    markActiveItem();
    drawSide();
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
    setHead(`<span class="msg-head-chat">${backBtn('list')}<b class="msg-title">${esc(name)}</b></span><span class="msg-head-actions">${expandLink('chat', chatId)}${closeBtn()}</span>`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = '<div class="msg-chat"></div>';
    controller = Threads.mount(body.querySelector('.msg-chat'), { type: 'chat', id: chatId, mentions: false, onChange: () => { loadAll(); } });
}
function openGroup(groupId, name, members) {
    if (full) { openFull('group', groupId, name, members); return; }
    destroyThread();
    state.view = 'group';
    state.activeGroup = { id: groupId, name, members: members || 0 };
    const known = state.groups.find((g) => g.id === groupId);
    const n = members || (known && known.memberCount) || 0;
    setHead(`<span class="msg-head-chat">${backBtn('list')}<button type="button" class="msg-head-name" data-msg-act="groupinfo" data-help-key="msgGroupInfo"><b class="msg-title">${esc(name)}</b>${n ? `<small>${esc(t('main.msgPeopleN', { n }))} · ${esc(t('main.msgGroupSeePeople'))}</small>` : ''}</button></span><span class="msg-head-actions">${expandLink('group', groupId)}${closeBtn()}</span>`, true);
    const body = panel.querySelector('.msg-body');
    body.innerHTML = '<div class="msg-chat"></div>';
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
    const members = g.members.map((m) => `<div class="msg-member"><span class="msg-av" aria-hidden="true">${esc(initials(m.name))}</span><span class="msg-main"><b>${esc(m.name)}${m.id === g.meId ? ` <small>(${esc(t('main.msgYou'))})</small>` : ''}</b>${m.active ? '' : `<span class="msg-text">${esc(t('main.msgInactive'))}</span>`}</span>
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
                else { showList(); loadAll(); }
            } else if (op === 'newmenu') {
                if (act.dataset.single) { if (act.dataset.single === 'group') openPick('group'); else openPick('chat'); return; }
                const menu = panel.querySelector('.msg-newmenu');
                if (menu) { menu.hidden = !menu.hidden; act.setAttribute('aria-expanded', String(!menu.hidden)); }
            } else if (op === 'groupinfo' && state.activeGroup) openGroupInfo(state.activeGroup.id);
            else if (op === 'grouprename') {
                const input = scopeEl().querySelector('#msg-group-rename');
                groupAction(async () => { const out = await api('PATCH', `/groups/${state.group.id}`, { name: input.value }); state.group = out.group; state.activeGroup.name = out.group.name; Dashboard.showToast(t('main.msgGroupSaved'), 'success'); drawGroupInfo(); loadAll(); if (full) { const nameEl = full.center.querySelector('.conecta-head-name b'); if (nameEl) nameEl.textContent = out.group.name; } });
            } else if (op === 'groupadd' && state.group) openPick('add', state.group.id);
            else if (op === 'groupremove') {
                groupAction(async () => { const out = await api('DELETE', `/groups/${state.group.id}/members/${act.dataset.user}`); state.group = out.group; state.activeGroup.members = out.group.members.length; drawGroupInfo(); loadAll(); });
            } else if (op === 'groupleave') leaveGroup();
            else if (op === 'pickgo') pickGo();
            return;
        }
        const newItem = el.closest('[data-msg-new]');
        if (newItem) { openPick(newItem.dataset.msgNew === 'group' ? 'group' : 'chat'); return; }
        const tabBtn = el.closest('[data-msg-tab]');
        if (tabBtn) { state.tab = tabBtn.dataset.msgTab; renderBody(); return; }
        const chat = el.closest('[data-msg-chat]');
        if (chat) { const found = state.chats.find((c) => c.id === Number(chat.dataset.msgChat)); openChat(Number(chat.dataset.msgChat), found ? found.userName : ''); return; }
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
function open() {
    if (!panel) build();
    panel.classList.add('open');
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
    const wanted = /^#(chat|group)=(\d+)$/.exec(location.hash || ''); // se lee antes: al armar la pantalla vacía la dirección se limpia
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
    const m = wanted;
    if (m) {
        const id = Number(m[2]);
        if (m[1] === 'chat') { const found = state.chats.find((c) => c.id === id); if (found) openChat(id, found.userName); }
        else { const found = state.groups.find((g) => g.id === id); if (found) openGroup(id, found.name, found.memberCount); }
    }
}

window.Messages = { open, close, toggle, isOpen, mountFull };
})();
