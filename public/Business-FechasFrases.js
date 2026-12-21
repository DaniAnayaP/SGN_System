// ---------------------------------------------------------------------------
// «Fechas y frases» (Configuración › Administración del Negocio) — Daniel, 2026-12-21. El administrador del negocio (o quien tenga la hoja en el Árbol Maestro) decide, para TODO su negocio:
//   · si el sistema se viste de cada fecha celebre (interruptor general) y cuáles fechas usa (una lista con un interruptor cada una),
//   · si el estilo Institucional conserva los colores de su marca o la fecha los cambia (el logo y el nombre del negocio se quedan siempre),
//   · si hay «Frase del día» en Inicio,
//   · si cada persona puede decidir por sí misma (apagar los estilos y la frase solo para ella).
// Todo se guarda con «Guardar» y cada cambio queda en el Registro de cambios de abajo. El calendario (qué fechas existen, su color y su dibujo) es de SGN. El servidor rechaza esto aunque el botón salga bloqueado.
// Shell de Dashboard.js; el estilo de las piezas está en Celebration.css.
// ---------------------------------------------------------------------------
(function () { // envuelto: Dashboard.js ya declara t, esc, lang… como globales y chocarían
'use strict';
const root = document.getElementById('cel-adm');
let data = null;      // lo que contestó el servidor: { today, settings, dates }
let draft = null;     // lo que la persona va cambiando (aún no guardado)
let changes = [];
let busy = false;
let message = null;   // { text, error }

const t = (k, p) => Dashboard.t(k, p);
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (localStorage.getItem('lang') === 'es' ? 'es' : 'en');
const pad = (n) => String(n).padStart(2, '0');
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const qs = () => `d=${localDate()}&lang=${lang()}`;
const dayFmt = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Intl.DateTimeFormat(lang() === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short' }).format(new Date(y, m - 1, d)).replace(/\./g, ''); };
const rangeText = (a, b) => (a === b ? dayFmt(a) : (lang() === 'es' ? `${dayFmt(a)} al ${dayFmt(b)}` : `${dayFmt(a)} – ${dayFmt(b)}`));

async function api(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.code || 'ERROR'); err.status = res.status; throw err; }
    return out;
}

const isDirty = () => !!data && JSON.stringify(draft) !== JSON.stringify(data.settings);
function sw(key, on, label, help, extra = '') {
    return `<button type="button" class="cel-sw${on ? ' on' : ''}" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}" data-cel="${esc(key)}" data-help-key="${help}"${extra}><i></i></button>`;
}
function valueText(field, raw) {
    if (field === 'stylesOn' || field === 'phraseOn' || field === 'userChoice') return raw === 'on' ? t('business.celValOn') : t('business.celValOff');
    if (field === 'brandMode') return raw === 'conservar' ? t('business.celValConservar') : t('business.celValCambiar');
    if (field === 'offKeys') {
        if (!raw) return t('business.celValNone');
        const by = new Map((data ? data.dates : []).map((x) => [x.key, x.name]));
        return raw.split(',').map((k) => by.get(k) || k).join(', ');
    }
    return raw;
}
const whenText = (raw) => {
    const d = new Date(String(raw || '').includes('T') ? raw : `${String(raw || '').replace(' ', 'T')}Z`);
    return Number.isNaN(d.getTime()) ? String(raw || '') : d.toLocaleString(lang() === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
};

function render() {
    if (!data) { root.innerHTML = ''; return; }
    const on = draft.stylesOn;
    const total = data.dates.length;
    const used = data.dates.filter((x) => !draft.offKeys.includes(x.key)).length;
    const dates = data.dates.map((x) => {
        const off = draft.offKeys.includes(x.key);
        return `<li class="cel-adm-date${off || !on ? ' off' : ''}"><i class="cel-dot" style="background:${esc(x.bg)}"></i><i class="cel-dot" style="background:${esc(x.accent)}"></i>
            <span class="cel-date-n"><b>${esc(x.name)}</b><small>${esc(rangeText(x.start, x.end))}</small></span>${x.today ? `<em class="cel-today">${esc(t('business.celDateToday'))}</em>` : ''}
            ${sw(`date:${x.key}`, !off, `${x.name}`, 'celAdmDate', on ? '' : ' disabled')}</li>`;
    }).join('');
    const hist = changes.length
        ? `<div class="cel-adm-hist-wrap" data-help-key="celAdmHistory"><table class="cel-adm-hist"><thead><tr><th>${esc(t('business.celHistWhen'))}</th><th>${esc(t('business.celHistWho'))}</th><th>${esc(t('business.celHistWhat'))}</th><th>${esc(t('business.celHistBefore'))}</th><th>${esc(t('business.celHistAfter'))}</th></tr></thead><tbody>${changes.map((c) => {
            const field = String(c.field_key || '').replace('business.celField_', '');
            return `<tr><td>${esc(whenText(c.changed_at))}</td><td>${esc(c.changed_by)}</td><td>${esc(t(c.field_key))}</td><td>${esc(valueText(field, c.old_value))}</td><td>${esc(valueText(field, c.new_value))}</td></tr>`;
        }).join('')}</tbody></table></div>`
        : `<p data-help-key="celAdmHistory">${esc(t('business.celHistoryEmpty'))}</p>`;
    root.innerHTML = `
        <section class="cel-adm-card">
            <div class="cel-adm-row"><div><h3>${esc(t('business.celStylesT'))}</h3><p>${esc(t('business.celStylesS'))}</p></div>${sw('styles', on, t('business.celStylesSwitch'), 'celAdmStyles')}</div>
            <p><b>${esc(t('business.celDatesT'))}</b> · ${esc(t('business.celDatesCount', { n: used, total }))}</p>
            <ul class="cel-adm-dates">${dates}</ul>
        </section>
        <section class="cel-adm-card" data-help-key="celAdmBrand">
            <p><b>${esc(t('business.celBrandT'))}</b></p>
            <label class="cel-adm-radio"><input type="radio" name="cel-brand" value="conservar"${draft.brandMode === 'conservar' ? ' checked' : ''}><span>${esc(t('business.celBrandKeep'))}</span></label>
            <label class="cel-adm-radio"><input type="radio" name="cel-brand" value="cambiar"${draft.brandMode === 'cambiar' ? ' checked' : ''}><span>${esc(t('business.celBrandChange'))}</span></label>
        </section>
        <section class="cel-adm-card">
            <div class="cel-adm-row"><div><h3>${esc(t('business.celPhraseT'))}</h3><p>${esc(t('business.celPhraseS'))}</p></div>${sw('phrase', draft.phraseOn, t('business.celPhraseT'), 'celAdmPhrase')}</div>
        </section>
        <section class="cel-adm-card">
            <div class="cel-adm-row"><div><h3>${esc(t('business.celChoiceT'))}</h3><p>${esc(t('business.celChoiceS'))}</p></div>${sw('choice', draft.userChoice, t('business.celChoiceT'), 'celAdmChoice')}</div>
        </section>
        <div class="cel-adm-save">
            <button type="button" class="btn" id="cel-adm-save" data-help-key="celAdmSave"${busy || !isDirty() ? ' disabled' : ''}>${esc(t('business.celSave'))}</button>
            <small>${esc(t('business.celSaveNote'))}</small>
            <span class="cel-adm-msg${message && message.error ? ' err' : ''}" role="status">${message ? esc(message.text) : ''}</span>
        </div>
        <section class="cel-adm-card"><h3>${esc(t('business.celHistoryT'))}</h3>${hist}</section>`;
}

function onClick(e) {
    const swEl = e.target.closest('.cel-sw');
    if (swEl && !swEl.disabled) {
        const key = swEl.dataset.cel;
        if (key === 'styles') draft.stylesOn = !draft.stylesOn;
        else if (key === 'phrase') draft.phraseOn = !draft.phraseOn;
        else if (key === 'choice') draft.userChoice = !draft.userChoice;
        else if (key.startsWith('date:')) {
            const k = key.slice(5);
            draft.offKeys = draft.offKeys.includes(k) ? draft.offKeys.filter((x) => x !== k) : [...draft.offKeys, k];
        }
        message = null;
        render();
        return;
    }
    if (e.target.closest('#cel-adm-save')) save();
}
function onChange(e) {
    if (e.target.name === 'cel-brand') { draft.brandMode = e.target.value; message = null; render(); }
}

async function loadChanges() {
    try { changes = (await api('GET', '/api/celebration/admin/changes')).changes || []; } catch { changes = []; }
}
async function save() {
    if (busy || !isDirty()) return;
    busy = true; message = null; render();
    try {
        const out = await api('PUT', '/api/celebration/admin', { ...draft, d: localDate(), lang: lang() });
        data = { today: out.today, settings: out.settings, dates: out.dates };
        draft = JSON.parse(JSON.stringify(data.settings));
        message = { text: t('business.celSaved'), error: false };
        await loadChanges();
        // los estilos de esta misma pantalla (la barra, la piecita…) se ponen al día con lo recién guardado
        if (window.WebCelebration) window.WebCelebration.refresh();
    } catch {
        message = { text: t('admin.saveError'), error: true };
    } finally {
        busy = false; render();
    }
}
async function load() {
    try {
        data = await api('GET', `/api/celebration/admin?${qs()}`);
        draft = JSON.parse(JSON.stringify(data.settings));
        await loadChanges();
    } catch {
        data = null;
        root.innerHTML = `<p class="cel-adm-msg err">${esc(t('admin.loadError'))}</p>`;
        return;
    }
    render();
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'ab-dates-phrases' });
        if (!role) return;
        // quien no es administrador del negocio necesita la hoja en su árbol; sin ella no se abre (el servidor la rechaza igual)
        if (!Dashboard.isClientAdmin && !Dashboard.hasScreenGrant('main', 'btn-configuracion', 'btn-admin-negocio/ab-dates-phrases')) {
            window.location.replace('Inicio-en.html');
            return;
        }
        root.addEventListener('click', onClick);
        root.addEventListener('change', onChange);
        document.addEventListener('dashboard:language-changed', () => { if (data) load(); });
        await load();
    } catch (err) {
        console.error('Fechas y frases failed to initialize:', err);
    }
})();
})();
