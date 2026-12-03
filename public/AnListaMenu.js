// ---------------------------------------------------------------------------
// Análisis con llave propia (Daniel, 2026-12-03): el menú «Mi lista ⌄» del Análisis.
//   · Agregar más códigos: se pegan o se suben renglones nuevos y se suman a los que ya hay (las columnas se toman por su nombre).
//   · Reemplazar la lista: se carga otra lista completa; las columnas llave tienen que venir, las demás columnas base que ya no vengan se quitan del análisis.
//   · Quitar códigos: se buscan renglones de la lista, se marcan y se quitan.
// Las versiones ya extraídas son copias y no cambian; el análisis «En vivo» usa la lista nueva. La lista se cambia en el servidor (PUT /:id/list con `rev`) y después se vuelve a abrir el análisis.
// Usa lo que expone CmAnalisis.js (window.AnalysisPage) y la carga de la lista de AnLista.js (pegar desde Excel / subir archivo).
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
const L = window.AnLista;
if (!P || !L) return;
const { st, t, esc, modal, kit } = P;
const API = kit.API;
const lang = () => (localStorage.getItem('lang') === 'en' ? 'en' : 'es');
const num = (n) => Number(n || 0).toLocaleString(lang() === 'en' ? 'en-US' : 'es-MX');
const design = () => st.analysis.design || {};
const listMeta = () => design().list || { columns: [], count: 0, rev: 1 };
const keysText = () => { const cols = listMeta().columns; return (design().base || []).filter((b) => b.key).map((b) => (cols.find((c) => c.key === b.col) || { label: b.col }).label).join(' + '); };
const debounce = (fn, ms) => { let timer = null; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); }; };

async function putList(body) {
    const res = await fetch(`${API}/${st.id}/list`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, rev: listMeta().rev }) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out, status: res.status });
    return out;
}
// Lo que se le dice a la persona cuando el servidor no acepta el cambio.
function failText(e) {
    const body = (e && e.body) || {};
    if (body.code === 'LIST_KEY_MISSING') return t('main.anLlKeyMissingText', { names: (body.missing || []).join(', ') });
    return P.errorText(body);
}
// Cambiar la lista con columnas base o columnas «De un archivo» sin aplicar mezclaría dos cambios: primero se aplican o se descartan.
function pendingBlock() {
    const p = P.pendingInfo ? P.pendingInfo() : null;
    return p && p.total ? t('main.anLlPendingFirst') : '';
}
// Lo que hizo el cambio y «Listo» (vuelve a abrir el análisis con la lista nueva).
function showDone(body, lines) {
    body.innerHTML = `<div class="an-ls-done">${lines.filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('')}</div>
        <div class="admin-form-actions"><button type="button" class="btn" data-ls-done>${esc(t('main.anLlDone'))}</button></div>`;
    body.querySelector('[data-ls-done]').addEventListener('click', () => { st.leaving = true; location.reload(); });
    body.querySelector('[data-ls-done]').focus();
}

// ---------------------------------------------------------------------------------------------- Agregar más códigos · Reemplazar la lista
function openLoad(mode) {
    const add = mode === 'add';
    const html = `<h3>${esc(t(add ? 'main.anLlAdd' : 'main.anLlReplace'))}</h3>
        <div data-ls-body>
            <p class="admin-hint">${esc(t(add ? 'main.anLlAddNote' : 'main.anLlReplaceNote', { n: num(listMeta().count), keys: keysText() }))}</p>
            <div data-ls-loader></div>
            <p class="admin-error" data-ls-error role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn" data-ls-go disabled data-help-key="${add ? 'analisis_listAdd' : 'analisis_listReplace'}">${esc(t(add ? 'main.anLlAddGo' : 'main.anLlReplaceGo'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>
        </div>`;
    modal(html, (overlay) => {
        const body = overlay.querySelector('[data-ls-body]');
        const go = overlay.querySelector('[data-ls-go]');
        const err = (text) => { const el = overlay.querySelector('[data-ls-error]'); el.textContent = text; el.hidden = !text; };
        let loaded = null;
        L.mountLoader(overlay.querySelector('[data-ls-loader]'), { t, onChange: (l) => { loaded = l; go.disabled = !l; err(''); } });
        go.addEventListener('click', async () => {
            if (!loaded) return;
            const blocked = pendingBlock();
            if (blocked) { err(blocked); return; }
            go.disabled = true; err('');
            try {
                const out = await putList({ mode, list: { columns: loaded.columns, rows: loaded.rows } });
                const count = (out.analysis && out.analysis.design && out.analysis.design.list && out.analysis.design.list.count) || 0;
                showDone(body, add
                    ? [t('main.anLlResAdded', { n: num(out.added) }), (out.ignoredColumns || []).length ? t('main.anLlResIgnored', { names: out.ignoredColumns.join(', ') }) : '', out.skipped ? t('main.anLlResSkipped', { n: num(out.skipped) }) : '', t('main.anLlResNote')]
                    : [t('main.anLlResReplaced', { n: num(count) }), (out.dropped || []).length ? t('main.anLlResDropped', { names: out.dropped.join(', ') }) : '', out.skipped ? t('main.anLlResSkipped', { n: num(out.skipped) }) : '', t('main.anLlResNote')]);
            } catch (e) {
                if (e.body && e.body.code === 'LIST_CHANGED') { showDone(body, [failText(e)]); return; }
                go.disabled = false; err(failText(e));
            }
        });
    });
}

// ---------------------------------------------------------------------------------------------- Quitar códigos
function openRemove() {
    const html = `<h3>${esc(t('main.anLlRemove'))}</h3>
        <div data-ls-body>
            <p class="admin-hint">${esc(t('main.anLlRemoveNote'))}</p>
            <input type="search" class="an-ls-search" data-ls-q placeholder="${esc(t('main.anLlSearch'))}" aria-label="${esc(t('main.anLlSearch'))}">
            <div class="an-ls-tools"><button type="button" class="btn btn-secondary an-sm" data-ls-shown>${esc(t('main.anLlCheckShown'))}</button><button type="button" class="btn btn-secondary an-sm" data-ls-clear>${esc(t('main.anLlClearChecks'))}</button><span class="an-ls-count" data-ls-count aria-live="polite"></span></div>
            <div class="an-ls-wrap"><table class="an-ls-table"><thead data-ls-head></thead><tbody data-ls-rows></tbody></table></div>
            <p class="admin-hint" data-ls-more hidden></p>
            <p class="admin-error" data-ls-error role="alert" hidden></p>
            <p class="an-ls-confirm" data-ls-confirm hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn" data-ls-go disabled data-help-key="analisis_listRemove">${esc(t('main.anLlRemoveGo'))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>
        </div>`;
    modal(html, (overlay) => {
        const $ = (sel) => overlay.querySelector(sel);
        const body = $('[data-ls-body]'); const go = $('[data-ls-go]');
        const marked = new Set(); // las posiciones (de 0) de los renglones marcados
        let shown = []; let confirming = false; let seq = 0;
        const err = (text) => { const el = $('[data-ls-error]'); el.textContent = text; el.hidden = !text; };
        const sync = () => {
            $('[data-ls-count]').textContent = marked.size ? t('main.anLlChecked', { n: num(marked.size) }) : '';
            go.disabled = !marked.size;
            if (confirming) { confirming = false; $('[data-ls-confirm]').hidden = true; go.textContent = t('main.anLlRemoveGo'); }
        };
        const draw = (data) => {
            $('[data-ls-head]').innerHTML = `<tr><th></th>${data.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr>`;
            $('[data-ls-rows]').innerHTML = data.rows.length
                ? data.rows.map((r) => `<tr><td><input type="checkbox" data-ls-at="${r.at}" aria-label="${esc(r.cells.join(' · '))}"${marked.has(r.at) ? ' checked' : ''}></td>${r.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
                : `<tr><td colspan="${data.columns.length + 1}" class="an-ls-none">${esc(t('main.anLlNoMatch'))}</td></tr>`;
            const more = $('[data-ls-more]');
            more.hidden = data.total <= data.rows.length;
            more.textContent = more.hidden ? '' : t('main.anLlShowing', { shown: num(data.rows.length), total: num(data.total) });
        };
        const load = async () => {
            const mine = ++seq;
            try {
                const res = await fetch(`${API}/${st.id}/list?limit=200&q=${encodeURIComponent($('[data-ls-q]').value.trim())}`, { credentials: 'include' });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw Object.assign(new Error('failed'), { body: data });
                if (mine !== seq) return; // llegó otra búsqueda después
                shown = data.rows.map((r) => r.at);
                draw(data); err('');
            } catch (e) { if (mine === seq) err(failText(e)); }
        };
        $('[data-ls-q]').addEventListener('input', debounce(load, 250));
        $('[data-ls-rows]').addEventListener('change', (event) => {
            const box = event.target.closest('[data-ls-at]');
            if (!box) return;
            const at = Number(box.dataset.lsAt);
            if (box.checked) marked.add(at); else marked.delete(at);
            sync();
        });
        $('[data-ls-shown]').addEventListener('click', () => { shown.forEach((at) => marked.add(at)); overlay.querySelectorAll('[data-ls-at]').forEach((b) => { b.checked = true; }); sync(); });
        $('[data-ls-clear]').addEventListener('click', () => { marked.clear(); overlay.querySelectorAll('[data-ls-at]').forEach((b) => { b.checked = false; }); sync(); });
        // un primer toque pide confirmar (se quitan renglones de la lista); el segundo los quita
        go.addEventListener('click', async () => {
            if (!marked.size) return;
            const blocked = pendingBlock();
            if (blocked) { err(blocked); return; }
            if (!confirming) {
                confirming = true;
                const c = $('[data-ls-confirm]'); c.textContent = t('main.anLlRemoveConfirm', { n: num(marked.size) }); c.hidden = false;
                go.textContent = t('main.anLlYesRemove');
                return;
            }
            go.disabled = true; err('');
            try {
                const out = await putList({ mode: 'remove', positions: [...marked] });
                showDone(body, [t('main.anLlResRemoved', { n: num(out.removed) }), t('main.anLlResNote')]);
            } catch (e) {
                if (e.body && e.body.code === 'LIST_CHANGED') { showDone(body, [failText(e)]); return; }
                go.disabled = false; confirming = false; $('[data-ls-confirm]').hidden = true; go.textContent = t('main.anLlRemoveGo'); err(failText(e));
            }
        });
        load();
        $('[data-ls-q]').focus();
    });
}

P.openListChange = (action) => { if (action === 'remove') openRemove(); else openLoad(action === 'replace' ? 'replace' : 'add'); };
})();
