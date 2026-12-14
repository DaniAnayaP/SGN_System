// ---------------------------------------------------------------------------
// App móvil · Panel Admin · las 3 pantallas de SGN (SaaS) de «Mi cartera» que la Web ya tiene y a la App le faltaban: Ofertas de inversión (saas-invest-offers), Préstamos con aliados (saas-loans) y Soporte de Mi cartera
// (saas-wallet-support; con sus dos pestañas «PIN y verificación» y «Solicitudes»). Archivo PROPIO de la App (no entra en la lista de sync-web-assets.js: el APK no lo pisa). Cada pantalla hace lo mismo que la de la Web, con las MISMAS rutas (/api/admin/opportunities|loans|wallet-support),
// los MISMOS permisos (cada botón pide su hoja del árbol de Equipo SaaS: sin la hoja se ve BLOQUEADO, con candado, no oculto; el servidor la vuelve a revisar y responde 403), los MISMOS campos, topes y mensajes (las claves
// admin.opp* / admin.ln* / admin.wallet* son las de la Web; el idioma es el de la App). Pantallas más complejas que las de AppAdminServicios.js (formularios, pestañas y acciones por registro), por eso un módulo propio con el mismo estilo.
// Lo que NO hay aquí a propósito:
//   · Sin internet NO se hace nada que cambie datos: ni abrir/cerrar un interruptor ni cambiar niveles/topes (son GLOBALES de todos los negocios: una orden vieja en una cola podría pisar un cambio más nuevo de otra persona de SGN),
//     ni anotar un depósito, un pago o un atraso (una orden repetida duplicaría el pago), ni aprobar, publicar o invitar (dependen del estado de ESE momento del registro), ni generar un PIN temporal (se muestra una sola vez, en el
//     momento). La pantalla lo dice y no manda nada: no hay cola sin conexión en estas 3 pantallas (decisión pendiente de Daniel). Las rutas no cambian.
//   · Las tablas (13 columnas de Control Interno + sus datos) se ven como TARJETAS con los mismos números; las 13 columnas de Control Interno van dentro de la tarjeta, en un «Control Interno» que se abre con un toque.
//   · Contestar una solicitud de soporte (pestaña «Solicitudes») tampoco se hace sin internet: la respuesta le llega a la persona y no se debe repetir.
//   · El PIN temporal se muestra UNA vez en una ventana que no se cierra sola ni tocando afuera; al cerrarla se borra de la pantalla y de la memoria de la página (no se guarda en ningún lado del aparato).
// SGN nunca mueve dinero: «Registrar inversión», «Anotar depósito/pago» solo ANOTAN lo que el emisor o el aliado le dijeron a SGN.
// ---------------------------------------------------------------------------
(function () {
    const SERVICES = {
        'saas-wallet-support': { menuKey: 'menu.saasWalletSupport', icon: 'bx-support' },
        'saas-invest-offers': { menuKey: 'menu.saasInvestOffers', icon: 'bx-trending-up' },
        'saas-loans': { menuKey: 'menu.saasLoans', icon: 'bx-donate-heart' },
    };

    // Textos que solo existen en la App (no hay clave en la Web): así no se toca el i18n compartido.
    const EXTRA = {
        es: { offline: 'Sin conexión. Este cambio necesita internet: conéctate para hacerlo (no se guarda para después).', loading: 'Cargando…', noAccess: 'No tienes acceso a esta pantalla.', search: 'Buscar…', noRows: 'Aún no hay registros.' },
        en: { offline: 'No connection. This change needs internet: connect to make it (it is not saved for later).', loading: 'Loading…', noAccess: 'You do not have access to this screen.', search: 'Search…', noRows: 'No records yet.' },
    };

    const SYSTEM_COLUMN_KEYS = [
        'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
        'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
        'colSysAnio', 'colSysSemana', 'colSysHora',
    ];

    // ---- un constructor pequeño de elementos (sin innerHTML: nada de lo que viene del servidor se interpreta como HTML) --------------------------------------------
    const PROP_KEYS = ['value', 'checked', 'disabled', 'hidden', 'selected'];
    function h(tag, props, ...kids) {
        const el = document.createElement(tag);
        const late = {};
        Object.entries(props || {}).forEach(([key, value]) => {
            if (value === undefined || value === null || value === false) return;
            if (key === 'class') el.className = value;
            else if (key === 'text') el.textContent = value;
            else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
            else if (PROP_KEYS.includes(key)) late[key] = value;
            else el.setAttribute(key, value === true ? '' : String(value));
        });
        kids.flat(Infinity).forEach((kid) => { if (kid !== null && kid !== undefined && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid))); });
        Object.entries(late).forEach(([key, value]) => { el[key] = value; });
        return el;
    }
    const icon = (name) => h('i', { class: `bx ${name}`, 'aria-hidden': 'true' });
    const blank = (value) => (value === null || value === undefined || value === '' ? '—' : String(value));

    // ---- lo común de las 3 pantallas: llamadas, ventanas, tarjetas, pestañas y búsqueda ---------------------------------------------------------------------------------
    function makeKit(container, ctx) {
        const { t, apiUrl, showToast, isStale, historyLoader, openHistory } = ctx;
        const lang = (localStorage.getItem('lang') || 'es').startsWith('en') ? 'en' : 'es';
        const locale = lang === 'en' ? 'en-US' : 'es-MX';
        const x = (key) => EXTRA[lang][key];
        const tt = (key, params) => t(key, params || {});
        container.textContent = '';
        const root = h('div', { class: 'admin-svc amc' });
        const banner = h('div', { class: 'admin-svc-msg', role: 'alert', hidden: true });
        const body = h('div', { class: 'amc-body' });
        root.append(banner, body);
        container.appendChild(root);

        // La base guarda «2026-12-12 10:30:00» en UTC: se muestra en la hora del aparato.
        const asDate = (stamp) => { const s = String(stamp == null ? '' : stamp); return new Date(/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(s) ? `${s.replace(' ', 'T')}Z` : s); };
        const kit = {
            tt, x, h, icon, lang, locale, body, busy: false,
            stale: () => isStale(),
            money: (pesos) => `$${Number(pesos).toLocaleString(locale)}`,
            whenText: (stamp) => { if (!stamp) return ''; const d = asDate(stamp); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }); },
            dayText: (iso) => { if (!iso) return ''; const d = new Date(`${iso}T12:00:00`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale, { dateStyle: 'medium' }); },
            todayIso: () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
            toast: (key) => showToast(tt(key)),
            fileUrl: (path) => apiUrl(path), // la dirección completa de un archivo del servidor (capturas de una solicitud)

            async call(method, path, bodyData) {
                const res = await fetch(apiUrl(path), { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(bodyData || {}) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
                return out;
            },
            // El aviso de arriba (errores de la pantalla). Una pantalla sin acceso solo muestra este aviso.
            banner(message) { banner.textContent = message || ''; banner.hidden = !message; },
            // Sin internet no se manda nada: el aviso sale en el lugar donde se está (la ventana abierta o la pantalla).
            offline(errorEl) {
                if (navigator.onLine !== false) return false;
                if (errorEl) { errorEl.textContent = x('offline'); errorEl.hidden = false; } else kit.banner(x('offline'));
                return true;
            },
            async run(fn) { if (kit.busy) return undefined; kit.busy = true; try { return await fn(); } finally { kit.busy = false; } },

            // --- ventanas ---
            modal(content, opts) {
                const o = opts || {};
                const overlay = h('div', { class: 'modal-overlay' });
                overlay.appendChild(h('div', { class: 'modal-panel amc-panel', role: 'dialog', 'aria-modal': 'true' }, content));
                document.body.appendChild(overlay);
                const onKey = (event) => { if (event.key === 'Escape' && o.escape !== false) close(); };
                function close() { overlay.remove(); document.removeEventListener('keydown', onKey); if (o.onClose) o.onClose(); }
                document.addEventListener('keydown', onKey);
                if (o.backdrop) overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
                return { overlay, close };
            },
            // ¿Seguro? con dos botones; devuelve una promesa con true/false (tocar afuera = no).
            confirm(title, text, yesLabel, cancelLabel) {
                return new Promise((resolve) => {
                    let done = false;
                    const finish = (value) => { if (done) return; done = true; m.close(); resolve(value); };
                    const no = h('button', { type: 'button', class: 'btn btn-secondary', text: cancelLabel, onclick: () => finish(false) });
                    const yes = h('button', { type: 'button', class: 'btn', text: yesLabel, onclick: () => finish(true) });
                    const m = kit.modal([h('h3', { text: title }), h('p', { class: 'amc-note', text: text }), h('div', { class: 'amc-actions' }, no, yes)], { backdrop: true, onClose: () => finish(false) });
                    no.focus();
                });
            },
            // Un formulario en una ventana: fields = [{ id, kind, label, value, ... }]; submit(get, ctl) manda los datos y lanza el error del servidor si algo sale mal (se explica en la misma ventana).
            formModal({ title, note, fields, yesLabel, cancelLabel, submit, explain, fieldErrors, focus }) {
                const ctl = {}; const wraps = {};
                const nodes = fields.map((f) => { const made = kit.fieldNode(f); ctl[f.id] = made.control; wraps[f.id] = made.node; return made.node; });
                const errorEl = h('div', { class: 'admin-error', role: 'alert', hidden: true });
                const no = h('button', { type: 'button', class: 'btn btn-secondary', text: cancelLabel });
                const yes = h('button', { type: 'button', class: 'btn', text: yesLabel });
                const m = kit.modal([h('h3', { text: title }), note ? h('p', { class: 'amc-note', text: note }) : null, nodes, errorEl, h('div', { class: 'amc-actions' }, no, yes)], {});
                no.addEventListener('click', m.close);
                yes.addEventListener('click', async () => {
                    if (kit.offline(errorEl)) return;
                    yes.disabled = true; errorEl.hidden = true;
                    try {
                        await submit((id) => (ctl[id].type === 'checkbox' ? ctl[id].checked : ctl[id].value), ctl);
                        m.close();
                    } catch (err) {
                        errorEl.textContent = explain(err); errorEl.hidden = false; yes.disabled = false;
                        const fieldId = err.body && fieldErrors && fieldErrors[err.body.code];
                        if (fieldId && ctl[fieldId]) ctl[fieldId].focus();
                    }
                });
                if (focus && ctl[focus]) ctl[focus].focus();
                return { m, ctl, wraps, errorEl };
            },
            fieldNode(f) {
                const id = `amc-f-${f.id}`;
                if (f.kind === 'checkbox') {
                    const control = h('input', { type: 'checkbox', id, checked: !!f.value, disabled: f.disabled });
                    return { control, node: h('label', { class: 'amc-field amc-check', for: id }, control, h('span', { text: f.label })) };
                }
                let control;
                if (f.kind === 'select') {
                    control = h('select', { id, disabled: f.disabled }, f.options.map(([value, label]) => h('option', { value, text: label })));
                    control.value = f.value;
                } else if (f.kind === 'textarea') {
                    control = h('textarea', { id, rows: f.rows || 3, maxlength: f.maxlength, disabled: f.disabled });
                    control.value = f.value == null ? '' : String(f.value);
                } else {
                    control = h('input', { id, type: f.kind === 'date' ? 'date' : 'text', inputmode: f.inputmode, maxlength: f.maxlength, max: f.max, autocomplete: 'off', disabled: f.disabled });
                    control.value = f.value == null ? '' : String(f.value);
                }
                return { control, node: h('div', { class: 'amc-field' }, h('label', { for: id, text: f.label }), control) };
            },

            // --- piezas de pantalla ---
            card(title, note) {
                const box = h('section', { class: 'admin-svc-card' });
                if (title) box.appendChild(h('h3', { text: title }));
                if (note) box.appendChild(h('p', { class: 'admin-svc-note', text: note }));
                return box;
            },
            lockedNote: (text) => h('p', { class: 'admin-svc-locked' }, icon('bx-lock-alt'), ' ', text),
            // El interruptor global (apagado por omisión): estado, botón y aviso de «no tienes la hoja».
            switchCard({ title, text, enabled, canToggle, stateOpen, stateClosed, btnToOpen, btnToClose, lockedText, notes, onToggle }) {
                const box = kit.card(title, text);
                box.appendChild(h('p', {}, h('span', { class: `admin-svc-badge${enabled ? ' on' : ''}`, text: enabled ? stateOpen : stateClosed })));
                box.appendChild(h('button', { type: 'button', class: 'btn', text: enabled ? btnToClose : btnToOpen, disabled: !canToggle, onclick: onToggle }));
                (notes || []).forEach((note) => box.appendChild(h('p', { class: 'admin-svc-locked' }, icon('bx-info-circle'), ' ', note)));
                if (!canToggle) box.appendChild(kit.lockedNote(lockedText));
                return box;
            },
            tabs(list, current, onPick) {
                return h('div', { class: 'amc-tabs', role: 'tablist' }, list.map((tab) => h('button', {
                    type: 'button', class: `amc-tab${tab.id === current ? ' on' : ''}`, role: 'tab', 'aria-selected': String(tab.id === current), onclick: () => onPick(tab.id),
                }, h('span', { text: tab.label }), tab.count === undefined ? null : h('b', { class: 'amc-count', text: String(tab.count) }))));
            },
            // La búsqueda con la misma sintaxis de todo el sistema: se crea UNA vez y se vuelve a poner en cada dibujo (así no pierde lo escrito).
            searchBox(onInput) {
                const input = h('input', { type: 'search', class: 'amc-search', placeholder: x('search'), autocomplete: 'off', 'aria-label': x('search') });
                input.addEventListener('input', onInput);
                return input;
            },
            // Muestra solo las tarjetas de `host` que cuadran con lo escrito (data-hay = el texto de las columnas buscables, como en la Web).
            applySearch(host, text) {
                const query = String(text || '').trim().toLowerCase();
                host.querySelectorAll('[data-hay]').forEach((card) => {
                    if (!query) { card.hidden = false; return; }
                    const hay = card.dataset.hay;
                    card.hidden = !(window.SearchSyntax ? window.SearchSyntax.matches('contains', query, hay) : hay.includes(query));
                });
            },
            // Las 13 columnas de Control Interno (de SGN, la pantalla y el momento en que se creó o se pidió): los mismos valores que en la Web.
            systemRows(stamp, screenKey) {
                const d = asDate(stamp);
                const pad = (n) => String(n).padStart(2, '0');
                const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
                const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
                const valid = !Number.isNaN(d.getTime());
                const start = valid ? new Date(d.getFullYear(), 0, 1) : null;
                const week = valid ? Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7) : 0;
                const values = !valid ? {} : {
                    colSysEmpresa: 'SGN', colSysArea: tt('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: tt(screenKey), colSysCentroCostos: '',
                    colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
                    colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
                };
                return SYSTEM_COLUMN_KEYS.map((key) => [tt(`main.${key}`), values[key]]);
            },
            // Un botón de acción de una tarjeta. leaf = ¿la cuenta tiene la hoja del árbol? (si no, BLOQUEADO con candado); ok = ¿el registro está en un estado que lo permite?
            actionButton(label, leaf, ok, lockText, onClick) {
                const allowed = !!leaf && !!ok;
                return h('button', { type: 'button', class: `btn btn-secondary amc-mini${leaf ? '' : ' amc-locked'}`, disabled: !allowed, title: leaf ? null : lockText, onclick: onClick },
                    leaf ? null : icon('bx-lock-alt'), leaf ? null : ' ', label);
            },
            historyButton(tableKey, recordId) {
                return h('button', {
                    type: 'button', class: 'btn btn-secondary amc-mini amc-hist', 'aria-label': tt('main.solHistory'), title: tt('main.solHistory'),
                    onclick: () => openHistory(tt('main.changeHistoryTitleRecord'), historyLoader(tableKey, recordId)),
                }, icon('bx-history'));
            },
            openTableHistory: (title, tableKey) => openHistory(title, historyLoader(tableKey)),
            // Una tarjeta de registro: título, etiqueta de estado, datos (los mismos de las columnas de la Web), Control Interno plegado y botones.
            recordCard({ title, chip, tone, rows, sys, actions, hay }) {
                const card = h('article', { class: 'admin-svc-card amc-rec', 'data-hay': String(hay || '').toLowerCase() });
                card.appendChild(h('div', { class: 'amc-rec-head' }, h('strong', { class: 'amc-rec-title', text: blank(title) }), chip ? h('span', { class: `admin-svc-badge amc-chip ${tone || ''}`, text: chip }) : null));
                const dl = h('dl', { class: 'amc-dl' });
                (rows || []).forEach(([label, value]) => dl.append(h('dt', { text: label }), h('dd', { text: blank(value) })));
                card.appendChild(dl);
                if (sys) {
                    const sysDl = h('dl', { class: 'amc-dl' });
                    sys.forEach(([label, value]) => sysDl.append(h('dt', { text: label }), h('dd', { text: blank(value) })));
                    card.appendChild(h('details', { class: 'amc-sys' }, h('summary', { text: tt('menu.classControlInterno') }), sysDl));
                }
                if (actions && actions.length) card.appendChild(h('div', { class: 'amc-row-actions' }, actions));
                return card;
            },
            emptyNote: () => h('p', { class: 'admin-svc-note amc-empty', text: tt('main.emptyStateText') }),
        };
        return kit;
    }

    // =========================================================================================================================================================
    // Ofertas de inversión (Oportunidades de Mi cartera, pieza 1 «Invertir»): ofertas, intereses recibidos y el interruptor global «Oportunidades para clientes».
    // =========================================================================================================================================================
    function renderOffers(kit) {
        const { tt, x, h: el, money, whenText } = kit;
        const API = '/api/admin/opportunities';
        const KEYS = { offers: 'ofertas-inversion', interests: 'intereses-inversion' };
        const SEARCH = { offers: ['name', 'issuer', 'min', 'term', 'returnPct', 'risk', 'mode', 'used', 'status'], interests: ['offer', 'person', 'phone', 'profile', 'amount', 'status', 'sentAt', 'handledBy'] };
        const state = { tab: 'offers', enabled: false, can: {}, offers: [], interests: [], limits: {}, loaded: false, search: '' };
        const noLeaf = () => tt('admin.oppNoLeaf');
        const issuerText = (o) => `${o.issuerName}${o.isExample ? ` · ${tt('admin.oppExampleTag')}` : ''}`;
        const riskText = (risk) => tt(`admin.oppRisk_${risk}`);
        const modeText = (mode) => tt(`admin.oppMode_${mode}`);
        const offerStatusText = (s) => tt(`admin.oppStatus_${s}`);
        const interestStatusText = (s) => tt(`admin.oppIStatus_${s}`);
        const profileText = (p) => (p ? tt(`admin.oppProfile_${p}`) : '—');
        const OFFER_TONE = { draft: 'mute', published: 'good', closed: 'mute' };
        const INTEREST_TONE = { interest: 'warn', invited: 'warn', invested: 'good', declined: 'mute', withdrawn: 'mute' };
        // Un error del servidor con su explicación en el idioma de la pantalla.
        function explain(err) {
            const code = err.body && err.body.code;
            if (err.status === 429 || code === 'RATE_LIMIT') return tt('admin.oppErr_RATE_LIMIT');
            if (err.status === 403) return tt('admin.oppErr_FORBIDDEN');
            const key = `admin.oppErr_${code}`;
            const text = tt(key);
            return text === key ? tt('admin.oppErr_default') : text;
        }
        let listHost = null;
        const searchBox = kit.searchBox(() => { state.search = searchBox.value; if (listHost) kit.applySearch(listHost, state.search); });

        async function load() {
            try {
                const out = await kit.call('GET', API);
                state.enabled = !!out.enabled; state.can = out.can || {}; state.offers = out.offers || []; state.interests = out.interests || []; state.limits = out.limits || {}; state.loaded = true;
                kit.banner('');
            } catch (err) { kit.banner(err.status === 403 ? x('noAccess') : explain(err)); return false; }
            return true;
        }
        async function reload(toastKey) {
            await load();
            if (kit.stale()) return;
            draw();
            if (toastKey) kit.toast(toastKey);
        }

        async function toggleSwitch() {
            if (kit.busy || kit.offline()) return;
            const opening = !state.enabled;
            const ok = await kit.confirm(tt(opening ? 'admin.oppConfirmOpenTitle' : 'admin.oppConfirmCloseTitle'), tt(opening ? 'admin.oppConfirmOpenText' : 'admin.oppConfirmCloseText'), tt(opening ? 'admin.oppOpenBtn' : 'admin.oppCloseBtn'), tt('admin.oppCancel'));
            if (!ok || kit.stale()) return;
            await kit.run(async () => {
                try {
                    const out = await kit.call('PUT', `${API}/switch`, { enabled: opening });
                    state.enabled = !!out.enabled;
                    kit.banner('');
                    kit.toast(state.enabled ? 'admin.oppOpened' : 'admin.oppClosedToast');
                } catch (err) { kit.banner(explain(err)); }
            });
            if (!kit.stale()) draw();
        }

        // ---- crear y editar una oferta ----
        function offerForm(offer) {
            const editing = !!offer;
            const lock = editing && offer.locked;
            const lim = state.limits;
            const form = kit.formModal({
                title: tt(editing ? 'admin.oppFormEdit' : 'admin.oppFormNew'),
                note: lock ? tt('admin.oppLockedNote') : '',
                yesLabel: tt('admin.oppSave'), cancelLabel: tt('admin.oppCancel'), focus: 'name', explain,
                fieldErrors: { NAME: 'name', ISSUER: 'issuer', ISSUER_NAME: 'issuerName', MIN: 'min', TERM: 'term', RETURN: 'return', RISK: 'risk', MODE: 'mode', CAPACITY: 'capacity', WHAT: 'what', USE: 'use', EXIT: 'exit' },
                fields: [
                    { id: 'name', label: tt('admin.oppF_name'), maxlength: lim.name || 80, value: editing ? offer.name : '' },
                    { id: 'issuer', kind: 'select', label: tt('admin.oppF_issuer'), disabled: lock, value: editing ? offer.issuerKind : 'geipsa', options: [['geipsa', 'GEIPSA'], ['sgn', 'SGN'], ['other', tt('admin.oppIssuerOther')]] },
                    { id: 'issuerName', label: tt('admin.oppF_issuerName'), maxlength: lim.issuerName || 80, disabled: lock, value: editing && offer.issuerKind === 'other' ? offer.issuerName : '' },
                    { id: 'example', kind: 'checkbox', label: tt('admin.oppF_example'), value: !editing || offer.isExample },
                    { id: 'min', label: tt('admin.oppF_min'), inputmode: 'numeric', disabled: lock, value: editing ? offer.minPesos : '' },
                    { id: 'term', label: tt('admin.oppF_term'), inputmode: 'numeric', disabled: lock, value: editing ? offer.termMonths : '' },
                    { id: 'return', label: tt('admin.oppF_return'), inputmode: 'decimal', disabled: lock, value: editing ? offer.returnPct : '' },
                    { id: 'risk', kind: 'select', label: tt('admin.oppF_risk'), disabled: lock, value: editing ? offer.risk : 'medium', options: [['low', riskText('low')], ['medium', riskText('medium')], ['high', riskText('high')]] },
                    { id: 'mode', kind: 'select', label: tt('admin.oppF_mode'), disabled: lock, value: editing ? offer.mode : 'open', options: [['open', modeText('open')], ['invite', modeText('invite')]] },
                    { id: 'capacity', label: tt('admin.oppF_capacity'), inputmode: 'numeric', value: editing && offer.capacityPesos ? offer.capacityPesos : '' },
                    { id: 'what', kind: 'textarea', label: tt('admin.oppF_what'), maxlength: lim.text || 600, value: editing ? offer.what : '' },
                    { id: 'use', kind: 'textarea', label: tt('admin.oppF_use'), maxlength: lim.text || 600, value: editing ? offer.use : '' },
                    { id: 'exit', kind: 'textarea', label: tt('admin.oppF_exit'), maxlength: lim.text || 600, value: editing ? offer.exit : '' },
                ],
                submit: async (get) => {
                    const body = {
                        name: get('name'), issuerKind: get('issuer'), issuerName: get('issuerName'), isExample: get('example'),
                        min: get('min'), term: get('term'), returnPct: get('return'), risk: get('risk'), mode: get('mode'),
                        capacity: get('capacity'), what: get('what'), use: get('use'), exit: get('exit'),
                    };
                    await kit.call(editing ? 'PUT' : 'POST', editing ? `${API}/offers/${offer.id}` : `${API}/offers`, body);
                    await reload(editing ? 'admin.oppSaved' : 'admin.oppCreated');
                },
            });
            // el nombre del emisor solo se pide cuando el emisor es «Otro»
            const syncIssuer = () => { form.wraps.issuerName.hidden = form.ctl.issuer.value !== 'other'; };
            form.ctl.issuer.addEventListener('change', syncIssuer);
            syncIssuer();
        }

        // ---- publicar, cerrar o reabrir ----
        async function changeStatus(id, next) {
            const offer = state.offers.find((o) => o.id === id);
            if (!offer || kit.busy || kit.offline()) return;
            const key = next === 'closed' ? 'Close' : offer.status === 'closed' ? 'Reopen' : 'Publish';
            const ok = await kit.confirm(tt(`admin.opp${key}Title`, { name: offer.name }), tt(`admin.opp${key}Text`), tt(`admin.opp${key}Yes`), tt('admin.oppCancel'));
            if (!ok || kit.stale()) return;
            await kit.run(async () => {
                try {
                    await kit.call('POST', `${API}/offers/${id}/status`, { status: next });
                    await reload(`admin.opp${key}Done`);
                } catch (err) { kit.banner(explain(err)); }
            });
        }

        // ---- atender un interés: invitar, «Sin cupo» o registrar la inversión (solo anota: SGN no mueve dinero) ----
        async function handleInterest(id, action) {
            const interest = state.interests.find((i) => i.id === id);
            if (!interest || kit.busy) return;
            kit.banner('');
            if (action === 'invest') {
                kit.formModal({
                    title: tt('admin.oppInvestTitle'), note: tt('admin.oppInvestText', { name: interest.personName, offer: interest.offerName }),
                    yesLabel: tt('admin.oppInvest'), cancelLabel: tt('admin.oppCancel'), focus: 'amount', explain,
                    fields: [{ id: 'amount', label: tt('admin.oppInvestAmount'), inputmode: 'numeric', value: interest.amountPesos }],
                    submit: async (get) => {
                        await kit.call('POST', `${API}/interests/${id}/action`, { action: 'invest', amount: get('amount') });
                        await reload('admin.opp_done_invest');
                    },
                });
                return;
            }
            if (kit.offline()) return;
            const key = action === 'invite' ? 'Invite' : 'NoCapacity';
            const ok = await kit.confirm(tt(`admin.opp${key}Title`), tt(`admin.opp${key}Text`, { name: interest.personName }), tt(`admin.opp${key}Yes`), tt('admin.oppCancel'));
            if (!ok || kit.stale()) return;
            await kit.run(async () => {
                try {
                    await kit.call('POST', `${API}/interests/${id}/action`, { action });
                    await reload(`admin.opp_done_${action}`);
                } catch (err) { kit.banner(explain(err)); }
            });
        }

        // ---- las tarjetas ----
        function offerCard(o) {
            const cols = { name: o.name, issuer: issuerText(o), min: money(o.minPesos), term: tt('admin.oppMonths', { n: o.termMonths }), returnPct: `${o.returnPct} %`, risk: riskText(o.risk), mode: modeText(o.mode), used: o.usedPct == null ? '' : `${o.usedPct} %`, status: offerStatusText(o.status) };
            const next = o.status === 'draft' ? 'published' : o.status === 'published' ? 'closed' : 'published';
            return kit.recordCard({
                title: o.name, chip: cols.status, tone: OFFER_TONE[o.status],
                rows: [[tt('main.colOppIssuer'), cols.issuer], [tt('main.colOppMin'), cols.min], [tt('main.colOppTerm'), cols.term], [tt('main.colOppReturn'), cols.returnPct], [tt('main.colOppRisk'), cols.risk], [tt('main.colOppMode'), cols.mode], [tt('main.colOppUsed'), cols.used]],
                sys: kit.systemRows(o.createdAt, 'menu.saasInvestOffers'),
                hay: SEARCH.offers.map((c) => cols[c]).join(' '),
                actions: [
                    kit.actionButton(tt('admin.oppEdit'), state.can.edit, true, noLeaf(), () => offerForm(o)),
                    kit.actionButton(tt(o.status === 'draft' ? 'admin.oppPublish' : o.status === 'published' ? 'admin.oppCloseOffer' : 'admin.oppReopen'), state.can.status, true, noLeaf(), () => changeStatus(o.id, next)),
                    kit.historyButton(KEYS.offers, o.id),
                ],
            });
        }
        function interestCard(i) {
            const cols = { offer: i.offerName, person: i.anonymous ? tt('admin.oppDeletedPerson') : i.personName, phone: i.personPhone, profile: profileText(i.profile), amount: money(i.amountPesos), status: interestStatusText(i.status), sentAt: whenText(i.createdAt), handledBy: i.handledBy };
            const live = !i.anonymous && ['interest', 'invited'].includes(i.status);
            return kit.recordCard({
                title: cols.offer, chip: cols.status, tone: INTEREST_TONE[i.status],
                rows: [[tt('main.colOppPerson'), cols.person], [tt('main.colOppPhone'), cols.phone], [tt('main.colOppProfile'), cols.profile], [tt('main.colOppAmount'), cols.amount], [tt('main.colOppSentAt'), cols.sentAt], [tt('main.colOppHandledBy'), cols.handledBy]],
                sys: kit.systemRows(i.createdAt, 'menu.saasInvestOffers'),
                hay: SEARCH.interests.map((c) => cols[c]).join(' '),
                actions: [
                    kit.actionButton(tt('admin.oppInvite'), state.can.invite, live && i.status === 'interest', noLeaf(), () => handleInterest(i.id, 'invite')),
                    kit.actionButton(tt('admin.oppNoCapacity'), state.can.nocapacity, live, noLeaf(), () => handleInterest(i.id, 'nocapacity')),
                    kit.actionButton(tt('admin.oppInvest'), state.can.invest, live, noLeaf(), () => handleInterest(i.id, 'invest')),
                    kit.historyButton(KEYS.interests, i.id),
                ],
            });
        }

        function drawList() {
            listHost.replaceChildren();
            if (state.tab === 'offers') {
                listHost.appendChild(el('button', { type: 'button', class: 'btn amc-new', text: tt('admin.oppNewOffer'), disabled: !state.can.create, title: state.can.create ? null : noLeaf(), onclick: () => { if (!kit.offline()) offerForm(null); } }));
                if (!state.can.create || !state.can.edit || !state.can.status) listHost.appendChild(kit.lockedNote(noLeaf()));
                if (!state.offers.length) listHost.appendChild(kit.emptyNote());
                state.offers.forEach((o) => listHost.appendChild(offerCard(o)));
            } else {
                listHost.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.oppInterestsNote') }));
                if (!state.can.invite || !state.can.nocapacity || !state.can.invest) listHost.appendChild(kit.lockedNote(noLeaf()));
                if (!state.interests.length) listHost.appendChild(kit.emptyNote());
                state.interests.forEach((i) => listHost.appendChild(interestCard(i)));
            }
            kit.applySearch(listHost, state.search);
        }

        function draw() {
            kit.body.replaceChildren();
            kit.body.appendChild(el('p', { class: 'admin-subtitle', text: tt('admin.oppSubtitle') }));
            if (!state.loaded) return;
            kit.body.appendChild(kit.switchCard({
                title: tt('admin.oppSwitchTitle'), text: tt('admin.oppSwitchText'), enabled: state.enabled, canToggle: !!state.can.toggle,
                stateOpen: tt('admin.oppOpen'), stateClosed: tt('admin.oppClosed'), btnToOpen: tt('admin.oppOpenBtn'), btnToClose: tt('admin.oppCloseBtn'), lockedText: tt('admin.oppSwitchLocked'), onToggle: toggleSwitch,
            }));
            kit.body.appendChild(kit.tabs([{ id: 'offers', label: tt('admin.oppTabOffers'), count: state.offers.length }, { id: 'interests', label: tt('admin.oppTabInterests'), count: state.interests.length }], state.tab, (id) => { state.tab = id; draw(); }));
            kit.body.appendChild(searchBox);
            listHost = el('div', { class: 'amc-list' });
            kit.body.appendChild(listHost);
            drawList();
        }

        (async function init() {
            kit.body.appendChild(el('p', { class: 'admin-svc-note', text: x('loading') }));
            const ok = await load();
            if (kit.stale()) return;
            if (ok) draw(); else kit.body.replaceChildren();
        })();
    }

    // =========================================================================================================================================================
    // Préstamos con aliados (Oportunidades de Mi cartera, pieza 3): aliados, solicitudes, préstamos y pagos; reglas generales; interruptor global. SGN no presta ni mueve dinero.
    // =========================================================================================================================================================
    function renderLoans(kit) {
        const { tt, x, h: el, money, whenText, dayText, todayIso } = kit;
        const API = '/api/admin/loans';
        const KEYS = { allies: 'prestamos-aliados', requests: 'prestamos-solicitudes', loans: 'prestamos-prestamos', payments: 'prestamos-pagos' };
        const SEARCH = {
            allies: ['name', 'cost', 'terms', 'max', 'live', 'status'],
            requests: ['ally', 'person', 'phone', 'level', 'amount', 'terms', 'cuota', 'total', 'income', 'status', 'requestedAt', 'dataUntil'],
            loans: ['ally', 'person', 'phone', 'amount', 'total', 'paid', 'remaining', 'nextDue', 'late', 'status', 'depositOn'],
            payments: ['loan', 'ally', 'person', 'amount', 'paidOn', 'registeredAt', 'registeredBy'],
        };
        const state = { tab: 'allies', enabled: false, investEnabled: false, can: {}, settings: null, defaults: null, allies: [], requests: [], loans: [], payments: [], limits: {}, loaded: false, search: '' };
        const noLeaf = () => tt('admin.lnNoLeaf');
        const statusText = (s) => tt(`admin.lnStatus_${s}`);
        const allyStatusText = (s) => tt(`admin.lnAllyStatus_${s}`);
        const allyName = (a) => `${a.name}${a.isExample ? ` · ${tt('admin.lnExampleTag')}` : ''}`;
        const personText = (r) => (r.anonymous && !r.personName ? tt('admin.lnDeletedPerson') : r.personName);
        const incomeText = (r) => (r.summary ? tt('admin.lnIncomeText', { avg: money(r.summary.avgPesos), months: r.summary.months }) : tt('admin.lnSummaryGone'));
        const ALLY_TONE = { draft: 'mute', active: 'good', paused: 'warn' };
        const LOAN_TONE = { requested: 'warn', review: 'warn', approved: 'good', deposited: 'good', current: 'good', late: 'bad', paid: 'good', rejected: 'mute', cancelled: 'mute' };
        // Un error del servidor con su explicación en el idioma de la pantalla.
        function explain(err) {
            const code = err.body && err.body.code;
            if (err.status === 429 || code === 'RATE_LIMIT') return tt('admin.lnErr_RATE_LIMIT');
            if (err.status === 403) return tt('admin.lnErr_FORBIDDEN');
            const key = `admin.lnErr_${code}`;
            const text = tt(key);
            if (text === key) return tt('admin.lnErr_default');
            return text.split('{n}').join(err.body && err.body.detail !== undefined ? money(err.body.detail) : '');
        }
        let listHost = null;
        const searchBox = kit.searchBox(() => { state.search = searchBox.value; if (listHost) kit.applySearch(listHost, state.search); });

        async function load() {
            try {
                const out = await kit.call('GET', API);
                state.enabled = !!out.enabled; state.investEnabled = !!out.investEnabled; state.can = out.can || {}; state.settings = out.settings; state.defaults = out.defaults; state.allies = out.allies || [];
                state.requests = out.requests || []; state.loans = out.loans || []; state.payments = out.payments || []; state.limits = out.limits || {}; state.loaded = true;
                kit.banner('');
            } catch (err) { kit.banner(err.status === 403 ? x('noAccess') : explain(err)); return false; }
            return true;
        }
        async function reload(toastKey) {
            await load();
            if (kit.stale()) return;
            draw();
            if (toastKey) kit.toast(toastKey);
        }

        // ---- el interruptor global (apagado por omisión) ----
        async function toggleSwitch() {
            if (kit.busy || kit.offline()) return;
            const opening = !state.enabled;
            const ok = await kit.confirm(tt(opening ? 'admin.lnConfirmOpenTitle' : 'admin.lnConfirmCloseTitle'), tt(opening ? 'admin.lnConfirmOpenText' : 'admin.lnConfirmCloseText'), tt(opening ? 'admin.lnOpenBtn' : 'admin.lnCloseBtn'), tt('admin.lnCancel'));
            if (!ok || kit.stale()) return;
            await kit.run(async () => {
                try {
                    const out = await kit.call('PUT', `${API}/switch`, { enabled: opening });
                    state.enabled = !!out.enabled; state.investEnabled = !!out.investEnabled;
                    kit.banner('');
                    kit.toast(state.enabled ? 'admin.lnOpened' : 'admin.lnClosedToast');
                } catch (err) { kit.banner(explain(err)); }
            });
            if (!kit.stale()) draw();
        }

        // ---- reglas generales: los 5 niveles, la cuota máxima y los meses mínimos ----
        function settingsCard() {
            const s = state.settings || { levels: [], cuotaPct: '', minMonths: '' };
            const can = !!state.can.settings;
            const box = kit.card(tt('admin.lnSettingsTitle'), tt('admin.lnSettingsText'));
            const inputs = [1, 2, 3, 4, 5].map((n) => ({ name: `level${n}`, label: tt(`admin.lnLevelLabel${n}`), value: s.levels[n - 1] === undefined ? '' : s.levels[n - 1], maxlength: 6 }));
            inputs.push({ name: 'cuota', label: tt('admin.lnCuotaLabel'), value: s.cuotaPct, maxlength: 2 }, { name: 'months', label: tt('admin.lnMonthsLabel'), value: s.minMonths, maxlength: 2 });
            const form = el('form', { class: 'admin-svc-form', novalidate: true });
            const fields = {};
            inputs.forEach((f) => {
                const input = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: f.maxlength, name: f.name, disabled: !can });
                input.value = String(f.value);
                fields[f.name] = input;
                form.appendChild(el('label', { class: 'admin-svc-field' }, el('span', { text: f.label }), input));
            });
            const d = state.defaults;
            if (d) form.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.lnDefaults', { levels: d.levels.map(money).join(' · '), cuota: d.cuotaPct, months: d.minMonths }) }));
            form.appendChild(el('button', { type: 'submit', class: 'btn', text: tt('admin.lnSave'), disabled: !can, title: can ? null : noLeaf() }));
            form.addEventListener('submit', (event) => { event.preventDefault(); saveSettings(fields); });
            box.appendChild(form);
            if (!can) box.appendChild(kit.lockedNote(tt('admin.lnSettingsLocked')));
            return box;
        }
        async function saveSettings(fields) {
            if (kit.busy || !state.can.settings || kit.offline()) return;
            let saved = false;
            await kit.run(async () => {
                try {
                    const out = await kit.call('PUT', `${API}/settings`, { levels: [1, 2, 3, 4, 5].map((n) => fields[`level${n}`].value.trim()), cuotaPct: fields.cuota.value.trim(), minMonths: fields.months.value.trim() });
                    state.settings = out.settings; state.defaults = out.defaults;
                    saved = true;
                    kit.banner('');
                    kit.toast('admin.lnSettingsSaved');
                } catch (err) { kit.banner(explain(err)); }
            });
            // con un error NO se vuelve a dibujar: lo que la persona escribió se queda para corregirlo (en el celular rehacer 7 números es molesto)
            if (saved && !kit.stale()) draw();
        }

        // ---- crear y editar un aliado ----
        function allyForm(ally) {
            const editing = !!ally;
            const lock = editing && ally.locked;
            const lim = state.limits;
            kit.formModal({
                title: tt(editing ? 'admin.lnFormEdit' : 'admin.lnFormNew'), note: lock ? tt('admin.lnLockedNote') : '',
                yesLabel: tt('admin.lnSave'), cancelLabel: tt('admin.lnCancel'), focus: 'name', explain,
                fieldErrors: { NAME: 'name', COST_PCT: 'cost', TERMS: 'terms', MAX_PESOS: 'max' },
                fields: [
                    { id: 'name', label: tt('admin.lnF_name'), maxlength: lim.name || 80, value: editing ? ally.name : '' },
                    { id: 'example', kind: 'checkbox', label: tt('admin.lnF_example'), value: !editing || ally.isExample },
                    { id: 'cost', label: tt('admin.lnF_cost'), inputmode: 'decimal', maxlength: 5, disabled: lock, value: editing ? ally.costPct : 3 },
                    { id: 'terms', label: tt('admin.lnF_terms'), maxlength: 24, disabled: lock, value: editing ? ally.terms.join(', ') : '2, 4, 6' },
                    { id: 'max', label: tt('admin.lnF_max'), inputmode: 'numeric', maxlength: 7, disabled: lock, value: editing ? ally.maxPesos : 8000 },
                ],
                submit: async (get) => {
                    const body = { name: get('name'), isExample: get('example'), costPct: get('cost').trim(), terms: get('terms'), maxPesos: get('max').trim() };
                    if (lock) { delete body.costPct; delete body.terms; delete body.maxPesos; }
                    await kit.call(editing ? 'PUT' : 'POST', editing ? `${API}/allies/${ally.id}` : `${API}/allies`, body);
                    await reload(editing ? 'admin.lnSaved' : 'admin.lnCreated');
                },
            });
        }
        async function changeAllyStatus(id, next) {
            const ally = state.allies.find((a) => a.id === id);
            if (!ally || kit.busy || kit.offline()) return;
            const key = ally.status === 'draft' ? 'Activate' : next === 'paused' ? 'Pause' : 'Reactivate';
            const ok = await kit.confirm(tt(`admin.ln${key}Title`, { name: ally.name }), tt(`admin.ln${key}Text`), tt(`admin.ln${key}Yes`), tt('admin.lnCancel'));
            if (!ok || kit.stale()) return;
            await kit.run(async () => {
                try {
                    await kit.call('POST', `${API}/allies/${id}/status`, { status: next });
                    await reload(`admin.ln${key}Done`);
                } catch (err) { kit.banner(explain(err)); }
            });
        }

        // ---- lo que anota el equipo: revisar, aprobar, rechazar, depósito, pago, atraso (solo ANOTA lo que el aliado le dijo a SGN) ----
        async function handleRequest(id, action) {
            const r = (['deposit', 'pay', 'late'].includes(action) ? state.loans : state.requests).find((row) => row.id === id);
            if (!r || kit.busy) return;
            kit.banner('');
            const who = personText(r);
            const send = async (extra) => { await kit.call('POST', `${API}/requests/${id}/action`, { action, ...(extra || {}) }); await reload(`admin.ln_done_${action}`); };
            const common = { cancelLabel: tt('admin.lnCancel'), explain };
            if (action === 'reject') {
                kit.formModal({ ...common, title: tt('admin.lnRejectTitle'), note: tt('admin.lnRejectText', { name: who }), yesLabel: tt('admin.lnReject'), focus: 'reason',
                    fields: [{ id: 'reason', label: tt('admin.lnReasonLabel'), maxlength: state.limits.reason || 140, value: '' }], submit: (get) => send({ reason: get('reason') }) });
                return;
            }
            if (action === 'deposit') {
                kit.formModal({ ...common, title: tt('admin.lnDepositTitle'), note: tt('admin.lnDepositText', { name: who, amount: money(r.amountPesos) }), yesLabel: tt('admin.lnDeposit'),
                    fields: [{ id: 'date', kind: 'date', label: tt('admin.lnDepositDate'), value: todayIso(), max: todayIso() }], submit: (get) => send({ date: get('date') }) });
                return;
            }
            if (action === 'pay') {
                kit.formModal({ ...common, title: tt('admin.lnPayTitle'), note: tt('admin.lnPayText', { name: who, left: money(r.remainingPesos) }), yesLabel: tt('admin.lnPay'), focus: 'amount',
                    fields: [{ id: 'amount', label: tt('admin.lnPayAmount'), inputmode: 'numeric', value: r.nextPesos || r.remainingPesos }, { id: 'date', kind: 'date', label: tt('admin.lnPayDate'), value: todayIso(), max: todayIso() }],
                    submit: (get) => send({ amount: get('amount'), date: get('date') }) });
                return;
            }
            if (kit.offline()) return;
            const key = action === 'review' ? 'Review' : action === 'approve' ? 'Approve' : 'Late';
            const ok = await kit.confirm(tt(`admin.ln${key}Title`), tt(`admin.ln${key}Text`, { name: who }), tt(`admin.ln${key}Yes`), tt('admin.lnCancel'));
            if (!ok || kit.stale()) return;
            await kit.run(async () => { try { await send(); } catch (err) { kit.banner(explain(err)); } });
        }

        // ---- las tarjetas ----
        function allyCard(a) {
            const cols = { name: allyName(a), cost: `${a.costPct} %`, terms: a.terms.join(', '), max: money(a.maxPesos), live: a.live, status: allyStatusText(a.status) };
            const next = a.status === 'active' ? 'paused' : 'active';
            return kit.recordCard({
                title: cols.name, chip: cols.status, tone: ALLY_TONE[a.status],
                rows: [[tt('main.colLnCost'), cols.cost], [tt('main.colLnTerms'), cols.terms], [tt('main.colLnMax'), cols.max], [tt('main.colLnLive'), cols.live]],
                sys: kit.systemRows(a.createdAt, 'menu.saasLoans'),
                hay: SEARCH.allies.map((c) => cols[c]).join(' '),
                actions: [
                    kit.actionButton(tt('admin.lnEdit'), state.can.editAlly, true, noLeaf(), () => { if (!kit.offline()) allyForm(a); }),
                    kit.actionButton(tt(a.status === 'draft' ? 'admin.lnActivate' : a.status === 'active' ? 'admin.lnPause' : 'admin.lnReactivate'), state.can.statusAlly, true, noLeaf(), () => changeAllyStatus(a.id, next)),
                    kit.historyButton(KEYS.allies, a.id),
                ],
            });
        }
        function requestCard(r) {
            const asked = r.humanReview && r.status === 'rejected' ? ` · ${tt('admin.lnAskedReview')}` : '';
            const open = ['requested', 'review'].includes(r.status);
            const cols = {
                ally: r.allyName, person: personText(r), phone: r.personPhone, level: r.level, amount: money(r.amountPesos), terms: r.terms, cuota: money(r.cuotaPesos), total: money(r.totalPesos), income: incomeText(r),
                status: `${statusText(r.status)}${asked}`, requestedAt: whenText(r.requestedAt), dataUntil: r.summary ? whenText(r.dataUntil) : '',
            };
            return kit.recordCard({
                title: cols.ally, chip: cols.status, tone: LOAN_TONE[r.status],
                rows: [[tt('main.colLnPerson'), cols.person], [tt('main.colLnPhone'), cols.phone], [tt('main.colLnLevel'), cols.level], [tt('main.colLnAmount'), cols.amount], [tt('main.colLnTermsN'), cols.terms], [tt('main.colLnCuota'), cols.cuota], [tt('main.colLnTotal'), cols.total],
                    [tt('main.colLnIncome'), cols.income], [tt('main.colLnRequestedAt'), cols.requestedAt], [tt('main.colLnDataUntil'), cols.dataUntil]],
                sys: kit.systemRows(r.requestedAt, 'menu.saasLoans'),
                hay: SEARCH.requests.map((c) => cols[c]).join(' '),
                actions: [
                    kit.actionButton(tt('admin.lnReview'), state.can.review, r.status === 'requested' || r.canReopen, noLeaf(), () => handleRequest(r.id, 'review')),
                    kit.actionButton(tt('admin.lnApprove'), state.can.approve, open, noLeaf(), () => handleRequest(r.id, 'approve')),
                    kit.actionButton(tt('admin.lnReject'), state.can.reject, open, noLeaf(), () => handleRequest(r.id, 'reject')),
                    kit.historyButton(KEYS.requests, r.id),
                ],
            });
        }
        function loanCard(l) {
            const cols = {
                ally: l.allyName, person: personText(l), phone: l.personPhone, amount: money(l.amountPesos), total: money(l.totalPesos), paid: money(l.paidPesos), remaining: money(l.remainingPesos),
                nextDue: l.nextDue ? `${dayText(l.nextDue)} · ${money(l.nextPesos)}` : '', late: l.lateCount, status: statusText(l.status), depositOn: dayText(l.depositOn),
            };
            return kit.recordCard({
                title: cols.ally, chip: cols.status, tone: LOAN_TONE[l.status],
                rows: [[tt('main.colLnPerson'), cols.person], [tt('main.colLnPhone'), cols.phone], [tt('main.colLnAmount'), cols.amount], [tt('main.colLnTotal'), cols.total], [tt('main.colLnPaid'), cols.paid], [tt('main.colLnRemaining'), cols.remaining],
                    [tt('main.colLnNextDue'), cols.nextDue], [tt('main.colLnLate'), cols.late], [tt('main.colLnDepositOn'), cols.depositOn]],
                sys: kit.systemRows(l.requestedAt, 'menu.saasLoans'),
                hay: SEARCH.loans.map((c) => cols[c]).join(' '),
                actions: [
                    kit.actionButton(tt('admin.lnDeposit'), state.can.deposit, l.status === 'approved' && !l.anonymous, noLeaf(), () => handleRequest(l.id, 'deposit')),
                    kit.actionButton(tt('admin.lnPay'), state.can.pay, ['deposited', 'current', 'late'].includes(l.status), noLeaf(), () => handleRequest(l.id, 'pay')),
                    kit.actionButton(tt('admin.lnLate'), state.can.late, ['deposited', 'current'].includes(l.status), noLeaf(), () => handleRequest(l.id, 'late')),
                    kit.historyButton(KEYS.loans, l.id),
                ],
            });
        }
        function paymentCard(p) {
            const cols = { loan: `#${p.requestId}`, ally: p.allyName, person: personText(p), amount: money(p.amountPesos), paidOn: dayText(p.paidOn), registeredAt: whenText(p.registeredAt), registeredBy: p.registeredBy };
            return kit.recordCard({
                title: `${tt('main.colLnLoan')} ${cols.loan}`,
                rows: [[tt('main.colLnAlly'), cols.ally], [tt('main.colLnPerson'), cols.person], [tt('main.colLnPay'), cols.amount], [tt('main.colLnPaidOn'), cols.paidOn], [tt('main.colLnRegisteredAt'), cols.registeredAt], [tt('main.colLnRegisteredBy'), cols.registeredBy]],
                sys: kit.systemRows(p.registeredAt, 'menu.saasLoans'),
                hay: SEARCH.payments.map((c) => cols[c]).join(' '),
                actions: [kit.historyButton(KEYS.payments, p.requestId)],
            });
        }

        function drawList() {
            listHost.replaceChildren();
            const tab = state.tab;
            if (tab === 'allies') {
                listHost.appendChild(el('button', { type: 'button', class: 'btn amc-new', text: tt('admin.lnNewAlly'), disabled: !state.can.createAlly, title: state.can.createAlly ? null : noLeaf(), onclick: () => { if (!kit.offline()) allyForm(null); } }));
                if (!state.can.createAlly || !state.can.editAlly || !state.can.statusAlly) listHost.appendChild(kit.lockedNote(noLeaf()));
            } else if (tab === 'requests') {
                listHost.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.lnRequestsNote') }));
                if (!state.can.review || !state.can.approve || !state.can.reject) listHost.appendChild(kit.lockedNote(noLeaf()));
            } else if (tab === 'loans') {
                listHost.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.lnLoansNote') }));
                if (!state.can.deposit || !state.can.pay || !state.can.late) listHost.appendChild(kit.lockedNote(noLeaf()));
            } else {
                listHost.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.lnPaymentsNote') }));
            }
            const build = { allies: allyCard, requests: requestCard, loans: loanCard, payments: paymentCard }[tab];
            if (!state[tab].length) listHost.appendChild(kit.emptyNote());
            state[tab].forEach((row) => listHost.appendChild(build(row)));
            kit.applySearch(listHost, state.search);
        }

        function draw() {
            kit.body.replaceChildren();
            kit.body.appendChild(el('p', { class: 'admin-subtitle', text: tt('admin.lnSubtitle') }));
            if (!state.loaded) return;
            kit.body.appendChild(kit.switchCard({
                title: tt('admin.lnSwitchTitle'), text: tt('admin.lnSwitchText'), enabled: state.enabled, canToggle: !!state.can.toggle,
                stateOpen: tt('admin.lnOpen'), stateClosed: tt('admin.lnClosed'), btnToOpen: tt('admin.lnOpenBtn'), btnToClose: tt('admin.lnCloseBtn'), lockedText: tt('admin.lnSwitchLocked'),
                notes: state.investEnabled ? [] : [tt('admin.lnInvestOff')], onToggle: toggleSwitch,
            }));
            kit.body.appendChild(settingsCard());
            kit.body.appendChild(el('button', { type: 'button', class: 'btn btn-secondary admin-svc-history', onclick: () => kit.openTableHistory(tt('main.changeHistoryTitle'), KEYS.allies) }, kit.icon('bx-history'), ' ', tt('admin.lnHistory')));
            kit.body.appendChild(kit.tabs([
                { id: 'allies', label: tt('admin.lnTabAllies'), count: state.allies.length }, { id: 'requests', label: tt('admin.lnTabRequests'), count: state.requests.length },
                { id: 'loans', label: tt('admin.lnTabLoans'), count: state.loans.length }, { id: 'payments', label: tt('admin.lnTabPayments'), count: state.payments.length },
            ], state.tab, (id) => { state.tab = id; draw(); }));
            kit.body.appendChild(searchBox);
            listHost = el('div', { class: 'amc-list' });
            kit.body.appendChild(listHost);
            drawList();
        }

        (async function init() {
            kit.body.appendChild(el('p', { class: 'admin-svc-note', text: x('loading') }));
            const ok = await load();
            if (kit.stale()) return;
            if (ok) draw(); else kit.body.replaceChildren();
        })();
    }

    // =========================================================================================================================================================
    // Soporte de Mi cartera: aquí, y SOLO aquí, se restablece el PIN de una persona que lo perdió (soporte de SGN, nunca un negocio); y se abre o cierra la verificación del celular.
    // =========================================================================================================================================================
    function renderSupport(kit) {
        const { tt, x, h: el, whenText } = kit;
        const API = '/api/admin/wallet-support';
        const TABLE_KEY = 'soporte-mi-cartera';
        const SEARCH = ['person', 'state', 'agent', 'createdAt', 'expiresAt', 'usedAt'];
        const state = { canReset: false, hours: 24, perDay: 3, resets: [], found: null, person: null, pending: null, used24: 0, verify: null, search: '', tab: 'pin', canTickets: false, ticketsOpen: 0, scope: 'open', tickets: [], ticketSearch: '' };
        const TICKETS_KEY = 'solicitudes-mi-cartera';
        const TICKET_SEARCH = ['person', 'impact', 'where', 'state', 'createdAt', 'lastSgnAt'];
        const TICKET_STATES = ['received', 'review', 'working', 'confirm', 'closed'];
        const TICKET_IMPACTS = ['blocked', 'trouble', 'annoying', 'question'];
        const TICKET_TONE = { received: 'warn', review: 'warn', working: 'warn', confirm: 'good', closed: 'mute' };
        const RESET_TONE = { pending: 'warn', used: 'good', closed: 'mute', expired: 'mute' };
        // Un error del servidor con su explicación en el idioma de la pantalla (el servidor manda un código; el texto sale de aquí).
        function explain(err) {
            const code = err.body && err.body.code;
            const key = `admin.walletErr_${code}`;
            const text = tt(key);
            if (code && text !== key) return text;
            if (err.status === 403) return tt('admin.walletErr_NO_ACCESS');
            if (err.status === 429) return tt('admin.walletErr_RATE_LIMIT');
            return tt('admin.walletErr_default');
        }
        // Los elementos que NO se rehacen en cada dibujo (así no se pierde lo escrito ni lo marcado): el celular, la persona encontrada y la búsqueda del historial.
        const phoneInput = el('input', { type: 'tel', inputmode: 'numeric', class: 'amc-search', maxlength: 24, autocomplete: 'off', 'aria-label': tt('admin.walletPhoneLabel') });
        phoneInput.addEventListener('input', () => { phoneInput.value = phoneInput.value.replace(/[^\d\s-]/g, ''); }); // solo números (se aceptan espacios y guiones al pegar)
        phoneInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); search(); } });
        const personHost = el('div', { class: 'amc-person', role: 'status', hidden: true });
        let historyHost = null;
        const searchBox = kit.searchBox(() => { state.search = searchBox.value; if (historyHost) kit.applySearch(historyHost, state.search); });
        let searchBtn = null;
        let ticketsHost = null;
        const ticketSearchBox = kit.searchBox(() => { state.ticketSearch = ticketSearchBox.value; if (ticketsHost) kit.applySearch(ticketsHost, state.ticketSearch); });

        async function load() {
            try {
                const out = await kit.call('GET', API);
                state.canTickets = !!out.canTickets; state.ticketsOpen = Number(out.ticketsOpen) || 0; state.canReset = !!out.canReset; state.hours = out.hours || 24; state.perDay = out.perDay || 3; state.resets = out.resets || []; state.verify = out.verify || null;
                kit.banner('');
            } catch (err) { kit.banner(err.status === 403 ? x('noAccess') : explain(err)); return false; }
            return true;
        }


        // ---- la pestaña «Solicitudes» (lo que las personas piden desde su app: Cuenta › Ayuda y soporte) ----
        const stateText = (st) => tt(`admin.walletTkState_${TICKET_STATES.includes(st) ? st : 'received'}`);
        const impactText = (k) => tt(`admin.walletTkImpact_${TICKET_IMPACTS.includes(k) ? k : 'question'}`);
        async function loadTickets() {
            if (!state.canTickets) { state.tickets = []; return; }
            try {
                const out = await kit.call('GET', `${API}/tickets?scope=${state.scope === 'all' ? 'all' : 'open'}`);
                state.tickets = out.tickets || []; state.ticketsOpen = Number(out.open) || 0;
                kit.banner('');
            } catch (err) { state.tickets = []; kit.banner(explain(err)); }
        }
        // La solicitud completa en una ventana: lo que escribió la persona, sus capturas, la conversación y la respuesta de soporte.
        async function openTicket(id) {
            let ticket;
            try { ticket = (await kit.call('GET', `${API}/tickets/${id}`)).ticket; } catch (err) { kit.banner(explain(err)); return; }
            const panel = el('div', { class: 'amc-tk' });
            const errorEl = el('div', { class: 'admin-error', role: 'alert', hidden: true });
            const m = kit.modal(panel, {});
            const reply = el('textarea', { id: 'amc-tk-reply', rows: 4, maxlength: 1000 });
            const stateSel = el('select', { id: 'amc-tk-state' }, TICKET_STATES.map((st) => el('option', { value: st, text: stateText(st) })));
            const send = el('button', { type: 'button', class: 'btn', text: tt('admin.walletTkSend') });
            // Las capturas se piden con la sesión (igual que todo lo demás de esta pantalla) y se muestran incrustadas: no dependen de cómo el aparato mande las cookies a otro sitio.
            const shots = () => (ticket.files || []).map((f) => {
                const img = el('img', { alt: tt('admin.walletTkShot') });
                fetch(kit.fileUrl(`${API}/tickets/${ticket.id}/files/${f.id}`), { credentials: 'include' })
                    .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('shot'))))
                    .then((blob) => new Promise((done) => { const rd = new FileReader(); rd.onload = () => done(rd.result); rd.readAsDataURL(blob); }))
                    .then((url) => { img.src = url; })
                    .catch(() => { img.hidden = true; });
                return el('div', { class: 'amc-tk-shot' }, img);
            });
            const talk = () => (ticket.messages || []).map((msg) => {
                if (msg.kind === 'event') return el('p', { class: 'amc-tk-ev' }, tt(msg.body === 'reopened' ? 'admin.walletTkEvReopened' : 'admin.walletTkEvResolved'), ' ', el('small', { text: whenText(msg.at) }));
                const sgn = msg.kind === 'sgn';
                return el('div', { class: `amc-tk-msg${sgn ? ' sgn' : ''}` }, el('b', { text: sgn ? (msg.agent || tt('admin.walletTkSgn')) : tt('admin.walletTkPersonSays') }), el('p', { text: msg.body }), el('small', { text: whenText(msg.at) }));
            });
            const draw = () => {
                const closed = ticket.status === 'closed';
                const facts = [
                    `${tt('admin.walletTkWho')}: ${[ticket.name, ticket.phoneMasked].filter(Boolean).join(' · ')}`,
                    `${tt('admin.walletTkImpactLabel')}: ${impactText(ticket.impact)}`,
                    ticket.where ? `${tt('admin.walletTkWhere')}: ${ticket.where}` : null,
                    `${tt('admin.walletTkReceived')}: ${whenText(ticket.createdAt)}`,
                    `${tt('admin.walletTkStatus')}: ${stateText(ticket.status)}${closed ? ` · ${tt(ticket.closedBy === 'person' ? 'admin.walletTkClosedByPerson' : 'admin.walletTkClosedBySgn')}` : ''}`,
                ].filter(Boolean);
                stateSel.value = ticket.status; reply.value = '';
                const photos = shots();
                const talkNodes = talk();
                panel.replaceChildren(...[
                    el('h3', { text: tt('admin.walletTkTitle', { id: ticket.id }) }),
                    el('ul', { class: 'amc-facts' }, facts.map((f) => el('li', { text: f }))),
                    el('h4', { class: 'amc-tk-h', text: tt('admin.walletTkText') }), el('p', { class: 'amc-tk-body', text: ticket.text }),
                    photos.length ? [el('h4', { class: 'amc-tk-h', text: tt('admin.walletTkShots') }), el('div', { class: 'amc-tk-shots' }, photos)] : null,
                    el('h4', { class: 'amc-tk-h', text: tt('admin.walletTkTalk') }), talkNodes.length ? talkNodes : el('p', { class: 'admin-svc-note', text: tt('admin.walletTkNoTalk') }),
                    el('div', { class: 'amc-field' }, el('label', { for: 'amc-tk-reply', text: tt('admin.walletTkReplyLabel') }), reply),
                    el('div', { class: 'amc-field' }, el('label', { for: 'amc-tk-state', text: tt('admin.walletTkStateLabel') }), stateSel),
                    el('p', { class: 'admin-svc-note', text: tt('admin.walletTkWarn') }),
                    errorEl,
                    el('div', { class: 'amc-actions' }, el('button', { type: 'button', class: 'btn btn-secondary', text: tt('admin.walletTkCloseWin'), onclick: m.close }), send)].flat(Infinity).filter(Boolean));
            };
            send.addEventListener('click', async () => {
                if (kit.offline(errorEl)) return;
                const body = reply.value.trim(); const status = stateSel.value;
                if (!body && status === ticket.status) { errorEl.textContent = tt('admin.walletTkNeedSomething'); errorEl.hidden = false; return; }
                send.disabled = true; errorEl.hidden = true;
                try {
                    const out = await kit.call('POST', `${API}/tickets/${ticket.id}/reply`, { ...(body ? { body } : {}), ...(status !== ticket.status ? { status } : {}) });
                    ticket = out.ticket; state.ticketsOpen = Number(out.open) || 0;
                    kit.toast('admin.walletTkSentToast');
                    await loadTickets();
                    draw();
                } catch (err) { errorEl.textContent = explain(err); errorEl.hidden = false; }
                send.disabled = false;
            });
            draw();
        }
        function ticketCard(r) {
            const cols = { person: [r.name, r.phoneMasked].filter(Boolean).join(' · ') || tt('admin.walletPersonCell', { id: r.personId }), impact: impactText(r.impact), where: r.where, state: stateText(r.status), createdAt: whenText(r.createdAt), lastSgnAt: r.lastSgnAt ? whenText(r.lastSgnAt) : '' };
            return kit.recordCard({
                title: cols.person, chip: cols.state, tone: TICKET_TONE[r.status],
                rows: [[tt('main.colTkImpact'), cols.impact], [tt('main.colTkWhere'), cols.where], [tt('main.colTkCreated'), cols.createdAt], [tt('main.colTkLastReply'), cols.lastSgnAt]],
                sys: kit.systemRows(r.createdAt, 'menu.saasWalletSupport'),
                hay: TICKET_SEARCH.map((c) => cols[c]).join(' '),
                actions: [kit.actionButton(tt('admin.walletTkOpen'), state.canTickets, true, tt('admin.walletTicketsLocked'), () => openTicket(r.id)), kit.historyButton(TICKETS_KEY, r.id)],
            });
        }
        function drawTickets() {
            kit.body.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.walletTicketsNote') }));
            if (!state.canTickets) { kit.body.appendChild(kit.lockedNote(tt('admin.walletTicketsLocked'))); return; }
            const scope = el('select', { id: 'amc-tk-scope', 'aria-label': tt('admin.walletTicketsScope') }, [['open', tt('admin.walletTicketsScopeOpen')], ['all', tt('admin.walletTicketsScopeAll')]].map(([v, label]) => el('option', { value: v, text: label })));
            scope.value = state.scope;
            scope.addEventListener('change', async () => { state.scope = scope.value === 'all' ? 'all' : 'open'; await loadTickets(); if (!kit.stale()) draw(); });
            ticketsHost = el('div', { class: 'amc-list' });
            if (!state.tickets.length) ticketsHost.appendChild(kit.emptyNote());
            state.tickets.forEach((r) => ticketsHost.appendChild(ticketCard(r)));
            kit.body.append(el('label', { class: 'admin-svc-field' }, el('span', { text: tt('admin.walletTicketsScope') }), scope), ticketSearchBox, ticketsHost);
            kit.applySearch(ticketsHost, state.ticketSearch);
        }

        // ---- la persona encontrada ----
        function syncGenerate() {
            const btn = personHost.querySelector('[data-role="generate"]'); const check = personHost.querySelector('[data-role="identity"]');
            if (btn && check) btn.disabled = !state.canReset || !check.checked || kit.busy;
        }
        function drawPerson() {
            personHost.replaceChildren();
            if (state.found === null) { personHost.hidden = true; return; }
            personHost.hidden = false;
            if (state.found === false) { personHost.appendChild(el('p', { class: 'admin-svc-note', text: tt('admin.walletNotFound') })); return; }
            const p = state.person;
            const facts = [tt('admin.walletFactServices', { n: p.services })];
            if (p.lastLoginAt) facts.push(tt('admin.walletFactLastLogin', { date: whenText(p.lastLoginAt) }));
            if (p.locked) facts.push(tt('admin.walletFactLocked'));
            if (p.mustChangePin) facts.push(tt('admin.walletFactMustChange'));
            if (state.pending && state.pending.state === 'pending') facts.push(tt('admin.walletFactPending', { date: whenText(state.pending.expiresAt) }));
            facts.push(tt('admin.walletFactResets', { n: state.used24, max: state.perDay }));
            const atLimit = state.used24 >= state.perDay;
            const check = el('input', { type: 'checkbox', 'data-role': 'identity', disabled: atLimit });
            check.addEventListener('change', syncGenerate);
            const generateBtn = el('button', { type: 'button', class: 'btn', 'data-role': 'generate', text: tt('admin.walletGenerate'), disabled: true, onclick: generate });
            personHost.appendChild(el('section', { class: 'admin-svc-card' },
                el('div', { class: 'amc-rec-head' }, el('strong', { class: 'amc-rec-title', text: p.name }), el('span', { class: 'admin-svc-badge amc-chip', text: p.phoneMasked })),
                el('ul', { class: 'amc-facts' }, facts.map((f) => el('li', { text: f }))),
                atLimit ? el('div', { class: 'admin-error', role: 'alert', text: tt('admin.walletErr_TOO_MANY_RESETS') }) : null,
                el('label', { class: 'amc-field amc-check' }, check, el('span', { text: tt('admin.walletIdentity') })),
                el('p', { class: 'admin-svc-note', text: tt('admin.walletIdentityHint') }),
                generateBtn));
            syncGenerate();
        }
        async function search() {
            const phone = phoneInput.value.replace(/\D+/g, '');
            kit.banner('');
            state.found = null; state.person = null; state.pending = null; drawPerson();
            if (kit.offline()) return;
            if (phone.length < 8) { kit.banner(tt('admin.walletErr_PHONE')); return; }
            await kit.run(async () => {
                if (searchBtn) searchBtn.disabled = true;
                try {
                    const out = await kit.call('POST', `${API}/lookup`, { phone });
                    state.found = !!out.found;
                    if (out.found) { state.person = out.person; state.pending = out.pending || null; state.used24 = out.resetsLast24h || 0; }
                    drawPerson();
                } catch (err) { kit.banner(explain(err)); }
                if (searchBtn) searchBtn.disabled = !state.canReset;
            });
        }
        // El PIN temporal se enseña UNA vez; al cerrar la ventana se borra de la pantalla y de la memoria de esta página.
        function showPin(out) {
            let pin = out.pin;
            const valueEl = el('div', { class: 'amc-pin', 'aria-live': 'polite', text: pin });
            const copy = el('button', { type: 'button', class: 'btn btn-secondary', text: tt('admin.walletPinCopy') });
            const done = el('button', { type: 'button', class: 'btn', text: tt('admin.walletPinDone') });
            const m = kit.modal([
                el('h3', { text: tt('admin.walletPinTitle', { name: out.person.name }) }),
                el('p', { class: 'amc-note', text: tt('admin.walletPinNote', { hours: out.hours, date: whenText(out.expiresAt) }) }),
                valueEl,
                el('p', { class: 'admin-svc-note', text: tt('admin.walletPinOnce') }),
                el('div', { class: 'amc-actions' }, copy, done),
            ], { escape: false, backdrop: false });
            copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(pin); kit.toast('admin.walletPinCopied'); } catch { /* sin portapapeles: el PIN está a la vista */ } });
            done.addEventListener('click', () => { pin = ''; valueEl.textContent = ''; m.close(); });
            done.focus();
        }
        async function generate() {
            const check = personHost.querySelector('[data-role="identity"]');
            if (!state.person || !check || !check.checked || kit.busy || kit.offline()) return;
            const ok = await kit.confirm(tt('admin.walletConfirmTitle'), tt('admin.walletConfirmText', { name: state.person.name, hours: state.hours }), tt('admin.walletGenerate'), tt('admin.walletCancel'));
            if (!ok || kit.stale()) return;
            kit.banner('');
            await kit.run(async () => {
                syncGenerate();
                try {
                    const out = await kit.call('POST', `${API}/reset`, { personId: state.person.id, identityChecked: check.checked === true });
                    state.found = null; state.person = null; state.pending = null;
                    phoneInput.value = '';
                    drawPerson();
                    showPin(out);
                    kit.toast('admin.walletGenerated');
                    await load();
                    if (!kit.stale()) draw();
                } catch (err) { kit.banner(explain(err)); }
            });
            syncGenerate();
        }

        // ---- la verificación del celular: el interruptor, el proveedor de mensajes y totales anónimos ----
        async function toggleVerify() {
            const v = state.verify;
            if (!v || !v.canToggle || kit.busy || kit.offline()) return;
            const opening = !v.enabled;
            const text = opening ? tt(v.provider && v.provider.ready ? 'admin.walletVerifyConfirmOpenText' : 'admin.walletVerifyConfirmOpenNoProvider') : tt('admin.walletVerifyConfirmCloseText');
            const ok = await kit.confirm(tt(opening ? 'admin.walletVerifyConfirmOpenTitle' : 'admin.walletVerifyConfirmCloseTitle'), text, tt(opening ? 'admin.walletVerifyOpen' : 'admin.walletVerifyClose'), tt('admin.walletCancel'));
            if (!ok || kit.stale()) return;
            kit.banner('');
            await kit.run(async () => {
                try {
                    const out = await kit.call('PUT', `${API}/verify`, { enabled: opening });
                    state.verify = out.verify;
                    kit.toast(state.verify.enabled ? 'admin.walletVerifyOpened' : 'admin.walletVerifyClosed');
                    await load();
                } catch (err) { kit.banner(explain(err)); }
            });
            if (!kit.stale()) draw();
        }
        function verifyCards() {
            const v = state.verify;
            if (!v) return [];
            const p = v.provider || {};
            const tot = v.totals || {};
            const providerText = p.ready ? (p.testOnly ? tt('admin.walletVerifyProviderTest') : tt('admin.walletVerifyProviderReady', { name: p.name })) : tt('admin.walletVerifyProviderNone');
            const totals = kit.card(tt('admin.walletVerifyTotalsTitle'));
            totals.appendChild(el('ul', { class: 'amc-facts' }, [['walletVerifyTotalPeople', tot.people], ['walletVerifyTotalVerified', tot.verified], ['walletVerifyTotalDay', tot.sentDay], ['walletVerifyTotalMonth', tot.sentMonth]]
                .map(([key, n]) => el('li', {}, `${tt(`admin.${key}`)}: `, el('strong', { text: String(Number(n) || 0) })))));
            return [
                kit.switchCard({
                    title: tt('admin.walletVerifyTitle'), text: tt('admin.walletVerifyText'), enabled: !!v.enabled, canToggle: !!v.canToggle,
                    stateOpen: tt('admin.walletVerifyStateOpen'), stateClosed: tt('admin.walletVerifyStateClosed'), btnToOpen: tt('admin.walletVerifyOpen'), btnToClose: tt('admin.walletVerifyClose'), lockedText: tt('admin.walletVerifyLocked'), onToggle: toggleVerify,
                }),
                kit.card(tt('admin.walletVerifyProvider'), providerText),
                totals,
            ];
        }

        // ---- el historial de restablecimientos ----
        function resetCard(r) {
            const cols = { person: tt('admin.walletPersonCell', { id: r.personId }), state: tt(`admin.walletState_${r.state}`), agent: r.agent, createdAt: whenText(r.createdAt), expiresAt: whenText(r.expiresAt), usedAt: r.usedAt ? whenText(r.usedAt) : '' };
            return kit.recordCard({
                title: cols.person, chip: cols.state, tone: RESET_TONE[r.state],
                rows: [[tt('main.colWalletSoporte'), cols.agent], [tt('main.colWalletGenerado'), cols.createdAt], [tt('main.colWalletVence'), cols.expiresAt], [tt('main.colWalletUsado'), cols.usedAt]],
                sys: kit.systemRows(r.createdAt, 'menu.saasWalletSupport'),
                hay: SEARCH.map((c) => cols[c]).join(' '),
                actions: [kit.historyButton(TABLE_KEY, r.id)],
            });
        }
        function draw() {
            kit.body.replaceChildren();
            kit.body.appendChild(el('p', { class: 'admin-subtitle', text: tt('admin.walletSubtitle') }));
            kit.body.appendChild(kit.tabs([{ id: 'pin', label: tt('admin.walletTabPin') }, { id: 'tickets', label: tt('admin.walletTabTickets'), count: state.ticketsOpen }], state.tab, async (id) => {
                if (id === state.tab) return;
                state.tab = id;
                if (id === 'tickets') await loadTickets();
                if (!kit.stale()) draw();
            }));
            if (state.tab === 'tickets') { drawTickets(); return; }
            searchBtn = el('button', { type: 'button', class: 'btn', text: tt('admin.walletSearch'), disabled: !state.canReset, onclick: search });
            const lookup = kit.card(null);
            lookup.append(el('label', { class: 'admin-svc-field' }, el('span', { text: tt('admin.walletPhoneLabel') }), phoneInput), searchBtn);
            if (!state.canReset) lookup.appendChild(kit.lockedNote(tt('admin.walletLocked')));
            phoneInput.disabled = !state.canReset;
            kit.body.append(lookup, personHost);
            historyHost = el('div', { class: 'amc-list' });
            if (!state.resets.length) historyHost.appendChild(kit.emptyNote());
            state.resets.forEach((r) => historyHost.appendChild(resetCard(r)));
            kit.body.append(el('h3', { class: 'amc-sub', text: tt('admin.walletHistoryTitle') }), searchBox, historyHost);
            kit.applySearch(historyHost, state.search);
            kit.body.append(...verifyCards());
            // la persona encontrada (personHost) no se rehace aquí: conserva lo que ya se marcó
        }

        (async function init() {
            kit.body.appendChild(el('p', { class: 'admin-svc-note', text: x('loading') }));
            const ok = await load();
            if (kit.stale()) return;
            if (ok) draw(); else kit.body.replaceChildren();
        })();
    }

    // El ayudante de AppAdminInicio.js llama a esto con el id de la pantalla (el del catálogo de SaaS) y su contexto: { t, simpleConfirm, apiUrl, showToast, isStale, historyLoader, openHistory }.
    function render(container, screenId, ctx) {
        const kit = makeKit(container, ctx);
        if (screenId === 'saas-invest-offers') renderOffers(kit);
        else if (screenId === 'saas-loans') renderLoans(kit);
        else if (screenId === 'saas-wallet-support') renderSupport(kit);
    }

    window.AppAdminMiCartera = { SERVICES, EXTRA, render };
})();
