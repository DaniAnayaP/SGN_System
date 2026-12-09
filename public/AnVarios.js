// ---------------------------------------------------------------------------
// «De varios archivos» (Daniel, 2026-12-03, «si hazlo así, y súbelo»): las llaves del análisis salen de MÁS DE UN archivo cargado.
// Una sola pieza para las dos ventanas que la usan: «＋ Agregar nuevo análisis › Datos de relación» (AnNuevo.js) y «Columnas base ⌄» de un análisis ya creado (AnArchivoDialog.js).
//   · archivos: casillas con todos los archivos, cada uno con su color; el orden de la lista (↑ ↓) decide de cuál archivo salen las descripciones cuando una llave está en varios;
//   · llaves (Daniel, 2026-12-03, «aquí no debe de haber archivo principal»): una fila por llave y una columna por archivo, con un selector en CADA archivo (también en el primero) para elegir cuál es la columna llave;
//     se propone la de nombre igual o parecido («revisa» hasta que la persona la confirma, «falta» si aún no hay); «Cómo se llama» es el nombre de la llave en el análisis;
//   · qué renglones entran: todas las llaves de cualquier archivo (unión, recomendada) o solo las que están en todos (intersección), con la cuenta que da el servidor (base-preview);
//   · «Archivo de origen»: una columna de solo lectura que dice en cuáles archivos está cada llave.
// El diseño que guarda el servidor NO cambió: baseRegistry (el primer archivo de la lista) + baseFiles [{ registry, keyMap: [{ base, file }] }] + baseMode ('union' | 'intersect') + baseOrigin (true | false);
// las columnas llave del primer archivo van en `base` ({ col, key: true, label? }: label = «Cómo se llama»). Mientras hay varios archivos, las llaves las manda ESTA tabla (onKeys); las fichas de la ventana solo ponen las demás columnas.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/business/manual-analyses';
const MAX_FILES = 6; // el primero y hasta 5 más (igual que el servidor)
const MAX_KEYS = 8;
const DOTS = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a']; // un color por archivo, en el orden de la lista (el mismo que las etiquetas de origen)

// ---- las columnas base cuando las llaves salen de la tabla: las llaves primero (en el orden de la tabla) y después las demás columnas
// keys: [{ col, label }] (las columnas llave del primer archivo). Las demás columnas de `base` se conservan (menos las que ahora son llave).
function withKeys(base, keys) {
    const kc = new Set(keys.map((k) => k.col));
    return [...keys.map((k) => ({ col: k.col, key: true, ...(k.label ? { label: k.label } : {}) })), ...(base || []).filter((b) => !b.key && !kc.has(b.col)).map((b) => ({ col: b.col, key: false }))];
}
// Las columnas que no son llave se cambian por `list` (las fichas de la ventana); las llaves no se tocan.
function withNonKeys(base, list) {
    const keys = (base || []).filter((b) => b.key);
    const kc = new Set(keys.map((b) => b.col));
    return [...keys, ...(list || []).filter((b) => !b.key && !kc.has(b.col)).map((b) => ({ col: b.col, key: false }))];
}

// o: { t, kit, getRegs() → archivos que se pueden marcar, getBase() → columnas base del primer archivo [{ col, key, label? }],
//      fixedPrincipal (clave del archivo base que no se puede quitar ni mover, en «Columnas base ⌄»: sus columnas ya se usan en las columnas del análisis), initial: { files, links, mode, origin }, errorText(body),
//      onChange() (algo cambió: archivos, llaves, modo u origen), onKeys(keys: [{ col, label }]) (las llaves son otras: la ventana las pone en su `base`),
//      onPrincipal(key, { keepKeys }) (el primero de la lista es otro: la ventana vuelve a proponer sus demás columnas; sin keepKeys también propone las llaves) }
function mount(root, o) {
    const { t, kit } = o;
    const esc = kit.esc;
    const num = (n) => Number(n).toLocaleString(kit.lang() === 'en' ? 'en-US' : 'es-MX');
    const init = o.initial || {};
    const V = {
        files: [...(init.files || [])], keys: [], n: 0, mode: init.mode === 'intersect' ? 'intersect' : 'union', origin: init.origin !== false,
        counts: null, countsError: '', confirmed: {},
    };
    root.innerHTML = '<div data-va="files"></div><div data-va="keys"></div><div data-va="mid"></div><div data-va="rest"></div>';
    const $ = (sel) => root.querySelector(sel);
    V.mid = $('[data-va="mid"]'); // aquí pone la ventana las fichas de las demás columnas base del primer archivo
    const regOf = (key) => o.getRegs().find((r) => r.key === key);
    const colsOf = (reg) => (reg ? reg.columns : []).filter((c) => c.kind !== 'load');
    const nameOf = (key) => kit.regName(regOf(key)) || key;
    const first = () => V.files[0] || '';
    const colLabel = (file, col) => (colsOf(regOf(file)).find((c) => c.key === col) || {}).label || '';
    const keyDefault = (r) => colLabel(first(), r.cols[first()]); // el nombre que lleva la llave si la persona no lo cambia: el de su columna en el primer archivo
    const changed = () => { if (o.onChange) o.onChange(); };
    const isMulti = () => V.files.length >= 2;
    const sendKeys = () => { if (o.onKeys) o.onKeys(V.keys.filter((r) => r.cols[first()]).map((r) => ({ col: r.cols[first()], label: r.label }))); };

    // ---- las llaves: de dónde salen y qué se propone
    // Con un solo archivo las llaves las marcan las fichas de la ventana: la tabla las toma de ahí.
    function reseed() {
        const f0 = first();
        const prev = new Map(V.keys.map((r) => [r.cols[f0], r]));
        const pending = V.keys.filter((r) => !r.cols[f0]); // una llave recién agregada que todavía no tiene columna se conserva
        V.keys = !f0 ? [] : [...o.getBase().filter((b) => b.key).map((b) => { const old = prev.get(b.col); return { id: old ? old.id : ++V.n, label: b.label || '', cols: { [f0]: b.col } }; }), ...pending];
    }
    // La columna de cada archivo para cada llave: se propone la de nombre igual o parecido a la del primer archivo (y se vuelve a proponer mientras la persona no la haya confirmado).
    function ensureCells() {
        const f0 = first();
        V.keys.forEach((r) => {
            Object.keys(r.cols).forEach((f) => { if (!V.files.includes(f)) delete r.cols[f]; });
            if (r.cols[f0] && !colsOf(regOf(f0)).some((c) => c.key === r.cols[f0])) delete r.cols[f0];
            V.files.slice(1).forEach((f) => {
                const cols = colsOf(regOf(f));
                const ok = r.cols[f] && cols.some((c) => c.key === r.cols[f]);
                if (ok && V.confirmed[`${r.id}|${f}`]) return;
                const guess = r.cols[f0] ? kit.guessFileCol(cols, colLabel(f0, r.cols[f0]), r.cols[f0]) : '';
                if (guess) r.cols[f] = guess; else if (!ok) delete r.cols[f];
            });
        });
    }
    if (isMulti()) { // un análisis ya guardado: sus llaves y sus ligas
        const f0 = first();
        V.keys = o.getBase().filter((b) => b.key).map((b) => {
            const r = { id: ++V.n, label: b.label || '', cols: { [f0]: b.col } };
            V.files.slice(1).forEach((f) => { const c = ((init.links || {})[f] || {})[b.col]; if (c) { r.cols[f] = c; V.confirmed[`${r.id}|${f}`] = true; } }); // lo que ya estaba guardado no vuelve a pedir «revisa»
            return r;
        });
    } else reseed();
    // '' si todo está listo; si no, qué falta: 'needTwo' | 'needKey' | 'needLinks'
    const problem = () => (!isMulti() ? 'needTwo' : (!V.keys.length ? 'needKey' : (V.keys.some((r) => V.files.some((f) => !r.cols[f])) ? 'needLinks' : '')));
    const design = () => {
        const rows = V.keys.filter((r) => r.cols[first()]);
        return {
            baseRegistry: first(),
            baseFiles: V.files.slice(1).map((f) => ({ registry: f, keyMap: rows.map((r) => ({ base: r.cols[first()], file: r.cols[f] || '' })) })),
            baseMode: V.mode, baseOrigin: V.origin,
        };
    };
    // El primero de la lista cambió (se quitó, se movió o se marcó el primero): las llaves siguen con la columna que ya tenían en el archivo que pasa a ser el primero.
    function firstChanged() {
        const nf = first();
        if (!nf) { V.keys = []; if (o.onKeys) o.onKeys([]); if (o.onPrincipal) o.onPrincipal('', { keepKeys: true }); return; }
        const carried = V.keys.length > 0 && V.keys.every((r) => r.cols[nf]);
        if (carried) { sendKeys(); if (o.onPrincipal) o.onPrincipal(nf, { keepKeys: true }); }
        else { V.keys = []; if (o.onPrincipal) o.onPrincipal(nf, { keepKeys: false }); reseed(); }
    }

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
    const fixedAt0 = () => !!o.fixedPrincipal && first() === o.fixedPrincipal; // el archivo base de un análisis ya guardado se queda en su lugar
    function drawFiles() {
        const all = o.getRegs();
        const regs = [...V.files.map((k) => all.find((r) => r.key === k)).filter(Boolean), ...all.filter((r) => !V.files.includes(r.key))]; // los marcados arriba, en el orden de la lista (↑ ↓ los mueve de verdad); los demás debajo
        const full = V.files.length >= MAX_FILES;
        const box = $('[data-va="files"]');
        box.innerHTML = `<p class="reg-field-label" data-help-key="anVaFiles">${esc(t('main.anVaFilesTitle'))} <small>${esc(t(o.fixedPrincipal ? 'main.anVaFilesHintFixed' : (o.filesHintKey || 'main.anVaFilesHint')))}</small></p>
            <div class="an-va-files">${regs.map((r) => {
        const i = V.files.indexOf(r.key);
        const on = i >= 0;
        const info = V.counts && V.counts.files.find((f) => f.key === r.key);
        const pinned = fixedAt0() && i === 0;
        const canUp = on && !pinned && i > (fixedAt0() ? 1 : 0);
        const canDown = on && !pinned && i < V.files.length - 1;
        const mv = on && V.files.length > 1 ? `<span class="an-va-mv"><button type="button" class="an-va-mvb" data-help-key="anVaFiles" data-va-mv="-1" data-va-file="${esc(r.key)}"${canUp ? '' : ' disabled'} aria-label="${esc(t('main.anVaMoveUp', { file: kit.regName(r) }))}" title="${esc(t('main.anVaMoveUp', { file: kit.regName(r) }))}">↑</button><button type="button" class="an-va-mvb" data-help-key="anVaFiles" data-va-mv="1" data-va-file="${esc(r.key)}"${canDown ? '' : ' disabled'} aria-label="${esc(t('main.anVaMoveDown', { file: kit.regName(r) }))}" title="${esc(t('main.anVaMoveDown', { file: kit.regName(r) }))}">↓</button></span>` : '';
        return `<label class="an-va-file${on ? ' is-on' : ''}"><input type="checkbox" value="${esc(r.key)}"${on ? ' checked' : ''}${pinned || (!on && full) ? ' disabled' : ''}>
                <span class="an-va-dot" style="background:${on ? DOTS[i % DOTS.length] : 'transparent'}"></span>
                <span class="an-va-nm"><b>${esc(kit.regName(r))}</b>${on && info ? `<small>${esc(t('main.anVaFileCounts', { rows: num(info.rows), keys: num(info.keys) }))}</small>` : ''}</span>${mv}</label>`;
    }).join('')}</div>${full ? `<p class="admin-hint">${esc(t('main.anVaMaxFiles', { n: MAX_FILES }))}</p>` : ''}${V.files.length > 1 ? `<p class="admin-hint">${esc(t(o.orderNoteKey || 'main.anVaOrderNote'))}</p>` : ''}`;
        box.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', () => {
            const before = first();
            if (cb.checked) { if (!V.files.includes(cb.value)) V.files.push(cb.value); } else V.files = V.files.filter((k) => k !== cb.value);
            if (first() !== before) firstChanged();
            V.refresh();
            changed();
        }));
        box.querySelectorAll('button[data-va-mv]').forEach((b) => b.addEventListener('click', (event) => {
            event.preventDefault(); event.stopPropagation(); // el botón está dentro de la casilla: no debe marcarla ni quitarla
            const file = b.dataset.vaFile; const dir = Number(b.dataset.vaMv);
            const i = V.files.indexOf(file); const j = i + dir;
            if (i < 0 || j < 0 || j >= V.files.length || (fixedAt0() && j === 0)) return;
            const before = first();
            [V.files[i], V.files[j]] = [V.files[j], V.files[i]];
            if (first() !== before) firstChanged();
            V.refresh();
            changed();
            const again = $(`button[data-va-mv="${dir}"][data-va-file="${file}"]`); if (again && !again.disabled) again.focus();
        }));
    }

    // ---- las llaves: una fila por llave, un selector en cada archivo
    function drawKeys() {
        const box = $('[data-va="keys"]');
        if (V.files.length < (o.keysFromOne ? 1 : 2)) { box.innerHTML = `<p class="admin-hint" data-va-need>${esc(t('main.anVaNeedTwo'))}</p>`; return; } // con keysFromOne la tabla ya sirve con un solo archivo (el alta); en «Columnas base ⌄» las fichas marcan las llaves hasta que hay dos
        const f0 = first();
        const head = `<th><span class="an-va-bt">${esc(t('main.anVaKeyHead'))}</span>${esc(t('main.anVaKeyName'))}</th>${V.files.map((f, i) => `<th><span class="an-va-bt"><span class="an-va-dot" style="background:${DOTS[i % DOTS.length]}"></span> ${esc(t('main.anVaInFile'))}</span>${esc(nameOf(f))}</th>`).join('')}`;
        const used = (f, exceptId) => new Set(V.keys.filter((r) => r.id !== exceptId && r.cols[f]).map((r) => r.cols[f])); // dos llaves no pueden usar la misma columna de un archivo
        const rows = V.keys.map((r, n) => {
            const name = r.label || keyDefault(r);
            const cells = V.files.map((f) => {
                const cols = colsOf(regOf(f));
                const cur = r.cols[f] || '';
                const curCol = cols.find((c) => c.key === cur);
                const taken = used(f, r.id);
                const guessed = f !== f0 && !V.confirmed[`${r.id}|${f}`] && !!curCol;
                const warn = !curCol ? `<span class="an-pill an-pill-warn">${esc(t('main.anVaMissing'))}</span>` : (guessed ? `<span class="an-pill an-pill-warn">${esc(t('main.anVaCheck'))}</span>` : '');
                return `<td><select data-help-key="anVaLinks" data-va-f="${esc(f)}" data-va-r="${r.id}" aria-label="${esc(t('main.anVaLinkAria', { key: name || String(n + 1), file: nameOf(f) }))}"><option value="">${esc(t('main.anVaPick'))}</option>${cols.map((c) => `<option value="${esc(c.key)}"${c.key === cur ? ' selected' : ''}${taken.has(c.key) ? ' disabled' : ''}>${esc(c.label)}</option>`).join('')}</select>${warn ? ` ${warn}` : ''}</td>`;
            }).join('');
            return `<tr><td><span class="an-va-keyc"><input type="text" class="an-va-name" data-help-key="anVaLinks" data-va-name="${r.id}" value="${esc(name)}" placeholder="${esc(keyDefault(r))}" maxlength="60" autocomplete="off" aria-label="${esc(t('main.anVaKeyNameAria', { n: n + 1 }))}"><button type="button" class="an-va-delkey" data-help-key="anVaLinks" data-va-del="${r.id}"${V.keys.length > 1 ? '' : ' disabled'} aria-label="${esc(t('main.anVaDelKey'))}" title="${esc(t('main.anVaDelKey'))}">✕</button></span></td>${cells}</tr>`;
        }).join('');
        box.innerHTML = `<p class="reg-field-label" data-help-key="anVaLinks">${esc(t('main.anVaLinksTitle'))} <small>${esc(t('main.anVaLinksHint'))}</small></p>
            <div class="an-va-scroll"><table class="an-va-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
            <div class="an-va-keyacts"><button type="button" class="btn btn-secondary an-sm" data-va-addkey data-help-key="anVaLinks"${V.keys.length >= MAX_KEYS ? ' disabled' : ''}>${esc(t('main.anVaAddKey'))}</button></div>
            <p class="admin-hint">${esc(t('main.anVaKeyNote'))}</p>${isMulti() ? '' : `<p class="admin-hint" data-va-need>${esc(t('main.anVaNeedTwo'))}</p>`}`;
        const refocus = (sel) => { const el = box.querySelector(sel); if (el) el.focus(); };
        box.querySelectorAll('select[data-va-f]').forEach((sel) => sel.addEventListener('change', () => {
            const r = V.keys.find((x) => String(x.id) === sel.dataset.vaR);
            if (!r) return;
            const f = sel.dataset.vaF;
            if (sel.value) r.cols[f] = sel.value; else delete r.cols[f];
            V.confirmed[`${r.id}|${f}`] = true; // la persona ya la miró: deja de decir «revisa»
            if (f === first()) { ensureCells(); sendKeys(); } // otra columna en el primer archivo: se vuelven a proponer las que no se han confirmado
            drawKeys(); refocus(`select[data-va-f="${CSS.escape(f)}"][data-va-r="${r.id}"]`);
            requestCounts(); changed();
        }));
        box.querySelectorAll('input[data-va-name]').forEach((inp) => inp.addEventListener('change', () => {
            const r = V.keys.find((x) => String(x.id) === inp.dataset.vaName);
            if (!r) return;
            const v = inp.value.trim().slice(0, 60);
            r.label = v && v !== keyDefault(r) ? v : ''; // el nombre de siempre (el de la columna) no se guarda
            inp.value = r.label || keyDefault(r);
            sendKeys(); changed();
        }));
        box.querySelectorAll('button[data-va-del]').forEach((b) => b.addEventListener('click', () => {
            if (V.keys.length <= 1) return;
            V.keys = V.keys.filter((x) => String(x.id) !== b.dataset.vaDel);
            sendKeys(); drawKeys(); requestCounts(); changed();
        }));
        box.querySelector('[data-va-addkey]').addEventListener('click', () => {
            if (V.keys.length >= MAX_KEYS) return;
            V.keys.push({ id: ++V.n, label: '', cols: {} });
            drawKeys(); requestCounts(); changed();
            const row = box.querySelector('tbody tr:last-child select'); if (row) row.focus();
        });
    }

    // ---- qué renglones entran, cuentas, origen
    function drawRest() {
        const box = $('[data-va="rest"]');
        if (!isMulti()) { box.innerHTML = ''; return; }
        const opt = (value, title, hint, extra) => `<label class="an-opt" data-help-key="anVaMode"><input type="radio" name="va-mode" value="${value}"${V.mode === value ? ' checked' : ''}><span><b>${esc(title)}</b><small>${esc(hint)}</small></span>${extra || ''}</label>`;
        box.innerHTML = `<p class="reg-field-label" data-help-key="anVaMode">${esc(t('main.anVaModeTitle'))}</p>
            <div class="an-opts">${opt('union', t('main.anVaModeUnion'), t('main.anVaModeUnionHint'), `<em>${esc(t('main.anVaRecommended'))}</em>`)}${opt('intersect', t('main.anVaModeInter'), t('main.anVaModeInterHint'))}</div>
            <div class="an-va-cnts" data-va-counts></div>
            <label class="an-va-check" data-help-key="anVaOrigin"><input type="checkbox" data-va-origin${V.origin ? ' checked' : ''}><span><b>${esc(t('main.anVaOrigin'))}</b><small>${esc(t('main.anVaOriginHint'))}</small></span></label>
            <p class="an-va-callout" data-help-key="anVaDescr">${esc(t('main.anVaCallout'))}</p>`;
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

    V.refresh = () => { if (isMulti()) ensureCells(); else reseed(); drawFiles(); drawKeys(); drawRest(); requestCounts(); }; // la ventana lo llama cuando cambian sus fichas (en un solo archivo, las llaves) o los archivos
    V.add = (key) => { if (V.files.includes(key) || V.files.length >= MAX_FILES) return; const before = first(); V.files.push(key); if (first() !== before) firstChanged(); V.refresh(); changed(); };
    V.isMulti = isMulti;
    V.problem = problem;
    V.design = design;
    V.colorOf = (key) => { const i = V.files.indexOf(key); return i < 0 ? 'transparent' : DOTS[i % DOTS.length]; };
    V.destroy = () => { clearTimeout(timer); seq += 1; };
    if (isMulti()) ensureCells();
    drawFiles(); drawKeys(); drawRest();
    if (isMulti() && !problem()) requestCounts();
    return V;
}
window.AnVarios = { mount, DOTS, MAX_FILES, withKeys, withNonKeys };
})();
