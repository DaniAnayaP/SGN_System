// ---------------------------------------------------------------------------
// Registros Información › «Color de celdas» (Daniel, 2026-12-10, Registros pieza 3): el panel del menú Diseño y el pintado de la tabla «Datos».
// Es SOLO apariencia: el color no cambia valores, filtros, búsqueda ni totales. Se pinta una celda, un renglón completo o una columna completa, «Solo yo» o «Todos»; gana lo más
// específico (celda › renglón › columna) y, a igual nivel, lo personal sobre lo de todos (ver public/RegColors.js, que también usa el servidor para el Excel).
// La pantalla (CmRegistrosInformacion.js) le da el contexto con attach(), le pasa los datos con setData() y le avisa cuando dibuja renglones nuevos (paintNew); el icono del panel
// lo pone el motor de tablas en Diseño (Dashboard.registerCellColor). Los colores de «Todos» pasan por la hoja «Dar color para todos»; sin ella el botón sale bloqueado, con su motivo.
// «Filtrar por color» (Daniel, 2026-12-10) vive abajo en este mismo archivo: un icono en Búsqueda (Dashboard.registerColorFilter) que filtra los RENGLONES por el color que quien mira ve en sus celdas.
// «Por regla» (Daniel, 2026-12-10, «Color automático por regla»): segunda pestaña del mismo panel (sin icono nuevo). Reglas «si esta columna cumple esto, pinta la celda o el renglón» (public/RegRules.js); el color no se guarda en los datos,
// se calcula aquí con los valores de /data y en el servidor (filtro por color, Excel) con el mismo archivo. A igual nivel gana lo pintado a mano; ver RegColors.resolver.
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    const RC = window.RegColors;
    const RR = window.RegRules; // las reglas de color automático (Daniel, 2026-12-10): el mismo evaluador que usa el servidor
    const UI_KEY = 'regColorUi';
    const COLOR_CODES = ['REG_COLOR_FORBIDDEN', 'COLOR_BAD', 'COLOR_LIMIT', 'COLOR_CUSTOM_LIMIT', 'ROW_NOT_FOUND', 'BAD_COLUMN', 'BAD_ROW', 'REG_COLOR_KIND', 'COLOR_RULE_BAD', 'COLOR_RULE_COLUMN', 'COLOR_RULE_VALUE', 'COLOR_RULE_LIMIT', 'COLOR_RULE_NOT_FOUND'];
    let host = null; // lo que da la pantalla (ver attach)
    let colors = null; // los colores del registro: { mine, all, legend } (los manda /data)
    let res = RC.resolver(null);
    let tips = new Map();
    let sidOfKey = new Map(); // la clave de posición de cada columna (data-col) → su llave estable (sid)
    let labelOfSid = new Map();
    let panel = null; // el panel abierto
    let fpanel = null; // el panel de «Filtrar por color» abierto
    let cols = []; // las columnas de la tabla: [{ sid, label }] (para «dónde buscar»)
    let pick = null; // lo que se eligió en la tabla: { rid, sid, tr, td, rowLabel, colLabel }
    let tab = 'hand'; // pestaña del panel: 'hand' (a mano) o 'rule' (por regla)
    let compiled = null; // las reglas ya compiladas contra las columnas (RegRules.compile)
    let dataRows = []; // los valores de /data (cada renglón, alineado con las columnas): lo que evalúan las reglas
    let ridIndex = new Map(); // rid → posición en dataRows
    let dataCols = []; // las columnas de /data
    let colInfo = new Map(); // sid → { type, num }
    let ruleTips = new Map(); // color → significado de la primera regla que lo usa (solo para el panel de «Filtrar por color»)
    let counts = null; // cuántos renglones cumple cada regla (lo cuenta el servidor)
    let countSeq = 0;

    const t = (key, params) => host.t(key, params);
    const readUi = () => { try { const v = JSON.parse(localStorage.getItem(UI_KEY) || 'null'); return { what: RC.TARGETS.includes(v && v.what) ? v.what : 'cell', who: v && v.who === 'all' ? 'all' : 'me' }; } catch { return { what: 'cell', who: 'me' }; } };
    const ui = readUi();
    const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch { /* sin almacenamiento: no se recuerda */ } };
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; };

    // ---- lo que se ve en la tabla ------------------------------------------------------------------------------------------------------------------------------
    function refresh() {
        res = RC.resolver(colors, compiled);
        tips = RC.meanings(colors && colors.legend);
        ruleTips = new Map();
        if (compiled) compiled.list.forEach((r) => { if (r.meaning && !ruleTips.has(r.hex)) ruleTips.set(r.hex, r.meaning); });
    }
    function setPaint(td, hex, ruleTip) {
        if (hex) {
            if (td.dataset.paint !== hex) {
                td.dataset.paint = hex;
                td.style.setProperty('--reg-paint', hex);
                td.style.setProperty('--reg-ink', RC.inkFor(hex));
                td.classList.add('reg-painted');
            }
            const tip = ruleTip || tips.get(hex); // el significado de la regla que la pintó; si no, el de la leyenda
            if (tip && (!td.title || td.dataset.ptip)) { td.title = tip; td.dataset.ptip = '1'; }
            else if (!tip && td.dataset.ptip) { td.removeAttribute('title'); delete td.dataset.ptip; }
        } else if (td.dataset.paint) {
            delete td.dataset.paint;
            td.style.removeProperty('--reg-paint');
            td.style.removeProperty('--reg-ink');
            td.classList.remove('reg-painted');
            if (td.dataset.ptip) { td.removeAttribute('title'); delete td.dataset.ptip; }
        }
    }
    // los valores de ese renglón tal como los trae /data (lo que evalúan las reglas); null si no se conoce
    function rowGetter(rid) { const i = ridIndex.get(rid); const row = i === undefined ? null : dataRows[i]; return row ? (k) => row[k] : null; }
    function paintRow(tr) {
        const rid = tr.dataset.rid || '';
        const info = rid ? res.forRow(rid, res.hasRules ? rowGetter(rid) : null) : null;
        for (let i = 0; i < tr.cells.length; i += 1) {
            const td = tr.cells[i];
            const sid = td.dataset.col ? sidOfKey.get(td.dataset.col) : null;
            if (sid) { if (info) setPaint(td, info.at(sid), info.tipAt(sid)); else setPaint(td, res.col(sid), ''); }
        }
        tr.dataset.pt = '1';
    }
    // todos los renglones dibujados (cuando cambia un color o un significado)
    function paintAll() {
        const body = host && host.tbody();
        if (!body) return;
        if (!res.any) { body.querySelectorAll('td.reg-painted').forEach((td) => setPaint(td, null)); body.querySelectorAll('td[data-ptip]').forEach((td) => { td.removeAttribute('title'); delete td.dataset.ptip; }); return; }
        for (let i = 0; i < body.rows.length; i += 1) if (body.rows[i].dataset.rid !== undefined || body.rows[i].cells.length) paintRow(body.rows[i]);
    }
    // los renglones que acaban de dibujarse (por tandas): sin color en el registro no se hace nada
    function paintNew() {
        const body = host && host.tbody();
        if (!body || !res.any) return;
        body.querySelectorAll('tr:not([data-pt])').forEach(paintRow);
    }
    function setData(data) {
        colors = data && data.colors ? data.colors : null;
        sidOfKey = new Map(); labelOfSid = new Map();
        cols = [];
        if (data && Array.isArray(data.columns)) data.columns.forEach((c) => { if (c.sid) { sidOfKey.set(c.key, c.sid); labelOfSid.set(c.sid, c.label || c.name || c.sid); cols.push({ sid: c.sid, label: c.label || c.name || c.sid }); } });
        dataCols = data && Array.isArray(data.columns) ? data.columns : [];
        colInfo = new Map(dataCols.filter((c) => c.sid).map((c) => [c.sid, { type: c.type || '', num: !!c.num }]));
        dataRows = data && Array.isArray(data.rows) ? data.rows : [];
        ridIndex = new Map();
        if (data && Array.isArray(data.rowKeys)) data.rowKeys.forEach((rid, i) => { if (rid) ridIndex.set(rid, i); });
        compileRules();
        counts = null;
        refresh();
        pick = null;
        if (panel) update();
        // un filtro por color puesto en una columna que ya no existe (quitada desde que se guardó) se suelta solo
        const active = host && host.getFilter ? host.getFilter() : null;
        if (active && active.col && data && Array.isArray(data.columns) && data.columns.length && !labelOfSid.has(active.col)) host.setFilter(null);
    }

    // ---- guardar --------------------------------------------------------------------------------------------------------------------------------------------------
    const errorText = (err) => { const code = err && err.body && err.body.code; return COLOR_CODES.includes(code) ? t(`main.regColorErr_${code}`) : t('main.regColorErr'); };
    const sameCell = (rid, sid) => (x) => x[0] === rid && x[1] === sid;
    function localApply(who, what, rid, sid, color) {
        if (!colors) return;
        const set = who === 'all' ? colors.all : colors.mine;
        const list = what === 'cell' ? set.cells : (what === 'row' ? set.rows : set.cols);
        const same = what === 'cell' ? sameCell(rid, sid) : (what === 'row' ? (x) => x[0] === rid : (x) => x[0] === sid);
        const at = list.findIndex(same);
        if (at >= 0) list.splice(at, 1);
        if (color) list.push(what === 'cell' ? [rid, sid, color] : (what === 'row' ? [rid, color] : [sid, color]));
    }
    const currentWho = () => (ui.who === 'all' && host.canAll() ? 'all' : 'me');
    // «Celda» y «Renglón» piden una celda elegida; un clic en el título de una columna solo sirve para «Columna»
    const currentWhat = () => (pick && !pick.rid ? 'col' : ui.what);
    async function apply(color) {
        if (!pick) { host.toast(t('main.regColorNoTarget'), 'info'); return false; }
        const who = currentWho(); const what = currentWhat();
        const body = { scope: who, target: what, color: color || null };
        if (what !== 'col') body.row = pick.rid;
        if (what !== 'row') body.col = pick.sid;
        if ((what !== 'col' && !pick.rid) || (what !== 'row' && !pick.sid)) { host.toast(t('main.regColorNoTarget'), 'info'); return false; }
        try { await host.send('PUT', '/colors', body); } catch (err) { host.toast(errorText(err), 'error'); return false; }
        localApply(who, what, pick.rid, pick.sid, color || null);
        refresh(); paintAll(); update();
        return true;
    }
    async function sendLegend(body) {
        try { const out = await host.send('PUT', '/colors/legend', body); if (colors && out && out.legend) colors.legend = out.legend; refresh(); paintAll(); return true; } catch (err) { host.toast(errorText(err), 'error'); return false; }
    }

    // ---- los colores que se ofrecen ------------------------------------------------------------------------------------------------------------------------
    const baseHexes = () => RC.BASE.map((b) => b.hex);
    const myPalette = () => ((colors && colors.legend && colors.legend.mine) || []).map((x) => x[0]).filter((h) => !RC.isBase(h));
    const paletteHexes = () => baseHexes().concat(myPalette());
    function nameOf(hex) { const b = RC.BASE.find((x) => x.hex === hex); return b ? t(`main.regColorName_${b.id}`) : t('main.regColorOwn', { hex }); }
    const tipOf = (hex) => (tips.get(hex) ? `${nameOf(hex)} — ${tips.get(hex)}` : nameOf(hex));
    // el color que ya tiene lo elegido en el alcance y para quién que están marcados
    function levelColor() {
        if (!pick || !colors) return null;
        const set = currentWho() === 'all' ? colors.all : colors.mine;
        const what = currentWhat();
        const hit = what === 'cell' ? set.cells.find(sameCell(pick.rid, pick.sid)) : (what === 'row' ? set.rows.find((x) => x[0] === pick.rid) : set.cols.find((x) => x[0] === pick.sid));
        return hit ? hit[hit.length - 1] : null;
    }

    // ---- el panel ------------------------------------------------------------------------------------------------------------------------------------------------
    function close() {
        if (!panel) return;
        document.removeEventListener('keydown', panel.onKey);
        panel.el.remove();
        if (panel.anchor) { panel.anchor.classList.remove('active'); panel.anchor.setAttribute('aria-pressed', 'false'); }
        if (pick && pick.td) pick.td.classList.remove('reg-color-pick');
        pick = null;
        panel = null;
    }
    function segmented(name, options, current, onPick) {
        const group = el('div', 'reg-color-seg');
        group.setAttribute('role', 'radiogroup');
        options.forEach((o) => {
            const b = el('button', 'reg-color-seg-btn');
            b.type = 'button';
            b.setAttribute('role', 'radio');
            b.dataset.value = o.value;
            b.setAttribute('aria-checked', o.value === current ? 'true' : 'false');
            if (o.locked) { b.classList.add('is-locked'); b.setAttribute('aria-disabled', 'true'); b.title = o.hint; }
            else b.title = o.hint;
            if (o.locked) { const lock = el('i', 'bx bx-lock-alt'); lock.setAttribute('aria-hidden', 'true'); b.appendChild(lock); }
            b.appendChild(el('span', '', o.label));
            b.addEventListener('click', () => { if (o.locked) { host.toast(o.hint, 'info'); return; } onPick(o.value); });
            group.appendChild(b);
        });
        group.dataset.name = name;
        return group;
    }
    function targetText() {
        if (!pick) return t('main.regColorNoTarget');
        if (!pick.rid) return t('main.regColorTargetCol', { col: pick.colLabel });
        const what = currentWhat();
        if (what === 'row') return t('main.regColorTargetRow', { row: pick.rowLabel || pick.rid });
        if (what === 'col') return t('main.regColorTargetCol', { col: pick.colLabel });
        return t('main.regColorTargetCell', { col: pick.colLabel, row: pick.rowLabel || pick.rid });
    }
    // dibuja lo de adentro del panel (se vuelve a dibujar al elegir otra celda o cambiar algo)
    function update() {
        if (!panel) return;
        const box = panel.body;
        box.textContent = '';
        panel.el.classList.toggle('is-rules', tab === 'rule');
        const tabs = segmented('tab', [{ value: 'hand', label: t('main.regRuleTabHand'), hint: t('main.regRuleTabHandHint') }, { value: 'rule', label: t('main.regRuleTabRule'), hint: t('main.regRuleTabRuleHint') }], tab, (v) => {
            tab = v;
            if (pick && pick.td) pick.td.classList.remove('reg-color-pick');
            pick = null;
            update();
        });
        tabs.classList.add('reg-rule-tabs');
        tabs.dataset.helpKey = 'ruleTab';
        box.appendChild(tabs);
        if (tab === 'rule') { renderRules(box); return; }
        const canAll = host.canAll();
        const target = el('p', `reg-color-target${pick ? '' : ' is-empty'}`, targetText());
        target.setAttribute('role', 'status');
        box.appendChild(target);
        // las opciones (qué, para quién) se pueden plegar con la flecha del encabezado: así la tabla se ve más (sobre todo en el celular)
        const opts = el('div', 'reg-color-opts');
        box.appendChild(opts);
        opts.appendChild(el('p', 'reg-color-hint', t('main.regColorHint')));
        // qué colorear
        const what = currentWhat();
        const forCol = !!(pick && !pick.rid);
        opts.appendChild(el('span', 'reg-color-label', t('main.regColorWhatTitle')));
        opts.appendChild(segmented('what', RC.TARGETS.map((v) => ({ value: v, label: t(`main.regColorWhat_${v}`), hint: forCol && v !== 'col' ? t('main.regColorNoTarget') : t(`main.regColorWhatHint_${v}`), locked: forCol && v !== 'col' })), what, (v) => { ui.what = v; saveUi(); update(); }));
        // para quién
        opts.appendChild(el('span', 'reg-color-label', t('main.regColorWhoTitle')));
        opts.appendChild(segmented('who', RC.SCOPES.map((v) => ({ value: v, label: t(`main.regColorWho_${v}`), hint: v === 'all' && !canAll ? t('main.regColorAllLocked', { name: t('main.colRegColorTodosAuth') }) : t(`main.regColorWhoHint_${v}`), locked: v === 'all' && !canAll })), currentWho(), (v) => { ui.who = v; saveUi(); update(); }));
        opts.appendChild(el('p', 'reg-color-note', currentWho() === 'all' ? t('main.regColorWhoHint_all') : t('main.regColorWhoHint_me')));
        if (!canAll) { const lock = el('p', 'reg-color-lockmsg', t('main.regColorAllLocked', { name: t('main.colRegColorTodosAuth') })); opts.appendChild(lock); }
        // los colores
        box.appendChild(el('span', 'reg-color-label', t('main.regColorPalette')));
        const grid = el('div', 'reg-color-grid');
        const now = levelColor();
        paletteHexes().forEach((hex) => {
            const sw = el('button', 'reg-color-swatch');
            sw.type = 'button';
            sw.style.backgroundColor = hex;
            sw.title = tipOf(hex);
            sw.setAttribute('aria-label', tipOf(hex));
            sw.classList.toggle('is-sel', hex === now);
            sw.setAttribute('aria-pressed', hex === now ? 'true' : 'false');
            sw.disabled = !pick;
            sw.addEventListener('click', () => { apply(hex); });
            grid.appendChild(sw);
        });
        if (window.ColorDialog) {
            const other = el('button', 'reg-color-swatch reg-color-other');
            other.type = 'button';
            other.title = t('main.regColorOtherTitle');
            other.setAttribute('aria-label', t('main.regColorOtherTitle'));
            other.innerHTML = '<i class="bx bx-plus" aria-hidden="true"></i>';
            other.addEventListener('click', pickOther);
            grid.appendChild(other);
        }
        box.appendChild(grid);
        const actions = el('div', 'reg-color-actions');
        const clear = el('button', 'btn btn-secondary reg-color-clear', t('main.regColorClear'));
        clear.type = 'button';
        clear.disabled = !pick || !now;
        clear.addEventListener('click', () => { apply(null); });
        const legend = el('button', 'btn btn-secondary reg-color-legend-btn', t('main.regColorLegendBtn'));
        legend.type = 'button';
        legend.addEventListener('click', openLegend);
        actions.append(clear, legend);
        box.appendChild(actions);
    }
    function pickOther() {
        window.ColorDialog.open({
            title: t('main.regColorOtherTitle'),
            currentHex: levelColor() || RC.BASE[0].hex,
            onAccept: async (hex) => {
                const clean = RC.clean(hex);
                if (!clean) return;
                if (!RC.isBase(clean) && !myPalette().includes(clean)) { if (!(await sendLegend({ scope: 'me', color: clean, meaning: '' }))) return; }
                if (pick) await apply(clean); else update();
            },
        });
    }
    function open(anchor) {
        if (!host.usable()) { host.toast(t('main.regColorKindLocked'), 'info'); return; }
        if (panel) { close(); return; }
        const root = el('div', 'reg-color-panel');
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', t('main.regColorTitle'));
        root.dataset.helpKey = 'cellColor';
        const head = el('div', 'reg-color-head');
        head.appendChild(el('b', '', t('main.regColorTitle')));
        const fold = el('button', 'reg-color-close reg-color-fold');
        fold.type = 'button';
        fold.setAttribute('aria-label', t('main.regColorFold'));
        fold.setAttribute('aria-expanded', 'true');
        fold.title = t('main.regColorFold');
        fold.innerHTML = '<i class="bx bx-chevron-up" aria-hidden="true"></i>';
        fold.addEventListener('click', () => { const min = root.classList.toggle('is-min'); fold.setAttribute('aria-expanded', min ? 'false' : 'true'); fold.firstChild.className = min ? 'bx bx-chevron-down' : 'bx bx-chevron-up'; });
        const x = el('button', 'reg-color-close');
        x.type = 'button';
        x.setAttribute('aria-label', t('main.regColorClose'));
        x.title = t('main.regColorClose');
        x.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
        x.addEventListener('click', close);
        const tools = el('span', 'reg-color-tools');
        tools.append(fold, x);
        head.appendChild(tools);
        const body = el('div', 'reg-color-body');
        root.append(head, body);
        if (fpanel) closeFilter(); // un solo panel flotante a la vez
        document.body.appendChild(root);
        const onKey = (event) => {
            if (event.key !== 'Escape') return;
            const cd = document.querySelector('.perm-tree-color-dialog'); // el diálogo de «Otro color» vive oculto dentro de su capa: solo cuenta si la capa se ve
            if ((cd && cd.closest('.modal-overlay') && !cd.closest('.modal-overlay').hidden) || document.querySelector('.exp-overlay')) return;
            close();
        };
        document.addEventListener('keydown', onKey);
        panel = { el: root, body, anchor, onKey };
        if (anchor) { anchor.classList.add('active'); anchor.setAttribute('aria-pressed', 'true'); }
        update();
        place(root, head, anchor);
    }
    // debajo del icono; el encabezado del panel lo arrastra (para que no tape las celdas que se quieren elegir)
    function place(root, head, anchor) {
        const r = anchor ? anchor.getBoundingClientRect() : { left: 12, bottom: 60 };
        root.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - root.offsetWidth - 8))}px`;
        root.style.top = `${Math.max(8, Math.min(r.bottom + 6, window.innerHeight - root.offsetHeight - 8))}px`;
        head.addEventListener('pointerdown', (event) => {
            if (event.target.closest('button') || window.innerWidth <= 640) return;
            const box = root.getBoundingClientRect();
            const dx = event.clientX - box.left; const dy = event.clientY - box.top;
            const move = (e) => { root.style.left = `${Math.max(0, Math.min(e.clientX - dx, window.innerWidth - 60))}px`; root.style.top = `${Math.max(0, Math.min(e.clientY - dy, window.innerHeight - 40))}px`; };
            const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); };
            document.addEventListener('pointermove', move);
            document.addEventListener('pointerup', up);
            event.preventDefault();
        });
    }

    // ---- elegir en la tabla (con el panel abierto, un clic en una celda o en el título de una columna la elige) ---------------------------------------
    function choose(next) {
        if (pick && pick.td) pick.td.classList.remove('reg-color-pick');
        pick = next;
        if (pick && pick.td) pick.td.classList.add('reg-color-pick');
        update();
    }
    document.addEventListener('click', (event) => {
        if (!panel || !host || tab === 'rule') return; // en «Por regla» un clic en la tabla no elige nada
        const wrap = host.wrapper();
        if (!wrap || !wrap.contains(event.target)) return;
        if (event.target.closest('button, a, input, select, textarea, [data-reg-hist], .data-table-filter-btn')) return; // un icono o un control no elige
        const td = event.target.closest('tbody td[data-col]');
        const th = td ? null : event.target.closest('thead th[data-col]');
        const cellOrHead = td || th;
        if (!cellOrHead) return;
        const sid = sidOfKey.get(cellOrHead.dataset.col);
        if (!sid) return;
        const tr = td ? td.parentElement : null;
        choose({ rid: tr ? (tr.dataset.rid || '') : '', sid, tr, td: td || null, rowLabel: tr ? host.rowLabel(tr) : '', colLabel: labelOfSid.get(sid) || sid });
    });

    // ---- «Qué significa cada color» -------------------------------------------------------------------------------------------------------------------------
    function openLegend() {
        const used = new Set();
        const sets = colors ? [colors.mine, colors.all] : [];
        sets.forEach((s) => { s.cells.forEach((x) => used.add(x[2])); s.rows.forEach((x) => used.add(x[1])); s.cols.forEach((x) => used.add(x[1])); });
        ((colors && colors.legend && colors.legend.all) || []).forEach((x) => used.add(x[0]));
        const list = paletteHexes();
        used.forEach((h) => { if (!list.includes(h)) list.push(h); });
        const canAll = host.canAll();
        const meaningIn = (scope, hex) => { const hit = ((colors && colors.legend && colors.legend[scope]) || []).find((x) => x[0] === hex); return hit ? hit[1] : ''; };
        const html = `<h3>${t('main.regColorLegendTitle')}</h3><p class="reg-color-hint">${t('main.regColorLegendIntro')}</p>
            <table class="reg-color-legend"><thead><tr><th>${t('main.regColorLegendColor')}</th><th>${t('main.regColorLegendMine')}</th><th>${t('main.regColorLegendAll')}</th></tr></thead><tbody></tbody></table>
            ${canAll ? '' : `<p class="reg-color-lockmsg">${t('main.regColorLegendAllLocked', { name: t('main.colRegColorTodosAuth') })}</p>`}
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" data-reg-close>${t('main.regColorClose')}</button></div>`;
        if (panel) panel.el.hidden = true; // la ventana de significados va encima: el panel espera detrás
        host.openModal(html, 'regColorLegend', (overlay) => {
            const tbody = overlay.querySelector('tbody');
            list.forEach((hex) => {
                const tr = el('tr');
                const first = el('td', 'reg-color-legend-color');
                const sw = el('span', 'reg-color-swatch is-static');
                sw.style.backgroundColor = hex;
                first.append(sw, el('span', '', nameOf(hex)));
                if (!RC.isBase(hex) && myPalette().includes(hex)) {
                    const del = el('button', 'admin-icon-btn');
                    del.type = 'button';
                    del.title = t('main.regColorLegendRemove');
                    del.setAttribute('aria-label', t('main.regColorLegendRemove'));
                    del.innerHTML = '<i class="bx bx-trash" aria-hidden="true"></i>';
                    del.addEventListener('click', async () => { if (await sendLegend({ scope: 'me', color: hex, remove: true })) { tr.remove(); update(); } });
                    first.appendChild(del);
                }
                tr.appendChild(first);
                ['me', 'all'].forEach((scope) => {
                    const td = el('td');
                    const input = el('input');
                    input.type = 'text';
                    input.maxLength = RC.LIMITS.meaning;
                    input.placeholder = t('main.regColorLegendPlaceholder');
                    input.value = meaningIn(scope === 'me' ? 'mine' : 'all', hex);
                    input.dataset.scope = scope;
                    input.dataset.hex = hex;
                    input.setAttribute('aria-label', `${nameOf(hex)} · ${t(scope === 'me' ? 'main.regColorLegendMine' : 'main.regColorLegendAll')}`);
                    if (scope === 'all' && !canAll) { input.disabled = true; input.title = t('main.regColorLegendAllLocked', { name: t('main.colRegColorTodosAuth') }); }
                    input.addEventListener('change', async () => {
                        const before = meaningIn(scope === 'me' ? 'mine' : 'all', hex);
                        const ok = await sendLegend({ scope, color: hex, meaning: input.value });
                        if (!ok) input.value = before;
                        else input.value = meaningIn(scope === 'me' ? 'mine' : 'all', hex);
                    });
                    td.appendChild(input);
                    tr.appendChild(td);
                });
                tbody.appendChild(tr);
            });
        }, () => { if (panel) { panel.el.hidden = false; update(); } });
    }

    // ---- «Por regla» (Daniel, 2026-12-10, «Color automático por regla») ----------------------------------------------------------------------------------------
    // Una regla pinta sola la celda (o el renglón) cuando la columna cumple una condición. NO se guarda en los renglones: la pantalla la calcula con public/RegRules.js sobre los valores que ya trae /data (y el servidor con el mismo
    // archivo para «Filtrar por color» y el Excel). Dos grupos: «Mis reglas» (solo yo) y «Reglas de todos» (hoja «Dar color para todos»); de arriba abajo gana la primera que se cumple.
    const fmtN = (n) => Number(n).toLocaleString('en-US');
    const typeOf = (sid) => { const c = colInfo.get(sid); return c ? (c.type || (c.num ? 'number' : '')) : ''; };
    const ruleLabel = (sid) => labelOfSid.get(sid) || sid;
    const isBroken = (rule) => !!(compiled && compiled.broken.has(rule.id));
    function compileRules() {
        compiled = RR && colors && colors.rules && dataCols.length ? RR.compile(colors.rules, dataCols, { today: RR.todayOf(host.tz()) }) : null;
    }
    function recompile() { compileRules(); counts = null; refresh(); paintAll(); }
    async function ruleCall(method, path, body) {
        try {
            const out = await host.send(method, path, body);
            if (out && out.rules && colors) colors.rules = out.rules;
            recompile(); update();
            return out;
        } catch (err) { host.toast(errorText(err), 'error'); return null; }
    }
    // cuántos renglones cumple cada regla (el servidor cuenta todo el registro)
    function fillCounts() {
        if (!panel || !counts) return;
        panel.body.querySelectorAll('.reg-rule-count').forEach((s) => { const n = counts.counts[s.dataset.id]; s.textContent = n === undefined ? '' : t('main.regRuleCount', { n: fmtN(n), total: fmtN(counts.total) }); });
    }
    async function loadCounts() {
        if (!panel) return;
        if (counts) { fillCounts(); return; }
        const seq = ++countSeq;
        try { const out = await host.send('POST', '/colors/rules-count', { tz: host.tz(), lang: host.lang() }); if (!panel || seq !== countSeq) return; counts = out; } catch { return; }
        fillCounts();
    }
    function ruleItem(scope, rule, i, n) {
        const locked = scope === 'all' && !host.canAll();
        const why = locked ? t('main.regRuleAllLocked', { name: t('main.colRegColorTodosAuth') }) : '';
        const li = el('li', `reg-rule${isBroken(rule) ? ' is-broken' : ''}`);
        li.dataset.id = String(rule.id);
        li.appendChild(el('span', 'reg-rule-pos', String(i + 1)));
        const sw = el('span', 'reg-color-swatch is-static');
        sw.style.backgroundColor = rule.color;
        sw.title = nameOf(rule.color);
        li.appendChild(sw);
        const text = el('div', 'reg-rule-text');
        text.appendChild(el('span', 'reg-rule-sentence', RR.condition(rule, ruleLabel, host.lang())));
        const sub = [t(rule.target === 'row' ? 'main.regRulePaintsRow' : 'main.regRulePaintsCell')];
        if (rule.meaning) sub.push(`«${rule.meaning}»`);
        text.appendChild(el('small', '', sub.join(' · ')));
        if (isBroken(rule)) text.appendChild(el('small', 'reg-rule-warn', t('main.regRuleBroken')));
        const count = el('small', 'reg-rule-count');
        count.dataset.id = String(rule.id);
        text.appendChild(count);
        li.appendChild(text);
        const tools = el('span', 'reg-rule-tools');
        const btn = (icon, key, disabled, fn) => { const b = el('button', 'admin-icon-btn'); b.type = 'button'; b.title = why || t(key); b.setAttribute('aria-label', t(key)); b.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`; b.disabled = disabled || locked; b.addEventListener('click', fn); return b; };
        const move = (delta) => {
            const ids = (scope === 'all' ? colors.rules.all : colors.rules.mine).map((r) => r.id);
            const at = ids.indexOf(rule.id); const to = at + delta;
            if (at < 0 || to < 0 || to >= ids.length) return;
            ids.splice(to, 0, ids.splice(at, 1)[0]);
            ruleCall('PUT', '/colors/rules-order', { scope, ids });
        };
        tools.append(
            btn('bx-chevron-up', 'main.regRuleUp', i === 0, () => move(-1)),
            btn('bx-chevron-down', 'main.regRuleDown', i === n - 1, () => move(1)),
            btn('bx-pencil', 'main.regRuleEdit', false, () => openRuleEditor(rule, scope)),
            btn('bx-trash', 'main.regRuleRemove', false, () => { ruleCall('DELETE', `/colors/rules/${rule.id}`); }),
        );
        li.appendChild(tools);
        return li;
    }
    function renderRules(box) {
        const rules = (colors && colors.rules) || { mine: [], all: [] };
        const canAll = host.canAll();
        const wrap = el('div', 'reg-rule-wrap');
        wrap.dataset.helpKey = 'ruleList';
        wrap.appendChild(el('p', 'reg-color-hint', t('main.regRuleHint')));
        const section = (scope, list) => {
            const sec = el('section', 'reg-rule-sec');
            sec.appendChild(el('b', 'reg-rule-sec-title', t(scope === 'all' ? 'main.regRuleAll' : 'main.regRuleMine')));
            if (!list.length) sec.appendChild(el('p', 'reg-rule-none', t(scope === 'all' ? 'main.regRuleEmptyAll' : 'main.regRuleEmpty')));
            else { const ol = el('ol', 'reg-rule-list'); list.forEach((rule, i) => ol.appendChild(ruleItem(scope, rule, i, list.length))); sec.appendChild(ol); }
            return sec;
        };
        wrap.append(section('me', rules.mine), section('all', rules.all));
        if (!canAll) wrap.appendChild(el('p', 'reg-color-lockmsg', t('main.regRuleAllLocked', { name: t('main.colRegColorTodosAuth') })));
        wrap.appendChild(el('p', 'reg-color-note', t('main.regRuleOrderNote')));
        const add = el('button', 'btn btn-primary reg-rule-add', t('main.regRuleAdd'));
        add.type = 'button';
        add.disabled = !dataCols.length;
        add.addEventListener('click', () => openRuleEditor(null, ui.who === 'all' && canAll ? 'all' : 'me'));
        wrap.appendChild(add);
        box.appendChild(wrap);
        loadCounts();
    }
    // la ventana para crear o editar una regla (con vista previa de cuántos renglones pinta)
    function openRuleEditor(existing, scope0) {
        if (!dataCols.length || !cols.length) return;
        const canAll = host.canAll();
        const maxRules = (colors && colors.maxRules) || RR.LIMITS.perScope;
        const fromOp = (o) => (!o ? null : { k: o.k, v: o.k === 'n' || o.k === 't' ? String(o.n) : (o.k === 's' ? o.s : (o.k === 'd' ? o.d : o.sid)) });
        const d = existing
            ? { scope: scope0, col: existing.col, op: existing.op, target: existing.target, color: existing.color, meaning: existing.meaning || '', a: fromOp(existing.a), b: fromOp(existing.b) }
            : { scope: scope0 === 'all' && canAll ? 'all' : 'me', col: cols[0].sid, op: '', target: 'cell', color: RC.BASE[0].hex, meaning: '', a: null, b: null };
        if (existing && !labelOfSid.has(d.col)) d.col = cols[0].sid; // la columna ya no existe: se elige otra
        const defaults = (k) => (k === 'd' ? RR.todayOf(host.tz()) : (k === 't' ? '0' : (k === 'c' ? ((cols.find((c) => c.sid !== d.col) || {}).sid || '') : '')));
        const fit = () => {
            const ops = RR.opsFor(typeOf(d.col));
            if (!ops.includes(d.op)) d.op = ops[0];
            const spec = RR.OPS[d.op];
            ['a', 'b'].forEach((slot, i) => {
                if (i >= spec.args) { d[slot] = null; return; }
                if (!d[slot] || !spec.kinds.includes(d[slot].k) || (d[slot].k === 'c' && !labelOfSid.has(d[slot].v))) d[slot] = { k: spec.kinds[0], v: defaults(spec.kinds[0]) };
            });
            return spec;
        };
        const operand = (o) => (o.k === 'n' || o.k === 't' ? { k: o.k, n: Number(o.v) } : (o.k === 's' ? { k: 's', s: o.v } : (o.k === 'd' ? { k: 'd', d: o.v } : { k: 'c', sid: o.v })));
        const okOperand = (o) => !!o && String(o.v).trim() !== '' && (o.k === 't' ? Number.isInteger(Number(o.v)) : (o.k === 'n' ? Number.isFinite(Number(o.v)) : true));
        const complete = () => { const spec = RR.OPS[d.op]; return [d.a, d.b].slice(0, spec.args).every(okOperand); };
        const payload = () => { const spec = RR.OPS[d.op]; const out = { scope: d.scope, col: d.col, op: d.op, target: d.target, color: d.color, meaning: d.meaning, tz: host.tz(), lang: host.lang() }; if (spec.args > 0) out.a = operand(d.a); if (spec.args > 1) out.b = operand(d.b); return out; };
        const html = '<h3 class="reg-rule-title"></h3><div class="reg-rule-form"></div><p class="reg-color-hint reg-rule-preview" role="status" aria-live="polite"></p><p class="admin-error reg-rule-error" role="alert" hidden></p><div class="admin-form-actions"><button type="button" class="btn btn-primary" data-rule-save></button><button type="button" class="btn btn-secondary" data-reg-close></button></div>';
        if (panel) panel.el.hidden = true; // la ventana va encima: el panel espera detrás
        host.openModal(html, 'ruleEditor', (overlay, close) => {
            overlay.querySelector('.reg-rule-title').textContent = t(existing ? 'main.regRuleTitleEdit' : 'main.regRuleTitleNew');
            const form = overlay.querySelector('.reg-rule-form');
            const previewEl = overlay.querySelector('.reg-rule-preview');
            const errEl = overlay.querySelector('.reg-rule-error');
            const saveBtn = overlay.querySelector('[data-rule-save]');
            saveBtn.textContent = t('main.regRuleSave');
            overlay.querySelector('[data-reg-close]').textContent = t('main.regRuleCancel');
            let timer = 0; let seq = 0;
            const preview = () => {
                clearTimeout(timer);
                errEl.hidden = true;
                saveBtn.disabled = !complete();
                if (!complete()) { previewEl.textContent = t('main.regRulePreviewIncomplete'); return; }
                previewEl.textContent = t('main.regRulePreviewLoading');
                const mine = ++seq;
                timer = setTimeout(async () => {
                    try {
                        const out = await host.send('POST', '/colors/rules-count', { tz: host.tz(), lang: host.lang(), draft: payload() });
                        if (mine !== seq || !previewEl.isConnected) return;
                        previewEl.textContent = t('main.regRulePreview', { n: fmtN(out.draft || 0), total: fmtN(out.total) });
                    } catch (err) { if (mine === seq && previewEl.isConnected) previewEl.textContent = errorText(err); }
                }, 350);
            };
            const field = (labelText, control, forId) => { const f = el('div', 'reg-rule-field'); const l = el('label', 'reg-color-label', labelText); if (forId) l.htmlFor = forId; f.append(l, control); return f; };
            const operandField = (slot, spec, i) => {
                const o = d[slot];
                const row = el('div', 'reg-rule-operand');
                if (spec.kinds.length > 1) {
                    const ks = el('select', 'reg-cf-select');
                    ks.setAttribute('aria-label', t('main.regRuleValueKind'));
                    spec.kinds.forEach((k) => { const op = el('option', '', t(`main.regRuleVal_${k}`)); op.value = k; ks.appendChild(op); });
                    ks.value = o.k;
                    ks.addEventListener('change', () => { d[slot] = { k: ks.value, v: defaults(ks.value) }; draw(); preview(); });
                    row.appendChild(ks);
                }
                let input;
                if (o.k === 'c') {
                    input = el('select', 'reg-cf-select');
                    cols.filter((c) => c.sid !== d.col).forEach((c) => { const op = el('option', '', c.label); op.value = c.sid; input.appendChild(op); });
                    input.value = o.v;
                } else {
                    input = el('input', 'reg-cf-select');
                    input.type = o.k === 'n' || o.k === 't' ? 'number' : (o.k === 'd' ? 'date' : 'text');
                    if (o.k === 'n') input.step = 'any';
                    if (o.k === 't') input.step = '1';
                    if (o.k === 's') input.maxLength = RR.LIMITS.text;
                    input.value = o.v;
                    if (o.k === 'n' || o.k === 't') input.inputMode = 'decimal';
                }
                input.setAttribute('aria-label', t(i === 0 ? 'main.regRuleValue' : 'main.regRuleValue2'));
                input.addEventListener(o.k === 'c' || o.k === 'd' ? 'change' : 'input', () => { o.v = input.value; preview(); });
                row.appendChild(input);
                if (o.k === 't') row.appendChild(el('small', 'reg-color-note', t('main.regRuleDays')));
                return field(t(i === 0 ? 'main.regRuleValue' : 'main.regRuleValue2'), row);
            };
            function draw() {
                const spec = fit();
                form.textContent = '';
                const colSel = el('select', 'reg-cf-select');
                colSel.id = 'reg-rule-col';
                cols.forEach((c) => { const op = el('option', '', c.label); op.value = c.sid; colSel.appendChild(op); });
                colSel.value = d.col;
                colSel.addEventListener('change', () => { d.col = colSel.value; draw(); preview(); });
                form.appendChild(field(t('main.regRuleCol'), colSel, 'reg-rule-col'));
                const opSel = el('select', 'reg-cf-select');
                opSel.id = 'reg-rule-op';
                const ops = RR.opsFor(typeOf(d.col));
                RR.GROUPS.forEach((g) => {
                    const ids = ops.filter((id) => RR.OPS[id].group === g);
                    if (!ids.length) return;
                    const og = document.createElement('optgroup');
                    og.label = t(`main.regRuleGroup_${g}`);
                    ids.forEach((id) => { const op = el('option', '', t(`main.regRuleOp_${id}`)); op.value = id; og.appendChild(op); });
                    opSel.appendChild(og);
                });
                opSel.value = d.op;
                opSel.addEventListener('change', () => { d.op = opSel.value; draw(); preview(); });
                form.appendChild(field(t('main.regRuleCond'), opSel, 'reg-rule-op'));
                ['a', 'b'].slice(0, spec.args).forEach((slot, i) => form.appendChild(operandField(slot, spec, i)));
                form.appendChild(field(t('main.regRulePaint'), segmented('target', RR.TARGETS.map((v) => ({ value: v, label: t(v === 'row' ? 'main.regRulePaintRow' : 'main.regRulePaintCell'), hint: t(v === 'row' ? 'main.regRulePaintsRow' : 'main.regRulePaintsCell') })), d.target, (v) => { d.target = v; draw(); preview(); })));
                if (existing) form.appendChild(field(t('main.regColorWhoTitle'), el('p', 'reg-color-note', `${t(d.scope === 'all' ? 'main.regColorWho_all' : 'main.regColorWho_me')} · ${t('main.regRuleWhoFixed')}`)));
                else form.appendChild(field(t('main.regColorWhoTitle'), segmented('who', RC.SCOPES.map((v) => ({ value: v, label: t(`main.regColorWho_${v}`), hint: v === 'all' && !canAll ? t('main.regRuleAllLocked', { name: t('main.colRegColorTodosAuth') }) : t(`main.regColorWhoHint_${v}`), locked: v === 'all' && !canAll })), d.scope, (v) => { d.scope = v; draw(); })));
                const grid = el('div', 'reg-color-grid');
                paletteHexes().concat(RC.isBase(d.color) || myPalette().includes(d.color) ? [] : [d.color]).forEach((hex) => {
                    const sw = el('button', 'reg-color-swatch');
                    sw.type = 'button';
                    sw.style.backgroundColor = hex;
                    sw.title = tipOf(hex);
                    sw.setAttribute('aria-label', tipOf(hex));
                    sw.classList.toggle('is-sel', hex === d.color);
                    sw.setAttribute('aria-pressed', hex === d.color ? 'true' : 'false');
                    sw.addEventListener('click', () => { d.color = hex; draw(); });
                    grid.appendChild(sw);
                });
                if (window.ColorDialog) {
                    const other = el('button', 'reg-color-swatch reg-color-other');
                    other.type = 'button';
                    other.title = t('main.regColorOtherTitle');
                    other.setAttribute('aria-label', t('main.regColorOtherTitle'));
                    other.innerHTML = '<i class="bx bx-plus" aria-hidden="true"></i>';
                    other.addEventListener('click', () => window.ColorDialog.open({ title: t('main.regColorOtherTitle'), currentHex: d.color, onAccept: async (hex) => { const clean = RC.clean(hex); if (!clean) return; if (!RC.isBase(clean) && !myPalette().includes(clean) && !(await sendLegend({ scope: 'me', color: clean, meaning: '' }))) return; d.color = clean; draw(); } }));
                    grid.appendChild(other);
                }
                form.appendChild(field(t('main.regColorPalette'), grid));
                const meaning = el('input', 'reg-cf-select');
                meaning.type = 'text';
                meaning.id = 'reg-rule-meaning';
                meaning.maxLength = RR.LIMITS.meaning;
                meaning.placeholder = t('main.regRuleMeaningPlaceholder');
                meaning.value = d.meaning;
                meaning.addEventListener('input', () => { d.meaning = meaning.value; });
                form.appendChild(field(t('main.regRuleMeaning'), meaning, 'reg-rule-meaning'));
                form.appendChild(el('p', 'reg-color-note', t('main.regRuleKeepHand')));
            }
            draw();
            preview();
            saveBtn.addEventListener('click', async () => {
                if (!complete()) return;
                const list = d.scope === 'all' ? colors.rules.all : colors.rules.mine;
                if (!existing && list.length >= maxRules) { errEl.textContent = t('main.regColorErr_COLOR_RULE_LIMIT'); errEl.hidden = false; return; }
                saveBtn.disabled = true;
                try {
                    const out = existing ? await host.send('PUT', `/colors/rules/${existing.id}`, payload()) : await host.send('POST', '/colors/rules', payload());
                    if (out && out.rules && colors) colors.rules = out.rules;
                    recompile();
                    close();
                } catch (err) { errEl.textContent = errorText(err); errEl.hidden = false; saveBtn.disabled = !complete(); }
            });
        }, () => { if (panel) { panel.el.hidden = false; update(); } });
    }

    // ---- «Filtrar por color» (Daniel, 2026-12-10, Registros: «Filtrar por color», en Búsqueda) ----------------------------------------------------------------------
    // El panel dice qué colores hay EN USO (los que ve esta persona: los suyos y los de todos, con lo que significan) y en cuántos renglones, más «Sin color», y dónde buscar (cualquier columna o una). «Aceptar» deja solo los
    // RENGLONES que tengan al menos una celda (de esas columnas) con alguno de los colores elegidos. Lo resuelve el servidor sobre TODO el registro (viaja con los demás filtros, en cf; ver flexRegistryApi.js) y se combina con ellos;
    // el filtro vive en el motor de tablas (Dashboard.setTableColorFilter): ahí salen su botón en la franja «Filtros activos», «Quitar todos», las búsquedas guardadas, las vistas ★ y «Actualizar».
    const countText = (n) => t(n === 1 ? 'main.colorFilterRowOne' : 'main.colorFilterRowMany', { n: Number(n).toLocaleString('en-US') });
    function describeFilter(spec) {
        const names = (spec.k || []).map(nameOf);
        const parts = [];
        if (names.length) parts.push(names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', '));
        if (spec.n) parts.push(t('main.colorFilterNone'));
        let text = parts.join(', ');
        if (spec.col) text += ` · ${t('main.colorFilterInCol', { col: labelOfSid.get(spec.col) || spec.col })}`;
        return { label: t('main.colorFilterLabel'), text };
    }
    function closeFilter() {
        if (!fpanel) return;
        document.removeEventListener('keydown', fpanel.onKey);
        fpanel.el.remove();
        if (fpanel.anchor) { fpanel.anchor.removeAttribute('aria-expanded'); }
        fpanel = null;
    }
    async function loadUsed() {
        const p = fpanel;
        if (!p) return;
        const seq = ++p.seq;
        p.loading = true; p.error = false;
        renderFilter();
        try {
            const out = await host.send('GET', `/colors/used?lang=${encodeURIComponent(host.lang())}&tz=${host.tz()}${p.col ? `&col=${encodeURIComponent(p.col)}` : ''}`);
            if (fpanel !== p || seq !== p.seq) return;
            p.used = out;
        } catch { if (fpanel !== p || seq !== p.seq) return; p.used = null; p.error = true; }
        p.loading = false;
        renderFilter();
    }
    // «Aceptar» se enciende con al menos un color elegido (o, si ya había filtro, para quitarlo dejando todo sin marcar)
    function syncFilterButtons() {
        const p = fpanel;
        if (!p || !p.accept) return;
        p.accept.disabled = !(p.sel.size > 0 || p.none) && !host.getFilter();
    }
    function renderFilter() {
        const p = fpanel;
        if (!p) return;
        const box = p.body;
        box.textContent = '';
        box.appendChild(el('p', 'reg-color-hint', t('main.colorFilterHint')));
        // dónde buscar
        const whereLabel = el('label', 'reg-color-label', t('main.colorFilterWhere'));
        whereLabel.htmlFor = 'reg-cf-col';
        const select = el('select', 'reg-cf-select');
        select.id = 'reg-cf-col';
        const any = el('option', '', t('main.colorFilterAnyCol'));
        any.value = '';
        select.appendChild(any);
        cols.forEach((c) => { const o = el('option', '', c.label); o.value = c.sid; select.appendChild(o); });
        if (p.col && !cols.some((c) => c.sid === p.col)) p.col = '';
        select.value = p.col;
        select.addEventListener('change', () => { p.col = select.value; p.used = null; loadUsed(); });
        box.append(whereLabel, select);
        // los colores en uso
        box.appendChild(el('span', 'reg-color-label', t('main.colorFilterInUse')));
        const list = el('div', 'reg-cf-list');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', t('main.colorFilterInUse'));
        box.appendChild(list);
        const used = p.used;
        if (p.loading) list.appendChild(el('p', 'reg-color-hint reg-cf-state', t('main.colorFilterLoading')));
        else if (p.error) { const err = el('p', 'reg-color-lockmsg reg-cf-state', t('main.colorFilterErr')); err.setAttribute('role', 'alert'); list.appendChild(err); }
        else if (used) {
            const rowsOf = new Map((used.colors || []).map((c) => [c.color, c.rows]));
            const hexes = (used.colors || []).map((c) => c.color);
            p.sel.forEach((h) => { if (!rowsOf.has(h)) { rowsOf.set(h, 0); hexes.push(h); } }); // un color elegido que ya no está en uso se puede soltar
            if (!hexes.length && !p.none) list.appendChild(el('p', 'reg-color-hint reg-cf-state', t('main.colorFilterEmpty')));
            else {
                const item = (key, checked, swatchHex, name, note, count, onToggle) => {
                    const row = el('label', 'reg-cf-item');
                    const box2 = el('input');
                    box2.type = 'checkbox';
                    box2.checked = checked;
                    box2.dataset.cf = key;
                    box2.addEventListener('change', () => { onToggle(box2.checked); syncFilterButtons(); }); // sin volver a dibujar la lista: el foco del teclado se queda donde estaba
                    const sw = el('span', `reg-cf-swatch${swatchHex ? '' : ' is-none'}`);
                    if (swatchHex) sw.style.backgroundColor = swatchHex;
                    const label = el('span', 'reg-cf-name', name);
                    if (note) label.appendChild(el('small', '', note));
                    row.append(box2, sw, label, el('span', 'reg-cf-count', countText(count)));
                    return row;
                };
                hexes.forEach((hex) => list.appendChild(item(hex, p.sel.has(hex), hex, nameOf(hex), tips.get(hex) || ruleTips.get(hex) || '', rowsOf.get(hex) || 0, (on) => { if (on) p.sel.add(hex); else p.sel.delete(hex); })));
                list.appendChild(item('none', p.none, null, t('main.colorFilterNone'), t('main.colorFilterNoneHint'), used.none || 0, (on) => { p.none = on; }));
            }
        }
        // los botones
        const hadFilter = !!host.getFilter();
        const actions = el('div', 'reg-color-actions');
        const accept = el('button', 'btn btn-primary reg-cf-accept', t('main.colorFilterAccept'));
        accept.type = 'button';
        p.accept = accept;
        accept.addEventListener('click', () => { const picked = p.sel.size > 0 || p.none; host.setFilter(picked ? { k: [...p.sel], n: p.none, col: p.col } : null); closeFilter(); });
        const clear = el('button', 'btn btn-secondary', t('main.colorFilterRemove'));
        clear.type = 'button';
        clear.disabled = !hadFilter;
        clear.addEventListener('click', () => { host.setFilter(null); closeFilter(); });
        const cancel = el('button', 'btn btn-secondary', t('main.colorFilterCancel'));
        cancel.type = 'button';
        cancel.addEventListener('click', closeFilter);
        actions.append(accept, clear, cancel);
        box.appendChild(actions);
        syncFilterButtons();
        // el panel crece cuando llega la lista (y al cambiar de columna): si se pasa del borde de abajo, se sube para que los botones queden a la vista
        const r = p.el.getBoundingClientRect();
        if (r.bottom > window.innerHeight - 8) p.el.style.top = `${Math.max(8, window.innerHeight - r.height - 8)}px`;
    }
    function openFilter(anchor) {
        if (!host.usable()) { host.toast(t('main.colorFilterKindLocked'), 'info'); return; }
        if (fpanel) { closeFilter(); return; }
        if (panel) close(); // un solo panel flotante a la vez
        const now = host.getFilter();
        const root = el('div', 'reg-color-panel reg-cf-panel');
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', t('main.colorFilterTitle'));
        root.dataset.helpKey = 'colorFilter';
        const head = el('div', 'reg-color-head');
        head.appendChild(el('b', '', t('main.colorFilterTitle')));
        const x = el('button', 'reg-color-close');
        x.type = 'button';
        x.setAttribute('aria-label', t('main.regColorClose'));
        x.title = t('main.regColorClose');
        x.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
        x.addEventListener('click', closeFilter);
        const tools = el('span', 'reg-color-tools');
        tools.appendChild(x);
        head.appendChild(tools);
        const body = el('div', 'reg-color-body');
        root.append(head, body);
        document.body.appendChild(root);
        const onKey = (event) => { if (event.key === 'Escape') closeFilter(); };
        document.addEventListener('keydown', onKey);
        fpanel = { el: root, body, anchor, onKey, sel: new Set(now ? now.k : []), none: !!(now && now.n), col: now && now.col ? now.col : '', used: null, loading: true, error: false, seq: 0 };
        if (anchor) anchor.setAttribute('aria-expanded', 'true');
        renderFilter();
        place(root, head, anchor);
        loadUsed();
    }

    window.RegistryColorUi = {
        attach(h) { host = h; },
        setData,
        paintNew,
        paintAll,
        toggle: open,
        toggleFilter: openFilter,
        describeFilter,
        isOpen: () => !!panel,
    };
}());
