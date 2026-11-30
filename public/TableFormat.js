// ---------------------------------------------------------------------------
// Formato de las columnas de CUALQUIER tabla (Herramientas en todas las tablas, pieza 2; Daniel, 2026-11-30, «sí, súbelo lo de Mensajes y sigue con los ⋮»).
// El ⋮ del encabezado (Dashboard.js: syncColumnFormatButton) abre el mismo cuadro de formato de Registros (FlexFormat.js) pero sin la sección «Número»: las pantallas
// dan estilo a sus columnas (negritas, cursiva, subrayado, color de letra y de fondo, alineación, «Ajustar texto», bordes) sin cambiar cómo se escribe un dato.
// Cada formato tiene dos alcances: «Para todos» (lo ve toda la compañía; lo guarda la administración del cliente) y «Solo para mí» (solo esa persona). El de una persona manda sobre el de todos en su pantalla.
// Se dibuja con UNA hoja de estilo por tabla (no celda por celda), así vale también para los renglones que lleguen después: filtrar, ordenar o «Mostrar más» no lo pierden.
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    const API = '/api/business/table-formats';
    const tables = new Map(); // tableId → { all, mine, canEditAll, ready, timers }
    let lastScope = 'mine'; // el alcance que la persona eligió la última vez (por omisión, solo para ella: nada cambia para los demás sin querer)
    const FF = () => window.FlexFormat;
    const D = () => window.Dashboard || {};
    const T = (key, params) => (D().t ? D().t(key, params) : key);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    function stateOf(tableId) {
        let s = tables.get(tableId);
        if (!s) { s = { all: {}, mine: {}, canEditAll: false, ready: null, timers: new Map() }; tables.set(tableId, s); }
        return s;
    }
    // Lo que se ve: el formato propio de la persona cubre COMPLETO al de todos en esa columna (no se mezclan)
    const effective = (s, key) => s.mine[key] || s.all[key] || null;
    const important = (css) => css.split(';').filter(Boolean).map((d) => `${d} !important`).join(';');

    // Pone al día la hoja de estilo de la tabla (y sus bordes) con lo que haya de todos y de la persona.
    function render(tableId) {
        const s = stateOf(tableId);
        const base = `.data-table-wrapper[data-table-id="${tableId}"]`;
        let el = document.getElementById(`tbl-fmt-${tableId}`);
        const keys = Array.from(new Set([...Object.keys(s.all), ...Object.keys(s.mine)]));
        const rules = [];
        const borders = [];
        keys.forEach((k) => {
            const f = effective(s, k);
            if (!f) return;
            const col = `[data-col="${k}"]`;
            const cell = FF().cellCss(f);
            if (cell) rules.push(`${base} .data-table tbody td${col}{${important(cell)}}`);
            const head = FF().headCss(f);
            if (head) rules.push(`${base} .data-table thead th${col}{${important(head)}}`);
            if (f.bd) borders.push({ key: k, bd: f.bd });
        });
        if (!el && !rules.length) return;
        if (!el) { el = document.createElement('style'); el.id = `tbl-fmt-${tableId}`; document.head.appendChild(el); }
        el.textContent = rules.join('\n');
        const wrapper = document.querySelector(base);
        const table = wrapper ? wrapper.querySelector('.data-table') : null;
        // los bordes se dibujan sobre las celdas (como un rango): solo se vigila la tabla si alguna columna los trae (o ya se vigilaba, para quitarlos)
        if (table && (borders.length || table.__fmBd)) {
            FF().watchBorders(table, () => ({ cols: Object.keys(Object.assign({}, stateOf(tableId).all, stateOf(tableId).mine)).map((k) => ({ key: k, bd: (effective(stateOf(tableId), k) || {}).bd })).filter((c) => c.bd) }));
        }
        if (table && D().refreshTableLook) D().refreshTableLook(table); // «Ajustar texto» de una columna cambia lo que se abrevia
    }

    // Trae lo guardado de esa tabla y lo pone en pantalla; se puede llamar varias veces (la segunda ya no pide nada).
    function attach(tableId) {
        const s = stateOf(tableId);
        if (!s.ready) {
            s.ready = fetch(`${API}/${encodeURIComponent(tableId)}`, { credentials: 'include', cache: 'no-store' })
                .then((res) => (res.ok ? res.json() : null))
                .then((body) => {
                    if (body) { s.all = body.all || {}; s.mine = body.mine || {}; s.canEditAll = !!body.canEditAll; }
                    render(tableId);
                    return s;
                })
                .catch(() => { s.ready = null; return s; });
        }
        return s.ready;
    }

    const errorCodes = { FORMAT_LIMIT: 'main.tblFmtLimit', FORMAT_FORBIDDEN: 'main.tblFmtForbidden' };
    function save(tableId, key, scope, f) {
        const s = stateOf(tableId);
        const id = `${scope}|${key}`;
        clearTimeout(s.timers.get(id));
        s.timers.set(id, setTimeout(async () => {
            const has = FF().hasFormat(f);
            try {
                const url = `${API}/${encodeURIComponent(tableId)}/${encodeURIComponent(key)}`;
                const res = has
                    ? await fetch(url, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scope, format: f }) })
                    : await fetch(`${url}?scope=${scope}`, { method: 'DELETE', credentials: 'include' });
                if (!res.ok) {
                    let code = '';
                    try { code = (await res.json()).code || ''; } catch (err) { /* sin cuerpo */ }
                    throw Object.assign(new Error('save failed'), { code });
                }
            } catch (err) {
                if (D().showToast) D().showToast(T(errorCodes[err.code] || 'main.fmtSaveError'), 'error');
            }
        }, 350));
    }
    function change(tableId, key, scope, f) {
        const s = stateOf(tableId);
        const bucket = scope === 'all' ? s.all : s.mine;
        if (FF().hasFormat(f)) bucket[key] = { ...f }; else delete bucket[key];
        render(tableId);
        save(tableId, key, scope, f);
    }

    // «Para todos / Solo para mí»: va arriba del cuadro de formato; al cambiar de alcance el cuadro se vuelve a abrir con el formato de ese alcance.
    function scopeNode(tableId, key, anchor, label, scope) {
        const s = stateOf(tableId);
        const wrap = document.createElement('div');
        wrap.className = 'reg-fm-scope';
        wrap.setAttribute('role', 'group');
        wrap.setAttribute('aria-label', T('main.tblFmtScope'));
        wrap.setAttribute('data-help-key', 'tablaFormatoAlcance');
        const mk = (id, text, enabled, hint) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'reg-fm-ch';
            b.textContent = text;
            b.setAttribute('aria-pressed', String(scope === id));
            if (!enabled) { b.disabled = true; b.title = hint; }
            else b.addEventListener('click', () => { if (scope !== id) open(tableId, key, anchor, label, id); });
            return b;
        };
        const row = document.createElement('div');
        row.className = 'reg-fm-r';
        row.appendChild(mk('mine', T('main.tblFmtMine'), true, ''));
        row.appendChild(mk('all', T('main.tblFmtAll'), s.canEditAll, T('main.tblFmtForbidden')));
        wrap.appendChild(row);
        const note = document.createElement('small');
        note.className = 'reg-fm-scope-note';
        const hasAll = !!s.all[key];
        note.textContent = scope === 'all' ? T('main.tblFmtNoteAll') : (s.mine[key] && hasAll ? T('main.tblFmtNoteMineOver') : T('main.tblFmtNoteMine'));
        wrap.appendChild(note);
        return wrap;
    }

    // Abre el cuadro de formato de una columna. scope: 'mine' | 'all' (por omisión, el último que se usó).
    async function open(tableId, key, anchor, label, scope) {
        if (!FF()) return;
        const s = await attach(tableId);
        const sc = scope === 'all' && s.canEditAll ? 'all' : (scope === 'mine' ? 'mine' : (lastScope === 'all' && s.canEditAll ? 'all' : 'mine'));
        lastScope = sc;
        // «Solo para mí» arranca de lo que ya se ve (lo de todos): quien la ajusta parte de la columna como la tiene hoy
        const start = sc === 'all' ? (s.all[key] || {}) : (s.mine[key] || s.all[key] || {});
        FF().openMenu({
            anchor,
            title: T('main.fmtTitle', { name: label }),
            helpKey: 'tablaFormatoColumna',
            noNumber: true,
            f: start,
            note: T('main.tblFmtSaveNote'),
            onCollapse: D().collapseColumn ? () => D().collapseColumn(tableId, key) : null,
            extra: () => scopeNode(tableId, key, anchor, label, sc),
            onChange: (f) => change(tableId, key, sc, f),
        });
    }

    window.TableFormat = { attach, open, render };
}());
