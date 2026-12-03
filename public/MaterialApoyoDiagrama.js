// ---------------------------------------------------------------------------
// El diagrama de flujo con carriles de Material de apoyo (Daniel, 2026-12-02: «como un diagrama de flujo… quién ejecuta, qué hace, en lo vertical y lo horizontal»; luego el «super diagrama» por puesto).
// Se arma SOLO a partir de los pasos de un proceso: quien lo escribe no dibuja nada.
//   · Un carril es QUIEN ejecuta (lo físico, el sistema, el jefe directo, avisos y soporte, o un puesto); un paso es QUÉ hace. Los pasos van en orden; cada uno cae en su carril.
//   · Dos orientaciones con los mismos pasos: carriles en COLUMNAS (el proceso baja) y carriles en FILAS (el proceso avanza a la derecha). Se calcula en un eje abstracto
//     (u = hacia dónde avanza el proceso, v = a través de los carriles) y al final se traduce a x/y; por eso las dos orientaciones comparten todo el cálculo.
//   · Las decisiones son rombos: una salida sigue el camino principal y la otra va a un cuadro lateral (punteado) y, si se pide, regresa con una flecha punteada a un paso anterior del mismo carril.
//   · Un paso con `side` (un camino lateral, p. ej. «pedir soporte») va en su carril, a la altura del paso al que se cuelga, unido con una línea punteada.
//   · Las líneas entre carriles solo viajan por los CANALES que hay entre un paso y el siguiente, nunca por encima de un cuadro: así no atraviesan nada. Las pruebas (test-material-diagrama.js) lo comprueban
//     con los dos procesos de ejemplo y los cuatro avisos, en español e inglés, en las dos orientaciones.
// Este archivo no toca el DOM: sirve en el navegador (window.MaterialDiagrama) y en node (module.exports).
// ---------------------------------------------------------------------------
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.MaterialDiagrama = api;
}(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';

const CHAR_W = 6.4; // ancho medio de una letra a 11.5 px: con esto se miden los cuadros
const LINE_H = 14.5;
const PAD0 = 26; // aire al principio y al final del eje del proceso
const HEAD_COLS = 46; // alto del encabezado de los carriles cuando van en columnas
const HEAD_ROWS = 132; // ancho del encabezado cuando van en filas
const LAB_CHAR = 5.9; // ancho medio de una letra de las etiquetas (10.5 px, negrita)
const LAB_H = 12;

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Parte un texto en líneas de hasta `max` letras sin cortar palabras.
function wrap(text, max) {
    const words = String(text == null ? '' : text).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [''];
    const lines = [];
    let cur = '';
    words.forEach((w) => {
        if (cur && (cur.length + 1 + w.length) > max) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
    });
    if (cur) lines.push(cur);
    return lines;
}

// El tamaño de un cuadro según su forma y su texto.
function boxOf(shape, text) {
    const max = shape === 'decision' ? 11 : shape === 'out' ? 15 : shape === 'pill' ? 20 : 22;
    const lines = wrap(text, max);
    const tw = Math.max(...lines.map((l) => l.length)) * CHAR_W;
    const th = lines.length * LINE_H;
    let w; let h;
    if (shape === 'decision') { h = Math.max(78, th + 46); w = Math.max(118, tw / (1 - th / h) + 10); } // el texto tiene que caber en el rectángulo inscrito en el rombo
    else if (shape === 'pill') { w = Math.max(124, tw + 30); h = Math.max(34, th + 16); }
    else if (shape === 'out') { w = Math.max(104, tw + 18); h = Math.max(40, th + 16); }
    else { w = Math.max(124, tw + 26); h = Math.max(44, th + 18); }
    return { lines, w: Math.ceil(w), h: Math.ceil(h) };
}

// def = { lanes: [{ id, tone, name }], steps: [{ id, lane, kind, tone, label, via, main, sideText, sideTone, noTo, noToLabel, side, sideLabel }], yesLabel, noLabel }
//   kind: 'start' | 'step' | 'decision'.  main: 'yes' (por omisión) o 'no' = qué respuesta sigue el camino principal.
//   Varios procesos en un mismo diagrama («Todo el cliente»): el primer paso de cada proceso lleva `group` (su título, que se escribe arriba del paso) y, salvo el primero de todos, `brk: true` (empieza OTRO flujo: no llega flecha del paso anterior
//   y una raya cruza los carriles). Sin esas dos marcas el diagrama sale exactamente igual que siempre.
function layout(def, opts) {
    const cols = !opts || opts.orientation !== 'rows';
    const yesLabel = def.yesLabel || 'Sí';
    const noLabel = def.noLabel || 'No';
    const headCols = def.headCols || HEAD_COLS; const headRows = def.headRows || HEAD_ROWS; // un diagrama con encabezados más altos (por puesto: nombre + personas) los pide
    const lanes = def.lanes.map((l) => ({ id: l.id, tone: l.tone || l.id, name: l.name || '', sub: l.sub || '' }));
    const laneIdx = new Map(lanes.map((l, i) => [l.id, i]));
    const mains = def.steps.filter((s) => !s.side);
    const laterals = def.steps.filter((s) => s.side);
    const mainIdx = new Map(mains.map((s, i) => [s.id, i]));
    if (new Set(def.steps.map((s) => s.id)).size !== def.steps.length) throw new Error('diagrama: hay dos pasos con el mismo id');
    def.steps.forEach((s) => { if (!laneIdx.has(s.lane)) throw new Error(`diagrama: el paso ${s.id} usa el carril ${s.lane}, que no existe`); });
    laterals.forEach((s) => { if (!mainIdx.has(s.side)) throw new Error(`diagrama: el paso ${s.id} cuelga de ${s.side}, que no es un paso del camino principal`); });

    const du = (b) => (cols ? b.h : b.w); // tamaño sobre el eje del proceso
    const dv = (b) => (cols ? b.w : b.h); // tamaño a través de los carriles

    // ---- cuadros --------------------------------------------------------------------------------------------------------------------------------
    const nodes = [];
    const byId = new Map();
    const addNode = (n) => { nodes.push(n); byId.set(n.id, n); return n; };
    mains.forEach((s) => {
        const shape = s.kind === 'decision' ? 'decision' : s.kind === 'start' ? 'pill' : 'step';
        const b = boxOf(shape, s.label);
        const n = addNode({ id: s.id, shape, tone: s.tone || (shape === 'decision' ? 'dec' : s.lane), cls: s.cls || '', lane: s.lane, lines: b.lines, w: b.w, h: b.h, step: s, role: 'main' });
        if (shape === 'decision') {
            const mainNo = s.main === 'no';
            const ob = boxOf('out', s.sideText || (mainNo ? yesLabel : noLabel));
            n.noNode = addNode({ id: `${s.id}:no`, shape: 'out', tone: s.sideTone || 'out', lane: s.lane, lines: ob.lines, w: ob.w, h: ob.h, role: 'no', of: s.id });
        }
    });
    laterals.forEach((s) => {
        const b = boxOf('step', s.label);
        addNode({ id: s.id, shape: 'step', tone: s.tone || s.lane, cls: s.cls || '', lane: s.lane, lines: b.lines, w: b.w, h: b.h, step: s, role: 'side', host: s.side });
    });

    // ---- carriles: su grosor y dónde cae el centro de los pasos y el cuadro lateral -------------------------------------------------------------------
    const PADV = cols ? 26 : 16;
    const GAPNO = cols ? 26 : 18;
    const geo = lanes.map((l) => {
        const inLane = nodes.filter((n) => n.lane === l.id && n.role !== 'no');
        const noBoxes = nodes.filter((n) => n.lane === l.id && n.role === 'no');
        const mainSpan = Math.max(cols ? 150 : 60, ...inLane.map(dv));
        const noSpan = noBoxes.length ? Math.max(...noBoxes.map(dv)) : 0;
        const thick = Math.max(PADV + mainSpan + (noSpan ? GAPNO + noSpan : 0) + PADV, cols ? 190 : 84);
        return { mainSpan, noSpan, thick };
    });
    const relayout = () => { let acc = 0; geo.forEach((g) => { g.start = acc; acc += g.thick; g.vMain = g.start + PADV + g.mainSpan / 2; g.vNoNear = g.start + PADV + g.mainSpan + GAPNO; }); return acc; };
    let vTotal = relayout();
    const vMainOf = (laneId) => geo[laneIdx.get(laneId)].vMain;
    // Una línea que pasa de un carril a otro lleva su etiqueta sobre la corrida «a través de los carriles»; si dos carriles quedan tan juntos que el texto no cabe, el carril de antes se hace más grueso (nunca se acorta un texto de verdad).
    // Solo crece cuando hace falta, así que un diagrama que ya cabía queda igual.
    const runs = [];
    mains.forEach((s, i) => { const nx = mains[i + 1]; if (nx && !nx.brk && nx.lane !== s.lane && nx.via) runs.push({ a: laneIdx.get(s.lane), b: laneIdx.get(nx.lane), len: String(nx.via).length, clear: 0 }); });
    laterals.forEach((s) => {
        if (!s.sideLabel) return;
        const h = byId.get(s.side); const l = byId.get(s.id);
        runs.push({ a: laneIdx.get(h.lane), b: laneIdx.get(l.lane), len: String(s.sideLabel).length, clear: (dv(h) + dv(l)) / 2 });
    });
    for (let pass = 0; pass < 12; pass += 1) {
        let changed = false;
        runs.forEach((r) => {
            const lo = Math.min(r.a, r.b); const hi = Math.max(r.a, r.b);
            if (lo === hi) return;
            const have = Math.abs(geo[hi].vMain - geo[lo].vMain) - r.clear;
            const need = Math.ceil(r.len * LAB_CHAR) + 12;
            if (have < need) { geo[lo].thick += need - have; vTotal = relayout(); changed = true; }
        });
        if (!changed) break;
    }

    // ---- el eje del proceso: una casilla por paso del camino principal -------------------------------------------------------------------------------
    const GAP = cols ? 56 : 72;
    const GRP_H = 22; // el renglón del título de un proceso (solo cuando varios procesos van en el mismo diagrama: step.group)
    const hasGroup = (s) => !!(s && s.group);
    const uStart = cols ? headCols : headRows;
    const slots = mains.map((s) => {
        const sizes = [du(byId.get(s.id))];
        const n = byId.get(s.id);
        if (n.noNode) sizes.push(du(n.noNode));
        laterals.filter((l) => l.side === s.id).forEach((l) => sizes.push(du(byId.get(l.id))));
        return { size: Math.max(...sizes) };
    });
    let u = uStart + PAD0 + (hasGroup(mains[0]) ? GRP_H : 0);
    slots.forEach((sl, i) => { sl.start = u; sl.c = u + sl.size / 2; sl.end = u + sl.size; u += sl.size + GAP + (hasGroup(mains[i + 1]) ? GRP_H : 0); });
    const uTotal = slots.length ? slots[slots.length - 1].end + PAD0 : uStart + PAD0 * 2;

    const X = (uu, vv) => (cols ? vv : uu);
    const Y = (uu, vv) => (cols ? uu : vv);
    const P = (uu, vv) => [Math.round(X(uu, vv) * 10) / 10, Math.round(Y(uu, vv) * 10) / 10];
    const place = (n, uu, vv) => { n.x = X(uu, vv); n.y = Y(uu, vv); n.u = uu; n.v = vv; };

    mains.forEach((s, i) => {
        const n = byId.get(s.id);
        place(n, slots[i].c, vMainOf(s.lane));
        if (n.noNode) {
            const g = geo[laneIdx.get(s.lane)];
            place(n.noNode, slots[i].c, g.vNoNear + dv(n.noNode) / 2);
        }
    });
    laterals.forEach((s) => place(byId.get(s.id), slots[mainIdx.get(s.side)].c, vMainOf(s.lane)));

    // ---- líneas y etiquetas ------------------------------------------------------------------------------------------------------------------------------
    const edges = [];
    const labels = [];
    const OFF = 10; // cuando un paso recibe una flecha de regreso Y tiene un camino lateral, las dos líneas no comparten renglón
    const returnTargets = new Set(mains.filter((s) => s.noTo).map((s) => s.noTo));
    const laterHosts = new Set(laterals.map((s) => s.side));
    // alineación del texto: la rotación (-90°) solo se usa en las corridas que van «a través de los carriles» cuando éstos son filas
    // o.maxW = el largo de línea que tiene la etiqueta; si el texto no cabe se acorta con «…» y se marca (las pruebas exigen que ningún texto de verdad se acorte)
    const addLabel = (text, uu, vv, o) => {
        if (!text) return;
        let str = String(text);
        let truncated = false;
        if (o.maxW && str.length * LAB_CHAR > o.maxW) {
            const keep = Math.max(2, Math.floor(o.maxW / LAB_CHAR) - 1);
            str = `${str.slice(0, keep).trimEnd()}…`; truncated = true;
        }
        const w = Math.ceil(str.length * LAB_CHAR);
        labels.push({ text: str, full: String(text), truncated, x: Math.round(X(uu, vv) * 10) / 10, y: Math.round(Y(uu, vv) * 10) / 10, anchor: o.anchor || 'middle', rot: o.rot || 0, tone: o.tone || '', w, h: LAB_H, kind: o.kind || '' });
    };
    // una etiqueta sobre una corrida «a través de los carriles» (la línea corre sobre v): arriba de la línea (columnas) o girada a la izquierda de ella (filas)
    const labelAlongV = (text, uAt, vMid, runLen, o) => {
        const maxW = Math.max(0, runLen - 12);
        if (cols) addLabel(text, uAt - 6, vMid, { anchor: 'middle', maxW, ...o });
        else addLabel(text, uAt - 6, vMid, { anchor: 'middle', rot: -90, maxW, ...o });
    };

    mains.forEach((s, i) => {
        const A = byId.get(s.id);
        const next = mains[i + 1];
        const mainAns = s.main === 'no' ? noLabel : yesLabel;
        const sideAns = s.main === 'no' ? yesLabel : noLabel;
        if (next && !next.brk) { // next.brk = aquí empieza OTRO proceso: no hay flecha del anterior a éste
            const B = byId.get(next.id);
            const exitU = A.u + du(A) / 2;
            const enterU = B.u - du(B) / 2;
            const vA = A.v; const vB = B.v;
            let pts;
            if (A.lane === B.lane) pts = [P(exitU, vA), P(enterU, vB)];
            else {
                const uCh = slots[i].end + GAP / 2;
                pts = [P(exitU, vA), P(uCh, vA), P(uCh, vB), P(enterU, vB)];
                labelAlongV(next.via, uCh, (vA + vB) / 2, Math.abs(vB - vA), { kind: 'via' });
            }
            edges.push({ from: A.id, to: B.id, pts, dash: false, kind: 'main' });
            if (A.shape === 'decision') {
                // «Sí»/«No» pegado a la salida del rombo
                if (cols) addLabel(mainAns, exitU + 13, vA + 8, { anchor: 'start', tone: s.main === 'no' ? 'no' : 'yes', kind: 'answer' });
                else addLabel(mainAns, exitU + 7, vA - 6, { anchor: 'start', tone: s.main === 'no' ? 'no' : 'yes', kind: 'answer' });
            }
        }
        if (A.noNode) {
            const O = A.noNode;
            const from = A.v + dv(A) / 2; const to = O.v - dv(O) / 2;
            edges.push({ from: A.id, to: O.id, pts: [P(A.u, from), P(A.u, to)], dash: false, kind: 'side' });
            if (cols) addLabel(sideAns, A.u - 6, (from + to) / 2, { anchor: 'middle', tone: s.main === 'no' ? 'yes' : 'no', kind: 'answer' });
            else addLabel(sideAns, A.u + 7, (from + to) / 2 + 3, { anchor: 'start', tone: s.main === 'no' ? 'yes' : 'no', kind: 'answer' });
            if (s.noTo) {
                const j = mainIdx.get(s.noTo);
                if (j === undefined || j >= i) throw new Error(`diagrama: ${s.id} regresa a ${s.noTo}, que no es un paso anterior del camino principal`);
                const T = byId.get(s.noTo);
                if (T.shape === 'decision' || T.lane !== s.lane) throw new Error(`diagrama: ${s.id} solo regresa a un paso (no rombo) de su mismo carril`);
                for (let k = j + 1; k < i; k += 1) if (byId.get(mains[k].id).noNode && mains[k].lane === s.lane) throw new Error(`diagrama: entre ${s.noTo} y ${s.id} hay otra decisión del mismo carril`);
                const startU = O.u - du(O) / 2;
                const retU = T.u + (laterHosts.has(T.id) ? OFF : 0);
                edges.push({ from: O.id, to: T.id, pts: [P(startU, O.v), P(retU, O.v), P(retU, T.v + dv(T) / 2)], dash: true, kind: 'return' });
                if (cols) addLabel(s.noToLabel, (startU + T.u) / 2, O.v + 7, { anchor: 'start', kind: 'return' });
                else addLabel(s.noToLabel, (startU + T.u) / 2, O.v - 6, { anchor: 'middle', kind: 'return', maxW: Math.abs(T.u - startU) - 12 });
            }
        }
    });
    laterals.forEach((s) => {
        const H = byId.get(s.side); const L = byId.get(s.id);
        const sgn = laneIdx.get(L.lane) > laneIdx.get(H.lane) ? 1 : -1;
        if (H.shape === 'decision') throw new Error(`diagrama: ${s.id} no puede colgar de un rombo (${s.side})`);
        if (L.lane === H.lane) throw new Error(`diagrama: ${s.id} va en el mismo carril que ${s.side}; un camino lateral va en otro carril`);
        const a = H.v + sgn * dv(H) / 2; const b = L.v - sgn * dv(L) / 2;
        const latU = H.u - (returnTargets.has(H.id) ? OFF : 0);
        edges.push({ from: H.id, to: L.id, pts: [P(latU, a), P(latU, b)], dash: true, kind: 'lateral' });
        labelAlongV(s.sideLabel, latU, (a + b) / 2, Math.abs(b - a), { kind: 'lateral' });
    });

    // ---- títulos de proceso: cuando varios procesos van en el mismo diagrama, cada uno abre con su título (y una raya que cruza todos los carriles, salvo el primero) ------------------------
    const groups = [];
    mains.forEach((s, i) => {
        if (!s.group) return;
        const start = slots[i].start;
        const maxW = Math.max(40, vTotal - 20);
        let text = String(s.group); let truncated = false;
        if (text.length * LAB_CHAR > maxW) { text = `${text.slice(0, Math.max(2, Math.floor(maxW / LAB_CHAR) - 1)).trimEnd()}…`; truncated = true; }
        const w = Math.ceil(text.length * LAB_CHAR);
        const uText = start - 8;
        const line = i > 0 ? [P(start - GRP_H - 4, 0), P(start - GRP_H - 4, vTotal)] : null;
        groups.push(cols
            ? { id: s.id, text, full: String(s.group), truncated, x: 10, y: Math.round(uText * 10) / 10, anchor: 'start', rot: 0, w, h: LAB_H, line }
            : { id: s.id, text, full: String(s.group), truncated, x: Math.round(uText * 10) / 10, y: 10 + w, anchor: 'start', rot: -90, w, h: LAB_H, line });
    });

    // ---- lienzo y carriles -------------------------------------------------------------------------------------------------------------------------------
    const width = Math.ceil(cols ? vTotal : uTotal);
    const height = Math.ceil(cols ? uTotal : vTotal);
    const laneBoxes = lanes.map((l, i) => {
        const g = geo[i];
        const lw = cols ? g.thick : width;
        const lh = cols ? height : g.thick;
        const x = cols ? g.start : 0; const y = cols ? 0 : g.start;
        const headW = cols ? g.thick : headRows; const headH = cols ? headCols : g.thick;
        const hl = wrap(l.name, Math.max(8, Math.floor((cols ? headW - 24 : headW - 18) / 7.6)));
        const hs = l.sub ? wrap(l.sub, Math.max(8, Math.floor((cols ? headW - 24 : headW - 18) / 6.6))) : [];
        return { id: l.id, tone: l.tone, name: l.name, sub: l.sub, x, y, w: lw, h: lh, head: { x, y, w: headW, h: headH, lines: hl, subLines: hs } };
    });
    // Las etiquetas de nodo se centran: a x,y finales
    nodes.forEach((n) => { n.x = Math.round(n.x * 10) / 10; n.y = Math.round(n.y * 10) / 10; });
    return { orientation: cols ? 'columns' : 'rows', width, height, lanes: laneBoxes, nodes, edges, labels, groups, yesLabel, noLabel };
}

// El rectángulo que ocupa una etiqueta (para las pruebas y para no encimar nada).
function labelBox(l) {
    const w = l.w; const h = l.h;
    if (l.rot === -90) return { x0: l.x - (h - 2), y0: l.y - w / 2, x1: l.x + 3, y1: l.y + w / 2 };
    const x0 = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
    return { x0, y0: l.y - (h - 2), x1: x0 + w, y1: l.y + 3 };
}

// ---- el dibujo ---------------------------------------------------------------------------------------------------------------------------------------------
function nodeSvg(n) {
    const x0 = n.x - n.w / 2; const y0 = n.y - n.h / 2;
    const cls = `fl-node fl-${n.tone}${n.shape === 'decision' ? ' fl-diamond' : ''}`;
    let shape;
    if (n.shape === 'decision') shape = `<polygon class="${cls}" points="${n.x},${y0} ${n.x + n.w / 2},${n.y} ${n.x},${y0 + n.h} ${x0},${n.y}"/>`;
    else shape = `<rect class="${cls}" x="${x0}" y="${y0}" width="${n.w}" height="${n.h}" rx="${n.shape === 'pill' ? n.h / 2 : 9}"/>`;
    const first = n.y - ((n.lines.length - 1) * LINE_H) / 2 + 4;
    const text = `<text class="fl-txt${n.shape === 'decision' ? ' fl-txt-dec' : ''}" text-anchor="middle">${n.lines.map((l, i) => `<tspan x="${n.x}" y="${Math.round((first + i * LINE_H) * 10) / 10}">${esc(l)}</tspan>`).join('')}</text>`;
    const interactive = n.role === 'main' || n.role === 'side';
    const attrs = interactive ? ` data-fl="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.lines.join(' '))}"` : '';
    return `<g class="fl-g${interactive ? ' fl-click' : ''}${n.cls ? ` ${esc(n.cls)}` : ''}"${attrs}>${shape}${text}</g>`;
}
function toSvg(lay, opts) {
    const o = opts || {};
    const mid = `fl-arr-${esc(o.uid || '0')}`;
    let s = `<svg class="fl-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lay.width} ${lay.height}" width="${lay.width}" height="${lay.height}" role="group" aria-label="${esc(o.ariaLabel || '')}">`;
    s += `<defs><marker id="${mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="fl-arrow"/></marker></defs>`;
    lay.lanes.forEach((l, i) => {
        s += `<rect class="fl-lane fl-lane-${esc(l.tone)}" x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}"/>`;
        s += `<rect class="fl-head fl-head-${esc(l.tone)}" x="${l.head.x}" y="${l.head.y}" width="${l.head.w}" height="${l.head.h}"/>`;
        const cx = l.head.x + l.head.w / 2; const cy = l.head.y + l.head.h / 2;
        const sub = l.head.subLines || [];
        const first = cy - ((l.head.lines.length + sub.length - 1) * 16) / 2 + 5;
        s += `<text class="fl-headtxt fl-headtxt-${esc(l.tone)}" text-anchor="middle">${l.head.lines.map((t, k) => `<tspan x="${cx}" y="${first + k * 16}">${esc(t)}</tspan>`).join('')}${sub.map((t, k) => `<tspan class="fl-headsub" x="${cx}" y="${first + (l.head.lines.length + k) * 16}">${esc(t)}</tspan>`).join('')}</text>`;
        if (i) s += lay.orientation === 'columns'
            ? `<line class="fl-sep" x1="${l.x}" y1="0" x2="${l.x}" y2="${lay.height}"/>`
            : `<line class="fl-sep" x1="0" y1="${l.y}" x2="${lay.width}" y2="${l.y}"/>`;
    });
    (lay.groups || []).forEach((g) => {
        if (g.line) s += `<line class="fl-brk" x1="${g.line[0][0]}" y1="${g.line[0][1]}" x2="${g.line[1][0]}" y2="${g.line[1][1]}"/>`;
        s += `<text class="fl-grp" x="${g.x}" y="${g.y}" text-anchor="${g.anchor}"${g.rot ? ` transform="rotate(${g.rot} ${g.x} ${g.y})"` : ''}>${esc(g.text)}</text>`;
    });
    lay.edges.forEach((e) => { s += `<polyline class="fl-line${e.dash ? ' fl-dash' : ''}" points="${e.pts.map((p) => p.join(',')).join(' ')}" marker-end="url(#${mid})"/>`; });
    lay.nodes.forEach((n) => { s += nodeSvg(n); });
    lay.labels.forEach((l) => {
        s += `<text class="fl-lab${l.tone ? ` fl-${l.tone}-lab` : ''}" x="${l.x}" y="${l.y}" text-anchor="${l.anchor}"${l.rot ? ` transform="rotate(${l.rot} ${l.x} ${l.y})"` : ''}>${esc(l.text)}</text>`;
    });
    return `${s}</svg>`;
}

// ---- de un proceso escrito en support-processes.json a lo que dibuja el motor -----------------------------------------------------------------------------
// proc: { id, lanes: [id…], steps: [{ id, lane, kind, notice, screen, who, main, side, noTo, … }] }   T(clave) → texto o '' si no existe
const NOTICE_TONE = { authorization: 'auth', alert: 'alert', aviso: 'alert', support: 'sup' };
function fromProcess(proc, T) {
    const pid = proc.id;
    const txt = (sid, k) => T(`processes.${pid}.${sid}.${k}`);
    const lanes = proc.lanes.map((id) => ({ id, tone: id, name: T(`processes.${pid}.lane.${id}`) || T(`processes.lane.${id}`) || id }));
    const steps = proc.steps.map((st) => {
        const label = txt(st.id, 'short') || txt(st.id, 'title');
        const first = Array.isArray(st.notice) ? st.notice[0] : st.notice;
        let tone = st.lane;
        if (st.kind === 'physical') tone = 'phys';
        else if (st.kind === 'system' || st.kind === 'phone' || st.kind === 'auto') tone = 'sys';
        else if (st.kind === 'notice') tone = NOTICE_TONE[first] || 'sup';
        else if (st.kind === 'decision') tone = 'dec';
        if (st.tone) tone = st.tone;
        const out = { id: st.id, lane: st.lane, kind: st.kind === 'decision' ? 'decision' : st.kind === 'start' ? 'start' : 'step', tone, label, via: txt(st.id, 'via') };
        if (st.kind === 'start') out.tone = st.lane;
        if (st.side) { out.side = st.side; out.sideLabel = txt(st.id, 'sideLabel'); }
        if (st.kind === 'decision') {
            out.main = st.main === 'no' ? 'no' : 'yes';
            const other = out.main === 'no' ? 'yes' : 'no';
            out.sideText = txt(st.id, `${other}Short`) || txt(st.id, other);
            if (st.sideNotice) out.sideTone = NOTICE_TONE[st.sideNotice] || 'out';
            if (st.noTo) { out.noTo = st.noTo; out.noToLabel = txt(st.id, 'noToLabel'); }
        }
        return out;
    });
    return { lanes, steps, yesLabel: T('processes.yes') || 'Sí', noLabel: T('processes.no') || 'No' };
}

return { layout, toSvg, fromProcess, labelBox, wrap, boxOf, NOTICE_TONE, HEAD_COLS, HEAD_ROWS };
}));
