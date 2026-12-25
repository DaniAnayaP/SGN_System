// ---------------------------------------------------------------------------
// UMBRAL › «Cobro» (Daniel, 2026-12-15; «una sola pantalla de Cobro para todos juntos», 2026-12-21). UNA página con dos modos:
//   · GENERAL (Admin-Cobro.html, sin ?servicio=; su hoja es «saas-charge-all», UMBRAL › Para todos › Administración): una fila de servicios («Todos» y los 11) con sus solicitudes pendientes; «Todos» enseña el resumen de los 11 y todas las
//     solicitudes en UNA tabla; al elegir un servicio las pestañas se ocupan de ese servicio (precio y prueba, cerrar). La cuenta de depósito es una sola para los 11.
//   · UN SERVICIO (Admin-Cobro.html?servicio=finance|invoices|connect|gps|invest|loans|spaces|notes|calendar|tips|training; su hoja es «saas-charge-<servicio>»): lo de siempre de ese servicio, con las mismas cinco pestañas y su propia tabla (charge-<servicio>).
// Cinco pestañas: Resumen (¿listo para cobrar?) · Solicitudes (la tabla; «Decidir» junta el comprobante y la decisión en una sola ventana) · Precio y prueba (con el celular en vivo) · Cuenta de depósito · Cerrar servicio.
// Qué captura el equipo: lo que la persona ve en la hoja de cobro de su app (plan, precio al mes, días de prueba y «cómo se paga»), la CUENTA DE DEPÓSITO (banco, titular, CLABE y prefijo del concepto; la misma para los 11 servicios), cerrar un servicio
// a TODAS las personas (emergencia) y atender las solicitudes de «Contratar» (confirmar con una fecha «hasta» o rechazar con su motivo, viendo el comprobante que subió la persona; se conserva 60 días). Solo conteos y, para decidir, el nombre y el celular
// TAPADO de la persona: nunca datos de lo que captura en sus servicios. SGN no cobra, no guarda tarjetas y no mueve dinero.
// Datos: GET /api/admin/umbral-charge (vista general), GET …/:servicio, PUT …/:servicio/settings, PUT …/:servicio/account (o PUT …/account desde la general), GET …/:servicio/requests/:id/proof y POST …/requests/:id/confirm|reject
// (server.js → endUmbralChargeAdmin.js); historial en /api/admin/saas-table-changes/charge-<servicio> y, para todo junto, charge-all.
// Permisos: cada botón pide su hoja (la del servicio O la general, con los mismos tres botones: a0 plan/precio/cuenta, a1 cerrar, a2 decidir y ver comprobantes). Sin su hoja el botón se ve BLOQUEADO, no oculto, y el servidor lo rechaza igual.
// REVISIÓN AUTOMÁTICA DEL COMPROBANTE (Daniel, 2026-12-21): el servidor lee la imagen y avisa (NUNCA confirma ni rechaza solo). Aquí se ve en tres lugares, solo para quien puede decidir (a2): la tarjeta «Revisión automática» de la ventana «Decidir» con
// marcas numeradas SOBRE la imagen, la columna «Revisión» de la tabla y, en «Cuenta de depósito», la tarjeta «Qué revisar» (5 interruptores, los guarda quien puede cambiar la cuenta, a0). POST …/requests/:id/review vuelve a leer la imagen.
// Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const SERVICES = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces', 'notes', 'calendar', 'tips', 'frases', 'training', 'checador', 'mercadito', 'library', 'storage', 'analysis'];
const ICONS = {
    finance: 'bx-dollar-circle', invoices: 'bx-receipt', connect: 'bx-message-rounded-dots', gps: 'bx-map-pin', invest: 'bx-trending-up', loans: 'bx-transfer',
    spaces: 'bx-flag', notes: 'bx-note', calendar: 'bx-calendar', tips: 'bx-bulb', frases: 'bxs-quote-alt-left', training: 'bx-chalkboard', checador: 'bx-time-five', mercadito: 'bx-store', library: 'bx-library', storage: 'bx-hdd', analysis: 'bx-bar-chart-alt-2',
};
const WITH_OLD_SWITCH = ['finance', 'invoices', 'invest', 'loans', 'spaces', 'notes']; // Conecta y GPS nunca tuvieron un interruptor global anterior
const API = '/api/admin/umbral-charge';
const requested = new URLSearchParams(window.location.search).get('servicio');
const fixed = SERVICES.includes(requested) ? requested : null; // modo «un servicio»
const badService = !!requested && !fixed; // ?servicio=algo-que-no-existe: solo se avisa
const TABLE_KEY = fixed ? `charge-${fixed}` : 'charge-all';
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const SCREEN_LABEL_KEY = fixed ? `menu.saasCharge${cap(fixed)}` : 'menu.saasChargeAll';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = fixed ? ['person', 'phone', 'requestedAt', 'concept', 'status'] : ['person', 'phone', 'service', 'requestedAt', 'concept', 'status'];
const TABS = ['sum', 'req', 'price', 'acct', 'close'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const svcName = (svc) => t(`menu.umbSvc${cap(svc)}`);
const state = {
    loaded: false, general: false, canAll: {}, svc: {}, pending: [], recent: [], retentionDays: 60,
    account: { bank: '', holder: '', clabe: '', prefix: 'UMBRAL', defined: false, updatedAt: '', checks: { account: true, concept: true, amount: true, date: true, repeat: true } },
    scope: fixed || 'all', tab: 'sum', filter: 'all',
};

// La tabla de esta página lleva el id de su modo ANTES de que el tablero arme sus iconos y columnas (el id decide qué hojas del árbol la gobiernan), y el título y el saludo salen del nombre de la pantalla.
const wrapper = $('ch-table-wrapper');
if (wrapper) wrapper.setAttribute('data-table-id', TABLE_KEY);
if (fixed) $('ch-th-service')?.remove(); // un solo servicio: la columna «Servicio» sobra y la tabla conserva sus columnas de siempre
document.querySelector('title')?.setAttribute('data-i18n', SCREEN_LABEL_KEY);
document.querySelector('.welcome-text')?.setAttribute('data-i18n', SCREEN_LABEL_KEY);

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
function makeModal(html, panelClass) {
    const opener = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel ch-panel${panelClass ? ` ${panelClass}` : ''}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus(); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, $: (sel) => overlay.querySelector(sel) };
}
// Una ventana con un cuerpo y dos botones; devuelve una promesa con { ok } (ok=false si cancela).
function dialog({ title, text, yesLabel }) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ch-dlg-no">${esc(t('admin.chargeCancel'))}</button><button type="button" class="btn" id="ch-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ch-dlg-yes').addEventListener('click', () => finish({ ok: true }));
        modal.$('#ch-dlg-no').addEventListener('click', () => finish({ ok: false }));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish({ ok: false }); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish({ ok: false }); } });
        modal.$('#ch-dlg-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.chargeErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.chargeErr_FORBIDDEN');
    const key = `admin.chargeErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.chargeErr_default') : text;
}
const showError = (message) => { const el = $('ch-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
// Fechas y horas: el servidor las guarda en UTC (ISO) y aquí se muestran en la hora local de quien mira.
const fmtDateTime = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const money = (cents) => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'MXN' }).format(cents / 100);
const clabeShow = (digits) => String(digits || '').replace(/^(\d{4})(\d{4})(\d{4})(\d{4})(\d{2})$/, '$1 $2 $3 $4 $5');
const priceToInput = (cents) => (cents == null ? '' : (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)));
// El precio que se está escribiendo, en centavos (null = vacío o no válido: la persona vería «Sin definir»)
const priceFromInput = (text) => { const m = /^\s*(\d{1,7})(?:[.,](\d{1,2}))?\s*$/.exec(String(text || '')); return m ? Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2)) : null; };
const todayPlus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); const pad = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// Una CLABE válida: 18 dígitos y su dígito verificador (pesos 3, 7, 1)
const clabeValid = (digits) => {
    if (!/^\d{18}$/.test(digits)) return false;
    const w = [3, 7, 1];
    const sum = digits.slice(0, 17).split('').reduce((acc, d, i) => acc + ((Number(d) * w[i % 3]) % 10), 0);
    return (10 - (sum % 10)) % 10 === Number(digits[17]);
};
// El concepto de ejemplo con el prefijo que se está escribiendo (el real lleva el número de cada solicitud)
const conceptExample = (prefix, svc) => `${(String(prefix || '').trim() || 'UMBRAL').toUpperCase()} ${t(`admin.chargeConceptWord_${svc || 'finance'}`)} 0001`;

// ---- lo que hay en pantalla ---------------------------------------------------------------------------------------------------------------------------
const head = () => (state.scope === 'all' ? null : state.svc[state.scope] || null); // el servicio elegido (null = «Todos»)
const inScope = (row) => state.scope === 'all' || row.service === state.scope;
const rowKind = (row) => (row.status === 'confirmed' ? 'confirmed' : row.status === 'rejected' ? 'rejected' : 'pending');
const rowsInScope = () => [...state.pending, ...state.recent].filter(inScope);
const scopedHeads = () => (state.scope === 'all' ? SERVICES.map((svc) => state.svc[svc]).filter(Boolean) : [head()].filter(Boolean));
const totals = () => scopedHeads().reduce((acc, h) => ({
    trialsActive: acc.trialsActive + h.counts.trialsActive, contracted: acc.contracted + h.counts.contracted, pending: acc.pending + h.counts.pending, expired: acc.expired + h.counts.expired,
}), { trialsActive: 0, contracted: 0, pending: 0, expired: 0 });
// ¿Está listo para cobrar? Falta precio o cuenta (lo que la persona vería como «Sin definir» o «Todavía no está lista»); el «cómo se paga» es opcional
function readiness(h) {
    const s = h.settings;
    const steps = [
        { key: 'plan', ok: !!s.planName, value: s.planName || t('admin.chargeValUndef'), go: 'price' },
        { key: 'price', ok: s.priceCents != null, value: s.priceCents != null ? `${money(s.priceCents)} ${t('admin.chargePvPerMonth')}` : t('admin.chargeValUndef'), go: 'price' },
        { key: 'trial', ok: true, value: t('admin.chargeValDays', { n: s.trialDays }), go: 'price' },
        { key: 'how', ok: !!s.howToPay, opt: true, value: s.howToPay ? s.howToPay : t('admin.chargeValTbd'), go: 'price' },
        { key: 'account', ok: !!state.account.defined, value: t(state.account.defined ? 'admin.chargeValAccDone' : 'admin.chargeValAccMissing'), go: 'acct' },
        { key: 'open', ok: !s.closedAll, value: t(s.closedAll ? 'admin.chargeValClosed' : 'admin.chargeValOpen'), go: 'close' },
        { key: 'app', ok: !!h.ready, value: t(h.ready ? 'admin.chargeValAppYes' : 'admin.chargeValAppNo') },
    ];
    const missing = steps.filter((st) => !st.ok && (st.key === 'plan' || st.key === 'price' || st.key === 'account')).map((st) => t(`admin.chargeStep_${st.key}`));
    const status = !h.ready ? 'notready' : s.closedAll ? 'closed' : missing.length ? 'missing' : 'ready';
    return { steps, missing, status };
}
// El estado de un servicio como una etiqueta de color: lista para cobrar, lo que falta, cerrada o todavía no está en la app
function chipParts(r) {
    if (r.status === 'ready') return { cls: 'ok', text: t('admin.chargeReadyYes') };
    if (r.status === 'missing') return { cls: 'wn', text: t('admin.chargeReadyMissing', { what: r.missing.join(', ') }) };
    if (r.status === 'closed') return { cls: 'no', text: t('admin.chargeStateClosed') };
    return { cls: 'mu', text: t('admin.chargeReadyNotApp') };
}
const statusChip = (r) => { const p = chipParts(r); return `<span class="lg-fin-state ${p.cls}">${esc(p.text)}</span>`; };

// ---- encabezado, fila de servicios y pestañas -----------------------------------------------------------------------------------------------------
function renderHead() {
    const h = head();
    $('ch-title').textContent = h ? t('admin.chargeOneTitle', { service: svcName(state.scope) }) : t('admin.chargeAllTitle');
    $('ch-sub').textContent = h ? t('admin.chargeSubtitle') : t('admin.chargeAllSub');
    const chip = $('ch-head-state');
    chip.hidden = !(h && state.loaded);
    if (h) {
        chip.textContent = t(h.settings.closedAll ? 'admin.chargeStateClosed' : 'admin.chargeStateOpen');
        chip.className = `lg-fin-state ${h.settings.closedAll ? 'no' : 'ok'}`;
    }
    $('ch-see-all').hidden = !(fixed && state.general); // «Ver todos los servicios»: solo si su cuenta tiene la hoja general
    $('ch-notready').hidden = !(h && state.loaded && !h.ready);
}
function renderServices() {
    const nav = $('ch-svcs');
    const mk = (key, iconClass, label, pending, locked, on) => {
        const n = pending > 0 ? `<span class="ch-svc-n">${esc(fmtNumber(pending))}</span>` : '';
        const cls = `ch-svc${on ? ' on' : ''}`;
        const inner = `<i class="bx ${locked ? 'bx-lock-alt' : iconClass}" aria-hidden="true"></i><span>${esc(label)}</span>${n}`;
        if (locked) return `<span class="${cls}" aria-disabled="true" tabindex="0" title="${esc(t('admin.chargeSvcLocked'))}" aria-label="${esc(`${label} · ${t('admin.chargeSvcLocked')}`)}">${inner}</span>`;
        if (!fixed) return `<button type="button" class="${cls}" data-svc="${esc(key)}" aria-pressed="${on ? 'true' : 'false'}">${inner}</button>`;
        const href = key === 'all' ? 'Admin-Cobro.html' : `Admin-Cobro.html?servicio=${key}`;
        return `<a class="${cls}" href="${href}"${on ? ' aria-current="page"' : ''}>${inner}</a>`;
    };
    const pendingOf = (svc) => (state.svc[svc] ? state.svc[svc].counts.pending : 0);
    const allPending = SERVICES.reduce((acc, svc) => acc + pendingOf(svc), 0);
    const allLocked = fixed ? !state.general : false;
    nav.innerHTML = `<span class="ch-svcs-label">${esc(t('admin.chargeSvcLabel'))}</span>${mk('all', 'bx-grid-alt', t('admin.chargeSvcAll'), allLocked ? 0 : allPending, allLocked, state.scope === 'all')}${
        SERVICES.map((svc) => mk(svc, ICONS[svc], svcName(svc), pendingOf(svc), !state.svc[svc], state.scope === svc)).join('')}`;
    nav.setAttribute('aria-label', t('admin.chargeSvcLabel'));
}
function renderTabs() {
    $('ch-tabs').querySelectorAll('[data-ch-tab]').forEach((btn) => {
        const on = btn.dataset.chTab === state.tab;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
        btn.tabIndex = on ? 0 : -1;
        $(`ch-pane-${btn.dataset.chTab}`).hidden = !on;
    });
    $('ch-tab-n-req').textContent = state.loaded ? fmtNumber(totals().pending) : '0';
    $('ch-tab-n-acct').hidden = !(state.loaded && !state.account.defined);
    $('ch-tab-n-acct').title = t('admin.chargeAccountMissing');
}
function setTab(tab) {
    if (!TABS.includes(tab)) return;
    state.tab = tab;
    renderTabs();
    renderPreviews();
}
function selectScope(scope) {
    if (scope !== 'all' && !state.svc[scope]) return;
    state.scope = scope;
    fillForm();
    renderAll();
}

// ---- Resumen ---------------------------------------------------------------------------------------------------------------------------------------------
function renderSummary() {
    const h = head();
    const tot = totals();
    $('ch-counts-title').textContent = t(h ? 'admin.chargeCountsTitle' : 'admin.chargeCountsAllTitle');
    $('ch-count-trials').textContent = state.loaded ? fmtNumber(tot.trialsActive) : '—';
    $('ch-count-contracted').textContent = state.loaded ? fmtNumber(tot.contracted) : '—';
    $('ch-count-pending').textContent = state.loaded ? fmtNumber(tot.pending) : '—';
    $('ch-count-expired').textContent = state.loaded ? fmtNumber(tot.expired) : '—';
    $('ch-count-pending-box').classList.toggle('ch-count-hot', tot.pending > 0);
    // «Listo para cobrar» de un servicio
    $('ch-ready-box').hidden = !h;
    if (h) {
        const r = readiness(h);
        const p = chipParts(r);
        const chip = $('ch-ready-state');
        chip.className = `lg-fin-state ${p.cls}`;
        chip.textContent = p.text;
        $('ch-steps').innerHTML = r.steps.map((st) => {
            const go = !st.ok && st.go ? `<button type="button" class="ch-step-go" data-go="${st.go}" data-help-key="charge_go">${esc(t(`admin.chargeGo_${st.go}`))}<i class="bx bx-right-arrow-alt" aria-hidden="true"></i></button>` : '';
            const opt = !st.ok && st.opt ? ` · ${esc(t('admin.chargeOptional'))}` : '';
            return `<li class="ch-step ${st.ok ? 'ok' : 'td'}"><span class="ch-step-i"><i class="bx ${st.ok ? 'bx-check' : 'bx-time-five'}" aria-hidden="true"></i></span><span class="ch-step-t"><b>${esc(t(`admin.chargeStep_${st.key}`))}</b><small>${esc(st.value)}${opt}</small></span>${go}</li>`;
        }).join('');
    }
    // los 11 de un vistazo (solo con «Todos»)
    $('ch-list-box').hidden = !!h;
    if (!h) {
        $('ch-svc-list').innerHTML = SERVICES.filter((svc) => state.svc[svc]).map((svc) => {
            const sh = state.svc[svc];
            const price = sh.settings.priceCents != null ? `${esc(money(sh.settings.priceCents))} ${esc(t('admin.chargePvPerMonth'))}` : `<span class="und">${esc(t('admin.chargeValUndef'))}</span>`;
            return `<li class="ch-svc-row"><span class="ch-svc-name"><i class="bx ${ICONS[svc]}" aria-hidden="true"></i>${esc(svcName(svc))}</span>
                <span class="ch-svc-meta"><b>${esc(sh.settings.planName || '—')}</b><span>${price}</span></span>
                <span class="ch-svc-meta"><span>${esc(t('admin.chargeCountTrials'))}: <b>${esc(fmtNumber(sh.counts.trialsActive))}</b> · ${esc(t('admin.chargeCountContracted'))}: <b>${esc(fmtNumber(sh.counts.contracted))}</b></span><span>${esc(t('admin.chargeCountPending'))}: <b>${esc(fmtNumber(sh.counts.pending))}</b></span></span>
                <span class="ch-svc-state">${statusChip(readiness(sh))}</span>
                <button type="button" class="btn btn-secondary" data-open-svc="${svc}" data-help-key="charge_open_svc">${esc(t('admin.chargeOpenSvc'))}</button></li>`;
        }).join('');
    }
    // lo que espera tu respuesta
    const pend = state.pending.filter(inScope);
    $('ch-attn-n').textContent = state.loaded && pend.length ? t('admin.chargeAttnN', { n: pend.length }) : '';
    $('ch-attn-n').hidden = !(state.loaded && pend.length);
    $('ch-attn-none').hidden = !(state.loaded && !pend.length);
    const shown = pend.slice(0, 5);
    $('ch-attn').innerHTML = shown.map((r) => {
        const hh = state.svc[r.service];
        const canDecide = !!(hh && hh.can.decide);
        const initials = String(r.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
        const chip = `<span class="ch-chip ${r.proof ? 'wn' : ''}">${esc(t(r.proof ? 'admin.chargeStPendingProof' : 'admin.chargeStPending'))}</span>`;
        const where = state.scope === 'all' ? `${esc(svcName(r.service))} · ` : '';
        return `<li class="ch-attn-row"><span class="ch-ava" aria-hidden="true">${esc(initials)}</span><span class="ch-attn-t"><b>${esc(r.name)} <small>${esc(r.phoneMasked)}</small></b><small>${where}${esc(fmtDateTime(r.requestedAt))} · ${esc(r.concept)}</small></span>${chip}
            <button type="button" class="btn" data-decide="${r.id}"${canDecide ? '' : ` disabled title="${esc(t('admin.chargeNoLeaf'))}"`} data-help-key="charge_decide">${esc(t('admin.chargeDecideBtn'))}</button></li>`;
    }).join('') + (pend.length > shown.length ? `<li class="ch-attn-more"><button type="button" class="ch-step-go" data-go="req">${esc(t('admin.chargeAttnMore', { n: pend.length }))}<i class="bx bx-right-arrow-alt" aria-hidden="true"></i></button></li>` : '');
}

// ---- Revisión automática del comprobante (solo con la hoja de decidir: el servidor no manda nada más) ----------------------------------------------------
const RV_ORDER = ['account', 'concept', 'amount', 'date', 'repeat'];
const RV_ICON = { ok: 'bx-check', wn: 'bx-error', bad: 'bx-x', un: 'bx-question-mark' };
const rvShown = (rv) => RV_ORDER.filter((k) => rv && rv.c && rv.c[k]); // solo las revisiones encendidas en «Qué revisar»
const rvDone = (rv) => !!(rv && rv.c && rv.st && rv.st !== 'new');
// El resumen de arriba: todo coincide, la imagen no se lee, ya se usó, o «revísalo a mano»
function rvSummary(rv) {
    const keys = rvShown(rv);
    if (rv.st === 'na') return { tone: 'un', key: 'na' };
    if (!keys.length) return { tone: 'un', key: 'none' };
    if (rv.c.repeat && rv.c.repeat.s === 'bad') return { tone: 'bad', key: 'repeat' };
    if (keys.every((k) => rv.c[k].s === 'un')) return { tone: 'un', key: 'unread' };
    if (keys.every((k) => rv.c[k].s === 'ok')) return { tone: 'ok', key: 'ok' };
    return { tone: rv.overall === 'bad' ? 'bad' : rv.overall === 'wn' ? 'wn' : 'un', key: 'hand' };
}
// La etiqueta de la tabla: «5 de 5 coinciden», «2 con aviso · ver», «Comprobante repetido», «No se pudo leer»
function rvChip(rv) {
    if (!rvDone(rv)) return { tone: 'un', text: t('admin.chargeRvChipNew') };
    const sum = rvSummary(rv);
    const keys = rvShown(rv);
    if (sum.key === 'repeat') return { tone: 'bad', text: t('admin.chargeRvChipRepeat') };
    if (sum.key === 'na' || sum.key === 'unread') return { tone: 'un', text: t('admin.chargeRvChipUnread') };
    if (sum.key === 'none') return { tone: 'un', text: t('admin.chargeRvChipNone') };
    if (sum.key === 'ok') return { tone: 'ok', text: t('admin.chargeRvChipAll', { n: keys.length }) };
    return { tone: sum.tone, text: t('admin.chargeRvChipWarn', { n: keys.filter((k) => rv.c[k].s !== 'ok').length }) };
}
const mxYmd = (iso) => new Date(Date.parse(iso) - 6 * 3600 * 1000).toISOString().slice(0, 10); // el día en que se subió, en la Ciudad de México
const daysBetween = (fromYmd, toYmd) => Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86400000);
// Una frase corta por revisión, con los datos que haga falta (el servidor solo manda códigos, el monto y la fecha leídos; el idioma de la frase es el de la pantalla)
function rvDetail(row, rv, key, unread) {
    const c = rv.c[key];
    if (unread) return t('admin.chargeRv_unread'); // con la imagen ilegible, cada renglón dice lo mismo en vez de «no se encontró»
    const params = {};
    if (key === 'concept') params.concept = row.concept;
    if (key === 'amount') { params.read = rv.amountCents != null ? money(rv.amountCents) : ''; params.price = rv.priceCents != null ? money(rv.priceCents) : ''; }
    if (key === 'date' && rv.date) { params.date = fmtYmd(rv.date); params.days = row.proof ? Math.abs(daysBetween(rv.date, mxYmd(row.proof.uploadedAt))) : 0; }
    if (key === 'repeat' && c.ref) params.concept = c.ref.concept;
    const textKey = `admin.chargeRv_${key}_${c.code}`;
    return Dashboard.t(textKey) === textKey ? '' : t(textKey, params);
}
const rvTitle = (rv, key) => t(key === 'repeat' && rv.c.repeat.s === 'ok' ? 'admin.chargeRvT_repeatNew' : `admin.chargeRvT_${key}`);
// El motivo ya escrito al rechazar: el primero en rojo, o «No se lee el comprobante» si nada se pudo leer (el equipo lo puede cambiar)
function rvReason(rv) {
    if (!rvDone(rv)) return '';
    const bad = RV_ORDER.find((k) => rv.c[k] && rv.c[k].s === 'bad');
    if (bad) return t(`admin.chargeRvReason_${bad}`);
    const sum = rvSummary(rv);
    return sum.key === 'unread' || sum.key === 'na' ? t('admin.chargeRvReason_unreadable') : '';
}
// La tarjeta de la ventana «Decidir»: cinco renglones numerados (los mismos números van sobre la imagen) y un resumen
function rvHtml(row, rv, checking) {
    const head = `<div class="ch-rv-h"><i class="bx bx-scan" aria-hidden="true"></i><b>${esc(t('admin.chargeRvTitle'))}</b>${checking ? `<span class="ch-rv-wait" role="status"><i class="bx bx-loader-alt bx-spin" aria-hidden="true"></i>${esc(t('admin.chargeRvChecking'))}</span>` : ''}</div>`;
    if (!rvDone(rv)) return `${head}${checking ? '' : `<p class="ch-rv-fail">${esc(t('admin.chargeRvFail'))}</p><button type="button" class="ch-step-go" id="ch-rv-again" data-help-key="charge_rv_again"><i class="bx bx-refresh" aria-hidden="true"></i>${esc(t('admin.chargeRvAgain'))}</button>`}`;
    const unreadAll = rvSummary(rv).key === 'unread';
    const rows = rvShown(rv).map((k, i) => {
        const c = rv.c[k];
        return `<li class="ch-rv-row ${c.s}"><span class="ch-rv-ic"><i class="bx ${RV_ICON[c.s]}" aria-hidden="true"></i><span class="ch-sr">${esc(t(`admin.chargeRvTone_${c.s}`))}</span></span>
            <span class="ch-rv-t"><b><em class="ch-rv-n" aria-hidden="true">${i + 1}</em>${esc(rvTitle(rv, k))}</b><small>${esc(rvDetail(row, rv, k, unreadAll))}</small></span></li>`;
    }).join('');
    const sum = rvSummary(rv);
    const again = rv.stale || sum.key === 'na' || sum.key === 'unread';
    return `${head}
        ${rv.stale ? `<p class="ch-rv-stale" role="status"><i class="bx bx-time-five" aria-hidden="true"></i>${esc(t('admin.chargeRvStale'))}</p>` : ''}
        <ol class="ch-rv-list">${rows}</ol>
        <div class="ch-rv-sum ${sum.tone}" role="status"><i class="bx ${RV_ICON[sum.tone]}" aria-hidden="true"></i><span><b>${esc(t(`admin.chargeRvSum_${sum.key}`))}</b><small>${esc(t(`admin.chargeRvSumD_${sum.key}`))}</small></span></div>
        ${again ? `<button type="button" class="ch-step-go" id="ch-rv-again" data-help-key="charge_rv_again"><i class="bx bx-refresh" aria-hidden="true"></i>${esc(t('admin.chargeRvAgain'))}</button>` : ''}`;
}
// Las marcas con su número sobre la imagen, con las posiciones 0-1 que guardó el servidor (sin posición, esa marca no se dibuja; el número de la lista siempre está)
function rvMarks(layer, rv) {
    layer.textContent = '';
    if (!rvDone(rv)) return;
    rvShown(rv).forEach((k, i) => {
        const m = rv.c[k].m;
        if (!Array.isArray(m) || m.length !== 4 || !m.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) || m[2] <= m[0] || m[3] <= m[1]) return;
        const mark = document.createElement('span');
        mark.className = `ch-mk ${rv.c[k].s}`;
        mark.style.left = `${(m[0] * 100).toFixed(2)}%`;
        mark.style.top = `${(m[1] * 100).toFixed(2)}%`;
        mark.style.width = `${((m[2] - m[0]) * 100).toFixed(2)}%`;
        mark.style.height = `${((m[3] - m[1]) * 100).toFixed(2)}%`;
        mark.title = rvTitle(rv, k);
        const n = document.createElement('em');
        n.textContent = String(i + 1);
        n.setAttribute('aria-hidden', 'true');
        mark.appendChild(n);
        layer.appendChild(mark);
    });
}

// ---- Solicitudes (la tabla) ---------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los conteos valen para todos), la pantalla y el momento en que la persona pidió contratar.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t(SCREEN_LABEL_KEY), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
function iconButton(icon, labelKey, helpKey, enabled, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = enabled ? t(labelKey) : `${t(labelKey)} · ${t('admin.chargeNoLeaf')}`;
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.disabled = !enabled;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    if (enabled) btn.addEventListener('click', onClick);
    return btn;
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const h = state.svc[row.service];
    const can = !!(h && h.can.decide);
    if (!row.status) { // solo las solicitudes pendientes se confirman o rechazan; las ya decididas se quedan para ver su comprobante
        td.appendChild(iconButton('bx-check', 'admin.chargeActConfirm', 'charge_confirm', can, () => openDecision(row, 'confirm')));
        td.appendChild(iconButton('bx-x', 'admin.chargeActReject', 'charge_reject', can, () => openDecision(row, 'reject')));
    }
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cambios del cobro y decisiones), no el de una fila
    history.addEventListener('click', openHistory);
    td.appendChild(history);
    return td;
}
// El estado de una solicitud: pendiente (con o sin comprobante), confirmada hasta una fecha o rechazada (con su motivo)
function statusText(r) {
    if (r.status === 'confirmed') return t('admin.chargeStConfirmed', { date: fmtYmd(r.until) });
    if (r.status === 'rejected') return r.note ? t('admin.chargeStRejectedWhy', { why: r.note }) : t('admin.chargeStRejected');
    return t(r.proof ? 'admin.chargeStPendingProof' : 'admin.chargeStPending');
}
function statusCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'status';
    const chip = document.createElement('span');
    chip.className = `ch-chip ${r.status === 'confirmed' ? 'ok' : r.status === 'rejected' ? 'no' : r.proof ? 'wn' : ''}`;
    chip.textContent = statusText(r);
    td.appendChild(chip);
    return td;
}
function serviceCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'service';
    td.innerHTML = `<span class="ch-svc-cell"><i class="bx ${ICONS[r.service] || 'bx-wallet'}" aria-hidden="true"></i>${esc(svcName(r.service))}</span>`;
    return td;
}
// La celda del comprobante: un botón «Ver» si la persona ya subió su imagen (se pide solo al abrir la ventana y solo con la hoja de decidir)
function proofCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'proof';
    if (!r.proof) { td.textContent = '—'; return td; }
    const h = state.svc[r.service];
    const can = !!(h && h.can.decide);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary ch-proof-btn';
    btn.setAttribute('data-help-key', 'charge_proof');
    btn.textContent = t('admin.chargeProofView');
    btn.disabled = !can;
    btn.title = can ? '' : t('admin.chargeNoLeaf');
    if (can) btn.addEventListener('click', () => openDecision(r, 'confirm'));
    td.appendChild(btn);
    return td;
}
// La celda «Revisión»: una etiqueta de color que abre la ventana de Decidir (solo hay `review` para quien puede decidir; sin comprobante o sin permiso, un guion)
function reviewCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'review';
    if (!r.proof || !r.review) { td.textContent = '—'; return td; }
    const chip = rvChip(r.review);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ch-rvchip ${chip.tone}${r.review.stale ? ' stale' : ''}`;
    btn.setAttribute('data-help-key', 'charge_rv_chip');
    btn.textContent = chip.text;
    btn.title = r.review.stale ? t('admin.chargeRvStale') : t('admin.chargeRvChipOpen');
    btn.addEventListener('click', () => openDecision(r, 'confirm'));
    td.appendChild(btn);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const cells = [...systemCells(r.requestedAt), cell('person', r.name), cell('phone', r.phoneMasked)];
    if (!fixed) cells.push(serviceCell(r));
    cells.push(cell('requestedAt', fmtDateTime(r.requestedAt)), cell('concept', r.concept), proofCell(r), statusCell(r), reviewCell(r), actionsCell(r));
    tr.append(...cells);
    if (!r.status) tr.classList.add('ch-row-today');
    return tr;
}
const getTbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
function ensureEmptyState(tbody) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderFilters() {
    const rows = rowsInScope();
    const count = (k) => rows.filter((r) => rowKind(r) === k).length;
    const defs = [['all', rows.length], ['pending', count('pending')], ['confirmed', count('confirmed')], ['rejected', count('rejected')]];
    $('ch-filters').innerHTML = defs.map(([key, n]) => `<button type="button" class="ss-tab${state.filter === key ? ' on' : ''}" data-filter="${key}" aria-pressed="${state.filter === key ? 'true' : 'false'}">${esc(t(`admin.chargeFlt_${key}`))} <em>${esc(fmtNumber(n))}</em></button>`).join('');
    $('ch-filters').setAttribute('aria-label', t('main.colChargeStatus'));
}
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const rows = rowsInScope().filter((r) => state.filter === 'all' || rowKind(r) === state.filter);
    if (!rows.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    rows.forEach((row) => fragment.appendChild(buildRow(row)));
    tbody.appendChild(fragment);
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        if (!text) { tr.hidden = false; return; }
        const haystack = SEARCH_COLUMNS.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}
function openHistory() { Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)); }

// ---- «Decidir»: el comprobante y la decisión en una sola ventana -----------------------------------------------------------------------------------
function openDecision(row, preset) {
    const h = state.svc[row.service];
    if (!h || !h.can.decide) return;
    const decided = !!row.status;
    const noPrice = h.settings.priceCents == null;
    const kv = (label, value, mono) => `<div class="ch-kv"><small>${esc(label)}</small><b${mono ? ' class="mono"' : ''}>${esc(value)}</b></div>`;
    const decision = decided
        ? `<div class="ch-dec-done" role="status"><b>${esc(statusText(row))}</b>${row.decidedAt ? `<br><small>${esc(t('admin.chargeDecDecided', { date: fmtDateTime(row.decidedAt) }))}</small>` : ''}</div>`
        : `${noPrice ? `<div class="ch-warnb" role="status"><i class="bx bx-error" aria-hidden="true"></i><span>${esc(t('admin.chargeDecNoPrice'))}${h.can.settings ? ` <button type="button" id="ch-dec-setprice">${esc(t('admin.chargeDecSetPrice'))}</button>` : ''}</span></div>` : ''}
            <div class="ch-opts" role="radiogroup" aria-label="${esc(t('admin.chargeDecideBtn'))}">
                <label class="ch-opt"><input type="radio" name="ch-dec-opt" value="confirm"${preset === 'reject' ? '' : ' checked'}><span><b>${esc(t('admin.chargeActConfirm'))}</b><small>${esc(t('admin.chargeDecOptConfirmText'))}</small></span></label>
                <label class="ch-opt"><input type="radio" name="ch-dec-opt" value="reject"${preset === 'reject' ? ' checked' : ''}><span><b>${esc(t('admin.chargeActReject'))}</b><small>${esc(t('admin.chargeDecOptRejectText'))}</small></span></label>
            </div>
            <div class="admin-field" id="ch-dec-until-box"><label for="ch-until">${esc(t('admin.chargeUntil'))}</label><input type="date" id="ch-until" min="${esc(todayPlus(0))}" value="${esc(todayPlus(Math.max(1, h.settings.trialDays || 30)))}"><span class="admin-hint">${esc(t('admin.chargeDecUntilHint', { days: h.settings.trialDays || 30 }))}</span></div>
            <div class="admin-field" id="ch-dec-reason-box" hidden><label for="ch-reason">${esc(t('admin.chargeReason'))}</label><input type="text" id="ch-reason" maxlength="120" autocomplete="off" placeholder="${esc(t('admin.chargeReasonHint'))}"></div>`;
    const modal = makeModal(`<h3>${esc(t('admin.chargeDecTitle', { name: row.name, service: svcName(row.service) }))}</h3>
        <div class="ch-dec">
            <div class="ch-dec-l"><small>${esc(t('admin.chargeDecReceipt'))}</small><div class="ch-dec-img" id="ch-dec-img" role="status">${esc(row.proof ? t('admin.chargeDecLoading') : t('admin.chargeDecNoProof'))}</div><small>${esc(t('admin.chargeProofKeep', { days: state.retentionDays }))}</small></div>
            <div class="ch-dec-r">
                ${kv(t('admin.chargeDecPerson'), `${row.name} · ${row.phoneMasked}`)}
                ${kv(t('admin.chargeDecService'), svcName(row.service))}
                ${kv(t('admin.chargeDecAsked'), fmtDateTime(row.requestedAt))}
                ${kv(t('admin.chargeDecConcept'), row.concept, true)}
                ${kv(t('admin.chargeDecPrice'), h.settings.priceCents != null ? `${money(h.settings.priceCents)} ${t('admin.chargePvPerMonth')}` : t('admin.chargeValUndef'))}
                ${row.proof ? '<div class="ch-rv" id="ch-rv" data-help-key="charge_rv_card" aria-live="polite"></div>' : ''}
                ${decision}
            </div>
        </div>
        <p class="admin-error" id="ch-dlg-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ch-dlg-no">${esc(t(decided ? 'admin.chargeClose' : 'admin.chargeCancel'))}</button>${decided ? '' : '<button type="button" class="btn" id="ch-dlg-yes"></button>'}</div>`, 'ch-dec-panel');
    const showDlgError = (message) => { const el = modal.$('#ch-dlg-error'); el.textContent = message || ''; el.hidden = !message; };
    modal.$('#ch-dlg-no').addEventListener('click', () => modal.close());
    // el comprobante: la imagen viaja solo cuando se pide y no se guarda en la página
    if (row.proof) {
        call('GET', `${API}/${row.service}/requests/${row.id}/proof`).then((out) => {
            const box = modal.$('#ch-dec-img');
            if (!box || !box.isConnected) return;
            box.textContent = '';
            const wrap = document.createElement('div');
            wrap.className = 'ch-img-wrap';
            const img = document.createElement('img');
            img.alt = t('admin.chargeProofAlt');
            img.src = out.image;
            const layer = document.createElement('div');
            layer.className = 'ch-mks';
            layer.setAttribute('data-help-key', 'charge_rv_marks');
            wrap.append(img, layer);
            box.appendChild(wrap);
            marksLayer = layer;
            rvMarks(layer, rv);
        }).catch((err) => { const box = modal.$('#ch-dec-img'); if (box && box.isConnected) box.textContent = explain(err); });
    }
    // La revisión automática: lo guardado se enseña de inmediato; si no hay (solicitudes anteriores a esta función) se pide sola y mientras tanto solo dice «Revisando…» (nunca bloquea Confirmar ni Rechazar)
    let rv = row.review && rvDone(row.review) ? row.review : null;
    let checking = false;
    let marksLayer = null;
    const paintReview = () => {
        const box = modal.$('#ch-rv');
        if (!box || !box.isConnected) return;
        box.innerHTML = rvHtml(row, rv, checking);
        if (marksLayer) rvMarks(marksLayer, rv);
        box.querySelector('#ch-rv-again')?.addEventListener('click', runReview);
        prefillReason();
    };
    async function runReview() {
        checking = true;
        paintReview();
        try {
            const out = await call('POST', `${API}/${row.service}/requests/${row.id}/review`);
            rv = out.review && rvDone(out.review) ? out.review : null;
            row.review = rv || row.review; // la tabla de atrás se pinta con lo nuevo
        } catch { rv = rv && rvDone(rv) ? rv : null; }
        checking = false;
        if (!modal.overlay.isConnected) return;
        paintReview();
        renderTable();
        applyFilters();
    }
    // Con «Rechazar» elegido, el motivo sale ya escrito con lo primero en rojo (se puede cambiar); no se pisa lo que la persona del equipo ya escribió
    function prefillReason() {
        const input = modal.$('#ch-reason');
        const radio = modal.overlay.querySelector('input[name="ch-dec-opt"]:checked');
        if (!input || !radio || radio.value !== 'reject' || input.dataset.touched === '1' || input.value) return;
        input.value = rvReason(rv).slice(0, 120);
    }
    if (row.proof) { paintReview(); if (!rv) runReview(); }
    if (decided) { modal.$('#ch-dlg-no').focus(); return; }
    const yes = modal.$('#ch-dlg-yes');
    const mode = () => modal.overlay.querySelector('input[name="ch-dec-opt"]:checked').value;
    const syncMode = () => {
        const confirming = mode() === 'confirm';
        modal.$('#ch-dec-until-box').hidden = !confirming;
        modal.$('#ch-dec-reason-box').hidden = confirming;
        yes.textContent = t(confirming ? 'admin.chargeDecDoConfirm' : 'admin.chargeDecDoReject');
        prefillReason();
    };
    modal.$('#ch-reason').addEventListener('input', (event) => { event.target.dataset.touched = '1'; });
    modal.overlay.querySelectorAll('input[name="ch-dec-opt"]').forEach((input) => input.addEventListener('change', syncMode));
    syncMode();
    modal.$('#ch-dec-setprice')?.addEventListener('click', () => { modal.close(); selectScope(row.service); setTab('price'); $('ch-price').focus(); });
    yes.addEventListener('click', async () => {
        const confirming = mode() === 'confirm';
        let body;
        if (confirming) {
            const until = modal.$('#ch-until').value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) { showDlgError(t('admin.chargeErr_DATE')); return; }
            body = { until };
        } else body = { reason: modal.$('#ch-reason').value.trim() };
        yes.disabled = true;
        try {
            const out = await call('POST', `${API}/${row.service}/requests/${row.id}/${confirming ? 'confirm' : 'reject'}`, body);
            modal.close();
            await afterWrite(out);
            showError('');
            renderAll();
            Dashboard.showToast(t(confirming ? 'admin.chargeConfirmed' : 'admin.chargeRejected'), 'success');
        } catch (err) {
            yes.disabled = false;
            showDlgError(explain(err));
            if (err.status === 404) { modal.close(); showError(explain(err)); if (await load()) renderAll(); } // la solicitud ya no estaba pendiente: se vuelve a leer la lista
        }
    });
    modal.overlay.querySelector('input[name="ch-dec-opt"]:checked').focus();
}

// ---- «Precio y prueba» (con el celular en vivo) -----------------------------------------------------------------------------------------------------
// Los campos se llenan SOLO al cargar, guardar, descartar o cambiar de servicio (no al cambiar de idioma): así no se pisa lo que alguien está escribiendo.
function fillForm() {
    const h = head();
    const s = h ? h.settings : { planName: '', priceCents: null, trialDays: '', howToPay: '' };
    $('ch-plan').value = s.planName || '';
    $('ch-price').value = priceToInput(s.priceCents);
    $('ch-trial').value = String(s.trialDays || '');
    $('ch-how').value = s.howToPay || '';
}
const formValues = () => ({ plan: $('ch-plan').value, price: $('ch-price').value, trialDays: $('ch-trial').value, howToPay: $('ch-how').value });
function formDirty() {
    const h = head();
    if (!h) return false;
    const s = h.settings;
    const v = formValues();
    return v.plan.trim() !== (s.planName || '') || v.price.trim() !== priceToInput(s.priceCents) || String(v.trialDays).trim() !== String(s.trialDays || '') || v.howToPay.trim() !== (s.howToPay || '');
}
function renderForm() {
    const h = head();
    const can = !!(h && h.can.settings);
    ['ch-plan', 'ch-price', 'ch-trial', 'ch-how'].forEach((id) => { $(id).disabled = !can; });
    const dirty = can && formDirty();
    const save = $('ch-save');
    save.disabled = !dirty;
    save.title = can ? '' : t('admin.chargeNoLeaf');
    $('ch-discard').disabled = !dirty;
    $('ch-form-locked').hidden = can || !state.loaded || !h;
    const untouched = state.loaded && h && !h.settings.updatedAt;
    $('ch-updated').textContent = !state.loaded || !h ? '' : (untouched ? t('admin.chargeNeverSet') : t('admin.chargeUpdated', { date: fmtDateTime(h.settings.updatedAt) }));
    $('ch-how-count').textContent = `${$('ch-how').value.length} / 300`;
    $('ch-pick-price').hidden = !!h;
    $('ch-price-box').hidden = !h;
}
async function saveForm() {
    const h = head();
    if (!h) return;
    try {
        const out = await call('PUT', `${API}/${state.scope}/settings`, formValues());
        await afterWrite(out);
        fillForm();
        showError('');
        renderAll();
        Dashboard.showToast(t('admin.chargeSaved'), 'success');
    } catch (err) { showError(explain(err)); }
}
function discardForm() { fillForm(); renderAll(); }

// ---- la cuenta de depósito (la misma para los 11 servicios) ----------------------------------------------------------------------------------------
// Se llena SOLO al cargar, guardar o descartar (no al cambiar de idioma), como el resto del formulario.
function fillAccount() {
    const a = state.account;
    $('ch-bank').value = a.bank || '';
    $('ch-holder').value = a.holder || '';
    $('ch-clabe').value = clabeShow(a.clabe);
    $('ch-prefix').value = a.prefix || 'UMBRAL';
}
const accountValues = () => ({ bank: $('ch-bank').value, holder: $('ch-holder').value, clabe: $('ch-clabe').value, prefix: $('ch-prefix').value });
function accountDirty() {
    const a = state.account;
    const v = accountValues();
    return v.bank.trim() !== (a.bank || '') || v.holder.trim() !== (a.holder || '') || v.clabe.replace(/\D+/g, '') !== (a.clabe || '') || v.prefix.trim() !== (a.prefix || 'UMBRAL');
}
// ¿Puede esta cuenta cambiar la cuenta de depósito? Con la pantalla general, su hoja general; con un servicio, su hoja (la propia o la general)
const canAccount = () => (fixed ? !!(state.svc[fixed] && state.svc[fixed].can.settings) : !!(state.canAll && state.canAll.settings));
function renderAccount() {
    const can = canAccount();
    ['ch-bank', 'ch-holder', 'ch-clabe', 'ch-prefix'].forEach((id) => { $(id).disabled = !can; });
    const dirty = can && accountDirty();
    const save = $('ch-account-save');
    save.disabled = !dirty;
    save.title = can ? '' : t('admin.chargeNoLeaf');
    $('ch-account-discard').disabled = !dirty;
    $('ch-account-locked').hidden = can || !state.loaded;
    const badge = $('ch-account-state');
    badge.textContent = !state.loaded ? '' : t(state.account.defined ? 'admin.chargeAccountDone' : 'admin.chargeAccountMissing');
    badge.classList.toggle('on', !!state.account.defined);
    $('ch-concept-example').textContent = t('admin.chargeConceptExample', { concept: conceptExample($('ch-prefix').value, state.scope === 'all' ? null : state.scope) });
    $('ch-account-updated').textContent = !state.loaded ? '' : (state.account.updatedAt ? t('admin.chargeUpdated', { date: fmtDateTime(state.account.updatedAt) }) : t('admin.chargeNeverSet'));
    const digits = $('ch-clabe').value.replace(/\D+/g, '');
    const hint = $('ch-clabe-hint');
    if (!digits) { hint.textContent = t('admin.chargeClabeHint'); hint.className = 'admin-hint'; }
    else if (clabeValid(digits)) { hint.textContent = t('admin.chargeClabeOk'); hint.className = 'admin-hint ch-clabe-ok'; }
    else { hint.textContent = t('admin.chargeClabeBad', { n: digits.length }); hint.className = 'admin-hint ch-clabe-bad'; }
}
async function saveAccount() {
    try {
        const out = await call('PUT', fixed ? `${API}/${fixed}/account` : `${API}/account`, accountValues());
        await afterWrite(out);
        fillAccount();
        showError('');
        renderAll();
        Dashboard.showToast(t('admin.chargeSaved'), 'success');
    } catch (err) { showError(explain(err)); }
}
function discardAccount() { fillAccount(); renderAll(); }

// ---- «Qué revisar»: 5 interruptores globales (los 11 servicios), los guarda quien puede guardar la cuenta; cada cambio queda en el historial ------------------
function renderChecks() {
    const list = $('ch-checks-list');
    if (!list) return;
    const can = canAccount();
    const checks = state.account.checks || {};
    list.innerHTML = RV_ORDER.map((k) => {
        const on = checks[k] !== false;
        return `<li class="ch-sw-row"><button type="button" class="ch-sw${on ? ' on' : ''}" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-labelledby="ch-chk-t-${k}" data-check="${k}" data-help-key="charge_check_switch"${can ? '' : ` disabled title="${esc(t('admin.chargeNoLeaf'))}"`}><span class="ch-sw-knob" aria-hidden="true"></span></button>
            <span class="ch-sw-t"><b id="ch-chk-t-${k}">${esc(t(`admin.chargeChk_${k}`))}</b><small>${esc(t(`admin.chargeChkD_${k}`))}</small></span></li>`;
    }).join('');
    $('ch-checks-locked').hidden = can || !state.loaded;
}
async function toggleCheck(key) {
    const now = (state.account.checks || {})[key] !== false;
    try {
        const out = await call('PUT', fixed ? `${API}/${fixed}/account` : `${API}/account`, { checks: { [key]: !now } });
        await afterWrite(out);
        showError('');
        renderAll();
        $('ch-checks-list')?.querySelector(`[data-check="${key}"]`)?.focus();
        Dashboard.showToast(t('admin.chargeChecksSaved'), 'success');
    } catch (err) { showError(explain(err)); renderChecks(); }
}

// ---- El celular: lo MISMO que ve la persona en «Contratar · paso 2 de 3» (mi-pay.js), con lo que se está escribiendo ---------------------------------
function phoneHtml(kind) {
    const svc = state.scope === 'all' ? null : state.scope;
    const live = kind === 'price' ? formValues() : null;
    const plan = svc ? ((live ? live.plan.trim() : head().settings.planName) || '') : '';
    const cents = svc ? (live ? priceFromInput(live.price) : head().settings.priceCents) : null;
    const how = svc ? ((live ? live.howToPay.trim() : head().settings.howToPay) || '') : '';
    const acc = accountValues();
    const clabeDigits = acc.clabe.replace(/\D+/g, '');
    const accDefined = !!(acc.bank.trim() && acc.holder.trim() && clabeDigits.length === 18);
    const hi = (k) => (kind === k ? ' hi' : '');
    const undef = `<b class="pv-undef">${esc(t('admin.chargePvPriceUndef'))}</b>`;
    const amountCard = svc
        ? `<div class="pv-card${hi('price')}"><div class="pv-amt"><span>${esc(t('admin.chargePvPlan', { name: plan }))}<br>${esc(t('admin.chargePvToPay'))}</span>${cents != null ? `<b>${esc(money(cents))} <small>${esc(t('admin.chargePvPerMonth'))}</small></b>` : undef}</div>${cents == null ? `<small>${esc(t('admin.chargePvPriceNote'))}</small>` : ''}</div>`
        : `<div class="pv-card"><small>${esc(t('admin.chargePvAllPlan'))}</small></div>`;
    const line = (label, value, mono) => `<div class="pv-row"><small>${esc(label)}</small><b${mono ? ' class="mono"' : ''}>${esc(value)}</b><span class="pv-cp">${esc(t('admin.chargePvCopy'))}</span></div>`;
    const howCard = svc ? `<div class="pv-card pv-how${hi('price')}"><small>${esc(t('admin.chargePvHowH'))}</small><p${how ? '' : ' class="und"'}>${esc(how || t('admin.chargeValTbd'))}</p></div>` : '';
    const accountCard = accDefined
        ? `<div class="pv-card${hi('acct')}">${line(t('admin.chargePvBank'), acc.bank.trim())}${line(t('admin.chargePvHolder'), acc.holder.trim())}${line(t('admin.chargePvClabe'), clabeShow(clabeDigits), true)}${line(t('admin.chargePvConcept'), conceptExample(acc.prefix, svc), true)}</div>
           <p class="pv-tip">${esc(t('admin.chargePvTipHow'))}</p>${howCard}`
        : `<div class="pv-msg${hi('acct')}" role="status"><b>${esc(t('admin.chargePvAccMissH'))}</b><span>${esc(t('admin.chargePvAccMiss'))}</span></div>${howCard}`;
    const foot = accDefined ? `<div class="pv-foot"><span class="pv-b1">${esc(t('admin.chargePvPaid'))}</span><span class="pv-b2">${esc(t('admin.chargePvLater'))}</span></div>` : '';
    return `<div class="pv-hd"><small>${esc(t('admin.chargePvSub'))}</small><b><i class="bx ${svc ? ICONS[svc] : 'bx-grid-alt'}" aria-hidden="true"></i>${esc(svc ? svcName(svc) : t('admin.chargePvAllName'))}</b></div>
        <ol class="pv-steps"><li class="done">${esc(t('admin.chargePvStReq'))}</li><li class="now" aria-current="step">${esc(t('admin.chargePvStPay'))}</li><li>${esc(t('admin.chargePvStConf'))}</li></ol>
        ${amountCard}${accountCard}<p class="pv-tip">${esc(t('admin.chargePvNoCard'))}</p>${foot}`;
}
function renderPreviews() {
    if (state.tab === 'price' && head()) $('ch-phone-price').innerHTML = phoneHtml('price');
    if (state.tab === 'acct') $('ch-phone-acct').innerHTML = phoneHtml('acct');
}

// ---- cerrar el servicio a todas las personas (emergencia) ---------------------------------------------------------------------------------------
function renderClose() {
    const h = head();
    $('ch-pick-close').hidden = !!h;
    $('ch-close').hidden = !h;
    if (!h) return;
    const closed = !!h.settings.closedAll;
    const badge = $('ch-close-state');
    badge.textContent = t(closed ? 'admin.chargeStateClosed' : 'admin.chargeStateOpen');
    badge.classList.toggle('on', !closed);
    const btn = $('ch-close-btn');
    btn.textContent = t(closed ? 'admin.chargeOpenBtn' : 'admin.chargeCloseBtn');
    btn.disabled = !h.can.close;
    btn.title = h.can.close ? '' : t('admin.chargeNoLeaf');
    $('ch-close-locked').hidden = !!h.can.close || !state.loaded;
    // el interruptor global ANTERIOR del SaaS: solo se muestra (se cambia en su pantalla de siempre)
    const old = WITH_OLD_SWITCH.includes(state.scope) ? h.oldSwitch : 'none';
    $('ch-old').textContent = state.loaded ? `${t('admin.chargeOldTitle')}: ${t(`admin.chargeOld_${old}`)}` : '';
}
async function toggleClose() {
    const h = head();
    if (!h) return;
    const closing = !h.settings.closedAll;
    const answer = await dialog({
        title: t(closing ? 'admin.chargeConfirmCloseTitle' : 'admin.chargeConfirmOpenTitle'), text: t(closing ? 'admin.chargeConfirmCloseText' : 'admin.chargeConfirmOpenText'), yesLabel: t(closing ? 'admin.chargeCloseBtn' : 'admin.chargeOpenBtn'),
    });
    if (!answer.ok) return;
    try {
        const out = await call('PUT', `${API}/${state.scope}/settings`, { closedAll: closing });
        await afterWrite(out);
        showError('');
        renderAll();
        Dashboard.showToast(t(head() && head().settings.closedAll ? 'admin.chargeClosedToast' : 'admin.chargeOpenedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
const pickHead = (out) => ({ service: out.service, ready: out.ready, can: out.can, settings: out.settings, oldSwitch: out.oldSwitch, counts: out.counts });
// La vista general: los servicios que la cuenta ve (y, con rows, sus solicitudes juntas y la cuenta de depósito)
function applyOverview(out, withRows) {
    state.general = !!out.general;
    state.canAll = out.canAll || {};
    state.svc = Object.fromEntries((out.services || []).map((h) => [h.service, h]));
    if (withRows) {
        state.pending = out.pending || [];
        state.recent = out.recent || [];
        state.account = out.account || state.account;
        state.retentionDays = out.retentionDays || state.retentionDays;
    }
    state.loaded = true;
}
// Un servicio (la respuesta de GET/PUT/POST de /:servicio): sus datos y sus solicitudes
function applyOne(out) {
    state.svc[out.service] = pickHead(out);
    state.pending = out.pending || [];
    state.recent = out.recent || [];
    state.account = out.account || state.account;
    state.retentionDays = out.retentionDays || state.retentionDays;
    state.loaded = true;
}
async function load() {
    try {
        if (fixed) {
            // la fila de servicios (sin renglones) y el servicio de esta página, a la vez
            const [one, ov] = await Promise.all([call('GET', `${API}/${fixed}`), call('GET', `${API}?rows=0`).catch(() => null)]);
            if (ov) applyOverview(ov, false);
            applyOne(one);
        } else applyOverview(await call('GET', API), true);
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
// Después de guardar, cerrar o decidir: con un servicio la respuesta ya trae todo; con la vista general se vuelve a leer todo junto (cambió un servicio y los totales)
async function afterWrite(out) {
    if (fixed) { applyOne(out); return; }
    if (out && Array.isArray(out.services)) { applyOverview(out, true); return; } // la cuenta (PUT …/account) ya devuelve la vista general
    if (!(await load())) throw Object.assign(new Error('reload'), { status: 0, body: {} });
}
function renderAll() {
    if (state.loaded && state.scope !== 'all' && !state.svc[state.scope]) state.scope = 'all';
    renderHead();
    renderServices();
    renderTabs();
    renderSummary();
    renderFilters();
    renderForm();
    renderAccount();
    renderChecks();
    renderClose();
    renderTable();
    applyFilters();
    renderPreviews();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('ch-save').addEventListener('click', saveForm);
    $('ch-discard').addEventListener('click', discardForm);
    $('ch-account-save').addEventListener('click', saveAccount);
    $('ch-account-discard').addEventListener('click', discardAccount);
    $('ch-close-btn').addEventListener('click', toggleClose);
    $('ch-checks-list').addEventListener('click', (event) => { const btn = event.target.closest('button[data-check]'); if (btn && !btn.disabled) toggleCheck(btn.dataset.check); });
    $('ch-history').addEventListener('click', openHistory);
    $('ch-refresh').addEventListener('click', async () => { if (await load()) { fillForm(); fillAccount(); renderAll(); } });
    ['ch-plan', 'ch-price', 'ch-trial', 'ch-how'].forEach((id) => $(id).addEventListener('input', () => { renderForm(); renderPreviews(); }));
    ['ch-bank', 'ch-holder', 'ch-clabe', 'ch-prefix'].forEach((id) => $(id).addEventListener('input', () => { renderAccount(); renderPreviews(); }));
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
    // pestañas (con las flechas del teclado)
    $('ch-tabs').addEventListener('click', (event) => { const btn = event.target.closest('[data-ch-tab]'); if (btn) setTab(btn.dataset.chTab); });
    $('ch-tabs').addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        const next = TABS[(TABS.indexOf(state.tab) + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
        setTab(next);
        $(`ch-tab-${next}`).focus();
        event.preventDefault();
    });
    // la fila de servicios (solo en la pantalla general; con un servicio son enlaces)
    $('ch-svcs').addEventListener('click', (event) => { const btn = event.target.closest('button[data-svc]'); if (btn) selectScope(btn.dataset.svc); });
    // lo que está dentro del resumen: pasos que llevan a otra pestaña, «Abrir» de la lista y «Decidir»
    $('ch-pane-sum').addEventListener('click', (event) => {
        const go = event.target.closest('[data-go]');
        if (go) { setTab(go.dataset.go); return; }
        const open = event.target.closest('[data-open-svc]');
        if (open) { selectScope(open.dataset.openSvc); return; }
        const dec = event.target.closest('[data-decide]');
        if (dec && !dec.disabled) { const row = state.pending.find((r) => String(r.id) === dec.dataset.decide); if (row) openDecision(row, 'confirm'); }
    });
    $('ch-filters').addEventListener('click', (event) => { const btn = event.target.closest('[data-filter]'); if (btn) { state.filter = btn.dataset.filter; renderFilters(); renderTable(); applyFilters(); } });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: badService ? undefined : (fixed ? `admin-charge-${fixed}` : 'admin-charge-all') });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        if (badService) { showError(t('admin.chargeErr_SERVICE')); renderAll(); return; }
        const ok = await load();
        if (ok) { fillForm(); fillAccount(); }
        renderAll();
    } catch (err) {
        console.error('Service billing screen failed to initialize:', err);
    }
})();
})();
