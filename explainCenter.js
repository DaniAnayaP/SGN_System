'use strict';
// ---------------------------------------------------------------------------
// Material de apoyo › «Centro de explicaciones» · pieza 5 de la serie «Explicar» (MAQUETA 2 aprobada 2026-12-10, punto D: «estados Vigente / Desactualizada / Sin armar / No contratada y “Armar lo pendiente”») y de la petición
// de Daniel del 2026-12-02 («explícame todo lo que tengo activo, por acceso, por actividad, por pantalla»). Lógica pura, sin base de datos ni servidor: el servidor (server.js, GET /api/business/explain-center) junta los documentos de «Explicar»
// que esta persona puede ver y aquí se decide, por cada cosa que se puede explicar, EN QUÉ ESTADO está y QUÉ falta.
//
//   · Tres clases de cosas se pueden explicar (la profundidad honesta de la MAQUETA 2): un ANÁLISIS (Detallada: «Cómo funciona» sale de su definición, sin fotos), una PANTALLA de Registros o Catálogos y una SECCIÓN de pantallas
//     (Intermedia: «Cómo se opera», con fotos de la pantalla y los textos del Modo ayuda). Cada clase pide un modo de documento (REQUIRED); el otro modo de un análisis («Cómo se opera») se muestra, pero no cuenta para el estado.
//   · Estados: current (Vigente: hay al menos un documento listo y al día), stale (Desactualizada: hay documentos listos pero todos cambiaron desde que se armaron), building (se está armando), missing (Sin armar) y locked (Sin acceso:
//     la persona no tiene esa pantalla en su árbol).
//   · «Armar lo pendiente» solo arma lo que NO necesita fotos de la pantalla ni voz: volver a armar la presentación vencida de un análisis o de una sección (con lo mismo que se eligió), armar la sección con lo que ya está armado de sus
//     pantallas y armar «Cómo funciona» de un análisis con costos ocultos y nombres de ejemplo, solo para quien lo pide. Lo que pide fotos (una pantalla) o voz/video se ABRE en su pantalla; nunca se arma a escondidas.
// ---------------------------------------------------------------------------

const KINDS = ['analysis', 'screen', 'section'];
const DEPTH = { analysis: 'detallada', screen: 'intermedia', section: 'intermedia' };
const REQUIRED = { analysis: 'funciona', screen: 'operate', section: 'operate' }; // el modo de documento que decide el estado
const SHOWN_MODES = { analysis: ['funciona', 'operate'], screen: ['operate'], section: ['operate'] }; // los que se muestran como fichas pequeñas
const STATES = ['current', 'stale', 'building', 'missing', 'locked'];
const MAX_ANALYSES = 60; // análisis que se piden en una sola lectura
const MAX_BATCH = 5; // lo que arma «Armar lo pendiente» de una vez (cada uno corre en el servidor, uno tras otro)

const pickState = (v, list) => (list.includes(v) ? v : '');

// «1,2,3» → [1,2,3]: solo enteros positivos de hasta 12 cifras, sin repetir y con tope
function parseIds(raw, max = MAX_ANALYSES) {
    const out = [];
    const seen = new Set();
    String(raw == null ? '' : raw).split(',').forEach((part) => {
        const text = part.trim();
        if (!/^\d{1,12}$/.test(text)) return;
        const id = Number(text);
        if (id > 0 && !seen.has(id)) { seen.add(id); out.push(id); }
    });
    return { ids: out.slice(0, max), more: Math.max(0, out.length - max) };
}

// docs = los documentos que ESTA persona ve de una cosa, ya con la forma de anDocOut (más nuevos primero):
// { id, mode, format, lang, version, status, latest, stale, known, canRebuild, rebuildKind, createdAt, visibility, mine }.
// Devuelve el estado de UN modo, en el idioma pedido: la mejor opción que la persona tiene hoy.
function modeSummary(docs, mode, lang) {
    const mine = (Array.isArray(docs) ? docs : []).filter((d) => d && d.mode === mode && d.lang === lang);
    const ready = mine.filter((d) => d.status === 'ready' && d.latest);
    const base = { mode, state: 'missing', docId: 0, version: 0, createdAt: '', format: '', visibility: '', mine: false, rebuildId: 0, count: mine.filter((d) => d.status === 'ready').length };
    if (ready.length) {
        const fresh = ready.find((d) => !d.stale); // al día = vigente (un documento sin huella nunca se marca desactualizado)
        const pick = fresh || ready[0];
        const rebuild = fresh ? null : ready.find((d) => d.stale && d.canRebuild && d.format === 'pptx' && d.rebuildKind === 'server');
        return { ...base, state: fresh ? 'current' : 'stale', docId: pick.id, version: pick.version, createdAt: pick.createdAt || '', format: pick.format, visibility: pick.visibility, mine: !!pick.mine, rebuildId: rebuild ? rebuild.id : 0 };
    }
    if (mine.some((d) => d.status === 'building')) return { ...base, state: 'building' };
    return base;
}

// Qué le falta a una cosa y quién lo puede armar:
//   'rebuild' (volver a armar su presentación vencida, en el servidor) · 'build' (armarla por primera vez, en el servidor) · 'photos' (hay que abrir la pantalla y tomar fotos) ·
//   'manual' (lo vencido es un video: se vuelve a armar desde su pantalla, con su voz) · '' (nada que hacer, o esta persona no puede armar).
// sources = solo en una sección: cuántas de sus pantallas tienen un documento vigente que se pueda juntar { ok, stale, missing, noaccess }.
function pendingOf({ kind, canExplain, summary, sources }) {
    if (!canExplain || !summary) return { type: '', docId: 0 };
    if (summary.state === 'current' || summary.state === 'building') return { type: '', docId: 0 };
    const okSources = kind === 'section' ? ((sources && sources.ok) || 0) : 0;
    if (summary.state === 'stale') {
        if (kind === 'screen') return { type: 'photos', docId: 0 };
        if (kind === 'section' && okSources < 1) return { type: 'photos', docId: 0 }; // primero hay que volver a armar sus pantallas
        return summary.rebuildId ? { type: 'rebuild', docId: summary.rebuildId } : { type: 'manual', docId: 0 };
    }
    if (kind === 'screen') return { type: 'photos', docId: 0 };
    if (kind === 'section') return okSources >= 1 ? { type: 'build', docId: 0 } : { type: 'photos', docId: 0 };
    return { type: 'build', docId: 0 }; // un análisis sin «Cómo funciona»: sale de su definición
}

// El estado de la cosa completa: locked → stale → current → building → missing.
function itemState({ canSee, summaries, kind }) {
    if (!canSee) return 'locked';
    const need = (summaries || []).find((s) => s.mode === REQUIRED[kind]);
    return need ? need.state : 'missing';
}

// La cosa lista para mandar: base = { kind, key, name, ... }; docs ya con la forma de anDocOut; lang = el idioma de los documentos que cuentan.
function makeItem(base, docs, lang, { sources } = {}) {
    const kind = base.kind;
    if (!KINDS.includes(kind)) throw new Error(`explainCenter: clase desconocida «${kind}»`);
    if (!base.canSee) return { ...base, depth: DEPTH[kind], state: 'locked', modes: [], pending: { type: '', docId: 0 } };
    const summaries = SHOWN_MODES[kind].map((m) => modeSummary(docs, m, lang));
    const need = summaries.find((s) => s.mode === REQUIRED[kind]);
    const out = { ...base, depth: DEPTH[kind], state: itemState({ canSee: true, summaries, kind }), modes: summaries, pending: pendingOf({ kind, canExplain: !!base.canExplain, summary: need, sources }) };
    if (sources) out.sources = { ok: sources.ok || 0, stale: sources.stale || 0, missing: sources.missing || 0, noaccess: sources.noaccess || 0 };
    return out;
}

// Los números de arriba de la lista: cuántas cosas hay en cada estado y cuántas se pueden armar ahora mismo (sin fotos ni voz).
function overview(items) {
    const counts = { total: 0, current: 0, stale: 0, building: 0, missing: 0, locked: 0, buildable: 0 };
    (Array.isArray(items) ? items : []).forEach((it) => {
        counts.total += 1;
        const s = pickState(it.state, STATES);
        if (s) counts[s] += 1;
        if (it.pending && (it.pending.type === 'rebuild' || it.pending.type === 'build')) counts.buildable += 1;
    });
    return counts;
}

module.exports = { KINDS, DEPTH, REQUIRED, SHOWN_MODES, STATES, MAX_ANALYSES, MAX_BATCH, parseIds, modeSummary, pendingOf, itemState, makeItem, overview };
