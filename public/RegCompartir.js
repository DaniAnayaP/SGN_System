// ---------------------------------------------------------------------------
// Registros ESPECÍFICOS › «Compartir» (Daniel, 2026-12-11, pieza R1 de Centralizados y Específicos): la ventana donde quien creó el registro (o un administrador) elige a qué personas y puestos se lo comparte.
// Un Específico nace PRIVADO: al crearlo no se pregunta nada de compartir; después, con el botón «Compartir», se decide. Lo ven solo quien lo creó, los administradores y lo elegido (siempre que tengan la pantalla de Registros).
// El servidor es quien manda: lo que una persona no puede ver no existe para ella (404). Esta ventana solo lee y guarda la lista (GET/PUT /api/business/manual-registries/:key/share).
// El selector de personas y puestos es el mismo de los análisis (AnCompartir.js, mountPicker); aquí solo cambian el título, las frases y la ayuda. Se usa desde CmRegistrosInformacion.js.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-registries';
const ERRORS = ['REG_SHARE_FORBIDDEN', 'REG_NOT_SPECIFIC', 'REG_SHARE_TARGET', 'REG_SHARE_LIMIT', 'REG_SHARE_LINKS_DEST', 'REG_SHARE_LINKS_ORIGIN'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' });
const WORDS = { locked: 'main.regShareLocked', lockedHint: 'main.regShareLockedHint', note: 'main.regShareNote' };
const HELP = { search: 'regShareSearch', list: 'regShareList' };

// «¿Quién lo ve?» de un registro, para la cabecera: Centralizado = la compañía; Específico = «Solo quien lo creó y los administradores» o «N personas · N puestos».
function seesText(r) {
    if (!r || !r.custom || r.area !== 'especifico') return t('main.regSees_centralizado');
    const s = r.share || {};
    const u = Number(s.users) || 0;
    const p = Number(s.positions) || 0;
    if (!u && !p) return t('main.anSees_soloCreador');
    return [u ? t(u === 1 ? 'main.anSees_u1' : 'main.anSees_uN', { n: u }) : '', p ? t(p === 1 ? 'main.anSees_p1' : 'main.anSees_pN', { n: p }) : ''].filter(Boolean).join(' · ');
}

// open({ registry, modal, onSaved }): registry = { key, name, area, canShare, … }; modal(html, onReady) abre la ventana (onReady(overlay, close)); onSaved(registry) recibe el registro ya guardado.
function open({ registry, modal, onSaved }) {
    if (!registry || registry.area !== 'especifico' || !registry.canShare || typeof modal !== 'function' || !window.AnCompartir) return;
    const title = `<h3>${esc(t('main.regShareTitle', { name: registry.name }))}</h3>`;
    modal(`<div class="an-share" data-reg-sh-root>${title}<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div>`, (overlay, close) => {
        const root = overlay.querySelector('[data-reg-sh-root]');
        (async () => {
            let data;
            try {
                const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/share`, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('load failed');
                data = await res.json();
            } catch (err) {
                root.innerHTML = `${title}<p class="admin-error" role="alert">${esc(t('main.anShareLoadError'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-reg-sh-close>${esc(t('main.regCancel'))}</button></div>`;
                root.querySelectorAll('[data-reg-sh-close]').forEach((b) => b.addEventListener('click', close));
                return;
            }
            build(root, close, registry, data, onSaved);
        })();
    });
}

function build(root, close, registry, data, onSaved) {
    const users = (data.users || []).slice().sort(byName);
    const positions = (data.positions || []).slice().sort(byName);
    const userById = new Map(users.map((u) => [u.id, u]));
    const posById = new Map(positions.map((p) => [p.id, p]));
    const creatorId = Number(data.creatorId) || 0;
    const limits = data.limits || { users: 200, positions: 100 };
    const picked = (data.selected && data.selected.users) || [];
    const pickedPos = (data.selected && data.selected.positions) || [];
    // lo elegido que ya no se puede elegir (p. ej. alguien que hoy es administrador) se quita de la lista; el creador no necesita estar: siempre lo ve
    const sel = { users: new Set(picked.filter((id) => userById.has(id) && id !== creatorId)), positions: new Set(pickedPos.filter((id) => posById.has(id))) };
    const dropped = sel.users.size + sel.positions.size < picked.length + pickedPos.length;
    root.innerHTML = `${`<h3>${esc(t('main.regShareTitle', { name: registry.name }))}</h3>`}
        <p class="admin-hint" data-help-key="regShareIntro">${esc(t('main.regShareIntro'))}</p>
        <div class="an-share-body" data-reg-sh-body>${window.AnCompartir.pickerHtml(dropped, HELP)}</div>
        <p class="admin-error" data-reg-sh-error role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-reg-sh-save data-help-key="regShareSave">${esc(t('main.anShareSave'))}</button><button type="button" class="btn btn-secondary" data-reg-sh-close>${esc(t('main.regCancel'))}</button></div>`;
    const $ = (selector) => root.querySelector(selector);
    root.querySelectorAll('[data-reg-sh-close]').forEach((b) => b.addEventListener('click', close));
    const errEl = $('[data-reg-sh-error]');
    const saveBtn = $('[data-reg-sh-save]');
    const picker = window.AnCompartir.mountPicker($('[data-reg-sh-body]'), { users, positions, creatorId, limits }, sel, null, WORDS);
    picker.paint();
    saveBtn.addEventListener('click', async () => {
        if (saveBtn.disabled) return;
        saveBtn.disabled = true; errEl.hidden = true;
        try {
            const res = await fetch(`${API}/${encodeURIComponent(registry.key)}/share`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ users: [...sel.users], positions: [...sel.positions] }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
            close();
            if (typeof onSaved === 'function') onSaved(out.registry);
            Dashboard.showToast(t('main.regShareSaved'), 'success');
        } catch (err) {
            saveBtn.disabled = false;
            const code = err && err.body && err.body.code;
            errEl.textContent = ERRORS.includes(code) ? t(`main.regErr_${code}`, { users: limits.users, positions: limits.positions, names: ((err.body.names || []).join(', ')) }) : t('admin.saveError');
            errEl.hidden = false;
        }
    });
    picker.focus(); // el teclado empieza dentro de la ventana, en el buscador
}

window.RegCompartir = { open, seesText };
})();
