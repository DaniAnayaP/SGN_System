// ---------------------------------------------------------------------------
// Análisis › «Pasar a privados» (Daniel, 2026-12-11, pieza b): los Específicos NUEVOS ya nacen privados (solo quien los crea y la administración). Los que ya existían abiertos a «quien tenga el área» NO se tocan solos:
// esta ventana (solo la administración del cliente, desde la Matriz de accesos) enseña la lista de esos análisis —quién los creó, desde cuándo están abiertos y cuántas personas los ven hoy, con sus nombres— y deja pasar a privados
// los que se elijan (uno, varios o todos). Antes de guardar el SERVIDOR calcula cuántos análisis y a cuántas personas les deja de aparecer (POST …/open-to-area/preview); hay que marcar «Entiendo a quiénes les dejará de aparecer»
// y el servidor tampoco guarda sin esa confirmación (409). Cada paso queda en el historial de la matriz («Se cerró a quien tenga el área») y en el registro de cambios del análisis.
// Se usa desde CmMatrizAccesos.js: open({ modal, onDone }); modal(html, onReady) = el de la pantalla; onDone(resultado) avisa que ya se cambió algo.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses/open-to-area';
const ERRORS = ['AN_PRIVATE_FORBIDDEN', 'AN_PRIVATE_CONFIRM', 'AN_PRIVATE_STALE'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmtDate = (value) => Dashboard.formatLocalDate(value, 'dmy') || '—';

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

function open({ modal, onDone }) {
    if (typeof modal !== 'function') return;
    const title = `<h3>${esc(t('main.privTitle'))}</h3>`;
    modal(`<div class="an-priv" data-an-pv-root>${title}<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div>`, (overlay, close) => {
        const root = overlay.querySelector('[data-an-pv-root]');
        const panel = overlay.querySelector('.modal-panel');
        if (panel) panel.classList.add('an-priv-panel'); // más ancha que las demás ventanas: es una lista con varias columnas
        (async () => {
            let data;
            try {
                const res = await fetch(API, { credentials: 'include', cache: 'no-store' });
                if (!res.ok) throw new Error('load failed');
                data = await res.json();
            } catch (err) {
                root.innerHTML = `${title}<p class="admin-error" role="alert">${esc(t('main.privLoadError'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`;
                root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
                return;
            }
            build(root, close, data, onDone);
        })();
    });
}

// «3 personas · Ana, Luis… y 2 más»
function peopleCell(item) {
    const td = el('td', 'an-priv-seen');
    if (!item.people) { td.textContent = t('main.privNobody'); td.classList.add('an-priv-none'); return td; }
    td.appendChild(el('b', null, t(item.people === 1 ? 'main.privPeople1' : 'main.privPeopleN', { n: item.people })));
    const names = (item.names || []).join(', ');
    td.appendChild(el('small', null, item.rest > 0 ? `${names}… ${t('main.privMore', { n: item.rest })}` : names));
    return td;
}

function build(root, close, data, onDone) {
    const items = data.items || [];
    const total = items.length;
    root.innerHTML = `<h3>${esc(t('main.privTitle'))}</h3>`;
    if (!total) {
        root.insertAdjacentHTML('beforeend', `<p class="admin-hint" role="status">${esc(t('main.privEmpty'))}</p><div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`);
        root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
        return;
    }
    root.insertAdjacentHTML('beforeend', `<p class="admin-hint">${esc(t('main.privIntro'))}</p>
        <div class="an-priv-tools">
            <input type="search" class="an-share-q" data-an-pv-q placeholder="${esc(t('main.privSearch'))}" aria-label="${esc(t('main.privSearch'))}" autocomplete="off" data-help-key="privSearch">
            <button type="button" class="btn btn-secondary" data-an-pv-all data-help-key="privSelectAll">${esc(t('main.privSelectAll'))}</button>
            <button type="button" class="btn btn-secondary" data-an-pv-none>${esc(t('main.privSelectNone'))}</button>
        </div>
        <div class="an-priv-wrap" tabindex="0" role="region" aria-label="${esc(t('main.privListAria'))}" data-help-key="privList">
            <table class="an-priv-table">
                <thead><tr><th scope="col" class="an-priv-pick"><input type="checkbox" data-an-pv-head aria-label="${esc(t('main.privPickAllRows'))}"></th><th scope="col">${esc(t('main.privColName'))}</th><th scope="col">${esc(t('main.privColCreator'))}</th><th scope="col">${esc(t('main.privColSince'))}</th><th scope="col">${esc(t('main.privColSeen'))}</th></tr></thead>
                <tbody data-an-pv-body></tbody>
            </table>
        </div>
        <p class="admin-hint an-priv-count" data-an-pv-count aria-live="polite"></p>
        <p class="admin-hint">${esc(t('main.privSeenNote'))}</p>
        <section class="an-area-impact" data-help-key="privImpact" aria-label="${esc(t('main.privImpactTitle'))}"><h4 class="an-area-h">${esc(t('main.privImpactTitle'))}</h4><div data-an-pv-impact aria-live="polite" aria-atomic="true"></div></section>
        <label class="an-area-confirm" data-help-key="privConfirm"><input type="checkbox" data-an-pv-ok disabled><span>${esc(t('main.privConfirm'))}</span></label>
        <p class="admin-error" data-an-pv-error role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn" data-an-pv-go disabled data-help-key="privGo">${esc(t('main.privGo'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`);
    const $ = (selector) => root.querySelector(selector);
    root.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
    const bodyEl = $('[data-an-pv-body]');
    const headBox = $('[data-an-pv-head]');
    const countEl = $('[data-an-pv-count]');
    const impactEl = $('[data-an-pv-impact]');
    const okBox = $('[data-an-pv-ok]');
    const goBtn = $('[data-an-pv-go]');
    const errEl = $('[data-an-pv-error]');
    const qEl = $('[data-an-pv-q]');
    const sel = new Set();
    let text = '';
    let impact = null;
    let ticket = 0; // cada pregunta al servidor lleva su número: solo vale la última
    let timer = null;
    let pending = false;
    const showError = (value) => { errEl.textContent = value; errEl.hidden = !value; };
    const refreshGo = () => { okBox.disabled = pending || !sel.size || !impact; goBtn.disabled = pending || !sel.size || !impact || !okBox.checked; };
    const shown = () => (text ? items.filter((i) => fold(`${i.name} ${i.createdBy}`).includes(text)) : items);

    function paintCount() {
        countEl.textContent = t('main.privSelCount', { n: sel.size, total });
        goBtn.textContent = sel.size ? `${t('main.privGo')} (${sel.size})` : t('main.privGo');
    }
    function paintHead() {
        const list = shown();
        const on = list.filter((i) => sel.has(i.id)).length;
        headBox.checked = list.length > 0 && on === list.length;
        headBox.indeterminate = on > 0 && on < list.length;
    }
    function paintRows() {
        bodyEl.textContent = '';
        const list = shown();
        list.forEach((item) => {
            const tr = el('tr');
            tr.dataset.id = String(item.id);
            const pick = el('td', 'an-priv-pick');
            const box = el('input');
            box.type = 'checkbox';
            box.checked = sel.has(item.id);
            box.setAttribute('aria-label', t('main.privPick', { name: item.name }));
            box.addEventListener('change', () => { if (box.checked) sel.add(item.id); else sel.delete(item.id); changed(); });
            pick.appendChild(box);
            const name = el('th', 'an-priv-name', item.name);
            name.scope = 'row';
            if (item.status && item.status !== 'active') name.appendChild(el('span', 'reg-pill reg-pill-off mx-pill', t('main.mxInactive')));
            const since = item.sinceKnown ? fmtDate(item.since) : t('main.privSinceCreated', { date: fmtDate(item.since) });
            tr.append(pick, name, el('td', null, item.createdBy || '—'), el('td', null, since), peopleCell(item));
            bodyEl.appendChild(tr);
        });
        if (!list.length) {
            const tr = el('tr');
            const td = el('td', 'an-priv-empty', t('main.privNoMatch'));
            td.colSpan = 5;
            tr.appendChild(td);
            bodyEl.appendChild(tr);
        }
        paintHead();
    }
    function paintImpact() {
        impactEl.textContent = '';
        if (!sel.size) { impactEl.appendChild(el('p', 'admin-hint', t('main.privImpactNone'))); return; }
        if (pending || !impact) { impactEl.appendChild(el('p', 'admin-hint', t('main.privImpactCalc'))); return; }
        const list = el('ul', 'an-area-list');
        const line = (cls, icon, label, names) => {
            const li = el('li', `an-area-line an-area-${cls}`);
            const i = el('i', `bx ${icon}`);
            i.setAttribute('aria-hidden', 'true');
            const span = el('span');
            span.appendChild(el('b', null, label));
            if (names) span.appendChild(el('small', null, names));
            li.append(i, span);
            list.appendChild(li);
        };
        line('note', 'bx-lock-alt', t(impact.analyses === 1 ? 'main.privImpactPrivate1' : 'main.privImpactPrivateN', { n: impact.analyses }));
        if (impact.people) {
            const names = (impact.names || []).join(', ');
            line('less', 'bx-down-arrow-alt', t(impact.people === 1 ? 'main.privImpactLose1' : 'main.privImpactLoseN', { n: impact.people }), impact.rest > 0 ? `${names}… ${t('main.privMore', { n: impact.rest })}` : names);
        } else {
            line('none', 'bx-check', t('main.privImpactNobody'));
        }
        // lo elegido alimenta a otros análisis que siguen abiertos a más gente: se avisa (la administración decide si pasa también esos)
        const feeds = impact.feeds;
        if (feeds && feeds.n) {
            const deps = (feeds.dependents || []).join(', ');
            line('warn', 'bx-error', t(feeds.n === 1 ? 'main.privImpactFeeds1' : 'main.privImpactFeedsN', { n: feeds.n, names: feeds.more > 0 ? `${deps}… ${t('main.privMore', { n: feeds.more })}` : deps }));
        }
        impactEl.appendChild(list);
    }
    // el aviso se calcula en el servidor cada vez que cambia lo elegido; hasta que llegue no se puede confirmar y la casilla se vuelve a desmarcar
    function recalc() {
        clearTimeout(timer);
        okBox.checked = false; impact = null; showError('');
        const mine = ticket + 1; ticket = mine;
        if (!sel.size) { pending = false; paintImpact(); refreshGo(); return; }
        pending = true; paintImpact(); refreshGo();
        impactEl.setAttribute('aria-busy', 'true');
        timer = setTimeout(async () => {
            try {
                const res = await fetch(`${API}/preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [...sel] }) });
                const out = await res.json().catch(() => ({}));
                if (mine !== ticket) return;
                if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
                impact = out.impact;
            } catch (err) {
                if (mine !== ticket) return;
                const code = err && err.body && err.body.code;
                showError(ERRORS.includes(code) ? t(`main.anErr_${code}`) : t('admin.saveError'));
            }
            if (mine === ticket) { impactEl.removeAttribute('aria-busy'); pending = false; paintImpact(); refreshGo(); }
        }, 300);
    }
    function changed() { paintCount(); paintHead(); recalc(); }

    qEl.addEventListener('input', () => { text = fold(qEl.value.trim()); paintRows(); });
    headBox.addEventListener('change', () => { shown().forEach((i) => { if (headBox.checked) sel.add(i.id); else sel.delete(i.id); }); paintRows(); changed(); });
    $('[data-an-pv-all]').addEventListener('click', () => { items.forEach((i) => sel.add(i.id)); paintRows(); changed(); });
    $('[data-an-pv-none]').addEventListener('click', () => { sel.clear(); paintRows(); changed(); });
    okBox.addEventListener('change', refreshGo);
    goBtn.addEventListener('click', async () => {
        if (goBtn.disabled) return;
        goBtn.disabled = true; showError('');
        try {
            const res = await fetch(`${API}/close`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [...sel], confirm: true, seen: { analyses: impact.analyses, people: impact.people } }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
            close();
            if (typeof onDone === 'function') onDone(out);
            Dashboard.showToast(out.closed ? t(out.closed === 1 ? 'main.privDone1' : 'main.privDoneN', { n: out.closed }) : t('main.privNothing'), out.closed ? 'success' : 'info');
        } catch (err) {
            const out = err && err.body;
            const code = out && out.code;
            if (out && out.impact) { impact = out.impact; okBox.checked = false; paintImpact(); } // el aviso cambió mientras se revisaba: se muestra el nuevo y hay que confirmar otra vez
            showError(ERRORS.includes(code) ? t(`main.anErr_${code}`) : t('admin.saveError'));
            refreshGo();
        }
    });
    paintRows(); paintCount(); paintImpact(); refreshGo();
    qEl.focus(); // el teclado empieza dentro de la ventana
}

window.AnPasarPrivados = { open };
})();
