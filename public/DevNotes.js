// ---------------------------------------------------------------------------
// «Comentarios y acuerdo» del Registro del sistema (Daniel, 2026-12-22; maqueta v6, marco 3; PIEZA 3). Lo usan las DOS pantallas: la matriz «Registro del sistema» (por parte del sistema) y «Accesos del sistema» (por acceso).
// Pone a la vista el estado de una fila (icono + palabra: «Sin comentarios» · «N comentarios» · «Acuerdo final: …») y abre su LÍNEA DE TIEMPO: lo que SGN recomienda (Mi recomendación), lo que Daniel responde (Tu respuesta)
// y el Acuerdo final. El acuerdo VIGENTE va arriba y destacado; los reemplazados se ven atenuados con «Reemplazado el …» (nunca se borran). Solo se AGREGA: no hay editar ni borrar. Las horas se muestran en la zona local.
// Datos: GET/POST /api/admin/dev-notes (server.js → endDevNotesAdmin.js). Sin la hoja «Comentar y dejar el acuerdo» el formulario se ve BLOQUEADO (no oculto) con su explicación, y el servidor lo rechaza igual.
// Todo el texto se escapa al pintarlo (nunca se inserta HTML de una nota).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/admin/dev-notes';
const KINDS = [
    { id: 'recommendation', icon: 'bx-bulb' },
    { id: 'answer', icon: 'bx-reply' },
    { id: 'agreement', icon: 'bx-check-shield' },
];
const KIND_ICON = Object.fromEntries(KINDS.map((k) => [k.id, k.icon]));
const SHOWN_MAX = 90; // letras del acuerdo que se ven en la celda (completo en el título y en la línea de tiempo)
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const clip = (text, max) => { const a = Array.from(String(text == null ? '' : text)); return a.length > max ? `${a.slice(0, max - 1).join('')}…` : a.join(''); };
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
// La hora que viene del servidor es UTC; aquí se enseña en la zona local de quien la ve
const fmtWhen = (iso) => {
    const d = new Date(iso || '');
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(locale(), { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const authorOf = (by) => (!by || by === 'sistema' ? t('admin.devNoteAuthorSystem') : by);
const countText = (n) => t(n === 1 ? 'admin.devNoteCount_one' : 'admin.devNoteCount_other', { n: fmtNumber(n) });

// En qué estado está una fila: 'agreed' (tiene acuerdo final vigente) · 'pending' (tiene comentarios, sin acuerdo) · 'none' (sin comentarios)
function stateOf(sum) {
    if (sum && sum.agreement) return 'agreed';
    return sum && sum.count > 0 ? 'pending' : 'none';
}
// El estado de un vistazo, con ICONO y PALABRA (nunca solo color): el botón que abre la línea de tiempo
function statusHtml(sum) {
    const st = stateOf(sum);
    const count = (sum && sum.count) || 0;
    if (st === 'agreed') {
        return `<span class="dn-state dn-state-agreed"><i class="bx bx-check-shield" aria-hidden="true"></i><span><b>${esc(t('admin.devNoteAgreementShort'))}:</b> ${esc(clip(sum.agreement.text, SHOWN_MAX))}</span></span><small class="dt-src">${esc(countText(count))}</small>`;
    }
    if (st === 'pending') return `<span class="dn-state dn-state-pending"><i class="bx bx-message-dots" aria-hidden="true"></i><span>${esc(countText(count))}</span></span><small class="dt-src">${esc(t('admin.devNoteNoAgreement'))}</small>`;
    return `<span class="dn-state dn-state-none"><i class="bx bx-message" aria-hidden="true"></i><span>${esc(t('admin.devNoteNone'))}</span></span>`;
}
// El texto que se lee cuando alguien ordena o busca por esta columna
const plainText = (sum) => {
    const st = stateOf(sum);
    if (st === 'agreed') return `${t('admin.devNoteAgreementShort')}: ${sum.agreement.text}`;
    return st === 'pending' ? `${countText(sum.count)} · ${t('admin.devNoteNoAgreement')}` : t('admin.devNoteNone');
};
// El botón de la celda (estado + abrir). onOpen lo pone la pantalla.
function statusButton(sum, labelFor, onOpen) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dn-open';
    btn.setAttribute('data-help-key', 'dev_comments_open');
    btn.title = sum && sum.agreement ? `${t('admin.devNoteAgreementShort')}: ${sum.agreement.text}` : t('admin.devNoteOpen');
    btn.setAttribute('aria-label', `${t('admin.devNoteOpen')}: ${labelFor}`);
    btn.innerHTML = statusHtml(sum);
    btn.addEventListener('click', (event) => { event.stopPropagation(); onOpen(); });
    return btn;
}

// ---- la ventana (línea de tiempo + formulario) -----------------------------------------------------------------------------------------------------------
function makeModal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel dev-dlg dn-dlg" role="dialog" aria-modal="true" aria-labelledby="dn-title">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    // Esc cierra solo la ventana de arriba
    const onKey = (event) => { if (event.key === 'Escape' && overlay === Array.from(document.querySelectorAll('.exp-overlay')).pop()) close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, panel: overlay.firstElementChild, $: (sel) => overlay.querySelector(sel) };
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    const key = `admin.devNoteErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}

const kindWord = (kind) => t(`main.devNoteKind_${kind}`);
const kindBadge = (kind) => `<span class="dn-kind dn-kind-${esc(kind)}"><i class="bx ${KIND_ICON[kind] || 'bx-message'}" aria-hidden="true"></i>${esc(kindWord(kind))}</span>`;
const metaHtml = (n) => `<span class="dn-meta"><time datetime="${esc(n.createdAt)}">${esc(fmtWhen(n.createdAt))}</time> · ${esc(authorOf(n.createdBy))}</span>`;

function currentHtml(data) {
    const cur = data.notes.find((n) => n.id === data.current);
    if (!cur) return `<div class="dn-current dn-current-none" data-help-key="devnotes_current"><i class="bx bx-info-circle" aria-hidden="true"></i><div><b>${esc(t('admin.devNoteNoAgreementYet'))}</b><p>${esc(t('admin.devNoteNoAgreementHint'))}</p></div></div>`;
    return `<div class="dn-current" data-help-key="devnotes_current"><div class="dn-current-head">${kindBadge('agreement')}<span class="dn-tag">${esc(t('admin.devNoteInForce'))}</span>${metaHtml(cur)}</div><p class="dn-text">${esc(cur.text)}</p></div>`;
}
function itemHtml(n) {
    const replaced = n.supersededBy ? `<p class="dn-replaced"><i class="bx bx-transfer-alt" aria-hidden="true"></i>${esc(t('admin.devNoteReplaced', { when: fmtWhen(n.supersededAt), by: authorOf(n.supersededByAuthor) }))}</p>` : '';
    return `<li class="dn-item dn-item-${esc(n.kind)}${n.supersededBy ? ' dn-old' : ''}"><div class="dn-item-head">${kindBadge(n.kind)}${metaHtml(n)}</div><p class="dn-text">${esc(n.text)}</p>${replaced}</li>`;
}
function formHtml(data) {
    const can = !!(data.can && data.can.add);
    const max = (data.limits && data.limits.TEXT_MAX) || 600;
    const options = KINDS.map((k) => `<option value="${k.id}">${esc(kindWord(k.id))}</option>`).join('');
    return `<form class="dn-form" id="dn-form" data-help-key="devnotes_form" novalidate>
        ${can ? '' : `<p class="dn-locked" role="note"><i class="bx bx-lock-alt" aria-hidden="true"></i>${esc(t('admin.devNoteLocked'))}</p>`}
        <fieldset${can ? '' : ' disabled'}>
            <div class="admin-field"><label for="dn-kind">${esc(t('admin.devNoteKindLabel'))}</label><select id="dn-kind" data-help-key="devnotes_kind">${options}</select></div>
            <div class="admin-field"><label for="dn-text">${esc(t('admin.devNoteTextLabel'))}</label><textarea id="dn-text" rows="4" maxlength="${max}" data-help-key="devnotes_text" placeholder="${esc(t('admin.devNoteTextPlaceholder'))}"></textarea>
                <span class="dn-count" id="dn-count" aria-live="polite">0 / ${fmtNumber(max)}</span></div>
            <p class="dn-warn" id="dn-warn" hidden><i class="bx bx-transfer-alt" aria-hidden="true"></i>${esc(t('admin.devNoteReplaceWarn'))}</p>
            <p class="admin-hint">${esc(t('admin.devNoteAppendOnly'))}</p>
            <p class="admin-error" id="dn-error" role="alert" hidden></p>
        </fieldset>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dn-close">${esc(t('admin.devNoteClose'))}</button><button type="submit" class="btn" id="dn-add" data-help-key="devnotes_add"${can ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(t('admin.devNoteAdd'))}</button></div>
    </form>`;
}

// Abre la línea de tiempo de una parte ({ scope:'module', ref: id }) o de un acceso ({ scope:'access', ref: llave }). onChange(resumen) avisa a la pantalla cuando se agregó una nota.
async function open({ scope, ref, onChange }) {
    let data;
    try {
        data = await call('GET', `${API}?scope=${encodeURIComponent(scope)}&ref=${encodeURIComponent(ref)}&lang=${isEn() ? 'en' : 'es'}`);
    } catch (err) {
        Dashboard.showToast(explain(err), 'error');
        return;
    }
    const modal = makeModal('<div id="dn-body"></div>');
    let busy = false;
    const render = () => {
        const timeline = data.notes.filter((n) => n.id !== data.current);
        modal.$('#dn-body').innerHTML = `<h3 id="dn-title">${esc(t('admin.devNoteTitle'))}</h3>
            <p class="dn-sub">${esc(data.title)}</p>
            ${currentHtml(data)}
            <h4 class="dn-line-title" data-help-key="devnotes_timeline">${esc(t('admin.devNoteTimeline'))}${timeline.length ? ` <span class="dn-line-count">${esc(fmtNumber(timeline.length))}</span>` : ''}</h4>
            ${timeline.length ? `<ol class="dn-line">${timeline.map(itemHtml).join('')}</ol>` : `<p class="dn-empty">${esc(t(data.notes.length ? 'admin.devNoteOnlyAgreement' : 'admin.devNoteEmpty'))}</p>`}
            ${formHtml(data)}`;
        const form = modal.$('#dn-form');
        const kind = modal.$('#dn-kind');
        const text = modal.$('#dn-text');
        const showError = (message) => { const el = modal.$('#dn-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; };
        modal.$('#dn-close').addEventListener('click', modal.close);
        if (data.can && data.can.add) {
            const warn = () => { modal.$('#dn-warn').hidden = !(kind.value === 'agreement' && data.current); };
            const count = () => { modal.$('#dn-count').textContent = `${fmtNumber(Array.from(text.value).length)} / ${fmtNumber((data.limits && data.limits.TEXT_MAX) || 600)}`; };
            kind.addEventListener('change', warn);
            text.addEventListener('input', count);
            form.addEventListener('submit', async (event) => {
                event.preventDefault();
                if (busy) return;
                if (!text.value.trim()) { showError(t('admin.devNoteErr_TEXT')); text.focus(); return; }
                busy = true;
                const add = modal.$('#dn-add');
                add.disabled = true;
                try {
                    data = await call('POST', `${API}?lang=${isEn() ? 'en' : 'es'}`, { scope, ref, kind: kind.value, text: text.value });
                    Dashboard.showToast(t('admin.devNoteAdded'), 'success');
                    if (onChange) onChange(data.summary, data);
                    render();
                    modal.panel.scrollTop = 0; // arriba: se ve el acuerdo vigente y, debajo, lo demás
                } catch (err) {
                    showError(explain(err));
                    add.disabled = false;
                } finally {
                    busy = false;
                }
            });
        } else {
            modal.$('#dn-close').focus({ preventScroll: true });
        }
    };
    render();
}

window.DevNotes = { open, statusHtml, statusButton, stateOf, plainText, countText };
})();
