// ---------------------------------------------------------------------------
// «Comparar giros» (pieza G, Daniel 2026-12-09): de 2 a 4 giros lado a lado -- qué accesos comparten y cuáles solo tiene uno. Se abre desde el Árbol Maestro y desde
// Giros de Negocio con el mismo botón; por eso vive en un archivo aparte que arma su propia ventana (no hay marcado fijo en las páginas). Solo LEE: nada de aquí cambia
// los accesos de un giro (eso se hace en las columnas del Árbol Maestro).
//   GiroCompare.open({ giros: [{ id, name, icon, status? }], selectedIds?: [id, id] })
// Los datos salen de GET /api/admin/giro-compare?ids=a,b,c (una fila por pantalla con el camino Departamento › Área › Apartado y, por giro, cuántas hojas trae).
// ---------------------------------------------------------------------------
(function () {
    'use strict';

    const MIN_GIROS = 2;
    const MAX_GIROS = 4;
    const CHUNK = 250; // filas que se dibujan por tanda (hay cientos de pantallas)
    const t = (key, params) => window.Dashboard.t(key, params);

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    // Los mensajes con `code` del servidor se traducen aquí (el servidor responde en español fijo; la pantalla los pone en el idioma de la interfaz).
    function errorText(body) {
        const code = body && body.code;
        if (code) {
            const key = `admin.giroErr${code}`;
            const text = t(key);
            if (text && text !== key) return text;
        }
        return t('admin.giroCompareError');
    }

    function pathText(row) {
        return (row.path || []).map((p) => (p.labelKey ? t(p.labelKey, p.labelParams) : '')).filter(Boolean).join(' › ');
    }

    function open(options) {
        const giros = ((options && options.giros) || []).filter((g) => g && g.id != null);
        if (giros.length < MIN_GIROS) {
            if (window.Dashboard && window.Dashboard.showToast) window.Dashboard.showToast(t('admin.giroCompareNeedTwo'), 'info');
            return;
        }
        const byId = new Map(giros.map((g) => [Number(g.id), g]));
        let selected = ((options && options.selectedIds) || []).map(Number).filter((id) => byId.has(id)).slice(0, MAX_GIROS);
        if (selected.length < MIN_GIROS) selected = giros.slice(0, MIN_GIROS).map((g) => Number(g.id));
        let filter = 'diff';
        let data = null;
        let shown = CHUNK;
        let requestId = 0;

        const overlay = el('div', 'modal-overlay giro-compare-overlay');
        const panel = el('div', 'modal-panel giro-compare-panel');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-label', t('admin.giroCompareTitle'));
        panel.setAttribute('data-help-key', 'giroCompare');
        const title = el('h3', 'giro-compare-title', t('admin.giroCompareTitle'));
        const hint = el('p', 'admin-hint giro-compare-hint', t('admin.giroCompareHint'));
        const picker = el('div', 'giro-compare-picker');
        picker.setAttribute('role', 'group');
        picker.setAttribute('aria-label', t('admin.giroComparePick'));
        const summary = el('div', 'giro-compare-summary');
        summary.setAttribute('aria-live', 'polite');
        const filterBar = el('div', 'giro-compare-filters');
        filterBar.setAttribute('role', 'radiogroup');
        filterBar.setAttribute('aria-label', t('admin.giroCompareFilterLabel'));
        const status = el('p', 'admin-hint giro-compare-status');
        const tableWrap = el('div', 'giro-compare-table-wrap');
        const more = el('button', 'btn btn-secondary giro-compare-more');
        more.type = 'button';
        more.hidden = true;
        const actions = el('div', 'admin-form-actions');
        const closeBtn = el('button', 'btn btn-secondary', t('main.close'));
        closeBtn.type = 'button';
        actions.appendChild(closeBtn);
        panel.append(title, hint, picker, summary, filterBar, status, tableWrap, more, actions);
        overlay.appendChild(panel);

        function close() {
            document.removeEventListener('keydown', onKey, true);
            overlay.remove();
        }
        function onKey(event) { if (event.key === 'Escape') { event.stopPropagation(); close(); } }
        closeBtn.addEventListener('click', close);
        overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
        document.addEventListener('keydown', onKey, true);

        function giroLabel(g) { return g.name; }

        function renderPicker() {
            picker.innerHTML = '';
            giros.forEach((g) => {
                const id = Number(g.id);
                const on = selected.includes(id);
                const chip = el('button', `giro-compare-chip${on ? ' is-on' : ''}`);
                chip.type = 'button';
                chip.setAttribute('aria-pressed', on ? 'true' : 'false');
                const full = selected.length >= MAX_GIROS && !on;
                chip.disabled = full;
                chip.title = full ? t('admin.giroCompareMax', { max: String(MAX_GIROS) }) : giroLabel(g);
                const icon = el('i', `bx ${g.icon || 'bx-briefcase'}`);
                icon.setAttribute('aria-hidden', 'true');
                chip.append(icon, el('span', 'giro-compare-chip-name', giroLabel(g)));
                if (g.status && g.status !== 'active') chip.appendChild(el('small', 'giro-compare-chip-note', t('admin.giroCompareInactive')));
                chip.addEventListener('click', () => {
                    if (on) selected = selected.filter((x) => x !== id);
                    else if (selected.length < MAX_GIROS) selected = [...selected, id];
                    renderPicker();
                    load();
                });
                picker.appendChild(chip);
            });
        }

        function renderFilters() {
            filterBar.innerHTML = '';
            [['diff', 'admin.giroCompareFilterDiff'], ['common', 'admin.giroCompareFilterCommon'], ['all', 'admin.giroCompareFilterAll']].forEach(([value, key]) => {
                const label = el('label', `giro-compare-filter${filter === value ? ' is-on' : ''}`);
                const input = el('input');
                input.type = 'radio';
                input.name = 'giro-compare-filter';
                input.value = value;
                input.checked = filter === value;
                input.addEventListener('change', () => { filter = value; shown = CHUNK; renderFilters(); renderTable(); });
                label.append(input, el('span', null, t(key)));
                filterBar.appendChild(label);
            });
        }

        function renderSummary() {
            summary.innerHTML = '';
            if (!data) return;
            const addCard = (className, value, label) => {
                const card = el('div', `giro-compare-card ${className}`);
                card.append(el('strong', 'giro-compare-card-num', String(value)), el('span', 'giro-compare-card-label', label));
                summary.appendChild(card);
            };
            addCard('giro-compare-card-common', data.summary.common, t('admin.giroCompareCommon'));
            data.giros.forEach((g, i) => addCard('giro-compare-card-only', data.summary.only[i] || 0, t('admin.giroCompareOnly', { giro: g.name })));
            if (data.giros.length > 2) addCard('giro-compare-card-shared', data.summary.shared, t('admin.giroCompareShared'));
        }

        function visibleRows() {
            if (!data) return [];
            return data.rows.filter((row) => {
                if (filter === 'common') return row.states.every((s) => s > 0);
                if (filter === 'diff') return row.states.some((s) => s !== row.states[0]); // uno lo trae completo y otro a medias, o no lo trae, ya es diferencia
                return true;
            });
        }

        function cellFor(row, i) {
            const state = row.states[i];
            const cell = el('td', `giro-compare-cell giro-compare-cell-${state === 2 ? 'all' : (state === 1 ? 'part' : 'none')}`);
            const name = data.giros[i].name;
            if (state === 2) {
                cell.textContent = '✓';
                cell.title = t('admin.giroCompareCellAll', { giro: name, total: String(row.total) });
            } else if (state === 1) {
                cell.textContent = '−';
                cell.title = t('admin.giroCompareCellPart', { giro: name, have: String(row.have[i]), total: String(row.total) });
            } else {
                cell.textContent = '—';
                cell.title = t('admin.giroCompareCellNone', { giro: name });
            }
            cell.setAttribute('aria-label', cell.title);
            return cell;
        }

        function renderTable() {
            tableWrap.innerHTML = '';
            more.hidden = true;
            if (!data) return;
            const rows = visibleRows();
            status.textContent = rows.length
                ? t('admin.giroCompareShowing', { count: String(Math.min(shown, rows.length)), total: String(rows.length) })
                : t(filter === 'common' ? 'admin.giroCompareNoCommon' : 'admin.giroCompareNoDiff');
            if (!rows.length) return;
            const table = el('table', 'giro-compare-table');
            const thead = el('thead');
            const headRow = el('tr');
            headRow.appendChild(el('th', 'giro-compare-th-access', t('admin.giroCompareColAccess')));
            data.giros.forEach((g) => {
                const th = el('th', 'giro-compare-th-giro');
                th.title = g.name;
                const icon = el('i', `bx ${g.icon || 'bx-briefcase'}`);
                icon.setAttribute('aria-hidden', 'true');
                th.append(icon, el('span', null, g.name));
                headRow.appendChild(th);
            });
            thead.appendChild(headRow);
            table.appendChild(thead);
            const tbody = el('tbody');
            rows.slice(0, shown).forEach((row) => {
                const tr = el('tr');
                const first = el('th', 'giro-compare-access');
                first.scope = 'row';
                first.appendChild(el('span', 'giro-compare-access-name', row.labelKey ? t(row.labelKey, row.labelParams) : row.k));
                const path = pathText(row);
                if (path) first.appendChild(el('small', 'giro-compare-access-path', path));
                tr.appendChild(first);
                data.giros.forEach((_, i) => tr.appendChild(cellFor(row, i)));
                tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            tableWrap.appendChild(table);
            if (rows.length > shown) {
                more.hidden = false;
                more.textContent = t('admin.giroCompareMore', { count: String(rows.length - shown) });
            }
        }
        more.addEventListener('click', () => { shown += CHUNK; renderTable(); });

        async function load() {
            const mine = ++requestId;
            data = null;
            shown = CHUNK;
            summary.innerHTML = '';
            tableWrap.innerHTML = '';
            more.hidden = true;
            if (selected.length < MIN_GIROS) { status.textContent = t('admin.giroCompareNeedTwo'); return; }
            status.textContent = t('admin.giroCompareLoading');
            try {
                const res = await fetch(`/api/admin/giro-compare?ids=${selected.join(',')}`, { credentials: 'include', cache: 'no-store' });
                const body = await res.json().catch(() => ({}));
                if (mine !== requestId) return; // llegó tarde: ya se eligió otra cosa
                if (!res.ok) { status.textContent = errorText(body); return; }
                data = body;
                renderSummary();
                renderTable();
            } catch {
                if (mine === requestId) status.textContent = t('admin.giroCompareError');
            }
        }

        document.body.appendChild(overlay);
        renderPicker();
        renderFilters();
        load();
        closeBtn.focus();
    }

    window.GiroCompare = { open };
})();
