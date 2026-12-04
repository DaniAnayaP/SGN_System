'use strict';
// ---------------------------------------------------------------------------
// «De otro análisis» (Daniel, 2026-12-04, «Sí a las recomendaciones»): una columna del Análisis puede traer sus datos de OTRO análisis, igual que hoy de un archivo.
// El otro análisis hace de «archivo»: su llave de registro es `@an:<id>` (sus datos de hoy, «En vivo») o `@an:<id>:<versión>` (una extracción guardada, una copia con fecha).
// Este módulo es lógica pura (sin base de datos): las llaves, qué análisis usa un diseño y las reglas de la cadena (nunca da vuelta; como máximo 3 análisis encadenados).
// ---------------------------------------------------------------------------
const PREFIX = '@an:';
const MAX_CHAIN = 3; // un análisis, el que lo usa y el que usa ese: A ← B ← C. Un cuarto ya no.
const KEY_RE = /^@an:(\d{1,9})(?::(\d{1,9}))?$/;

const isKey = (key) => typeof key === 'string' && key.startsWith(PREFIX);
// '@an:12' → { id: 12, eid: 0 } (En vivo); '@an:12:5' → { id: 12, eid: 5 } (la extracción 5 del análisis 12); null si no es una llave de análisis válida
function parseKey(key) {
    const m = KEY_RE.exec(String(key || ''));
    if (!m) return null;
    const id = Number(m[1]);
    const eid = m[2] ? Number(m[2]) : 0;
    return id > 0 ? { id, eid } : null;
}
const liveKey = (id) => `${PREFIX}${Number(id)}`;
const extractionKey = (id, eid) => `${PREFIX}${Number(id)}:${Number(eid)}`;

// Las llaves de análisis que usa un diseño (en el orden en que aparecen, sin repetir).
function keysOf(design) {
    const out = [];
    ((design && Array.isArray(design.columns)) ? design.columns : []).forEach((c) => { if (c && isKey(c.registry) && !out.includes(c.registry)) out.push(c.registry); });
    return out;
}
// Los análisis (ids, sin repetir) que usa un diseño.
const idsOf = (design) => [...new Set(keysOf(design).map((k) => (parseKey(k) || {}).id).filter(Boolean))];

// designOf(id) → el diseño de ese análisis (o null si no existe). Los análisis que usa (directo o por medio de otros) el análisis `from`, con la profundidad más larga de la cadena hacia abajo.
// Devuelve { reach: Set de ids, depth: número de análisis de la cadena más larga (from cuenta 1) }.
function downFrom(from, designOf, firstIds) {
    const reach = new Set();
    const memo = new Map();
    const depthOf = (id, stack) => {
        if (memo.has(id)) return memo.get(id);
        if (stack.includes(id)) return 0; // una vuelta ya existente: no se sigue (se detecta aparte)
        const design = designOf(id);
        const next = design ? idsOf(design) : [];
        let best = 1;
        next.forEach((n) => { reach.add(n); best = Math.max(best, 1 + depthOf(n, [...stack, id])); });
        memo.set(id, best);
        return best;
    };
    const ids = firstIds || idsOf(designOf(from));
    let depth = 1;
    ids.forEach((n) => { reach.add(n); depth = Math.max(depth, 1 + depthOf(n, [from])); });
    return { reach, depth };
}
// Cuántos análisis hay en la cadena más larga que pasa por `id` hacia ARRIBA (los que lo usan, directo o por medio de otros; `id` cuenta 1). allIds = todos los ids; designOf(id) → su diseño.
function upDepth(id, allIds, designOf) {
    const users = new Map(); // id → los análisis que lo usan
    allIds.forEach((a) => { idsOf(designOf(a)).forEach((b) => { if (!users.has(b)) users.set(b, []); users.get(b).push(a); }); });
    const walk = (n, stack) => {
        let best = 1;
        (users.get(n) || []).forEach((u) => { if (!stack.includes(u)) best = Math.max(best, 1 + walk(u, [...stack, n])); });
        return best;
    };
    return walk(id, []);
}
// Revisa, ANTES de guardar el diseño de `selfId` (0 = un análisis nuevo), que no dé vuelta y que la cadena no pase de MAX_CHAIN análisis.
// design = el diseño que se quiere guardar; designOf(id) = el diseño guardado de otro análisis; allIds = los ids de todos los análisis del cliente.
// Devuelve null si está bien o { error: 'AN_REL_SELF' | 'AN_REL_CYCLE' | 'AN_REL_DEPTH', field: <id de la columna> }.
function checkChain(selfId, design, designOf, allIds) {
    const cols = ((design && Array.isArray(design.columns)) ? design.columns : []).filter((c) => c && isKey(c.registry));
    if (!cols.length) return null;
    for (const c of cols) {
        const p = parseKey(c.registry);
        if (!p) return { error: 'AN_REL_MISSING', field: c.id };
        if (selfId && p.id === selfId) return { error: 'AN_REL_SELF', field: c.id };
    }
    const first = idsOf(design);
    if (selfId) {
        // «da vuelta» si alguno de los análisis que usa (o los que ellos usan) termina usando a este
        const { reach } = downFrom(selfId, (id) => (id === selfId ? design : designOf(id)), first);
        if (reach.has(selfId)) { const bad = cols.find((c) => { const id = parseKey(c.registry).id; return downFrom(id, designOf).reach.has(selfId); }); return { error: 'AN_REL_CYCLE', field: bad ? bad.id : cols[0].id }; }
    }
    const down = downFrom(selfId || 0, (id) => (id === selfId ? design : designOf(id)), first).depth;
    const up = selfId ? upDepth(selfId, allIds, (id) => (id === selfId ? design : designOf(id))) : 1;
    if (down + up - 1 > MAX_CHAIN) return { error: 'AN_REL_DEPTH', field: cols[0].id };
    return null;
}
// Para el listado de «¿de cuál análisis?»: por qué NO se puede elegir `candidateId` desde el análisis `selfId` (null = sí se puede): 'self', 'cycle' (usaría, directo o por medio de otro, a este análisis) o 'depth' (la cadena pasaría de MAX_CHAIN).
function blockedReason(selfId, candidateId, designOf, allIds) {
    if (selfId && candidateId === selfId) return 'self';
    if (selfId && (candidateId === selfId || downFrom(candidateId, designOf).reach.has(selfId))) return 'cycle';
    const below = downFrom(candidateId, designOf).depth; // la cadena que ya cuelga del candidato
    const above = selfId ? upDepth(selfId, allIds, designOf) : 1; // y la que ya cuelga de este análisis hacia arriba
    if (below + above > MAX_CHAIN) return 'depth';
    return null;
}

module.exports = { PREFIX, MAX_CHAIN, isKey, parseKey, liveKey, extractionKey, keysOf, idsOf, checkChain, blockedReason, downFrom, upDepth };
