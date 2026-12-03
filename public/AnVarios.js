// ---------------------------------------------------------------------------
// «De varios archivos» (Daniel, 2026-12-03, «si hazlo así, y súbelo»): las llaves del análisis salen de MÁS DE UN archivo cargado.
// Una sola pieza para las dos ventanas que la usan: «＋ Agregar nuevo análisis › Datos de relación» (AnNuevo.js) y «Columnas base ⌄» de un análisis ya creado (AnArchivoDialog.js).
//   · archivos: casillas con todos los archivos; el PRIMERO que se marca es el principal (marca las columnas llave y pone las descripciones); el orden de marcado es el orden en que se busca cada llave;
//   · ligas: para cada llave del principal, con qué columna de cada archivo extra se liga (se propone la de nombre igual o parecido; «revisa» hasta que la persona la confirma);
//   · qué renglones entran: todas las llaves de cualquier archivo (unión, recomendada) o solo las que están en todos (intersección), con la cuenta que da el servidor (base-preview);
//   · «Archivo de origen»: una columna de solo lectura que dice en cuáles archivos está cada llave.
// El diseño que guarda el servidor: baseRegistry (el principal) + baseFiles [{ registry, keyMap: [{ base, file }] }] + baseMode ('union' | 'intersect') + baseOrigin (true | false).
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const MAX_FILES = 6; // el principal y hasta 5 más (igual que el servidor)
const DOTS = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a']; // un color por archivo, en el orden en que se marcaron (el mismo que las etiquetas de origen)

// o: { t, kit, getRegs() → archivos que se pueden marcar, getBase() → columnas base del principal [{ col, key }], labelOf(col) → nombre de esa columna del principal,
//      fixedPrincipal (clave del principal que no se puede quitar, en «Columnas base ⌄»), initial: { files, links, mode, origin }, errorText(body),
//      onChange() (algo cambió: archivos, ligas, modo u origen), onPrincipal(key) (el principal es otro: la ventana vuelve a proponer sus columnas base) }
function mount(root, o) {
    const { t, kit } = o;
    const esc = kit.esc;
    const num = (n) => Number(n).toLocaleString(kit.lang() === 'en' ? 'en-US' : 'es-MX');
    const init = o.initial || {};
    const V = {
        files: [...(init.files || [])], links: JSON.parse(JSON.stringify(init.links || {})), mode: init.mode === 'intersect' ? 'intersect' : 'union', origin: init.origin !== false,
        counts: null, countsError: '', confirmed: {},
    };
    Object.keys(V.links).forEach((f) => Object.keys(V.links[f]).forEach((c) => { V.confirmed[`${f}|${c}`] = true; })); // lo que ya estaba guardado no vuelve a pedir «revisa»
    root.innerHTML = '<div data-va="files"></div><div data-va="mid"></div><div data-va="rest"></div>';
    const $ = (sel) => root.querySelector(sel);
    V.mid = $('[data-va="mid"]'); // aquí pone la ventana las fichas de columnas base del principal
    const regOf = (key) => o.getRegs().find((r) => r.key === key);
    const colsOf = (reg) => (reg ? reg.columns : []).filter((c) => c.kind !== 'load');
    const nameOf = (key) => kit.regName(regOf(key)) || key;
    const keys = () => o.getBase().filter((b) => b.key);
    const changed = () => { if (o.onChange) o.onChange(); };

    // ---- las ligas: lo que se propone y lo que falta
    function ensureLinks() {
        const extras = V.files.slice(1);
        Object.keys(V.links).forEach((f) => { if (!extras.includes(f)) delete V.links[f]; });
        const keyCols = keys().map((k) => k.col);
        extras.forEach((f) => {
            const cols = colsOf(regOf(f));
            const l = V.links[f] = V.links[f] || {};
            Object.keys(l).forEach((c) => { if (!keyCols.includes(c)) delete l[c]; });
            keys().forEach((k) => { if (!l[k.col] || !cols.some((c) => c.key === l[k.col])) l[k.col] = kit.guessFileCol(cols, o.labelOf(k.col), k.col); });
        });
    }
    const isMulti = () => V.files.length >= 2;
    const missingLinks = () => V.files.slice(1).some((f) => keys().some((k) => !(V.links[f] || {})[k.col]));
    // '' si todo está listo; si no, qué falta: 'needTwo' | 'needKey' | 'needLinks'
    const problem = () => (!isMulti() ? 'needTwo' : (!keys().length ? 'needKey' : (missingLinks() ? 'needLinks' : '')));
    const design = () => ({
        baseRegistry: V.files[0],
        baseFiles: V.files.slice(1).map((f) => ({ registry: f, keyMap: keys().map((k) => ({ base: k.col, file: (V.links[f] || {})[k.col] || '' })) })),
        baseMode: V.mode, baseOrigin: V.origin,
    });

    // ---- las cuentas que da el servidor (cuántas llaves tiene cada archivo, en cuántos está cada llave, cuántas entran)
    let timer = null; let seq = 0;
    function requestCounts() {
        clearTimeout(timer);
        const mine = ++seq;
        V.counts = null; V.countsError = '';
        if (problem()) { drawCounts(); return; }
        drawCounts(true);
        timer = setTimeout(async () => {
            try {
                const res = await fetch(`${API}/base-preview`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...design(), base: o.getBase() }) });
                const out = await res.json().catch(() => ({}));
                if (mine !== seq) return;
                if (!res.ok) V.countsError = o.errorText ? o.errorText(out) : '';
                else V.counts = out.multi || null;
            } catch { if (mine !== seq) return; V.countsError = t('admin.saveError'); }
            drawFiles(); drawCounts();
        }, 250);
    }

    // ---- archivos
    function drawFiles() {
        const regs = o.getRegs();
        const full = V.files.length >= MAX_FILES;
        const box = $('[data-va="files"]');
        box.innerHTML = `<p class="reg-field-label" data-help-key="anVaFiles">${esc(t('main.anVaFilesTitle'))} <small>${esc(t(o.fixedPrincipal ? 'main.anVaFilesHintFixed' : 'main.anVaFilesHint'))}</small></p>
            <div class="an-va-files">${regs.map((r) => {
        const i = V.files.indexOf(r.key);
        const on = i >= 0;
        const info = V.counts && V.counts.files.find((f) => f.key === r.key);
        return `<label class="an-va-file${on ? ' is-on' : ''}"><input type="checkbox" value="${esc(r.key)}"${on ? ' checked' : ''}${o.fixedPrincipal === r.key || (!on && full) ? ' disabled' : ''}>
                <span class="an-va-dot" style="background:${on ? DOTS[i % DOTS.length] : 'transparent'}"></span>
                <span class="an-va-nm"><b>${esc(kit.regName(r))}</b>${on && info ? `<small>${esc(t('main.anVaFileCounts', { rows: num(info.rows), keys: num(info.keys) }))}</small>` : ''}</span>
                ${on ? `<span class="an-va-tag${i ? '' : ' is-main'}">${esc(i ? t('main.anVaFileN', { n: i + 1 }) : t('main.anVaMain'))}</span>` : ''}</label>`;
    }).join('')}</div>${full ? `<p class="admin-hint">${esc(t('main.anVaMaxFiles', { n: MAX_FILES }))}</p>` : ''}`;
        box.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', () => {
            const before = V.files[0] || '';
            if (cb.checked) { if (!V.files.includes(cb.value)) V.files.push(cb.value); } else V.files = V.files.filter((k) => k !== cb.value);
            if ((V.files[0] || '') !== before && o.onPrincipal) o.onPrincipal(V.files[0] || ''); // otro principal: la ventana propone SUS columnas base
            V.refresh();
            changed();
        }));
    }

    // ---- ligas, qué renglones entran, cuentas, origen
    function drawRest() {
        const box = $('[data-va="rest"]');
        if (!isMulti()) { box.innerHTML = `<p class="admin-hint" data-va-need>${esc(t('main.anVaNeedTwo'))}</p>`; return; }
        const extras = V.files.slice(1);
        const ks = keys();
        const head = `<th><span class="an-va-bt">${esc(t('main.anVaMain'))}</span>${esc(nameOf(V.files[0]))}</th>${extras.map((f, i) => `<th><span class="an-va-bt">${esc(t('main.anVaFileN', { n: i + 2 }))}</span>${esc(nameOf(f))}</th>`).join('')}`;
        const rows = ks.map((k) => `<tr><td><b>${esc(o.labelOf(k.col))}</b><span class="an-tg">${esc(t('main.an2Key'))}</span></td>${extras.map((f) => {
            const cols = colsOf(regOf(f));
            const cur = (V.links[f] || {})[k.col] || '';
            const curCol = cols.find((c) => c.key === cur);
            const warn = !V.confirmed[`${f}|${k.col}`] && (!curCol || kit.fold(curCol.label) !== kit.fold(o.labelOf(k.col)));
            return `<td><select data-va-f="${esc(f)}" data-va-k="${esc(k.col)}" aria-label="${esc(t('main.anVaLinkAria', { key: o.labelOf(k.col), file: nameOf(f) }))}"><option value="">${esc(t('main.anVaPick'))}</option>${cols.map((c) => `<option value="${esc(c.key)}"${c.key === cur ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select>${warn ? ` <span class="an-pill an-pill-warn">${esc(t('main.anVaCheck'))}</span>` : ''}</td>`;
        }).join('')}</tr>`).join('');
        const opt = (value, title, hint, extra) => `<label class="an-opt" data-help-key="anVaMode"><input type="radio" name="va-mode" value="${value}"${V.mode === value ? ' checked' : ''}><span><b>${esc(title)}</b><small>${esc(hint)}</small></span>${extra || ''}</label>`;
        box.innerHTML = `${ks.length ? `<p class="reg-field-label" data-help-key="anVaLinks">${esc(t('main.anVaLinksTitle'))} <small>${esc(t('main.anVaLinksHint'))}</small></p>
            <div class="an-va-scroll"><table class="an-va-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="admin-hint">${esc(t('main.an2NeedKey'))}</p>`}
            <p class="reg-field-label" data-help-key="anVaMode">${esc(t('main.anVaModeTitle'))}</p>
            <div class="an-opts">${opt('union', t('main.anVaModeUnion'), t('main.anVaModeUnionHint'), `<em>${esc(t('main.anVaRecommended'))}</em>`)}${opt('intersect', t('main.anVaModeInter'), t('main.anVaModeInterHint'))}</div>
            <div class="an-va-cnts" data-va-counts></div>
            <label class="an-va-check" data-help-key="anVaOrigin"><input type="checkbox" data-va-origin${V.origin ? ' checked' : ''}><span><b>${esc(t('main.anVaOrigin'))}</b><small>${esc(t('main.anVaOriginHint'))}</small></span></label>
            <p class="an-va-callout" data-help-key="anVaDescr">${esc(t('main.anVaCallout'))}</p>`;
        box.querySelectorAll('select[data-va-f]').forEach((sel) => sel.addEventListener('change', () => {
            (V.links[sel.dataset.vaF] = V.links[sel.dataset.vaF] || {})[sel.dataset.vaK] = sel.value;
            V.confirmed[`${sel.dataset.vaF}|${sel.dataset.vaK}`] = true; // la persona ya la miró: deja de decir «revisa»
            sel.parentElement.querySelectorAll('.an-pill').forEach((p) => p.remove());
            requestCounts(); changed();
        }));
        box.querySelectorAll('input[name="va-mode"]').forEach((r) => r.addEventListener('change', () => { V.mode = r.value; drawCounts(); changed(); }));
        box.querySelector('[data-va-origin]').addEventListener('change', (e) => { V.origin = e.target.checked; changed(); });
        drawCounts(false);
    }
    function drawCounts(loading) {
        const box = $('[data-va-counts]');
        if (!box) return;
        const c = V.counts;
        if (!c) { box.innerHTML = V.countsError ? `<p class="admin-error" role="alert">${esc(V.countsError)}</p>` : (loading ? '<span class="an-prev-n">…</span>' : ''); return; }
        const n = c.files.length;
        const union = V.mode === 'union';
        const lines = c.dist.map((count, i) => {
            const k = i + 1;
            const enters = union || k === n;
            const label = k === 1 ? t('main.anVaIn1') : (k === n ? t('main.anVaInAll', { n }) : t('main.anVaInN', { n: k }));
            return `<div class="an-va-dr"><span><em class="an-va-ent${enters ? '' : ' is-no'}">${esc(t('main.anVaEnters'))}</em> ${esc(label)}</span><b>${esc(num(count))}</b></div>`;
        }).join('');
        box.innerHTML = `<div class="an-va-card" data-help-key="anVaCounts"><p class="reg-field-label">${esc(t('main.anVaDistTitle'))}</p>${lines}</div>
            <div class="an-va-card an-va-res"><span>${esc(t('main.anVaResult'))}</span><b>${esc(num(union ? c.union : c.inter))}</b><span>${esc(t('main.anVaResultUnit'))}</span></div>`;
    }

    V.refresh = () => { ensureLinks(); drawFiles(); drawRest(); requestCounts(); }; // la ventana lo llama cuando cambian las llaves o el principal
    V.add = (key) => { if (V.files.includes(key) || V.files.length >= MAX_FILES) return; const before = V.files[0] || ''; V.files.push(key); if ((V.files[0] || '') !== before && o.onPrincipal) o.onPrincipal(V.files[0]); V.refresh(); changed(); };
    V.isMulti = isMulti;
    V.problem = problem;
    V.design = design;
    V.colorOf = (key) => { const i = V.files.indexOf(key); return i < 0 ? 'transparent' : DOTS[i % DOTS.length]; };
    V.destroy = () => { clearTimeout(timer); seq += 1; };
    ensureLinks(); drawFiles(); drawRest();
    if (isMulti() && !problem()) requestCounts();
    return V;
}
window.AnVarios = { mount, DOTS, MAX_FILES };
})();
