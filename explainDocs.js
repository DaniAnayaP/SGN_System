'use strict';
// ---------------------------------------------------------------------------
// «Explicar» · pieza 2.4 (Daniel, 2026-12-10, «Sí a las recomendaciones», decisión 5): cada presentación o video que se arma queda guardado como DOCUMENTO con su número de versión, y se marca «Desactualizada» SOLO cuando cambia
// una columna, una fórmula o un criterio del análisis (no los datos, ni los colores, ni el formato, ni el nombre del análisis). Para saberlo, al armar el documento se guarda una «huella» de la definición del análisis y al
// mirarlo se compara con la de hoy. Lógica pura, sin base de datos ni servidor: recibe el diseño ya revisado (manualAnalyses.normalizeDesign) y devuelve lo que cambió, nombrado.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const VERSION = 1; // la forma de la huella; si algún día cambia, las huellas viejas se ven como «sin huella» y no se marcan
const MAX_REASONS = 6; // los cambios que se nombran; el resto se cuenta
const MAX_PPTX_VERSIONS = 10; // de las presentaciones se conservan los archivos de las 10 versiones más nuevas de cada serie (el renglón y su número de versión se quedan siempre)

// Lo que NO cuenta como cambio de lo que hace una columna: su clasificación y color, su formato, su aspecto y sus decimales.
const COSMETIC_COLUMN = new Set(['cls', 'color', 'fmt', 'pat', 'style']);
const COSMETIC_ADDED = new Set(['cls', 'color', 'decimals']);

// JSON con las llaves en orden: dos diseños iguales dan siempre el mismo texto
function stable(value) {
    return JSON.stringify(value, (key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, k) => { o[k] = v[k]; return o; }, {}) : v));
}
const hash = (value) => crypto.createHash('sha1').update(stable(value)).digest('hex').slice(0, 12);
const without = (obj, skip) => Object.keys(obj || {}).filter((k) => !skip.has(k)).reduce((o, k) => { o[k] = obj[k]; return o; }, {});

// El tipo de una columna agregada, en las palabras del aviso: las de cuentas (fórmula), las de reglas (criterio) y las que escribe la persona
const kindOfAdded = (a) => (a.kind === 'criterion' ? 'criterion' : (a.kind === 'comment' || a.kind === 'select' ? 'written' : 'formula'));

// design = el diseño del análisis ya revisado. Devuelve { v, sig, order, items: [{ k, kind, name, h }] }.
function fingerprint(design) {
    const d = design && typeof design === 'object' ? design : {};
    const items = [];
    // los archivos y las llaves de los renglones (una sola pieza)
    items.push({
        k: 'base', kind: 'base', name: '',
        h: hash({ baseRegistry: d.baseRegistry || '', baseFiles: d.baseFiles || [], baseMode: d.baseMode || '', dedupe: d.dedupe || '', baseOrigin: d.baseOrigin === undefined ? null : d.baseOrigin, base: d.base || [], list: d.list && Array.isArray(d.list.columns) ? d.list.columns : null }),
    });
    const columns = Array.isArray(d.columns) ? d.columns : (Array.isArray(d.consulted) ? d.consulted : []);
    columns.forEach((c) => { if (c && c.id) items.push({ k: `col:${c.id}`, kind: 'column', name: String(c.label || c.id), h: hash(without(c, COSMETIC_COLUMN)) }); });
    (Array.isArray(d.added) ? d.added : []).forEach((a) => { if (a && a.id) items.push({ k: `add:${a.id}`, kind: kindOfAdded(a), name: String(a.name || a.id), h: hash(without(a, COSMETIC_ADDED)) }); });
    const order = hash(items.map((i) => i.k));
    return { v: VERSION, sig: hash({ order, items: items.map((i) => [i.k, i.h]) }), order, items };
}

// stored = la huella guardada con el documento; current = la de hoy. Devuelve { stale, known, reasons: [{ type: 'changed' | 'added' | 'removed' | 'order', kind, name }], more }
function compare(stored, current) {
    if (!stored || stored.v !== VERSION || !Array.isArray(stored.items) || !current) return { stale: false, known: false, reasons: [], more: 0 };
    if (stored.sig === current.sig) return { stale: false, known: true, reasons: [], more: 0 };
    const before = new Map(stored.items.map((i) => [i.k, i]));
    const after = new Map(current.items.map((i) => [i.k, i]));
    const reasons = [];
    current.items.forEach((i) => {
        const was = before.get(i.k);
        if (!was) reasons.push({ type: 'added', kind: i.kind, name: i.name });
        else if (was.h !== i.h) reasons.push({ type: 'changed', kind: i.kind, name: i.name });
    });
    stored.items.forEach((i) => { if (!after.has(i.k)) reasons.push({ type: 'removed', kind: i.kind, name: i.name }); });
    if (!reasons.length) reasons.push({ type: 'order', kind: 'column', name: '' }); // mismas piezas, otro orden: las cuentas de rango (de una columna a otra) pueden leer otra cosa
    return { stale: true, known: true, reasons: reasons.slice(0, MAX_REASONS), more: Math.max(0, reasons.length - MAX_REASONS) };
}

module.exports = { fingerprint, compare, MAX_PPTX_VERSIONS, MAX_REASONS, VERSION };
