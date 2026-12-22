// ---------------------------------------------------------------------------
// App móvil · Panel Admin · pantallas de SGN (SaaS) de «Mi cartera de servicios» que la Web ya tiene: Adelanto de quincena, Facturas para personas, Aprender en Mi cartera, Espacios compartidos, Finanzas personales, Notas y Conecta.
// Archivo PROPIO de la App (no entra en la lista de sync-web-assets.js). UNA sola pantalla genérica que se configura con una descripción por servicio (SERVICES): hacen lo mismo que la de la Web,
// con las MISMAS rutas (/api/admin/advance|invoices|learn|spaces), los MISMOS permisos (cada acción pide su hoja del árbol de Equipo SaaS; el servidor la vuelve a revisar), los MISMOS campos, topes
// y mensajes (las claves admin.adv*/inv*/learn*/spaces* son las de la Web). Lo que NO hay aquí a propósito:
//   · Sin internet NO se puede abrir/cerrar un interruptor ni cambiar un tope: son valores GLOBALES de todos los negocios y una orden vieja guardada en la cola podría pisar un cambio más nuevo de otra
//     persona de SGN. La pantalla lo dice y no manda nada (decisión pendiente de Daniel). Las rutas no cambian: reintentar el mismo valor es seguro (poner lo mismo dos veces no cambia ni anota nada más).
//   · La tabla «totales anónimos por mes» se ve como tarjetas por mes (en el celular una rejilla de 13 columnas de Control Interno no cabe); los números son los mismos que manda el servidor.
// SGN solo ve cuentas y totales: nunca personas ni montos.
// ---------------------------------------------------------------------------
(function () {
    const MONTH_COLS = {
        'saas-spaces': [['spaces', 'main.colSpacesSpaces'], ['people', 'main.colSpacesPeople'], ['expenses', 'main.colSpacesExpenses'], ['payments', 'main.colSpacesPayments']],
        'saas-invoices': [['people', 'main.colInvPeople'], ['entities', 'main.colInvEntities'], ['expenses', 'main.colInvExpenses'], ['open', 'main.colInvOpen'], ['overdue', 'main.colInvOverdue'],
            ['invoiced', 'main.colInvInvoiced'], ['problem', 'main.colInvProblem'], ['noInvoice', 'main.colInvNoInvoice'], ['files', 'main.colInvFiles'], ['size', 'main.colInvSize']],
        'saas-learn': [['businesses', 'main.colLearnBusinesses'], ['videos', 'main.colLearnVideosCount'], ['people', 'main.colLearnPeople'], ['views', 'main.colLearnViews']],
        'saas-finance': [['people', 'main.colFinPeople'], ['movements', 'main.colFinMovements'], ['receipts', 'main.colFinReceipts'], ['goals', 'main.colFinGoals']],
        'saas-notes': [['people', 'main.colNotesPeople'], ['notes', 'main.colNotesNotes'], ['cats', 'main.colNotesCats']],
        'saas-connect': [['threads', 'main.colConnectThreads'], ['messages', 'main.colConnectMessages'], ['announcements', 'main.colConnectAnnouncements']],
    };
    const megabytes = (bytes) => (Number(bytes || 0) / 1048576).toFixed(2);

    // Una descripción por servicio. `fields`: cada campo del formulario (el de la Web): name = el campo que manda la ruta; label = clave i18n (con {max}/{min}); range = [mínimo, máximo].
    const SERVICES = {
        'saas-advance': {
            prefix: 'adv', api: '/api/admin/advance', tableKey: 'adelanto-quincena', menuKey: 'menu.saasAdvance', icon: 'bx-wallet', settingsPath: 'settings', canKey: 'settings', kind: 'advance',
        },
        'saas-invoices': {
            prefix: 'inv', api: '/api/admin/invoices', tableKey: 'facturas-personas', menuKey: 'menu.saasInvoices', icon: 'bx-receipt', settingsPath: 'limits', canKey: 'limits', kind: 'limits', digits: 5,
            fields: (lim) => [
                { name: 'maxEntities', labelKey: 'admin.invF_entities', params: { max: lim.maxEntitiesCeil }, range: [1, lim.maxEntitiesCeil] },
                { name: 'maxPerMonth', labelKey: 'admin.invF_month', params: { max: lim.maxPerMonthCeil }, range: [1, lim.maxPerMonthCeil] },
                { name: 'maxRules', labelKey: 'admin.invF_rules', params: { max: lim.maxRulesCeil }, range: [1, lim.maxRulesCeil] },
            ],
        },
        'saas-learn': {
            prefix: 'learn', api: '/api/admin/learn', tableKey: 'aprender-mi-cartera', menuKey: 'menu.saasLearn', icon: 'bx-play-circle', settingsPath: 'limits', canKey: 'limits', kind: 'limits', digits: 4,
            fields: (lim) => [{ name: 'maxVideos', labelKey: 'admin.learnF_videos', params: { max: lim.maxVideosCeil }, range: [1, lim.maxVideosCeil] }],
        },
        'saas-spaces': {
            prefix: 'spaces', api: '/api/admin/spaces', tableKey: 'espacios-mi-cartera', menuKey: 'menu.saasSpaces', icon: 'bx-group', settingsPath: 'limits', canKey: 'limits', kind: 'limits', digits: 2,
            fields: (lim) => [
                { name: 'maxSpaces', labelKey: 'admin.spacesF_spaces', params: { max: lim.maxSpacesCeil }, range: [1, lim.maxSpacesCeil] },
                { name: 'maxMembers', labelKey: 'admin.spacesF_members', params: { min: lim.maxMembersFloor, max: lim.maxMembersCeil }, range: [lim.maxMembersFloor, lim.maxMembersCeil] },
            ],
        },
        // Finanzas personales (Servicios generales, 2026-12-13): SOLO el interruptor global y los totales anónimos por mes (no tiene topes); además dice si el Aviso de privacidad ya está publicado.
        'saas-finance': {
            prefix: 'fin', api: '/api/admin/finance', tableKey: 'finanzas-mi-cartera', menuKey: 'menu.saasFinance', icon: 'bx-pie-chart-alt-2', kind: 'switch',
        },
        // Conecta (Daniel, 2026-12-19; Conecta pieza 1): igual que Notas, SOLO el interruptor global y los totales anónimos por mes (conversaciones nuevas y mensajes; sin topes). `keyWarn`: ABRIR exige la llave de cifrado
        // CONNECT_ENC_KEY en el servidor (el GET trae keyReady/keyState): sin ella el botón de abrir va deshabilitado y la pantalla lo avisa, igual que la de la Web; el servidor además contesta 409 y se explica con admin.connectErr_*.
        'saas-connect': {
            prefix: 'connect', api: '/api/admin/connect', tableKey: 'conecta-mi-cartera', menuKey: 'menu.saasConnect', icon: 'bx-conversation', kind: 'switch', totals: 'admin.connectTotals3', keyWarn: true, annCap: true, people: true, // 2026-12-21 (pieza 2): además, el TOPE de comunicados por mes y por negocio (sin cifra de fábrica; botón «Definir el tope de comunicados» = hoja tabla::a1) y la columna «Comunicados»

        },
        // Notas en Mi cartera (Daniel, 2026-12-18; espejo en la App 1, 2026-12-19): igual que Finanzas, SOLO el interruptor global y los totales anónimos por mes (sin topes: no hay tope de cantidad de notas ni de categorías).
        // `totals`: además de la tabla, la línea «En total: N personas, N notas, N categorías y N notas con lista» que también trae la pantalla de la Web (admin.notesTotals).
        'saas-notes': {
            prefix: 'notes', api: '/api/admin/notes', tableKey: 'notas-mi-cartera', menuKey: 'menu.saasNotes', icon: 'bx-note', kind: 'switch', totals: 'admin.notesTotals', share: { stateKey: 'shareEnabled', path: '/share-switch', canKey: 'share', prefix: 'notesShare' }, // 2026-12-19: además de abrir o cerrar Notas, un segundo interruptor «Compartir notas» (apagado de fábrica)
        },
    };

    // Textos que solo existen en la App (no hay clave en la Web): así no se toca el i18n compartido.
    const EXTRA = {
        es: { offline: 'Sin conexión. Este cambio vale para todos los negocios: conéctate para hacerlo (no se guarda para después).', loading: 'Cargando…', noAccess: 'No tienes acceso a esta pantalla.', total: 'Total', noMonths: 'Aún no hay datos.', retry: 'Reintentar' },
        en: { offline: 'No connection. This change applies to every business: connect to make it (it is not saved for later).', loading: 'Loading…', noAccess: 'You do not have access to this screen.', total: 'Total', noMonths: 'No data yet.', retry: 'Retry' },
    };

    function render(container, serviceId, ctx) {
        const svc = SERVICES[serviceId];
        const { t, simpleConfirm, apiUrl, showToast, isStale, historyLoader, openHistory } = ctx;
        const lang = (localStorage.getItem('lang') || 'es').startsWith('en') ? 'en' : 'es';
        const x = (key) => EXTRA[lang][key];
        const p = svc.prefix;
        const tt = (key, params) => t(key, params || {});
        const locale = lang === 'en' ? 'en-US' : 'es-MX';
        const state = { enabled: false, peopleEnabled: false, keyReady: true, keyState: 'ok', shareEnabled: false, investEnabled: false, can: {}, limits: {}, settings: {}, ranges: null, defaults: {}, counts: {}, total: null, months: [], privacy: null, loaded: false, reports: [], repCounts: { total: 0, open: 0 }, repLoaded: false };
        let busy = false;

        container.innerHTML = '';
        const root = document.createElement('div');
        root.className = 'admin-svc';
        container.appendChild(root);

        async function call(method, path, body) {
            const res = await fetch(apiUrl(path), { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
            return out;
        }
        // Un error del servidor con su explicación en el idioma de la pantalla (las mismas claves de la Web).
        function explain(err) {
            const code = err.body && err.body.code;
            if (err.status === 429 || code === 'RATE_LIMIT') return tt(`admin.${p}Err_RATE_LIMIT`);
            if (err.status === 403) return tt(`admin.${p}Err_FORBIDDEN`);
            const key = `admin.${p}Err_${code}`;
            const text = tt(key);
            return text === key ? tt(`admin.${p}Err_default`) : text;
        }
        const monthText = (month) => {
            const m = /^(\d{4})-(\d{2})$/.exec(month || '');
            return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }) : String(month || '—');
        };
        const money = (n) => `$${Number(n).toLocaleString(locale)}`;

        function take(out) {
            if (out.enabled !== undefined) state.enabled = !!out.enabled;
            if (out.annCap !== undefined) state.annCap = out.annCap || null; // Conecta: tope de comunicados por mes (null = sin tope)
            if (out.peopleEnabled !== undefined) state.peopleEnabled = !!out.peopleEnabled; // Conecta (lote 4): el interruptor propio del chat entre personas
            if (out.keyReady !== undefined) { state.keyReady = !!out.keyReady; state.keyState = out.keyState || (state.keyReady ? 'ok' : 'missing'); } // Conecta: la llave de cifrado del servidor
            if (out.investEnabled !== undefined) state.investEnabled = !!out.investEnabled;
            if (out.shareEnabled !== undefined) state.shareEnabled = !!out.shareEnabled;
            if (out.can) state.can = out.can;
            if (out.limits) state.limits = { ...state.limits, ...out.limits };
            if (out.settings) state.settings = out.settings;
            if (out.ranges) state.ranges = out.ranges;
            if (out.defaults) state.defaults = out.defaults;
            if (out.counts) state.counts = out.counts;
            if (out.total) state.total = out.total;
            if (out.months) state.months = out.months;
            if (out.privacy) state.privacy = out.privacy;
        }

        function banner(message, kind) {
            let el = root.querySelector('.admin-svc-msg');
            if (!el) { el = document.createElement('div'); el.className = 'admin-svc-msg'; el.setAttribute('role', 'alert'); root.insertBefore(el, root.firstChild); }
            el.textContent = message || '';
            el.hidden = !message;
            el.dataset.kind = kind || 'error';
        }
        const offlineBlocked = () => { if (navigator.onLine === false) { banner(x('offline')); return true; } return false; };

        function card(titleText, bodyText) {
            const box = document.createElement('section');
            box.className = 'admin-svc-card';
            const h = document.createElement('h3');
            h.textContent = titleText;
            box.appendChild(h);
            if (bodyText) { const para = document.createElement('p'); para.className = 'admin-svc-note'; para.textContent = bodyText; box.appendChild(para); }
            return box;
        }
        function lockedNote(text) {
            const el = document.createElement('p');
            el.className = 'admin-svc-locked';
            el.innerHTML = '<i class="bx bx-lock-alt" aria-hidden="true"></i> ';
            el.appendChild(document.createTextNode(text));
            return el;
        }

        function draw() {
            const keepMsg = root.querySelector('.admin-svc-msg');
            const msgText = keepMsg ? keepMsg.textContent : '';
            const msgKind = keepMsg ? keepMsg.dataset.kind : 'error';
            root.innerHTML = '';
            banner(msgText, msgKind);

            const sub = document.createElement('p');
            sub.className = 'admin-subtitle';
            sub.textContent = tt(`admin.${p}Subtitle`);
            root.appendChild(sub);
            if (!state.loaded) return;

            // --- el interruptor global (apagado por omisión) ---
            const sw = card(tt(`admin.${p}SwitchTitle`), tt(`admin.${p}SwitchText`));
            const stateRow = document.createElement('p');
            const badge = document.createElement('span');
            badge.className = `admin-svc-badge${state.enabled ? ' on' : ''}`;
            badge.textContent = tt(`admin.${p}${state.enabled ? 'Open' : 'Closed'}`);
            stateRow.appendChild(badge);
            sw.appendChild(stateRow);
            const swBtn = document.createElement('button');
            swBtn.type = 'button';
            swBtn.className = 'btn';
            swBtn.textContent = tt(`admin.${p}${state.enabled ? 'CloseBtn' : 'OpenBtn'}`);
            // Conecta: sin la llave de cifrado buena en el servidor no se puede ABRIR (cerrar siempre se puede); el servidor también lo rechaza con 409
            const keyBlocks = svc.keyWarn && !state.enabled && !state.keyReady;
            swBtn.disabled = !state.can.toggle || busy || keyBlocks;
            swBtn.addEventListener('click', toggleSwitch);
            sw.appendChild(swBtn);
            if (!state.can.toggle) sw.appendChild(lockedNote(tt(`admin.${p}SwitchLocked`)));
            if (svc.keyWarn && !state.keyReady) sw.appendChild(lockedNote(`${tt(state.keyState === 'bad' ? 'admin.connectKeyBad' : 'admin.connectKeyMissing')}${state.enabled ? ` ${tt('admin.connectKeyOpenNote')}` : ''}`));
            if (svc.kind === 'advance' && !state.investEnabled) sw.appendChild(lockedNote(tt('admin.advInvestOff')));
            // Finanzas personales: dice si el Aviso de privacidad ya está publicado (solo informa; abrir sigue siendo decisión de quien tiene el botón)
            if (svc.kind === 'switch' && state.privacy) {
                const privacy = document.createElement('p');
                privacy.className = 'admin-svc-note';
                privacy.textContent = tt(state.privacy.published ? 'admin.finPrivacyOk' : 'admin.finPrivacyNo', { version: state.privacy.version });
                if (!state.privacy.published) privacy.style.fontWeight = '600';
                sw.appendChild(privacy);
            }
            root.appendChild(sw);

            // --- Conecta (lote 4): el interruptor propio del chat entre personas (apagado por omisión; usa la misma hoja de abrir o cerrar) ---
            if (svc.people) {
                const pc = card(tt('admin.connectPeopleTitle'), tt('admin.connectPeopleText'));
                const pRow = document.createElement('p');
                const pBadge = document.createElement('span');
                pBadge.className = `admin-svc-badge${state.peopleEnabled ? ' on' : ''}`;
                pBadge.textContent = tt(state.peopleEnabled ? 'admin.connectOpen' : 'admin.connectClosed');
                pRow.appendChild(pBadge);
                pc.appendChild(pRow);
                const pBtn = document.createElement('button');
                pBtn.type = 'button'; pBtn.className = 'btn';
                pBtn.textContent = tt(state.peopleEnabled ? 'admin.connectPeopleCloseBtn' : 'admin.connectPeopleOpenBtn');
                pBtn.disabled = !state.can.toggle || busy || (!state.peopleEnabled && !state.keyReady);
                pBtn.addEventListener('click', togglePeople);
                pc.appendChild(pBtn);
                if (!state.can.toggle) pc.appendChild(lockedNote(tt('admin.connectSwitchLocked')));
                root.appendChild(pc);
            }

            // --- Conecta: el tope de comunicados por mes y por negocio (sin cifra de fábrica; lo define SGN) ---
            if (svc.annCap) {
                const capCard = card(tt('admin.connectCapTitle'), tt('admin.connectCapText'));
                const capState = document.createElement('p');
                const capBadge = document.createElement('span');
                capBadge.className = `admin-svc-badge${state.annCap ? ' on' : ''}`;
                capBadge.textContent = state.annCap ? tt('admin.connectCapN', { n: state.annCap }) : tt('admin.connectCapNone');
                capState.appendChild(capBadge);
                capCard.appendChild(capState);
                const capForm = document.createElement('form');
                capForm.className = 'admin-svc-form';
                capForm.noValidate = true;
                const capLabel = document.createElement('label');
                capLabel.className = 'admin-svc-field';
                const capSpan = document.createElement('span');
                capSpan.textContent = tt('admin.connectCapLabel');
                const capInput = document.createElement('input');
                capInput.type = 'number'; capInput.inputMode = 'numeric'; capInput.name = 'cap'; capInput.min = 1; capInput.max = 1000; capInput.step = 1;
                capInput.value = state.annCap || '';
                capInput.disabled = !state.can.cap || busy;
                capLabel.append(capSpan, capInput);
                capForm.appendChild(capLabel);
                const capHint = document.createElement('p');
                capHint.className = 'admin-svc-note';
                capHint.textContent = tt('admin.connectCapHint');
                capForm.appendChild(capHint);
                const capSave = document.createElement('button');
                capSave.type = 'submit'; capSave.className = 'btn';
                capSave.textContent = tt('admin.connectCapSave');
                capSave.disabled = !state.can.cap || busy;
                capForm.appendChild(capSave);
                capForm.addEventListener('submit', (event) => { event.preventDefault(); saveCap(capInput.value.trim()); });
                capCard.appendChild(capForm);
                if (!state.can.cap) capCard.appendChild(lockedNote(tt('admin.connectCapLocked')));
                root.appendChild(capCard);
            }

            // --- Notas: el segundo interruptor «Compartir notas» (apagado por omisión; mismo diseño que el de arriba) ---
            if (svc.share) {
                const sp = svc.share.prefix;
                const shareCard = card(tt(`admin.${sp}Title`), tt(`admin.${sp}Text`));
                const shareRow = document.createElement('p');
                const shareBadge = document.createElement('span');
                shareBadge.className = `admin-svc-badge${state.shareEnabled ? ' on' : ''}`;
                shareBadge.textContent = tt(`admin.${p}${state.shareEnabled ? 'Open' : 'Closed'}`);
                shareRow.appendChild(shareBadge);
                shareCard.appendChild(shareRow);
                const shareBtn = document.createElement('button');
                shareBtn.type = 'button';
                shareBtn.className = 'btn';
                shareBtn.textContent = tt(`admin.${sp}${state.shareEnabled ? 'CloseBtn' : 'OpenBtn'}`);
                shareBtn.disabled = !state.can[svc.share.canKey] || busy;
                shareBtn.addEventListener('click', toggleShare);
                shareCard.appendChild(shareBtn);
                if (!state.can[svc.share.canKey]) shareCard.appendChild(lockedNote(tt(`admin.${sp}Locked`)));
                root.appendChild(shareCard);
            }

            // --- los números: el tope/costo/mínimo (adelanto) o los topes (los demás) ---
            drawSettings();

            // --- cuentas / totales por mes ---
            if (svc.kind === 'advance') {
                const counts = card(tt(svc.menuKey));
                const line = document.createElement('p');
                line.className = 'admin-svc-note';
                line.textContent = tt('admin.advCounts', { workers: state.counts.workers || 0, live: state.counts.live || 0, done: state.counts.deducted || 0 });
                counts.appendChild(line);
                root.appendChild(counts);
            } else {
                drawMonths();
                if (serviceId === 'saas-connect') drawReports();
            }

            const hist = document.createElement('button');
            hist.type = 'button';
            hist.className = 'btn btn-secondary admin-svc-history';
            hist.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i> ';
            hist.appendChild(document.createTextNode(tt(svc.kind === 'advance' ? 'admin.advHistory' : 'main.changeHistoryTitle')));
            hist.addEventListener('click', () => openHistory(tt(svc.kind === 'advance' ? 'admin.advHistory' : 'main.changeHistoryTitle'), historyLoader(svc.tableKey)));
            root.appendChild(hist);
        }

        function drawSettings() {
            if (svc.kind === 'switch') return; // sin topes ni números: solo el interruptor y los totales
            const can = !!state.can[svc.canKey];
            let box;
            let inputs;
            if (svc.kind === 'advance') {
                const s = state.settings; const r = state.ranges;
                if (!r) return;
                box = card(tt('admin.advSettingsTitle'), tt('admin.advSettingsText'));
                inputs = [
                    { name: 'capPct', label: tt('admin.advCapLabel'), value: s.capPct, min: r.capPct[0], max: r.capPct[1], step: 1 },
                    { name: 'costPct', label: tt('admin.advCostLabel'), value: s.costPct, min: r.costPct[0], max: r.costPct[1], step: 'any' },
                    { name: 'minPesos', label: tt('admin.advMinLabel'), value: s.minPesos, min: r.minPesos[0], max: r.minPesos[1], step: r.stepPesos },
                ];
                const d = state.defaults;
                const defs = document.createElement('p');
                defs.className = 'admin-svc-note';
                defs.textContent = tt('admin.advDefaultsLine', { cap: d.capPct, cost: d.costPct, min: money(d.minPesos) });
                box.appendChild(defs);
            } else {
                const lim = state.limits;
                box = card(tt(`admin.${p}LimitsTitle`), tt(`admin.${p}LimitsText`));
                const now = document.createElement('p');
                now.className = 'admin-svc-note admin-svc-now';
                now.textContent = limitsNowText(lim);
                box.appendChild(now);
                inputs = svc.fields(lim).map((f) => ({ name: f.name, label: tt(f.labelKey, f.params), value: lim[f.name], min: f.range[0], max: f.range[1], step: 1 }));
            }
            const form = document.createElement('form');
            form.className = 'admin-svc-form';
            form.noValidate = true;
            inputs.forEach((f) => {
                const label = document.createElement('label');
                label.className = 'admin-svc-field';
                const span = document.createElement('span');
                span.textContent = f.label;
                const input = document.createElement('input');
                input.type = 'number';
                input.inputMode = 'decimal';
                input.name = f.name;
                input.value = f.value == null ? '' : f.value;
                input.min = f.min; input.max = f.max; input.step = f.step;
                input.disabled = !can || busy;
                label.append(span, input);
                form.appendChild(label);
            });
            const save = document.createElement('button');
            save.type = 'submit';
            save.className = 'btn';
            save.textContent = tt(`admin.${p}${svc.kind === 'advance' ? 'Save' : 'LimitsBtn'}`);
            save.disabled = !can || busy;
            if (!can) save.title = tt(`admin.${p}NoLeaf`);
            form.appendChild(save);
            form.addEventListener('submit', (event) => { event.preventDefault(); saveSettings(form, inputs); });
            box.appendChild(form);
            if (!can) box.appendChild(lockedNote(tt(svc.kind === 'advance' ? 'admin.advSettingsLocked' : `admin.${p}LimitsLocked`)));
            root.appendChild(box);
        }
        const dash = (v) => (v == null ? '—' : v);
        function limitsNowText(lim) {
            if (serviceId === 'saas-spaces') return tt('admin.spacesLimitsNow', { spaces: dash(lim.maxSpaces), members: dash(lim.maxMembers) });
            if (serviceId === 'saas-learn') return tt('admin.learnLimitsNow', { max: dash(lim.maxVideos) });
            return `${tt('admin.invLimitsNow', { entities: dash(lim.maxEntities), month: dash(lim.maxPerMonth) })} · ${tt('admin.invLimitsNowRules', { rules: dash(lim.maxRules) })}`;
        }

        function drawMonths() {
            const cols = MONTH_COLS[serviceId];
            const box = card(tt(svc.menuKey), tt(`admin.${p}TableNote`));
            if (svc.totals && state.total) {
                const t0 = state.total;
                const line = document.createElement('p');
                line.className = 'admin-svc-note';
                line.textContent = tt(svc.totals, { people: t0.people || 0, notes: t0.notes || 0, cats: t0.cats || 0, lists: t0.lists || 0, threads: t0.threads || 0, messages: t0.messages || 0, announcements: t0.announcements || 0 });
                box.appendChild(line);
            }
            const rows = [];
            if (state.total) rows.push({ label: x('total'), r: state.total, total: true });
            state.months.forEach((m) => rows.push({ label: monthText(m.month), r: m }));
            if (!state.months.length) { const empty = document.createElement('p'); empty.className = 'admin-svc-note'; empty.textContent = x('noMonths'); box.appendChild(empty); }
            rows.forEach(({ label, r, total }) => {
                const item = document.createElement('div');
                item.className = `admin-svc-month${total ? ' total' : ''}`;
                const head = document.createElement('strong');
                head.textContent = label;
                item.appendChild(head);
                const list = document.createElement('dl');
                cols.forEach(([col, key]) => {
                    const dt = document.createElement('dt'); dt.textContent = tt(key);
                    const dd = document.createElement('dd');
                    const v = col === 'size' ? megabytes(r.bytes) : r[col];
                    dd.textContent = v === null || v === undefined || v === '' ? '—' : String(v);
                    list.append(dt, dd);
                });
                item.appendChild(list);
                box.appendChild(item);
            });
            root.appendChild(box);
        }

        // Conecta, lote 3 (2026-12-22): los REPORTES de «Bloquear y reportar» (fecha, negocio, motivo y nota; NUNCA quién reportó) y «Marcar atendido» (necesita su hoja: sin ella el botón se ve con candado y el servidor lo rechaza igual)
        function drawReports() {
            const box = card(tt('admin.connectRepTitle'), tt('admin.connectRepNote'));
            if (!state.repLoaded) { root.appendChild(box); return; }
            const sum = document.createElement('p'); sum.className = 'admin-svc-note'; sum.textContent = tt('admin.connectRepSum', { open: (state.repCounts && state.repCounts.open) || 0, total: (state.repCounts && state.repCounts.total) || 0 }); box.appendChild(sum);
            if (!state.reports.length) { const empty = document.createElement('p'); empty.className = 'admin-svc-note'; empty.textContent = x('noMonths'); box.appendChild(empty); }
            state.reports.forEach((r) => {
                const item = document.createElement('div'); item.className = 'admin-svc-month';
                const head = document.createElement('strong'); const d = new Date(r.at);
                head.textContent = `${r.businessName || '—'} · ${Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}`; item.appendChild(head);
                const list = document.createElement('dl');
                const add = (k, v) => { const dt = document.createElement('dt'); dt.textContent = tt(k); const dd = document.createElement('dd'); dd.textContent = v || '—'; list.append(dt, dd); };
                add('main.colConnectRepReason', ['spam', 'unknown', 'inappropriate', 'other'].includes(r.reason) ? tt(`admin.connectRepReason_${r.reason}`) : r.reason);
                add('main.colConnectRepNote', r.note);
                add('main.colConnectRepStatus', tt(r.handled ? 'admin.connectRepHandled' : 'admin.connectRepPending'));
                item.appendChild(list);
                const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn-secondary admin-svc-btn';
                btn.textContent = tt(r.handled ? 'admin.connectRepUnmark' : 'admin.connectRepMark'); btn.disabled = !state.can.handle || busy; btn.title = state.can.handle ? '' : tt('admin.connectNoLeaf');
                btn.addEventListener('click', () => markReport(r));
                item.appendChild(btn);
                if (!state.can.handle) item.appendChild(lockedNote(tt('admin.connectRepLocked')));
                box.appendChild(item);
            });
            root.appendChild(box);
        }
        async function markReport(r) {
            if (busy || !state.can.handle || offlineBlocked()) return;
            busy = true; draw();
            try {
                const out = await call('PUT', `${svc.api}/reports/${r.id}`, { handled: !r.handled });
                const i = state.reports.findIndex((y) => y.id === r.id);
                if (i >= 0 && out.report) state.reports[i] = out.report;
                if (out.counts) state.repCounts = out.counts;
                banner('');
                showToast(tt('admin.connectRepSaved'));
            } catch (err) { banner(explain(err)); }
            busy = false; if (!isStale()) draw();
        }

        async function toggleSwitch() {
            if (busy || offlineBlocked()) return;
            const opening = !state.enabled;
            const ok = await simpleConfirm(`${tt(`admin.${p}Confirm${opening ? 'Open' : 'Close'}Title`)}\n${tt(`admin.${p}Confirm${opening ? 'Open' : 'Close'}Text`)}`);
            if (!ok || isStale()) return;
            busy = true; draw();
            try {
                const out = await call('PUT', `${svc.api}/switch`, { enabled: opening });
                if (svc.kind === 'advance') take(out); else state.enabled = !!out.enabled;
                banner('');
                showToast(tt(`admin.${p}${state.enabled ? 'Opened' : 'ClosedToast'}`));
            } catch (err) {
                banner(explain(err));
                // 409 (Conecta sin llave de cifrado): volver a preguntar el estado real al servidor para que el aviso y el botón queden al día
                if (err.status === 409) { try { take(await call('GET', svc.api)); } catch (e) { /* se queda el aviso de arriba */ } }
            }
            busy = false; if (!isStale()) draw();
        }

        async function togglePeople() {
            if (busy || !state.can.toggle || offlineBlocked()) return;
            const opening = !state.peopleEnabled;
            const ok = await simpleConfirm(`${tt(`admin.connectPeopleConfirm${opening ? 'Open' : 'Close'}Title`)}\n${tt(`admin.connectPeopleConfirm${opening ? 'Open' : 'Close'}Text`)}`);
            if (!ok || isStale()) return;
            busy = true; draw();
            try {
                const out = await call('PUT', `${svc.api}/people-switch`, { enabled: opening });
                state.peopleEnabled = !!out.peopleEnabled;
                banner('');
                showToast(tt(state.peopleEnabled ? 'admin.connectPeopleOpened' : 'admin.connectPeopleClosedToast'));
            } catch (err) {
                banner(explain(err));
                if (err.status === 409) { try { take(await call('GET', svc.api)); } catch (e) { /* se queda el aviso de arriba */ } }
            }
            busy = false; if (!isStale()) draw();
        }

        async function saveCap(raw) {
            if (busy || !state.can.cap || offlineBlocked()) return;
            busy = true; draw();
            try {
                const out = await call('PUT', `${svc.api}/ann-cap`, { cap: raw === '' ? null : raw });
                state.annCap = out.annCap || null;
                banner('');
                showToast(tt('admin.connectCapSaved'));
            } catch (err) { banner(explain(err)); }
            busy = false; if (!isStale()) draw();
        }

        async function toggleShare() {
            if (busy || !svc.share || offlineBlocked()) return;
            const sp = svc.share.prefix;
            const opening = !state.shareEnabled;
            const ok = await simpleConfirm(`${tt(`admin.${sp}Confirm${opening ? 'Open' : 'Close'}Title`)}\n${tt(`admin.${sp}Confirm${opening ? 'Open' : 'Close'}Text`)}`);
            if (!ok || isStale()) return;
            busy = true; draw();
            try {
                const out = await call('PUT', `${svc.api}${svc.share.path}`, { enabled: opening });
                state.shareEnabled = !!out.shareEnabled;
                banner('');
                showToast(tt(`admin.${sp}${state.shareEnabled ? 'Opened' : 'ClosedToast'}`));
            } catch (err) { banner(explain(err)); }
            busy = false; if (!isStale()) draw();
        }

        async function saveSettings(form, inputs) {
            if (busy || !state.can[svc.canKey] || offlineBlocked()) return;
            const values = {};
            inputs.forEach((f) => { values[f.name] = form.elements[f.name].value.trim(); });
            let body;
            if (svc.kind === 'advance') {
                body = values; // la Web manda los tres tal como se escriben; el servidor los revisa y explica
            } else {
                // el mismo chequeo previo de la Web: enteros dentro del rango
                const bad = inputs.some((f) => !new RegExp(`^\\d{1,${svc.digits}}$`).test(values[f.name]) || Number(values[f.name]) < f.min || Number(values[f.name]) > f.max);
                if (bad) { banner(tt(`admin.${p}Err_LIMITS`)); return; }
                body = {};
                inputs.forEach((f) => { body[f.name] = Number(values[f.name]); });
            }
            busy = true; draw();
            try {
                take(await call('PUT', `${svc.api}/${svc.settingsPath}`, body));
                banner('');
                showToast(tt(svc.kind === 'advance' ? 'admin.advSettingsSaved' : `admin.${p}LimitsSaved`));
            } catch (err) { banner(explain(err)); }
            busy = false; if (!isStale()) draw();
        }

        (async function init() {
            const loading = document.createElement('p');
            loading.className = 'admin-svc-note';
            loading.textContent = x('loading');
            root.appendChild(loading);
            try {
                take(await call('GET', svc.api));
                state.loaded = true;
                if (serviceId === 'saas-connect') { // los reportes: si fallan, el resto de la pantalla sigue igual
                    try { const rep = await call('GET', `${svc.api}/reports`); state.reports = rep.reports || []; state.repCounts = rep.counts || { total: 0, open: 0 }; state.repLoaded = true; if (rep.can) state.can = { ...state.can, handle: !!rep.can.handle }; } catch (e) { state.repLoaded = false; }
                }
                if (isStale()) return;
                draw();
            } catch (err) {
                if (isStale()) return;
                root.innerHTML = '';
                banner(err.status === 403 ? x('noAccess') : explain(err));
            }
        })();
    }

    window.AppAdminServicios = { SERVICES, EXTRA, render };
})();
