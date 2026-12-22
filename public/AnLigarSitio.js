// ---------------------------------------------------------------------------
// Análisis CENTRALIZADOS › «Sitio Sistema» y «Centro de costos Sistema» (Daniel, 2026-12-08, «Sitio Sistema y Relaciones», piezas B y D): las ventanas «Ligar con los Sitios del sistema» y «Ligar con los Centros de costos del sistema».
// Las dos son la misma ventana con otros nombres (KINDS): cada archivo de las llaves del análisis dice cuál de sus columnas trae el sitio (o el centro de costos). En el reporte puede ser GAE (o CD); en el sistema es HAESP (o HAESPCDI).
// El servidor lee los códigos de esa columna y los revisa con la Relación de Sitios (o de Centros de costos) (POST …/site-system/check, …/cost-center-system/check): el código del sistema se reconoce solo, una abreviatura de la relación lleva a su
// sitio (o centro) y lo demás queda «sin sitio» (o «sin centro»). Lo que no se reconoce se puede asignar aquí y recordarlo en la Relación (vale para todos los análisis); al ligar (PUT …/site-system, …/cost-center-system) el análisis gana la
// columna de solo lectura «Sitio Sistema» (o «Centro de costos Sistema») y el recorte la toma sola.
// Se abren desde «＋ Otra columna › Del sistema» de las columnas base y desde «Filtros del sistema». Solo en un análisis Centralizado y para quien puede cambiarlo. Usa lo que expone CmAnalisis.js (window.AnalysisPage).
// ---------------------------------------------------------------------------
(function () {
const P = window.AnalysisPage;
if (!P) return;
const { st, t, esc, modal } = P;
const API = '/api/business/manual-analyses';
const NO_TARGET = '@none';
const fold = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const codeKey = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase(); // la misma forma en que el servidor compara códigos
const num = (n) => Number(n || 0).toLocaleString('en-US');

// Lo que cambia de una ventana a otra. Los textos que no mencionan al sitio ni al centro (SHARED) son los mismos (anSs…); el resto va con el prefijo de cada una (anSs… / anCs…).
const SHARED = new Set(['Pick', 'Checking', 'ResultAll', 'ResultSome', 'NoCodes', 'Truncated', 'UnknownTitle', 'RowsOne', 'RowsN', 'More', 'Go', 'GoSave', 'RemoveGo']);
const KINDS = {
    site: {
        pfx: 'Ss', help: 'ss', api: 'site-system', design: 'siteSystem', field: 'site', key: 'ref_@sitio', errors: ['AN_SS_COLUMN', 'AN_SS_FILE', 'AN_SS_NOT_LINKED', 'AN_SS_SITE', 'AN_SS_REMEMBER_FORBIDDEN', 'AN_SS_CLASH'],
        list: 'sites', itemField: 'siteCode', page: 'AnRelacionSitios.html',
        label: (x) => (x.sucursal ? `${x.code} · ${x.sucursal}` : x.code),
        suggest: [/\b(sitio|site)\b/, /(sitio|site)/, /\b(sucursal|hospital|ubicacion|unidad)\b/],
    },
    center: {
        pfx: 'Cs', help: 'cs', api: 'cost-center-system', design: 'costCenterSystem', field: 'costCenter', key: 'ref_@centro', errors: ['AN_CS_COLUMN', 'AN_CS_FILE', 'AN_CS_NOT_LINKED', 'AN_CS_CENTER', 'AN_CS_REMEMBER_FORBIDDEN', 'AN_CS_CLASH'],
        list: 'centers', itemField: 'centerCode', page: 'AnRelacionCentros.html',
        label: (x) => (x.name ? `${x.code} · ${x.name}` : x.code),
        suggest: [/(centro.*costo|cost.*cent)/, /\b(cc|ceco)\b/, /\b(centro|center)\b/],
    },
};
const ERRORS_COMMON = ['AN_NOT_CENTRAL', 'AN_FORBIDDEN'];

async function api(method, url, body) {
    const res = await fetch(url, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error('failed'), { body: out });
    return out;
}
const errorText = (kind, e) => { const code = e && e.body && e.body.code; return kind.errors.includes(code) || ERRORS_COMMON.includes(code) ? `${t(`main.anErr_${code}`)}${e.body.alias ? ` (${e.body.alias})` : ''}` : t('admin.saveError'); };

// Los archivos de las llaves del análisis TAL COMO ESTÁN GUARDADOS (el principal y los de «De varios archivos»), cada uno con las columnas que se pueden elegir como la del sitio (o del centro de costos).
function filesInfo() {
    const design = st.analysis.design;
    const keys = [design.baseRegistry, ...(design.baseFiles || []).map((f) => f.registry)].filter(Boolean);
    return keys.map((key) => {
        if (key === '@lista') return { key, name: st.analysis.name, columns: ((design.list && design.list.columns) || []).map((c) => ({ key: c.key, label: c.label })) };
        const reg = (st.sources || []).find((r) => r.key === key);
        return { key, name: P.kit.regName(reg) || key, columns: ((reg && reg.columns) || []).filter((c) => c.kind !== 'load') };
    });
}
// Una sugerencia para quien la abre por primera vez: la columna que se llama «sitio» (o «centro de costos») o parecido.
function suggest(kind, columns) {
    for (const re of kind.suggest) { const hit = columns.find((c) => re.test(fold(c.label))); if (hit) return hit.key; }
    return '';
}
const eligible = () => !!(st.canCreate && st.analysis && st.analysis.area === 'centralizado' && st.analysis.design && st.analysis.design.baseRegistry && st.analysis.design.legacy !== true);

// Lo que se guardó en el servidor se copia a la pantalla (el análisis y la copia de trabajo) y la pantalla se abre de nuevo: el motor de tablas no cambia el encabezado de una tabla ya iniciada
// (la columna nueva o la quitada), así que se recarga la página (lo que estaba sin aplicar en las columnas se recuerda, ver persistWork). El aviso de «listo» se muestra al volver a abrir.
const TOAST_KEY = 'anSsToast';
function applyOut(out, opts, message) {
    st.analysis = out.analysis;
    const d = out.analysis.design;
    ['siteSystem', 'costCenterSystem', 'systemFilters'].forEach((f) => { if (d[f]) st.design[f] = d[f]; else delete st.design[f]; });
    try { if (opts && typeof opts.onDone === 'function') opts.onDone(); } catch { /* el diálogo de abajo ya no está: la pantalla se recarga de todos modos */ }
    try { sessionStorage.setItem(TOAST_KEY, JSON.stringify({ id: String(st.id), text: message || '' })); } catch { /* sin aviso */ }
    st.leaving = true;
    location.reload();
}
try { // el aviso del cambio que acaba de recargar la pantalla
    const raw = sessionStorage.getItem(TOAST_KEY);
    if (raw) {
        sessionStorage.removeItem(TOAST_KEY);
        const saved = JSON.parse(raw);
        if (saved && saved.text && saved.id === new URLSearchParams(location.search).get('id')) setTimeout(() => Dashboard.showToast(saved.text, 'success'), 900);
    }
} catch { /* sin aviso */ }

function make(kind) {
    const k = (name) => `main.an${SHARED.has(name) ? 'Ss' : kind.pfx}${name}`; // la clave de un texto de esta ventana
    const h = (name) => `analisis_${kind.help}${name}`;                           // la clave de su ayuda (Modo ayuda)

    function open(opts = {}) {
        if (!eligible()) return;
        const design = st.analysis.design;
        const files = filesInfo();
        if (!files.length) return;
        const saved = (design[kind.design] && design[kind.design].cols) || {};
        const picks = {}; // archivo → la columna que trae el sitio o el centro ('' = este archivo no lo trae)
        files.forEach((f) => { picks[f.key] = design[kind.design] ? (saved[f.key] || '') : suggest(kind, f.columns); });
        const decide = {}; // código sin reconocer (en mayúsculas) → '' (sin decidir) | NO_TARGET | el código del sitio (o centro) al que se liga
        let report = null; let seq = 0; let remember = true; let busy = false;
        const linked = !!design[kind.design];
        const fileRow = (f) => `<label class="an-ss-file" data-help-key="${h('File')}"><span><b>${esc(f.name)}</b><small>${esc(t(k('FileCol')))}</small></span>
            <select data-ss-file="${esc(f.key)}" aria-label="${esc(`${f.name}: ${t(k('FileCol'))}`)}"><option value=""${picks[f.key] ? '' : ' selected'}>${esc(files.length > 1 ? t(k('NoCol')) : t(k('Pick')))}</option>${f.columns.map((c) => `<option value="${esc(c.key)}"${picks[f.key] === c.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>`;
        modal(`<h3>${esc(t(k('Title')))}</h3>
            <p class="admin-hint">${esc(t(k('Intro')))}</p>
            <div class="an-ss-files">${files.map(fileRow).join('')}</div>
            <div class="an-ss-result" id="an-ss-result" role="status" aria-live="polite" data-help-key="${h('Result')}"></div>
            <div id="an-ss-unknown"></div>
            <label class="an-ss-remember" data-help-key="${h('Remember')}" hidden><input type="checkbox" id="an-ss-remember" checked><span>${esc(t(k('Remember')))}</span></label>
            <p class="admin-hint" id="an-ss-remember-note" hidden></p>
            <p class="an-ss-links"><a href="${kind.page}" target="_blank" rel="noopener" id="an-ss-rel" data-help-key="${h('Relations')}" hidden>${esc(t(k('SeeRelations')))}</a></p>
            <p class="admin-error" id="an-ss-error" role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="${h('Go')}" disabled>${esc(t(k(linked ? 'GoSave' : 'Go')))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
            overlay.querySelector('.exp-panel').classList.add('an-ss-panel');
            const $ = (sel) => overlay.querySelector(sel);
            const go = $('[data-an-go]'); const err = $('#an-ss-error');
            const picked = () => Object.fromEntries(Object.entries(picks).filter(([, v]) => v));
            const canRemember = () => !!(report && report.canRemember);
            const showErr = (text) => { err.textContent = text || ''; err.hidden = !text; };
            // el resultado de la revisión en una frase y la lista de códigos que todavía no se reconocen
            function drawResult() {
                const box = $('#an-ss-result'); const list = $('#an-ss-unknown');
                go.disabled = busy || !report;
                if (!report) { box.textContent = Object.keys(picked()).length ? t(k('Checking')) : t(k('PickFirst')); list.innerHTML = ''; $('.an-ss-remember').hidden = true; $('#an-ss-remember-note').hidden = true; return; }
                const s = report.summary; const known = s.direct.codes + s.relation.codes;
                let text = s.codes
                    ? t(s.none.codes ? k('ResultSome') : k('ResultAll'), { n: num(s.codes), known: num(known), rel: num(s.relation.codes), dir: num(s.direct.codes), none: num(s.none.codes) })
                    : t(k('NoCodes'));
                if (s.blank) text += ` ${t(s.blank === 1 ? k('BlankOne') : k('Blank'), { n: num(s.blank) })}`;
                if (report.truncated) text += ` ${t(k('Truncated'), { n: num(5000) })}`;
                box.textContent = text;
                box.classList.toggle('is-warn', s.none.codes > 0 || report.truncated);
                // los que no se reconocen: cada uno con «¿De cuál sitio?» (o centro) o «Dejar sin sitio»
                const targets = report[kind.list] || [];
                const off = !remember || !canRemember();
                list.innerHTML = report.unknown.length ? `<p class="reg-field-label" data-help-key="${h('Unknown')}">${esc(t(k('UnknownTitle')))}</p><p class="admin-hint">${esc(t(k('UnknownNote')))}</p>
                    <div class="an-ss-unk">${report.unknown.map((u, i) => { const v = decide[codeKey(u.code)] || ''; return `<div class="an-ss-unk-row${v ? '' : ' is-open'}"><span class="an-ss-code"><code>${esc(u.code)}</code><small>${esc(u.rows === 1 ? t(k('RowsOne')) : t(k('RowsN'), { n: num(u.rows) }))}${u.files && u.files.length > 1 ? ` · ${esc(u.files.join(', '))}` : ''}</small></span>
                        <select data-ss-target="${i}" data-help-key="${h('Which')}" aria-label="${esc(`${u.code}: ${t(k('Which'))}`)}"${off ? ' disabled' : ''}><option value=""${v ? '' : ' selected'}>${esc(t(k('Which')))}</option><option value="${NO_TARGET}"${v === NO_TARGET ? ' selected' : ''}>${esc(t(k('Leave')))}</option>${targets.map((x) => `<option value="${esc(x.code)}"${v === x.code ? ' selected' : ''}>${esc(kind.label(x))}</option>`).join('')}</select></div>`; }).join('')}</div>
                    ${report.unknownTotal > report.unknown.length ? `<p class="admin-hint">${esc(t(k('More'), { shown: num(report.unknown.length), total: num(report.unknownTotal) }))}</p>` : ''}` : '';
                const rem = $('.an-ss-remember'); rem.hidden = !report.unknown.length;
                $('#an-ss-remember').disabled = !canRemember(); $('#an-ss-remember').checked = remember && canRemember();
                const note = $('#an-ss-remember-note');
                note.textContent = report.unknown.length ? t(canRemember() ? k('RememberOff') : k('RememberNo')) : '';
                note.hidden = !report.unknown.length || (canRemember() && remember);
                $('#an-ss-rel').hidden = !report.canOpenRelations;
            }
            async function check() {
                const mine = ++seq;
                showErr('');
                if (!Object.keys(picked()).length) { report = null; drawResult(); return; }
                $('#an-ss-result').textContent = t(k('Checking')); go.disabled = true;
                try {
                    const out = await api('POST', `${API}/${st.id}/${kind.api}/check`, { cols: picked() });
                    if (mine !== seq) return;
                    report = out; drawResult();
                } catch (e) { if (mine !== seq) return; report = null; $('#an-ss-result').textContent = ''; showErr(errorText(kind, e)); go.disabled = true; }
            }
            let timer = null;
            overlay.addEventListener('change', (event) => {
                const fileSel = event.target.closest('[data-ss-file]');
                if (fileSel) { picks[fileSel.dataset.ssFile] = fileSel.value; clearTimeout(timer); timer = setTimeout(check, 150); return; }
                const targetSel = event.target.closest('[data-ss-target]');
                if (targetSel && report) { const u = report.unknown[Number(targetSel.dataset.ssTarget)]; if (u) { decide[codeKey(u.code)] = targetSel.value; targetSel.closest('.an-ss-unk-row').classList.toggle('is-open', !targetSel.value); } return; }
                if (event.target.id === 'an-ss-remember') { remember = event.target.checked; drawResult(); }
            });
            go.addEventListener('click', async () => {
                if (go.disabled || !report) return;
                busy = true; go.disabled = true; showErr('');
                const items = remember && canRemember() ? report.unknown.map((u) => ({ alias: u.code, [kind.itemField]: decide[codeKey(u.code)] })).filter((i) => i[kind.itemField] && i[kind.itemField] !== NO_TARGET) : [];
                try {
                    const out = await api('PUT', `${API}/${st.id}/${kind.api}`, { cols: picked(), remember: items });
                    close();
                    const s = out.summary;
                    // el centro de costos solo recorta cuando el análisis ya tiene el Sitio ligado: si no, se avisa qué falta
                    const sf = out.analysis.design.systemFilters;
                    const missing = kind.field === 'costCenter' && !(sf && sf.costCenter === kind.key);
                    applyOut(out, opts, t(k('Done'), { known: num(s.direct.codes + s.relation.codes), none: num(s.none.codes) }) + (out.remembered ? ` ${t(k('DoneRem'), { n: num(out.remembered) })}` : '') + (missing ? ` ${t(k('DoneNoSite'))}` : ''));
                } catch (e) { busy = false; go.disabled = false; showErr(errorText(kind, e)); }
            });
            drawResult();
            check();
        });
    }

    // Quitar la columna: se avisa qué pasa con el recorte y se confirma.
    function remove(opts = {}) {
        if (!eligible() || !st.analysis.design[kind.design]) return;
        const cuts = !!(st.analysis.design.systemFilters && st.analysis.design.systemFilters[kind.field] === kind.key);
        modal(`<h3>${esc(t(k('RemoveTitle')))}</h3>
            <p class="admin-hint">${esc(t(k('RemoveText')))}</p>
            ${cuts ? `<p class="an-sf-note">${esc(t(k('RemoveCuts')))}</p>` : ''}
            <p class="admin-error" id="an-ss-error" role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn" data-an-go data-help-key="${h('Off')}">${esc(t(k('RemoveGo')))}</button><button type="button" class="btn btn-secondary" data-an-close>${esc(t('main.regCancel'))}</button></div>`, (overlay, close) => {
            const go = overlay.querySelector('[data-an-go]'); const err = overlay.querySelector('#an-ss-error');
            go.addEventListener('click', async () => {
                go.disabled = true; err.hidden = true;
                try {
                    const out = await api('DELETE', `${API}/${st.id}/${kind.api}`);
                    close();
                    applyOut(out, opts, t(k('Removed')));
                } catch (e) { go.disabled = false; err.textContent = errorText(kind, e); err.hidden = false; }
            });
        });
    }
    return { open, remove, eligible, filesInfo, linked: () => !!(st.analysis && st.analysis.design && st.analysis.design[kind.design]) };
}

window.AnLigarSitio = make(KINDS.site);
window.AnLigarCentro = make(KINDS.center);
P.openLigarSitio = window.AnLigarSitio.open;
P.openLigarCentro = window.AnLigarCentro.open;
})();
