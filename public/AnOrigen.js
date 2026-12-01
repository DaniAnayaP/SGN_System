// «Cambiar de dónde salen varias columnas» (Daniel, 2026-11-28, «Sí a las recomendadas»): la lógica pura (sin tocar la pantalla, así se prueba en Node).
// Una columna del análisis que sale de un archivo (tabla libre) pide su dato de dos maneras: «⟳ la más reciente» de una familia de columnas (live: ['v:exist']) o una columna de una carga concreta (valueCols: [clave estable]).
// Una FAMILIA es lo que el archivo llama «Exist», «Costo»…: una columna con una carga por cada día y hora. Cambiar de dónde sale una columna = pasarla de una familia a otra del MISMO archivo:
//   · «⟳ la más reciente» sigue siendo «la más reciente» de la familia nueva;
//   · una carga concreta pasa a esa MISMA carga de la familia nueva; si la nueva no trae esa carga, esa columna no se puede pasar (se dice cuál carga falta y no se toca).
// El nombre, la clasificación, el formato, la llave, las condiciones y las fórmulas de la columna no cambian: solo de dónde sale el dato.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AnOrigen = factory();
}(typeof self !== 'undefined' ? self : this, () => {
    const REMOVE = '__remove';
    const isFamCol = (c) => !!c && c.kind === 'value' && !!c.liveId;

    // Las familias de un archivo (reg = { columns: [{ key, label, name, kind, liveId, loadId, at }], live: [{ id, name, today }] }), en el orden en que aparecen sus columnas.
    function families(reg) {
        const out = []; const map = new Map();
        const liveName = new Map(((reg && reg.live) || []).filter((o) => o && o.id).map((o) => [o.id, o.name]));
        ((reg && reg.columns) || []).forEach((c) => {
            if (!isFamCol(c)) return;
            if (!map.has(c.liveId)) { const f = { id: c.liveId, name: liveName.get(c.liveId) || c.name || c.liveId, loads: [] }; map.set(c.liveId, f); out.push(f); }
            map.get(c.liveId).loads.push({ key: c.key, loadId: c.loadId, at: c.at || '', label: c.label });
        });
        return out;
    }

    // Lo que una columna del análisis toma de las familias: [{ type: 'live', fam } | { type: 'val', key, fam, loadId, label }]. Lo que no es de una familia (columnas de nombre fijo, «el último periodo») no cuenta.
    function elementsOf(col, fams) {
        const byId = new Map(fams.map((f) => [f.id, f]));
        const byKey = new Map();
        fams.forEach((f) => f.loads.forEach((l) => byKey.set(l.key, { fam: f.id, load: l })));
        const els = [];
        ((col && col.live) || []).forEach((id) => { if (byId.has(id)) els.push({ type: 'live', fam: id }); });
        ((col && col.valueCols) || []).forEach((k) => { const x = byKey.get(k); if (x) els.push({ type: 'val', key: k, fam: x.fam, loadId: x.load.loadId, label: x.load.label }); });
        return els;
    }

    // Las columnas del análisis (de este archivo) que usan cada familia: [{ fam, cols: [columna…] }], solo las familias que alguna usa. only = lista de ids (o null para todas).
    function usage(columns, regKey, fams, only) {
        const keep = only ? new Set(only) : null;
        const out = new Map(fams.map((f) => [f.id, []]));
        (columns || []).forEach((c) => {
            if (!c || c.registry !== regKey || (keep && !keep.has(c.id))) return;
            new Set(elementsOf(c, fams).map((e) => e.fam)).forEach((fid) => out.get(fid).push(c));
        });
        return fams.filter((f) => out.get(f.id).length).map((f) => ({ fam: f, cols: out.get(f.id) }));
    }

    const uniq = (list) => [...new Set(list)];
    // Cómo quedaría UNA columna al pasar de la familia fromId a toId (o a REMOVE). Devuelve
    //   { ok: true, remove: true, before }                       — se quita del análisis
    //   { ok: true, before, after, next }                        — next = la columna ya cambiada
    //   { ok: false, blocked: true, before, missing: [cargas] }  — la familia nueva no trae alguna de sus cargas
    //   { ok: false, none: true, before }                        — no usa esa familia
    // before / after = [{ live: bool, text }] para mostrar.
    function planColumn(col, fromId, toId, fams) {
        const from = fams.find((f) => f.id === fromId);
        const els = elementsOf(col, fams).filter((e) => e.fam === fromId);
        const before = els.map((e) => (e.type === 'live' ? { live: true, text: from.name } : { live: false, text: e.label }));
        if (!els.length) return { ok: false, none: true, before };
        if (toId === REMOVE) return { ok: true, remove: true, before, after: [] };
        const to = fams.find((f) => f.id === toId);
        if (!to || toId === fromId) return { ok: false, none: true, before };
        const after = []; const missing = [];
        const swapKey = new Map();
        els.forEach((e) => {
            if (e.type === 'live') { after.push({ live: true, text: to.name }); return; }
            const l = to.loads.find((x) => x.loadId === e.loadId);
            if (!l) { missing.push(e.label); return; }
            swapKey.set(e.key, l.key); after.push({ live: false, text: l.label });
        });
        if (missing.length) return { ok: false, blocked: true, before, missing };
        const live = uniq(((col && col.live) || []).map((id) => (id === fromId ? toId : id)));
        const vals = uniq(((col && col.valueCols) || []).map((k) => (swapKey.has(k) ? swapKey.get(k) : k)));
        const next = { ...col, valueCols: vals };
        if (live.length) next.live = live; else delete next.live;
        return { ok: true, before, after, next };
    }

    // Aplica los cambios preparados (groups = [{ from, to, ids }]) a la lista de columnas del análisis y devuelve { columns, changed, removed, skipped } (skipped = ids que ya no se podían pasar).
    // Las columnas de otro archivo no se tocan. Una columna puede estar en varios cambios (de familias distintas): cada uno parte de lo que dejó el anterior.
    function applyGroups(columns, groups, regKey, fams) {
        let list = (columns || []).map((c) => c);
        const changed = new Set(); const removed = new Set(); const skipped = [];
        (groups || []).forEach((g) => {
            const ids = new Set(g.ids);
            const next = [];
            list.forEach((c) => {
                if (!ids.has(c.id) || c.registry !== regKey) { next.push(c); return; }
                const p = planColumn(c, g.from, g.to, fams);
                if (!p.ok) { skipped.push(c.id); next.push(c); return; }
                if (p.remove) { removed.add(c.id); changed.delete(c.id); return; }
                changed.add(c.id); next.push(p.next);
            });
            list = next;
        });
        return { columns: list, changed: changed.size, removed: removed.size, skipped };
    }

    // Para la barra de «Cambios sin aplicar»: de lo que ya cambió de origen en la copia de trabajo (con respecto a lo guardado), los grupos «Exist → Existencia Total · 3 columnas».
    // getFams(registryKey) → familias de ese archivo. Devuelve [{ from, to, ids }] (from / to = nombres de las familias, unidos con « + » si fueron varias).
    function diffGroups(savedCols, workCols, getFams) {
        const saved = new Map((savedCols || []).map((c) => [c.id, c]));
        const groups = new Map();
        (workCols || []).forEach((w) => {
            const s = saved.get(w.id);
            if (!s || s.registry !== w.registry) return;
            if (JSON.stringify([s.valueCols || [], s.live || []]) === JSON.stringify([w.valueCols || [], w.live || []])) return;
            const fams = getFams(w.registry) || [];
            const a = new Set(elementsOf(s, fams).map((e) => e.fam)); const b = new Set(elementsOf(w, fams).map((e) => e.fam));
            const gone = [...a].filter((x) => !b.has(x)); const came = [...b].filter((x) => !a.has(x));
            if (!gone.length && !came.length) return; // cambió de carga dentro de la misma familia: no es un cambio de «de dónde sale»
            const name = (id) => (fams.find((f) => f.id === id) || { name: id }).name;
            const from = gone.map(name).join(' + '); const to = came.map(name).join(' + ');
            const key = `${w.registry}|${from}|${to}`;
            if (!groups.has(key)) groups.set(key, { from, to, ids: [] });
            groups.get(key).ids.push(w.id);
        });
        return [...groups.values()];
    }

    // Deshacer un grupo del diff: las columnas vuelven a lo guardado en SU origen (valueCols y live); lo demás que tengan sin aplicar (otro formato, condiciones…) se queda.
    function undoSource(workCols, savedCols, ids) {
        const want = new Set(ids); const saved = new Map((savedCols || []).map((c) => [c.id, c]));
        return (workCols || []).map((w) => {
            if (!want.has(w.id) || !saved.has(w.id)) return w;
            const s = saved.get(w.id); const next = { ...w, valueCols: [...(s.valueCols || [])] };
            if ((s.live || []).length) next.live = [...s.live]; else delete next.live;
            return next;
        });
    }

    // «De dónde sale» una columna, en palabras (el ⋮ de su encabezado; Daniel, 2026-12-01: «que me diga de dónde viene»): lo que toma de las columnas del archivo, [{ live, fam, text }].
    //   fam = cómo se llama esa columna en el archivo («Exist»); live = «la más reciente» de esa columna; si no, text = la carga concreta («Exist 27/nov»). Sin columnas de familia (nombre fijo, «el último periodo») queda [].
    function describe(col, reg) {
        const fams = families(reg);
        const byId = new Map(fams.map((f) => [f.id, f]));
        return elementsOf(col, fams).map((e) => {
            const fam = byId.get(e.fam);
            return e.type === 'live' ? { live: true, fam: fam.name, text: fam.name } : { live: false, fam: fam.name, text: e.label };
        });
    }

    return { REMOVE, families, elementsOf, usage, planColumn, applyGroups, diffGroups, undoSource, describe };
}));
