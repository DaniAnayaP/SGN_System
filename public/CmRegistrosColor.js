// ---------------------------------------------------------------------------
// Registros Información › «Color de celdas» (Daniel, 2026-12-10, Registros pieza 3): el panel del menú Diseño y el pintado de la tabla «Datos».
// Es SOLO apariencia: el color no cambia valores, filtros, búsqueda ni totales. Se pinta una celda, un renglón completo o una columna completa, «Solo yo» o «Todos»; gana lo más
// específico (celda › renglón › columna) y, a igual nivel, lo personal sobre lo de todos (ver public/RegColors.js, que también usa el servidor para el Excel).
// La pantalla (CmRegistrosInformacion.js) le da el contexto con attach(), le pasa los datos con setData() y le avisa cuando dibuja renglones nuevos (paintNew); el icono del panel
// lo pone el motor de tablas en Diseño (Dashboard.registerCellColor). Los colores de «Todos» pasan por la hoja «Dar color para todos»; sin ella el botón sale bloqueado, con su motivo.
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    const RC = window.RegColors;
    const UI_KEY = 'regColorUi';
    const COLOR_CODES = ['REG_COLOR_FORBIDDEN', 'COLOR_BAD', 'COLOR_LIMIT', 'COLOR_CUSTOM_LIMIT', 'ROW_NOT_FOUND', 'BAD_COLUMN', 'BAD_ROW', 'REG_COLOR_KIND'];
    let host = null; // lo que da la pantalla (ver attach)
    let colors = null; // los colores del registro: { mine, all, legend } (los manda /data)
    let res = RC.resolver(null);
    let tips = new Map();
    let sidOfKey = new Map(); // la clave de posición de cada columna (data-col) → su llave estable (sid)
    let labelOfSid = new Map();
    let panel = null; // el panel abierto
    let pick = null; // lo que se eligió en la tabla: { rid, sid, tr, td, rowLabel, colLabel }

    const t = (key, params) => host.t(key, params);
    const readUi = () => { try { const v = JSON.parse(localStorage.getItem(UI_KEY) || 'null'); return { what: RC.TARGETS.includes(v && v.what) ? v.what : 'cell', who: v && v.who === 'all' ? 'all' : 'me' }; } catch { return { what: 'cell', who: 'me' }; } };
    const ui = readUi();
    const saveUi = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch { /* sin almacenamiento: no se recuerda */ } };
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; };

    // ---- lo que se ve en la tabla ------------------------------------------------------------------------------------------------------------------------------
    function refresh() { res = RC.resolver(colors); tips = RC.meanings(colors && colors.legend); }
    function setPaint(td, hex) {
        if (hex) {
            if (td.dataset.paint !== hex) {
                td.dataset.paint = hex;
                td.style.setProperty('--reg-paint', hex);
                td.style.setProperty('--reg-ink', RC.inkFor(hex));
                td.classList.add('reg-painted');
            }
            const tip = tips.get(hex);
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
    function paintRow(tr) {
        const rid = tr.dataset.rid || '';
        for (let i = 0; i < tr.cells.length; i += 1) {
            const td = tr.cells[i];
            const sid = td.dataset.col ? sidOfKey.get(td.dataset.col) : null;
            if (sid) setPaint(td, rid ? res.at(rid, sid) : res.col(sid));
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
        if (data && Array.isArray(data.columns)) data.columns.forEach((c) => { if (c.sid) { sidOfKey.set(c.key, c.sid); labelOfSid.set(c.sid, c.label || c.name || c.sid); } });
        refresh();
        pick = null;
        if (panel) update();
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
        // debajo del icono; el encabezado del panel lo arrastra (para que no tape las celdas que se quieren elegir)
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
        if (!panel || !host) return;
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

    window.RegistryColorUi = {
        attach(h) { host = h; },
        setData,
        paintNew,
        paintAll,
        toggle: open,
        isOpen: () => !!panel,
    };
}());
