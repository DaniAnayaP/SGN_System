// ---------------------------------------------------------------------------
// Hilos de comentarios (pieza 2b de Planes de trabajo): una conversación ligada a CUALQUIER cosa del sistema (tipo + id). La usan Planes de trabajo (un hilo por renglón y uno por plan) y la usarán el panel de Mensajes y el
// Cronograma de Implementación. Los comentarios no se editan ni se borran: cada uno queda con su autor, su fecha y su hora. Se pueden mencionar personas con «@» (las que hoy tienen acceso a lo que se comenta).
// El servidor decide todo (server.js, rutas /api/business/threads/:tipo/:id/…): aquí solo se dibuja. Módulo global: Threads.mount(contenedor, { type, id, onChange }). Se carga después de Dashboard.js (usa Dashboard.t y showToast).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const BASE = '/api/business/threads';
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fold = (text) => String(text == null ? '' : text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const regexEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?';
// «2026-03-18 15:04:05.123» (UTC) → fecha y hora en la zona de quien lo ve (y la hora base en el title)
const stampDate = (at) => new Date(`${String(at).replace(' ', 'T')}Z`);
const stampText = (at) => { const d = stampDate(at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const MAX_BODY = 2000;
const POLL_MS = 15000;

async function api(method, path, body) {
    const res = await fetch(String(path).startsWith('/api/') ? path : `${BASE}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.error || out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// El texto de un error del servidor en el idioma de la pantalla (por su código; los de estado del plan ya existen en main.wpErr_*).
function errText(err) {
    const code = err && err.body && err.body.code;
    if (code) {
        for (const prefix of ['main.thrErr_', 'main.wpErr_']) { const key = `${prefix}${code}`; const text = Dashboard.t(key); if (text !== key) return text; }
    }
    return t('main.thrErr_default');
}

// Las llamadas dejan una marca en el hilo ([[call:audio:12]] = voz de 12 minutos; [[call:video:missed|declined|cancelled|cap]]): aquí se ve como «Llamada de voz · 12 min» en el idioma de quien lo mira.
const CALL_MARK = /^\[\[call:(audio|video):(\d+|missed|declined|cancelled|cap)\]\]$/;
function callMark(body) {
    const m = CALL_MARK.exec(String(body || ''));
    if (!m) return null;
    const kind = t(m[1] === 'video' ? 'main.callMark_video' : 'main.callMark_audio');
    const outcome = /^\d+$/.test(m[2]) ? t('main.callMarkMin', { n: m[2] }) : t(`main.callMark_${m[2]}`);
    return { icon: m[2] === 'missed' || m[2] === 'declined' || m[2] === 'cancelled' ? 'bx-phone-off' : (m[1] === 'video' ? 'bx-video' : 'bx-phone-call'), text: `${kind} · ${outcome}` };
}
// el cuerpo con las menciones resaltadas (el texto siempre escapado)
function bodyHtml(comment) {
    const mark = callMark(comment.body);
    if (mark) return `<span class="thr-callmark"><i class="bx ${mark.icon}" aria-hidden="true"></i> ${esc(mark.text)}</span>`;
    let html = esc(comment.body).replace(/\n/g, '<br>');
    (comment.mentions || []).forEach((m) => {
        if (!m.name) return;
        html = html.replace(new RegExp(`@${regexEscape(esc(m.name))}`, 'g'), `<span class="thr-mention">@${esc(m.name)}</span>`);
    });
    // «@todos» (mencionó a todo el grupo)
    if (comment.mentionsAll) html = html.replace(/(^|\s|>)@todos(?=\s|$|[.,;:!?<])/gi, '$1<span class="thr-mention thr-mention-all">@todos</span>');
    return html;
}

function mount(container, options) {
    const type = options.type;
    const id = options.id;
    const path = `/${encodeURIComponent(type)}/${encodeURIComponent(id)}`;
    // otras pantallas pueden tener sus propias rutas (el Cronograma de SaaS): commentsUrl y readUrl completas; sin ellas, las de siempre
    const commentsUrl = options.commentsUrl || `${path}/comments`;
    const readUrl = options.readUrl || `${path}/read`;
    // sin menciones y como COMENTARIOS (no como chat): el texto dice «comentario» (options.comments)
    // un grupo (options.chat) es un chat con menciones: dice «mensaje», no «comentario»
    const chatWording = options.chat === true || (options.mentions === false && options.comments !== true);
    const placeholderKey = options.chat === true ? 'main.thrChatPlaceholder' : (options.mentions === false ? (chatWording ? 'main.thrChatPlaceholder' : 'main.thrPlainPlaceholder') : 'main.thrPlaceholder');
    let comments = [];
    let state = { loaded: false, error: '', canPost: false, canMentionAll: false, canReact: false, canReply: false, canFiles: false, canEdit: false, people: [], label: '', lastReadId: 0, hasMore: false, busy: false };
    let replyingTo = null; // { id, authorName, snippet }: el mensaje que se está citando al responder
    let editingId = 0; // el mensaje propio que se está editando (en su mismo lugar)
    let editWindowMs = 15 * 60 * 1000; // lo que dice el servidor (THREAD_EDIT_WINDOW_MS)
    let pendingFiles = []; // archivos ya subidos que van en el próximo mensaje: { id, name, kind, size }
    let uploading = 0; // cuántos se están subiendo
    const filesBase = `${BASE}/${encodeURIComponent(type)}/${encodeURIComponent(id)}/files`;
    const FILE_MAX = 10 * 1024 * 1024; // lo mismo que el servidor (THREAD_FILE_LIMITS)
    const FILE_ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,.pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.csv,.txt,.zip,image/*';
    const sizeText = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
    let unreadFrom = 0; // id del primer comentario sin leer al abrir (para la línea «Sin leer»); 0 = ninguno
    const mentioned = new Map(); // nombre → id de lo elegido con «@»
    let suggestions = [];
    let activeSug = 0; // la sugerencia marcada (flechas arriba y abajo)
    let mentionAllPicked = false; // se eligió «@todos» (solo en grupos, con la hoja «Mencionar a todos»)
    let timer = 0;
    let destroyed = false;

    container.classList.add('thr-root');
    container.innerHTML = `<div class="thr-list" role="log" aria-live="polite" data-help-key="thrList"></div><div class="thr-compose"></div>`;
    const listEl = container.querySelector('.thr-list');
    const composeEl = container.querySelector('.thr-compose');

    const lastId = () => (comments.length ? comments[comments.length - 1].id : 0);
    // Reacciones (solo chats y grupos): «Enterado» es la que importa en lo ejecutivo (quién ya se dio por enterado)
    const REACTIONS = [['enterado', 'bx-check-double', 'main.thrReactEnterado'], ['like', 'bx-like', 'main.thrReactLike'], ['agree', 'bx-check-circle', 'main.thrReactAgree']];
    function actionsHtml(c) {
        if (c.deleted) return '';
        if (!state.canReact && !state.canReply && !state.canEdit) return '';
        const react = state.canReact ? REACTIONS.map(([key, icon, label]) => {
            const r = (c.reactions || []).find((x) => x.reaction === key);
            const title = r ? `${t(label)}: ${r.names.join(', ')}${r.count > r.names.length ? ` +${r.count - r.names.length}` : ''}` : t(label);
            return `<button type="button" class="thr-react${r && r.mine ? ' on' : ''}${r ? ' has' : ''}" data-thr="react" data-cid="${c.id}" data-r="${key}" aria-pressed="${!!(r && r.mine)}" title="${esc(title)}" aria-label="${esc(title)}" data-help-key="thrReact"><i class="bx ${icon}" aria-hidden="true"></i>${r ? `<span>${r.count}</span>` : ''}</button>`;
        }).join('') : '';
        const reply = state.canReply && state.canPost ? `<button type="button" class="thr-react thr-reply-btn" data-thr="reply" data-cid="${c.id}" title="${esc(t('main.thrReply'))}" aria-label="${esc(t('main.thrReply'))}" data-help-key="thrReply"><i class="bx bx-reply" aria-hidden="true"></i></button>` : '';
        // editar (mientras no pasen 15 minutos) y borrar: solo mis mensajes
        const stamp = stampDate(c.createdAt).getTime();
        const canEditNow = state.canEdit && c.isMine && Number.isFinite(stamp) && Date.now() - stamp < editWindowMs;
        const own = state.canEdit && c.isMine
            ? `${canEditNow ? `<button type="button" class="thr-react" data-thr="edit" data-cid="${c.id}" title="${esc(t('main.thrEdit'))}" aria-label="${esc(t('main.thrEdit'))}" data-help-key="thrEdit"><i class="bx bx-edit-alt" aria-hidden="true"></i></button>` : ''}<button type="button" class="thr-react" data-thr="delete" data-cid="${c.id}" title="${esc(t('main.thrDelete'))}" aria-label="${esc(t('main.thrDelete'))}" data-help-key="thrEdit"><i class="bx bx-trash" aria-hidden="true"></i></button>`
            : '';
        return `<div class="thr-acts">${react}${reply}${own}</div>`;
    }
    // los archivos de un mensaje: las fotos se ven ahí mismo (tocarlas abre la grande) y lo demás se baja
    function filesHtml(c) {
        if (!(c.attachments && c.attachments.length)) return '';
        return `<div class="thr-files">${c.attachments.map((a) => {
            const href = `${filesBase}/${a.id}`;
            return a.kind === 'image'
                ? `<a class="thr-img" href="${href}" target="_blank" rel="noopener" title="${esc(a.name)}"><img src="${href}" alt="${esc(a.name)}" loading="lazy"></a>`
                : `<a class="thr-file" href="${href}" download="${esc(a.name)}" title="${esc(a.name)}"><i class="bx bx-file" aria-hidden="true"></i><span>${esc(a.name)}</span><small>${esc(sizeText(a.size))}</small></a>`;
        }).join('')}</div>`;
    }
    function quoteHtml(c) {
        if (!c.replyTo) return '';
        const q = c.replyTo;
        return `<a class="thr-quote" href="#" data-thr="goto" data-cid="${q.id}"><b>${esc(q.authorName || t('main.thrQuoteGone'))}</b><span>${esc(q.deleted ? t('main.thrDeleted') : (q.snippet || ''))}</span></a>`;
    }
    function renderList() {
        if (!state.loaded) { listEl.innerHTML = `<p class="thr-note">${esc(t('main.thrLoading'))}</p>`; return; }
        if (state.error) { listEl.innerHTML = `<p class="thr-note thr-error">${esc(state.error)}</p>`; return; }
        if (!comments.length) { listEl.innerHTML = `<p class="thr-note">${esc(t(chatWording ? 'main.thrChatEmpty' : 'main.thrEmpty'))}</p>`; return; }
        let html = '';
        comments.forEach((c) => {
            if (unreadFrom && c.id === unreadFrom) html += `<div class="thr-unread"><span>${esc(t('main.thrUnread'))}</span></div>`;
            html += `<div class="thr-msg${c.isMine ? ' thr-mine' : ''}${c.mentionsMe ? ' thr-mentions-me' : ''}" data-cid="${c.id}"><span class="thr-av" aria-hidden="true">${esc(initials(c.authorName))}</span>
                <div class="thr-bubble"><div class="thr-by"><b>${esc(c.isMine ? t('main.thrYou') : c.authorName)}</b><time datetime="${esc(c.createdAt)}" title="${esc(`${c.createdAt} UTC`)}">${esc(stampText(c.createdAt))}${c.edited ? ` · ${esc(t('main.thrEdited'))}` : ''}</time></div>${c.deleted ? `<div class="thr-body thr-deleted">${esc(t('main.thrDeleted'))}</div>` : (editingId === c.id ? `<div class="thr-edit"><textarea class="thr-edit-input" rows="2" maxlength="${MAX_BODY}" aria-label="${esc(t('main.thrEdit'))}">${esc(c.body)}</textarea><div class="thr-edit-btns"><button type="button" class="btn thr-send" data-thr="editsave" data-cid="${c.id}">${esc(t('main.thrEditSave'))}</button><button type="button" class="btn btn-secondary" data-thr="editcancel">${esc(t('main.thrEditCancel'))}</button></div></div>` : `${quoteHtml(c)}${c.body ? `<div class="thr-body">${bodyHtml(c)}</div>` : ''}${filesHtml(c)}${actionsHtml(c)}`)}</div></div>`;
        });
        if (state.hasMore) html += `<button type="button" class="btn btn-secondary thr-more" data-thr="more" data-help-key="hilos_verMas">${esc(t('main.thrMore'))}</button>`;
        const atBottom = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 60;
        listEl.innerHTML = html;
        if (atBottom || options.stickBottom !== false) listEl.scrollTop = listEl.scrollHeight;
    }
    function renderCompose() {
        if (!state.loaded || state.error) { composeEl.innerHTML = ''; return; }
        if (!state.canPost) { composeEl.innerHTML = `<p class="thr-note">${esc(t('main.thrReadOnly'))}</p>`; return; }
        const keep = composeEl.querySelector('textarea');
        if (keep) return; // ya está dibujado: no se pierde lo que se estaba escribiendo
        composeEl.innerHTML = `<div class="thr-replying" hidden></div><div class="thr-pending" hidden></div><div class="thr-sug" hidden role="listbox" aria-label="${esc(t('main.thrMentionHint'))}"></div>
            <textarea class="thr-input" rows="2" maxlength="${MAX_BODY}" placeholder="${esc(t(placeholderKey))}" aria-label="${esc(t(placeholderKey))}" data-help-key="thrCompose"></textarea>
            <div class="thr-actions">${state.canFiles ? `<button type="button" class="thr-attach" data-thr="attach" aria-label="${esc(t('main.thrAttach'))}" title="${esc(t('main.thrAttach'))}" data-help-key="thrAttach"><i class="bx bx-paperclip" aria-hidden="true"></i></button><input type="file" class="thr-file-input" multiple accept="${FILE_ACCEPT}" hidden>` : ''}<span class="thr-hint">${esc(t(options.mentions === false ? 'main.thrChatHint' : (state.canMentionAll ? 'main.thrMentionHintAll' : 'main.thrMentionHint')))}</span><button type="button" class="btn thr-send" data-thr="send" data-help-key="thrSend">${esc(t('main.thrSend'))}</button></div>
            <p class="admin-error thr-form-error" role="alert" hidden></p>`;
    }
    // «Respondiendo a …» arriba del campo de texto, con su cancelar
    function drawReplying() {
        const bar = composeEl.querySelector('.thr-replying');
        if (!bar) return;
        if (!replyingTo) { bar.hidden = true; bar.innerHTML = ''; return; }
        bar.innerHTML = `<span><b>${esc(t('main.thrReplying', { name: replyingTo.authorName }))}</b> ${esc(replyingTo.snippet)}</span><button type="button" data-thr="cancelreply" aria-label="${esc(t('main.thrReplyCancel'))}" title="${esc(t('main.thrReplyCancel'))}"><i class="bx bx-x" aria-hidden="true"></i></button>`;
        bar.hidden = false;
    }
    // Los archivos que van en el próximo mensaje: cada uno con su nombre y su ×
    function drawPending() {
        const box = composeEl.querySelector('.thr-pending');
        if (!box) return;
        if (!pendingFiles.length && !uploading) { box.hidden = true; box.innerHTML = ''; return; }
        box.innerHTML = pendingFiles.map((f) => `<span class="thr-chip"><i class="bx ${f.kind === 'image' ? 'bx-image' : 'bx-file'}" aria-hidden="true"></i><span>${esc(f.name)}</span><small>${esc(sizeText(f.size))}</small><button type="button" data-thr="unattach" data-fid="${f.id}" aria-label="${esc(t('main.thrAttachRemove', { name: f.name }))}" title="${esc(t('main.thrAttachRemove', { name: f.name }))}"><i class="bx bx-x" aria-hidden="true"></i></button></span>`).join('')
            + (uploading ? `<span class="thr-chip thr-chip-up">${esc(t('main.thrAttachUploading'))}</span>` : '');
        box.hidden = false;
    }
    async function uploadFiles(fileList) {
        for (const file of Array.from(fileList)) {
            if (pendingFiles.length + uploading >= 5) { showError(t('main.thrErr_THREAD_ATTACHMENT_INVALID')); break; }
            if (file.size > FILE_MAX) { showError(t('main.thrFileTooBig', { name: file.name })); continue; }
            showError('');
            uploading += 1; drawPending();
            try {
                const res = await fetch(filesBase, { method: 'POST', credentials: 'include', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) { const err = new Error(out.error || 'failed'); err.body = out; throw err; }
                pendingFiles.push(out.attachment);
            } catch (err) { showError(errText(err)); }
            uploading -= 1; drawPending();
        }
    }
    // Editar y borrar mi mensaje: el cambio se ve en su mismo lugar (la conversación no se mueve)
    function replaceComment(updated) {
        const at = comments.findIndex((x) => x.id === updated.id);
        if (at >= 0) comments[at] = updated;
        const keep = listEl.scrollTop;
        renderList();
        listEl.scrollTop = keep;
    }
    async function saveEdit(commentId) {
        const ta = listEl.querySelector('.thr-edit-input');
        if (!ta) return;
        try {
            const out = await api('PATCH', `${commentsUrl}/${commentId}`, { body: ta.value });
            editingId = 0;
            replaceComment(out.comment);
            if (options.onChange) options.onChange({ posted: true });
        } catch (err) {
            Dashboard.showToast(errText(err), 'error');
            if (err && err.body && err.body.code === 'THREAD_EDIT_EXPIRED') { editingId = 0; renderList(); }
        }
    }
    async function deleteMessage(commentId) {
        if (!(await Dashboard.confirm(t('main.thrDeleteConfirm')))) return;
        try {
            const out = await api('DELETE', `${commentsUrl}/${commentId}`);
            replaceComment(out.comment);
            if (options.onChange) options.onChange({ posted: true });
        } catch (err) { Dashboard.showToast(errText(err), 'error'); }
    }
    async function toggleReaction(commentId, reaction) {
        const c = comments.find((x) => x.id === commentId);
        if (!c) return;
        const on = !((c.reactions || []).find((r) => r.reaction === reaction) || {}).mine;
        try {
            const out = await api(on ? 'PUT' : 'DELETE', `${commentsUrl}/${commentId}/reactions/${reaction}`);
            c.reactions = out.reactions || [];
            const keep = listEl.scrollTop;
            renderList();
            listEl.scrollTop = keep; // reaccionar no mueve la conversación
        } catch (err) { Dashboard.showToast(errText(err), 'error'); }
    }
    const showError = (text) => { const el = composeEl.querySelector('.thr-form-error'); if (el) { el.textContent = text; el.hidden = !text; } };

    async function load() {
        try {
            const out = await api('GET', `${commentsUrl}?limit=200`);
            comments = out.comments || [];
            state = { ...state, loaded: true, error: '', canPost: !!out.canPost, canMentionAll: !!out.canMentionAll, canReact: !!out.canReact, canReply: !!out.canReply, canFiles: !!out.canFiles, canEdit: !!out.canEdit, people: out.people || [], label: out.label || '', lastReadId: out.lastReadId || 0, hasMore: !!out.hasMore };
            const firstUnread = comments.find((c) => !c.isMine && c.id > state.lastReadId);
            unreadFrom = firstUnread ? firstUnread.id : 0;
            if (out.editWindowMs) editWindowMs = out.editWindowMs;
            if (options.onLabel) options.onLabel(state.label);
        } catch (err) {
            state = { ...state, loaded: true, error: errText(err) };
        }
        if (destroyed) return;
        renderList();
        renderCompose();
        if (!state.error && comments.some((c) => !c.isMine && c.id > state.lastReadId)) markRead();
    }
    async function markRead() {
        try {
            const out = await api('POST', readUrl);
            state.lastReadId = out.lastReadId || lastId();
            if (options.onChange) options.onChange({ read: true });
        } catch (err) { /* un fallo al marcar leído no estorba: se vuelve a intentar al abrir */ }
    }
    async function loadMore() {
        try {
            const out = await api('GET', `${commentsUrl}?after=${lastId()}&limit=200`);
            comments = comments.concat(out.comments || []);
            state.hasMore = !!out.hasMore;
            renderList();
        } catch (err) { Dashboard.showToast(errText(err), 'error'); }
    }
    // los comentarios que llegan mientras está abierto (cada 15 s, solo con la pestaña a la vista)
    async function poll() {
        if (destroyed || document.hidden || !state.loaded || state.error || state.hasMore || editingId) return; // editando: no se redibuja lo que se está escribiendo
        try {
            if (state.canReact) {
                // chats y grupos: se vuelve a leer todo para que lleguen también las reacciones nuevas de los demás
                const all = await api('GET', `${commentsUrl}?limit=200`);
                if (destroyed) return;
                const now = all.comments || [];
                const sig = (list) => JSON.stringify(list.map((c) => [c.id, c.reactions, c.editedAt || '', c.deleted ? 1 : 0]));
                if (now.length !== comments.length || sig(now) !== sig(comments)) {
                    const grew = now.length > comments.length;
                    comments = now;
                    state.canPost = !!all.canPost;
                    state.hasMore = !!all.hasMore;
                    const keep = listEl.scrollTop;
                    renderList();
                    if (!grew) listEl.scrollTop = keep;
                    if (now.some((c) => !c.isMine && c.id > state.lastReadId)) markRead();
                } else if (!!all.canPost !== state.canPost) {
                    state.canPost = !!all.canPost;
                    composeEl.innerHTML = '';
                    renderCompose();
                }
                return;
            }
            const out = await api('GET', `${commentsUrl}?after=${lastId()}&limit=200`);
            if (destroyed) return;
            const fresh = out.comments || [];
            if (fresh.length) {
                comments = comments.concat(fresh);
                state.canPost = !!out.canPost;
                renderList();
                if (fresh.some((c) => !c.isMine)) markRead();
            } else if (!!out.canPost !== state.canPost) {
                state.canPost = !!out.canPost;
                composeEl.innerHTML = '';
                renderCompose();
            }
        } catch (err) { /* sin conexión o el plan cambió: se vuelve a intentar */ }
    }
    async function send() {
        const input = composeEl.querySelector('textarea');
        if (!input || state.busy) return;
        const body = input.value.trim();
        if (uploading) return; // todavía se están subiendo archivos
        if (!body && !pendingFiles.length) { showError(t('main.thrErr_THREAD_BODY_REQUIRED')); return; }
        const mentions = options.mentions === false ? [] : [...mentioned.entries()].filter(([name]) => body.includes(`@${name}`)).map(([, userId]) => userId);
        const mentionAll = options.mentions !== false && state.canMentionAll && mentionAllPicked && /(^|\s)@todos(\s|$|[.,;:!?])/i.test(body);
        // @todos avisa a todo el grupo: antes de enviar se confirma a cuántas personas llega
        if (mentionAll && !(await Dashboard.confirm(t('main.thrMentionAllConfirm', { n: state.people.length })))) return;
        state.busy = true;
        const btn = composeEl.querySelector('[data-thr="send"]');
        if (btn) btn.disabled = true;
        showError('');
        try {
            const payload = mentionAll ? { body, mentions, mentionAll: true } : { body, mentions };
            if (replyingTo) payload.replyTo = replyingTo.id;
            if (pendingFiles.length) payload.attachmentIds = pendingFiles.map((f) => f.id);
            const out = await api('POST', commentsUrl, payload);
            pendingFiles = [];
            drawPending();
            input.value = '';
            mentioned.clear();
            mentionAllPicked = false;
            replyingTo = null;
            drawReplying();
            hideSuggestions();
            comments.push(out.comment);
            renderList();
            listEl.scrollTop = listEl.scrollHeight;
            if (options.onChange) options.onChange({ posted: true });
        } catch (err) {
            showError(errText(err));
            if (err && err.body && ['WORK_PLAN_CLOSED', 'WORK_PLAN_INACTIVE', 'WORK_PLAN_CANCELLED', 'WORK_PLAN_NOT_FOUND', 'THREAD_NOT_FOUND'].includes(err.body.code)) load();
        } finally {
            state.busy = false;
            const again = composeEl.querySelector('[data-thr="send"]');
            if (again) again.disabled = false;
        }
    }

    // ---- menciones con «@» ----
    function hideSuggestions() { const box = composeEl.querySelector('.thr-sug'); if (box) { box.hidden = true; box.innerHTML = ''; } suggestions = []; }
    // la palabra que se está escribiendo tras una «@» pegada al cursor (o null)
    function mentionQuery(input) {
        const upto = input.value.slice(0, input.selectionStart);
        const m = /(^|\s)@([^\s@]{0,24})$/.exec(upto);
        return m ? { query: m[2], start: upto.length - m[2].length - 1 } : null;
    }
    function updateSuggestions(input) {
        if (options.mentions === false) { hideSuggestions(); return; }
        const found = mentionQuery(input);
        const box = composeEl.querySelector('.thr-sug');
        if (!found || !box) { hideSuggestions(); return; }
        const q = fold(found.query);
        const found2 = state.people.filter((p) => !q || fold(p.name).split(/\s+/).some((w) => w.startsWith(q)) || fold(p.name).startsWith(q));
        // @todos va primero, solo con la hoja del árbol y mientras lo escrito pueda terminar en «todos»
        const all = state.canMentionAll && state.people.length && (!q || 'todos'.startsWith(q)) ? [{ id: 'all', name: 'todos', all: true }] : [];
        suggestions = all.concat(found2).slice(0, 6);
        if (!suggestions.length) { hideSuggestions(); return; }
        activeSug = 0;
        drawSuggestions(box);
        box.hidden = false;
    }
    function drawSuggestions(box) {
        box.innerHTML = suggestions.map((p, i) => `<button type="button" role="option" aria-selected="${i === activeSug}" class="thr-sug-item${i === activeSug ? ' active' : ''}${p.all ? ' thr-sug-all' : ''}" data-thr="pick" data-user="${p.id}" data-help-key="${p.all ? 'thrMentionAll' : 'hilos_mencion'}">${p.all ? `<b>@${esc(p.name)}</b> <small>${esc(t('main.thrMentionAllOption', { n: state.people.length }).replace(/^todos · |^all · /, ''))}</small>` : esc(p.name)}</button>`).join('');
    }
    function pick(input, person) {
        const found = mentionQuery(input);
        if (!found) return;
        const before = input.value.slice(0, found.start);
        const after = input.value.slice(input.selectionStart);
        const insert = `@${person.name} `;
        input.value = `${before}${insert}${after}`;
        const pos = before.length + insert.length;
        input.setSelectionRange(pos, pos);
        if (person.all) mentionAllPicked = true; else mentioned.set(person.name, person.id);
        hideSuggestions();
        input.focus();
    }

    const onClick = (event) => {
        const btn = event.target.closest('[data-thr]');
        if (!btn || !container.contains(btn)) return;
        const op = btn.dataset.thr;
        if (op === 'send') send();
        else if (op === 'more') loadMore();
        else if (op === 'react') toggleReaction(Number(btn.dataset.cid), btn.dataset.r);
        else if (op === 'edit') { editingId = Number(btn.dataset.cid); const keep = listEl.scrollTop; renderList(); listEl.scrollTop = keep; const ta = listEl.querySelector('.thr-edit-input'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
        else if (op === 'editcancel') { editingId = 0; const keep = listEl.scrollTop; renderList(); listEl.scrollTop = keep; }
        else if (op === 'editsave') saveEdit(Number(btn.dataset.cid));
        else if (op === 'delete') deleteMessage(Number(btn.dataset.cid));
        else if (op === 'attach') { const fi = composeEl.querySelector('.thr-file-input'); if (fi) fi.click(); }
        else if (op === 'unattach') {
            const fid = Number(btn.dataset.fid);
            pendingFiles = pendingFiles.filter((f) => f.id !== fid);
            drawPending();
            api('DELETE', `${filesBase}/${fid}`).catch(() => {}); // el servidor lo borra; si falla, a las 24 horas se limpia solo
        }
        else if (op === 'reply') {
            const c = comments.find((x) => x.id === Number(btn.dataset.cid));
            if (c) { replyingTo = { id: c.id, authorName: c.isMine ? t('main.thrYou') : c.authorName, snippet: Array.from(String(c.body).replace(/\s+/g, ' ')).slice(0, 90).join('') }; drawReplying(); const ta = composeEl.querySelector('textarea'); if (ta) ta.focus(); }
        } else if (op === 'cancelreply') { replyingTo = null; drawReplying(); }
        else if (op === 'goto') {
            event.preventDefault();
            const target = listEl.querySelector(`.thr-msg[data-cid="${btn.dataset.cid}"]`);
            if (target) { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); target.classList.add('thr-flash'); setTimeout(() => target.classList.remove('thr-flash'), 1600); }
        }
        else if (op === 'pick') { const person = btn.dataset.user === 'all' ? { id: 'all', name: 'todos', all: true } : state.people.find((p) => p.id === Number(btn.dataset.user)); const input = composeEl.querySelector('textarea'); if (person && input) pick(input, person); }
    };
    const onInput = (event) => { if (event.target.matches('textarea.thr-input')) updateSuggestions(event.target); };
    const onChange = (event) => { if (event.target.matches('input.thr-file-input')) { const picked = Array.from(event.target.files || []); event.target.value = ''; if (picked.length) uploadFiles(picked); } };
    const onKey = (event) => {
        // editando un mensaje: Escape cancela y Ctrl + Enter guarda
        if (event.target.matches('textarea.thr-edit-input')) {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); editingId = 0; const keep = listEl.scrollTop; renderList(); listEl.scrollTop = keep; }
            else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); if (editingId) saveEdit(editingId); }
            return;
        }
        if (!event.target.matches('textarea.thr-input')) return;
        const box = composeEl.querySelector('.thr-sug');
        const open = box && !box.hidden && suggestions.length;
        if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); activeSug = (activeSug + (event.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length; drawSuggestions(box); return; }
        if (open && (event.key === 'Enter' || event.key === 'Tab')) { event.preventDefault(); pick(event.target, suggestions[activeSug] || suggestions[0]); return; }
        if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); hideSuggestions(); return; }
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); send(); }
    };
    container.addEventListener('click', onClick);
    container.addEventListener('input', onInput);
    container.addEventListener('change', onChange);
    container.addEventListener('keydown', onKey);
    timer = setInterval(poll, POLL_MS);
    renderList();
    load();
    return {
        refresh: load,
        destroy() { destroyed = true; clearInterval(timer); container.removeEventListener('click', onClick); container.removeEventListener('input', onInput); container.removeEventListener('change', onChange); container.removeEventListener('keydown', onKey); },
    };
}

window.Threads = { mount };
})();
