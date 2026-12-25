// ---------------------------------------------------------------------------
// Análisis › «Compartir» › «Alguien de fuera» (Daniel, 2026-12-24, Mi biblioteca): la administración del negocio invita, con una liga o un código QR, a una persona que NO es de la empresa.
// Le llega a su app Umbral («Mi biblioteca»), solo para ver: las cifras y el gráfico que aquí se eligen (agrupar por una columna, sumar otra); las filas solo si se marcan.
// Esta ventana se abre desde AnCompartir.js (como segunda pestaña, o sola si el análisis no se comparte dentro). El servidor manda: endLibraryOutside.js.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const ERRORS = ['LIB_OUT_OFF', 'LIB_NO_DATA', 'LIB_CHART', 'LIB_LABEL', 'LIB_LIMIT', 'RATE_LIMIT'];
const t = (key, params) => Dashboard.t(key, params);
const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => new Intl.NumberFormat(document.documentElement.lang || undefined, { maximumFractionDigits: 2 }).format(Number(n) || 0);
const errorText = (code) => t(ERRORS.includes(code) ? `main.anOutErr_${code}` : 'admin.saveError');

async function call(url, method, body) {
    const res = await fetch(url, { method: method || 'GET', credentials: 'include', cache: 'no-store', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { code: out.code });
    return out;
}

function figures(s) {
    const total = s.agg === 'count' ? t('main.anOutTotalCount') : t(s.agg === 'avg' ? 'main.anOutTotalAvg' : 'main.anOutTotalSum', { col: s.valueName });
    const max = Math.max(0, ...s.bars.map((b) => Math.abs(b.value))) || 1;
    const name = (b) => (b.other ? t('main.anOutOther', { n: b.groups }) : b.label || t('main.anOutBlank'));
    return `<div class="an-out-kpis"><div><small>${esc(total)}</small><b>${esc(num(s.total))}</b></div><div><small>${esc(t('main.anOutGroups', { col: s.groupName }))}</small><b>${esc(num(s.groups))}</b></div></div>
        <ul class="an-out-bars">${s.bars.map((b) => `<li${b.other ? ' class="rest"' : ''}><span class="an-out-bl">${esc(name(b))}</span><b>${esc(num(b.value))}</b><span class="an-out-track" aria-hidden="true"><i style="width:${Math.max(b.value ? 2 : 0, Math.round((Math.abs(b.value) / max) * 100))}%"></i></span></li>`).join('')}</ul>`;
}

// Arma el panel dentro de `host`; `close` cierra la ventana
async function panel(host, analysis, close) {
    host.innerHTML = `<p class="admin-hint" role="status">${esc(t('admin.loading'))}</p>`;
    const base = `${API}/${analysis.id}/outside`;
    const footer = `<div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-an-out-close>${esc(t('main.anOutClose'))}</button></div>`;
    const wireClose = () => host.querySelectorAll('[data-an-out-close]').forEach((b) => b.addEventListener('click', close));
    let data;
    try { data = await call(base); } catch (err) {
        host.innerHTML = `<p class="admin-error" role="alert">${esc(errorText(err.code))}</p>${footer}`;
        wireClose();
        return;
    }
    const nums = data.columns.filter((c) => c.numeric);
    const chart = { ...data.chart };
    let invites = data.invites || [];
    let seq = 0;
    const opt = (value, label, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
    host.innerHTML = `<p class="admin-hint">${esc(t('main.anOutIntro'))}</p>
        <div class="an-out-grid">
        <div class="an-out-controls" data-help-key="analisis_outChart">
            <label><span>${esc(t('main.anOutGroup'))}</span><select data-an-out-group>${data.columns.map((c) => opt(c.key, c.name, chart.group === c.key)).join('')}</select></label>
            <label><span>${esc(t('main.anOutValue'))}</span><select data-an-out-value>${opt('', t('main.anOutCount'), !chart.value)}${nums.map((c) => opt(c.key, c.name, chart.value === c.key)).join('')}</select></label>
            <label data-an-out-aggbox><span>${esc(t('main.anOutAgg'))}</span><select data-an-out-agg>${opt('sum', t('main.anOutSum'), chart.agg !== 'avg')}${opt('avg', t('main.anOutAvg'), chart.agg === 'avg')}</select></label>
        </div>
        <section class="an-out-preview" aria-live="polite"><h4>${esc(t('main.anOutPreview'))}</h4><div data-an-out-figs><p class="admin-hint" role="status">${esc(t('admin.loading'))}</p></div></section>
        <form data-an-out-form>
            <label class="an-out-check" data-help-key="analisis_outRows"><input type="checkbox" data-an-out-rows><span>${esc(t('main.anOutRows', { n: num(data.maxRows) }))}</span></label>
            <label class="an-out-check" data-help-key="analisis_outRows"><input type="checkbox" data-an-out-copy><span>${esc(t('main.anOutCopy'))}</span></label>
            <label class="an-out-who"><span>${esc(t('main.anOutWho'))}</span><input type="text" maxlength="40" data-an-out-label placeholder="${esc(t('main.anOutWhoPh'))}" autocomplete="off"></label>
            <p class="admin-error" data-an-out-error role="alert" hidden></p>
            <button type="submit" class="btn" data-an-out-make data-help-key="analisis_outMake"><i class="bx bx-qr" aria-hidden="true"></i> ${esc(t('main.anOutMake'))}</button>
        </form>
        <div class="an-out-link" data-an-out-linkbox hidden></div>
        <section class="an-out-list"><h4>${esc(t('main.anOutList'))}</h4><div data-an-out-invites></div></section>
        </div>
        ${footer}`;
    wireClose();
    const $ = (selector) => host.querySelector(selector);
    const groupEl = $('[data-an-out-group]'); const valueEl = $('[data-an-out-value]'); const aggEl = $('[data-an-out-agg]');
    const figsEl = $('[data-an-out-figs]'); const errEl = $('[data-an-out-error]'); const makeBtn = $('[data-an-out-make]');
    const listEl = $('[data-an-out-invites]'); const linkBox = $('[data-an-out-linkbox]');
    const chosen = () => ({ group: groupEl.value, value: valueEl.value, agg: valueEl.value ? aggEl.value : 'count' });
    const fail = (code) => { errEl.textContent = errorText(code); errEl.hidden = false; };

    async function preview() {
        $('[data-an-out-aggbox]').hidden = !valueEl.value;
        const mine = ++seq;
        try {
            const out = await call(`${base}/preview`, 'POST', chosen());
            if (mine === seq) figsEl.innerHTML = figures(out.summary);
        } catch (err) { if (mine === seq) figsEl.innerHTML = `<p class="admin-error" role="alert">${esc(errorText(err.code))}</p>`; }
    }
    function paintList() {
        listEl.innerHTML = invites.length
            ? `<ul>${invites.map((i) => `<li><span><b>${esc(i.label)}</b><small>${esc(t(`main.anOutSt_${i.status}`))}</small></span><button type="button" class="btn btn-secondary" data-an-out-rm="${i.id}" data-help-key="analisis_outRemove" aria-label="${esc(t('main.anOutRemoveAria', { name: i.label }))}">${esc(t('main.anOutRemove'))}</button></li>`).join('')}</ul>`
            : `<p class="admin-hint">${esc(t('main.anOutNone'))}</p>`;
    }
    [groupEl, valueEl, aggEl].forEach((el) => el.addEventListener('change', preview));
    $('[data-an-out-form]').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (makeBtn.disabled) return;
        errEl.hidden = true;
        const label = $('[data-an-out-label]').value.trim();
        if (!label) { fail('LIB_LABEL'); $('[data-an-out-label]').focus(); return; }
        makeBtn.disabled = true;
        try {
            const out = await call(base, 'POST', { ...chosen(), label, allowCopy: $('[data-an-out-copy]').checked, withRows: $('[data-an-out-rows]').checked });
            invites = out.invites || invites;
            paintList();
            $('[data-an-out-label]').value = '';
            linkBox.innerHTML = `<img src="${esc(out.qr)}" alt="${esc(t('main.anOutQrAlt'))}" width="200" height="200">
                <label><span>${esc(t('main.anOutLink'))}</span><input type="text" readonly value="${esc(out.link)}" data-an-out-url></label>
                <button type="button" class="btn btn-secondary" data-an-out-copylink data-help-key="analisis_outCopyLink"><i class="bx bx-copy" aria-hidden="true"></i> ${esc(t('main.anOutCopyLink'))}</button>
                <p class="admin-hint">${esc(t('main.anOutNote', { days: data.days }))}</p>`;
            linkBox.hidden = false;
            linkBox.scrollIntoView({ block: 'nearest' });
        } catch (err) { fail(err.code); }
        makeBtn.disabled = false;
    });
    linkBox.addEventListener('click', async (event) => {
        if (!event.target.closest('[data-an-out-copylink]')) return;
        const input = linkBox.querySelector('[data-an-out-url]');
        try { await navigator.clipboard.writeText(input.value); } catch { input.focus(); input.select(); try { document.execCommand('copy'); } catch { return; } }
        Dashboard.showToast(t('main.anOutCopied'), 'success');
    });
    listEl.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-an-out-rm]');
        if (!btn || btn.disabled) return;
        btn.disabled = true; errEl.hidden = true;
        try {
            const out = await call(`${base}/${Number(btn.getAttribute('data-an-out-rm'))}`, 'DELETE');
            invites = out.invites || [];
            linkBox.hidden = true; linkBox.innerHTML = '';
            paintList();
        } catch (err) { btn.disabled = false; fail(err.code); }
    });
    paintList();
    preview();
}

// Solo «Alguien de fuera» (un análisis que no se comparte dentro)
function open({ analysis, modal }) {
    if (!analysis || !analysis.canShareOut || typeof modal !== 'function') return;
    modal(`<div class="an-share an-out" data-an-out-root><h3>${esc(t('main.anShareTitle', { name: analysis.name }))}</h3><div data-an-out-host></div></div>`, (overlay, close) => {
        panel(overlay.querySelector('[data-an-out-host]'), analysis, close);
    });
}

// En la ventana de «Compartir» de siempre: dos pestañas, «Dentro de la empresa» (lo que ya había) y «Alguien de fuera»
function addTabs(root, analysis, close) {
    const title = root.querySelector('h3');
    if (!title || root.querySelector('[data-an-out-tabs]')) return;
    const inside = document.createElement('div');
    while (title.nextSibling) inside.appendChild(title.nextSibling);
    const outside = document.createElement('div');
    outside.className = 'an-out';
    outside.hidden = true;
    const tabs = document.createElement('div');
    tabs.className = 'an-out-tabs';
    tabs.setAttribute('data-an-out-tabs', '');
    tabs.setAttribute('data-help-key', 'analisis_outTabs');
    tabs.setAttribute('role', 'group');
    tabs.innerHTML = `<button type="button" aria-pressed="true" data-an-out-tab="in">${esc(t('main.anOutTabIn'))}</button><button type="button" aria-pressed="false" data-an-out-tab="out">${esc(t('main.anOutTabOut'))}</button>`;
    root.append(tabs, inside, outside);
    let loaded = false;
    tabs.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-an-out-tab]');
        if (!btn) return;
        const out = btn.getAttribute('data-an-out-tab') === 'out';
        tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        inside.hidden = out;
        outside.hidden = !out;
        if (out && !loaded) { loaded = true; panel(outside, analysis, close); }
    });
}

window.AnCompartirFuera = { open, addTabs };
})();
