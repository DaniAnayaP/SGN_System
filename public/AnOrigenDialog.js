// ---------------------------------------------------------------------------
// «Cambiar de dónde salen varias columnas» (Daniel, 2026-11-28, «Sí a las recomendadas»): un solo cuadro con dos entradas — «De dónde salen… (N)» en la barra de «Seleccionar» (trae solo lo marcado) y
// «Cambiar de dónde salen…» arriba de las columnas de la pestaña de un archivo (trae todas las de ese archivo). La lógica (qué columnas usan qué, cómo queda cada una) está en AnOrigen.js y se prueba sin navegador.
// A la izquierda las columnas del archivo que se usan; a la derecha, las columnas del análisis que la usan (todas marcadas) y «Pasan a:». «Preparar cambio» las manda a «Cambios preparados» y pasa a la siguiente;
// «Pasar al análisis» las deja SIN APLICAR (como todo lo demás del análisis) hasta el «Actualizar».
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
const O = window.AnOrigen;
if (!P || !O) return;
const { st, t, esc, modal } = P;
const sourceOf = (key) => (st.sources || []).find((r) => r.key === key);
const pl = (key, n, params = {}) => t(n === 1 ? `${key}1` : key, { n, ...params });

function openSourceChange(opts) {
    const columns0 = (st.design && st.design.columns) || [];
    let regKey = null; let scope = null; let other = 0; let nonfile = 0;
    if (opts && Array.isArray(opts.keys)) {
        // lo marcado: las columnas agregadas (fórmulas) no salen de un archivo; las de otro archivo se cambian aparte (el cuadro trabaja un archivo a la vez)
        const fileIds = new Set();
        opts.keys.forEach((k) => { if (k[0] === 'a') nonfile += 1; else fileIds.add(k.slice(2)); });
        const picked = columns0.filter((c) => fileIds.has(c.id));
        const eligible = (c) => { const r = sourceOf(c.registry); return !!r && r.kind === 'tabla' && O.families(r).length > 0; };
        const first = picked.find(eligible);
        if (first) { regKey = first.registry; scope = new Set(picked.filter((c) => c.registry === regKey).map((c) => c.id)); other = picked.length - scope.size; }
    } else if (opts && opts.registry) { regKey = opts.registry; }
    const reg = regKey ? sourceOf(regKey) : null;
    const fams = reg ? O.families(reg) : [];
    if (!reg || reg.kind !== 'tabla' || !fams.length || !O.usage(columns0, regKey, fams, scope ? [...scope] : null).length) {
        window.Dashboard.showToast(t('main.anSrcNothing'), 'info');
        return;
    }
    const D = { sel: null, target: '', checked: {}, queue: [], done: {} };
    modal(`<h3>${esc(t('main.anSrcTitle'))} <small id="an-src-reg"></small></h3><div id="an-src-body" class="an-src"></div>`, (overlay, close) => {
        overlay.querySelector('.exp-panel').classList.add('an-src-panel');
        overlay.querySelector('#an-src-reg').textContent = P.regName(P.registryByKey(regKey)) || regKey;
        const host = overlay.querySelector('#an-src-body');
        const famName = (id) => (fams.find((f) => f.id === id) || { name: id }).name;
        const queued = (famId, id) => D.queue.some((q) => q.from === famId && q.ids.includes(id));
        const groups = () => O.usage(columns0, regKey, fams, scope ? [...scope] : null).map((g) => ({ fam: g.fam, cols: g.cols.filter((c) => !queued(g.fam.id, c.id)) })).filter((g) => g.cols.length);
        const group = () => (groups().find((g) => g.fam.id === D.sel) || { cols: [] }).cols;
        // cada columna se planea sobre lo que dejaron los cambios ya preparados (una misma columna puede estar en dos cambios de familias distintas)
        const current = () => new Map(O.applyGroups(columns0, D.queue, regKey, fams).columns.map((c) => [c.id, c]));
        const planOf = (cur, c) => {
            if (!D.target) return { wait: true };
            return O.planColumn(cur.get(c.id) || c, D.sel, D.target, fams);
        };
        const resetChecks = () => { const cur = current(); D.checked = {}; group().forEach((c) => { D.checked[c.id] = !!planOf(cur, c).ok; }); };
        const pickNext = (just) => {
            const gs = groups();
            const next = gs.find((g) => g.fam.id !== just && !D.done[g.fam.id]) || gs.find((g) => g.fam.id !== just) || gs[0];
            D.sel = next ? next.fam.id : null; D.target = ''; resetChecks();
        };
        const elText = (list, latest) => {
            const live = list.some((x) => x.live);
            return list.map((x) => (x.live ? `<span class="an-src-live">⟳ ${esc(x.text)}</span>` : esc(x.text))).join(', ') + (latest && live ? ` <span class="an-src-dim">${esc(t('main.anSrcLatest'))}</span>` : '');
        };
        const draw = () => {
            const gs = groups();
            if (D.sel && !gs.some((g) => g.fam.id === D.sel)) pickNext(null);
            let h = '';
            if (other || nonfile) {
                const parts = [];
                if (other) parts.push(pl('main.anSrcAlsoFile', other));
                if (nonfile) parts.push(pl('main.anSrcAlsoAdded', nonfile));
                h += `<div class="an-src-res is-plain"><span>${esc(t('main.anSrcAlso', { parts: parts.join(t('main.anSrcAnd')) }))}</span></div>`;
            }
            if (gs.length) {
                const cur = current(); const g = group(); const target = D.target;
                h += `<div class="an-src-split"><div class="an-src-side"><p class="an-src-sub">${esc(t('main.anSrcSide'))}</p>`;
                gs.forEach((x) => { h += `<button type="button" class="an-src-fam${x.fam.id === D.sel ? ' on' : ''}" data-src-fam="${esc(x.fam.id)}" data-help-key="analisis_srcFam"><b>${esc(x.fam.name)}</b><span>${esc(pl('main.anSrcCols', x.cols.length))}</span></button>`; });
                h += `</div><div class="an-src-main"><div class="an-src-row"><p class="an-src-sub">${esc(t('main.anSrcUsers', { name: famName(D.sel) }))}</p><span class="an-src-sp"></span><button type="button" class="an-src-lnk" data-src-all data-help-key="analisis_srcAll">${esc(t('main.anSelAll'))}</button><button type="button" class="an-src-lnk" data-src-none data-help-key="analisis_srcNone">${esc(t('main.anSelNone'))}</button></div>`;
                h += `<div class="an-src-pick"><label for="an-src-to"><b>${esc(t('main.anSrcTo'))}</b></label><select id="an-src-to" data-help-key="analisis_srcTo"><option value="">${esc(t('main.anSrcPick'))}</option>`;
                fams.forEach((f) => { if (f.id === D.sel) return; h += `<option value="${esc(f.id)}"${target === f.id ? ' selected' : ''}>${esc(f.name)} (${esc(pl('main.anSrcLoads', f.loads.length))})</option>`; });
                h += `<option value="${O.REMOVE}"${target === O.REMOVE ? ' selected' : ''}>${esc(t('main.anSrcRemove'))}</option></select></div>`;
                h += `<div class="an-src-tw"><table class="an-src-ba"><thead><tr><th></th><th>${esc(t('main.anSrcColCol'))}</th><th>${esc(t('main.anSrcBefore'))}</th><th>${esc(t('main.anSrcAfter'))}</th></tr></thead><tbody>`;
                g.forEach((c) => {
                    const p = planOf(cur, c);
                    let after;
                    if (p.wait) after = `<span class="an-src-dim">${esc(t('main.anSrcWait'))}</span>`;
                    else if (p.blocked) after = `<span class="an-src-dim">${esc(t('main.anSrcNoLoad', { name: famName(D.target), load: p.missing.join(', ') }))}</span>`;
                    else if (p.remove) after = `<b>${esc(t('main.anSrcRemoves'))}</b>`;
                    else after = p.ok ? elText(p.after, true) : '—';
                    const before = elText((p.before || O.planColumn(cur.get(c.id) || c, D.sel, O.REMOVE, fams).before), false);
                    h += `<tr class="${D.checked[c.id] ? '' : 'is-off'}"><td class="an-src-ck"><input type="checkbox" id="an-src-ck-${esc(c.id)}" data-help-key="analisis_srcCk" data-src-ck="${esc(c.id)}" aria-label="${esc(c.label)}"${D.checked[c.id] ? ' checked' : ''}${p.ok ? '' : ' disabled'}></td><td><b>${esc(c.label)}</b></td><td>${before}</td><td>${after}</td></tr>`;
                });
                h += `</tbody></table></div>`;
                const n = g.filter((c) => D.checked[c.id]).length; const bl = g.filter((c) => planOf(cur, c).blocked).length;
                if (bl) h += `<div class="an-src-res is-warn"><b>${esc(pl('main.anSrcBlocked', bl))}</b><span>${esc(t('main.anSrcBlockedNote'))}</span></div>`;
                h += `<div class="an-src-row"><button type="button" class="btn" data-src-prep data-help-key="analisis_srcPrep"${n ? '' : ' disabled'}>${esc(pl('main.anSrcPrep', n))}</button><span class="an-src-dim">${esc(t('main.anSrcPrepNote'))}</span></div></div></div>`;
            } else {
                h += `<div class="an-src-res is-ok"><b>${esc(t('main.anSrcAllDone'))}</b></div>`;
            }
            if (D.queue.length) {
                h += `<div class="an-src-queue"><p class="an-src-sub">${esc(t('main.anSrcQueue'))}</p><ul>`;
                D.queue.forEach((q, i) => {
                    const names = q.ids.map((id) => { const c = columns0.find((x) => x.id === id); return esc(c ? c.label : id); }).join(', ');
                    h += `<li><b>${esc(famName(q.from))}</b> <span class="an-src-arrow">→</span> <b>${q.to === O.REMOVE ? esc(t('main.anSrcRemove').replace(/—/g, '').trim()) : esc(famName(q.to))}</b><span class="an-src-dim">${pl('main.anSrcQueueLine', q.ids.length, { names })}</span><button type="button" class="an-src-lnk" data-src-unq="${i}" data-help-key="analisis_srcUnq">${esc(t('main.anSrcUndo'))}</button></li>`;
                });
                h += `</ul></div>`;
            }
            const tot = D.queue.reduce((a, q) => a + q.ids.length, 0);
            h += `<div class="admin-form-actions"><button type="button" class="btn" data-src-commit data-help-key="analisis_srcCommit"${tot ? '' : ' disabled'}>${esc(pl('main.anSrcCommit', tot))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div><p class="an-src-dim">${esc(t('main.anSrcCommitNote'))}</p>`;
            host.innerHTML = h;
            host.querySelectorAll('[data-an-close]').forEach((b) => b.addEventListener('click', close));
        };
        host.addEventListener('click', (event) => {
            const b = event.target.closest('button');
            if (!b) return;
            if (b.dataset.srcFam !== undefined) { D.sel = b.dataset.srcFam; D.target = ''; resetChecks(); draw(); return; }
            if (b.dataset.srcAll !== undefined) { const cur = current(); group().forEach((c) => { if (planOf(cur, c).ok) D.checked[c.id] = true; }); draw(); return; }
            if (b.dataset.srcNone !== undefined) { group().forEach((c) => { D.checked[c.id] = false; }); draw(); return; }
            if (b.dataset.srcPrep !== undefined) {
                const ids = group().filter((c) => D.checked[c.id]).map((c) => c.id);
                if (!ids.length || !D.target) return;
                const from = D.sel; D.queue.push({ from, to: D.target, ids }); D.done[from] = true; pickNext(from); draw(); return;
            }
            if (b.dataset.srcUnq !== undefined) { D.queue.splice(Number(b.dataset.srcUnq), 1); if (!D.sel) pickNext(null); else resetChecks(); draw(); return; }
            if (b.dataset.srcCommit !== undefined) { commit(b); }
        });
        host.addEventListener('change', (event) => {
            const el = event.target;
            if (el.id === 'an-src-to') { D.target = el.value; resetChecks(); draw(); const s = host.querySelector('#an-src-to'); if (s) s.focus(); return; }
            if (el.dataset.srcCk !== undefined) { D.checked[el.dataset.srcCk] = el.checked; draw(); }
        });
        async function commit(btn) {
            if (!D.queue.length) return;
            btn.disabled = true;
            const removeKeys = D.queue.filter((q) => q.to === O.REMOVE).flatMap((q) => q.ids.map((id) => `f:${id}`));
            if (removeKeys.length && !(await P.confirmRemoval([...new Set(removeKeys)]))) { btn.disabled = false; return; } // quitar una columna que usan fórmulas las deja vacías: se pregunta
            const res = O.applyGroups((st.design && st.design.columns) || [], D.queue, regKey, fams);
            await P.saveColumns(res.columns);
            close();
            if (P.endSelection) P.endSelection();
            window.Dashboard.showToast(pl('main.anSrcDone', res.changed + res.removed), 'success');
        }
        pickNext(null);
        draw();
    });
}
P.openSourceChange = openSourceChange;
})();
